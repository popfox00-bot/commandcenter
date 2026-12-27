// Tycoon: a money game (no Minecraft imports, so the builder and tests read it).
export const NS = 'tycoon';
export const id = (s) => `${NS}:${s}`;
export const MONEY_BLOCK = id('money_block'); export const UPGRADE = id('upgrade_station'); export const SHOP = id('shop_terminal'); export const GENERATOR = id('cash_generator');
export const GOLDEN_BLOCK = id('golden_money_block'); export const GOLDEN_PAY = 50;
export const MINER = id('money_miner'); export const STARTER = id('tycoon_starter'); export const BILL = id('hundred_dollar_bill');
export const BILL_VALUE = 100;
/** The upgrades: [key, name, what it does, most levels, first price, how much dearer each level]. */
export const UPGRADES = [
  ['speed', 'Pickaxe Speed', 'The Money Miner digs faster (Efficiency, then Haste)', 10, 50, 1.7],
  ['value', 'Cash per Break', '+$1 for every Money Block mined, per level', 50, 25, 1.42],
  ['luck', 'Lucky Strike', '+2% chance a break pays ten times over', 20, 100, 1.6],
  ['auto', 'Auto Miner', 'Earns a break\'s worth every second, per level', 25, 300, 1.55],
  ['gen', 'Generator Boost', 'Cash Generators earn 50% more, per level', 20, 500, 1.6],
  ['combo', 'Combo Streak', 'Quick breaks build a streak: +5% a break, up to 10 a level', 10, 750, 1.65],
  ['double', 'Double Break', '+3% chance a break counts twice, per level', 15, 1200, 1.6],
  ['golden', 'Golden Touch', '+0.5% chance the block turns golden: its next break pays fifty times over', 10, 2500, 1.75],
  ['gems', 'Gem Finder', '+1% chance a break also finds a diamond or emerald, per level', 10, 4000, 1.7],
  ['xp', 'Experience', 'Each break gives a little experience, more per level', 10, 1500, 1.55],
  ['interest', 'Bank Interest', 'Your money grows 0.1% a minute per level (up to $50K a minute)', 10, 20000, 1.9],
];
/** The Rebirth Shop: perks kept through every rebirth, bought with Rebirth Tokens: [key, name, what, most, first price, dearer by]. */
export const PERKS = [
  ['income', 'Golden Hands', '+25% on everything you earn, per level', 20, 1, 1.4],
  ['start', 'Head Start', 'Start each rebirth with money: $1K, then ten times more each level', 5, 2, 2],
  ['keep', 'Keep Upgrades', 'Keep this many levels of each upgrade when you rebirth', 10, 3, 1.6],
  ['lucky', 'Lucky Charm', '+5% lucky strike chance, per level', 5, 2, 1.7],
  ['jackpot', 'Jackpot', 'Lucky strikes pay 5× more, per level (10× to 35×)', 5, 3, 1.8],
  ['cheapgen', 'Generator Discount', 'Cash Generators cost 10% less, per level', 5, 2, 1.6],
  ['cheaprebirth', 'Quick Rebirth', 'Rebirths cost 10% less, per level', 5, 4, 1.8],
  ['idle', 'Idle Earnings', 'Earn 10% of your per-second income while you\'re away, per level (up to 8 hours)', 5, 2, 1.7],
  ['autoplus', 'Overclocked Auto Miner', 'The Auto Miner works twice as fast, per level', 5, 3, 1.8],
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
/** Rebirth Tokens for a rebirth: as many as rebirths reached (the first 1, the second 2…). */
export const tokensFor = (rebirths) => rebirths;
export const REBIRTH_BASE = 100000; export const DAILY_BASE = 250; export const GEN_RATE = 2;

// ---------- 1.2.0: droppers, conveyors, upgraders, the Cash Collector; floors on the house ----------
export const ELEVATOR = id('elevator'); export const ELEVATOR_REACH = 40;
export const CONVEYOR = id('conveyor'); export const UPGRADER = id('ore_upgrader'); export const COLLECTOR = id('cash_collector');
/** Ores: [item, name, worth, the next ore an Upgrader makes it]. */
export const ORES = [
  [id('iron_ore_chunk'), 'Iron Ore', 5, id('gold_ore_chunk')], [id('gold_ore_chunk'), 'Gold Ore', 25, id('diamond_ore_chunk')],
  [id('diamond_ore_chunk'), 'Diamond Ore', 120, id('emerald_ore_chunk')], [id('emerald_ore_chunk'), 'Emerald Ore', 600, null],
];
/** Droppers: [block, name, the ore it drops, price, ticks between drops]. */
export const DROPPERS = [
  [id('iron_dropper'), 'Iron Dropper', ORES[0][0], 1500, 40], [id('gold_dropper'), 'Gold Dropper', ORES[1][0], 15000, 40], [id('diamond_dropper'), 'Diamond Dropper', ORES[2][0], 150000, 40],
];
/** The line's parts in the shop: [name, item, price, count]. */
export const LINE_ITEMS = [['Elevators ×2', ELEVATOR, 2000, 2], ['Conveyors ×16', CONVEYOR, 400, 16], ['Ore Upgrader', UPGRADER, 25000, 1], ['Cash Collector', COLLECTOR, 1000, 1]];
/** Floors on the house: the price of each more (four at most), and what each adds to all income. */
export const FLOOR_PRICES = [25000, 250000, 2500000, 25000000]; export const FLOOR_BONUS = 0.25; export const FLOOR_HEIGHT = 7;
/** Most ores on the move round one dropper (beyond that it waits). */
export const ORE_CAP = 48;

// ---------- 1.4.0: Tycoon in a pocket world of its own ----------
/**
 * Tycoon is played in a pocket world: a private sky plot for each player, far out in the overworld (add-ons can't
 * add dimensions), reached with /tycoon (or the Tycoon Starter) and left by the Exit button in the house (or /tycoon).
 * Income and the money board run only there.
 */
export const POCKET = { x: -100000, z: 100000, y: 150, spacing: 256, half: 22, fallY: 130, near: 120 };
export const EXIT = id('exit_button');
