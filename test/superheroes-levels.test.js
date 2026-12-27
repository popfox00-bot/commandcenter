// Superheroes 3.2.0: hero levels (1 to 5) on every suit piece and hero item, forged two-into-one at the Hero Forge;
// a suit works at its lowest piece's level, and each level is stronger.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { register } from 'node:module';
import { pathToFileURL } from 'node:url';
import { HERO_FORGE, MAX_LEVEL, levelled, gear, ARMOR, MJOLNIR, NS } from '../web/apps/minecraft/addons/enderite/BP/scripts/data.js';
import { suitLevel, levelPowers, levelScale, forgeCost, forgePairs } from '../web/apps/minecraft/addons/enderite/BP/scripts/logic.js';

const ROOT = resolve(import.meta.dirname, '../web/apps/minecraft/addons/enderite');
const read = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));

test('the rules: a suit at its lowest piece\'s level; powers stronger every two levels, Regeneration at 2, hearts at 4, Absorption at 5, Resistance never immunity; +25% a level on strikes; forge pairs and costs', () => {
  assert.equal(suitLevel([3, 3, 3, 1]), 1, 'three level 3s and a level 1: level 1'); assert.equal(suitLevel([2, 2, 2, 2]), 2);
  assert.deepEqual(levelPowers([['strength', 1], ['resistance', 1]], 1), [['strength', 1], ['resistance', 1]], 'level 1: as before');
  assert.deepEqual(levelPowers([['strength', 1], ['resistance', 1]], 2), [['strength', 1], ['resistance', 1], ['regeneration', 0]]);
  assert.deepEqual(levelPowers([['strength', 1], ['resistance', 2], ['night_vision', 0]], 5), [['strength', 3], ['resistance', 2], ['night_vision', 0], ['regeneration', 0], ['health_boost', 2], ['absorption', 1]]);
  assert.deepEqual([1, 3, 5].map(levelScale), [1, 1.5, 2]); assert.deepEqual([2, 5].map(forgeCost), [6, 15]);
  assert.ok(levelled(gear('uru', 'chestplate')) && levelled(MJOLNIR) && levelled('minecraft:leather_boots')); assert.ok(!levelled('minecraft:diamond_sword') && !levelled(gear('enderite', 'sword')));
  assert.deepEqual(forgePairs([{ typeId: 'a', level: 5 }, { typeId: 'a', level: 5 }, { typeId: 'b', level: 1 }], () => true, MAX_LEVEL), [], 'none past the top');
  const forge = read(`BP/blocks/${HERO_FORGE.split(':')[1]}.json`)['minecraft:block']; assert.ok(forge); assert.deepEqual(read('BP/recipes/hero_forge.json')['minecraft:recipe_shaped'].pattern, ['EDE', 'IAI', 'OOO']);
});

const fakeUrl = pathToFileURL(resolve(import.meta.dirname, 'helpers/fake-minecraft.js')).href;
register(`data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, n) { if (s.startsWith('@minecraft/')) return { url: ${JSON.stringify(fakeUrl)}, shortCircuit: true }; return n(s, c); }`)}`);
const mc = await import(fakeUrl);
const S = await import(pathToFileURL(join(ROOT, 'BP/scripts/main.js')).href);
const { world, system, Dimension, Player, ItemStack, forms } = mc;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test('in play: two Thor chestplates forged at the Hero Forge into one at level 2 (for experience); a full Thor suit at level 2 gains Regeneration, but one level 1 piece holds it back', async () => {
  world.players.length = 0; const dim = new Dimension('minecraft:overworld', 'minecraft:air'); world.dims.set(dim.id, dim); const p = new Player(dim, { x: 0, y: 64, z: 0 }); p.addLevels(30);
  for (const i of [0, 1, 2, 3, 4, 5, 6, 7]) p.inv[i] = new ItemStack(gear('uru', ARMOR[i % 4]));
  dim.setBlock(2, 64, 0, HERO_FORGE); const ev = { player: p, block: dim.getBlock({ x: 2, y: 64, z: 0 }), isFirstEvent: true, cancel: false };
  world.beforeEvents.playerInteractWithBlock.fire(ev); assert.equal(ev.cancel, true); system.tick(1); await wait(5);
  const menu = forms.at(-1); assert.equal(menu.t, 'Hero Forge'); assert.equal(menu.buttons.length, 4, 'four pairs'); assert.match(menu.buttons[1], /Uru Chestplate  §6★1 → ★2/); assert.equal(menu.layout, 'cards'); assert.equal(menu.icons[1], 'textures/items/uru_chestplate');
  menu.answer = 1; await wait(10);
  assert.equal(p.inv[5], undefined, 'the second used up'); assert.equal(S.itemLevel(p.inv[1]), 2); assert.match(p.inv[1].getLore()[0], /★ Level 2/); assert.equal(p.level, 24);
  // Every piece forged to 2, worn: Regeneration; one swapped for a level 1: not.
  for (const piece of [0, 2, 3]) S.forge(p, { typeId: gear('uru', ARMOR[piece]), level: 1, slots: [piece, piece + 4] });
  const slots = { helmet: 'Head', chestplate: 'Chest', leggings: 'Legs', boots: 'Feet' };
  ARMOR.forEach((piece, i) => { p.gear[slots[piece]] = p.inv[i]; }); system.tick(40);
  assert.equal(p.effects.get('regeneration')?.amplifier, 0, 'a level 2 suit regenerates'); assert.equal(p.effects.get('strength')?.amplifier, 1);
  p.effects.clear(); p.gear.Feet = new ItemStack(gear('uru', 'boots')); system.tick(40); assert.equal(p.effects.get('regeneration'), undefined, 'held back to level 1'); assert.ok(p.effects.get('strength'));
  assert.equal(S.forge(p, { typeId: gear('uru', 'helmet'), level: 2, slots: [0, 9] }), false, 'not without a second');
  void NS;
});
