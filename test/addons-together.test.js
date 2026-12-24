// The two Bedrock add-ons side by side in one world (Ore Finder & Spawner Locator, Enderite, Doom & Vibranium): no pack
// ids, item, block or recipe names, files or texture keys in common; both scripts running together in the stand-in
// for Minecraft's script API, each doing its own job without getting in the other's way.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { register } from 'node:module';
import { pathToFileURL } from 'node:url';

const ADDONS = resolve(import.meta.dirname, '../web/apps/minecraft/addons');
const read = (a, p) => JSON.parse(readFileSync(join(ADDONS, a, p), 'utf8'));
const A = 'ore-finder'; const B = 'enderite';

test('nothing in common: pack ids, item and block names, recipe ids, texture keys; one changes the HUD', () => {
  const uuids = (a) => [read(a, 'BP/manifest.json'), read(a, 'RP/manifest.json')].flatMap((m) => [m.header.uuid, ...m.modules.map((x) => x.uuid)]);
  const both = [...uuids(A), ...uuids(B)]; assert.equal(new Set(both).size, both.length);
  const ia = read(A, 'files.json').items; const ib = read(B, 'files.json').items;
  assert.deepEqual(ia.filter((i) => ib.includes(i)), []);
  assert.ok(ia.every((i) => i.startsWith('orefinder:')) && ib.every((i) => i.startsWith('enderite:')), 'each in its own namespace');
  const recipeIds = (a) => read(a, 'files.json').files.filter((f) => f.startsWith('BP/recipes/')).map((f) => Object.values(read(a, f)).find((v) => v?.description)?.description.identifier);
  const ra = recipeIds(A); const rb = recipeIds(B); assert.deepEqual(ra.filter((r) => rb.includes(r)), []);
  const ta = Object.keys(read(A, 'RP/textures/item_texture.json').texture_data); const tb = Object.keys(read(B, 'RP/textures/item_texture.json').texture_data);
  assert.deepEqual(ta.filter((t) => tb.includes(t)), []);
  assert.equal(read(A, 'files.json').files.some((f) => f.startsWith('RP/ui/')), false, 'only one pack changes the HUD');
});

// ---------- both scripts in one world ----------

const fakeUrl = pathToFileURL(resolve(import.meta.dirname, 'helpers/fake-minecraft.js')).href;
register(`data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, n) { if (s.startsWith('@minecraft/')) return { url: ${JSON.stringify(fakeUrl)}, shortCircuit: true }; return n(s, c); }`)}`);
const mc = await import(fakeUrl);
await import(pathToFileURL(join(ADDONS, A, 'BP/scripts/main.js')).href);
await import(pathToFileURL(join(ADDONS, B, 'BP/scripts/main.js')).href);
const { world, system, debugDrawer, Dimension, Player, ItemStack } = mc;

test('together: an Ore Finder outlines diamonds while Doom armor works (night vision, speed, colored armor bar), and a Doom Pickaxe\'s 3 × 3 runs', () => {
  const dim = new Dimension('together');
  for (const [x, y, z] of [[4, 0, 0], [5, 0, 0]]) dim.setBlock(x, y, z, 'minecraft:diamond_ore');
  const p = new Player(dim, { x: 0.5, y: 0, z: 0.5 });
  p.gear.Head = new ItemStack('enderite:doom_helmet'); p.gear.Legs = new ItemStack('enderite:doom_leggings');
  p.hand = new ItemStack('orefinder:diamond_finder');
  system.tick(10);
  world.afterEvents.playerSwingStart.fire({ player: p, heldItemStack: p.hand });
  assert.equal(debugDrawer.shapes.filter((s) => s.bound).length, 2, 'the finder outlined both');
  assert.equal(debugDrawer.shapes.filter((s) => s.text != null && s.depthTest === false).length, 2, 'with markers seen through stone');
  assert.equal(p.hand.getComponent('minecraft:durability').damage, 50, 'one use worn off its bar');
  assert.ok(p.getEffect('night_vision')); assert.ok(Math.abs(p.movement.currentValue - 0.15) < 1e-9);
  assert.equal(p.titles.at(-1), `ENDARMOR:${'D'.repeat(9)}${'0'.repeat(11)}`, 'the armor bar: 9 points in Doom green (helmet 3, leggings 6)');
  // Swinging a Doom Pickaxe isn't taken for a finder; its 3 × 3 still mines.
  p.hand = new ItemStack('enderite:doom_pickaxe'); p.view = { x: 1, y: 0, z: 0 }; system.tick(10);
  const shapes = debugDrawer.shapes.length;
  world.afterEvents.playerSwingStart.fire({ player: p, heldItemStack: p.hand });
  assert.equal(debugDrawer.shapes.length, shapes, 'no outlines from a pickaxe');
  dim.setBlock(10, 0, 0, 'minecraft:air');
  world.afterEvents.playerBreakBlock.fire({ player: p, block: dim.getBlock({ x: 10, y: 0, z: 0 }), brokenBlockPermutation: { type: { id: 'minecraft:stone' } }, itemStackBeforeBreak: p.hand });
  assert.equal(dim.commands.filter((c) => c.endsWith('air destroy')).length, 8);
});

test('together: a Spawner Locator is set on a fortress spawner while wearing Enderite; both packs\' messages and markers stay their own', () => {
  const dim = new Dimension('together-nether');
  dim.setBlock(0, 70, 0, 'minecraft:mob_spawner');
  for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) dim.setBlock(x, 69, z, 'minecraft:nether_brick');
  const p = new Player(dim, { x: 3, y: 70, z: 0 });
  for (const [slot, piece] of [['Head', 'helmet'], ['Chest', 'chestplate'], ['Legs', 'leggings'], ['Feet', 'boots']]) p.gear[slot] = new ItemStack(`enderite:enderite_${piece}`);
  p.hand = new ItemStack('orefinder:spawner_locator'); system.tick(20);
  world.afterEvents.entityHitBlock.fire({ damagingEntity: p, hitBlock: dim.getBlock({ x: 0, y: 70, z: 0 }) });
  assert.equal(p.hand.typeId, 'orefinder:blaze_spawner_locator');
  system.tick(4);
  assert.equal(p.waypoints.length, 1, 'the locator\'s marker');
  assert.match(p.titles.at(-1), /^ENDARMOR:E{20}$/, 'the Enderite armor bar');
  const ev = { hurtEntity: p, damageSource: { cause: 'entityAttack' }, damage: 10, cancel: false }; world.beforeEvents.entityHurt.fire(ev);
  assert.ok(Math.abs(ev.damage - 10 / 1.15) < 1e-9, 'the armor still resists');
});
