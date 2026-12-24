// Build the Enderite, Doom & Vibranium add-on's files from its data (web/apps/minecraft/addons/enderite): blocks, ore
// generation, items, recipes, armor attachables, item and block art, armor textures, the colored armor bar (icons and
// the HUD layer that draws them), manifests, and files.json (what the Minecraft app zips into a .mcaddon).
// Run: node scripts/build-enderite.mjs
import { writeFileSync, mkdirSync, readdirSync, statSync, rmSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';
import { deflateSync, crc32 } from 'node:zlib';
import { NS, TIERS, TOOLS, ARMOR, statsOf, id, gear, ORES, ENDERITE_BLOCK, ARMORED_ELYTRA, DOOM_BOW, DOOM_CAPE, ELYTRA_DURABILITY } from '../web/apps/minecraft/addons/enderite/BP/scripts/data.js';

const ROOT = new URL('../web/apps/minecraft/addons/enderite/', import.meta.url).pathname;
const BP = join(ROOT, 'BP'); const RP = join(ROOT, 'RP');
for (const d of ['items', 'recipes', 'blocks', 'features', 'feature_rules', 'loot_tables']) rmSync(join(BP, d), { recursive: true, force: true });
for (const d of ['textures', 'attachables', 'ui', 'models', 'render_controllers']) rmSync(join(RP, d), { recursive: true, force: true });
// (Raise VERSION with every change, or Minecraft may keep the copy it has.)
const VERSION = [1, 3, 0]; const MIN_ENGINE = [1, 26, 50];
const UUID = {
  bp: '3a7c1e94-6b2d-4f85-9c10-5e8a2d4b7f31', bpData: '7d2e9f40-1c8b-4a63-b5e7-2f9c0a6d1e52', bpScript: 'b8f4a2c6-9e1d-4b7a-8c35-0d6e2f9a4b13',
  rp: 'e6c3b9a1-4d7f-4e28-9a05-6b1f8c3d2e74', rpRes: '1f9d5c27-8a3e-4b61-a7c4-9e2b0d5f8a96',
};
const json = (p, o) => { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, `${JSON.stringify(o, null, 2)}\n`); };
const short = (full) => full.split(':')[1];

// ---------- manifests ----------
json(join(BP, 'manifest.json'), {
  format_version: 2,
  header: { name: 'Enderite, Doom & Vibranium', description: 'New ores, ingots, tools and armor: Enderite (the End), Doom (Latverian Metal) and Vibranium (inside amethyst geodes).', uuid: UUID.bp, version: VERSION, min_engine_version: MIN_ENGINE },
  modules: [{ type: 'data', uuid: UUID.bpData, version: VERSION }, { type: 'script', language: 'javascript', uuid: UUID.bpScript, entry: 'scripts/main.js', version: VERSION }],
  dependencies: [{ uuid: UUID.rp, version: VERSION }, { module_name: '@minecraft/server', version: '2.10.0' }, { module_name: '@minecraft/server-ui', version: '2.0.0' }],
  metadata: { authors: ['Command Center'] },
});
json(join(RP, 'manifest.json'), {
  format_version: 2,
  header: { name: 'Enderite, Doom & Vibranium', description: 'Art, armor and the colored armor bar for the Enderite, Doom & Vibranium behavior pack.', uuid: UUID.rp, version: VERSION, min_engine_version: MIN_ENGINE },
  modules: [{ type: 'resources', uuid: UUID.rpRes, version: VERSION }],
  dependencies: [{ uuid: UUID.bp, version: VERSION }],
});

// ---------- blocks, ore generation ----------
const BLOCKS = [
  { full: ORES.enderite.block, name: 'Enderite Ore', seconds: 6, resist: 9, light: 0, map: '#7a4fa8', sound: 'stone' },
  { full: ORES.vibranium.block, name: 'Vibranium Ore', seconds: 12, resist: 12, light: 10, map: '#e8f0f8', sound: 'amethyst_block' },
  { full: ENDERITE_BLOCK, name: 'Block of Enderite', seconds: 10, resist: 1200, light: 0, map: '#9b59d0', sound: 'netherite' },
  { full: id('latverian_block'), name: 'Block of Latverian Metal', seconds: 10, resist: 1200, light: 0, map: '#2e7d4a', sound: 'netherite' },
  { full: id('vibranium_block'), name: 'Block of Vibranium', seconds: 12, resist: 1200, light: 12, map: '#f4fbff', sound: 'netherite' },
];
for (const b of BLOCKS) {
  json(join(BP, 'blocks', `${short(b.full)}.json`), { format_version: '1.26.50', 'minecraft:block': {
    description: { identifier: b.full, menu_category: { category: b.full.endsWith('_ore') ? 'nature' : 'construction' } },
    components: {
      // (As Mojang's own blocks: a pickaxe block by its tag. item_specific_speeds needs the Upcoming Features experiment,
      // and without it the game drops the block, and every ore feature placing it.)
      'minecraft:tags': ['minecraft:is_pickaxe_item_destructible'],
      'minecraft:destructible_by_mining': { seconds_to_destroy: b.seconds },
      'minecraft:destructible_by_explosion': { explosion_resistance: b.resist },
      // Ores: Minecraft's own stone underneath (end stone, or amethyst for Vibranium), so they match it exactly, even
      // under a texture pack; the flecks a see-through layer just over it (RP/models/blocks/enderite_ore.geo.json).
      ...(b.full.endsWith('_ore')
        ? { 'minecraft:geometry': `geometry.${NS}.ore`, 'minecraft:material_instances': { '*': { texture: b.full === ORES.enderite.block ? 'end_stone' : 'amethyst_block', render_method: 'opaque' }, flecks: { texture: `${NS}_${short(b.full)}`, render_method: 'alpha_test' } } }
        : { 'minecraft:geometry': 'minecraft:geometry.full_block', 'minecraft:material_instances': { '*': { texture: `${NS}_${short(b.full)}`, render_method: 'opaque' } } }),
      // (Ores drop by script: a nugget, or raw vibranium for an Enderite-or-better pickaxe, with Fortune.)
      ...(b.full.endsWith('_ore') ? { 'minecraft:loot': 'loot_tables/empty.json' } : {}),
      'minecraft:map_color': b.map,
      'minecraft:light_emission': b.light,
    },
  } });
}
json(join(BP, 'loot_tables', 'empty.json'), { pools: [] });
// Enderite: as often as coal ore (about 30 tries a chunk), in veins the size of iron's (9), in the End's stone only.
json(join(BP, 'features', 'enderite_ore_feature.json'), { format_version: '1.13.0', 'minecraft:ore_feature': { description: { identifier: `${NS}:enderite_ore_feature` }, count: 9, replace_rules: [{ places_block: ORES.enderite.block, may_replace: [ORES.enderite.replaces] }] } });
json(join(BP, 'feature_rules', 'enderite_ore_rule.json'), { format_version: '1.13.0', 'minecraft:feature_rules': {
  description: { identifier: `${NS}:enderite_ore_rule`, places_feature: `${NS}:enderite_ore_feature` },
  conditions: { placement_pass: 'underground_pass', 'minecraft:biome_filter': [{ test: 'has_biome_tag', operator: '==', value: 'the_end' }] },
  distribution: { iterations: 60, coordinate_eval_order: 'zyx', x: { distribution: 'uniform', extent: [0, 15] }, y: { distribution: 'uniform', extent: [0, 90] }, z: { distribution: 'uniform', extent: [0, 15] } },
} });
// Vibranium: only in place of amethyst blocks (the inside of geodes), placed after the geodes are.
json(join(BP, 'features', 'vibranium_ore_feature.json'), { format_version: '1.13.0', 'minecraft:ore_feature': { description: { identifier: `${NS}:vibranium_ore_feature` }, count: 3, replace_rules: [{ places_block: ORES.vibranium.block, may_replace: [ORES.vibranium.replaces] }] } });
json(join(BP, 'feature_rules', 'vibranium_ore_rule.json'), { format_version: '1.13.0', 'minecraft:feature_rules': {
  description: { identifier: `${NS}:vibranium_ore_rule`, places_feature: `${NS}:vibranium_ore_feature` },
  conditions: { placement_pass: 'final_pass', 'minecraft:biome_filter': [{ test: 'has_biome_tag', operator: '==', value: 'overworld' }] },
  distribution: { iterations: 40, coordinate_eval_order: 'zyx', x: { distribution: 'uniform', extent: [0, 15] }, y: { distribution: 'uniform', extent: [-58, 30] }, z: { distribution: 'uniform', extent: [0, 15] } },
} });

// ---------- items ----------
const items = []; const names = {};
const item = (full, name, components, category = 'items') => {
  items.push(full); names[full] = name;
  json(join(BP, 'items', `${short(full)}.json`), { format_version: '1.21.60', 'minecraft:item': { description: { identifier: full, menu_category: { category } }, components: { 'minecraft:icon': `${NS}_${short(full)}`, 'minecraft:display_name': { value: name }, ...components } } });
};
item(id('enderite_nugget'), 'Enderite Nugget', {});
item(id('enderite_ingot'), 'Enderite Ingot', {});
item(id('latverian_ingot'), 'Latverian Metal Ingot', { 'minecraft:rarity': 'rare' });
item(id('raw_vibranium'), 'Raw Vibranium', {});
item(id('vibranium_ingot'), 'Vibranium Ingot', { 'minecraft:rarity': 'epic' });
const TOOL_TAG = { sword: 'minecraft:is_sword', pickaxe: 'minecraft:is_pickaxe', axe: 'minecraft:is_axe', shovel: 'minecraft:is_shovel', hoe: 'minecraft:is_hoe' };
const DIG = { pickaxe: 'minecraft:is_pickaxe_item_destructible', axe: 'minecraft:is_axe_item_destructible', shovel: 'minecraft:is_shovel_item_destructible', hoe: 'minecraft:is_hoe_item_destructible' };
const SLOT = { helmet: ['slot.armor.head', 'armor_head'], chestplate: ['slot.armor.chest', 'armor_torso'], leggings: ['slot.armor.legs', 'armor_legs'], boots: ['slot.armor.feet', 'armor_feet'] };
const repair = (ingot, max) => ({ 'minecraft:repairable': { repair_items: [{ items: [ingot], repair_amount: Math.round(max / 4) }] } });
for (const t of TIERS) {
  const s = statsOf(t);
  for (const tool of TOOLS) {
    const speeds = tool === 'sword' ? [{ block: 'minecraft:web', speed: 15 }, { block: 'minecraft:bamboo', speed: 15 }] : [{ block: { tags: `q.any_tag('${DIG[tool]}')` }, speed: s.tool.speed }];
    // (The Doom Shovel mines what a pickaxe does at a diamond pickaxe's speed, and gets its drops.)
    const doomShovel = t.id === 'doom' && tool === 'shovel';
    if (doomShovel) speeds.push({ block: { tags: `q.any_tag('${DIG.pickaxe}')` }, speed: 8 });
    item(gear(t.id, tool), `${t.name} ${tool[0].toUpperCase()}${tool.slice(1)}`, {
      'minecraft:max_stack_size': 1, 'minecraft:hand_equipped': true,
      'minecraft:durability': { max_durability: s.tool.durability },
      'minecraft:damage': { value: s.damage[tool] - 1 },
      'minecraft:enchantable': { slot: tool, value: s.tool.enchant },
      'minecraft:digger': { use_efficiency: true, destroy_speeds: speeds },
      'minecraft:tags': { tags: [TOOL_TAG[tool], 'minecraft:is_tool', 'minecraft:netherite_tier', ...(doomShovel ? ['minecraft:is_pickaxe'] : [])] },
      ...repair(t.ingot, s.tool.durability),
      ...(t.id === 'vibranium' ? { 'minecraft:rarity': 'epic' } : {}),
    }, 'equipment');
  }
  for (const piece of ARMOR) {
    const a = s.armor[piece];
    item(gear(t.id, piece), `${t.name} ${piece[0].toUpperCase()}${piece.slice(1)}`, {
      'minecraft:max_stack_size': 1,
      'minecraft:wearable': { slot: SLOT[piece][0], protection: a.protection },
      'minecraft:durability': { max_durability: a.durability },
      'minecraft:enchantable': { slot: SLOT[piece][1], value: s.tool.enchant },
      'minecraft:tags': { tags: ['minecraft:is_armor', 'minecraft:trimmable_armors'] },
      ...repair(t.ingot, a.durability),
      ...(t.id === 'vibranium' ? { 'minecraft:rarity': 'epic' } : {}),
    }, 'equipment');
  }
}
const doom = statsOf(TIERS[1]);
item(DOOM_CAPE, "Doom's Cape", { 'minecraft:max_stack_size': 1, 'minecraft:wearable': { slot: 'slot.armor.chest', protection: 8 }, 'minecraft:durability': { max_durability: doom.armor.chestplate.durability + ELYTRA_DURABILITY }, 'minecraft:enchantable': { slot: 'armor_torso', value: doom.tool.enchant }, 'minecraft:rarity': 'epic', 'minecraft:tags': { tags: ['minecraft:is_armor'] }, ...repair(TIERS[1].ingot, doom.armor.chestplate.durability) }, 'equipment');
item(ARMORED_ELYTRA, 'Enderite Armored Elytra', { 'minecraft:max_stack_size': 1, 'minecraft:rarity': 'epic', 'minecraft:glint': true }, 'equipment');
item(DOOM_BOW, 'Doom Bow', { 'minecraft:max_stack_size': 1, 'minecraft:rarity': 'epic', 'minecraft:glint': true }, 'equipment');

// ---------- recipes ----------
const recipes = [];
const shaped = (name, pattern, key, result, count = 1) => { recipes.push(name); json(join(BP, 'recipes', `${name}.json`), { format_version: '1.20.10', 'minecraft:recipe_shaped': { description: { identifier: `${NS}:${name}` }, tags: ['crafting_table'], pattern, key: Object.fromEntries(Object.entries(key).map(([k, v]) => [k, { item: v }])), unlock: [{ item: Object.values(key)[0] }], result: { item: result, count } } }); };
const shapeless = (name, ingredients, result, count = 1) => { recipes.push(name); json(join(BP, 'recipes', `${name}.json`), { format_version: '1.20.10', 'minecraft:recipe_shapeless': { description: { identifier: `${NS}:${name}` }, tags: ['crafting_table'], ingredients: ingredients.map((i) => ({ item: i })), unlock: [{ item: ingredients[0] }], result: { item: result, count } } }); };
shaped('enderite_ingot_from_nuggets', ['NNN', 'NNN', 'NNN'], { N: id('enderite_nugget') }, id('enderite_ingot'));
shapeless('enderite_nuggets_from_ingot', [id('enderite_ingot')], id('enderite_nugget'), 9);
for (const [blk, ingot] of [[ENDERITE_BLOCK, id('enderite_ingot')], [id('latverian_block'), id('latverian_ingot')], [id('vibranium_block'), id('vibranium_ingot')]]) {
  shaped(`${short(blk)}`, ['III', 'III', 'III'], { I: ingot }, blk);
  shapeless(`${short(ingot)}_from_block`, [blk], ingot, 9);
}
// Latverian Metal: an Enderite ingot, a Netherite ingot and a Netherite Upgrade (the smithing table only takes armor and
// tools to upgrade, so it's made at a crafting table from the same three).
shapeless('latverian_ingot', [id('enderite_ingot'), 'minecraft:netherite_ingot', 'minecraft:netherite_upgrade_smithing_template'], id('latverian_ingot'));
recipes.push('raw_vibranium_blasting');
json(join(BP, 'recipes', 'raw_vibranium_blasting.json'), { format_version: '1.20.10', 'minecraft:recipe_furnace': { description: { identifier: `${NS}:raw_vibranium_blasting` }, tags: ['blast_furnace'], input: id('raw_vibranium'), output: id('vibranium_ingot') } });
const TOOL_PATTERN = { sword: ['I', 'I', 'R'], pickaxe: ['III', ' R ', ' R '], axe: ['II', 'IR', ' R'], shovel: ['I', 'R', 'R'], hoe: ['II', ' R', ' R'] };
const ARMOR_PATTERN = { helmet: ['III', 'I I'], chestplate: ['I I', 'III', 'III'], leggings: ['III', 'I I', 'I I'], boots: ['I I', 'I I'] };
for (const t of TIERS) {
  for (const tool of TOOLS) shaped(`${t.id}_${tool}`, TOOL_PATTERN[tool], { I: t.ingot, R: t.rod }, gear(t.id, tool));
  for (const piece of ARMOR) shaped(`${t.id}_${piece}`, ARMOR_PATTERN[piece], { I: t.ingot }, gear(t.id, piece));
}
shapeless('enderite_armored_elytra', [gear('enderite', 'chestplate'), 'minecraft:elytra'], ARMORED_ELYTRA);
shapeless('doom_cape', [gear('doom', 'chestplate'), 'minecraft:elytra'], DOOM_CAPE);
shaped('doom_bow', [' LS', 'L S', ' LS'], { L: id('latverian_ingot'), S: 'minecraft:string' }, DOOM_BOW);

// ---------- art ----------
const hex = (h, a = 255) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), a];
const mix = (a, b, t) => a.map((v, i) => Math.round(v * (1 - t) + b[i] * t));
const noise = (x, y, k = 0) => ((((x * 73856093) ^ (y * 19349663) ^ (k * 83492791)) >>> 0) % 1000) / 1000;
function canvas(w = 16, h = w) {
  const px = new Uint8Array(w * h * 4);
  const set = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= w || y >= h || !c) return; const i = (y * w + x) * 4; px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; px[i + 3] = c[3] ?? 255; };
  const get = (x, y) => { const i = (y * w + x) * 4; return [px[i], px[i + 1], px[i + 2], px[i + 3]]; };
  const line = (x0, y0, x1, y1, c) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1; for (let i = 0; i <= n; i++) set(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, typeof c === 'function' ? c(i / n) : c); };
  const rows = (lines, pal, ox = 0, oy = 0) => lines.forEach((r, y) => [...r].forEach((ch, x) => { if (pal[ch]) set(ox + x, oy + y, pal[ch]); }));
  return { px, w, h, set, get, line, rows };
}
function png({ px, w, h }) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; Buffer.from(px.buffer, y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1); }
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc32(td) >>> 0); return Buffer.concat([len, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const write = (rel, c) => { const p = join(RP, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, png(c)); };
const itemTex = {}; const terrainTex = {};
const saveItem = (full, c) => { write(`textures/items/${short(full)}.png`, c); itemTex[`${NS}_${short(full)}`] = { textures: `textures/items/${short(full)}` }; };
const saveBlock = (full, c) => { write(`textures/blocks/${short(full)}.png`, c); terrainTex[`${NS}_${short(full)}`] = { textures: `textures/blocks/${short(full)}` }; };
const pal = (t) => ({ M: hex(t.color), L: hex(t.light), D: hex(t.dark), H: hex(t.id === 'doom' ? '#d98b1c' : '#6b4a2b'), h: hex(t.id === 'doom' ? '#f2c14e' : '#8a6239'), K: hex('#1c1c1c') });

// Tools: 16 × 16 shapes (M metal, L its shine, D its edge, H/h the handle: wood, or a blaze rod for Doom).
const TOOL_ART = {
  sword: ['.............DDD', '............DLMD', '...........DLMD.', '..........DLMD..', '.........DLMD...', '........DLMD....', '.......DLMD.....', '..D...DLMD......', '..DD.DLMD.......', '...DDLMD........', '....DMD.........', '....hDD.........', '...hH.DD........', '..hH............', '.DH.............', 'DD..............'],
  pickaxe: ['................', '...DDDDDD.......', '..DLLMMMMDD.....', '...DD....hDMD...', '........hH.DMD..', '.......hH...DMD.', '......hH....DLD.', '.....hH.....DMD.', '....hH.......DD.', '...hH...........', '..hH............', '.hH.............', 'DH..............', 'D...............', '................', '................'],
  axe: ['......DDD.......', '.....DLMMD......', '....DLMMMMD.....', '....DLMMMMhD....', '.....DMMMhH.....', '......DDhH......', '.......hH.......', '......hH........', '.....hH.........', '....hH..........', '...hH...........', '..hH............', '.hH.............', 'DH..............', 'D...............', '................'],
  shovel: ['..........DDD...', '.........DLMMD..', '.........DLMMD..', '..........DMMD..', '.........hDDD...', '........hH......', '.......hH.......', '......hH........', '.....hH.........', '....hH..........', '...hH...........', '..hH............', '.hH.............', 'DH..............', 'D...............', '................'],
  hoe: ['.....DDDDD......', '....DLMMMMD.....', '.....DDD.hD.....', '........hH......', '.......hH.......', '......hH........', '.....hH.........', '....hH..........', '...hH...........', '..hH............', '.hH.............', 'DH..............', 'D...............', '................', '................', '................'],
};
// (Full-slot shapes, about as big as vanilla armor in the inventory.)
const ARMOR_ART = {
  helmet: ['................', '................', '................', '....DDDDDDDD....', '..DDLLLMMMMMDD..', '.DLLMMMMMMMMMMD.', '.DLMMMMMMMMMMMD.', '.DMMMMMMMMMMMMD.', '.DMMDDDDDDDDMMD.', '.DMMD......DMMD.', '.DMMD......DMMD.', '.DMD........DMD.', '.DDD........DDD.', '................', '................', '................'],
  chestplate: ['................', '.DDDD......DDDD.', 'DLLMD......DMMMD', 'DLMMMDDDDDDMMMMD', 'DMMMMMMMMMMMMMMD', 'DDDMMLMMMMMMMDDD', '..DMMLMMMMMMMD..', '..DMMMMMMMMMMD..', '..DMMLMMMMMMMD..', '..DMMMMMMMMMMD..', '..DMMMMMMMMMMD..', '..DMMMMMMMMMMD..', '..DMMMMMMMMMMD..', '..DDDDDDDDDDDD..', '................', '................'],
  leggings: ['................', '..DDDDDDDDDDDD..', '..DLLMMMMMMMMD..', '..DLMMMMMMMMMD..', '..DMMMMMMMMMMD..', '..DMMMMDDMMMMD..', '..DMMMD..DMMMD..', '..DMMMD..DMMMD..', '..DLMMD..DMMMD..', '..DLMMD..DMMMD..', '..DMMMD..DMMMD..', '..DMMMD..DMMMD..', '..DMMMD..DMMMD..', '..DMMMD..DMMMD..', '..DDDDD..DDDDD..', '................'],
  boots: ['................', '................', '................', '................', '..DDDD....DDDD..', '..DLMD....DMLD..', '..DLMD....DMLD..', '..DMMD....DMMD..', '..DMMD....DMMD..', '.DLMMD....DMMMD.', 'DLMMMD....DMMMMD', 'DMMMMD....DMMMMD', 'DDDDDD....DDDDDD', '................', '................', '................'],
};
for (const t of TIERS) {
  for (const tool of TOOLS) { const c = canvas(); c.rows(TOOL_ART[tool], pal(t)); saveItem(gear(t.id, tool), c); }
  for (const piece of ARMOR) { const c = canvas(); c.rows(ARMOR_ART[piece], pal(t)); saveItem(gear(t.id, piece), c); }
}
const ingotArt = ['................', '................', '................', '................', '........DDDDDD..', '......DDLLLLMMD.', '....DDLLMMMMMMD.', '..DDLLMMMMMMMDD.', '.DLLMMMMMMMDD...', '.DLMMMMMMDD.....', '.DMMMMMDD.......', '.DDDDDD.........'];
const tierBy = Object.fromEntries(TIERS.map((t) => [t.id, t]));
for (const [full, t] of [[id('enderite_ingot'), tierBy.enderite], [id('latverian_ingot'), tierBy.doom], [id('vibranium_ingot'), tierBy.vibranium]]) { const c = canvas(); c.rows(ingotArt, pal(t), 0, 1); saveItem(full, c); }
{ const c = canvas(); c.rows(['......DDD.......', '.....DLMMD......', '....DLMMMMD.....', '....DMMMMMD.....', '.....DMMMD......', '......DDD.......'], pal(tierBy.enderite), 1, 5); saveItem(id('enderite_nugget'), c); }
{ const c = canvas(); c.rows(['.....DDDD.......', '....DLLMMDD.....', '...DLMMMMMMD....', '...DMMLMMMMD....', '..DMMMMMMLMD....', '..DMMMMMMMD.....', '...DDMMMMD......', '.....DDDD.......'], pal(tierBy.vibranium), 2, 4); saveItem(id('raw_vibranium'), c); }
{ // Doom's Cape: a green cape with a gold clasp.
  const c = canvas(); c.rows(['....hhhhhhhh....', '...DMMMMMMMMD...', '...DMMLMMMMMD...', '..DMMMLMMMMMMD..', '..DMMMMMMMMMMD..', '.DMMMMMMMMMMMMD.', '.DMMMMMMMMMMMMD.', '.DMMMMLMMMMMMMD.', 'DMMMMMMMMMMMMMMD', 'DMMMMMMMMMMMMMMD', 'DMDMMDMMDMMDMMDD', '.D..D..D..D..D..'], pal(tierBy.doom), 0, 2); saveItem(DOOM_CAPE, c);
}
{ // Armored elytra (crafted; turns into a real elytra): purple wings with plates.
  const c = canvas(); c.rows(['................', '..DDDD....DDDD..', '.DLMMD....DMMLD.', '.DLMMMD..DMMMLD.', '.DMMMMD..DMMMMD.', '.DMMMMD..DMMMMD.', '.DMMMD....DMMMD.', '.DMMD......DMMD.', '.DMD........DMD.', '..D..........D..'], pal(tierBy.enderite), 0, 3); saveItem(ARMORED_ELYTRA, c);
}
{ // Doom Bow (crafted; turns into a real bow).
  const c = canvas(); c.rows(['.......DDD......', '.....DDMhK......', '....DM..h.K.....', '...DM...h..K....', '..DM....h...K...', '..DM....h...K...', '.DM.....h....K..', '.DL.....h....K..', '.DM.....h....K..', '..DM....h...K...', '..DM....h...K...', '...DM...h..K....', '....DM..h.K.....', '.....DDMhK......', '.......DDD......', '................'], { ...pal(tierBy.doom), K: hex('#e8e8e8') }); saveItem(DOOM_BOW, c);
}
// Blocks: ores (specks on end stone, on a pale geode-white), and the metal blocks.
// The flecks alone (the stone is the game's own): small outlined clusters, a dark rim, the metal, a highlight.
const FLECKS = [
  [1, 1, ['.DD.', 'DLMD', 'DMMD', '.DD.']], [10, 1, ['DD..', 'DLD.', '.DMD', '..D.']], [6, 6, ['.DDD', 'DLMD', 'DMD.', '.D..']],
  [12, 7, ['.D.', 'DLD', 'DMD', '.D.']], [1, 10, ['DDD.', 'DLMD', '.DMD', '..D.']], [8, 11, ['.DD', 'DLD', 'DMD', 'DD.']],
  [4, 3, ['D']], [13, 13, ['DD']], [3, 14, ['D']],
];
const flecks = (dark, metal, light) => { const c = canvas(); for (const [ox, oy, r] of FLECKS) c.rows(r, { D: hex(dark), M: hex(metal), L: hex(light) }, ox, oy); return c; };
saveBlock(ORES.enderite.block, flecks(tierBy.enderite.dark, tierBy.enderite.color, tierBy.enderite.light));
saveBlock(ORES.vibranium.block, flecks('#7f8a99', '#e9eef5', '#ffffff'));
const metal = (t) => { const c = canvas(); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const edge = x === 0 || y === 0 || x === 15 || y === 15; c.set(x, y, edge ? hex(t.dark) : mix(hex(t.color), hex(t.light), (x + y < 8 ? 0.5 : 0) + noise(x, y, 3) * 0.25)); } return c; };
saveBlock(ENDERITE_BLOCK, metal(tierBy.enderite)); saveBlock(id('latverian_block'), metal(tierBy.doom)); saveBlock(id('vibranium_block'), metal(tierBy.vibranium));
// Pack icon: the Doom Pickaxe, four times the size.
for (const dir of [BP, RP]) {
  const small = canvas(); small.rows(TOOL_ART.pickaxe, pal(tierBy.doom)); const big = canvas(64);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const c = small.get(x >> 2, y >> 2); big.set(x, y, c[3] ? c : [20, 12, 30, 255]); }
  writeFileSync(join(dir, 'pack_icon.png'), png(big));
}
json(join(RP, 'textures', 'item_texture.json'), { resource_pack_name: NS, texture_name: 'atlas.items', texture_data: itemTex });
json(join(RP, 'textures', 'terrain_texture.json'), { resource_pack_name: NS, texture_name: 'atlas.terrain', padding: 8, num_mip_levels: 4, texture_data: terrainTex });
// The ore's two layers: the stone cube, and the flecks a hair outside it (no flicker between the two).
const face = (m) => Object.fromEntries(['north', 'south', 'east', 'west', 'up', 'down'].map((f) => [f, { uv: [0, 0], uv_size: [16, 16], ...(m ? { material_instance: m } : {}) }]));
json(join(RP, 'models', 'blocks', 'enderite_ore.geo.json'), { format_version: '1.12.0', 'minecraft:geometry': [{
  description: { identifier: `geometry.${NS}.ore`, texture_width: 16, texture_height: 16, visible_bounds_width: 2, visible_bounds_height: 2, visible_bounds_offset: [0, 0.5, 0] },
  bones: [{ name: 'ore', pivot: [0, 0, 0], cubes: [
    { origin: [-8, 0, -8], size: [16, 16, 16], uv: face(null) },
    { origin: [-8, 0, -8], size: [16, 16, 16], inflate: 0.02, uv: face('flecks') },
  ] }],
}] });
json(join(RP, 'blocks.json'), { format_version: '1.21.60', ...Object.fromEntries(BLOCKS.map((b) => [b.full, { sound: b.sound }])) });

// ---------- armor attachables (how it looks worn) ----------
const GEO = { helmet: ['geometry.humanoid.armor.helmet', 'helmet_layer_visible', 1], chestplate: ['geometry.humanoid.armor.chestplate', 'chest_layer_visible', 1], leggings: ['geometry.humanoid.armor.leggings', 'leg_layer_visible', 2], boots: ['geometry.humanoid.armor.boots', 'boot_layer_visible', 1] };
const attach = (full, tier, piece) => json(join(RP, 'attachables', `${short(full)}.json`), { format_version: '1.10.0', 'minecraft:attachable': { description: {
  identifier: full, materials: { default: 'armor', enchanted: 'armor_enchanted' },
  // (The game's own iron armor, tinted the tier's color: vanilla's shape exactly, face left open; nothing copied.)
  textures: { default: `textures/models/armor/iron_${GEO[piece][2]}`, enchanted: 'textures/misc/enchanted_actor_glint' },
  geometry: { default: GEO[piece][0] }, scripts: { parent_setup: `variable.${GEO[piece][1]} = 0.0;` }, render_controllers: [`controller.render.${NS}_armor_${tier}`],
} } });
// How strongly each tier's color is laid over the iron (silver Vibranium only lightly, so it stays bright).
const OVERLAY = { enderite: 0.62, doom: 0.66, vibranium: 0.3 };
json(join(RP, 'render_controllers', 'enderite_armor.render_controllers.json'), { format_version: '1.8.0', render_controllers: Object.fromEntries(TIERS.map((t) => {
  const [r, g, b] = hex(t.color).map((v) => +(v / 255).toFixed(3));
  return [`controller.render.${NS}_armor_${t.id}`, { geometry: 'Geometry.default', materials: [{ '*': 'variable.is_enchanted ? Material.enchanted : Material.default' }], textures: ['Texture.default', 'Texture.enchanted'], overlay_color: { r, g, b, a: OVERLAY[t.id] } }];
})) });
for (const t of TIERS) for (const piece of ARMOR) attach(gear(t.id, piece), t.id, piece);
attach(DOOM_CAPE, 'doom', 'chestplate');

// ---------- the colored armor bar: a HUD layer over the armor bar ----------
// The script sends a hidden title "ENDARMOR:" + 20 letters (a half-icon each: E/D/V a tier, anything else none). The
// title itself is hidden; this layer shows each icon in its tier's color over the vanilla one.
const P = 'ENDARMOR:';
const S = `(#armor_text - '${P}')`;
const ch = (k) => `(('%.${k + 1}s' * ${S}) - ('%.${k}s' * ${S}))`;
// (The game's own armor icons, tinted: the same shapes exactly, over the vanilla ones.)
const TINT = { enderite: [0.78, 0.5, 1.0], doom: [0.35, 0.85, 0.48], vibranium: [0.86, 0.94, 1.0] };
const icons = [];
for (let i = 0; i < 10; i++) {
  const a = ch(2 * i); const b = ch(2 * i + 1);
  for (const t of TIERS) {
    const L = t.id[0].toUpperCase();
    for (const [kind, vis] of [['full', `((${a} = '${L}') and (${b} = '${L}'))`], ['half', `((${a} = '${L}') and (not (${b} = '${L}')))`]]) {
      icons.push({ [`armor_${i}_${t.id}_${kind}@hud.${NS}_armor_icon`]: { offset: [i * 8, 0], texture: `textures/ui/armor_${kind}`, color: TINT[t.id], bindings: [{ binding_type: 'view', source_control_name: `${NS}_armor_bar`, source_property_name: vis, target_property_name: '#visible' }] } });
    }
  }
}
json(join(RP, 'ui', 'hud_screen.json'), {
  namespace: 'hud',
  [`${NS}_armor_icon`]: { type: 'image', size: [9, 9], anchor_from: 'top_left', anchor_to: 'top_left', layer: 1 },
  [`${NS}_armor_bar`]: {
    type: 'panel', size: [81, 9], anchor_from: 'bottom_left', anchor_to: 'bottom_left', offset: [-1, -40], layer: 2,
    bindings: [
      { binding_name: '#hud_title_text_string', binding_name_override: '#armor_text', binding_type: 'global' },
      { binding_type: 'view', source_property_name: `(('%.${P.length}s' * #armor_text) = '${P}')`, target_property_name: '#visible' },
    ],
    controls: icons,
  },
  // (Placed beside the game's armor row, in each of its HUD layouts, where Mojang places it.)
  centered_gui_elements_at_bottom_middle: { modifications: [{ array_name: 'controls', operation: 'insert_back', value: [{ [`${NS}_armor_bar@hud.${NS}_armor_bar`]: {} }] }] },
  centered_gui_elements_at_bottom_middle_touch: { modifications: [{ array_name: 'controls', operation: 'insert_back', value: [{ [`${NS}_armor_bar@hud.${NS}_armor_bar`]: {} }] }] },
  not_centered_gui_elements: { modifications: [{ array_name: 'controls', operation: 'insert_back', value: [{ [`${NS}_armor_bar@hud.${NS}_armor_bar`]: { anchor_from: 'top_left', anchor_to: 'top_left', offset: [2, 2] } }] }] },
  // (The title that carries it isn't shown.)
  hud_title_text: { modifications: [{ array_name: 'bindings', operation: 'insert_back', value: [{ binding_name: '#hud_title_text_string' }, { binding_type: 'view', source_property_name: `(not (('%.${P.length}s' * #hud_title_text_string) = '${P}'))`, target_property_name: '#visible' }] }] },
});

// ---------- language, and what's in the add-on ----------
mkdirSync(join(RP, 'texts'), { recursive: true });
writeFileSync(join(RP, 'texts', 'languages.json'), '["en_US"]\n');
writeFileSync(join(RP, 'texts', 'en_US.lang'), [`pack.name=Enderite, Doom & Vibranium`, ...BLOCKS.map((b) => `tile.${b.full}.name=${b.name}`)].join('\n') + '\n');
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const files = [...walk(BP), ...walk(RP)].map((p) => relative(ROOT, p)).sort();
json(join(ROOT, 'files.json'), { name: 'Enderite, Doom & Vibranium', file: 'Enderite-Doom-and-Vibranium.mcaddon', version: VERSION.join('.'), minGame: MIN_ENGINE.join('.'), items, names, blocks: BLOCKS.map((b) => b.full), recipes, stats: Object.fromEntries(TIERS.map((t) => [t.id, statsOf(t)])), files });
console.log(`enderite: ${items.length} items, ${BLOCKS.length} blocks, ${recipes.length} recipes, ${files.length} files`);
