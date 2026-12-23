// Ore Finder & Spawner Locator: the reckoning, apart from the game (plain numbers in and out, so it's tested in Node).
import { RADIUS, PLACE_BLOCKS, SPAWNER_MOBS } from './data.js';

/** Whether block (x, y, z) is within the finder's sphere around `at` (block centers, `r` blocks every way). */
export function inSphere(at, x, y, z, r = RADIUS) {
  const dx = x + 0.5 - at.x; const dy = y + 0.5 - at.y; const dz = z + 0.5 - at.z;
  return dx * dx + dy * dy + dz * dz <= (r + 0.5) * (r + 0.5);
}

/** The block-aligned cube that holds the sphere, kept within the dimension's height. → { from, to } (inclusive). */
export function searchCube(at, r, minY, maxY) {
  const c = { x: Math.floor(at.x), y: Math.floor(at.y), z: Math.floor(at.z) };
  return { from: { x: c.x - r, y: Math.max(minY, c.y - r), z: c.z - r }, to: { x: c.x + r, y: Math.min(maxY - 1, c.y + r), z: c.z + r } };
}

/**
 * What a spawner is, from the blocks around it (counts by block id): 'blaze' in a Nether fortress, 'magma_cube' in a
 * bastion, 'cave_spider' in a mineshaft (cobwebs among planks, fences and rails), 'dungeon' for a dungeon (cobblestone
 * and moss: a zombie, skeleton or spider one, which only what it spawns tells apart), else null.
 */
export function placeOf(counts) {
  const n = (ids) => ids.reduce((s, id) => s + (counts[id] ?? 0), 0);
  if (n(PLACE_BLOCKS.fortress) >= 6) return 'blaze';
  if (n(PLACE_BLOCKS.bastion) >= 6) return 'magma_cube';
  if (n(PLACE_BLOCKS.mineshaftWeb) >= 2 && n(PLACE_BLOCKS.mineshaftWood) >= 2) return 'cave_spider';
  if (n(PLACE_BLOCKS.dungeon) >= 10) return 'dungeon';
  return null;
}

/** The spawner mob of an entity type ('minecraft:zombie' → 'zombie'), or null. */
export const mobOf = (typeId) => SPAWNER_MOBS.find((m) => m.entity === typeId)?.mob ?? null;

/** Whether an entity at `e` is where spawner `s` puts what it spawns (4 blocks around it, a block up or down). */
export function inSpawnArea(s, e) {
  return Math.abs(e.x - (s.x + 0.5)) <= 4.6 && Math.abs(e.z - (s.z + 0.5)) <= 4.6 && e.y >= s.y - 1.5 && e.y <= s.y + 2.5;
}

/**
 * The nearest known spawner of `mob` to `at` in `dim` (from `list`: [{ d, x, y, z, t }]), else null. A spawner is a
 * point (its center): the nearest is the one the locator points at, so passing one heads it to the next.
 */
export function nearestSpawner(list, dim, at, mob) {
  let best = null; let bd = Infinity;
  for (const s of list) {
    if (s.d !== dim || s.t !== mob) continue;
    const d = (s.x + 0.5 - at.x) ** 2 + (s.y + 0.5 - at.y) ** 2 + (s.z + 0.5 - at.z) ** 2;
    if (d < bd) { bd = d; best = s; }
  }
  return best ? { ...best, distance: Math.sqrt(bd) } : null;
}

/** The known spawners with this one added or its mob updated (each place once), at most `cap` kept, newest last. */
export function remember(list, s, cap = 600) {
  const rest = list.filter((o) => !(o.d === s.d && o.x === s.x && o.y === s.y && o.z === s.z));
  const out = [...rest, s];
  return out.length > cap ? out.slice(out.length - cap) : out;
}

/**
 * Which way to turn, as an arrow (↑ ahead … ↓ behind), for something at (dx, dz) from a player facing view (vx, vz)
 * (Minecraft: +x east, +z south).
 */
export function arrowFor(vx, vz, dx, dz) {
  const a = Math.atan2(dz, dx) - Math.atan2(vz, vx);
  const turn = (((a * 180) / Math.PI) % 360 + 540) % 360 - 180; // −180..180, + to the right
  const arrows = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'];
  return arrows[(Math.round(turn / 45) + 8) % 8];
}

/** How far up or down, in words: "level", "5 up", "12 down". */
export function heightWords(dy) {
  const n = Math.round(dy);
  return Math.abs(n) <= 1 ? 'level' : n > 0 ? `${n} up` : `${-n} down`;
}

/** The point `len` blocks from `from` toward `to` (the locator's arrow's tip). */
export function toward(from, to, len) {
  const dx = to.x - from.x; const dy = to.y - from.y; const dz = to.z - from.z; const m = Math.hypot(dx, dy, dz) || 1;
  return { x: from.x + (dx / m) * len, y: from.y + (dy / m) * len, z: from.z + (dz / m) * len };
}
