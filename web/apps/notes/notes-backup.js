// Notes ⇄ Saved Files: every note (an encrypted one still encrypted with your Notes password), its photos, voice memos
// and files, backed up to Saved Files' "Notes backup" folder, and restored on any device.
//
// The folder holds `notes.ccnotes.json` (the notes as kept on the phone, and the Notes lock's record: its salt and a
// check value, never the password or the key, so the same password opens the encrypted ones anywhere) and one file
// a photo, memo or file (`<its key>.json`). Saved Files' own encryption, when it's on, encrypts each file in Drive too.
// Restoring merges: a note on both sides keeps the newer copy. A device with its own, different Notes password asks
// for the backup's once and encrypts the backup's encrypted notes again with its own.
import { openJSON, sealJSON, openBlob, sealBlob, keyFromRecord } from './notes-lock.js';

export const BACKUP_FOLDER = 'Notes backup';
export const INDEX_FILE = 'notes.ccnotes.json';
export const FORMAT = 'cc-notes';
const REC = /^notes\.(photo|memo|file)\./;
/** A record's file in Saved Files is at most this big as JSON (Saved Files takes 25 MB a file; base64 makes it a third bigger). */
export const MAX_RECORD = 24 * 1024 * 1024;

const b64 = async (lib, bytes, type = '') => lib.toBase64(new Blob([bytes], { type }));
const unb64 = async (lib, s) => new Uint8Array(await lib.fromBase64(s).arrayBuffer());

/** A photo/memo/file record as JSON: Blobs and encrypted parts ({ iv, data }) as base64. */
export async function packRecord(lib, rec) {
  const out = {};
  for (const [k, v] of Object.entries(rec ?? {})) {
    if (v instanceof Blob) out[k] = { $blob: await b64(lib, v), type: v.type };
    else if (v && v.iv && v.data) out[k] = { $sealed: { iv: await b64(lib, v.iv), data: await b64(lib, v.data), type: v.type ?? '' } };
    else out[k] = v;
  }
  return out;
}
/** Back from packRecord. */
export async function unpackRecord(lib, rec) {
  const out = {};
  for (const [k, v] of Object.entries(rec ?? {})) {
    if (v?.$blob != null) out[k] = new Blob([await unb64(lib, v.$blob)], { type: v.type ?? '' });
    else if (v?.$sealed) out[k] = { iv: await unb64(lib, v.$sealed.iv), data: (await unb64(lib, v.$sealed.data)).buffer, type: v.$sealed.type };
    else out[k] = v;
  }
  return out;
}

/**
 * Back up: `idb` (the app's store), `notesKey` (where the notes are), `lockRecord` (the Notes lock's record or null),
 * `api` (Saved Files), `lib` (saved-files.js). → { notes, records, skipped: [keys too big] }.
 */
export async function backUpNotes({ idb, notesKey, lockRecord, api, lib, onProgress = () => {} }) {
  const stored = (await idb.get(notesKey))?.notes ?? [];
  const keys = (await idb.keys()).map(String).filter((k) => REC.test(k));
  const records = []; const skipped = [];
  for (const [i, k] of keys.entries()) {
    onProgress(`Backing up ${i + 1} of ${keys.length} photos, memos and files…`, i, keys.length + 1);
    const text = JSON.stringify(await packRecord(lib, await idb.get(k)));
    if (text.length > MAX_RECORD) { skipped.push(k); continue; }
    await api.upload(new File([text], `${k}.json`, { type: 'application/json' }), 'Notes', BACKUP_FOLDER);
    records.push(k);
  }
  onProgress('Saving the list of notes…', keys.length, keys.length + 1);
  const index = { format: FORMAT, version: 1, at: Date.now(), lock: lockRecord ?? null, notes: stored, records };
  await api.upload(new File([JSON.stringify(index)], INDEX_FILE, { type: 'application/json' }), 'Notes', BACKUP_FOLDER);
  // (Files left from an earlier backup, of things since deleted: removed.)
  try {
    const keep = new Set([INDEX_FILE, ...records.map((k) => `${k}.json`)]);
    for (const f of await lib.filesIn(api, BACKUP_FOLDER)) if (!keep.has(f.name)) await api.remove(f.id).catch(() => {});
  } catch { /* tidying only */ }
  return { notes: stored.length, records: records.length, skipped };
}

/** The backup's index in Saved Files, or null: { index, files (the folder's, by name) }. */
export async function findBackup({ api, lib }) {
  const files = await lib.filesIn(api, BACKUP_FOLDER);
  const f = files.find((x) => x.name === INDEX_FILE); if (!f) return null;
  const index = JSON.parse(await (await api.download(f.id)).text());
  if (index?.format !== FORMAT || !Array.isArray(index.notes)) throw new Error('That isn\'t a Notes backup.');
  return { index, files: new Map(files.map((x) => [x.name, x])) };
}

/** Two copies of the notes (as kept) merged: a note on both sides keeps the newer copy. → the notes. */
export function mergeNotes(here, there) {
  const by = new Map(here.map((n) => [n.id, n]));
  for (const n of there) { const h = by.get(n.id); if (!h || (n.updated ?? 0) > (h.updated ?? 0)) by.set(n.id, n); }
  return [...by.values()];
}

/**
 * Restore a backup found with findBackup. `lock` is this device's Notes lock; `askPassword(why)` → the backup's Notes
 * password (asked only when this device has its own, different password and the backup has encrypted notes).
 * → { notes (in the backup), records, adopted (this device took on the backup's password) }.
 */
export async function restoreNotes({ found, idb, notesKey, lock, api, lib, askPassword, onProgress = () => {} }) {
  const { index, files } = found;
  const locked = index.notes.filter((n) => n.locked);
  let rekey = null; let adopted = false;
  if (index.lock && locked.length) {
    const mine = lock.record();
    if (!mine) adopted = lock.adopt(index.lock);
    else if (mine.salt !== index.lock.salt || mine.check?.data !== index.lock.check?.data) {
      // (This device has its own Notes password: the backup's encrypted notes are opened with the backup's and
      // encrypted again with this one's, so this device's password opens them all.)
      if (!lock.isUnlocked()) throw new Error('Unlock your notes here first (🔒 Unlock), then restore.');
      const pw = await askPassword(`The backup's encrypted notes have their own Notes password. Type it to bring them in (they'll then open with this device's).`);
      if (pw == null) throw new Error('Not restored.');
      const from = await keyFromRecord(index.lock, pw); if (!from) throw new Error('That isn\'t the backup\'s Notes password.');
      rekey = { from, to: lock.key() };
    }
  }
  let n = 0;
  for (const k of index.records ?? []) {
    onProgress(`Restoring ${++n} of ${index.records.length} photos, memos and files…`, n - 1, index.records.length);
    const f = files.get(`${k}.json`); if (!f) continue;
    let rec = await unpackRecord(lib, JSON.parse(await (await api.download(f.id)).text()));
    if (rekey && rec.sealed) { const out = { sealed: true }; for (const [kk, v] of Object.entries(rec)) out[kk] = v?.iv && v?.data ? await sealBlob(rekey.to, await openBlob(rekey.from, v)) : v; rec = out; }
    await idb.set(k, rec);
  }
  let theirs = index.notes;
  if (rekey) theirs = await Promise.all(theirs.map(async (x) => (x.locked && x.sealed ? { ...x, sealed: await sealJSON(rekey.to, await openJSON(rekey.from, x.sealed)) } : x)));
  const here = (await idb.get(notesKey))?.notes ?? [];
  await idb.set(notesKey, { notes: mergeNotes(here, theirs) });
  return { notes: index.notes.length, records: n, adopted };
}
