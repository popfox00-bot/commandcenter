// The Machines add-on (web/apps/minecraft/addons/machines): the 3D Printer copies an item from Raw Material Filament
// (more for rarer things) when a Generator is against it; gear, enchanted things and the listed treasures can't be
// printed. Run against a stand-in for Minecraft's script API.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { register } from 'node:module';
import { pathToFileURL } from 'node:url';
import { NS, PRINTER, GENERATOR, FILAMENT } from '../web/apps/minecraft/addons/machines/BP/scripts/data.js';
import { cantPrint, filamentFor, copiesFor, powered } from '../web/apps/minecraft/addons/machines/BP/scripts/logic.js';

const ROOT = resolve(import.meta.dirname, '../web/apps/minecraft/addons/machines');
const read = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));
const info = read('files.json');

test('the pack: two blocks, filament (16 from a coal block in string), the generator round a nether star as TNT is laid out; alongside the other packs', () => {
  const bp = read('BP/manifest.json'); assert.match(bp.header.name, /^Machines v1\.2\.0$/); assert.deepEqual(bp.dependencies.filter((d) => d.module_name && d.version.includes('beta')), []);
  for (const f of info.files) assert.ok(existsSync(join(ROOT, f)), f);
  const fil = read('BP/recipes/raw_material_filament.json')['minecraft:recipe_shaped']; assert.deepEqual([fil.pattern, fil.key.C.item, fil.key.S.item, fil.result.count], [['SSS', 'SCS', 'SSS'], 'minecraft:coal_block', 'minecraft:string', 16]);
  const gen = read('BP/recipes/generator.json')['minecraft:recipe_shaped']; assert.deepEqual([gen.pattern, gen.key.I.item, gen.key.R.item, gen.key.N.item], [['IRI', 'RNR', 'IRI'], 'minecraft:iron_block', 'minecraft:redstone_block', 'minecraft:nether_star']);
  const A = resolve(import.meta.dirname, '../web/apps/minecraft/addons');
  const uuids = (a) => ['BP', 'RP'].flatMap((k) => { const m = JSON.parse(readFileSync(join(A, a, k, 'manifest.json'), 'utf8')); return [m.header.uuid, ...m.modules.map((x) => x.uuid)]; });
  const all = ['ore-finder', 'enderite', 'vanilla-plus', 'structures', 'machines'].flatMap(uuids); assert.equal(new Set(all).size, all.length);
});

test('what can be printed, and for how much: rarer costs more (a diamond more than leather); gear, enchanted things and the listed treasures never; power only from a generator', () => {
  assert.ok(filamentFor('minecraft:diamond') > filamentFor('minecraft:leather')); assert.ok(filamentFor('minecraft:netherite_ingot') > filamentFor('minecraft:diamond'));
  assert.deepEqual([filamentFor('minecraft:dirt'), filamentFor('minecraft:oak_log'), filamentFor('minecraft:apple'), filamentFor('minecraft:music_disc_cat')], [1, 1, 2, 32]);
  for (const t of ['minecraft:nether_star', 'minecraft:enchanted_golden_apple', 'minecraft:enchanted_book', 'minecraft:beacon', 'minecraft:dragon_egg', 'minecraft:elytra', 'minecraft:diamond_chestplate', 'minecraft:netherite_sword', 'minecraft:bow', 'minecraft:shield', 'minecraft:red_shulker_box', 'enderite:doom_helmet']) assert.ok(cantPrint(t), t);
  assert.ok(cantPrint('minecraft:carrot', { durability: true }), 'anything with durability is gear'); assert.ok(cantPrint('minecraft:book', { enchanted: true }));
  for (const t of ['minecraft:diamond', 'minecraft:golden_apple', 'minecraft:potion', 'minecraft:totem_of_undying', 'minecraft:oak_planks']) assert.equal(cantPrint(t), null, t);
  assert.deepEqual([copiesFor(100, 16, 64), copiesFor(10, 16, 1), copiesFor(64, 1, 8)], [6, 0, 8]);
  const at = (x, y, z) => (x === 1 && y === 0 && z === 0 ? GENERATOR : x === -1 ? 'minecraft:redstone_block' : 'minecraft:air');
  assert.equal(powered({ x: 0, y: 0, z: 0 }, at, GENERATOR), true); assert.equal(powered({ x: 0, y: 0, z: 0 }, (x) => (x === -1 ? 'minecraft:redstone_block' : 'minecraft:air'), GENERATOR), false, 'redstone isn\'t power');
  assert.equal(powered({ x: 0, y: 0, z: 0 }, (x, y, z) => (x === 1 && z === 1 ? GENERATOR : 'minecraft:air'), GENERATOR), false, 'corner to corner isn\'t against it');
});

// ---------- in a stand-in for Minecraft ----------

const fakeUrl = pathToFileURL(resolve(import.meta.dirname, 'helpers/fake-minecraft.js')).href;
register(`data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, n) { if (s.startsWith('@minecraft/')) return { url: ${JSON.stringify(fakeUrl)}, shortCircuit: true }; return n(s, c); }`)}`);
const mc = await import(fakeUrl);
await import(pathToFileURL(join(ROOT, 'BP/scripts/main.js')).href);
const { world, system, Dimension, Player, ItemStack, forms } = mc;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let n = 0;
const fresh = () => { world.players.length = 0; world.props.clear(); return new Dimension(`mc-${n++}`, 'minecraft:air'); };
const use = (p, dim, at, item) => { p.hand = item; world.beforeEvents.playerInteractWithBlock.fire({ player: p, block: dim.getBlock(at), itemStack: item, isFirstEvent: true, cancel: false }); };
const menuAnswer = async (i) => { const t0 = Date.now(); const m = forms.at(-1); m.answer = i; while (Date.now() - t0 < 60) await wait(5); return m; };

test('the printer: filament in, an original in (one of it), no power without a generator, then copies for filament by rarity; the original back; broken, it all drops', async () => {
  const dim = fresh(); const p = new Player(dim, { x: 0, y: 64, z: 2 }); const at = { x: 0, y: 64, z: 0 }; dim.setBlock(0, 64, 0, PRINTER);
  use(p, dim, at, new ItemStack(FILAMENT, 40)); assert.equal(p.hand, undefined); assert.match(p.bar.at(-1), /Filament: 40/);
  use(p, dim, at, new ItemStack('minecraft:diamond_sword')); assert.match(p.bar.at(-1), /gear can't be printed/);
  { const star = new ItemStack('minecraft:nether_star'); star.dur = undefined; use(p, dim, at, star); } assert.match(p.bar.at(-1), /can't be printed/);
  // (A diamond has no durability: the stand-in gives every item one unless told.)
  const dia = new ItemStack('minecraft:diamond', 3); dia.dur = undefined;
  use(p, dim, at, dia); assert.equal(p.hand.amount, 2, 'one taken as the original'); assert.match(p.bar.at(-1), /Original set: Diamond \(16 filament a copy\)/);
  // No power: a redstone block isn't enough.
  dim.setBlock(-1, 64, 0, 'minecraft:redstone_block');
  use(p, dim, at, undefined); let m = forms.at(-1); assert.match(m.b, /Power: §cnone/); await menuAnswer(0); assert.match(p.bar.at(-1), /No power/);
  // A generator against it, needing a battery (1.1.0): then two diamonds for 32 of the 40 filament (it asked for 8).
  dim.setBlock(0, 63, 0, GENERATOR);
  use(p, dim, at, undefined); m = forms.at(-1); assert.match(m.b, /Power: §cthe Generator needs a Battery/); await menuAnswer(2);
  dim.setBlock(0, 62, 0, 'machines:battery'); world.props.set(`${NS}:charge`, JSON.stringify({ [`${dim.id}:0,62,0`]: 500 }));
  use(p, dim, at, undefined); m = forms.at(-1); assert.match(m.b, /Power: §a500 in the batteries/); await menuAnswer(1);
  system.tick(5); const printed = dim.items.filter((i) => i.item.typeId === 'minecraft:diamond'); assert.equal(printed.reduce((a, i) => a + i.item.amount, 0), 2);
  assert.match(p.bar.at(-1), /Printing 2 Diamond \(32 filament; 8 left\)/);
  // The original back, then broken: the filament drops.
  use(p, dim, at, undefined); await menuAnswer(3); assert.equal(p.bag.at(-1).typeId, 'minecraft:diamond');
  dim.items.length = 0; dim.setBlock(0, 64, 0, 'minecraft:air'); world.afterEvents.playerBreakBlock.fire({ player: p, block: dim.getBlock(at), brokenBlockPermutation: { type: { id: PRINTER } } });
  assert.deepEqual(dim.items.map((i) => [i.item.typeId, i.item.amount]), [[FILAMENT, 8]]);
  assert.equal(JSON.parse(world.props.get(`${NS}:printers`))[`${dim.id}:0,64,0`], undefined);
});

// ---------- 1.1.0: power, and more machines ----------
import { BATTERY, SOLAR, CABLE, SMELTER, QUARRY, COLLECTOR, BATTERY_MAX } from '../web/apps/minecraft/addons/machines/BP/scripts/data.js';
import { fuelOf, smeltOf, digOf, generatorsFor, draw, daylight, nextDig } from '../web/apps/minecraft/addons/machines/BP/scripts/logic.js';
const { Thing } = mc;
const charge = (dim, l) => JSON.parse(world.props.get(`${NS}:charge`) ?? '{}')[`${dim.id}:${l.x},${l.y},${l.z}`] ?? 0;
const place = (p, dim, x, y, z, t) => { dim.setBlock(x, y, z, t); world.afterEvents.playerPlaceBlock.fire({ player: p, block: dim.getBlock({ x, y, z }), dimension: dim }); };

test('the power rules: fuel by worth, what smelts and what a quarry gets, generators found along cables, power drawn from batteries, daylight, a quarry\'s order', () => {
  assert.deepEqual([fuelOf('minecraft:coal'), fuelOf('minecraft:coal_block'), fuelOf('minecraft:blaze_rod'), fuelOf('minecraft:lava_bucket'), fuelOf('minecraft:birch_log'), fuelOf('minecraft:diamond')], [80, 800, 120, 1000, 15, 0]);
  assert.deepEqual([smeltOf('minecraft:raw_gold'), smeltOf('minecraft:sand'), smeltOf('minecraft:beef'), smeltOf('minecraft:acacia_log'), smeltOf('minecraft:dirt')], ['minecraft:gold_ingot', 'minecraft:glass', 'minecraft:cooked_beef', 'minecraft:charcoal', undefined]);
  assert.deepEqual([digOf('minecraft:stone'), digOf('minecraft:deepslate_redstone_ore'), digOf('minecraft:dirt'), digOf('minecraft:bedrock'), digOf('minecraft:chest'), digOf('minecraft:water'), digOf(BATTERY)], [['minecraft:cobblestone', 1], ['minecraft:redstone', 4], ['minecraft:dirt', 1], null, null, null, null]);
  const world3 = { '1,0,0': CABLE, '2,0,0': CABLE, '2,1,0': CABLE, '2,2,0': GENERATOR, '0,0,1': GENERATOR, '9,0,0': GENERATOR };
  const t = (x, y, z) => world3[`${x},${y},${z}`] ?? 'minecraft:air';
  assert.deepEqual(generatorsFor({ x: 0, y: 0, z: 0 }, t, { generator: GENERATOR, cable: CABLE }).map((g) => `${g.x},${g.y},${g.z}`).sort(), ['0,0,1', '2,2,0']);
  const c = { a: 30, b: 50 }; assert.equal(draw(60, ['a', 'b'], c), true); assert.deepEqual(c, { a: 0, b: 20 }); assert.equal(draw(21, ['a', 'b'], c), false); assert.deepEqual(c, { a: 0, b: 20 }, 'nothing taken');
  assert.deepEqual([daylight(1000), daylight(6000), daylight(14000), daylight(18000), daylight(23800)], [true, true, false, false, true]);
  assert.deepEqual([nextDig({ x: 3, y: 10, z: 5 }, 0, 0), nextDig({ x: 3, y: 10, z: 5 }, 17, 0), nextDig({ x: 3, y: 10, z: 5 }, 256, 0), nextDig({ x: 3, y: 10, z: 5 }, 256 * 10, 0)], [{ x: 0, y: 9, z: 0 }, { x: 1, y: 9, z: 1 }, { x: 0, y: 8, z: 0 }, null]);
});

test('power: a generator needs a battery; fuel charges it (a lava bucket gives its bucket back); along cables a generator powers a printer away from it; each copy draws power', async () => {
  const dim = fresh(); const p = new Player(dim, { x: 0, y: 64, z: 2 }); const at = { x: 0, y: 64, z: 0 };
  dim.setBlock(0, 64, 0, PRINTER); dim.setBlock(1, 64, 0, CABLE); dim.setBlock(2, 64, 0, CABLE); dim.setBlock(3, 64, 0, GENERATOR);
  const coal = new ItemStack('minecraft:coal_block', 2); coal.dur = undefined; use(p, dim, { x: 3, y: 64, z: 0 }, coal); assert.match(p.bar.at(-1), /needs a Battery: against it, or joined to it by Power Cables/);
  place(p, dim, 3, 65, 0, BATTERY);
  const lava = new ItemStack('minecraft:lava_bucket'); lava.dur = undefined; use(p, dim, { x: 3, y: 65, z: 0 }, lava); assert.equal(p.hand.typeId, 'minecraft:bucket'); assert.equal(charge(dim, { x: 3, y: 65, z: 0 }), 1000);
  const cob = new ItemStack('minecraft:cobblestone', 10); cob.dur = undefined; use(p, dim, at, new ItemStack(FILAMENT, 64)); use(p, dim, at, cob);
  use(p, dim, at, undefined); assert.match(forms.at(-1).b, /Power: §a1,000 in the batteries/); await menuAnswer(1); // 8 copies, 1 filament and 1 power each
  system.tick(5); assert.equal(dim.items.filter((i) => i.item.typeId === 'minecraft:cobblestone').reduce((a, i) => a + i.item.amount, 0), 8); assert.equal(charge(dim, { x: 3, y: 65, z: 0 }), 992);
  // Coal into the generator goes to its battery; the battery holds at most its most.
  use(p, dim, { x: 3, y: 64, z: 0 }, coal); assert.equal(charge(dim, { x: 3, y: 65, z: 0 }), 2592); assert.equal(p.hand, undefined);
  dim.setBlock(2, 64, 0, 'minecraft:air'); use(p, dim, at, undefined); assert.match(forms.at(-1).b, /Power: §cnone/, 'the cable broken'); await menuAnswer(2);
  assert.ok(BATTERY_MAX >= 10000);
});

test('solar panels charge the battery they sit right on top of, in daylight under open sky only (one beside it does nothing)', () => {
  const dim = fresh(); const p = new Player(dim, { x: 0, y: 64, z: 2 }); place(p, dim, 0, 64, 0, BATTERY); place(p, dim, 0, 65, 0, SOLAR); place(p, dim, 1, 64, 0, SOLAR);
  world.time = 6000; system.tick(40); assert.equal(charge(dim, { x: 0, y: 64, z: 0 }), 4, 'only the one on top');
  dim.setBlock(0, 70, 0, 'minecraft:stone'); system.tick(40); assert.equal(charge(dim, { x: 0, y: 64, z: 0 }), 4, 'under a roof');
  dim.setBlock(0, 70, 0, 'minecraft:air'); world.time = 15000; system.tick(40); assert.equal(charge(dim, { x: 0, y: 64, z: 0 }), 4, 'night'); world.time = 0;
  use(p, dim, { x: 1, y: 64, z: 0 }, undefined); assert.match(p.bar.at(-1), /must sit right on top of a Battery/);
});

test('the Auto-Smelter: a stack in, smelted with power into a hopper under it, or kept to take; the Quarry: its chunk dug from under it into a chest, round bedrock, done at the bottom', async () => {
  const dim = fresh(); const p = new Player(dim, { x: 0, y: 64, z: 2 });
  place(p, dim, 0, 64, 0, SMELTER); dim.setBlock(1, 64, 0, GENERATOR); place(p, dim, 2, 64, 0, BATTERY);
  const c = JSON.parse(world.props.get(`${NS}:charge`) ?? '{}'); c[`${dim.id}:2,64,0`] = 100; world.props.set(`${NS}:charge`, JSON.stringify(c));
  const ore = new ItemStack('minecraft:raw_iron', 5); ore.dur = undefined; use(p, dim, { x: 0, y: 64, z: 0 }, ore); assert.match(p.bar.at(-1), /Smelting 5 Raw Iron → Iron Ingot/);
  system.tick(10); const kept = JSON.parse(world.props.get(`${NS}:sites`))[`${dim.id}:0,64,0`].output?.n ?? 0; assert.equal(kept, 2, 'two a step, kept with nothing under it');
  dim.setBlock(0, 63, 0, 'minecraft:hopper'); system.tick(30);
  const hopper = dim.getBlock({ x: 0, y: 63, z: 0 }).getComponent('minecraft:inventory').container;
  // (The stand-in's containers don't merge stacks, as the game's do: count them all.)
  assert.equal(Array.from({ length: hopper.size }, (_, i) => hopper.getItem(i)).filter((i) => i?.typeId === 'minecraft:iron_ingot').reduce((a, i) => a + i.amount, 0), 3, 'the other three into the hopper'); assert.equal(charge(dim, { x: 2, y: 64, z: 0 }), 90, '2 power an ingot');
  use(p, dim, { x: 0, y: 64, z: 0 }, undefined); assert.equal(p.bag.at(-1).typeId, 'minecraft:iron_ingot'); assert.equal(p.bag.at(-1).amount, 2);
  // The quarry, at 4,70,4 in chunk 0,0 (one layer of interest: 69), a chest against it holding 2 stacks' room.
  place(p, dim, 4, 70, 4, QUARRY); dim.setBlock(5, 70, 4, GENERATOR); place(p, dim, 6, 70, 4, BATTERY);
  const c2 = JSON.parse(world.props.get(`${NS}:charge`)); c2[`${dim.id}:6,70,4`] = 1000; world.props.set(`${NS}:charge`, JSON.stringify(c2));
  dim.setBlock(3, 70, 4, 'minecraft:chest'); const chest = dim.getBlock({ x: 3, y: 70, z: 4 }).getComponent('minecraft:inventory').container;
  dim.setBlock(0, 69, 0, 'minecraft:stone'); dim.setBlock(1, 69, 0, 'minecraft:bedrock'); dim.setBlock(2, 69, 0, 'minecraft:diamond_ore'); dim.setBlock(15, 69, 15, 'minecraft:dirt'); dim.setBlock(16, 69, 0, 'minecraft:stone');
  dim.heightRange = { min: 68, max: 320 };
  use(p, dim, { x: 4, y: 70, z: 4 }, undefined); await menuAnswer(0); // start
  system.tick(20); // (two steps: it looks at up to 512 spots a step)
  const got = Object.fromEntries(Array.from({ length: chest.size }, (_, i) => chest.getItem(i)).filter(Boolean).map((i) => [i.typeId, i.amount]));
  assert.deepEqual(got, { 'minecraft:cobblestone': 1, 'minecraft:diamond': 1, 'minecraft:dirt': 1 });
  assert.deepEqual([dim.typeAt(0, 69, 0), dim.typeAt(1, 69, 0), dim.typeAt(16, 69, 0)], ['minecraft:air', 'minecraft:bedrock', 'minecraft:stone'], 'round bedrock; not outside its chunk');
  assert.equal(charge(dim, { x: 6, y: 70, z: 4 }), 991);
  const q = JSON.parse(world.props.get(`${NS}:sites`))[`${dim.id}:4,70,4`]; assert.equal(q.mined, 3); assert.equal(q.on, false, 'done: its chunk to the bottom'); assert.equal(q.finished, true);
});

test('the Mob Farm Collector: monsters round it killed with power (not animals unless asked, nor named ones), drops into a chest against it, experience kept to take', async () => {
  const dim = fresh(); const p = new Player(dim, { x: 0, y: 64, z: 20 });
  place(p, dim, 0, 64, 0, COLLECTOR); dim.setBlock(1, 64, 0, GENERATOR); place(p, dim, 2, 64, 0, BATTERY); dim.setBlock(-1, 64, 0, 'minecraft:chest');
  const c = JSON.parse(world.props.get(`${NS}:charge`) ?? '{}'); c[`${dim.id}:2,64,0`] = 100; world.props.set(`${NS}:charge`, JSON.stringify(c));
  const mob = (t, at, loot = []) => { const e = new Thing(dim, t, at); e.loot = loot; e.getComponent = () => undefined; world.players.push(e); return e; };
  const z = mob('minecraft:zombie', { x: 3, y: 64, z: 3 }, [new ItemStack('minecraft:rotten_flesh', 2)]); const cow = mob('minecraft:cow', { x: -3, y: 64, z: 2 }, [new ItemStack('minecraft:beef')]);
  const named = mob('minecraft:skeleton', { x: 2, y: 64, z: -2 }); named.nameTag = 'Bones'; const far = mob('minecraft:creeper', { x: 30, y: 64, z: 0 });
  system.tick(40); system.tick(6);
  assert.deepEqual([z.dead, cow.dead, named.dead, far.dead], [true, undefined, undefined, undefined]); assert.equal(charge(dim, { x: 2, y: 64, z: 0 }), 92);
  const chest = dim.getBlock({ x: -1, y: 64, z: 0 }).getComponent('minecraft:inventory').container; assert.equal(chest.getItem(0)?.typeId, 'minecraft:rotten_flesh');
  // Farm animals too; then the experience taken.
  use(p, dim, { x: 0, y: 64, z: 0 }, undefined); assert.match(forms.at(-1).b, /Experience kept: 5/); await menuAnswer(1);
  system.tick(40); assert.equal(cow.dead, true);
  use(p, dim, { x: 0, y: 64, z: 0 }, undefined); const before = p.getTotalXp(); await menuAnswer(0); assert.equal(p.getTotalXp() - before, 7);
  for (const e of [named, far]) e.remove();
});

// ---------- 1.2.0: cables link batteries too, and are thin wires ----------
import { CABLE_ARMS } from '../web/apps/minecraft/addons/machines/BP/scripts/data.js';
import { batteriesBy, cableSides } from '../web/apps/minecraft/addons/machines/BP/scripts/logic.js';

test('cables carry a battery\'s power to a generator away from it; a cable\'s arms reach what it joins (block states), and its model has the six arms', async () => {
  const t = { '0,0,0': GENERATOR, '1,0,0': CABLE, '2,0,0': CABLE, '3,0,0': BATTERY, '0,1,0': BATTERY };
  const at = (x, y, z) => t[`${x},${y},${z}`] ?? 'minecraft:air';
  assert.deepEqual(batteriesBy({ x: 0, y: 0, z: 0 }, at, BATTERY, CABLE).map((b) => `${b.x},${b.y},${b.z}`).sort(), ['0,1,0', '3,0,0']);
  assert.deepEqual(cableSides({ x: 1, y: 0, z: 0 }, at, [CABLE, GENERATOR, BATTERY]), { north: false, south: false, east: true, west: true, up: false, down: false });
  // In the world: a printer, its generator, and a battery 3 cables off; placing the cables shapes them.
  const dim = fresh(); const p = new Player(dim, { x: 0, y: 64, z: 3 });
  dim.setBlock(0, 64, 0, PRINTER); dim.setBlock(1, 64, 0, GENERATOR); place(p, dim, 5, 64, 0, BATTERY);
  for (const x of [2, 3, 4]) place(p, dim, x, 64, 0, CABLE);
  assert.deepEqual([dim.states.get('2,64,0')?.[CABLE_ARMS.west], dim.states.get('2,64,0')?.[CABLE_ARMS.east], dim.states.get('2,64,0')?.[CABLE_ARMS.north]], [true, true, false]);
  world.props.set(`${NS}:charge`, JSON.stringify({ [`${dim.id}:5,64,0`]: 300 }));
  use(p, dim, { x: 0, y: 64, z: 0 }, undefined); assert.match(forms.at(-1).b, /Power: §a300 in the batteries/); await menuAnswer(9);
  dim.setBlock(3, 64, 0, 'minecraft:air'); world.afterEvents.playerBreakBlock.fire({ player: p, block: dim.getBlock({ x: 3, y: 64, z: 0 }), brokenBlockPermutation: { type: { id: CABLE } } });
  assert.equal(dim.states.get('2,64,0')?.[CABLE_ARMS.east], false, 'the arm drawn back');
  use(p, dim, { x: 0, y: 64, z: 0 }, undefined); assert.match(forms.at(-1).b, /Battery \(against it or along cables\)/); await menuAnswer(9);
  const block = read('BP/blocks/power_cable.json')['minecraft:block']; assert.deepEqual(Object.keys(block.description.states).sort(), Object.values(CABLE_ARMS).sort());
  assert.equal(block.components['minecraft:geometry'].bone_visibility.north, `q.block_state('${CABLE_ARMS.north}')`);
  const geo = read('RP/models/blocks/cable.geo.json')['minecraft:geometry'][0]; assert.deepEqual(geo.bones.map((b) => b.name).sort(), ['down', 'east', 'node', 'north', 'south', 'up', 'west']);
});
