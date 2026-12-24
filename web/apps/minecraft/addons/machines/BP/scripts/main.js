// Machines (Minecraft Bedrock, Script API): the 3D Printer, and the Generator that powers it.
//
// Give a printer Raw Material Filament (use it holding filament), and the item to copy (use it holding one: it keeps
// that one as the original). With a Generator against one of its sides (only a generator powers it, not redstone),
// use it with an empty hand to print copies: each takes filament by how rare the item is. Armor, tools, weapons and
// other gear, anything enchanted, nether stars, enchanted golden apples, enchanted books, beacons, the dragon egg,
// elytra and carriers of items (shulker boxes, bundles) can't be printed. The original is kept whole in a hidden
// container high above the printer (so a copy is exact: a potion's kind, a banner's pattern, a dye's colour).
import { world, system, ItemStack, EquipmentSlot } from '@minecraft/server';
import { ActionFormData } from '@minecraft/server-ui';
import { NS, PRINTER, GENERATOR, FILAMENT, HOLDER, FILAMENT_MAX } from './data.js';
import { cantPrint, filamentFor, copiesFor, powered } from './logic.js';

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

world.beforeEvents.playerInteractWithBlock.subscribe((ev) => {
  if (ev.block?.typeId !== PRINTER || !ev.isFirstEvent) return;
  ev.cancel = true;
  const p = ev.player; const dim = ev.block.dimension; const at = { x: ev.block.location.x, y: ev.block.location.y, z: ev.block.location.z }; const item = ev.itemStack;
  system.run(() => use(p, dim, at, item));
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
  const on = powered(at, typeAtIn(dim), GENERATOR);
  const each = original ? filamentFor(original.typeId) : 0;
  const body = [
    `Original: ${original ? name(original.typeId) : '§7none (use the printer holding what to copy)'}`,
    `Filament: ${pr.filament}/${FILAMENT_MAX}${original ? ` · ${each} a copy` : ''}`,
    `Power: ${on ? '§aon (a generator against it)' : '§cnone: put a Generator against one of its sides'}`,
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
  if (!powered(at, typeAtIn(dim), GENERATOR)) { say(p, '§cNo power: only a Generator against the printer powers it'); return; }
  const each = filamentFor(original.typeId); const n = copiesFor(pr.filament, each, wanted);
  if (!n) { say(p, `§cNot enough filament: ${each} a copy, ${pr.filament} in it`); return; }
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
  if (brokenBlockPermutation?.type?.id !== PRINTER) return;
  const dim = block.dimension; const at = { x: block.location.x, y: block.location.y, z: block.location.z }; const key = keyOf(dim, at);
  const mem = memory(dim, at, false); const it = mem?.getComponent('minecraft:inventory').container.getItem(0);
  if (it) dim.spawnItem(it, at); try { mem?.remove(); } catch { /* gone */ }
  const all = readAll(); const f = all[key]?.filament ?? 0;
  for (let left = f; left > 0; left -= 64) dim.spawnItem(new ItemStack(FILAMENT, Math.min(64, left)), at);
  delete all[key]; writeAll(all);
});
// A generator at work: sparks while a printer is against it.
system.runInterval(() => {
  for (const key of Object.keys(readAll())) {
    const i = key.lastIndexOf(':'); const dim = world.getDimension(key.slice(0, i)); if (!dim) continue;
    const [x, y, z] = key.slice(i + 1).split(',').map(Number);
    if (powered({ x, y, z }, typeAtIn(dim), GENERATOR)) { try { dim.spawnParticle('minecraft:electric_spark_particle', { x: x + 0.5, y: y + 1, z: z + 0.5 }); } catch { /* unloaded */ } }
  }
}, 40);
