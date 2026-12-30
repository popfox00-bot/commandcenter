// Mining Plus's metals, for scripts/build-ore-finder.mjs: the ore blocks and where the world makes them, the raw ores,
// ingots, nuggets and blocks, every tier's tools and armor (and the armored elytras), their recipes, and all their
// art (16 × 16 pixel art drawn in code, shaded with each metal's own six-tone ramp: scripts/enderite-art.mjs), the
// armor as it's worn, and the block names.
import * as ART from './enderite-art.mjs';
import { join } from 'node:path';
import { NS, id, gear, TOOLS, ARMOR, TIERS, statsOf, ORES, NETHER_STONES, EMERALD_VEINS, LESSER, ALLOYS, METAL_BLOCKS, NUGGETS, ARMORED_ELYTRA, POWERS, RANGED, bowId, shieldId, BIG_TIERS, bigToolsOf, TEMPLATES, templateId, fromPiece, rawBlockId, BOW_TEMPLATE, bigBlockOf } from '../web/apps/minecraft/addons/ore-finder/BP/scripts/metals.js';

const R = ART.ramp;
// Each metal's colours: metal (the body), accent (gems, highlights), trim (bands, edges).
const COLORS = {
  emerald: { metal: R({ h: 145, s: 0.62, l: 0.44 }), accent: R({ h: 160, s: 0.85, l: 0.72, spread: 0.6 }), trim: R({ h: 150, s: 0.45, l: 0.24 }) },
  platinum: { metal: R({ h: 210, s: 0.07, l: 0.8, spread: 1.15, shift: 6 }), accent: R({ h: 195, s: 0.55, l: 0.93, spread: 0.4 }), trim: R({ h: 220, s: 0.1, l: 0.52 }) },
  tungsten: { metal: R({ h: 218, s: 0.07, l: 0.34 }), accent: R({ h: 28, s: 0.75, l: 0.56 }), trim: R({ h: 220, s: 0.05, l: 0.18, spread: 0.6 }) },
  titanium: { metal: R({ h: 205, s: 0.14, l: 0.64, spread: 1.1 }), accent: R({ h: 192, s: 0.75, l: 0.76, spread: 0.6 }), trim: R({ h: 214, s: 0.18, l: 0.38 }) },
  wolframite: { metal: R({ h: 22, s: 0.25, l: 0.26 }), accent: R({ h: 36, s: 0.45, l: 0.52 }), trim: R({ h: 20, s: 0.2, l: 0.15 }) },
  scheelite: { metal: R({ h: 42, s: 0.6, l: 0.68 }), accent: R({ h: 48, s: 0.85, l: 0.82, spread: 0.5 }), trim: R({ h: 32, s: 0.45, l: 0.42 }) },
  rutile: { metal: R({ h: 10, s: 0.62, l: 0.36 }), accent: R({ h: 38, s: 0.85, l: 0.6 }), trim: R({ h: 8, s: 0.5, l: 0.2 }) },
  ilmenite: { metal: R({ h: 235, s: 0.08, l: 0.22, spread: 0.8 }), accent: R({ h: 262, s: 0.45, l: 0.6 }), trim: R({ h: 230, s: 0.05, l: 0.12, spread: 0.5 }) },
  sperrylite: { metal: R({ h: 48, s: 0.1, l: 0.76 }), accent: R({ h: 52, s: 0.4, l: 0.9, spread: 0.4 }), trim: R({ h: 40, s: 0.1, l: 0.48 }) },
  cooperite: { metal: R({ h: 185, s: 0.12, l: 0.5 }), accent: R({ h: 175, s: 0.4, l: 0.74 }), trim: R({ h: 190, s: 0.1, l: 0.28 }) },
};
Object.assign(ART.MATERIALS, COLORS); // (Enderite's are there already.)
const mats = (k) => { const M = ART.MATERIALS[k]; return { m: M.metal, a: M.accent, t: M.trim, h: ART.HANDLES.wood, s: ART.HANDLES.string }; };
const drawn = (shape, k) => ART.icon(ART.SHAPES[shape], mats(k));
const short = (full) => full.split(':')[1];
const cap = (s) => s[0].toUpperCase() + s.slice(1);

// Ore flecks (a see-through layer over Minecraft's own stone, so the ore matches it, even under a texture pack).
const FLECKS = [
  [1, 1, ['.DD.', 'DLMD', 'DMMD', '.DD.']], [10, 1, ['DD..', 'DLD.', '.DMD', '..D.']], [6, 6, ['.DDD', 'DLMD', 'DMD.', '.D..']],
  [12, 7, ['.D.', 'DLD', 'DMD', '.D.']], [1, 10, ['DDD.', 'DLMD', '.DMD', '..D.']], [8, 11, ['.DD', 'DLD', 'DMD', 'DD.']],
  [4, 3, ['D']], [13, 13, ['DD']], [3, 14, ['D']],
];
const flecks = (k) => { const M = ART.MATERIALS[k]; const c = ART.canvas(16); for (const [ox, oy, r] of FLECKS) r.forEach((row, y) => [...row].forEach((ch, x) => { const col = { D: M.metal[0], M: M.metal[3], L: M.accent[4] }[ch]; if (col) c.set(ox + x, oy + y, col); })); return c; };
/** A decorative block: polished tiles, four by four, each with a lit edge and a diagonal sheen. */
function tileBlock(k) {
  const M = ART.MATERIALS[k]; const c = ART.canvas(16);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const tx = x % 4; const ty = y % 4; let t = 3;
    if (tx === 0 || ty === 0) t = 4.6; else if (tx === 3 || ty === 3) t = 1.3; else if ((tx + ty) % 4 === 0) t = 4;
    const odd = (Math.floor(x / 4) + Math.floor(y / 4)) % 2 === 1; if (odd) t -= 0.7; // (a checker of lighter and darker tiles)
    c.set(x, y, (odd && t > 3.2 && t < 4.4 ? M.accent : M.metal)[Math.max(0, Math.min(5, Math.round(t)))]);
  }
  return c;
}
/** A shiny metal block: the riveted plates, with extra sparkles (Platinum and Titanium). */
function shinyBlock(k) { const c = ART.metalBlock(k); const A = ART.MATERIALS[k].accent; for (const [x, y] of [[2, 2], [3, 3], [11, 4], [4, 12], [12, 11], [13, 12]]) c.set(x, y, A[5]); return c; }
// A kite shield (face, rim, a boss in the middle) and a smithing template (a slab with the metal's ingot inlaid).
const SHIELD = ['................', '..tttttttttttt..', '..tmmmmmmmmmmt..', '..tmmmmmmmmmmt..', '..tmmmmaammmmt..', '..tmmmaaaammmt..', '..tmmmaaaammmt..', '..tmmmmaammmmt..', '..tmmmmmmmmmmt..', '...tmmmmmmmmt...', '...tmmmmmmmmt...', '....tmmmmmmt....', '.....tmmmmt.....', '......tmmt......', '.......tt.......', '................'];
const TEMPLATE = ['................', '................', '...tttttttttt...', '..thhhhhhhhhht..', '..thhhhhhhhhht..', '..thhhmmmmhhht..', '..thhmmaammhht..', '..thhmaaaamhht..', '..thhmmaammhht..', '..thhhmmmmhhht..', '..thhhhhhhhhht..', '..thhhhhhhhhht..', '...tttttttttt...', '................', '................', '................'];
const SLATE = R({ h: 220, s: 0.12, l: 0.34 });
/** Raw ore stored as a block: lumps of the raw ore, lit from the top left. */
function rawBlock(k) {
  const M = ART.MATERIALS[k]; const c = ART.canvas(16); const h = (x, y) => (((x * 73856093) ^ (y * 19349663)) >>> 0) % 1000 / 1000;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const lump = (Math.sin(x * 1.3 + y * 0.4) + Math.cos(y * 1.1 - x * 0.6)) * 0.8; c.set(x, y, (h(x, y) > 0.86 ? M.accent : M.metal)[Math.max(0, Math.min(5, Math.round(2.6 + lump + (h(x + 3, y) - 0.5) * 1.2 + (x + y < 10 ? 0.4 : 0))))]); }
  return c;
}
/** Shiny items: white glints on the brightest pixels' corner. */
function sparkle(c) { for (const [x, y] of [[3, 2], [12, 3]]) { const p = c.get(x, y); if (p[3]) c.set(x, y, [255, 255, 255, 255]); } return c; }

export function buildMetals({ BP, RP, json, write, items, names, itemTex, icons = {} }) {
  const terrainTex = {}; const blockNames = {}; const blockSounds = {}; const recipes = [];
  const saveItem = (full, c) => { const f = ART.finish(c); icons[short(full)] = f; write(`textures/items/${short(full)}.png`, f); itemTex[`${NS}_${short(full)}`] = { textures: `textures/items/${short(full)}` }; };
  const saveBlockTex = (key, c) => { write(`textures/blocks/${key}.png`, c); terrainTex[`${NS}_${key}`] = { textures: `textures/blocks/${key}` }; };
  const item = (full, name, components, category = 'items') => {
    items.push(full); names[full] = name;
    json(join(BP, 'items', `${short(full)}.json`), { format_version: '1.21.60', 'minecraft:item': { description: { identifier: full, menu_category: { category } }, components: { 'minecraft:icon': `${NS}_${short(full)}`, 'minecraft:display_name': { value: name }, ...components } } });
  };
  const block = (full, name, { seconds, resist = 6, map, sound = 'stone', ore, tex, light = 0 }) => {
    blockNames[full] = name; blockSounds[full] = sound;
    json(join(BP, 'blocks', `${short(full)}.json`), { format_version: '1.26.50', 'minecraft:block': {
      description: { identifier: full, menu_category: { category: ore ? 'nature' : 'construction' } },
      components: {
        'minecraft:tags': ['minecraft:is_pickaxe_item_destructible'],
        'minecraft:destructible_by_mining': { seconds_to_destroy: seconds },
        'minecraft:destructible_by_explosion': { explosion_resistance: resist },
        ...(ore
          ? { 'minecraft:geometry': `geometry.${NS}.ore`, 'minecraft:material_instances': { '*': { texture: ore, render_method: 'opaque' }, flecks: { texture: `${NS}_${tex}`, render_method: 'alpha_test' } }, 'minecraft:loot': 'loot_tables/empty.json' }
          : { 'minecraft:geometry': 'minecraft:geometry.full_block', 'minecraft:material_instances': { '*': { texture: `${NS}_${tex}`, render_method: 'opaque' } } }),
        'minecraft:map_color': map, 'minecraft:light_emission': light,
      },
    } });
  };
  const hexOf = (rgba) => `#${rgba.slice(0, 3).map((v) => v.toString(16).padStart(2, '0')).join('')}`;
  const recipe = (name, body) => { recipes.push(name); json(join(BP, 'recipes', `${name}.json`), { format_version: '1.20.10', ...body }); };
  const shaped = (name, pattern, key, result, count = 1) => recipe(name, { 'minecraft:recipe_shaped': { description: { identifier: `${NS}:${name}` }, tags: ['crafting_table'], pattern, key: Object.fromEntries(Object.entries(key).map(([k, v]) => [k, { item: v }])), unlock: [{ item: Object.values(key)[0] }], result: { item: result, count } } });
  const shapeless = (name, ingredients, result, count = 1) => recipe(name, { 'minecraft:recipe_shapeless': { description: { identifier: `${NS}:${name}` }, tags: ['crafting_table'], ingredients: ingredients.map(([i, n = 1]) => ({ item: i, count: n })), unlock: [{ item: ingredients[0][0] }], result: { item: result, count } } });
  const smelt = (name, input, output) => recipe(name, { 'minecraft:recipe_furnace': { description: { identifier: `${NS}:${name}` }, tags: ['furnace', 'blast_furnace'], input, output } });

  // ---------- ores, and where the world makes them ----------
  json(join(BP, 'loot_tables', 'empty.json'), { pools: [] });
  for (const o of ORES) {
    const k = o.key; const map = hexOf(ART.MATERIALS[k].metal[3]); saveBlockTex(`${k}_ore_flecks`, flecks(k));
    const seconds = o.pick === 'diamond' ? 25 : 4.5; const resist = o.resist ?? 3;
    block(o.block, o.name, { seconds, resist, map, ore: o.base, tex: `${k}_ore_flecks`, sound: o.dim === 'nether' ? 'netherrack' : 'stone' });
    if (o.deep) block(o.deep, `Deepslate ${o.name}`, { seconds: seconds + 1.5, resist, map, ore: 'deepslate', tex: `${k}_ore_flecks`, sound: 'deepslate' });
    o.veins.forEach(([size, tries, y0, y1], i) => {
      const fid = `${k}_ore_${i}`;
      const replace = o.dim === 'overworld'
        ? [{ places_block: o.block, may_replace: ['minecraft:stone', 'minecraft:granite', 'minecraft:diorite', 'minecraft:andesite'] }, { places_block: o.deep, may_replace: ['minecraft:deepslate', 'minecraft:tuff'] }]
        : [{ places_block: o.block, may_replace: o.replaces ?? NETHER_STONES }];
      json(join(BP, 'features', `${fid}_feature.json`), { format_version: '1.13.0', 'minecraft:ore_feature': { description: { identifier: `${NS}:${fid}_feature` }, count: size, replace_rules: replace } });
      json(join(BP, 'feature_rules', `${fid}_rule.json`), { format_version: '1.13.0', 'minecraft:feature_rules': {
        description: { identifier: `${NS}:${fid}_rule`, places_feature: `${NS}:${fid}_feature` },
        conditions: { placement_pass: 'underground_pass', 'minecraft:biome_filter': [{ test: 'has_biome_tag', operator: '==', value: o.dim }] },
        distribution: { iterations: tries, coordinate_eval_order: 'zyx', x: { distribution: 'uniform', extent: [0, 15] }, y: { distribution: 'uniform', extent: [y0, y1] }, z: { distribution: 'uniform', extent: [0, 15] } },
      } });
    });
  }
  // (Emerald ore everywhere in the overworld, not only mountains: Minecraft's own blocks.)
  { const [size, tries, y0, y1] = EMERALD_VEINS;
    json(join(BP, 'features', 'emerald_ore_feature.json'), { format_version: '1.13.0', 'minecraft:ore_feature': { description: { identifier: `${NS}:emerald_ore_feature` }, count: size, replace_rules: [{ places_block: 'minecraft:emerald_ore', may_replace: ['minecraft:stone'] }, { places_block: 'minecraft:deepslate_emerald_ore', may_replace: ['minecraft:deepslate'] }] } });
    json(join(BP, 'feature_rules', 'emerald_ore_rule.json'), { format_version: '1.13.0', 'minecraft:feature_rules': {
      description: { identifier: `${NS}:emerald_ore_rule`, places_feature: `${NS}:emerald_ore_feature` },
      conditions: { placement_pass: 'underground_pass', 'minecraft:biome_filter': [{ test: 'has_biome_tag', operator: '==', value: 'overworld' }] },
      distribution: { iterations: tries, coordinate_eval_order: 'zyx', x: { distribution: 'uniform', extent: [0, 15] }, y: { distribution: 'uniform', extent: [y0, y1] }, z: { distribution: 'uniform', extent: [0, 15] } },
    } }); }
  // (Geode twins: Platinum's and Titanium's ores on amethyst. The script puts them in geodes as players come near: one
  // geode in two gets 3 to 6.)
  for (const o of ORES.filter((x) => x.geode)) block(o.geode, `Amethyst ${o.name}`, { seconds: o.pick === 'diamond' ? 25 : 4.5, resist: o.resist ?? 3, map: hexOf(ART.MATERIALS[o.key].metal[3]), ore: 'amethyst_block', tex: `${o.key}_ore_flecks`, sound: 'amethyst_block' });
  const face = (m) => Object.fromEntries(['north', 'south', 'east', 'west', 'up', 'down'].map((f) => [f, { uv: [0, 0], uv_size: [16, 16], ...(m ? { material_instance: m } : {}) }]));
  json(join(RP, 'models', 'blocks', 'ore.geo.json'), { format_version: '1.12.0', 'minecraft:geometry': [{
    description: { identifier: `geometry.${NS}.ore`, texture_width: 16, texture_height: 16, visible_bounds_width: 2, visible_bounds_height: 2, visible_bounds_offset: [0, 0.5, 0] },
    bones: [{ name: 'ore', pivot: [0, 0, 0], cubes: [{ origin: [-8, 0, -8], size: [16, 16, 16], uv: face(null) }, { origin: [-8, 0, -8], size: [16, 16, 16], inflate: 0.02, uv: face('flecks') }] }],
  }] });

  // ---------- raw ores, ingots, nuggets, blocks ----------
  item(id('enderite_nugget'), 'Enderite Nugget', {}); saveItem(id('enderite_nugget'), drawn('nugget', 'enderite'));
  for (const k of LESSER) {
    item(id(`raw_${k}`), `Raw ${cap(k)}`, {}); saveItem(id(`raw_${k}`), drawn('raw', k));
    item(id(`${k}_ingot`), `${cap(k)} Ingot`, {}); saveItem(id(`${k}_ingot`), drawn('ingot', k));
    smelt(`${k}_ingot_smelting`, id(`raw_${k}`), id(`${k}_ingot`));
    // (Raw ore stored as a block, 9 ↔ 1.)
    block(rawBlockId(k), `Block of Raw ${cap(k)}`, { seconds: 5, resist: 6, map: hexOf(ART.MATERIALS[k].metal[2]), tex: `raw_${k}_block`, sound: 'stone' });
    saveBlockTex(`raw_${k}_block`, rawBlock(k));
    shaped(`raw_${k}_block`, ['RRR', 'RRR', 'RRR'], { R: id(`raw_${k}`) }, rawBlockId(k));
    shapeless(`raw_${k}_from_block`, [[rawBlockId(k)]], id(`raw_${k}`), 9);
  }
  for (const [k, a] of Object.entries(ALLOYS)) {
    const t = TIERS.find((x) => x.id === k);
    item(id(`${k}_ingot`), `${a.name} Ingot`, { 'minecraft:rarity': t.rarity, ...(t.shiny ? { 'minecraft:glint': true } : {}), 'minecraft:tags': { tags: ['minecraft:transform_materials'] } });
    saveItem(id(`${k}_ingot`), t.shiny ? sparkle(drawn('ingot', k)) : drawn('ingot', k));
    shapeless(`${k}_ingot`, a.from.map(([m, n]) => [id(`${m}_ingot`), n]), id(`${k}_ingot`));
  }
  item(id('enderite_ingot'), 'Enderite Ingot', { 'minecraft:rarity': 'rare', 'minecraft:tags': { tags: ['minecraft:transform_materials'] } }); saveItem(id('enderite_ingot'), drawn('ingot', 'enderite'));
  for (const k of NUGGETS) {
    if (k !== 'enderite') { const t = TIERS.find((x) => x.id === k); item(id(`${k}_nugget`), `${cap(k)} Nugget`, t?.shiny ? { 'minecraft:glint': true } : {}); saveItem(id(`${k}_nugget`), drawn('nugget', k)); }
    shaped(`${k}_ingot_from_nuggets`, ['NNN', 'NNN', 'NNN'], { N: id(`${k}_nugget`) }, id(`${k}_ingot`));
    shapeless(`${k}_nuggets_from_ingot`, [[id(`${k}_ingot`)]], id(`${k}_nugget`), 9);
  }
  for (const k of METAL_BLOCKS) {
    const full = id(`${k}_block`); const deco = LESSER.includes(k);
    const t = TIERS.find((x) => x.id === k);
    block(full, deco ? `${cap(k)} Tiles` : `Block of ${cap(k)}`, { seconds: deco ? 4 : 8, resist: 1200, map: hexOf(ART.MATERIALS[k].metal[3]), tex: `${k}_block`, sound: deco ? 'stone' : 'metal', light: t?.shiny ? 3 : 0 });
    saveBlockTex(`${k}_block`, deco ? tileBlock(k) : t?.shiny ? shinyBlock(k) : ART.metalBlock(k));
    shaped(`${k}_block`, ['III', 'III', 'III'], { I: id(`${k}_ingot`) }, full);
    shapeless(`${k}_ingot_from_block`, [[full]], id(`${k}_ingot`), 9);
  }

  // ---------- tools and armor ----------
  const TOOL_TAG = { sword: 'minecraft:is_sword', pickaxe: 'minecraft:is_pickaxe', axe: 'minecraft:is_axe', shovel: 'minecraft:is_shovel', hoe: 'minecraft:is_hoe' };
  const DIG = { pickaxe: 'minecraft:is_pickaxe_item_destructible', axe: 'minecraft:is_axe_item_destructible', shovel: 'minecraft:is_shovel_item_destructible', hoe: 'minecraft:is_hoe_item_destructible' };
  const SLOT = { helmet: ['slot.armor.head', 'armor_head'], chestplate: ['slot.armor.chest', 'armor_torso'], leggings: ['slot.armor.legs', 'armor_legs'], boots: ['slot.armor.feet', 'armor_feet'] };
  const TOOL_PATTERN = { sword: ['I', 'I', 'R'], pickaxe: ['III', ' R ', ' R '], axe: ['II', 'IR', ' R'], shovel: ['I', 'R', 'R'], hoe: ['II', ' R', ' R'] };
  const ARMOR_PATTERN = { helmet: ['III', 'I I'], chestplate: ['I I', 'III', 'III'], leggings: ['III', 'I I', 'I I'], boots: ['I I', 'I I'] };
  const repair = (ingot, max) => ({ 'minecraft:repairable': { repair_items: [{ items: [ingot], repair_amount: Math.round(max / 4) }] } });
  const GEO = { helmet: ['geometry.humanoid.armor.helmet', 'helmet_layer_visible', 1], chestplate: ['geometry.humanoid.armor.chestplate', 'chest_layer_visible', 1], leggings: ['geometry.humanoid.armor.leggings', 'leg_layer_visible', 2], boots: ['geometry.humanoid.armor.boots', 'boot_layer_visible', 1] };
  for (const t of TIERS) {
    const s = statsOf(t); const extra = { 'minecraft:rarity': t.rarity, ...(t.shiny ? { 'minecraft:glint': true } : {}) };
    const tierTag = t.base === 'netherite' ? 'minecraft:netherite_tier' : 'minecraft:diamond_tier';
    for (const tool of TOOLS) {
      const speeds = tool === 'sword' ? [{ block: 'minecraft:web', speed: 15 }, { block: 'minecraft:bamboo', speed: 15 }] : [{ block: { tags: `q.any_tag('${DIG[tool]}')` }, speed: s.tool.speed }];
      if (tool === 'pickaxe' && POWERS[t.id].obsidian) for (const b of ['minecraft:obsidian', 'minecraft:crying_obsidian', 'minecraft:ancient_debris', 'minecraft:respawn_anchor']) speeds.unshift({ block: b, speed: POWERS[t.id].obsidian });
      item(gear(t.id, tool), `${t.name} ${cap(tool)}`, {
        'minecraft:max_stack_size': 1, 'minecraft:hand_equipped': true,
        'minecraft:durability': { max_durability: s.tool.durability }, 'minecraft:damage': { value: s.damage[tool] - 1 },
        'minecraft:enchantable': { slot: tool, value: s.tool.enchant },
        'minecraft:digger': { use_efficiency: true, destroy_speeds: speeds },
        'minecraft:tags': { tags: [TOOL_TAG[tool], 'minecraft:is_tool', tierTag, 'minecraft:transformable_items'] },
        ...repair(t.ingot, s.tool.durability), ...extra,
      }, 'equipment');
      shaped(`${t.id}_${tool}`, TOOL_PATTERN[tool], { I: t.ingot, R: 'minecraft:stick' }, gear(t.id, tool));
      saveItem(gear(t.id, tool), t.shiny ? sparkle(drawn(tool, t.id)) : drawn(tool, t.id));
    }
    for (const piece of ARMOR) {
      const a = s.armor[piece];
      item(gear(t.id, piece), `${t.name} ${cap(piece)}`, {
        'minecraft:max_stack_size': 1, 'minecraft:wearable': { slot: SLOT[piece][0], protection: a.protection },
        'minecraft:durability': { max_durability: a.durability }, 'minecraft:enchantable': { slot: SLOT[piece][1], value: s.tool.enchant },
        'minecraft:tags': { tags: ['minecraft:is_armor', 'minecraft:trimmable_armors', 'minecraft:transformable_items'] }, ...repair(t.ingot, a.durability), ...extra,
      }, 'equipment');
      shaped(`${t.id}_${piece}`, ARMOR_PATTERN[piece], { I: t.ingot }, gear(t.id, piece));
      saveItem(gear(t.id, piece), t.shiny ? sparkle(drawn(piece, t.id)) : drawn(piece, t.id));
      json(join(RP, 'attachables', `${t.id}_${piece}.json`), { format_version: '1.10.0', 'minecraft:attachable': { description: {
        identifier: gear(t.id, piece), materials: { default: 'armor', enchanted: 'armor_enchanted' },
        textures: { default: `textures/models/armor/${t.id}_${GEO[piece][2]}`, enchanted: 'textures/misc/enchanted_actor_glint' },
        geometry: { default: GEO[piece][0] }, scripts: { parent_setup: `variable.${GEO[piece][1]} = 0.0;` }, render_controllers: ['controller.render.armor'],
      } } });
    }
    for (const n of [1, 2]) write(`textures/models/armor/${t.id}_${n}.png`, ART.armorLayer(n, t.id));
    // (The armored elytra: crafted as this token, it becomes a real elytra carrying the chestplate's armor.)
    if (t.elytra) {
      item(ARMORED_ELYTRA(t.id), `${t.name} Armored Elytra`, { 'minecraft:max_stack_size': 1, 'minecraft:rarity': 'epic', 'minecraft:glint': true }, 'equipment');
      shapeless(`${t.id}_armored_elytra`, [[gear(t.id, 'chestplate')], ['minecraft:elytra']], ARMORED_ELYTRA(t.id));
      saveItem(ARMORED_ELYTRA(t.id), drawn('elytra', t.id));
    }
  }

  // ---------- smithing upgrade templates (a choice: the gear crafts outright too) ----------
  for (const [tier, tp] of Object.entries(TEMPLATES)) {
    const t = TIERS.find((x) => x.id === tier); const tid = templateId(tier);
    item(tid, `${t.name} Upgrade`, { 'minecraft:rarity': t.rarity, 'minecraft:tags': { tags: ['minecraft:transform_templates'] } });
    saveItem(tid, ART.icon(TEMPLATE, { t: SLATE, h: SLATE.map((c, i) => SLATE[Math.min(5, i + 1)]), m: ART.MATERIALS[tier].metal, a: ART.MATERIALS[tier].accent }));
    // (The first: 7 diamonds, the tier's ingot and its stone. Then copied as Netherite's is: a template, 7 diamonds and the stone make two.)
    shaped(`${tier}_upgrade`, ['DID', 'DBD', 'DDD'], { I: t.ingot, D: 'minecraft:diamond', B: tp.block }, tid);
    shaped(`${tier}_upgrade_duplicate`, ['DTD', 'DBD', 'DDD'], { T: tid, D: 'minecraft:diamond', B: tp.block }, tid, 2);
    for (const from of tp.from) for (const piece of [...TOOLS, ...ARMOR]) {
      recipe(`smithing_${from}_${piece}_to_${tier}`, { 'minecraft:recipe_smithing_transform': { description: { identifier: `${NS}:smithing_${from}_${piece}_to_${tier}` }, tags: ['smithing_table'], template: tid, base: fromPiece(from, piece), addition: t.ingot, result: gear(tier, piece) } });
    }
  }
  // ---------- hammers and excavators (3 × 3: the script breaks the rest) ----------
  for (const tier of BIG_TIERS) {
    const t = TIERS.find((x) => x.id === tier);
    for (const b of bigToolsOf(tier)) {
      const full = gear(tier, b.kind);
      item(full, `${t.name} ${cap(b.kind)}`, {
        'minecraft:max_stack_size': 1, 'minecraft:hand_equipped': true, 'minecraft:durability': { max_durability: b.durability }, 'minecraft:damage': { value: b.damage - 1 },
        'minecraft:enchantable': { slot: b.digs, value: t.enchant }, 'minecraft:digger': { use_efficiency: true, destroy_speeds: [{ block: { tags: `q.any_tag('${DIG[b.digs]}')` }, speed: b.speed }] },
        'minecraft:tags': { tags: [TOOL_TAG[b.digs], 'minecraft:is_tool', t.base === 'netherite' ? 'minecraft:netherite_tier' : 'minecraft:diamond_tier'] }, ...repair(t.ingot, b.durability), 'minecraft:rarity': t.rarity, ...(t.shiny ? { 'minecraft:glint': true } : {}),
      }, 'equipment');
      shaped(`${tier}_${b.kind}`, b.kind === 'hammer' ? ['BBB', ' S ', ' S '] : ['B', 'S', 'S'], { B: bigBlockOf(tier), S: 'minecraft:stick' }, full);
      saveItem(full, (t.shiny ? sparkle : (c) => c)(ART.icon(b.kind === 'hammer' ? ART.SHAPES.hammer : ART.SHAPES.shovel, mats(tier))));
    }
  }
  // ---------- bows and shields: vanilla's metals and Mining Plus's ----------
  const VANILLA_MATS = {
    copper: { metal: R({ h: 22, s: 0.6, l: 0.5 }), accent: R({ h: 165, s: 0.45, l: 0.55 }), trim: R({ h: 18, s: 0.5, l: 0.3 }) },
    iron: { metal: R({ h: 210, s: 0.05, l: 0.72 }), accent: R({ h: 210, s: 0.05, l: 0.9, spread: 0.4 }), trim: R({ h: 210, s: 0.05, l: 0.42 }) },
    gold: { metal: R({ h: 48, s: 0.85, l: 0.55 }), accent: R({ h: 52, s: 0.9, l: 0.8, spread: 0.4 }), trim: R({ h: 38, s: 0.7, l: 0.35 }) },
    diamond: { metal: R({ h: 178, s: 0.62, l: 0.58 }), accent: R({ h: 180, s: 0.7, l: 0.85, spread: 0.4 }), trim: R({ h: 185, s: 0.5, l: 0.32 }) },
    netherite: { metal: R({ h: 330, s: 0.06, l: 0.27, spread: 0.8 }), accent: R({ h: 20, s: 0.3, l: 0.5 }), trim: R({ h: 330, s: 0.05, l: 0.15, spread: 0.5 }) },
  };
  const matsOf = (k) => { const M = ART.MATERIALS[k] ?? VANILLA_MATS[k]; return { m: M.metal, a: M.accent, t: M.trim, h: ART.HANDLES.wood, s: ART.HANDLES.string }; };
  for (const r of RANGED) {
    const t = TIERS.find((x) => x.id === r.id); const extra = { 'minecraft:rarity': t?.rarity ?? 'common', ...(r.shiny ? { 'minecraft:glint': true } : {}) };
    // A bow: drawn and loosed as a bow is (arrows from the inventory or off hand); its arrows' extra damage and speed
    // come from the script.
    item(bowId(r.id), `${r.name} Bow`, {
      'minecraft:max_stack_size': 1, 'minecraft:hand_equipped': true, 'minecraft:durability': { max_durability: r.bow[0] }, 'minecraft:tags': { tags: ['minecraft:transformable_items'] },
      'minecraft:enchantable': { slot: 'bow', value: r.enchant }, 'minecraft:use_modifiers': { use_duration: 72000, movement_modifier: 0.35 },
      'minecraft:shooter': { ammunition: [{ item: 'minecraft:arrow', use_offhand: true, search_inventory: true, use_in_creative: true }], max_draw_duration: 1, scale_power_by_draw_duration: true, charge_on_draw: false },
      ...repair(r.material, r.bow[0]), ...extra,
    }, 'equipment');
    shaped(`${r.id}_bow`, [' M ', 'MBM', ' M '], { B: 'minecraft:bow', M: r.material }, bowId(r.id));
    saveItem(bowId(r.id), (r.shiny ? sparkle : (c) => c)(ART.icon(ART.SHAPES.bow, matsOf(r.id))));
    // A shield: held (either hand) while sneaking, it blocks blows and shots from in front (the script).
    item(shieldId(r.id), `${r.name} Shield`, {
      'minecraft:max_stack_size': 1, 'minecraft:allow_off_hand': true, 'minecraft:durability': { max_durability: r.shield },
      'minecraft:enchantable': { slot: 'shield', value: r.enchant }, ...repair(r.material, r.shield), ...extra,
    }, 'equipment');
    shaped(`${r.id}_shield`, [' M ', 'MSM', ' M '], { S: 'minecraft:shield', M: r.material }, shieldId(r.id));
    saveItem(shieldId(r.id), (r.shiny ? sparkle : (c) => c)(ART.icon(SHIELD, matsOf(r.id))));
  }

  // ---------- the Bow Upgrade: any bow to any metal's at a smithing table, enchantments kept ----------
  item(BOW_TEMPLATE, 'Bow Upgrade', { 'minecraft:rarity': 'uncommon', 'minecraft:tags': { tags: ['minecraft:transform_templates'] } });
  saveItem(BOW_TEMPLATE, ART.icon(TEMPLATE, { t: SLATE, h: SLATE.map((c, i) => SLATE[Math.min(5, i + 1)]), m: ART.HANDLES.wood, a: ART.HANDLES.string }));
  shapeless('bow_upgrade', [['minecraft:bow'], ['minecraft:string'], ['minecraft:string'], ['minecraft:iron_ingot']], BOW_TEMPLATE);
  shaped('bow_upgrade_duplicate', ['STS', 'SIS'], { T: BOW_TEMPLATE, S: 'minecraft:string', I: 'minecraft:iron_ingot' }, BOW_TEMPLATE, 2);
  for (const to of RANGED) for (const from of ['minecraft:bow', ...RANGED.filter((r) => r.id !== to.id).map((r) => bowId(r.id))]) {
    const name = `smithing_${from.split(':')[1]}_to_${to.id}_bow`;
    recipe(name, { 'minecraft:recipe_smithing_transform': { description: { identifier: `${NS}:${name}` }, tags: ['smithing_table'], template: BOW_TEMPLATE, base: from, addition: to.material, result: bowId(to.id) } });
  }

  json(join(RP, 'textures', 'terrain_texture.json'), { resource_pack_name: NS, texture_name: 'atlas.terrain', padding: 8, num_mip_levels: 4, texture_data: terrainTex });
  json(join(RP, 'blocks.json'), { format_version: '1.21.60', ...Object.fromEntries(Object.entries(blockSounds).map(([b, sound]) => [b, { sound }])) });
  return { recipes, blockNames, blocks: Object.keys(blockNames) };
}
