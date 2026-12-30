// Mining Plus's Ore Finder & Spawner Locator (web/apps/minecraft/addons/ore-finder; its metals: test/mining-plus.test.js): its files are a valid pack (manifests,
// items, recipes, icons, what the app zips), its reckoning is right, and its script, run against a stand-in for
// Minecraft's script API (test/helpers/fake-minecraft.js), outlines ores, spends uses, sets locators and points to the
// nearest spawner.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { register } from 'node:module';
import { pathToFileURL } from 'node:url';
import { FINDERS, SPAWNER_MOBS, NS, USES, locatorId } from '../web/apps/minecraft/addons/ore-finder/BP/scripts/data.js';
import { inSphere, placeOf, nearestSpawner, arrowFor, remember, heightWords, inSpawnArea, mobOf } from '../web/apps/minecraft/addons/ore-finder/BP/scripts/logic.js';

const ROOT = resolve(import.meta.dirname, '../web/apps/minecraft/addons/ore-finder');
const read = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));
const info = read('files.json');

// ---------- the pack's files ----------

test('manifests: a behavior pack with data and a script, and its resource pack, each depending on the other; the script modules declared', () => {
  const bp = read('BP/manifest.json'); const rp = read('RP/manifest.json');
  const uuids = [bp.header.uuid, rp.header.uuid, ...bp.modules.map((m) => m.uuid), ...rp.modules.map((m) => m.uuid)];
  assert.equal(new Set(uuids).size, uuids.length, 'every uuid different');
  for (const u of uuids) assert.match(u, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
  assert.deepEqual(bp.modules.map((m) => m.type).sort(), ['data', 'script']);
  assert.equal(bp.modules.find((m) => m.type === 'script').entry, 'scripts/main.js');
  assert.ok(bp.dependencies.some((d) => d.uuid === rp.header.uuid) && rp.dependencies.some((d) => d.uuid === bp.header.uuid));
  assert.match(bp.header.name, /^Mining Plus v2\.5\.0$/); assert.match(bp.header.description, /Changes: 2\.5\.0: .*2\.4\.0: .*2\.3\.0: .*2\.2\.0: .*2\.1\.0: .*2\.0\.1: .*2\.0\.0: Mining Plus.*1\.2\.0: /); assert.match(bp.header.description, /Beta APIs/);
  // Every module the script imports is declared (else Minecraft won't run it), and no more.
  const imports = new Set([...readFileSync(join(ROOT, 'BP/scripts/main.js'), 'utf8').matchAll(/from '(@minecraft\/[a-z-]+)'/g)].map((m) => m[1]));
  assert.deepEqual([...imports].sort(), bp.dependencies.filter((d) => d.module_name).map((d) => d.module_name).sort());
});

test('items: an Ore Finder for each ore, the Search Beacon, the unassigned locator and one locator per spawner mob, each with its icon', () => {
  const tex = read('RP/textures/item_texture.json').texture_data;
  const ids = [...FINDERS.map((f) => f.id), 'search_beacon', 'spawner_locator', ...SPAWNER_MOBS.map((m) => `${m.mob}_spawner_locator`)];
  for (const i of ids) assert.ok(info.items.includes(`${NS}:${i}`), i); // (and the metals' items: test/mining-plus.test.js)
  for (const id of ids) {
    const it = read(`BP/items/${id}.json`)['minecraft:item'];
    assert.equal(it.description.identifier, `${NS}:${id}`);
    const t = tex[it.components['minecraft:icon']]; assert.ok(t, `${id}: icon in item_texture.json`);
    const png = readFileSync(join(ROOT, 'RP', `${t.textures}.png`));
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [16, 16], `${id}: a 16 × 16 icon`);
  }
  assert.equal(SPAWNER_MOBS.map((m) => m.mob).join(), 'zombie,skeleton,spider,cave_spider,blaze,magma_cube');
});

test('recipes: 8 of an ore\'s drop around a compass; the Search Beacon (star, diamonds, blaze rods); a beacon and a compass make the locator', () => {
  for (const f of FINDERS) {
    const r = read(`BP/recipes/${f.id}.json`)['minecraft:recipe_shaped'];
    assert.deepEqual(r.pattern, ['###', '#C#', '###']);
    assert.deepEqual([r.key['#'].item, r.key.C.item, r.result.item], [f.drop, 'minecraft:compass', `${NS}:${f.id}`]);
  }
  const drops = FINDERS.map((f) => f.drop); assert.equal(new Set(drops).size, drops.length, 'each drop makes one finder');
  const b = read('BP/recipes/search_beacon.json')['minecraft:recipe_shaped'];
  assert.deepEqual(b.pattern, ['BDB', 'DSD', 'BDB']);
  assert.deepEqual([b.key.S.item, b.key.D.item, b.key.B.item], ['minecraft:nether_star', 'minecraft:diamond', 'minecraft:blaze_rod']);
  const l = read('BP/recipes/spawner_locator.json')['minecraft:recipe_shapeless'];
  assert.deepEqual(l.ingredients.map((i) => i.item).sort(), [`${NS}:search_beacon`, 'minecraft:compass'].sort());
  assert.equal(l.result.item, `${NS}:spawner_locator`);
});

test('files.json lists every file of both packs, and they all exist; the app\'s card shows every item\'s icon', async () => {
  const { ADDONS } = await import('../web/apps/minecraft/addons.js');
  for (const [file] of ADDONS[0].icons) assert.ok(info.files.includes(`RP/textures/items/${file}.png`), file);
  assert.ok(info.files.length > 40);
  for (const f of info.files) assert.ok(existsSync(join(ROOT, f)), f);
  for (const need of ['BP/manifest.json', 'RP/manifest.json', 'BP/scripts/main.js', 'BP/scripts/data.js', 'BP/scripts/logic.js', 'BP/pack_icon.png', 'RP/pack_icon.png', 'RP/textures/item_texture.json']) assert.ok(info.files.includes(need), need);
});

// ---------- the reckoning ----------

test('the finder\'s sphere: 32 blocks every way (east, west, up, down…), not the cube\'s corners', () => {
  const at = { x: 0.5, y: 64.5, z: 0.5 };
  assert.ok(inSphere(at, 32, 64, 0) && inSphere(at, -32, 64, 0) && inSphere(at, 0, 96, 0) && inSphere(at, 0, 32, 0) && inSphere(at, 0, 64, -32));
  assert.ok(!inSphere(at, 33, 64, 0) && !inSphere(at, 25, 89, 25), 'past 32, and a corner of the cube');
});

test('a spawner\'s place: a fortress (Blaze), a bastion (Magma Cube), a mineshaft (Cave Spider), a dungeon (ambiguous), else unknown', () => {
  assert.equal(placeOf({ 'minecraft:nether_brick': 20 }), 'blaze');
  assert.equal(placeOf({ 'minecraft:polished_blackstone_bricks': 9 }), 'magma_cube');
  assert.equal(placeOf({ 'minecraft:web': 5, 'minecraft:oak_planks': 6, 'minecraft:rail': 2 }), 'cave_spider');
  assert.equal(placeOf({ 'minecraft:cobblestone': 30, 'minecraft:mossy_cobblestone': 20 }), 'dungeon');
  assert.equal(placeOf({ 'minecraft:web': 1, 'minecraft:cobblestone': 3 }), null);
  assert.equal(mobOf('minecraft:cave_spider'), 'cave_spider'); assert.equal(mobOf('minecraft:creeper'), null);
  assert.ok(inSpawnArea({ x: 10, y: 20, z: 10 }, { x: 13.9, y: 20, z: 7 }) && !inSpawnArea({ x: 10, y: 20, z: 10 }, { x: 16, y: 20, z: 10 }));
});

test('the nearest matching spawner: at 10 the one at 0; at 100 the one at 150 (the nearer, though the other was set first); other kinds and dimensions aside', () => {
  const list = [{ d: 'o', x: 0, y: 0, z: 0, t: 'zombie' }, { d: 'o', x: 150, y: 0, z: 0, t: 'zombie' }, { d: 'o', x: 95, y: 0, z: 0, t: 'skeleton' }, { d: 'n', x: 100, y: 0, z: 0, t: 'zombie' }];
  assert.equal(nearestSpawner(list, 'o', { x: 10.5, y: 0.5, z: 0.5 }, 'zombie').x, 0);
  assert.equal(nearestSpawner(list, 'o', { x: 100.5, y: 0.5, z: 0.5 }, 'zombie').x, 150);
  assert.equal(nearestSpawner(list, 'o', { x: 0, y: 0, z: 0 }, 'blaze'), null);
  assert.equal(remember(list, { d: 'o', x: 0, y: 0, z: 0, t: 'spider' }).filter((s) => s.x === 0 && s.d === 'o').length, 1, 'each place once');
});

test('turning arrows (Minecraft: +x east, +z south) and heights', () => {
  assert.equal(arrowFor(0, -1, 0, -10), '↑'); // facing north, it's north
  assert.equal(arrowFor(0, -1, 10, 0), '→'); // east is to the right
  assert.equal(arrowFor(0, -1, 0, 10), '↓');
  assert.equal(arrowFor(0, -1, -7, -7), '↖');
  assert.deepEqual([heightWords(0.4), heightWords(5.2), heightWords(-12)], ['level', '5 up', '12 down']);
});

// ---------- the script, in a stand-in for Minecraft ----------

const fakeUrl = pathToFileURL(resolve(import.meta.dirname, 'helpers/fake-minecraft.js')).href;
register(`data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, n) { if (s.startsWith('@minecraft/')) return { url: ${JSON.stringify(fakeUrl)}, shortCircuit: true }; return n(s, c); }`)}`);
const mc = await import(fakeUrl);
await import(pathToFileURL(join(ROOT, 'BP/scripts/main.js')).href);
const { world, system, debugDrawer, Dimension, Player, ItemStack } = mc;
const fresh = () => { world.players.length = 0; debugDrawer.shapes = []; };

test('an Iron Ore Finder: each iron ore block within 32 blocks outlined (its own cube, for 30 s, only for that player), one use spent; the 10th use breaks it', () => {
  fresh();
  const dim = new Dimension();
  const vein = [[10, 40, 0], [11, 40, 0], [11, 41, 0], [12, 41, 1]]; // (behind solid stone: everything else is stone)
  for (const [x, y, z] of vein) dim.setBlock(x, y, z, 'minecraft:iron_ore');
  dim.setBlock(-5, 30, 3, 'minecraft:deepslate_iron_ore');
  dim.setBlock(40, 40, 0, 'minecraft:iron_ore'); // 40 away: outside
  dim.setBlock(2, 40, 2, 'minecraft:coal_ore'); // another ore: not iron
  const p = new Player(dim, { x: 0.5, y: 40, z: 0.5 });
  p.hand = new ItemStack(`${NS}:iron_finder`);
  world.afterEvents.playerSwingStart.fire({ player: p, heldItemStack: p.hand });
  const boxes = debugDrawer.shapes.filter((x) => x.bound);
  assert.equal(boxes.length, 5, 'the vein of 4 and the deepslate one');
  // (And a marker in each, drawn without the depth test, so it shows through stone.)
  const marks = debugDrawer.shapes.filter((x) => x.text != null);
  assert.equal(marks.length, 5); for (const m of marks) { assert.equal(m.depthTest, false); assert.deepEqual(m.visibleTo, [p]); }
  assert.deepEqual(boxes.map((b) => [b.location.x, b.location.y, b.location.z]).sort(), [[-4.5, 30.5, 3.5], [10.5, 40.5, 0.5], [11.5, 40.5, 0.5], [11.5, 41.5, 0.5], [12.5, 41.5, 1.5]].sort(), 'centered on each block');
  for (const b of boxes) { assert.equal(b.timeLeft, 30); assert.deepEqual(b.visibleTo, [p]); assert.ok(b.bound.x >= 1 && b.bound.x < 1.05); }
  // (Uses are its durability: a tool's bar, worn a tenth a use; 10 in the game, 500 in the stand-in.)
  assert.equal(p.hand.getComponent('minecraft:durability').damage, 500 / USES);
  assert.match(p.hand.getLore()[0], /Uses left: 9\/10/);
  for (let i = 0; i < 9; i++) { system.tick(10); world.afterEvents.itemUse.fire({ source: p, itemStack: p.hand }); }
  assert.equal(p.hand, undefined, 'broken on the 10th use'); assert.ok(p.sounds.includes('random.break'));
  // A finder from before (its count kept as a property) carries on from it, onto the bar.
  const old = new ItemStack(`${NS}:iron_finder`); old.setDynamicProperty(`${NS}:uses`, 4); p.hand = old; system.tick(20);
  world.afterEvents.playerSwingStart.fire({ player: p, heldItemStack: p.hand });
  assert.match(p.hand.getLore()[0], /Uses left: 3\/10/); assert.equal(p.hand.getDynamicProperty(`${NS}:uses`), undefined);
  assert.equal(p.hand.getComponent('minecraft:durability').damage, 7 * 500 / USES);
  assert.deepEqual(JSON.parse(readFileSync(new URL('../web/apps/minecraft/addons/ore-finder/BP/items/iron_finder.json', import.meta.url), 'utf8'))['minecraft:item'].components['minecraft:durability'], { max_durability: USES });
});

test('an Ore Finder with none of its ore around: nothing outlined, no use spent; a swing and a use on the same click count once', () => {
  fresh();
  const dim = new Dimension(); const p = new Player(dim, { x: 0, y: 0, z: 0 });
  p.hand = new ItemStack(`${NS}:diamond_finder`);
  system.tick(20); world.afterEvents.playerSwingStart.fire({ player: p, heldItemStack: p.hand });
  assert.equal(debugDrawer.shapes.length, 0); assert.equal(p.hand.getComponent('minecraft:durability').damage, 0, 'still 10');
  assert.match(p.bar.at(-1), /No diamond ore within 32 blocks/);
  dim.setBlock(3, 0, 0, 'minecraft:deepslate_diamond_ore');
  system.tick(20); world.afterEvents.playerSwingStart.fire({ player: p, heldItemStack: p.hand }); world.afterEvents.itemUse.fire({ source: p, itemStack: p.hand });
  assert.equal(p.hand.getComponent('minecraft:durability').damage, 500 / USES, 'one use for the click');
});

test('setting a Spawner Locator: a fortress spawner makes a Blaze one at once; a dungeon one listens and becomes what it spawns; Trial Chamber spawners are refused', async () => {
  fresh();
  const dim = new Dimension('minecraft:nether');
  dim.setBlock(0, 70, 0, 'minecraft:mob_spawner');
  for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) dim.setBlock(x, 69, z, 'minecraft:nether_brick');
  const p = new Player(dim, { x: 3, y: 70, z: 0 });
  p.hand = new ItemStack(`${NS}:spawner_locator`);
  system.tick(20); world.afterEvents.entityHitBlock.fire({ damagingEntity: p, hitBlock: dim.getBlock({ x: 0, y: 70, z: 0 }) });
  assert.equal(p.hand.typeId, locatorId('blaze'));

  const over = new Dimension();
  over.setBlock(100, 20, 100, 'minecraft:mob_spawner');
  for (let x = 96; x <= 104; x++) for (let z = 96; z <= 104; z++) over.setBlock(x, 19, z, (x + z) % 2 ? 'minecraft:cobblestone' : 'minecraft:mossy_cobblestone');
  over.setBlock(50, 20, 50, 'minecraft:trial_spawner');
  const q = new Player(over, { x: 103, y: 20, z: 100 });
  q.hand = new ItemStack(`${NS}:spawner_locator`);
  system.tick(20); world.afterEvents.entityHitBlock.fire({ damagingEntity: q, hitBlock: over.getBlock({ x: 50, y: 20, z: 50 }) });
  assert.equal(q.hand.typeId, `${NS}:spawner_locator`); assert.match(q.bar.at(-1), /Trial Chamber spawners can't be tracked/);
  system.tick(20);
  const ev = { player: q, block: over.getBlock({ x: 100, y: 20, z: 100 }), itemStack: q.hand, isFirstEvent: true, cancel: false };
  world.beforeEvents.playerInteractWithBlock.fire(ev);
  assert.equal(ev.cancel, true); assert.equal(q.hand.typeId, `${NS}:spawner_locator`, 'not yet'); assert.match(q.bar.at(-1), /Listening/);
  // A creeper spawning naturally nearby isn't it; a skeleton by the spawner is.
  world.afterEvents.entitySpawn.fire({ cause: 'Spawned', entity: { typeId: 'minecraft:creeper', location: { x: 101, y: 20, z: 101 }, dimension: over } });
  world.afterEvents.entitySpawn.fire({ cause: 'Spawned', entity: { typeId: 'minecraft:skeleton', location: { x: 98.2, y: 20, z: 102.7 }, dimension: over } });
  assert.equal(q.hand.typeId, locatorId('skeleton'));
});

test('a Zombie Spawner Locator learns dungeon spawners it passes (from the zombies they spawn) and points to the nearest known: at 10 the one at 0; at 100, once both are known, the one at 150', () => {
  fresh();
  const dim = new Dimension('minecraft:overworld-2');
  for (const x of [0, 150]) { dim.setBlock(x, 0, 0, 'minecraft:mob_spawner'); for (let dx = -4; dx <= 4; dx++) for (let dz = -4; dz <= 4; dz++) dim.setBlock(x + dx, -1, dz, 'minecraft:mossy_cobblestone'); }
  const p = new Player(dim, { x: 10, y: 0, z: 0 });
  p.view = { x: -1, y: 0, z: 0 }; // facing west
  p.hand = new ItemStack(locatorId('zombie'));
  const zombieAt = (x) => world.afterEvents.entitySpawn.fire({ cause: 'Spawned', entity: { typeId: 'minecraft:zombie', location: { x: x + 2.3, y: 0, z: -1.6 }, dimension: dim } });
  system.tick(60); // (spawners within 40 blocks noticed: the one at 0; a dungeon's, so not yet known to be a zombie one)
  assert.match(p.bar.at(-1), /No zombie spawner known yet/);
  zombieAt(0); system.tick(4);
  assert.equal(p.waypoints.length, 1);
  assert.deepEqual([p.waypoints[0].at.x, p.waypoints[0].at.z], [0.5, 0.5]);
  assert.match(p.bar.at(-1), /^↑ .*Zombie spawner.* · 10 blocks · level/);
  const arrow = debugDrawer.shapes.find((s) => s.endLocation); assert.ok(arrow.endLocation.x < arrow.location.x, 'the arrow points west, toward it');
  // At 104 the one at 150 is seen (46 away) but not known to be a zombie one: a spawner only spawns within 16 of a player.
  p.location = { x: 104, y: 0, z: 0 }; system.tick(60); system.tick(4);
  assert.deepEqual([p.waypoints[0].at.x, p.waypoints[0].at.z], [0.5, 0.5], 'still the known one');
  assert.match(p.bar.at(-1), /an unidentified dungeon spawner 4[67] blocks/, 'the nearer unknown one is mentioned');
  // Walked past it (its zombies seen), then back to 100: now the nearer one at 150.
  p.location = { x: 140, y: 0, z: 0 }; system.tick(60); zombieAt(150);
  p.location = { x: 100, y: 0, z: 0 }; system.tick(4);
  assert.deepEqual([p.waypoints[0].at.x, p.waypoints[0].at.z], [150.5, 0.5], 'now the nearer one at 150');
  assert.match(p.bar.at(-1), /^↓ .* · 5[01] blocks/);
  p.hand = undefined; system.tick(4);
  assert.equal(p.waypoints[0].isEnabled, false, 'put away: the marker goes');
});
