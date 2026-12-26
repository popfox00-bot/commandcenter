// Machines (Minecraft Bedrock, Script API): the 3D Printer, Auto-Smelter, Quarry and Mob Farm Collector, and the power
// that runs them: Batteries (charged with fuel, and by Solar Panels in daylight), Generators (powering what's against
// them, or along Power Cables, while a battery against them has charge).
//
// The printer: give it Raw Material Filament (use it holding filament), and the item to copy (use it holding one: it keeps
// that one as the original). With a Generator against one of its sides (only a generator powers it, not redstone),
// use it with an empty hand to print copies: each takes filament (and power) by how rare the item is. Armor, tools, weapons and
// other gear, anything enchanted, nether stars, enchanted golden apples, enchanted books, beacons, the dragon egg,
// elytra and carriers of items (shulker boxes, bundles) can't be printed. The original is kept whole in a hidden
// container high above the printer (so a copy is exact: a potion's kind, a banner's pattern, a dye's colour).
import { world, system, ItemStack, EquipmentSlot } from '@minecraft/server';
import { ActionFormData } from '@minecraft/server-ui';
import { NS, PRINTER, GENERATOR, FILAMENT, HOLDER, FILAMENT_MAX, BATTERY, SOLAR, CABLE, SMELTER, QUARRY, COLLECTOR, BATTERY_MAX, SOLAR_RATE, FUEL_LEFT, COST_POWER, SMELT_HOLD, SMELT_RATE, DIG_RATE, COLLECT_REACH, HOSTILE, ANIMALS, CABLE_ARMS, MACHINES, DESK, CHAIR, COMPUTER, SEAT, PHONE } from './data.js';
import { openComputer, openPhone, phoneCharge, setPhoneCharge, PHONE_MAX } from './computer.js';
import { cantPrint, filamentFor, copiesFor, fuelOf, smeltOf, digOf, xpOf, generatorsFor, batteriesBy, draw, daylight, nextDig, SIDES, cableSides } from './logic.js';
import './cc-guide.js'; // (its guide book on first getting one of its items, and /instructions)

const K = (s) => `${NS}:${s}`;
const say = (p, text) => { try { p.onScreenDisplay.setActionBar(text); } catch { /* gone */ } };
const eq = (p) => p.getComponent('minecraft:equippable');
const put = (p, slot, item) => { try { eq(p)?.setEquipment(slot, item); } catch { /* gone */ } };
const inv = (p) => { try { return p.getComponent('minecraft:inventory')?.container; } catch { return undefined; } };
const name = (t) => (t ?? '').replace(/^[a-z_]+:/, '').split('_').map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w)).join(' ');
const keyOf = (dim, l) => `${dim.id}:${l.x},${l.y},${l.z}`;
const PRINTERS = K('printers');
const readAll = () => { try { return JSON.parse(world.getDynamicProperty(PRINTERS) ?? '{}'); } catch { return {}; } };
const writeAll = (v) => { try { world.setDynamicProperty(PRINTERS, JSON.stringify(v)); } catch { /* full */ } };
const typeAtIn = (dim) => (x, y, z) => { try { return dim.getBlock({ x, y, z })?.typeId ?? 'minecraft:air'; } catch { return 'minecraft:air'; } };

// ---------- power ----------
const CHARGE = K('charge'); const SITES = K('sites');
const prop = (k) => { try { return JSON.parse(world.getDynamicProperty(k) ?? '{}'); } catch { return {}; } };
const setProp = (k, v) => { try { world.setDynamicProperty(k, JSON.stringify(v)); } catch { /* full */ } };
const charges = () => prop(CHARGE); const saveCharges = (v) => setProp(CHARGE, v);
const sites = () => prop(SITES); const saveSites = (v) => setProp(SITES, v);
const fmt = (n) => Math.floor(n).toLocaleString('en-US');
/** What powers a machine: the generators reaching it, the batteries against them, and the power they hold. */
function powerAt(dim, at) {
  const typeAt = typeAtIn(dim); const gens = generatorsFor(at, typeAt, { generator: GENERATOR, cable: CABLE });
  const keys = [...new Set(gens.flatMap((g) => batteriesBy(g, typeAt, BATTERY, CABLE)).map((b) => keyOf(dim, b)))];
  const c = charges(); return { gens, keys, have: keys.reduce((a, k) => a + (c[k] ?? 0), 0) };
}
/** Takes power for a job: → true, or false (and why, to the player if one's there). */
function usePower(dim, at, amount, p) {
  const { gens, keys } = powerAt(dim, at);
  if (!gens.length) { if (p) say(p, '§cNo power: put a Generator against it, or join them with Power Cables'); return false; }
  if (!keys.length) { if (p) say(p, '§cThe Generator needs a Battery: against it, or joined to it by Power Cables'); return false; }
  const c = charges(); if (!draw(amount, keys, c)) { if (p) say(p, `§cNot enough power: it needs ${fmt(amount)}; charge the battery with fuel or solar panels`); return false; }
  saveCharges(c); return true;
}
// ---------- cables: thin wires, their arms reaching whatever they join ----------
const JOINS = [CABLE, GENERATOR, BATTERY, ...MACHINES];
function shapeCable(dim, at) {
  let b; try { b = dim.getBlock(at); } catch { return; } if (b?.typeId !== CABLE) return;
  const sides = cableSides(at, typeAtIn(dim), JOINS); let perm = b.permutation;
  try { for (const [side, st] of Object.entries(CABLE_ARMS)) perm = perm.withState(st, sides[side]); b.setPermutation(perm); } catch { /* left */ }
}
const reshapeAround = (dim, at) => { shapeCable(dim, at); for (const n of nbOf(at)) shapeCable(dim, n); };
world.afterEvents.playerPlaceBlock.subscribe(({ block }) => { if (JOINS.includes(block?.typeId)) reshapeAround(block.dimension, block.location); });
world.afterEvents.playerBreakBlock.subscribe(({ block, brokenBlockPermutation }) => { if (JOINS.includes(brokenBlockPermutation?.type?.id)) reshapeAround(block.dimension, block.location); });
const powerLine = (dim, at) => { const { gens, keys, have } = powerAt(dim, at); return !gens.length ? '§cnone: put a Generator against it (or along Power Cables)' : !keys.length ? '§cthe Generator needs a Battery (against it or along cables)' : `${have > 0 ? '§a' : '§c'}${fmt(have)} in the batteries`; };
/** Fuel into a battery (all the stack that fits): → power added. */
function fuelIn(p, dim, battery, item) {
  const each = fuelOf(item.typeId); if (!each) return 0;
  const c = charges(); const key = keyOf(dim, battery); const room = BATTERY_MAX - (c[key] ?? 0);
  const n = Math.min(item.amount, Math.floor(room / each)); if (n <= 0) { say(p, `§7The battery is full (${fmt(BATTERY_MAX)})`); return 0; }
  c[key] = (c[key] ?? 0) + n * each; saveCharges(c);
  const left = FUEL_LEFT[item.typeId];
  if (n === item.amount) put(p, EquipmentSlot.Mainhand, left ? new ItemStack(left, n) : undefined); else { item.amount -= n; put(p, EquipmentSlot.Mainhand, item); if (left) { const r = inv(p)?.addItem(new ItemStack(left, n)); if (r) dim.spawnItem(r, p.location); } }
  say(p, `§aBattery: ${fmt(c[key])}/${fmt(BATTERY_MAX)} (+${fmt(n * each)})`); try { p.playSound('random.fizz'); } catch { /* left */ }
  return n * each;
}
const nbOf = (l) => SIDES.map(([dx, dy, dz]) => ({ x: l.x + dx, y: l.y + dy, z: l.z + dz }));
/** A chest, barrel or hopper against a machine: its container. */
function outputBox(dim, at, only) {
  for (const n of only ?? nbOf(at)) {
    let b; try { b = dim.getBlock(n); } catch { continue; }
    if (!/chest|barrel|hopper/.test(b?.typeId ?? '')) continue;
    try { const c = b.getComponent('minecraft:inventory')?.container; if (c) return c; } catch { /* none */ }
  }
  return undefined;
}

/** The hidden container holding a printer's original: high above it, in its own column (loaded with it). */
function memory(dim, at, make) {
  const key = keyOf(dim, at); const top = { x: at.x + 0.5, y: (dim.heightRange?.max ?? 320) - 3, z: at.z + 0.5 };
  let e; try { e = dim.getEntities({ location: top, maxDistance: 2, type: HOLDER }).find((x) => x.getDynamicProperty(K('printer')) === key); } catch { e = undefined; }
  if (!e && make) { try { e = dim.spawnEntity(HOLDER, top); e.setDynamicProperty(K('printer'), key); } catch { return undefined; } }
  return e;
}
const originalOf = (dim, at) => { try { return memory(dim, at, false)?.getComponent('minecraft:inventory').container.getItem(0); } catch { return undefined; } };
/** What stops an item being printed (gear by its durability, enchantments), or null. */
function why(item) {
  let durability = false; let enchanted = false;
  try { durability = !!item.getComponent('minecraft:durability'); } catch { /* none */ }
  try { enchanted = (item.getComponent('minecraft:enchantable')?.getEnchantments?.() ?? []).length > 0; } catch { /* none */ }
  return cantPrint(item?.typeId, { durability, enchanted });
}

const HANDLED = [PRINTER, BATTERY, GENERATOR, SMELTER, QUARRY, COLLECTOR, SOLAR, COMPUTER, CHAIR];
world.beforeEvents.playerInteractWithBlock.subscribe((ev) => {
  const t = ev.block?.typeId; if (!HANDLED.includes(t) || !ev.isFirstEvent) return;
  const item = ev.itemStack;
  // (A block in hand on a battery, cable or panel: placed against it as usual.)
  if ([BATTERY, GENERATOR, SOLAR].includes(t) && item && !fuelOf(item.typeId) && !(t === BATTERY && item.typeId === PHONE)) return;
  // (Sneaking at a chair: placing against it as usual.)
  if (t === CHAIR && ev.player.isSneaking) return;
  ev.cancel = true;
  const p = ev.player; const dim = ev.block.dimension; const at = { x: ev.block.location.x, y: ev.block.location.y, z: ev.block.location.z };
  system.run(() => {
    if (t === PRINTER) use(p, dim, at, item);
    else if (t === BATTERY && item?.typeId === PHONE) chargePhone(p, dim, at);
    else if (t === BATTERY) { if (item) fuelIn(p, dim, at, item); else say(p, `§7Battery: ${fmt(charges()[keyOf(dim, at)] ?? 0)}/${fmt(BATTERY_MAX)} power`); }
    else if (t === GENERATOR) {
      const bats = batteriesBy(at, typeAtIn(dim), BATTERY, CABLE); if (!bats.length) { say(p, '§cA Generator needs a Battery: against it, or joined to it by Power Cables'); return; }
      if (item) { const c = charges(); const b = bats.find((x) => (c[keyOf(dim, x)] ?? 0) < BATTERY_MAX) ?? bats[0]; fuelIn(p, dim, b, item); return; }
      const c = charges(); say(p, `§7Generator: ${fmt(bats.reduce((a, b) => a + (c[keyOf(dim, b)] ?? 0), 0))} power in ${bats.length} batter${bats.length === 1 ? 'y' : 'ies'}`);
    }
    else if (t === SOLAR) say(p, `§7Solar panel: ${typeAtIn(dim)(at.x, at.y - 1, at.z) !== BATTERY ? '§cit must sit right on top of a Battery' : !seesSky(dim, at) ? '§cit needs open sky above it' : daylight(world.getTimeOfDay()) ? '§acharging the battery under it' : 'night: it charges in daylight'}`);
    else if (t === SMELTER) smelterUse(p, dim, at, item);
    else if (t === QUARRY) quarryMenu(p, dim, at);
    else if (t === COLLECTOR) collectorMenu(p, dim, at);
    else if (t === COMPUTER) openComputer(p, dim, at, computerApi).catch(() => {});
    else if (t === CHAIR) sit(p, dim, at);
  });
});
function use(p, dim, at, item) {
  const all = readAll(); const key = keyOf(dim, at); const pr = all[key] ?? { filament: 0 };
  // Filament: all of the stack in (up to what it holds).
  if (item?.typeId === FILAMENT) {
    const take = Math.min(item.amount, FILAMENT_MAX - pr.filament);
    if (take <= 0) { say(p, `§7It's full (${FILAMENT_MAX} filament)`); return; }
    pr.filament += take; all[key] = pr; writeAll(all);
    if (take === item.amount) put(p, EquipmentSlot.Mainhand, undefined); else { item.amount -= take; put(p, EquipmentSlot.Mainhand, item); }
    say(p, `§7Filament: ${pr.filament}/${FILAMENT_MAX}`); try { p.playSound('random.pop'); } catch { /* left */ } return;
  }
  const original = originalOf(dim, at);
  // Something to copy, put in as the original (one of it).
  if (item && !original) {
    const no = why(item); if (no) { say(p, `§c${no}`); return; }
    const one = item.clone ? item.clone() : new ItemStack(item.typeId); one.amount = 1;
    const mem = memory(dim, at, true); if (!mem) { say(p, '§cCouldn\'t take it'); return; }
    mem.getComponent('minecraft:inventory').container.setItem(0, one);
    if (item.amount > 1) { item.amount -= 1; put(p, EquipmentSlot.Mainhand, item); } else put(p, EquipmentSlot.Mainhand, undefined);
    all[key] = pr; writeAll(all);
    say(p, `§7Original set: ${name(one.typeId)} (${filamentFor(one.typeId)} filament a copy)`); try { p.playSound('random.click'); } catch { /* left */ } return;
  }
  if (item && original) { say(p, '§7It already has an original: use it with an empty hand to print or take it back'); return; }
  menu(p, dim, at);
}
function menu(p, dim, at) {
  const all = readAll(); const key = keyOf(dim, at); const pr = all[key] ?? { filament: 0 }; const original = originalOf(dim, at);
  const each = original ? filamentFor(original.typeId) : 0;
  const body = [
    `Original: ${original ? name(original.typeId) : '§7none (use the printer holding what to copy)'}`,
    `Filament: ${pr.filament}/${FILAMENT_MAX}${original ? ` · ${each} a copy` : ''}`,
    `Power: ${powerLine(dim, at)}`,
  ].join('\n');
  const form = new ActionFormData().title('3D Printer').body(body);
  const acts = [];
  if (original) for (const n of [1, 8, 64]) acts.push([`Print ${n === 64 ? 'a stack (64)' : n}`, () => print(p, dim, at, n)]);
  if (original) acts.push(['Take the original back', () => takeBack(p, dim, at)]);
  if (!acts.length) { say(p, original ? '' : '§7Use the printer holding what to copy, and holding filament to load it'); if (!original) return; }
  for (const [t] of acts) form.button(t);
  form.show(p).then((r) => { if (!r.canceled && r.selection != null) acts[r.selection][1](); }).catch(() => {});
}
function print(p, dim, at, wanted) {
  const all = readAll(); const key = keyOf(dim, at); const pr = all[key] ?? { filament: 0 }; const original = originalOf(dim, at);
  if (!original) return;
  const each = filamentFor(original.typeId); const n = copiesFor(pr.filament, each, wanted);
  if (!n) { say(p, `§cNot enough filament: ${each} a copy, ${pr.filament} in it`); return; }
  if (!usePower(dim, at, n * each * COST_POWER.print, p)) return;
  pr.filament -= n * each; all[key] = pr; writeAll(all);
  // (Copies come out on top, a moment apart: the printer at work.)
  const out = { x: at.x + 0.5, y: at.y + 1.1, z: at.z + 0.5 };
  for (let k = 0; k < n; k += 16) {
    const batch = Math.min(16, n - k);
    system.runTimeout(() => {
      const copy = original.clone ? original.clone() : new ItemStack(original.typeId); copy.amount = batch;
      try { dim.spawnItem(copy, out); dim.spawnParticle('minecraft:basic_crit_particle', out); dim.playSound('block.click', out); } catch { /* unloaded */ }
    }, 1 + Math.floor(k / 16) * 10);
  }
  say(p, `§aPrinting ${n} ${name(original.typeId)} (${n * each} filament; ${pr.filament} left)`);
}
function takeBack(p, dim, at) {
  const mem = memory(dim, at, false); const c = mem?.getComponent('minecraft:inventory').container; const it = c?.getItem(0); if (!it) return;
  c.setItem(0, undefined); try { mem.remove(); } catch { /* gone */ }
  const left = inv(p)?.addItem(it); if (left) dim.spawnItem(left, p.location);
  say(p, `§7Took back the ${name(it.typeId)}`);
}
// Broken: the original and the filament drop.
world.afterEvents.playerBreakBlock.subscribe(({ block, brokenBlockPermutation }) => {
  const t = brokenBlockPermutation?.type?.id; if (t && t !== PRINTER) { brokeMachine(block, t); return; }
  if (t !== PRINTER) return;
  const dim = block.dimension; const at = { x: block.location.x, y: block.location.y, z: block.location.z }; const key = keyOf(dim, at);
  const mem = memory(dim, at, false); const it = mem?.getComponent('minecraft:inventory').container.getItem(0);
  if (it) dim.spawnItem(it, at); try { mem?.remove(); } catch { /* gone */ }
  const all = readAll(); const f = all[key]?.filament ?? 0;
  for (let left = f; left > 0; left -= 64) dim.spawnItem(new ItemStack(FILAMENT, Math.min(64, left)), at);
  delete all[key]; writeAll(all);
});
// ---------- the other blocks: where they are ----------
const TRACKED = [BATTERY, SOLAR, SMELTER, QUARRY, COLLECTOR, COMPUTER];
world.afterEvents.playerPlaceBlock.subscribe(({ block }) => {
  if (!TRACKED.includes(block?.typeId)) return;
  const all = sites(); all[keyOf(block.dimension, block.location)] = { kind: block.typeId }; saveSites(all);
});
function brokeMachine(block, t) {
  if (!TRACKED.includes(t)) return;
  const dim = block.dimension; const at = { x: block.location.x, y: block.location.y, z: block.location.z }; const key = keyOf(dim, at);
  const all = sites(); const s = all[key];
  // (What a smelter holds drops; a collector's kept experience drops as bottles o' enchanting, one for every 10.)
  if (s?.input) for (let left = s.input.n; left > 0; left -= 64) dim.spawnItem(new ItemStack(s.input.type, Math.min(64, left)), at);
  if (s?.output) for (let left = s.output.n; left > 0; left -= 64) dim.spawnItem(new ItemStack(s.output.type, Math.min(64, left)), at);
  if (s?.xp >= 10) dim.spawnItem(new ItemStack('minecraft:experience_bottle', Math.min(64, Math.floor(s.xp / 10))), at);
  delete all[key]; saveSites(all);
  if (t === BATTERY) { const c = charges(); delete c[key]; saveCharges(c); }
}
const siteList = (kind) => Object.entries(sites()).filter(([, v]) => v.kind === kind).map(([key, v]) => {
  const i = key.lastIndexOf(':'); const dim = world.getDimension(key.slice(0, i)); const [x, y, z] = key.slice(i + 1).split(',').map(Number);
  return { key, v, dim, at: { x, y, z } };
}).filter((s) => s.dim);
const loaded = (dim, at, kind) => { try { return dim.getBlock(at)?.typeId === kind; } catch { return false; } };
const patch = (key, f) => { const all = sites(); if (!all[key]) return; f(all[key]); saveSites(all); };

// ---------- solar panels: on top of a battery, in daylight under open sky, they charge it ----------
function seesSky(dim, at) { try { const top = dim.getTopmostBlock({ x: at.x, z: at.z }); return !top || top.location.y <= at.y; } catch { return false; } }
system.runInterval(() => {
  if (!daylight(world.getTimeOfDay())) return;
  const c = charges(); let changed = false;
  for (const { dim, at } of siteList(SOLAR)) {
    if (!loaded(dim, at, SOLAR) || !seesSky(dim, at)) continue;
    const b = { x: at.x, y: at.y - 1, z: at.z }; if (typeAtIn(dim)(b.x, b.y, b.z) !== BATTERY) continue;
    const k = keyOf(dim, b); const was = c[k] ?? 0; c[k] = Math.min(BATTERY_MAX, was + SOLAR_RATE); changed ||= c[k] !== was;
  }
  if (changed) saveCharges(c);
}, 40);

// ---------- the Auto-Smelter: a stack in, smelted with power (no fuel), out into a chest or hopper under it ----------
function smelterUse(p, dim, at, item) {
  const key = keyOf(dim, at); const all = sites(); const s = all[key] ??= { kind: SMELTER };
  if (item) {
    const out = smeltOf(item.typeId); if (!out) { say(p, `§7${name(item.typeId)} doesn't smelt`); return; }
    if (s.input && s.input.type !== item.typeId) { say(p, `§7It's smelting ${name(s.input.type)}: use it with an empty hand to take that back first`); return; }
    const n = Math.min(item.amount, SMELT_HOLD - (s.input?.n ?? 0)); if (n <= 0) { say(p, `§7It's full (${SMELT_HOLD})`); return; }
    s.input = { type: item.typeId, n: (s.input?.n ?? 0) + n }; saveSites(all);
    if (n === item.amount) put(p, EquipmentSlot.Mainhand, undefined); else { item.amount -= n; put(p, EquipmentSlot.Mainhand, item); }
    say(p, `§7Smelting ${s.input.n} ${name(item.typeId)} → ${name(out)} · power: ${powerLine(dim, at)}`); return;
  }
  const take = s.output?.n ? s.output : s.input; if (!take) { say(p, `§7Use it holding something to smelt (power: ${powerLine(dim, at)})`); return; }
  for (let left = take.n; left > 0; left -= 64) { const r = inv(p)?.addItem(new ItemStack(take.type, Math.min(64, left))); if (r) dim.spawnItem(r, p.location); }
  say(p, `§7Took ${take.n} ${name(take.type)}`);
  if (take === s.output) delete s.output; else delete s.input; saveSites(all);
}
system.runInterval(() => {
  for (const { key, v, dim, at } of siteList(SMELTER)) {
    if (!v.input?.n || !loaded(dim, at, SMELTER)) continue;
    const out = smeltOf(v.input.type); const n = Math.min(SMELT_RATE, v.input.n);
    if (v.output && v.output.type !== out) continue; if ((v.output?.n ?? 0) + n > SMELT_HOLD * 4) continue;
    if (!usePower(dim, at, n * COST_POWER.smelt)) continue;
    patch(key, (s) => {
      s.input.n -= n; if (!s.input.n) delete s.input;
      const below = outputBox(dim, at, [{ x: at.x, y: at.y - 1, z: at.z }]); let rest = n;
      if (below) { const r = below.addItem(new ItemStack(out, n)); rest = r ? r.amount : 0; }
      if (rest) s.output = { type: out, n: (s.output?.n ?? 0) + rest };
    });
    try { dim.spawnParticle('minecraft:basic_flame_particle', { x: at.x + 0.5, y: at.y + 1.05, z: at.z + 0.5 }); } catch { /* unloaded */ }
  }
}, 10);

// ---------- the Quarry: digs out its chunk from under it down, into a chest or barrel against it ----------
function quarryMenu(p, dim, at) {
  const key = keyOf(dim, at); const s = sites()[key] ?? { kind: QUARRY };
  const box = outputBox(dim, at); const minY = dim.heightRange?.min ?? -64; const layers = at.y - minY; const done = Math.floor((s.step ?? 0) / 256);
  const body = [`${s.on ? '§aDigging' : '§7Stopped'}§r · layer ${Math.min(done + 1, layers)} of ${layers} (its chunk, from under it down)`, `Mined: ${fmt(s.mined ?? 0)} blocks`, `Output: ${box ? '§aa chest against it' : '§cput a chest or barrel against it'}`, `Power: ${powerLine(dim, at)}`, '', '§7It goes round bedrock, liquids, spawners, containers and machines.'].join('\n');
  const form = new ActionFormData().title('Quarry').body(body).button(s.on ? 'Stop' : 'Start digging').button('Start over from the top').button('Close');
  form.show(p).then((r) => {
    if (r.canceled || r.selection == null || r.selection === 2) return;
    const all = sites(); const q = all[key] ??= { kind: QUARRY };
    if (r.selection === 0) q.on = !q.on; else { q.step = 0; q.mined = 0; q.on = true; }
    saveSites(all); say(p, q.on ? '§aThe quarry is digging' : '§7The quarry stopped');
  }).catch(() => {});
}
system.runInterval(() => {
  for (const { key, v, dim, at } of siteList(QUARRY)) {
    if (!v.on || !loaded(dim, at, QUARRY)) continue;
    const box = outputBox(dim, at); if (!box) continue;
    const minY = dim.heightRange?.min ?? -64; let step = v.step ?? 0; let mined = 0; let looked = 0; let stop = false;
    while (mined < DIG_RATE && looked < 512 && !stop) {
      const spot = nextDig(at, step, minY); if (!spot) { stop = true; patch(key, (s) => { s.on = false; s.finished = true; }); break; }
      looked++; let b; try { b = dim.getBlock(spot); } catch { b = undefined; } if (!b) break; // (not loaded yet: wait)
      const drop = digOf(b.typeId); if (!drop) { step++; continue; }
      if (!usePower(dim, at, COST_POWER.dig)) { stop = true; break; }
      const left = box.addItem(new ItemStack(drop[0], drop[1])); if (left) { stop = true; break; } // (the chest's full)
      try { b.setType('minecraft:air'); } catch { /* protected */ }
      step++; mined++;
    }
    patch(key, (s) => { s.step = step; s.mined = (s.mined ?? 0) + mined; });
    if (mined) { try { dim.spawnParticle('minecraft:basic_smoke_particle', { x: at.x + 0.5, y: at.y + 1.05, z: at.z + 0.5 }); } catch { /* unloaded */ } }
  }
}, 10);

// ---------- the Mob Farm Collector: mobs round it killed, their drops into a chest against it, their experience kept ----------
function collectorMenu(p, dim, at) {
  const key = keyOf(dim, at); const s = sites()[key] ?? { kind: COLLECTOR };
  const body = [`Takes: ${s.animals ? 'monsters and farm animals (not babies, named or tamed ones)' : 'monsters only'}, within ${COLLECT_REACH} blocks`, `Experience kept: ${s.xp ?? 0}`, `Drops into: ${outputBox(dim, at) ? '§aa chest against it' : '§7nothing yet (they stay on the ground): put a chest against it'}`, `Power: ${powerLine(dim, at)}`].join('\n');
  new ActionFormData().title('Mob Farm Collector').body(body).button(`Take the experience (${s.xp ?? 0})`).button(s.animals ? 'Monsters only' : 'Farm animals too').button('Close').show(p).then((r) => {
    if (r.canceled || r.selection == null || r.selection === 2) return;
    const all = sites(); const c = all[key] ??= { kind: COLLECTOR };
    if (r.selection === 0) { if (c.xp) { try { p.addExperience(c.xp); } catch { /* gone */ } say(p, `§aTook ${c.xp} experience`); c.xp = 0; } }
    else c.animals = !c.animals;
    saveSites(all);
  }).catch(() => {});
}
system.runInterval(() => {
  for (const { key, v, dim, at } of siteList(COLLECTOR)) {
    if (!loaded(dim, at, COLLECTOR)) continue;
    const mid = { x: at.x + 0.5, y: at.y + 0.5, z: at.z + 0.5 }; let mobs;
    try { mobs = dim.getEntities({ location: mid, maxDistance: COLLECT_REACH }); } catch { continue; }
    let xp = 0;
    for (const e of mobs) {
      if (!(HOSTILE.includes(e.typeId) || (v.animals && ANIMALS.includes(e.typeId)))) continue;
      try { if (e.nameTag || e.getComponent('minecraft:is_tamed') || e.getComponent('minecraft:is_baby')) continue; } catch { continue; }
      if (!usePower(dim, at, COST_POWER.mob)) break;
      try { e.kill(); xp += xpOf(e.typeId); } catch { /* gone */ }
    }
    if (xp) patch(key, (s) => { s.xp = (s.xp ?? 0) + xp; });
    // (A moment later, the drops gathered in.)
    system.runTimeout(() => {
      const box = outputBox(dim, at); let near; try { near = dim.getEntities({ location: mid, maxDistance: COLLECT_REACH + 2 }); } catch { return; }
      for (const e of near) {
        if (e.typeId === 'minecraft:xp_orb') { try { e.remove(); } catch { /* gone */ } continue; }
        if (e.typeId !== 'minecraft:item' || !box) continue;
        try { const it = e.getComponent('minecraft:item')?.itemStack; if (!it) continue; const left = box.addItem(it); if (!left) e.remove(); } catch { /* gone */ }
      }
    }, 5);
  }
}, 40);

// A generator at work: sparks while its batteries hold power.
system.runInterval(() => {
  const c = charges(); const seen = new Set();
  for (const key of Object.keys(c)) {
    if (!(c[key] > 0)) continue;
    const i = key.lastIndexOf(':'); const dim = world.getDimension(key.slice(0, i)); if (!dim) continue;
    const [x, y, z] = key.slice(i + 1).split(',').map(Number);
    for (const g of nbOf({ x, y, z })) {
      const gk = keyOf(dim, g); if (seen.has(gk) || typeAtIn(dim)(g.x, g.y, g.z) !== GENERATOR) continue; seen.add(gk);
      try { dim.spawnParticle('minecraft:electric_spark_particle', { x: g.x + 0.5, y: g.y + 1, z: g.z + 0.5 }); } catch { /* unloaded */ }
    }
  }
}, 40);

// ---------- the office: the computer's link to the rest, and chairs to sit on ----------
const computerApi = {
  siteOf: (dim, at) => sites()[keyOf(dim, at)] ?? { kind: COMPUTER },
  saveSite: (dim, at, site) => { const all = sites(); all[keyOf(dim, at)] = { ...site, kind: COMPUTER }; saveSites(all); },
  powerAt, usePower, allSites: sites, charges, patchSite: (key, f) => patch(key, f),
};
/** Sitting: an invisible seat on the chair, ridden. */
function sit(p, dim, at) {
  const mid = { x: at.x + 0.5, y: at.y + 0.35, z: at.z + 0.5 };
  let seat; try { seat = dim.getEntities({ location: mid, maxDistance: 0.6, type: SEAT })[0]; } catch { seat = undefined; }
  try { seat ??= dim.spawnEntity(SEAT, mid); } catch { return; }
  seatsOut.add(seat);
  try { if (seat.getComponent('minecraft:rideable')?.addRider(p)) say(p, '§7Sitting (jump or sneak to stand)'); } catch { /* left */ }
}
// Seats nobody's on, or whose chair is gone, are cleared away (those set out now, and any left from before).
const seatsOut = new Set();
system.runInterval(() => {
  const found = new Set(seatsOut);
  for (const id of ['minecraft:overworld', 'minecraft:nether', 'minecraft:the_end']) { try { for (const e of world.getDimension(id)?.getEntities({ type: SEAT }) ?? []) found.add(e); } catch { /* none */ } }
  {
    for (const e of found) {
      if (!e.isValid && e.isValid !== undefined) { seatsOut.delete(e); continue; } const dim = e.dimension;
      let riders = 0; try { riders = e.getComponent('minecraft:rideable')?.getRiders().length ?? 0; } catch { /* none */ }
      const under = typeAtIn(dim)(Math.floor(e.location.x), Math.floor(e.location.y), Math.floor(e.location.z));
      if (!riders || under !== CHAIR) { try { e.remove(); } catch { /* gone */ } seatsOut.delete(e); }
    }
  }
}, 20);

// ---------- the phone: used, its home screen; used on a Battery, charged from it ----------
const charging = new Map(); // player id → tick (so the same press doesn't open the phone too)
function chargePhone(p, dim, at) {
  charging.set(p.id, system.currentTick);
  const c = charges(); const key = keyOf(dim, at); let it; try { it = p.getComponent('minecraft:equippable').getEquipment(EquipmentSlot.Mainhand); } catch { return; }
  const now = phoneCharge(it); const room = PHONE_MAX - now; const take = Math.min(room, Math.floor(c[key] ?? 0));
  if (room <= 0) { say(p, '§7The phone is fully charged'); return; }
  if (take <= 0) { say(p, '§cThis battery is empty'); return; }
  c[key] -= take; saveCharges(c); setPhoneCharge(p, now + take, it);
  say(p, `§aPhone charged: ${Math.round(((now + take) / PHONE_MAX) * 100)}% (${fmt(take)} from the battery)`); try { p.playSound('random.orb', { pitch: 1.6 }); } catch { /* left */ }
}
world.afterEvents.itemUse.subscribe(({ source: p, itemStack }) => {
  if (itemStack?.typeId !== PHONE || p?.typeId !== 'minecraft:player') return;
  if (system.currentTick - (charging.get(p.id) ?? -99) < 10) return;
  openPhone(p, computerApi).catch(() => {});
});
