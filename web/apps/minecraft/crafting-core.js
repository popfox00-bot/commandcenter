// 🔨 Minecraft → Crafting: what it takes to make things. Pick items and how many: every crafting step in order (how
// many times to craft each, and what's left over), what to smelt, and the raw materials to gather; and brewing: a
// potion, its strength and form, how many bottles: each step at the brewing stand and all it takes. The recipes are
// the game's (mc-recipes.js, generated); crafting.js is the screen.

/** Smelted in a furnace: item → what goes in (crafting recipes don't cover these). */
export const SMELT = {
  glass: 'sand', stone: 'cobblestone', smooth_stone: 'stone', brick: 'clay_ball', nether_brick: 'netherrack', charcoal: 'oak_log',
  terracotta: 'clay', smooth_sandstone: 'sandstone', smooth_red_sandstone: 'red_sandstone', smooth_quartz: 'quartz_block', smooth_basalt: 'basalt',
  cracked_stone_bricks: 'stone_bricks', deepslate: 'cobbled_deepslate', green_dye: 'cactus', lime_dye: 'sea_pickle', dried_kelp: 'kelp',
  popped_chorus_fruit: 'chorus_fruit', sponge: 'wet_sponge', iron_ingot: 'raw_iron', gold_ingot: 'raw_gold', copper_ingot: 'raw_copper',
  netherite_scrap: 'ancient_debris', cooked_beef: 'beef', cooked_porkchop: 'porkchop', cooked_chicken: 'chicken', cooked_mutton: 'mutton',
  cooked_rabbit: 'rabbit', cooked_cod: 'cod', cooked_salmon: 'salmon', baked_potato: 'potato',
};
/** Smelted things that are usually already at hand (ingots): smelted only when "from ores" is on. */
export const ORE_SMELTS = new Set(['iron_ingot', 'gold_ingot', 'copper_ingot', 'netherite_scrap']);
/** Gathered as they are (not broken down further, though they have a recipe): dyes, wool, and the like. */
export const GATHERED = /(_dye|_wool)$|^(wheat|dried_kelp|honey_bottle|slime_ball|string|leather|snowball|clay_ball|glowstone_dust|bone_meal|magma_cream|blaze_powder|amethyst_shard|resin_clump)$/;

/**
 * Everything it takes to make `wants` ([[item, count], …]). `recipes`: mc-recipes.js RECIPES. `opts`: { keep: items not
 * to break down, ores: smelt ingots from raw ore }. → { steps: [{ item, how: 'craft' | 'smelt', times, makes, leftover,
 * from: [[item, count per time]] }] (in the order to do them), raw: [[item, count]], smelts, fuel (coal) }.
 */
export function plan(wants, recipes, { keep = [], ores = false } = {}) {
  const keepSet = new Set(keep);
  /** How an item is made, or null (gathered): { how, count, from: [[item, n]] }. */
  const memo = new Map();
  function howMade(item) {
    if (memo.has(item)) return memo.get(item);
    let out = null;
    const r = recipes[item];
    if (!keepSet.has(item) && !GATHERED.test(item)) {
      const smelt = SMELT[item] && (ORE_SMELTS.has(item) ? ores : !r || SMELT_FIRST.has(item));
      if (smelt) out = { how: 'smelt', count: 1, from: [[SMELT[item], 1]] };
      else if (r) {
        const cells = r[1] ? r[1].flat().filter(Boolean) : r[2].filter(Boolean);
        const from = [...cells.reduce((m, x) => m.set(x, (m.get(x) ?? 0) + 1), new Map())];
        // (Not a storage block taken apart or put together the other way: iron from nuggets, nuggets from iron.)
        const backwards = from.some(([x]) => { const rx = recipes[x]; return rx && (rx[1] ? rx[1].flat() : rx[2]).includes(item); });
        if (!backwards) out = { how: 'craft', count: r[0], from };
        else if (SMELT[item] && ores) out = { how: 'smelt', count: 1, from: [[SMELT[item], 1]] };
      }
    }
    memo.set(item, out); return out;
  }
  // The order: an item before everything it's made from (depth first, cycles cut).
  const order = []; const state = new Map();
  (function visitAll() {
    const visit = (item) => {
      if (state.get(item) === 2) return; if (state.get(item) === 1) { memo.set(item, null); return; }
      state.set(item, 1);
      for (const [x] of howMade(item)?.from ?? []) visit(x);
      state.set(item, 2); order.push(item);
    };
    for (const [item] of wants) visit(item);
  })();
  order.reverse();
  const need = new Map(); for (const [item, n] of wants) need.set(item, (need.get(item) ?? 0) + Math.max(0, Math.round(n)));
  const steps = []; const raw = new Map(); let smelts = 0;
  for (const item of order) {
    const n = need.get(item) ?? 0; if (!n) continue;
    const h = howMade(item);
    if (!h) { raw.set(item, (raw.get(item) ?? 0) + n); continue; }
    const times = Math.ceil(n / h.count);
    steps.push({ item, how: h.how, times, makes: times * h.count, leftover: times * h.count - n, from: h.from });
    if (h.how === 'smelt') smelts += times;
    for (const [x, k] of h.from) need.set(x, (need.get(x) ?? 0) + k * times);
  }
  steps.reverse(); // (gather and make the parts first)
  return { steps, raw: [...raw].sort((a, b) => b[1] - a[1]), smelts, fuel: Math.ceil(smelts / 8) };
}
/** Smelted even though a crafting recipe makes them too (the recipe is the unusual way). */
const SMELT_FIRST = new Set(['glass', 'stone', 'charcoal', 'green_dye', 'lime_dye', 'dried_kelp', 'sponge']);

/** Stacks: 2 stacks + 5, for counts of 64 and over. */
export function stacks(n, size = 64) {
  if (n < size) return String(n);
  const s = Math.floor(n / size); const r = n % size;
  return `${n} (${s} stack${s === 1 ? '' : 's'}${r ? ` + ${r}` : ''})`;
}

// ---------- brewing ----------

/**
 * Potions: [id, name, ingredient into Awkward Potion (or [base potion, 'fermented_spider_eye'] for corrupted ones),
 * longer (redstone), stronger (glowstone), what it does].
 */
export const POTIONS = [
  ['swiftness', 'Swiftness', 'sugar', 1, 1, 'Faster'],
  ['strength', 'Strength', 'blaze_powder', 1, 1, 'More melee damage'],
  ['healing', 'Healing', 'glistering_melon_slice', 0, 1, 'Heals at once'],
  ['regeneration', 'Regeneration', 'ghast_tear', 1, 1, 'Heals over time'],
  ['fire_resistance', 'Fire Resistance', 'magma_cream', 1, 0, 'No fire or lava damage'],
  ['night_vision', 'Night Vision', 'golden_carrot', 1, 0, 'See in the dark'],
  ['water_breathing', 'Water Breathing', 'pufferfish', 1, 0, 'Breathe underwater'],
  ['leaping', 'Leaping', 'rabbit_foot', 1, 1, 'Jump higher'],
  ['slow_falling', 'Slow Falling', 'phantom_membrane', 1, 0, 'Fall slowly, no fall damage'],
  ['poison', 'Poison', 'spider_eye', 1, 1, 'Hurts over time (to throw)'],
  ['turtle_master', 'the Turtle Master', 'turtle_helmet', 1, 1, 'Much tougher but slow'],
  ['invisibility', 'Invisibility', ['night_vision', 'fermented_spider_eye'], 1, 0, 'Unseen (armor still shows)'],
  ['slowness', 'Slowness', ['swiftness', 'fermented_spider_eye'], 1, 1, 'Slower (to throw)'],
  ['harming', 'Harming', ['healing', 'fermented_spider_eye'], 0, 1, 'Damage at once (to throw)'],
  ['weakness', 'Weakness', 'fermented_spider_eye', 1, 0, 'Less melee damage; cures zombie villagers with a golden apple'],
  ['wind_charged', 'Wind Charging', 'breeze_rod', 0, 0, 'A burst of wind when you die'],
  ['weaving', 'Weaving', 'cobweb', 0, 0, 'Leaves cobwebs when you die'],
  ['oozing', 'Oozing', 'slime_block', 0, 0, 'Leaves slimes when you die'],
  ['infested', 'Infestation', 'stone', 0, 0, 'Silverfish when hurt'],
];

/**
 * Brewing `bottles` of a potion. `o`: { potion (id), boost: '' | 'long' | 'strong', form: 'drink' | 'splash' | 'lingering' }.
 * → { steps: [{ add, makes }], need: [[item, count]], batches, fuel (blaze powder) }. Each batch is 3 bottles.
 */
export function brew(potionId, bottles, { boost = '', form = 'drink' } = {}) {
  const P = POTIONS.find((p) => p[0] === potionId) ?? POTIONS[0];
  const batches = Math.max(1, Math.ceil(Math.max(1, bottles) / 3));
  const steps = []; const need = new Map(); const add = (item) => need.set(item, (need.get(item) ?? 0) + batches);
  const name = (p) => `Potion of ${p[1]}`;
  steps.push({ add: 'water bottles', makes: '3 Water Bottles (fill glass bottles at water)', item: 'glass_bottle', n: 3 });
  need.set('glass_bottle', batches * 3);
  if (P[0] === 'weakness') { steps.push({ add: 'fermented_spider_eye', makes: name(P) }); add('fermented_spider_eye'); }
  else {
    steps.push({ add: 'nether_wart', makes: 'Awkward Potion' }); add('nether_wart');
    if (Array.isArray(P[2])) {
      const base = POTIONS.find((p) => p[0] === P[2][0]);
      steps.push({ add: base[2], makes: name(base) }); add(base[2]);
      steps.push({ add: 'fermented_spider_eye', makes: name(P) }); add('fermented_spider_eye');
    } else { steps.push({ add: P[2], makes: name(P) }); add(P[2]); }
  }
  if (boost === 'long' && P[3]) { steps.push({ add: 'redstone', makes: `${name(P)} (longer)` }); add('redstone'); }
  if (boost === 'strong' && P[4]) { steps.push({ add: 'glowstone_dust', makes: `${name(P)} II` }); add('glowstone_dust'); }
  if (form === 'splash' || form === 'lingering') { steps.push({ add: 'gunpowder', makes: `Splash ${name(P)}` }); add('gunpowder'); }
  if (form === 'lingering') { steps.push({ add: 'dragon_breath', makes: `Lingering ${name(P)}` }); add('dragon_breath'); }
  const brews = (steps.length - 1) * batches;
  return { steps, need: [...need], batches, brews, fuel: Math.ceil(brews / 20) };
}
