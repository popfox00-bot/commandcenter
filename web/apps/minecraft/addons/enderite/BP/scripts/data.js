// Superheroes (built on Enderite, Doom & Vibranium): what there is (no Minecraft imports, so the pack's builder and
// tests read it too). Fan-made, for personal play; the heroes' looks are drawn here, nothing is copied.

export const NS = 'superhero';

/**
 * Netherite's numbers, the base the tiers build on (Bedrock): tools' durability, mining speed and enchantability,
 * each tool's attack damage (hearts × 2), armor's protection points and durability per piece.
 */
export const NETHERITE = {
  tool: { durability: 2031, speed: 9, enchant: 15 },
  damage: { sword: 8, axe: 7, pickaxe: 6, shovel: 5, hoe: 5 },
  armor: { helmet: { protection: 3, durability: 407 }, chestplate: { protection: 8, durability: 592 }, leggings: { protection: 6, durability: 555 }, boots: { protection: 3, durability: 481 } },
};
export const ELYTRA_DURABILITY = 432;

/**
 * The tiers, each a buff over the one before (Enderite 15% over Netherite, Doom 25% over Enderite, Vibranium 50% over
 * Doom): `factor` is over Netherite. `ingot` is what its gear is made of; `rod` its tools' handles.
 */
export const TIERS = [
  { id: 'enderite', name: 'Enderite', factor: 1.15, ingot: `${NS}:enderite_ingot`, rod: 'minecraft:stick', color: '#9b59d0', light: '#cfa6f2', dark: '#4a2370', bar: '#b26cf0' },
  { id: 'doom', name: 'Doom', factor: 1.15 * 1.25, ingot: `${NS}:latverian_ingot`, rod: 'minecraft:blaze_rod', color: '#2e7d4a', light: '#6fcf8f', dark: '#123a22', bar: '#3fbf6a' },
  { id: 'vibranium', name: 'Vibranium', factor: 1.15 * 1.25 * 1.5, ingot: `${NS}:vibranium_ingot`, rod: 'minecraft:stick', color: '#dfe7ef', light: '#ffffff', dark: '#8a98a8', bar: '#f4fbff' },
];
/**
 * Armor-only metals (no tools yet): Adamantium (Wolverine), from ore deep in the overworld's deepslate; Hyperforged
 * Steel (Iron Man), from a block of 5 iron and 4 netherite ingots. Both a step above Doom; Adamantium wears twice as
 * slowly (it's near indestructible).
 */
export const ARMOR_ONLY = [
  { id: 'adamantium', name: 'Adamantium', factor: 1.15 * 1.25 * 1.15, durability: 2, ingot: `${NS}:adamantium_ingot`, bar: '#c9d3df' },
  { id: 'hyperforged', name: 'Hyperforged Steel', factor: 1.15 * 1.25 * 1.15, ingot: `${NS}:hyperforged_ingot`, bar: '#d8352e' },
  // (The second wave: each hero's suit from its own material.)
  { id: 'uru', name: 'Uru', factor: 1.15 * 1.25 * 1.15, ingot: `${NS}:uru_ingot`, bar: '#9fb4d8' },
  { id: 'spider', name: 'Spider Silk', factor: 1.15, ingot: `${NS}:spider_silk`, bar: '#d8312e' },
  { id: 'pym', name: 'Pym', factor: 1.15, ingot: `${NS}:pym_particles`, bar: '#c8262c' },
  { id: 'mystic', name: 'Mystic', factor: 1.15, ingot: `${NS}:mystic_cloth`, bar: '#2f4fa8' },
  { id: 'hellfire', name: 'Hellfire', factor: 1.15 * 1.25, ingot: `${NS}:hellfire_chain`, bar: '#ff7a1a' },
  { id: 'atlantean', name: 'Atlantean', factor: 1.15, ingot: `${NS}:atlantean_scale`, bar: '#f08a1c' },
  // (Thanos: Titan armor, from Titan ingots found in his Sanctuary; a step above Vibranium.)
  { id: 'titan', name: 'Titan', factor: 1.15 * 1.25 * 1.5 * 1.1, ingot: `${NS}:titan_ingot`, bar: '#e6b422' },
  // (3.3.0, the villains: each suit from what's found in its lair and dropped by its boss.)
  { id: 'loki', name: 'Trickster', factor: 1.15 * 1.25 * 1.15, ingot: `${NS}:trickster_leather`, bar: '#2e8b3e' },
  { id: 'hydra', name: 'Hydra', factor: 1.15 * 1.25 * 1.15, ingot: `${NS}:hydra_alloy`, bar: '#b01e1e' },
  { id: 'ultron', name: 'Ultron Alloy', factor: 1.15 * 1.25 * 1.5, ingot: `${NS}:ultron_alloy`, bar: '#a8b4c4' },
  { id: 'symbiote', name: 'Symbiote', factor: 1.15 * 1.25 * 1.15, ingot: `${NS}:symbiote_goo`, bar: '#2a2a36' },
];
/** Every armor tier: the tool tiers' and the armor-only ones. */
export const ARMOR_TIERS = [...TIERS, ...ARMOR_ONLY];
/** The hero a full suit makes (Captain America: a full red, white and blue leather suit, with his shield). */
export const HEROES = {
  doom: 'Doctor Doom', vibranium: 'Black Panther', adamantium: 'Wolverine', hyperforged: 'Iron Man', captain: 'Captain America',
  uru: 'Thor', spider: 'Spider-Man', pym: 'Ant-Man', mystic: 'Doctor Strange', hellfire: 'Ghost Rider', atlantean: 'Aquaman', hulk: 'Hulk', titan: 'Thanos', loki: 'Loki', hydra: 'Red Skull', ultron: 'Ultron', symbiote: 'Venom',
};
export const TOOLS = ['sword', 'pickaxe', 'axe', 'shovel', 'hoe'];
export const ARMOR = ['helmet', 'chestplate', 'leggings', 'boots'];
export const SLOT_OF = { helmet: 'Head', chestplate: 'Chest', leggings: 'Legs', boots: 'Feet' };

/** A tier's numbers (rounded to what Minecraft takes: whole numbers). */
export function statsOf(tier) {
  const f = tier.factor; const r = (v) => Math.round(v * f); const d = tier.durability ?? 1;
  return {
    tool: { durability: r(NETHERITE.tool.durability), speed: r(NETHERITE.tool.speed), enchant: r(NETHERITE.tool.enchant) },
    damage: Object.fromEntries(TOOLS.map((t) => [t, r(NETHERITE.damage[t])])),
    armor: Object.fromEntries(ARMOR.map((a) => [a, { protection: NETHERITE.armor[a].protection, durability: Math.round(NETHERITE.armor[a].durability * f * d) }])),
    /** Damage taken by a full set, compared with Netherite's (its resistance: 1 / factor). */
    taken: 1 / f,
  };
}

/** Item ids. */
export const id = (s) => `${NS}:${s}`;
export const gear = (tier, piece) => id(`${tier}_${piece}`);
export const ARMORED_ELYTRA = id('enderite_armored_elytra'); // (crafted as this; becomes a real elytra, armored)
export const DOOM_BOW = id('doom_bow'); //                       (crafted as this; becomes a real bow, Infinity and Flame)
export const DOOM_CAPE = id('doom_cape');

export const MJOLNIR = id('mjolnir'); //                        (Thor's: Uru)
export const GAMMA_TROUSERS = id('gamma_trousers'); //          (Hulk's: worn, they make you the Hulk)
export const CLOAK = id('cloak_of_levitation'); //              (Doctor Strange's chestplate, a red cloak)
export const SLING_RING = id('sling_ring'); export const EYE_OF_AGAMOTTO = id('eye_of_agamotto');
export const CAP_SHIELD = id('captain_shield'); //              (Captain America's: Vibranium)
export const HYPERFORGED_BLOCK = id('hyperforged_steel_block');
export const ADAMANTIUM_BLOCK = id('adamantium_block');
/** Pickaxes that can mine adamantium ore: diamond or better (as ancient debris). */
export const ADAMANTIUM_PICKS = ['minecraft:diamond_pickaxe', 'minecraft:netherite_pickaxe'];
export const ORES = {
  enderite: { block: id('enderite_ore'), drop: id('enderite_nugget'), replaces: 'minecraft:end_stone' },
  vibranium: { block: id('vibranium_ore'), drop: id('raw_vibranium'), replaces: 'minecraft:amethyst_block' },
  adamantium: { block: id('adamantium_ore'), drop: id('raw_adamantium'), replaces: 'minecraft:deepslate' },
  uru: { block: id('uru_ore'), drop: id('raw_uru'), replaces: 'minecraft:netherrack' },
};
/** The pickaxes that can mine vibranium ore (Enderite or better). */
export const VIBRANIUM_PICKS = TIERS.map((t) => gear(t.id, 'pickaxe'));
ADAMANTIUM_PICKS.push(...VIBRANIUM_PICKS);
export const ENDERITE_BLOCK = id('enderite_block');
export const VIBRANIUM_BLOCK = id('vibranium_block');
/** A Vibranium beacon (a 3 × 3 of Vibranium blocks under it): every top beacon effect at once, at the largest range. */
export const VIBRANIUM_BEACON = { range: 50, effects: [['haste', 1], ['strength', 1], ['resistance', 1], ['jump_boost', 1], ['regeneration', 0], ['speed', 1]] };

/** Effects a beacon gives, by how many pyramid levels it needs (vanilla's), for the Enderite beacon's choices. */
export const BEACON_POWERS = [
  { effect: 'speed', name: 'Speed', level: 1 }, { effect: 'haste', name: 'Haste', level: 1 },
  { effect: 'resistance', name: 'Resistance', level: 2 }, { effect: 'jump_boost', name: 'Jump Boost', level: 2 },
  { effect: 'strength', name: 'Strength', level: 3 },
];
/** Logs and stems the Doom Axe fells whole trees of (and the leaves that say it's a tree). */
export const LOG_SUFFIXES = ['_log', '_stem'];
export const LEAF_HINTS = ['leaves', 'wart_block', 'shroomlight'];
/** Blocks never broken by the Doom Pickaxe's 3 × 3. */
export const UNBREAKABLE = ['minecraft:bedrock', 'minecraft:barrier', 'minecraft:end_portal_frame', 'minecraft:end_portal', 'minecraft:portal', 'minecraft:command_block', 'minecraft:chain_command_block', 'minecraft:repeating_command_block', 'minecraft:structure_block', 'minecraft:jigsaw', 'minecraft:reinforced_deepslate', 'minecraft:light_block_15', 'minecraft:air'];

// ---------- 3.0.0: hero lairs, their bosses and goons, Thanos and the Infinity Gauntlet ----------
export const LOKI_SCEPTER = id('loki_scepter'); export const TESSERACT = id('tesseract'); export const ULTRON_CORE = id('ultron_core');
export const HELLCYCLE = id('hellcycle'); export const QUINJET = id('quinjet'); //   (the items; each sets down its vehicle)
export const HELLCYCLE_ENTITY = id('hellcycle_vehicle'); export const QUINJET_ENTITY = id('quinjet_vehicle');
export const BOSS = id('hero_boss'); export const GOON = id('goon');
export const GAUNTLET = id('infinity_gauntlet'); export const LAIR_MAP = id('lair_map'); export const TITAN_INGOT = id('titan_ingot');
/** The six Infinity Stones: [key, name, colour]. */
export const STONES = [['space', 'Space Stone', '#3d7dff'], ['mind', 'Mind Stone', '#ffd23d'], ['reality', 'Reality Stone', '#e0262c'], ['power', 'Power Stone', '#9b3dff'], ['time', 'Time Stone', '#2ee07a'], ['soul', 'Soul Stone', '#ff8a1f']];
export const stoneId = (k) => id(`${k}_stone`);
/**
 * Each hero's lair: where it's found (biome tags), its shape, its own blocks' colours (stone, trim, glow), the vanilla
 * blocks that finish it, the boss and its goons. Every lair is as rare as a village (1 in `rarity` chunks).
 */
export const LAIRS = [
  { hero: 'doom', name: 'Castle Doom', boss: 'Doctor Doom', goon: 'Doombot', design: 'keep', biomes: ['forest', 'taiga', 'extreme_hills'], stone: '#56605a', trim: '#2e7d4a', glow: '#7fe0a0', extra: ['minecraft:iron_bars', 'minecraft:green_carpet'], material: 'latverian_ingot', hp: 160, ability: 'fireball', goons: 7 },
  { hero: 'vibranium', name: 'Wakandan Temple', boss: 'Black Panther', goon: 'Rogue War Dog', design: 'temple', biomes: ['savanna', 'jungle'], stone: '#2a2730', trim: '#6a5a8e', glow: '#b48cff', extra: ['minecraft:amethyst_block', 'minecraft:purple_stained_glass'], material: 'vibranium_ingot', hp: 170, ability: 'pounce', goons: 5 },
  { hero: 'adamantium', name: 'Weapon X Bunker', boss: 'Wolverine', goon: 'Weapon X Guard', design: 'lab', biomes: ['taiga', 'cold'], stone: '#5d6773', trim: '#d9b430', glow: '#ffe066', extra: ['minecraft:iron_bars', 'minecraft:iron_block'], material: 'adamantium_ingot', hp: 160, ability: 'regenerate', goons: 5 },
  { hero: 'hyperforged', name: 'Avengers Tower', boss: 'Iron Man', goon: 'Hammer Drone', design: 'lab', biomes: ['plains', 'meadow'], stone: '#8a1f1c', trim: '#d4a63a', glow: '#7ff0ff', extra: ['minecraft:glass', 'minecraft:redstone_lamp'], material: 'hyperforged_ingot', hp: 160, ability: 'repulsor', goons: 6 },
  { hero: 'captain', name: 'S.H.I.E.L.D. Outpost', boss: 'Captain America', goon: 'Hydra Agent', design: 'outpost', biomes: ['forest', 'plains'], stone: '#3a4e7a', trim: '#c9cdd6', glow: '#ff5a5a', extra: ['minecraft:white_concrete', 'minecraft:red_concrete'], material: 'vibranium_ingot', hp: 150, ability: 'shield', goons: 6 },
  { hero: 'uru', name: 'Asgardian Hall', boss: 'Thor', goon: 'Dark Elf', design: 'keep', biomes: ['extreme_hills', 'mountains'], stone: '#8c94a6', trim: '#d6b245', glow: '#9fd8ff', extra: ['minecraft:gold_block', 'minecraft:lightning_rod'], material: 'uru_ingot', hp: 180, ability: 'lightning', goons: 7 },
  { hero: 'spider', name: 'Webbed Tower', boss: 'Spider-Man', goon: 'Symbiote Spawn', design: 'outpost', biomes: ['roofed', 'forest'], stone: '#2e2a3a', trim: '#b8232a', glow: '#e8e8f0', extra: ['minecraft:web', 'minecraft:blue_wool'], material: 'spider_silk', hp: 140, ability: 'web', goons: 3 },
  { hero: 'pym', name: 'Pym Laboratory', boss: 'Ant-Man', goon: 'Yellowjacket Drone', design: 'lab', biomes: ['plains', 'forest'], stone: '#4a4f57', trim: '#c8262c', glow: '#ffb03d', extra: ['minecraft:glass', 'minecraft:honeycomb_block'], material: 'pym_particles', hp: 130, ability: 'swarm', goons: 3 },
  { hero: 'mystic', name: 'Sanctum Sanctorum', boss: 'Doctor Strange', goon: 'Zealot', design: 'temple', biomes: ['forest', 'birch'], stone: '#3b2f4a', trim: '#d6a33a', glow: '#5cf08a', extra: ['minecraft:bookshelf', 'minecraft:enchanting_table'], material: 'mystic_cloth', hp: 150, ability: 'blink', goons: 3 },
  { hero: 'hellfire', name: 'Hellfire Ruins', boss: 'Ghost Rider', goon: 'Hellfire Ghoul', design: 'temple', biomes: ['desert', 'mesa'], stone: '#2a1e1a', trim: '#6a6f78', glow: '#ff7a1a', extra: ['minecraft:magma', 'minecraft:soul_lantern'], material: 'hellfire_chain', hp: 160, ability: 'hellfire', goons: 4 },
  { hero: 'atlantean', name: 'Atlantean Shrine', boss: 'Aquaman', goon: 'Atlantean Raider', design: 'temple', biomes: ['ocean'], stone: '#2f6a66', trim: '#e0882a', glow: '#7ff5e0', extra: ['minecraft:prismarine', 'minecraft:sea_lantern'], material: 'atlantean_scale', hp: 160, ability: 'tide', underwater: true, goons: 5 },
  { hero: 'hulk', name: 'Gamma Crater Lab', boss: 'Hulk', goon: 'Gamma Brute', design: 'lab', biomes: ['desert', 'mesa', 'savanna'], stone: '#3c4a3a', trim: '#6a3c8a', glow: '#8cff4a', extra: ['minecraft:lime_stained_glass', 'minecraft:slime'], material: 'gamma_trousers', hp: 200, ability: 'smash', goons: 5 },
  { hero: 'titan', name: 'Sanctuary of Thanos', boss: 'Thanos', goon: 'Outrider', design: 'keep', biomes: ['extreme_hills', 'mesa', 'desert', 'savanna'], stone: '#3a2a4a', trim: '#d6a632', glow: '#c46bff', extra: ['minecraft:crying_obsidian', 'minecraft:purpur_block'], material: 'titan_ingot', hp: 300, ability: 'snap', thanos: true, goons: 8 },
];
// (3.3.0: the villains' lairs.)
LAIRS.push(
  { hero: 'loki', name: 'Loki\'s Hideaway', boss: 'Loki', goon: 'Frost Giant', design: 'keep', biomes: ['cold', 'taiga', 'extreme_hills'], stone: '#26402e', trim: '#d4a63a', glow: '#7dffa0', extra: ['minecraft:emerald_block', 'minecraft:gold_block'], material: 'trickster_leather', hp: 220, ability: 'illusion', goons: 5 },
  { hero: 'hydra', name: 'Hydra Base', boss: 'Red Skull', goon: 'Hydra Soldier', design: 'outpost', biomes: ['forest', 'taiga', 'plains'], stone: '#3a3a3e', trim: '#a8201c', glow: '#5ab8ff', extra: ['minecraft:red_nether_brick', 'minecraft:iron_bars'], material: 'hydra_alloy', hp: 200, ability: 'tesseract', goons: 6 },
  { hero: 'ultron', name: 'Ultron\'s Foundry', boss: 'Ultron', goon: 'Ultron Sentry', design: 'lab', biomes: ['mesa', 'desert', 'plains'], stone: '#4a525c', trim: '#a8b4c4', glow: '#ff3a2a', extra: ['minecraft:iron_block', 'minecraft:redstone_block'], material: 'ultron_alloy', hp: 260, ability: 'drones', goons: 7 },
  { hero: 'symbiote', name: 'Symbiote Nest', boss: 'Venom', goon: 'Symbiote Spawn', design: 'temple', biomes: ['roofed', 'swamp', 'jungle'], stone: '#1c1c24', trim: '#e8e8f0', glow: '#9a7dff', extra: ['minecraft:sculk', 'minecraft:obsidian'], material: 'symbiote_goo', hp: 240, ability: 'tendrils', goons: 6 },
);
export const LAIR_RARITY = 1100;
export const lairBlock = (hero, part) => id(`${hero}_lair_${part}`);
/** What a boss leaves when beaten: its whole suit (and the hero's things). */
export function suitDrop(hero) {
  if (hero === 'captain') return { leather: [[0.2, 0.3, 0.75], [0.8, 0.15, 0.2], [0.2, 0.3, 0.75], [0.8, 0.15, 0.2]], items: ['superhero:captain_shield'] };
  if (hero === 'hulk') return { items: ['superhero:gamma_trousers'] };
  const items = ARMOR.map((piece) => gear(hero, piece));
  if (hero === 'doom') items.push('superhero:doom_cape');
  if (hero === 'uru') items.push('superhero:mjolnir');
  if (hero === 'mystic') items.push('superhero:cloak_of_levitation', 'superhero:sling_ring', 'superhero:eye_of_agamotto');
  if (hero === 'titan') items.push(GAUNTLET);
  if (POWER_ITEMS[hero]) items.push(POWER_ITEMS[hero][0]);
  if (hero === 'hellfire') items.push(HELLCYCLE);
  if (hero === 'loki') items.push(LOKI_SCEPTER);
  if (hero === 'hydra') items.push(TESSERACT);
  if (hero === 'ultron') items.push(ULTRON_CORE);
  return { items };
}

// ---------- 3.2.0: hero levels and the Hero Forge ----------
/** Every hero item and suit piece has a level (1 to MAX_LEVEL): two the same at the same level, forged, make one a level up. */
export const MAX_LEVEL = 5; export const HERO_FORGE = id('hero_forge');
/** What can be levelled: every armor tier's pieces, the heroes' own things, and leather armor (Captain America's suit). */
export const LEVELLED_ITEMS = [HELLCYCLE, QUINJET, LOKI_SCEPTER, TESSERACT, ULTRON_CORE, MJOLNIR, CAP_SHIELD, GAMMA_TROUSERS, CLOAK, SLING_RING, EYE_OF_AGAMOTTO, DOOM_CAPE, GAUNTLET];
export const levelled = (typeId) => !!typeId && (LEVELLED_ITEMS.includes(typeId) || ARMOR_TIERS.some((t) => ARMOR.some((piece) => gear(t.id, piece) === typeId)) || /^minecraft:leather_(helmet|chestplate|leggings|boots)$/.test(typeId));

// ---------- 3.5.0: the Bifrost and Asgard ----------
/**
 * Asgard: a floating island of grass, gold and quartz far out in the overworld's sky (Bedrock add-ons can't make a new
 * dimension), about 250 × 250, built by the script around whoever arrives. Reached only by the Bifrost (a level-5
 * Mjölnir). Falling below `fallY` near it sends you home.
 */
export const ASGARD = { x: 100000, z: 100000, top: 205, radius: 112, fallY: 140, near: 420 };
export const ODIN = id('odin'); export const ASGARDIAN = id('asgardian');
/** Odin's trades: treasures for experience points. [what he wants, how many, name, experience]. */
export const ODIN_TRADES = [
  ['minecraft:gold_block', 5, 'Gold Blocks', 1200], ['minecraft:nether_star', 1, 'a Nether Star', 4000], ['minecraft:netherite_ingot', 2, 'Netherite Ingots', 1500],
  ['minecraft:enchanted_golden_apple', 1, 'an Enchanted Golden Apple', 2500], ['minecraft:dragon_egg', 1, 'the Dragon Egg', 10000], ['minecraft:totem_of_undying', 1, 'a Totem of Undying', 1500],
  [id('titan_ingot'), 1, 'a Titan Ingot', 2000], [id('space_stone'), 1, 'an Infinity Stone', 6000], [id('uru_ingot'), 4, 'Uru Ingots', 1200],
];
/** The Asgardians' trades: [give, how many, get, how many]. */
export const ASGARD_TRADES = [
  ['minecraft:gold_ingot', 8, 'minecraft:diamond', 1], ['minecraft:quartz', 16, 'minecraft:gold_ingot', 4], ['minecraft:diamond', 3, id('uru_ingot'), 1], ['minecraft:emerald', 6, 'minecraft:golden_apple', 1],
  ['minecraft:gold_block', 2, 'minecraft:experience_bottle', 16], ['minecraft:diamond', 6, 'minecraft:enchanted_golden_apple', 1], ['minecraft:raw_gold', 12, 'minecraft:gold_block', 2], ['minecraft:iron_ingot', 20, 'minecraft:emerald', 4],
];
/** The island's halls and houses: [what, dx, dz] from the centre. */
export const ASGARD_FEATURES = [['hall', 0, 0], ['house', -44, -30], ['house', 44, -30], ['house', -44, 34], ['house', 44, 34]];

// ---------- 3.6.0: every hero's controls: Use, Attack, Sneak + Use (a menu of more), Sneak + Attack ----------
/** The heroes' signature things that give them their controls (the rest already have one: Mjölnir, the shield…). */
export const POWER_ITEMS = {
  doom: [id('doom_gauntlet'), "Doom's Gauntlet"], vibranium: [id('panther_claws'), 'Panther Claws'], adamantium: [id('adamantium_claws'), 'Adamantium Claws'],
  hyperforged: [id('repulsor_gauntlet'), 'Repulsor Gauntlet'], spider: [id('web_shooters'), 'Web Shooters'], pym: [id('pym_regulator'), 'Pym Regulator'],
  hellfire: [id('penance_chain'), 'Penance Chain'], atlantean: [id('trident_of_neptune'), 'Trident of Neptune'],
};
/** Each hero's thing in hand (null: bare hands), for the controls. */
export const HERO_HAND = { ...Object.fromEntries(Object.entries(POWER_ITEMS).map(([h, [i]]) => [h, i])), captain: CAP_SHIELD, uru: MJOLNIR, mystic: SLING_RING, titan: GAUNTLET, loki: LOKI_SCEPTER, hydra: TESSERACT, ultron: ULTRON_CORE, hulk: null, symbiote: null };
for (const [, [i]] of Object.entries(POWER_ITEMS)) LEVELLED_ITEMS.push(i);
