// The texture maker's rules, apart from the screen: what can be replaced (blocks, items, paintings: each one's
// Bedrock and Java file, a painting's size in blocks and its place in Bedrock's painting atlas), and the pixel work
// after the photo editor (pixel-art colours, an item's own outline as the mask, pasting paintings into the atlas).

// [name, Bedrock texture (under textures/), Java texture (under assets/minecraft/textures/)]
export const BLOCKS = [
  ['Dirt', 'blocks/dirt', 'block/dirt'], ['Stone', 'blocks/stone', 'block/stone'], ['Cobblestone', 'blocks/cobblestone', 'block/cobblestone'], ['Stone bricks', 'blocks/stonebrick', 'block/stone_bricks'],
  ['Bricks', 'blocks/brick', 'block/bricks'], ['Oak planks', 'blocks/planks_oak', 'block/oak_planks'], ['Spruce planks', 'blocks/planks_spruce', 'block/spruce_planks'], ['Birch planks', 'blocks/planks_birch', 'block/birch_planks'],
  ['Dark oak planks', 'blocks/planks_big_oak', 'block/dark_oak_planks'], ['Oak log (side)', 'blocks/log_oak', 'block/oak_log'], ['Sand', 'blocks/sand', 'block/sand'], ['Gravel', 'blocks/gravel', 'block/gravel'],
  ['Bookshelf', 'blocks/bookshelf', 'block/bookshelf'], ['Obsidian', 'blocks/obsidian', 'block/obsidian'], ['Deepslate', 'blocks/deepslate/deepslate', 'block/deepslate'], ['Netherrack', 'blocks/netherrack', 'block/netherrack'],
  ['End stone', 'blocks/end_stone', 'block/end_stone'], ['Diamond block', 'blocks/diamond_block', 'block/diamond_block'], ['Gold block', 'blocks/gold_block', 'block/gold_block'], ['Iron block', 'blocks/iron_block', 'block/iron_block'],
  ['Emerald block', 'blocks/emerald_block', 'block/emerald_block'], ['Lapis block', 'blocks/lapis_block', 'block/lapis_block'], ['Redstone block', 'blocks/redstone_block', 'block/redstone_block'], ['Coal block', 'blocks/coal_block', 'block/coal_block'],
  ['Quartz block (side)', 'blocks/quartz_block_side', 'block/quartz_block_side'], ['Amethyst block', 'blocks/amethyst_block', 'block/amethyst_block'], ['Prismarine bricks', 'blocks/prismarine_bricks', 'block/prismarine_bricks'], ['Glowstone', 'blocks/glowstone', 'block/glowstone'],
  ['White wool', 'blocks/wool_colored_white', 'block/white_wool'], ['Red wool', 'blocks/wool_colored_red', 'block/red_wool'], ['White concrete', 'blocks/concrete_white', 'block/white_concrete'], ['Black concrete', 'blocks/concrete_black', 'block/black_concrete'],
  ['Snow', 'blocks/snow', 'block/snow'], ['Ice', 'blocks/ice', 'block/ice'], ['Clay', 'blocks/clay', 'block/clay'], ['Hay bale (side)', 'blocks/hay_block_side', 'block/hay_block_side'],
  ['Melon (side)', 'blocks/melon_side', 'block/melon_side'], ['TNT (side)', 'blocks/tnt_side', 'block/tnt_side'], ['Crafting table (front)', 'blocks/crafting_table_front', 'block/crafting_table_front'], ['Furnace (front)', 'blocks/furnace_front_off', 'block/furnace_front'],
  ['Carved pumpkin (face)', 'blocks/pumpkin_face_off', 'block/carved_pumpkin'], ['Glass', 'blocks/glass', 'block/glass'],
].map(([name, bedrock, java]) => ({ kind: 'block', key: java, name, bedrock, java }));
export const ITEMS = [
  ['Diamond', 'items/diamond', 'item/diamond'], ['Emerald', 'items/emerald', 'item/emerald'], ['Gold ingot', 'items/gold_ingot', 'item/gold_ingot'], ['Iron ingot', 'items/iron_ingot', 'item/iron_ingot'],
  ['Redstone', 'items/redstone_dust', 'item/redstone'], ['Nether star', 'items/nether_star', 'item/nether_star'], ['Ender pearl', 'items/ender_pearl', 'item/ender_pearl'], ['Totem of Undying', 'items/totem', 'item/totem_of_undying'],
  ['Apple', 'items/apple', 'item/apple'], ['Golden apple', 'items/apple_golden', 'item/golden_apple'], ['Bread', 'items/bread', 'item/bread'], ['Cookie', 'items/cookie', 'item/cookie'],
  ['Cake', 'items/cake', 'item/cake'], ['Carrot', 'items/carrot', 'item/carrot'], ['Baked potato', 'items/potato_baked', 'item/baked_potato'], ['Melon slice', 'items/melon', 'item/melon_slice'],
  ['Egg', 'items/egg', 'item/egg'], ['Diamond sword', 'items/diamond_sword', 'item/diamond_sword'], ['Iron sword', 'items/iron_sword', 'item/iron_sword'], ['Wooden sword', 'items/wood_sword', 'item/wooden_sword'],
  ['Diamond pickaxe', 'items/diamond_pickaxe', 'item/diamond_pickaxe'], ['Bow', 'items/bow_standby', 'item/bow'], ['Arrow', 'items/arrow', 'item/arrow'], ['Trident', 'items/trident', 'item/trident'],
  ['Stick', 'items/stick', 'item/stick'], ['Bone', 'items/bone', 'item/bone'], ['Feather', 'items/feather', 'item/feather'], ['Blaze rod', 'items/blaze_rod', 'item/blaze_rod'],
  ['Snowball', 'items/snowball', 'item/snowball'], ['Slimeball', 'items/slimeball', 'item/slime_ball'], ['Book', 'items/book_normal', 'item/book'], ['Paper', 'items/paper', 'item/paper'],
  ['Name tag', 'items/name_tag', 'item/name_tag'], ['Saddle', 'items/saddle', 'item/saddle'], ['Elytra', 'items/elytra', 'item/elytra'], ['Firework rocket', 'items/fireworks', 'item/firework_rocket'],
  ['Music disc (Cat)', 'items/record_cat', 'item/music_disc_cat'],
].map(([name, bedrock, java]) => ({ kind: 'item', key: java, name, bedrock, java }));
// [name, Java name (textures/painting/<name>.png), width, height (blocks), x, y (in Bedrock's 256 × 256 painting atlas, painting/kz.png)]
export const PAINTINGS = [
  ['Kebab', 'kebab', 1, 1, 0, 0], ['Aztec', 'aztec', 1, 1, 16, 0], ['Alban', 'alban', 1, 1, 32, 0], ['Aztec 2', 'aztec2', 1, 1, 48, 0], ['Bomb', 'bomb', 1, 1, 64, 0], ['Plant', 'plant', 1, 1, 80, 0], ['Wasteland', 'wasteland', 1, 1, 96, 0],
  ['Pool', 'pool', 2, 1, 0, 32], ['Courbet', 'courbet', 2, 1, 32, 32], ['Sea', 'sea', 2, 1, 64, 32], ['Sunset', 'sunset', 2, 1, 96, 32], ['Creebet', 'creebet', 2, 1, 128, 32],
  ['Wanderer', 'wanderer', 1, 2, 0, 64], ['Graham', 'graham', 1, 2, 16, 64], ['Fighters', 'fighters', 4, 2, 0, 96],
  ['Match', 'match', 2, 2, 0, 128], ['Bust', 'bust', 2, 2, 32, 128], ['Stage', 'stage', 2, 2, 64, 128], ['Void', 'void', 2, 2, 96, 128], ['Skull and Roses', 'skull_and_roses', 2, 2, 128, 128], ['Wither', 'wither', 2, 2, 160, 128],
  ['Pointer', 'pointer', 4, 4, 0, 192], ['Pigscene', 'pigscene', 4, 4, 64, 192], ['Burning Skull', 'burning_skull', 4, 4, 128, 192],
  ['Skeleton', 'skeleton', 4, 3, 192, 64], ['Donkey Kong', 'donkey_kong', 4, 3, 192, 112],
].map(([name, java, w, h, x, y]) => ({ kind: 'painting', key: `painting/${java}`, name, java: `painting/${java}`, w, h, x, y }));
export const TARGETS = [...BLOCKS, ...ITEMS, ...PAINTINGS];
export const RESOLUTIONS = [16, 32, 64, 128];
export const ATLAS = 'painting/kz';

/** A target's shape (width ÷ height) for the photo editor's frame. */
export const ratioOf = (t) => (t.kind === 'painting' ? t.w / t.h : 1);
/** The pixel size a target is made at, `res` pixels per block. */
export const sizeOf = (t, res) => (t.kind === 'painting' ? { w: t.w * res, h: t.h * res } : { w: res, h: res });
/** Find targets by name ("planks", "sword"). */
export const findTargets = (q = '', kind = '') => TARGETS.filter((t) => (!kind || t.kind === kind) && t.name.toLowerCase().includes(String(q).toLowerCase().trim()));

// ---- pixels (`img`: { data, width, height }, changed in place) ----
/** Pixel-art colours: each channel to `levels` steps (fewer colours, flat areas). */
export function posterize(img, levels = 6) {
  const d = img.data; const step = 255 / (levels - 1);
  for (let i = 0; i < d.length; i += 4) for (let c = 0; c < 3; c++) d[i + c] = Math.round(Math.round(d[i + c] / step) * step);
  return img;
}
/** Pixelize's levels: how many colours a texture keeps (Minecraft's own textures use a handful each). */
export const PIXELIZE = { soft: 12, full: 6 };
/**
 * Pixelize: a photo (already at the texture's size) made to look like a Minecraft texture. A little more contrast and
 * colour, then just a few colours (k-means, started from the most different pixels, so it's the same every time):
 * `level` 'soft' (12) or 'full' (6). See-through pixels are left alone. → the same ImageData.
 */
export function pixelize(img, level = 'full') {
  const k = PIXELIZE[level] ?? PIXELIZE.full; const d = img.data; const px = [];
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 8) continue;
    // (Contrast 1.12 around the middle, saturation 1.2: flat photos read better as blocks.)
    let r = d[i]; let g = d[i + 1]; let b = d[i + 2]; const l = 0.299 * r + 0.587 * g + 0.114 * b;
    r = l + (r - l) * 1.2; g = l + (g - l) * 1.2; b = l + (b - l) * 1.2;
    const c = (v) => Math.max(0, Math.min(255, (v - 128) * 1.12 + 128));
    px.push([c(r), c(g), c(b), i]);
  }
  if (!px.length) return img;
  const { cent, which } = kmeans(px, k);
  for (let i = 0; i < px.length; i++) { const c = cent[which[i]]; const o = px[i][3]; d[o] = Math.round(c[0]); d[o + 1] = Math.round(c[1]); d[o + 2] = Math.round(c[2]); }
  return img;
}
const dist = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2;
/** k-means of [r, g, b, …] points: { cent (the k colours), which (each point's) }; started from the average, then
 * each time the point farthest from those chosen, so it's the same every time. */
function kmeans(px, k) {
  const mean = [0, 1, 2].map((j) => px.reduce((t, p) => t + p[j], 0) / px.length);
  const cent = [mean]; const near = px.map((p) => dist(p, mean));
  while (cent.length < Math.min(k, px.length)) {
    let best = 0; for (let i = 1; i < px.length; i++) if (near[i] > near[best]) best = i;
    if (near[best] === 0) break; const c = px[best].slice(0, 3); cent.push(c);
    for (let i = 0; i < px.length; i++) near[i] = Math.min(near[i], dist(px[i], c));
  }
  const which = new Int32Array(px.length);
  for (let round = 0; round < 10; round++) {
    for (let i = 0; i < px.length; i++) { let w = 0; let bd = Infinity; for (let j = 0; j < cent.length; j++) { const dd = dist(px[i], cent[j]); if (dd < bd) { bd = dd; w = j; } } which[i] = w; }
    const sum = cent.map(() => [0, 0, 0, 0]);
    for (let i = 0; i < px.length; i++) { const s2 = sum[which[i]]; s2[0] += px[i][0]; s2[1] += px[i][1]; s2[2] += px[i][2]; s2[3]++; }
    for (let j = 0; j < cent.length; j++) if (sum[j][3]) cent[j] = [sum[j][0] / sum[j][3], sum[j][1] / sum[j][3], sum[j][2] / sum[j][3]];
  }
  return { cent, which };
}

/** The colours of a picture (Mojang's own texture), at most `max` (the most different, merged by k-means). → [[r, g, b]]. */
export function paletteOf(img, max = 16) {
  const d = img.data; const px = [];
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] >= 128) px.push([d[i], d[i + 1], d[i + 2]]);
  if (!px.length) return [];
  // (Only colours some pixel uses: the average it starts from can be none of them.)
  const { cent, which } = kmeans(px, max); const used = new Set(which);
  const out = new Map(); for (const j of used) { const c = cent[j].map((v) => Math.round(v)); out.set(c.join(','), c); }
  return [...out.values()];
}
/**
 * Pixelize with Mojang's colours: each pixel (lightness matched to the palette's first) becomes the nearest colour of
 * `palette` (the texture it replaces), so it sits among the game's own blocks. See-through left alone. → the same ImageData.
 */
export function toPalette(img, palette) {
  if (!palette.length) return pixelize(img, 'full');
  const d = img.data; const lum = (c) => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
  // (The photo's lightness range stretched onto the palette's, so a dark photo still uses the texture's light colours.)
  const pl = palette.map(lum); const lo = Math.min(...pl); const hi = Math.max(...pl);
  let mn = 255; let mx = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] >= 8) { const l = lum([d[i], d[i + 1], d[i + 2]]); mn = Math.min(mn, l); mx = Math.max(mx, l); }
  const k = mx > mn ? (hi - lo) / (mx - mn) : 1;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 8) continue;
    const c = [d[i], d[i + 1], d[i + 2]]; const l = lum(c); const shift = lo + (l - mn) * k - l;
    const t = c.map((v) => v + shift);
    // (Nearest by lightness first, then colour: the texture's shading carries over.)
    let best = palette[0]; let bd = Infinity;
    for (const p of palette) { const dd = dist(t, p) + 3 * (lum(t) - lum(p)) ** 2; if (dd < bd) { bd = dd; best = p; } }
    d[i] = best[0]; d[i + 1] = best[1]; d[i + 2] = best[2];
  }
  return img;
}
/** An item's own outline as the mask: where `shape` (the vanilla texture at the same size) is see-through, so is the picture. */
export function maskBy(img, shape) {
  const d = img.data; const s = shape.data;
  for (let i = 3; i < d.length; i += 4) d[i] = Math.min(d[i], s[i]);
  return img;
}
/** Where a painting goes in Bedrock's atlas scaled by `scale` (atlas pixels per 16): { x, y, w, h }. */
export const atlasRect = (p, scale = 1) => ({ x: p.x * scale, y: p.y * scale, w: p.w * 16 * scale, h: p.h * 16 * scale });
/** The pack's files for the textures made: [{ path, target, png? }] by edition (paintings on Bedrock go into one atlas). */
export function filesFor(made, edition) {
  const out = []; const atlas = [];
  for (const m of made) {
    const t = TARGETS.find((x) => x.key === m.key); if (!t) continue;
    if (t.kind === 'painting' && edition === 'bedrock') { atlas.push({ target: t, made: m }); continue; }
    out.push({ path: edition === 'java' ? `assets/minecraft/textures/${t.java}.png` : `textures/${t.bedrock}.png`, target: t, made: m });
  }
  return { files: out, atlas };
}
