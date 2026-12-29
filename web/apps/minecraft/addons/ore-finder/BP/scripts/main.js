// Mining Plus: the Ore Finder & Spawner Locator (Minecraft Bedrock, Script API); the metals are in metals-main.js.
//
// Ore Finders: used (Button 1, the attack/swing button, or the use button), every matching ore block within a
// 32-block sphere is outlined, each block's own cube, for 30 seconds, seen through walls (debug shapes, drawn for that
// player only), so a vein shows its true shape. 10 uses each (none spent when nothing's there).
//
// Spawner Locator (unassigned): hit (Button 1) or use it on a monster spawner and it becomes that spawner's kind: from
// the place around it (a Nether fortress: Blaze, a bastion: Magma Cube, a mineshaft: Cave Spider), else from what the
// spawner spawns while you're near (a dungeon: Zombie, Skeleton or Spider), else you're asked. Trial Chamber spawners
// aren't taken. A Zombie (…) Spawner Locator, held, points at the nearest zombie spawner it knows: a marker on the
// locator bar, an arrow in front of you aimed right at the block, and how far and how far up or down. Spawners are
// learned as you pass them (any within 48 blocks while a locator is held) and kept with the world.
import { UI, iconOf } from './cc-guide.js'; // (the shared menu style)
import { world, system, BlockVolume, ItemStack, EquipmentSlot, GameMode, LocationWaypoint, WaypointTexture } from '@minecraft/server';
import { debugDrawer, DebugBox, DebugArrow, DebugText } from '@minecraft/debug-utilities';
import { ActionFormData } from '@minecraft/server-ui';
import { NS, RADIUS, HIGHLIGHT_SECONDS, USES, MAX_BOXES, FINDERS, SPAWNER_MOBS, SPAWNER, TRIAL_SPAWNER, LOCATOR, locatorId, PLACE_BLOCKS } from './data.js';
import { inSphere, searchCube, placeOf, mobOf, inSpawnArea, nearestSpawner, remember, arrowFor, heightWords, toward } from './logic.js';
import './cc-guide.js'; // (its guide book on first getting one of its items, and /instructions)
import './metals-main.js'; // (the metals: ores, gear, powers, the Enderite beacon)

const FINDER_BY_ID = new Map(FINDERS.map((f) => [`${NS}:${f.id}`, f]));
const MOB_BY_LOCATOR = new Map(SPAWNER_MOBS.map((m) => [locatorId(m.mob), m]));
const USES_KEY = `${NS}:uses`;
const SPAWNERS_KEY = `${NS}:spawners`;
/** Spawners are learned this far around a player holding a locator. */
const LEARN_RADIUS = 48;

// ---------- small helpers ----------

const held = (player) => player.getComponent('minecraft:equippable')?.getEquipment(EquipmentSlot.Mainhand);
const setHeld = (player, item) => player.getComponent('minecraft:equippable')?.setEquipment(EquipmentSlot.Mainhand, item);
const say = (player, text) => { try { player.onScreenDisplay.setActionBar(text); } catch { /* left */ } };
const rgba = ([r, g, b], alpha = 1) => ({ red: r, green: g, blue: b, alpha });
const keyOf = (d, x, y, z) => `${d}|${x}|${y}|${z}`;
/** One action per press: a swing and a use on the same click count once. */
const lastAct = new Map();
function debounce(player, ticks = 8) {
  const now = system.currentTick; const t = lastAct.get(player.id) ?? -99;
  if (now - t < ticks) return false;
  lastAct.set(player.id, now); return true;
}

// ---------- Ore Finders ----------

/** The outlines each player has up (so a new search replaces the last). */
const outlines = new Map();

function useFinder(player, item, finder) {
  const dim = player.dimension; const at = player.location;
  const { min, max } = dim.heightRange;
  const cube = searchCube(at, RADIUS, min, max);
  let found = [];
  try {
    const list = dim.getBlocks(new BlockVolume(cube.from, cube.to), { includeTypes: finder.blocks, location: at, closest: MAX_BOXES * 2 }, true);
    for (const l of list.getBlockLocationIterator()) if (inSphere(at, l.x, l.y, l.z)) found.push(l);
  } catch (e) { say(player, `§cCouldn't search here: ${e?.message ?? e}`); return; }
  if (found.length > MAX_BOXES) found = found.slice(0, MAX_BOXES);
  if (!found.length) { say(player, `§7No ${finder.name.replace(' Finder', '').toLowerCase()} within ${RADIUS} blocks (no use spent)`); player.playSound('note.bass', { pitch: 0.7 }); return; }

  // Every block its own cube, through walls, for this player, for 30 seconds.
  for (const s of outlines.get(player.id) ?? []) { try { s.remove(); } catch { /* gone */ } }
  const shapes = [];
  for (const l of found) {
    const box = new DebugBox({ dimension: dim, x: l.x + 0.5, y: l.y + 0.5, z: l.z + 0.5 });
    box.bound = { x: 1.01, y: 1.01, z: 1.01 };
    box.color = rgba(finder.color);
    box.timeLeft = HIGHLIGHT_SECONDS;
    box.visibleTo = [player];
    box.maximumRenderDistance = RADIUS * 2 + 16;
    debugDrawer.addShape(box);
    shapes.push(box);
    // (Boxes are hidden behind blocks: a marker in the ore's color at its middle shows through them, since text can
    // be drawn without the depth test.)
    const mark = new DebugText({ dimension: dim, x: l.x + 0.5, y: l.y + 0.5, z: l.z + 0.5 }, '■');
    mark.depthTest = false;
    mark.color = rgba(finder.color);
    mark.backgroundColorOverride = { ...rgba(finder.color), alpha: 0.55 };
    mark.timeLeft = HIGHLIGHT_SECONDS;
    mark.visibleTo = [player];
    mark.maximumRenderDistance = RADIUS * 2 + 16;
    debugDrawer.addShape(mark);
    shapes.push(mark);
  }
  outlines.set(player.id, shapes);

  // One use spent (not in Creative); the last one breaks it.
  const left = spendUse(player, item);
  player.playSound('random.orb', { pitch: 1.4 });
  say(player, `§a${found.length} ${finder.name.replace(' Finder', '').toLowerCase()} block${found.length === 1 ? '' : 's'} outlined for ${HIGHLIGHT_SECONDS} s§r · §7${left} use${left === 1 ? '' : 's'} left`);
}

function spendUse(player, item) {
  const creative = player.getGameMode() === GameMode.Creative;
  // (Uses are the item's durability, so it has a tool's bar; a finder from before kept its count as a property.)
  const dur = item.getComponent('minecraft:durability');
  const max = dur?.maxDurability ?? USES;
  const old = item.getDynamicProperty(USES_KEY);
  let used = old != null ? USES - Number(old) : (dur?.damage ?? 0);
  if (!creative) used += 1;
  const left = Math.max(0, Math.min(USES, max) - used);
  if (left <= 0) {
    setHeld(player, undefined);
    player.playSound('random.break');
    return 0;
  }
  if (old != null) item.setDynamicProperty(USES_KEY, undefined);
  if (dur) dur.damage = Math.round((used / USES) * max);
  item.setLore([`§7Uses left: ${left}/${USES}`, `§8Outlines ores within ${RADIUS} blocks for ${HIGHLIGHT_SECONDS} s`]);
  setHeld(player, item);
  return left;
}

// ---------- Spawners: what's known ----------

let known = null;
function spawners() {
  if (!known) { try { known = JSON.parse(String(world.getDynamicProperty(SPAWNERS_KEY) ?? '[]')); } catch { known = []; } }
  return known;
}
function keep(s) {
  known = remember(spawners(), s);
  try { world.setDynamicProperty(SPAWNERS_KEY, JSON.stringify(known)); } catch { known = known.slice(-300); world.setDynamicProperty(SPAWNERS_KEY, JSON.stringify(known)); }
}
const knownAt = (d, x, y, z) => spawners().find((s) => s.d === d && s.x === x && s.y === y && s.z === z) ?? null;

/** What the blocks around a spawner say about it (see placeOf). */
function placeAround(block) {
  const counts = {}; const ids = new Set(Object.values(PLACE_BLOCKS).flat());
  const { x, y, z } = block.location;
  for (let dx = -5; dx <= 5; dx++) for (let dy = -3; dy <= 4; dy++) for (let dz = -5; dz <= 5; dz++) {
    try { const b = block.dimension.getBlock({ x: x + dx, y: y + dy, z: z + dz }); if (b && ids.has(b.typeId)) counts[b.typeId] = (counts[b.typeId] ?? 0) + 1; } catch { /* unloaded */ }
  }
  return placeOf(counts);
}

/** Spawners being listened to (what they spawn says what they are): key → { d, x, y, z, player?, until }. */
const listening = new Map();

world.afterEvents.entitySpawn.subscribe(({ entity, cause }) => {
  if (cause !== 'Spawned' || !listening.size) return;
  let mob; let loc; let d;
  try { mob = mobOf(entity.typeId); loc = entity.location; d = entity.dimension.id; } catch { return; }
  if (!mob) return;
  for (const [k, s] of listening) {
    if (s.d !== d || !inSpawnArea(s, loc)) continue;
    // (A dungeon only holds zombies, skeletons or spiders: anything else near it is a natural spawn.)
    if (s.dungeon && !['zombie', 'skeleton', 'spider'].includes(mob)) continue;
    listening.delete(k);
    keep({ d: s.d, x: s.x, y: s.y, z: s.z, t: mob });
    if (s.player?.isValid) assign(s.player, mob, s);
  }
});

// ---------- Spawner Locator (unassigned): set to a spawner ----------

function onSpawner(player, block) {
  if (block.typeId === TRIAL_SPAWNER) { say(player, '§cTrial Chamber spawners can\'t be tracked by a Spawner Locator'); return; }
  if (block.typeId !== SPAWNER) return;
  const { x, y, z } = block.location; const d = block.dimension.id;
  const k = knownAt(d, x, y, z);
  if (k && k.t !== 'dungeon' && k.t !== 'unknown') { assign(player, k.t, k); return; }
  const place = placeAround(block);
  if (place && place !== 'dungeon') { keep({ d, x, y, z, t: place }); assign(player, place, { x, y, z }); return; }
  // A dungeon's (or one placed by someone): what it spawns says what it is. Stay near: it spawns every 10-40 s.
  keep({ d, x, y, z, t: place ?? 'unknown' });
  listening.set(keyOf(d, x, y, z), { d, x, y, z, player, dungeon: place === 'dungeon', until: system.currentTick + 20 * 60 });
  say(player, '§eListening to this spawner… stay within 16 blocks until it spawns something');
  player.playSound('block.click');
}

/** The unassigned locator in hand becomes this mob's. */
function assign(player, mob, s) {
  const item = held(player);
  if (item?.typeId !== LOCATOR) { say(player, '§7Hold the Spawner Locator to set it'); return; }
  const m = SPAWNER_MOBS.find((o) => o.mob === mob);
  const out = new ItemStack(locatorId(mob), 1);
  out.setLore([`§7Points to the nearest ${m.name.toLowerCase()} spawner`, `§8Set at ${s.x}, ${s.y}, ${s.z}`]);
  if (item.amount > 1) { item.amount -= 1; setHeld(player, item); player.getComponent('minecraft:inventory')?.container?.addItem(out); } else setHeld(player, out);
  player.playSound('random.levelup', { pitch: 1.6 });
  say(player, `§a${m.name} Spawner Locator§r: points to the nearest ${m.name.toLowerCase()} spawner`);
}

/** Nothing spawned in time: asked (only the dungeon kinds for a dungeon's). */
system.runInterval(() => {
  const now = system.currentTick;
  for (const [k, s] of listening) {
    if (now < s.until) continue;
    listening.delete(k);
    if (!s.player?.isValid) continue;
    const choices = s.dungeon ? SPAWNER_MOBS.filter((m) => ['zombie', 'skeleton', 'spider'].includes(m.mob)) : SPAWNER_MOBS;
    const form = new ActionFormData().title(`${UI.tiles}Spawner Locator`).body(`It didn't spawn anything yet. Which mob is spinning in the spawner at ${s.x}, ${s.y}, ${s.z}?`);
    for (const m of choices) form.button(m.name, `textures/items/spawn_eggs/spawn_egg_${String(m.mob).replace('minecraft:', '')}`);
    form.show(s.player).then((r) => {
      if (r.canceled || r.selection == null) return;
      const mob = choices[r.selection].mob;
      keep({ d: s.d, x: s.x, y: s.y, z: s.z, t: mob });
      assign(s.player, mob, s);
    }).catch(() => {});
  }
}, 20);

world.afterEvents.entityHitBlock.subscribe(({ damagingEntity: p, hitBlock }) => {
  if (p?.typeId !== 'minecraft:player') return;
  const item = held(p);
  if (item?.typeId === LOCATOR && debounce(p)) onSpawner(p, hitBlock);
});
world.beforeEvents.playerInteractWithBlock.subscribe((ev) => {
  if (!ev.isFirstEvent || ev.itemStack?.typeId !== LOCATOR) return;
  if (ev.block.typeId !== SPAWNER && ev.block.typeId !== TRIAL_SPAWNER) return;
  ev.cancel = true;
  const { player, block } = ev;
  system.run(() => { if (debounce(player)) onSpawner(player, block); });
});

// ---------- Ore Finders: Button 1 (swing) or use ----------

function tryFinder(player, item) {
  const f = item && FINDER_BY_ID.get(item.typeId);
  if (f && debounce(player)) useFinder(player, item, f);
}
world.afterEvents.playerSwingStart.subscribe(({ player, heldItemStack }) => tryFinder(player, heldItemStack ?? held(player)));
world.afterEvents.itemUse.subscribe(({ source, itemStack }) => { if (source?.typeId === 'minecraft:player') tryFinder(source, itemStack); });

// ---------- Spawner Locators: pointing ----------

const pointers = new Map(); // player id → { waypoint, arrow }

/** Spawners near a player holding a locator: learned (their kind from the place, or listened to). */
function learnAround(player) {
  const dim = player.dimension; const at = player.location; const { min, max } = dim.heightRange;
  const c = searchCube(at, LEARN_RADIUS, min, max);
  let list;
  try { list = dim.getBlocks(new BlockVolume(c.from, c.to), { includeTypes: [SPAWNER], location: at, closest: 12 }, true); } catch { return; }
  for (const l of list.getBlockLocationIterator()) {
    if (knownAt(dim.id, l.x, l.y, l.z)) continue;
    let block; try { block = dim.getBlock(l); } catch { continue; }
    if (!block) continue;
    const place = placeAround(block);
    keep({ d: dim.id, x: l.x, y: l.y, z: l.z, t: place ?? 'unknown' });
    if (!place || place === 'dungeon') listening.set(keyOf(dim.id, l.x, l.y, l.z), { d: dim.id, x: l.x, y: l.y, z: l.z, dungeon: place === 'dungeon', until: system.currentTick + 20 * 60 * 10 });
  }
}

function clearPointer(player) {
  const p = pointers.get(player.id); if (!p) return;
  try { p.arrow?.remove(); } catch { /* gone */ }
  try { if (p.waypoint) p.waypoint.isEnabled = false; } catch { /* gone */ }
}

system.runInterval(() => {
  for (const player of world.getAllPlayers()) {
    const item = held(player); const m = item && MOB_BY_LOCATOR.get(item.typeId);
    if (!m) { clearPointer(player); continue; }
    if (system.currentTick % 60 === 0) learnAround(player);
    const head = player.getHeadLocation();
    const target = nearestSpawner(spawners(), player.dimension.id, head, m.mob);
    const p = pointers.get(player.id) ?? {};
    try { p.arrow?.remove(); } catch { /* gone */ }
    if (!target) {
      if (p.waypoint) p.waypoint.isEnabled = false;
      say(player, `§7No ${m.name.toLowerCase()} spawner known yet: they're found within ${LEARN_RADIUS} blocks as you explore`);
      pointers.set(player.id, p); continue;
    }
    const to = { x: target.x + 0.5, y: target.y + 0.5, z: target.z + 0.5 };
    // On the locator bar, as a compass would.
    try {
      const at = { dimension: player.dimension, ...to };
      if (!p.waypoint) {
        p.waypoint = new LocationWaypoint(at, { textureBoundsList: [{ lowerBound: 0, texture: WaypointTexture.SmallStar }] }, { red: m.arrow[0], green: m.arrow[1], blue: m.arrow[2] });
        player.locatorBar.addWaypoint(p.waypoint);
      } else { p.waypoint.setDimensionLocation(at); p.waypoint.isEnabled = true; }
    } catch { /* locator bar off */ }
    // An arrow in front of you, aimed right at the spawner block (through walls).
    const v = player.getViewDirection();
    const from = { x: head.x + v.x * 1.2, y: head.y - 0.35 + v.y * 1.2, z: head.z + v.z * 1.2 };
    const arrow = new DebugArrow({ dimension: player.dimension, ...from }, toward(from, to, 0.9));
    arrow.color = rgba(m.arrow); arrow.timeLeft = 0.3; arrow.visibleTo = [player]; arrow.headLength = 0.25; arrow.headRadius = 0.1;
    debugDrawer.addShape(arrow);
    p.arrow = arrow; pointers.set(player.id, p);
    // (A dungeon's spawner nearer than that, not identified yet (zombie, skeleton or spider): said, so it can be checked.)
    const maybe = ['zombie', 'skeleton', 'spider'].includes(m.mob) ? nearestSpawner(spawners(), player.dimension.id, head, 'dungeon') : null;
    const hint = maybe && maybe.distance < target.distance ? ` §8· an unidentified dungeon spawner ${Math.round(maybe.distance)} blocks ${arrowFor(v.x, v.z, maybe.x + 0.5 - head.x, maybe.z + 0.5 - head.z)}: get within 16 to identify it` : '';
    say(player, `${arrowFor(v.x, v.z, to.x - head.x, to.z - head.z)} §f${m.name} spawner§r · ${Math.round(target.distance)} blocks · ${heightWords(to.y - head.y)}${hint}`);
  }
}, 4);

world.afterEvents.playerLeave.subscribe(({ playerId }) => { pointers.delete(playerId); outlines.delete(playerId); lastAct.delete(playerId); });
