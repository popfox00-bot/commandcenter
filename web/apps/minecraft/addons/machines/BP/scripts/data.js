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
