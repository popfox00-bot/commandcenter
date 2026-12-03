// Your layout on all your devices (layout-sync.js): sent when changed here, taken when changed elsewhere.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { syncLayout, gather, KEYS } from '../web/lib/layout-sync.js';

let mem;
beforeEach(() => { mem = new Map(); globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) }; });
function drive() {
  const files = []; const folders = []; let n = 0;
  return {
    files,
    upload: async (file, from, folder) => { let f = folders.find((x) => x.name === folder); if (!f) { f = { id: `d${++n}`, name: folder }; folders.push(f); } for (let i = files.length - 1; i >= 0; i--) if (files[i].folder === f.id && files[i].name === file.name) files.splice(i, 1); files.push({ id: `f${++n}`, name: file.name, text: await file.text(), folder: f.id }); return {}; },
    folders: async () => folders, browse: async (id) => ({ files: files.filter((f) => f.folder === id).map(({ id: i, name }) => ({ id: i, name })) }),
    download: async (id) => new File([files.find((f) => f.id === id).text], 'x'),
  };
}

test('two devices: a change on one is sent and taken by the other; then the other\'s change comes back; worlds only added to', async () => {
  const d = drive();
  // Phone: its layout (home order, a hidden app, Minecraft in Productivity, the Dock, a world).
  mem.set('cc.home.order', '["minecraft","notes"]'); mem.set('cc.home.hidden', '["rap"]'); mem.set('cc.home.cats', '{"minecraft":"productivity"}'); mem.set('cc.dock', '["notes","clock","minecraft","calculator"]');
  mem.set('cc.worldatlas.worlds', JSON.stringify([{ id: 'main', name: 'My world', db: 'worldatlas' }, { id: 'w1', name: 'Hardcore', db: 'worldatlas-w1', seed: '12345' }]));
  assert.equal(await syncLayout(d, 1000), 'sent');
  const sent = JSON.parse(d.files[0].text); assert.equal(sent.format, 'command-center-layout'); assert.deepEqual(Object.keys(sent.data).sort(), ['cc.dock', 'cc.home.cats', 'cc.home.hidden', 'cc.home.order', 'cc.worldatlas.worlds']);
  assert.equal(await syncLayout(d, 2000), 'same', 'nothing new');
  const phone = mem;
  // PC: its own world only; it takes the phone's layout (its world kept too).
  mem = new Map(); mem.set('cc.worldatlas.worlds', JSON.stringify([{ id: 'main', name: 'My world', db: 'worldatlas' }, { id: 'w2', name: 'Island', db: 'worldatlas-w2', seed: '5' }]));
  mem.set('cc.home.order', '["notes","files"]'); // (its untouched defaults: not sent over the phone's)
  assert.equal(await syncLayout(d, 3000), 'taken');
  assert.equal(mem.get('cc.home.hidden'), '["rap"]'); assert.equal(mem.get('cc.home.cats'), '{"minecraft":"productivity"}');
  assert.deepEqual(JSON.parse(mem.get('cc.worldatlas.worlds')).map((w) => w.name), ['My world', 'Hardcore', 'Island']);
  // The PC hides another app: sent; the phone takes it.
  mem.set('cc.home.hidden', '["rap","units"]'); assert.equal(await syncLayout(d, 4000), 'sent');
  mem = phone; assert.equal(await syncLayout(d, 5000), 'taken'); assert.equal(mem.get('cc.home.hidden'), '["rap","units"]');
  assert.ok(KEYS.includes('cc.mapart.options') && KEYS.includes('cc.dock.mode'));
});
