// Build the Enderite, Doom & Vibranium add-on's files from its data (web/apps/minecraft/addons/enderite): blocks, ore
// generation, items, recipes, armor attachables, item and block art, armor textures, the colored armor bar (icons and
// the HUD layer that draws them), manifests, and files.json (what the Minecraft app zips into a .mcaddon).
// Run: node scripts/build-enderite.mjs
import { writeFormUI } from './cc-form-ui.mjs';
import { writeFileSync, mkdirSync, readdirSync, statSync, rmSync } from 'node:fs';
import * as ART from './enderite-art.mjs';
import { join, relative, dirname } from 'node:path';
import { deflateSync, crc32 } from 'node:zlib';
import { NS, TIERS, ARMOR_ONLY, ARMOR_TIERS, HEROES, TOOLS, ARMOR, statsOf, id, gear, ORES, ENDERITE_BLOCK, ARMORED_ELYTRA, DOOM_BOW, DOOM_CAPE, ELYTRA_DURABILITY, CAP_SHIELD, HYPERFORGED_BLOCK, ADAMANTIUM_BLOCK, MJOLNIR, GAMMA_TROUSERS, CLOAK, SLING_RING, EYE_OF_AGAMOTTO } from '../web/apps/minecraft/addons/enderite/BP/scripts/data.js';
import * as D2 from '../web/apps/minecraft/addons/enderite/BP/scripts/data.js';

const ROOT = new URL('../web/apps/minecraft/addons/enderite/', import.meta.url).pathname;
const BP = join(ROOT, 'BP'); const RP = join(ROOT, 'RP');
for (const d of ['items', 'recipes', 'blocks', 'features', 'feature_rules', 'loot_tables', 'structures', 'entities']) rmSync(join(BP, d), { recursive: true, force: true });
for (const d of ['textures', 'attachables', 'ui', 'models', 'render_controllers', 'animations', 'entity']) rmSync(join(RP, d), { recursive: true, force: true });
// (Raise VERSION with every change, or Minecraft may keep the copy it has.)
const VERSION = [4, 1, 2]; const MIN_ENGINE = [1, 26, 50];
// What changed in each version: shown in the pack's details in Minecraft, so a copy can be told from another.
const HISTORY = [['4.1.2', 'lair cores are plain blocks (their ticking component made the game show them as unknown), and the script wakes a lair\'s boss and goons when you come within 20 blocks of its core; Lair Map and /lair lairs are centred on their spot'], ['4.1.1', '/lair now really registers (cc:lair): Minecraft refused it for its namespace'], ['4.1.0', 'menus redesigned in the shared Command Center style: tiles (four across, an icon over a name) or cards (two across, an icon beside two lines) on rounded dark panels, instead of the plain list'], ['4.0.0', 'everything renamed from enderite: to superhero: (items, blocks, creatures, /superhero:lair, events, saved data): Superheroes items and blocks from before this version are gone from existing worlds'], ['3.8.0', '/lair: where the lairs are (those known, nearest first, or /lair doom for the nearest of one, a new one marked if none is known); also /scriptevent enderite:lair doom'], ['3.7.1', '/instructions (and /tycoon, /minimap) work in worlds without cheats'], ['3.7.0', 'suit art: every hero\'s armor icons (helmet, chestplate, leggings, boots) drawn from their own suit (no more one shape in many colours), and every boss a face and hair under the suit (Thor\'s beard, Doctor Strange\'s goatee, Aquaman\'s long hair…)'], ['3.6.1', 'lairs found in the world are now placed by the script as you explore (placed by world generation their own blocks showed as unknown "?" blocks and no boss woke); never where you have been near, never on a build; flight under full control (the stick, jump and sneak set your movement every tick, and you stay at the height you stop at) instead of the levitation hover that lifted you endlessly'], ['3.6.0', 'every hero\'s own controls: Use, Attack, Sneak + Use (a menu of more powers) and Sneak + Attack, with eight new hero things (Doom\'s Gauntlet, Panther Claws, Adamantium Claws, the Repulsor Gauntlet, Web Shooters, the Pym Regulator, the Penance Chain, the Trident of Neptune)'], ['3.5.1', 'fixes: lair blocks showing as unknown blocks (and so no bosses), invisible structure-void blocks, suit effects flashing and night vision flickering, hovering that always sank, Spider-Man stuck below the top of a wall'], ['3.5.0', 'the Bifrost (a level-5 Mjölnir: anywhere on the map, your places, or Asgard), Loki\'s level-5 Scepter steps to any spot in sight, and Asgard: a floating island of gold and quartz with Odin\'s hall and Asgardians to trade with'], ['3.4.0', 'vehicles: Ghost Rider\'s Hellcycle (fast, a trail of fire, jumps) and the Quinjet (flies where you look, four seats); both levelled at the Hero Forge'], ['3.3.0', 'the villains: Loki, Red Skull, Ultron and Venom, each with a suit, powers, lair, boss and goons; Loki\'s Scepter, the Tesseract and Ultron\'s Core'], ['3.2.0', 'hero levels: forge two of the same piece into one a level up (to 5) at the Hero Forge; a suit works at its lowest piece\'s level, each level stronger'], 
  ['3.1.3', 'tells the Minimap pack (if it\'s there) its places'], ['3.1.2', 'a guide book on first getting one of its items, and /instructions'], ['3.1.1', 'vanilla-style item art: outlines in each item\'s own colour, top-left light, vanilla shapes'], 
  ['3.1.0', 'each Infinity Stone its own power; lairs from single buildings to walled towns, with far more detail; Iron Man\'s is Avengers Tower'],
  ['3.0.0', 'hero lairs in the world (as rare as villages), each with its own blocks, the hero as a boss (beaten, their whole suit) and their goons; Thanos, his Titan suit and the Infinity Gauntlet (six stones in his Sanctuary\'s chests); Lair Maps from Cartographers'],
  ['2.1.1', 'smoother flight (eased, slow falling while hovering), left and right the right way round'],
  ['2.1.0', 'seven more heroes: Thor (Uru, a Nether ore, and Mjölnir), Spider-Man, Hulk, Ant-Man, Doctor Strange (the Cloak, Sling Ring and Eye of Agamotto), Ghost Rider and Aquaman'],
  ['2.0.0', 'Superheroes: Doctor Doom, Black Panther (Vibranium, now dark), Wolverine (Adamantium, a new ore) and Iron Man (Hyperforged Steel) suits with their powers; Captain America\'s Shield for a red, white and blue leather suit'],
  ['1.4.0', 'new art throughout: shaded icons, its own armor on the player, metal blocks; the armor bar drawn whole and lined up'],
  ['1.3.0', 'flight holds its height when you let go'],
  ['1.2.0', 'ores blend into end stone; full-size icons; armor bar icons'],
  ['1.1.0', 'ore generates (fixed); Enderite twice as common; Fortune on nuggets'],
  ['1.0.0', 'first release'],
];
const V = `v${VERSION.join('.')}`;
const historyText = `${V} (Command Center). Changes: ${HISTORY.map(([v, what]) => `${v}: ${what}`).join('; ')}.`;
const UUID = {
  bp: '3a7c1e94-6b2d-4f85-9c10-5e8a2d4b7f31', bpData: '7d2e9f40-1c8b-4a63-b5e7-2f9c0a6d1e52', bpScript: 'b8f4a2c6-9e1d-4b7a-8c35-0d6e2f9a4b13',
  rp: 'e6c3b9a1-4d7f-4e28-9a05-6b1f8c3d2e74', rpRes: '1f9d5c27-8a3e-4b61-a7c4-9e2b0d5f8a96',
};
const json = (p, o) => { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, `${JSON.stringify(o, null, 2)}\n`); };
const short = (full) => full.split(':')[1];

// ---------- manifests ----------
json(join(BP, 'manifest.json'), {
  format_version: 2,
  header: { name: `Superheroes ${V}`, description: `Fan-made hero suits on new metals: Enderite, Doom (Doctor Doom), Vibranium (Black Panther), Adamantium (Wolverine), Hyperforged Steel (Iron Man), Uru (Thor), and the suits of Spider-Man, Hulk, Ant-Man, Doctor Strange, Ghost Rider and Aquaman, with Captain America's Shield. ${historyText}`, uuid: UUID.bp, version: VERSION, min_engine_version: MIN_ENGINE },
  modules: [{ type: 'data', uuid: UUID.bpData, version: VERSION }, { type: 'script', language: 'javascript', uuid: UUID.bpScript, entry: 'scripts/main.js', version: VERSION }],
  dependencies: [{ uuid: UUID.rp, version: VERSION }, { module_name: '@minecraft/server', version: '2.10.0' }, { module_name: '@minecraft/server-ui', version: '2.0.0' }],
  metadata: { authors: ['Command Center'] },
});
json(join(RP, 'manifest.json'), {
  format_version: 2,
  header: { name: `Superheroes ${V}`, description: `Art, the heroes' suits and the colored armor bar for the Superheroes behavior pack. ${historyText}`, uuid: UUID.rp, version: VERSION, min_engine_version: MIN_ENGINE },
  modules: [{ type: 'resources', uuid: UUID.rpRes, version: VERSION }],
  dependencies: [{ uuid: UUID.bp, version: VERSION }],
});

// ---------- blocks, ore generation ----------
const BLOCKS = [
  { full: ORES.enderite.block, name: 'Enderite Ore', seconds: 6, resist: 9, light: 0, map: '#7a4fa8', sound: 'stone' },
  { full: ORES.vibranium.block, name: 'Vibranium Ore', seconds: 12, resist: 12, light: 7, map: '#2a2236', sound: 'amethyst_block' },
  { full: ORES.uru.block, name: 'Uru Ore', seconds: 12, resist: 1200, light: 3, map: '#9fb4d8', sound: 'nether_gold_ore' },
  { full: ORES.adamantium.block, name: 'Adamantium Ore', seconds: 15, resist: 1200, light: 0, map: '#c9d3df', sound: 'deepslate' },
  { full: ENDERITE_BLOCK, name: 'Block of Enderite', seconds: 10, resist: 1200, light: 0, map: '#9b59d0', sound: 'netherite' },
  { full: id('latverian_block'), name: 'Block of Latverian Metal', seconds: 10, resist: 1200, light: 0, map: '#2e7d4a', sound: 'netherite' },
  { full: id('vibranium_block'), name: 'Block of Vibranium', seconds: 12, resist: 1200, light: 12, map: '#2a2236', sound: 'netherite' },
  { full: ADAMANTIUM_BLOCK, name: 'Block of Adamantium', seconds: 15, resist: 1200, light: 0, map: '#c9d3df', sound: 'netherite' },
  { full: HYPERFORGED_BLOCK, name: 'Block of Hyperforged Steel', seconds: 12, resist: 1200, light: 0, map: '#5a5f66', sound: 'netherite' },
  { full: D2.HERO_FORGE, name: 'Hero Forge', seconds: 8, resist: 1200, light: 10, map: '#3a2a4a', sound: 'anvil' },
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
        ? { 'minecraft:geometry': `geometry.${NS}.ore`, 'minecraft:material_instances': { '*': { texture: { [ORES.enderite.block]: 'end_stone', [ORES.vibranium.block]: 'amethyst_block', [ORES.adamantium.block]: 'deepslate', [ORES.uru.block]: 'netherrack' }[b.full], render_method: 'opaque' }, flecks: { texture: `${NS}_${short(b.full)}`, render_method: 'alpha_test' } } }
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

// Adamantium: rare, deep in the overworld's deepslate (as diamonds are), veins of 4.
json(join(BP, 'features', 'adamantium_ore_feature.json'), { format_version: '1.13.0', 'minecraft:ore_feature': { description: { identifier: `${NS}:adamantium_ore_feature` }, count: 4, replace_rules: [{ places_block: ORES.adamantium.block, may_replace: [ORES.adamantium.replaces] }] } });
json(join(BP, 'feature_rules', 'adamantium_ore_rule.json'), { format_version: '1.13.0', 'minecraft:feature_rules': {
  description: { identifier: `${NS}:adamantium_ore_rule`, places_feature: `${NS}:adamantium_ore_feature` },
  conditions: { placement_pass: 'underground_pass', 'minecraft:biome_filter': [{ test: 'has_biome_tag', operator: '==', value: 'overworld' }] },
  distribution: { iterations: 5, coordinate_eval_order: 'zyx', x: { distribution: 'uniform', extent: [0, 15] }, y: { distribution: 'uniform', extent: [-63, -8] }, z: { distribution: 'uniform', extent: [0, 15] } },
} });

// Uru (Thor's): in the Nether's netherrack, as nether gold is, in small veins.
json(join(BP, 'features', 'uru_ore_feature.json'), { format_version: '1.13.0', 'minecraft:ore_feature': { description: { identifier: `${NS}:uru_ore_feature` }, count: 4, replace_rules: [{ places_block: ORES.uru.block, may_replace: [ORES.uru.replaces] }] } });
json(join(BP, 'feature_rules', 'uru_ore_rule.json'), { format_version: '1.13.0', 'minecraft:feature_rules': {
  description: { identifier: `${NS}:uru_ore_rule`, places_feature: `${NS}:uru_ore_feature` },
  conditions: { placement_pass: 'underground_pass', 'minecraft:biome_filter': [{ test: 'has_biome_tag', operator: '==', value: 'nether' }] },
  distribution: { iterations: 8, coordinate_eval_order: 'zyx', x: { distribution: 'uniform', extent: [0, 15] }, y: { distribution: 'uniform', extent: [10, 117] }, z: { distribution: 'uniform', extent: [0, 15] } },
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
item(id('raw_adamantium'), 'Raw Adamantium', { 'minecraft:rarity': 'rare' });
item(id('adamantium_ingot'), 'Adamantium Ingot', { 'minecraft:rarity': 'epic' });
item(id('hyperforged_ingot'), 'Hyperforged Steel Ingot', { 'minecraft:rarity': 'rare' });
item(id('raw_uru'), 'Raw Uru', { 'minecraft:rarity': 'rare' });
item(id('uru_ingot'), 'Uru Ingot', { 'minecraft:rarity': 'epic' });
item(id('spider_silk'), 'Spider Silk', {});
item(id('pym_particles'), 'Pym Particles', { 'minecraft:rarity': 'rare' });
item(id('mystic_cloth'), 'Mystic Cloth', { 'minecraft:rarity': 'rare' });
item(id('hellfire_chain'), 'Hellfire Chain', { 'minecraft:rarity': 'rare' });
item(id('atlantean_scale'), 'Atlantean Scale', { 'minecraft:rarity': 'rare' });
item(id('trickster_leather'), 'Trickster Leather', { 'minecraft:rarity': 'rare' });
item(id('hydra_alloy'), 'Hydra Alloy', { 'minecraft:rarity': 'rare' });
item(id('ultron_alloy'), 'Ultron Alloy', { 'minecraft:rarity': 'epic' });
item(id('symbiote_goo'), 'Symbiote Goo', { 'minecraft:rarity': 'rare' });
item(D2.LOKI_SCEPTER, "Loki's Scepter", { 'minecraft:max_stack_size': 1, 'minecraft:hand_equipped': true, 'minecraft:rarity': 'epic', 'minecraft:damage': { value: 8 }, 'minecraft:glint': true }, 'equipment');
item(D2.TESSERACT, 'Tesseract', { 'minecraft:max_stack_size': 1, 'minecraft:allow_off_hand': true, 'minecraft:rarity': 'epic', 'minecraft:glint': true }, 'equipment');
item(D2.ULTRON_CORE, "Ultron's Core", { 'minecraft:max_stack_size': 1, 'minecraft:allow_off_hand': true, 'minecraft:rarity': 'epic' }, 'equipment');
item(MJOLNIR, 'Mjölnir', { 'minecraft:max_stack_size': 1, 'minecraft:hand_equipped': true, 'minecraft:rarity': 'epic', 'minecraft:damage': { value: 11 }, 'minecraft:glint': true }, 'equipment');
item(SLING_RING, 'Sling Ring', { 'minecraft:max_stack_size': 1, 'minecraft:allow_off_hand': true, 'minecraft:rarity': 'epic' }, 'equipment');
item(EYE_OF_AGAMOTTO, 'Eye of Agamotto', { 'minecraft:max_stack_size': 1, 'minecraft:allow_off_hand': true, 'minecraft:rarity': 'epic', 'minecraft:glint': true }, 'equipment');
item(CAP_SHIELD, "Captain America's Shield", { 'minecraft:max_stack_size': 1, 'minecraft:allow_off_hand': true, 'minecraft:hand_equipped': true, 'minecraft:rarity': 'epic', 'minecraft:damage': { value: 6 } }, 'equipment');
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
}
// Armor: every tier's (the heroes' suits named for them).
for (const t of ARMOR_TIERS) {
  const s = statsOf(t);
  for (const piece of ARMOR) {
    const a = s.armor[piece];
    item(gear(t.id, piece), `${HEROES[t.id] ?? t.name} ${piece[0].toUpperCase()}${piece.slice(1)}`, {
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
{ const m = statsOf(ARMOR_TIERS.find((t) => t.id === 'mystic'));
  item(CLOAK, 'Cloak of Levitation', { 'minecraft:max_stack_size': 1, 'minecraft:wearable': { slot: 'slot.armor.chest', protection: 8 }, 'minecraft:durability': { max_durability: m.armor.chestplate.durability }, 'minecraft:enchantable': { slot: 'armor_torso', value: m.tool.enchant }, 'minecraft:tags': { tags: ['minecraft:is_armor'] }, 'minecraft:rarity': 'epic' }, 'equipment'); }
item(GAMMA_TROUSERS, 'Gamma Trousers (Hulk)', { 'minecraft:max_stack_size': 1, 'minecraft:wearable': { slot: 'slot.armor.legs', protection: 6 }, 'minecraft:durability': { max_durability: 900 }, 'minecraft:enchantable': { slot: 'armor_legs', value: 15 }, 'minecraft:tags': { tags: ['minecraft:is_armor'] }, 'minecraft:rarity': 'epic' }, 'equipment');
item(ARMORED_ELYTRA, 'Enderite Armored Elytra', { 'minecraft:max_stack_size': 1, 'minecraft:rarity': 'epic', 'minecraft:glint': true }, 'equipment');
item(DOOM_BOW, 'Doom Bow', { 'minecraft:max_stack_size': 1, 'minecraft:rarity': 'epic', 'minecraft:glint': true }, 'equipment');

// ---------- recipes ----------
const recipes = [];
const shaped = (name, pattern, key, result, count = 1) => { recipes.push(name); json(join(BP, 'recipes', `${name}.json`), { format_version: '1.20.10', 'minecraft:recipe_shaped': { description: { identifier: `${NS}:${name}` }, tags: ['crafting_table'], pattern, key: Object.fromEntries(Object.entries(key).map(([k, v]) => [k, { item: v }])), unlock: [{ item: Object.values(key)[0] }], result: { item: result, count } } }); };
const shapeless = (name, ingredients, result, count = 1) => { recipes.push(name); json(join(BP, 'recipes', `${name}.json`), { format_version: '1.20.10', 'minecraft:recipe_shapeless': { description: { identifier: `${NS}:${name}` }, tags: ['crafting_table'], ingredients: ingredients.map((i) => ({ item: i })), unlock: [{ item: ingredients[0] }], result: { item: result, count } } }); };
shaped('enderite_ingot_from_nuggets', ['NNN', 'NNN', 'NNN'], { N: id('enderite_nugget') }, id('enderite_ingot'));
shapeless('enderite_nuggets_from_ingot', [id('enderite_ingot')], id('enderite_nugget'), 9);
for (const [blk, ingot] of [[ENDERITE_BLOCK, id('enderite_ingot')], [id('latverian_block'), id('latverian_ingot')], [id('vibranium_block'), id('vibranium_ingot')], [ADAMANTIUM_BLOCK, id('adamantium_ingot')], [HYPERFORGED_BLOCK, id('hyperforged_ingot')]]) {
  shaped(`${short(blk)}`, ['III', 'III', 'III'], { I: ingot }, blk);
  shapeless(`${short(ingot)}_from_block`, [blk], ingot, 9);
}
// Latverian Metal: an Enderite ingot, a Netherite ingot and a Netherite Upgrade (the smithing table only takes armor and
// tools to upgrade, so it's made at a crafting table from the same three).
shapeless('latverian_ingot', [id('enderite_ingot'), 'minecraft:netherite_ingot', 'minecraft:netherite_upgrade_smithing_template'], id('latverian_ingot'));
recipes.push('raw_vibranium_blasting');
json(join(BP, 'recipes', 'raw_vibranium_blasting.json'), { format_version: '1.20.10', 'minecraft:recipe_furnace': { description: { identifier: `${NS}:raw_vibranium_blasting` }, tags: ['blast_furnace'], input: id('raw_vibranium'), output: id('vibranium_ingot') } });
// Raw Adamantium smelts (furnace or blast furnace) into an ingot.
recipes.push('adamantium_ingot_smelting');
json(join(BP, 'recipes', 'adamantium_ingot_smelting.json'), { format_version: '1.20.10', 'minecraft:recipe_furnace': { description: { identifier: `${NS}:adamantium_ingot_smelting` }, tags: ['furnace', 'blast_furnace'], input: id('raw_adamantium'), output: id('adamantium_ingot') } });
// Hyperforged Steel: 5 iron ingots and 4 netherite ingots laid out as TNT is (iron where its gunpowder goes).
shaped('hero_forge', ['EDE', 'IAI', 'OOO'], { E: id('enderite_ingot'), D: 'minecraft:diamond_block', I: 'minecraft:iron_block', A: 'minecraft:anvil', O: 'minecraft:obsidian' }, D2.HERO_FORGE);
shaped('hyperforged_steel_block_forged', ['INI', 'NIN', 'INI'], { I: 'minecraft:iron_ingot', N: 'minecraft:netherite_ingot' }, HYPERFORGED_BLOCK);
// Captain America's Shield: a shield's shape in Vibranium (an iron ingot at the top, as a shield's).
shaped('captain_shield', ['VIV', 'VVV', ' V '], { V: id('vibranium_ingot'), I: 'minecraft:iron_ingot' }, CAP_SHIELD);
// The second wave's materials and items.
recipes.push('uru_ingot_blasting');
json(join(BP, 'recipes', 'uru_ingot_blasting.json'), { format_version: '1.20.10', 'minecraft:recipe_furnace': { description: { identifier: `${NS}:uru_ingot_blasting` }, tags: ['blast_furnace'], input: id('raw_uru'), output: id('uru_ingot') } });
shapeless('spider_silk', ['minecraft:web', 'minecraft:string', 'minecraft:string'], id('spider_silk'), 2);
shapeless('pym_particles', ['minecraft:redstone', 'minecraft:amethyst_shard', 'minecraft:glowstone_dust'], id('pym_particles'), 2);
shapeless('mystic_cloth', ['minecraft:blue_wool', 'minecraft:lapis_lazuli', 'minecraft:ender_pearl'], id('mystic_cloth'), 2);
shapeless('hellfire_chain', ['minecraft:iron_chain', 'minecraft:blaze_powder', 'minecraft:soul_sand'], id('hellfire_chain'), 2);
shapeless('atlantean_scale', ['minecraft:prismarine_crystals', 'minecraft:prismarine_shard', 'minecraft:nautilus_shell'], id('atlantean_scale'), 3);
shaped('mjolnir', ['UUU', 'UUU', ' S '], { U: id('uru_ingot'), S: 'minecraft:stick' }, MJOLNIR);
shaped('gamma_trousers', ['WGW', 'W W', 'W W'], { W: 'minecraft:purple_wool', G: 'minecraft:glowstone' }, GAMMA_TROUSERS);
shapeless('cloak_of_levitation', [gear('mystic', 'chestplate'), 'minecraft:red_wool', 'minecraft:phantom_membrane'], CLOAK);
shaped('sling_ring', [' G ', 'GPG', ' G '], { G: 'minecraft:gold_ingot', P: 'minecraft:ender_pearl' }, SLING_RING);
shaped('eye_of_agamotto', [' G ', 'GEG', ' G '], { G: 'minecraft:gold_ingot', E: 'minecraft:emerald' }, EYE_OF_AGAMOTTO);
const TOOL_PATTERN = { sword: ['I', 'I', 'R'], pickaxe: ['III', ' R ', ' R '], axe: ['II', 'IR', ' R'], shovel: ['I', 'R', 'R'], hoe: ['II', ' R', ' R'] };
const ARMOR_PATTERN = { helmet: ['III', 'I I'], chestplate: ['I I', 'III', 'III'], leggings: ['III', 'I I', 'I I'], boots: ['I I', 'I I'] };
for (const t of TIERS) {
  for (const tool of TOOLS) shaped(`${t.id}_${tool}`, TOOL_PATTERN[tool], { I: t.ingot, R: t.rod }, gear(t.id, tool));
}
for (const t of ARMOR_TIERS) for (const piece of ARMOR) shaped(`${t.id}_${piece}`, ARMOR_PATTERN[piece], { I: t.ingot }, gear(t.id, piece));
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
const saveItem = (full, c) => { write(`textures/items/${short(full)}.png`, ART.finish(c)); itemTex[`${NS}_${short(full)}`] = { textures: `textures/items/${short(full)}` }; };
const saveBlock = (full, c) => { write(`textures/blocks/${short(full)}.png`, c); terrainTex[`${NS}_${short(full)}`] = { textures: `textures/blocks/${short(full)}` }; };

// Item icons (scripts/enderite-art.mjs): silhouettes shaded with each material's six-tone ramp: tools with wooden
// handles, Doom's with blaze rods; Enderite inlaid teal, Doom gold, Vibranium a glowing violet.
const matsOf = (tier, handle = tier === 'doom' ? ART.HANDLES.blaze : ART.HANDLES.wood) => { const M = ART.MATERIALS[tier]; return { m: M.metal, a: M.accent, t: M.trim, h: handle, s: ART.HANDLES.string }; };
const drawn = (shape, tier) => ART.icon(ART.SHAPES[shape], matsOf(tier));
for (const t of TIERS) {
  for (const tool of TOOLS) saveItem(gear(t.id, tool), drawn(tool, t.id));
}
// (Armor icons in each hero's colors.)
for (const t of ARMOR_TIERS) for (const piece of ARMOR) saveItem(gear(t.id, piece), ART.HERO[t.id] ? ART.heroIcon(piece, t.id) : ART.ARMOR_ICON[t.id] ? ART.icon(ART.SHAPES[piece], { ...ART.ARMOR_ICON[t.id](), h: ART.HANDLES.wood }) : drawn(piece, t.id));
saveItem(id('adamantium_ingot'), drawn('ingot', 'adamantium')); saveItem(id('raw_adamantium'), drawn('raw', 'adamantium'));
saveItem(id('hyperforged_ingot'), drawn('ingot', 'hyperforged'));
saveItem(CAP_SHIELD, ART.shieldIcon());
{ const M = ART.MATERIALS; const ic = (sh, m) => ART.icon(ART.SHAPES[sh], { m: m.metal, a: m.accent, t: m.trim, h: ART.HANDLES.wood });
  saveItem(id('uru_ingot'), ic('ingot', M.uru)); saveItem(id('raw_uru'), ic('raw', M.uru)); saveItem(MJOLNIR, ic('hammer', M.uru));
  saveItem(id('spider_silk'), ic('spool', M.spider)); saveItem(id('pym_particles'), ic('vial', M.pym)); saveItem(id('mystic_cloth'), ic('cloth', M.mystic));
  saveItem(SLING_RING, ic('ring', M.mystic)); saveItem(EYE_OF_AGAMOTTO, ic('amulet', M.mystic));
  saveItem(id('hellfire_chain'), ic('chain', M.hellfire)); saveItem(id('atlantean_scale'), ic('scale', M.atlantean));
  saveItem(id('trickster_leather'), ic('cloth', M.loki)); saveItem(id('hydra_alloy'), ic('ingot', M.hydra)); saveItem(id('ultron_alloy'), ic('ingot', M.ultron)); saveItem(id('symbiote_goo'), ic('raw', M.symbiote));
  // (Loki's Scepter: a gold staff, its blue gem in a curved blade; the Tesseract: a glowing blue cube; Ultron's Core: a red eye in a steel ring.)
  const SCEPTER = ['................', '...........aaa..', '..........amtma.', '..........attta.', '..........amtma.', '.........m.aaa..', '........m.......', '.......m........', '......m.........', '.....m..........', '....m...........', '...m............', '..m.............', '.m..............', '................', '................'];
  const CUBE = ['................', '................', '.....tttttt.....', '....taaaaaat....', '...taaammaaat...', '..tttttttttaat..', '..taaaaaaata.t..', '..taammaaata.t..', '..taamMaaata.t..', '..taaaaaaata.t..', '..taaaaaaatat...', '..tttttttttt....', '................', '................', '................', '................'];
  const CORE = ['................', '.....mmmmmm.....', '...mmttttttmm...', '..mttmmmmmmttm..', '..mtmmaaaammtm..', '.mtmmaaaaaammtm.', '.mtmaaaAAaaamtm.', '.mtmaaAAAAaamtm.', '.mtmaaAAAAaamtm.', '.mtmaaaAAaaamtm.', '.mtmmaaaaaammtm.', '..mtmmaaaammtm..', '..mttmmmmmmttm..', '...mmttttttmm...', '.....mmmmmm.....', '................'];
  saveItem(D2.LOKI_SCEPTER, ART.icon(SCEPTER, { m: M.loki.accent, a: M.loki.accent, t: ART.ramp({ h: 205, s: 0.95, l: 0.62, spread: 0.4 }) }));
  saveItem(D2.TESSERACT, ART.icon(CUBE, { t: ART.ramp({ h: 205, s: 0.9, l: 0.45 }), a: ART.ramp({ h: 200, s: 0.95, l: 0.66, spread: 0.4 }), m: ART.ramp({ h: 195, s: 0.6, l: 0.88, spread: 0.3 }) }));
  saveItem(D2.ULTRON_CORE, ART.icon(CORE, { m: M.ultron.metal, t: M.ultron.trim, a: M.ultron.accent }));
  saveItem(GAMMA_TROUSERS, ART.heroIcon('leggings', 'hulk')); // (as they look on him)
  saveItem(CLOAK, ART.icon(ART.SHAPES.cape, { m: ART.HERO.mystic.cape, t: ART.HERO.mystic.gold, a: ART.HERO.mystic.gold })); }
saveItem(id('enderite_ingot'), drawn('ingot', 'enderite')); saveItem(id('latverian_ingot'), drawn('ingot', 'doom')); saveItem(id('vibranium_ingot'), drawn('ingot', 'vibranium'));
saveItem(id('enderite_nugget'), drawn('nugget', 'enderite'));
saveItem(id('raw_vibranium'), drawn('raw', 'vibranium'));
saveItem(DOOM_CAPE, drawn('cape', 'doom'));
saveItem(ARMORED_ELYTRA, drawn('elytra', 'enderite'));
saveItem(DOOM_BOW, drawn('bow', 'doom'));
// Blocks: ores (specks on end stone, on a pale geode-white), and the metal blocks.
// The flecks alone (the stone is the game's own): small outlined clusters, a dark rim, the metal, a highlight.
const FLECKS = [
  [1, 1, ['.DD.', 'DLMD', 'DMMD', '.DD.']], [10, 1, ['DD..', 'DLD.', '.DMD', '..D.']], [6, 6, ['.DDD', 'DLMD', 'DMD.', '.D..']],
  [12, 7, ['.D.', 'DLD', 'DMD', '.D.']], [1, 10, ['DDD.', 'DLMD', '.DMD', '..D.']], [8, 11, ['.DD', 'DLD', 'DMD', 'DD.']],
  [4, 3, ['D']], [13, 13, ['DD']], [3, 14, ['D']],
];
const flecks = (D, M, L) => { const c = canvas(); for (const [ox, oy, r] of FLECKS) c.rows(r, { D, M, L }, ox, oy); return c; };
{ const r = ART.MATERIALS.enderite.metal; saveBlock(ORES.enderite.block, flecks(r[0], r[3], r[5])); }
{ const r = ART.MATERIALS.vibranium.metal; const g = ART.MATERIALS.vibranium.accent; saveBlock(ORES.vibranium.block, flecks(r[0], r[2], g[4])); }
{ const r = ART.MATERIALS.adamantium.metal; saveBlock(ORES.adamantium.block, flecks(r[1], r[4], r[5])); }
{ const r = ART.MATERIALS.uru.metal; const g = ART.MATERIALS.uru.accent; saveBlock(ORES.uru.block, flecks(r[0], r[3], g[4])); }
{ // The Hero Forge: dark Titan-forged stone, a gold rim, a glowing star in the middle of each face.
  const c = ART.canvas(16); const gold = ART.ramp({ h: 44, s: 0.78, l: 0.52 }); const dark = ART.ramp({ h: 270, s: 0.2, l: 0.18, spread: 0.45 }); const glow = ART.ramp({ h: 48, s: 1, l: 0.7, spread: 0.4 });
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const dx = Math.abs(x - 7.5); const dy = Math.abs(y - 7.5); const star = dx + dy < 3.2 || (dx < 0.6 && dy < 5.5) || (dy < 0.6 && dx < 5.5); c.set(x, y, x === 0 || y === 0 || x === 15 || y === 15 ? gold[2] : x === 1 || y === 1 || x === 14 || y === 14 ? gold[4] : star ? glow[dx + dy < 1.5 ? 5 : 4] : dark[2 + ((x * 7 + y * 3) % 5 === 0 ? 1 : 0)]); }
  saveBlock(D2.HERO_FORGE, c);
}
saveBlock(ADAMANTIUM_BLOCK, ART.metalBlock('adamantium')); saveBlock(HYPERFORGED_BLOCK, ART.metalBlock('hyperforged'));
saveBlock(ENDERITE_BLOCK, ART.metalBlock('enderite')); saveBlock(id('latverian_block'), ART.metalBlock('doom')); saveBlock(id('vibranium_block'), ART.metalBlock('vibranium'));
// Pack icon: the Doom Pickaxe, four times the size, on a dark plate.
for (const dir of [BP, RP]) {
  const small = drawn('pickaxe', 'doom'); const big = canvas(64);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const c = small.get(x >> 2, y >> 2); big.set(x, y, c[3] ? c : [24, 30, 28, 255]); }
  writeFileSync(join(dir, 'pack_icon.png'), png(big));
}
// ---------- 3.0.0: the lairs, their bosses and goons, Thanos's things ----------
const D = await import('../web/apps/minecraft/addons/enderite/BP/scripts/data.js');
const { buildLairs } = await import('./enderite-lairs.mjs');
const LAIR = buildLairs({ BP, RP, json, write, saveBlock, saveItem, item, ART, NS, id, LAIRS: D.LAIRS, LAIR_RARITY: D.LAIR_RARITY, STONES: D.STONES, stoneId: D.stoneId, BOSS: D.BOSS, GOON: D.GOON, GAUNTLET: D.GAUNTLET, LAIR_MAP: D.LAIR_MAP, TITAN_INGOT: D.TITAN_INGOT, lairBlock: D.lairBlock, suitDrop: D.suitDrop });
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
json(join(RP, 'blocks.json'), { format_version: '1.21.60', ...Object.fromEntries(BLOCKS.map((b) => [b.full, { sound: b.sound }])), ...Object.fromEntries(LAIR.blocks.map((b) => [b, { sound: /lamp/.test(b) ? 'glass' : /plating/.test(b) ? 'metal' : 'stone' }])) });

// ---------- armor attachables (how it looks worn) ----------
const GEO = { helmet: ['geometry.humanoid.armor.helmet', 'helmet_layer_visible', 1], chestplate: ['geometry.humanoid.armor.chestplate', 'chest_layer_visible', 1], leggings: ['geometry.humanoid.armor.leggings', 'leg_layer_visible', 2], boots: ['geometry.humanoid.armor.boots', 'boot_layer_visible', 1] };
const attach = (full, tier, piece) => json(join(RP, 'attachables', `${short(full)}.json`), { format_version: '1.10.0', 'minecraft:attachable': { description: {
  identifier: full, materials: { default: 'armor', enchanted: 'armor_enchanted' },
  // (Its own textures (drawn below) in vanilla's armor shape, so the face is left open.)
  textures: { default: `textures/models/armor/${tier}_${GEO[piece][2]}`, enchanted: 'textures/misc/enchanted_actor_glint' },
  geometry: { default: GEO[piece][0] }, scripts: { parent_setup: `variable.${GEO[piece][1]} = 0.0;` }, render_controllers: ['controller.render.armor'],
} } });
// The armor worn: each tier's two layers, painted on vanilla's coverage (scripts/enderite-art.mjs).
for (const t of ARMOR_TIERS) for (const n of [1, 2]) write(`textures/models/armor/${t.id}_${n}.png`, ART.HERO[t.id] ? ART.heroLayer(n, t.id) : ART.armorLayer(n, t.id));
for (const t of ARMOR_TIERS) for (const piece of ARMOR) attach(gear(t.id, piece), t.id, piece);
// Ant-Man's sizes: animations scaling the whole player model from the feet (played by the script; the hitbox keeps
// its size: add-ons can't change a player's).
json(join(RP, 'animations', 'superheroes.animation.json'), { format_version: '1.8.0', animations: Object.fromEntries([['small', 0.4], ['giant', 1.8], ['normal', 1]].map(([k, v]) => [`animation.${NS}.size_${k}`, { loop: true, bones: { root: { scale: v } } }])) });
// The Cloak of Levitation: Doctor Strange's chestplate with the red cloak behind.
write('textures/models/armor/mystic_cloak_1.png', ART.heroLayer(1, 'mystic', { cloak: true }));
attach(CLOAK, 'mystic_cloak', 'chestplate');
// The Hulk: his trousers bring the whole of him, a full green body (its own model, a little bigger than the player's).
write('textures/models/armor/hulk.png', ART.heroLayer(1, 'hulk', { full: true }));
{ const bone = (name, pivot, origin, size, uv, extra = {}) => ({ name, pivot, cubes: [{ origin, size, uv, inflate: 0.55 }], ...extra });
  json(join(RP, 'models', 'entity', 'hulk.geo.json'), { format_version: '1.12.0', 'minecraft:geometry': [{
    description: { identifier: `geometry.${NS}.hulk`, texture_width: 64, texture_height: 32, visible_bounds_width: 3, visible_bounds_height: 3, visible_bounds_offset: [0, 1.5, 0] },
    bones: [
      { name: 'waist', pivot: [0, 12, 0] },
      bone('body', [0, 24, 0], [-4, 12, -2], [8, 12, 4], [16, 16], { parent: 'waist' }),
      bone('head', [0, 24, 0], [-4, 24, -4], [8, 8, 8], [0, 0], { parent: 'body' }),
      bone('rightArm', [-5, 22, 0], [-8, 12, -2], [4, 12, 4], [40, 16], { parent: 'body' }),
      { ...bone('leftArm', [5, 22, 0], [4, 12, -2], [4, 12, 4], [40, 16], { parent: 'body' }), mirror: true },
      bone('rightLeg', [-1.9, 12, 0], [-3.9, 0, -2], [4, 12, 4], [0, 16], { parent: 'body' }),
      { ...bone('leftLeg', [1.9, 12, 0], [-0.1, 0, -2], [4, 12, 4], [0, 16], { parent: 'body' }), mirror: true },
    ],
  }] });
  json(join(RP, 'attachables', 'gamma_trousers.json'), { format_version: '1.10.0', 'minecraft:attachable': { description: {
    identifier: GAMMA_TROUSERS, materials: { default: 'armor', enchanted: 'armor_enchanted' },
    textures: { default: 'textures/models/armor/hulk', enchanted: 'textures/misc/enchanted_actor_glint' },
    geometry: { default: `geometry.${NS}.hulk` }, scripts: { parent_setup: 'variable.leg_layer_visible = 0.0;' }, render_controllers: ['controller.render.armor'],
  } } }); }
attach(DOOM_CAPE, 'doom', 'chestplate');

// ---------- the colored armor bar: a HUD layer over the armor bar ----------
// The script sends a hidden title "ENDARMOR:" + 20 letters (a half-icon each: E/D/V a tier, anything else none). The
// title itself is hidden; this layer shows each icon in its tier's color over the vanilla one.
const P = 'ENDARMOR:';
const S = `(#armor_text - '${P}')`;
// (Letter k of the 20: the first k+1 less the first k. '%.0s' isn't an empty string, so the first is taken alone.)
const ch = (k) => (k === 0 ? `('%.1s' * ${S})` : `(('%.${k + 1}s' * ${S}) - ('%.${k}s' * ${S}))`);
// While this pack's armor is worn the game's own armor row is hidden and this one drawn whole, so nothing peeks out:
// each icon the game's empty one, with its left half-point (columns 0–3) and right half-point (4–8) filled from the
// game's full icon: tinted for this pack's tiers, white for other armor ('n'), nothing for none ('0').
const TINT = { E: [0.78, 0.5, 1.0], D: [0.35, 0.85, 0.48], V: [0.5, 0.36, 0.8], A: [0.72, 0.82, 1.0], H: [1.0, 0.36, 0.3], U: [0.62, 0.72, 0.95], S: [0.95, 0.3, 0.3], P: [0.9, 0.25, 0.3], M: [0.35, 0.5, 1.0], G: [1.0, 0.55, 0.2], Q: [1.0, 0.62, 0.2], n: [1, 1, 1] };
const icons = [];
for (let i = 0; i < 10; i++) {
  icons.push({ [`armor_${i}_empty@hud.${NS}_armor_piece`]: { offset: [i * 8, 0], size: [9, 9], texture: 'textures/ui/armor_empty' } });
  for (const [half, k, x, w] of [['l', 2 * i, 0, 4], ['r', 2 * i + 1, 4, 5]]) {
    for (const [L, color] of Object.entries(TINT)) {
      icons.push({ [`armor_${i}_${half}_${L}@hud.${NS}_armor_piece`]: {
        offset: [i * 8 + x, 0], size: [w, 9], texture: 'textures/ui/armor_full', uv: [x, 0], uv_size: [w, 9], color,
        bindings: [{ binding_type: 'view', source_control_name: `${NS}_armor_bar`, source_property_name: `(${ch(k)} = '${L}')`, target_property_name: '#visible' }],
      } });
    }
  }
}
const showing = (v) => `(('%.${P.length}s' * ${v}) = '${P}')`;
const addBar = (extra = {}) => ({ modifications: [{ array_name: 'controls', operation: 'insert_back', value: [{ [`${NS}_armor_bar@hud.${NS}_armor_bar`]: extra }] }] });
json(join(RP, 'ui', 'hud_screen.json'), {
  namespace: 'hud',
  [`${NS}_armor_piece`]: { type: 'image', anchor_from: 'top_left', anchor_to: 'top_left', layer: 1 },
  [`${NS}_armor_bar`]: {
    type: 'panel', size: [81, 9], anchor_from: 'bottom_left', anchor_to: 'bottom_left', offset: [-1, -40], layer: 2,
    bindings: [
      { binding_name: '#hud_title_text_string', binding_name_override: '#armor_text', binding_type: 'global' },
      { binding_type: 'view', source_property_name: showing('#armor_text'), target_property_name: '#visible' },
    ],
    controls: icons,
  },
  // (The game's own row: hidden while this one shows.)
  armor_renderer: { bindings: [
    { binding_name: '#is_armor_visible', binding_type: 'global' },
    { binding_name: '#hud_title_text_string', binding_type: 'global' },
    { binding_type: 'view', source_property_name: `(#is_armor_visible and (not ${showing('#hud_title_text_string')}))`, target_property_name: '#visible' },
  ] },
  // (Placed where the game places its armor row, in each of its HUD layouts.)
  centered_gui_elements_at_bottom_middle: addBar(),
  centered_gui_elements_at_bottom_middle_touch: addBar(),
  not_centered_gui_elements: addBar({ anchor_from: 'top_left', anchor_to: 'top_left', offset: [2, 2] }),
  // (The title that carries it isn't shown.)
  hud_title_text: { modifications: [{ array_name: 'bindings', operation: 'insert_back', value: [{ binding_name: '#hud_title_text_string' }, { binding_type: 'view', source_property_name: `(not ${showing('#hud_title_text_string')})`, target_property_name: '#visible' }] }] },
});

// ---------- 3.4.0: vehicles ----------
// Each a model of boxes over a little sheet of colour swatches (each 4 × 4, a touch of shading in each), so the
// faces read as painted parts; both driven by the script (no AI of their own), ridden through `minecraft:rideable`.
const VEH_LANG = [];
{
  const sheet = (sw) => { const c = ART.canvas(32, 32); sw.forEach((ramp, i) => { const ox = (i % 8) * 4; const oy = Math.floor(i / 8) * 4; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) c.set(ox + x, oy + y, ramp[y === 0 || x === 0 ? 4 : y === 3 || x === 3 ? 2 : 3]); }); return c; };
  const R2 = ART.ramp; const uvOf = (i) => [(i % 8) * 4, Math.floor(i / 8) * 4];
  const box = (origin, size, sw, faces = {}) => ({ origin, size, uv: Object.fromEntries(['north', 'south', 'east', 'west', 'up', 'down'].map((f) => [f, { uv: uvOf(faces[f] ?? sw), uv_size: [4, 4] }])) });
  const vehicle = (full, name, { swatches, cubes, seats, width, height, family }) => {
    const n = short(full); VEH_LANG.push(`entity.${full}.name=${name}`);
    write(`textures/entity/${n}.png`, sheet(swatches));
    json(join(RP, 'models', 'entity', `${n}.geo.json`), { format_version: '1.12.0', 'minecraft:geometry': [{ description: { identifier: `geometry.${NS}.${n}`, texture_width: 32, texture_height: 32, visible_bounds_width: 8, visible_bounds_height: 4, visible_bounds_offset: [0, 1, 0] }, bones: [{ name: 'body', pivot: [0, 0, 0], cubes }] }] });
    json(join(RP, 'entity', `${n}.entity.json`), { format_version: '1.10.0', 'minecraft:client_entity': { description: { identifier: full, materials: { default: 'entity_alphatest' }, textures: { default: `textures/entity/${n}` }, geometry: { default: `geometry.${NS}.${n}` }, render_controllers: ['controller.render.default'] } } });
    json(join(BP, 'entities', `${n}.json`), { format_version: '1.21.60', 'minecraft:entity': { description: { identifier: full, is_spawnable: false, is_summonable: true, is_experimental: false }, components: {
      'minecraft:rideable': { seat_count: seats.length, family_types: ['player'], interact_text: 'Ride', pull_in_entities: false, crouching_skip_interact: true, seats: seats.map((position) => ({ position, lock_rider_rotation: 0 })) },
      'minecraft:physics': { has_gravity: false, has_collision: true }, 'minecraft:collision_box': { width, height }, 'minecraft:health': { value: 1000, max: 1000 }, 'minecraft:damage_sensor': { triggers: [{ cause: 'all', deals_damage: 'no' }] },
      'minecraft:pushable': { is_pushable: false, is_pushable_by_piston: false }, 'minecraft:knockback_resistance': { value: 1 }, 'minecraft:persistent': {}, 'minecraft:nameable': { always_show: false }, 'minecraft:type_family': { family: ['inanimate', 'vehicle', family] },
      'minecraft:fire_immune': {},
    } } });
  };
  // Swatches: 0 black, 1 chrome, 2 flame, 3 bone, 4 tyre, 5 ember, 6 navy, 7 steel, 8 glass, 9 light, 10 engine glow, 11 white.
  const SW = [R2({ h: 220, s: 0.1, l: 0.12, spread: 0.5 }), R2({ h: 212, s: 0.08, l: 0.72 }), R2({ h: 25, s: 0.98, l: 0.55, spread: 0.8 }), R2({ h: 45, s: 0.15, l: 0.82, spread: 0.5 }), R2({ h: 220, s: 0.05, l: 0.18, spread: 0.4 }), R2({ h: 10, s: 0.9, l: 0.45 }),
    R2({ h: 222, s: 0.35, l: 0.28 }), R2({ h: 214, s: 0.12, l: 0.5 }), R2({ h: 195, s: 0.45, l: 0.6, spread: 0.4 }), R2({ h: 50, s: 0.9, l: 0.75, spread: 0.3 }), R2({ h: 200, s: 0.95, l: 0.62, spread: 0.4 }), R2({ h: 220, s: 0.05, l: 0.9, spread: 0.3 })];
  // The Hellcycle (front at −z): flaming tyres, a black frame and engine in chrome, a skull for a headlamp, wide bars.
  vehicle(D2.HELLCYCLE_ENTITY, "Ghost Rider's Hellcycle", { swatches: SW, width: 1.2, height: 1.1, family: 'hellcycle', seats: [[0, 0.75, 0.25]], cubes: [
    box([-1.5, 0, 6], [3, 9, 9], 4, { north: 2, south: 2, up: 2 }), box([-1.5, 0, -15], [3, 9, 9], 4, { north: 2, south: 2, up: 2 }),
    box([-2.5, 6, -9], [5, 5, 16], 0), box([-3.5, 3, -4], [7, 6, 8], 1, { up: 0 }), box([-3, 11, 0], [6, 2, 9], 0), box([-1, 8, -12], [2, 8, 2], 1),
    box([-7, 15, -12], [14, 1.5, 1.5], 1), box([-2, 11, -15], [4, 4, 3], 3, { north: 3 }), box([-4, 4, 6], [1.5, 1.5, 9], 1), box([2.5, 4, 6], [1.5, 1.5, 9], 1),
  ] });
  // The Quinjet (nose at −z): a navy fuselage, a glass canopy, swept wings, twin tail fins and glowing engines.
  vehicle(D2.QUINJET_ENTITY, 'Quinjet', { swatches: SW, width: 4, height: 2.2, family: 'quinjet', seats: [[0, 0.9, -1.2], [0, 0.9, 0.2], [-0.8, 0.9, 1.3], [0.8, 0.9, 1.3]], cubes: [
    box([-8, 4, -30], [16, 12, 54], 6, { up: 6 }), box([-5, 6, -40], [10, 8, 10], 6), box([-6, 15, -30], [12, 5, 14], 8), box([-44, 8, -6], [36, 2, 22], 6, { up: 7 }), box([8, 8, -6], [36, 2, 22], 6, { up: 7 }),
    box([-15, 3, 4], [7, 8, 22], 7, { south: 10 }), box([8, 3, 4], [7, 8, 22], 7, { south: 10 }), box([-13, 16, 14], [2, 14, 10], 6), box([11, 16, 14], [2, 14, 10], 6), box([-3, 4, 24], [6, 6, 4], 7, { south: 10 }),
    box([-1, 15, -41], [2, 1, 2], 9),
  ] });
}
item(D2.HELLCYCLE, "Ghost Rider's Hellcycle", { 'minecraft:max_stack_size': 1, 'minecraft:rarity': 'epic' }, 'equipment');
item(D2.QUINJET, 'Quinjet', { 'minecraft:max_stack_size': 1, 'minecraft:rarity': 'epic' }, 'equipment');
{
  const BIKE = ['................', '................', '................', '.........tt.....', '..........t.....', '....mmmmmmtt....', '...mmmmmmmm.....', '..mmaammmmmm....', '.mm.aa.....mm...', '.ffff.....ffff..', 'ff..ff...ff..ff.', 'f.mm.f...f.mm.f.', 'ff..ff...ff..ff.', '.ffff.....ffff..', '................', '................'];
  const JET = ['................', '.......mm.......', '......mmmm......', '......maam......', '......maam......', '.....mmmmmm.....', '...mmmmmmmmmm...', '.mmmmmmmmmmmmmm.', 'mmmmmmmmmmmmmmmm', '.....mmmmmm.....', '......mmmm......', '.....tmmmmt.....', '....tt.mm.tt....', '......ffff......', '.......ff.......', '................'];
  // The heroes' things: a green gauntlet, three claws (purple-silver, steel), a red-and-gold glowing gauntlet, web
  // shooters, a Pym disc, a fiery chain, a golden trident.
  const GLOVE = ART.VANILLA_SHAPES.glove;
  const CLAWS = ['................', '..m...m...m.....', '..m...m...m.....', '..m...m...m.....', '..mm..mm..mm....', '...m...m...m....', '...m...m...m....', '...mm..mm..mm...', '....aaaaaaaaa...', '....attttttta...', '....attttttta...', '....aaaaaaaaa...', '......tttt......', '......tttt......', '................', '................'];
  const SHOOTER = ['................', '................', '.....aaaaaa.....', '....attttttaa...', '...atmmmmmmtta..', '...atmaaaamtta..', '...atmaMMamtta..', '...atmaaaamtta..', '...atmmmmmmtta..', '....attttttaa...', '.....aaaaaa.....', '................', '..t..t..t..t....', '.t..t..t..t.....', '................', '................'];
  const DISC = ['................', '.....tttttt.....', '...ttmmmmmmtt...', '..tmmmmmmmmmmt..', '..tmmaaaaaammt..', '.tmmaaMMMMaammt.', '.tmmaMMMMMMammt.', '.tmmaMMMMMMammt.', '.tmmaaMMMMaammt.', '..tmmaaaaaammt..', '..tmmmmmmmmmmt..', '...ttmmmmmmtt...', '.....tttttt.....', '................', '................', '................'];
  const TRIDENT = ['..m...m...m.....', '..m...m...m.....', '..mm..m..mm.....', '...mmmmmmm......', '......t.........', '.....t..........', '....t...........', '...t............', '..t.............', '.a..............', 'a...............', '................', '................', '................', '................', '................'];
  const icons = {
    doom: ART.icon(GLOVE, { g: ART.HERO.doom.steel, s: ART.HERO.doom.gold, m: ART.HERO.doom.gold, r: ART.HERO.doom.gold, p: ART.HERO.doom.gold, t: ART.HERO.doom.gold, o: ART.HERO.doom.gold, h: ART.HERO.doom.cloth }),
    vibranium: ART.icon(CLAWS, { m: ART.ramp({ h: 270, s: 0.25, l: 0.78, spread: 0.4 }), a: ART.HERO.vibranium.suit, t: ART.HERO.vibranium.glow }),
    adamantium: ART.icon(CLAWS, { m: ART.ramp({ h: 212, s: 0.1, l: 0.8, spread: 0.4 }), a: ART.HERO.adamantium.yellow, t: ART.HERO.adamantium.blue }),
    hyperforged: ART.icon(GLOVE, { g: ART.HERO.hyperforged.red, s: ART.HERO.hyperforged.gold, m: ART.HERO.hyperforged.glow, r: ART.HERO.hyperforged.gold, p: ART.HERO.hyperforged.gold, t: ART.HERO.hyperforged.gold, o: ART.HERO.hyperforged.glow, h: ART.HERO.hyperforged.gold }),
    spider: ART.icon(SHOOTER, { m: ART.ramp({ h: 212, s: 0.1, l: 0.72 }), a: ART.HERO.spider.red, t: ART.HERO.spider.blue }),
    pym: ART.icon(DISC, { m: ART.HERO.pym.red, a: ART.HERO.pym.dark, t: ART.HERO.pym.silver }),
    hellfire: ART.icon(ART.SHAPES.chain, { m: ART.HERO.hellfire.chain ?? ART.HERO.hellfire.dark, a: ART.HERO.hellfire.fire, t: ART.HERO.hellfire.fire, h: ART.HANDLES.wood }),
    atlantean: ART.icon(TRIDENT, { m: ART.HERO.atlantean.gold, t: ART.HERO.atlantean.gold, a: ART.HERO.atlantean.orange }),
  };
  for (const [hero, [full]] of Object.entries(D2.POWER_ITEMS)) saveItem(full, icons[hero]);
  saveItem(D2.HELLCYCLE, ART.icon(BIKE, { m: ART.ramp({ h: 220, s: 0.1, l: 0.2, spread: 0.6 }), a: ART.ramp({ h: 212, s: 0.08, l: 0.75 }), t: ART.ramp({ h: 212, s: 0.08, l: 0.7 }), f: ART.ramp({ h: 25, s: 0.98, l: 0.55, spread: 0.8 }) }));
  saveItem(D2.QUINJET, ART.icon(JET, { m: ART.ramp({ h: 222, s: 0.35, l: 0.32 }), a: ART.ramp({ h: 195, s: 0.5, l: 0.65, spread: 0.4 }), t: ART.ramp({ h: 222, s: 0.35, l: 0.4 }), f: ART.ramp({ h: 200, s: 0.95, l: 0.62, spread: 0.4 }) }));
}
// (3.6.0: each hero's thing in hand: their controls.)
{
  const extra = { doom: ['latverian_ingot', 'minecraft:emerald', 6], vibranium: ['vibranium_ingot', 'minecraft:flint', 9], adamantium: ['adamantium_ingot', 'minecraft:iron_ingot', 10], hyperforged: ['hyperforged_ingot', 'minecraft:redstone_block', 6], spider: ['spider_silk', 'minecraft:iron_ingot', 4], pym: ['pym_particles', 'minecraft:redstone', 4], hellfire: ['hellfire_chain', 'minecraft:blaze_rod', 8], atlantean: ['atlantean_scale', 'minecraft:prismarine_shard', 10] };
  for (const [hero, [full, name]] of Object.entries(D2.POWER_ITEMS)) {
    const [mat, plus, dmg] = extra[hero];
    item(full, name, { 'minecraft:max_stack_size': 1, 'minecraft:hand_equipped': true, 'minecraft:rarity': 'epic', 'minecraft:damage': { value: dmg }, 'minecraft:glint': true }, 'equipment');
    shapeless(short(full), [id(mat), id(mat), id(mat), plus], full);
  }
}
shaped('hellcycle', ['CNC', 'MBM'], { C: id('hellfire_chain'), N: 'minecraft:netherite_ingot', M: 'minecraft:magma', B: 'minecraft:blaze_rod' }, D2.HELLCYCLE);
shaped('quinjet', ['GHG', 'HEH', 'I I'], { G: 'minecraft:glass', H: id('hyperforged_ingot'), E: 'minecraft:elytra', I: 'minecraft:iron_block' }, D2.QUINJET);

// ---------- 3.5.0: Odin and the Asgardians (they stand and look at you; using one opens its trades) ----------
for (const [full, n, name] of [[D2.ODIN, 'odin', 'Odin'], [D2.ASGARDIAN, 'asgardian', 'Asgardian']]) {
  VEH_LANG.push(`entity.${full}.name=${name}`);
  write(`textures/entity/${n}.png`, ART.heroSkin(n));
  json(join(BP, 'entities', `${n}.json`), { format_version: '1.21.60', 'minecraft:entity': { description: { identifier: full, is_spawnable: false, is_summonable: true, is_experimental: false }, components: {
    'minecraft:health': { value: 1000, max: 1000 }, 'minecraft:damage_sensor': { triggers: [{ cause: 'all', deals_damage: 'no' }] }, 'minecraft:physics': {}, 'minecraft:collision_box': { width: 0.6, height: 1.9 },
    'minecraft:pushable': { is_pushable: false, is_pushable_by_piston: false }, 'minecraft:knockback_resistance': { value: 1 }, 'minecraft:persistent': {}, 'minecraft:nameable': { always_show: true, allow_name_tag_renaming: false },
    'minecraft:movement': { value: 0 }, 'minecraft:behavior.look_at_player': { priority: 1, look_distance: 10, probability: 1 }, 'minecraft:fire_immune': {}, 'minecraft:type_family': { family: ['npc', 'asgardian'] },
  } } });
  json(join(RP, 'entity', `${n}.entity.json`), { format_version: '1.10.0', 'minecraft:client_entity': { description: {
    identifier: full, materials: { default: 'entity_alphatest' }, textures: { default: `textures/entity/${n}` }, geometry: { default: 'geometry.humanoid.custom' },
    animations: { look_at_target: 'animation.common.look_at_target', bob: 'animation.humanoid.bob' }, scripts: { animate: ['look_at_target', 'bob'] }, render_controllers: ['controller.render.default'],
  } } });
}

// ---------- language, and what's in the add-on ----------
mkdirSync(join(RP, 'texts'), { recursive: true });
writeFileSync(join(RP, 'texts', 'languages.json'), '["en_US"]\n');
writeFileSync(join(RP, 'texts', 'en_US.lang'), [`pack.name=Superheroes`, ...BLOCKS.map((b) => `tile.${b.full}.name=${b.name}`), ...LAIR.lang, ...VEH_LANG].join('\n') + '\n');
// The menus: the shared Command Center style (tiles and cards; scripts/cc-form-ui.mjs), the same in every pack.
writeFormUI(RP);
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const files = [...walk(BP), ...walk(RP)].map((p) => relative(ROOT, p)).sort();
json(join(ROOT, 'files.json'), { name: 'Superheroes', file: 'Superheroes.mcaddon', version: VERSION.join('.'), minGame: MIN_ENGINE.join('.'), items, names, blocks: [...BLOCKS.map((b) => b.full), ...LAIR.blocks], recipes, stats: Object.fromEntries(TIERS.map((t) => [t.id, statsOf(t)])), files });
console.log(`enderite: ${items.length} items, ${BLOCKS.length} blocks, ${recipes.length} recipes, ${files.length} files`);
