// The Superheroes pack's lairs (3.0.0): for each hero (and Thanos) four blocks of its own (bricks, plating, a lamp
// and the lair core that wakes the boss), a building (.mcstructure) in one of four shapes, the world-generation
// feature and rule that place it as rarely as a village, its chests' loot, and the two mobs: the hero as a boss and
// their goons (skins drawn from the hero's suit art). Also the new items: the Infinity Gauntlet, the six stones, the
// Lair Map and the Titan ingot. Called by build-enderite.mjs with its helpers.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { buildLair, F as FOUND, PLANS } from './enderite-buildings.mjs';

const NAMES_OF = { keep: 'keep', temple: 'temple', lab: 'lab', outpost: 'outpost' };
void NAMES_OF;

// ---------- colours ----------
const hexHsl = (hex) => {
  const n = parseInt(hex.slice(1), 16); const r = ((n >> 16) & 255) / 255; const g = ((n >> 8) & 255) / 255; const b = (n & 255) / 255;
  const mx = Math.max(r, g, b); const mn = Math.min(r, g, b); const l = (mx + mn) / 2; const d = mx - mn;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1)); let h = 0;
  if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s, l };
};
const hashN = (x, y, k) => { let n = (x * 374761393 + y * 668265263 + k * 2147483647) | 0; n = (n ^ (n >>> 13)) * 1274126177; return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };

// ---------- the .mcstructure writer (little-endian NBT), with chests' loot tables ----------
class W {
  constructor() { this.u = new Uint8Array(1 << 16); this.d = new DataView(this.u.buffer); this.p = 0; }
  need(k) { if (this.p + k > this.u.length) { let n = this.u.length * 2; while (n < this.p + k) n *= 2; const u = new Uint8Array(n); u.set(this.u); this.u = u; this.d = new DataView(u.buffer); } }
  u8(v) { this.need(1); this.u[this.p++] = v & 255; } i32(v) { this.need(4); this.d.setInt32(this.p, v, true); this.p += 4; }
  str(s) { const e = new TextEncoder().encode(s); this.need(2 + e.length); this.d.setInt16(this.p, e.length, true); this.p += 2; this.u.set(e, this.p); this.p += e.length; }
  tag(t, n) { this.u8(t); this.str(n); }
  bytes() { return this.u.slice(0, this.p); }
}
// (The block format's version: 1.26.70, the one the states below are from.)
const BLOCK_VERSION = (1 << 24) | (26 << 16) | (70 << 8);
/** Every vanilla block's states at their defaults: a palette entry must list all of a block's states, or the game shows an unknown block. */
const VANILLA = JSON.parse(readFileSync(new URL('./vanilla-block-states.json', import.meta.url), 'utf8'));
export const fullStates = (name, given = {}) => ({ ...(VANILLA.blocks[name] ?? {}), ...given });
const value = (w, k, v) => { if (typeof v === 'boolean') { w.tag(1, k); w.u8(v ? 1 : 0); } else if (typeof v === 'number') { w.tag(3, k); w.i32(v | 0); } else { w.tag(8, k); w.str(String(v)); } };
/**
 * A structure: size [sx, sy, sz], at(x, y, z) → { name, states } | null / undefined (nothing: what's there is left
 * alone, index -1, as Bedrock's own structures do), and chests: [{ x, y, z, loot }]. Vanilla blocks get every state
 * they have (defaults where not given).
 */
export function writeStructure([sx, sy, sz], at, chests = []) {
  const keys = []; const index = new Map(); const L = new Int32Array(sx * sy * sz);
  for (let x = 0; x < sx; x++) for (let y = 0; y < sy; y++) for (let z = 0; z < sz; z++) {
    const got = at(x, y, z); if (!got || got.name === 'minecraft:structure_void') { L[(x * sy + y) * sz + z] = -1; continue; }
    const b = { name: got.name, states: got.name.startsWith('minecraft:') ? fullStates(got.name, got.states) : (got.states ?? {}) }; const key = JSON.stringify([b.name, b.states]);
    if (!index.has(key)) { index.set(key, keys.length); keys.push(b); }
    L[(x * sy + y) * sz + z] = index.get(key);
  }
  const w = new W(); w.u8(10); w.str('');
  w.tag(3, 'format_version'); w.i32(1);
  w.tag(9, 'size'); w.u8(3); w.i32(3); w.i32(sx); w.i32(sy); w.i32(sz);
  w.tag(10, 'structure');
  w.tag(9, 'block_indices'); w.u8(9); w.i32(2);
  w.u8(3); w.i32(L.length); for (const v of L) w.i32(v);
  w.u8(3); w.i32(L.length); for (let i = 0; i < L.length; i++) w.i32(-1);
  w.tag(9, 'entities'); w.u8(10); w.i32(0);
  w.tag(10, 'palette'); w.tag(10, 'default');
  w.tag(9, 'block_palette'); w.u8(10); w.i32(keys.length);
  for (const b of keys) { w.tag(8, 'name'); w.str(b.name); w.tag(10, 'states'); for (const [k, v] of Object.entries(b.states ?? {})) value(w, k, v); w.u8(0); w.tag(3, 'version'); w.i32(BLOCK_VERSION); w.u8(0); }
  w.tag(10, 'block_position_data');
  for (const c of chests) {
    w.tag(10, String((c.x * sy + c.y) * sz + c.z)); w.tag(10, 'block_entity_data');
    value(w, 'id', 'Chest'); w.tag(1, 'Findable'); w.u8(0); w.tag(1, 'isMovable'); w.u8(1); w.tag(9, 'Items'); w.u8(10); w.i32(0);
    value(w, 'LootTable', c.loot); value(w, 'LootTableSeed', 0); value(w, 'x', c.x); value(w, 'y', c.y); value(w, 'z', c.z);
    w.u8(0); w.u8(0);
  }
  w.u8(0); w.u8(0); w.u8(0); w.u8(0); // (block_position_data, default, palette, structure)
  w.tag(9, 'structure_world_origin'); w.u8(3); w.i32(3); w.i32(0); w.i32(0); w.i32(0);
  w.u8(0);
  return w.bytes();
}

// ---------- the buildings ----------
export const SIZE = [13, 18, 13]; export const FLOOR = 4; // (four layers of foundation under the floor)
/**
 * A lair's building as a grid: grid.get(x, y, z) → block | undefined (keep the ground there). Its core (the boss's
 * spot) and chests are marked. `b`: { bricks, tiles, lamp, core, extra: [feature, centrepiece], inside }.
 */
export function design(kind, b, { thanos = false } = {}) {
  const [sx, sy, sz] = SIZE; const cells = new Map(); const chests = [];
  const set = (x, y, z, v) => { if (x >= 0 && y >= 0 && z >= 0 && x < sx && y < sy && z < sz) cells.set(`${x},${y},${z}`, typeof v === 'string' ? { name: v } : v); };
  const box = (x0, y0, z0, x1, y1, z1, v) => { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) set(x, y, z, v); };
  const shell = (x0, y0, z0, x1, y1, z1, wall, inside = b.inside) => { box(x0, y0, z0, x1, y1, z1, inside); for (let y = y0; y <= y1; y++) { for (let x = x0; x <= x1; x++) { set(x, y, z0, wall); set(x, y, z1, wall); } for (let z = z0; z <= z1; z++) { set(x0, y, z, wall); set(x1, y, z, wall); } } };
  const chest = (x, y, z, loot, dir = 'south') => { set(x, y, z, { name: 'minecraft:chest', states: { 'minecraft:cardinal_direction': dir } }); chests.push({ x, y, z, loot }); };
  const F = FLOOR; const mid = 6;
  box(0, 0, 0, sx - 1, F - 1, sz - 1, b.bricks); // foundation
  if (kind === 'keep') {
    box(0, F, 0, 12, F, 12, b.tiles); shell(0, F + 1, 0, 12, F + 5, 12, b.bricks);
    for (const [cx, cz] of [[0, 0], [10, 0], [0, 10], [10, 10]]) { shell(cx, F + 1, cz, cx + 2, F + 8, cz + 2, b.bricks); for (let k = 0; k < 3; k += 2) { set(cx + k, F + 9, cz, b.bricks); set(cx + k, F + 9, cz + 2, b.bricks); } set(cx + 1, F + 8, cz + 1, b.lamp); }
    for (let x = 1; x < 12; x += 2) { set(x, F + 6, 0, b.bricks); set(x, F + 6, 12, b.bricks); } for (let z = 1; z < 12; z += 2) { set(0, F + 6, z, b.bricks); set(12, F + 6, z, b.bricks); }
    box(5, F + 1, 0, 7, F + 3, 0, b.inside); // the gate
    for (const x of [3, 9]) { set(x, F + 3, 0, b.extra[0]); set(x, F + 3, 12, b.extra[0]); set(0, F + 3, x, b.extra[0]); set(12, F + 3, x, b.extra[0]); }
    shell(4, F + 1, 4, 8, F + 5, 8, b.bricks); box(4, F + 6, 4, 8, F + 6, 8, b.tiles); set(6, F + 7, 6, b.lamp);
    box(6, F + 1, 4, 6, F + 2, 4, b.inside); // the hall's door
    set(5, F + 4, 5, b.lamp); set(7, F + 4, 7, b.lamp); set(5, F + 1, 7, b.extra[1]); set(7, F + 1, 7, b.extra[1]);
    set(mid, F + 1, mid + 1, b.core);
    if (thanos) { for (const [x, z, d] of [[1, 3, 'east'], [1, 6, 'east'], [1, 9, 'east'], [11, 3, 'west'], [11, 6, 'west'], [11, 9, 'west']]) chest(x, F + 1, z, b.vault, d); } else chest(2, F + 1, 9, b.loot, 'east');
  } else if (kind === 'temple') {
    for (let k = 0; k < 5; k++) { const a = k; const z1 = 12 - k; box(a, F + k * 2, a, z1, F + k * 2 + 1, z1, k % 2 ? b.tiles : b.bricks); }
    shell(2, F + 1, 2, 10, F + 5, 10, b.bricks); box(2, F, 2, 10, F, 10, b.tiles); box(5, F + 1, 0, 7, F + 3, 2, b.inside);
    for (const [x, z] of [[3, 3], [9, 3], [3, 9], [9, 9]]) { set(x, F + 1, z, b.extra[0]); set(x, F + 4, z, b.lamp); }
    box(3, F + 6, 3, 9, F + 6, 9, b.bricks); set(6, F + 9, 6, b.lamp); set(6, F + 10, 6, b.extra[1]);
    set(mid, F + 1, mid, b.core); chest(9, F + 1, 6, b.loot, 'west');
  } else if (kind === 'lab') {
    box(0, F, 1, 12, F, 11, b.tiles); shell(0, F + 1, 1, 12, F + 5, 11, b.bricks); box(0, F + 6, 1, 12, F + 6, 11, b.tiles);
    for (let x = 2; x < 12; x += 2) { set(x, F + 2, 1, b.extra[0]); set(x, F + 3, 1, b.extra[0]); set(x, F + 2, 11, b.extra[0]); set(x, F + 3, 11, b.extra[0]); }
    box(5, F + 1, 1, 7, F + 3, 1, b.inside);
    for (const [x, z] of [[3, 4], [9, 4], [3, 8], [9, 8]]) set(x, F + 5, z, b.lamp);
    for (let x = 2; x <= 10; x += 2) set(x, F + 1, 10, b.extra[1]);
    set(1, F + 1, 3, b.extra[1]); set(11, F + 1, 3, b.extra[1]);
    for (const [x, z] of [[0, 1], [12, 1], [0, 11], [12, 11]]) box(x, F + 1, z, x, F + 7, z, b.trimBlock);
    set(mid, F + 1, mid, b.core); chest(10, F + 1, 3, b.loot, 'west');
  } else { // outpost: a low wall round a tower with a lookout
    box(0, F, 0, 12, F, 12, b.tiles);
    for (let x = 0; x <= 12; x++) for (const z of [0, 12]) { set(x, F + 1, z, b.bricks); if (x % 2 === 0) set(x, F + 2, z, b.bricks); }
    for (let z = 0; z <= 12; z++) for (const x of [0, 12]) { set(x, F + 1, z, b.bricks); if (z % 2 === 0) set(x, F + 2, z, b.bricks); }
    box(5, F + 1, 0, 7, F + 2, 0, b.inside);
    shell(3, F + 1, 3, 9, F + 9, 9, b.bricks); box(4, F + 1, 3, 8, F + 3, 3, b.inside); box(4, F + 1, 4, 8, F + 9, 8, b.inside);
    for (let y = F + 2; y <= F + 9; y += 3) for (const x of [3, 9]) set(x, y, 6, b.extra[0]);
    for (let y = F + 1; y <= F + 10; y++) set(8, y, 8, { name: 'minecraft:ladder', states: { facing_direction: 2 } });
    box(2, F + 10, 2, 10, F + 10, 10, b.tiles); set(8, F + 10, 8, b.inside);
    for (let x = 2; x <= 10; x++) for (const z of [2, 10]) set(x, F + 11, z, x % 2 ? b.bricks : b.extra[0]);
    for (let z = 2; z <= 10; z++) for (const x of [2, 10]) set(x, F + 11, z, z % 2 ? b.bricks : b.extra[0]);
    for (const [x, z] of [[2, 2], [10, 2], [2, 10], [10, 10]]) set(x, F + 12, z, b.lamp);
    set(4, F + 1, 6, b.extra[1]); set(mid, F + 1, mid, b.core); chest(7, F + 11, 4, b.loot);
  }
  return { size: SIZE, get: (x, y, z) => cells.get(`${x},${y},${z}`), chests, cells };
}

// ---------- everything else ----------
export function buildLairs(H) {
  const { BP, RP, json, write, saveBlock, saveItem, item, ART, NS, id, LAIRS, LAIR_RARITY, STONES, stoneId, BOSS, GOON, GAUNTLET, LAIR_MAP, TITAN_INGOT, lairBlock, suitDrop } = H;
  const R = ART.ramp; const lang = []; const blocks = [];
  const art = (paint) => { const c = ART.canvas(16); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) c.set(x, y, paint(x, y)); return c; };
  const block = (full, name, tex, { light = 0, map, sound = 'stone', seconds = 3, extra = {} } = {}) => {
    blocks.push(full); lang.push(`tile.${full}.name=${name}`);
    json(join(BP, 'blocks', `${full.split(':')[1]}.json`), { format_version: '1.26.50', 'minecraft:block': {
      description: { identifier: full, menu_category: { category: 'construction' } },
      components: { 'minecraft:destructible_by_mining': { seconds_to_destroy: seconds }, 'minecraft:destructible_by_explosion': { explosion_resistance: extra.resist ?? 12 }, 'minecraft:map_color': map, 'minecraft:material_instances': { '*': { texture: `${NS}_${tex}`, render_method: 'opaque' } }, 'minecraft:tags': ['minecraft:is_pickaxe_item_destructible'], ...(light ? { 'minecraft:light_emission': light } : {}), ...(extra.components ?? {}) },
    } });
    return { sound };
  };
  for (const L of LAIRS) {
    const st = hexHsl(L.stone); const tr = hexHsl(L.trim); const gl = hexHsl(L.glow);
    const S = R({ h: st.h, s: Math.min(0.5, st.s), l: st.l }); const T = R({ h: tr.h, s: tr.s, l: tr.l }); const G = R({ h: gl.h, s: Math.max(0.6, gl.s), l: Math.max(0.6, gl.l), spread: 0.5 });
    // Bricks: the lair's stone in courses, trimmed with its colour every few; plating: panels of the trim; a lamp; the core.
    saveBlock(lairBlock(L.hero, 'bricks'), art((x, y) => { const row = Math.floor(y / 4); const off = row % 2 ? 4 : 0; if (y % 4 === 3 || (x + off) % 8 === 7) return S[1]; if (row === 2 && hashN(x, y, 7) > 0.7) return T[3]; return S[2 + Math.round(hashN(x, y, 3) * 1.4)]; }));
    saveBlock(lairBlock(L.hero, 'plating'), art((x, y) => (x === 0 || y === 0 ? T[4] : x === 15 || y === 15 ? T[1] : (x === 7 || y === 7) ? T[2] : (x === 3 && y === 3) || (x === 12 && y === 12) ? T[5] : T[3])));
    saveBlock(lairBlock(L.hero, 'lamp'), art((x, y) => (x <= 1 || y <= 1 || x >= 14 || y >= 14 ? T[2] : Math.hypot(x - 7.5, y - 7.5) < 3 ? G[5] : G[3 + Math.round(hashN(x, y, 9))])));
    saveBlock(lairBlock(L.hero, 'core'), art((x, y) => { const d = Math.hypot(x - 7.5, y - 7.5); if (x === 0 || y === 0 || x === 15 || y === 15) return T[3]; if (d < 2.2) return G[5]; if (Math.abs(d - 5) < 0.8) return G[4]; return S[1]; }));
    const label = { doom: 'Latverian', vibranium: 'Wakandan', adamantium: 'Weapon X', hyperforged: 'Stark', captain: 'S.H.I.E.L.D.', uru: 'Asgardian', spider: 'Webbed', pym: 'Pym', mystic: 'Mystic', hellfire: 'Hellfire', atlantean: 'Atlantean', hulk: 'Gamma', loki: 'Trickster', hydra: 'Hydra', ultron: 'Ultron', symbiote: 'Symbiote', titan: 'Titan' }[L.hero];
    block(lairBlock(L.hero, 'bricks'), `${label} Bricks`, `${L.hero}_lair_bricks`, { map: L.stone });
    block(lairBlock(L.hero, 'plating'), `${label} Plating`, `${L.hero}_lair_plating`, { map: L.trim, sound: 'metal' });
    block(lairBlock(L.hero, 'lamp'), `${label} Lamp`, `${L.hero}_lair_lamp`, { map: L.glow, light: 15, sound: 'glass', seconds: 1 });
    // The core: ticks (a custom component) until a player comes near, wakes the boss and its goons, becomes a lamp.
    block(lairBlock(L.hero, 'core'), `${label} Lair Core`, `${L.hero}_lair_core`, { map: L.glow, light: 9, seconds: 50, extra: { resist: 3600, components: { 'minecraft:tick': { interval_range: [20, 20], looping: true }, [`${NS}:lair_core`]: {} } } });
    // The building.
    const inside = L.underwater ? 'minecraft:water' : 'minecraft:air';
    void inside;
    const g = buildLair(L.hero, { bricks: lairBlock(L.hero, 'bricks'), plating: lairBlock(L.hero, 'plating'), lamp: lairBlock(L.hero, 'lamp'), core: lairBlock(L.hero, 'core') }, { loot: `loot_tables/chests/lair_${L.hero}.json`, vault: 'loot_tables/chests/thanos_vault.json', underwater: !!L.underwater });
    const out = join(BP, 'structures', NS, `lair_${L.hero}.mcstructure`); mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, writeStructure(g.size, (x, y, z) => g.get(x, y, z), g.chests));
    // Where the world makes it: as rarely as a village, in its biomes, on the ground (or the sea floor).
    json(join(BP, 'features', `lair_${L.hero}_feature.json`), { format_version: '1.13.0', 'minecraft:structure_template_feature': {
      description: { identifier: `${NS}:lair_${L.hero}_feature` }, structure_name: `${NS}:lair_${L.hero}`, adjustment_radius: 8, facing_direction: 'random',
      constraints: { unburied: {}, block_intersection: { block_allowlist: ['minecraft:air', 'minecraft:water', 'minecraft:grass_block', 'minecraft:dirt', 'minecraft:stone', 'minecraft:sand', 'minecraft:red_sand', 'minecraft:gravel', 'minecraft:snow_layer', 'minecraft:short_grass', 'minecraft:tall_grass', 'minecraft:fern', 'minecraft:deadbush', 'minecraft:podzol', 'minecraft:coarse_dirt', 'minecraft:hardened_clay', 'minecraft:sandstone', 'minecraft:clay', 'minecraft:seagrass', 'minecraft:kelp', 'minecraft:snow', 'minecraft:mycelium', 'minecraft:moss_block', 'minecraft:deepslate', 'minecraft:andesite', 'minecraft:diorite', 'minecraft:granite', 'minecraft:tuff', 'minecraft:mud', 'minecraft:poppy', 'minecraft:dandelion', 'minecraft:oak_log', 'minecraft:birch_log', 'minecraft:spruce_log', 'minecraft:jungle_log', 'minecraft:acacia_log', 'minecraft:dark_oak_log', 'minecraft:oak_leaves', 'minecraft:birch_leaves', 'minecraft:spruce_leaves', 'minecraft:jungle_leaves', 'minecraft:acacia_leaves', 'minecraft:dark_oak_leaves', 'minecraft:mangrove_leaves', 'minecraft:cherry_leaves', 'minecraft:azalea_leaves', 'minecraft:vine', 'minecraft:sweet_berry_bush', 'minecraft:large_fern', 'minecraft:sunflower', 'minecraft:rose_bush', 'minecraft:peony', 'minecraft:lilac', 'minecraft:cactus', 'minecraft:reeds', 'minecraft:ice', 'minecraft:packed_ice', 'minecraft:powder_snow', 'minecraft:red_sandstone', 'minecraft:orange_terracotta', 'minecraft:yellow_terracotta', 'minecraft:brown_terracotta', 'minecraft:red_terracotta', 'minecraft:white_terracotta', 'minecraft:light_gray_terracotta', 'minecraft:calcite', 'minecraft:dripstone_block', 'minecraft:copper_ore', 'minecraft:coal_ore', 'minecraft:iron_ore'] } },
    } });
    const tags = L.biomes.map((t) => ({ test: 'has_biome_tag', operator: '==', value: t }));
    json(join(BP, 'feature_rules', `lair_${L.hero}_rule.json`), { format_version: '1.13.0', 'minecraft:feature_rules': {
      description: { identifier: `${NS}:lair_${L.hero}_rule`, places_feature: `${NS}:lair_${L.hero}_feature` },
      conditions: { placement_pass: 'surface_pass', 'minecraft:biome_filter': [{ test: 'has_biome_tag', operator: '==', value: 'overworld' }, { any_of: tags }, ...(L.underwater ? [] : [{ test: 'has_biome_tag', operator: '!=', value: 'ocean' }, { test: 'has_biome_tag', operator: '!=', value: 'river' }])] },
      distribution: { iterations: 1, scatter_chance: { numerator: 1, denominator: LAIR_RARITY }, x: { distribution: 'uniform', extent: [0, 15] }, y: `q.above_top_solid(v.worldx, v.worldz) - ${FOUND}`, z: { distribution: 'uniform', extent: [0, 15] } },
    } });
    // Its chest: the hero's material and some treasure.
    json(join(BP, 'loot_tables', 'chests', `lair_${L.hero}.json`), { pools: [
      { rolls: 1, entries: [{ type: 'item', name: L.material === 'gamma_trousers' ? 'minecraft:emerald' : id(L.material), weight: 1, functions: [{ function: 'set_count', count: { min: 2, max: 5 } }] }] },
      { rolls: { min: 3, max: 6 }, entries: [['minecraft:iron_ingot', 10, 2, 6], ['minecraft:gold_ingot', 6, 1, 4], ['minecraft:diamond', 2, 1, 3], ['minecraft:emerald', 5, 1, 4], ['minecraft:golden_apple', 2, 1, 1], ['minecraft:experience_bottle', 4, 1, 4], ['minecraft:ender_pearl', 3, 1, 2], ['minecraft:bread', 6, 2, 5]].map(([name, weight, min, max]) => ({ type: 'item', name, weight, functions: [{ function: 'set_count', count: { min, max } }] })) },
    ] });
    lang.push(`entity.${BOSS}.${L.hero}.name=${L.boss}`);
  }
  // Thanos's vault: each chest an Infinity Stone (one of the six, at random), Titan ingots and gold.
  json(join(BP, 'loot_tables', 'chests', 'thanos_vault.json'), { pools: [
    { rolls: 1, entries: STONES.map(([k]) => ({ type: 'item', name: stoneId(k), weight: 1 })) },
    { rolls: 1, entries: [{ type: 'item', name: TITAN_INGOT, weight: 1, functions: [{ function: 'set_count', count: { min: 1, max: 3 } }] }] },
    { rolls: { min: 2, max: 4 }, entries: [['minecraft:gold_block', 3, 1, 2], ['minecraft:diamond', 3, 1, 3], ['minecraft:amethyst_shard', 6, 2, 8], ['minecraft:netherite_scrap', 1, 1, 1]].map(([name, weight, min, max]) => ({ type: 'item', name, weight, functions: [{ function: 'set_count', count: { min, max } }] })) },
  ] });

  // ---------- the mobs: the heroes as bosses, and their goons ----------
  const groups = (kind) => Object.fromEntries(LAIRS.map((L, i) => [`${NS}:${L.hero}`, {
    'minecraft:variant': { value: i },
    ...(kind === 'boss'
      ? { 'minecraft:health': { value: L.hp, max: L.hp }, 'minecraft:attack': { damage: L.thanos ? 12 : 8 }, 'minecraft:boss': { hud_range: 48, name: L.boss, should_darken_sky: !!L.thanos }, 'minecraft:movement': { value: L.ability === 'pounce' || L.ability === 'swarm' ? 0.34 : 0.28 } }
      : { 'minecraft:health': { value: L.thanos ? 30 : 22, max: L.thanos ? 30 : 22 }, 'minecraft:attack': { damage: L.thanos ? 5 : 3 }, 'minecraft:movement': { value: 0.25 } }),
    ...(L.hero === 'hellfire' ? { 'minecraft:fire_immune': {} } : {}),
    ...(L.underwater ? { 'minecraft:breathable': { breathes_water: true, breathes_air: true, suffocate_time: 0 }, 'minecraft:underwater_movement': { value: 0.1 }, 'minecraft:navigation.generic': { can_path_over_water: true, can_swim: true, can_walk: true, can_breach: true } } : {}),
  }]));
  const mob = (full, kind) => json(join(BP, 'entities', `${full.split(':')[1]}.json`), { format_version: '1.21.60', 'minecraft:entity': {
    description: { identifier: full, is_spawnable: false, is_summonable: true, is_experimental: false },
    component_groups: groups(kind),
    components: {
      'minecraft:type_family': { family: ['monster', 'mob', kind === 'boss' ? 'hero_boss' : 'hero_goon'] },
      'minecraft:health': { value: 20, max: 20 }, 'minecraft:attack': { damage: 3 }, 'minecraft:collision_box': { width: 0.6, height: 1.9 },
      'minecraft:movement': { value: 0.25 }, 'minecraft:movement.basic': {}, 'minecraft:jump.static': {}, 'minecraft:can_climb': {},
      'minecraft:navigation.walk': { can_path_over_water: true, avoid_damage_blocks: true, can_open_doors: true, can_pass_doors: true },
      'minecraft:physics': {}, 'minecraft:pushable': { is_pushable: true, is_pushable_by_piston: true }, 'minecraft:persistent': {},
      'minecraft:knockback_resistance': { value: kind === 'boss' ? 0.7 : 0.1 }, 'minecraft:nameable': {}, 'minecraft:experience_reward': { on_death: kind === 'boss' ? '100' : '6' },
      'minecraft:loot': { table: 'loot_tables/empty.json' },
      'minecraft:behavior.float': { priority: 0 },
      'minecraft:behavior.melee_attack': { priority: 2, speed_multiplier: 1.2, track_target: true },
      'minecraft:behavior.nearest_attackable_target': { priority: 1, must_see: false, reselect_targets: true, entity_types: [{ filters: { test: 'is_family', subject: 'other', value: 'player' }, max_dist: kind === 'boss' ? 32 : 20 }, { filters: { test: 'is_family', subject: 'other', value: 'irongolem' }, max_dist: 16 }] },
      'minecraft:behavior.hurt_by_target': { priority: 1 },
      'minecraft:behavior.random_stroll': { priority: 6, speed_multiplier: 0.8 }, 'minecraft:behavior.look_at_player': { priority: 7, look_distance: 8 }, 'minecraft:behavior.random_look_around': { priority: 8 },
      'minecraft:follow_range': { value: 40, max: 48 },
    },
    events: Object.fromEntries(LAIRS.map((L) => [`${NS}:as_${L.hero}`, { add: { component_groups: [`${NS}:${L.hero}`] } }])),
  } });
  mob(BOSS, 'boss'); mob(GOON, 'goon');
  // Skins: each hero's suit (and their goons' darker one), the player layout.
  for (const L of LAIRS) { write(`textures/entity/heroes/${L.hero}.png`, ART.heroSkin(L.hero)); write(`textures/entity/heroes/${L.hero}_goon.png`, ART.heroSkin(L.hero, { goon: true })); }
  const client = (full, goon) => json(join(RP, 'entity', `${full.split(':')[1]}.entity.json`), { format_version: '1.10.0', 'minecraft:client_entity': { description: {
    identifier: full, materials: { default: 'entity_alphatest' }, enable_attachables: true,
    textures: Object.fromEntries(LAIRS.map((L, i) => [`v${i}`, `textures/entity/heroes/${L.hero}${goon ? '_goon' : ''}`])),
    geometry: { default: goon ? 'geometry.zombie' : 'geometry.humanoid.custom' },
    scripts: { pre_animation: ['v.tcos0 = (Math.cos(query.modified_distance_moved * 38.17) * query.modified_move_speed) * 57.3;'], animate: ['look_at_target', 'move', 'bob', ...(goon ? ['zombie_arms'] : []), { attack: 'v.attack_time > 0.0' }] },
    animations: { look_at_target: 'animation.common.look_at_target', move: 'animation.humanoid.move', bob: 'animation.humanoid.bob', attack: 'animation.humanoid.attack.rotations', ...(goon ? { zombie_arms: 'animation.zombie.attack_bare_hand' } : {}) },
    render_controllers: [`controller.render.${NS}.heroes`],
    spawn_egg: { base_color: goon ? '#3a3a3a' : '#d6a632', overlay_color: goon ? '#aa2222' : '#3a2a4a' },
  } } });
  client(BOSS, false); client(GOON, true);
  json(join(RP, 'render_controllers', 'heroes.render_controllers.json'), { format_version: '1.10.0', render_controllers: { [`controller.render.${NS}.heroes`]: {
    arrays: { textures: { 'Array.skins': LAIRS.map((_, i) => `Texture.v${i}`) } }, geometry: 'Geometry.default', materials: [{ '*': 'Material.default' }], textures: ['Array.skins[query.variant]'],
  } } });
  lang.push(`entity.${BOSS}.name=Hero`, `entity.${GOON}.name=Goon`, `item.spawn_egg.entity.${BOSS}.name=Spawn Hero Boss`, `item.spawn_egg.entity.${GOON}.name=Spawn Goon`);

  // ---------- items: the Gauntlet, the stones, the Lair Map, the Titan ingot ----------
  const gem = (hex) => { const c = hexHsl(hex); return R({ h: c.h, s: Math.max(0.7, c.s), l: 0.5 }); };
  const STONE = ['................', '................', '................', '................', '......aaaa......', '.....aaaaaa.....', '....abbaaaaa....', '....abbaaaaa....', '....aaaaaaam....', '....aaaaaaam....', '.....aaaaam.....', '......mmmm......', '................', '................', '................', '................'];
  for (const [k, name, hex] of STONES) {
    const r = gem(hex); saveItem(stoneId(k), ART.icon(ART.VANILLA_SHAPES.gem, { m: r })); void STONE;
    item(stoneId(k), name, { 'minecraft:max_stack_size': 1, 'minecraft:rarity': 'epic', 'minecraft:glint': true });
  }
  const GLOVE = ['................', '....g.g.g.g.....', '....g.g.g.g.....', '....ggggggg.....', '...gsgmgrgg.....', '...ggggggggg....', '...ggpggtggg....', '...gggggggggg...', '....gggoggggg...', '....ggggggggg...', '.....ggggggg....', '.....hhhhhhh....', '.....hhhhhhh....', '.....hhhhhhh....', '................', '................'];
  const stoneCol = Object.fromEntries(STONES.map(([k, , hex]) => [k, gem(hex)]));
  saveItem(GAUNTLET, ART.icon(ART.VANILLA_SHAPES.glove, { g: R({ h: 44, s: 0.78, l: 0.52 }), h: R({ h: 44, s: 0.65, l: 0.38 }), s: stoneCol.space, m: stoneCol.mind, r: stoneCol.reality, p: stoneCol.power, t: stoneCol.time, o: stoneCol.soul }));
  item(GAUNTLET, 'Infinity Gauntlet', { 'minecraft:max_stack_size': 1, 'minecraft:rarity': 'epic', 'minecraft:hand_equipped': true, 'minecraft:allow_off_hand': true });
  const MAP = ['................', '..pppppppppppp..', '..pqqqqqqqqqqp..', '..pqqqqrqqqqqp..', '..pqqqrrrqqqqp..', '..pqqqqrqqqqqp..', '..pqqqqqqqqqqp..', '..pqqqqqqqxqqp..', '..pqqqqqqxxxqp..', '..pqqqqqqqxqqp..', '..pqqqqqqqqqqp..', '..pqqqqqqqqqqp..', '..pppppppppppp..', '................', '................', '................'];
  saveItem(LAIR_MAP, ART.icon(ART.VANILLA_SHAPES.parchment, { p: R({ h: 32, s: 0.45, l: 0.42 }), q: R({ h: 40, s: 0.45, l: 0.74, spread: 0.35 }), w: R({ h: 95, s: 0.3, l: 0.5 }), x: R({ h: 270, s: 0.6, l: 0.45 }) })); void MAP; void GLOVE;
  item(LAIR_MAP, 'Lair Map', { 'minecraft:max_stack_size': 1, 'minecraft:rarity': 'rare' });
  item(TITAN_INGOT, 'Titan Ingot', { 'minecraft:rarity': 'epic' });
  saveItem(TITAN_INGOT, ART.icon(ART.SHAPES.ingot, { m: R({ h: 40, s: 0.72, l: 0.5 }) }));
  void suitDrop;
  return { lang, blocks };
}
