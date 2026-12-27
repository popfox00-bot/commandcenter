// Superheroes 3.0.0: hero lairs placed by world generation (as rarely as villages), each with its own blocks, a boss
// (the hero, once) and goons; a beaten boss's whole suit; Thanos, the Titan suit and the Infinity Gauntlet; Lair Maps
// from Cartographers. The files checked as Minecraft reads them, and the script run against a stand-in for its API.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { register } from 'node:module';
import { pathToFileURL } from 'node:url';
import { lairFor, biomeTags } from '../web/apps/minecraft/addons/enderite/BP/scripts/logic.js';
import { LAIRS, LAIR_RARITY, BOSS, GOON, GAUNTLET, LAIR_MAP, STONES, stoneId, lairBlock, suitDrop, gear, ARMOR, NS } from '../web/apps/minecraft/addons/enderite/BP/scripts/data.js';

const ROOT = resolve(import.meta.dirname, '../web/apps/minecraft/addons/enderite');
const read = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));
const info = read('files.json');
/** A little-endian NBT reader (as Bedrock's .mcstructure files are). */
function nbt(buf) {
  const d = new DataView(buf.buffer, buf.byteOffset, buf.byteLength); let o = 0;
  const str = () => { const n = d.getUint16(o, true); o += 2; const s = new TextDecoder().decode(buf.subarray(o, o + n)); o += n; return s; };
  const val = (t) => {
    if (t === 1) return d.getInt8(o++); if (t === 3) { const v = d.getInt32(o, true); o += 4; return v; } if (t === 8) return str();
    if (t === 9) { const it = d.getUint8(o++); const n = d.getInt32(o, true); o += 4; return Array.from({ length: n }, () => val(it)); }
    if (t === 10) { const out = {}; for (;;) { const tt = d.getUint8(o++); if (!tt) return out; const name = str(); out[name] = val(tt); } }
    throw new Error(`tag ${t}`);
  };
  assert.equal(d.getUint8(o++), 10); str(); const root = val(10); assert.equal(o, buf.length, 'read to the end'); return root;
}

test('seventeen lairs (the villains\' four too): each its building, its four blocks (the core ticking to wake its boss), where and how rarely the world makes it, and its chest', () => {
  assert.equal(LAIRS.length, 17); assert.ok(LAIRS.some((l) => l.hero === 'titan' && l.boss === 'Thanos'));
  for (const L of LAIRS) {
    for (const part of ['bricks', 'plating', 'lamp', 'core']) assert.ok(info.blocks.includes(lairBlock(L.hero, part)), `${L.hero} ${part}`);
    const core = read(`BP/blocks/${L.hero}_lair_core.json`)['minecraft:block'].components; assert.equal(core['minecraft:tick'], undefined, 'a plain block (no ticking component: the script wakes it)'); assert.ok(!(`${NS}:lair_core` in core));
    const s = nbt(new Uint8Array(readFileSync(join(ROOT, `BP/structures/superhero/lair_${L.hero}.mcstructure`)))); assert.ok(s.size[0] >= 15 && s.size[2] >= 15, `${L.hero}: bigger`);
    const names = s.structure.palette.default.block_palette.map((b) => b.name); const idx = s.structure.block_indices[0];
    assert.equal(idx.filter((v) => names[v] === lairBlock(L.hero, 'core')).length, 1, 'one core'); assert.ok(names.includes(lairBlock(L.hero, 'bricks')) && names.includes(lairBlock(L.hero, 'lamp')));
    const chests = Object.values(s.structure.palette.default.block_position_data).map((x) => x.block_entity_data);
    assert.ok(chests.length >= 1); assert.ok(chests.every((c) => c.id === 'Chest' && [`loot_tables/chests/lair_${L.hero}.json`, 'loot_tables/chests/thanos_vault.json'].includes(c.LootTable)));
    if (L.thanos) assert.equal(chests.filter((c) => c.LootTable === 'loot_tables/chests/thanos_vault.json').length, 6);
    assert.ok(existsSync(join(ROOT, `BP/loot_tables/chests/lair_${L.hero}.json`)));
  }
  const vault = read('BP/loot_tables/chests/thanos_vault.json'); assert.deepEqual(vault.pools[0].entries.map((e) => e.name), STONES.map(([k]) => stoneId(k)));
  // (Not placed by world generation, which showed their own blocks as unknown: the script places them as you explore.)
  for (const L of LAIRS) assert.ok(!existsSync(join(ROOT, `BP/features/lair_${L.hero}_feature.json`)) && !existsSync(join(ROOT, `BP/feature_rules/lair_${L.hero}_rule.json`)), `${L.hero}: not by world generation`);
  // Where and how rarely: about one chunk in LAIR_RARITY / 17 has one, only in a lair's biomes, Aquaman's only under the sea.
  let n = 0; let seaWrong = 0; for (let x = 0; x < 300; x++) for (let z = 0; z < 300; z++) { const h = lairFor(x, z, 'minecraft:plains', LAIRS, LAIR_RARITY); if (h) { n++; if (h === 'atlantean') seaWrong++; } }
  assert.ok(n > 0 && n < 300 * 300 * 17 / LAIR_RARITY * 1.3, `rare (${n} in 90,000 plains chunks)`); assert.equal(seaWrong, 0, 'no sea lair on land');
  for (let x = 0; x < 400; x++) { const h = lairFor(x, 7, 'minecraft:deep_ocean', LAIRS, LAIR_RARITY); if (h) assert.equal(h, 'atlantean'); }
  assert.ok(biomeTags('minecraft:dark_forest').has('roofed') && biomeTags('minecraft:snowy_taiga').has('cold') && biomeTags('minecraft:badlands').has('mesa'));
});

test('the boss and goon mobs: a variant for each hero (health, name on the boss bar), skins drawn from each suit; Thanos\'s Titan suit, the Gauntlet, six stones and the Lair Map are items; every boss leaves its whole suit', () => {
  for (const [m, kind] of [[BOSS, 'boss'], [GOON, 'goon']]) {
    const e = read(`BP/entities/${m.split(':')[1]}.json`)['minecraft:entity']; assert.equal(Object.keys(e.component_groups).length, 17); assert.equal(Object.keys(e.events).length, 17);
    if (kind === 'boss') { assert.equal(e.component_groups['superhero:titan']['minecraft:boss'].name, 'Thanos'); assert.equal(e.component_groups['superhero:titan']['minecraft:health'].max, 300); }
    const c = read(`RP/entity/${m.split(':')[1]}.entity.json`)['minecraft:client_entity'].description; assert.equal(Object.keys(c.textures).length, 17);
    for (const t of Object.values(c.textures)) assert.ok(existsSync(join(ROOT, `RP/${t}.png`)), t);
  }
  for (const piece of ARMOR) assert.ok(info.items.includes(gear('titan', piece)));
  for (const t of [GAUNTLET, LAIR_MAP, 'superhero:titan_ingot', ...STONES.map(([k]) => stoneId(k))]) assert.ok(info.items.includes(t), t);
  for (const L of LAIRS) { const d = suitDrop(L.hero); for (const t of d.items) assert.ok(info.items.includes(t), `${L.hero}: ${t}`); }
  assert.equal(suitDrop('captain').leather.length, 4); assert.ok(suitDrop('titan').items.includes(GAUNTLET));
});

// ---------- in a stand-in for Minecraft ----------
const fakeUrl = pathToFileURL(resolve(import.meta.dirname, 'helpers/fake-minecraft.js')).href;
register(`data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, n) { if (s.startsWith('@minecraft/')) return { url: ${JSON.stringify(fakeUrl)}, shortCircuit: true }; return n(s, c); }`)}`);
const mc = await import(fakeUrl);
await import(pathToFileURL(join(ROOT, 'BP/scripts/main.js')).href);
const L3 = await import(pathToFileURL(join(ROOT, 'BP/scripts/lairs.js')).href);
const { world, system, Dimension, Player, ItemStack, forms } = mc;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let n = 0; const fresh = () => { world.players.length = 0; world.props.clear(); return new Dimension(`sh3-${n++}`, 'minecraft:air'); };

test('a lair\'s core: nobody near, nothing; a player within 20 blocks wakes the boss (the hero, named) and its goons, and the core becomes a lamp; beaten, the boss leaves the whole suit (Captain America\'s leather dyed)', () => {
  const dim = fresh(); world.dims.set(dim.id, dim); dim.setBlock(10, 64, 10, lairBlock('doom', 'core'));
  world.setDynamicProperty(`${NS}:placed_lairs`, JSON.stringify([{ hero: 'doom', dim: dim.id, core: { x: 10, y: 64, z: 10 } }]));
  const far = new Player(dim, { x: 60, y: 64, z: 60 }); assert.equal(L3.wakeNear(), 0); assert.equal(world.players.filter((e) => e.typeId === BOSS).length, 0);
  far.location = { x: 14, y: 64, z: 14 }; assert.equal(L3.wakeNear(), 1); assert.equal(L3.wakeNear(), 0, 'once');
  const boss = world.players.find((e) => e.typeId === BOSS); assert.ok(boss); assert.deepEqual([boss.nameTag, boss.events, boss.getDynamicProperty(`${NS}:hero`)], ['Doctor Doom', ['superhero:as_doom'], 'doom']);
  const goons = world.players.filter((e) => e.typeId === GOON); assert.equal(goons.length, 7, 'a town\'s worth'); assert.ok(goons.every((g) => g.nameTag === 'Doombot'));
  assert.equal(dim.typeAt(10, 64, 10), lairBlock('doom', 'lamp'), 'once only'); assert.match(far.bar.at(-1), /Doctor Doom awakens/);
  world.afterEvents.entityDie.fire({ deadEntity: boss });
  assert.deepEqual(dim.items.map((i) => i.item.typeId).sort(), [...ARMOR.map((p) => gear('doom', p)), 'superhero:doom_cape', 'superhero:doom_gauntlet'].sort());
  dim.items.length = 0; L3.dropSuit(dim, { x: 0, y: 64, z: 0 }, 'captain');
  const leather = dim.items.filter((i) => i.item.typeId.startsWith('minecraft:leather_')); assert.equal(leather.length, 4); assert.ok(leather.every((i) => i.item.color && i.item.color.red !== undefined));
  assert.ok(dim.items.some((i) => i.item.typeId === 'superhero:captain_shield'));
  // Thanos's lair: six Outriders.
  dim.setBlock(30, 64, 30, lairBlock('titan', 'core')); far.location = { x: 31, y: 64, z: 31 }; world.players.length = 0; world.players.push(far);
  world.setDynamicProperty(`${NS}:placed_lairs`, JSON.stringify([{ hero: 'titan', dim: dim.id, core: { x: 30, y: 64, z: 30 } }])); L3.wakeNear(); assert.equal(world.players.filter((e) => e.typeId === GOON && e.nameTag === 'Outrider').length, 8);
});

test('the Infinity Gauntlet: stones set from your inventory; whole, it teleports you where you look (a short cooldown), gives 30 seconds of Creative once a Minecraft day, and rewinds 10 seconds', async () => {
  const dim = fresh(); const p = new Player(dim, { x: 0, y: 64, z: 0 }); p.mode = 'Survival';
  const g = new ItemStack(GAUNTLET); p.gear.Mainhand = g; p.hand = g;
  const use = () => world.afterEvents.itemUse.fire({ source: p, itemStack: p.gear.Mainhand });
  use(); assert.match(p.bar.at(-1), /Stones: 0\/6/);
  STONES.slice(0, 4).forEach(([k], i) => { p.inv[10 + i] = new ItemStack(stoneId(k)); }); use();
  assert.deepEqual(L3.stonesIn(p.gear.Mainhand), ['space', 'mind', 'reality', 'power']); assert.equal(p.inv[10], undefined); assert.match(p.gear.Mainhand.getLore()[0], /4\/6/);
  p.inv[20] = new ItemStack(stoneId('time')); p.inv[21] = new ItemStack(stoneId('soul')); use(); assert.match(p.bar.at(-1), /All six stones/);
  // Teleport where you look; again too soon.
  dim.setBlock(30, 63, -5, 'minecraft:stone'); p.lookAt = { x: 30, y: 63, z: -5 }; system.tick(40); use(); assert.deepEqual(p.location, { x: 30.5, y: 64, z: -4.5 });
  p.lookAt = { x: 0, y: 63, z: 0 }; dim.setBlock(0, 63, 0, 'minecraft:stone'); use(); assert.match(p.bar.at(-1), /recharging/); assert.equal(p.location.x, 30.5);
  // Creative for 30 seconds (once a day), then back.
  assert.equal(L3.startCreative(p), true); assert.equal(p.mode, 'Creative'); system.tick(620); assert.equal(p.mode, 'Survival'); assert.match(p.bar.at(-1), /Creative has ended/);
  p.isSneaking = true; system.tick(40); use(); const menu = forms.at(-1); assert.match(menu.buttons[0], /used today/); menu.answer = null; await wait(20); p.isSneaking = false;
  world.day += 1; assert.equal(L3.startCreative(p), true, 'a new day'); system.tick(620);
  // Rewind: back where you were 10 seconds ago.
  p.location = { x: 100, y: 70, z: 100 }; system.tick(200); p.location = { x: 500, y: 70, z: 500 }; system.tick(10);
  assert.equal(L3.rewind(p), true); assert.deepEqual([Math.round(p.location.x), Math.round(p.location.z)], [100, 100]);
});

test('Lair Maps: a Cartographer (sneaked at) sells them for emeralds and a compass; used, a map sets a course 600 to 1,200 blocks off, and the lair is built there when you come near', async () => {
  const dim = new Dimension('minecraft:overworld', 'minecraft:air'); world.players.length = 0; world.props.clear(); world.dims.set('minecraft:overworld', dim);
  const p = new Player(dim, { x: 0, y: 64, z: 0 }); p.isSneaking = true;
  const carto = { typeId: 'minecraft:villager_v2', getComponent: (c) => (c === 'minecraft:variant' ? { value: 6 } : undefined) };
  const ev = { player: p, target: carto, cancel: false }; world.beforeEvents.playerInteractWithEntity.fire(ev); assert.equal(ev.cancel, true);
  await wait(5); const shop = forms.at(-1); assert.equal(shop.buttons.length, 17); shop.answer = 0; await wait(30); assert.match(p.bar.at(-1), /costs 12 emeralds and a compass/);
  p.inv[3] = new ItemStack('minecraft:emerald', 20); p.inv[4] = new ItemStack('minecraft:compass');
  assert.equal(L3.buyMap(p, 'uru'), true); assert.equal(p.inv[3].amount, 8); assert.equal(p.inv[4], undefined);
  const map = p.bag.at(-1); assert.equal(map.typeId, LAIR_MAP); assert.equal(map.getDynamicProperty(`${NS}:hero`), 'uru');
  for (let i = 0; i < 50; i++) { const t = L3.mapTarget({ x: 0, z: 0 }); const d = Math.hypot(t.x, t.z); assert.ok(d >= 598 && d <= 1201); }
  p.gear.Mainhand = map; p.isSneaking = false; world.afterEvents.itemUse.fire({ source: p, itemStack: map });
  const tx = map.getDynamicProperty(`${NS}:tx`); const tz = map.getDynamicProperty(`${NS}:tz`); assert.ok(Number.isFinite(tx)); assert.match(p.bar.at(-1), /Asgardian Hall: \d+ blocks/);
  assert.deepEqual(JSON.parse(world.props.get(`${NS}:pending_lairs`)), [{ hero: 'uru', x: tx, z: tz }]);
  // There: the lair placed (from the pack's structure) on the ground.
  world.structureManager.createEmpty(`${NS}:lair_uru`, { x: 13, y: 18, z: 13 }); dim.setBlock(tx, 70, tz, 'minecraft:grass_block');
  p.location = { x: tx + 10, y: 71, z: tz }; system.tick(40);
  const placed = world.structureManager.placed.at(-1); assert.equal(placed.name, `${NS}:lair_uru`); assert.deepEqual(placed.at, { x: tx - 14, y: 66, z: tz - 14 }, 'centred (the Asgardian Hall is 29 across)');
  const rec = JSON.parse(world.props.get(`${NS}:placed_lairs`)).at(-1); assert.equal(rec.hero, 'uru'); assert.deepEqual(rec.core, { x: tx - 14 + L3.CORES_FOR_TEST.uru.x, y: 66 + L3.CORES_FOR_TEST.uru.y, z: tz - 14 + L3.CORES_FOR_TEST.uru.z }, 'its core remembered');
  assert.deepEqual(JSON.parse(world.props.get(`${NS}:pending_lairs`)), []);
});

// ---------- 3.1.0 ----------
import { PLANS, VANILLA } from '../scripts/enderite-buildings.mjs';

test('3.1.0: lairs from a single building to a walled town (Avengers Tower a skyscraper), many kinds of block each; every Infinity Stone a power of its own, the Gauntlet using any', () => {
  assert.deepEqual([...new Set(Object.values(PLANS).map((p) => p.scale))].sort(), ['building', 'outpost', 'tower', 'town']);
  assert.ok(PLANS.hyperforged.size[1] >= 50, 'a tall tower'); assert.equal(LAIRS.find((l) => l.hero === 'hyperforged').name, 'Avengers Tower');
  for (const L of LAIRS) {
    const s = nbt(new Uint8Array(readFileSync(join(ROOT, `BP/structures/superhero/lair_${L.hero}.mcstructure`)))); const names = new Set(s.structure.palette.default.block_palette.map((b) => b.name));
    assert.ok(!names.has('minecraft:structure_void'), 'no structure void blocks'); assert.ok(names.size >= 11, `${L.hero}: ${names.size} kinds of block`); assert.ok(VANILLA[L.hero].deco.length >= 4);
  }
  assert.deepEqual(Object.keys(L3.STONE_POWERS).sort(), STONES.map(([k]) => k).sort());
});

test('3.1.0: the stones\' powers: Space teleports, Mind dazes, Reality makes monsters chickens, Power blasts, Time ripens crops, Soul heals; each with a cooldown', () => {
  const dim = fresh(); const p = new Player(dim, { x: 0, y: 64, z: 0 }); p.hp = 10;
  const use = (k) => { const it = new ItemStack(stoneId(k)); world.afterEvents.itemUse.fire({ source: p, itemStack: it }); };
  dim.setBlock(20, 63, 0, 'minecraft:stone'); p.lookAt = { x: 20, y: 63, z: 0 }; use('space'); assert.deepEqual(p.location, { x: 20.5, y: 64, z: 0.5 });
  use('space'); assert.match(p.bar.at(-1), /recharging/);
  const zombie = new mc.Thing(dim, 'minecraft:zombie', { x: 22, y: 64, z: 1 }); zombie.getComponent = (c) => (c === 'minecraft:type_family' ? { hasTypeFamily: (f) => f === 'monster' } : undefined); zombie.effects = new Map(); zombie.addEffect = (e, d, o) => zombie.effects.set(e, { d, ...o }); world.players.push(zombie);
  use('mind'); assert.equal(zombie.effects.get('slowness').amplifier, 4);
  use('reality'); assert.equal(zombie.removed, true); assert.ok(dim.spawned.some((s) => s.type === 'minecraft:chicken'));
  dim.setBlock(21, 64, 1, 'minecraft:wheat'); dim.states.set('21,64,1', { growth: 2 }); world.time = 1000; use('time'); assert.equal(dim.states.get('21,64,1').growth, 7); assert.equal(world.getTimeOfDay(), 2000); world.time = 0;
  use('soul'); assert.equal(p.hp, 14, 'at least 4 back');
});

test('3.6.0: lairs found in the world are placed by the script as you explore: a lair chunk first met 4+ chunks away, on natural ground, gets its lair (never where you\'ve been near, never on a build)', () => {
  world.players.length = 0; world.props.clear(); world.structureManager.placed.length = 0;
  const dim = new Dimension('minecraft:overworld', 'minecraft:air'); world.dims.set(dim.id, dim); dim.biome = 'minecraft:plains';
  // (Find a plains chunk with a lair, with the salt the world will use.)
  for (const L of LAIRS) if (!world.structureManager.get(`${NS}:lair_${L.hero}`)) world.structureManager.createEmpty(`${NS}:lair_${L.hero}`, { x: 15, y: 15, z: 15 });
  world.setDynamicProperty('superhero:lair_salt', 0); let at = null;
  for (let x = 10; x < 4000 && !at; x++) { const h = lairFor(x, 0, 'minecraft:plains', LAIRS, LAIR_RARITY, 0); if (h) at = { cx: x, hero: h }; }
  assert.ok(at, 'some plains chunk has one');
  const X = at.cx * 16 + 8; for (let dx = -8; dx <= 8; dx++) for (let dz = -8; dz <= 8; dz++) dim.setBlock(X + dx, 63, 8 + dz, 'minecraft:grass_block');
  const p = new Player(dim, { x: X - 5 * 16, y: 64, z: 8 }); L3.exploreFor(p);
  const placed = world.structureManager.placed.at(-1); assert.ok(placed, 'placed'); assert.equal(placed.name, `${NS}:lair_${at.hero}`);
  assert.equal(L3.exploreFor(p), null, 'once');
  // A build in the way: no lair there.
  world.structureManager.placed.length = 0; world.props.clear(); world.setDynamicProperty('superhero:lair_salt', 0); dim.setBlock(X + 7, 64, 15, 'minecraft:oak_planks');
  L3.exploreFor(new Player(dim, { x: X - 5 * 16, y: 64, z: 8 })); assert.equal(world.structureManager.placed.length, 0, 'not on a build');
});

test('3.8.0: /lair lists the known lairs nearest first; /lair doom gives the nearest Doom lair, or marks a new one 600 to 1,200 blocks off (built as you come near); by scriptevent too', () => {
  world.players.length = 0; world.props.clear(); const dim = new Dimension('minecraft:overworld', 'minecraft:air'); world.dims.set(dim.id, dim);
  const p = new Player(dim, { x: 0, y: 64, z: 0 });
  assert.equal(L3.lairCommand(p, null), null); assert.match(p.bar.at(-1), /No lairs known/);
  const t = L3.lairCommand(p, 'doom'); assert.equal(t.how, 'new'); const d = Math.hypot(t.x, t.z); assert.ok(d >= 600 && d <= 1200, `${d}`);
  assert.match(p.messages.at(-1), /Castle Doom \(Doctor Doom\): \d+ blocks/);
  assert.deepEqual(L3.lairCommand(p, 'doom'), { ...t, how: 'mapped' }, 'the same one again, not another');
  world.setDynamicProperty('superhero:natural_lairs', JSON.stringify([{ hero: 'uru', x: 100, z: 0 }]));
  const list = L3.lairCommand(p, null); assert.equal(list[0].hero, 'uru', 'nearest first'); assert.match(p.messages.at(-1), /Asgardian Hall \(Thor\): §f100 blocks east/);
  system.afterEvents.scriptEventReceive.fire({ id: 'superhero:lair', message: 'thor', sourceEntity: p }); assert.match(p.messages.at(-1), /Asgardian Hall.*100 blocks east/);
  assert.equal(Object.keys(L3.LAIR_NAMES).length, LAIRS.length); assert.ok(Object.values(L3.LAIR_NAMES).every((h) => LAIRS.some((L) => L.hero === h)));
});
