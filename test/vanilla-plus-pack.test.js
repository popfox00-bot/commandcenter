// The Vanilla Plus add-on (web/apps/minecraft/addons/vanilla-plus): its files are a valid pack, its reckoning is
// right, and each feature works, run against a stand-in for Minecraft's script API (test/helpers/fake-minecraft.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { register } from 'node:module';
import { pathToFileURL } from 'node:url';
import { NS, BIG_TOOLS, WAND, MAGNET, LENS, BACKPACK, LARGE_BACKPACK, BACKPACK_ENTITY, NET, WAYSTONE, ELEVATOR, FEEDER, id } from '../web/apps/minecraft/addons/vanilla-plus/BP/scripts/data.js';
import { veinFrom, square, ripe, wandSpots, nextElevator, waystoneCost, facing, hudLine, clockOf, feederPick, isOre, isLog } from '../web/apps/minecraft/addons/vanilla-plus/BP/scripts/logic.js';

const ROOT = resolve(import.meta.dirname, '../web/apps/minecraft/addons/vanilla-plus');
const read = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));
const info = read('files.json');

test('the pack: stable script modules (no experiments), every item with an icon, three blocks, a backpack\'s hidden container, the recipes', () => {
  const bp = read('BP/manifest.json'); const rp = read('RP/manifest.json');
  assert.deepEqual(bp.dependencies.filter((d) => d.module_name && d.version.includes('beta')), []);
  assert.match(bp.header.name, /^Vanilla Plus v1\.9\.1$/); assert.match(bp.header.description, /Changes: 1\.9\.1: .*1\.9\.0: .*1\.8\.4: .*1\.8\.3: .*1\.8\.2: .*1\.8\.1: .*1\.7\.1: .*1\.7\.0: .*1\.6\.0: .*1\.5\.1: .*1\.5\.0: .*1\.4\.0: .*1\.0\.0/);
  assert.ok(bp.dependencies.some((d) => d.uuid === rp.header.uuid));
  for (const f of info.files) assert.ok(existsSync(join(ROOT, f)), f);
  const tex = read('RP/textures/item_texture.json').texture_data;
  for (const it of info.items) assert.ok(tex[read(`BP/items/${it.split(':')[1]}.json`)['minecraft:item'].components['minecraft:icon']], it);
  assert.deepEqual(info.blocks.sort(), [ELEVATOR, FEEDER, WAYSTONE, XP_BANK, CHUNK_LOADER, REPELLENT, SPRINKLER, GOLDEN_SPRINKLER, TRASH, 'vplus:gravestone'].sort());
  const bag = read('BP/entities/backpack.json')['minecraft:entity'].components;
  assert.deepEqual(bag['minecraft:inventory'], { inventory_size: 54, container_type: 'container' }); assert.equal(bag['minecraft:physics'], undefined, 'it stays put'); assert.equal(bag['minecraft:damage_sensor'].triggers[0].deals_damage, 'no');
  assert.deepEqual(read('BP/recipes/iron_hammer.json')['minecraft:recipe_shaped'].pattern, ['BBB', ' S ', ' S ']);
  assert.deepEqual(read('BP/recipes/netherite_hammer.json')['minecraft:recipe_shapeless'].ingredients.map((i) => i.item).sort(), [id('diamond_hammer'), 'minecraft:netherite_ingot'].sort());
  assert.deepEqual(read('BP/recipes/animal_feeder.json')['minecraft:recipe_shaped'].key.P, { tag: 'minecraft:planks' });
  for (const t of BIG_TOOLS) assert.ok(read(`BP/items/${t.id}.json`)['minecraft:item'].components['minecraft:durability'].max_durability > 0);
});

test('the reckoning: veins (touching every way, capped), the 3 × 3, ripe crops, the wand\'s spots, elevators, waystone costs, the coordinates line, the feeder\'s pick', () => {
  const ore = new Set(['0,0,0', '1,1,0', '2,1,1', '5,5,5']);
  const at = (x, y, z) => (ore.has(`${x},${y},${z}`) ? 'minecraft:coal_ore' : 'minecraft:stone');
  assert.equal(veinFrom({ x: 0, y: 0, z: 0 }, 'minecraft:coal_ore', at).length, 2, 'diagonals join; the far one doesn\'t');
  const big = (x, y, z) => (Math.abs(x) < 10 && Math.abs(y) < 10 && Math.abs(z) < 10 ? 'minecraft:oak_log' : 'minecraft:air');
  assert.equal(veinFrom({ x: 0, y: 0, z: 0 }, 'minecraft:oak_log', big).length, 64, 'capped');
  // Redstone ore glows when touched (another block id): lit and unlit, stone and deepslate, one vein.
  const red = { '1,0,0': 'minecraft:redstone_ore', '2,0,0': 'minecraft:lit_redstone_ore', '3,0,0': 'minecraft:deepslate_redstone_ore', '4,0,0': 'minecraft:lit_deepslate_redstone_ore', '5,0,0': 'minecraft:coal_ore' };
  const rat = (x, y, z) => red[`${x},${y},${z}`] ?? 'minecraft:stone';
  assert.equal(veinFrom({ x: 0, y: 0, z: 0 }, 'minecraft:lit_redstone_ore', rat).length, 4, 'the whole redstone vein, not the coal');
  assert.ok(isOre('minecraft:deepslate_diamond_ore') && isOre('minecraft:ancient_debris') && isLog('minecraft:crimson_stem') && !isLog('minecraft:stripped_oak_log'));
  assert.ok(square({ x: 0, y: 5, z: 0 }, { x: 0, y: -1, z: 0 }).every((q) => q.y === 5));
  assert.ok(ripe('minecraft:wheat', () => 7) && !ripe('minecraft:wheat', () => 6) && ripe('minecraft:nether_wart', () => 3));
  const floor = (x, y, z) => (y === 0 && Math.abs(x) <= 2 && Math.abs(z) <= 2 ? 'minecraft:stone' : 'minecraft:air');
  assert.equal(wandSpots({ x: 0, y: 0, z: 0 }, 'Up', 1, floor).length, 9); assert.equal(wandSpots({ x: 0, y: 0, z: 0 }, 'Up', 2, floor).length, 25);
  assert.ok(wandSpots({ x: 0, y: 0, z: 0 }, 'Up', 1, floor).every((q) => q.y === 1));
  const shaft = (x, y, z) => (y === 0 || y === 10 ? ELEVATOR : y === 20 ? ELEVATOR : y === 21 ? 'minecraft:stone' : 'minecraft:air');
  assert.equal(nextElevator(0, 0, 0, 1, shaft, ELEVATOR), 10); assert.equal(nextElevator(0, 10, 0, 1, shaft, ELEVATOR), null, 'one with no room above is skipped');
  assert.equal(nextElevator(0, 10, 0, -1, shaft, ELEVATOR), 0);
  assert.deepEqual([waystoneCost({ x: 0, z: 0, dim: 'o' }, { x: 100, z: 0, dim: 'o' }), waystoneCost({ x: 0, z: 0, dim: 'o' }, { x: 2100, z: 0, dim: 'o' }), waystoneCost({ x: 0, z: 0, dim: 'o' }, { x: 9e4, z: 0, dim: 'o' }), waystoneCost({ x: 0, z: 0, dim: 'o' }, { x: 0, z: 0, dim: 'n' })], [1, 5, 5, 5]);
  assert.deepEqual([facing({ x: 0, z: -1 }), facing({ x: 1, z: 0 }), facing({ x: 0, z: 1 }), facing({ x: -1, z: 0 })], ['North', 'East', 'South', 'West']);
  assert.match(hudLine({ x: -3.4, y: 64.9, z: 12 }, { x: 0, z: -1 }, 'Dark Forest', null), /X -4 {2}Y 64 {2}Z 12.*North · Dark Forest/);
  assert.equal(clockOf(6000, 2), 'Day 2 12:00');
  assert.deepEqual(feederPick({ 'minecraft:cow': { adults: 2, all: 3 } }, { 'minecraft:wheat': 4 }), { type: 'minecraft:cow', food: 'minecraft:wheat' });
  assert.equal(feederPick({ 'minecraft:cow': { adults: 1, all: 1 } }, { 'minecraft:wheat': 4 }), null, 'two adults needed');
  assert.equal(feederPick({ 'minecraft:cow': { adults: 2, all: 16 } }, { 'minecraft:wheat': 4 }), null, 'up to 16');
  assert.equal(feederPick({ 'minecraft:pig': { adults: 2, all: 2 } }, { 'minecraft:wheat': 4 }), null, 'its own food');
});

// ---------- the features, in a stand-in for Minecraft ----------

const fakeUrl = pathToFileURL(resolve(import.meta.dirname, 'helpers/fake-minecraft.js')).href;
register(`data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, n) { if (s.startsWith('@minecraft/')) return { url: ${JSON.stringify(fakeUrl)}, shortCircuit: true }; return n(s, c); }`)}`);
const mc = await import(fakeUrl);
await import(pathToFileURL(join(ROOT, 'BP/scripts/main.js')).href);
const { world, system, Dimension, Player, ItemStack, Thing, forms, EnchantmentType } = mc;
let n = 0;
const fresh = (fill = 'minecraft:air') => { world.players.length = 0; world.props.clear(); return new Dimension(`vp-${n++}`, fill); };
const brk = (p, dim, at, type, tool, states) => { dim.setBlock(at.x, at.y, at.z, 'minecraft:air'); world.afterEvents.playerBreakBlock.fire({ player: p, block: dim.getBlock(at), brokenBlockPermutation: { type: { id: type }, getState: (s) => states?.[s] }, itemStackBeforeBreak: tool }); };
const destroyed = (dim) => dim.commands.filter((c) => c.endsWith('air destroy')).length;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test('vein miner: sneaking with a pickaxe on an ore takes the vein (each block a use); not sneaking, just the one; an axe on a log, the tree', () => {
  const d2 = fresh('minecraft:stone'); const q = new Player(d2, { x: 0, y: 0, z: 0 });
  for (const [x, y, z] of [[1, 0, 0], [2, 0, 0], [2, 1, 1], [3, 2, 1]]) d2.setBlock(x, y, z, 'minecraft:iron_ore');
  const pk = new ItemStack('minecraft:iron_pickaxe'); q.hand = pk; q.isSneaking = true;
  brk(q, d2, { x: 0, y: 0, z: 1 }, 'minecraft:iron_ore', pk); d2.setBlock(0, 0, 1, 'minecraft:air');
  assert.equal(destroyed(d2), 4); assert.equal(pk.dur.damage, 4, 'a use each');
  const d3 = fresh('minecraft:stone'); const r = new Player(d3, { x: 0, y: 0, z: 0 }); d3.setBlock(1, 0, 0, 'minecraft:iron_ore');
  r.hand = new ItemStack('minecraft:iron_pickaxe'); brk(r, d3, { x: 0, y: 0, z: 0 }, 'minecraft:iron_ore', r.hand); assert.equal(destroyed(d3), 0, 'not sneaking');
  const d4 = fresh(); const s = new Player(d4, { x: 5, y: 0, z: 0 }); for (let y = 1; y < 6; y++) d4.setBlock(0, y, 0, 'minecraft:oak_log');
  s.isSneaking = true; s.hand = new ItemStack('minecraft:iron_axe'); brk(s, d4, { x: 0, y: 0, z: 0 }, 'minecraft:oak_log', s.hand);
  assert.equal(destroyed(d4), 5);
});

test('vein miner on another pack\'s ore (Mining Plus\'s, which drops by script): each block broken is told to that pack (cc:mined), with the tool and its Fortune', () => {
  const d = fresh('minecraft:stone'); const q = new Player(d, { x: 0, y: 0, z: 0 });
  for (const x of [1, 2]) d.setBlock(x, 0, 0, 'miningplus:wolframite_ore');
  const pk = new ItemStack('minecraft:diamond_pickaxe'); pk.ench.push({ type: new EnchantmentType('fortune'), level: 2 }); q.hand = pk; q.isSneaking = true;
  const told = []; const on = (ev) => { if (ev.id === 'cc:mined') told.push(JSON.parse(ev.message)); }; system.afterEvents.scriptEventReceive.subscribe(on);
  brk(q, d, { x: 0, y: 0, z: 0 }, 'miningplus:wolframite_ore', pk); system.tick(2);
  assert.deepEqual(told.map((m) => [m.x, m.type, m.tool, m.fortune, m.silk]).sort(), [[1, 'miningplus:wolframite_ore', 'minecraft:diamond_pickaxe', 2, false], [2, 'miningplus:wolframite_ore', 'minecraft:diamond_pickaxe', 2, false]]);
  assert.equal(destroyed(d), 2, 'and broken as before');
});

test('hammers and excavators: the 3 × 3 across the face (not bedrock, not what the tool doesn\'t dig); sneaking, one block', () => {
  const dim = fresh('minecraft:stone'); const p = new Player(dim, { x: 0, y: 1, z: 0 }); p.view = { x: 0, y: -1, z: 0 };
  dim.setBlock(1, 0, 1, 'minecraft:bedrock'); dim.setBlock(-1, 0, 1, 'minecraft:oak_planks');
  const ham = new ItemStack(id('iron_hammer')); p.hand = ham;
  brk(p, dim, { x: 0, y: 0, z: 0 }, 'minecraft:stone', ham);
  assert.equal(destroyed(dim), 6, '8 round it less bedrock and planks'); assert.equal(dim.typeAt(1, 0, 1), 'minecraft:bedrock');
  const d2 = fresh('minecraft:dirt'); const q = new Player(d2, { x: 0, y: 1, z: 0 }); q.view = { x: 0, y: -1, z: 0 }; q.hand = new ItemStack(id('diamond_excavator'));
  brk(q, d2, { x: 0, y: 0, z: 0 }, 'minecraft:dirt', q.hand); assert.equal(destroyed(d2), 8);
  q.isSneaking = true; d2.commands.length = 0; brk(q, d2, { x: 5, y: 0, z: 5 }, 'minecraft:dirt', q.hand); assert.equal(destroyed(d2), 0);
});

test('farming: a ripe crop harvested is planted again from its own seeds; right-clicking one harvests it in place; an unripe one is left be', () => {
  const dim = fresh(); const p = new Player(dim, { x: 0, y: 1, z: 2 });
  dim.spawnItem(new ItemStack('minecraft:wheat_seeds', 3), { x: 0.5, y: 1.2, z: 0.5 });
  brk(p, dim, { x: 0, y: 1, z: 0 }, 'minecraft:wheat', undefined, { growth: 7 });
  assert.equal(dim.typeAt(0, 1, 0), 'minecraft:wheat'); assert.equal(dim.drops.find((d) => d.getComponent('minecraft:item').itemStack.typeId === 'minecraft:wheat_seeds').getComponent('minecraft:item').itemStack.amount, 2, 'one seed planted');
  // Right-click: ripe carrots harvested (destroy) and replanted.
  dim.setBlock(3, 1, 0, 'minecraft:carrots'); dim.states.set('3,1,0', { growth: 7 }); dim.spawnItem(new ItemStack('minecraft:carrot', 2), { x: 3.5, y: 1.2, z: 0.5 });
  const ev = { player: p, block: dim.getBlock({ x: 3, y: 1, z: 0 }), itemStack: undefined, isFirstEvent: true, cancel: false };
  world.beforeEvents.playerInteractWithBlock.fire(ev);
  assert.equal(ev.cancel, true); assert.ok(dim.commands.includes('setblock 3 1 0 air destroy')); assert.equal(dim.typeAt(3, 1, 0), 'minecraft:carrots');
  dim.setBlock(6, 1, 0, 'minecraft:wheat'); dim.states.set('6,1,0', { growth: 3 });
  const ev2 = { player: p, block: dim.getBlock({ x: 6, y: 1, z: 0 }), isFirstEvent: true, cancel: false }; world.beforeEvents.playerInteractWithBlock.fire(ev2); assert.equal(ev2.cancel, false);
});

test('tool swap: when the held tool breaks, the next of its kind comes to hand (the same tool first)', () => {
  const dim = fresh(); const p = new Player(dim, { x: 0, y: 0, z: 0 });
  const old = new ItemStack('minecraft:diamond_pickaxe'); old.dur.damage = 499; p.inv[0] = old;
  p.inv[4] = new ItemStack('minecraft:iron_pickaxe'); p.inv[7] = new ItemStack('minecraft:diamond_pickaxe');
  system.tick(2); p.inv[0] = undefined; system.tick(2);
  assert.equal(p.inv[0]?.typeId, 'minecraft:diamond_pickaxe'); assert.equal(p.inv[7], undefined); assert.ok(p.inv[4], 'the iron one left');
  p.inv[0] = undefined; system.tick(2); assert.equal(p.inv[0], undefined, 'a fresh tool put away isn\'t replaced');
});

test('building wand: a 3 × 3 (sneak: 5 × 5) of the block clicked on its face, from your inventory', () => {
  const dim = fresh(); const p = new Player(dim, { x: 0, y: 2, z: 4 });
  for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) dim.setBlock(x, 0, z, 'minecraft:stone');
  p.inv[1] = new ItemStack('minecraft:stone', 20);
  const ev = { player: p, block: dim.getBlock({ x: 0, y: 0, z: 0 }), blockFace: 'Up', itemStack: new ItemStack(WAND), isFirstEvent: true, cancel: false };
  world.beforeEvents.playerInteractWithBlock.fire(ev);
  assert.equal(ev.cancel, true); assert.equal([...dim.blocks.entries()].filter(([k, t]) => k.split(',')[1] === '1' && t === 'minecraft:stone').length, 9);
  assert.equal(p.inv[1].amount, 11);
  p.isSneaking = true; world.beforeEvents.playerInteractWithBlock.fire({ ...ev, block: dim.getBlock({ x: 0, y: 1, z: 0 }), cancel: false });
  assert.equal(p.inv[1].amount, 2, 'only on its own kind: the 3 × 3 placed before'); assert.match(p.bar.at(-1), /Placed 9/);
});

test('magnet ring: used, it switches on (and off); while on and carried, drops and experience nearby come to you; sneaking pauses it; put away, it stops', () => {
  const dim = fresh(); const p = new Player(dim, { x: 0, y: 64, z: 0 }); p.inv[20] = new ItemStack(MAGNET);
  system.tick(20); const d = dim.spawnItem(new ItemStack('minecraft:cobblestone'), { x: 6, y: 64, z: 0 }); const far = dim.spawnItem(new ItemStack('minecraft:dirt'), { x: 30, y: 64, z: 0 });
  system.tick(4); assert.equal(d.location.x, 6, 'off until switched on');
  p.hand = p.inv[20]; world.afterEvents.itemUse.fire({ source: p, itemStack: p.hand }); assert.match(p.bar.at(-1), /Magnet on/); assert.deepEqual(p.hand.getLore(), ['§aOn']); p.inv[20] = p.hand;
  p.isSneaking = true; system.tick(24); assert.equal(d.location.x, 6);
  p.isSneaking = false; system.tick(4); assert.deepEqual(d.location, p.location); assert.equal(far.location.x, 30);
  // Into a chest: on still, but not carried, so it stops.
  p.inv[20] = undefined; p.hand = undefined; system.tick(20); const d2 = dim.spawnItem(new ItemStack('minecraft:stone'), { x: 4, y: 64, z: 0 }); system.tick(4); assert.equal(d2.location.x, 4);
});

test('gravestone: what you dropped and all your experience kept in a gravestone where you fell; only you can open it (armor worn again, the experience back); respawning, a marker leads there', () => {
  const dim = fresh(); const p = new Player(dim, { x: 10.4, y: 70, z: -3.2 }); p.level = 10; const other = new Player(dim, { x: 12, y: 70, z: -3 });
  dim.spawnItem(new ItemStack('minecraft:diamond', 5), { x: 10.6, y: 70.3, z: -3 }); dim.spawnItem(new ItemStack('minecraft:iron_chestplate'), { x: 11, y: 70, z: -3 });
  const xp = p.getTotalXp(); world.afterEvents.entityDie.fire({ deadEntity: p }); system.tick(1);
  assert.equal(dim.typeAt(10, 70, -4), 'vplus:gravestone'); assert.equal(dim.drops.filter((d) => d.typeId === 'minecraft:item').length, 0, 'the drops are in it');
  const graves = JSON.parse(world.props.get(`${NS}:graves`)); const g = graves[`${dim.id}:10,70,-4`]; assert.deepEqual([g.owner, g.xp], [p.name, xp]);
  p.location = { x: 0, y: 64, z: 0 }; world.afterEvents.playerSpawn.fire({ player: p, initialSpawn: false }); assert.equal(p.waypoints.length, 1); assert.match(p.bar.at(-1), /gravestone at 10, 70, -4/);
  const use = (who) => world.beforeEvents.playerInteractWithBlock.fire({ player: who, block: dim.getBlock({ x: 10, y: 70, z: -4 }), isFirstEvent: true, cancel: false });
  use(other); system.tick(1); assert.match(other.bar.at(-1), /only they can take them/); assert.equal(dim.typeAt(10, 70, -4), 'vplus:gravestone');
  p.level = 0; p.xp = 0; use(p); system.tick(1);
  assert.equal(p.gear.Chest?.typeId, 'minecraft:iron_chestplate', 'worn again'); assert.equal(p.bag.find((i) => i.typeId === 'minecraft:diamond')?.amount, 5);
  assert.equal(p.getTotalXp(), xp, 'all of it back'); assert.equal(dim.typeAt(10, 70, -4), 'minecraft:air'); assert.match(p.bar.at(-1), /Recovered 6 items and \d+ experience/);
});

test('backpack: used from your hand it opens a menu; put things in, close it, and it\'s all kept (whole) for next time, anywhere; take things out; the large one holds 54', async () => {
  const dim = fresh(); const p = new Player(dim, { x: 3.5, y: 64, z: -7.2 }); p.hand = new ItemStack(BACKPACK); p.inv[0] = p.hand; // (held: its hotbar slot)
  const sword = new ItemStack('minecraft:diamond_sword'); sword.nameTag = 'Edge'; p.inv[12] = sword; p.inv[13] = new ItemStack('minecraft:gold_ingot', 40); p.inv[2] = new ItemStack('minecraft:bread', 5);
  world.afterEvents.itemUse.fire({ source: p, itemStack: p.hand });
  let menu = forms.at(-1); assert.match(menu.t, /Backpack \(0\/27\)/); assert.equal(menu.buttons[0], '§2Put in…');
  menu.answer = 0; await wait(30); // "Put in…"
  const put = forms.at(-1); assert.match(put.buttons[0], /Everything\n§7\(not hotbar\)/); assert.ok(put.buttons.some((b) => /Bread[\s\S]*bar/.test(b)));
  put.answer = 0; await wait(30); // everything but the hotbar
  menu = forms.at(-1); assert.match(menu.t, /\(2\/27\)/); assert.ok(menu.buttons.some((b) => b.startsWith('Edge'))); assert.equal(p.inv[12], undefined); assert.ok(p.inv[2] && p.inv[0], 'the hotbar stays');
  menu.answer = null; await wait(30); // closed: saved
  assert.equal(world.players.some((e) => e.typeId === BACKPACK_ENTITY && !e.removed), false, 'nothing left in the world');
  assert.match(p.hand.getLore()[0] ?? '', /2\/27 slots used/);
  // Somewhere else entirely: open it again, take the sword out.
  p.location = { x: 900, y: 70, z: 900 }; world.afterEvents.itemUse.fire({ source: p, itemStack: p.hand });
  menu = forms.at(-1); assert.match(menu.t, /\(2\/27\)/); const at = menu.buttons.findIndex((b) => b.startsWith('Edge'));
  menu.answer = at; await wait(30);
  assert.equal(p.inv.find((it) => it?.nameTag === 'Edge')?.typeId, sword.typeId, 'the sword, name and all'); assert.match(forms.at(-1).t, /\(1\/27\)/);
  forms.at(-1).answer = null; await wait(30);
  // The large one: 54 slots.
  p.hand = new ItemStack(LARGE_BACKPACK); world.afterEvents.itemUse.fire({ source: p, itemStack: p.hand }); assert.match(forms.at(-1).t, /Large Backpack \(0\/54\)/);
  forms.at(-1).answer = null; await wait(30);
});

test('waystones: placing one names it; using one lists the others and takes you there for a few levels; breaking one forgets it', async () => {
  const dim = fresh(); const p = new Player(dim, { x: 0, y: 64, z: 0 }); p.level = 10;
  dim.setBlock(0, 64, 0, WAYSTONE); world.afterEvents.playerPlaceBlock.fire({ player: p, block: dim.getBlock({ x: 0, y: 64, z: 0 }) });
  forms.at(-1).answer = 'Home'; await wait(40);
  dim.setBlock(1200, 70, 0, WAYSTONE); world.afterEvents.playerPlaceBlock.fire({ player: p, block: dim.getBlock({ x: 1200, y: 70, z: 0 }) }); await wait(40);
  assert.deepEqual(JSON.parse(world.props.get(`${NS}:waystones`)).map((w) => w.name), ['Home', 'Waystone 2']);
  const ev = { player: p, block: dim.getBlock({ x: 0, y: 64, z: 0 }), isFirstEvent: true, cancel: false }; world.beforeEvents.playerInteractWithBlock.fire(ev);
  assert.equal(ev.cancel, true); const menu = forms.at(-1); assert.match(menu.buttons[0], /Waystone 2[\s\S]*3 levels/); menu.answer = 0; await wait(40);
  assert.deepEqual([p.location.x, p.location.y, p.level], [1200.5, 71, 7]);
  dim.setBlock(1200, 70, 0, 'minecraft:air'); world.afterEvents.playerBreakBlock.fire({ player: p, block: dim.getBlock({ x: 1200, y: 70, z: 0 }), brokenBlockPermutation: { type: { id: WAYSTONE }, getState: () => undefined } });
  assert.deepEqual(JSON.parse(world.props.get(`${NS}:waystones`)).map((w) => w.name), ['Home']);
});

test('elevators: jump on one to rise to the next; sneak to go down; the coordinates line with a compass, the time with a clock', () => {
  const dim = fresh(); const p = new Player(dim, { x: 0.5, y: 1, z: 0.5 });
  dim.setBlock(0, 0, 0, ELEVATOR); dim.setBlock(0, 12, 0, ELEVATOR);
  world.afterEvents.playerButtonInput.fire({ player: p, button: 'Jump', newButtonState: 'Pressed' }); assert.equal(p.location.y, 13);
  world.afterEvents.playerButtonInput.fire({ player: p, button: 'Sneak', newButtonState: 'Pressed' }); assert.equal(p.location.y, 1);
  p.location = { x: 5.5, y: 1, z: 0.5 }; world.afterEvents.playerButtonInput.fire({ player: p, button: 'Jump', newButtonState: 'Pressed' }); assert.equal(p.location.y, 1, 'not on one');
  dim.biome = 'minecraft:cherry_grove'; p.location = { x: -20.2, y: 64, z: 7 }; p.hand = new ItemStack('minecraft:compass'); system.tick(10);
  assert.match(p.bar.at(-1), /X -21 {2}Y 64 {2}Z 7.*North · Cherry Grove/);
  world.time = 18000; world.day = 4; p.hand = new ItemStack('minecraft:clock'); system.tick(10); assert.match(p.bar.at(-1), /Day 4 00:00/);
});

test('armor stands: sneak and use one with an empty hand, and your armor and its swap', () => {
  const dim = fresh(); const p = new Player(dim, { x: 0, y: 64, z: 0 }); p.gear.Head = new ItemStack('minecraft:iron_helmet'); p.gear.Chest = new ItemStack('minecraft:iron_chestplate');
  const stand = new Thing(dim, 'minecraft:armor_stand', { x: 1, y: 64, z: 0 }); const worn = { Head: new ItemStack('minecraft:diamond_helmet') };
  stand.getComponent = (k) => (k === 'minecraft:equippable' ? { getEquipment: (s) => worn[s], setEquipment: (s, it) => { worn[s] = it; } } : undefined);
  p.isSneaking = true; const ev = { player: p, target: stand, itemStack: undefined, cancel: false }; world.beforeEvents.playerInteractWithEntity.fire(ev);
  assert.equal(ev.cancel, true); assert.equal(p.gear.Head.typeId, 'minecraft:diamond_helmet'); assert.equal(p.gear.Chest, undefined);
  assert.deepEqual([worn.Head.typeId, worn.Chest.typeId], ['minecraft:iron_helmet', 'minecraft:iron_chestplate']);
});

test('animal feeder: give it food and it breeds two adults of an animal that eats it; mob net: catch a cow (all of it), let it out elsewhere; not a zombie', () => {
  const dim = fresh(); const p = new Player(dim, { x: 0, y: 64, z: 0 }); dim.setBlock(0, 64, 0, FEEDER);
  p.hand = new ItemStack('minecraft:wheat', 10);
  world.beforeEvents.playerInteractWithBlock.fire({ player: p, block: dim.getBlock({ x: 0, y: 64, z: 0 }), itemStack: p.hand, isFirstEvent: true, cancel: false });
  assert.equal(p.hand, undefined); assert.match(p.bar.at(-1), /10 wheat/);
  const cow1 = new Thing(dim, 'minecraft:cow', { x: 3, y: 64, z: 0 }); const cow2 = new Thing(dim, 'minecraft:cow', { x: -2, y: 64, z: 1 }); world.players.push(cow1, cow2);
  system.tick(200);
  assert.equal(dim.spawned.at(-1).type, 'minecraft:cow<minecraft:entity_born>'); assert.equal(JSON.parse(world.props.get(`${NS}:feeders`))[`${dim.id}:0,64,0`].food['minecraft:wheat'], 8);
  // The net.
  p.hand = new ItemStack(NET); const ev = { player: p, target: cow1, itemStack: p.hand, cancel: false }; world.beforeEvents.playerInteractWithEntity.fire(ev);
  assert.equal(ev.cancel, true); assert.ok(!world.players.includes(cow1)); assert.match(p.hand.getLore()[0], /Holds: cow/);
  const ev2 = { player: p, block: dim.getBlock({ x: 20, y: 63, z: 20 }), itemStack: p.hand, isFirstEvent: true, cancel: false }; world.beforeEvents.playerInteractWithBlock.fire(ev2);
  assert.ok(world.players.includes(cow1)); assert.deepEqual([Math.floor(cow1.location.x), Math.floor(cow1.location.y)], [20, 64]); assert.equal(p.hand.getDynamicProperty(`${NS}:caught`), undefined);
  const zombie = new Thing(dim, 'minecraft:zombie', { x: 2, y: 64, z: 2 }); zombie.getComponent = (k) => (k === 'minecraft:type_family' ? { hasTypeFamily: (f) => f === 'monster' } : undefined); world.players.push(zombie);
  world.beforeEvents.playerInteractWithEntity.fire({ player: p, target: zombie, itemStack: p.hand, cancel: false }); assert.ok(world.players.includes(zombie)); assert.match(p.bar.at(-1), /won't hold that/);
});

test('alongside the other packs: its own pack ids and namespace, no item, block or recipe in common; the app\'s card shows real icons', async () => {
  const A = resolve(import.meta.dirname, '../web/apps/minecraft/addons');
  const uuids = (a) => ['BP', 'RP'].flatMap((k) => { const m = JSON.parse(readFileSync(join(A, a, k, 'manifest.json'), 'utf8')); return [m.header.uuid, ...m.modules.map((x) => x.uuid)]; });
  const all = ['ore-finder', 'enderite', 'vanilla-plus'].flatMap(uuids); assert.equal(new Set(all).size, all.length);
  for (const other of ['ore-finder', 'enderite']) {
    const o = JSON.parse(readFileSync(join(A, other, 'files.json'), 'utf8'));
    assert.deepEqual(info.items.filter((i) => o.items.includes(i)), []); assert.ok(info.items.every((i) => i.startsWith(`${NS}:`)));
  }
  const { ADDONS } = await import('../web/apps/minecraft/addons.js');
  for (const [file] of ADDONS.find((a) => a.dir === 'vanilla-plus').icons) assert.ok(info.files.includes(`RP/textures/items/${file}.png`), file);
});

test('full-bright: the lens switches it on (night vision kept up, never running low) and off; remembered; only while you carry it', () => {
  const dim = fresh(); const p = new Player(dim, { x: 0, y: 64, z: 0 }); p.hand = new ItemStack(LENS); p.inv[0] = p.hand;
  world.afterEvents.itemUse.fire({ source: p, itemStack: p.hand }); assert.match(p.bar.at(-1), /Full-bright on/); p.inv[0] = p.hand;
  system.tick(20); assert.equal(p.getEffect('night_vision').duration, 400);
  p.effects.set('night_vision', { duration: 250, amplifier: 0 }); system.tick(20); assert.equal(p.getEffect('night_vision').duration, 400, 'topped up before it flickers');
  // Put in a chest: the light goes; picked up again, it's back (still switched on).
  const lens = p.inv[0]; p.inv[0] = undefined; p.hand = undefined; system.tick(20); assert.equal(p.getEffect('night_vision'), undefined, 'not carried');
  p.inv[3] = lens; system.tick(20); assert.equal(p.getEffect('night_vision').duration, 400);
  p.hand = lens; world.afterEvents.itemUse.fire({ source: p, itemStack: p.hand }); assert.equal(p.getEffect('night_vision'), undefined); system.tick(20); assert.equal(p.getEffect('night_vision'), undefined);
});

// ---------- 1.3.0 ----------
import { XP_BANK, CHUNK_LOADER, SPAWNER_PICKAXE, CAPTURED_SPAWNER, SICKLE, SPIDER_KING, RUNE, RUNE_KEY } from '../web/apps/minecraft/addons/vanilla-plus/BP/scripts/data.js';
import { xpForLevel, levelForXp, chunkOf, chunkOutline, runeAt } from '../web/apps/minecraft/addons/vanilla-plus/BP/scripts/logic.js';

test('1.3.0 reckoning: the experience curve, a chunk and its outline, the Spider King\'s rune', () => {
  assert.deepEqual([xpForLevel(0), xpForLevel(16), xpForLevel(17), xpForLevel(30), xpForLevel(32)], [0, 352, 394, 1395, 1628]);
  assert.deepEqual([levelForXp(1395), levelForXp(1394), levelForXp(10)], [30, 29, 1]);
  assert.deepEqual(chunkOf(-1, 17), { x0: -16, z0: 16, x1: -1, z1: 31 });
  const pts = chunkOutline(chunkOf(5, 5), [64, 68]); assert.ok(pts.every((q) => q.x === 0 || q.x === 16 || q.z === 0 || q.z === 16), 'on the border');
  const laid = new Map(); const c = { x: 10, y: 64, z: 10 };
  RUNE.forEach((row, r) => [...row].forEach((k, col) => { if (k !== '.') laid.set(`${c.x + col - 2},64,${c.z + r - 2}`, RUNE_KEY[k]); }));
  const at = (x, y, z) => laid.get(`${x},${y},${z}`) ?? 'minecraft:air';
  assert.deepEqual([runeAt(c, at).ok, runeAt(c, at).blocks.length], [true, 17]);
  laid.set('8,64,8', 'minecraft:gold_block'); assert.equal(runeAt(c, at).ok, false, 'a gold block for a diamond one won\'t do');
});

test('quick stack: sneak-use a chest with an empty hand and what you carry of its kinds goes in (not your hotbar)', () => {
  const dim = fresh(); const p = new Player(dim, { x: 0, y: 64, z: 0 }); dim.setBlock(1, 64, 0, 'minecraft:chest');
  const box = dim.getBlock({ x: 1, y: 64, z: 0 }).getComponent('minecraft:inventory').container; box.setItem(0, new ItemStack('minecraft:cobblestone', 10)); box.setItem(1, new ItemStack('minecraft:iron_ingot', 3));
  p.inv[12] = new ItemStack('minecraft:cobblestone', 20); p.inv[20] = new ItemStack('minecraft:iron_ingot', 5); p.inv[21] = new ItemStack('minecraft:dirt', 30); p.inv[3] = new ItemStack('minecraft:cobblestone', 64);
  p.isSneaking = true; const ev = { player: p, block: dim.getBlock({ x: 1, y: 64, z: 0 }), itemStack: undefined, isFirstEvent: true, cancel: false };
  world.beforeEvents.playerInteractWithBlock.fire(ev);
  assert.equal(ev.cancel, true); assert.equal(box.getItem(0).amount, 30); assert.equal(box.getItem(1).amount, 8);
  assert.deepEqual([p.inv[12], p.inv[20], p.inv[21]?.typeId, p.inv[3]?.amount], [undefined, undefined, 'minecraft:dirt', 64]); assert.match(p.bar.at(-1), /25 items put away/);
});

test('experience bank: put levels in, take them out (exactly, on the game\'s curve), fill empty bottles', async () => {
  const dim = fresh(); const p = new Player(dim, { x: 0, y: 64, z: 0 }); dim.setBlock(0, 63, 1, XP_BANK); p.level = 30;
  // (Each time: use the bank, pick, and the menu closes: no menu opens again after a choice.)
  const use = () => world.beforeEvents.playerInteractWithBlock.fire({ player: p, block: dim.getBlock({ x: 0, y: 63, z: 1 }), isFirstEvent: true, cancel: false });
  const choose = async (i) => { use(); const m = forms.at(-1); const n = forms.length; m.answer = i; await wait(40); assert.equal(forms.length, n, 'the menu closed'); };
  use(); assert.match(forms.at(-1).b, /You: level 30 \(1395 points\)/); forms.at(-1).answer = null; await wait(10);
  await choose(1); // 10 levels in
  assert.equal(p.level, 20); assert.equal(p.getDynamicProperty(`${NS}:xp`), 1395 - xpForLevel(20)); assert.match(p.bar.at(-1), /Banked: \d+ points · you: level 20/);
  await choose(2); assert.equal(p.level, 30); assert.equal(p.getDynamicProperty(`${NS}:xp`), 0); // 10 out
  await choose(0); assert.equal(p.level, 0); assert.equal(p.getDynamicProperty(`${NS}:xp`), 1395); // all in
  p.inv[5] = new ItemStack('minecraft:glass_bottle', 20);
  await choose(4); // fill bottles
  assert.equal(p.inv[5], undefined); assert.equal(p.bag.find((i) => i?.typeId === 'minecraft:experience_bottle')?.amount, 20); assert.equal(p.getDynamicProperty(`${NS}:xp`), 1395 - 200);
});

test('chunk loader: placed, its chunk becomes a ticking area and its border lights up for 10 seconds; broken, it\'s let go; ten at most', () => {
  const dim = fresh(); const p = new Player(dim, { x: 0, y: 64, z: 0 }); dim.setBlock(20, 64, -3, CHUNK_LOADER);
  world.afterEvents.playerPlaceBlock.fire({ player: p, block: dim.getBlock({ x: 20, y: 64, z: -3 }) });
  assert.ok(dim.commands.some((c) => /^tickingarea add 16 -64 -16 31 319 -1 vplus_cl_/.test(c)), dim.commands.join('\n')); assert.match(p.bar.at(-1), /Chunk kept loaded: 16, -16 to 31, -1 \(1\/10\)/);
  system.tick(10); const lit = (dim.particles ?? []).filter((q) => q.id === 'minecraft:endrod'); assert.ok(lit.length > 100);
  assert.ok(lit.every((q) => q.at.x === 16 || q.at.x === 32 || q.at.z === -16 || q.at.z === 0));
  const n0 = dim.particles.length; system.tick(100); assert.ok(dim.particles.length > n0, 'still lit after 5 s'); system.tick(110); const n1 = dim.particles.length; system.tick(20); assert.equal(dim.particles.length, n1, 'gone after 10 s'); assert.ok(n1 > n0);
  dim.setBlock(20, 64, -3, 'minecraft:air'); world.afterEvents.playerBreakBlock.fire({ player: p, block: dim.getBlock({ x: 20, y: 64, z: -3 }), brokenBlockPermutation: { type: { id: CHUNK_LOADER } } });
  assert.ok(dim.commands.some((c) => /^tickingarea remove vplus_cl_/.test(c))); assert.deepEqual(JSON.parse(world.props.get(`${NS}:loaders`)), []);
  world.props.set(`${NS}:loaders`, JSON.stringify(Array.from({ length: 10 }, (_, i) => `x${i}`))); dim.setBlock(100, 64, 100, CHUNK_LOADER);
  world.afterEvents.playerPlaceBlock.fire({ player: p, block: dim.getBlock({ x: 100, y: 64, z: 100 }) }); assert.match(p.bar.at(-1), /allows 10 loaded areas/);
});

test('the sickle reaps every ripe crop in the 5 × 5 and replants them; the Spider King rises from his rune, poisons, webs, and drops the Spawner Pickaxe, which lifts a spawner and sets it down elsewhere', () => {
  const dim = fresh(); const p = new Player(dim, { x: 0, y: 65, z: 0 });
  for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) { dim.setBlock(x, 64, z, 'minecraft:wheat'); dim.states.set(`${x},64,${z}`, { growth: x === 2 ? 3 : 7 }); dim.spawnItem(new ItemStack('minecraft:wheat_seeds', 2), { x: x + 0.5, y: 64.2, z: z + 0.5 }); }
  const sickle = new ItemStack(SICKLE); p.hand = sickle;
  dim.setBlock(0, 64, 0, 'minecraft:air'); world.afterEvents.playerBreakBlock.fire({ player: p, block: dim.getBlock({ x: 0, y: 64, z: 0 }), brokenBlockPermutation: { type: { id: 'minecraft:wheat' }, getState: () => 7 }, itemStackBeforeBreak: sickle });
  assert.equal(destroyed(dim), 19, 'the 24 round it, less the five unripe'); assert.equal(dim.typeAt(-2, 64, -2), 'minecraft:wheat'); assert.equal(sickle.dur.damage, 19);
  // The Spider King.
  world.players.length = 0; const ow = new Dimension('minecraft:overworld', 'minecraft:air'); const q = new Player(ow, { x: 3, y: 64, z: 3 });
  const c = { x: 0, y: 64, z: 0 }; RUNE.forEach((row, r) => [...row].forEach((k, col) => { if (k !== '.' && k !== 'C') ow.setBlock(c.x + col - 2, 64, c.z + r - 2, RUNE_KEY[k]); }));
  ow.setBlock(0, 64, 0, 'minecraft:web'); world.afterEvents.playerPlaceBlock.fire({ player: q, block: ow.getBlock(c) });
  assert.equal(world.players.find((e) => e.typeId === SPIDER_KING), undefined, 'not yet: he wakes two seconds later'); assert.match(q.bar.at(-1), /Spider King wakes/);
  system.tick(40);
  const king = world.players.find((e) => e.typeId === SPIDER_KING); assert.ok(king); assert.equal(king.nameTag, 'Spider King'); assert.equal(ow.typeAt(-2, 64, -2), 'minecraft:air', 'the rune spent');
  world.afterEvents.entityHitEntity.fire({ damagingEntity: king, hitEntity: q }); assert.equal(q.getEffect('poison').amplifier, 1);
  while (system.currentTick % 240 !== 239) system.tick(1); system.tick(1); assert.equal(ow.typeAt(3, 64, 3), 'minecraft:web', 'webbed');
  // (Each web goes 5 seconds after it's spun: this one may have been spun a moment before.)
  let t = 0; while (ow.typeAt(3, 64, 3) === 'minecraft:web' && t < 100) { system.tick(1); t++; } assert.equal(ow.typeAt(3, 64, 3), 'minecraft:air', 'the web gone again within 5 s'); assert.ok(ow.spawned.some((s) => s.type === 'minecraft:cave_spider'));
  world.afterEvents.entityDie.fire({ deadEntity: king }); const pick = ow.items.find((i) => i.item.typeId === SPAWNER_PICKAXE); assert.ok(pick);
  // The pickaxe lifts a spawner (its mob kept: it's saved whole) and sets it down.
  ow.setBlock(10, 60, 10, 'minecraft:mob_spawner'); q.hand = new ItemStack(SPAWNER_PICKAXE);
  const ev = { player: q, block: ow.getBlock({ x: 10, y: 60, z: 10 }), itemStack: q.hand, cancel: false }; world.beforeEvents.playerBreakBlock.fire(ev);
  assert.equal(ev.cancel, true); assert.equal(ow.typeAt(10, 60, 10), 'minecraft:air'); const cage = q.bag.at(-1); assert.equal(cage.typeId, CAPTURED_SPAWNER);
  q.hand = cage; world.beforeEvents.playerInteractWithBlock.fire({ player: q, block: ow.getBlock({ x: 30, y: 63, z: 30 }), blockFace: 'Up', itemStack: cage, isFirstEvent: true, cancel: false });
  assert.equal(q.hand, undefined); assert.ok(!world.structureManager.get(cage.getDynamicProperty(`${NS}:spawner`)), 'placed and let go');
});

// ---------- 1.4.0 ----------
import { REPELLENT, HOOK, CHARGE, PLANTER, SPRINKLER, GOLDEN_SPRINKLER, TRASH, POUCH } from '../web/apps/minecraft/addons/vanilla-plus/BP/scripts/data.js';
import { tunnel, sowSpots, repelled } from '../web/apps/minecraft/addons/vanilla-plus/BP/scripts/logic.js';

test('1.4.0 reckoning: the charge\'s tunnel along the look, the planter\'s 5 × 5, the lantern\'s reach', () => {
  const t = tunnel({ x: 0, y: 10, z: 0 }, { x: 0.1, y: 0, z: -0.9 }, 8); assert.equal(t.length, 72);
  assert.deepEqual([Math.min(...t.map((q) => q.z)), Math.max(...t.map((q) => q.z))], [-7, 0]); assert.deepEqual([...new Set(t.map((q) => q.y))].sort((a, b) => a - b), [9, 10, 11]);
  const farm = (x, y) => (y === 0 ? 'minecraft:farmland' : 'minecraft:air');
  assert.equal(sowSpots({ x: 0, y: 0, z: 0 }, 'minecraft:farmland', farm).length, 25);
  assert.ok(repelled({ x: 30, z: 5, dim: 'o' }, [{ x: 0, z: 0, dim: 'o' }]) && !repelled({ x: 40, z: 0, dim: 'o' }, [{ x: 0, z: 0, dim: 'o' }]) && !repelled({ x: 1, z: 0, dim: 'n' }, [{ x: 0, z: 0, dim: 'o' }]));
});

test('repellent lantern: monsters spawning within 32 blocks vanish (not animals, not those from spawners or eggs); the trash can, with undo', () => {
  const dim = fresh(); const p = new Player(dim, { x: 0, y: 64, z: 0 }); dim.setBlock(0, 64, 0, REPELLENT);
  world.afterEvents.playerPlaceBlock.fire({ player: p, block: dim.getBlock({ x: 0, y: 64, z: 0 }) });
  const mob = (type, at, monster) => { const t = new Thing(dim, type, at); t.isValid = true; t.getComponent = (k) => (k === 'minecraft:type_family' ? { hasTypeFamily: (f) => f === 'monster' && monster } : undefined); world.players.push(t); return t; };
  const z1 = mob('minecraft:zombie', { x: 20, y: 30, z: 10 }, true); world.afterEvents.entitySpawn.fire({ entity: z1, cause: 'Spawned' }); assert.ok(z1.removed);
  const z2 = mob('minecraft:zombie', { x: 50, y: 64, z: 0 }, true); world.afterEvents.entitySpawn.fire({ entity: z2, cause: 'Spawned' }); assert.ok(!z2.removed, 'out of reach');
  const cow = mob('minecraft:cow', { x: 5, y: 64, z: 0 }, false); world.afterEvents.entitySpawn.fire({ entity: cow, cause: 'Spawned' }); assert.ok(!cow.removed);
  const egg = mob('minecraft:zombie', { x: 5, y: 64, z: 0 }, true); world.afterEvents.entitySpawn.fire({ entity: egg, cause: 'Event' }); assert.ok(!egg.removed);
  dim.setBlock(3, 64, 0, TRASH); p.hand = new ItemStack('minecraft:rotten_flesh', 12);
  world.beforeEvents.playerInteractWithBlock.fire({ player: p, block: dim.getBlock({ x: 3, y: 64, z: 0 }), itemStack: p.hand, isFirstEvent: true, cancel: false });
  assert.equal(p.hand, undefined); assert.match(p.bar.at(-1), /Trashed 12 Rotten Flesh/);
  world.beforeEvents.playerInteractWithBlock.fire({ player: p, block: dim.getBlock({ x: 3, y: 64, z: 0 }), itemStack: undefined, isFirstEvent: true, cancel: false });
  assert.equal(p.bag.at(-1).typeId, 'minecraft:rotten_flesh'); assert.match(p.bar.at(-1), /Took back 12/);
});

test('grappling hook: pulls you toward the block you aim at, and the fall after doesn\'t hurt; mining charge: a 3 × 3 tunnel, ores dropped, chests spared', () => {
  const dim = fresh('minecraft:stone'); const p = new Player(dim, { x: 0.5, y: 64, z: 0.5 });
  p.getBlockFromViewDirection = () => ({ block: dim.getBlock({ x: 0, y: 74, z: -12 }) });
  p.hand = new ItemStack(HOOK); world.afterEvents.itemUse.fire({ source: p, itemStack: p.hand });
  const k = p.knock.at(-1); assert.ok(k.z < -1 && k.y > 0.5, JSON.stringify(k)); assert.equal(p.hand.dur.damage, 1);
  const ev = { hurtEntity: p, damageSource: { cause: 'fall' }, damage: 8, cancel: false }; world.beforeEvents.entityHurt.fire(ev); assert.equal(ev.cancel, true);
  system.tick(70); const ev2 = { hurtEntity: p, damageSource: { cause: 'fall' }, damage: 8, cancel: false }; world.beforeEvents.entityHurt.fire(ev2); assert.equal(ev2.cancel, false, 'only just after');
  // The charge.
  dim.setBlock(0, 64, -4, 'minecraft:diamond_ore'); dim.setBlock(1, 65, -5, 'minecraft:chest'); p.view = { x: 0, y: 0, z: -1 };
  p.getBlockFromViewDirection = () => ({ block: dim.getBlock({ x: 0, y: 64, z: -2 }) });
  p.hand = new ItemStack(CHARGE, 3); world.afterEvents.itemUse.fire({ source: p, itemStack: p.hand });
  assert.equal(p.hand.amount, 2); assert.equal(dim.typeAt(0, 64, -2), 'minecraft:stone', 'a second\'s fuse');
  system.tick(20);
  assert.equal(dim.typeAt(0, 64, -2), 'minecraft:air'); assert.equal(dim.typeAt(-1, 63, -9), 'minecraft:air'); assert.equal(dim.typeAt(0, 64, -10), 'minecraft:stone', '8 deep');
  assert.ok(dim.commands.includes('setblock 0 64 -4 air destroy'), 'the ore dropped'); assert.equal(dim.typeAt(1, 65, -5), 'minecraft:chest');
});

test('seed planter: sows the 5 × 5 of farmland from the seeds you carry; sprinklers grow the crops round them, the golden one further; the ender pouch opens your ender chest', async () => {
  const dim = fresh(); const p = new Player(dim, { x: 0, y: 65, z: 0 });
  for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) dim.setBlock(x, 64, z, 'minecraft:farmland');
  p.inv[10] = new ItemStack('minecraft:wheat_seeds', 30); p.hand = new ItemStack(PLANTER);
  world.beforeEvents.playerInteractWithBlock.fire({ player: p, block: dim.getBlock({ x: 0, y: 64, z: 0 }), itemStack: p.hand, isFirstEvent: true, cancel: false });
  assert.equal(p.inv[10].amount, 5); assert.equal(dim.typeAt(2, 65, -2), 'minecraft:wheat'); assert.equal(dim.typeAt(3, 65, 0), 'minecraft:air'); assert.match(p.bar.at(-1), /Sowed 25/);
  // Sprinklers.
  for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) dim.states.set(`${x},65,${z}`, { growth: 0 });
  dim.setBlock(0, 66, 0, SPRINKLER); world.afterEvents.playerPlaceBlock.fire({ player: p, block: dim.getBlock({ x: 0, y: 66, z: 0 }) });
  // (Sprinkler at y 66: the crops are a block below it, within reach.)
  const real = Math.random; Math.random = () => 0; try { system.tick(100); } finally { Math.random = real; }
  assert.equal(dim.states.get('2,65,2').growth, 1, 'grew a stage'); assert.equal(dim.typeAt(0, 66, 0), SPRINKLER);
  // The ender pouch.
  p.getComponent('minecraft:ender_inventory').container.setItem(3, new ItemStack('minecraft:elytra'));
  p.hand = new ItemStack(POUCH); world.afterEvents.itemUse.fire({ source: p, itemStack: p.hand });
  const m = forms.at(-1); assert.match(m.t, /Ender Pouch \(1\/27\)/); assert.equal(m.icons[1], 'textures/items/elytra', 'its item\'s own icon'); m.answer = 1; await wait(30);
  assert.equal(p.bag.at(-1)?.typeId ?? p.inv.find((i) => i?.typeId === 'minecraft:elytra')?.typeId, 'minecraft:elytra'); assert.equal(p.getComponent('minecraft:ender_inventory').container.getItem(3), undefined);
  forms.at(-1).answer = null; await wait(30);
  assert.equal(GOLDEN_SPRINKLER.length > 0, true);
});

// ---------- 1.5.0 ----------
import { FEEDER_RANGE } from '../web/apps/minecraft/addons/vanilla-plus/BP/scripts/data.js';
import { circleOutline } from '../web/apps/minecraft/addons/vanilla-plus/BP/scripts/logic.js';
import { ICONS } from '../web/apps/minecraft/addons/vanilla-plus/BP/scripts/icons.js';

test('1.5.0: the repellent lantern\'s area lit up for 10 seconds when placed; the feeder reaches 5 blocks; item icons are the game\'s own texture paths; a Captured Spawner from the Creative inventory sets down a plain spawner', () => {
  const ring = circleOutline({ x: 0, z: 0 }, 32, [64]); assert.ok(ring.length >= 200); assert.ok(ring.every((q) => Math.abs(Math.hypot(q.x - 0.5, q.z - 0.5) - 32) < 1e-9));
  const dim = fresh(); const p = new Player(dim, { x: 0, y: 64, z: 0 }); dim.setBlock(5, 64, 5, REPELLENT);
  world.afterEvents.playerPlaceBlock.fire({ player: p, block: dim.getBlock({ x: 5, y: 64, z: 5 }) });
  dim.particles = []; system.tick(10); const lit = dim.particles.filter((q) => q.id === 'minecraft:endrod'); assert.ok(lit.length > 500);
  assert.ok(lit.some((q) => Math.abs(Math.hypot(q.at.x - 5.5, q.at.z - 5.5) - 32) < 1e-6));
  system.tick(200); dim.particles = []; system.tick(20); assert.equal(dim.particles.filter((q) => q.id === 'minecraft:endrod').length, 0, 'gone after 10 s');
  assert.equal(FEEDER_RANGE, 5);
  assert.deepEqual([ICONS.diamond, ICONS.golden_apple, ICONS.oak_planks, ICONS.potion], ['textures/items/diamond', 'textures/items/apple_golden', 'textures/blocks/planks_oak', 'textures/items/potion_bottle_drinkable']);
  // A Captured Spawner with no spawner saved in it (from the Creative inventory): a plain spawner, kept in Creative.
  p.mode = 'Creative'; const cage = new ItemStack(CAPTURED_SPAWNER); p.hand = cage;
  world.beforeEvents.playerInteractWithBlock.fire({ player: p, block: dim.getBlock({ x: 2, y: 63, z: 2 }), blockFace: 'Up', itemStack: cage, isFirstEvent: true, cancel: false });
  assert.equal(dim.typeAt(2, 64, 2), 'minecraft:mob_spawner'); assert.match(p.bar.at(-1), /plain spawner/); assert.equal(p.hand, cage);
});

// ---------- 1.7.0: backpacks as a grid ----------
test('1.7.0: backpack and ender pouch menus are drawn as a grid of tiles, four across (their title carries the grid marker; the pack\'s form screen draws such menus as tiles, every other menu as the game does)', async () => {
  // (The shared Command Center menu style: tiles four across for menus with the tiles marker, cards two across for the
  // cards marker; it replaces the game's buttons wrapper, so any number of packs carrying it draw it once.)
  const ui = read('RP/ui/server_form.json'); assert.equal(ui.namespace, 'server_form');
  for (const g of [ui.cc_tiles, ui.cc_cards]) { assert.equal(g.type, 'grid'); assert.equal(g.grid_rescaling_type, 'horizontal'); assert.equal(g.collection_name, 'form_buttons'); }
  assert.ok(ui.cc_tile.size[0] * 4 <= 221, 'four tiles across the menu'); assert.ok(ui.cc_card.size[0] * 2 <= 221, 'two cards across'); assert.equal(ui.cc_tile.controls[0]['tile@common.button'].$pressed_button_name, 'button.form_button_click');
  assert.match(ui.cc_tiles.bindings.at(-1).source_property_name, /#title_text - '§g§r§g§r'/); assert.match(ui.cc_cards.bindings.at(-1).source_property_name, /#title_text - '§c§d§c§d'/);
  const mod = ui.long_form_scrolling_content.modifications[0]; assert.deepEqual([mod.operation, mod.control_name], ['replace', 'wrapping_panel'], 'replaced, not added to: the same from any number of packs');
  assert.match(JSON.stringify(mod.value.wrapping_panel.controls[0].cc_list.bindings), /= #title_text\) and/, 'the plain list only without a marker');
  for (const t of ['cc_tile', 'cc_tile_hover', 'cc_tile_pressed']) assert.ok(existsSync(join(ROOT, `RP/textures/ui/${t}.png`)));
  const dim = fresh(); const p = new Player(dim, { x: 0, y: 64, z: 0 }); p.hand = new ItemStack(POUCH); world.afterEvents.itemUse.fire({ source: p, itemStack: p.hand });
  const m = forms.at(-1); assert.equal(m.layout, 'tiles', 'a grid menu'); assert.equal(m.icons[0], 'textures/blocks/chest_side'); m.answer = null; await wait(30);
});

test('veins: an ore and its deepslate twin are one vein (gold ore and deepslate gold ore), as are Mining Plus\'s deepslate and geode twins', async () => {
  const { veinKind } = await import('../web/apps/minecraft/addons/vanilla-plus/BP/scripts/logic.js');
  assert.equal(veinKind('minecraft:deepslate_gold_ore'), 'minecraft:gold_ore'); assert.equal(veinKind('minecraft:lit_deepslate_redstone_ore'), 'minecraft:redstone_ore');
  assert.equal(veinKind('miningplus:geode_rutile_ore'), 'miningplus:rutile_ore'); assert.equal(veinKind('minecraft:deepslate'), 'minecraft:deepslate', 'not an ore: itself');
  const gold = { '1,0,0': 'minecraft:gold_ore', '2,0,0': 'minecraft:deepslate_gold_ore', '3,0,0': 'minecraft:deepslate_gold_ore', '4,0,0': 'minecraft:deepslate_iron_ore' };
  assert.equal(veinFrom({ x: 0, y: 0, z: 0 }, 'minecraft:gold_ore', (x, y, z) => gold[`${x},${y},${z}`] ?? 'minecraft:stone').length, 3, 'across the boundary, not into the iron');
});

test('/grave: your gravestones in chat (newest first, how far), and the star back on the locator bar; with none, says so', () => {
  const dim = fresh('minecraft:air'); world.dims.set(dim.id, dim); const p = new Player(dim, { x: 0, y: 64, z: 0 }); p.name = 'Griever';
  assert.ok(system.commands['cc:grave'], 'registered'); assert.equal(system.commands['cc:grave'].cheatsRequired, false);
  system.commands['cc:grave'].cb({ sourceEntity: p }); system.tick(1); assert.match(p.messages.at(-1), /no gravestones/);
  world.setDynamicProperty('vplus:graves', JSON.stringify({ [`${dim.id}:30,64,40`]: { owner: 'Griever', id: 'g1', xp: 5, at: 1 }, [`${dim.id}:3,64,4`]: { owner: 'Griever', id: 'g2', xp: 0, at: 2 }, [`${dim.id}:9,9,9`]: { owner: 'Someone', id: 'g3', at: 3 } }));
  system.commands['cc:grave'].cb({ sourceEntity: p }); system.tick(1);
  const msg = p.messages.at(-1); assert.match(msg, /3, 64, 4.*\n.*30, 64, 40/s, 'newest first'); assert.match(msg, /50 blocks away/); assert.doesNotMatch(msg, /9, 9, 9/, 'only yours');
  assert.equal(p.waypoints.length, 1, 'the star back');
});

test('a pickaxe used on a block (not sneaking) places a torch from your inventory on that face; not on a chest; not without torches', () => {
  const dim = fresh('minecraft:air'); const p = new Player(dim, { x: 0, y: 64, z: 0 }); p.hand = new ItemStack('minecraft:iron_pickaxe');
  dim.setBlock(2, 64, 0, 'minecraft:stone'); p.inv[5] = new ItemStack('minecraft:torch', 3);
  const use = (b, face) => { const ev = { player: p, block: dim.getBlock(b), blockFace: face, itemStack: p.hand, isFirstEvent: true, cancel: false }; world.beforeEvents.playerInteractWithBlock.fire(ev); system.tick(1); return ev; };
  assert.equal(use({ x: 2, y: 64, z: 0 }, 'West').cancel, true); assert.equal(dim.typeAt(1, 64, 0), 'minecraft:torch'); assert.equal(p.inv[5].amount, 2, 'one torch used');
  use({ x: 2, y: 64, z: 0 }, 'Up'); assert.equal(dim.typeAt(2, 65, 0), 'minecraft:torch');
  dim.setBlock(5, 64, 0, 'minecraft:chest'); assert.equal(use({ x: 5, y: 64, z: 0 }, 'Up').cancel, false, 'a chest opens as usual');
  p.inv[5] = undefined; dim.setBlock(7, 64, 0, 'minecraft:stone'); assert.equal(use({ x: 7, y: 64, z: 0 }, 'Up').cancel, false, 'no torches: nothing');
});

test('tree feller: a tall 2 × 2 spruce (160 logs) comes down whole; ores keep their 64-block cap', () => {
  const d = fresh('minecraft:air'); const s = new Player(d, { x: 6, y: 0, z: 0 });
  for (let y = 1; y <= 40; y++) for (const [x, z] of [[0, 0], [1, 0], [0, 1], [1, 1]]) d.setBlock(x, y, z, 'minecraft:spruce_log');
  s.isSneaking = true; s.hand = new ItemStack('minecraft:netherite_axe'); s.hand.dur.maxDurability = 2031;
  for (const [x, z] of [[1, 0], [0, 1], [1, 1]]) d.setBlock(x, 0, z, 'minecraft:spruce_log'); // (the stump's other three)
  brk(s, d, { x: 0, y: 0, z: 0 }, 'minecraft:spruce_log', s.hand);
  assert.equal(destroyed(d), 163, 'every log, to the top');
  const ore = fresh('minecraft:stone'); for (let x = 1; x <= 100; x++) ore.setBlock(x, 0, 0, 'minecraft:coal_ore');
  const q = new Player(ore, { x: 0, y: 5, z: 0 }); q.isSneaking = true; q.hand = new ItemStack('minecraft:netherite_pickaxe'); q.hand.dur.maxDurability = 2031;
  brk(q, ore, { x: 0, y: 0, z: 0 }, 'minecraft:coal_ore', q.hand); assert.equal(destroyed(ore), 64);
});
