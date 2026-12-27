// Enderite, Doom & Vibranium: the reckoning, apart from the game (plain values in and out, so it's tested in Node).
import { ARMOR_TIERS, NETHERITE, ARMOR, LOG_SUFFIXES } from './data.js';

const tierOf = (typeId) => ARMOR_TIERS.find((t) => typeId?.startsWith(`superhero:${t.id}_`)) ?? null;
export const tierIdOf = (typeId) => tierOf(typeId)?.id ?? null;

/**
 * What's worn, as [{ piece, tier }] for each armor slot holding this pack's armor (the armored elytra counts as an
 * Enderite chestplate, Doom's Cape as a Doom one). `worn`: { helmet, chestplate, leggings, boots } item ids (or a
 * marker 'armored_elytra' / the cape's id).
 */
export function suitOf(worn) {
  const out = [];
  for (const piece of ARMOR) {
    const t = worn[piece]; if (!t) continue;
    if (t === 'armored_elytra') out.push({ piece, tier: 'enderite', elytra: true });
    else if (t === 'superhero:doom_cape') out.push({ piece, tier: 'doom', cape: true });
    else if (t === 'superhero:cloak_of_levitation') out.push({ piece, tier: 'mystic', cape: true });
    else if (t === `superhero:${tierIdOf(t)}_${piece}`) out.push({ piece, tier: tierIdOf(t) });
  }
  return out;
}

/**
 * How much of the damage that gets through Netherite-strength armor is still taken, given what's worn: each piece's
 * share of a full set's protection (helmet 3, chestplate 8, leggings 6, boots 3 of 20) times its tier's buff; a full
 * Enderite set takes 1/1.15 of it, Doom 1/1.4375. An armored elytra also brings the chestplate's own protection
 * (an elytra has none): `plain` is that extra share of damage stopped.
 */
export function damageFactor(suit) {
  let buff = 0; let plain = 0;
  for (const s of suit) {
    const share = NETHERITE.armor[s.piece].protection / 20;
    buff += share * (ARMOR_TIERS.find((t) => t.id === s.tier).factor - 1);
    if (s.elytra) plain += NETHERITE.armor.chestplate.protection * 0.04;
  }
  return (1 - plain) / (1 + buff);
}

/** A full Vibranium suit (all four pieces): invincible, and flight. */
export const fullVibranium = (suit) => ARMOR.every((p) => suit.some((s) => s.piece === p && s.tier === 'vibranium'));
/** All four pieces of one tier (Doom's Cape counts as its chestplate). */
export const fullSet = (suit, tier) => ARMOR.every((p) => suit.some((s) => s.piece === p && s.tier === tier));

/**
 * Captain America's suit: all four pieces leather, each dyed red, white or blue, with both red and blue in it.
 * `colors`: the four pieces' dye colors ({ red, green, blue } 0–1, or null for undyed / not leather).
 */
export function captainColors(colors) {
  if (colors.length !== 4 || colors.some((c) => !c)) return false;
  const kind = ({ red, green, blue }) => {
    const mx = Math.max(red, green, blue); const mn = Math.min(red, green, blue); const l = (mx + mn) / 2; const sat = mx - mn;
    if (sat < 0.18 && l > 0.6) return 'white';
    if (sat < 0.18) return null;
    let h = mx === red ? ((green - blue) / sat) * 60 : mx === green ? (2 + (blue - red) / sat) * 60 : (4 + (red - green) / sat) * 60;
    if (h < 0) h += 360;
    return h < 25 || h > 330 ? 'red' : h > 195 && h < 260 ? 'blue' : null;
  };
  const kinds = colors.map(kind);
  return kinds.every(Boolean) && kinds.includes('red') && kinds.includes('blue');
}

/**
 * The hero a full suit makes: 'doom', 'vibranium' (Black Panther), 'adamantium' (Wolverine), 'hyperforged' (Iron
 * Man), 'captain' (a red, white and blue leather suit with his shield in hand), or null.
 */
export function heroOf(suit, { leather = [], shield = false, trousers = false } = {}) {
  for (const t of ['doom', 'vibranium', 'adamantium', 'hyperforged', 'uru', 'spider', 'pym', 'mystic', 'hellfire', 'atlantean', 'titan', 'loki', 'hydra', 'ultron', 'symbiote']) if (fullSet(suit, t)) return t;
  if (trousers) return 'hulk'; // (the Hulk: his gamma trousers, whatever else)
  if (shield && captainColors(leather)) return 'captain';
  return null;
}

/** Where a straight shot from `from` along `dir` (unit) passes nearest `at`, and how far along: for beams. */
export function alongRay(from, dir, at) {
  const v = { x: at.x - from.x, y: at.y - from.y, z: at.z - from.z };
  const t = v.x * dir.x + v.y * dir.y + v.z * dir.z;
  const miss = Math.hypot(v.x - dir.x * t, v.y - dir.y * t, v.z - dir.z * t);
  return { t, miss };
}

/**
 * The armor bar, 20 half-icons (10 icons of 2 points), each the tier of the piece giving those points: helmet's
 * first, then the chestplate's, leggings', boots' (vanilla points: 3, 8, 6, 3), '0' for none, 'E' / 'D' / 'V' for
 * Enderite, Doom, Vibranium, 'n' for any other armor.
 */
export function armorBar(suit, otherPoints = {}) {
  const letters = { enderite: 'E', doom: 'D', vibranium: 'V', adamantium: 'A', hyperforged: 'H', uru: 'U', spider: 'S', pym: 'P', mystic: 'M', hellfire: 'G', atlantean: 'Q' };
  let out = '';
  for (const piece of ARMOR) {
    const s = suit.find((o) => o.piece === piece);
    const pts = s ? NETHERITE.armor[piece].protection : otherPoints[piece] ?? 0;
    out += (s ? letters[s.tier] ?? 'n' : 'n').repeat(pts); // (tiers with no colour of their own: plain armor icons)
  }
  return out.slice(0, 20).padEnd(20, '0');
}

/**
 * The 3 × 3 the Doom Pickaxe mines, around block `b`, across the face the player looks at (looking up or down: a
 * flat square; else upright, facing the way they look). → the 8 other blocks.
 */
export function square(b, view) {
  const ax = Math.abs(view.x); const ay = Math.abs(view.y); const az = Math.abs(view.z);
  const out = [];
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    if (!i && !j) continue;
    if (ay >= ax && ay >= az) out.push({ x: b.x + i, y: b.y, z: b.z + j });
    else if (ax >= az) out.push({ x: b.x, y: b.y + i, z: b.z + j });
    else out.push({ x: b.x + i, y: b.y + j, z: b.z });
  }
  return out;
}

/** Whether a block id is a log or stem (a tree's trunk), not a stripped one. */
export const isLog = (typeId) => !!typeId && !typeId.includes('stripped') && LOG_SUFFIXES.some((s) => typeId.endsWith(s));

/**
 * A whole tree from one log: the connected logs of the same kind (touching on any side or corner), at most `cap`,
 * found with `typeAt(x, y, z)`. A tree only if leaves touch it (so a log cabin's walls aren't felled). → the logs, or
 * [] when it isn't a tree.
 */
export function treeFrom(start, kind, typeAt, isLeaf, cap = 256) {
  const key = (p) => `${p.x},${p.y},${p.z}`;
  const seen = new Set([key(start)]); const logs = []; const queue = [start]; let leaves = 0;
  while (queue.length && logs.length < cap) {
    const p = queue.shift(); logs.push(p);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
      if (!dx && !dy && !dz) continue;
      const q = { x: p.x + dx, y: p.y + dy, z: p.z + dz }; const k = key(q);
      if (seen.has(k)) continue; seen.add(k);
      const t = typeAt(q.x, q.y, q.z);
      if (t === kind) queue.push(q); else if (isLeaf(t)) leaves++;
    }
  }
  return leaves >= 3 ? logs : [];
}

/** Extra drops from Fortune at level `level` (Minecraft's ore formula, as for diamonds): 0 more, or more. */
export function fortuneBonus(level, rand = Math.random) {
  if (!level) return 0;
  const b = Math.floor(rand() * (level + 2)) - 1;
  return Math.max(0, b);
}

/** A beacon's pyramid levels (0-4) from `typeAt`, counting only layers wholly of `block` under (x, y, z). */
export function pyramidLevels(x, y, z, typeAt, block) {
  let levels = 0;
  for (let l = 1; l <= 4; l++) {
    for (let dx = -l; dx <= l; dx++) for (let dz = -l; dz <= l; dz++) if (typeAt(x + dx, y - l, z + dz) !== block) return levels;
    levels = l;
  }
  return levels;
}

/** Whether the 3 × 3 right under a beacon at (x, y, z) is all `block` (a Vibranium beacon's base). */
export function threeByThree(x, y, z, typeAt, block) {
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) if (typeAt(x + dx, y - 1, z + dz) !== block) return false;
  return true;
}

/** A beacon effect's amplifier when its base is all Enderite: twice the level (Resistance II becomes IV). */
export const doubled = (amplifier) => 2 * (amplifier + 1) - 1;

/**
 * The flight's next velocity from the player's input: `move` (x right, y forward, -1..1), `view` (where they look),
 * `up`/`down` (jump / sneak held), `fast` (sprinting). → { x, y, z } blocks per tick.
 */
// Hovering holds a height (`drift`: how far below it you are, + below / − above), pulled back gently either way, so
// it stays put whatever gravity does between pushes (a fixed nudge drifted up).
export function flightVelocity(move, view, up, down, fast, drift = 0) {
  const h = Math.hypot(view.x, view.z) || 1; const f = { x: view.x / h, z: view.z / h };
  const r = { x: -f.z, z: f.x }; // (to the right of facing; +x east, +z south)
  // (Bedrock's movement input counts left as +x, so the strafe is turned round to go the way you press.)
  const side = -move.x;
  const speed = fast ? 1.0 : 0.55;
  // (Hovering, it holds the height you stopped at.)
  // (Holding the height: a pull back to it, in proportion, with nothing extra once there.)
  const hold = Math.abs(drift) < 0.02 ? 0 : Math.max(-0.3, Math.min(0.3, drift * 0.5));
  return { x: (f.x * move.y + r.x * side) * speed, y: up ? 0.45 : down ? -0.45 : hold, z: (f.z * move.y + r.z * side) * speed };
}
/** Eased toward the wanted velocity (so flying starts, turns and stops smoothly). */
export const easeVelocity = (was, want, k = 0.35) => (was ? { x: was.x + (want.x - was.x) * k, y: was.y + (want.y - was.y) * 0.7, z: was.z + (want.z - was.z) * k } : want);

/** Ant-Man's sizes, in turn: normal → small → giant → normal. */
export const nextSize = (size) => ({ normal: 'small', small: 'giant', giant: 'normal' }[size ?? 'normal']);

/** Where the Eye of Agamotto takes you back to: the recorded moment about `ticks` ago (or the oldest kept). */
export function rewindTo(history, now, ticks = 100) {
  let best = null;
  for (const h of history) if (h.tick <= now - ticks && (!best || h.tick > best.tick)) best = h;
  return best ?? history[0] ?? null;
}

// ---------- 3.2.0: hero levels ----------
/** A suit's level: its lowest piece's (a full suit at one level unlocks that level; one piece lower holds it back). */
export const suitLevel = (levels) => (levels.length ? Math.min(...levels.map((l) => l || 1)) : 1);
/**
 * A suit's lasting powers at a level: its own, stronger every two levels (Resistance kept below immunity), with
 * Regeneration from level 2, extra hearts from level 4 and Absorption at level 5.
 */
export function levelPowers(base, level = 1) {
  const up = Math.floor((level - 1) / 2); const cap = { resistance: 2, health_boost: 4 };
  const out = base.map(([e, a]) => [e, ['night_vision', 'fire_resistance', 'water_breathing', 'slow_falling', 'conduit_power'].includes(e) ? a : Math.min(cap[e] ?? 4, a + up)]);
  const add = (e, a) => { const i = out.findIndex(([x]) => x === e); if (i < 0) out.push([e, a]); else out[i] = [e, Math.max(out[i][1], a)]; };
  if (level >= 2) add('regeneration', 0); if (level >= 4) add('health_boost', level - 3); if (level >= 5) add('absorption', 1);
  return out;
}
/** How much harder a level hits (beams, strikes): +25% a level. */
export const levelScale = (level = 1) => 1 + 0.25 * ((level || 1) - 1);
/** XP levels the Hero Forge takes to make a level. */
export const forgeCost = (to) => 3 * to;
/** Pairs in an inventory the forge can join: [{ typeId, level, slots: [i, j] }], one per kind and level. */
export function forgePairs(items, isLevelled, max) {
  const groups = new Map();
  items.forEach((it, i) => { if (!it || !isLevelled(it.typeId) || it.level >= max) return; const k = `${it.typeId}|${it.level}`; (groups.get(k) ?? groups.set(k, []).get(k)).push(i); });
  return [...groups].filter(([, s]) => s.length >= 2).map(([k, s]) => { const [typeId, level] = k.split('|'); return { typeId, level: Number(level), slots: s.slice(0, 2) }; });
}

// ---------- 3.4.0: vehicles ----------
/** Top speeds in blocks a tick at level 1 (the bike on the ground, the Quinjet in the air). */
export const VEHICLE_SPEED = { bike: 0.7, jet: 1.0 };
/** Speed eased toward what the rider asks (forward, back, nothing). */
export function easeSpeed(speed, forward, top, back = 0.35) { const want = forward > 0.3 ? top : forward < -0.3 ? -top * back : 0; return speed + (want - speed) * 0.15; }
/** Things a vehicle passes through (plants, snow, carpets, rails…). */
export const PASSABLE = /^minecraft:(air|cave_air|void_air|light_block.*|short_grass|tall_grass|grass|fern|large_fern|.*_flower|dandelion|poppy|.*tulip|azure_bluet|oxeye_daisy|cornflower|lily_of_the_valley|allium|blue_orchid|wither_rose|torchflower|.*_sapling|deadbush|snow_layer|vine|.*_carpet|rail|.*_rail|torch|soul_torch|redstone_torch|redstone_wire|.*_button|lever|.*_pressure_plate|seagrass|kelp.*|sugar_cane|reeds|sweet_berry_bush|.*_mushroom|nether_sprouts|.*_roots|pink_petals|leaf_litter|bush|firefly_bush|.*_fungus)$/;
/**
 * The bike's next spot over the ground: on along `dir` by `speed`, up a block where a step is (if there's room),
 * falling where there's nothing under it. solid(x, y, z) → is there a block to stand on / bump into. → { x, y, z, vy, blocked }
 */
export function rideStep(at, dir, speed, vy, solid, jump = false) {
  let x = at.x + dir.x * speed; let z = at.z + dir.z * speed; let y = at.y; let blocked = false;
  const fy = Math.floor(y + 0.01);
  if (solid(Math.floor(x), fy, Math.floor(z))) {
    if (!solid(Math.floor(x), fy + 1, Math.floor(z)) && !solid(Math.floor(x), fy + 2, Math.floor(z))) y = fy + 1; else { x = at.x; z = at.z; blocked = true; }
  }
  const ground = solid(Math.floor(x), Math.floor(y - 0.05), Math.floor(z));
  if (ground && vy <= 0) { vy = jump ? 0.55 : 0; y = Math.floor(y - 0.05) + 1; } else { vy = Math.max(-1, vy - 0.08); }
  if (vy > 0 && solid(Math.floor(x), Math.floor(y + vy) + 2, Math.floor(z))) vy = 0;
  return { x, y: y + vy, z, vy, blocked };
}

// ---------- 3.5.0: Asgard's shape ----------
const ahash = (x, z, k = 0) => { let n = (x * 374761393 + z * 668265263 + k * 2147483647) | 0; n = (n ^ (n >>> 13)) * 1274126177; return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
/**
 * One column of Asgard at (dx, dz) from its centre: null outside it, else { top, bottom } (the grass on top, its
 * underside hanging below like a floating island, deepest in the middle) and whether the rainbow bridge or the hall's
 * plaza passes over it. Pure, so it's tested and the same every time.
 */
export function asgardColumn(dx, dz, A) {
  const bridge = Math.abs(dx) <= 3 && dz > 15 && dz <= A.radius + 26; const plaza = Math.abs(dx) <= 17 && Math.abs(dz) <= 17;
  const d = Math.hypot(dx, dz); const th = Math.atan2(dz, dx); const r = A.radius + 8 * Math.sin(3 * th + 1) + 5 * Math.sin(7 * th + 2);
  if (d > r) return bridge ? { top: null, bottom: null, bridge, plaza: false } : null;
  const t = d / r;
  const top = A.top + Math.round(4 * Math.sin(dx / 17) * Math.cos(dz / 23) - 3 * t * t);
  const depth = Math.round(5 + 38 * (1 - t) ** 1.4 + 6 * ahash(dx, dz, 3) * (1 - t) + (ahash(dx, dz, 9) > 0.93 ? 8 : 0));
  return { top, bottom: top - depth, bridge, plaza };
}
/** What a block deep in Asgard's rock is: mostly stone, veins of gold and quartz, a few blocks of raw gold. */
export function asgardRock(dx, y, dz) { const h = ahash(dx * 31 + y, dz * 17 - y, 5); return h < 0.012 ? 'minecraft:raw_gold_block' : h < 0.07 ? 'minecraft:gold_ore' : h < 0.11 ? 'minecraft:quartz_ore' : h < 0.14 ? 'minecraft:calcite' : 'minecraft:stone'; }
/** The rainbow's colours across the bridge, west to east. */
export const RAINBOW = ['red', 'orange', 'yellow', 'lime', 'light_blue', 'blue', 'purple'].map((c) => `minecraft:${c}_stained_glass`);
/** Near enough Asgard (in the overworld) to count as there. */
export const inAsgard = (loc, dimId, A) => dimId === 'minecraft:overworld' && Math.hypot(loc.x - A.x, loc.z - A.z) < A.near;

// ---------- 3.6.0: lairs found in the world, placed by the script (world generation shows its custom blocks as unknown) ----------
/** A biome's lair tags (the words lairs list), from its id. */
export function biomeTags(id) {
  const n = String(id).replace('minecraft:', ''); const t = new Set();
  const has = (...w) => w.some((x) => n.includes(x));
  if (has('ocean')) t.add('ocean');
  if (has('forest', 'flower')) t.add('forest'); if (has('dark_forest', 'roofed')) t.add('roofed'); if (has('birch')) t.add('birch');
  if (has('taiga', 'grove')) t.add('taiga'); if (has('snow', 'frozen', 'ice', 'cold', 'grove')) t.add('cold');
  if (has('hills', 'windswept', 'extreme')) t.add('extreme_hills'); if (has('peaks', 'slopes', 'mountain', 'windswept', 'meadow', 'grove')) t.add('mountains'); if (has('meadow')) t.add('meadow');
  if (has('plains')) t.add('plains'); if (has('desert')) t.add('desert'); if (has('badlands', 'mesa')) t.add('mesa'); if (has('savanna')) t.add('savanna');
  if (has('jungle', 'bamboo')) t.add('jungle'); if (has('swamp', 'mangrove')) t.add('swamp'); if (has('cherry')) t.add('forest');
  return t;
}
const lhash = (x, z, k) => { let n = (x * 374761393 + z * 668265263 + k * 1442695041) | 0; n = (n ^ (n >>> 13)) * 1274126177; return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
/**
 * Whether a chunk has a lair, and whose: as rare as before (each lair as a village, 1 in `rarity` chunks), only where
 * its biomes are, the sea's lair only in the sea and the land's never in it. → hero or null.
 */
export function lairFor(cx, cz, biomeId, lairs, rarity, salt = 0) {
  if (lhash(cx, cz, 11 + salt) >= lairs.length / rarity) return null;
  const tags = biomeTags(biomeId); const sea = tags.has('ocean');
  const fits = lairs.filter((L) => (L.underwater ? sea : !sea) && L.biomes.some((b) => tags.has(b)));
  return fits.length ? fits[Math.floor(lhash(cx, cz, 29 + salt) * fits.length)].hero : null;
}
/** Ground a lair may go on: natural blocks only (never someone's build). */
export const NATURAL = /^minecraft:(grass_block|dirt|coarse_dirt|podzol|mycelium|sand|red_sand|gravel|stone|deepslate|andesite|diorite|granite|tuff|snow|snow_layer|powder_snow|ice|packed_ice|blue_ice|water|clay|mud|moss_block|.*terracotta|hardened_clay|sandstone|red_sandstone|calcite|dripstone_block|.*_leaves|.*_log|short_grass|tall_grass|fern|large_fern|.*flower.*|dandelion|poppy|seagrass|kelp.*|sweet_berry_bush|cactus|deadbush|bush|leaf_litter|pink_petals|.*_mushroom|vine|azalea.*|mangrove_roots|muddy_mangrove_roots|sugar_cane|reeds|pumpkin|melon_block)$/;
