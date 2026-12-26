// Minimap: the glyphs it draws with (a font page of its own: U+E100…), the colours of the ground, and the kinds of
// place it keeps (no Minecraft imports, so the builder and tests read it).
export const NS = 'minimap';
/** Private-use characters drawn by the pack's font page (font/glyph_E1.png). */
export const G = { cell: '\uE100', arrows: ['\uE101', '\uE102', '\uE103', '\uE104', '\uE105', '\uE106', '\uE107', '\uE108'], dot: '\uE109', star: '\uE110', skull: '\uE111', grave: '\uE112', house: '\uE113', portal: '\uE114', flag: '\uE115', gem: '\uE116', camera: '\uE117', cross: '\uE118', coin: '\uE119', tower: '\uE11A' };
/** The ground's colour by block (patterns, in order; anything else stone grey). */
export const GROUND = [
  [/water|kelp|seagrass|bubble_column/, '9'], [/ice/, 'b'], [/lava|magma/, '6'], [/snow|powder_snow/, 'f'],
  [/leaves|vine|azalea|moss/, '2'], [/grass_block|short_grass|tall_grass|fern|mycelium|podzol|lily_pad/, 'a'], [/sand(?!stone)|sandstone/, 'e'],
  [/terracotta|red_sand/, '6'], [/netherrack|nether_wart|crimson|warped_nylium|soul_sand|soul_soil/, '4'], [/warped/, '3'],
  [/end_stone|purpur/, 'e'], [/dirt|mud|farmland|path|clay|gravel/, '6'], [/log|planks|wood|bamboo/, '6'], [/deepslate|blackstone|basalt|obsidian|bedrock/, '8'],
  [/flower|poppy|dandelion|tulip|orchid|allium|bluet|daisy|cornflower|lilac|peony|rose/, 'd'], [/quartz|concrete|wool|white/, 'f'], [/gold/, 'g'],
];
export const groundColour = (typeId) => { const n = String(typeId ?? ''); for (const [r, c] of GROUND) if (r.test(n)) return c; return n ? '7' : '0'; };
/** The kinds of place (the Atlas's categories, and the other packs' places): [key, name, glyph, colour]. */
export const KINDS = [
  ['home', 'Home', G.house, 'a'], ['base', 'Base', G.house, 'e'], ['village', 'Village', G.house, '6'], ['portal', 'Portal', G.portal, 'd'],
  ['stronghold', 'Stronghold', G.tower, '8'], ['monument', 'Ocean Monument', G.tower, 'b'], ['mansion', 'Woodland Mansion', G.tower, '6'],
  ['ancient_city', 'Ancient City', G.tower, '3'], ['trial', 'Trial Chamber', G.tower, '6'], ['outpost', 'Pillager Outpost', G.tower, '7'],
  ['shipwreck', 'Shipwreck', G.flag, '9'], ['ruined_portal', 'Ruined Portal', G.portal, '5'], ['mine', 'Mine', G.gem, 'b'], ['farm', 'Farm', G.flag, 'a'],
  ['other', 'Other', G.star, 'f'], ['waypoint', 'Waypoint', G.star, 'e'], ['death', 'Death', G.cross, 'c'],
  // (From the other packs.)
  ['lair', 'Hero Lair', G.skull, 'c'], ['lair_map', 'Lair (from a map)', G.skull, '5'], ['grave', 'Gravestone', G.grave, '7'], ['waystone', 'Waystone', G.portal, 'b'],
  ['photo', 'Photo', G.camera, 'f'], ['tycoon', 'Tycoon House', G.coin, 'a'], ['spawner', 'Spawner', G.gem, '5'],
];
export const kindOf = (k) => KINDS.find((x) => x[0] === k) ?? KINDS.find((x) => x[0] === 'other');
/** What the player sets: the Atlas's own kinds. */
export const OWN_KINDS = KINDS.slice(0, 16).map(([k]) => k);
export const ZOOMS = [1, 2, 4, 8];
export const SIZE = 17; export const REGION = 32; // (a region of 32 × 32 chunks: one string of 1,024 characters)
