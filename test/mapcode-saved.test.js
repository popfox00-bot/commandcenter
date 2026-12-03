// Map Art Builder → 🕘 Recent codes (mapcode-saved.js): remembered here, as text files in Saved Files, both ways.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import * as recent from '../web/apps/minecraft/mapcode-saved.js';

let mem;
beforeEach(() => { mem = new Map(); globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) }; });
/** A stand-in Saved Files (a folder by name, files in it). */
function drive() {
  const files = []; const folders = []; let n = 0;
  return {
    files,
    upload: async (file, from, folder) => { let f = folders.find((x) => x.name === folder); if (!f) { f = { id: `d${++n}`, name: folder, path: folder }; folders.push(f); } for (let i = files.length - 1; i >= 0; i--) if (files[i].folder === f.id && files[i].name === file.name) files.splice(i, 1); const x = { id: `f${++n}`, name: file.name, text: await file.text(), folder: f.id }; files.push(x); return { id: x.id, name: x.name }; },
    folders: async () => folders,
    browse: async (id) => ({ files: files.filter((f) => f.folder === id).map(({ id: i, name }) => ({ id: i, name })), folders: [], path: [] }),
    download: async (id) => { const f = files.find((x) => x.id === id); return new File([f.text], f.name, { type: 'text/plain' }); },
    remove: async (id) => { const i = files.findIndex((x) => x.id === id); if (i >= 0) files.splice(i, 1); },
  };
}

test('a copied code remembered with its name and upload date (not the picture), newest first, once; its file reads back', () => {
  const at = new Date(2026, 11, 2, 14, 5).getTime();
  const e = recent.remember({ name: 'beach.jpg', at, pieces: ['1.2.abcd.丂丄', '2.2.abcd.丅'], info: '64 × 36 · 12 kinds · flat' });
  assert.equal(e.name, 'beach'); assert.match(e.file, /^beach 2026-12-02 1405 [0-9a-z]{4}\.txt$/); assert.notEqual(recent.fileName({ ...e, id: 'cxyz9' }), e.file, 'two codes of one upload: two files'); assert.deepEqual(e.pieces, ['/mapart:build 1.2.abcd.丂丄', '/mapart:build 2.2.abcd.丅']);
  recent.remember({ name: 'logo.png', at: at + 1000, pieces: ['/mapart:build 乀'] });
  assert.deepEqual(recent.list().map((x) => x.name), ['logo', 'beach']);
  recent.remember({ name: 'beach.jpg', at, pieces: ['1.2.abcd.丂丄', '2.2.abcd.丅'] }); assert.deepEqual(recent.list().map((x) => x.name), ['beach', 'logo'], 'the same commands: moved up, not twice');
  const text = recent.toText(e);
  assert.match(text, /^Map Art code: beach\nUploaded: 2026-12-02 14:05\nAbout: 64 × 36 · 12 kinds · flat\nPaste each of these 2 commands/);
  assert.deepEqual(recent.fromText(text), { name: 'beach', at, info: '64 × 36 · 12 kinds · flat', pieces: e.pieces });
  assert.equal(recent.fromText('nothing here'), null);
  assert.ok(!JSON.stringify(recent.list()).includes('data:image'), 'no picture kept');
});

test('two devices through Saved Files: one sends its codes, the other gets them; a delete removes the Drive file', async () => {
  const d = drive();
  recent.remember({ name: 'castle', at: Date.UTC(2026, 10, 30), pieces: ['/mapart:build 丁'] });
  assert.deepEqual(await recent.sync(d), { sent: 1, got: 0 }); assert.equal(d.files.length, 1); assert.equal(recent.list()[0].synced, true);
  assert.deepEqual(await recent.sync(d), { sent: 0, got: 0 }, 'nothing twice');
  // The other device: its own code goes up, the castle comes down.
  mem = new Map(); recent.remember({ name: 'dog', at: Date.UTC(2026, 11, 1), pieces: ['/mapart:build 乙'] });
  assert.deepEqual(await recent.sync(d), { sent: 1, got: 1 });
  assert.deepEqual(recent.list().map((x) => x.name), ['dog', 'castle']); assert.equal(recent.list()[1].pieces[0], '/mapart:build 丁');
  await recent.remove(recent.list()[1].id, d); assert.deepEqual(d.files.map((f) => f.name.split(' ')[0]), ['dog']); assert.equal(recent.list().length, 1);
  // Offline: kept here, sent next time.
  recent.remember({ name: 'tree', at: Date.now(), pieces: ['/mapart:build 九'] });
  await assert.rejects(recent.sync({ ...d, upload: async () => { throw new Error('offline'); } }), /offline/);
  assert.equal(recent.list().find((x) => x.name === 'tree').synced, false);
  assert.equal((await recent.sync(d)).sent, 1);
});
