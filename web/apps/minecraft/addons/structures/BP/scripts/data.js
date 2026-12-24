// Structures: save a build you've made, and have it build itself up again anywhere (no Minecraft imports, so the
// builder and tests read it too).

export const NS = 'structs';
export const id = (s) => `${NS}:${s}`;
export const WAND = id('builders_wand');
/** The largest box a design can be (blocks each way). */
export const MAX_SIZE = { x: 64, y: 64, z: 64 };
/** Blocks Survival can't build (no item makes them): left out of a Survival build. */
export const UNOBTAINABLE = ['minecraft:bedrock', 'minecraft:barrier', 'minecraft:command_block', 'minecraft:chain_command_block', 'minecraft:repeating_command_block', 'minecraft:structure_block', 'minecraft:structure_void', 'minecraft:jigsaw', 'minecraft:mob_spawner', 'minecraft:trial_spawner', 'minecraft:vault', 'minecraft:end_portal', 'minecraft:end_portal_frame', 'minecraft:portal', 'minecraft:end_gateway', 'minecraft:reinforced_deepslate', 'minecraft:budding_amethyst', 'minecraft:light_block', 'minecraft:allow', 'minecraft:deny', 'minecraft:border_block', 'minecraft:fire', 'minecraft:soul_fire'];
/** Parts that come with another (the top of a door, the head of a bed, a piston's arm): free. */
export const PART_STATES = ['upper_block_bit', 'head_piece_bit'];
export const FREE_BLOCKS = ['minecraft:piston_arm_collision', 'minecraft:sticky_piston_arm_collision', 'minecraft:moving_block', 'minecraft:air', 'minecraft:cave_air', 'minecraft:void_air'];
/** Liquids, built from buckets (you get the empty buckets back). */
export const LIQUIDS = { 'minecraft:water': 'minecraft:water_bucket', 'minecraft:flowing_water': null, 'minecraft:lava': 'minecraft:lava_bucket', 'minecraft:flowing_lava': null };
/** What a Survival build may go over (it won't break anything else: clear the spot first). */
export const REPLACEABLE = ['minecraft:air', 'minecraft:cave_air', 'minecraft:short_grass', 'minecraft:tall_grass', 'minecraft:fern', 'minecraft:large_fern', 'minecraft:dead_bush', 'minecraft:snow_layer', 'minecraft:vine', 'minecraft:seagrass', 'minecraft:water', 'minecraft:flowing_water'];
/** How long the build takes: half a second a layer, between 2 and 30 seconds. */
export const SECONDS_PER_LAYER = 0.5;

// ---------- 1.1.0 ----------
export const BLUEPRINT = id('blueprint');
/** How far round you a Survival build looks in chests and barrels for blocks (blocks each way). */
export const CHEST_REACH = 5;
export const CONTAINERS = ['minecraft:chest', 'minecraft:trapped_chest', 'minecraft:barrel'];
/**
 * Ready-made designs: layers from the bottom, each rows north to south of blocks west to east ('.' nothing, a letter a
 * block from `key`: [type, states]).
 */
const P = 'minecraft:oak_planks'; const L = 'minecraft:oak_log'; const C = 'minecraft:cobblestone'; const G = 'minecraft:glass_pane';
const tower = (i) => ['BBBBB', 'B...B', i === 1 || i === 2 ? '..S.B' : 'B.S.B', 'B...B', 'BBBBB']; // (a doorway on the west at the bottom)
export const LIBRARY = [
  {
    key: 'starter_house', name: 'Starter House',
    blocks: { L: [L], P: [P], C: [C], G: [G], T: ['minecraft:crafting_table'], F: ['minecraft:furnace'], H: ['minecraft:chest'], S: ['minecraft:oak_slab'] },
    layers: [
      ['LCCCCCL', 'CCCCCCC', 'CCCCCCC', 'CCCCCCC', 'CCCCCCC', 'CCCCCCC', 'LCCCCCL'],
      ['LPP.PPL', 'P..T..P', 'P.....P', 'P.....P', 'P.....P', 'PH...FP', 'LPPPPPL'],
      ['LPP.PPL', 'P.....P', 'G.....G', 'P.....P', 'G.....G', 'P.....P', 'LPGPGPL'],
      ['LPPPPPL', 'P.....P', 'P.....P', 'P.....P', 'P.....P', 'P.....P', 'LPPPPPL'],
      ['SSSSSSS', 'SSSSSSS', 'SSSSSSS', 'SSSSSSS', 'SSSSSSS', 'SSSSSSS', 'SSSSSSS'],
    ],
  },
  {
    key: 'watchtower', name: 'Watchtower',
    blocks: { B: ['minecraft:stone_bricks'], S: ['minecraft:scaffolding'], F: ['minecraft:oak_fence'], P: [P], L: ['minecraft:lantern'] },
    layers: [...Array.from({ length: 9 }, (_, i) => tower(i)), ['PPPPP', 'PPPPP', 'PPSPP', 'PPPPP', 'PPPPP'], ['FFFFF', 'F...F', 'F...F', 'F...F', 'FFFFF'], ['L...L', '.....', '.....', '.....', 'L...L']],
  },
  {
    key: 'farm_plot', name: 'Farm Plot',
    blocks: { O: [L], D: ['minecraft:farmland', { moisturized_amount: 7 }], W: ['minecraft:water'] },
    layers: [['OOOOOOOOO', 'ODDDDDDDO', 'ODDDDDDDO', 'ODDDDDDDO', 'ODDDWDDDO', 'ODDDDDDDO', 'ODDDDDDDO', 'ODDDDDDDO', 'OOOOOOOOO']],
  },
  {
    key: 'portal_frame', name: 'Nether Portal Frame',
    blocks: { O: ['minecraft:obsidian'] },
    layers: [['OOOO'], ['O..O'], ['O..O'], ['O..O'], ['OOOO']],
  },
];
/** A library design's size. */
export const libSize = (d) => ({ x: d.layers[0][0].length, y: d.layers.length, z: d.layers[0].length });
