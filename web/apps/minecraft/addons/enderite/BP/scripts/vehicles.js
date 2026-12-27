// Superheroes 3.4.0: vehicles. Ghost Rider's Hellcycle (fast on the ground, steps up blocks, jumps, leaves a trail of
// fire that burns what it runs down) and the Quinjet (flies where the pilot looks; jump to climb; four seats). Each is
// set down from its item, ridden by using it, and picked up by sneaking and hitting it. Both driven here each tick.
import { world, system, ItemStack } from '@minecraft/server';
import { HELLCYCLE, QUINJET, HELLCYCLE_ENTITY, QUINJET_ENTITY, NS } from './data.js';
import { VEHICLE_SPEED, easeSpeed, PASSABLE, rideStep, levelScale } from './logic.js';

const K = (s) => `${NS}:${s}`;
const say = (p, t) => { try { p.onScreenDisplay.setActionBar(t); } catch { /* gone */ } };
const KINDS = { [HELLCYCLE_ENTITY]: { item: HELLCYCLE, name: 'Hellcycle', top: VEHICLE_SPEED.bike }, [QUINJET_ENTITY]: { item: QUINJET, name: 'Quinjet', top: VEHICLE_SPEED.jet } };
const ITEM_TO = { [HELLCYCLE]: HELLCYCLE_ENTITY, [QUINJET]: QUINJET_ENTITY };
const motion = new Map(); // vehicle id → { speed, vy, rider }
const jumping = new Map(); // player id → jump held
const solidIn = (dim) => (x, y, z) => { try { const b = dim.getBlock({ x, y, z }); return !!b && !b.isLiquid && !PASSABLE.test(b.typeId); } catch { return true; } };
const ridersOf = (v) => { try { return v.getComponent('minecraft:rideable')?.getRiders() ?? []; } catch { return []; } };
const levelOf = (v) => { try { return Number(v.getDynamicProperty(K('level')) ?? 1) || 1; } catch { return 1; } };

// Setting one down: the item used on a block.
world.beforeEvents.playerInteractWithBlock.subscribe((ev) => {
  const type = ITEM_TO[ev.itemStack?.typeId]; if (!type || !ev.isFirstEvent) return;
  ev.cancel = true; const p = ev.player; const it = ev.itemStack; const at = { x: ev.block.location.x + 0.5, y: ev.block.location.y + 1, z: ev.block.location.z + 0.5 }; const dim = ev.block.dimension;
  let lv = 1; try { lv = Number(it.getDynamicProperty(K('level')) ?? 1) || 1; } catch { /* plain */ }
  system.run(() => {
    let v; try { v = dim.spawnEntity(type, at); } catch { say(p, '§cNo room here'); return; }
    try { v.setDynamicProperty(K('level'), lv); v.setDynamicProperty(K('owner'), p.name); v.nameTag = `${p.name}'s ${KINDS[type].name}`; } catch { /* left */ }
    try { const eq = p.getComponent('minecraft:equippable'); const h = eq.getEquipment('Mainhand'); if (h?.typeId === it.typeId) eq.setEquipment('Mainhand', undefined); } catch { /* left */ }
    say(p, `§6${KINDS[type].name} set down: use it to ride, sneak and hit it to pick it up`);
  });
});
// Riding: use it. Picking up: sneak and hit it.
world.beforeEvents.playerInteractWithEntity.subscribe((ev) => {
  if (!KINDS[ev.target?.typeId]) return; ev.cancel = true; const p = ev.player; const v = ev.target;
  system.run(() => { try { v.getComponent('minecraft:rideable')?.addRider(p); } catch { /* full */ } });
});
world.afterEvents.entityHitEntity.subscribe(({ damagingEntity: p, hitEntity: v }) => {
  const k = KINDS[v?.typeId]; if (!k || p?.typeId !== 'minecraft:player' || !p.isSneaking || ridersOf(v).length) return;
  const it = new ItemStack(k.item); const lv = levelOf(v); if (lv > 1) { try { it.setDynamicProperty(K('level'), lv); it.setLore([`§6★ Level ${lv}`]); } catch { /* plain */ } }
  try { v.remove(); } catch { return; } motion.delete(v.id);
  const left = p.getComponent('minecraft:inventory')?.container?.addItem(it); if (left) p.dimension.spawnItem(left, p.location);
  say(p, `§7${k.name} picked up`);
});
world.afterEvents.playerButtonInput.subscribe(({ player: p, button, newButtonState }) => { if (button === 'Jump') jumping.set(p.id, newButtonState === 'Pressed'); });

/** Every vehicle in loaded places, found every few seconds. */
let known = [];
function findVehicles() {
  const out = [];
  for (const d of ['overworld', 'nether', 'the_end']) { let dim; try { dim = world.getDimension(d); } catch { continue; } for (const t of Object.keys(KINDS)) { try { out.push(...dim.getEntities({ type: t })); } catch { /* none */ } } }
  // (Added to those already known, never replacing them: a vehicle a scan misses keeps going; removed ones drop out.)
  const ok = (v) => { try { return !v.removed && (v.isValid ?? true); } catch { return false; } };
  const byId = new Map([...known, ...out].filter(ok).map((v) => [v.id, v])); known = [...byId.values()];
}
system.runInterval(findVehicles, 60);
export const trackVehicle = (v) => { if (!known.includes(v)) known.push(v); };
world.afterEvents.entitySpawn.subscribe(({ entity: e }) => { if (KINDS[e?.typeId]) trackVehicle(e); });

/** One tick of driving: each ridden vehicle moved for its driver (the first seat). */
export function drive() {
  for (const v of known) {
    let valid = true; try { valid = v.isValid ?? true; } catch { valid = false; } if (!valid || v.removed) continue;
    const k = KINDS[v.typeId]; const m = motion.get(v.id) ?? { speed: 0, vy: 0, rider: null }; const riders = ridersOf(v); const p = riders[0];
    if (!p) {
      // (Left: a pilot dropped from the Quinjet floats down.)
      if (m.rider) { const was = world.getAllPlayers().find((q) => q.id === m.rider); if (was && v.typeId === QUINJET_ENTITY) { try { was.addEffect('slow_falling', 200, { showParticles: false }); } catch { /* gone */ } } }
      m.rider = null; m.speed = 0; motion.set(v.id, m); continue;
    }
    m.rider = p.id;
    let mv = { x: 0, y: 0 }; try { mv = p.inputInfo.getMovementVector(); } catch { /* none */ }
    const top = k.top * levelScale(levelOf(v)); m.speed = easeSpeed(m.speed, mv.y, top);
    const look = p.getViewDirection(); const flat = Math.hypot(look.x, look.z) || 1; const yaw = (Math.atan2(-look.x, look.z) * 180) / Math.PI;
    const dim = v.dimension; const solid = solidIn(dim); const at = v.location; let next;
    if (v.typeId === HELLCYCLE_ENTITY) {
      next = rideStep(at, { x: look.x / flat, z: look.z / flat }, m.speed, m.vy, solid, jumping.get(p.id)); m.vy = next.vy; if (next.blocked) m.speed *= 0.3;
      try { p.addEffect('fire_resistance', 60, { showParticles: false }); } catch { /* left */ }
      if (Math.abs(m.speed) > 0.2) {
        try { dim.spawnParticle('minecraft:basic_flame_particle', { x: at.x - (look.x / flat) * 1.2, y: at.y + 0.3, z: at.z - (look.z / flat) * 1.2 }); } catch { /* unloaded */ }
        let near = []; try { near = dim.getEntities({ location: at, maxDistance: 1.6, excludeTypes: ['minecraft:item', 'minecraft:xp_orb', HELLCYCLE_ENTITY] }); } catch { near = []; }
        for (const e of near) if (!riders.includes(e) && e.id !== v.id) { try { e.setOnFire(4, true); e.applyDamage(3, { cause: 'entityAttack', damagingEntity: p }); } catch { /* gone */ } }
      }
    } else {
      const climb = jumping.get(p.id) ? 0.35 : 0;
      const want = { x: at.x + look.x * m.speed, y: at.y + look.y * m.speed + climb, z: at.z + look.z * m.speed };
      const hit = solid(Math.floor(want.x), Math.floor(want.y), Math.floor(want.z)) || solid(Math.floor(want.x), Math.floor(want.y + 1), Math.floor(want.z));
      next = hit ? { x: at.x, y: at.y + (solid(Math.floor(at.x), Math.floor(at.y + climb + 1), Math.floor(at.z)) ? 0 : climb), z: at.z } : want; if (hit) m.speed = 0;
      if (Math.abs(m.speed) > 0.3) { try { dim.spawnParticle('minecraft:blue_flame_particle', { x: at.x - look.x * 2.5, y: at.y + 0.6, z: at.z - look.z * 2.5 }); } catch { /* unloaded */ } }
    }
    motion.set(v.id, m);
    try { v.teleport({ x: next.x, y: next.y, z: next.z }, { rotation: { x: 0, y: yaw } }); } catch { /* unloaded */ }
    if (system.currentTick % 20 === 0) say(p, `§6${k.name} §7${Math.round(Math.abs(m.speed) * 20 * 3.6)} km/h${v.typeId === QUINJET_ENTITY ? ` · ${Math.round(next.y)} m up · jump: climb · sneak: get out` : ' · jump: hop · sneak: get off'}`);
  }
}
system.runInterval(drive, 1);
