// Vanilla Plus (Minecraft Bedrock, Script API): everyday improvements that keep the game's feel.
//
// Vein miner (sneak to take a whole ore vein or tree), auto-replant and right-click harvest, tool swap when a tool
// breaks, the building wand, hammers and excavators (3 × 3), the magnet ring, a death chest with a waypoint, a
// backpack opened from your hand (a menu; its contents kept whole), waystones, elevator blocks, a coordinates line while holding a compass (and the
// time with a clock), swapping armor with an armor stand, the animal feeder, the mob net, full-bright, quick stack,
// the experience bank, the chunk loader, the crop sickle, and the Spider King (summoned by a rune) with his spawner
// pickaxe.
import { UI } from './cc-guide.js'; // (the shared menu style)
import { world, system, ItemStack, EquipmentSlot, GameMode, LocationWaypoint, WaypointTexture, StructureSaveMode, CommandPermissionLevel, CustomCommandStatus, BlockPermutation } from '@minecraft/server';
import { ActionFormData, ModalFormData } from '@minecraft/server-ui';
import { NS, VEIN_CAP, TREE_CAP, CROPS, BIG_TOOLS, UNBREAKABLE, WAND, MAGNET, LENS, REPELLENT, REPEL_RANGE, HOOK, HOOK_RANGE, CHARGE, CHARGE_DEPTH, CHARGE_REACH, CHARGE_SPARES, PLANTER, SEEDS, SPRINKLER, GOLDEN_SPRINKLER, SPRINKLE, TRASH, POUCH, STACKABLE_CONTAINERS, GRAVE, XP_BANK, XP_PER_BOTTLE, CHUNK_LOADER, MAX_LOADERS, SPAWNER_PICKAXE, CAPTURED_SPAWNER, SICKLE, SPIDER_KING, BACKPACK, LARGE_BACKPACK, BACKPACK_SLOTS, BACKPACK_ENTITY, NET, WAYSTONE, ELEVATOR, FEEDER, MAGNET_RANGE, ELEVATOR_RANGE, FEED, FEEDER_RANGE, NET_REFUSES } from './data.js';
import { ICONS } from './icons.js';
import { tunnel, sowSpots, repelled, xpForLevel, levelForXp, chunkOf, chunkOutline, circleOutline, runeAt, kindsIn, itemName, fitInto, isOre, isLog, veinFrom, square, ripe, wandSpots, nextElevator, waystoneCost, hudLine, clockOf, biomeName, feederPick } from './logic.js';
import './cc-guide.js'; // (its guide book on first getting one of its items, and /instructions)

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
const writeJSON = (k, v) => { try { world.setDynamicProperty(k, JSON.stringify(v)); } catch { /* full */ } if (/graves|waystones/.test(k)) system.run(() => tellPlaces()); };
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
const destroy = (dim, l, tool) => {
  // (Another pack's block whose drops come by script, as Mining Plus's ores: that pack is told, with the tool used, so it
  // drops them; the game's own blocks drop by themselves.)
  let t; try { t = dim.getBlock(l)?.typeId; } catch { /* unloaded */ }
  if (t && !t.startsWith('minecraft:')) {
    const en = (n) => { try { return typeof tool === 'string' ? 0 : tool?.getComponent('minecraft:enchantable')?.getEnchantment(n)?.level ?? 0; } catch { return 0; } };
    try { system.sendScriptEvent('cc:mined', JSON.stringify({ dim: dim.id, x: l.x, y: l.y, z: l.z, type: t, tool: typeof tool === 'string' ? tool : tool?.typeId, fortune: en('fortune'), silk: en('silk_touch') > 0 })); } catch { /* left */ }
  }
  try { dim.runCommand(`setblock ${l.x} ${l.y} ${l.z} air destroy`); } catch { /* unloaded */ }
};

// ---------- mining: the vein miner, hammers and excavators; farming: replanting ----------

world.afterEvents.playerBreakBlock.subscribe(({ player: p, block, brokenBlockPermutation: perm, itemStackBeforeBreak: tool }) => {
  const type = perm?.type?.id; const dim = p.dimension; const at = { x: block.location.x, y: block.location.y, z: block.location.z };
  const tid = tool?.typeId ?? '';
  // Vein miner: sneaking with a pickaxe on an ore, or an axe on a log, takes every touching block of it.
  if (p.isSneaking && ((isOre(type) && tid.endsWith('pickaxe')) || (isLog(type) && tid.endsWith('_axe')))) {
    const vein = veinFrom(at, type, typeAtIn(dim), isLog(type) ? TREE_CAP : VEIN_CAP); // (trees: the whole tree)
    let t = tool; let done = 0;
    for (const q of vein) { const used = t; t = wear(p, t, 1); destroy(dim, q, used); done++; if (!t) break; }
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
      const used = t; t = wear(p, t, 1); destroy(dim, q, used); if (!t) break;
    }
    put(p, EquipmentSlot.Mainhand, t);
    return;
  }
  // Auto-replant: a ripe crop harvested is planted again from what it dropped.
  const crop = ripe(type, (s) => { try { return perm.getState(s); } catch { return undefined; } });
  if (crop) system.runTimeout(() => replant(dim, at, type, crop), 1);
  // The sickle: every ripe crop in the 5 × 5 round it harvested and replanted too.
  if (crop && tid === SICKLE) put(p, EquipmentSlot.Mainhand, reap(p, dim, at, tool));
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
  if (itemStack?.typeId === SICKLE) { system.run(() => { destroy(dim, at); system.runTimeout(() => replant(dim, at, type, crop), 1); put(p, EquipmentSlot.Mainhand, reap(p, dim, at, itemStack)); }); return; }
  system.run(() => { destroy(dim, at); system.runTimeout(() => replant(dim, at, type, crop), 1); try { p.playSound('item.bone_meal.use'); } catch { /* left */ } });
});

/** The sickle's sweep: ripe crops in the 5 × 5 round `at` (its own row) harvested and replanted; → the sickle, worn. */
function reap(p, dim, at, tool) {
  let t = tool;
  for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
    if (!dx && !dz) continue;
    const q = { x: at.x + dx, y: at.y, z: at.z + dz }; let b; try { b = dim.getBlock(q); } catch { continue; }
    const type = b?.typeId; const c = ripe(type, (s) => { try { return b.permutation.getState(s); } catch { return undefined; } });
    if (!c) continue;
    destroy(dim, q); system.runTimeout(() => replant(dim, q, type, c), 1); t = wear(p, t, 1); if (!t) break;
  }
  return t;
}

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

// ---------- the magnet ring (use it to switch it on and off; it works only while you carry it; sneak to pause) ----------

/** Whether a player carries an item: in their inventory or off hand (not in a chest, backpack or anywhere else). */
function carries(p, type) {
  const c = inv(p);
  if (c) for (let i = 0; i < c.size; i++) if (c.getItem(i)?.typeId === type) return true;
  return get(p, EquipmentSlot.Offhand)?.typeId === type;
}
/** A switch item used: on or off (remembered on the player), shown in its description too. */
function toggle(p, itemStack, prop, label) {
  const on = !p.getDynamicProperty(K(prop)); p.setDynamicProperty(K(prop), on || undefined);
  try { const it = itemStack.clone ? itemStack.clone() : itemStack; it.setLore([on ? '§aOn' : '§7Off']); put(p, EquipmentSlot.Mainhand, it); } catch { /* left */ }
  say(p, on ? `§e${label} on` : `§7${label} off`); try { p.playSound(on ? 'random.orb' : 'random.click'); } catch { /* left */ }
  return on;
}
world.afterEvents.itemUse.subscribe(({ source: p, itemStack }) => {
  if (itemStack?.typeId !== MAGNET || p?.typeId !== 'minecraft:player') return;
  toggle(p, itemStack, 'magnet', 'Magnet');
});
const hasMagnet = new Map();
system.runInterval(() => {
  for (const p of world.getAllPlayers()) hasMagnet.set(p.id, !!p.getDynamicProperty?.(K('magnet')) && carries(p, MAGNET));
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

// ---------- the gravestone: what you drop, and all your experience, kept where you fell; a marker leads back ----------

const GRAVES = K('graves');
// (Places for the Minimap pack, if it's there: gravestones and waystones, all told again whenever they change.)
const told = new Set();
export function tellPlaces() {
  const now = new Map();
  for (const [k, g] of Object.entries(readJSON(GRAVES, {}))) { const [dim, xyz] = [k.slice(0, k.lastIndexOf(':')), k.slice(k.lastIndexOf(':') + 1)]; const [x, y, z] = xyz.split(',').map(Number); now.set(`grave:${g.id}`, { type: 'grave', name: `${g.owner}'s gravestone`, x, y, z, dim, owner: g.owner }); }
  for (const w of readJSON(K('waystones'), [])) now.set(`waystone:${w.dim}:${w.x},${w.y},${w.z}`, { type: 'waystone', name: w.name ?? 'Waystone', x: w.x, y: w.y, z: w.z, dim: w.dim });
  for (const [id, pl] of now) { try { system.sendScriptEvent('cc:place', JSON.stringify({ id, source: 'Vanilla Plus', ...pl })); } catch { /* none */ } }
  for (const id of told) if (!now.has(id)) { try { system.sendScriptEvent('cc:place_remove', JSON.stringify({ id })); } catch { /* none */ } }
  told.clear(); for (const id of now.keys()) told.add(id);
}
system.afterEvents.scriptEventReceive.subscribe(({ id }) => { if (id === 'cc:places_request') tellPlaces(); });
world.afterEvents.entityDie.subscribe(({ deadEntity: p }) => {
  if (p?.typeId !== 'minecraft:player') return;
  const dim = p.dimension; const loc = { ...p.location }; let xp = 0; try { xp = p.getTotalXp(); } catch { xp = 0; }
  system.runTimeout(() => {
    let items = []; try { items = dim.getEntities({ location: loc, maxDistance: 5, type: 'minecraft:item' }); } catch { /* none */ }
    let orbs = []; try { orbs = dim.getEntities({ location: loc, maxDistance: 6, type: 'minecraft:xp_orb' }); } catch { /* none */ }
    if (!items.length && xp <= 0) return;
    // (On the first free block up from where you fell.)
    let base = floor(loc); base.y = Math.max(base.y, (dim.heightRange?.min ?? -64) + 1);
    for (let i = 0; i < 8; i++) { if (typeAtIn(dim)(base.x, base.y, base.z) === 'minecraft:air') break; base = { ...base, y: base.y + 1 }; }
    try { dim.getBlock(base).setType(GRAVE); } catch { return; }
    const gid = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
    let store; try { store = dim.spawnEntity(BACKPACK_ENTITY, { x: base.x + 0.5, y: base.y, z: base.z + 0.5 }); store.setDynamicProperty(K('grave'), gid); } catch { return; }
    const c = store.getComponent('minecraft:inventory').container;
    for (const e of items) { let stack; try { stack = e.getComponent('minecraft:item')?.itemStack; } catch { continue; } if (!stack) continue; if (!c.addItem(stack)) { try { e.remove(); } catch { /* gone */ } } }
    for (const o of orbs) { try { o.remove(); } catch { /* gone */ } } // (the experience is banked whole in the grave instead)
    const all = readJSON(GRAVES, {}); all[`${dim.id}:${base.x},${base.y},${base.z}`] = { owner: p.name, id: gid, xp, at: Date.now() }; writeJSON(GRAVES, all);
    try { p.setDynamicProperty(K('death'), JSON.stringify({ ...base, dim: dim.id })); } catch { /* gone */ }
  }, 1);
});
/** A gravestone used: its owner (or anyone in Creative) gets everything back: items (armor worn again) and experience. */
export function openGrave(p, dim, at) {
  const key = `${dim.id}:${at.x},${at.y},${at.z}`; const all = readJSON(GRAVES, {}); const g = all[key];
  if (!g) { try { dim.getBlock(at)?.setType('minecraft:air'); } catch { /* left */ } return false; }
  if (g.owner !== p.name && !creative(p)) { say(p, `§7Here lies ${g.owner}'s things: only they can take them`); return false; }
  let store; try { store = dim.getEntities({ location: { x: at.x + 0.5, y: at.y, z: at.z + 0.5 }, maxDistance: 2, type: BACKPACK_ENTITY }).find((e) => e.getDynamicProperty(K('grave')) === g.id); } catch { store = undefined; }
  const c = store?.getComponent('minecraft:inventory')?.container; const mine = inv(p); let n = 0;
  const SLOT = { helmet: EquipmentSlot.Head, chestplate: EquipmentSlot.Chest, leggings: EquipmentSlot.Legs, boots: EquipmentSlot.Feet };
  for (let i = 0; c && i < c.size; i++) {
    const it = c.getItem(i); if (!it) continue; n += it.amount;
    const piece = Object.keys(SLOT).find((k) => it.typeId.endsWith(`_${k}`)); const eq = p.getComponent('minecraft:equippable');
    if (piece && !eq?.getEquipment(SLOT[piece])) { try { eq.setEquipment(SLOT[piece], it); continue; } catch { /* not wearable */ } }
    const left = mine?.addItem(it); if (left) dim.spawnItem(left, p.location);
  }
  try { if ((g.xp ?? 0) > 0) p.addExperience(g.xp); } catch { /* left */ }
  try { store?.remove(); } catch { /* gone */ } try { dim.getBlock(at).setType('minecraft:air'); } catch { /* left */ }
  delete all[key]; writeJSON(GRAVES, all); try { p.setDynamicProperty(K('death'), undefined); } catch { /* gone */ }
  say(p, `§aRecovered ${n} item${n === 1 ? '' : 's'}${g.xp ? ` and ${g.xp} experience` : ''}`); try { p.playSound('random.levelup', { pitch: 0.8 }); } catch { /* left */ }
  return true;
}
world.beforeEvents.playerInteractWithBlock.subscribe((ev) => {
  if (ev.block?.typeId !== GRAVE || !ev.isFirstEvent) return;
  ev.cancel = true; const p = ev.player; const dim = ev.block.dimension; const at = { x: ev.block.location.x, y: ev.block.location.y, z: ev.block.location.z };
  system.run(() => openGrave(p, dim, at));
});
const deathMarks = new Map();
/** The red star on the locator bar to a gravestone (replacing an earlier one). */
function markGrave(p, d) {
  const was = deathMarks.get(p.id); if (was) { try { p.locatorBar.removeWaypoint(was.wp); } catch { /* gone */ } }
  try {
    const wp = new LocationWaypoint({ dimension: world.getDimension(d.dim), x: d.x + 0.5, y: d.y + 0.5, z: d.z + 0.5 }, { textureBoundsList: [{ lowerBound: 0, texture: WaypointTexture.SmallStar }] }, { red: 1, green: 0.3, blue: 0.3 });
    p.locatorBar.addWaypoint(wp); deathMarks.set(p.id, { wp, ...d });
  } catch { /* locator bar off */ }
}
const DIM_NAME = { 'minecraft:overworld': 'the Overworld', 'minecraft:nether': 'the Nether', 'minecraft:the_end': 'the End' };
/** /grave: where your gravestones are (in chat, nearest first), and the star back on the locator bar to the newest. → how many */
export function tellGraves(p) {
  const mine = Object.entries(readJSON(GRAVES, {})).filter(([, g]) => g.owner === p.name).map(([k, g]) => { const dim = k.slice(0, k.lastIndexOf(':')); const [x, y, z] = k.slice(k.lastIndexOf(':') + 1).split(',').map(Number); return { dim, x, y, z, at: g.at ?? 0, xp: g.xp ?? 0 }; });
  if (!mine.length) { try { p.sendMessage('§7You have no gravestones.'); } catch { /* gone */ } return 0; }
  const far = (g) => (g.dim === p.dimension.id ? Math.round(Math.hypot(p.location.x - g.x, p.location.y - g.y, p.location.z - g.z)) : null);
  const lines = mine.sort((a, b) => b.at - a.at).map((g, i) => `§6${i ? '•' : '★'}§r ${g.x}, ${g.y}, ${g.z} in ${DIM_NAME[g.dim] ?? g.dim}${far(g) != null ? ` §7(${far(g)} blocks away)` : ''}`);
  try { p.sendMessage(`§6Your gravestone${mine.length > 1 ? 's' : ''}§r (newest first; the star on your locator bar leads to it):\n${lines.join('\n')}`); } catch { /* gone */ }
  markGrave(p, mine[0]); return mine.length;
}
system.beforeEvents?.startup?.subscribe?.(({ customCommandRegistry: r }) => {
  try {
    r.registerCommand({ name: 'cc:grave', cheatsRequired: false, description: 'Where your gravestones are (in chat), and a star back on the locator bar', permissionLevel: CommandPermissionLevel.Any }, (origin) => {
      const p = origin.sourceEntity ?? origin.initiator; if (p?.typeId !== 'minecraft:player') return { status: CustomCommandStatus.Failure, message: 'Only a player has gravestones' };
      system.run(() => tellGraves(p)); return { status: CustomCommandStatus.Success };
    });
  } catch { /* registered */ }
});
world.afterEvents.playerSpawn.subscribe(({ player: p, initialSpawn }) => {
  let d = null; try { d = JSON.parse(p.getDynamicProperty(K('death')) ?? 'null'); } catch { d = null; }
  if (!d || initialSpawn) return;
  say(p, `§6Your things and experience are in your gravestone at ${d.x}, ${d.y}, ${d.z}: use it to take them back`);
  try { p.sendMessage(`§6Your gravestone§r is at ${d.x}, ${d.y}, ${d.z} in ${DIM_NAME[d.dim] ?? d.dim}: follow the red star on your locator bar. §7/grave shows this again.`); } catch { /* gone */ }
  markGrave(p, d);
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
const contOf = (o) => o.container ?? o.e.getComponent('minecraft:inventory').container;
function saveBag(p) {
  const o = open.get(p.id); if (!o) return; open.delete(p.id);
  if (o.ender) return; // (the ender chest keeps itself)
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
/** An item's icon for a menu button: the game's own texture for vanilla things, this pack's for its own. */
function iconOf(typeId) {
  const [ns, n] = (typeId ?? '').split(':');
  if (ns === 'minecraft') return ICONS[n];
  if (ns === NS) return `textures/items/${n}`;
  return undefined;
}
/** Menus drawn as a grid of tiles, four across (see the pack's ui/server_form.json): their title starts with this. */
export const GRID = '§g§r§g§r';
function bagMenu(p) {
  const o = open.get(p.id); if (!o) return;
  const c = contOf(o); const slots = [];
  for (let i = 0; i < o.size; i++) if (c.getItem(i)) slots.push(i);
  const form = new ActionFormData().title(`${GRID}${o.label ?? (o.size > 27 ? 'Large Backpack' : 'Backpack')} (${slots.length}/${o.size})`).body(slots.length ? 'Tap an item to take it out.' : 'Empty: put things in.');
  form.button('§2Put in…', ICONS.chest);
  for (const i of slots) { const it = c.getItem(i); let ench = false; try { ench = (it.getComponent('minecraft:enchantable')?.getEnchantments?.() ?? []).length > 0; } catch { /* none */ } form.button(`${itemName(it.typeId, it.nameTag)}${ench ? ' §d✦' : ''}\n§7×${it.amount}`, iconOf(it.typeId)); }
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
  const mine = inv(p); const bag = contOf(o); const slots = [];
  for (let i = 0; mine && i < mine.size; i++) { const it = mine.getItem(i); if (it && !isBag(it.typeId)) slots.push(i); }
  const form = new ActionFormData().title(`${GRID}Put in…`).body('Tap an item to put it in.');
  form.button('§2Everything\n§7(not hotbar)', ICONS.hopper); form.button('§7Back', ICONS.barrier ?? ICONS.arrow);
  for (const i of slots) { const it = mine.getItem(i); form.button(`${itemName(it.typeId, it.nameTag)}\n§7×${it.amount}${i < 9 ? ' · bar' : ''}`, iconOf(it.typeId)); }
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
    const form = new ActionFormData().title(`${UI.cards}Waystones`);
    for (const w of others) form.button(`${w.name}\n§8${waystoneCost(here, w)} level${waystoneCost(here, w) === 1 ? '' : 's'} · ${w.x}, ${w.z}`, 'textures/blocks/waystone_top');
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

const lensOff = (p) => { try { if ((p.getEffect('night_vision')?.duration ?? 0) <= 400) p.removeEffect('night_vision'); } catch { /* left */ } };
world.afterEvents.itemUse.subscribe(({ source: p, itemStack }) => {
  if (itemStack?.typeId !== LENS || p?.typeId !== 'minecraft:player') return;
  if (!toggle(p, itemStack, 'bright', 'Full-bright')) lensOff(p);
});
// (Only while the lens is on you: put away in a chest, its light goes; picked up again, it's back.)
const lensLit = new Map();
system.runInterval(() => {
  for (const p of world.getAllPlayers()) {
    const lit = !!p.getDynamicProperty?.(K('bright')) && carries(p, LENS);
    if (lit) { try { if ((p.getEffect('night_vision')?.duration ?? 0) < 300) p.addEffect('night_vision', 400, { showParticles: false }); } catch { /* left */ } }
    else if (lensLit.get(p.id)) lensOff(p);
    lensLit.set(p.id, lit);
  }
}, 20);

// ---------- quick stack: sneak and use a chest or barrel with an empty hand: in goes all you carry of what's in it ----------

world.beforeEvents.playerInteractWithBlock.subscribe((ev) => {
  const { player: p, block } = ev;
  if (!STACKABLE_CONTAINERS.includes(block?.typeId) || !p.isSneaking || ev.itemStack || !ev.isFirstEvent) return;
  ev.cancel = true;
  system.run(() => {
    let box; try { box = block.getComponent('minecraft:inventory').container; } catch { return; }
    const mine = inv(p); if (!box || !mine) return;
    const have = []; for (let i = 0; i < box.size; i++) have.push(box.getItem(i));
    const kinds = kindsIn(have); let moved = 0; let full = false;
    for (let i = 9; i < mine.size; i++) { const it = mine.getItem(i); if (!it || !kinds.has(it.typeId)) continue; const before = it.amount; const left = moveInto(mine, i, box, box.size); moved += before - left; if (left) full = true; }
    say(p, moved ? `§7Quick stack: ${moved} item${moved === 1 ? '' : 's'} put away${full ? ' (it\'s full)' : ''}` : '§7Nothing you carry matches what\'s in it (your hotbar is left alone)');
    if (moved) { try { p.playSound('random.pop'); } catch { /* left */ } }
  });
});

// ---------- the experience bank: put levels in, take them out, fill bottles o' enchanting (your account, any bank) ----------

const BANKED = K('xp');
const banked = (p) => Number(p.getDynamicProperty(BANKED) ?? 0);
const total = (p) => { try { return p.getTotalXp(); } catch { return xpForLevel(p.level ?? 0); } };
const setTotal = (p, pts) => { try { p.resetLevel(); if (pts > 0) p.addExperience(pts); } catch { /* left */ } };
world.beforeEvents.playerInteractWithBlock.subscribe((ev) => {
  if (ev.block?.typeId !== XP_BANK || !ev.isFirstEvent) return;
  ev.cancel = true; const p = ev.player;
  system.run(() => bankMenu(p));
});
function bankMenu(p) {
  const has = banked(p); const mine = total(p); const lv = levelForXp(mine);
  const form = new ActionFormData().title(`${UI.tiles}Experience Bank`).body(`Banked: ${has} points (${levelForXp(has)} levels' worth from nothing)\nYou: level ${lv} (${mine} points)`);
  const acts = [
    ['Put in all\n§8every level',  () => { p.setDynamicProperty(BANKED, has + mine); setTotal(p, 0); }],
    ['Put in 10\n§8levels', () => { const keep = xpForLevel(Math.max(0, lv - 10)); p.setDynamicProperty(BANKED, has + (mine - keep)); setTotal(p, keep); }],
    ['Take out 10\n§8levels', () => { const want = Math.min(has, xpForLevel(lv + 10) - mine); p.setDynamicProperty(BANKED, has - want); setTotal(p, mine + want); }],
    ['Take out all\n§8everything', () => { p.setDynamicProperty(BANKED, 0); setTotal(p, mine + has); }],
    [`Fill bottles\n§8${XP_PER_BOTTLE} points each`, () => fillBottles(p)],
  ];
  acts.forEach(([label], i) => form.button(label, ['textures/items/experience_bottle', 'textures/items/experience_bottle', 'textures/items/emerald', 'textures/items/emerald', 'textures/items/potion_bottle_empty'][i]));
  form.show(p).then((r) => {
    if (r.canceled || r.selection == null) return;
    acts[r.selection][1](); try { p.playSound('random.orb'); } catch { /* left */ }
    // (Done: the menu closes, and the bar says where you stand.)
    say(p, `§7Banked: ${banked(p)} points · you: level ${levelForXp(total(p))}`);
  }).catch(() => {});
}
function fillBottles(p) {
  const c = inv(p); if (!c) return; let made = 0; let has = banked(p);
  for (let i = 0; i < c.size && has >= XP_PER_BOTTLE; i++) {
    const it = c.getItem(i); if (it?.typeId !== 'minecraft:glass_bottle') continue;
    const n = Math.min(it.amount, Math.floor(has / XP_PER_BOTTLE)); has -= n * XP_PER_BOTTLE; made += n;
    if (n === it.amount) c.setItem(i, undefined); else { it.amount -= n; c.setItem(i, it); }
    let left = n; while (left > 0) { const k = Math.min(64, left); const rest = c.addItem(new ItemStack('minecraft:experience_bottle', k)); if (rest) p.dimension.spawnItem(rest, p.location); left -= k; }
  }
  p.setDynamicProperty(BANKED, has);
  say(p, made ? `§7Filled ${made} bottle${made === 1 ? '' : 's'}` : '§7Needs empty glass bottles, and at least 10 points banked');
}

// ---------- the chunk loader: keeps its chunk running (a ticking area); its border lit up for 10 seconds when placed or used ----------

const LOADERS = K('loaders');
const areaName = (dim, c) => `vplus_cl_${dim.id.split(':').pop()}_${c.x0}_${c.z0}`;
const outlines = []; // { dim, points, until }
function showChunk(dim, at) {
  const c = chunkOf(at.x, at.z);
  outlines.push({ dim, points: chunkOutline(c, [at.y, at.y + 4, at.y + 8]), until: system.currentTick + 200 });
}
system.runInterval(() => {
  for (let i = outlines.length - 1; i >= 0; i--) {
    const o = outlines[i];
    if (o.until < system.currentTick) { outlines.splice(i, 1); continue; }
    for (const q of o.points) { try { o.dim.spawnParticle('minecraft:endrod', q); } catch { /* unloaded */ } }
  }
}, 10);
world.afterEvents.playerPlaceBlock.subscribe(({ player: p, block }) => {
  if (block.typeId !== CHUNK_LOADER) return;
  const dim = block.dimension; const at = { x: block.location.x, y: block.location.y, z: block.location.z }; const c = chunkOf(at.x, at.z);
  const list = readJSON(LOADERS, []); const name = areaName(dim, c);
  if (!list.includes(name)) {
    if (list.length >= MAX_LOADERS) { say(p, `§cThe game allows ${MAX_LOADERS} loaded areas: this one won't load (break another loader first)`); showChunk(dim, at); return; }
    let ok = false; try { ok = (dim.runCommand(`tickingarea add ${c.x0} ${dim.heightRange?.min ?? -64} ${c.z0} ${c.x1} ${(dim.heightRange?.max ?? 320) - 1} ${c.z1} ${name}`)?.successCount ?? 0) > 0; } catch { ok = false; }
    if (!ok) { say(p, '§cCouldn\'t keep this chunk loaded'); showChunk(dim, at); return; }
    list.push(name); writeJSON(LOADERS, list);
  }
  say(p, `§aChunk kept loaded: ${c.x0}, ${c.z0} to ${c.x1}, ${c.z1} (${list.length}/${MAX_LOADERS})`); showChunk(dim, at);
});
world.beforeEvents.playerInteractWithBlock.subscribe((ev) => {
  if (ev.block?.typeId !== CHUNK_LOADER || !ev.isFirstEvent) return;
  ev.cancel = true; const dim = ev.block.dimension; const at = { x: ev.block.location.x, y: ev.block.location.y, z: ev.block.location.z };
  system.run(() => showChunk(dim, at));
});
world.afterEvents.playerBreakBlock.subscribe(({ block, brokenBlockPermutation }) => {
  if (brokenBlockPermutation?.type?.id !== CHUNK_LOADER) return;
  const dim = block.dimension; const c = chunkOf(block.location.x, block.location.z); const name = areaName(dim, c);
  try { dim.runCommand(`tickingarea remove ${name}`); } catch { /* gone */ }
  writeJSON(LOADERS, readJSON(LOADERS, []).filter((n) => n !== name));
});

// ---------- the spawner pickaxe: mine a monster spawner and keep it (its mob too), then set it down elsewhere ----------

world.beforeEvents.playerBreakBlock.subscribe((ev) => {
  const { player: p, block, itemStack } = ev;
  if (itemStack?.typeId !== SPAWNER_PICKAXE || block?.typeId !== 'minecraft:mob_spawner') return;
  ev.cancel = true;
  const dim = block.dimension; const at = { x: block.location.x, y: block.location.y, z: block.location.z };
  system.run(() => {
    const name = `${NS}:spawner_${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
    try { world.structureManager.createFromWorld(name, dim, at, at, { includeBlocks: true, includeEntities: false, saveMode: StructureSaveMode.World }); } catch { say(p, '§cCouldn\'t lift this spawner'); return; }
    try { dim.getBlock(at).setType('minecraft:air'); } catch { return; }
    const item = new ItemStack(CAPTURED_SPAWNER); item.setDynamicProperty(K('spawner'), name); item.setLore(['§7A monster spawner, its mob and all', '§8Use it on a block to set it down']);
    const left = inv(p)?.addItem(item); if (left) dim.spawnItem(left, at);
    put(p, EquipmentSlot.Mainhand, wear(p, get(p, EquipmentSlot.Mainhand), 1));
    try { p.playSound('random.anvil_use'); } catch { /* left */ }
  });
});
world.beforeEvents.playerInteractWithBlock.subscribe((ev) => {
  const it = ev.itemStack; if (it?.typeId !== CAPTURED_SPAWNER || !ev.isFirstEvent) return;
  ev.cancel = true;
  const p = ev.player; const dim = ev.block.dimension; const n = { Up: [0, 1, 0], Down: [0, -1, 0], North: [0, 0, -1], South: [0, 0, 1], East: [1, 0, 0], West: [-1, 0, 0] }[ev.blockFace] ?? [0, 1, 0];
  const at = { x: ev.block.location.x + n[0], y: ev.block.location.y + n[1], z: ev.block.location.z + n[2] };
  system.run(() => {
    if (typeAtIn(dim)(at.x, at.y, at.z) !== 'minecraft:air') { say(p, '§7No room there'); return; }
    // (Its spawner, mob and all, if it was lifted with the pickaxe; one from the Creative inventory, or whose save is
    // gone, sets down a plain spawner instead: use a spawn egg on it to choose its mob.)
    let name; try { name = (get(p, EquipmentSlot.Mainhand) ?? it).getDynamicProperty(K('spawner')); } catch { name = undefined; }
    let saved = false; try { saved = !!(name && world.structureManager.get(name)); } catch { saved = false; }
    if (saved) {
      try { world.structureManager.place(name, dim, at, { includeBlocks: true, includeEntities: false }); world.structureManager.delete(name); } catch { saved = false; }
    }
    if (!saved) {
      try { dim.getBlock(at).setType('minecraft:mob_spawner'); } catch { say(p, '§cCouldn\'t set it down here'); return; }
      say(p, '§7A plain spawner: use a spawn egg on it to choose its mob');
    }
    if (!(creative(p) && !name)) put(p, EquipmentSlot.Mainhand, undefined); // (a Creative-inventory one is kept) try { p.playSound('random.anvil_land'); } catch { /* left */ }
  });
});

// ---------- the Spider King: lay his rune and wake it with a cobweb; he drops the spawner pickaxe ----------

world.afterEvents.playerPlaceBlock.subscribe(({ player: p, block }) => {
  if (block.typeId !== 'minecraft:web') return;
  const dim = block.dimension; const center = { x: block.location.x, y: block.location.y, z: block.location.z };
  const rune = runeAt(center, typeAtIn(dim)); if (!rune.ok) return;
  for (const q of rune.blocks) { try { dim.getBlock(q).setType('minecraft:air'); } catch { /* left */ } }
  try { dim.playSound('mob.wither.spawn', center); } catch { /* left */ }
  for (const q of rune.blocks) { try { dim.spawnParticle('minecraft:dragon_breath_trail', { x: q.x + 0.5, y: q.y + 0.5, z: q.z + 0.5 }); } catch { /* left */ } }
  say(p, '§4The Spider King wakes…');
  system.runTimeout(() => {
    try { const king = dim.spawnEntity(SPIDER_KING, { x: center.x + 0.5, y: center.y, z: center.z + 0.5 }); king.nameTag = 'Spider King'; } catch { /* unloaded */ }
  }, 40);
});
const kingsIn = (dim) => { try { return dim.getEntities({ type: SPIDER_KING }); } catch { return []; } };
system.runInterval(() => {
  for (const id of ['minecraft:overworld', 'minecraft:nether', 'minecraft:the_end']) {
    const dim = world.getDimension(id); if (!dim) continue;
    for (const king of kingsIn(dim)) {
      // His brood: cave spiders, while fewer than six are about.
      let brood = 0; try { brood = dim.getEntities({ location: king.location, maxDistance: 16, type: 'minecraft:cave_spider' }).length; } catch { /* none */ }
      if (brood < 6 && system.currentTick % 120 === 0) for (let k = 0; k < 2; k++) { try { dim.spawnEntity('minecraft:cave_spider', { x: king.location.x + (k ? 2 : -2), y: king.location.y, z: king.location.z + 1 }); } catch { /* left */ } }
      // His web: the nearest player within 16 caught in a cobweb (gone again after 5 seconds).
      let target = null; try { target = dim.getPlayers({ location: king.location, maxDistance: 16, closest: 1 })[0]; } catch { /* none */ }
      if (target && system.currentTick % 80 === 0) {
        const f = floor(target.location);
        try { const b = dim.getBlock(f); if (b?.typeId === 'minecraft:air') { b.setType('minecraft:web'); system.runTimeout(() => { try { if (dim.getBlock(f)?.typeId === 'minecraft:web') dim.getBlock(f).setType('minecraft:air'); } catch { /* left */ } }, 100); } } catch { /* left */ }
      }
    }
  }
}, 40);
world.afterEvents.entityHitEntity.subscribe(({ damagingEntity: king, hitEntity: e }) => {
  if (king?.typeId !== SPIDER_KING) return;
  try { e.addEffect('poison', 100, { amplifier: 1 }); e.addEffect('slowness', 60, { amplifier: 1 }); } catch { /* gone */ }
});
world.afterEvents.entityDie.subscribe(({ deadEntity: e }) => {
  if (e?.typeId !== SPIDER_KING) return;
  const at = e.location; const dim = e.dimension;
  for (const [t, n] of [[SPAWNER_PICKAXE, 1], ['minecraft:string', 32], ['minecraft:spider_eye', 8], ['minecraft:diamond', 4]]) { try { dim.spawnItem(new ItemStack(t, n), at); } catch { /* left */ } }
  for (const p of dim.getPlayers?.({ location: at, maxDistance: 48 }) ?? []) say(p, '§6The Spider King has fallen: he dropped the Spawner Pickaxe');
});

// ---------- 1.4.0 ----------

/** Blocks listed in a world property (lanterns, sprinklers): placed, they're added; broken, taken off. */
function listed(blockId, key) {
  world.afterEvents.playerPlaceBlock.subscribe(({ block }) => {
    if (block.typeId !== blockId) return;
    const all = readJSON(key, []); all.push({ x: block.location.x, y: block.location.y, z: block.location.z, dim: block.dimension.id }); writeJSON(key, all);
  });
  world.afterEvents.playerBreakBlock.subscribe(({ block, brokenBlockPermutation }) => {
    if (brokenBlockPermutation?.type?.id !== blockId) return;
    const gone = wayKey({ x: block.location.x, y: block.location.y, z: block.location.z, dim: block.dimension.id });
    writeJSON(key, readJSON(key, []).filter((w) => wayKey(w) !== gone));
  });
}

// The repellent lantern: no monster spawns of itself within 32 blocks of one (spawners and eggs still work).
const LANTERNS = K('repellents'); listed(REPELLENT, LANTERNS);
// (Placed: the edge of the area it guards lit up for 10 seconds, as the chunk loader's border is.)
world.afterEvents.playerPlaceBlock.subscribe(({ block }) => {
  if (block.typeId !== REPELLENT) return;
  const at = block.location; outlines.push({ dim: block.dimension, points: circleOutline(at, REPEL_RANGE, [at.y, at.y + 4, at.y + 8]), until: system.currentTick + 200 });
});
world.afterEvents.entitySpawn.subscribe(({ entity: e, cause }) => {
  if (cause !== 'Spawned' || !e?.isValid) return;
  let fam; try { fam = e.getComponent('minecraft:type_family'); } catch { return; }
  if (!fam?.hasTypeFamily('monster') || fam.hasTypeFamily('boss')) return;
  const lanterns = readJSON(LANTERNS, []); if (!lanterns.length) return;
  if (repelled({ x: e.location.x, z: e.location.z, dim: e.dimension.id }, lanterns, REPEL_RANGE)) { try { e.remove(); } catch { /* gone */ } }
});

// The grappling hook: fired at a block, it pulls you there (no fall damage for 3 seconds after).
const caught = new Map(); // player id → tick until which falls don't hurt
world.afterEvents.itemUse.subscribe(({ source: p, itemStack }) => {
  if (itemStack?.typeId !== HOOK || p?.typeId !== 'minecraft:player') return;
  const now = system.currentTick; if ((cooldown.get(`${p.id}:hook`) ?? 0) > now) return; cooldown.set(`${p.id}:hook`, now + 15);
  let hit = null; try { hit = p.getBlockFromViewDirection({ maxDistance: HOOK_RANGE }); } catch { /* none */ }
  if (!hit?.block) { say(p, '§7Out of reach'); return; }
  const to = hit.block.location; const d = { x: to.x + 0.5 - p.location.x, y: to.y + 1 - p.location.y, z: to.z + 0.5 - p.location.z }; const l = Math.hypot(d.x, d.y, d.z) || 1;
  const pull = Math.min(3.5, 1 + l * 0.12);
  for (let k = 1; k < l; k += 1) { try { p.dimension.spawnParticle('minecraft:critical_hit_emitter', { x: p.location.x + (d.x / l) * k, y: p.location.y + 1.4 + (d.y / l) * k, z: p.location.z + (d.z / l) * k }); } catch { /* unloaded */ } }
  try { p.applyKnockback({ x: (d.x / l) * pull, z: (d.z / l) * pull }, Math.max(0.5, (d.y / l) * pull + 0.5)); p.playSound('random.bow'); } catch { /* left */ }
  caught.set(p.id, now + 60);
  put(p, EquipmentSlot.Mainhand, wear(p, itemStack, 1));
});
world.beforeEvents.entityHurt.subscribe((ev) => {
  const p = ev.hurtEntity; if (ev.damageSource?.cause !== 'fall' || (caught.get(p?.id) ?? 0) < system.currentTick) return;
  ev.cancel = true;
});
const cooldown = new Map();

// Mining charges: used, one is set in the block you look at; a second later it blasts a 3 × 3 tunnel 8 deep. Ores
// drop as they would; stone and the like are cleared; chests, spawners and the unbreakable are spared.
world.afterEvents.itemUse.subscribe(({ source: p, itemStack }) => {
  if (itemStack?.typeId !== CHARGE || p?.typeId !== 'minecraft:player') return;
  let hit = null; try { hit = p.getBlockFromViewDirection({ maxDistance: CHARGE_REACH }); } catch { /* none */ }
  if (!hit?.block) { say(p, '§7Set it against a block close by'); return; }
  const dim = p.dimension; const start = { x: hit.block.location.x, y: hit.block.location.y, z: hit.block.location.z }; const view = p.getViewDirection();
  if (!creative(p)) { const it = itemStack; if (it.amount > 1) { it.amount -= 1; put(p, EquipmentSlot.Mainhand, it); } else put(p, EquipmentSlot.Mainhand, undefined); }
  try { dim.playSound('random.fuse', start); } catch { /* left */ }
  system.runTimeout(() => {
    const typeAt = typeAtIn(dim); let cleared = 0;
    for (const q of tunnel(start, view, CHARGE_DEPTH)) {
      const t = typeAt(q.x, q.y, q.z);
      if (t === 'minecraft:air' || UNBREAKABLE.includes(t) || CHARGE_SPARES.includes(t) || /water|lava/.test(t)) continue;
      if (isOre(t)) destroy(dim, q, 'minecraft:diamond_pickaxe'); else { try { dim.getBlock(q).setType('minecraft:air'); } catch { continue; } }
      cleared++;
    }
    try { dim.spawnParticle('minecraft:huge_explosion_emitter', start); dim.playSound('random.explode', start); } catch { /* left */ }
    say(p, `§7Blasted ${cleared} blocks`);
  }, 20);
});

// The seed planter: use it on farmland (or soul sand) to sow the 5 × 5 round it from seeds you carry (the off hand's first).
world.beforeEvents.playerInteractWithBlock.subscribe((ev) => {
  if (ev.itemStack?.typeId !== PLANTER || !ev.isFirstEvent) return;
  ev.cancel = true;
  const p = ev.player; const dim = ev.block.dimension; const at = { x: ev.block.location.x, y: ev.block.location.y, z: ev.block.location.z }; const ground = ev.block.typeId;
  system.run(() => {
    const c = inv(p); const off = get(p, EquipmentSlot.Offhand);
    const fits = (it) => it && SEEDS[it.typeId]?.[1] === ground;
    let seed = fits(off) ? off.typeId : null;
    for (let i = 0; !seed && c && i < c.size; i++) if (fits(c.getItem(i))) seed = c.getItem(i).typeId;
    if (!seed) { say(p, ground === 'minecraft:farmland' || ground === 'minecraft:soul_sand' ? '§7No seeds for this ground in your inventory' : '§7Use it on farmland (or soul sand for nether wart)'); return; }
    let have = 0; if (fits(off)) have += off.amount; for (let i = 0; c && i < c.size; i++) if (c.getItem(i)?.typeId === seed) have += c.getItem(i).amount;
    const spots = sowSpots(at, ground, typeAtIn(dim)); const n = creative(p) ? spots.length : Math.min(have, spots.length);
    for (let k = 0; k < n; k++) { try { dim.getBlock(spots[k]).setType(SEEDS[seed][0]); } catch { /* left */ } }
    let left = creative(p) ? 0 : n;
    if (left && fits(off)) { const take = Math.min(left, off.amount); left -= take; if (take === off.amount) put(p, EquipmentSlot.Offhand, undefined); else { off.amount -= take; put(p, EquipmentSlot.Offhand, off); } }
    for (let i = 0; c && left > 0 && i < c.size; i++) { const it = c.getItem(i); if (it?.typeId !== seed) continue; const take = Math.min(left, it.amount); left -= take; if (take === it.amount) c.setItem(i, undefined); else { it.amount -= take; c.setItem(i, it); } }
    say(p, n ? `§7Sowed ${n}` : '§7Nowhere free to sow');
    if (n) { try { p.playSound('item.bone_meal.use'); } catch { /* left */ } }
  });
});

// Sprinklers: every 5 seconds, each crop in reach (9 × 9; golden 13 × 13; a block up or down too) may grow a stage.
const SPRINKLERS = K('sprinklers'); listed(SPRINKLER, SPRINKLERS); listed(GOLDEN_SPRINKLER, SPRINKLERS);
const GROWS = { ...Object.fromEntries(Object.entries(CROPS).map(([k, v]) => [k, [v.state, v.max]])), 'minecraft:melon_stem': ['growth', 7], 'minecraft:pumpkin_stem': ['growth', 7] };
system.runInterval(() => {
  for (const sp of readJSON(SPRINKLERS, [])) {
    const dim = world.getDimension(sp.dim); if (!dim) continue;
    let kind; try { kind = dim.getBlock(sp)?.typeId; } catch { continue; }
    const cfg = SPRINKLE[kind]; if (!cfg) continue;
    for (let dx = -cfg.reach; dx <= cfg.reach; dx++) for (let dz = -cfg.reach; dz <= cfg.reach; dz++) for (let dy = -1; dy <= 1; dy++) {
      if (Math.random() >= cfg.chance) continue;
      let b; try { b = dim.getBlock({ x: sp.x + dx, y: sp.y + dy, z: sp.z + dz }); } catch { continue; }
      const g = GROWS[b?.typeId]; if (!g) continue;
      let v; try { v = b.permutation.getState(g[0]); } catch { continue; }
      if (typeof v !== 'number' || v >= g[1]) continue;
      try { b.setPermutation(b.permutation.withState(g[0], v + 1)); } catch { /* left */ }
    }
    try { dim.spawnParticle('minecraft:villager_happy', { x: sp.x + 0.5, y: sp.y + 1.2, z: sp.z + 0.5 }); } catch { /* unloaded */ }
  }
}, 100);

// The trash can: use it holding something to destroy that; with an empty hand, to take back the last thing you threw away.
const lastTrash = new Map();
world.beforeEvents.playerInteractWithBlock.subscribe((ev) => {
  if (ev.block?.typeId !== TRASH || !ev.isFirstEvent) return;
  ev.cancel = true; const p = ev.player; const item = ev.itemStack;
  system.run(() => {
    if (item) {
      lastTrash.set(p.id, item); put(p, EquipmentSlot.Mainhand, undefined);
      say(p, `§7Trashed ${item.amount} ${itemName(item.typeId, item.nameTag)} (use it with an empty hand to undo)`); try { p.playSound('random.fizz', { volume: 0.5 }); } catch { /* left */ }
      return;
    }
    const back = lastTrash.get(p.id); if (!back) { say(p, '§7Nothing to undo'); return; }
    lastTrash.delete(p.id); const left = inv(p)?.addItem(back); if (left) p.dimension.spawnItem(left, p.location);
    say(p, `§7Took back ${back.amount} ${itemName(back.typeId, back.nameTag)}`);
  });
});

// The ender pouch: your ender chest, opened from your hand (the backpack's menu).
world.afterEvents.itemUse.subscribe(({ source: p, itemStack }) => {
  if (itemStack?.typeId !== POUCH || p?.typeId !== 'minecraft:player' || open.has(p.id)) return;
  let container; try { container = p.getComponent('minecraft:ender_inventory').container; } catch { container = undefined; }
  if (!container) { say(p, '§cCouldn\'t reach your ender chest'); return; }
  open.set(p.id, { container, size: container.size, label: 'Ender Pouch', ender: true });
  try { p.playSound('random.enderchestopen'); } catch { /* left */ }
  bagMenu(p);
});

world.afterEvents.playerLeave.subscribe(({ playerId }) => { held.delete(playerId); hasMagnet.delete(playerId); deathMarks.delete(playerId); });

// ---------- a pickaxe used on a block (not mined): a torch from your inventory placed there ----------

/** Blocks used for something of their own (a chest, a door…): a pickaxe used on them does what they do. */
const OWN_USE = /chest|barrel|door|gate|trapdoor|button|lever|crafting|furnace|smoker|anvil|table|bed|shulker|hopper|dispenser|dropper|bell|lectern|beacon|enchant|loom|grindstone|stonecutter|cartography|smithing|brewing|cauldron|noteblock|jukebox|repeater|comparator|daylight|sign|crafter|vault|campfire|composter|respawn|lodestone|cake|flower_pot|frame|chiseled_bookshelf|decorated_pot/;
const TORCH_FACE = { Up: 'top', North: 'north', South: 'south', East: 'east', West: 'west' };
const OFFSET = { Up: [0, 1, 0], North: [0, 0, -1], South: [0, 0, 1], East: [1, 0, 0], West: [-1, 0, 0] };
world.beforeEvents.playerInteractWithBlock.subscribe((ev) => {
  const { player: p, block, blockFace, itemStack } = ev;
  if (!ev.isFirstEvent || p.isSneaking || !itemStack?.typeId?.endsWith('_pickaxe') || !TORCH_FACE[blockFace]) return;
  if (!block.typeId.startsWith('minecraft:') || OWN_USE.test(block.typeId)) return;
  const c = inv(p); let slot = -1; if (c) for (let i = 0; i < c.size; i++) if (c.getItem(i)?.typeId === 'minecraft:torch') { slot = i; break; }
  if (slot < 0 && !creative(p)) return;
  ev.cancel = true;
  system.run(() => {
    const [dx, dy, dz] = OFFSET[blockFace]; const at = { x: block.location.x + dx, y: block.location.y + dy, z: block.location.z + dz };
    let target; try { target = p.dimension.getBlock(at); } catch { return; } if (!target || !(target.isAir || target.typeId === 'minecraft:air')) return;
    try { target.setPermutation(BlockPermutation.resolve('minecraft:torch', { torch_facing_direction: TORCH_FACE[blockFace] })); } catch { try { target.setType('minecraft:torch'); } catch { return; } }
    if (!creative(p) && c) { const it = c.getItem(slot); if (it?.typeId === 'minecraft:torch') { if (it.amount > 1) { it.amount -= 1; c.setItem(slot, it); } else c.setItem(slot, undefined); } }
    try { p.playSound('dig.wood', { location: at }); } catch { /* gone */ }
  });
});
