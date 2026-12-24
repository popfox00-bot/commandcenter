// Structures: the reckoning, apart from the game (plain values in and out, so it's tested in Node).
import { MAX_SIZE, UNOBTAINABLE, PART_STATES, FREE_BLOCKS, LIQUIDS, SECONDS_PER_LAYER } from './data.js';

/** The box two corners make: its least corner, greatest corner and size. */
export function boxOf(a, b) {
  const min = { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), z: Math.min(a.z, b.z) };
  const max = { x: Math.max(a.x, b.x), y: Math.max(a.y, b.y), z: Math.max(a.z, b.z) };
  return { min, max, size: { x: max.x - min.x + 1, y: max.y - min.y + 1, z: max.z - min.z + 1 } };
}
export const tooBig = (size) => size.x > MAX_SIZE.x || size.y > MAX_SIZE.y || size.z > MAX_SIZE.z;

/** Points along a box's twelve edges (for its outline), spaced so a big box stays at about `budget` points. */
export function boxEdges(min, max, budget = 360) {
  const lo = min; const hi = { x: max.x + 1, y: max.y + 1, z: max.z + 1 };
  const len = 4 * ((hi.x - lo.x) + (hi.y - lo.y) + (hi.z - lo.z)); const step = Math.max(0.5, len / budget);
  const out = [];
  for (const y of [lo.y, hi.y]) for (const z of [lo.z, hi.z]) for (let x = lo.x; x <= hi.x; x += step) out.push({ x, y, z });
  for (const x of [lo.x, hi.x]) for (const z of [lo.z, hi.z]) for (let y = lo.y; y <= hi.y; y += step) out.push({ x, y, z });
  for (const x of [lo.x, hi.x]) for (const y of [lo.y, hi.y]) for (let z = lo.z; z <= hi.z; z += step) out.push({ x, y, z });
  return out;
}

/** The size once turned (a quarter or three-quarter turn swaps width and depth). */
export const turned = (size, rotation) => (rotation === 'Rotate90' || rotation === 'Rotate270' ? { x: size.z, y: size.y, z: size.x } : { ...size });

/**
 * What a design takes to build in Survival, from its blocks (`at(x, y, z)` → { type, state(name), item } or null):
 * the items by kind, buckets of liquid, and what can't be built (left out).
 */
export function needs(size, at) {
  const items = {}; const left = {}; let blocks = 0;
  for (let y = 0; y < size.y; y++) for (let x = 0; x < size.x; x++) for (let z = 0; z < size.z; z++) {
    const b = at(x, y, z); if (!b || FREE_BLOCKS.includes(b.type)) continue;
    blocks++;
    if (b.type in LIQUIDS) { const bucket = LIQUIDS[b.type]; if (bucket) items[bucket] = (items[bucket] ?? 0) + 1; continue; }
    if (UNOBTAINABLE.includes(b.type)) { left[b.type] = (left[b.type] ?? 0) + 1; continue; }
    if (PART_STATES.some((s) => b.state(s) === true)) continue;
    const item = b.item; if (!item) { left[b.type] = (left[b.type] ?? 0) + 1; continue; }
    items[item] = (items[item] ?? 0) + 1;
  }
  return { items, left, blocks };
}
/** What's missing for `items` from what you carry (`have`: kind → count). → [[kind, short]] */
export const missing = (items, have) => Object.entries(items).filter(([k, n]) => (have[k] ?? 0) < n).map(([k, n]) => [k, n - (have[k] ?? 0)]);
/** The build's length in seconds. */
export const buildSeconds = (size) => Math.max(2, Math.min(30, Math.round(size.y * SECONDS_PER_LAYER)));
/** A list of items as words: '12 Oak Planks, 3 Glass'. */
export const listOf = (items, cap = 12) => {
  const e = Object.entries(items).sort((a, b) => b[1] - a[1]); const words = (k) => k.replace(/^[a-z_]+:/, '').split('_').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
  const shown = e.slice(0, cap).map(([k, n]) => `${n} ${words(k)}`); if (e.length > cap) shown.push(`and ${e.length - cap} more kinds`); return shown.join(', ');
};
