// The Superheroes lairs' buildings (3.1.0): from a single building to an outpost or a walled town, each from its
// hero's own four blocks and a palette of vanilla ones for variety, built from a few pieces (houses, towers, walls,
// plazas, lamp posts, gardens, craters, stepped temples, ruins). Only blocks that need no states are used, besides
// chests and ladders (given theirs). → { size, get(x, y, z), chests, core }
export const F = 5; // (five layers of foundation under the ground floor)

/** Each hero's vanilla blocks: second and third stones, floors, glass, a light, a roof, an accent and decorations. */
export const VANILLA = {
  doom: { stone2: 'minecraft:deepslate_bricks', stone3: 'minecraft:cracked_deepslate_bricks', floor: 'minecraft:polished_deepslate', floor2: 'minecraft:deepslate_tiles', glass: 'minecraft:green_stained_glass', light: 'minecraft:glowstone', roof: 'minecraft:dark_prismarine', accent: 'minecraft:emerald_block', deco: ['minecraft:iron_bars', 'minecraft:green_carpet', 'minecraft:bookshelf', 'minecraft:smithing_table'] },
  vibranium: { stone2: 'minecraft:polished_blackstone_bricks', stone3: 'minecraft:blackstone', floor: 'minecraft:polished_blackstone', floor2: 'minecraft:chiseled_polished_blackstone', glass: 'minecraft:purple_stained_glass', light: 'minecraft:shroomlight', roof: 'minecraft:purple_terracotta', accent: 'minecraft:amethyst_block', deco: ['minecraft:purple_carpet', 'minecraft:tinted_glass', 'minecraft:moss_block', 'minecraft:poppy'] },
  adamantium: { stone2: 'minecraft:polished_andesite', stone3: 'minecraft:smooth_stone', floor: 'minecraft:gray_concrete', floor2: 'minecraft:light_gray_concrete', glass: 'minecraft:tinted_glass', light: 'minecraft:redstone_lamp', roof: 'minecraft:iron_block', accent: 'minecraft:yellow_concrete', deco: ['minecraft:iron_bars', 'minecraft:anvil', 'minecraft:blue_carpet', 'minecraft:target'] },
  hyperforged: { stone2: 'minecraft:light_gray_concrete', stone3: 'minecraft:white_concrete', floor: 'minecraft:smooth_quartz', floor2: 'minecraft:quartz_bricks', glass: 'minecraft:light_blue_stained_glass', light: 'minecraft:sea_lantern', roof: 'minecraft:iron_block', accent: 'minecraft:gold_block', deco: ['minecraft:gray_stained_glass', 'minecraft:red_carpet', 'minecraft:lodestone', 'minecraft:crafting_table'] },
  captain: { stone2: 'minecraft:stone_bricks', stone3: 'minecraft:cracked_stone_bricks', floor: 'minecraft:smooth_stone', floor2: 'minecraft:gray_concrete', glass: 'minecraft:glass', light: 'minecraft:glowstone', roof: 'minecraft:blue_concrete', accent: 'minecraft:red_concrete', deco: ['minecraft:white_concrete', 'minecraft:blue_carpet', 'minecraft:target', 'minecraft:fletching_table'] },
  uru: { stone2: 'minecraft:quartz_bricks', stone3: 'minecraft:chiseled_quartz_block', floor: 'minecraft:smooth_quartz', floor2: 'minecraft:gold_block', glass: 'minecraft:yellow_stained_glass', light: 'minecraft:glowstone', roof: 'minecraft:gold_block', accent: 'minecraft:lapis_block', deco: ['minecraft:yellow_carpet', 'minecraft:red_carpet', 'minecraft:bookshelf', 'minecraft:lightning_rod'] },
  spider: { stone2: 'minecraft:brick_block', stone3: 'minecraft:mud_bricks', floor: 'minecraft:dark_oak_planks', floor2: 'minecraft:spruce_planks', glass: 'minecraft:red_stained_glass', light: 'minecraft:glowstone', roof: 'minecraft:black_concrete', accent: 'minecraft:red_concrete', deco: ['minecraft:web', 'minecraft:blue_wool', 'minecraft:red_wool', 'minecraft:bookshelf'] },
  pym: { stone2: 'minecraft:white_concrete', stone3: 'minecraft:light_gray_concrete', floor: 'minecraft:smooth_quartz', floor2: 'minecraft:light_gray_concrete', glass: 'minecraft:glass', light: 'minecraft:sea_lantern', roof: 'minecraft:gray_concrete', accent: 'minecraft:red_concrete', deco: ['minecraft:honeycomb_block', 'minecraft:dirt', 'minecraft:crafting_table', 'minecraft:red_carpet'] },
  mystic: { stone2: 'minecraft:brick_block', stone3: 'minecraft:mud_bricks', floor: 'minecraft:dark_oak_planks', floor2: 'minecraft:spruce_planks', glass: 'minecraft:light_blue_stained_glass', light: 'minecraft:glowstone', roof: 'minecraft:dark_prismarine', accent: 'minecraft:gold_block', deco: ['minecraft:bookshelf', 'minecraft:enchanting_table', 'minecraft:red_carpet', 'minecraft:lectern'] },
  hellfire: { stone2: 'minecraft:polished_blackstone_bricks', stone3: 'minecraft:cracked_polished_blackstone_bricks', floor: 'minecraft:blackstone', floor2: 'minecraft:netherrack', glass: 'minecraft:orange_stained_glass', light: 'minecraft:shroomlight', roof: 'minecraft:nether_brick', accent: 'minecraft:magma', deco: ['minecraft:gilded_blackstone', 'minecraft:soul_sand', 'minecraft:magma', 'minecraft:coal_block'] },
  atlantean: { stone2: 'minecraft:prismarine_bricks', stone3: 'minecraft:prismarine', floor: 'minecraft:dark_prismarine', floor2: 'minecraft:prismarine_bricks', glass: 'minecraft:cyan_stained_glass', light: 'minecraft:sea_lantern', roof: 'minecraft:dark_prismarine', accent: 'minecraft:gold_block', deco: ['minecraft:sea_lantern', 'minecraft:sponge', 'minecraft:gold_block', 'minecraft:prismarine'] },
  hulk: { stone2: 'minecraft:gray_concrete', stone3: 'minecraft:cracked_stone_bricks', floor: 'minecraft:smooth_stone', floor2: 'minecraft:lime_concrete', glass: 'minecraft:lime_stained_glass', light: 'minecraft:sea_lantern', roof: 'minecraft:purple_concrete', accent: 'minecraft:lime_concrete', deco: ['minecraft:slime', 'minecraft:iron_bars', 'minecraft:green_carpet', 'minecraft:moss_block'] },
  loki: { stone2: 'minecraft:polished_deepslate', stone3: 'minecraft:deepslate_tiles', floor: 'minecraft:dark_prismarine', floor2: 'minecraft:emerald_block', glass: 'minecraft:green_stained_glass', light: 'minecraft:verdant_froglight', roof: 'minecraft:gold_block', accent: 'minecraft:emerald_block', deco: ['minecraft:gold_block', 'minecraft:bookshelf', 'minecraft:green_carpet', 'minecraft:blue_ice'] },
  hydra: { stone2: 'minecraft:gray_concrete', stone3: 'minecraft:cracked_stone_bricks', floor: 'minecraft:polished_andesite', floor2: 'minecraft:red_concrete', glass: 'minecraft:red_stained_glass', light: 'minecraft:sea_lantern', roof: 'minecraft:black_concrete', accent: 'minecraft:red_nether_brick', deco: ['minecraft:iron_bars', 'minecraft:barrel', 'minecraft:crafting_table', 'minecraft:red_carpet'] },
  ultron: { stone2: 'minecraft:iron_block', stone3: 'minecraft:light_gray_concrete', floor: 'minecraft:polished_deepslate', floor2: 'minecraft:gray_concrete', glass: 'minecraft:red_stained_glass', light: 'minecraft:redstone_lamp', roof: 'minecraft:gray_concrete', accent: 'minecraft:redstone_block', deco: ['minecraft:iron_block', 'minecraft:observer', 'minecraft:piston', 'minecraft:hopper'] },
  symbiote: { stone2: 'minecraft:obsidian', stone3: 'minecraft:blackstone', floor: 'minecraft:sculk', floor2: 'minecraft:black_concrete', glass: 'minecraft:black_stained_glass', light: 'minecraft:ochre_froglight', roof: 'minecraft:black_concrete', accent: 'minecraft:white_concrete', deco: ['minecraft:sculk', 'minecraft:sculk_vein', 'minecraft:web', 'minecraft:bone_block'] },
  titan: { stone2: 'minecraft:obsidian', stone3: 'minecraft:crying_obsidian', floor: 'minecraft:purpur_block', floor2: 'minecraft:end_bricks', glass: 'minecraft:purple_stained_glass', light: 'minecraft:shroomlight', roof: 'minecraft:gold_block', accent: 'minecraft:amethyst_block', deco: ['minecraft:purple_carpet', 'minecraft:gold_block', 'minecraft:end_rod', 'minecraft:amethyst_block'] },
};
/** Each lair's size (x, y, z), shape and scale. */
export const PLANS = {
  doom: { size: [31, 26, 31], scale: 'town' }, vibranium: { size: [29, 24, 29], scale: 'outpost' }, adamantium: { size: [25, 18, 25], scale: 'outpost' },
  hyperforged: { size: [21, 58, 21], scale: 'tower' }, captain: { size: [27, 32, 27], scale: 'outpost' }, uru: { size: [29, 28, 29], scale: 'town' },
  spider: { size: [15, 36, 15], scale: 'building' }, pym: { size: [17, 15, 17], scale: 'building' }, mystic: { size: [17, 26, 17], scale: 'building' },
  hellfire: { size: [21, 17, 21], scale: 'building' }, atlantean: { size: [25, 22, 25], scale: 'outpost' }, hulk: { size: [25, 17, 25], scale: 'outpost' },
  titan: { size: [33, 32, 33], scale: 'town' },
  loki: { size: [25, 30, 25], scale: 'outpost' }, hydra: { size: [27, 20, 27], scale: 'outpost' }, ultron: { size: [25, 22, 25], scale: 'outpost' }, symbiote: { size: [23, 18, 23], scale: 'outpost' },
};
const hash = (x, y, z, k = 0) => { let n = (x * 374761393 + y * 668265263 + z * 1442695041 + k * 2147483647) | 0; n = (n ^ (n >>> 13)) * 1274126177; return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };

function grid([sx, sy, sz]) {
  const cells = new Map(); const chests = []; let core = null;
  const g = {
    sx, sy, sz, cells, chests,
    set(x, y, z, v) { if (v == null) return; if (x < 0 || y < 0 || z < 0 || x >= sx || y >= sy || z >= sz) return; cells.set(`${x},${y},${z}`, typeof v === 'string' ? { name: v } : v); },
    get: (x, y, z) => cells.get(`${x},${y},${z}`),
    fill(x0, y0, z0, x1, y1, z1, v) { for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++) g.set(x, y, z, typeof v === 'function' ? v(x, y, z) : v); },
    chest(x, y, z, loot, dir = 'south') { g.set(x, y, z, { name: 'minecraft:chest', states: { 'minecraft:cardinal_direction': dir } }); chests.push({ x, y, z, loot }); },
    core(x, y, z, block) { g.set(x, y, z, block); core = { x, y, z }; },
    get coreAt() { return core; },
  };
  return g;
}

// ---------- the pieces ----------
/** The ground under it all, and a floor over it (two blocks in a pattern). */
function foundation(g, P) { g.fill(0, 0, 0, g.sx - 1, F - 1, g.sz - 1, (x, y, z) => (y === F - 1 ? (hash(x, y, z) > 0.85 ? P.stone2 : P.bricks) : P.stone2)); }
function plaza(g, P, x0, z0, x1, z1) { g.fill(x0, F - 1, z0, x1, F - 1, z1, (x, y, z) => ((x + z) % 4 === 0 ? P.floor2 : P.floor)); }
/** A house: walls with corner pillars and a base course, a window band, a door, a lamp and something inside; a roof. */
function house(g, P, x0, z0, w, d, h, { roof = 'flat', door = 'south', inside = P.inside, deco = 0, glass = P.glass } = {}) {
  const x1 = x0 + w - 1; const z1 = z0 + d - 1; const y0 = F; const y1 = F + h - 1;
  g.fill(x0, y0 - 1, z0, x1, y0 - 1, z1, P.floor);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
    const edgeX = x === x0 || x === x1; const edgeZ = z === z0 || z === z1;
    if (!edgeX && !edgeZ) { g.set(x, y, z, inside); continue; }
    const corner = edgeX && edgeZ; const band = y === y0 + 1 || y === y0 + 2;
    const along = edgeZ ? x : z; const win = band && !corner && along % 2 === 1 && h >= 4;
    g.set(x, y, z, corner ? P.plating : y === y0 ? P.stone2 : y === y1 ? P.plating : win ? glass : hash(x, y, z, 3) > 0.9 ? P.stone3 : P.bricks);
  }
  const dx = Math.floor((x0 + x1) / 2); const dz = Math.floor((z0 + z1) / 2);
  const doorAt = { south: [dx, z1], north: [dx, z0], east: [x1, dz], west: [x0, dz] }[door];
  g.set(doorAt[0], y0, doorAt[1], inside); g.set(doorAt[0], y0 + 1, doorAt[1], inside);
  g.set(dx, y1 - 1, dz, P.lamp);
  if (w > 3 && d > 3) g.set(x0 + 1, y0, z0 + 1, P.deco[deco % P.deco.length]);
  if (roof === 'flat') { g.fill(x0, y1 + 1, z0, x1, y1 + 1, z1, P.roof); for (let x = x0; x <= x1; x += 2) { g.set(x, y1 + 2, z0, P.bricks); g.set(x, y1 + 2, z1, P.bricks); } for (let z = z0; z <= z1; z += 2) { g.set(x0, y1 + 2, z, P.bricks); g.set(x1, y1 + 2, z, P.bricks); } }
  else { // a stepped pyramid roof
    for (let k = 0; ; k++) { const a = x0 + k; const b = x1 - k; const c = z0 + k; const e = z1 - k; if (a > b || c > e) break; g.fill(a, y1 + 1 + k, c, b, y1 + 1 + k, e, k % 2 ? P.plating : P.roof); if (a + 1 <= b - 1 && c + 1 <= e - 1) g.fill(a + 1, y1 + 1 + k, c + 1, b - 1, y1 + 1 + k, e - 1, inside); }
  }
}
/** A square tower with arrow slits, a ladder up its inside, and a top (battlements, a spire or a beacon of light). */
function tower(g, P, cx, cz, half, h, { top = 'battlements', ladder = true } = {}) {
  const x0 = cx - half; const x1 = cx + half; const z0 = cz - half; const z1 = cz + half;
  for (let y = F; y < F + h; y++) for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
    const edge = x === x0 || x === x1 || z === z0 || z === z1; const corner = (x === x0 || x === x1) && (z === z0 || z === z1);
    if (!edge) { g.set(x, y, z, P.inside); continue; }
    const slit = !corner && (y - F) % 4 === 2 && (x === cx || z === cz);
    g.set(x, y, z, corner ? P.plating : slit ? P.glass : (y - F) % 6 === 5 ? P.stone2 : P.bricks);
  }
  g.fill(x0 + 1, F + h - 1, z0 + 1, x1 - 1, F + h - 1, z1 - 1, P.floor);
  if (ladder) for (let y = F; y < F + h; y++) g.set(x1 - 1, y, z1 - 1, { name: 'minecraft:ladder', states: { facing_direction: 2 } });
  if (ladder) g.set(x1 - 1, F + h - 1, z1 - 1, P.inside);
  const t = F + h;
  if (top === 'battlements') { for (let x = x0; x <= x1; x++) for (const z of [z0, z1]) if ((x - x0) % 2 === 0) g.set(x, t, z, P.bricks); for (let z = z0; z <= z1; z++) for (const x of [x0, x1]) if ((z - z0) % 2 === 0) g.set(x, t, z, P.bricks); for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) g.set(x, t + 1, z, P.lamp); }
  if (top === 'spire') { for (let k = 0; k <= half; k++) g.fill(x0 + k, t + k, z0 + k, x1 - k, t + k, z1 - k, k === half ? P.lamp : P.roof); }
  if (top === 'beacon') { g.set(cx, t, cz, P.accent); g.set(cx, t + 1, cz, P.lamp); }
}
/** A wall all round, battlemented, a gate in the south side, lamps along its top. */
function walls(g, P, x0, z0, x1, z1, h) {
  for (let y = F; y < F + h; y++) { for (let x = x0; x <= x1; x++) { g.set(x, y, z0, y === F ? P.stone2 : P.bricks); g.set(x, y, z1, y === F ? P.stone2 : P.bricks); } for (let z = z0; z <= z1; z++) { g.set(x0, y, z, y === F ? P.stone2 : P.bricks); g.set(x1, y, z, y === F ? P.stone2 : P.bricks); } }
  for (let x = x0; x <= x1; x += 2) { g.set(x, F + h, z0, P.bricks); g.set(x, F + h, z1, P.bricks); }
  for (let z = z0; z <= z1; z += 2) { g.set(x0, F + h, z, P.bricks); g.set(x1, F + h, z, P.bricks); }
  for (let x = x0 + 4; x < x1; x += 6) { g.set(x, F + h, z0, P.lamp); g.set(x, F + h, z1, P.lamp); }
  const mid = Math.floor((x0 + x1) / 2); g.fill(mid - 1, F, z1, mid + 1, F + 2, z1, P.inside); g.set(mid - 2, F + 3, z1, P.plating); g.set(mid + 2, F + 3, z1, P.plating); g.fill(mid - 1, F + 3, z1, mid + 1, F + 3, z1, P.plating);
}
const lampPost = (g, P, x, z, h = 3) => { for (let y = F; y < F + h; y++) g.set(x, y, z, P.plating); g.set(x, F + h, z, P.light); };
const garden = (g, P, x0, z0, x1, z1) => { g.fill(x0, F - 1, z0, x1, F - 1, z1, 'minecraft:moss_block'); for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) if (hash(x, 1, z, 9) > 0.55) g.set(x, F, z, hash(x, 2, z, 4) > 0.5 ? 'minecraft:poppy' : 'minecraft:dandelion'); };
/** A stepped temple: a hall inside its lower steps, a shrine with a light on top. */
function temple(g, P, cx, cz, half, steps) {
  for (let k = 0; k < steps; k++) { const a = half - k; g.fill(cx - a, F + k * 2, cz - a, cx + a, F + k * 2 + 1, cz + a, (x, y, z) => (k % 2 ? P.plating : (Math.abs(x - cx) === a || Math.abs(z - cz) === a) && hash(x, y, z, 5) > 0.8 ? P.stone3 : P.bricks)); }
  const r = Math.max(2, half - 2); g.fill(cx - r, F, cz - r, cx + r, F + 4, cz + r, P.inside); g.fill(cx - r, F - 1, cz - r, cx + r, F - 1, cz + r, P.floor);
  g.fill(cx - 1, F, cz + r, cx + 1, F + 2, cz + half, P.inside);
  for (const [x, z] of [[cx - r, cz - r], [cx + r, cz - r], [cx - r, cz + r], [cx + r, cz + r]]) { g.fill(x, F, z, x, F + 4, z, P.plating); g.set(x, F + 3, z, P.lamp); }
  const t = F + steps * 2; g.set(cx, t, cz, P.accent); g.set(cx, t + 1, cz, P.light);
}
/** Ruin: some of the walls fallen (air) or cracked. */
const ruin = (g, P, chance) => { for (const [k, v] of [...g.cells]) { const [x, y, z] = k.split(',').map(Number); if (y <= F || !v || v.name === P.inside || /chest|core|ladder/.test(v.name)) continue; const r = hash(x, y, z, 17); if (r < chance * (y - F) / 10) g.set(x, y, z, P.inside); else if (r < chance) g.set(x, y, z, P.stone3); } };
/** A crater: a bowl dug into the ground round a glowing pool. */
function crater(g, P, cx, cz, r) {
  for (let x = cx - r; x <= cx + r; x++) for (let z = cz - r; z <= cz + r; z++) {
    const d = Math.hypot(x - cx, z - cz); if (d > r) continue; const depth = Math.round(3 * (1 - d / r)) + 1;
    for (let y = F - depth; y < F + 2; y++) g.set(x, y, z, 'minecraft:air');
    g.set(x, F - depth - 1, z, d < r * 0.4 ? P.glass : d < r * 0.7 ? P.accent : P.stone3); if (d < r * 0.4) g.set(x, F - depth - 2, z, P.light);
  }
}

// ---------- each hero's lair ----------
const LAYOUTS = {
  // Castle Doom: walls and four towers round a courtyard, the keep and its throne room in the middle, houses inside.
  doom(g, P, L) {
    plaza(g, P, 1, 1, 29, 29); walls(g, P, 0, 0, 30, 30, 7);
    for (const [x, z] of [[2, 2], [28, 2], [2, 28], [28, 28]]) tower(g, P, x, z, 2, 13);
    house(g, P, 10, 9, 11, 11, 10, { door: 'south', deco: 2 }); tower(g, P, 10, 9, 1, 14, { top: 'spire', ladder: false }); tower(g, P, 20, 9, 1, 14, { top: 'spire', ladder: false });
    g.fill(12, F - 1, 11, 18, F - 1, 17, P.deco[1] === 'minecraft:green_carpet' ? P.floor2 : P.floor); g.fill(13, F, 12, 17, F, 16, 'minecraft:green_carpet'); g.set(15, F, 11, P.accent); g.set(14, F, 11, P.accent); g.set(16, F, 11, P.accent);
    g.core(15, F, 12, P.core);
    for (const [x, z] of [[4, 18], [4, 23], [23, 18], [23, 23]]) house(g, P, x, z, 5, 4, 4, { roof: 'pyramid', door: x < 15 ? 'east' : 'west', deco: x + z });
    for (const [x, z] of [[8, 25], [22, 25], [8, 5], [22, 5]]) lampPost(g, P, x, z);
    g.chest(11, F, 18, L.loot); g.chest(19, F, 18, L.loot); g.chest(5, F, 20, L.loot, 'east');
  },
  // A Wakandan temple and four round-roofed huts, gardens and a glowing vibranium mound.
  vibranium(g, P, L) {
    plaza(g, P, 0, 0, 28, 28); temple(g, P, 14, 12, 7, 5);
    for (const [x, z] of [[1, 1], [22, 1], [1, 22], [22, 22]]) house(g, P, x, z, 6, 6, 4, { roof: 'pyramid', door: z < 14 ? 'south' : 'north', deco: x });
    garden(g, P, 9, 22, 19, 27); for (let z = 20; z <= 28; z++) g.set(14, F - 1, z, P.floor2);
    g.fill(4, F, 12, 6, F, 14, P.accent); g.set(5, F + 1, 13, P.lamp); g.fill(22, F, 12, 24, F, 14, P.accent); g.set(23, F + 1, 13, P.lamp);
    g.core(14, F, 12, P.core); g.chest(11, F, 9, L.loot, 'east'); g.chest(3, F, 3, L.loot);
  },
  // The Weapon X bunker: a low concrete bunker with cells, a fence of bars, two guard towers and a helipad.
  adamantium(g, P, L) {
    plaza(g, P, 0, 0, 24, 24);
    for (let x = 0; x <= 24; x++) for (const z of [0, 24]) for (let y = F; y < F + 3; y++) g.set(x, y, z, 'minecraft:iron_bars');
    for (let z = 0; z <= 24; z++) for (const x of [0, 24]) for (let y = F; y < F + 3; y++) g.set(x, y, z, 'minecraft:iron_bars');
    g.fill(11, F, 24, 13, F + 2, 24, P.inside);
    house(g, P, 5, 6, 15, 11, 6, { door: 'south', glass: P.glass, deco: 1 });
    for (let x = 7; x <= 17; x += 3) { for (let y = F; y < F + 3; y++) g.set(x, y, 8, 'minecraft:iron_bars'); g.set(x, F, 7, P.accent); }
    g.fill(5, F + 6, 6, 19, F + 6, 16, P.roof);
    for (const [x, z] of [[2, 2], [22, 2]]) tower(g, P, x, z, 1, 9, { top: 'beacon' });
    g.fill(2, F - 1, 18, 8, F - 1, 23, P.plating); for (const [x, z] of [[2, 18], [8, 18], [2, 23], [8, 23]]) g.set(x, F, z, P.light);
    g.fill(4, F - 1, 20, 6, F - 1, 20, P.accent); g.fill(4, F - 1, 22, 6, F - 1, 22, P.accent); g.set(4, F - 1, 21, P.accent); g.set(6, F - 1, 21, P.accent);
    g.core(12, F, 12, P.core); g.chest(18, F, 15, L.loot, 'west'); g.chest(6, F, 15, L.loot, 'east');
  },
  // Avengers Tower: a glass skyscraper on a lobby, floors every five, the "A" high on its face, a landing pad on top.
  hyperforged(g, P, L) {
    plaza(g, P, 0, 0, 20, 20); house(g, P, 0, 0, 21, 21, 6, { door: 'south', glass: P.glass, deco: 3 });
    g.fill(8, F, 20, 12, F + 3, 20, P.glass); g.fill(9, F, 20, 11, F + 2, 20, P.inside);
    const top = F + 46;
    for (let y = F + 6; y <= top; y++) for (let x = 3; x <= 17; x++) for (let z = 3; z <= 17; z++) {
      const edge = x === 3 || x === 17 || z === 3 || z === 17; const corner = (x === 3 || x === 17) && (z === 3 || z === 17);
      const floor = (y - F - 6) % 5 === 0;
      if (!edge) { g.set(x, y, z, floor ? P.floor : P.inside); continue; }
      g.set(x, y, z, corner ? P.plating : floor ? P.stone2 : (x + z) % 5 === 0 ? P.deco[0] : P.glass);
    }
    for (let y = F + 6; y < top; y++) g.set(16, y, 16, { name: 'minecraft:ladder', states: { facing_direction: 2 } });
    for (let y = F + 6; y <= top; y += 5) { g.set(16, y, 16, { name: 'minecraft:ladder', states: { facing_direction: 2 } }); g.set(10, y + 4, 10, P.light); }
    // The "A" on the north face, near the top.
    const A = ['..#..', '.#.#.', '#...#', '#####', '#...#', '#...#']; A.forEach((row, r) => [...row].forEach((c, k) => { if (c === '#') g.set(8 + k, top - 3 - r, 3, P.lamp); }));
    g.fill(2, top + 1, 2, 18, top + 1, 18, P.plating); for (const [x, z] of [[2, 2], [18, 2], [2, 18], [18, 18], [10, 2], [10, 18], [2, 10], [18, 10]]) g.set(x, top + 2, z, P.light);
    g.fill(7, top + 1, 7, 13, top + 1, 13, P.stone3); g.set(10, top + 1, 10, P.accent);
    for (let y = top + 2; y <= top + 8; y++) g.set(17, y, 17, 'minecraft:iron_block'); g.set(17, top + 9, 17, P.lamp);
    g.core(10, F, 10, P.core); g.chest(2, F, 2, L.loot); g.chest(11, top + 2, 11, L.loot);
  },
  // A S.H.I.E.L.D. outpost: a watchtower like a pillager outpost's, barracks, a target range, a flag.
  captain(g, P, L) {
    plaza(g, P, 0, 0, 26, 26); tower(g, P, 13, 13, 4, 22);
    const t = F + 22; g.fill(8, t, 8, 18, t, 18, P.floor);
    for (let x = 8; x <= 18; x++) for (const z of [8, 18]) g.set(x, t + 1, z, (x % 2) ? P.bricks : P.stone2);
    for (let z = 8; z <= 18; z++) for (const x of [8, 18]) g.set(x, t + 1, z, (z % 2) ? P.bricks : P.stone2);
    for (let y = t + 1; y <= t + 6; y++) g.set(9, y, 9, 'minecraft:iron_block');
    const FLAG = ['rrwwrr', 'bbwwrr', 'bbrrww', 'rrwwrr']; FLAG.forEach((row, r) => [...row].forEach((c, k) => g.set(10 + k, t + 6 - r, 9, { r: P.accent, w: P.deco[0], b: P.roof }[c])));
    for (const [x, z] of [[1, 1], [1, 19], [19, 19]]) house(g, P, x, z, 7, 6, 4, { door: z < 13 ? 'south' : 'north', deco: x + z });
    for (const x of [20, 22, 24]) { g.set(x, F, 3, 'minecraft:target'); g.set(x, F + 1, 3, 'minecraft:target'); }
    for (const [x, z] of [[6, 12], [20, 12], [13, 24]]) lampPost(g, P, x, z);
    g.core(11, F, 11, P.core); g.chest(15, F, 15, L.loot, 'west'); g.chest(11, t + 1, 11, L.loot);
  },
  // Asgard: a great hall with a stepped golden roof, towers crowned with lightning rods, and the Bifröst leading out.
  uru(g, P, L) {
    plaza(g, P, 1, 1, 27, 27); house(g, P, 8, 4, 13, 19, 8, { roof: 'pyramid', door: 'south', deco: 2 });
    for (let z = 6; z <= 20; z += 4) { g.fill(10, F, z, 10, F + 6, z, P.plating); g.fill(18, F, z, 18, F + 6, z, P.plating); }
    g.fill(13, F, 5, 15, F, 7, P.accent); g.set(14, F + 1, 5, P.light);
    for (const [x, z] of [[3, 3], [25, 3], [3, 25], [25, 25]]) { tower(g, P, x, z, 2, 14); g.set(x, F + 15, z, 'minecraft:lightning_rod'); }
    const RAINBOW = ['minecraft:red_stained_glass', 'minecraft:orange_stained_glass', 'minecraft:yellow_stained_glass', 'minecraft:lime_stained_glass', 'minecraft:light_blue_stained_glass', 'minecraft:blue_stained_glass', 'minecraft:purple_stained_glass'];
    for (let z = 23; z <= 28; z++) RAINBOW.forEach((b, k) => g.set(11 + k, F - 1, z, b));
    g.core(14, F, 8, P.core); g.chest(9, F, 20, L.loot, 'east'); g.chest(19, F, 20, L.loot, 'west');
  },
  // A tall web-hung tower over a walled yard.
  spider(g, P, L) {
    plaza(g, P, 0, 0, 14, 14); walls(g, P, 0, 0, 14, 14, 3); tower(g, P, 7, 7, 4, 28, { top: 'battlements' });
    for (let y = F + 1; y < F + 28; y++) for (let x = 4; x <= 10; x++) for (let z = 4; z <= 10; z++) if (g.get(x, y, z)?.name === P.inside && hash(x, y, z, 11) > 0.9) g.set(x, y, z, 'minecraft:web');
    for (const [x, z] of [[1, 1], [13, 1], [1, 13], [13, 13]]) g.set(x, F, z, 'minecraft:web');
    g.core(7, F, 7, P.core); g.chest(5, F + 27, 5, L.loot);
  },
  // Pym's lab: a clean lab with a skylight, an ant farm, glowing tanks.
  pym(g, P, L) {
    plaza(g, P, 0, 0, 16, 16); house(g, P, 2, 2, 13, 13, 7, { door: 'south', deco: 2 });
    g.fill(5, F + 7, 5, 11, F + 7, 11, P.glass);
    g.fill(3, F, 3, 7, F + 3, 3, P.glass); g.fill(4, F, 3, 6, F + 2, 3, (x, y) => (y % 2 ? 'minecraft:dirt' : 'minecraft:honeycomb_block'));
    for (const x of [9, 11, 13]) { g.set(x, F, 3, P.glass); g.set(x, F + 1, 3, P.light); g.set(x, F + 2, 3, P.glass); }
    g.core(8, F, 8, P.core); g.chest(12, F, 12, L.loot, 'west');
  },
  // The Sanctum Sanctorum: three floors of books and relics behind a round window.
  mystic(g, P, L) {
    plaza(g, P, 0, 0, 16, 16); house(g, P, 2, 2, 13, 13, 18, { door: 'south', deco: 0 });
    for (const y of [F + 6, F + 12]) { g.fill(3, y, 3, 13, y, 13, P.floor); g.set(12, y, 12, P.inside); }
    for (let y = F; y < F + 18; y++) g.set(12, y, 12, { name: 'minecraft:ladder', states: { facing_direction: 2 } });
    for (const y of [F, F + 7, F + 13]) { g.fill(3, y, 3, 3, y + 2, 11, 'minecraft:bookshelf'); g.fill(13, y, 3, 13, y + 2, 9, 'minecraft:bookshelf'); }
    g.set(8, F + 13, 8, 'minecraft:enchanting_table');
    const RING = [[-2, 0], [-2, 1], [-1, 2], [0, 2], [1, 2], [2, 1], [2, 0], [2, -1], [1, -2], [0, -2], [-1, -2], [-2, -1]];
    for (const [dx, dy] of RING) g.set(8 + dx, F + 14 + dy, 14, P.glass); g.set(8, F + 14, 14, P.lamp);
    g.core(8, F, 7, P.core); g.chest(4, F + 7, 12, L.loot, 'east');
  },
  // Hellfire ruins: a burned temple, fallen in places, round pools of magma.
  hellfire(g, P, L) {
    plaza(g, P, 0, 0, 20, 20); temple(g, P, 10, 10, 8, 4);
    for (const [x, z] of [[2, 2], [18, 2], [2, 18], [18, 18]]) { g.fill(x - 1, F - 1, z - 1, x + 1, F - 1, z + 1, 'minecraft:magma'); g.set(x, F - 1, z, P.light); }
    ruin(g, P, 0.35);
    g.core(10, F, 10, P.core); g.chest(7, F, 7, L.loot, 'east');
  },
  // The Atlantean shrine: a domed temple of prismarine in a ring of columns on the sea floor.
  atlantean(g, P, L) {
    plaza(g, P, 0, 0, 24, 24); temple(g, P, 12, 12, 8, 5);
    for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; const x = Math.round(12 + Math.cos(a) * 11); const z = Math.round(12 + Math.sin(a) * 11); g.fill(x, F, z, x, F + 5, z, k % 2 ? P.stone2 : P.stone3); g.set(x, F + 6, z, P.light); }
    g.core(12, F, 12, P.core); g.chest(9, F, 9, L.loot, 'east'); g.chest(15, F, 15, L.loot, 'west');
  },
  // The gamma crater: a glowing crater beside a lab with a purple roof.
  hulk(g, P, L) {
    plaza(g, P, 0, 0, 24, 24); crater(g, P, 7, 7, 6);
    house(g, P, 13, 11, 11, 11, 6, { door: 'west', deco: 0 });
    for (const [x, z] of [[15, 13], [21, 13], [15, 19], [21, 19]]) { g.set(x, F, z, P.glass); g.set(x, F + 1, z, P.light); g.set(x, F + 2, z, P.glass); }
    for (const [x, z] of [[2, 20], [8, 22], [12, 2], [22, 4]]) lampPost(g, P, x, z);
    g.core(18, F, 16, P.core); g.chest(22, F, 20, L.loot, 'west');
  },
  // Loki's hideaway: a walled green-and-gold keep with a tall spire, frozen pools at the corners.
  loki(g, P, L) {
    plaza(g, P, 0, 0, 24, 24); walls(g, P, 0, 0, 24, 24, 4); tower(g, P, 12, 12, 4, 24, { top: 'battlements' });
    for (const [x, z] of [[3, 3], [21, 3], [3, 21], [21, 21]]) { g.fill(x - 1, F - 1, z - 1, x + 1, F - 1, z + 1, 'minecraft:blue_ice'); g.set(x, F, z, P.light); }
    g.fill(10, F, 4, 14, F, 6, P.accent); g.set(12, F + 1, 5, 'minecraft:gold_block');
    g.core(12, F, 12, P.core); g.chest(10, F, 10, L.loot, 'east'); g.chest(14, F + 12, 14, L.loot, 'west');
  },
  // The Hydra base: a fenced compound of grey bunkers round a red-roofed command block.
  hydra(g, P, L) {
    plaza(g, P, 0, 0, 26, 26); walls(g, P, 0, 0, 26, 26, 3);
    house(g, P, 8, 8, 11, 11, 8, { door: 'south', deco: 2 }); g.fill(8, F + 8, 8, 18, F + 8, 18, P.accent);
    for (const [x, z] of [[2, 2], [19, 2], [2, 19], [19, 19]]) house(g, P, x, z, 5, 5, 4, { door: z < 10 ? 'south' : 'north', deco: 1 });
    for (const [x, z] of [[1, 1], [25, 1], [1, 25], [25, 25]]) { g.fill(x, F, z, x, F + 6, z, P.stone2); g.set(x, F + 7, z, P.light); }
    g.core(13, F, 13, P.core); g.chest(10, F, 16, L.loot, 'east'); g.chest(4, F, 4, L.loot);
  },
  // Ultron's foundry: a steel hall of furnaces and pistons beside a red-glowing reactor ring.
  ultron(g, P, L) {
    plaza(g, P, 0, 0, 24, 24); house(g, P, 2, 2, 20, 12, 9, { door: 'south', deco: 3 });
    for (let x = 4; x <= 20; x += 3) { g.set(x, F, 4, 'minecraft:blast_furnace'); g.set(x, F + 1, 4, 'minecraft:piston'); }
    for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; g.set(Math.round(12 + Math.cos(a) * 5), F, Math.round(19 + Math.sin(a) * 3), k % 2 ? P.accent : P.lamp); }
    for (const [x, z] of [[1, 22], [23, 22]]) lampPost(g, P, x, z);
    g.core(12, F, 19, P.core); g.chest(19, F, 11, L.loot, 'west'); g.chest(5, F, 11, L.loot, 'east');
  },
  // The symbiote nest: a black temple sunk in sculk, webs and bones about it.
  symbiote(g, P, L) {
    plaza(g, P, 0, 0, 22, 22); temple(g, P, 11, 11, 7, 4);
    for (let x = 0; x <= 22; x++) for (let z = 0; z <= 22; z++) if (hash(x, F, z, 31) > 0.82) g.set(x, F - 1, z, 'minecraft:sculk');
    for (const [x, z] of [[2, 2], [20, 2], [2, 20], [20, 20]]) { g.set(x, F, z, 'minecraft:bone_block'); g.set(x, F + 1, z, 'minecraft:web'); }
    ruin(g, P, 0.15);
    g.core(11, F, 11, P.core); g.chest(8, F, 8, L.loot, 'east');
  },
  // The Sanctuary of Thanos: walls round a great stepped throne pyramid between four obelisks; the vault inside.
  titan(g, P, L) {
    plaza(g, P, 1, 1, 31, 31); walls(g, P, 0, 0, 32, 32, 5); temple(g, P, 16, 14, 9, 7);
    for (const [x, z] of [[5, 5], [27, 5], [5, 27], [27, 27]]) { g.fill(x - 1, F, z - 1, x + 1, F + 2, z + 1, P.stone2); g.fill(x, F + 3, z, x, F + 15, z, P.stone3); g.set(x, F + 16, z, P.lamp); }
    g.fill(14, F, 11, 18, F, 13, P.accent); g.fill(15, F + 1, 11, 17, F + 2, 11, P.plating);
    g.core(16, F + 1, 12, P.core);
    for (const [x, z, d] of [[10, 10, 'east'], [10, 14, 'east'], [10, 18, 'east'], [22, 10, 'west'], [22, 14, 'west'], [22, 18, 'west']]) g.chest(x, F, z, L.vault, d);
    g.chest(3, F, 29, L.loot); g.chest(29, F, 29, L.loot);
  },
};

/** A hero's lair. `own`: its four blocks { bricks, plating, lamp, core }; `L`: { loot, vault, underwater }. */
export function buildLair(hero, own, L) {
  const plan = PLANS[hero]; const g = grid(plan.size); const V = VANILLA[hero];
  const P = { ...own, ...V, inside: L.underwater ? 'minecraft:water' : 'minecraft:air' };
  foundation(g, P); LAYOUTS[hero](g, P, L);
  return { size: plan.size, get: g.get, chests: g.chests, core: g.coreAt, scale: plan.scale, kinds: new Set([...g.cells.values()].map((b) => b.name)).size };
}
