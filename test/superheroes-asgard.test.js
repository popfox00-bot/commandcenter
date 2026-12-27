// Superheroes 3.5.0: the Bifrost (a level-5 Mjölnir), Loki's level-5 Scepter stepping to any spot in sight, and
// Asgard: a floating island built around whoever arrives, with Odin's hall, the rainbow bridge and traders.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { register } from 'node:module';
import { pathToFileURL } from 'node:url';
import { ASGARD, ODIN, ASGARDIAN, ODIN_TRADES, ASGARD_TRADES, MJOLNIR, LOKI_SCEPTER, ARMOR, gear } from '../web/apps/minecraft/addons/enderite/BP/scripts/data.js';
import { asgardColumn, asgardRock, RAINBOW, inAsgard } from '../web/apps/minecraft/addons/enderite/BP/scripts/logic.js';

const ROOT = resolve(import.meta.dirname, '../web/apps/minecraft/addons/enderite');
const read = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));

test('Asgard\'s shape: about 250 across, grass on top and a hanging underside (deepest in the middle, above where falling sends you home), the plaza in the middle, the rainbow bridge running out past the edge; gold and quartz in its rock; Odin and the Asgardians stand still and look at you', () => {
  let n = 0; let low = 999; let wide = 0;
  for (let x = -130; x <= 130; x += 2) for (let z = -130; z <= 130; z += 2) { const c = asgardColumn(x, z, ASGARD); if (c?.top != null) { n++; low = Math.min(low, c.bottom); wide = Math.max(wide, Math.abs(x)); } }
  assert.ok(n * 4 > 30000, `big (${n * 4} columns)`); assert.ok(wide >= 100 && wide <= 125, `about 250 across (${wide * 2})`); assert.ok(low > ASGARD.fallY, 'its bottom above the fall line');
  const mid = asgardColumn(0, 0, ASGARD); const edge = asgardColumn(90, 0, ASGARD); assert.ok(mid.top - mid.bottom > edge.top - edge.bottom, 'deepest in the middle'); assert.equal(mid.plaza, true);
  assert.equal(asgardColumn(0, ASGARD.radius + 20, ASGARD).bridge, true, 'the bridge reaches past the edge'); assert.equal(RAINBOW.length, 7);
  const rock = new Set(); for (let i = 0; i < 4000; i++) rock.add(asgardRock(i % 50, 170 + (i % 13), Math.floor(i / 50))); assert.ok(rock.has('minecraft:gold_ore') && rock.has('minecraft:quartz_ore') && rock.has('minecraft:raw_gold_block'));
  assert.equal(inAsgard({ x: ASGARD.x + 50, z: ASGARD.z }, 'minecraft:overworld', ASGARD), true); assert.equal(inAsgard({ x: 0, z: 0 }, 'minecraft:overworld', ASGARD), false);
  for (const n2 of ['odin', 'asgardian']) { const c = read(`BP/entities/${n2}.json`)['minecraft:entity'].components; assert.deepEqual(c['minecraft:movement'], { value: 0 }); assert.ok(c['minecraft:behavior.look_at_player']); }
});

const fakeUrl = pathToFileURL(resolve(import.meta.dirname, 'helpers/fake-minecraft.js')).href;
register(`data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, n) { if (s.startsWith('@minecraft/')) return { url: ${JSON.stringify(fakeUrl)}, shortCircuit: true }; return n(s, c); }`)}`);
const mc = await import(fakeUrl);
const S = await import(pathToFileURL(join(ROOT, 'BP/scripts/main.js')).href);
const A = await import(pathToFileURL(join(ROOT, 'BP/scripts/asgard.js')).href);
const { world, system, Dimension, Player, ItemStack, forms } = mc;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const SLOT = { helmet: 'Head', chestplate: 'Chest', leggings: 'Legs', boots: 'Feet' };

test('in play: a level-5 Mjölnir (in Thor\'s suit), sneak-used, opens the Bifrost (a lower one says so); to Asgard and the island builds round you, Odin\'s hall and Odin in it; trades with Odin (for experience) and an Asgardian; falling off sends you home; the map and coordinates; Loki\'s level-5 Scepter steps to where you look', async () => {
  world.players.length = 0; world.props.clear(); const dim = new Dimension('minecraft:overworld', 'minecraft:air'); world.dims.set(dim.id, dim);
  for (let x = -5; x <= 5; x++) for (let z = -5; z <= 5; z++) dim.setBlock(x, 63, z, 'minecraft:grass_block');
  const p = new Player(dim, { x: 0, y: 64, z: 0 }); for (const piece of ARMOR) p.gear[SLOT[piece]] = new ItemStack(gear('uru', piece));
  const hammer = new ItemStack(MJOLNIR); p.hand = hammer; p.isSneaking = true;
  world.afterEvents.itemUse.fire({ source: p, itemStack: hammer }); assert.match(p.bar.at(-1), /only a level 5 Mjölnir/);
  S.setItemLevel(hammer, 5); world.afterEvents.itemUse.fire({ source: p, itemStack: hammer }); await wait(5);
  const menu = forms.at(-1); assert.equal(menu.t, 'Bifrost'); assert.match(menu.buttons[0], /Asgard/); assert.ok(menu.buttons.some((b) => /World spawn/.test(b)));
  menu.answer = 0; await wait(10); p.isSneaking = false;
  assert.deepEqual([p.location.x, p.location.z], [ASGARD.x + 0.5, ASGARD.z + 24.5], 'on the rainbow bridge'); assert.ok(p.effects.get('slow_falling'));
  // Building round the player: the chunks near them, then Odin's hall once its chunks are done.
  for (let i = 0; i < 300; i++) system.tick(3);
  assert.equal(dim.typeAt(ASGARD.x + 30, asgardColumn(30, 0, ASGARD).top, ASGARD.z), 'minecraft:gold_block', 'the gold road');
  assert.equal(dim.typeAt(ASGARD.x + 20, asgardColumn(20, 20, ASGARD).top, ASGARD.z + 20), 'minecraft:grass_block');
  assert.ok(RAINBOW.includes(dim.typeAt(ASGARD.x, ASGARD.top + 1, ASGARD.z + 40)), 'the rainbow bridge');
  const odin = world.players.find((e) => e.typeId === ODIN); assert.ok(odin, 'Odin on his throne'); assert.match(odin.nameTag, /Odin/); assert.ok(world.players.filter((e) => e.typeId === ASGARDIAN).length >= 2);
  // Trading: 5 gold blocks to Odin for experience; 8 gold ingots to an Asgardian for a diamond.
  p.inv[0] = new ItemStack('minecraft:gold_block', 6); const xp = p.getTotalXp(); assert.equal(A.odinTrade(p, 0), true); assert.equal(p.inv[0].amount, 1); assert.equal(p.getTotalXp() - xp, ODIN_TRADES[0][3]);
  assert.equal(A.odinTrade(p, 0), false, 'not enough left');
  p.inv[1] = new ItemStack('minecraft:gold_ingot', 8); assert.equal(A.asgardTrade(p, 0), true); assert.equal(p.inv[1], undefined); assert.ok(p.bag.some((i) => i.typeId === ASGARD_TRADES[0][2]));
  const ev = { player: p, target: odin, cancel: false }; world.beforeEvents.playerInteractWithEntity.fire(ev); assert.equal(ev.cancel, true); system.tick(1); await wait(5); assert.match(forms.at(-1).t, /Odin/); forms.at(-1).answer = null; await wait(10);
  // Off the edge: home again, where the Bifrost was taken from.
  p.location = { x: ASGARD.x + 150, y: ASGARD.fallY - 5, z: ASGARD.z }; system.tick(10); assert.deepEqual([Math.floor(p.location.x), Math.floor(p.location.z)], [0, 0], 'back where you left');
  // The map round you, and coordinates.
  const rows = A.mapRows(dim, { x: 0, z: 0 }, p.location, 5, 5, 4); assert.equal(rows.length, 5); assert.ok(rows.join('').includes('§a█'), 'grass on the map'); assert.ok(rows.join('').includes('░'), 'unloaded shown as such');
  // Loki's Scepter at level 5, sneaking: to the block looked at.
  const sc = new ItemStack(LOKI_SCEPTER); S.setItemLevel(sc, 5); dim.setBlock(40, 70, 3, 'minecraft:stone'); p.lookAt = { x: 40, y: 70, z: 3 }; p.isSneaking = true;
  world.afterEvents.itemUse.fire({ source: p, itemStack: sc }); assert.deepEqual(p.location, { x: 40.5, y: 71, z: 3.5 }); p.isSneaking = false;
});
