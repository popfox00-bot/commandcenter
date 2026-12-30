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
  const bp = read('BP/manifest.json'); assert.match(bp.header.name, /^Machines v1\.7\.0$/); assert.deepEqual(bp.dependencies.filter((d) => d.module_name && d.version.includes('beta')), []);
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
  for (const t of ['minecraft:nether_star', 'minecraft:enchanted_golden_apple', 'minecraft:enchanted_book', 'minecraft:beacon', 'minecraft:dragon_egg', 'minecraft:elytra', 'minecraft:diamond_chestplate', 'minecraft:netherite_sword', 'minecraft:bow', 'minecraft:shield', 'minecraft:red_shulker_box', 'superhero:doom_helmet']) assert.ok(cantPrint(t), t);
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

// ---------- 1.3.0: the office (desk, chair, computer) ----------
import { DESK, CHAIR, COMPUTER, SEAT } from '../web/apps/minecraft/addons/machines/BP/scripts/data.js';
import * as Gm from '../web/apps/minecraft/addons/machines/BP/scripts/games.js';
import { GUIDES, PAGES, RECIPES } from '../web/apps/minecraft/addons/machines/BP/scripts/library.js';
const { APPS, terminal } = await import('../web/apps/minecraft/addons/machines/BP/scripts/computer.js'); // (after the stand-in is in place)

test('the computer\'s games and tools: 2048, tic-tac-toe (hard never loses), minesweeper, blackjack, hangman, trivia, rock-paper-scissors, the calculator, bearings, the clock', () => {
  const m = Gm.move2048([2, 2, 2, 2, 4, 0, 4, 0, 0, 0, 0, 0, 8, 8, 16, 0], 'left'); assert.deepEqual(m.board, [4, 4, 0, 0, 8, 0, 0, 0, 0, 0, 0, 0, 16, 16, 0, 0]); assert.equal(m.gained, 32);
  assert.equal(Gm.move2048([2, 4, 8, 16, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 'left').moved, false); assert.equal(Gm.canMove2048([2, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 4, 2, 4, 2]), false);
  // Hard tic-tac-toe never loses, whatever X plays (every game tried).
  const play = (b) => { const w = Gm.tttWinner(b); if (w) return w === 'X' ? 1 : 0; let lost = 0; for (let i = 0; i < 9; i++) if (!b[i]) { const n = [...b]; n[i] = 'X'; if (Gm.tttWinner(n)) { lost += Gm.tttWinner(n) === 'X' ? 1 : 0; continue; } n[Gm.tttMove(n, 'hard')] = 'O'; lost += play(n); } return lost; };
  assert.equal(play(Array(9).fill(null)), 0, 'no game lost');
  assert.equal(Gm.tttMove(['O', 'O', null, 'X', 'X', null, null, null, null], 'hard'), 2, 'takes the win');
  const f = Gm.newField(6, 6, 5, 0, () => 0.99); assert.equal(f.cells.filter((c) => c.mine).length, 5); assert.ok(!f.cells[0].mine && !f.cells[1].mine && !f.cells[7].mine, 'none round the first square');
  Gm.openCell(f, 0); assert.ok(f.cells.filter((c) => c.open).length > 1, 'an empty corner opens its neighbours');
  for (let i = 0; i < 36; i++) if (!f.cells[i].mine) Gm.openCell(f, i); assert.equal(f.won, true);
  assert.deepEqual([Gm.handValue([{ r: 'A' }, { r: 'K' }]), Gm.handValue([{ r: 'A' }, { r: 'A' }, { r: '9' }]), Gm.handValue([{ r: 'K' }, { r: 'Q' }, { r: '5' }])], [21, 21, 25]);
  assert.equal(Gm.blackjackResult([{ r: 'A' }, { r: 'K' }], [{ r: '10' }, { r: '9' }]), 'blackjack'); assert.equal(Gm.blackjackResult([{ r: '10' }, { r: '8' }], [{ r: '10' }, { r: '8' }]), 'push');
  assert.equal(Gm.newDeck(() => 0.3).length, 52); assert.ok(Gm.handValue(Gm.dealerPlays([{ r: '2' }, { r: '3' }], Gm.newDeck(() => 0.5))) >= 17);
  assert.equal(Gm.hangmanMask('beacon', ['b', 'c']), 'B _ _ C _ _'); assert.ok(Gm.hangmanWon('ab', ['a', 'b'])); assert.ok(Gm.hangmanLost('ab', ['c', 'd', 'e', 'f', 'g', 'h', 'i']));
  const round = Gm.triviaRound(10, () => 0.42); assert.equal(round.length, 10); assert.ok(round.every((q) => q.answers.length === 4 && q.right >= 0));
  assert.deepEqual([Gm.rpsResult(0, 2), Gm.rpsResult(0, 1), Gm.rpsResult(1, 1)], ['win', 'lose', 'draw']); assert.equal(Gm.higherRight(50, 70, 'higher'), true);
  assert.deepEqual([Gm.calculate('2+3*4'), Gm.calculate('(2+3)*4'), Gm.calculate('2^10'), Gm.calculate('-3+10%4'), Gm.calculate('sqrt(81)'), Gm.calculate('64*27')], [14, 20, 1024, -1, 9, 1728]);
  assert.throws(() => Gm.calculate('1/0'), /divide by zero/); assert.throws(() => Gm.calculate('2+'), /ends too soon/); assert.throws(() => Gm.calculate('alert(1)'), /Don't know/);
  assert.deepEqual(Gm.bearing({ x: 0, z: 0 }, { x: 0, z: -50 }), { dist: 50, dir: 'north' }); assert.equal(Gm.bearing({ x: 0, z: 0 }, { x: 30, z: 30 }).dir, 'south-east');
  assert.deepEqual(Gm.netherSpot({ x: 800, y: 70, z: -160 }, true), { x: 100, y: 70, z: -20 });
  assert.deepEqual([Gm.clockTime(0).text, Gm.clockTime(6000).text, Gm.clockTime(18000).text, Gm.clockTime(13000).canSleep], ['06:00', '12:00', '00:00', true]);
});

test('the office blocks: a desk, a chair and a computer that turn to face you, the computer only on a desk; a seat to ride; an icon for every app; the library holds every add-on\'s guide, the wiki pages and the recipes', () => {
  const block = (n) => read(`BP/blocks/${n}.json`)['minecraft:block'];
  assert.deepEqual(block('computer').components['minecraft:placement_filter'].conditions, [{ allowed_faces: ['up'], block_filter: [DESK] }]);
  for (const n of ['chair', 'computer']) { const b = block(n); assert.deepEqual(b.description.traits['minecraft:placement_direction'].enabled_states, ['minecraft:cardinal_direction']); assert.equal(b.permutations.length, 4); }
  assert.equal(block('computer').components['minecraft:material_instances'].screen.texture, 'machines_computer_screen');
  assert.ok(read('RP/models/blocks/computer.geo.json')['minecraft:geometry'][0].bones[0].cubes.some((c) => c.uv.north.material_instance === 'screen'));
  const ride = read('BP/entities/seat.json')['minecraft:entity'].components['minecraft:rideable']; assert.equal(ride.family_types[0], 'player');
  // (Set out as Minecraft's cushion is: the rider just above the seat, getting up on top of it, facing the chair's way.)
  assert.deepEqual([ride.seats[0].position, ride.dismount_mode, ride.seats[0].lock_rider_rotation], [[0, 0.0625, 0], 'on_top_center', 90]);
  for (const [app] of APPS) assert.ok(existsSync(join(ROOT, `RP/textures/machines/apps/${app}.png`)), app);
  const desk = read('BP/recipes/desk.json')['minecraft:recipe_shaped']; assert.deepEqual(desk.key.P, { tag: 'minecraft:planks' });
  assert.deepEqual(GUIDES.map((g) => g.title), ['Mining Plus', 'Superheroes', 'Vanilla Plus', 'Structures', 'Machines', 'Tycoon', 'Minimap']);
  assert.ok(GUIDES.find((g) => g.title === 'Machines').howTo.some((t) => /Computer/.test(t)), 'the computer in its own guide');
  assert.equal(PAGES.length, 18); assert.ok(PAGES.every((pg) => !JSON.stringify(pg).includes('§k')), 'no scrambling codes'); assert.deepEqual(RECIPES.torch[0], 4);
});

// (Menus answered as they open: each new one, in turn.)
const answered = new Set();
const next = async () => { const t0 = Date.now(); for (;;) { const f = forms.find((x) => !answered.has(x) && x.answer === undefined); if (f) { answered.add(f); return f; } if (Date.now() - t0 > 1200) throw new Error('no menu opened'); await wait(3); } };
const tap = async (v) => { const f = await next(); f.answer = v; await wait(8); return f; };
// (Every open menu closed, until no more open: a closed one can open another a moment later.)
const settle = async () => { for (let quiet = 0; quiet < 3;) { let any = false; for (const f of forms) { if (!answered.has(f) || f.answer === undefined) { answered.add(f); if (f.answer === undefined) { f.answer = null; any = true; } } } quiet = any ? 0 : quiet + 1; await wait(25); } };

test('the computer: dark without power; with it, a desktop of apps (each opened takes power); notes kept; mail between players; a PIN keeps others out; the terminal; a chair to sit on', async () => {
  await settle();
  const dim = fresh(); const me = new Player(dim, { x: 0, y: 64, z: 2 }); const pal = new Player(dim, { x: 2, y: 64, z: 2 });
  dim.setBlock(0, 64, 0, DESK); place(me, dim, 0, 65, 0, COMPUTER);
  use(me, dim, { x: 0, y: 65, z: 0 }, undefined); assert.match(me.bar.at(-1), /no power/);
  dim.setBlock(1, 65, 0, GENERATOR); place(me, dim, 2, 65, 0, BATTERY); world.props.set(`${NS}:charge`, JSON.stringify({ [`${dim.id}:2,65,0`]: 100 }));
  place(me, dim, 1, 66, 0, MODEM); // (WiFi, for mail)
  use(me, dim, { x: 0, y: 65, z: 0 }, undefined); await wait(5);
  let d = await next(); assert.deepEqual(d.buttons.map((b) => b.replace(/ §e.*/, '')), APPS.map(([, n]) => n)); assert.deepEqual(d.icons, APPS.map(([id]) => `textures/machines/apps/${id}`));
  assert.match(d.t, /Player\d+'s Computer/); assert.equal(d.layout, 'tiles', 'the desktop: its apps as tiles'); assert.match(d.b, /Power: §a100/);
  // Notes: a new one, kept.
  d.answer = APPS.findIndex(([id]) => id === 'notes'); await wait(10);
  await tap(0); await tap(['Base plans', 'Iron farm by the river']); const list = await next(); assert.match(list.buttons[1], /Base plans/); list.answer = null;
  assert.equal(JSON.parse(me.getDynamicProperty(`${NS}:pc_notes`))[0].text, 'Iron farm by the river');
  assert.equal(JSON.parse(world.props.get(`${NS}:charge`))[`${dim.id}:2,65,0`], 99, 'one power for the app');
  await settle();
  // Mail: to the other player, who sees it come in.
  use(me, dim, { x: 0, y: 65, z: 0 }, undefined); await tap(APPS.findIndex(([id]) => id === 'mail')); await tap(0);
  const form = await next(); const to = form.fields.find((f) => f.kind === 'dropdown').items.indexOf(pal.name); form.answer = [to, 'Meet at the portal']; await wait(10);
  assert.match(pal.bar.at(-1), new RegExp(`New mail from ${me.name}`)); await settle();
  assert.deepEqual(JSON.parse(world.props.get(`${NS}:mail`))[pal.name].map((x) => [x.from, x.text, x.read]), [[me.name, 'Meet at the portal', false]]);
  // Settings: a PIN (the owner only); the other player kept out without it.
  use(me, dim, { x: 0, y: 65, z: 0 }, undefined); await tap(APPS.findIndex(([id]) => id === 'settings')); await tap(['Office PC', 3, '4321']); await settle();
  const site = JSON.parse(world.props.get(`${NS}:sites`))[`${dim.id}:0,65,0`]; assert.deepEqual([site.name, site.theme, site.pin, site.owner], ['Office PC', '§c', '4321', me.name]);
  use(pal, dim, { x: 0, y: 65, z: 0 }, undefined); await tap('1111'); assert.match(pal.bar.at(-1), /Wrong PIN/); await settle();
  use(pal, dim, { x: 0, y: 65, z: 0 }, undefined); await tap('4321'); const desk2 = await next(); assert.match(desk2.b, /1 new mail/); desk2.answer = null; await settle();
  // The terminal.
  assert.deepEqual(terminal(me, 'calc 6*7'), ['= 42']); assert.match(terminal(me, 'pos')[0], /^0 64 2 in/); assert.match(terminal(me, 'time set day')[0], /Only in Creative/);
  me.mode = 'Creative'; assert.match(terminal(me, 'time set midnight')[0], /Time set/); assert.equal(world.getTimeOfDay(), 18000); world.time = 0; assert.match(terminal(me, 'nonsense')[0], /Unknown command/);
  // A chair: sat on (a seat ridden), the seat gone once nobody's on it.
  dim.setBlock(0, 64, 3, CHAIR); use(me, dim, { x: 0, y: 64, z: 3 }, undefined);
  const seat = world.players.find((e) => e.typeId === SEAT); assert.ok(seat); assert.ok(Math.abs(seat.location.y - (64 + 9 / 16 - 0.25)) < 1e-9, 'a cushion\'s height below the seat\'s top'); assert.deepEqual(seat.rideable.getRiders(), [me]); assert.match(me.bar.at(-1), /Sitting/);
  seat.rideable.riders.length = 0; system.tick(20); assert.equal(seat.removed, true);
});

test('every app on the computer opens and works: the Wiki (packs, Minecraft pages, search), recipes, each game, to-do, calculator, waypoints, machine manager, music, clock, timer, terminal', async () => {
  await settle();
  const dim = fresh(); const me = new Player(dim, { x: 0, y: 64, z: 2 });
  dim.setBlock(0, 64, 0, DESK); place(me, dim, 0, 65, 0, COMPUTER); dim.setBlock(1, 65, 0, GENERATOR); place(me, dim, 2, 65, 0, BATTERY); place(me, dim, 1, 66, 0, MODEM);
  world.props.set(`${NS}:charge`, JSON.stringify({ [`${dim.id}:2,65,0`]: 1000 }));
  const app = async (id) => { await settle(); use(me, dim, { x: 0, y: 65, z: 0 }, undefined); await tap(APPS.findIndex(([a]) => a === id)); };
  const last = () => forms.at(-1);
  // Wiki: a pack's guide; a Minecraft page; a search.
  await app('wiki'); await tap(0); await tap(4); await tap(0); let f = await next(); assert.match(f.t, /Machines: How to use/); assert.match(f.b, /Computer/); f.answer = null;
  await app('wiki'); await tap(1); f = await next(); assert.ok(f.buttons.length >= 4); f.answer = 0; await wait(8); await tap(0); f = await next(); assert.ok(f.b.length > 100, 'a page of text'); f.answer = null;
  await app('wiki'); await tap(2); await tap('brewing'); f = await next(); assert.match(f.b, /\d+ found/); f.answer = null;
  // Recipes: a torch.
  await app('recipes'); await tap(0); await tap('torch'); f = await next(); const ti = f.buttons.findIndex((b) => b === 'Torch'); assert.ok(ti >= 0); f.answer = ti; await wait(8); f = await next(); assert.match(f.b, /Makes 4/); assert.match(f.b, /Coal|Charcoal/); f.answer = null;
  // Games: one move or answer in each.
  for (const [k, moves] of [[0, [0]], [1, [1, 0]], [2, [0, [0, 0, false]]], [3, [0, 1]], [4, ['e']], [5, [0]], [6, [0]], [7, [0]]]) {
    await app('games'); await tap(k); for (const m of moves) await tap(m);
    f = await next(); assert.ok(f, `game ${k} carries on`); f.answer = null;
  }
  const sc = JSON.parse(me.getDynamicProperty(`${NS}:pc_scores`) ?? '{}'); assert.ok(sc.chips !== undefined, 'blackjack kept its chips');
  // To-do, calculator, waypoints.
  await app('todo'); await tap(0); await tap('Find diamonds'); f = await next(); assert.match(f.buttons[2], /Find diamonds/); f.answer = 2; await wait(8); f = await next(); assert.match(f.buttons[2], /✔/); f.answer = null;
  await app('calc'); await tap([' 12*12 ']); f = await next(); assert.match(f.fields[0].label, /12\*12 = §f144/); f.answer = null;
  await app('waypoints'); await tap(0); await tap('Home'); me.location = { x: 0, y: 64, z: -98 }; f = await next(); f.answer = null; await settle();
  use(me, dim, { x: 0, y: 65, z: 0 }, undefined); await tap(APPS.findIndex(([a]) => a === 'waypoints')); f = await next(); assert.match(f.buttons[1], /Home\n§8100 blocks south/); f.answer = 1; await wait(8);
  f = await next(); assert.match(f.b, /The same spot in the Nether: 0, 64, 0/); f.answer = 0; await wait(8); system.tick(10); assert.match(me.bar.at(-1), /Home: \d+ blocks south/); system.tick(400);
  me.location = { x: 0, y: 64, z: 2 };
  // The machine manager starts a quarry from the desk.
  place(me, dim, 8, 70, 8, QUARRY); await app('machines'); f = await next(); assert.match(f.b, /1 battery: 9\d\d power/); assert.match(f.buttons[0], /Quarry at 8,70,8/); f.answer = 0; await wait(10);
  assert.equal(JSON.parse(world.props.get(`${NS}:sites`))[`${dim.id}:8,70,8`].on, true); await settle();
  // Music, clock, timer, terminal.
  await app('music'); await tap(1); assert.equal(me.music, 'music.overworld'); f = await next(); f.answer = 0; await wait(8); assert.equal(me.music, undefined); await settle();
  await app('clock'); f = await next(); assert.match(f.b, /06:00§r · Morning · Day 1/); assert.match(f.b, /Players in this world \(1\)/); f.answer = null;
  await app('timer'); await tap([1, 'check the furnace']); system.tick(1200); assert.match(me.messages.at(-1), /check the furnace/); await settle();
  await app('terminal'); await tap(['help']); f = await next(); assert.match(f.fields[0].label, /help, time, day/); f.answer = null;
  await settle(); assert.ok(JSON.parse(world.props.get(`${NS}:charge`))[`${dim.id}:2,65,0`] < 1000);
});

// ---------- 1.4.0: the phone ----------
const { PHONE_APPS, PHONE_MAX, teleportCost, phoneCharge } = await import('../web/apps/minecraft/addons/machines/BP/scripts/computer.js');
import { PHONE } from '../web/apps/minecraft/addons/machines/BP/scripts/data.js';

test('the phone: flat until charged at a Battery (its charge on it, shown in its description); its home screen; a photo with coordinates, the same on the computer; teleporting to a waypoint or photo for charge (another dimension too), with a cooldown', async () => {
  await settle();
  assert.deepEqual([teleportCost({ x: 0, y: 64, z: 0 }, { x: 0, y: 64, z: 500 }, true), teleportCost({ x: 0, y: 0, z: 0 }, { x: 9000, y: 0, z: 0 }, true), teleportCost({ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, false)], [70, 200, 250]);
  for (const [app] of PHONE_APPS) assert.ok(existsSync(join(ROOT, `RP/textures/machines/apps/${app === 'phoneSettings' ? 'settings' : app}.png`)), app);
  assert.ok(existsSync(join(ROOT, 'BP/items/phone.json')) && info.items.includes(PHONE));
  const dim = fresh(); const nether = new Dimension('minecraft:nether', 'minecraft:air'); world.dims.set('minecraft:nether', nether); world.dims.set(dim.id, dim);
  const me = new Player(dim, { x: 0, y: 64, z: 2 }); me.hand = new ItemStack(PHONE); me.gear.Mainhand = me.hand;
  const openIt = () => world.afterEvents.itemUse.fire({ source: me, itemStack: me.hand });
  openIt(); assert.match(me.bar.at(-1), /flat/);
  // Charged from a battery: 600 of its 1000 in it.
  place(me, dim, 5, 64, 5, BATTERY); world.props.set(`${NS}:charge`, JSON.stringify({ [`${dim.id}:5,64,5`]: 600 }));
  use(me, dim, { x: 5, y: 64, z: 5 }, me.hand); me.hand = me.gear.Mainhand;
  assert.equal(phoneCharge(me.hand), 600); assert.match(me.hand.getLore()[0], /Battery: §a60%/); assert.equal(charge(dim, { x: 5, y: 64, z: 5 }), 0); assert.match(me.bar.at(-1), /Phone charged: 60%/);
  const n0 = forms.length; openIt(); await wait(5); assert.equal(forms.length, n0, 'not opened by the same press'); system.tick(12);
  // The camera: a photo where you stand.
  openIt(); let d = await next(); assert.deepEqual(d.buttons, PHONE_APPS.map(([, n]) => n)); assert.match(d.b, /Battery: §a60%/);
  d.answer = 0; await wait(10); let f = await next(); assert.match(f.fields[0].label, /^0, 64, 2 · /); f.answer = [undefined, 'Spawn hut'].slice(1); await wait(10);
  me.hand = me.gear.Mainhand; assert.equal(phoneCharge(me.hand), 599);
  const photos = JSON.parse(me.getDynamicProperty(`${NS}:pc_photos`)); assert.deepEqual([photos[0].caption, photos[0].x, photos[0].y, photos[0].z, photos[0].dim], ['Spawn hut', 0, 64, 2, dim.id]);
  await settle();
  // On a computer: the same photo.
  dim.setBlock(0, 64, 0, DESK); place(me, dim, 0, 65, 0, COMPUTER); dim.setBlock(1, 65, 0, GENERATOR); place(me, dim, 2, 65, 0, BATTERY);
  const cc = JSON.parse(world.props.get(`${NS}:charge`)); cc[`${dim.id}:2,65,0`] = 100; world.props.set(`${NS}:charge`, JSON.stringify(cc));
  use(me, dim, { x: 0, y: 65, z: 0 }, undefined); await tap(APPS.findIndex(([a]) => a === 'photos')); f = await next(); assert.match(f.buttons[0], /Spawn hut/); f.answer = 0; await wait(10);
  f = await next(); assert.ok(!f.buttons.some((b) => /Teleport/.test(b)), 'no teleporting from a computer'); f.answer = null; await settle();
  // Teleport to a waypoint in the Nether (250), then too soon again.
  me.hand = me.gear.Mainhand; me.setDynamicProperty(`${NS}:pc_wps`, JSON.stringify([{ name: 'Fortress', x: 40, y: 70, z: -12, dim: 'minecraft:nether' }]));
  openIt(); await tap(PHONE_APPS.findIndex(([a]) => a === 'waypoints')); await tap(1); f = await next(); const tp = f.buttons.findIndex((b) => /Teleport there \(250 battery\)/.test(b)); assert.ok(tp >= 0); f.answer = tp; await wait(10);
  assert.equal(me.dimension, nether); assert.deepEqual(me.location, { x: 40.5, y: 70, z: -11.5 }); me.hand = me.gear.Mainhand; assert.equal(phoneCharge(me.hand), 599 - 1 - 250);
  assert.match(me.bar.at(-1), /Teleported to Fortress/); await settle();
  openIt(); await tap(PHONE_APPS.findIndex(([a]) => a === 'photos')); await tap(0); f = await next(); f.answer = f.buttons.findIndex((b) => /Teleport/.test(b)); await wait(10);
  assert.match(me.bar.at(-1), /cooling down/); assert.equal(me.dimension, nether); await settle();
  assert.equal(PHONE_MAX, 1000);
});

// ---------- 1.5.0: pipes, IT Chests and network storage, the Modem, the Windmill ----------
import { PIPE, IT_CHEST, IT_STORE, IT_STORE_DOUBLE, MODEM, WINDMILL, PIPE_ARMS, windRate } from '../web/apps/minecraft/addons/machines/BP/scripts/data.js';
import { pipeChain } from '../web/apps/minecraft/addons/machines/BP/scripts/logic.js';
const M5 = await import('../web/apps/minecraft/addons/machines/BP/scripts/main.js');

test('1.5.0 rules: a pipe chain runs along each pipe\'s facing (up too) to the container at its end, carrying only within 16 of a powered generator; windmills stronger higher up', () => {
  const pipes = new Map([['1,0,0', 'east'], ['2,0,0', 'up'], ['2,1,0', 'up'], ['2,2,0', 'east']]); const at = (x, y, z) => (pipes.has(`${x},${y},${z}`) ? { kind: 'pipe', facing: pipes.get(`${x},${y},${z}`) } : `${x},${y},${z}` === '3,2,0' ? { kind: 'container' } : null);
  const ok = pipeChain({ x: 1, y: 0, z: 0 }, at, (x) => x === 1); assert.deepEqual([ok.path.length, ok.to], [4, { x: 3, y: 2, z: 0 }]);
  assert.equal(pipeChain({ x: 1, y: 0, z: 0 }, at, () => false).reason, 'unpowered');
  const long = new Map(Array.from({ length: 20 }, (_, i) => [`${i},0,0`, 'east'])); const atL = (x, y, z) => (long.has(`${x},${y},${z}`) ? { kind: 'pipe', facing: 'east' } : x === 20 ? { kind: 'container' } : null);
  assert.equal(pipeChain({ x: 0, y: 0, z: 0 }, atL, (x) => x === 0).reason, 'unpowered', '17 past the generator: no further'); assert.ok(pipeChain({ x: 0, y: 0, z: 0 }, atL, (x) => x === 0 || x === 12).to, 'a second generator carries it on');
  assert.deepEqual([windRate(40), windRate(70), windRate(100), windRate(150)], [1, 3, 5, 8]);
  const pipe = read('BP/blocks/item_pipe.json')['minecraft:block']; assert.deepEqual(pipe.description.traits['minecraft:placement_direction'].enabled_states, ['minecraft:facing_direction']); assert.deepEqual(Object.keys(pipe.description.states).sort(), Object.values(PIPE_ARMS).sort());
  assert.deepEqual(read('BP/recipes/it_chest.json')['minecraft:recipe_shaped'].pattern, ['RIR', 'ICI', 'RIR']);
  for (const [e, n] of [[IT_STORE, 27], [IT_STORE_DOUBLE, 54]]) assert.deepEqual(read(`BP/entities/${e.split(':')[1]}.json`)['minecraft:entity'].components['minecraft:inventory'], { inventory_size: n, container_type: 'chest', private: false });
});

test('1.5.0 in play: a powered pipe chain carries items up from a chest to an IT Chest; IT Chests double up, take a serial, and show on Network Storage (with WiFi from a powered Modem); a windmill charges its battery', async () => {
  await settle();
  const dim = fresh(); const p = new Player(dim, { x: 0, y: 64, z: 3 });
  dim.setBlock(0, 64, 0, 'minecraft:chest'); const src = dim.getBlock({ x: 0, y: 64, z: 0 }).getComponent('minecraft:inventory').container; src.setItem(0, new ItemStack('minecraft:cobblestone', 3));
  const pipeAt = (x, y, z, facing) => { place(p, dim, x, y, z, PIPE); dim.states.set(`${x},${y},${z}`, { ...(dim.states.get(`${x},${y},${z}`) ?? {}), 'minecraft:facing_direction': facing }); };
  pipeAt(1, 64, 0, 'east'); pipeAt(2, 64, 0, 'up'); pipeAt(2, 65, 0, 'east');
  place(p, dim, 3, 65, 0, IT_CHEST); const store = world.players.find((e) => e.typeId === IT_STORE); assert.ok(store, 'its container');
  system.tick(8); assert.equal(store.container.slots.filter(Boolean).length, 0, 'no power: nothing moves');
  dim.setBlock(1, 63, 0, GENERATOR); place(p, dim, 1, 62, 0, BATTERY); world.props.set(`${NS}:charge`, JSON.stringify({ [`${dim.id}:1,62,0`]: 100 }));
  system.tick(40); const moved = store.container.slots.filter(Boolean).reduce((a, i) => a + i.amount, 0); assert.equal(moved, 3, 'all three carried up and along'); assert.equal(src.getItem(0), undefined);
  assert.equal(dim.states.get('2,64,0')[PIPE_ARMS.up], true, 'arms reach the next pipe'); assert.equal(dim.states.get('2,65,0')[PIPE_ARMS.east], true, 'and the chest');
  // A second IT Chest beside it: one double chest holding both.
  place(p, dim, 3, 65, 1, IT_CHEST); const dbl = world.players.find((e) => e.typeId === IT_STORE_DOUBLE && !e.removed); assert.ok(dbl); assert.equal(store.removed, true); assert.equal(dbl.container.size, 54);
  assert.equal(dbl.container.slots.filter(Boolean).reduce((a, i) => a + i.amount, 0), 3);
  // A serial (sneak and use it), then Network Storage on a computer needs WiFi.
  p.isSneaking = true; const ev = { player: p, target: dbl, cancel: false }; world.beforeEvents.playerInteractWithEntity.fire(ev); assert.equal(ev.cancel, true); p.isSneaking = false;
  await tap(['mine-01']); assert.equal(dbl.getDynamicProperty(`${NS}:serial`), 'MINE-01'); assert.deepEqual(M5.itContents('MINE-01'), [{ typeId: 'minecraft:cobblestone', amount: 3 }]);
  dim.setBlock(5, 64, 5, DESK); place(p, dim, 5, 65, 5, COMPUTER); dim.setBlock(6, 65, 5, GENERATOR); place(p, dim, 7, 65, 5, BATTERY);
  const cc = JSON.parse(world.props.get(`${NS}:charge`)); cc[`${dim.id}:7,65,5`] = 500; world.props.set(`${NS}:charge`, JSON.stringify(cc));
  use(p, dim, { x: 5, y: 65, z: 5 }, undefined); await tap(APPS.findIndex(([a]) => a === 'network')); assert.match(p.bar.at(-1), /No WiFi/); await settle();
  place(p, dim, 6, 66, 5, MODEM); dim.setBlock(6, 66, 5, MODEM); assert.equal(M5.wifiAt(dim, { x: 5, y: 65, z: 5 }), true, 'the modem touches the generator');
  use(p, dim, { x: 5, y: 65, z: 5 }, undefined); await tap(APPS.findIndex(([a]) => a === 'network')); await tap(0); await tap('MINE-01');
  const list = await next(); assert.match(list.buttons[2], /MINE-01/); list.answer = 2; await wait(10); const view = await next(); assert.match(view.b, /Cobblestone ×3/); view.answer = null; await settle();
  // A windmill on a battery: charged every 2 seconds, more up high.
  place(p, dim, 20, 100, 20, BATTERY); place(p, dim, 20, 101, 20, WINDMILL); system.tick(40); assert.equal(charge(dim, { x: 20, y: 100, z: 20 }), 5);
  // Breaking an IT Chest half: the other half single again, its things kept.
  dim.setBlock(3, 65, 1, 'minecraft:air'); world.afterEvents.playerBreakBlock.fire({ player: p, block: dim.getBlock({ x: 3, y: 65, z: 1 }), brokenBlockPermutation: { type: { id: IT_CHEST } } });
  const single = world.players.find((e) => e.typeId === IT_STORE && !e.removed); assert.ok(single); assert.equal(single.container.slots.filter(Boolean).reduce((a, i) => a + i.amount, 0), 3); assert.deepEqual(M5.itContents('MINE-01'), [{ typeId: 'minecraft:cobblestone', amount: 3 }], 'the serial follows it');
});
