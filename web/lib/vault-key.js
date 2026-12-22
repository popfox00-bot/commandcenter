// The Vault's data key: one random AES-256-GCM key that encrypts what Vault apps keep on this phone (Links). It's
// never stored as it is: it's kept locked ("wrapped") with a key made from the Vault's password (PBKDF2-SHA-256,
// 310,000 rounds, its own salt), and, where the Vault's Face ID passkey can keep a secret, by that too. It's opened
// when the Vault is (hidden-lock.js calls unlockWithPassword or unlockWithSecret), kept for this tab while the Vault
// stays open (session storage, as the Vault's own open state is), and forgotten when it's locked.

const WRAP = 'cc.vault.keywrap';   // localStorage: { v, salt, rounds, iv, ct } (the data key, wrapped by the password)
const SESSION = 'cc.vault.k';      // sessionStorage: the data key while the Vault's open (base64)
const ROUNDS = 310_000;

const b64 = (bytes) => { const u = new Uint8Array(bytes); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const enc = new TextEncoder(); const dec = new TextDecoder();

async function kek(password, salt, rounds) {
  const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: rounds }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
const readWrap = () => { try { const v = JSON.parse(localStorage.getItem(WRAP) ?? 'null'); return v?.ct ? v : null; } catch { return null; } };
const keep = (raw) => { try { sessionStorage.setItem(SESSION, b64(raw)); } catch { /* private mode */ } };

/** Whether a data key has been made (with the Vault's password) on this phone. */
export const hasKey = () => !!readWrap();
/** Whether the data key is open in this tab (the Vault was opened with its password, or a Face ID that keeps it). */
export const isUnlocked = () => { try { return !!sessionStorage.getItem(SESSION); } catch { return false; } };
/** The data key, as text (to keep with Face ID), while it's open; else null. */
export const secret = () => { try { return sessionStorage.getItem(SESSION); } catch { return null; } };
/** Forgotten in this tab (the Vault locked). */
export function forget() { try { sessionStorage.removeItem(SESSION); } catch { /* private mode */ } }

/**
 * Opened with the Vault's password (already checked right by the lock): the data key unwrapped, or made the first
 * time (and wrapped with it). Resolves true when it's open.
 */
export async function unlockWithPassword(password) {
  const w = readWrap();
  if (!w) {
    const raw = crypto.getRandomValues(new Uint8Array(32));
    const salt = crypto.getRandomValues(new Uint8Array(16)); const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await kek(password, salt, ROUNDS), raw);
    localStorage.setItem(WRAP, JSON.stringify({ v: 1, salt: b64(salt), rounds: ROUNDS, iv: b64(iv), ct: b64(ct) }));
    keep(raw); return true;
  }
  try {
    const raw = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(w.iv) }, await kek(password, unb64(w.salt), w.rounds ?? ROUNDS), unb64(w.ct));
    keep(raw); return true;
  } catch { return false; }
}

/** Opened with the key itself (as Face ID gives it back, from `secret()` when it was set up). */
export function unlockWithSecret(s) {
  try { if (!s || unb64(s).length !== 32) return false; sessionStorage.setItem(SESSION, s); return true; } catch { return false; }
}

async function aes() { const s = secret(); if (!s) throw new Error('The Vault is locked.'); return crypto.subtle.importKey('raw', unb64(s), 'AES-GCM', false, ['encrypt', 'decrypt']); }

/** Something kept, encrypted with the data key: { v, iv, ct } (JSON inside). */
export async function seal(value) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aes(), enc.encode(JSON.stringify(value)));
  return { v: 1, iv: b64(iv), ct: b64(ct) };
}
/** Opened again (throws if the key's not open or it isn't this key's). */
export async function open(box) {
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(box.iv) }, await aes(), unb64(box.ct));
  return JSON.parse(dec.decode(pt));
}

/** A wrapped key (as kept here or with a synced file) opened with a password: the key (base64), or null. */
export async function unwrap(w, password) {
  if (!w?.ct) return null;
  try { return b64(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(w.iv) }, await kek(password, unb64(w.salt), w.rounds ?? ROUNDS), unb64(w.ct))); } catch { return null; }
}
/** Whether `password` opens this phone's wrapped key (it's this phone's Vault password). */
export async function passwordOpensLocal(password) { const w = readWrap(); return !w || !!(await unwrap(w, password)); }
/** Something sealed with another key (base64) opened. */
export async function openWith(rawB64, box) {
  const k = await crypto.subtle.importKey('raw', unb64(rawB64), 'AES-GCM', false, ['decrypt']);
  return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(box.iv) }, k, unb64(box.ct))));
}
/** Another device's key taken as this phone's (wrapped with this phone's Vault password), open now. */
export async function adopt(rawB64, password) {
  const salt = crypto.getRandomValues(new Uint8Array(16)); const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await kek(password, salt, ROUNDS), unb64(rawB64));
  localStorage.setItem(WRAP, JSON.stringify({ v: 1, salt: b64(salt), rounds: ROUNDS, iv: b64(iv), ct: b64(ct) }));
  sessionStorage.setItem(SESSION, rawB64);
}
