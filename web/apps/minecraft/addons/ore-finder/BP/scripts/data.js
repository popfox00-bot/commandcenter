// Mining Plus (the Ore Finder & Spawner Locator, and the metals in metals.js): what there is (no Minecraft imports, so the pack's builder and tests read it too).

export const NS = 'miningplus';
/** How far a finder looks (a sphere: this many blocks every way), how long its highlights last, how often it can. */
export const RADIUS = 32;
export const HIGHLIGHT_SECONDS = 30;
export const USES = 10;
/** At most this many blocks outlined at once (the nearest), so a coal-rich hillside stays smooth. */
export const MAX_BOXES = 1500;

/**
 * The Ore Finders: crafted from a compass with 8 of what the ore drops around it. `blocks` are what it highlights,
 * `color` its outline (and its icon's gem).
 */
export const FINDERS = [
  { id: 'coal_finder', name: 'Coal Ore Finder', drop: 'minecraft:coal', blocks: ['minecraft:coal_ore', 'minecraft:deepslate_coal_ore'], color: [0.78, 0.78, 0.78], gem: '#1e1e1e' },
  { id: 'iron_finder', name: 'Iron Ore Finder', drop: 'minecraft:raw_iron', blocks: ['minecraft:iron_ore', 'minecraft:deepslate_iron_ore'], color: [0.85, 0.69, 0.58], gem: '#d8af93' },
  { id: 'copper_finder', name: 'Copper Ore Finder', drop: 'minecraft:raw_copper', blocks: ['minecraft:copper_ore', 'minecraft:deepslate_copper_ore'], color: [0.9, 0.48, 0.27], gem: '#e07a45' },
  { id: 'gold_finder', name: 'Gold Ore Finder', drop: 'minecraft:raw_gold', blocks: ['minecraft:gold_ore', 'minecraft:deepslate_gold_ore'], color: [1, 0.9, 0.25], gem: '#fcee4b' },
  { id: 'nether_gold_finder', name: 'Nether Gold Ore Finder', drop: 'minecraft:gold_nugget', blocks: ['minecraft:nether_gold_ore'], color: [1, 0.75, 0.2], gem: '#f5c542' },
  { id: 'redstone_finder', name: 'Redstone Ore Finder', drop: 'minecraft:redstone', blocks: ['minecraft:redstone_ore', 'minecraft:deepslate_redstone_ore', 'minecraft:lit_redstone_ore', 'minecraft:lit_deepslate_redstone_ore'], color: [1, 0.15, 0.15], gem: '#ff2a2a' },
  { id: 'lapis_finder', name: 'Lapis Ore Finder', drop: 'minecraft:lapis_lazuli', blocks: ['minecraft:lapis_ore', 'minecraft:deepslate_lapis_ore'], color: [0.2, 0.4, 1], gem: '#2d5bd6' },
  { id: 'diamond_finder', name: 'Diamond Ore Finder', drop: 'minecraft:diamond', blocks: ['minecraft:diamond_ore', 'minecraft:deepslate_diamond_ore'], color: [0.3, 0.95, 0.95], gem: '#4ee6e6' },
  { id: 'emerald_finder', name: 'Emerald Ore Finder', drop: 'minecraft:emerald', blocks: ['minecraft:emerald_ore', 'minecraft:deepslate_emerald_ore'], color: [0.2, 0.95, 0.45], gem: '#2ee06a' },
  { id: 'quartz_finder', name: 'Nether Quartz Ore Finder', drop: 'minecraft:quartz', blocks: ['minecraft:quartz_ore'], color: [1, 0.97, 0.92], gem: '#f2eee6' },
  // (Mining Plus's own ores.)
  { id: 'enderite_finder', name: 'Enderite Ore Finder', drop: 'miningplus:enderite_nugget', blocks: ['miningplus:enderite_ore'], color: [0.65, 0.4, 0.9], gem: '#9b59d0' },
  { id: 'wolframite_finder', name: 'Wolframite Ore Finder', drop: 'miningplus:raw_wolframite', blocks: ['miningplus:wolframite_ore', 'miningplus:deepslate_wolframite_ore'], color: [0.55, 0.4, 0.3], gem: '#5a4030' },
  { id: 'scheelite_finder', name: 'Scheelite Ore Finder', drop: 'miningplus:raw_scheelite', blocks: ['miningplus:scheelite_ore', 'miningplus:deepslate_scheelite_ore'], color: [1, 0.85, 0.45], gem: '#e8c46a' },
  { id: 'sperrylite_finder', name: 'Sperrylite Ore Finder', drop: 'miningplus:raw_sperrylite', blocks: ['miningplus:sperrylite_ore', 'miningplus:deepslate_sperrylite_ore', 'miningplus:geode_sperrylite_ore'], color: [0.92, 0.9, 0.82], gem: '#d8d4c4' },
  { id: 'rutile_finder', name: 'Rutile Ore Finder', drop: 'miningplus:raw_rutile', blocks: ['miningplus:rutile_ore', 'miningplus:geode_rutile_ore'], color: [0.85, 0.3, 0.15], gem: '#a3401f' },
  { id: 'ilmenite_finder', name: 'Ilmenite Ore Finder', drop: 'miningplus:raw_ilmenite', blocks: ['miningplus:ilmenite_ore', 'miningplus:geode_ilmenite_ore'], color: [0.55, 0.45, 0.8], gem: '#3a3848' },
  { id: 'cooperite_finder', name: 'Cooperite Ore Finder', drop: 'miningplus:raw_cooperite', blocks: ['miningplus:cooperite_ore', 'miningplus:geode_cooperite_ore'], color: [0.5, 0.8, 0.8], gem: '#6f9a9c' },
  { id: 'debris_finder', name: 'Ancient Debris Finder', drop: 'minecraft:ancient_debris', blocks: ['minecraft:ancient_debris'], color: [0.75, 0.45, 0.3], gem: '#8a4b33' },
];

/** The six spawner mobs a Spawner Locator can be set to, with their compass colors (body, accent, needle). */
export const SPAWNER_MOBS = [
  { mob: 'zombie', name: 'Zombie', entity: 'minecraft:zombie', body: '#4c7c3a', accent: '#2b8b8f', needle: '#5b5bb8', arrow: [0.35, 0.75, 0.3] },
  { mob: 'skeleton', name: 'Skeleton', entity: 'minecraft:skeleton', body: '#a8a8a0', accent: '#ecebe0', needle: '#1f1f1f', arrow: [0.92, 0.92, 0.92] },
  { mob: 'spider', name: 'Spider', entity: 'minecraft:spider', body: '#2e2723', accent: '#4a3f38', needle: '#c81818', arrow: [0.85, 0.1, 0.1] },
  { mob: 'cave_spider', name: 'Cave Spider', entity: 'minecraft:cave_spider', body: '#0c3b44', accent: '#1c7a8a', needle: '#d81e1e', arrow: [0.15, 0.6, 0.7] },
  { mob: 'blaze', name: 'Blaze', entity: 'minecraft:blaze', body: '#e3a012', accent: '#f7d84a', needle: '#c2410c', arrow: [1, 0.7, 0.1] },
  { mob: 'magma_cube', name: 'Magma Cube', entity: 'minecraft:magma_cube', body: '#4a0d0d', accent: '#ff7a1a', needle: '#ffd23a', arrow: [1, 0.45, 0.1] },
];

export const SPAWNER = 'minecraft:mob_spawner';
export const TRIAL_SPAWNER = 'minecraft:trial_spawner';
export const SEARCH_BEACON = `${NS}:search_beacon`;
export const LOCATOR = `${NS}:spawner_locator`; // (unassigned)
export const locatorId = (mob) => `${NS}:${mob}_spawner_locator`;

/** The blocks around a spawner that say what kind of place it's in (and so, often, its mob). */
export const PLACE_BLOCKS = {
  fortress: ['minecraft:nether_brick', 'minecraft:nether_brick_fence', 'minecraft:nether_brick_stairs', 'minecraft:red_nether_brick', 'minecraft:soul_sand'],
  bastion: ['minecraft:blackstone', 'minecraft:polished_blackstone_bricks', 'minecraft:cracked_polished_blackstone_bricks', 'minecraft:gilded_blackstone', 'minecraft:polished_blackstone', 'minecraft:chiseled_polished_blackstone', 'minecraft:basalt', 'minecraft:polished_basalt'],
  mineshaftWeb: ['minecraft:web'],
  mineshaftWood: ['minecraft:oak_planks', 'minecraft:dark_oak_planks', 'minecraft:spruce_planks', 'minecraft:oak_fence', 'minecraft:dark_oak_fence', 'minecraft:spruce_fence', 'minecraft:rail'],
  dungeon: ['minecraft:cobblestone', 'minecraft:mossy_cobblestone'],
};
