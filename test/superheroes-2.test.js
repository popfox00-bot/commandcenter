// Superheroes, the second wave: Thor, Spider-Man, Hulk, Ant-Man, Doctor Strange, Ghost Rider and Aquaman. Their
// materials, recipes and looks are in the pack, and each suit's powers work against the stand-in script API.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { register } from 'node:module';
import { pathToFileURL } from 'node:url';
import { POWER_ITEMS } from '../web/apps/minecraft/addons/enderite/BP/scripts/data.js';
import { ARMOR, ORES, MJOLNIR, GAMMA_TROUSERS, CLOAK, SLING_RING, EYE_OF_AGAMOTTO, gear, id } from '../web/apps/minecraft/addons/enderite/BP/scripts/data.js';
import { heroOf, suitOf, nextSize, rewindTo } from '../web/apps/minecraft/addons/enderite/BP/scripts/logic.js';

const ROOT = resolve(import.meta.dirname, '../web/apps/minecraft/addons/enderite');
const read = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));
const info = read('files.json');
const WAVE = ['uru', 'spider', 'pym', 'mystic', 'hellfire', 'atlantean'];

test('the pack: each hero\'s suit and material, Mjölnir from Uru (a Nether ore), the Hulk\'s trousers with a whole green body, the Cloak, Sling Ring and Eye, Ant-Man\'s size animations', () => {
  for (const t of WAVE) for (const piece of ARMOR) assert.ok(info.items.includes(gear(t, piece)) && info.files.includes(`RP/textures/models/armor/${t}_1.png`), `${t} ${piece}`);
  assert.equal(info.names[gear('uru', 'helmet')], 'Thor Helmet'); assert.equal(info.names[gear('spider', 'chestplate')], 'Spider-Man Chestplate');
  for (const it of [MJOLNIR, GAMMA_TROUSERS, CLOAK, SLING_RING, EYE_OF_AGAMOTTO, id('uru_ingot'), id('spider_silk'), id('pym_particles'), id('mystic_cloth'), id('hellfire_chain'), id('atlantean_scale')]) assert.ok(info.items.includes(it), it);
  assert.deepEqual(read('BP/recipes/mjolnir.json')['minecraft:recipe_shaped'].pattern, ['UUU', 'UUU', ' S ']);
  assert.equal(read('BP/feature_rules/uru_ore_rule.json')['minecraft:feature_rules'].conditions['minecraft:biome_filter'][0].value, 'nether');
  assert.deepEqual(read('BP/recipes/hellfire_chain.json')['minecraft:recipe_shapeless'].ingredients.map((i) => i.item).sort(), ['minecraft:blaze_powder', 'minecraft:iron_chain', 'minecraft:soul_sand']);
  const hulk = read('RP/attachables/gamma_trousers.json')['minecraft:attachable'].description;
  assert.equal(hulk.geometry.default, 'geometry.superhero.hulk');
  const geo = read('RP/models/entity/hulk.geo.json')['minecraft:geometry'][0];
  assert.deepEqual(geo.bones.map((b) => b.name).sort(), ['body', 'head', 'leftArm', 'leftLeg', 'rightArm', 'rightLeg', 'waist'], 'the player\'s bones, so it moves with them');
  assert.equal(read('RP/attachables/cloak_of_levitation.json')['minecraft:attachable'].description.textures.default, 'textures/models/armor/mystic_cloak_1');
  const anim = read('RP/animations/superheroes.animation.json').animations;
  assert.deepEqual([anim['animation\.superhero\.size_small'].bones.root.scale, anim['animation\.superhero\.size_giant'].bones.root.scale], [0.4, 1.8]);
});

test('who you are: each full suit (the Cloak counts as Doctor Strange\'s chestplate), the Hulk by his trousers; Ant-Man\'s sizes in turn; the Eye\'s moment five seconds back', () => {
  for (const t of WAVE) assert.equal(heroOf(ARMOR.map((piece) => ({ piece, tier: t }))), t);
  assert.equal(heroOf(suitOf({ helmet: gear('mystic', 'helmet'), chestplate: CLOAK, leggings: gear('mystic', 'leggings'), boots: gear('mystic', 'boots') })), 'mystic');
  assert.equal(heroOf([], { trousers: true }), 'hulk');
  assert.deepEqual([nextSize(undefined), nextSize('small'), nextSize('giant')], ['small', 'giant', 'normal']);
  const h = [0, 20, 40, 60, 80, 100, 120].map((tick) => ({ tick, hp: tick }));
  assert.equal(rewindTo(h, 130, 100).tick, 20); assert.equal(rewindTo(h.slice(5), 130, 100).tick, 100, 'the oldest kept if not that far back');
});

const fakeUrl = pathToFileURL(resolve(import.meta.dirname, 'helpers/fake-minecraft.js')).href;
register(`data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, n) { if (s.startsWith('@minecraft/')) return { url: ${JSON.stringify(fakeUrl)}, shortCircuit: true }; return n(s, c); }`)}`);
const mc = await import(fakeUrl);
await import(pathToFileURL(join(ROOT, 'BP/scripts/main.js')).href);
const { world, system, Dimension, Player, ItemStack, forms } = mc;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const use = (p) => world.afterEvents.itemUse.fire({ source: p, itemStack: p.hand });
let n = 0;
const fresh = (fill = 'minecraft:air') => { world.players.length = 0; return new Dimension(`wave2-${n++}`, fill); };
const SLOTS = { helmet: 'Head', chestplate: 'Chest', leggings: 'Legs', boots: 'Feet' };
const suitUp = (p, tier) => { for (const piece of ARMOR) p.gear[SLOTS[piece]] = new ItemStack(gear(tier, piece)); system.tick(10); };
const mob = (dim, at) => { const m = new Player(dim, at); m.typeId = 'minecraft:zombie'; return m; };
const swing = (p, held) => world.afterEvents.playerSwingStart.fire({ player: p, heldItemStack: held });
const hurt = (p, cause, damage = 10) => { const ev = { hurtEntity: p, damageSource: { cause }, damage, cancel: false }; world.beforeEvents.entityHurt.fire(ev); return ev; };

test('Thor: Mjölnir in hand lets him fly, sneak-swung it calls lightning, used it\'s thrown; lightning doesn\'t hurt him; the unworthy can\'t', () => {
  const dim = fresh(); const p = new Player(dim, { x: 0, y: 64, z: 0 }); suitUp(p, 'uru');
  const foe = mob(dim, { x: 0, y: 64, z: -8 });
  p.hand = new ItemStack(MJOLNIR); system.tick(10);
  p.isSneaking = true; swing(p, p.hand); assert.equal(dim.spawned?.[0]?.type, 'minecraft:lightning_bolt'); p.isSneaking = false;
  system.tick(40); world.afterEvents.itemUse.fire({ source: p, itemStack: p.hand }); assert.equal(foe.damage, 12);
  assert.equal(hurt(p, 'lightning').cancel, true);
  world.afterEvents.playerButtonInput.fire({ player: p, button: 'Jump', newButtonState: 'Pressed' }); system.tick(3);
  world.afterEvents.playerButtonInput.fire({ player: p, button: 'Jump', newButtonState: 'Pressed' }); assert.match(p.bar.at(-1), /Flying/);
  const q = new Player(dim, { x: 5, y: 64, z: 0 }); q.hand = new ItemStack(MJOLNIR); system.tick(10);
  world.afterEvents.itemUse.fire({ source: q, itemStack: q.hand }); assert.match(q.bar.at(-1), /Only the worthy/);
});

test('Spider-Man: the Web Shooters\' Attack webs a foe (slowed, in a cobweb), climbs a wall ahead, no fall damage; the Hulk smashes all around him, stronger the more he\'s hurt', () => {
  const dim = fresh(); const p = new Player(dim, { x: 0.5, y: 64, z: 0.5 }); suitUp(p, 'spider');
  const foe = mob(dim, { x: 0.5, y: 64, z: -6 });
  p.hand = new ItemStack(POWER_ITEMS.spider[0]); swing(p, p.hand); assert.equal(foe.getEffect('slowness').amplifier, 3); assert.equal(dim.typeAt(0, 64, -6), 'minecraft:web'); p.hand = undefined;
  p.isSneaking = false; dim.setBlock(0, 64, -1, 'minecraft:stone'); p.move = { x: 0, y: 1 }; const before = p.knock.length; system.tick(2);
  assert.ok(p.knock.length > before && p.knock.at(-1).y > 0, 'climbing'); assert.equal(hurt(p, 'fall').cancel, true);
  const d2 = fresh(); const h = new Player(d2, { x: 0, y: 64, z: 0 }); h.gear.Legs = new ItemStack(GAMMA_TROUSERS); system.tick(10);
  assert.match(h.bar.at(-1), /Hulk/); assert.equal(h.getEffect('strength').amplifier, 1);
  h.hp = 4; h.effects.delete('strength'); system.tick(10); assert.equal(h.getEffect('strength').amplifier, 3, 'rage');
  const a = mob(d2, { x: 3, y: 64, z: 0 }); const b = mob(d2, { x: -2, y: 64, z: 2 }); const far = mob(d2, { x: 20, y: 64, z: 0 });
  h.isSneaking = true; swing(h, undefined);
  assert.ok(a.damage >= 10 && b.damage >= 10); assert.equal(far.damage, undefined); assert.match(h.bar.at(-1), /SMASH/);
});

test('Ant-Man: the Pym Regulator\'s Use changes size (played as an animation): small is fast and hard to hit, giant strong and hits harder', () => {
  const dim = fresh(); const p = new Player(dim, { x: 0, y: 64, z: 0 }); suitUp(p, 'pym');
  p.hand = new ItemStack(POWER_ITEMS.pym[0]); use(p); system.tick(10);
  assert.match(p.commands.at(-1), /playanimation @s animation\.superhero\.size_small/); assert.equal(p.getEffect('speed').amplifier, 1);
  assert.equal(hurt(p, 'entityAttack', 10).damage < 10 * 0.6, true, 'small: half a blow');
  system.tick(20); use(p); system.tick(10); assert.match(p.commands.at(-1), /size_giant/); assert.equal(p.getEffect('strength').amplifier, 2);
  const foe = mob(dim, { x: 1, y: 64, z: 0 }); world.afterEvents.entityHitEntity.fire({ damagingEntity: p, hitEntity: foe }); assert.equal(foe.damage, 6);
  p.gear.Head = undefined; system.tick(10); assert.match(p.commands.at(-1), /size_normal/, 'suit off: normal size again');
});

test('Doctor Strange: the Cloak flies; the Sling Ring opens a portal to the point it set and back; the Eye of Agamotto takes him back five seconds, health and all', () => {
  const dim = fresh(); const p = new Player(dim, { x: 0, y: 64, z: 0 });
  for (const piece of ARMOR) p.gear[SLOTS[piece]] = new ItemStack(piece === 'chestplate' ? CLOAK : gear('mystic', piece)); system.tick(10);
  assert.match(p.bar.at(-1), /Doctor Strange/);
  p.hand = new ItemStack(SLING_RING); p.isSneaking = true; world.afterEvents.itemUse.fire({ source: p, itemStack: p.hand }); p.isSneaking = false;
  p.location = { x: 100, y: 70, z: 100 }; world.afterEvents.itemUse.fire({ source: p, itemStack: p.hand });
  assert.deepEqual([p.location.x, p.location.z], [0, 0]); world.afterEvents.itemUse.fire({ source: p, itemStack: p.hand }); assert.deepEqual([p.location.x, p.location.z], [100, 100], 'and back');
  p.hp = 20; for (let i = 0; i < 6; i++) system.tick(10);
  const was = { ...p.location }; p.location = { x: 300, y: 64, z: 300 }; p.hp = 3; for (let i = 0; i < 6; i++) system.tick(10);
  p.hand = new ItemStack(EYE_OF_AGAMOTTO); world.afterEvents.itemUse.fire({ source: p, itemStack: p.hand });
  assert.deepEqual([p.location.x, p.hp], [was.x, 20]); assert.match(p.bar.at(-1), /Time turned back/);
  world.afterEvents.playerButtonInput.fire({ player: p, button: 'Jump', newButtonState: 'Pressed' }); system.tick(3);
  world.afterEvents.playerButtonInput.fire({ player: p, button: 'Jump', newButtonState: 'Pressed' }); assert.match(p.bar.at(-1), /Flying/);
});

test('Ghost Rider: fireproof, the Penance Chain\'s Use lashes (burns and pulls), Sneak + Use the Penance Stare weakens; Aquaman: water powers in water and the sea\'s creatures called (the Trident\'s Sneak + Use menu)', async () => {
  const dim = fresh(); const p = new Player(dim, { x: 0, y: 64, z: 0 }); suitUp(p, 'hellfire');
  assert.equal(hurt(p, 'lava').cancel, true);
  const foe = mob(dim, { x: 0, y: 64, z: -6 }); p.hand = new ItemStack(POWER_ITEMS.hellfire[0]); use(p);
  assert.equal(foe.damage, 7); assert.equal(foe.fire, 4); assert.ok(foe.knock.at(-1).z > 0, 'pulled toward him');
  system.tick(20); p.isSneaking = true; use(p); assert.equal(foe.getEffect('weakness').amplifier, 1); p.isSneaking = false;
  const d2 = fresh(); const a = new Player(d2, { x: 0, y: 40, z: 0 }); a.isInWater = true; suitUp(a, 'atlantean');
  for (const e of ['water_breathing', 'conduit_power', 'dolphins_grace', 'night_vision']) assert.ok(a.getEffect(e), e);
  a.hand = new ItemStack(POWER_ITEMS.atlantean[0]); a.isSneaking = true; use(a); await wait(5); forms.at(-1).answer = 0; await wait(10);
  assert.deepEqual(d2.spawned.map((s) => s.type).sort(), ['minecraft:axolotl', 'minecraft:axolotl', 'minecraft:dolphin', 'minecraft:dolphin']);
});
