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
