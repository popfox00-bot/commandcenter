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
  const bp = read('BP/manifest.json'); assert.match(bp.header.name, /^Machines v1\.0\.0$/); assert.deepEqual(bp.dependencies.filter((d) => d.module_name && d.version.includes('beta')), []);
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
  // A generator against it: two diamonds for 32 of the 40 filament (it asked for 8).
  dim.setBlock(0, 63, 0, GENERATOR);
  use(p, dim, at, undefined); m = forms.at(-1); assert.match(m.b, /Power: §aon/); await menuAnswer(1);
  system.tick(5); const printed = dim.items.filter((i) => i.item.typeId === 'minecraft:diamond'); assert.equal(printed.reduce((a, i) => a + i.item.amount, 0), 2);
  assert.match(p.bar.at(-1), /Printing 2 Diamond \(32 filament; 8 left\)/);
  // The original back, then broken: the filament drops.
  use(p, dim, at, undefined); await menuAnswer(3); assert.equal(p.bag.at(-1).typeId, 'minecraft:diamond');
  dim.items.length = 0; dim.setBlock(0, 64, 0, 'minecraft:air'); world.afterEvents.playerBreakBlock.fire({ player: p, block: dim.getBlock(at), brokenBlockPermutation: { type: { id: PRINTER } } });
  assert.deepEqual(dim.items.map((i) => [i.item.typeId, i.item.amount]), [[FILAMENT, 8]]);
  assert.equal(JSON.parse(world.props.get(`${NS}:printers`))[`${dim.id}:0,64,0`], undefined);
});
