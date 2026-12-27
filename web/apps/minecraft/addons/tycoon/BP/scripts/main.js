// Tycoon (Minecraft Bedrock, Script API): mine the Money Block for cash (it grows straight back), spend it at the
// Upgrade Station (pickaxe speed, cash per break, lucky strikes, an auto miner, generator boost, a daily bonus,
// rebirths that multiply everything) and the Shop Terminal (Cash Generators that earn while you play, gear, $100 bills).
// The Tycoon Starter, used on the ground, builds the house that starts the game. Everyone's money is on the sidebar.
import { UI, iconOf } from './cc-guide.js'; // (the shared menu style)
import { world, system, ItemStack, EquipmentSlot, DisplaySlotId, BlockPermutation, BlockVolume, CommandPermissionLevel, CustomCommandStatus } from '@minecraft/server';
import { ActionFormData } from '@minecraft/server-ui';
import { NS, MONEY_BLOCK, GOLDEN_BLOCK, UPGRADE, SHOP, GENERATOR, MINER, STARTER, BILL, BILL_VALUE, UPGRADES, PERKS, SHOP_ITEMS, tokensFor, CONVEYOR, UPGRADER, COLLECTOR, ORES, DROPPERS, LINE_ITEMS, FLOOR_HEIGHT, ORE_CAP, ELEVATOR, ELEVATOR_REACH, POCKET, EXIT } from './data.js';
import { priceOf, perkPrice, breakPay, autoPerSecond, genPerSecond, generatorPrice, rebirthCost, dailyBonus, speedOf, passed, money, multiplier, perBreak, luckChance, luckPays, interest, xpPerBreak, headStart, keptLevels, idleEarnings, floorPrice, ore, dropper, oreWorth, STEP } from './logic.js';
import './cc-guide.js'; // (its guide book on first getting one of its items, and /instructions)

const K = (s) => `${NS}:${s}`;
// (Menu icons: each upgrade and perk something that says what it does; Tycoon's own blocks by their faces.)
const UP_ICON = { speed: 'items/diamond_pickaxe', value: 'items/gold_ingot', luck: 'items/emerald', auto: 'items/redstone_dust', gen: 'blocks/cash_generator', combo: 'items/blaze_powder', double: 'items/gold_nugget', golden: 'blocks/golden_money_block', gems: 'items/diamond', xp: 'items/experience_bottle', interest: 'items/clock_item',
  income: 'items/gold_ingot', start: 'items/hundred_dollar_bill', keep: 'items/book_writable', lucky: 'items/emerald', jackpot: 'blocks/golden_money_block', cheapgen: 'blocks/cash_generator', cheaprebirth: 'items/nether_star', idle: 'items/clock_item', autoplus: 'items/redstone_dust' };
const upIcon = (k) => `textures/${UP_ICON[k] ?? 'items/gold_nugget'}`;
const BLOCK_ICON = { 'tycoon:cash_generator': 'blocks/cash_generator', 'tycoon:conveyor': 'blocks/conveyor_top', 'tycoon:ore_upgrader': 'blocks/upgrader_top', 'tycoon:cash_collector': 'blocks/collector_top', 'tycoon:elevator': 'blocks/elevator_top', 'tycoon:iron_dropper': 'blocks/iron_dropper_front', 'tycoon:gold_dropper': 'blocks/gold_dropper_front', 'tycoon:diamond_dropper': 'blocks/diamond_dropper_front' };
const shopIcon = (item) => (BLOCK_ICON[item] ? `textures/${BLOCK_ICON[item]}` : iconOf(item));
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
    const s = stateOf(p); s.seen = Date.now(); if (!inPocket(p)) { save(p, s); continue; } const income = perSecondOf(p, s);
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
  const f = new ActionFormData().title(`${UI.tiles}Upgrade Station`).body([
    `§lMoney: §a${money(s.money)}§r · earned in all: ${money(s.total)}`,
    `Per break: ${money(perBreak(s.levels, s.rebirths, s.perks))} · lucky: ${Math.round(luckChance(s.levels, s.perks) * 100)}% (×${luckPays(s.perks)}) · per second: ${money(perSecondOf(p, s))}`,
    `Rebirths: ${s.rebirths} (×${multiplier(s.rebirths, s.perks)} everything) · Rebirth Tokens: ${s.tokens ?? 0} · Cash Generators: ${gensOwned(p.name)}`,
  ].join('\n'));
  const acts = [];
  for (const [key, name, what, max] of UPGRADES) {
    const lv = s.levels[key] ?? 0; const price = priceOf(key, lv);
    f.button(`${name}\n§8${lv}/${max} · ${price == null ? 'max' : money(price)}`, upIcon(key)); acts.push(() => buyUpgrade(p, key));
  }
  f.button(`§dRebirth Shop\n§8${s.tokens ?? 0} token${s.tokens === 1 ? '' : 's'}`, 'textures/items/nether_star'); acts.push(() => rebirthShop(p));
  f.button(daily ? `§6Daily bonus\n§8${money(dailyBonus(s.rebirths))}` : '§8Daily bonus\n§8tomorrow', 'textures/items/clock_item'); acts.push(() => claimDaily(p));
  f.button(`§5Rebirth\n§8${money(rebirthCost(s.rebirths, s.perks))} · ×${multiplier(s.rebirths + 1, s.perks)}`, 'textures/items/totem'); acts.push(() => confirmRebirth(p));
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
  const next = { ...fresh(), total: s.total, rebirths: rb, day: s.day, perks: s.perks, tokens: (s.tokens ?? 0) + tokensFor(rb), money: headStart(s.perks), levels, started: s.started, house: s.house, back: s.back }; save(p, next); // (the house and the way home outlast a rebirth) tunePickaxes(p, levels.speed ?? 0);
  try { p.onScreenDisplay.setTitle('§5Reborn', { subtitle: `§7×${multiplier(next.rebirths)} everything`, fadeInDuration: 5, stayDuration: 40, fadeOutDuration: 10 }); } catch { /* gone */ }
  sound(p, 'random.totem'); return true;
}

// ---------- the Rebirth Shop: perks for Rebirth Tokens, kept through every rebirth ----------
function rebirthShop(p) {
  const s = stateOf(p); const f = new ActionFormData().title(`${UI.tiles}Rebirth Shop`).body(`§dRebirth Tokens: ${s.tokens ?? 0}§r\nEach rebirth gives tokens (the first 1, the second 2…). Perks stay through every rebirth.`);
  for (const [key, name, what, max] of PERKS) { const lv = s.perks[key] ?? 0; const price = perkPrice(key, lv); f.button(`${name}\n§8${lv}/${max} · ${price == null ? 'max' : `${price} token${price === 1 ? '' : 's'}`}`, upIcon(key)); }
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
  const f = new ActionFormData().title(`${UI.cards}Shop Terminal`).body(`§lMoney: §a${money(s.money)}`);
  const acts = [];
  const fl = s.perks?.floors ?? 0; const fp = floorPrice(fl);
  f.button(fp == null ? '§8Every floor built\n§8the house is complete' : `§6Build floor ${fl + 2}\n§8${money(fp)} · +25% income`, 'textures/blocks/upgrade_station'); acts.push(() => buyFloor(p));
  for (const [block, name, , price] of DROPPERS) { f.button(`${name}\n§8${money(price)}`, shopIcon(block)); acts.push(() => buy(p, block, price, 1, name)); }
  for (const [name, item, price, n] of LINE_ITEMS) { f.button(`${name}\n§8${money(price)}`, shopIcon(item)); acts.push(() => buy(p, item, price, n, name)); }
  const ores = oresHeld(p); if (ores.worth > 0) { f.button(`§2Sell your ores\n§8${money(ores.worth)}`, 'textures/items/gold_ore_chunk'); acts.push(() => sellOres(p)); }
  for (const [name, item, price, n] of SHOP_ITEMS) { const cost = item === GENERATOR ? generatorPrice(owned, s.perks) : price; f.button(`${name}\n§8${money(cost)}`, shopIcon(item)); acts.push(() => buy(p, item, cost, n, name)); }
  f.button(`§2Withdraw a bill\n§8$${BILL_VALUE}`, 'textures/items/hundred_dollar_bill'); acts.push(() => { const st = stateOf(p); if (spend(p, st, BILL_VALUE)) { save(p, st); give(p, new ItemStack(BILL)); say(p, '§7A bill: use it to put it back, or give it away'); } });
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
  if (ev.itemStack?.typeId === STARTER) { ev.cancel = true; system.run(() => enterTycoon(p)); return; }
  if (t === EXIT) { ev.cancel = true; system.run(() => leaveTycoon(p)); }
});
/** The house that starts the game (on your pocket-world plot), centred at `at`; a Money Miner to begin with. */
export function startHouse(p, dim, at) {
  try { world.structureManager.place(`${NS}:starter_house`, dim, { x: at.x - 7, y: at.y - 1, z: at.z - 7 }); } catch { say(p, '§cCouldn\'t build here'); return false; }
  const s = stateOf(p); s.house = { x: at.x, y: at.y, z: at.z, dim: dim.id }; if (!s.started) { s.started = true; give(p, new ItemStack(MINER)); } save(p, s); tellHouse(p);
  // (1.4.0: the Starter is a way in to the pocket world, kept, not used up.)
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

// ---------- 1.2.0: floors on the house ----------
/** A floor on top of the house (the next of four): an elevator up to it from the one below, an Iron Dropper's line ready. */
export function buyFloor(p) {
  const s = stateOf(p); const h = s.house; if (!h) { say(p, '§cBuild your house first (the Tycoon Starter)'); return false; }
  const fl = s.perks?.floors ?? 0; const price = floorPrice(fl); if (price == null) { say(p, '§7The house has every floor'); return false; }
  if (!spend(p, s, price)) return false;
  if (!placeFloor(p, h, fl)) { s.money += price; save(p, s); say(p, '§cCouldn\'t build here (is it loaded?)'); return false; }
  s.perks = { ...s.perks, floors: fl + 1 }; save(p, s);
  sound(p, 'random.levelup'); say(p, `§6Floor ${fl + 2} built! §7All income ×${multiplier(s.rebirths, s.perks)} · take the elevator in the corner (jump on it)`); tellHouse(p); return true;
}

/** A floor (fl: how many the house has beyond the first) on top of a house: its elevator below, its ore line the player's. → placed? */
export function placeFloor(p, h, fl) {
  const dim = world.getDimension(h.dim); const o = { x: h.x - 7, y: h.y - 1 + FLOOR_HEIGHT * (fl + 1), z: h.z - 7 };
  try { world.structureManager.place(`${NS}:floor`, dim, o); } catch { return false; }
  // (An elevator in the floor below, at its corner, under the new floor's: jump on it to go up, sneak to go down.)
  try { dim.getBlock({ x: o.x + 1, y: o.y - FLOOR_HEIGHT, z: o.z + 1 })?.setType(ELEVATOR); } catch { /* unloaded */ }
  // (Its ready line: an Iron Dropper, conveyors, a Cash Collector, all the player's.)
  const all = lineParts(); all[keyOf(dim, { x: o.x + 3, y: o.y + 1, z: o.z + 11 })] = { owner: p.name, block: DROPPERS[0][0] }; all[keyOf(dim, { x: o.x + 11, y: o.y + 1, z: o.z + 11 })] = { owner: p.name, block: COLLECTOR }; setLineParts(all);
  return true;
}

// ---------- 1.2.0: droppers drop ores onto conveyors; upgraders raise them; the Cash Collector sells them ----------
const LINE = K('line'); // key → { owner, block } (droppers and collectors)
const lineParts = () => { try { return JSON.parse(world.getDynamicProperty(LINE) ?? '{}'); } catch { return {}; } };
const setLineParts = (v) => { try { world.setDynamicProperty(LINE, JSON.stringify(v)); } catch { /* full */ } };
const parse = (k) => { const i = k.lastIndexOf(':'); const [x, y, z] = k.slice(i + 1).split(',').map(Number); return { dim: k.slice(0, i), at: { x, y, z } }; };
world.afterEvents.playerPlaceBlock.subscribe(({ player: p, block }) => {
  if (!dropper(block.typeId) && block.typeId !== COLLECTOR) return;
  const all = lineParts(); all[keyOf(block.dimension, block.location)] = { owner: p.name, block: block.typeId }; setLineParts(all);
  say(p, dropper(block.typeId) ? '§aDropper placed: it drops ore in front of it; lead conveyors from there to a Cash Collector' : '§aCash Collector placed: ores reaching it are sold for you');
});
world.afterEvents.playerBreakBlock.subscribe(({ block }) => { const all = lineParts(); const k = keyOf(block.dimension, block.location); if (all[k]) { delete all[k]; setLineParts(all); } });
const facing = (b) => { try { return b.permutation.getState('minecraft:cardinal_direction') ?? 'north'; } catch { return 'north'; } };
const blockAt = (dim, x, y, z) => { try { return dim.getBlock({ x: Math.floor(x), y: Math.floor(y), z: Math.floor(z) }); } catch { return undefined; } };
const upgraded = new Map(); // ore entity id → the upgraders it's been through
const owners = new Map(); // ore entity id → whose it is
/** Every dropper drops its ore onto the block in front of it. */
export function dropAll() {
  for (const [k, v] of Object.entries(lineParts())) {
    const d = dropper(v.block); if (!d) continue; const { dim: dimId, at } = parse(k); const dim = world.getDimension(dimId); const b = blockAt(dim, at.x, at.y, at.z); if (b?.typeId !== v.block) continue;
    let near = []; try { near = dim.getEntities({ type: 'minecraft:item', location: { x: at.x + 0.5, y: at.y + 0.5, z: at.z + 0.5 }, maxDistance: 32 }); } catch { near = []; }
    if (near.filter((e) => ore(itemOf(e)?.typeId)).length >= ORE_CAP) continue;
    const [dx, dz] = STEP[facing(b)] ?? [0, -1];
    try { const e = dim.spawnItem(new ItemStack(d[2], 1), { x: at.x + dx + 0.5, y: at.y + 0.4, z: at.z + dz + 0.5 }); owners.set(e.id, v.owner); try { e.clearVelocity(); } catch { /* fine */ } } catch { /* unloaded */ }
  }
}
const itemOf = (e) => { try { return e.getComponent('minecraft:item')?.itemStack; } catch { return undefined; } };
/** Every ore near a dropper or collector: on a conveyor, carried along; over an upgrader, raised (once each); on a Cash Collector, sold. */
export function moveOres(step = 0.25) {
  const seen = new Set(); const parts = lineParts();
  for (const k of Object.keys(parts)) {
    const { dim: dimId, at } = parse(k); const dim = world.getDimension(dimId); let near = [];
    try { near = dim.getEntities({ type: 'minecraft:item', location: { x: at.x + 0.5, y: at.y + 0.5, z: at.z + 0.5 }, maxDistance: 32 }); } catch { near = []; }
    for (const e of near) {
      if (seen.has(e.id)) continue; seen.add(e.id); const it = itemOf(e); const o = ore(it?.typeId); if (!o) continue;
      const l = e.location; let b = blockAt(dim, l.x, l.y + 0.01, l.z); if (!b || b.typeId === 'minecraft:air') b = blockAt(dim, l.x, l.y - 0.5, l.z);
      const t = b?.typeId;
      if (t === COLLECTOR) {
        const ck = keyOf(dim, b.location); const owner = parts[ck]?.owner ?? owners.get(e.id); const p = world.getAllPlayers().find((q) => q.name === owner);
        try { e.remove(); } catch { /* gone */ } upgraded.delete(e.id); owners.delete(e.id);
        if (p) { const s = stateOf(p); const w = oreWorth(o[0], s.rebirths, s.perks) * it.amount; earn(p, w, s); say(p, `§a+${money(w)} §7${o[1]} sold · ${money(s.money)}`); }
        try { dim.spawnParticle('minecraft:villager_happy', { x: b.location.x + 0.5, y: b.location.y + 1.1, z: b.location.z + 0.5 }); } catch { /* unloaded */ }
        continue;
      }
      if (t !== CONVEYOR && t !== UPGRADER) continue;
      let ent = e;
      if (t === UPGRADER && o[3]) {
        const uk = keyOf(dim, b.location); const done = upgraded.get(e.id) ?? [];
        if (!done.includes(uk)) {
          try { const n = dim.spawnItem(new ItemStack(o[3], it.amount), l); upgraded.set(n.id, [...done, uk]); owners.set(n.id, owners.get(e.id)); e.remove(); upgraded.delete(e.id); owners.delete(e.id); ent = n; seen.add(n.id); } catch { /* unloaded */ }
          try { dim.spawnParticle('minecraft:totem_particle', { x: b.location.x + 0.5, y: b.location.y + 0.6, z: b.location.z + 0.5 }); } catch { /* unloaded */ }
        }
      }
      const [dx, dz] = STEP[facing(b)] ?? [0, -1]; const cx = b.location.x + 0.5; const cz = b.location.z + 0.5;
      // (Along the belt, and drawn to its middle across it.)
      const nx = dx ? l.x + dx * step : l.x + (cx - l.x) * 0.5; const nz = dz ? l.z + dz * step : l.z + (cz - l.z) * 0.5;
      try { ent.teleport({ x: nx, y: b.location.y + 0.3, z: nz }); ent.clearVelocity(); } catch { /* gone */ }
    }
  }
}
system.runInterval(() => dropAll(), 40);
system.runInterval(() => moveOres(), 2);
/** The ores a player carries (picked up off a line), and what they'd sell for. */
export function oresHeld(p) { const c = inv(p); const s = stateOf(p); let worth = 0; for (let i = 0; c && i < c.size; i++) { const it = c.getItem(i); if (ore(it?.typeId)) worth += oreWorth(it.typeId, s.rebirths, s.perks) * it.amount; } return { worth }; }
export function sellOres(p) {
  const c = inv(p); const s = stateOf(p); let worth = 0;
  for (let i = 0; c && i < c.size; i++) { const it = c.getItem(i); if (ore(it?.typeId)) { worth += oreWorth(it.typeId, s.rebirths, s.perks) * it.amount; c.setItem(i, undefined); } }
  if (worth > 0) { earn(p, worth, s); say(p, `§a+${money(worth)} for your ores`); sound(p, 'random.orb'); } return worth;
}
void ORES;

// ---------- elevators: stand on one and jump to go up to the next above, sneak to go down ----------
const lifted = new Map(); // player id → tick last moved
/** The next elevator above (dir 1) or below (-1) one at `at`, with room to stand on it, or null. */
export function nextElevator(dim, at, dir) {
  for (let d = 2; d <= ELEVATOR_REACH; d++) {
    const y = at.y + dir * d; let b; try { b = dim.getBlock({ x: at.x, y, z: at.z }); } catch { return null; } if (!b) return null;
    if (b.typeId !== ELEVATOR) continue;
    const free = [1, 2].every((k) => { try { const a = dim.getBlock({ x: at.x, y: y + k, z: at.z }); return !a || a.isAir || a.typeId === 'minecraft:air'; } catch { return false; } });
    if (free) return { x: at.x, y, z: at.z };
  }
  return null;
}
export function rideElevators() {
  for (const p of world.getAllPlayers()) {
    const up = p.isJumping; const down = p.isSneaking; if (!up && !down) continue;
    if (system.currentTick - (lifted.get(p.id) ?? -99) < 8) continue;
    const l = p.location; const at = { x: Math.floor(l.x), y: Math.floor(l.y - 0.2), z: Math.floor(l.z) }; let b; try { b = p.dimension.getBlock(at); } catch { continue; }
    if (b?.typeId !== ELEVATOR) continue;
    const to = nextElevator(p.dimension, at, up ? 1 : -1); if (!to) continue;
    try { p.teleport({ x: to.x + 0.5, y: to.y + 1, z: to.z + 0.5 }); } catch { continue; }
    lifted.set(p.id, system.currentTick); sound(p, 'random.orb', up ? 1.8 : 1.2);
  }
}
system.runInterval(() => rideElevators(), 2);

// ---------- 1.4.0: the pocket world: /tycoon in, the Exit button (or /tycoon) out ----------
/** Each player's plot: its middle, in a row far out in the sky. */
export function plotOf(name) {
  let all; try { all = JSON.parse(world.getDynamicProperty(K('plots')) ?? '{}'); } catch { all = {}; }
  if (all[name] === undefined) { all[name] = Object.keys(all).length; try { world.setDynamicProperty(K('plots'), JSON.stringify(all)); } catch { /* full */ } }
  return { x: POCKET.x + all[name] * POCKET.spacing, y: POCKET.y, z: POCKET.z, dim: 'minecraft:overworld' };
}
export const inPocket = (p) => p.dimension.id === 'minecraft:overworld' && Math.abs(p.location.z - POCKET.z) < POCKET.near && p.location.x > POCKET.x - POCKET.near && p.location.x < POCKET.x + 64 * POCKET.spacing && p.location.y > POCKET.y - 40;
const inPocketArea = (p) => p.dimension.id === 'minecraft:overworld' && Math.abs(p.location.z - POCKET.z) < POCKET.near && p.location.x > POCKET.x - POCKET.near && p.location.x < POCKET.x + 64 * POCKET.spacing;
/** The plot's island: a grass platform with a quartz rim, and the house on it (with the floors already bought). */
function buildPlot(p, c) {
  const dim = world.getDimension(c.dim); const H = POCKET.half;
  try {
    dim.fillBlocks(new BlockVolume({ x: c.x - H, y: c.y - 4, z: c.z - H }, { x: c.x + H, y: c.y - 2, z: c.z + H }), 'minecraft:stone');
    dim.fillBlocks(new BlockVolume({ x: c.x - H, y: c.y - 1, z: c.z - H }, { x: c.x + H, y: c.y - 1, z: c.z + H }), 'minecraft:grass_block');
    for (const [a, b] of [[-H, -H], [H, -H], [-H, H], [H, H]]) dim.fillBlocks(new BlockVolume({ x: c.x + Math.min(a, 0), y: c.y - 1, z: c.z + b }, { x: c.x + Math.max(a, 0), y: c.y - 1, z: c.z + b }), 'minecraft:smooth_quartz');
    dim.fillBlocks(new BlockVolume({ x: c.x - H, y: c.y - 1, z: c.z - H }, { x: c.x - H, y: c.y - 1, z: c.z + H }), 'minecraft:smooth_quartz');
    dim.fillBlocks(new BlockVolume({ x: c.x + H, y: c.y - 1, z: c.z - H }, { x: c.x + H, y: c.y - 1, z: c.z + H }), 'minecraft:smooth_quartz');
  } catch { return false; }
  if (!startHouse(p, dim, { x: c.x, y: c.y, z: c.z })) return false;
  const s = stateOf(p); for (let f = 0; f < (s.perks?.floors ?? 0); f++) placeFloor(p, s.house, f);
  return true;
}
const loaded = (c) => { try { return !!world.getDimension(c.dim).getBlock({ x: c.x, y: c.y, z: c.z }); } catch { return false; } };
/** Every chunk under the plot's island loaded (building over unloaded ground fails). */
const plotLoaded = (c) => { const H = POCKET.half; const dim = world.getDimension(c.dim); return [[-H, -H], [H, -H], [-H, H], [H, H], [0, 0], [0, H], [0, -H], [H, 0], [-H, 0]].every(([a, b]) => { try { return !!dim.getBlock({ x: c.x + a, y: c.y, z: c.z + b }); } catch { return false; } }); };
const pocketHouse = (s) => (s.house && Math.abs(s.house.z - POCKET.z) < POCKET.near ? s.house : null);
/** A glass pad where you arrive, so you never fall while the island is still being built. */
function pad(c) { const dim = world.getDimension(c.dim); for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { try { const bl = dim.getBlock({ x: c.x + a, y: c.y - 1, z: c.z + 10 + b }); if (bl && (bl.isAir || bl.typeId === 'minecraft:air')) bl.setType('minecraft:glass'); } catch { /* not loaded yet */ } } }
/** The plot built if it isn't yet and the ground under it has loaded. → built (now or before)? */
export function ensurePlot(p) {
  const s = stateOf(p); if (pocketHouse(s)) return true; const c = plotOf(p.name);
  pad(c); if (!plotLoaded(c)) return false;
  let ok = false; try { ok = buildPlot(p, c); } catch { ok = false; } if (!ok) return false;
  const r = stateOf(p); r.house = { x: c.x, y: c.y, z: c.z, dim: c.dim }; save(p, r); tellHouse(p); showBoard(); say(p, '§aYour Tycoon plot is ready'); return true;
}
/** Into the pocket world (your plot built the first time, once the ground there has loaded). */
export function enterTycoon(p) {
  if (inPocket(p)) { say(p, '§7You\'re in Tycoon: the Exit button by the door (or /tycoon) takes you back'); return false; }
  const s = stateOf(p); s.back = { x: p.location.x, y: p.location.y, z: p.location.z, dim: p.dimension.id }; save(p, s);
  const c = plotOf(p.name); const home = s.house && Math.abs(s.house.z - POCKET.z) < POCKET.near ? s.house : null;
  try { p.addEffect('slow_falling', 200, { showParticles: false }); p.addEffect('resistance', 200, { amplifier: 4, showParticles: false }); p.teleport({ x: c.x + 0.5, y: c.y + 2, z: c.z + 10.5 }, { dimension: world.getDimension(c.dim) }); } catch { say(p, '§cCouldn\'t reach Tycoon'); return false; }
  if (home) { say(p, '§aWelcome back to Tycoon'); board(p, stateOf(p)); showBoard(); return true; }
  // (Built once the ground there has loaded: tried now and then every second until it is; a glass pad meanwhile.)
  system.runTimeout(() => { ensurePlot(p); }, 5); say(p, '§7Building your Tycoon plot…'); return true;
}
/** Back where you came from. */
export function leaveTycoon(p) {
  const s = stateOf(p); const b = s.back ?? (() => { try { const w = world.getDefaultSpawnLocation(); return { x: w.x, y: w.y < 32000 ? w.y : 80, z: w.z, dim: 'minecraft:overworld' }; } catch { return { x: 0, y: 80, z: 0, dim: 'minecraft:overworld' }; } })();
  try { p.addEffect('slow_falling', 100, { showParticles: false }); p.teleport({ x: b.x, y: b.y, z: b.z }, { dimension: world.getDimension(b.dim) }); } catch { return false; }
  say(p, '§7You left Tycoon (/tycoon to go back)'); system.run(showBoard); return true;
}
/** The money board: on the side of the screen while anyone's in Tycoon, gone otherwise. */
export function showBoard() {
  try {
    const sb = world.scoreboard; const any = world.getAllPlayers().some((q) => inPocket(q)); const o = sb.getObjective(K('money')) ?? sb.addObjective(K('money'), '§a$ Tycoon');
    const on = sb.getObjectiveAtDisplaySlot(DisplaySlotId.Sidebar)?.objective?.id === o.id;
    if (any && !on) sb.setObjectiveAtDisplaySlot(DisplaySlotId.Sidebar, { objective: o }); else if (!any && on) sb.clearObjectiveAtDisplaySlot(DisplaySlotId.Sidebar);
  } catch { /* no scoreboard */ }
}
system.runInterval(() => {
  showBoard();
  // (Fallen off your plot: back at your door.)
  for (const p of world.getAllPlayers()) {
    if (!inPocketArea(p)) continue; if (!pocketHouse(stateOf(p))) ensurePlot(p); // (still to build: tried again)
    if (p.location.y > POCKET.fallY) continue; const s = stateOf(p); const h = pocketHouse(s) ?? plotOf(p.name); pad(h);
    try { p.teleport({ x: h.x + 0.5, y: h.y + 1, z: h.z + 10.5 }); p.addEffect('resistance', 60, { amplifier: 4, showParticles: false }); } catch { /* left */ }
  }
}, 20);
// /tycoon: in, or out again.
system.beforeEvents?.startup?.subscribe?.(({ customCommandRegistry: r }) => {
  try {
    r.registerCommand({ name: 'cc:tycoon', cheatsRequired: false, description: 'Go to your Tycoon plot (or back again)', permissionLevel: CommandPermissionLevel.Any }, (origin) => {
      const p = origin.sourceEntity ?? origin.initiator; if (p?.typeId !== 'minecraft:player') return { status: CustomCommandStatus.Failure };
      system.run(() => (inPocket(p) ? leaveTycoon(p) : enterTycoon(p))); return { status: CustomCommandStatus.Success };
    });
  } catch { /* registered */ }
});
// (Another way in and out, by a vanilla command: /scriptevent tycoon:enter, /scriptevent tycoon:exit.)
system.afterEvents.scriptEventReceive.subscribe(({ id, sourceEntity: p }) => {
  if (p?.typeId !== 'minecraft:player') return;
  if (id === 'tycoon:enter') enterTycoon(p); if (id === 'tycoon:exit') leaveTycoon(p);
});
