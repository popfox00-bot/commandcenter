// Tycoon (Minecraft Bedrock, Script API): mine the Money Block for cash (it grows straight back), spend it at the
// Upgrade Station (pickaxe speed, cash per break, lucky strikes, an auto miner, generator boost, a daily bonus,
// rebirths that multiply everything) and the Shop Terminal (Cash Generators that earn while you play, gear, $100 bills).
// The Tycoon Starter, used on the ground, builds the house that starts the game. Everyone's money is on the sidebar.
import { world, system, ItemStack, EquipmentSlot, DisplaySlotId } from '@minecraft/server';
import { ActionFormData } from '@minecraft/server-ui';
import { NS, MONEY_BLOCK, UPGRADE, SHOP, GENERATOR, MINER, STARTER, BILL, BILL_VALUE, UPGRADES, SHOP_ITEMS } from './data.js';
import { priceOf, breakPay, autoPerSecond, genPerSecond, generatorPrice, rebirthCost, dailyBonus, speedOf, passed, money, multiplier, perBreak, luckChance } from './logic.js';

const K = (s) => `${NS}:${s}`;
const say = (p, t) => { try { p.onScreenDisplay.setActionBar(t); } catch { /* gone */ } };
const sound = (p, s, pitch = 1) => { try { p.playSound(s, { pitch }); } catch { /* gone */ } };
const inv = (p) => { try { return p.getComponent('minecraft:inventory')?.container; } catch { return undefined; } };
const give = (p, it) => { const left = inv(p)?.addItem(it); if (left) p.dimension.spawnItem(left, p.location); };

// ---------- each player's game ----------
const fresh = () => ({ money: 0, total: 0, levels: {}, rebirths: 0, day: -1 });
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
world.afterEvents.playerBreakBlock.subscribe(({ player: p, block, brokenBlockPermutation }) => {
  const t = brokenBlockPermutation?.type?.id;
  if (t === MONEY_BLOCK) {
    const s = stateOf(p); const { amount, lucky } = breakPay(s.levels, s.rebirths); earn(p, amount, s);
    say(p, `${lucky ? '§6§lLUCKY! ' : '§a'}+${money(amount)}§r §7· ${money(s.money)}`); sound(p, lucky ? 'random.levelup' : 'random.orb', lucky ? 1.2 : 1.6);
    const at = { x: block.location.x, y: block.location.y, z: block.location.z }; const dim = block.dimension;
    system.run(() => { try { const b = dim.getBlock(at); if (b && b.typeId === 'minecraft:air') b.setType(MONEY_BLOCK); dim.spawnParticle('minecraft:villager_happy', { x: at.x + 0.5, y: at.y + 1.1, z: at.z + 0.5 }); } catch { /* unloaded */ } });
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
system.runInterval(() => {
  for (const p of world.getAllPlayers()) {
    const s = stateOf(p); const n = gensOwned(p.name); const income = autoPerSecond(s.levels, s.rebirths) + genPerSecond(n, s.levels, s.rebirths);
    if (income > 0) earn(p, income, s); else board(p, s);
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
    `Per break: ${money(perBreak(s.levels, s.rebirths))} · lucky: ${Math.round(luckChance(s.levels) * 100)}% · per second: ${money(autoPerSecond(s.levels, s.rebirths) + genPerSecond(gensOwned(p.name), s.levels, s.rebirths))}`,
    `Rebirths: ${s.rebirths} (×${multiplier(s.rebirths)} everything) · Cash Generators: ${gensOwned(p.name)}`,
  ].join('\n'));
  const acts = [];
  for (const [key, name, what, max] of UPGRADES) {
    const lv = s.levels[key] ?? 0; const price = priceOf(key, lv);
    f.button(`${name} ${lv}/${max}\n§8${price == null ? 'Maxed out' : `${money(price)} · ${what}`}`); acts.push(() => buyUpgrade(p, key));
  }
  f.button(daily ? `§6Daily bonus: ${money(dailyBonus(s.rebirths))}` : '§8Daily bonus: come back tomorrow'); acts.push(() => claimDaily(p));
  f.button(`§5Rebirth (${money(rebirthCost(s.rebirths))})\n§8Start again with ×${multiplier(s.rebirths + 1)} everything`); acts.push(() => confirmRebirth(p));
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
  const s = stateOf(p); const cost = rebirthCost(s.rebirths);
  new ActionFormData().title('Rebirth?').body(`Costs ${money(cost)}. Your money and upgrades start again from nothing, but everything you earn is multiplied ×${multiplier(s.rebirths + 1)} from now on. Generators stay.`).button('§5Rebirth').button('Not yet').show(p).then((r) => { if (!r.canceled && r.selection === 0) rebirth(p); }).catch(() => {});
}
export function rebirth(p) {
  const s = stateOf(p); const cost = rebirthCost(s.rebirths); if (s.money < cost) { say(p, `§cRebirth needs ${money(cost)}`); return false; }
  const next = { ...fresh(), total: s.total, rebirths: s.rebirths + 1, day: s.day }; save(p, next); tunePickaxes(p, 0);
  try { p.onScreenDisplay.setTitle('§5Reborn', { subtitle: `§7×${multiplier(next.rebirths)} everything`, fadeInDuration: 5, stayDuration: 40, fadeOutDuration: 10 }); } catch { /* gone */ }
  sound(p, 'random.totem'); return true;
}

// ---------- the Shop Terminal ----------
function shopMenu(p) {
  const s = stateOf(p); const owned = gensOwned(p.name);
  const f = new ActionFormData().title('Shop Terminal').body(`§lMoney: §a${money(s.money)}`);
  const acts = [];
  for (const [name, item, price, n] of SHOP_ITEMS) { const cost = item === GENERATOR ? generatorPrice(owned) : price; f.button(`${name}\n§8${money(cost)}`); acts.push(() => buy(p, item, cost, n, name)); }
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
  const s = stateOf(p); if (!s.started) { s.started = true; save(p, s); give(p, new ItemStack(MINER)); }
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
world.afterEvents.playerSpawn.subscribe(({ player: p }) => board(p, stateOf(p)));
