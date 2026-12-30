// Every add-on's guide: written from its card; a book the first time one of its items is in a player's inventory;
// /instructions <pack> (the command registered by whichever pack starts first, each pack answering for itself).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { register } from 'node:module';
import { pathToFileURL } from 'node:url';
import { ADDONS } from '../web/apps/minecraft/addons.js';

const A = resolve(import.meta.dirname, '../web/apps/minecraft/addons');
const runtime = readFileSync(resolve(import.meta.dirname, '../scripts/cc-guide-runtime.js'), 'utf8');

test('each pack carries the shared guide runtime and a guide written from its card', async () => {
  for (const a of ADDONS) {
    assert.equal(readFileSync(join(A, a.dir, 'BP/scripts/cc-guide.js'), 'utf8'), runtime, `${a.dir}: the same runtime`);
    const { GUIDE } = await import(pathToFileURL(join(A, a.dir, 'BP/scripts/guide.js')).href);
    assert.equal(GUIDE.title, a.title); assert.equal(GUIDE.howTo.length, a.howTo.length); assert.ok(GUIDE.install.some((l) => l.includes(`/instructions ${GUIDE.key}`)));
    assert.match(readFileSync(join(A, a.dir, 'BP/scripts/main.js'), 'utf8'), /import '\.\/cc-guide\.js';/);
    assert.ok(JSON.parse(readFileSync(join(A, a.dir, 'files.json'), 'utf8')).files.includes('BP/scripts/guide.js'));
  }
});

const fakeUrl = pathToFileURL(resolve(import.meta.dirname, 'helpers/fake-minecraft.js')).href;
register(`data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, n) { if (s.startsWith('@minecraft/')) return { url: ${JSON.stringify(fakeUrl)}, shortCircuit: true }; return n(s, c); }`)}`);
const mc = await import(fakeUrl);
const G1 = await import(pathToFileURL(join(A, 'tycoon/BP/scripts/cc-guide.js')).href);
await import(pathToFileURL(join(A, 'structures/BP/scripts/cc-guide.js')).href);
const { world, system, Dimension, Player, ItemStack } = mc;

test('a book: pages of at most 240 characters; given the first time a pack\'s item is carried (once); /instructions Tycoon gives Tycoon\'s, Structures\'s pack gives its own', () => {
  const pages = G1.guidePages(); assert.ok(pages.length >= 4); assert.ok(pages.every((p) => p.length <= 240), 'pages fit'); assert.match(pages[0], /Tycoon/);
  assert.deepEqual(G1.paginate('one two three four five', 9), ['one two', 'three', 'four five']);
  assert.deepEqual(G1.volumes(Array.from({ length: 81 }, (_, i) => i)).map((v) => v.length), [50, 31], 'a book holds 50 pages: past that, a second volume');
  assert.ok(system.commands['cc:instructions'], 'registered once'); assert.deepEqual(system.enums['cc:pack'], G1.PACKS);
  world.players.length = 0; world.props.clear(); const dim = new Dimension('g-0', 'minecraft:air'); const p = new Player(dim, { x: 0, y: 64, z: 0 });
  p.inv[3] = new ItemStack('tycoon:money_miner'); system.tick(40);
  const books = () => p.bag.filter((i) => i.typeId === 'minecraft:writable_book');
  assert.equal(books().length, 1); assert.match(books()[0].nameTag, /Tycoon Guide/); system.tick(40); assert.equal(books().length, 1, 'once');
  const res = system.commands['cc:instructions'].cb({ sourceEntity: p }, 'Structures'); assert.equal(res.status, 0); system.tick(3);
  assert.equal(books().length, 2); assert.match(books()[1].nameTag, /Structures Guide/);
  system.commands['cc:instructions'].cb({ sourceEntity: p }, undefined); system.tick(3); assert.ok(p.messages.some((m) => /\/instructions Tycoon/.test(m)) && p.messages.some((m) => /\/instructions Structures/.test(m)), 'the list, from each pack');
});
