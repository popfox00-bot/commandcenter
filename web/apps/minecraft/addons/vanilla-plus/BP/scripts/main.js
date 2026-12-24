// Vanilla Plus (Minecraft Bedrock, Script API): everyday improvements that keep the game's feel.
//
// Vein miner (sneak to take a whole ore vein or tree), auto-replant and right-click harvest, tool swap when a tool
// breaks, the building wand, hammers and excavators (3 × 3), the magnet ring, a death chest with a waypoint, a
// backpack opened from your hand (a menu; its contents kept whole), waystones, elevator blocks, a coordinates line while holding a compass (and the
// time with a clock), swapping armor with an armor stand, the animal feeder, and the mob net.
import { world, system, ItemStack, EquipmentSlot, GameMode, LocationWaypoint, WaypointTexture, StructureSaveMode } from '@minecraft/server';
import { ActionFormData, ModalFormData } from '@minecraft/server-ui';
import { NS, CROPS, BIG_TOOLS, UNBREAKABLE, WAND, MAGNET, LENS, BACKPACK, LARGE_BACKPACK, BACKPACK_SLOTS, BACKPACK_ENTITY, NET, WAYSTONE, ELEVATOR, FEEDER, MAGNET_RANGE, ELEVATOR_RANGE, FEED, FEEDER_RANGE, NET_REFUSES } from './data.js';
import { itemName, fitInto, isOre, isLog, veinFrom, square, ripe, wandSpots, nextElevator, waystoneCost, hudLine, clockOf, biomeName, feederPick } from './logic.js';

const K = (s) => `${NS}:${s}`;
const eq = (p) => p.getComponent('minecraft:equippable');
const get = (p, slot) => { try { return eq(p)?.getEquipment(slot); } catch { return undefined; } };
const put = (p, slot, item) => { try { eq(p)?.setEquipment(slot, item); } catch { /* gone */ } };
const inv = (p) => { try { return p.getComponent('minecraft:inventory')?.container; } catch { return undefined; } };
const say = (p, text) => { try { p.onScreenDisplay.setActionBar(text); } catch { /* gone */ } };
const creative = (p) => { try { return p.getGameMode() === GameMode.Creative; } catch { return false; } };
const floor = (l) => ({ x: Math.floor(l.x), y: Math.floor(l.y), z: Math.floor(l.z) });
const typeAtIn = (dim) => (x, y, z) => { try { return dim.getBlock({ x, y, z })?.typeId ?? 'minecraft:air'; } catch { return 'minecraft:air'; } };
const readJSON = (k, d) => { try { return JSON.parse(world.getDynamicProperty(k) ?? 'null') ?? d; } catch { return d; } };
const writeJSON = (k, v) => { try { world.setDynamicProperty(k, JSON.stringify(v)); } catch { /* full */ } };
const BIG = Object.fromEntries(BIG_TOOLS.map((t) => [K(t.id), t]));

/** Wear a tool by `n` uses (Unbreaking spares some); → the tool, or undefined if it broke. */
function wear(p, tool, n) {
  if (!tool || creative(p)) return tool;
  const dur = tool.getComponent?.('minecraft:durability'); if (!dur) return tool;
  let unb = 0; try { unb = tool.getComponent('minecraft:enchantable')?.getEnchantment('unbreaking')?.level ?? 0; } catch { /* none */ }
  let used = 0; for (let i = 0; i < n; i++) if (Math.random() < 1 / (unb + 1)) used++;
  if (dur.damage + used >= dur.maxDurability) { try { p.playSound('random.break'); } catch { /* left */ } return undefined; }
  dur.damage += used; return tool;
}
const destroy = (dim, l) => { try { dim.runCommand(`setblock ${l.x} ${l.y} ${l.z} air destroy`); } catch { /* unloaded */ } };

// ---------- mining: the vein miner, hammers and excavators; farming: replanting ----------

world.afterEvents.playerBreakBlock.subscribe(({ player: p, block, brokenBlockPermutation: perm, itemStackBeforeBreak: tool }) => {
  const type = perm?.type?.id; const dim = p.dimension; const at = { x: block.location.x, y: block.location.y, z: block.location.z };
  const tid = tool?.typeId ?? '';
  // Vein miner: sneaking with a pickaxe on an ore, or an axe on a log, takes every touching block of it.
  if (p.isSneaking && ((isOre(type) && tid.endsWith('pickaxe')) || (isLog(type) && tid.endsWith('_axe')))) {
    const vein = veinFrom(at, type, typeAtIn(dim));
    let t = tool; let done = 0;
    for (const q of vein) { t = wear(p, t, 1); destroy(dim, q); done++; if (!t) break; }
    put(p, EquipmentSlot.Mainhand, t);
    if (done) say(p, `§7Vein: ${done + 1} blocks`);
    return;
  }
  // Hammers (pickaxe blocks) and excavators (shovel blocks): the 3 × 3 across the face (sneak for one block).
  const big = BIG[tid];
  if (big && !p.isSneaking) {
    const tag = big.kind === 'pickaxe' ? 'minecraft:is_pickaxe_item_destructible' : 'minecraft:is_shovel_item_destructible';
    let t = tool;
    for (const q of square(at, p.getViewDirection())) {
      let b; try { b = dim.getBlock(q); } catch { continue; }
      if (!b || b.typeId === 'minecraft:air' || b.isLiquid || UNBREAKABLE.includes(b.typeId) || !b.hasTag(tag)) continue;
      t = wear(p, t, 1); destroy(dim, q); if (!t) break;
    }
    put(p, EquipmentSlot.Mainhand, t);
    return;
  }
  // Auto-replant: a ripe crop harvested is planted again from what it dropped.
  const crop = ripe(type, (s) => { try { return perm.getState(s); } catch { return undefined; } });
  if (crop) system.runTimeout(() => replant(dim, at, type, crop), 1);
});

/** Plant `type` again at `at`, taking one seed from the drops lying there (or the nearest player's pockets). */
function replant(dim, at, type, crop) {
  let b; try { b = dim.getBlock(at); } catch { return; }
  if (!b || b.typeId !== 'minecraft:air') return;
  let items = []; try { items = dim.getEntities({ location: { x: at.x + 0.5, y: at.y + 0.5, z: at.z + 0.5 }, maxDistance: 2, type: 'minecraft:item' }); } catch { /* none */ }
  for (const e of items) {
    let stack; try { stack = e.getComponent('minecraft:item')?.itemStack; } catch { continue; }
    if (stack?.typeId !== crop.seed) continue;
    try { e.remove(); if (stack.amount > 1) { stack.amount -= 1; dim.spawnItem(stack, e.location); } } catch { /* gone */ }
    try { b.setType(type); } catch { /* left */ }
    return;
  }
}

// Right-click a ripe crop (not holding bone meal) to harvest it in place.
world.beforeEvents.playerInteractWithBlock.subscribe((ev) => {
  const { player: p, block, itemStack } = ev; const type = block?.typeId;
  if (!ev.isFirstEvent) return;
  if (itemStack?.typeId === WAND || itemStack?.typeId === NET) return; // (theirs, below)
  if (type === WAYSTONE || type === FEEDER) return;
  if (itemStack?.typeId === 'minecraft:bone_meal') return;
  const crop = ripe(type, (s) => { try { return block.permutation.getState(s); } catch { return undefined; } });
  if (!crop) return;
  ev.cancel = true;
  const dim = block.dimension; const at = { x: block.location.x, y: block.location.y, z: block.location.z };
  system.run(() => { destroy(dim, at); system.runTimeout(() => replant(dim, at, type, crop), 1); try { p.playSound('item.bone_meal.use'); } catch { /* left */ } });
});

// ---------- tool swap: a tool breaking brings up the next of its kind from your inventory ----------

const KINDS = ['_pickaxe', '_axe', '_shovel', '_hoe', '_sword', 'hammer', 'excavator'];
const kindOf = (t) => KINDS.find((k) => t?.endsWith(k)) ?? null;
const held = new Map(); // player id → { slot, type, worn }
system.runInterval(() => {
  for (const p of world.getAllPlayers()) {
    const c = inv(p); if (!c) continue;
    const slot = p.selectedSlotIndex; const now = c.getItem(slot); const was = held.get(p.id);
    if (was && was.slot === slot && !now && was.worn) {
      // (It broke: the next tool of its kind, the same item first, comes to the hand.)
      let best = -1;
      for (let i = 0; i < c.size; i++) { const it = c.getItem(i); if (!it || i === slot) continue; if (it.typeId === was.type) { best = i; break; } if (best < 0 && kindOf(it.typeId) === kindOf(was.type)) best = i; }
      if (best >= 0) { const it = c.getItem(best); c.setItem(best, undefined); c.setItem(slot, it); say(p, `§7Tool swapped in: ${it.typeId.split(':')[1].replace(/_/g, ' ')}`); }
    }
    let worn = false; try { const d = now?.getComponent('minecraft:durability'); worn = !!d && kindOf(now.typeId) && d.maxDurability - d.damage <= 2; } catch { /* none */ }
    held.set(p.id, { slot, type: now?.typeId, worn });
  }
}, 2);

// ---------- the building wand: a 3 × 3 (sneak: 5 × 5) of the block clicked, laid on its face ----------

world.beforeEvents.playerInteractWithBlock.subscribe((ev) => {
  if (ev.itemStack?.typeId !== WAND || !ev.isFirstEvent) return;
  ev.cancel = true;
  const { player: p, block, blockFace } = ev; const dim = block.dimension; const at = { x: block.location.x, y: block.location.y, z: block.location.z };
  const radius = p.isSneaking ? 2 : 1;
  system.run(() => {
    let perm; let itemType; try { perm = block.permutation; itemType = block.getItemStack(1)?.typeId ?? block.typeId; } catch { return; }
    const spots = wandSpots(at, blockFace, radius, typeAtIn(dim));
    const c = inv(p); const free = creative(p);
    let have = 0; if (!free && c) for (let i = 0; i < c.size; i++) { const it = c.getItem(i); if (it?.typeId === itemType) have += it.amount; }
    const n = free ? spots.length : Math.min(spots.length, have);
    for (let k = 0; k < n; k++) { try { dim.getBlock(spots[k]).setPermutation(perm); } catch { /* unloaded */ } }
    let left = free ? 0 : n;
    for (let i = 0; c && left > 0 && i < c.size; i++) { const it = c.getItem(i); if (it?.typeId !== itemType) continue; const take = Math.min(left, it.amount); left -= take; if (take === it.amount) c.setItem(i, undefined); else { it.amount -= take; c.setItem(i, it); } }
    say(p, n ? `§7Placed ${n}` : spots.length ? '§7None of that block in your inventory' : '§7No room to build there');
  });
});

// ---------- the magnet ring (anywhere in your inventory; sneak to pause) ----------

const hasMagnet = new Map();
system.runInterval(() => {
  for (const p of world.getAllPlayers()) {
    const c = inv(p); let has = false;
    if (c) for (let i = 0; i < c.size && !has; i++) if (c.getItem(i)?.typeId === MAGNET) has = true;
    if (get(p, EquipmentSlot.Offhand)?.typeId === MAGNET) has = true;
    hasMagnet.set(p.id, has);
  }
}, 20);
system.runInterval(() => {
  for (const p of world.getAllPlayers()) {
    if (!hasMagnet.get(p.id) || p.isSneaking) continue;
    for (const type of ['minecraft:item', 'minecraft:xp_orb']) {
      let near = []; try { near = p.dimension.getEntities({ location: p.location, maxDistance: MAGNET_RANGE, type }); } catch { /* none */ }
      for (const e of near) { try { e.teleport(p.location); } catch { /* gone */ } }
    }
  }
}, 4);

// ---------- the death chest: what you drop is kept in a chest where you fell, and a marker leads back ----------

world.afterEvents.entityDie.subscribe(({ deadEntity: p }) => {
  if (p?.typeId !== 'minecraft:player') return;
  const dim = p.dimension; const loc = { ...p.location };
  system.runTimeout(() => {
    let items = []; try { items = dim.getEntities({ location: loc, maxDistance: 5, type: 'minecraft:item' }); } catch { /* none */ }
    if (!items.length) return;
    // (A chest on the first free block up from where you fell; a second beside it if the first fills.)
    let base = floor(loc); base.y = Math.max(base.y, dim.heightRange?.min ?? -64);
    for (let i = 0; i < 6; i++) { if (typeAtIn(dim)(base.x, base.y, base.z) === 'minecraft:air') break; base = { ...base, y: base.y + 1 }; }
    const chests = [];
    // (Read the block again once it's a chest: the one fetched before is still the air it was.)
    const chestAt = (l) => { dim.getBlock(l).setType('minecraft:chest'); return dim.getBlock(l).getComponent('minecraft:inventory').container; };
    try { chests.push(chestAt(base)); } catch { return; }
    for (const e of items) {
      let stack; try { stack = e.getComponent('minecraft:item')?.itemStack; } catch { continue; } if (!stack) continue;
      let left = chests.at(-1).addItem(stack);
      if (left && chests.length < 2) { try { chests.push(chestAt({ ...base, x: base.x + 1 })); left = chests.at(-1).addItem(left); } catch { /* no room */ } }
      if (!left) { try { e.remove(); } catch { /* gone */ } }
    }
    try { p.setDynamicProperty(K('death'), JSON.stringify({ ...base, dim: dim.id })); } catch { /* gone */ }
  }, 1);
});
const deathMarks = new Map();
world.afterEvents.playerSpawn.subscribe(({ player: p, initialSpawn }) => {
  let d = null; try { d = JSON.parse(p.getDynamicProperty(K('death')) ?? 'null'); } catch { d = null; }
  if (!d || initialSpawn) return;
  say(p, `§6Your things are in a chest at ${d.x}, ${d.y}, ${d.z}`);
  try {
    const wp = new LocationWaypoint({ dimension: world.getDimension(d.dim), x: d.x + 0.5, y: d.y + 0.5, z: d.z + 0.5 }, { textureBoundsList: [{ lowerBound: 0, texture: WaypointTexture.SmallStar }] }, { red: 1, green: 0.3, blue: 0.3 });
    p.locatorBar.addWaypoint(wp); deathMarks.set(p.id, { wp, ...d });
  } catch { /* locator bar off */ }
});
system.runInterval(() => {
  for (const p of world.getAllPlayers()) {
    const m = deathMarks.get(p.id); if (!m || p.dimension.id !== m.dim) continue;
    if (Math.hypot(p.location.x - m.x, p.location.y - m.y, p.location.z - m.z) < 3) {
      try { p.locatorBar.removeWaypoint(m.wp); } catch { /* gone */ }
      deathMarks.delete(p.id); try { p.setDynamicProperty(K('death'), undefined); } catch { /* gone */ }
    }
  }
}, 40);

// ---------- backpacks: use one from your hand to open it (a menu); what's inside is kept whole ----------
// Add-ons can't open the chest screen from an item, so it's a menu: tap an item to take it out, "Put in…" to move
// things in. The contents live in a hidden container (an entity), loaded at the top of your column of the world
// while the menu is open (nothing else is up there to be caught with it) and saved as a structure when it closes,
// so every item keeps everything about it: enchantments, durability, names, a shulker box's contents.

const isBag = (t) => t === BACKPACK || t === LARGE_BACKPACK;
const bagSpot = (p) => ({ x: Math.floor(p.location.x), y: (p.dimension.heightRange?.max ?? 320) - 2, z: Math.floor(p.location.z) });
const open = new Map(); // player id → { e, bid, size }
function loadBag(p, bid) {
  const at = bagSpot(p); const name = `${NS}:bp_${bid}`;
  try {
    if (world.structureManager.get(name)) {
      world.structureManager.place(name, p.dimension, at, { includeBlocks: false, includeEntities: true }); world.structureManager.delete(name);
      const e = p.dimension.getEntities({ location: { x: at.x + 0.5, y: at.y, z: at.z + 0.5 }, maxDistance: 3, type: BACKPACK_ENTITY }).find((x) => x.getDynamicProperty(K('bp')) === bid);
      if (e) { e.teleport({ x: at.x + 0.5, y: at.y, z: at.z + 0.5 }); return e; }
    }
  } catch { /* a fresh one */ }
  const e = p.dimension.spawnEntity(BACKPACK_ENTITY, { x: at.x + 0.5, y: at.y, z: at.z + 0.5 }); e.setDynamicProperty(K('bp'), bid); return e;
}
function saveBag(p) {
  const o = open.get(p.id); if (!o) return; open.delete(p.id);
  const name = `${NS}:bp_${o.bid}`; let stacks = 0;
  try { const c = o.e.getComponent('minecraft:inventory').container; for (let i = 0; i < c.size; i++) if (c.getItem(i)) stacks++; } catch { /* gone */ }
  try { if (world.structureManager.get(name)) world.structureManager.delete(name); } catch { /* none */ }
  try { const l = floor(o.e.location); world.structureManager.createFromWorld(name, o.e.dimension, l, l, { includeBlocks: false, includeEntities: true, saveMode: StructureSaveMode.World }); } catch { say(p, '§cCouldn\'t save the backpack'); return; }
  try { o.e.remove(); } catch { /* gone */ }
  // (The backpack item shows how full it is.)
  const c = inv(p);
  for (let i = 0; c && i < c.size; i++) { const it = c.getItem(i); if (isBag(it?.typeId) && it.getDynamicProperty(K('bp')) === o.bid) { it.setLore([`§7${stacks}/${o.size} slots used`, '§8Use it to open']); c.setItem(i, it); break; } }
}
/** Move what's in slot `from` of container `a` into container `b` (its first `size` slots); → how many didn't fit. */
function moveInto(a, from, b, size) {
  const it = a.getItem(from); if (!it) return 0;
  const plan = fitInto(size, it.amount, (i) => b.getItem(i), (i) => { const t = b.getItem(i); return t && t.typeId === it.typeId && (t.isStackableWith?.(it) ?? true) ? (t.maxAmount ?? 64) - t.amount : 0; });
  let moved = 0;
  for (const { slot, count } of plan) {
    const there = b.getItem(slot);
    if (there) { there.amount += count; b.setItem(slot, there); } else { const copy = it.clone ? it.clone() : it; copy.amount = count; b.setItem(slot, copy); }
    moved += count;
  }
  const left = it.amount - moved;
  if (left > 0) { it.amount = left; a.setItem(from, it); } else a.setItem(from, undefined);
  return left;
}
function bagMenu(p) {
  const o = open.get(p.id); if (!o) return;
  const c = o.e.getComponent('minecraft:inventory').container; const slots = [];
  for (let i = 0; i < o.size; i++) if (c.getItem(i)) slots.push(i);
  const form = new ActionFormData().title(`${o.size > 27 ? 'Large Backpack' : 'Backpack'} (${slots.length}/${o.size})`).body(slots.length ? 'Tap an item to take it out.' : 'Empty: put things in.');
  form.button('§2Put in…');
  for (const i of slots) { const it = c.getItem(i); let ench = false; try { ench = (it.getComponent('minecraft:enchantable')?.getEnchantments?.() ?? []).length > 0; } catch { /* none */ } form.button(`${itemName(it.typeId, it.nameTag)}${ench ? ' §d✦' : ''}\n§8×${it.amount}`); }
  form.show(p).then((r) => {
    if (r.canceled || r.selection == null) { saveBag(p); return; }
    if (r.selection === 0) { putMenu(p); return; }
    const slot = slots[r.selection - 1]; const mine = inv(p);
    if (mine && moveInto(c, slot, mine, mine.size) > 0) say(p, '§7Your inventory is full');
    bagMenu(p);
  }).catch(() => saveBag(p));
}
function putMenu(p) {
  const o = open.get(p.id); if (!o) return;
  const mine = inv(p); const bag = o.e.getComponent('minecraft:inventory').container; const slots = [];
  for (let i = 0; mine && i < mine.size; i++) { const it = mine.getItem(i); if (it && !isBag(it.typeId)) slots.push(i); }
  const form = new ActionFormData().title('Put in…').body('Tap an item to put it in the backpack.');
  form.button('§2Everything (not your hotbar)'); form.button('§7Back');
  for (const i of slots) { const it = mine.getItem(i); form.button(`${itemName(it.typeId, it.nameTag)}\n§8×${it.amount}${i < 9 ? ' · hotbar' : ''}`); }
  form.show(p).then((r) => {
    if (r.canceled || r.selection == null) { saveBag(p); return; }
    if (r.selection === 0) { let full = false; for (const i of slots) if (i >= 9 && moveInto(mine, i, bag, o.size) > 0) full = true; if (full) say(p, '§7The backpack is full'); }
    else if (r.selection >= 2 && moveInto(mine, slots[r.selection - 2], bag, o.size) > 0) say(p, '§7The backpack is full');
    bagMenu(p);
  }).catch(() => saveBag(p));
}
world.afterEvents.itemUse.subscribe(({ source: p, itemStack }) => {
  if (!isBag(itemStack?.typeId) || p?.typeId !== 'minecraft:player' || open.has(p.id)) return;
  let bid = itemStack.getDynamicProperty(K('bp'));
  if (!bid) { bid = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`; itemStack.setDynamicProperty(K('bp'), bid); put(p, EquipmentSlot.Mainhand, itemStack); }
  let e; try { e = loadBag(p, bid); } catch { say(p, '§cCouldn\'t open it here'); return; }
  open.set(p.id, { e, bid, size: BACKPACK_SLOTS[itemStack.typeId] });
  try { p.playSound('armor.equip_leather'); } catch { /* left */ }
  bagMenu(p);
});
// (A backpack set down by the first version: hit it and it packs up into its item, contents kept.)
world.afterEvents.entityHitEntity.subscribe(({ damagingEntity: p, hitEntity: e }) => {
  if (p?.typeId !== 'minecraft:player' || e?.typeId !== BACKPACK_ENTITY) return;
  const bid = e.getDynamicProperty(K('bp')) ?? `${Date.now().toString(36)}`; const name = `${NS}:bp_${bid}`;
  try { if (world.structureManager.get(name)) world.structureManager.delete(name); } catch { /* none */ }
  try { const l = floor(e.location); world.structureManager.createFromWorld(name, e.dimension, l, l, { includeBlocks: false, includeEntities: true, saveMode: StructureSaveMode.World }); } catch { return; }
  try { e.remove(); } catch { /* gone */ }
  const item = new ItemStack(BACKPACK); item.setDynamicProperty(K('bp'), bid); item.setLore(['§8Use it to open']);
  const left = inv(p)?.addItem(item); if (left) p.dimension.spawnItem(left, p.location);
});
// (Leaving with a backpack open: it's saved all the same.)
world.afterEvents.playerLeave.subscribe(({ playerId }) => {
  const o = open.get(playerId); if (!o) return; open.delete(playerId);
  const name = `${NS}:bp_${o.bid}`;
  try { if (world.structureManager.get(name)) world.structureManager.delete(name); const l = floor(o.e.location); world.structureManager.createFromWorld(name, o.e.dimension, l, l, { includeBlocks: false, includeEntities: true, saveMode: StructureSaveMode.World }); o.e.remove(); } catch { /* kept up there */ }
});

// ---------- waystones: name one when you place it; use one to travel to any other (a few levels) ----------

const WAYS = K('waystones');
const wayKey = (w) => `${w.dim}:${w.x},${w.y},${w.z}`;
world.afterEvents.playerPlaceBlock.subscribe(({ player: p, block }) => {
  if (block.typeId !== WAYSTONE) return;
  const list = readJSON(WAYS, []); const w = { x: block.location.x, y: block.location.y, z: block.location.z, dim: block.dimension.id, name: `Waystone ${list.length + 1}` };
  list.push(w); writeJSON(WAYS, list);
  new ModalFormData().title('Name this waystone').textField('Name', 'Home, Mine, Village…', { defaultValue: w.name }).show(p).then((r) => {
    if (r.canceled || !r.formValues?.[0]) return;
    const all = readJSON(WAYS, []); const mine = all.find((o) => wayKey(o) === wayKey(w)); if (mine) { mine.name = String(r.formValues[0]).slice(0, 32); writeJSON(WAYS, all); }
  }).catch(() => {});
});
world.beforeEvents.playerInteractWithBlock.subscribe((ev) => {
  if (ev.block?.typeId !== WAYSTONE || !ev.isFirstEvent) return;
  ev.cancel = true;
  const p = ev.player; const here = { x: ev.block.location.x, y: ev.block.location.y, z: ev.block.location.z, dim: ev.block.dimension.id };
  system.run(() => {
    const others = readJSON(WAYS, []).filter((w) => wayKey(w) !== wayKey(here));
    if (!others.length) { say(p, '§7No other waystones yet: place another to travel between them'); return; }
    const form = new ActionFormData().title('Waystones');
    for (const w of others) form.button(`${w.name}\n§8${w.x}, ${w.y}, ${w.z} · ${waystoneCost(here, w)} level${waystoneCost(here, w) === 1 ? '' : 's'}`);
    form.show(p).then((r) => {
      if (r.canceled || r.selection == null) return;
      const w = others[r.selection]; const cost = waystoneCost(here, w);
      if (!creative(p) && (p.level ?? 0) < cost) { say(p, `§cNeeds ${cost} levels`); return; }
      try { p.teleport({ x: w.x + 0.5, y: w.y + 1, z: w.z + 0.5 }, { dimension: world.getDimension(w.dim) }); } catch { return; }
      if (!creative(p)) { try { p.addLevels(-cost); } catch { /* left */ } }
      try { p.playSound('mob.endermen.portal'); } catch { /* left */ }
    }).catch(() => {});
  });
});
world.afterEvents.playerBreakBlock.subscribe(({ block, brokenBlockPermutation }) => {
  if (brokenBlockPermutation?.type?.id !== WAYSTONE) return;
  const gone = { x: block.location.x, y: block.location.y, z: block.location.z, dim: block.dimension.id };
  writeJSON(WAYS, readJSON(WAYS, []).filter((w) => wayKey(w) !== wayKey(gone)));
});

// ---------- elevator blocks: jump on one to go to the next above, sneak to go to the next below ----------

world.afterEvents.playerButtonInput.subscribe(({ player: p, button, newButtonState }) => {
  if (newButtonState !== 'Pressed' || (button !== 'Jump' && button !== 'Sneak')) return;
  const f = floor(p.location); const dim = p.dimension; const typeAt = typeAtIn(dim);
  if (typeAt(f.x, f.y - 1, f.z) !== ELEVATOR) return;
  const y = nextElevator(f.x, f.y - 1, f.z, button === 'Jump' ? 1 : -1, typeAt, ELEVATOR, ELEVATOR_RANGE);
  if (y == null) return;
  try { p.teleport({ x: p.location.x, y: y + 1, z: p.location.z }); p.playSound('mob.endermen.portal', { pitch: 1.6 }); } catch { /* left */ }
});

// ---------- the coordinates line (holding a compass; the time too with a clock) ----------

system.runInterval(() => {
  for (const p of world.getAllPlayers()) {
    const hands = [get(p, EquipmentSlot.Mainhand)?.typeId, get(p, EquipmentSlot.Offhand)?.typeId];
    const compass = hands.some((t) => t === 'minecraft:compass' || t === 'minecraft:recovery_compass'); const clock = hands.includes('minecraft:clock');
    if (!compass && !clock) continue;
    let time = null; if (clock) { try { time = clockOf(world.getTimeOfDay(), world.getDay()); } catch { /* left */ } }
    if (!compass) { say(p, `§f${time}`); continue; }
    let biome = null; try { biome = biomeName(p.dimension.getBiome(p.location)?.id); } catch { /* left */ }
    say(p, hudLine(p.location, p.getViewDirection(), biome, time));
  }
}, 10);

// ---------- armor stands: sneak and use one with an empty hand to swap armor with it ----------

world.beforeEvents.playerInteractWithEntity.subscribe((ev) => {
  const { player: p, target } = ev;
  if (target?.typeId !== 'minecraft:armor_stand' || !p.isSneaking || ev.itemStack) return;
  ev.cancel = true;
  system.run(() => {
    const theirs = target.getComponent?.('minecraft:equippable');
    if (!theirs) { say(p, '§7This game can\'t swap armor with a stand'); return; }
    for (const slot of [EquipmentSlot.Head, EquipmentSlot.Chest, EquipmentSlot.Legs, EquipmentSlot.Feet]) {
      const a = get(p, slot); const b = theirs.getEquipment(slot);
      put(p, slot, b); theirs.setEquipment(slot, a);
    }
    try { p.playSound('armor.equip_generic'); } catch { /* left */ }
  });
});

// ---------- the animal feeder: give it food, and it breeds the animals around it ----------

const FEEDERS = K('feeders');
const FOODS = new Set(Object.values(FEED).flat());
world.beforeEvents.playerInteractWithBlock.subscribe((ev) => {
  if (ev.block?.typeId !== FEEDER || !ev.isFirstEvent) return;
  ev.cancel = true;
  const p = ev.player; const key = wayKey({ x: ev.block.location.x, y: ev.block.location.y, z: ev.block.location.z, dim: ev.block.dimension.id }); const item = ev.itemStack;
  system.run(() => {
    const all = readJSON(FEEDERS, {}); const f = all[key] ?? { food: {} };
    if (item && FOODS.has(item.typeId)) {
      f.food[item.typeId] = (f.food[item.typeId] ?? 0) + item.amount; all[key] = f; writeJSON(FEEDERS, all);
      put(p, EquipmentSlot.Mainhand, undefined); try { p.playSound('random.pop'); } catch { /* left */ }
    }
    const list = Object.entries(f.food).filter(([, n]) => n > 0).map(([t, n]) => `${n} ${t.split(':')[1].replace(/_/g, ' ')}`).join(', ');
    say(p, list ? `§7Feeder: ${list}` : '§7Feeder: empty (give it wheat, carrots, seeds…)');
  });
});
world.afterEvents.playerBreakBlock.subscribe(({ block, brokenBlockPermutation }) => {
  if (brokenBlockPermutation?.type?.id !== FEEDER) return;
  const key = wayKey({ x: block.location.x, y: block.location.y, z: block.location.z, dim: block.dimension.id });
  const all = readJSON(FEEDERS, {}); const f = all[key]; if (!f) return;
  for (const [t, n] of Object.entries(f.food)) for (let left = n; left > 0; left -= 64) { try { block.dimension.spawnItem(new ItemStack(t, Math.min(64, left)), block.location); } catch { /* left */ } }
  delete all[key]; writeJSON(FEEDERS, all);
});
system.runInterval(() => {
  const all = readJSON(FEEDERS, {}); let changed = false;
  for (const [key, f] of Object.entries(all)) {
    const [dimId, xyz] = [key.slice(0, key.lastIndexOf(':')), key.slice(key.lastIndexOf(':') + 1)]; const [x, y, z] = xyz.split(',').map(Number);
    const dim = world.getDimension(dimId); if (!dim) continue;
    let near = []; try { near = dim.getEntities({ location: { x: x + 0.5, y, z: z + 0.5 }, maxDistance: FEEDER_RANGE }); } catch { continue; }
    const counts = {};
    for (const e of near) { if (!FEED[e.typeId]) continue; const c = counts[e.typeId] ??= { adults: 0, all: 0, one: e }; c.all++; let baby = false; try { baby = !!e.getComponent('minecraft:is_baby'); } catch { /* adult */ } if (!baby) c.adults++; }
    const pick = feederPick(counts, f.food); if (!pick) continue;
    const at = counts[pick.type].one.location;
    try { dim.spawnEntity(`${pick.type}<minecraft:entity_born>`, at); dim.spawnParticle('minecraft:heart_particle', { x: at.x, y: at.y + 1, z: at.z }); } catch { continue; }
    f.food[pick.food] -= 2; changed = true;
  }
  if (changed) writeJSON(FEEDERS, all);
}, 200);

// ---------- the mob net: use it on a creature to catch it (all of it kept), on a block to let it out ----------

world.beforeEvents.playerInteractWithEntity.subscribe((ev) => {
  const { player: p, target, itemStack: net } = ev;
  if (net?.typeId !== NET || net.getDynamicProperty(K('caught'))) return;
  ev.cancel = true;
  system.run(() => {
    let monster = false; try { monster = !!target.getComponent('minecraft:type_family')?.hasTypeFamily('monster'); } catch { /* none */ }
    if (monster || NET_REFUSES.includes(target.typeId)) { say(p, '§7The net won\'t hold that'); return; }
    const name = `${NS}:net_${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`; const l = floor(target.location);
    try { world.structureManager.createFromWorld(name, target.dimension, l, l, { includeBlocks: false, includeEntities: true, saveMode: StructureSaveMode.World }); } catch { say(p, '§cCouldn\'t catch it here'); return; }
    const label = (target.nameTag || target.typeId.split(':')[1].replace(/_/g, ' '));
    try { target.remove(); } catch { /* gone */ }
    const full = new ItemStack(NET); full.setDynamicProperty(K('caught'), name); full.setDynamicProperty(K('what'), label); full.setLore([`§7Holds: ${label}`, '§8Use it on a block to let it out']);
    put(p, EquipmentSlot.Mainhand, full); try { p.playSound('random.pop'); } catch { /* left */ }
  });
});
world.beforeEvents.playerInteractWithBlock.subscribe((ev) => {
  const net = ev.itemStack; if (net?.typeId !== NET || !ev.isFirstEvent) return;
  const name = net.getDynamicProperty(K('caught')); if (!name) return;
  ev.cancel = true;
  const p = ev.player; const dim = ev.block.dimension; const at = { x: ev.block.location.x, y: ev.block.location.y + 1, z: ev.block.location.z };
  system.run(() => {
    try { world.structureManager.place(name, dim, at, { includeBlocks: false, includeEntities: true }); world.structureManager.delete(name); } catch { say(p, '§cCouldn\'t let it out here'); return; }
    put(p, EquipmentSlot.Mainhand, new ItemStack(NET)); say(p, `§7Let out: ${net.getDynamicProperty(K('what')) ?? 'it'}`);
  });
});

// ---------- full-bright: the lens switches it on and off (remembered); night vision kept up, never flickering ----------

world.afterEvents.itemUse.subscribe(({ source: p, itemStack }) => {
  if (itemStack?.typeId !== LENS || p?.typeId !== 'minecraft:player') return;
  const on = !p.getDynamicProperty(K('bright')); p.setDynamicProperty(K('bright'), on || undefined);
  if (!on) { try { if ((p.getEffect('night_vision')?.duration ?? 0) <= 400) p.removeEffect('night_vision'); } catch { /* left */ } }
  say(p, on ? '§eFull-bright on' : '§7Full-bright off'); try { p.playSound(on ? 'random.orb' : 'random.click'); } catch { /* left */ }
});
system.runInterval(() => {
  for (const p of world.getAllPlayers()) {
    if (!p.getDynamicProperty?.(K('bright'))) continue;
    try { if ((p.getEffect('night_vision')?.duration ?? 0) < 300) p.addEffect('night_vision', 400, { showParticles: false }); } catch { /* left */ }
  }
}, 20);

world.afterEvents.playerLeave.subscribe(({ playerId }) => { held.delete(playerId); hasMagnet.delete(playerId); deathMarks.delete(playerId); });
