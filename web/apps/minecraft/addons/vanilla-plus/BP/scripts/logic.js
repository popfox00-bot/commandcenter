// Vanilla Plus: the reckoning, apart from the game (plain values in and out, so it's tested in Node).
import { ORE_EXTRAS, VEIN_CAP, CROPS, WAYSTONE_COST, FEED, FEEDER_CAP } from './data.js';

export const isOre = (t) => !!t && (t.endsWith('_ore') || ORE_EXTRAS.includes(t));
export const isLog = (t) => !!t && (t.endsWith('_log') || t.endsWith('_stem') || t.endsWith('_wood') || t.endsWith('_hyphae')) && !t.includes('stripped');

/** The vein: every block of `type` touching (faces, edges, corners) the one broken, out to `cap`. → [{x,y,z}] */
export function veinFrom(start, type, typeAt, cap = VEIN_CAP) {
  const key = (p) => `${p.x},${p.y},${p.z}`; const seen = new Set([key(start)]); const out = []; const queue = [start];
  while (queue.length && out.length < cap) {
    const p = queue.shift();
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
      const q = { x: p.x + dx, y: p.y + dy, z: p.z + dz }; const k = key(q);
      if (seen.has(k)) continue; seen.add(k);
      if (typeAt(q.x, q.y, q.z) === type && out.length < cap) { out.push(q); queue.push(q); }
    }
  }
  return out;
}

/** The 3 × 3 across the face looked at (looking up or down: flat; else upright). → the 8 other blocks. */
export function square(b, view) {
  const ax = Math.abs(view.x); const ay = Math.abs(view.y); const az = Math.abs(view.z); const out = [];
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    if (!i && !j) continue;
    if (ay >= ax && ay >= az) out.push({ x: b.x + i, y: b.y, z: b.z + j });
    else if (ax >= az) out.push({ x: b.x, y: b.y + i, z: b.z + j });
    else out.push({ x: b.x + i, y: b.y + j, z: b.z });
  }
  return out;
}

/** A crop's entry when it's ripe (its permutation's growth/age at its maximum), else null. */
export function ripe(type, stateOf) { const c = CROPS[type]; return c && stateOf(c.state) === c.max ? c : null; }

/** The building wand's spots: the blocks of the clicked one's kind on its face around it, each with room in front. */
export function wandSpots(at, face, radius, typeAt) {
  const n = { Up: [0, 1, 0], Down: [0, -1, 0], North: [0, 0, -1], South: [0, 0, 1], East: [1, 0, 0], West: [-1, 0, 0] }[face]; if (!n) return [];
  const type = typeAt(at.x, at.y, at.z); const out = [];
  for (let i = -radius; i <= radius; i++) for (let j = -radius; j <= radius; j++) {
    const off = n[1] ? [i, 0, j] : n[0] ? [0, i, j] : [i, j, 0];
    const b = { x: at.x + off[0], y: at.y + off[1], z: at.z + off[2] }; const to = { x: b.x + n[0], y: b.y + n[1], z: b.z + n[2] };
    if (typeAt(b.x, b.y, b.z) === type && typeAt(to.x, to.y, to.z) === 'minecraft:air') out.push(to);
  }
  return out.sort((a, b) => Math.hypot(a.x - at.x, a.y - at.y, a.z - at.z) - Math.hypot(b.x - at.x, b.y - at.y, b.z - at.z));
}

/** The next elevator up (dir 1) or down (−1) within range with two clear blocks above it. → its y, or null. */
export function nextElevator(x, y, z, dir, typeAt, elevator, range = 32) {
  for (let d = 1; d <= range; d++) {
    const yy = y + dir * d;
    if (typeAt(x, yy, z) === elevator && typeAt(x, yy + 1, z) === 'minecraft:air' && typeAt(x, yy + 2, z) === 'minecraft:air') return yy;
  }
  return null;
}

/** Levels a waystone trip costs. */
export function waystoneCost(from, to) {
  if (from.dim !== to.dim) return WAYSTONE_COST.otherDimension;
  const d = Math.hypot(to.x - from.x, to.z - from.z);
  return Math.max(WAYSTONE_COST.min, Math.min(WAYSTONE_COST.max, Math.ceil(d / WAYSTONE_COST.per)));
}

const DIRS = ['South', 'South-west', 'West', 'North-west', 'North', 'North-east', 'East', 'South-east'];
/** The way you face, from a view direction (Minecraft: +z south, +x east). */
export function facing(view) { const a = (Math.atan2(-view.x, view.z) * 180) / Math.PI; return DIRS[((Math.round(a / 45) % 8) + 8) % 8]; }
/** The coordinates line. */
export function hudLine(loc, view, biome, time) {
  const f = (v) => Math.floor(v);
  return `§fX ${f(loc.x)}  Y ${f(loc.y)}  Z ${f(loc.z)}§7 · ${facing(view)}${biome ? ` · ${biome}` : ''}${time != null ? ` · ${time}` : ''}`;
}
/** Day time (0–24000 ticks, 0 = 6 a.m.) as a clock. */
export function clockOf(ticks, day) { const h = (Math.floor(ticks / 1000) + 6) % 24; const m = Math.floor(((ticks % 1000) / 1000) * 60); return `Day ${day} ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`; }
/** A biome id as words ('minecraft:dark_forest' → 'Dark Forest'). */
export const biomeName = (b) => (b ?? '').replace(/^minecraft:/, '').split('_').map((w) => w[0]?.toUpperCase() + w.slice(1)).join(' ');

/** Which kind of animal the feeder breeds next: two adults of it close by, under the cap, with its food stored. */
export function feederPick(counts, food) {
  for (const [type, eats] of Object.entries(FEED)) {
    const c = counts[type]; if (!c || c.adults < 2 || c.all >= FEEDER_CAP) continue;
    const have = eats.find((f) => (food[f] ?? 0) >= 2); if (have) return { type, food: have };
  }
  return null;
}

/** An item's name for a menu ('minecraft:diamond_sword' → 'Diamond Sword'; a renamed item by its name). */
export const itemName = (typeId, nameTag) => nameTag || (typeId ?? '').replace(/^[a-z_]+:/, '').split('_').map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w)).join(' ');
/**
 * Where an item goes into a container of `size` slots: onto stacks of the same kind first (`fits(slot)` → how many
 * more that stack takes), then the first empty slot. → [{ slot, count }] covering `amount` (as much as fits).
 */
export function fitInto(size, amount, slotAt, fits) {
  const out = []; let left = amount;
  for (let i = 0; i < size && left > 0; i++) { const room = slotAt(i) ? fits(i) : 0; if (room > 0) { const n = Math.min(room, left); out.push({ slot: i, count: n }); left -= n; } }
  for (let i = 0; i < size && left > 0; i++) if (!slotAt(i)) { out.push({ slot: i, count: left }); left = 0; }
  return out;
}
