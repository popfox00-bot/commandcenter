// Superheroes 3.4.0: vehicles. The Hellcycle (fast on the ground, up steps, a trail of fire) and the Quinjet (flies
// where the pilot looks, jump to climb, four seats), set down from their items, ridden, picked back up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { register } from 'node:module';
import { pathToFileURL } from 'node:url';
import { HELLCYCLE, QUINJET, HELLCYCLE_ENTITY, QUINJET_ENTITY, suitDrop, levelled } from '../web/apps/minecraft/addons/enderite/BP/scripts/data.js';
import { rideStep, easeSpeed } from '../web/apps/minecraft/addons/enderite/BP/scripts/logic.js';

const ROOT = resolve(import.meta.dirname, '../web/apps/minecraft/addons/enderite');
const read = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));

test('the rules and files: speed eased toward what\'s asked; the bike up a step and down off an edge, stopped by a wall; both rideable (one seat, four), from recipes, Ghost Rider leaves his bike, both levelled', () => {
  let v = 0; for (let i = 0; i < 40; i++) v = easeSpeed(v, 1, 0.7); assert.ok(v > 0.69); for (let i = 0; i < 40; i++) v = easeSpeed(v, 0, 0.7); assert.ok(v < 0.01);
  const floor = (x, y) => y < 64; const step = (x, y) => y < 64 || (x === 2 && y === 64); const wall = (x, y) => y < 64 || (x === 1 && y < 67);
  assert.deepEqual(rideStep({ x: 1.5, y: 64, z: 0.5 }, { x: 1, z: 0 }, 0.7, 0, step).y, 65, 'up the step');
  assert.equal(rideStep({ x: 0.5, y: 64, z: 0.5 }, { x: 1, z: 0 }, 0.7, 0, wall).blocked, true);
  assert.ok(rideStep({ x: 0.5, y: 64, z: 0.5 }, { x: 1, z: 0 }, 0.7, 0, floor, true).vy > 0, 'a hop');
  assert.equal(read('BP/entities/hellcycle_vehicle.json')['minecraft:entity'].components['minecraft:rideable'].seat_count, 1);
  assert.equal(read('BP/entities/quinjet_vehicle.json')['minecraft:entity'].components['minecraft:rideable'].seat_count, 4);
  for (const r of ['hellcycle', 'quinjet']) assert.ok(read(`BP/recipes/${r}.json`)['minecraft:recipe_shaped']);
  assert.ok(suitDrop('hellfire').items.includes(HELLCYCLE)); assert.ok(levelled(HELLCYCLE) && levelled(QUINJET));
  assert.match(readFileSync(join(ROOT, 'RP/texts/en_US.lang'), 'utf8'), /entity\.superhero:quinjet_vehicle\.name=Quinjet/);
});

const fakeUrl = pathToFileURL(resolve(import.meta.dirname, 'helpers/fake-minecraft.js')).href;
register(`data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, n) { if (s.startsWith('@minecraft/')) return { url: ${JSON.stringify(fakeUrl)}, shortCircuit: true }; return n(s, c); }`)}`);
const mc = await import(fakeUrl);
await import(pathToFileURL(join(ROOT, 'BP/scripts/main.js')).href);
const V = await import(pathToFileURL(join(ROOT, 'BP/scripts/vehicles.js')).href);
const { world, system, Dimension, Player, ItemStack } = mc;

test('in play: the Hellcycle set down from its item, ridden forward over the ground (up a step), burning a mob in its path; picked up again, its level kept; the Quinjet flies where the pilot looks and climbs on jump', () => {
  world.players.length = 0; const dim = new Dimension('minecraft:overworld', 'minecraft:air'); world.dims.set(dim.id, dim);
  for (let x = -5; x <= 60; x++) for (let z = -3; z <= 3; z++) dim.setBlock(x, 63, z, 'minecraft:grass_block'); dim.setBlock(8, 64, 0, 'minecraft:stone');
  const p = new Player(dim, { x: 0, y: 64, z: 3 }); const it = new ItemStack(HELLCYCLE); it.setDynamicProperty('superhero:level', 2); p.hand = it;
  const ev = { player: p, block: dim.getBlock({ x: 0, y: 63, z: 0 }), itemStack: it, isFirstEvent: true, cancel: false };
  world.beforeEvents.playerInteractWithBlock.fire(ev); assert.equal(ev.cancel, true); system.tick(1);
  const bike = world.players.find((e) => e.typeId === HELLCYCLE_ENTITY); assert.ok(bike); assert.deepEqual(bike.location, { x: 0.5, y: 64, z: 0.5 }); assert.equal(p.hand, undefined, 'the item used');
  V.trackVehicle(bike);
  const ride = { player: p, target: bike, cancel: false }; world.beforeEvents.playerInteractWithEntity.fire(ride); system.tick(1); assert.deepEqual(bike.rideable.getRiders(), [p]);
  const mob = new Player(dim, { x: 4.5, y: 64, z: 0.5 }); mob.typeId = 'minecraft:zombie';
  p.view = { x: 1, y: 0, z: 0 }; p.move = { x: 0, y: 1 };
  for (let i = 0; i < 30; i++) { system.tick(1); if (Math.abs(bike.location.x - mob.location.x) < 1.2) mob.location = { ...bike.location }; }
  assert.ok(bike.location.x > 12, `on along the ground (${bike.location.x})`); assert.ok(mob.damage > 0, 'the mob in its path hurt (and set alight)'); assert.ok(p.effects.get('fire_resistance'));
  // Off and picked up: its level comes back on the item.
  bike.rideable.riders.length = 0; p.isSneaking = true; world.afterEvents.entityHitEntity.fire({ damagingEntity: p, hitEntity: bike }); p.isSneaking = false;
  assert.equal(bike.removed, true); const back = p.bag.find((i) => i.typeId === HELLCYCLE); assert.ok(back); assert.equal(back.getDynamicProperty('superhero:level'), 2);
  // The Quinjet: up and away.
  const jet = dim.spawnEntity(QUINJET_ENTITY, { x: 30.5, y: 64, z: 0.5 }); V.trackVehicle(jet); jet.rideable.addRider(p);
  p.view = { x: 0, y: 0, z: 1 }; p.move = { x: 0, y: 1 }; world.afterEvents.playerButtonInput.fire({ player: p, button: 'Jump', newButtonState: 'Pressed' });
  for (let i = 0; i < 20; i++) system.tick(1);
  assert.ok(jet.location.y > 70, `climbing (${jet.location.y})`); assert.ok(jet.location.z > 5, `forward (${jet.location.z})`);
  world.afterEvents.playerButtonInput.fire({ player: p, button: 'Jump', newButtonState: 'Released' }); p.move = { x: 0, y: 0 }; const y = jet.location.y; for (let i = 0; i < 40; i++) system.tick(1);
  assert.ok(Math.abs(jet.location.y - y) < 0.01, 'hovers'); jet.rideable.riders.length = 0; system.tick(1); assert.ok(p.effects.get('slow_falling'), 'out of it: floats down');
});
