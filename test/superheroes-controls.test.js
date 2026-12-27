// Superheroes 3.6.0: every hero's controls (Use, Attack, Sneak + Use, Sneak + Attack) with their thing in hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { register } from 'node:module';
import { pathToFileURL } from 'node:url';
import { POWER_ITEMS, HERO_HAND, HEROES, ARMOR, gear, suitDrop, GAMMA_TROUSERS } from '../web/apps/minecraft/addons/enderite/BP/scripts/data.js';

const ROOT = resolve(import.meta.dirname, '../web/apps/minecraft/addons/enderite');
const read = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));
const fakeUrl = pathToFileURL(resolve(import.meta.dirname, 'helpers/fake-minecraft.js')).href;
register(`data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, n) { if (s.startsWith('@minecraft/')) return { url: ${JSON.stringify(fakeUrl)}, shortCircuit: true }; return n(s, c); }`)}`);
const mc = await import(fakeUrl);
await import(pathToFileURL(join(ROOT, 'BP/scripts/main.js')).href);
const P = await import(pathToFileURL(join(ROOT, 'BP/scripts/powers.js')).href);
const { world, system, Dimension, Player, ItemStack, forms } = mc;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const SLOT = { helmet: 'Head', chestplate: 'Chest', leggings: 'Legs', boots: 'Feet' };
const fresh = () => { world.players.length = 0; const d = new Dimension('minecraft:overworld', 'minecraft:air'); world.dims.set(d.id, d); return d; };
const suit = (p, h) => { for (const piece of ARMOR) p.gear[SLOT[piece]] = new ItemStack(gear(h, piece)); system.tick(10); };
const mob = (d, at) => { const m = new Player(d, at); m.typeId = 'minecraft:zombie'; return m; };
const swing = (p) => world.afterEvents.playerSwingStart.fire({ player: p, heldItemStack: p.hand });
const use = (p) => world.afterEvents.itemUse.fire({ source: p, itemStack: p.hand });

test('every hero (and villain) has their own controls: an Attack for each, each with a thing in hand (or bare hands); the new things are items with recipes, left by their bosses', () => {
  assert.equal(Object.keys(P.CONTROLS).length, 17); for (const h of Object.keys(P.CONTROLS)) { assert.ok(P.CONTROLS[h].attack, `${HEROES[h]}: Attack`); assert.ok(h in HERO_HAND, h); }
  const names = Object.values(P.CONTROLS).flatMap((c) => Object.values(c).map((x) => x[0])); assert.equal(new Set(names).size, names.length, 'each power its own name');
  for (const [h, [it]] of Object.entries(POWER_ITEMS)) { assert.ok(read(`BP/recipes/${it.split(':')[1]}.json`)['minecraft:recipe_shapeless']); assert.ok(suitDrop(h).items.includes(it), h); }
  assert.equal(P.controlsText().length, 17);
});

test('in play: Iron Man\'s Repulsor Gauntlet (Use: a beam; Sneak + Use: J.A.R.V.I.S.\'s menu, the Unibeam), Wolverine\'s claws (Attack slashes; Sneak + Use: rage), nothing without the suit or with the wrong thing; the Hulk\'s bare-handed Thunderclap on a block', async () => {
  let d = fresh(); const tony = new Player(d, { x: 0, y: 64, z: 0 }); tony.view = { x: 0, y: 0, z: -1 }; suit(tony, 'hyperforged'); tony.hand = new ItemStack(POWER_ITEMS.hyperforged[0]);
  const foe = mob(d, { x: 0, y: 64, z: -6 }); use(tony); assert.equal(foe.damage, 9, 'Repulsor');
  tony.isSneaking = true; use(tony); await wait(5); const m = forms.at(-1); assert.equal(m.t, 'J.A.R.V.I.S.'); assert.match(m.buttons[0], /Unibeam/); m.answer = 0; await wait(10); tony.isSneaking = false;
  assert.equal(foe.damage, 9 + 20, 'the Unibeam');
  d = fresh(); const logan = new Player(d, { x: 0, y: 64, z: 0 }); logan.view = { x: 0, y: 0, z: -1 }; logan.hand = new ItemStack(POWER_ITEMS.adamantium[0]); const f2 = mob(d, { x: 0, y: 64, z: -2 });
  swing(logan); assert.equal(f2.damage, undefined, 'no suit: just the claws\' own hit');
  suit(logan, 'adamantium'); swing(logan); assert.equal(f2.damage, 5, 'Slash'); swing(logan); assert.equal(f2.damage, 5, 'recharging');
  logan.hand = new ItemStack(POWER_ITEMS.spider[0]); system.tick(20); swing(logan); assert.equal(f2.damage, 5, 'someone else\'s thing: nothing');
  logan.hand = new ItemStack(POWER_ITEMS.adamantium[0]); logan.isSneaking = true; use(logan); await wait(5); forms.at(-1).answer = 0; await wait(10); logan.isSneaking = false;
  assert.equal(logan.effects.get('strength')?.amplifier, 2, 'Berserker Rage');
  d = fresh(); const bruce = new Player(d, { x: 0, y: 64, z: 0 }); bruce.gear.Legs = new ItemStack(GAMMA_TROUSERS); system.tick(10); const a = mob(d, { x: 3, y: 64, z: 0 });
  const ev = { player: bruce, block: d.getBlock({ x: 0, y: 63, z: -1 }), itemStack: undefined, isFirstEvent: true, cancel: false };
  world.beforeEvents.playerInteractWithBlock.fire(ev); assert.equal(ev.cancel, true); system.tick(1); assert.ok(a.damage >= 5, 'Thunderclap'); assert.match(bruce.bar.at(-1), /Thunderclap/);
});
