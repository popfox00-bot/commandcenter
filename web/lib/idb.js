// Tiny IndexedDB key-value store (one object store). Used to autosave work in progress, since iOS
// can close a home-screen app in the background at any time. Every call fails soft: storage can be
// unavailable (private mode, quota), and the app must keep working without it.
//
// The connection comes back by itself: iPhone Safari can cut a page's database connection (under memory
// pressure: a big upload, many photos at once), after which every request on it fails until the page is
// reloaded. So a connection that's closed, or a request that fails because of it, opens a fresh one and
// tries once more. `idb.read` and `idb.list` are the strict ones: they throw when the store can't be read,
// so "couldn't read it" is never taken for "nothing kept" (Socials, the scanner).

import { localSave } from './progress.js';

const DB = 'command-center';
const STORE = 'kv';
let dbPromise = null;
let opens = 0; // (how many times a connection has been opened: for the tests)

function open() {
  if (dbPromise) return dbPromise;
  const mine = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => {
      const db = req.result; opens++;
      // (Closed by the browser, or another tab upgrading it: the next request opens a fresh one.)
      const forget = () => { if (dbPromise === mine) dbPromise = null; };
      db.onclose = forget;
      db.onversionchange = () => { forget(); db.close(); };
      resolve(db);
    };
    req.onerror = () => reject(req.error);
  });
  // (A connection that couldn't be opened isn't kept: the next request tries again.)
  mine.catch(() => { if (dbPromise === mine) dbPromise = null; });
  dbPromise = mine;
  return mine;
}

/** Whether an error means the connection itself is gone (so a fresh one may work), not the request. */
const lostConnection = (e) => {
  const n = e?.name ?? ''; const m = String(e?.message ?? '');
  return n === 'InvalidStateError' || n === 'UnknownError' || n === 'TransactionInactiveError' || /connection.*(lost|closed|closing)|database.*clos/i.test(m);
};

function once(mode, fn) {
  return open().then((db) => new Promise((resolve, reject) => {
    let tx;
    try { tx = db.transaction(STORE, mode); } catch (e) { reject(e); return; } // (a closing connection throws here)
    let req;
    try { req = fn(tx.objectStore(STORE)); } catch (e) { reject(e); return; }
    tx.oncomplete = () => resolve(req?.result);
    tx.onerror = () => reject(tx.error ?? req?.error);
    tx.onabort = () => reject(tx.error ?? Object.assign(new Error('The database connection was closed.'), { name: 'UnknownError' }));
  }));
}

/** A request, and once more on a fresh connection if the connection was lost. */
async function run(mode, fn) {
  // (A write is a change saved on this phone: the top bar's Saved pill, lib/progress.js.)
  const saved = mode === 'readwrite' ? localSave() : null;
  try { const out = await attempt(mode, fn); saved?.(true); return out; } catch (e) { saved?.(false, e?.name === 'QuotaExceededError' ? 'This phone\'s storage for the app is full' : 'Couldn\'t save on this phone'); throw e; }
}
async function attempt(mode, fn) {
  try { return await once(mode, fn); } catch (e) {
    if (!lostConnection(e)) throw e;
    dbPromise = null;
    return once(mode, fn);
  }
}

export const idb = {
  get: (key) => run('readonly', (s) => s.get(key)).catch(() => undefined),
  set: (key, value) => run('readwrite', (s) => s.put(value, key)).catch(() => false),
  del: (key) => run('readwrite', (s) => s.delete(key)).catch(() => false),
  /** Every key stored (for Settings → Storage). */
  keys: () => run('readonly', (s) => s.getAllKeys()).then((k) => k ?? []).catch(() => []),
  /** A value, or undefined when there's none; throws when the store can't be read. */
  read: (key) => run('readonly', (s) => s.get(key)),
  /** Every key; throws when the store can't be read. */
  list: () => run('readonly', (s) => s.getAllKeys()).then((k) => k ?? []),
  /** Writes; throws when it can't be written. */
  write: (key, value) => run('readwrite', (s) => s.put(value, key)).then(() => true),
};

/** For the tests: the connection as it is now (or null), and how many have been opened. */
export const idbDebug = { connection: () => dbPromise, opens: () => opens };
