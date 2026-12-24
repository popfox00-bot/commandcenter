// Write the Vanilla Plus menus' item icons: each vanilla item's (and block's) texture PATH, read from a checkout of
// Mojang's bedrock-samples (no art copied: the game draws its own textures). Run:
//   node scripts/build-item-icons.mjs /path/to/bedrock-samples
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const SRC = process.argv[2] ?? '/home/user/mojang/bedrock-samples';
const OUT = new URL('../web/apps/minecraft/addons/vanilla-plus/BP/scripts/icons.js', import.meta.url).pathname;
const RP = join(SRC, 'resource_pack'); const BPI = join(SRC, 'behavior_pack', 'items');
const loose = (p) => JSON.parse(readFileSync(p, 'utf8').replace(/^\s*\/\/.*$/gm, ''));
const itemTex = loose(join(RP, 'textures', 'item_texture.json')).texture_data;
const terrain = loose(join(RP, 'textures', 'terrain_texture.json')).texture_data;
const blocks = loose(join(RP, 'blocks.json'));
const meta = (f) => loose(join(SRC, 'metadata', 'vanilladata_modules', f));
const first = (t) => { const v = Array.isArray(t) ? t[0] : t; return typeof v === 'string' ? v : v?.path; };
const itemPath = (key) => (itemTex[key] ? first(itemTex[key].textures) : undefined);
const terrainPath = (key) => (terrain[key] ? first(terrain[key].textures) : undefined);
const has = (rel) => existsSync(join(RP, `${rel}.png`)) || existsSync(join(RP, `${rel}.tga`));
// Item ids from the behavior pack's item files: their icon key.
const iconKey = {};
for (const f of readdirSync(BPI)) {
  try { const j = loose(join(BPI, f))['minecraft:item']; const ic = j?.components?.['minecraft:icon']; const k = typeof ic === 'string' ? ic : ic?.textures?.default ?? ic?.texture; if (k) iconKey[j.description.identifier] = k; } catch { /* skip */ }
}
const ids = new Set();
const names = (m) => (m.data_items ?? m.items ?? m.blocks ?? m.data_blocks ?? []).map((x) => x.name ?? x.id ?? x);
for (const x of names(meta('mojang-items.json'))) ids.add(x);
for (const x of names(meta('mojang-blocks.json'))) ids.add(x);
// Items whose texture is named otherwise (checked against the files).
const ALIAS = {
  potion: 'potion_bottle_drinkable', splash_potion: 'potion_bottle_splash', lingering_potion: 'potion_bottle_lingering', glass_bottle: 'potion_bottle_empty',
  enchanted_book: 'book_enchanted', book: 'book_normal', writable_book: 'book_writable', redstone: 'redstone_dust', lapis_lazuli: 'dye_powder_blue_new', bone_meal: 'dye_powder_white',
  ink_sac: 'dye_powder_black', glow_ink_sac: 'dye_powder_glow', cocoa_beans: 'dye_powder_brown', melon_slice: 'melon', glistering_melon_slice: 'melon_speckled', slime_ball: 'slimeball',
  sugar_cane: 'reeds', totem_of_undying: 'totem', fermented_spider_eye: 'spider_eye_fermented', clock: 'clock_item', compass: 'compass_item', lodestone_compass: 'lodestonecompass_item',
  empty_map: 'map_empty', filled_map: 'map_filled', fire_charge: 'fireball', firework_rocket: 'fireworks', firework_star: 'fireworks_charge', minecart: 'minecart_normal',
  chest_minecart: 'minecart_chest', tnt_minecart: 'minecart_tnt', hopper_minecart: 'minecart_hopper', command_block_minecart: 'minecart_command_block', enchanted_golden_apple: 'apple_golden',
  bow: 'bow_standby', crossbow: 'crossbow_standby', turtle_scute: 'turtle_shell_piece', tropical_fish: 'fish_clownfish_raw', popped_chorus_fruit: 'chorus_fruit_popped',
  poisonous_potato: 'potato_poisonous', baked_potato: 'potato_baked', iron_chain: 'chain', banner: 'banner_pattern', beef: 'beef_raw', chicken: 'chicken_raw', porkchop: 'porkchop_raw',
  mutton: 'mutton_raw', cod: 'fish_raw', salmon: 'fish_salmon_raw', cooked_cod: 'fish_cooked', cooked_salmon: 'fish_salmon_cooked', oak_sign: 'sign', oak_boat: 'boat_oak',
  black_dye: 'dye_powder_black_new', brown_dye: 'dye_powder_brown_new', white_dye: 'dye_powder_white_new', blue_dye: 'dye_powder_blue_new', light_gray_dye: 'dye_powder_silver', golden_carrot: 'carrot_golden',
};
const DYE = { red: 'red', green: 'green', purple: 'purple', cyan: 'cyan', gray: 'gray', pink: 'pink', lime: 'lime', yellow: 'yellow', light_blue: 'light_blue', magenta: 'magenta', orange: 'orange' };
function variants(n) {
  const v = []; if (ALIAS[n]) v.push(ALIAS[n]);
  const m = n.replace(/^wooden_/, 'wood_').replace(/^golden_/, 'gold_'); v.push(m);
  const t = n.split('_'); if (t.length === 2) v.push(`${t[1]}_${t[0]}`);
  let r; if ((r = n.match(/^cooked_(.+)$/))) v.push(`${r[1]}_cooked`);
  if ((r = n.match(/^(.+)_dye$/)) && DYE[r[1]]) v.push(`dye_powder_${DYE[r[1]]}`);
  if ((r = n.match(/^(.+)_boat$/))) v.push(`boat_${r[1]}`);
  if ((r = n.match(/^(.+)_sign$/))) v.push(`sign_${r[1]}`);
  if ((r = n.match(/^(.+)_bucket$/))) v.push(`bucket_${r[1]}`);
  if ((r = n.match(/^music_disc_(.+)$/))) v.push(`record_${r[1]}`);
  if ((r = n.match(/^(.+)_seeds$/))) v.push(`seeds_${r[1]}`);
  if ((r = n.match(/^(.+)_harness$/))) v.push(`harness_${r[1]}`);
  return v;
}
const out = {};
for (const full of ids) {
  if (typeof full !== 'string') continue; const n = full.replace(/^minecraft:/, '');
  let p = iconKey[full] && itemPath(iconKey[full]);
  p ??= itemPath(n);
  if (!p && has(`textures/items/${n}`)) p = `textures/items/${n}`;
  if (!p) for (const k of variants(n)) { if (has(`textures/items/${k}`)) { p = `textures/items/${k}`; break; } const ip = itemPath(k); if (ip) { p = ip; break; } }
  if (!p && n === 'grass_block') p = 'textures/blocks/grass_side_carried';
  if (!p && blocks[n]) { const t = blocks[n].textures; const k = typeof t === 'string' ? t : t?.side ?? t?.north ?? t?.up ?? Object.values(t ?? {})[0]; p = terrainPath(k); }
  if (!p && has(`textures/blocks/${n}`)) p = `textures/blocks/${n}`;
  if (p) out[n] = p;
}
const sorted = Object.fromEntries(Object.entries(out).sort(([a], [b]) => (a < b ? -1 : 1)));
writeFileSync(OUT, `// Item icons for the menus: the game's own texture paths (from Mojang's bedrock-samples; no art copied).\n// Written by scripts/build-item-icons.mjs.\nexport const ICONS = ${JSON.stringify(sorted)};\n`);
console.log(`icons: ${Object.keys(sorted).length} of ${ids.size}`);
