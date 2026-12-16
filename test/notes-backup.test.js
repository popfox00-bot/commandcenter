// Notes ⇄ Saved Files (web/apps/notes/notes-backup.js): every note, its photos and files, backed up and restored on
// another device; encrypted notes stay encrypted, and open with that device's own password after a restore.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { backUpNotes, findBackup, restoreNotes, mergeNotes, packRecord, unpackRecord, INDEX_FILE } from '../web/apps/notes/notes-backup.js';
import { makeNotesLock, sealJSON, openJSON, sealBlob, openBlob } from '../web/apps/notes/notes-lock.js';
import { toBase64, fromBase64 } from '../web/lib/saved-files.js';

const memStore = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
const memIdb = () => { const m = new Map(); return { get: async (k) => m.get(k), set: async (k, v) => { m.set(k, v); }, keys: async () => [...m.keys()], del: async (k) => { m.delete(k); }, m }; };
// (Saved Files stood in for: files by name in folders, same names replaced.)
function fakeDrive() {
  const files = []; let n = 0;
  const api = {
    async upload(file, from, folder) { const old = files.findIndex((f) => f.name === file.name && f.folder === folder); const f = { id: `f${++n}`, name: file.name, folder, bytes: new Uint8Array(await file.arrayBuffer()), type: file.type }; if (old >= 0) files.splice(old, 1, f); else files.push(f); return f; },
    async download(id) { const f = files.find((x) => x.id === id); return new File([f.bytes], f.name, { type: f.type }); },
    async remove(id) { files.splice(files.findIndex((x) => x.id === id), 1); },
  };
  const lib = { toBase64, fromBase64, filesIn: async (a, folder) => files.filter((f) => f.folder === folder).map(({ id, name }) => ({ id, name })) };
  return { api, lib, files };
}

test('a record (photo, encrypted file) to JSON and back', async () => {
  const lib = { toBase64, fromBase64 };
  const back = await unpackRecord(lib, JSON.parse(JSON.stringify(await packRecord(lib, { blob: new Blob(['hello'], { type: 'text/plain' }), at: 5 }))));
  assert.equal(await back.blob.text(), 'hello'); assert.equal(back.blob.type, 'text/plain'); assert.equal(back.at, 5);
  const lock = makeNotesLock(memStore()); await lock.setPassword('river42');
  const sealed = { sealed: true, blob: await sealBlob(lock.key(), new Blob(['secret'], { type: 'image/gif' })) };
  const s2 = await unpackRecord(lib, JSON.parse(JSON.stringify(await packRecord(lib, sealed))));
  assert.equal(await (await openBlob(lock.key(), s2.blob)).text(), 'secret');
});

test('merging two copies: a note on both keeps the newer one', () => {
  const m = mergeNotes([{ id: 'a', updated: 5, title: 'here' }, { id: 'b', updated: 9, title: 'b here' }], [{ id: 'a', updated: 7, title: 'there' }, { id: 'b', updated: 3, title: 'b there' }, { id: 'c', updated: 1, title: 'c' }]);
  assert.deepEqual(m.map((n) => n.title).sort(), ['b here', 'c', 'there']);
});

test('backed up on one device, restored on another with its own Notes password: the encrypted note opens with that one', async () => {
  const { api, lib, files } = fakeDrive();
  // Device A: a plain note with a file, an encrypted note with a file.
  const lockA = makeNotesLock(memStore()); await lockA.setPassword('river42');
  const idbA = memIdb();
  await idbA.set('notes.file.f1', { blob: new Blob(['plain file'], { type: 'text/plain' }), at: 1 });
  await idbA.set('notes.file.f2', { sealed: true, blob: await sealBlob(lockA.key(), new Blob(['secret file'], { type: 'text/plain' })), at: 1 });
  await idbA.set('notes.v1', { notes: [
    { id: 'n1', title: 'Groceries', body: 'milk', files: [{ id: 'f1' }], updated: 10 },
    { id: 'n2', title: 'Bank PINs', locked: true, updated: 11, sealed: await sealJSON(lockA.key(), { body: 'Card 7319', files: [{ id: 'f2' }] }) },
  ] });
  const r = await backUpNotes({ idb: idbA, notesKey: 'notes.v1', lockRecord: lockA.record(), api, lib });
  assert.deepEqual([r.notes, r.records, r.skipped.length], [2, 2, 0]);
  assert.ok(files.some((f) => f.name === INDEX_FILE));
  assert.ok(!files.map((f) => new TextDecoder().decode(f.bytes)).join('').includes('7319'), 'the encrypted note stays encrypted in the backup');
  // Device B: its own password, its own note.
  const lockB = makeNotesLock(memStore()); await lockB.setPassword('otter77');
  const idbB = memIdb(); await idbB.set('notes.v1', { notes: [{ id: 'n9', title: 'Mine', body: 'b', updated: 1 }] });
  const found = await findBackup({ api, lib });
  await assert.rejects(restoreNotes({ found, idb: idbB, notesKey: 'notes.v1', lock: lockB, api, lib, askPassword: async () => 'wrong' }), /isn't the backup's Notes password/);
  const out = await restoreNotes({ found, idb: idbB, notesKey: 'notes.v1', lock: lockB, api, lib, askPassword: async () => 'river42' });
  assert.deepEqual([out.notes, out.records, out.adopted], [2, 2, false]);
  const notes = (await idbB.get('notes.v1')).notes; assert.deepEqual(notes.map((n) => n.title).sort(), ['Bank PINs', 'Groceries', 'Mine']);
  const pins = notes.find((n) => n.id === 'n2');
  assert.equal((await openJSON(lockB.key(), pins.sealed)).body, 'Card 7319', 'now opens with device B\'s password');
  assert.equal(await (await openBlob(lockB.key(), (await idbB.get('notes.file.f2')).blob)).text(), 'secret file');
  assert.equal(await (await idbB.get('notes.file.f1')).blob.text(), 'plain file');
  // Device C: no Notes password yet: it takes on the backup's.
  const lockC = makeNotesLock(memStore()); const idbC = memIdb();
  const c = await restoreNotes({ found, idb: idbC, notesKey: 'notes.v1', lock: lockC, api, lib, askPassword: async () => { throw new Error('not asked'); } });
  assert.equal(c.adopted, true); assert.ok(await lockC.unlock('river42'));
  assert.equal((await openJSON(lockC.key(), (await idbC.get('notes.v1')).notes.find((n) => n.id === 'n2').sealed)).body, 'Card 7319');
});
