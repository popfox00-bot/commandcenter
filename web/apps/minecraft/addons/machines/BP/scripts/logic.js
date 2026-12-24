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
