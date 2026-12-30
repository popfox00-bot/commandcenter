// Mining Plus: the metals (no Minecraft imports, so the pack's builder and tests read it too).
//
// Gear tiers: Enderite, Emerald and Platinum as Diamond; Tungsten stronger than Netherite; Titanium the strongest.
// Wolframite + Scheelite make Tungsten, Rutile + Ilmenite make Titanium, Sperrylite + Cooperite make Platinum: those six
// ores make no gear of their own (Sperrylite and Cooperite only a decorative block).

export const NS = 'miningplus';
export const id = (s) => `${NS}:${s}`;
export const gear = (tier, piece) => id(`${tier}_${piece}`);
export const TOOLS = ['sword', 'pickaxe', 'axe', 'shovel', 'hoe'];
export const ARMOR = ['helmet', 'chestplate', 'leggings', 'boots'];
export const SLOT_OF = { helmet: 'Head', chestplate: 'Chest', leggings: 'Legs', boots: 'Feet' };

/** Bedrock's Diamond and Netherite numbers: tools' durability, mining speed, enchantability and attack damage; armor's points and durability. */
export const DIAMOND = {
  tool: { durability: 1561, speed: 8, enchant: 10 }, damage: { sword: 7, axe: 6, pickaxe: 5, shovel: 4, hoe: 4 },
  armor: { helmet: [3, 363], chestplate: [8, 528], leggings: [6, 495], boots: [3, 429] },
};
export const NETHERITE = {
  tool: { durability: 2031, speed: 9, enchant: 15 }, damage: { sword: 8, axe: 7, pickaxe: 6, shovel: 5, hoe: 5 },
  armor: { helmet: [3, 407], chestplate: [8, 592], leggings: [6, 555], boots: [3, 481] },
};

/**
 * The gear tiers. `base` the vanilla numbers they start from, `factor` over them (durability, and damage for
 * Tungsten/Titanium), `guard` the share of damage a full set lets through besides its armor points (custom armor
 * has no toughness, so the diamond-tier sets get a little back), `ingot` what it's made of, `shiny` always glinting,
 * `enchant` enchantability. `colors` [dark, mid, light] for the armor bar, map and art hints.
 */
export const TIERS = [
  { id: 'enderite', name: 'Enderite', base: 'diamond', factor: 1, guard: 0.92, enchant: 12, ingot: id('enderite_ingot'), elytra: true, rarity: 'rare' },
  { id: 'emerald', name: 'Emerald', base: 'diamond', factor: 1, guard: 0.92, enchant: 14, ingot: 'minecraft:emerald', rarity: 'rare' },
  { id: 'platinum', name: 'Platinum', base: 'diamond', factor: 1.3, guard: 0.92, enchant: 22, ingot: id('platinum_ingot'), shiny: true, rarity: 'rare' },
  { id: 'tungsten', name: 'Tungsten', base: 'netherite', factor: 1.25, guard: 0.78, enchant: 15, ingot: id('tungsten_ingot'), rarity: 'epic', damageBonus: 1 },
  { id: 'titanium', name: 'Titanium', base: 'netherite', factor: 1.6, guard: 0.62, enchant: 18, ingot: id('titanium_ingot'), shiny: true, elytra: true, rarity: 'epic', damageBonus: 2 },
];
export const tierOf = (tid) => TIERS.find((t) => t.id === tid);

/** A tier's numbers, rounded as Minecraft takes them. */
export function statsOf(tier) {
  const B = tier.base === 'netherite' ? NETHERITE : DIAMOND; const f = tier.factor; const r = (v) => Math.round(v * f);
  return {
    tool: { durability: r(B.tool.durability), speed: B.tool.speed + (tier.base === 'netherite' ? Math.round((f - 1) * 4) : tier.id === 'platinum' ? 1 : 0), enchant: tier.enchant },
    damage: Object.fromEntries(TOOLS.map((t) => [t, B.damage[t] + (tier.damageBonus ?? 0)])),
    armor: Object.fromEntries(ARMOR.map((a) => [a, { protection: B.armor[a][0], durability: r(B.armor[a][1]) }])),
  };
}

/**
 * What each tier does beyond its numbers.
 *   enchant: enchantments put on its gear by itself (tools by kind; `armor` every piece), kept topped up.
 *   suit: effects a full set keeps up. boots/sword: single-piece powers (handled by the script).
 */
export const POWERS = {
  enderite: { about: 'Boots: slow falling when you fall fast (sneak to drop). Sword: a hit can blink its target a few blocks away (1 in 4). The Enderite Armored Elytra: an elytra with a chestplate\'s armor.' },
  emerald: { enchant: { sword: [['looting', 3]], pickaxe: [['fortune', 3]], axe: [['fortune', 3]], shovel: [['fortune', 3]], hoe: [['fortune', 3]], hammer: [['fortune', 3]], excavator: [['fortune', 3]] }, suit: [['luck', 0], ['village_hero', 0]], about: 'Tools come with Fortune III (the sword Looting III). A full suit: Luck, and Hero of the Village (cheaper trades).' },
  platinum: { lowHealth: [['regeneration', 0]], about: 'Very shiny (always glinting) and the most enchantable gear, lasting 30% longer than Diamond. A full suit: Regeneration whenever you\'re at or below half health. Boots: a magnet for dropped items; helmet: light round you (sneak and use either to switch it on or off).' },
  tungsten: { enchant: { sword: [['fire_aspect', 2]], bow: [['flame', 1]] }, suit: [['fire_resistance', 0]], obsidian: 40, about: 'Stronger than Netherite. The sword comes with Fire Aspect II, the bow with Flame. The pickaxe cuts obsidian and ancient debris fast, and smelts what it mines (sneak and use it to switch that on or off). A full suit: Fire Resistance (Tungsten has the highest melting point of any metal).' },
  titanium: { enchant: { sword: [['sharpness', 5]], pickaxe: [['efficiency', 5]], axe: [['efficiency', 5]], shovel: [['efficiency', 5]], hoe: [['efficiency', 5]], hammer: [['efficiency', 5]], excavator: [['efficiency', 5]], bow: [['power', 5]], armor: [['protection', 4]] }, all: [['unbreaking', 3]], suit: [['speed', 0]], about: 'The strongest gear. Tools come with Efficiency V (the sword Sharpness V, the bow Power V), armor with Protection IV, and everything with Unbreaking III. Very shiny. A full suit: Speed (light and strong). The Titanium Armored Elytra.' },
};

/**
 * The ores. `in`: where (overworld stone/deepslate, nether, end); `drop`: what mining it gives (by script, with
 * Fortune); `pick`: the weakest pickaxe that mines it ('wooden'…'diamond'); `veins` the feature
 * rules [size, tries a chunk, y from, y to]. `makes` the alloy it goes into; `deep` its deepslate twin's id.
 */
export const ORES = [
  { key: 'enderite', name: 'Enderite Ore', block: id('enderite_ore'), drop: id('enderite_nugget'), base: 'end_stone', pick: 'wooden', veins: [[9, 60, 0, 90]], dim: 'the_end', replaces: ['minecraft:end_stone'] },
  { key: 'wolframite', name: 'Wolframite Ore', block: id('wolframite_ore'), deep: id('deepslate_wolframite_ore'), drop: id('raw_wolframite'), base: 'stone', pick: 'iron', veins: [[5, 4, -56, 24]], dim: 'overworld', makes: 'tungsten' },
  { key: 'scheelite', name: 'Scheelite Ore', block: id('scheelite_ore'), deep: id('deepslate_scheelite_ore'), drop: id('raw_scheelite'), base: 'stone', pick: 'iron', veins: [[5, 4, -48, 32]], dim: 'overworld', makes: 'tungsten' },
  { key: 'sperrylite', name: 'Sperrylite Ore', block: id('sperrylite_ore'), geode: id('geode_sperrylite_ore'), deep: id('deepslate_sperrylite_ore'), drop: id('raw_sperrylite'), base: 'stone', pick: 'iron', veins: [[4, 3, -64, 8]], dim: 'overworld', makes: 'platinum' },
  // (Rutile and Ilmenite: as Ancient Debris, each as rare: one small vein a chunk low down (y 8-24) and one anywhere from
  // y 8 to 119, in netherrack, basalt and blackstone; a diamond pickaxe or better, and lava-proof. Fortune works on
  // every Mining Plus ore.)
  { key: 'rutile', name: 'Rutile Ore', block: id('rutile_ore'), geode: id('geode_rutile_ore'), drop: id('raw_rutile'), base: 'netherrack', pick: 'diamond', veins: [[3, 1, 8, 24], [2, 1, 8, 119]], dim: 'nether', resist: 1200, makes: 'titanium' },
  { key: 'ilmenite', name: 'Ilmenite Ore', block: id('ilmenite_ore'), geode: id('geode_ilmenite_ore'), drop: id('raw_ilmenite'), base: 'netherrack', pick: 'diamond', veins: [[3, 1, 8, 24], [2, 1, 8, 119]], dim: 'nether', resist: 1200, makes: 'titanium' },
  { key: 'cooperite', name: 'Cooperite Ore', block: id('cooperite_ore'), geode: id('geode_cooperite_ore'), drop: id('raw_cooperite'), base: 'netherrack', pick: 'iron', veins: [[4, 6, 10, 117]], dim: 'nether', makes: 'platinum' },
];
export const NETHER_STONES = ['minecraft:netherrack', 'minecraft:basalt', 'minecraft:blackstone'];
/** Platinum's and Titanium's ores (Sperrylite, Cooperite, Rutile, Ilmenite) in amethyst geodes, as twins on amethyst:
 * every geode a player comes near is rolled once, and one in two gets 3 to 6 of them in place of amethyst blocks. */
export const GEODE = { chance: 0.5, min: 3, max: 6, near: 24, apart: 10 };
/** One geode's roll: how many ore blocks it gets (0, or min…max). */
export const geodeRoll = (rand = Math.random) => (rand() < GEODE.chance ? GEODE.min + Math.floor(rand() * (GEODE.max - GEODE.min + 1)) : 0);
/** Whether a budding amethyst block at `l` belongs to a geode already rolled (any rolled within `apart` blocks). */
export const knownGeode = (centers, l) => centers.some((c) => Math.abs(c.x - l.x) <= GEODE.apart && Math.abs(c.y - l.y) <= GEODE.apart && Math.abs(c.z - l.z) <= GEODE.apart);
/** Vanilla emerald ore, made common enough for Emerald gear: small veins in every overworld biome (not only mountains). */
export const EMERALD_VEINS = [3, 4, -32, 64];
/** Every ore block this pack adds (with the deepslate and geode twins). */
export const ORE_BLOCKS = ORES.flatMap((o) => [o.block, ...(o.deep ? [o.deep] : []), ...(o.geode ? [o.geode] : [])]);
export const oreOf = (blockId) => ORES.find((o) => o.block === blockId || o.deep === blockId || o.geode === blockId);

/** Pickaxe strength, weakest first; any pickaxe of a Mining Plus tier counts as its base (diamond or netherite) or better. */
export const PICK_RANK = { wooden: 0, golden: 0, stone: 1, copper: 1, iron: 2, diamond: 3, netherite: 4 };
export function pickRank(typeId) {
  if (!typeId || !typeId.endsWith('_pickaxe')) return -1;
  const [ns, name] = typeId.split(':'); const mat = name.replace('_pickaxe', '');
  if (ns === NS) { const t = tierOf(mat); return t ? (t.base === 'netherite' ? 5 : 3) : -1; }
  return PICK_RANK[mat] ?? 2;
}

/** The ingots and the alloys. Six "lesser" ingots smelted from raw ore; three alloys crafted from one of each of two. */
export const LESSER = ['wolframite', 'scheelite', 'rutile', 'ilmenite', 'sperrylite', 'cooperite'];
export const ALLOYS = {
  tungsten: { name: 'Tungsten', from: [['wolframite', 1], ['scheelite', 1]] },
  titanium: { name: 'Titanium', from: [['rutile', 1], ['ilmenite', 1]] },
  platinum: { name: 'Platinum', from: [['sperrylite', 1], ['cooperite', 1]] },
};
/** Storage blocks (9 ingots ↔ a block): the four metals' and, decorative only, Sperrylite's and Cooperite's. */
export const METAL_BLOCKS = ['enderite', 'platinum', 'tungsten', 'titanium', 'sperrylite', 'cooperite'];
/** Nuggets (9 ↔ an ingot). */
export const NUGGETS = ['enderite', 'platinum', 'tungsten', 'titanium'];
export const ARMORED_ELYTRA = (tier) => id(`${tier}_armored_elytra`);
export const ELYTRA_TIERS = TIERS.filter((t) => t.elytra).map((t) => t.id);

/** Effects a beacon gives, by pyramid levels: an Enderite pyramid doubles them. */
export const BEACON_POWERS = [
  { effect: 'speed', name: 'Speed', level: 1 }, { effect: 'haste', name: 'Haste', level: 1 },
  { effect: 'resistance', name: 'Resistance', level: 2 }, { effect: 'jump_boost', name: 'Jump Boost', level: 2 },
  { effect: 'strength', name: 'Strength', level: 3 },
];
export const ENDERITE_BLOCK = id('enderite_block');

// ---------- the reckoning (plain values in and out) ----------

/** A Mining Plus tier from an item id (a tool, armor piece or armored elytra), or null. */
export function tierIdOf(typeId) {
  if (!typeId?.startsWith(`${NS}:`)) return null; const n = typeId.slice(NS.length + 1);
  return TIERS.find((t) => n.startsWith(`${t.id}_`) && ([...TOOLS, ...ARMOR, 'armored_elytra', 'bow', 'shield', 'hammer', 'excavator'].some((x) => n === `${t.id}_${x}`)))?.id ?? null;
}
/** What's worn ({ helmet, chestplate, leggings, boots }: item ids, an armored elytra as 'elytra:<tier>') → [{ piece, tier, elytra }]. */
export function suitOf(worn) {
  const out = [];
  for (const piece of ARMOR) {
    const t = worn[piece]; if (!t) continue;
    if (piece === 'chestplate' && t.startsWith('elytra:')) { out.push({ piece, tier: t.slice(7), elytra: true }); continue; }
    if (t === gear(tierIdOf(t), piece)) out.push({ piece, tier: tierIdOf(t) });
  }
  return out;
}
/** The tier of a full set (all four pieces, an armored elytra for the chestplate), or null. */
export const fullSet = (suit) => (suit.length === 4 && suit.every((s) => s.tier === suit[0].tier) ? suit[0].tier : null);
/**
 * The share of a blow that gets through, from what the pieces add beyond their armor points (each piece's share:
 * its points of 20). An armored elytra also brings the chestplate's 8 points (4% each), as an elytra has none.
 */
export function damageFactor(suit) {
  let reduce = 0; let plain = 0;
  for (const s of suit) {
    const t = tierOf(s.tier); if (!t) continue;
    reduce += (DIAMOND.armor[s.piece][0] / 20) * (1 - t.guard);
    if (s.elytra) plain += DIAMOND.armor.chestplate[0] * 0.04;
  }
  return (1 - plain) * (1 - reduce);
}
/** Fortune's extra drops (as vanilla ores: 0 to level more, weighted to none). */
export function fortuneBonus(level, rand = Math.random) { if (!level) return 0; return Math.max(0, Math.floor(rand() * (level + 2)) - 1); }
/** What mining an ore gives: [[item id, count]] (nothing when the pickaxe is too weak; the ore itself with Silk Touch). */
export function oreDrops(blockId, toolId, { fortune = 0, silk = false } = {}, rand = Math.random) {
  const o = oreOf(blockId); if (!o) return null;
  if (pickRank(toolId) < PICK_RANK[o.pick]) return [];
  if (silk) return [[blockId, 1]];
  return [[o.drop, 1 + (o.noFortune ? 0 : fortuneBonus(fortune, rand))]];
}
/** The enchantments a piece of gear should have from its tier (`kind`: a tool name or 'armor'). → [[name, level]] */
export function autoEnchants(tier, kind) { const e = POWERS[tier]?.enchant; return [...((e && (e[kind] ?? (ARMOR.includes(kind) ? e.armor : null))) ?? []), ...(kind && kind !== 'armored_elytra' ? POWERS[tier]?.all ?? [] : [])]; }
/** A beacon's pyramid levels (0-4) counting only layers wholly of `block` under (x, y, z). */
export function pyramidLevels(x, y, z, typeAt, block) {
  let levels = 0;
  for (let l = 1; l <= 4; l++) { for (let dx = -l; dx <= l; dx++) for (let dz = -l; dz <= l; dz++) if (typeAt(x + dx, y - l, z + dz) !== block) return levels; levels = l; }
  return levels;
}
/** A beacon effect's amplifier on an all-Enderite pyramid: twice the level (Resistance II becomes IV). */
export const doubled = (amplifier) => 2 * (amplifier + 1) - 1;
/** Somewhere a few blocks off for an Enderite sword's blink: candidate spots around `at` (the script keeps the first that's clear). */
export function blinkSpots(at, rand = Math.random, n = 8) {
  const out = [];
  for (let i = 0; i < n; i++) { const a = rand() * Math.PI * 2; const d = 3 + rand() * 4; out.push({ x: Math.floor(at.x + Math.cos(a) * d) + 0.5, y: Math.floor(at.y), z: Math.floor(at.z + Math.sin(a) * d) + 0.5 }); }
  return out;
}

// ---------- the tiers compared (the app's card, the guide book and the Machines library show these) ----------

/** What each tier is made from, and what's special about it (the tables' last columns). */
export const FEATURES = {
  enderite: { from: 'Enderite ore (the End): 9 nuggets an ingot', gear: 'Sword: 1 hit in 4 blinks the target a few blocks away', suit: 'Boots alone: slow falling when falling fast (sneak to drop)', extra: 'Enderite Armored Elytra; Enderite beacon (doubles effects)' },
  emerald: { from: 'Emeralds (ore in every overworld biome)', gear: 'Fortune III on tools, Looting III on the sword (by itself)', suit: 'Luck + Hero of the Village', extra: '—' },
  platinum: { from: '1 Sperrylite + 1 Cooperite ingot', gear: 'Always glinting (very shiny); boots: item magnet, helmet: light (sneak + use to switch)', suit: 'Regeneration at or below half health', extra: 'Sperrylite and Cooperite alone: decorative Tiles' },
  tungsten: { from: '1 Wolframite + 1 Scheelite ingot (overworld)', gear: 'Sword Fire Aspect II, bow Flame (by themselves); pickaxe cuts obsidian fast and smelts what it mines (sneak + use to switch)', suit: 'Fire Resistance', extra: '—' },
  titanium: { from: '1 Rutile + 1 Ilmenite ingot (Nether, as rare as Ancient Debris)', gear: 'Efficiency V on tools, Sharpness V on the sword, Power V on the bow, Unbreaking III on everything (by themselves); always glinting', suit: 'Speed', extra: 'Titanium Armored Elytra; Protection IV on every armor piece' },
};
/** The three comparison tables, Diamond and Netherite first: [{ title, head, rows }]. */
export function tierTables() {
  const vanilla = [['Diamond (vanilla)', DIAMOND, 'toughness 2', 10], ['Netherite (vanilla)', NETHERITE, 'toughness 3, knockback resistance', 15]];
  const pts = ARMOR.map((a) => DIAMOND.armor[a][0]).join(' / ');
  const dmg = (d) => ['sword', 'axe', 'pickaxe', 'shovel', 'hoe'].map((t) => d[t]).join(' / ');
  const cut = (t) => `${Math.round((1 - t.guard) * 100)}% less${t.id === 'titanium' ? ', plus Protection IV' : ''}`;
  const armor = [
    ...vanilla.map(([n, B, extra, en]) => [n, `${pts} = 20`, extra, ARMOR.map((a) => B.armor[a][1]).join(' / '), String(en)]),
    ...TIERS.map((t) => { const s = statsOf(t); return [t.name, `${pts} = 20`, cut(t), ARMOR.map((a) => s.armor[a].durability).join(' / '), String(s.tool.enchant)]; }),
  ];
  const tools = [
    ...vanilla.map(([n, B, , en]) => [n, String(B.tool.durability), String(B.tool.speed), dmg(B.damage), String(en)]),
    ...TIERS.map((t) => { const s = statsOf(t); return [t.name, String(s.tool.durability), String(s.tool.speed), dmg(s.damage), String(s.tool.enchant)]; }),
  ];
  return [
    { title: 'Armor', head: ['Tier', 'Armor points (head / chest / legs / boots)', 'Damage cut, full set', 'Durability (head / chest / legs / boots)', 'Enchantability'], rows: armor },
    { title: 'Tools', head: ['Tier', 'Durability', 'Mining speed', 'Attack (sword / axe / pickaxe / shovel / hoe)', 'Enchantability'], rows: tools },
    { title: 'Bows and shields', head: ['Tier', 'Bow durability', 'Arrow damage', 'Arrow speed', 'Shield durability', 'Enchantability', 'Special'], rows: [['Vanilla bow and shield', '384', '×1', '×1', '336', '1 / 14', '—'], ...RANGED.map((r) => [r.name, String(r.bow[0]), `×${r.bow[1]}`, `×${r.bow[2]}`, String(r.shield), String(r.enchant), r.note ?? '—'])] },
    { title: 'Hammers and excavators', head: ['Tool', 'Durability', 'Mining speed', 'Attack', 'Digs'], rows: BIG_TIERS.flatMap((t) => bigToolsOf(t).map((b) => [`${tierOf(t).name} ${b.kind === 'hammer' ? 'Hammer' : 'Excavator'}`, String(b.durability), String(b.speed), String(b.damage), `3 × 3 of what a ${b.digs} digs (sneak: one block)`])) },
    { title: 'Special features', head: ['Tier', 'Made from', 'Gear', 'Full armor set', 'Extras'], rows: TIERS.map((t) => [t.name, ...['from', 'gear', 'suit', 'extra'].map((k) => FEATURES[t.id][k])]) },
    depthTable(),
  ];
}

// ---------- bows and shields (the vanilla metals too), hammers, upgrade templates, raw ore blocks, smelting ----------

/**
 * Bows and shields, tier by tier: vanilla's metals first, then Mining Plus's. `bow`: its durability, arrow damage ×
 * and arrow speed × (a vanilla bow: 384, ×1, ×1); `shield`: its durability (vanilla's: 336; a metal shield is a real
 * shield whose plating, the rest, mends it as it wears); `enchant` enchantability.
 */
export const RANGED = [
  { id: 'copper', name: 'Copper', material: 'minecraft:copper_ingot', bow: [450, 1.1, 1.0], shield: 400, enchant: 13 },
  { id: 'iron', name: 'Iron', material: 'minecraft:iron_ingot', bow: [550, 1.15, 1.05], shield: 500, enchant: 14 },
  { id: 'gold', name: 'Golden', material: 'minecraft:gold_ingot', bow: [320, 1.1, 1.15], shield: 250, enchant: 22 },
  { id: 'diamond', name: 'Diamond', material: 'minecraft:diamond', bow: [800, 1.25, 1.1], shield: 700, enchant: 10 },
  { id: 'netherite', name: 'Netherite', material: 'minecraft:netherite_ingot', bow: [1050, 1.35, 1.15], shield: 900, enchant: 15 },
  { id: 'enderite', name: 'Enderite', material: id('enderite_ingot'), bow: [800, 1.25, 1.1], shield: 700, enchant: 12, note: 'arrows can blink what they hit away (1 in 4)' },
  { id: 'emerald', name: 'Emerald', material: 'minecraft:emerald', bow: [800, 1.25, 1.1], shield: 700, enchant: 14 },
  { id: 'platinum', name: 'Platinum', material: id('platinum_ingot'), bow: [1040, 1.25, 1.1], shield: 910, enchant: 22, shiny: true, note: 'always glinting' },
  { id: 'tungsten', name: 'Tungsten', material: id('tungsten_ingot'), bow: [1310, 1.5, 1.2], shield: 1125, enchant: 15, note: 'the bow comes with Flame' },
  { id: 'titanium', name: 'Titanium', material: id('titanium_ingot'), bow: [1680, 1.75, 1.3], shield: 1440, enchant: 18, shiny: true, note: 'the bow comes with Power V; both with Unbreaking III' },
];
export const bowId = (m) => id(`${m}_bow`);
/** Each metal's colour, for its bow's and shield's name (they're Minecraft's own bow and shield once crafted, for the
 * real draw and block animations: the name and its colour say the tier). */
export const TIER_COLOR = { copper: '§6', iron: '§f', gold: '§e', diamond: '§b', netherite: '§8', enderite: '§5', emerald: '§a', platinum: '§7', tungsten: '§4', titanium: '§3' };
export const VANILLA_BOW = 384;
export const shieldId = (m) => id(`${m}_shield`);
/** A bow or shield from its id → { kind: 'bow' | 'shield', r } or null. */
export function rangedOf(typeId) {
  for (const r of RANGED) { if (typeId === bowId(r.id)) return { kind: 'bow', r }; if (typeId === shieldId(r.id)) return { kind: 'shield', r }; }
  return null;
}
/** Hammers (pickaxe blocks) and excavators (shovel blocks), 3 × 3: every Mining Plus metal's (Vanilla Plus has iron's,
 * diamond's and netherite's), three times a pickaxe's wear, a little slower. */
export const BIG_TIERS = TIERS.map((t) => t.id);
/** What a hammer or excavator is made from: 3 blocks (a hammer) or 1 (an excavator) of the metal, over 2 sticks. */
export const bigBlockOf = (tier) => (tier === 'emerald' ? 'minecraft:emerald_block' : id(`${tier}_block`));
export function bigToolsOf(tier) {
  const s = statsOf(tierOf(tier));
  return [{ kind: 'hammer', digs: 'pickaxe', durability: s.tool.durability * 3, speed: s.tool.speed - 2, damage: s.damage.pickaxe + 1 }, { kind: 'excavator', digs: 'shovel', durability: s.tool.durability * 3, speed: s.tool.speed - 2, damage: s.damage.shovel + 1 }];
}
/**
 * Smithing upgrade templates (a choice: crafting the gear outright works as well): at a smithing table, the template,
 * a piece of `from` gear and the tier's ingot make that piece in the new tier, enchantments kept. `block` goes in the
 * template's recipe (as netherrack in Netherite's).
 */
export const TEMPLATES = {
  enderite: { block: 'minecraft:end_stone', from: ['diamond'] },
  platinum: { block: 'minecraft:quartz_block', from: ['diamond'] },
  tungsten: { block: 'minecraft:deepslate', from: ['diamond', 'netherite'] },
  titanium: { block: 'minecraft:netherrack', from: ['diamond', 'netherite', 'tungsten'] },
};
export const templateId = (tier) => id(`${tier}_upgrade_smithing_template`);
/** The Bow Upgrade template: at a smithing table, any bow (a plain one or another metal's) and a metal (4 of it the other
 * way) make that metal's bow, its enchantments kept. */
export const BOW_TEMPLATE = id('bow_upgrade_smithing_template');
/** Bows upgraded without the smithing table: a bow held, 4 of a metal in the off hand, sneak and use. → the RANGED entry, or null. */
export const bowMetalOf = (itemId) => RANGED.find((r) => r.material === itemId) ?? null;
export const isBow = (itemId) => itemId === 'minecraft:bow' || rangedOf(itemId)?.kind === 'bow';
/** The piece a template upgrades from (vanilla's diamond and netherite gear, or a Mining Plus tier's). */
export const fromPiece = (from, piece) => (tierOf(from) ? gear(from, piece) : `minecraft:${from}_${piece}`);
/** Raw ore blocks (9 raw ore ↔ a block), for storage. */
export const rawBlockId = (k) => id(`raw_${k}_block`);
/** What the Tungsten pickaxe's smelting makes of a drop (as a furnace would), or null. */
const SMELTS = {
  'minecraft:raw_iron': 'minecraft:iron_ingot', 'minecraft:raw_gold': 'minecraft:gold_ingot', 'minecraft:raw_copper': 'minecraft:copper_ingot',
  'minecraft:cobblestone': 'minecraft:stone', 'minecraft:cobbled_deepslate': 'minecraft:deepslate', 'minecraft:stone': 'minecraft:smooth_stone',
  'minecraft:sand': 'minecraft:glass', 'minecraft:red_sand': 'minecraft:glass', 'minecraft:clay_ball': 'minecraft:brick', 'minecraft:netherrack': 'minecraft:netherbrick',
  'minecraft:ancient_debris': 'minecraft:netherite_scrap', 'minecraft:cactus': 'minecraft:green_dye', 'minecraft:wet_sponge': 'minecraft:sponge', 'minecraft:kelp': 'minecraft:dried_kelp',
  'minecraft:iron_ore': 'minecraft:iron_ingot', 'minecraft:deepslate_iron_ore': 'minecraft:iron_ingot', 'minecraft:gold_ore': 'minecraft:gold_ingot', 'minecraft:deepslate_gold_ore': 'minecraft:gold_ingot',
  'minecraft:copper_ore': 'minecraft:copper_ingot', 'minecraft:deepslate_copper_ore': 'minecraft:copper_ingot', 'minecraft:nether_gold_ore': 'minecraft:gold_ingot',
  'minecraft:stone_bricks': 'minecraft:cracked_stone_bricks', 'minecraft:sea_pickle': 'minecraft:lime_dye', 'minecraft:chorus_fruit': 'minecraft:popped_chorus_fruit',
};
export function smeltOf(itemId) {
  if (SMELTS[itemId]) return SMELTS[itemId];
  if (/^minecraft:[a-z_]+_(log|wood)$/.test(itemId ?? '')) return 'minecraft:charcoal'; // (logs and wood, stripped or not; Nether stems don't make charcoal)
  const raw = /^miningplus:raw_([a-z]+)$/.exec(itemId ?? ''); if (raw && LESSER.includes(raw[1])) return id(`${raw[1]}_ingot`);
  return null;
}

/** Where each ore is: the depth chart. → { title, head, rows } */
export function depthTable() {
  const where = (o) => ({ overworld: 'Overworld stone and deepslate', nether: 'Nether: netherrack, basalt, blackstone', the_end: 'The End\'s stone' })[o.dim];
  const rows = ORES.map((o) => [o.name.replace(' Ore', ''), where(o), o.veins.map(([, , a, b], i) => `${o.veins.length > 1 ? (i ? 'also ' : 'mostly ') : ''}y ${a} to ${b}`).join(', '), o.veins.map(([sz, n]) => `${n} × ${sz}`).join(' + '), `${o.pick[0].toUpperCase()}${o.pick.slice(1)}${o.pick === 'wooden' ? ' (any)' : ' or better'}`, o.geode ? 'also in amethyst geodes (1 geode in 2 has 3-6 of these ores)' : '—']);
  rows.push(['Emerald (vanilla)', 'Overworld stone and deepslate, every biome', `y ${EMERALD_VEINS[2]} to ${EMERALD_VEINS[3]}`, `${EMERALD_VEINS[1]} × ${EMERALD_VEINS[0]}`, 'Iron or better', 'Mining Plus adds it beyond mountains']);
  return { title: 'Ore depths', head: ['Ore', 'Where', 'Heights', 'Veins a chunk (tries × size)', 'Pickaxe', 'Also'], rows };
}

/** The 3 × 3 across the face looked at (looking up or down: flat; else upright) → the 8 other blocks (hammers, excavators). */
export function square(b, view) {
  const ax = Math.abs(view.x); const ay = Math.abs(view.y); const az = Math.abs(view.z); const out = [];
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    if (!i && !j) continue;
    if (ay >= ax && ay >= az) out.push({ x: b.x + i, y: b.y, z: b.z + j });
    else if (ax >= az) out.push({ x: b.x, y: b.y + i, z: b.z + j });
    else out.push({ x: b.x + i, y: b.y + j, z: b.z });
  }
  return out;
}
/** Blocks a hammer or excavator never takes. */
export const UNBREAKABLE = ['minecraft:bedrock', 'minecraft:barrier', 'minecraft:end_portal_frame', 'minecraft:end_portal', 'minecraft:portal', 'minecraft:end_gateway', 'minecraft:command_block', 'minecraft:chain_command_block', 'minecraft:repeating_command_block', 'minecraft:structure_block', 'minecraft:jigsaw', 'minecraft:light_block', 'minecraft:reinforced_deepslate', 'minecraft:trial_spawner', 'minecraft:vault', 'minecraft:mob_spawner'];
/** Gear switched on and off by sneaking and using it while held: the Platinum boots' magnet and helmet's light, the Tungsten pickaxe's smelting. */
export const SWITCHES = { [gear('platinum', 'boots')]: 'Magnet', [gear('platinum', 'helmet')]: 'Light', [gear('tungsten', 'pickaxe')]: 'Smelting' };
/** Arrow damage added by a tiered bow: a full-draw arrow's (about 6) times what the bow adds. */
export const bowBonus = (mult, base = 6) => Math.round(base * (mult - 1) * 10) / 10;

// ---------- the guide book: short pages with the items' own pictures (a font page of icons, glyph_E3) ----------

/** The icons on the font page, in order: each is the character U+E300 + its place (RP/font/glyph_E3.png, 16 × 16 each). */
export const GLYPH_ICONS = [
  'enderite_ingot', 'platinum_ingot', 'tungsten_ingot', 'titanium_ingot', 'emerald_pickaxe',
  ...LESSER.map((k) => `raw_${k}`), ...LESSER.map((k) => `${k}_ingot`), ...NUGGETS.map((k) => `${k}_nugget`),
  ...TIERS.flatMap((t) => [`${t.id}_pickaxe`, `${t.id}_sword`, `${t.id}_chestplate`, `${t.id}_helmet`, `${t.id}_boots`]),
  ...RANGED.flatMap((r) => [`${r.id}_bow`, `${r.id}_shield`]),
  'tungsten_hammer', 'tungsten_excavator', 'titanium_hammer', 'titanium_excavator',
  ...Object.keys(TEMPLATES).map((t) => `${t}_upgrade_smithing_template`), 'bow_upgrade_smithing_template',
  'enderite_armored_elytra', 'titanium_armored_elytra', 'diamond_finder', 'rutile_finder', 'spawner_locator', 'search_beacon',
];
export const glyph = (name) => { const i = GLYPH_ICONS.indexOf(name); return i < 0 ? '' : String.fromCharCode(0xe300 + i); };
/**
 * The Mining Plus guide book: a page a subject, set as a reference card (a bold title, then short lines, each led by
 * the item's picture), filled rather than half empty. → [page text] (each within a book page: 13 lines of about 19
 * characters).
 */
export function bookPages() {
  const g = glyph; const T = (s) => `§l${s}§r`; const page = (...lines) => lines.filter((l) => l != null).join('\n');
  const tierLine = { enderite: 'Diamond tier', emerald: 'Diamond tier', platinum: 'Diamond tier', tungsten: 'Above Netherite', titanium: 'The strongest' };
  const from = { enderite: `${g('enderite_nugget')} 9 nuggets (End)`, emerald: 'Emeralds', platinum: `${g('sperrylite_ingot')}+${g('cooperite_ingot')} 1+1 ingots`, tungsten: `${g('wolframite_ingot')}+${g('scheelite_ingot')} 1+1 ingots`, titanium: `${g('rutile_ingot')}+${g('ilmenite_ingot')} 1+1 ingots` };
  const perks = {
    enderite: ['Boots: slow fall', 'Sword: blinks foes', 'Armored Elytra', 'Beacon: doubles'],
    emerald: ['Tools: Fortune III', 'Sword: Looting III', 'Suit: Luck,', ' Hero of Village'],
    platinum: ['Always shiny', 'Suit: Regen at', ' half health', 'Boots: magnet', 'Helmet: light'],
    tungsten: ['Sword: Fire Asp. II', 'Bow: Flame', 'Pick: smelts drops', 'Suit: Fire Resist.', 'Hammer, Excavator'],
    titanium: ['Tools: Efficiency V', 'All: Unbreaking III', 'Armor: Prot. IV', 'Suit: Speed', 'Elytra, Hammer'],
  };
  const pages = [];
  pages.push(page(T('Mining Plus'), '', `${g('enderite_ingot')}${g('emerald_pickaxe')}${g('platinum_ingot')}${g('tungsten_ingot')}${g('titanium_ingot')}`, '', 'New ores, metals,', 'tools, armor, bows', 'and shields.', '', 'Metals ....... 2-6', 'Ores ......... 7', 'Bows, shields  8', 'Upgrades ..... 9', 'Finders ...... 10'));
  for (const t of TIERS) {
    const s = statsOf(t); const head = t.id === 'emerald' ? g('emerald_pickaxe') : g(`${t.id}_ingot`);
    pages.push(page(`${head} ${T(t.name)}`, tierLine[t.id], from[t.id], '', `${g(`${t.id}_pickaxe`)} ${s.tool.durability} uses`, `${g(`${t.id}_sword`)} ${s.damage.sword} attack`, `${g(`${t.id}_chestplate`)} ${s.armor.chestplate.durability}, -${Math.round((1 - t.guard) * 100)}% dmg`, '', ...perks[t.id]));
  }
  const oreLine = (o) => `${g(`raw_${o.key}`) || g('enderite_nugget')}${o.name.replace(' Ore', '')} ${o.veins.map(([, , a, b]) => `${a}..${b}`)[0]}${o.pick === 'diamond' ? '*' : ''}`;
  pages.push(page(`${T('Ores')} (y range)`, ...ORES.map(oreLine), `${g('emerald_pickaxe')}Emerald -32..64`, '*diamond pick, or', 'iron. Fortune: more.', 'Half of geodes: 3-6'));
  pages.push(page(`${T('Bows, shields')}`, 'arrow damage', ...RANGED.map((r) => `${g(`${r.id}_bow`)}${g(`${r.id}_shield`)} ${r.name} ×${r.bow[1]}`), 'Bow or shield + 4.'));
  pages.push(page(T('Upgrades'), 'Enchants are kept.', `${g('titanium_upgrade_smithing_template')} template + piece`, ' + ingot: smithing', `${g('bow_upgrade_smithing_template')} any bow + metal`, 'Or hold the bow, 4', 'metal in off hand,', 'sneak and use.', '', `${g('titanium_hammer')}${g('tungsten_excavator')} Hammers: 3×3`, 'Sneak+use Platinum', 'boots/helmet, Tung-', 'sten pick: on/off'));
  pages.push(page(T('Finders'), `${g('diamond_finder')}${g('rutile_finder')} Ore Finder:`, ' 8 of an ore\'s drop', ' round a compass.', ' Use: ores glow', ' through walls,', ' 32 blocks, 10 uses', '', `${g('search_beacon')} Search Beacon:`, ' nether star, 4', ' diamonds, 4 blaze', `${g('spawner_locator')} + compass: a`, ' Spawner Locator'));
  pages.push(page(T('Setting it up'), 'Add Mining Plus to', 'the world. Turn on', 'Experiments: Beta', 'APIs (the Ore', 'Finders need it).', '', 'New ores appear in', 'new chunks.', '', 'This book again:', '/instructions', 'MiningPlus'));
  return pages;
}
