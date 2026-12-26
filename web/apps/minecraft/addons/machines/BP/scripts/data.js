// Machines: the 3D Printer and the Generator that powers it (no Minecraft imports, so the builder and tests read it).

export const NS = 'machines';
export const id = (s) => `${NS}:${s}`;
export const PRINTER = id('3d_printer'); export const GENERATOR = id('generator');
export const FILAMENT = id('raw_material_filament'); export const HOLDER = id('printer_memory');
/** Filament a printer holds at most. */
export const FILAMENT_MAX = 1024;
/** Items that can never be printed (on top of anything with durability (armor, tools, weapons, elytra) or enchantments). */
export const NEVER = ['minecraft:nether_star', 'minecraft:enchanted_golden_apple', 'minecraft:enchanted_book', 'minecraft:beacon', 'minecraft:dragon_egg', 'minecraft:elytra', 'minecraft:bundle', 'minecraft:shulker_box', 'minecraft:undyed_shulker_box', FILAMENT, PRINTER, GENERATOR];
/** Item ids whose kind can't be printed, by pattern (armor and gear, and containers that carry items). */
export const NEVER_LIKE = [/_(helmet|chestplate|leggings|boots|sword|pickaxe|axe|shovel|hoe|spear)$/, /_horse_armor$/, /_shulker_box$/, /_bundle$/, /^minecraft:(bow|crossbow|trident|mace|shield|fishing_rod|carrot_on_a_stick|warped_fungus_on_a_stick|flint_and_steel|shears|brush|wolf_armor|turtle_helmet)$/];
/** Filament a copy takes, by how rare the item is (anything not listed: 2; common building stuff: 1). */
export const COST = {
  'minecraft:netherite_block': 576, 'minecraft:netherite_ingot': 64, 'minecraft:netherite_scrap': 24, 'minecraft:ancient_debris': 24,
  'minecraft:diamond_block': 144, 'minecraft:diamond': 16, 'minecraft:diamond_ore': 18, 'minecraft:deepslate_diamond_ore': 18,
  'minecraft:emerald_block': 108, 'minecraft:emerald': 12, 'minecraft:gold_block': 54, 'minecraft:gold_ingot': 6, 'minecraft:raw_gold': 6,
  'minecraft:iron_block': 36, 'minecraft:iron_ingot': 4, 'minecraft:raw_iron': 4, 'minecraft:copper_ingot': 2, 'minecraft:lapis_lazuli': 3, 'minecraft:redstone': 2,
  'minecraft:totem_of_undying': 128, 'minecraft:heart_of_the_sea': 96, 'minecraft:conduit': 160, 'minecraft:nautilus_shell': 24, 'minecraft:shulker_shell': 48,
  'minecraft:dragon_breath': 32, 'minecraft:end_crystal': 48, 'minecraft:echo_shard': 32, 'minecraft:sniffer_egg': 48, 'minecraft:wither_skeleton_skull': 64,
  'minecraft:ender_pearl': 8, 'minecraft:ender_eye': 12, 'minecraft:blaze_rod': 8, 'minecraft:ghast_tear': 16, 'minecraft:golden_apple': 48, 'minecraft:golden_carrot': 8,
  'minecraft:experience_bottle': 12, 'minecraft:enchanting_table': 64, 'minecraft:respawn_anchor': 64, 'minecraft:lodestone': 64, 'minecraft:trial_key': 24, 'minecraft:ominous_trial_key': 48,
  'minecraft:heavy_core': 128, 'minecraft:breeze_rod': 12, 'minecraft:saddle': 16, 'minecraft:name_tag': 16, 'minecraft:leather': 2,
};
/** Common building stuff: a filament each. */
export const CHEAP = [/^minecraft:(dirt|grass_block|cobblestone|stone|sand|red_sand|gravel|netherrack|end_stone|deepslate|cobbled_deepslate|andesite|diorite|granite|tuff|calcite|clay_ball|snowball|stick|wheat_seeds|kelp|bamboo|cactus|sugar_cane|string|feather|bone|rotten_flesh|gunpowder)$/, /_(planks|log|wood|leaves|sapling|wool|carpet|terracotta|concrete_powder)$/, /^minecraft:(glass|glass_pane)$/];
export const MUSIC_DISC = 32; export const HEADS = 32; export const SPAWN_EGG = 48; export const SMITHING_TEMPLATE = 64;

// ---------- 1.1.0: power, and more machines ----------
export const BATTERY = id('battery'); export const SOLAR = id('solar_panel'); export const CABLE = id('power_cable');
export const SMELTER = id('auto_smelter'); export const QUARRY = id('quarry'); export const COLLECTOR = id('mob_collector');
// 1.3.0: the office.
export const PHONE = id('phone');
export const DESK = id('desk'); export const CHAIR = id('chair'); export const COMPUTER = id('computer'); export const SEAT = id('seat');
export const MACHINES = [PRINTER, SMELTER, QUARRY, COLLECTOR, COMPUTER];
/** Power a battery holds at most. */
export const BATTERY_MAX = 20000;
/** Power from a sunlit solar panel against a battery, every 2 seconds. */
export const SOLAR_RATE = 4;
/** Cables followed from a machine to a generator, at most. */
export const CABLE_REACH = 128;
/** Power one fuel item gives a battery (by what it's worth in a furnace, ten to an item smelted). */
export const FUEL = {
  'minecraft:coal': 80, 'minecraft:charcoal': 80, 'minecraft:coal_block': 800, 'minecraft:blaze_rod': 120, 'minecraft:lava_bucket': 1000,
  'minecraft:dried_kelp_block': 200, 'minecraft:stick': 5, 'minecraft:bamboo': 2, 'minecraft:scaffolding': 2, 'minecraft:bookshelf': 15, 'minecraft:crafting_table': 15,
};
export const FUEL_LIKE = [[/_(log|wood|stem|hyphae)$/, 15], [/^minecraft:stripped_/, 15], [/_planks$/, 15], [/_sapling$/, 5], [/_slab$/, 7], [/_(stairs|fence|fence_gate|trapdoor|door)$/, 15], [/_wool$/, 5], [/_carpet$/, 3]];
/** What comes back when a fuel is used up. */
export const FUEL_LEFT = { 'minecraft:lava_bucket': 'minecraft:bucket' };
/** Power each job takes: a copy (times its filament), an item smelted, a block dug, a mob. */
export const COST_POWER = { print: 1, smelt: 2, dig: 3, mob: 8 };
/** The Auto-Smelter's recipes. */
export const SMELT = {
  'minecraft:raw_iron': 'minecraft:iron_ingot', 'minecraft:raw_gold': 'minecraft:gold_ingot', 'minecraft:raw_copper': 'minecraft:copper_ingot',
  'minecraft:iron_ore': 'minecraft:iron_ingot', 'minecraft:deepslate_iron_ore': 'minecraft:iron_ingot', 'minecraft:gold_ore': 'minecraft:gold_ingot', 'minecraft:deepslate_gold_ore': 'minecraft:gold_ingot',
  'minecraft:copper_ore': 'minecraft:copper_ingot', 'minecraft:deepslate_copper_ore': 'minecraft:copper_ingot', 'minecraft:ancient_debris': 'minecraft:netherite_scrap', 'minecraft:nether_gold_ore': 'minecraft:gold_ingot',
  'minecraft:diamond_ore': 'minecraft:diamond', 'minecraft:deepslate_diamond_ore': 'minecraft:diamond', 'minecraft:emerald_ore': 'minecraft:emerald', 'minecraft:coal_ore': 'minecraft:coal', 'minecraft:lapis_ore': 'minecraft:lapis_lazuli', 'minecraft:redstone_ore': 'minecraft:redstone', 'minecraft:nether_quartz_ore': 'minecraft:quartz',
  'minecraft:sand': 'minecraft:glass', 'minecraft:red_sand': 'minecraft:glass', 'minecraft:cobblestone': 'minecraft:stone', 'minecraft:stone': 'minecraft:smooth_stone', 'minecraft:cobbled_deepslate': 'minecraft:deepslate',
  'minecraft:clay_ball': 'minecraft:brick', 'minecraft:clay': 'minecraft:hardened_clay', 'minecraft:netherrack': 'minecraft:netherbrick', 'minecraft:cactus': 'minecraft:green_dye', 'minecraft:sea_pickle': 'minecraft:lime_dye',
  'minecraft:kelp': 'minecraft:dried_kelp', 'minecraft:wet_sponge': 'minecraft:sponge', 'minecraft:chorus_fruit': 'minecraft:popped_chorus_fruit', 'minecraft:potato': 'minecraft:baked_potato',
  'minecraft:beef': 'minecraft:cooked_beef', 'minecraft:porkchop': 'minecraft:cooked_porkchop', 'minecraft:chicken': 'minecraft:cooked_chicken', 'minecraft:mutton': 'minecraft:cooked_mutton', 'minecraft:rabbit': 'minecraft:cooked_rabbit',
  'minecraft:cod': 'minecraft:cooked_cod', 'minecraft:salmon': 'minecraft:cooked_salmon', 'minecraft:quartz_block': 'minecraft:smooth_quartz', 'minecraft:sandstone': 'minecraft:smooth_sandstone', 'minecraft:red_sandstone': 'minecraft:smooth_red_sandstone',
  'minecraft:stone_bricks': 'minecraft:cracked_stone_bricks', 'minecraft:basalt': 'minecraft:smooth_basalt',
};
export const SMELT_LIKE = [[/_log$|_wood$/, 'minecraft:charcoal']];
/** Items an Auto-Smelter holds to smelt at once, and items smelted every half second. */
export const SMELT_HOLD = 256; export const SMELT_RATE = 2;
/** What the Quarry gets from a block (as a pickaxe would; anything not listed: the block itself). */
export const DIG_DROP = {
  'minecraft:stone': ['minecraft:cobblestone', 1], 'minecraft:deepslate': ['minecraft:cobbled_deepslate', 1], 'minecraft:grass_block': ['minecraft:dirt', 1], 'minecraft:mycelium': ['minecraft:dirt', 1], 'minecraft:podzol': ['minecraft:dirt', 1],
  'minecraft:coal_ore': ['minecraft:coal', 1], 'minecraft:deepslate_coal_ore': ['minecraft:coal', 1], 'minecraft:iron_ore': ['minecraft:raw_iron', 1], 'minecraft:deepslate_iron_ore': ['minecraft:raw_iron', 1],
  'minecraft:copper_ore': ['minecraft:raw_copper', 3], 'minecraft:deepslate_copper_ore': ['minecraft:raw_copper', 3], 'minecraft:gold_ore': ['minecraft:raw_gold', 1], 'minecraft:deepslate_gold_ore': ['minecraft:raw_gold', 1],
  'minecraft:redstone_ore': ['minecraft:redstone', 4], 'minecraft:deepslate_redstone_ore': ['minecraft:redstone', 4], 'minecraft:lit_redstone_ore': ['minecraft:redstone', 4], 'minecraft:lit_deepslate_redstone_ore': ['minecraft:redstone', 4],
  'minecraft:lapis_ore': ['minecraft:lapis_lazuli', 5], 'minecraft:deepslate_lapis_ore': ['minecraft:lapis_lazuli', 5], 'minecraft:diamond_ore': ['minecraft:diamond', 1], 'minecraft:deepslate_diamond_ore': ['minecraft:diamond', 1],
  'minecraft:emerald_ore': ['minecraft:emerald', 1], 'minecraft:deepslate_emerald_ore': ['minecraft:emerald', 1], 'minecraft:nether_quartz_ore': ['minecraft:quartz', 1], 'minecraft:nether_gold_ore': ['minecraft:gold_nugget', 4],
  'minecraft:gravel': ['minecraft:gravel', 1], 'minecraft:clay': ['minecraft:clay_ball', 4], 'minecraft:glowstone': ['minecraft:glowstone_dust', 3], 'minecraft:amethyst_cluster': ['minecraft:amethyst_shard', 4],
};
/** What the Quarry leaves (it goes round them). */
export const DIG_SKIP = [/^minecraft:(air|cave_air|void_air|bedrock|barrier|water|flowing_water|lava|flowing_lava|mob_spawner|trial_spawner|vault|end_portal_frame|end_portal|portal|reinforced_deepslate|command_block|structure_block|budding_amethyst)$/, /chest|barrel|shulker_box|hopper|furnace|dispenser|dropper/, /^machines:/];
/** Blocks dug every half second. */
export const DIG_RATE = 4;
/** How far round it the Mob Farm Collector reaches (blocks). */
export const COLLECT_REACH = 8;
export const HOSTILE = ['minecraft:zombie', 'minecraft:husk', 'minecraft:drowned', 'minecraft:zombie_villager', 'minecraft:skeleton', 'minecraft:stray', 'minecraft:bogged', 'minecraft:creeper', 'minecraft:spider', 'minecraft:cave_spider', 'minecraft:witch', 'minecraft:slime', 'minecraft:magma_cube', 'minecraft:blaze', 'minecraft:enderman', 'minecraft:endermite', 'minecraft:silverfish', 'minecraft:phantom', 'minecraft:guardian', 'minecraft:pillager', 'minecraft:vindicator', 'minecraft:zombie_pigman', 'minecraft:piglin', 'minecraft:hoglin', 'minecraft:zoglin', 'minecraft:wither_skeleton', 'minecraft:ghast', 'minecraft:breeze', 'minecraft:shulker'];
export const ANIMALS = ['minecraft:cow', 'minecraft:mooshroom', 'minecraft:pig', 'minecraft:sheep', 'minecraft:chicken', 'minecraft:rabbit', 'minecraft:goat', 'minecraft:salmon', 'minecraft:cod', 'minecraft:tropicalfish', 'minecraft:pufferfish', 'minecraft:squid', 'minecraft:glow_squid', 'minecraft:turtle'];
/** Experience it keeps for a mob (as the game gives about). */
export const MOB_XP = { 'minecraft:blaze': 10, 'minecraft:enderman': 5, 'minecraft:witch': 5, 'minecraft:guardian': 10, 'minecraft:slime': 2, 'minecraft:magma_cube': 2 };
export const MOB_XP_HOSTILE = 5; export const MOB_XP_ANIMAL = 2;

/** A cable's arms (block states), by side. */
export const CABLE_ARMS = { north: 'machines:north', south: 'machines:south', east: 'machines:east', west: 'machines:west', up: 'machines:up', down: 'machines:down' };

// ---------- 1.5.0: item pipes, IT Chests and network storage, the Modem, the Windmill ----------
export const PIPE = id('item_pipe'); export const IT_CHEST = id('it_chest'); export const IT_STORE = id('it_storage'); export const IT_STORE_DOUBLE = id('it_storage_double');
export const MODEM = id('modem'); export const WINDMILL = id('windmill');
/** A pipe's arms (block states), by side. */
export const PIPE_ARMS = { north: 'machines:pipe_north', south: 'machines:pipe_south', east: 'machines:pipe_east', west: 'machines:pipe_west', up: 'machines:pipe_up', down: 'machines:pipe_down' };
/** How far pipes carry power from a Generator (as redstone does), and the most pipes a chain follows. */
export const PIPE_RANGE = 16; export const PIPE_MAX = 64;
/** WiFi: a powered Modem reaches this far. */
export const WIFI_RANGE = 100;
/** A windmill's power into the battery under it every 2 seconds, by height (day and night). */
export const windRate = (y) => (y >= 120 ? 8 : y >= 90 ? 5 : y >= 64 ? 3 : 1);
/** Containers pipes take from and give to (besides IT Chests). */
export const PIPE_CONTAINERS = /^minecraft:(chest|trapped_chest|barrel|hopper|dropper|dispenser|.*shulker_box)$/;
/** Computer and phone apps that need WiFi. */
export const ONLINE_APPS = ['mail', 'machines', 'network'];
