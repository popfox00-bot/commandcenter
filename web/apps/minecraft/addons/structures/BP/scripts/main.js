// Structures (Minecraft Bedrock, Script API): save a build and have it build itself up again anywhere.
//
// The Builder's Wand: use it on a block to set one corner of a box, on another to set the other; the box is traced in
// particles while you hold the wand, and you name it to save the design (the game's own structure save: every block
// exact, its states, and in Creative what's in chests and on signs). Sneak and use the wand on a block to build a
// design there: in Creative at once; in Survival only with the blocks in your inventory (taken as it starts), over
// clear ground, without what no item makes, and with chests empty (so nothing is copied for free). It builds up layer
// by layer from the bottom, turned and mirrored whichever way you choose, its spot outlined while you decide. Survival
// takes blocks from chests near you too. Undo the last build; make blueprints of designs; or build from the library.
import { UI } from './cc-guide.js'; // (the shared menu style)
import { world, system, GameMode, StructureSaveMode, StructureRotation, StructureAnimationMode, StructureMirrorAxis, BlockPermutation, ItemStack } from '@minecraft/server';
import { ActionFormData, ModalFormData } from '@minecraft/server-ui';
import { NS, WAND, UNOBTAINABLE, LIQUIDS, REPLACEABLE, BLUEPRINT, CHEST_REACH, CONTAINERS, LIBRARY, libSize } from './data.js';
import { boxOf, tooBig, boxEdges, turned, needs, missing, buildSeconds, listOf } from './logic.js';
import './cc-guide.js'; // (its guide book on first getting one of its items, and /instructions)
import { placementsMenu } from './placements.js'; // (1.2.0: placements, Litematica's way)

const K = (s) => `${NS}:${s}`;
const say = (p, text) => { try { p.onScreenDisplay.setActionBar(text); } catch { /* gone */ } };
const creative = (p) => { try { return p.getGameMode() === GameMode.Creative; } catch { return false; } };
const inv = (p) => { try { return p.getComponent('minecraft:inventory')?.container; } catch { return undefined; } };
const DESIGNS = K('designs');
const designs = () => { try { return JSON.parse(world.getDynamicProperty(DESIGNS) ?? '[]'); } catch { return []; } };
const saveDesigns = (list) => { try { world.setDynamicProperty(DESIGNS, JSON.stringify(list)); } catch { /* full */ } };
const NORMAL = { Up: [0, 1, 0], Down: [0, -1, 0], North: [0, 0, -1], South: [0, 0, 1], East: [1, 0, 0], West: [-1, 0, 0] };
const where = (l) => `${l.x}, ${l.y}, ${l.z}`;
const MIRRORS = [['Not mirrored', StructureMirrorAxis.None], ['Mirrored left to right', StructureMirrorAxis.X], ['Mirrored front to back', StructureMirrorAxis.Z]];
const TURNS = [['As saved', StructureRotation.None], ['A quarter turn right', StructureRotation.Rotate90], ['Half a turn', StructureRotation.Rotate180], ['A quarter turn left', StructureRotation.Rotate270]];

/** player id → { a, b, dim } (the corners picked) */
const picks = new Map();
let lastWandTick = new Map();

// ---------- the wand on a block: corners (sneak: build here) ----------

world.beforeEvents.playerInteractWithBlock.subscribe((ev) => {
  if (ev.itemStack?.typeId !== WAND || !ev.isFirstEvent) return;
  ev.cancel = true;
  const p = ev.player; const at = { x: ev.block.location.x, y: ev.block.location.y, z: ev.block.location.z }; const dim = ev.block.dimension; const face = ev.blockFace;
  lastWandTick.set(p.id, system.currentTick);
  system.run(() => {
    if (p.isSneaking) { buildMenu(p, dim, at, face); return; }
    const s = picks.get(p.id);
    if (!s || s.b || s.dim !== dim.id) { picks.set(p.id, { a: at, dim: dim.id }); say(p, `§bCorner 1: ${where(at)} §7(use the wand on the opposite corner)`); return; }
    s.b = at; const box = boxOf(s.a, s.b);
    if (tooBig(box.size)) { say(p, `§cToo big: ${box.size.x} × ${box.size.y} × ${box.size.z} (64 each way at most)`); s.b = undefined; return; }
    say(p, `§bCorner 2: ${where(at)} §7· ${box.size.x} × ${box.size.y} × ${box.size.z}`);
    saveForm(p);
  });
});

// The wand used in the air: the menu.
world.afterEvents.itemUse.subscribe(({ source: p, itemStack }) => {
  if (itemStack?.typeId !== WAND || p?.typeId !== 'minecraft:player') return;
  if ((lastWandTick.get(p.id) ?? -9) >= system.currentTick - 1) return; // (that was on a block)
  const s = picks.get(p.id); const both = s?.a && s?.b;
  const form = new ActionFormData().title(UI.cards + "Builder's Wand").body(both ? `Selected: ${boxOf(s.a, s.b).size.x} × ${boxOf(s.a, s.b).size.y} × ${boxOf(s.a, s.b).size.z}` : 'Use the wand on two opposite corners of your build to select it. Sneak and use it on a block to build a saved design there.');
  const acts = [];
  if (both) acts.push(['Save the selection', () => saveForm(p)]);
  acts.push(['Placements (ghost builds)', () => placementsMenu(p)]);
  acts.push(['My designs', () => listMenu(p)]);
  if (lastBuild.has(p.id)) acts.push(['Undo my last build', () => undo(p)]);
  if (s) acts.push(['Clear the selection', () => { picks.delete(p.id); say(p, '§7Selection cleared'); }]);
  for (const [t] of acts) form.button(t);
  form.show(p).then((r) => { if (!r.canceled && r.selection != null) acts[r.selection][1](); }).catch(() => {});
});

// While holding the wand, the box (or the first corner) traced in particles.
system.runInterval(() => {
  for (const p of world.getAllPlayers()) {
    const s = picks.get(p.id); if (!s) continue;
    let holding = false; try { holding = p.getComponent('minecraft:equippable')?.getEquipment('Mainhand')?.typeId === WAND; } catch { /* left */ }
    if (!holding || p.dimension.id !== s.dim) continue;
    const box = s.b ? boxOf(s.a, s.b) : boxOf(s.a, s.a);
    for (const q of boxEdges(box.min, box.max)) { try { p.dimension.spawnParticle(s.b ? 'minecraft:endrod' : 'minecraft:villager_happy', q); } catch { /* unloaded */ } }
  }
}, 10);

// ---------- saving ----------

function saveForm(p) {
  const s = picks.get(p.id); if (!s?.a || !s?.b) return;
  const box = boxOf(s.a, s.b);
  new ModalFormData().title('Save this design').textField(`${box.size.x} × ${box.size.y} × ${box.size.z} blocks. Name it:`, 'House, Farm, Tower…', { defaultValue: `Design ${designs().length + 1}` }).show(p).then((r) => {
    if (r.canceled) return;
    const name = String(r.formValues?.[0] ?? '').trim().slice(0, 32) || `Design ${designs().length + 1}`;
    const sid = `${NS}:d_${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
    try { world.structureManager.createFromWorld(sid, p.dimension, box.min, box.max, { includeBlocks: true, includeEntities: false, saveMode: StructureSaveMode.World }); } catch { say(p, '§cCouldn\'t save it here'); return; }
    const list = designs(); list.push({ id: sid, name, size: box.size }); saveDesigns(list);
    picks.delete(p.id); say(p, `§aSaved "${name}" (${box.size.x} × ${box.size.y} × ${box.size.z})`);
    try { p.playSound('random.levelup', { pitch: 1.6 }); } catch { /* left */ }
  }).catch(() => {});
}
function listMenu(p) {
  const list = designs();
  if (!list.length) { say(p, '§7No designs saved yet'); return; }
  const form = new ActionFormData().title(UI.cards + 'My designs').body('Tap one to make a blueprint of it or delete it. (To build one, sneak and use the wand on a block.)');
  for (const d of list) form.button(`${d.name}\n§8${d.size.x} × ${d.size.y} × ${d.size.z}`, 'textures/items/blueprint');
  form.show(p).then((r) => {
    if (r.canceled || r.selection == null) return;
    const d = list[r.selection];
    new ActionFormData().title(UI.cards + `"${d.name}"`).body('A blueprint is a paper you can keep or give away: hold it in your off hand to build it, or use it to add it to your designs.').button('Make a blueprint (a paper)').button('§cDelete').button('Back').show(p).then((q) => {
      if (q.canceled || q.selection == null || q.selection === 2) return;
      if (q.selection === 0) { makeBlueprint(p, d); return; }
      // (Deleted from the list; kept for any blueprint made of it.)
      if (!d.blueprints) { try { world.structureManager.delete(d.id); } catch { /* gone */ } }
      saveDesigns(designs().filter((o) => o.id !== d.id)); say(p, `§7Deleted "${d.name}"`);
    }).catch(() => {});
  }).catch(() => {});
}
function makeBlueprint(p, d) {
  const c = inv(p);
  if (!creative(p)) {
    let at = -1; for (let i = 0; c && i < c.size; i++) if (c.getItem(i)?.typeId === 'minecraft:paper') { at = i; break; }
    if (at < 0) { say(p, '§7A blueprint takes a paper'); return; }
    const it = c.getItem(at); if (it.amount > 1) { it.amount -= 1; c.setItem(at, it); } else c.setItem(at, undefined);
  }
  const bp = new ItemStack(BLUEPRINT); bp.setDynamicProperty(K('design'), JSON.stringify(d)); bp.setLore([`§7${d.name}`, `§8${d.size.x} × ${d.size.y} × ${d.size.z}`, '§8Off hand + sneak-use the wand: build it']);
  const left = c?.addItem(bp); if (left) p.dimension.spawnItem(left, p.location);
  const list = designs(); const mine = list.find((o) => o.id === d.id); if (mine) { mine.blueprints = (mine.blueprints ?? 0) + 1; saveDesigns(list); }
  say(p, `§aBlueprint of "${d.name}"`);
}
const blueprintOf = (it) => { try { return it?.typeId === BLUEPRINT ? JSON.parse(it.getDynamicProperty(K('design')) ?? 'null') : null; } catch { return null; } };
// A blueprint used: its design added to the world's designs (if it isn't there).
world.afterEvents.itemUse.subscribe(({ source: p, itemStack }) => {
  const d = blueprintOf(itemStack); if (!d) return;
  const list = designs(); if (list.some((o) => o.id === d.id)) { say(p, `§7"${d.name}" is already in your designs`); return; }
  list.push(d); saveDesigns(list); say(p, `§aAdded "${d.name}" to your designs`);
});

// ---------- building ----------

/** What a structure holds at a spot, for the reckoning. */
function blockOf(st, x, y, z) {
  let perm; try { perm = st.getBlockPermutation({ x, y, z }); } catch { return null; }
  if (!perm) return null;
  return { type: perm.type.id, state: (n) => { try { return perm.getState(n); } catch { return undefined; } }, get item() { try { return perm.getItemStack(1)?.typeId; } catch { return undefined; } }, perm };
}
/** A library design, its structure made the first time it's wanted. */
function libDesign(lib) {
  const sid = `${NS}:lib_${lib.key}`; const size = libSize(lib);
  try {
    if (!world.structureManager.get(sid)) {
      const st = world.structureManager.createEmpty(sid, size, StructureSaveMode.World);
      lib.layers.forEach((layer, y) => layer.forEach((row, z) => [...row].forEach((ch, x) => { const b = lib.blocks[ch]; if (b) st.setBlockPermutation({ x, y, z }, BlockPermutation.resolve(b[0], b[1] ?? {})); })));
    }
  } catch { return null; }
  return { id: sid, name: `Library: ${lib.name}`, size };
}
function buildMenu(p, dim, at, face) {
  const n = NORMAL[face] ?? [0, 1, 0]; const origin = { x: at.x + n[0], y: at.y + n[1], z: at.z + n[2] };
  // (A blueprint in the off hand: that design, straight away.)
  let off; try { off = p.getComponent('minecraft:equippable')?.getEquipment('Offhand'); } catch { off = undefined; }
  const fromPaper = blueprintOf(off); if (fromPaper) { turnMenu(p, dim, origin, fromPaper); return; }
  const list = [...designs(), ...LIBRARY.map(libDesign).filter(Boolean)];
  const form = new ActionFormData().title(UI.cards + 'Build a design here').body(`Its corner goes at ${where(origin)}, and it builds out east, south and up from there.`);
  for (const d of list) form.button(`${d.name}\n§8${d.size.x} × ${d.size.y} × ${d.size.z}`, 'textures/items/blueprint');
  form.show(p).then((r) => {
    if (r.canceled || r.selection == null) return;
    turnMenu(p, dim, origin, list[r.selection]);
  }).catch(() => {});
}
function turnMenu(p, dim, origin, d) {
  const turn = new ActionFormData().title(UI.cards + `Turn "${d.name}"?`); for (const [t] of TURNS) turn.button(t);
  turn.show(p).then((q) => {
    if (q.canceled || q.selection == null) return;
    const rotation = TURNS[q.selection][1];
    const mirror = new ActionFormData().title(UI.cards + `Mirror "${d.name}"?`); for (const [t] of MIRRORS) mirror.button(t);
    mirror.show(p).then((m) => { if (!m.canceled && m.selection != null) confirmBuild(p, dim, origin, d, rotation, MIRRORS[m.selection][1]); }).catch(() => {});
  }).catch(() => {});
}
/** Blocks in chests and barrels within reach of the player: [{ container }] */
function nearChests(p) {
  const out = []; const f = { x: Math.floor(p.location.x), y: Math.floor(p.location.y), z: Math.floor(p.location.z) };
  for (let dx = -CHEST_REACH; dx <= CHEST_REACH; dx++) for (let dy = -CHEST_REACH; dy <= CHEST_REACH; dy++) for (let dz = -CHEST_REACH; dz <= CHEST_REACH; dz++) {
    let b; try { b = p.dimension.getBlock({ x: f.x + dx, y: f.y + dy, z: f.z + dz }); } catch { continue; }
    if (!CONTAINERS.includes(b?.typeId)) continue;
    try { const c = b.getComponent('minecraft:inventory')?.container; if (c && !out.includes(c)) out.push(c); } catch { /* none */ }
  }
  return out;
}
function confirmBuild(p, dim, origin, d, rotation, mirror = StructureMirrorAxis.None) {
  let st; try { st = world.structureManager.get(d.id); } catch { st = undefined; }
  if (!st) { say(p, '§cThat design is gone'); return; }
  const size = turned(d.size, rotation); const free = creative(p);
  let body = `${size.x} × ${size.y} × ${size.z}, built up from the bottom in ${buildSeconds(size)} s.`;
  let need = null;
  if (!free) {
    need = needs(d.size, (x, y, z) => blockOf(st, x, y, z));
    // (It mustn't break anything: the spot must be clear.)
    let blocked = 0;
    for (let x = 0; x < size.x; x++) for (let y = 0; y < size.y; y++) for (let z = 0; z < size.z; z++) {
      let t = 'minecraft:air'; try { t = dim.getBlock({ x: origin.x + x, y: origin.y + y, z: origin.z + z })?.typeId ?? 'minecraft:air'; } catch { /* unloaded */ }
      if (!REPLACEABLE.includes(t)) blocked++;
    }
    if (blocked) { say(p, `§cClear the spot first: ${blocked} block${blocked === 1 ? '' : 's'} in the way`); outline(p, origin, size); return; }
    const have = {}; for (const c of [inv(p), ...nearChests(p)]) for (let i = 0; c && i < c.size; i++) { const it = c.getItem(i); if (it) have[it.typeId] = (have[it.typeId] ?? 0) + it.amount; }
    const short = missing(need.items, have);
    if (short.length) { body += `\n\n§cYou need: ${listOf(Object.fromEntries(short))}`; }
    body += `\n\n§rIt takes: ${listOf(need.items) || 'nothing'}`;
    if (Object.keys(need.left).length) body += `\n§7Left out (Survival can't make): ${listOf(need.left)}`;
    body += '\n§7Chests and the like come empty; signs blank.';
    if (short.length) { new ActionFormData().title(UI.cards + `Can't build "${d.name}" yet`).body(body).button('OK').show(p).catch(() => {}); outline(p, origin, size); return; }
  }
  // (Its spot outlined while you decide.)
  const max = { x: origin.x + size.x - 1, y: origin.y + size.y - 1, z: origin.z + size.z - 1 };
  const showing = system.runInterval(() => { for (const q of boxEdges(origin, max)) { try { dim.spawnParticle('minecraft:villager_happy', q); } catch { /* unloaded */ } } }, 10);
  const stop = () => { try { system.clearRun(showing); } catch { /* gone */ } };
  new ActionFormData().title(UI.cards + `Build "${d.name}"?`).body(`${body}\n\n§7Its spot is outlined in green.`).button('§2Build').button('Cancel').show(p).then((r) => {
    stop(); if (r.canceled || r.selection !== 0) return;
    build(p, dim, origin, d, st, rotation, need, mirror);
  }).catch(stop);
}
/** The spot outlined for a few seconds. */
function outline(p, origin, size) {
  const max = { x: origin.x + size.x - 1, y: origin.y + size.y - 1, z: origin.z + size.z - 1 };
  for (let k = 0; k < 6; k++) system.runTimeout(() => { for (const q of boxEdges(origin, max)) { try { p.dimension.spawnParticle('minecraft:villager_angry', q); } catch { /* unloaded */ } } }, 1 + k * 10);
}
function build(p, dim, origin, d, st, rotation, need, mirror = StructureMirrorAxis.None) {
  const size = turned(d.size, rotation); const seconds = buildSeconds(size);
  const opts = { rotation, mirror, animationMode: StructureAnimationMode.Layers, animationSeconds: seconds, includeBlocks: true, includeEntities: false };
  // (What was there kept, for undo.)
  const snap = `${NS}:undo_${String(p.id).replace(/[^a-z0-9_]/gi, '')}`;
  try { if (world.structureManager.get(snap)) world.structureManager.delete(snap); world.structureManager.createFromWorld(snap, dim, origin, { x: origin.x + size.x - 1, y: origin.y + size.y - 1, z: origin.z + size.z - 1 }, { includeBlocks: true, includeEntities: false, saveMode: StructureSaveMode.World }); } catch { /* no undo */ }
  lastBuild.set(p.id, { snap, dim: dim.id, origin, size, items: need?.items ?? null, name: d.name });
  if (!need) {
    // (Creative: the design exactly, chests and signs and all.)
    try { world.structureManager.place(d.id, dim, origin, opts); } catch { say(p, '§cCouldn\'t build it here'); return; }
    say(p, `§aBuilding "${d.name}"…`); return;
  }
  // Survival: take the blocks (your inventory first, then chests near you), then build a copy without what no item
  // makes, and with containers empty.
  const c = inv(p); const sources = [c, ...nearChests(p)];
  for (const [kind, count] of Object.entries(need.items)) {
    let left = count;
    for (const box of sources) for (let i = 0; box && left > 0 && i < box.size; i++) { const it = box.getItem(i); if (it?.typeId !== kind) continue; const take = Math.min(left, it.amount); left -= take; if (take === it.amount) box.setItem(i, undefined); else { it.amount -= take; box.setItem(i, it); } }
  }
  const buckets = Object.entries(need.items).filter(([k]) => Object.values(LIQUIDS).includes(k)).reduce((n, [, v]) => n + v, 0);
  for (let left = buckets; left > 0; left -= 16) { const back = new ItemStack('minecraft:bucket', Math.min(16, left)); const rest = c?.addItem(back); if (rest) dim.spawnItem(rest, p.location); }
  const copyId = `${d.id}_s${Math.floor(Math.random() * 1e9).toString(36)}`;
  let copy; try { copy = world.structureManager.createEmpty(copyId, d.size, StructureSaveMode.Memory); } catch { say(p, '§cCouldn\'t build it here'); return; }
  for (let x = 0; x < d.size.x; x++) for (let y = 0; y < d.size.y; y++) for (let z = 0; z < d.size.z; z++) {
    const b = blockOf(st, x, y, z); if (!b) continue;
    if (UNOBTAINABLE.includes(b.type)) continue; // (left as air)
    let wet = false; try { wet = st.getIsWaterlogged({ x, y, z }); } catch { /* dry */ }
    try { copy.setBlockPermutation({ x, y, z }, b.perm, wet); } catch { /* left */ }
  }
  try { world.structureManager.place(copyId, dim, origin, opts); } catch { say(p, '§cCouldn\'t build it here'); return; }
  system.runTimeout(() => { try { world.structureManager.delete(copyId); } catch { /* gone */ } }, seconds * 20 + 40);
  say(p, `§aBuilding "${d.name}"…`); try { p.playSound('random.anvil_use', { pitch: 1.3 }); } catch { /* left */ }
}

// ---------- undo: what was there put back; in Survival the blocks still standing come back to you ----------
const lastBuild = new Map();
function undo(p) {
  const u = lastBuild.get(p.id); if (!u) return;
  const dim = world.getDimension(u.dim); if (!dim) return;
  if (u.items) {
    // (Only blocks still there come back: what you've mined since, you have.)
    const present = {};
    for (let x = 0; x < u.size.x; x++) for (let y = 0; y < u.size.y; y++) for (let z = 0; z < u.size.z; z++) {
      let t; try { const b = dim.getBlock({ x: u.origin.x + x, y: u.origin.y + y, z: u.origin.z + z }); if (PART.some((s) => { try { return b.permutation.getState(s) === true; } catch { return false; } })) continue; t = b?.permutation?.getItemStack?.(1)?.typeId; } catch { continue; }
      if (t) present[t] = (present[t] ?? 0) + 1;
    }
    const c = inv(p);
    for (const [kind, n] of Object.entries(u.items)) {
      for (let left = Math.min(n, present[kind] ?? 0); left > 0; left -= 64) { const rest = c?.addItem(new ItemStack(kind, Math.min(64, left))); if (rest) dim.spawnItem(rest, p.location); }
    }
  }
  try { world.structureManager.place(u.snap, dim, u.origin, { includeBlocks: true, includeEntities: false }); world.structureManager.delete(u.snap); } catch { say(p, '§cCouldn\'t undo it'); return; }
  lastBuild.delete(p.id); say(p, `§7Undid "${u.name}"`);
}
const PART = ['upper_block_bit', 'head_piece_bit'];

world.afterEvents.playerLeave.subscribe(({ playerId }) => { picks.delete(playerId); lastWandTick.delete(playerId); });

// ---------- 1.2.0: what placements.js uses ----------
export const kit = { designs: () => [...designs(), ...LIBRARY.map(libDesign).filter(Boolean)], blockOf: (st, x, y, z) => blockOf(st, x, y, z), creative: (p) => creative(p), inv: (p) => inv(p) };
