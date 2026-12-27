// Superheroes (web/apps/minecraft/addons/enderite, built on Enderite, Doom & Vibranium): the new metals, recipes and
// suits are in the pack, and each full suit's powers work, run against a stand-in for Minecraft's script API.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { register } from 'node:module';
import { pathToFileURL } from 'node:url';
import { POWER_ITEMS } from '../web/apps/minecraft/addons/enderite/BP/scripts/data.js';
import { ARMOR, ARMOR_ONLY, HEROES, CAP_SHIELD, HYPERFORGED_BLOCK, ORES, gear, id } from '../web/apps/minecraft/addons/enderite/BP/scripts/data.js';
import { heroOf, captainColors, suitOf } from '../web/apps/minecraft/addons/enderite/BP/scripts/logic.js';

const ROOT = resolve(import.meta.dirname, '../web/apps/minecraft/addons/enderite');
const read = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));
const info = read('files.json');
const RED = { red: 0.7, green: 0.1, blue: 0.1 }; const BLUE = { red: 0.15, green: 0.2, blue: 0.75 }; const WHITE = { red: 1, green: 1, blue: 1 };

test('the pack: Adamantium and Hyperforged Steel armor, Iron Man\'s block from 5 iron and 4 netherite as TNT is laid out, the shield, Adamantium ore deep in deepslate', () => {
  for (const t of ARMOR_ONLY) for (const piece of ARMOR) {
    assert.ok(info.items.includes(gear(t.id, piece)), `${t.id} ${piece}`);
    assert.ok(info.files.includes(`RP/textures/models/armor/${t.id}_1.png`));
  }
  assert.match(info.names[gear('hyperforged', 'helmet')], /^Iron Man Helmet$/);
  assert.match(info.names[gear('vibranium', 'chestplate')], /^Black Panther Chestplate$/);
  const tnt = read('BP/recipes/hyperforged_steel_block_forged.json')['minecraft:recipe_shaped'];
  assert.deepEqual(tnt.pattern, ['INI', 'NIN', 'INI']); assert.deepEqual([tnt.key.I.item, tnt.key.N.item, tnt.result.item], ['minecraft:iron_ingot', 'minecraft:netherite_ingot', HYPERFORGED_BLOCK]);
  const shield = read('BP/recipes/captain_shield.json')['minecraft:recipe_shaped'];
  assert.deepEqual([shield.pattern, shield.key.V.item, shield.result.item], [['VIV', 'VVV', ' V '], id('vibranium_ingot'), CAP_SHIELD]);
  assert.equal(read(`BP/items/captain_shield.json`)['minecraft:item'].components['minecraft:allow_off_hand'], true, 'held in the off hand');
  assert.deepEqual(read('BP/recipes/adamantium_ingot_smelting.json')['minecraft:recipe_furnace'].tags, ['furnace', 'blast_furnace']);
  const f = read('BP/features/adamantium_ore_feature.json')['minecraft:ore_feature']; const r = read('BP/feature_rules/adamantium_ore_rule.json')['minecraft:feature_rules'];
  assert.deepEqual([f.replace_rules[0].may_replace, r.distribution.y.extent[1] < 0], [['minecraft:deepslate'], true]);
  assert.equal(read('BP/blocks/adamantium_ore.json')['minecraft:block'].components['minecraft:material_instances']['*'].texture, 'deepslate', 'flecks on the game\'s own deepslate');
});

test('who you are: a full suit of one metal makes its hero; Captain America is a red, white and blue leather suit with his shield in hand', () => {
  const suit = (tier) => ARMOR.map((piece) => ({ piece, tier }));
  for (const t of ['doom', 'vibranium', 'adamantium', 'hyperforged']) assert.equal(heroOf(suit(t)), t, HEROES[t]);
  assert.equal(heroOf(suit('enderite')), null);
  assert.equal(heroOf([...suit('hyperforged').slice(1), { piece: 'helmet', tier: 'doom' }]), null, 'a mixed suit is no one');
  assert.equal(heroOf(suitOf({ helmet: gear('doom', 'helmet'), chestplate: 'superhero:doom_cape', leggings: gear('doom', 'leggings'), boots: gear('doom', 'boots') })), 'doom', 'Doom\'s Cape counts');
  assert.equal(heroOf([], { leather: [BLUE, BLUE, BLUE, RED], shield: true }), 'captain');
  assert.equal(heroOf([], { leather: [BLUE, BLUE, BLUE, RED], shield: false }), null, 'not without the shield');
  assert.equal(captainColors([BLUE, WHITE, BLUE, BLUE]), false, 'red and blue both');
  assert.equal(captainColors([BLUE, { red: 0.1, green: 0.7, blue: 0.1 }, RED, RED]), false, 'no green');
  assert.equal(captainColors([BLUE, null, RED, RED]), false, 'every piece dyed');
});

// ---------- the powers, in a stand-in for Minecraft ----------

const fakeUrl = pathToFileURL(resolve(import.meta.dirname, 'helpers/fake-minecraft.js')).href;
register(`data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, n) { if (s.startsWith('@minecraft/')) return { url: ${JSON.stringify(fakeUrl)}, shortCircuit: true }; return n(s, c); }`)}`);
const mc = await import(fakeUrl);
await import(pathToFileURL(join(ROOT, 'BP/scripts/main.js')).href);
const { world, system, Dimension, Player, ItemStack } = mc;
let n = 0;
const fresh = () => { world.players.length = 0; return new Dimension(`heroes-${n++}`, 'minecraft:air'); };
const SLOTS = { helmet: 'Head', chestplate: 'Chest', leggings: 'Legs', boots: 'Feet' };
const suitUp = (p, tier) => { for (const piece of ARMOR) p.gear[SLOTS[piece]] = new ItemStack(gear(tier, piece)); system.tick(10); };
const mob = (dim, at) => { const m = new Player(dim, at); m.typeId = 'minecraft:zombie'; return m; };
const hurt = (p, cause, damage = 10, by) => { const ev = { hurtEntity: p, damageSource: { cause, damagingEntity: by }, damage, cancel: false }; world.beforeEvents.entityHurt.fire(ev); return ev; };

test('Iron Man: suiting up says so; he flies (double-tapped jump) and fires a repulsor (the Repulsor Gauntlet\'s Use): the first creature in line takes it', () => {
  const dim = fresh(); const p = new Player(dim, { x: 0, y: 64, z: 0 }); suitUp(p, 'hyperforged');
  assert.match(p.bar.at(-1), /Iron Man/); assert.ok(p.getEffect('night_vision'));
  const near = mob(dim, { x: 0, y: 64, z: -6 }); const far = mob(dim, { x: 0, y: 64, z: -12 });
  p.hand = new ItemStack(POWER_ITEMS.hyperforged[0]); world.afterEvents.itemUse.fire({ source: p, itemStack: p.hand });
  assert.equal(near.damage, 9); assert.equal(far.damage, undefined, 'the beam stops at the first');
  assert.ok(dim.particles.length > 4, 'the beam traced');
  p.isSneaking = false;
  world.afterEvents.playerButtonInput.fire({ player: p, button: 'Jump', newButtonState: 'Pressed' }); system.tick(3);
  world.afterEvents.playerButtonInput.fire({ player: p, button: 'Jump', newButtonState: 'Pressed' });
  assert.match(p.bar.at(-1), /Flying/);
});

test('Doctor Doom: a Doom Bolt (Doom\'s Gauntlet\'s Use) burns; Black Panther: invincible, stores what he shrugs off and releases it on a strike', () => {
  const dim = fresh(); const doom = new Player(dim, { x: 0, y: 64, z: 0 }); suitUp(doom, 'doom');
  assert.ok(doom.getEffect('resistance') && doom.getEffect('fire_resistance'));
  const target = mob(dim, { x: 0, y: 64, z: -5 }); doom.hand = new ItemStack(POWER_ITEMS.doom[0]);
  world.afterEvents.itemUse.fire({ source: doom, itemStack: doom.hand });
  assert.equal(target.damage, 9); assert.equal(target.fire, 3);
  const dim2 = fresh(); const tch = new Player(dim2, { x: 0, y: 64, z: 0 }); suitUp(tch, 'vibranium');
  assert.equal(tch.getEffect('speed').amplifier, 1); assert.equal(tch.getEffect('strength').amplifier, 1);
  assert.equal(hurt(tch, 'entityAttack', 10).cancel, true); hurt(tch, 'entityAttack', 10);
  const foe = mob(dim2, { x: 1, y: 64, z: 0 });
  world.afterEvents.entityHitEntity.fire({ damagingEntity: tch, hitEntity: foe });
  assert.equal(foe.damage, 12, '60% of the 20 absorbed'); assert.match(tch.bar.at(-1), /Kinetic burst: 12/);
  world.afterEvents.entityHitEntity.fire({ damagingEntity: tch, hitEntity: foe }); assert.equal(foe.damage, 12, 'spent');
});

test('Wolverine: a healing factor (faster when hurt), poison doesn\'t hold, and bare hands strike with claws; Black Panther\'s boots alone stop fall damage', () => {
  const dim = fresh(); const p = new Player(dim, { x: 0, y: 64, z: 0 });
  p.addEffect('poison', 200); suitUp(p, 'adamantium');
  assert.equal(p.getEffect('regeneration').amplifier, 1); assert.equal(p.getEffect('poison'), undefined);
  p.hp = 6; p.effects.delete('regeneration'); system.tick(10); assert.equal(p.getEffect('regeneration').amplifier, 2);
  const foe = mob(dim, { x: 1, y: 64, z: 0 });
  world.afterEvents.entityHitEntity.fire({ damagingEntity: p, hitEntity: foe }); assert.equal(foe.damage, 9);
  p.hand = new ItemStack('minecraft:iron_sword'); world.afterEvents.entityHitEntity.fire({ damagingEntity: p, hitEntity: foe }); assert.equal(foe.damage, 9, 'claws only bare-handed');
  const q = new Player(dim, { x: 5, y: 64, z: 0 }); q.gear.Feet = new ItemStack(gear('vibranium', 'boots')); system.tick(10);
  assert.equal(hurt(q, 'fall').cancel, true);
});

test('Captain America: a red, white and blue leather suit with the shield gives Strength and Resistance; the thrown shield ricochets to three; sneaking with it blocks a blow from in front, not behind', () => {
  const dim = fresh(); const p = new Player(dim, { x: 0, y: 64, z: 0 });
  const dyed = (piece, color) => { const it = new ItemStack(`minecraft:leather_${piece}`); it.color = color; return it; };
  p.gear.Head = dyed('helmet', BLUE); p.gear.Chest = dyed('chestplate', BLUE); p.gear.Legs = dyed('leggings', BLUE); p.gear.Feet = dyed('boots', RED);
  p.hand = new ItemStack(CAP_SHIELD); system.tick(10);
  assert.match(p.bar.at(-1), /Captain America/); assert.equal(p.getEffect('strength').amplifier, 1); assert.equal(p.getEffect('resistance').amplifier, 1);
  const a = mob(dim, { x: 0, y: 64, z: -6 }); const b = mob(dim, { x: 3, y: 64, z: -8 }); const c = mob(dim, { x: 6, y: 64, z: -9 }); const d = mob(dim, { x: 60, y: 64, z: 0 });
  world.afterEvents.itemUse.fire({ source: p, itemStack: p.hand });
  assert.deepEqual([a.damage, b.damage, c.damage, d.damage], [8, 8, 8, undefined]);
  p.isSneaking = true;
  assert.equal(hurt(p, 'entityAttack', 6, a).cancel, true, 'in front: blocked');
  const behind = mob(dim, { x: 0, y: 64, z: 4 });
  assert.equal(hurt(p, 'entityAttack', 6, behind).cancel, false, 'behind: not');
  // Undyed leather: no hero, no throw.
  p.gear.Head = new ItemStack('minecraft:leather_helmet'); system.tick(10); a.damage = 0;
  system.tick(40); world.afterEvents.itemUse.fire({ source: p, itemStack: p.hand });
  assert.equal(a.damage, 0); assert.match(p.bar.at(-1), /Only a full red, white and blue leather suit/);
});

test('Adamantium ore: raw adamantium for a diamond or better pickaxe, nothing for iron', () => {
  const dim = fresh(); dim.fill = 'minecraft:stone'; const p = new Player(dim, { x: 0, y: 0, z: 0 });
  const mine = (tool) => { dim.items.length = 0; dim.setBlock(2, 0, 0, 'minecraft:air'); world.afterEvents.playerBreakBlock.fire({ player: p, block: dim.getBlock({ x: 2, y: 0, z: 0 }), brokenBlockPermutation: { type: { id: ORES.adamantium.block } }, itemStackBeforeBreak: tool && new ItemStack(tool) }); return dim.items.map((i) => i.item.typeId); };
  assert.deepEqual(mine('minecraft:iron_pickaxe'), []);
  assert.deepEqual(mine('minecraft:diamond_pickaxe'), [id('raw_adamantium')]);
  assert.deepEqual(mine(gear('enderite', 'pickaxe')), [id('raw_adamantium')]);
});
