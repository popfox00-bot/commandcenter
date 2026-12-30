// Vanilla Plus: everyday improvements that keep the game's feel (no Minecraft imports, so the builder and tests read
// it too).

export const NS = 'vplus';
export const id = (s) => `${NS}:${s}`;

/** Ores a vein miner takes whole (any block whose id ends in _ore, plus these). */
export const ORE_EXTRAS = ['minecraft:ancient_debris', 'minecraft:amethyst_cluster', 'minecraft:glowstone', 'minecraft:obsidian'];
export const VEIN_CAP = 64;
/** A whole tree, however tall (a 2 × 2 spruce or jungle tree has well over 64 logs). */
export const TREE_CAP = 512;

/** Crops: their mature state, and what replants them. */
export const CROPS = {
  'minecraft:wheat': { state: 'growth', max: 7, seed: 'minecraft:wheat_seeds' },
  'minecraft:carrots': { state: 'growth', max: 7, seed: 'minecraft:carrot' },
  'minecraft:potatoes': { state: 'growth', max: 7, seed: 'minecraft:potato' },
  'minecraft:beetroot': { state: 'growth', max: 7, seed: 'minecraft:beetroot_seeds' },
  'minecraft:nether_wart': { state: 'age', max: 3, seed: 'minecraft:nether_wart' },
};

/** Hammers (pickaxe blocks, 3 × 3) and excavators (shovel blocks, 3 × 3). */
export const BIG_TOOLS = [
  { id: 'iron_hammer', name: 'Iron Hammer', kind: 'pickaxe', durability: 750, speed: 4, damage: 6, material: 'minecraft:iron_block' },
  { id: 'diamond_hammer', name: 'Diamond Hammer', kind: 'pickaxe', durability: 4683, speed: 6, damage: 7, material: 'minecraft:diamond_block' },
  { id: 'netherite_hammer', name: 'Netherite Hammer', kind: 'pickaxe', durability: 6093, speed: 7, damage: 8, upgrade: 'diamond_hammer' },
  { id: 'iron_excavator', name: 'Iron Excavator', kind: 'shovel', durability: 750, speed: 4, damage: 4, material: 'minecraft:iron_block' },
  { id: 'diamond_excavator', name: 'Diamond Excavator', kind: 'shovel', durability: 4683, speed: 6, damage: 5, material: 'minecraft:diamond_block' },
  { id: 'netherite_excavator', name: 'Netherite Excavator', kind: 'shovel', durability: 6093, speed: 7, damage: 6, upgrade: 'diamond_excavator' },
];
/** Blocks a hammer or excavator never breaks. */
export const UNBREAKABLE = ['minecraft:bedrock', 'minecraft:barrier', 'minecraft:end_portal_frame', 'minecraft:end_portal', 'minecraft:portal', 'minecraft:command_block', 'minecraft:chain_command_block', 'minecraft:repeating_command_block', 'minecraft:structure_block', 'minecraft:jigsaw', 'minecraft:reinforced_deepslate'];

export const WAND = id('building_wand');
export const MAGNET = id('magnet_ring');
export const BACKPACK = id('backpack'); export const LARGE_BACKPACK = id('large_backpack'); export const BACKPACK_ENTITY = id('backpack_entity');
/** Slots in each backpack (its contents kept in a hidden container, saved as a structure between openings). */
export const BACKPACK_SLOTS = { [BACKPACK]: 27, [LARGE_BACKPACK]: 54 };
export const NET = id('mob_net');
export const LENS = id('full_bright_lens'); // (full-bright: night vision kept up while it's on)
export const WAYSTONE = id('waystone'); export const ELEVATOR = id('elevator'); export const FEEDER = id('animal_feeder');
export const MAGNET_RANGE = 8; export const ELEVATOR_RANGE = 32;
/** Waystone travel: levels by distance (1 a 500 blocks, at least 1, at most 5; across dimensions 5). */
export const WAYSTONE_COST = { per: 500, min: 1, max: 5, otherDimension: 5 };

/** What each animal eats (to breed at the feeder), and how many of a kind it lets live around it. */
export const FEED = {
  'minecraft:cow': ['minecraft:wheat'], 'minecraft:sheep': ['minecraft:wheat'], 'minecraft:goat': ['minecraft:wheat'], 'minecraft:mooshroom': ['minecraft:wheat'],
  'minecraft:pig': ['minecraft:carrot', 'minecraft:potato', 'minecraft:beetroot'], 'minecraft:chicken': ['minecraft:wheat_seeds', 'minecraft:beetroot_seeds', 'minecraft:melon_seeds', 'minecraft:pumpkin_seeds'],
  'minecraft:rabbit': ['minecraft:carrot', 'minecraft:golden_carrot', 'minecraft:dandelion'], 'minecraft:horse': ['minecraft:golden_carrot', 'minecraft:golden_apple'],
};
export const FEEDER_RANGE = 5; export const FEEDER_CAP = 16;

/** Mobs the net won't take (bosses, hostiles are refused by family too). */
export const NET_REFUSES = ['minecraft:player', 'minecraft:ender_dragon', 'minecraft:wither', 'minecraft:warden', 'minecraft:elder_guardian'];

// ---------- 1.3.0: quick stack, the experience bank, the chunk loader, the Spider King and his spawner pickaxe, the sickle ----------
/** Containers quick stack fills (sneak and use one with an empty hand). */
export const STACKABLE_CONTAINERS = ['minecraft:chest', 'minecraft:trapped_chest', 'minecraft:barrel'];
export const XP_BANK = id('experience_bank');
/** Experience points one bottle o' enchanting takes from the bank (a thrown bottle gives 3–11, 7 on average). */
export const XP_PER_BOTTLE = 10;
export const CHUNK_LOADER = id('chunk_loader');
/** Bedrock keeps at most 10 ticking areas in a world. */
export const MAX_LOADERS = 10;
export const SPAWNER_PICKAXE = id('spawner_pickaxe'); export const CAPTURED_SPAWNER = id('captured_spawner');
export const SICKLE = id('sickle');
export const SPIDER_KING = id('spider_king');
/**
 * The Spider King's rune, laid on the ground and woken by a cobweb placed in its middle: diamond blocks at the
 * corners, redstone dust in a ring round the middle, string (tripwire) round that.
 */
export const RUNE = ['D.S.D', '.SRS.', 'SRCRS', '.SRS.', 'D.S.D'];
export const RUNE_KEY = { D: 'minecraft:diamond_block', S: 'minecraft:trip_wire', R: 'minecraft:redstone_wire', C: 'minecraft:web' };

// ---------- 1.4.0: the repellent lantern, grappling hook, mining charges, seed planter, sprinklers, trash can, ender pouch ----------
export const REPELLENT = id('repellent_lantern'); export const REPEL_RANGE = 32;
export const HOOK = id('grappling_hook'); export const HOOK_RANGE = 32;
export const CHARGE = id('mining_charge'); export const CHARGE_DEPTH = 8; export const CHARGE_REACH = 6;
export const PLANTER = id('seed_planter');
/** What a seed planter sows, and on what. */
export const SEEDS = {
  'minecraft:wheat_seeds': ['minecraft:wheat', 'minecraft:farmland'], 'minecraft:beetroot_seeds': ['minecraft:beetroot', 'minecraft:farmland'],
  'minecraft:carrot': ['minecraft:carrots', 'minecraft:farmland'], 'minecraft:potato': ['minecraft:potatoes', 'minecraft:farmland'],
  'minecraft:melon_seeds': ['minecraft:melon_stem', 'minecraft:farmland'], 'minecraft:pumpkin_seeds': ['minecraft:pumpkin_stem', 'minecraft:farmland'],
  'minecraft:nether_wart': ['minecraft:nether_wart', 'minecraft:soul_sand'],
};
export const SPRINKLER = id('sprinkler'); export const GOLDEN_SPRINKLER = id('golden_sprinkler');
/** A sprinkler's reach (blocks each way: 9 × 9 and 13 × 13), and the chance each crop in it grows a stage, every 5 seconds. */
export const SPRINKLE = { [SPRINKLER]: { reach: 4, chance: 0.25 }, [GOLDEN_SPRINKLER]: { reach: 6, chance: 0.35 } };
export const TRASH = id('trash_can');
export const POUCH = id('ender_pouch');
/** Blocks a mining charge leaves standing (besides what's unbreakable): anything holding things. */
export const CHARGE_SPARES = ['minecraft:chest', 'minecraft:trapped_chest', 'minecraft:barrel', 'minecraft:ender_chest', 'minecraft:spawner', 'minecraft:mob_spawner', 'minecraft:trial_spawner', 'minecraft:vault'];

// 1.6.0: gravestones (with an experience bank) in place of the death chest.
export const GRAVE = id('gravestone');
