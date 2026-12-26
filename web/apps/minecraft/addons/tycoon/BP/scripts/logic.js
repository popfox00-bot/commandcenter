// Tycoon's sums: plain values in and out, so they're tested in Node.
import { FLOOR_BONUS, FLOOR_PRICES, ORES, DROPPERS, UPGRADES, PERKS, REBIRTH_BASE, GEN_RATE, DAILY_BASE, MILESTONES, GOLDEN_PAY } from './data.js';

export const upgrade = (key) => UPGRADES.find((u) => u[0] === key);
export const perk = (key) => PERKS.find((u) => u[0] === key);
/** The next level's price (null at the top). */
export function priceOf(key, level) { const [, , , max, base, growth] = upgrade(key); return level >= max ? null : Math.floor(base * growth ** level); }
/** A perk's next level, in Rebirth Tokens (null at the top). */
export function perkPrice(key, level) { const [, , , max, base, growth] = perk(key); return level >= max ? null : Math.ceil(base * growth ** level); }
/** Rebirths multiply everything (×2 after one, ×3 after two…), and Golden Hands adds 25% a level on top. */
/** All income's multiplier: rebirths, the Income perk, and the house's floors (kept in the perks, as they outlast rebirths). */
export const multiplier = (rebirths, pk = {}) => (1 + rebirths) * (1 + 0.25 * (pk.income ?? 0)) * (1 + FLOOR_BONUS * (pk.floors ?? 0));
export const perBreak = (lv, rebirths, pk = {}) => (1 + (lv.value ?? 0)) * multiplier(rebirths, pk);
export const luckChance = (lv, pk = {}) => Math.min(0.6, 0.02 * (lv.luck ?? 0) + 0.05 * (pk.lucky ?? 0));
export const luckPays = (pk = {}) => 10 + 5 * (pk.jackpot ?? 0);
/** The streak bonus: +5% a quick break, up to 10 breaks a Combo level. */
export const comboBonus = (lv, streak) => 1 + 0.05 * Math.min(streak, 10 * (lv.combo ?? 0));
/**
 * A break's pay. rolls: [lucky, double, golden, gems] (0 ≤ r < 1); golden: the block was golden. → { amount, lucky,
 * twice, turnsGolden, gem }
 */
export function breakPay(lv, rebirths, rolls = [Math.random(), Math.random(), Math.random(), Math.random()], { pk = {}, streak = 0, golden = false } = {}) {
  const [r1, r2 = 1, r3 = 1, r4 = 1] = Array.isArray(rolls) ? rolls : [rolls];
  const lucky = r1 < luckChance(lv, pk); const twice = r2 < 0.03 * (lv.double ?? 0);
  let amount = perBreak(lv, rebirths, pk) * comboBonus(lv, streak) * (lucky ? luckPays(pk) : 1) * (twice ? 2 : 1) * (golden ? GOLDEN_PAY : 1);
  amount = Math.round(amount * 100) / 100;
  return { amount, lucky, twice, turnsGolden: !golden && r3 < 0.005 * (lv.golden ?? 0), gem: r4 < 0.01 * (lv.gems ?? 0) };
}
export const autoPerSecond = (lv, rebirths, pk = {}) => (lv.auto ?? 0) * perBreak(lv, rebirths, pk) * 2 ** (pk.autoplus ?? 0);
export const genPerSecond = (count, lv, rebirths, pk = {}) => count * GEN_RATE * (1 + 0.5 * (lv.gen ?? 0)) * multiplier(rebirths, pk);
export const generatorPrice = (owned, pk = {}) => Math.floor(250 * 1.5 ** owned * (1 - 0.1 * (pk.cheapgen ?? 0)));
export const rebirthCost = (rebirths, pk = {}) => Math.floor(REBIRTH_BASE * 2 ** rebirths * (1 - 0.1 * (pk.cheaprebirth ?? 0)));
/** Interest a minute: 0.1% a level of your money, up to $50K. */
export const interest = (money, lv) => Math.min(50000, Math.floor(money * 0.001 * (lv.interest ?? 0)));
/** Experience points a break. */
export const xpPerBreak = (lv) => (lv.xp ?? 0);
/** Money to start a rebirth with (Head Start). */
export const headStart = (pk = {}) => ((pk.start ?? 0) ? 1000 * 10 ** ((pk.start ?? 0) - 1) : 0);
/** Upgrades kept through a rebirth (Keep Upgrades). */
export const keptLevels = (lv, pk = {}) => Object.fromEntries(Object.entries(lv).map(([k, v]) => [k, Math.min(v, pk.keep ?? 0)]).filter(([, v]) => v > 0));
/** Earnings while away (Idle Earnings): 10% a level of the per-second income, up to 8 hours. */
export const idleEarnings = (seconds, perSecond, pk = {}) => Math.floor(Math.min(seconds, 8 * 3600) * perSecond * 0.1 * (pk.idle ?? 0));
export const dailyBonus = (rebirths) => DAILY_BASE * multiplier(rebirths);
/** The Money Miner's Efficiency (to V), and Haste beyond (amplifier, or -1 for none). */
export const speedOf = (level) => ({ efficiency: Math.min(5, level), haste: level > 5 ? Math.min(4, level - 6) : -1 });
/** Milestones newly passed going from `was` to `now` in all. */
export const passed = (was, now) => MILESTONES.filter((m) => was < m && now >= m);
/** Money as it's shown: $999, $1.2K, $3.4M, $5.6B, $7.8T. */
export function money(n) {
  const v = Math.floor(n); if (Math.abs(v) < 1000) return `$${v}`;
  for (const [d, s] of [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']]) if (Math.abs(v) >= d) return `$${(v / d).toFixed(v / d < 100 ? 1 : 0).replace(/\.0$/, '')}${s}`;
  return `$${v}`;
}

// ---------- 1.2.0 ----------
/** The price of the next floor (floors: how many the house has beyond the first), or null at the most. */
export const floorPrice = (floors) => FLOOR_PRICES[floors] ?? null;
export const ore = (item) => ORES.find((o) => o[0] === item);
export const dropper = (block) => DROPPERS.find((d) => d[0] === block);
/** An ore's worth when collected. */
export const oreWorth = (item, rebirths, pk = {}) => Math.round((ore(item)?.[2] ?? 0) * multiplier(rebirths, pk));
export const STEP = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] };
