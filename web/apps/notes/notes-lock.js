// Encrypted Notes: one password for every note you choose to lock. The password makes a key
// (PBKDF2-SHA-256 with a random salt) that encrypts those notes' text and files on the phone
// (AES-256-GCM). Only the salt and a small check value are kept (localStorage), never the password or
// the key. Unlock once and every encrypted note opens until the app is reloaded or closed, or Lock is
// tapped: the key lives in memory only. There's no way to get it back without the password.

const ROUNDS = 310_000;
const CHECK = 'command-center-notes';
const enc = new TextEncoder(); const dec = new TextDecoder();
const b64 = (bytes) => { const u = new Uint8Array(bytes); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const rand = (n) => crypto.getRandomValues(new Uint8Array(n));

async function deriveKey(password, salt, rounds) {
  const base = await crypto.subtle.importKey('raw', enc.encode(String(password)), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: rounds }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

/** Text or JSON-able value -> { iv, data } (both base64), sealed with `key`. */
export async function sealJSON(key, value) {
  const iv = rand(12);
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(value)));
  return { iv: b64(iv), data: b64(data) };
}
/** The value back from sealJSON (throws if the key is wrong or the data was changed). */
export async function openJSON(key, sealed) {
  return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(sealed.iv) }, key, unb64(sealed.data))));
}
/** A Blob -> { iv, data: ArrayBuffer, type } to keep in IndexedDB. */
export async function sealBlob(key, blob) {
  const iv = rand(12);
  return { iv, data: await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, await blob.arrayBuffer()), type: blob.type };
}
export async function openBlob(key, sealed) {
  return new Blob([await crypto.subtle.decrypt({ name: 'AES-GCM', iv: sealed.iv }, key, sealed.data)], { type: sealed.type ?? '' });
}

/** The Notes lock, its record kept in `storage` under `name`. */
export function makeNotesLock(storage = globalThis.localStorage, name = 'cc.notes.lock') {
  let key = null; let fails = 0; let waitUntil = 0;
  const read = () => { try { const v = JSON.parse(storage.getItem(name)); return v?.salt && v?.check ? v : null; } catch { return null; } };
  const waitLeft = (now = Date.now()) => Math.max(0, Math.ceil((waitUntil - now) / 1000));
  return {
    hasPassword: () => !!read(),
    /** What's kept (salt, rounds, check: no password, no key), for a backup; null with no password set. */
    record: () => read(),
    /** Take on a backup's record where none is set yet (that backup's password then unlocks here). → whether it was taken. */
    adopt(rec) { if (read() || !rec?.salt || !rec?.check) return false; storage.setItem(name, JSON.stringify(rec)); key = null; return true; },
    isUnlocked: () => !!key,
    /** The key while unlocked (null when locked). */
    key: () => key,
    lock: () => { key = null; },
    waitLeft,
    /** Set the password (4 characters at least) the first time; leaves Notes unlocked. */
    async setPassword(password) {
      if (String(password).length < 4) throw new Error('Use at least 4 characters.');
      if (read()) throw new Error('A password is already set.');
      const salt = rand(16);
      const k = await deriveKey(password, salt, ROUNDS);
      storage.setItem(name, JSON.stringify({ v: 1, salt: b64(salt), rounds: ROUNDS, check: await sealJSON(k, CHECK) }));
      key = k;
    },
    /** Right password: unlocked (true). Five wrong in a row: 30 seconds before the next try. */
    async unlock(password, now = Date.now()) {
      if (waitLeft(now)) return false;
      const v = read(); if (!v) return false;
      const k = await deriveKey(password, unb64(v.salt), v.rounds ?? ROUNDS);
      try { if (await openJSON(k, v.check) === CHECK) { key = k; fails = 0; return true; } } catch { /* wrong password */ }
      if (++fails >= 5) { fails = 0; waitUntil = now + 30_000; }
      return false;
    },
  };
}

/** The key a record and its password make (a backup's, say), or null when the password is wrong. */
export async function keyFromRecord(rec, password) {
  const mem = new Map(); const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)) };
  storage.setItem('cc.notes.lock', JSON.stringify(rec));
  const l = makeNotesLock(storage); return (await l.unlock(password)) ? l.key() : null;
}
