// Machines: the reckoning (plain values in and out, so it's tested in Node).
import { NEVER, NEVER_LIKE, COST, CHEAP, MUSIC_DISC, HEADS, SPAWN_EGG, SMITHING_TEMPLATE } from './data.js';

/**
 * Whether an item can be printed: not on the never list, not armor or gear (by kind, or by having durability), not
 * enchanted. → null if it can, else why not.
 */
export function cantPrint(typeId, { durability = false, enchanted = false } = {}) {
  if (!typeId) return 'Nothing to print';
  if (NEVER.includes(typeId)) return 'That can\'t be printed';
  if (durability || NEVER_LIKE.some((r) => r.test(typeId))) return 'Armor, tools, weapons and gear can\'t be printed';
  if (enchanted) return 'Enchanted things can\'t be printed';
  return null;
}
/** Filament one copy takes. */
export function filamentFor(typeId) {
  if (typeId in COST) return COST[typeId];
  if (/music_disc/.test(typeId)) return MUSIC_DISC;
  if (/_spawn_egg$/.test(typeId)) return SPAWN_EGG;
  if (/_smithing_template$/.test(typeId)) return SMITHING_TEMPLATE;
  if (/_(head|skull)$/.test(typeId)) return HEADS;
  if (/_ore$/.test(typeId)) return 6;
  if (CHEAP.some((r) => r.test(typeId))) return 1;
  return 2;
}
/** How many copies fit: by the filament there, and how many were asked for. */
export const copiesFor = (filament, each, wanted) => Math.max(0, Math.min(wanted, Math.floor(filament / each)));
/** Whether a printer at `at` has a generator against one of its six faces. */
export function powered(at, typeAt, generator) {
  return [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].some(([dx, dy, dz]) => typeAt(at.x + dx, at.y + dy, at.z + dz) === generator);
}

// ---------- 1.1.0: power ----------
import { FUEL, FUEL_LIKE, SMELT, SMELT_LIKE, DIG_DROP, DIG_SKIP, CABLE_REACH, MOB_XP, MOB_XP_HOSTILE, MOB_XP_ANIMAL, HOSTILE } from './data.js';
export const SIDES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const nb = (l) => SIDES.map(([dx, dy, dz]) => ({ x: l.x + dx, y: l.y + dy, z: l.z + dz }));
/** Power a fuel gives (0: not a fuel). */
export function fuelOf(typeId) {
  if (typeId in FUEL) return FUEL[typeId];
  for (const [r, v] of FUEL_LIKE) if (r.test(typeId)) return v;
  return 0;
}
/** What an item smelts into (undefined: nothing). */
export function smeltOf(typeId) { if (typeId in SMELT) return SMELT[typeId]; for (const [r, v] of SMELT_LIKE) if (r.test(typeId)) return v; return undefined; }
/** What the Quarry gets from a block: [item, count], or null to leave it. */
export function digOf(typeId) {
  if (!typeId || DIG_SKIP.some((r) => r.test(typeId))) return null;
  return DIG_DROP[typeId] ?? [typeId, 1];
}
/** Experience kept for a mob. */
export const xpOf = (typeId) => MOB_XP[typeId] ?? (HOSTILE.includes(typeId) ? MOB_XP_HOSTILE : MOB_XP_ANIMAL);
/**
 * The generators that power a machine at `at`: those against it, and those along cables from it (up to CABLE_REACH
 * cables). → [{ x, y, z }]
 */
export function generatorsFor(at, typeAt, { generator, cable }) {
  const key = (l) => `${l.x},${l.y},${l.z}`; const seen = new Set([key(at)]); const gens = []; const queue = [at]; let cables = 0;
  while (queue.length) {
    const here = queue.shift();
    for (const n of nb(here)) {
      const k = key(n); if (seen.has(k)) continue; seen.add(k);
      const t = typeAt(n.x, n.y, n.z);
      if (t === generator) gens.push(n);
      else if (t === cable && cables < CABLE_REACH) { cables++; queue.push(n); }
    }
  }
  return gens;
}
/** The batteries a generator draws on: against it, or along Power Cables from it (up to CABLE_REACH cables). */
export function batteriesBy(gen, typeAt, battery, cable) {
  const key = (l) => `${l.x},${l.y},${l.z}`; const seen = new Set([key(gen)]); const out = []; const queue = [gen]; let cables = 0;
  while (queue.length) {
    const here = queue.shift();
    for (const n of nb(here)) {
      const k = key(n); if (seen.has(k)) continue; seen.add(k);
      const t = typeAt(n.x, n.y, n.z);
      if (t === battery) out.push(n);
      else if (cable && t === cable && cables < CABLE_REACH) { cables++; queue.push(n); }
    }
  }
  return out;
}
/** Which sides of a cable at `at` join something (a cable, generator, battery or machine): { north, south, east, west, up, down }. */
export function cableSides(at, typeAt, joins) {
  const side = (dx, dy, dz) => joins.includes(typeAt(at.x + dx, at.y + dy, at.z + dz));
  return { north: side(0, 0, -1), south: side(0, 0, 1), east: side(1, 0, 0), west: side(-1, 0, 0), up: side(0, 1, 0), down: side(0, -1, 0) };
}
/**
 * Takes `amount` from the batteries a machine can reach (charges: key → power, changed in place). → true if it could,
 * false (taking nothing) if they hold too little.
 */
export function draw(amount, batteryKeys, charges) {
  const keys = [...new Set(batteryKeys)]; const have = keys.reduce((a, k) => a + (charges[k] ?? 0), 0);
  if (have < amount) return false;
  let left = amount; for (const k of keys) { const take = Math.min(left, charges[k] ?? 0); charges[k] = (charges[k] ?? 0) - take; left -= take; if (!left) break; }
  return true;
}
/** Daylight (time of day 0–24000, where 0 is sunrise): solar panels work till dusk. */
export const daylight = (time) => { const t = ((time % 24000) + 24000) % 24000; return t < 12500 || t > 23500; };
/** A quarry's next block: its chunk dug from just under it down, row by row; → the spot, or null when done. */
export function nextDig(at, step, minY) {
  const cx = Math.floor(at.x / 16) * 16; const cz = Math.floor(at.z / 16) * 16; const perLayer = 256;
  const layer = Math.floor(step / perLayer); const y = at.y - 1 - layer; if (y < minY) return null;
  const i = step % perLayer; return { x: cx + (i % 16), y, z: cz + Math.floor(i / 16) };
}

// ---------- 1.5.0: pipes ----------
import { PIPE_RANGE, PIPE_MAX } from './data.js';
export const FACING_VEC = { up: [0, 1, 0], down: [0, -1, 0], north: [0, 0, -1], south: [0, 0, 1], east: [1, 0, 0], west: [-1, 0, 0] };
/**
 * A pipe chain from its first pipe: forward along each pipe's facing to the container at its end. Power: the pipes
 * within PIPE_RANGE steps of one touching a powered Generator carry items; past that it stops (a new Generator is
 * needed). at(x,y,z) → { kind: 'pipe', facing } | { kind: 'container' } | null; poweredAt(x,y,z) → whether a pipe
 * there touches a powered Generator. → { path, to, powered, reason }
 */
export function pipeChain(start, at, poweredAt) {
  const path = []; let cur = { ...start }; let since = Infinity; const seen = new Set();
  for (let n = 0; n < PIPE_MAX; n++) {
    const here = at(cur.x, cur.y, cur.z); if (!here || here.kind !== 'pipe') return { path, to: null, powered: false, reason: 'broken' };
    const k = `${cur.x},${cur.y},${cur.z}`; if (seen.has(k)) return { path, to: null, powered: false, reason: 'loop' }; seen.add(k);
    since = poweredAt(cur.x, cur.y, cur.z) ? 0 : since + 1;
    if (since > PIPE_RANGE) return { path, to: null, powered: false, reason: 'unpowered' };
    path.push({ ...cur });
    const [dx, dy, dz] = FACING_VEC[here.facing] ?? [0, 0, 0]; const next = { x: cur.x + dx, y: cur.y + dy, z: cur.z + dz };
    const there = at(next.x, next.y, next.z);
    if (there?.kind === 'container') return { path, to: next, powered: true, reason: '' };
    if (there?.kind !== 'pipe') return { path, to: null, powered: false, reason: 'no end' };
    cur = next;
  }
  return { path, to: null, powered: false, reason: 'too long' };
}
/** Within reach of a powered modem. */
export const inWifi = (at, modems, range) => modems.some((m) => m.dim === at.dim && Math.hypot(m.x - at.x, m.y - at.y, m.z - at.z) <= range);
