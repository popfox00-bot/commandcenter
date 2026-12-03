// World's photos on all your devices (world-photos.js): up what's only here, down what's wanted and only in Saved
// Files, away what was removed; only with encryption on and unlocked; two devices' pins made one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { syncPhotos, canSync, mergeWorld, FOLDER, fileName } from '../web/apps/world/world-photos.js';

function fakes() {
  const drive = new Map(); let n = 0; const folders = [];
  const api = {
    folders: async () => folders,
    browse: async (id) => ({ files: [...drive.values()].filter((f) => f.folder === id) }),
    upload: async (file, from, folder) => { let f = folders.find((x) => x.name === folder); if (!f) { f = { id: `F${folders.length}`, name: folder, path: folder }; folders.push(f); } const id = `d${++n}`; drive.set(id, { id, name: file.name, folder: f.id, bytes: new Uint8Array(await file.arrayBuffer()), type: file.type }); return { id }; },
    download: async (id) => { const f = drive.get(id); return new File([f.bytes], f.name, { type: f.type }); },
    remove: async (id) => { drive.delete(id); },
  };
  const kept = new Map();
  const store = { get: async (k) => kept.get(k), set: async (k, v) => { kept.set(k, v); }, del: async (k) => { kept.delete(k); } };
  return { api, drive, kept, store };
}

test('only with encryption on and unlocked', () => {
  assert.deepEqual(canSync({ api: null }), { ok: false, why: 'none' });
  assert.deepEqual(canSync({ api: {}, header: null }), { ok: false, why: 'plain' });
  assert.deepEqual(canSync({ api: {}, header: {}, unlocked: false }), { ok: false, why: 'locked' });
  assert.deepEqual(canSync({ api: {}, header: {}, unlocked: true }), { ok: true });
});

test('a photo added on one device reaches the other; one removed goes from both', async () => {
  const a = fakes(); const b = { ...fakes(), api: a.api, drive: a.drive }; // (one Drive, two devices)
  const pin = { id: 'p1', name: 'Paris', photos: [{ id: 'x1', at: 1 }], addedAt: 1 };
  await a.store.set('world.photo.x1', new Blob(['jpegbytes'], { type: 'image/jpeg' }));
  const dataA = { pins: [structuredClone(pin)] };
  assert.deepEqual(await syncPhotos(a.api, dataA, { store: a.store }), { up: 1, down: 0, removed: 0, failed: 0 });
  assert.equal([...a.drive.values()][0].name, fileName('x1')); assert.equal((await a.api.folders())[0].name, FOLDER);
  assert.equal((await syncPhotos(a.api, dataA, { store: a.store })).up, 0, 'not twice');
  // The other device (its pin came with the layout): not fetched until wanted, then fetched.
  const dataB = { pins: [structuredClone(pin)] };
  assert.equal((await syncPhotos(b.api, dataB, { store: b.store, want: new Set() })).down, 0);
  assert.equal((await syncPhotos(b.api, dataB, { store: b.store, want: new Set(['x1']) })).down, 1);
  assert.equal(await (await b.store.get('world.photo.x1')).text(), 'jpegbytes');
  // Removed on B: gone from Drive and from B.
  dataB.pins[0].photos = []; dataB.removedPhotos = ['x1'];
  assert.equal((await syncPhotos(b.api, dataB, { store: b.store })).removed, 1);
  assert.equal(a.drive.size, 0); assert.equal(await b.store.get('world.photo.x1'), undefined);
});

test('two devices\' pins made one: both kept, the newer copy\'s notes, the photos of both, removals everywhere', () => {
  const mine = { pins: [{ id: 'a', name: 'A', notes: 'old', addedAt: 1, edited: 5, photos: [{ id: 'p1', at: 1 }] }, { id: 'b', name: 'B', addedAt: 2, photos: [] }], removed: [], removedPhotos: [] };
  const theirs = { pins: [{ id: 'a', name: 'A', notes: 'new', addedAt: 1, edited: 9, photos: [{ id: 'p2', at: 2 }] }, { id: 'c', name: 'C', addedAt: 3, photos: [] }], removed: ['b'], removedPhotos: [] };
  const m = mergeWorld(mine, theirs);
  assert.deepEqual(m.pins.map((p) => p.id).sort(), ['a', 'c']);
  const a = m.pins.find((p) => p.id === 'a'); assert.equal(a.notes, 'new'); assert.deepEqual(a.photos.map((x) => x.id), ['p1', 'p2']);
  assert.deepEqual(mergeWorld(m, { pins: m.pins, removedPhotos: ['p1'] }).pins.find((p) => p.id === 'a').photos.map((x) => x.id), ['p2']);
  assert.equal(mergeWorld(null, theirs), theirs); assert.equal(mergeWorld(mine, null), mine);
});
