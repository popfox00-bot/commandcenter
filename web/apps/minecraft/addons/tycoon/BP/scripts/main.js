// Tycoon (Minecraft Bedrock, Script API): mine the Money Block for cash (it grows straight back), spend it at the
// Upgrade Station (pickaxe speed, cash per break, lucky strikes, an auto miner, generator boost, a daily bonus,
// rebirths that multiply everything) and the Shop Terminal (Cash Generators that earn while you play, gear, $100 bills).
// The Tycoon Starter, used on the ground, builds the house that starts the game. Everyone's money is on the sidebar.
import { world, system, ItemStack, EquipmentSlot, DisplaySlotId } from '@minecraft/server';
import { ActionFormData } from '@minecraft/server-ui';
import { NS, MONEY_BLOCK, GOLDEN_BLOCK, UPGRADE, SHOP, GENERATOR, MINER, STARTER, BILL, BILL_VALUE, UPGRADES, PERKS, SHOP_ITEMS, tokensFor } from './data.js';
import { priceOf, perkPrice, breakPay, autoPerSecond, genPerSecond, generatorPrice, rebirthCost, dailyBonus, speedOf, passed, money, multiplier, perBreak, luckChance, luckPays, interest, xpPerBreak, headStart, keptLevels, idleEarnings } from './logic.js';
import './cc-guide.js'; // (its guide book on first getting one of its items, and /instructions)

const K = (s) => `${NS}:${s}`;
const say = (p, t) => { try { p.onScreenDisplay.setActionBar(t); } catch { /* gone */ } };
const sound = (p, s, pitch = 1) => { try { p.playSound(s, { pitch }); } catch { /* gone */ } };
const inv = (p) => { try { return p.getComponent('minecraft:inventory')?.container; } catch { return undefined; } };
const give = (p, it) => { const left = inv(p)?.addItem(it); if (left) p.dimension.spawnItem(left, p.location); };

// ---------- each player's game ----------
const fresh = () => ({ money: 0, total: 0, levels: {}, rebirths: 0, day: -1, perks: {}, tokens: 0 });
export const stateOf = (p) => { try { return { ...fresh(), ...JSON.parse(p.getDynamicProperty(K('state')) ?? '{}') }; } catch { return fresh(); } };
export function save(p, s) { try { p.setDynamicProperty(K('state'), JSON.stringify(s)); } catch { /* full */ } board(p, s); }
/** Money earned: milestones announced (and rewarded) as they're passed. */
export function earn(p, amount, s = stateOf(p)) {
  const was = s.total; s.money += amount; s.total += amount;
  for (const m of passed(was, s.total)) { try { p.onScreenDisplay.setTitle(`§a${money(m)}`, { subtitle: '§7earned in all!', fadeInDuration: 5, stayDuration: 40, fadeOutDuration: 10 }); } catch { /* gone */ } sound(p, 'random.levelup'); give(p, new ItemStack('minecraft:experience_bottle', Math.min(64, 2 * String(m).length))); }
  save(p, s); return s;
}
const spend = (p, s, cost) => { if (s.money < cost) { say(p, `§cYou need ${money(cost)} (you have ${money(s.money)})`); sound(p, 'note.bass', 0.6); return false; } s.money -= cost; return true; };
// The sidebar: everyone's money.
function board(p, s) {
  try {
    const sb = world.scoreboard; const o = sb.getObjective(K('money')) ?? sb.addObjective(K('money'), '§a$ Tycoon');
    if (!sb.getObjectiveAtDisplaySlot(DisplaySlotId.Sidebar)) sb.setObjectiveAtDisplaySlot(DisplaySlotId.Sidebar, { objective: o });
    o.setScore(p, Math.min(2000000000, Math.floor(s.money)));
  } catch { /* no scoreboard */ }
}

// ---------- the Money Block: cash, and it grows straight back ----------
const streaks = new Map(); // player id → { n, tick } (quick breaks in a row, for Combo Streak)
world.afterEvents.playerBreakBlock.subscribe(({ player: p, block, brokenBlockPermutation }) => {
  const t = brokenBlockPermutation?.type?.id;
  if (t === MONEY_BLOCK || t === GOLDEN_BLOCK) {
    const s = stateOf(p); const now = system.currentTick; const st = streaks.get(p.id); const n = st && now - st.tick <= 40 ? st.n + 1 : 0; streaks.set(p.id, { n, tick: now });
    const r = breakPay(s.levels, s.rebirths, undefined, { pk: s.perks, streak: n, golden: t === GOLDEN_BLOCK }); earn(p, r.amount, s);
    const tags = [t === GOLDEN_BLOCK ? '§6§lGOLDEN! ' : '', r.lucky ? '§6§lLUCKY! ' : '', r.twice ? '§b×2 ' : ''].join('');
    say(p, `${tags}§a+${money(r.amount)}§r §7· ${money(s.money)}${n >= 3 && (s.levels.combo ?? 0) ? ` · §dstreak ${n}` : ''}`); sound(p, r.lucky || t === GOLDEN_BLOCK ? 'random.levelup' : 'random.orb', r.lucky ? 1.2 : 1.6);
    if (r.gem) { give(p, new ItemStack(Math.random() < 0.5 ? 'minecraft:diamond' : 'minecraft:emerald')); say(p, '§bA gem in the money!'); }
    if (xpPerBreak(s.levels)) { try { p.addExperience(xpPerBreak(s.levels)); } catch { /* left */ } }
    const at = { x: block.location.x, y: block.location.y, z: block.location.z }; const dim = block.dimension; const next = r.turnsGolden ? GOLDEN_BLOCK : MONEY_BLOCK;
    system.run(() => { try { const b = dim.getBlock(at); if (b && b.typeId === 'minecraft:air') b.setType(next); dim.spawnParticle(next === GOLDEN_BLOCK ? 'minecraft:totem_particle' : 'minecraft:villager_happy', { x: at.x + 0.5, y: at.y + 1.1, z: at.z + 0.5 }); } catch { /* unloaded */ } });
    if (r.turnsGolden) say(p, '§6The Money Block turned golden: its next break pays fifty times over!');
  }
  if (t === GENERATOR) { const all = gens(); delete all[keyOf(block.dimension, block.location)]; setGens(all); }
});

// ---------- Cash Generators: placed, they earn their owner money every second (with the Auto Miner) ----------
const keyOf = (dim, l) => `${dim.id}:${l.x},${l.y},${l.z}`;
const gens = () => { try { return JSON.parse(world.getDynamicProperty(K('gens')) ?? '{}'); } catch { return {}; } };
const setGens = (v) => { try { world.setDynamicProperty(K('gens'), JSON.stringify(v)); } catch { /* full */ } };
export const gensOwned = (name) => Object.values(gens()).filter((o) => o === name).length;
world.afterEvents.playerPlaceBlock.subscribe(({ player: p, block }) => {
  if (block?.typeId !== GENERATOR) return;
  const all = gens(); all[keyOf(block.dimension, block.location)] = p.name; setGens(all);
  say(p, `§aCash Generator placed (${gensOwned(p.name)} working for you)`);
});
export const perSecondOf = (p, s = stateOf(p)) => autoPerSecond(s.levels, s.rebirths, s.perks) + genPerSecond(gensOwned(p.name), s.levels, s.rebirths, s.perks);
let ticks = 0;
system.runInterval(() => {
  ticks++;
  for (const p of world.getAllPlayers()) {
    const s = stateOf(p); const income = perSecondOf(p, s); s.seen = Date.now();
    if (ticks % 60 === 0 && interest(s.money, s.levels) > 0) { const i = interest(s.money, s.levels); s.money += i; s.total += i; say(p, `§2Interest: +${money(i)}`); }
    if (income > 0) earn(p, income, s); else save(p, s);
    // (The Money Miner's speed: Efficiency on it, Haste beyond.)
    const sp = speedOf(s.levels.speed ?? 0); let held; try { held = p.getComponent('minecraft:equippable')?.getEquipment(EquipmentSlot.Mainhand); } catch { held = undefined; }
    if (held?.typeId === MINER && sp.haste >= 0) { try { p.addEffect('haste', 40, { amplifier: sp.haste, showParticles: false }); } catch { /* left */ } }
  }
}, 20);
/** Efficiency on every Money Miner a player carries, to match their speed upgrade. */
export function tunePickaxes(p, level) {
  const c = inv(p); const eff = speedOf(level).efficiency; if (!c || !eff) return 0; let n = 0;
  for (let i = 0; i < c.size; i++) {
    const it = c.getItem(i); if (it?.typeId !== MINER) continue;
    try { const en = it.getComponent('minecraft:enchantable'); en.removeAllEnchantments?.(); en.addEnchantment({ type: { id: 'efficiency' }, level: eff }); } catch { /* not enchantable */ }
    it.setLore([`§7Speed level ${level}`, '§8Upgrade it at an Upgrade Station']); c.setItem(i, it); n++;
  }
  return n;
}

// ---------- the Upgrade Station ----------
function upgradeMenu(p) {
  const s = stateOf(p); const day = world.getDay(); const daily = s.day !== day;
  const f = new ActionFormData().title('Upgrade Station').body([
    `§lMoney: §a${money(s.money)}§r · earned in all: ${money(s.total)}`,
    `Per break: ${money(perBreak(s.levels, s.rebirths, s.perks))} · lucky: ${Math.round(luckChance(s.levels, s.perks) * 100)}% (×${luckPays(s.perks)}) · per second: ${money(perSecondOf(p, s))}`,
    `Rebirths: ${s.rebirths} (×${multiplier(s.rebirths, s.perks)} everything) · Rebirth Tokens: ${s.tokens ?? 0} · Cash Generators: ${gensOwned(p.name)}`,
  ].join('\n'));
  const acts = [];
  for (const [key, name, what, max] of UPGRADES) {
    const lv = s.levels[key] ?? 0; const price = priceOf(key, lv);
    f.button(`${name} ${lv}/${max}\n§8${price == null ? 'Maxed out' : `${money(price)} · ${what}`}`); acts.push(() => buyUpgrade(p, key));
  }
  f.button(`§dRebirth Shop (${s.tokens ?? 0} token${s.tokens === 1 ? '' : 's'})\n§8Perks kept through every rebirth`); acts.push(() => rebirthShop(p));
  f.button(daily ? `§6Daily bonus: ${money(dailyBonus(s.rebirths))}` : '§8Daily bonus: come back tomorrow'); acts.push(() => claimDaily(p));
  f.button(`§5Rebirth (${money(rebirthCost(s.rebirths, s.perks))})\n§8Start again with ×${multiplier(s.rebirths + 1, s.perks)} everything and ${tokensFor(s.rebirths + 1)} token${s.rebirths ? 's' : ''}`); acts.push(() => confirmRebirth(p));
  f.show(p).then((r) => { if (!r.canceled && r.selection != null) acts[r.selection](); }).catch(() => {});
}
export function buyUpgrade(p, key) {
  const s = stateOf(p); const lv = s.levels[key] ?? 0; const price = priceOf(key, lv);
  if (price == null) { say(p, '§7That\'s maxed out'); return false; }
  if (!spend(p, s, price)) return false;
  s.levels[key] = lv + 1; save(p, s); sound(p, 'random.anvil_use', 1.4); say(p, `§a${UPGRADES.find((u) => u[0] === key)[1]} → level ${lv + 1}`);
  if (key === 'speed') tunePickaxes(p, lv + 1);
  return true;
}
export function claimDaily(p) {
  const s = stateOf(p); const day = world.getDay(); if (s.day === day) { say(p, '§7Once a Minecraft day: come back tomorrow'); return false; }
  s.day = day; const amt = dailyBonus(s.rebirths); earn(p, amt, s); say(p, `§6Daily bonus: +${money(amt)}`); return true;
}
function confirmRebirth(p) {
  const s = stateOf(p); const cost = rebirthCost(s.rebirths, s.perks);
  new ActionFormData().title('Rebirth?').body(`Costs ${money(cost)}. Your money and upgrades start again (Head Start and Keep Upgrades perks apply), but everything you earn is multiplied ×${multiplier(s.rebirths + 1, s.perks)} from now on, and you get ${tokensFor(s.rebirths + 1)} Rebirth Token${s.rebirths ? 's' : ''} for the Rebirth Shop. Generators and perks stay.`).button('§5Rebirth').button('Not yet').show(p).then((r) => { if (!r.canceled && r.selection === 0) rebirth(p); }).catch(() => {});
}
export function rebirth(p) {
  const s = stateOf(p); const cost = rebirthCost(s.rebirths, s.perks); if (s.money < cost) { say(p, `§cRebirth needs ${money(cost)}`); return false; }
  const rb = s.rebirths + 1; const levels = keptLevels(s.levels, s.perks);
  const next = { ...fresh(), total: s.total, rebirths: rb, day: s.day, perks: s.perks, tokens: (s.tokens ?? 0) + tokensFor(rb), money: headStart(s.perks), levels, started: s.started }; save(p, next); tunePickaxes(p, levels.speed ?? 0);
  try { p.onScreenDisplay.setTitle('§5Reborn', { subtitle: `§7×${multiplier(next.rebirths)} everything`, fadeInDuration: 5, stayDuration: 40, fadeOutDuration: 10 }); } catch { /* gone */ }
  sound(p, 'random.totem'); return true;
}

// ---------- the Rebirth Shop: perks for Rebirth Tokens, kept through every rebirth ----------
function rebirthShop(p) {
  const s = stateOf(p); const f = new ActionFormData().title('Rebirth Shop').body(`§dRebirth Tokens: ${s.tokens ?? 0}§r\nEach rebirth gives tokens (the first 1, the second 2…). Perks stay through every rebirth.`);
  for (const [key, name, what, max] of PERKS) { const lv = s.perks[key] ?? 0; const price = perkPrice(key, lv); f.button(`${name} ${lv}/${max}\n§8${price == null ? 'Maxed out' : `${price} token${price === 1 ? '' : 's'} · ${what}`}`); }
  f.show(p).then((r) => { if (!r.canceled && r.selection != null) { buyPerk(p, PERKS[r.selection][0]); system.run(() => rebirthShop(p)); } }).catch(() => {});
}
export function buyPerk(p, key) {
  const s = stateOf(p); const lv = s.perks[key] ?? 0; const price = perkPrice(key, lv);
  if (price == null) { say(p, '§7That perk is maxed out'); return false; }
  if ((s.tokens ?? 0) < price) { say(p, `§cThat takes ${price} Rebirth Token${price === 1 ? '' : 's'} (you have ${s.tokens ?? 0})`); sound(p, 'note.bass', 0.6); return false; }
  s.tokens -= price; s.perks = { ...s.perks, [key]: lv + 1 }; save(p, s); sound(p, 'random.anvil_use', 1.6); say(p, `§d${PERKS.find((x) => x[0] === key)[1]} → level ${lv + 1}`); return true;
}

// ---------- the Shop Terminal ----------
function shopMenu(p) {
  const s = stateOf(p); const owned = gensOwned(p.name);
  const f = new ActionFormData().title('Shop Terminal').body(`§lMoney: §a${money(s.money)}`);
  const acts = [];
  for (const [name, item, price, n] of SHOP_ITEMS) { const cost = item === GENERATOR ? generatorPrice(owned, s.perks) : price; f.button(`${name}\n§8${money(cost)}`); acts.push(() => buy(p, item, cost, n, name)); }
  f.button(`§2Withdraw a $${BILL_VALUE} bill`); acts.push(() => { const st = stateOf(p); if (spend(p, st, BILL_VALUE)) { save(p, st); give(p, new ItemStack(BILL)); say(p, '§7A bill: use it to put it back, or give it away'); } });
  f.show(p).then((r) => { if (!r.canceled && r.selection != null) acts[r.selection](); }).catch(() => {});
}
export function buy(p, item, cost, n, name) {
  const s = stateOf(p); if (!spend(p, s, cost)) return false; save(p, s);
  const it = new ItemStack(item, n); if (item === MINER) { give(p, it); tunePickaxes(p, s.levels.speed ?? 0); } else give(p, it);
  say(p, `§aBought: ${name} (${money(s.money)} left)`); sound(p, 'random.orb'); return true;
}

// ---------- blocks and items used ----------
world.beforeEvents.playerInteractWithBlock.subscribe((ev) => {
  const t = ev.block?.typeId; const p = ev.player; if (!ev.isFirstEvent) return;
  if (t === UPGRADE || t === SHOP) { ev.cancel = true; system.run(() => (t === UPGRADE ? upgradeMenu(p) : shopMenu(p))); return; }
  if (ev.itemStack?.typeId === STARTER) {
    ev.cancel = true; const at = { x: ev.block.location.x, y: ev.block.location.y + 1, z: ev.block.location.z };
    system.run(() => startHouse(p, ev.block.dimension, at));
  }
});
/** The Tycoon Starter: the house that starts the game, centred where it's used; a Money Miner to begin with. */
export function startHouse(p, dim, at) {
  try { world.structureManager.place(`${NS}:starter_house`, dim, { x: at.x - 7, y: at.y - 1, z: at.z - 7 }); } catch { say(p, '§cCouldn\'t build here'); return false; }
  const s = stateOf(p); s.house = { x: at.x, y: at.y, z: at.z, dim: dim.id }; if (!s.started) { s.started = true; give(p, new ItemStack(MINER)); } save(p, s); tellHouse(p);
  let creative = false; try { creative = String(p.getGameMode()).toLowerCase() === 'creative'; } catch { /* no */ }
  if (!creative) { try { const eq = p.getComponent('minecraft:equippable'); const it = eq.getEquipment(EquipmentSlot.Mainhand); if (it?.typeId === STARTER) { if (it.amount > 1) { it.amount -= 1; eq.setEquipment(EquipmentSlot.Mainhand, it); } else eq.setEquipment(EquipmentSlot.Mainhand, undefined); } } catch { /* left */ } }
  try { p.onScreenDisplay.setTitle('§aTycoon', { subtitle: '§7Mine the Money Block · upgrade · get rich', fadeInDuration: 5, stayDuration: 50, fadeOutDuration: 10 }); } catch { /* gone */ }
  sound(p, 'random.levelup'); board(p, stateOf(p)); return true;
}
world.afterEvents.itemUse.subscribe(({ source: p, itemStack: it }) => {
  if (it?.typeId !== BILL || p?.typeId !== 'minecraft:player') return;
  // (Every bill in the stack goes back in.)
  try { const eq = p.getComponent('minecraft:equippable'); const h = eq.getEquipment(EquipmentSlot.Mainhand); const n = h?.typeId === BILL ? h.amount : 1; eq.setEquipment(EquipmentSlot.Mainhand, undefined); earn(p, n * BILL_VALUE); say(p, `§a+${money(n * BILL_VALUE)} deposited`); sound(p, 'random.orb'); } catch { /* left */ }
});
// Back in the world: what Idle Earnings made while you were away.
// (For the Minimap pack, if it's there: each player's Tycoon house.)
export function tellHouse(p) { const h = stateOf(p).house; if (!h) return; try { system.sendScriptEvent('cc:place', JSON.stringify({ id: `tycoon:${p.name}`, source: 'Tycoon', type: 'tycoon', name: `${p.name}'s Tycoon house`, ...h })); } catch { /* none */ } }
system.afterEvents.scriptEventReceive.subscribe(({ id }) => { if (id === 'cc:places_request') for (const p of world.getAllPlayers()) tellHouse(p); });
world.afterEvents.playerSpawn.subscribe(({ player: p, initialSpawn }) => {
  const s = stateOf(p); board(p, s);
  if (!initialSpawn || !s.seen || !(s.perks?.idle)) return;
  const away = Math.max(0, (Date.now() - s.seen) / 1000); const got = idleEarnings(away, perSecondOf(p, s), s.perks);
  if (got > 0) { earn(p, got, s); try { p.sendMessage(`§a[Tycoon] While you were away (${Math.round(away / 60)} min) you earned ${money(got)}.`); } catch { /* gone */ } }
});
