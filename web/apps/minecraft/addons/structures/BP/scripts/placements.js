// Structures 1.2.0: placements, Litematica's way. A design laid out in the world as a ghost to build against: each
// block still to place shows as a green spark, each wrong block as a red flame, one layer at a time (the lowest one
// not done, or the one you pick). Move it a block at a time, turn it, mirror it; see what it still takes (the
// material list, against what you carry); check it (the verifier: right, missing, wrong); or build a layer from your
// inventory. Add-ons can't draw see-through blocks, so the ghost is drawn with particles.
import { UI } from './cc-guide.js'; // (the shared menu style)
import { world, system, BlockPermutation } from '@minecraft/server';
import { ActionFormData } from '@minecraft/server-ui';
import { NS } from './data.js';
import { placedAt, verify, nextLayer, ROTATIONS, MIRROR_AXES, listOf, turned } from './logic.js';
import { kit } from './main.js';

const K = (s) => `${NS}:${s}`;
const say = (p, t) => { try { p.onScreenDisplay.setActionBar(t); } catch { /* gone */ } };
const show = (f, p) => f.show(p).catch(() => ({ canceled: true }));
export const placements = () => { try { return JSON.parse(world.getDynamicProperty(K('placements')) ?? '[]'); } catch { return []; } };
const savePlacements = (v) => { try { world.setDynamicProperty(K('placements'), JSON.stringify(v)); } catch { /* full */ } };
const update = (pl) => savePlacements(placements().map((o) => (o.id === pl.id ? pl : o)));
const TURN_NAMES = { None: 'as saved', Rotate90: 'a quarter turn right', Rotate180: 'half a turn', Rotate270: 'a quarter turn left' };
const MIRROR_NAMES = { None: 'not mirrored', X: 'mirrored left to right', Z: 'mirrored front to back' };

// ---------- the design's blocks (read once from its structure) ----------
const cache = new Map(); // design id → { types[], perms[], items[], size }
export function designBlocks(d) {
  if (cache.has(d.id)) return cache.get(d.id);
  let st; try { st = world.structureManager.get(d.id); } catch { st = undefined; } if (!st) return null;
  const n = d.size.x * d.size.y * d.size.z; const types = new Array(n); const perms = new Array(n); const items = new Array(n);
  for (let y = 0; y < d.size.y; y++) for (let x = 0; x < d.size.x; x++) for (let z = 0; z < d.size.z; z++) {
    const b = kit.blockOf(st, x, y, z); const i = (y * d.size.x + x) * d.size.z + z; types[i] = b?.type ?? null; perms[i] = b?.perm ?? null; items[i] = b ? b.item : null;
  }
  const out = { types, perms, items, size: d.size }; cache.set(d.id, out); return out;
}
const idx = (s, x, y, z) => (y * s.x + x) * s.z + z;
const typeAt = (dim) => (x, y, z) => { try { return dim.getBlock({ x, y, z })?.typeId; } catch { return undefined; } };
/** The verifier's look at a placement (one layer, or all). */
export function check(pl, layer = null) {
  const B = designBlocks(pl.design); if (!B) return null; const dim = world.getDimension(pl.dim);
  return verify(pl.design.size, pl.origin, pl.rotation, pl.mirror, (x, y, z) => B.types[idx(pl.design.size, x, y, z)], typeAt(dim), layer);
}
/** The layer the ghost shows: the one picked, or the lowest not finished. */
export function layerOf(pl) {
  if (pl.layer != null) return pl.layer;
  return nextLayer(pl.design.size, (y) => { const c = check(pl, y); return !c || (c.missing.length === 0 && c.wrong.length === 0); });
}

// ---------- the menus ----------
export async function placementsMenu(p) {
  const list = placements().filter((o) => o.owner === p.name);
  const f = new ActionFormData().title(UI.cards + 'Placements').body('A placement is a design laid out as a ghost where you want it, to build against layer by layer: green sparks where a block goes, red flames where a block is wrong.');
  f.button('§2New placement\n§8a ghost to build on', 'textures/items/builders_wand'); for (const pl of list) { const c = check(pl); f.button(`${pl.design.name}\n§8${c ? Math.floor((100 * c.right) / Math.max(1, c.total)) : 0}% built · ${pl.origin.x}, ${pl.origin.y}, ${pl.origin.z}`, 'textures/blocks/structure_block'); }
  const r = await show(f, p); if (r.canceled || r.selection == null) return;
  if (r.selection === 0) return newPlacement(p);
  return placementMenu(p, list[r.selection - 1].id);
}
export async function newPlacement(p) {
  const all = kit.designs(); if (!all.length) { say(p, '§7Save a design first (the wand on two corners)'); return; }
  const f = new ActionFormData().title(UI.cards + 'New placement').body('Which design? Its corner goes where you stand (move it after).'); for (const d of all) f.button(`${d.name}\n§8${d.size.x} × ${d.size.y} × ${d.size.z}`, 'textures/items/blueprint');
  const r = await show(f, p); if (r.canceled || r.selection == null) return;
  return place(p, all[r.selection]);
}
/** A new placement of design d with its corner at the player's feet. */
export function place(p, d) {
  const l = p.location; const pl = { id: `pl${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`, design: { id: d.id, name: d.name, size: d.size }, dim: p.dimension.id, origin: { x: Math.floor(l.x), y: Math.floor(l.y), z: Math.floor(l.z) }, rotation: 'None', mirror: 'None', layer: null, ghost: true, owner: p.name };
  savePlacements([...placements(), pl]); say(p, `§aPlaced "${d.name}" as a ghost: build on the green sparks`); return pl;
}
export async function placementMenu(p, id) {
  const pl = placements().find((o) => o.id === id); if (!pl) return; const c = check(pl); const lay = layerOf(pl); const cl = check(pl, lay);
  const size = turned(pl.design.size, pl.rotation);
  const body = [`§l${pl.design.name}§r · ${size.x} × ${size.y} × ${size.z} at ${pl.origin.x}, ${pl.origin.y}, ${pl.origin.z}`, `${TURN_NAMES[pl.rotation]}, ${MIRROR_NAMES[pl.mirror]}`,
    c ? `§a${c.right} right§r · §e${c.missing.length} to place§r · §c${c.wrong.length} wrong§r of ${c.total} (${Math.floor((100 * c.right) / Math.max(1, c.total))}%)` : '§cIts design is gone',
    `Layer ${lay + 1} of ${pl.design.size.y}${pl.layer == null ? ' (the lowest not done)' : ''}${cl ? `: ${cl.missing.length} to place, ${cl.wrong.length} wrong` : ''}`].join('\n');
  const f = new ActionFormData().title(UI.cards + 'Placement').body(body);
  const acts = [['Move', () => moveMenu(p, id)], ['Turn a quarter right', () => { pl.rotation = ROTATIONS[(ROTATIONS.indexOf(pl.rotation) + 1) % 4]; update(pl); return placementMenu(p, id); }],
    ['Mirror', () => { pl.mirror = MIRROR_AXES[(MIRROR_AXES.indexOf(pl.mirror) + 1) % 3]; update(pl); return placementMenu(p, id); }], ['Layers', () => layerMenu(p, id)],
    ['Material list', () => materials(p, id)], ['Verify (what\'s wrong)', () => verifyMenu(p, id)], [`Build layer ${lay + 1}${kit.creative(p) ? '' : ' from my inventory'}`, () => buildLayer(p, id)],
    [pl.ghost ? 'Hide the ghost' : 'Show the ghost', () => { pl.ghost = !pl.ghost; update(pl); return placementMenu(p, id); }], ['§cRemove the placement', () => { savePlacements(placements().filter((o) => o.id !== id)); say(p, '§7Placement removed (the blocks stay)'); }]];
  for (const [t] of acts) f.button(t);
  const r = await show(f, p); if (r.canceled || r.selection == null) return; return acts[r.selection][1]();
}
async function moveMenu(p, id) {
  const pl = placements().find((o) => o.id === id); if (!pl) return;
  const steps = [['East (+X)', [1, 0, 0]], ['West (−X)', [-1, 0, 0]], ['Up', [0, 1, 0]], ['Down', [0, -1, 0]], ['South (+Z)', [0, 0, 1]], ['North (−Z)', [0, 0, -1]]];
  const f = new ActionFormData().title(UI.cards + 'Move the placement').body(`Its corner: ${pl.origin.x}, ${pl.origin.y}, ${pl.origin.z}. Each a block at a time (sneak-use the wand for a menu again).`);
  for (const [t] of steps) f.button(t); f.button('To where I stand'); f.button('§7Done');
  const r = await show(f, p); if (r.canceled || r.selection == null || r.selection === steps.length + 1) return placementMenu(p, id);
  if (r.selection === steps.length) { const l = p.location; pl.origin = { x: Math.floor(l.x), y: Math.floor(l.y), z: Math.floor(l.z) }; }
  else { const [dx, dy, dz] = steps[r.selection][1]; pl.origin = { x: pl.origin.x + dx, y: pl.origin.y + dy, z: pl.origin.z + dz }; }
  update(pl); return moveMenu(p, id);
}
async function layerMenu(p, id) {
  const pl = placements().find((o) => o.id === id); if (!pl) return; const cur = layerOf(pl);
  const f = new ActionFormData().title(UI.cards + 'Layers').body(`Showing layer ${cur + 1} of ${pl.design.size.y}. The ghost shows one layer at a time, as Litematica's layer view.`)
    .button('The lowest not done (follows you up)').button('Up a layer').button('Down a layer').button('§7Back');
  const r = await show(f, p); if (r.canceled || r.selection == null) return;
  if (r.selection === 0) pl.layer = null; if (r.selection === 1) pl.layer = Math.min(pl.design.size.y - 1, cur + 1); if (r.selection === 2) pl.layer = Math.max(0, cur - 1);
  update(pl); return r.selection === 3 ? placementMenu(p, id) : layerMenu(p, id);
}
/** The material list: what the blocks still to place take, against what you carry. */
export function materialsOf(p, pl) {
  const B = designBlocks(pl.design); const c = check(pl); if (!B || !c) return null; const need = {};
  const s = pl.design.size; const back = new Map();
  for (let y = 0; y < s.y; y++) for (let x = 0; x < s.x; x++) for (let z = 0; z < s.z; z++) { const q = placedAt(x, y, z, s, pl.rotation, pl.mirror); back.set(`${pl.origin.x + q.x},${pl.origin.y + q.y},${pl.origin.z + q.z}`, idx(s, x, y, z)); }
  for (const m of [...c.missing, ...c.wrong]) { const item = B.items[back.get(`${m.x},${m.y},${m.z}`)]; if (item) need[item] = (need[item] ?? 0) + 1; }
  const have = {}; const inv = kit.inv(p); for (let i = 0; inv && i < inv.size; i++) { const it = inv.getItem(i); if (it) have[it.typeId] = (have[it.typeId] ?? 0) + it.amount; }
  const short = Object.fromEntries(Object.entries(need).filter(([k, n]) => (have[k] ?? 0) < n).map(([k, n]) => [k, n - (have[k] ?? 0)]));
  return { need, have, short };
}
async function materials(p, id) {
  const pl = placements().find((o) => o.id === id); const m = pl && materialsOf(p, pl); if (!m) return;
  const f = new ActionFormData().title(UI.cards + 'Material list').body([`§lStill to place:§r ${listOf(m.need, 20) || 'nothing: it\'s built!'}`, '', `§lYou\'re short of:§r ${listOf(m.short, 20) || '§anothing: you carry all of it'}`].join('\n')).button('§7Back');
  await show(f, p); return placementMenu(p, id);
}
async function verifyMenu(p, id) {
  const pl = placements().find((o) => o.id === id); const c = pl && check(pl); if (!c) return;
  const nice = (t) => t.replace(/^[a-z_]+:/, '').replace(/_/g, ' ');
  const lines = [`§a${c.right} right§r, §e${c.missing.length} missing§r, §c${c.wrong.length} wrong§r of ${c.total}.`];
  for (const w of c.wrong.slice(0, 12)) lines.push(`§c${w.x}, ${w.y}, ${w.z}§r: ${nice(w.was)} should be ${nice(w.type)}`);
  if (c.wrong.length > 12) lines.push(`…and ${c.wrong.length - 12} more`);
  await show(new ActionFormData().title(UI.cards + 'Verify').body(lines.join('\n')).button('§7Back'), p); return placementMenu(p, id);
}
/** One layer's missing blocks placed: in Creative free, in Survival each from your inventory (wrong blocks are left). */
export function buildLayer(p, id) {
  const pl = placements().find((o) => o.id === id); if (!pl) return 0; const B = designBlocks(pl.design); if (!B) return 0;
  const lay = layerOf(pl); const c = check(pl, lay); const dim = world.getDimension(pl.dim); const s = pl.design.size; const free = kit.creative(p); const inv = kit.inv(p);
  const back = new Map(); for (let x = 0; x < s.x; x++) for (let z = 0; z < s.z; z++) { const q = placedAt(x, lay, z, s, pl.rotation, pl.mirror); back.set(`${pl.origin.x + q.x},${pl.origin.z + q.z}`, idx(s, x, lay, z)); }
  let placed = 0; let short = 0;
  for (const m of c.missing) {
    const i = back.get(`${m.x},${m.z}`); const perm = B.perms[i]; const item = B.items[i]; if (!perm) continue;
    if (!free) { let slot = -1; for (let k = 0; inv && k < inv.size; k++) if (inv.getItem(k)?.typeId === item) { slot = k; break; } if (slot < 0) { short++; continue; } const it = inv.getItem(slot); if (it.amount > 1) { it.amount -= 1; inv.setItem(slot, it); } else inv.setItem(slot, undefined); }
    try { dim.getBlock(m)?.setPermutation(perm); placed++; } catch { /* unloaded */ }
  }
  say(p, `§aLayer ${lay + 1}: ${placed} placed${short ? `, §e${short} short of blocks` : ''}${c.wrong.length ? `, §c${c.wrong.length} wrong (break them first)` : ''}`); return placed;
}

// ---------- the ghost: the shown layer's blocks still to place, and wrong ones, in particles; the box outlined ----------
let tick = 0;
system.runInterval(() => {
  tick++;
  for (const pl of placements()) {
    if (!pl.ghost) continue; const p = world.getAllPlayers().find((q) => q.name === pl.owner && q.dimension.id === pl.dim); if (!p) continue;
    if (Math.hypot(p.location.x - pl.origin.x, p.location.z - pl.origin.z) > 96) continue;
    const c = check(pl, layerOf(pl)); if (!c) continue; const dim = p.dimension;
    for (const m of c.missing.slice(0, 160)) { try { dim.spawnParticle('minecraft:villager_happy', { x: m.x + 0.5, y: m.y + 0.5, z: m.z + 0.5 }); } catch { /* unloaded */ } }
    for (const w of c.wrong.slice(0, 80)) { try { dim.spawnParticle('minecraft:basic_flame_particle', { x: w.x + 0.5, y: w.y + 0.9, z: w.z + 0.5 }); } catch { /* unloaded */ } }
    if (tick % 2 === 0) { const s = turned(pl.design.size, pl.rotation); const o = pl.origin; for (const [x, z] of [[0, 0], [s.x, 0], [0, s.z], [s.x, s.z]]) for (let y = 0; y <= s.y; y += 2) { try { dim.spawnParticle('minecraft:endrod', { x: o.x + x, y: o.y + y, z: o.z + z }); } catch { /* unloaded */ } } }
  }
}, 10);
void BlockPermutation;
