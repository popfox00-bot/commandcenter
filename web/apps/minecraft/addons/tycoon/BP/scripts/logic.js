// Tycoon's sums: plain values in and out, so they're tested in Node.
import { UPGRADES, REBIRTH_BASE, GEN_RATE, DAILY_BASE, MILESTONES } from './data.js';

export const upgrade = (key) => UPGRADES.find((u) => u[0] === key);
/** The next level's price (null at the top). */
export function priceOf(key, level) { const [, , , max, base, growth] = upgrade(key); return level >= max ? null : Math.floor(base * growth ** level); }
/** Rebirths multiply everything: ×2 after one, ×3 after two… */
export const multiplier = (rebirths) => 1 + rebirths;
export const perBreak = (lv, rebirths) => (1 + (lv.value ?? 0)) * multiplier(rebirths);
export const luckChance = (lv) => Math.min(0.4, 0.02 * (lv.luck ?? 0));
/** A break's pay: ten times over on a lucky strike. → { amount, lucky } */
export function breakPay(lv, rebirths, roll = Math.random()) { const lucky = roll < luckChance(lv); return { amount: perBreak(lv, rebirths) * (lucky ? 10 : 1), lucky }; }
export const autoPerSecond = (lv, rebirths) => (lv.auto ?? 0) * perBreak(lv, rebirths);
export const genPerSecond = (count, lv, rebirths) => count * GEN_RATE * (1 + 0.5 * (lv.gen ?? 0)) * multiplier(rebirths);
export const generatorPrice = (owned) => Math.floor(250 * 1.5 ** owned);
export const rebirthCost = (rebirths) => REBIRTH_BASE * 2 ** rebirths;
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
