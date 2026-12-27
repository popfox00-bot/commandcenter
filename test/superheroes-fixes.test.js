// Superheroes 3.5.1: suit effects that last (never flashing near their end) and go when the suit comes off;
// Spider-Man over the top of a wall.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join, resolve } from 'node:path';
import { register } from 'node:module';
import { pathToFileURL } from 'node:url';
import { ARMOR, gear } from '../web/apps/minecraft/addons/enderite/BP/scripts/data.js';

const ROOT = resolve(import.meta.dirname, '../web/apps/minecraft/addons/enderite');
const fakeUrl = pathToFileURL(resolve(import.meta.dirname, 'helpers/fake-minecraft.js')).href;
register(`data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, n) { if (s.startsWith('@minecraft/')) return { url: ${JSON.stringify(fakeUrl)}, shortCircuit: true }; return n(s, c); }`)}`);
const mc = await import(fakeUrl);
await import(pathToFileURL(join(ROOT, 'BP/scripts/main.js')).href);
const { world, system, Dimension, Player, ItemStack } = mc;
const SLOT = { helmet: 'Head', chestplate: 'Chest', leggings: 'Legs', boots: 'Feet' };

test('a suit\'s effects last 30 seconds and are topped up long before they run low (night vision never in its flickering last 10 s); off with the suit, its effects go (a potion\'s stay)', () => {
  world.players.length = 0; const dim = new Dimension('minecraft:overworld', 'minecraft:air'); world.dims.set(dim.id, dim); const p = new Player(dim, { x: 0, y: 64, z: 0 });
  for (const piece of ARMOR) p.gear[SLOT[piece]] = new ItemStack(gear('vibranium', piece)); system.tick(10);
  assert.equal(p.effects.get('night_vision').duration, 600); assert.equal(p.effects.get('speed').duration, 600);
  // (Time passes: each is topped up before 15 seconds are left, so never below 10.)
  let low = 600; for (let i = 0; i < 120; i++) { for (const e of p.effects.values()) e.duration -= 10; system.tick(10); low = Math.min(low, ...[...p.effects.values()].map((e) => e.duration)); }
  assert.ok(low >= 200, `never near their end (${low})`);
  p.addEffect('fire_resistance', 3000, { amplifier: 0 }); // (a potion)
  for (const piece of ARMOR) delete p.gear[SLOT[piece]]; system.tick(10);
  assert.equal(p.effects.get('speed'), undefined, 'off with the suit'); assert.equal(p.effects.get('night_vision'), undefined); assert.ok(p.effects.get('fire_resistance'), 'the potion stays');
});

test('Spider-Man climbs the wall in front (the push up checked at feet and head), and over its top edge (a push up and on)', () => {
  world.players.length = 0; const dim = new Dimension('minecraft:overworld', 'minecraft:air'); world.dims.set(dim.id, dim); const p = new Player(dim, { x: 0.5, y: 64, z: 0.5 });
  for (const piece of ARMOR) p.gear[SLOT[piece]] = new ItemStack(gear('spider', piece)); system.tick(10);
  for (let y = 64; y <= 67; y++) dim.setBlock(0, y, -1, 'minecraft:stone'); p.view = { x: 0, y: 0, z: -1 }; p.move = { x: 0, y: 1 }; p.isOnGround = false;
  p.location = { x: 0.5, y: 66.2, z: 0.5 }; p.knock.length = 0; system.tick(2); assert.ok(p.knock.at(-1)?.y >= 0.3, 'climbing');
  p.location = { x: 0.5, y: 67.7, z: 0.5 }; p.knock.length = 0; system.tick(2); const k = p.knock.at(-1); assert.ok(k && k.y > 0 && k.z < 0, `the last block: up and over (${JSON.stringify(k)})`);
});
