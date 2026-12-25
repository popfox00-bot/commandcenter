// Tycoon: a money game (no Minecraft imports, so the builder and tests read it).
export const NS = 'tycoon';
export const id = (s) => `${NS}:${s}`;
export const MONEY_BLOCK = id('money_block'); export const UPGRADE = id('upgrade_station'); export const SHOP = id('shop_terminal'); export const GENERATOR = id('cash_generator');
export const MINER = id('money_miner'); export const STARTER = id('tycoon_starter'); export const BILL = id('hundred_dollar_bill');
export const BILL_VALUE = 100;
/** The upgrades: [key, name, what it does, most levels, first price, how much dearer each level]. */
export const UPGRADES = [
  ['speed', 'Pickaxe Speed', 'The Money Miner digs faster (Efficiency, then Haste)', 10, 50, 1.7],
  ['value', 'Cash per Break', '+$1 for every Money Block mined, per level', 50, 25, 1.42],
  ['luck', 'Lucky Strike', '+2% chance a break pays ten times over', 20, 100, 1.6],
  ['auto', 'Auto Miner', 'Earns a break\'s worth every second, per level', 25, 300, 1.55],
  ['gen', 'Generator Boost', 'Cash Generators earn 50% more, per level', 20, 500, 1.6],
];
/** The shop: [name, item, price, how many] (a Cash Generator's price rises with each one you own). */
export const SHOP_ITEMS = [
  ['Cash Generator', GENERATOR, 250, 1], ['Money Miner', MINER, 100, 1], ['Diamond', 'minecraft:diamond', 500, 1], ['Golden Apple', 'minecraft:golden_apple', 300, 1],
  ['Bottles o\' Enchanting ×16', 'minecraft:experience_bottle', 400, 16], ['Quartz Blocks ×64', 'minecraft:quartz_block', 200, 64], ['Glass ×64', 'minecraft:glass', 150, 64],
  ['Gold Blocks ×8', 'minecraft:gold_block', 2500, 8], ['Emerald Blocks ×4', 'minecraft:emerald_block', 4000, 4], ['Totem of Undying', 'minecraft:totem_of_undying', 25000, 1],
  ['Netherite Ingot', 'minecraft:netherite_ingot', 20000, 1], ['Elytra', 'minecraft:elytra', 50000, 1], ['Enchanted Golden Apple', 'minecraft:enchanted_golden_apple', 75000, 1], ['Beacon', 'minecraft:beacon', 100000, 1],
];
/** Milestones of money earned in all: each announced, with a reward. */
export const MILESTONES = [100, 1000, 10000, 100000, 1000000, 10000000, 100000000];
export const REBIRTH_BASE = 100000; export const DAILY_BASE = 250; export const GEN_RATE = 2;
