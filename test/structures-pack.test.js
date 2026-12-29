// The Structures add-on (web/apps/minecraft/addons/structures): select a build with the Builder's Wand, save it, and
// have it build itself up elsewhere: at once in Creative; in Survival only from what you carry, over clear ground,
// without what no item makes, chests empty. Run against a stand-in for Minecraft's script API.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { register } from 'node:module';
import { pathToFileURL } from 'node:url';
import { NS, WAND } from '../web/apps/minecraft/addons/structures/BP/scripts/data.js';
import { boxOf, tooBig, boxEdges, turned, needs, missing, buildSeconds, listOf } from '../web/apps/minecraft/addons/structures/BP/scripts/logic.js';

const ROOT = resolve(import.meta.dirname, '../web/apps/minecraft/addons/structures');
const read = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));
const info = read('files.json');

test('the pack: stable script modules, the wand with its icon and recipe, its version in its name; alongside the other packs', () => {
  const bp = read('BP/manifest.json'); assert.deepEqual(bp.dependencies.filter((d) => d.module_name && d.version.includes('beta')), []);
  assert.match(bp.header.name, /^Structures v1\.3\.2$/);
  for (const f of info.files) assert.ok(existsSync(join(ROOT, f)), f);
  assert.equal(read('BP/items/builders_wand.json')['minecraft:item'].components['minecraft:icon'], `${NS}_builders_wand`);
  const A = resolve(import.meta.dirname, '../web/apps/minecraft/addons');
  const uuids = (a) => ['BP', 'RP'].flatMap((k) => { const m = JSON.parse(readFileSync(join(A, a, k, 'manifest.json'), 'utf8')); return [m.header.uuid, ...m.modules.map((x) => x.uuid)]; });
  const all = ['ore-finder', 'enderite', 'vanilla-plus', 'structures'].flatMap(uuids); assert.equal(new Set(all).size, all.length);
});

test('the reckoning: the box two corners make, its outline, turning, what a design takes in Survival (a door\'s top and a bed\'s head free, water from a bucket, bedrock left out)', () => {
  assert.deepEqual(boxOf({ x: 5, y: 1, z: 0 }, { x: 1, y: 4, z: 3 }), { min: { x: 1, y: 1, z: 0 }, max: { x: 5, y: 4, z: 3 }, size: { x: 5, y: 4, z: 4 } });
  assert.ok(tooBig({ x: 65, y: 1, z: 1 }) && !tooBig({ x: 64, y: 64, z: 64 }));
  assert.ok(boxEdges({ x: 0, y: 0, z: 0 }, { x: 3, y: 3, z: 3 }).every((q) => [q.x, q.y, q.z].filter((v) => v === 0 || v === 4).length >= 2), 'on the edges');
  assert.deepEqual(turned({ x: 3, y: 2, z: 7 }, 'Rotate90'), { x: 7, y: 2, z: 3 }); assert.deepEqual(turned({ x: 3, y: 2, z: 7 }, 'Rotate180'), { x: 3, y: 2, z: 7 });
  const B = (type, states = {}, item = type) => ({ type, state: (n) => states[n], item });
  const blocks = { '0,0,0': B('minecraft:oak_planks'), '1,0,0': B('minecraft:oak_planks'), '0,1,0': B('minecraft:oak_door'), '0,2,0': B('minecraft:oak_door', { upper_block_bit: true }), '1,1,0': B('minecraft:redstone_wire', {}, 'minecraft:redstone'), '2,0,0': B('minecraft:water', {}, undefined), '2,1,0': B('minecraft:bedrock', {}, undefined), '2,2,0': B('minecraft:air') };
  const need = needs({ x: 3, y: 3, z: 1 }, (x, y, z) => blocks[`${x},${y},${z}`] ?? null);
  assert.deepEqual(need.items, { 'minecraft:oak_planks': 2, 'minecraft:oak_door': 1, 'minecraft:redstone': 1, 'minecraft:water_bucket': 1 });
  assert.deepEqual(need.left, { 'minecraft:bedrock': 1 });
  assert.deepEqual(missing({ 'minecraft:oak_planks': 10, 'minecraft:glass': 2 }, { 'minecraft:oak_planks': 4, 'minecraft:glass': 5 }), [['minecraft:oak_planks', 6]]);
  assert.deepEqual([buildSeconds({ y: 1 }), buildSeconds({ y: 20 }), buildSeconds({ y: 64 })], [2, 10, 30]);
  assert.equal(listOf({ 'minecraft:oak_planks': 12, 'minecraft:glass': 3 }), '12 Oak Planks, 3 Glass');
});

// ---------- in a stand-in for Minecraft ----------

const fakeUrl = pathToFileURL(resolve(import.meta.dirname, 'helpers/fake-minecraft.js')).href;
register(`data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, n) { if (s.startsWith('@minecraft/')) return { url: ${JSON.stringify(fakeUrl)}, shortCircuit: true }; return n(s, c); }`)}`);
const mc = await import(fakeUrl);
await import(pathToFileURL(join(ROOT, 'BP/scripts/main.js')).href);
const { world, system, Dimension, Player, ItemStack, forms } = mc;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** The next menu to open, answered the moment it does. */
// (Menus in order: `opened()` marks the one just opened; each `answer` takes the next, the moment it's there.)
let cursor = 0;
const opened = () => { cursor = forms.length - 1; };
const answer = async (i) => { const t0 = Date.now(); while (forms.length <= cursor && Date.now() - t0 < 2000) await wait(1); const m = forms[cursor]; m.answer = i; cursor++; await wait(30); return m; };
const click = (p, dim, at, face = 'Up') => world.beforeEvents.playerInteractWithBlock.fire({ player: p, block: dim.getBlock(at), blockFace: face, itemStack: p.hand, isFirstEvent: true, cancel: false });
let n = 0;
const fresh = () => { world.players.length = 0; world.props.clear(); return new Dimension(`st-${n++}`, 'minecraft:air'); };
/** A little hut: a 3 × 3 floor of planks, a chest with diamonds in it, a door, redstone, and a bedrock block. */
function hut(dim) {
  for (let x = 0; x < 3; x++) for (let z = 0; z < 3; z++) dim.setBlock(x, 64, z, 'minecraft:oak_planks');
  dim.setBlock(0, 65, 0, 'minecraft:chest'); dim.getBlock({ x: 0, y: 65, z: 0 }).getComponent('minecraft:inventory').container.setItem(0, new ItemStack('minecraft:diamond', 64));
  dim.setBlock(1, 65, 0, 'minecraft:oak_door'); dim.setBlock(1, 66, 0, 'minecraft:oak_door'); dim.states.set('1,66,0', { upper_block_bit: true });
  dim.setBlock(2, 65, 2, 'minecraft:redstone_wire'); dim.setBlock(2, 65, 0, 'minecraft:bedrock');
}
async function saveHut(p, dim) {
  p.hand = new ItemStack(WAND);
  click(p, dim, { x: 0, y: 64, z: 0 }); assert.match(p.bar.at(-1), /Corner 1: 0, 64, 0/);
  click(p, dim, { x: 2, y: 66, z: 2 }); assert.match(p.bar.at(-1), /Corner 2: 2, 66, 2.*3 × 3 × 3/);
  opened(); await answer('Hut');
}

test('selecting and saving: two corners make the box (traced while you hold the wand), named, saved as a design', async () => {
  const dim = fresh(); const p = new Player(dim, { x: 5, y: 65, z: 5 }); hut(dim);
  await saveHut(p, dim);
  const list = JSON.parse(world.props.get(`${NS}:designs`)); assert.deepEqual(list.map((d) => [d.name, d.size]), [['Hut', { x: 3, y: 3, z: 3 }]]);
  assert.match(p.bar.at(-1), /Saved "Hut"/);
  const st = world.structureManager.get(list[0].id); assert.equal(st.getBlockPermutation({ x: 1, y: 2, z: 0 }).getState('upper_block_bit'), true);
  // Too big a box isn't taken; while holding the wand with a corner set, it's traced.
  click(p, dim, { x: 0, y: 0, z: 0 }); click(p, dim, { x: 70, y: 0, z: 0 }); assert.match(p.bar.at(-1), /Too big: 71 × 1 × 1/);
  dim.particles = []; system.tick(10); assert.ok(dim.particles.length > 0, 'the first corner traced');
});

test('Creative: sneak-use the wand on a block, pick a design and a turn, and the design itself is built up layer by layer from there', async () => {
  const dim = fresh(); const p = new Player(dim, { x: 5, y: 65, z: 5 }); hut(dim); await saveHut(p, dim);
  p.mode = 'Creative'; p.isSneaking = true; const before = world.structureManager.placed.length;
  click(p, dim, { x: 100, y: 63, z: 100 }); opened();
  await answer(0); await answer(1); await answer(2); await answer(0); // the Hut; a quarter turn; mirrored front to back; Build
  const placed = world.structureManager.placed.slice(before); assert.equal(placed.length, 1);
  const { name, at, opts } = placed[0];
  assert.deepEqual(at, { x: 100, y: 64, z: 100 }, 'on top of the block used'); assert.equal(opts.rotation, 'Rotate90'); assert.equal(opts.mirror, 'Z'); assert.equal(opts.animationMode, 'Layers'); assert.ok(opts.animationSeconds >= 2);
  assert.equal(name, JSON.parse(world.props.get(`${NS}:designs`))[0].id, 'the design itself (chests and all)');
});

test('Survival: only with the blocks in your inventory (taken when it starts), over clear ground; bedrock left out; the chest comes empty', async () => {
  const dim = fresh(); const p = new Player(dim, { x: 5, y: 65, z: 5 }); hut(dim); await saveHut(p, dim);
  p.isSneaking = true;
  // Not enough: told what's missing, nothing built.
  p.inv[3] = new ItemStack('minecraft:oak_planks', 4); const before = world.structureManager.placed.length;
  click(p, dim, { x: 50, y: 63, z: 50 }); opened(); await answer(0); await answer(0); const m = await answer(0);
  assert.match(forms.at(-1).t, /Can't build "Hut" yet/); assert.match(forms.at(-1).b, /You need: 5 Oak Planks, 1 Chest, 1 Oak Door, 1 Redstone/); assert.match(forms.at(-1).b, /Left out[\s\S]*Bedrock/);
  assert.equal(world.structureManager.placed.length, before); void m; await answer(0);
  // In the way: a block where it would go.
  p.inv[3] = new ItemStack('minecraft:oak_planks', 20); p.inv[4] = new ItemStack('minecraft:chest'); p.inv[5] = new ItemStack('minecraft:oak_door'); p.inv[6] = new ItemStack('minecraft:redstone', 3);
  dim.setBlock(51, 65, 51, 'minecraft:stone');
  click(p, dim, { x: 50, y: 63, z: 50 }); opened(); await answer(0); await answer(0); await answer(0);
  assert.match(p.bar.at(-1), /Clear the spot first: 1 block in the way/);
  // Clear: built, the blocks taken.
  dim.setBlock(51, 65, 51, 'minecraft:air');
  click(p, dim, { x: 50, y: 63, z: 50 }); opened(); await answer(0); await answer(0); await answer(0); await answer(0);
  assert.deepEqual([p.inv[3]?.amount, p.inv[4], p.inv[5], p.inv[6]?.amount], [11, undefined, undefined, 2]);
  const last = world.structureManager.placed.at(-1); assert.notEqual(last.name, JSON.parse(world.props.get(`${NS}:designs`))[0].id, 'a copy, not the design');
  assert.equal(dim.typeAt(50, 64, 50), 'minecraft:oak_planks'); assert.equal(dim.typeAt(51, 66, 50), 'minecraft:oak_door'); assert.equal(dim.states.get('51,66,50')?.upper_block_bit, true, 'the door whole');
  assert.equal(dim.typeAt(52, 65, 50), 'minecraft:air', 'no bedrock'); assert.equal(dim.typeAt(50, 65, 50), 'minecraft:chest');
  assert.equal(dim.getBlock({ x: 50, y: 65, z: 50 }).getComponent('minecraft:inventory').container.emptySlotsCount, 27, 'the chest empty: nothing copied for free');
  system.tick(20 * 40); assert.ok(!world.structureManager.get(last.name), 'the copy let go once built');
});

// ---------- 1.1.0 ----------
import { BLUEPRINT, LIBRARY } from '../web/apps/minecraft/addons/structures/BP/scripts/data.js';

test('the library: ready-made designs (house, tower, farm, portal frame) to build without making them first; the spot outlined while you decide', async () => {
  const dim = fresh(); const p = new Player(dim, { x: 5, y: 65, z: 5 }); p.mode = 'Creative'; p.isSneaking = true; p.hand = new ItemStack(WAND);
  click(p, dim, { x: 0, y: 63, z: 0 }); opened(); const menu = forms[cursor];
  assert.deepEqual(menu.buttons.map((b) => b.split('\n')[0]), LIBRARY.map((l) => `Library: ${l.name}`), 'only the library: nothing saved yet');
  await answer(3); await answer(0); await answer(0); // the portal frame, as saved, not mirrored
  dim.particles = []; system.tick(10); assert.ok(dim.particles.some((q) => q.id === 'minecraft:villager_happy'), 'outlined');
  await answer(0); // Build
  assert.equal(dim.typeAt(0, 64, 0), 'minecraft:obsidian'); assert.equal(dim.typeAt(1, 65, 0), 'minecraft:air'); assert.equal(dim.typeAt(3, 68, 0), 'minecraft:obsidian');
  dim.particles = []; system.tick(10); assert.ok(!dim.particles.some((q) => q.id === 'minecraft:villager_happy'), 'no longer once decided');
});

test('blueprints: a design made into a paper (one paper used); held in the off hand, sneak-using the wand builds it straight away; used, it adds it to the designs', async () => {
  const dim = fresh(); const p = new Player(dim, { x: 5, y: 65, z: 5 }); hut(dim); await saveHut(p, dim);
  p.inv[7] = new ItemStack('minecraft:paper', 3);
  system.tick(2); // (a moment after using it on blocks)
  world.afterEvents.itemUse.fire({ source: p, itemStack: p.hand }); opened(); await answer(1); await answer(0); await answer(0); // My designs (after Placements) → Hut → a blueprint
  assert.equal(p.inv[7].amount, 2); const bp = p.bag.at(-1); assert.equal(bp.typeId, BLUEPRINT); assert.match(bp.getLore()[0], /Hut/);
  // Deleted from the list, the blueprint still builds it.
  world.afterEvents.itemUse.fire({ source: p, itemStack: p.hand }); opened(); await answer(1); await answer(0); await answer(1);
  assert.deepEqual(JSON.parse(world.props.get(`${NS}:designs`)), []);
  p.gear.Offhand = bp; p.mode = 'Creative'; p.isSneaking = true;
  click(p, dim, { x: 40, y: 63, z: 40 }); opened(); assert.match(forms[cursor].t, /Turn "Hut"/, 'straight to the turn');
  await answer(0); await answer(0); await answer(0); assert.equal(dim.typeAt(40, 64, 40), 'minecraft:oak_planks');
  world.afterEvents.itemUse.fire({ source: p, itemStack: bp }); assert.equal(JSON.parse(world.props.get(`${NS}:designs`))[0].name, 'Hut');
});

test('Survival takes blocks from chests near you too; undo puts back what was there and gives back the blocks still standing', async () => {
  const dim = fresh(); const p = new Player(dim, { x: 50, y: 64, z: 46 }); hut(dim); await saveHut(p, dim);
  dim.setBlock(52, 64, 46, 'minecraft:barrel'); const box = dim.getBlock({ x: 52, y: 64, z: 46 }).getComponent('minecraft:inventory').container;
  box.setItem(0, new ItemStack('minecraft:oak_planks', 9)); p.inv[4] = new ItemStack('minecraft:chest'); p.inv[5] = new ItemStack('minecraft:oak_door'); p.inv[6] = new ItemStack('minecraft:redstone');
  dim.setBlock(51, 64, 51, 'minecraft:short_grass');
  p.isSneaking = true; click(p, dim, { x: 50, y: 63, z: 50 }); opened(); await answer(0); await answer(0); await answer(0); await answer(0);
  assert.equal(box.getItem(0), undefined, 'the planks from the barrel'); assert.equal(dim.typeAt(50, 64, 50), 'minecraft:oak_planks');
  // Two planks mined since: undo gives back the other 7 and what it took (the chest, the door, the redstone), and puts the grass back.
  dim.setBlock(50, 64, 50, 'minecraft:air'); dim.setBlock(51, 64, 50, 'minecraft:air');
  p.isSneaking = false; system.tick(2); world.afterEvents.itemUse.fire({ source: p, itemStack: p.hand }); opened();
  const menu = forms[cursor]; const at = menu.buttons.indexOf('Undo my last build'); assert.ok(at >= 0); await answer(at);
  const back = Object.fromEntries(p.bag.map((i) => [i.typeId, i.amount])); assert.deepEqual([back['minecraft:oak_planks'], back['minecraft:chest'], back['minecraft:oak_door'], back['minecraft:redstone']], [7, 1, 1, 1]);
  assert.equal(dim.typeAt(52, 64, 50), 'minecraft:air'); assert.equal(dim.typeAt(51, 64, 51), 'minecraft:short_grass', 'what was there, back'); assert.match(p.bar.at(-1), /Undid "Hut"/);
});

// ---------- 1.2.0: placements, Litematica's way ----------
import { placedAt, verify, ROTATIONS } from '../web/apps/minecraft/addons/structures/BP/scripts/logic.js';
const PL = await import(pathToFileURL(join(ROOT, 'BP/scripts/placements.js')).href);

test('1.2.0 rules: a placed design turned and mirrored still fills its box from the corner; the verifier counts right, missing and wrong on a layer or all', () => {
  const size = { x: 3, y: 2, z: 2 };
  for (const r of ROTATIONS) for (const m of ['None', 'X', 'Z']) {
    const spots = new Set(); for (let x = 0; x < 3; x++) for (let z = 0; z < 2; z++) { const q = placedAt(x, 0, z, size, r, m); spots.add(`${q.x},${q.z}`); const w = r === 'Rotate90' || r === 'Rotate270' ? 2 : 3; assert.ok(q.x >= 0 && q.x < w && q.z >= 0 && q.z < 5 - w, `${r} ${m}`); }
    assert.equal(spots.size, 6, `${r} ${m}: every block its own spot`);
  }
  const want = (x, y, z) => (y === 0 ? 'minecraft:stone' : x === 1 ? 'minecraft:glass' : null);
  const world0 = new Map([['0,0,0', 'minecraft:stone'], ['1,0,0', 'minecraft:dirt']]);
  const v = verify(size, { x: 0, y: 0, z: 0 }, 'None', 'None', want, (x, y, z) => world0.get(`${x},${y},${z}`));
  assert.deepEqual([v.total, v.right, v.missing.length, v.wrong.length], [8, 1, 6, 1]); assert.equal(v.wrong[0].was, 'minecraft:dirt');
  assert.equal(verify(size, { x: 0, y: 0, z: 0 }, 'None', 'None', want, () => undefined, 1).total, 2, 'one layer');
});

test('1.2.0 in play: a design placed as a ghost (green sparks on the blocks to place), moved and turned; the material list against your inventory; the verifier; building a layer from your inventory; the lowest unfinished layer followed', async () => {
  const dim = fresh(); world.dims.set(dim.id, dim); const p = new Player(dim, { x: 0, y: 64, z: 0 });
  // (A design: a 3 × 2 × 2 box, stone below, glass above.)
  const st = world.structureManager.createEmpty('structs:d_test', { x: 3, y: 2, z: 2 });
  for (let x = 0; x < 3; x++) for (let z = 0; z < 2; z++) { st.setBlockPermutation({ x, y: 0, z }, mc.BlockPermutation.resolve('minecraft:stone')); st.setBlockPermutation({ x, y: 1, z }, mc.BlockPermutation.resolve('minecraft:glass')); }
  const pl = PL.place(p, { id: 'structs:d_test', name: 'Test box', size: { x: 3, y: 2, z: 2 } });
  assert.deepEqual(pl.origin, { x: 0, y: 64, z: 0 }); assert.equal(PL.layerOf(pl), 0, 'the bottom layer first');
  system.tick(10); assert.ok(dim.particles.filter((q) => q.id === 'minecraft:villager_happy').length >= 6, 'green sparks where blocks go');
  // A wrong block: flagged; the material list counts it; you carry 4 stone, short of 2 (and the glass).
  dim.setBlock(1, 64, 1, 'minecraft:dirt'); const c = PL.check(pl); assert.deepEqual([c.right, c.missing.length, c.wrong.length], [0, 11, 1]);
  p.inv[0] = new ItemStack('minecraft:stone', 4); const m = PL.materialsOf(p, pl); assert.equal(m.need['minecraft:stone'], 6); assert.equal(m.short['minecraft:stone'], 2); assert.equal(m.short['minecraft:glass'], 6);
  // Building the bottom layer from the inventory: 4 placed (the dirt left: break it first), stone used up.
  assert.equal(PL.buildLayer(p, pl.id), 4); assert.equal(p.inv[0], undefined); assert.equal(dim.typeAt(0, 64, 0), 'minecraft:stone'); assert.equal(dim.typeAt(1, 64, 1), 'minecraft:dirt');
  assert.match(p.bar.at(-1), /4 placed, .*1 short.*1 wrong/);
  dim.setBlock(1, 64, 1, 'minecraft:stone'); p.inv[0] = new ItemStack('minecraft:stone', 1); PL.buildLayer(p, pl.id);
  assert.equal(PL.layerOf(PL.placements()[0]), 1, 'the bottom done: the ghost moves up a layer');
  // Moved and turned (through the menu): the design's corner moves with it.
  PL.placementMenu(p, pl.id); await wait(5); let f = forms.at(-1); assert.match(f.b, /6 right/); f.answer = 1; await wait(10); // (a quarter turn)
  assert.equal(PL.placements()[0].rotation, 'Rotate90'); forms.at(-1).answer = null; await wait(10);
  PL.placementMenu(p, pl.id); await wait(5); forms.at(-1).answer = 0; await wait(10); f = forms.at(-1); assert.equal(f.t, 'Move the placement'); f.answer = 0; await wait(10);
  assert.deepEqual(PL.placements()[0].origin, { x: 1, y: 64, z: 0 }); forms.at(-1).answer = null; await wait(10);
});
