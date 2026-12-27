// Superheroes 3.3.0: the villains (Loki, Red Skull, Ultron, Venom): suits that make them, their powers, their things
// (Loki's Scepter, the Tesseract, Ultron's Core), their lairs and what their bosses leave.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { register } from 'node:module';
import { pathToFileURL } from 'node:url';
import { LAIRS, HEROES, ARMOR, gear, suitDrop, LOKI_SCEPTER, TESSERACT, ULTRON_CORE, levelled } from '../web/apps/minecraft/addons/enderite/BP/scripts/data.js';
import { heroOf, suitOf } from '../web/apps/minecraft/addons/enderite/BP/scripts/logic.js';

const ROOT = resolve(import.meta.dirname, '../web/apps/minecraft/addons/enderite');
const info = JSON.parse(readFileSync(join(ROOT, 'files.json'), 'utf8'));
const VILLAINS = [['loki', 'Loki', LOKI_SCEPTER], ['hydra', 'Red Skull', TESSERACT], ['ultron', 'Ultron', ULTRON_CORE], ['symbiote', 'Venom', null]];

test('four villains: a full suit of each makes them; each has a lair (its building, blocks, boss and goons), a material in its chest, its boss leaving the suit and its thing; their things levelled', () => {
  for (const [h, name, thing] of VILLAINS) {
    assert.equal(HEROES[h], name); const worn = Object.fromEntries(ARMOR.map((piece) => [piece, gear(h, piece)])); assert.equal(heroOf(suitOf(worn)), h, name);
    const L = LAIRS.find((l) => l.hero === h); assert.equal(L.boss, name); assert.ok(existsSync(join(ROOT, `BP/structures/superhero/lair_${h}.mcstructure`)));
    for (const piece of ARMOR) { assert.ok(info.items.includes(gear(h, piece)), `${h} ${piece}`); assert.ok(existsSync(join(ROOT, `RP/textures/items/${h}_${piece}.png`))); }
    assert.ok(existsSync(join(ROOT, `RP/textures/entity/heroes/${h}.png`)) && existsSync(join(ROOT, `RP/textures/models/armor/${h}_1.png`)));
    const loot = JSON.parse(readFileSync(join(ROOT, `BP/loot_tables/chests/lair_${h}.json`), 'utf8')); assert.equal(loot.pools[0].entries[0].name, `superhero:${L.material}`);
    const drop = suitDrop(h).items; assert.ok(ARMOR.every((piece) => drop.includes(gear(h, piece)))); if (thing) { assert.ok(drop.includes(thing)); assert.ok(levelled(thing)); assert.ok(info.items.includes(thing)); }
  }
});

const fakeUrl = pathToFileURL(resolve(import.meta.dirname, 'helpers/fake-minecraft.js')).href;
register(`data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, n) { if (s.startsWith('@minecraft/')) return { url: ${JSON.stringify(fakeUrl)}, shortCircuit: true }; return n(s, c); }`)}`);
const mc = await import(fakeUrl);
const S = await import(pathToFileURL(join(ROOT, 'BP/scripts/main.js')).href);
const { world, system, Dimension, Player, ItemStack } = mc;
const SLOT = { helmet: 'Head', chestplate: 'Chest', leggings: 'Legs', boots: 'Feet' };

test('in play: Venom\'s suit gives Strength and slows what he hits; Loki vanishes leaving a decoy; the Tesseract blinks you where you look (farther a level); Ultron\'s Core knocks back and hurts all round; the Scepter turns a creature', () => {
  world.players.length = 0; const dim = new Dimension('minecraft:overworld', 'minecraft:air'); world.dims.set(dim.id, dim);
  const p = new Player(dim, { x: 0, y: 64, z: 0 }); const mob = new Player(dim, { x: 3, y: 64, z: 0 }); mob.typeId = 'minecraft:zombie';
  for (const piece of ARMOR) p.gear[SLOT[piece]] = new ItemStack(gear('symbiote', piece)); system.tick(40);
  assert.equal(p.effects.get('strength')?.amplifier, 1, 'Venom: Strength II'); world.afterEvents.entityHitEntity.fire({ damagingEntity: p, hitEntity: mob }); assert.ok(mob.effects.get('slowness'));
  S.vanish(p); assert.ok(p.effects.get('invisibility')); assert.ok(world.players.some((e) => e.typeId === 'minecraft:armor_stand' && e.nameTag === p.name), 'a decoy');
  // The Tesseract, at level 1 then level 3 (the block looked at, or as far as it reaches).
  const t = new ItemStack(TESSERACT); dim.setBlock(10, 63, 0, 'minecraft:stone'); p.lookAt = { x: 10, y: 63, z: 0 };
  world.afterEvents.itemUse.fire({ source: p, itemStack: t }); assert.deepEqual(p.location, { x: 10.5, y: 64, z: 0.5 });
  world.afterEvents.itemUse.fire({ source: p, itemStack: t }); assert.match(p.bar.at(-1), /Not ready/); system.tick(80);
  p.lookAt = undefined; p.location = { x: 0, y: 64, z: 0 }; p.view = { x: 1, y: 0, z: 0 }; S.setItemLevel(t, 3); world.afterEvents.itemUse.fire({ source: p, itemStack: t }); assert.equal(p.location.x, 32, '16 + 8 a level beyond the first');
  // Ultron's Core: everything near takes a blow.
  p.location = { x: 0, y: 64, z: 0 }; mob.location = { x: 3, y: 64, z: 0 }; const before = mob.damage ?? 0; world.afterEvents.itemUse.fire({ source: p, itemStack: new ItemStack(ULTRON_CORE) }); assert.equal((mob.damage ?? 0) - before, 6);
  // Loki's Scepter, looking at the zombie with another creature near: it glows, named his thrall, and turned on the other.
  const other = new Player(dim, { x: 5, y: 64, z: 1 }); other.typeId = 'minecraft:skeleton';
  world.afterEvents.itemUse.fire({ source: p, itemStack: new ItemStack(LOKI_SCEPTER) }); assert.ok(mob.effects.get('glowing')); assert.match(mob.nameTag, /thrall/); assert.ok(other.hitBy?.includes(mob));
});

import { armorBar } from '../web/apps/minecraft/addons/enderite/BP/scripts/logic.js';
test('the armor bar copes with every tier (Thanos\'s and the villains\' as plain armor icons)', () => {
  for (const h of ['titan', 'loki', 'symbiote']) assert.equal(armorBar(ARMOR.map((piece) => ({ piece, tier: h }))), 'n'.repeat(20));
});
