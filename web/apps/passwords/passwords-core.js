// 🔑 Passwords (in the Vault): the rules. Two-factor codes (TOTP, RFC 6238: SHA-1/256/512, 6 or 8 digits, any period;
// HOTP counters too), read from an otpauth:// link (the QR code a site shows) or Google Authenticator's export
// (otpauth-migration://, several at once); passwords and passphrases made at random (crypto.getRandomValues); how
// strong a password is; and the state kept (logins, codes, recovery codes), merged between devices.

import { mergeLists } from '../../lib/vault-sync.js';

// ---------- base32 ----------
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
/** A base32 secret (spaces, dashes and case ignored; padding optional) → bytes, or null if it isn't base32. */
export function base32Decode(s) {
  const clean = String(s ?? '').toUpperCase().replace(/[\s-]/g, '').replace(/=+$/, '');
  if (!clean || /[^A-Z2-7]/.test(clean)) return null;
  const out = []; let bits = 0; let value = 0;
  for (const ch of clean) { value = (value << 5) | B32.indexOf(ch); bits += 5; if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8; } }
  return new Uint8Array(out);
}
export function base32Encode(bytes) {
  let out = ''; let bits = 0; let value = 0;
  for (const b of bytes) { value = (value << 8) | b; bits += 8; while (bits >= 5) { out += B32[(value >>> (bits - 5)) & 31]; bits -= 5; } }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}

// ---------- codes ----------
const HASH = { SHA1: 'SHA-1', SHA256: 'SHA-256', SHA512: 'SHA-512' };
/** The HOTP code for a counter (RFC 4226). `t`: { secret (base32), digits, algorithm }. */
export async function hotp(t, counter) {
  const key = base32Decode(t.secret); if (!key) throw new Error('That secret isn\'t valid (base32: letters A–Z and digits 2–7).');
  const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: HASH[t.algorithm] ?? 'SHA-1' }, false, ['sign']);
  const msg = new ArrayBuffer(8); const view = new DataView(msg);
  view.setUint32(0, Math.floor(counter / 2 ** 32)); view.setUint32(4, counter >>> 0);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', k, msg));
  const off = mac[mac.length - 1] & 15;
  const bin = ((mac[off] & 127) << 24) | (mac[off + 1] << 16) | (mac[off + 2] << 8) | mac[off + 3];
  const digits = t.digits ?? 6;
  return String(bin % 10 ** digits).padStart(digits, '0');
}
/** The TOTP code now (RFC 6238), and how many seconds it has left. `now`: ms. */
export async function totp(t, now = Date.now()) {
  const period = t.period ?? 30; const step = Math.floor(now / 1000 / period);
  return { code: await hotp(t, step), left: period - (Math.floor(now / 1000) % period), period };
}
/** A code shown in two halves: 123 456. */
export const spaced = (c) => (c.length === 6 ? `${c.slice(0, 3)} ${c.slice(3)}` : c.length === 8 ? `${c.slice(0, 4)} ${c.slice(4)}` : c);

/** An otpauth:// link → { type, issuer, account, secret, digits, period, algorithm, counter }, or null. */
export function parseOtpauth(uri) {
  let u; try { u = new URL(String(uri).trim()); } catch { return null; }
  if (u.protocol !== 'otpauth:') return null;
  const type = u.hostname.toLowerCase() || u.pathname.replace(/^\/\//, '').split('/')[0];
  const label = decodeURIComponent(u.pathname.replace(/^\/+/, '').replace(/^(totp|hotp)\//i, ''));
  const [li, la] = label.includes(':') ? label.split(/:(.*)/s) : ['', label];
  const p = u.searchParams; const secret = (p.get('secret') ?? '').replace(/\s/g, '').toUpperCase();
  if (!base32Decode(secret)) return null;
  return { type: type === 'hotp' ? 'hotp' : 'totp', issuer: (p.get('issuer') ?? li ?? '').trim(), account: (la ?? '').trim(), secret,
    digits: Number(p.get('digits')) || 6, period: Number(p.get('period')) || 30, algorithm: (p.get('algorithm') ?? 'SHA1').toUpperCase().replace('-', ''), counter: Number(p.get('counter')) || 0 };
}

/** Google Authenticator's export (otpauth-migration://offline?data=…, a protobuf) → the accounts in it. */
export function parseMigration(uri) {
  let u; try { u = new URL(String(uri).trim()); } catch { return []; }
  if (u.protocol !== 'otpauth-migration:') return [];
  const b64 = (u.searchParams.get('data') ?? '').replace(/-/g, '+').replace(/_/g, '/').replace(/ /g, '+');
  let bytes; try { bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)); } catch { return []; }
  const out = [];
  for (const [field, val] of fields(bytes)) {
    if (field !== 1 || !(val instanceof Uint8Array)) continue;
    const o = { type: 'totp', issuer: '', account: '', secret: '', digits: 6, period: 30, algorithm: 'SHA1', counter: 0 };
    for (const [f, v] of fields(val)) {
      if (f === 1) o.secret = base32Encode(v);
      else if (f === 2) o.account = new TextDecoder().decode(v);
      else if (f === 3) o.issuer = new TextDecoder().decode(v);
      else if (f === 4) o.algorithm = { 2: 'SHA256', 3: 'SHA512' }[v] ?? 'SHA1';
      else if (f === 5) o.digits = v === 2 ? 8 : 6;
      else if (f === 6) o.type = v === 1 ? 'hotp' : 'totp';
      else if (f === 7) o.counter = v;
    }
    if (o.account.includes(':') && !o.issuer) [o.issuer, o.account] = o.account.split(/:(.*)/s);
    if (o.secret) out.push(o);
  }
  return out;
}
/** A protobuf message's fields: [number, value (a number, or bytes)]. */
function* fields(b) {
  let i = 0;
  const varint = () => { let r = 0; let s = 0; let x; do { x = b[i++]; r += (x & 127) * 2 ** s; s += 7; } while (x & 128 && i < b.length); return r; };
  while (i < b.length) {
    const key = varint(); const f = Math.floor(key / 8); const wt = key & 7;
    if (wt === 0) yield [f, varint()];
    else if (wt === 2) { const n = varint(); yield [f, b.subarray(i, i + n)]; i += n; }
    else if (wt === 5) i += 4; else if (wt === 1) i += 8; else return;
  }
}

// ---------- making passwords ----------
const SETS = { lower: 'abcdefghijkmnopqrstuvwxyz', upper: 'ABCDEFGHJKLMNPQRSTUVWXYZ', digits: '23456789', symbols: '!@#$%^&*-_=+?' };
const SETS_ALL = { lower: 'abcdefghijklmnopqrstuvwxyz', upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', digits: '0123456789', symbols: '!@#$%^&*-_=+?' };
/** A random whole number below `n`, without bias. */
function below(n) {
  const max = Math.floor(2 ** 32 / n) * n; const a = new Uint32Array(1);
  do crypto.getRandomValues(a); while (a[0] >= max);
  return a[0] % n;
}
/**
 * A password: `length` characters from the sets chosen (each set used at least once). `similar`: leave out look-alikes
 * (l, 1, I, O, 0).
 */
export function makePassword({ length = 20, lower = true, upper = true, digits = true, symbols = true, similar = false } = {}) {
  const src = similar ? SETS_ALL : SETS;
  const use = Object.entries({ lower, upper, digits, symbols }).filter(([, on]) => on).map(([k]) => src[k]);
  if (!use.length) use.push(src.lower);
  const n = Math.max(use.length, Math.min(128, Math.round(length)));
  const all = use.join(''); const chars = use.map((set) => set[below(set.length)]);
  while (chars.length < n) chars.push(all[below(all.length)]);
  for (let i = chars.length - 1; i > 0; i--) { const j = below(i + 1); [chars[i], chars[j]] = [chars[j], chars[i]]; }
  return chars.join('');
}
/** A passphrase: `words` random words from `list`, joined, one capitalised, a digit added. */
export function makePassphrase(list, { words = 5, sep = '-', capital = true, digit = true } = {}) {
  const w = Array.from({ length: Math.max(3, Math.min(12, words)) }, () => list[below(list.length)]);
  if (capital) { const i = below(w.length); w[i] = w[i][0].toUpperCase() + w[i].slice(1); }
  if (digit) { const i = below(w.length); w[i] += String(below(10)); }
  return w.join(sep);
}

/**
 * How strong a password is: { bits (an estimate), label, score 0–4, hint }. Counts what it's made of and its length,
 * less for repeats, runs (abc, 123), keyboard rows and common passwords and words.
 */
export function strength(pw) {
  const s = String(pw ?? '');
  if (!s) return { bits: 0, label: 'None', score: 0, hint: '' };
  let pool = 0;
  if (/[a-z]/.test(s)) pool += 26; if (/[A-Z]/.test(s)) pool += 26; if (/\d/.test(s)) pool += 10; if (/[^A-Za-z0-9]/.test(s)) pool += 20;
  let bits = s.length * Math.log2(Math.max(pool, 2));
  const lower = s.toLowerCase(); let hint = '';
  if (COMMON.some((c) => lower.includes(c))) { bits = Math.min(bits, 18 + Math.max(0, s.length - 8) * 2); hint = 'It has a very common password or word in it.'; }
  if (/(.)\1{2,}/.test(s)) { bits *= 0.8; hint ||= 'Repeated characters make it easier to guess.'; }
  if (/(?:abc|bcd|cde|123|234|345|456|567|678|789|qwe|wer|ert|asd|sdf|zxc)/i.test(s)) { bits *= 0.85; hint ||= 'Runs like abc, 123 or qwe are easy to guess.'; }
  if (s.length < 12) hint ||= 'Longer is stronger: 16 characters or more.';
  const score = bits < 28 ? 0 : bits < 45 ? 1 : bits < 60 ? 2 : bits < 80 ? 3 : 4;
  return { bits: Math.round(bits), label: ['Very weak', 'Weak', 'OK', 'Strong', 'Very strong'][score], score, hint };
}
const COMMON = ['password', 'passw0rd', '123456', '12345678', 'qwerty', 'abc123', 'letmein', 'welcome', 'iloveyou', 'admin', 'monkey', 'dragon', 'football', 'baseball', 'sunshine', 'princess', 'login', 'master', 'shadow', '111111', '000000', 'trustno1', 'starwars', 'whatever', 'hello'];

// ---------- the state ----------
/**
 * An entry: { id, title, user, password, url, totp: null | { type, secret, digits, period, algorithm, counter, issuer,
 * account }, recovery: [{ code, used }], notes, fav, added, edited, copied }.
 */
export function newEntry(fields = {}, now = Date.now()) {
  const id = `p${now.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  return { id, title: '', user: '', password: '', url: '', totp: null, recovery: [], notes: '', fav: false, added: now, edited: now, ...fields };
}
export const normalState = (s) => ({ items: [], gone: {}, at: 0, ...(s ?? {}), items: (s?.items ?? []).map((e) => ({ recovery: [], totp: null, ...e, edited: e.edited ?? e.added ?? 0 })) });
export const mergeStates = (a, b) => mergeLists(normalState(a), normalState(b), ['items']);
export const sameState = (a, b) => JSON.stringify({ ...normalState(a), at: 0 }) === JSON.stringify({ ...normalState(b), at: 0 });

/** Recovery codes pasted (one per line, or separated by spaces or commas) → [{ code, used }]. */
export const parseRecovery = (text) => [...new Set(String(text ?? '').split(/[\n,;\t]+|\s{2,}/).map((x) => x.trim()).filter((x) => x.length >= 4))].map((code) => ({ code, used: false }));

/** The site an address is on: example.com. */
export function siteOf(url) {
  try { return new URL(/^[a-z]+:\/\//i.test(url) ? url : `https://${url}`).hostname.replace(/^www\./, ''); } catch { return ''; }
}

/** Entries in order (favorites first, then by title) and matching a search (title, user, site, notes). */
export function shown(items, q = '') {
  const n = q.trim().toLowerCase();
  return items.filter((e) => !n || [e.title, e.user, e.url, e.notes, e.totp?.issuer, e.totp?.account].some((x) => String(x ?? '').toLowerCase().includes(n)))
    .sort((a, b) => (b.fav ? 1 : 0) - (a.fav ? 1 : 0) || String(a.title || a.user).localeCompare(String(b.title || b.user)));
}

/** Logins with the same password: [[password, [entries]]] (for reuse warnings). */
export function reused(items) {
  const by = new Map();
  for (const e of items) if (e.password) by.set(e.password, [...(by.get(e.password) ?? []), e]);
  return [...by].filter(([, list]) => list.length > 1);
}
