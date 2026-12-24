// Superheroes (built on Enderite, Doom & Vibranium): what there is (no Minecraft imports, so the pack's builder and
// tests read it too). Fan-made, for personal play; the heroes' looks are drawn here, nothing is copied.

export const NS = 'enderite';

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
];
/** Every armor tier: the tool tiers' and the armor-only ones. */
export const ARMOR_TIERS = [...TIERS, ...ARMOR_ONLY];
/** The hero a full suit makes (Captain America: a full red, white and blue leather suit, with his shield). */
export const HEROES = {
  doom: 'Doctor Doom', vibranium: 'Black Panther', adamantium: 'Wolverine', hyperforged: 'Iron Man', captain: 'Captain America',
  uru: 'Thor', spider: 'Spider-Man', pym: 'Ant-Man', mystic: 'Doctor Strange', hellfire: 'Ghost Rider', atlantean: 'Aquaman', hulk: 'Hulk',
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
