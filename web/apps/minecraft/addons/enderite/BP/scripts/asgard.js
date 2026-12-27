// Superheroes 3.5.0: the Bifrost and Asgard. A level-5 Mjölnir, used while sneaking (in a full Uru suit), opens the
// Bifrost: your places (lairs found, spots you mark, the other Command Center packs' places, the world's spawn), any
// spot on a basic map or typed in, or Asgard: a floating island of gold and quartz far out in the sky, built here
// around whoever arrives, chunk by chunk, with Odin's hall, a rainbow bridge and Asgardians to trade with. Fall off
// it and you're back where you left.
import { UI, iconOf, effectIcon } from './cc-guide.js'; // (the shared menu style)
import { world, system, ItemStack, BlockVolume } from '@minecraft/server';
import { ActionFormData, ModalFormData } from '@minecraft/server-ui';
import { NS, ASGARD, ODIN, ASGARDIAN, ODIN_TRADES, ASGARD_TRADES, ASGARD_FEATURES, LAIRS } from './data.js';
import { asgardColumn, asgardRock, RAINBOW, inAsgard } from './logic.js';

const K = (s) => `${NS}:${s}`;
const say = (p, t) => { try { p.onScreenDisplay.setActionBar(t); } catch { /* gone */ } };
const pj = (p, k, d) => { try { return JSON.parse(p.getDynamicProperty(K(k)) ?? 'null') ?? d; } catch { return d; } };
const setPj = (p, k, v) => { try { p.setDynamicProperty(K(k), JSON.stringify(v)); } catch { /* full */ } };
const wj = (k, d) => { try { return JSON.parse(world.getDynamicProperty(K(k)) ?? 'null') ?? d; } catch { return d; } };
const setWj = (k, v) => { try { world.setDynamicProperty(K(k), JSON.stringify(v)); } catch { /* full */ } };
const show = (f, p) => f.show(p).catch(() => ({ canceled: true }));
const dimName = (id) => String(id).replace('minecraft:', '').replace('the_', '');

// ---------- the other packs' places (the Minimap's, Vanilla Plus's…), kept for the Bifrost ----------
system.afterEvents.scriptEventReceive.subscribe(({ id, message }) => {
  if (id !== 'cc:place' && id !== 'cc:place_remove') return; let m; try { m = JSON.parse(message); } catch { return; } if (!m?.id) return;
  const all = wj('cc_places', {}); if (id === 'cc:place_remove') delete all[m.id]; else if (Number.isFinite(m.x) && Number.isFinite(m.z)) all[m.id] = { name: String(m.name ?? 'Place').slice(0, 40), x: Math.floor(m.x), y: Math.floor(m.y ?? 64), z: Math.floor(m.z), dim: m.dim ?? 'minecraft:overworld', owner: m.owner };
  setWj('cc_places', all);
});
system.runTimeout(() => { try { system.sendScriptEvent('cc:places_request', '{}'); } catch { /* none */ } }, 80);

// ---------- the Bifrost ----------
export const ASGARD_SPOT = { x: ASGARD.x + 0.5, y: ASGARD.top + 2, z: ASGARD.z + 24.5, dim: 'minecraft:overworld', name: 'Asgard' };
/** Every place the Bifrost can take a player. */
export function bifrostPlaces(p) {
  const out = [];
  for (const m of pj(p, 'bifrost_marks', [])) out.push({ ...m, kind: 'Your mark' });
  for (const l of wj('lairs_found', [])) out.push({ name: l.name, x: l.x, y: l.y, z: l.z, dim: l.dim, kind: 'Lair' });
  for (const v of Object.values(wj('cc_places', {}))) if (!v.owner || v.owner === p.name) out.push({ ...v, kind: 'Place' });
  try { const s = world.getDefaultSpawnLocation(); out.push({ name: 'World spawn', x: s.x, y: s.y < 32000 ? s.y : 80, z: s.z, dim: 'minecraft:overworld', kind: 'Spawn' }); } catch { /* none */ }
  return out;
}
/** The rainbow bridge: a pillar of light where you stand, then you're there (high up, floating down, then set on the ground). */
export function bifrost(p, dest, { toAsgard = false } = {}) {
  const from = p.location; const dim = p.dimension;
  for (let y = 0; y < 30; y += 1) { try { dim.spawnParticle(['minecraft:villager_happy', 'minecraft:blue_flame_particle', 'minecraft:totem_particle'][y % 3], { x: from.x, y: from.y + y, z: from.z }); } catch { /* unloaded */ } }
  try { dim.playSound('beacon.activate', from); dim.spawnEntity('minecraft:lightning_bolt', from); } catch { /* unloaded */ }
  if (toAsgard && !inAsgard(from, dim.id, ASGARD)) setPj(p, 'asgard_return', { x: from.x, y: from.y, z: from.z, dim: dim.id });
  const there = world.getDimension(dest.dim ?? 'minecraft:overworld');
  try { p.addEffect('slow_falling', 400, { showParticles: false }); p.addEffect('resistance', 200, { amplifier: 4, showParticles: false }); } catch { /* left */ }
  try { p.teleport({ x: dest.x, y: toAsgard ? dest.y : Math.min(310, Math.max(dest.y ?? 100, 100) + 40), z: dest.z }, { dimension: there }); } catch { say(p, '§cThe Bifrost couldn\'t reach there'); return false; }
  if (toAsgard) { say(p, '§6Welcome to Asgard. §7Odin waits in his hall; fall off the edge and you\'re home'); return true; }
  // (Set down on the ground once it's loaded.)
  let tries = 0; const land = () => { tries++; let top; try { top = there.getTopmostBlock({ x: Math.floor(dest.x), z: Math.floor(dest.z) }); } catch { top = undefined; } if (top) { try { p.teleport({ x: dest.x, y: top.location.y + 1, z: dest.z }, { dimension: there }); } catch { /* gone */ } return; } if (tries < 20) system.runTimeout(land, 10); };
  system.runTimeout(land, 10); say(p, `§bBifrost: ${dest.name ?? `${Math.floor(dest.x)}, ${Math.floor(dest.z)}`}`); return true;
}
export async function bifrostMenu(p) {
  const here = inAsgard(p.location, p.dimension.id, ASGARD); const places = bifrostPlaces(p);
  const f = new ActionFormData().title(`${UI.cards}Bifrost`).body('Heimdall opens the rainbow bridge: where to?');
  const acts = [];
  if (here) { f.button('§2Back to Midgard\n§8where you left', iconOf('minecraft:grass_block')); acts.push(() => { const r = pj(p, 'asgard_return', null); bifrost(p, r ? { ...r, name: 'Midgard' } : { x: 0, y: 80, z: 0, dim: 'minecraft:overworld', name: 'Midgard' }); }); }
  else { f.button('§6Asgard\n§8the realm of the gods', iconOf('superhero:mjolnir')); acts.push(() => bifrost(p, ASGARD_SPOT, { toAsgard: true })); }
  f.button('Pick a spot\n§8on the map', iconOf('minecraft:filled_map')); acts.push(() => mapMenu(p));
  f.button('Coordinates\n§8type where to', iconOf('minecraft:compass')); acts.push(() => coordsMenu(p));
  f.button('Mark this spot\n§8to come back to', iconOf('minecraft:name_tag')); acts.push(() => markMenu(p));
  for (const v of places) { f.button(`${v.name}\n§8${v.kind} · ${v.dim === p.dimension.id ? `${Math.round(Math.hypot(v.x - p.location.x, v.z - p.location.z))} blocks` : dimName(v.dim)}`, v.kind === 'Lair' ? 'textures/items/lair_map' : v.kind === 'Spawn' ? 'textures/items/bed_red' : 'textures/items/ender_pearl'); acts.push(() => bifrost(p, v)); }
  const r = await show(f, p); if (r.canceled || r.selection == null) return; return acts[r.selection]?.();
}
async function coordsMenu(p) {
  const r = await show(new ModalFormData().title('Bifrost: coordinates').textField('X', 'e.g. 1200', { defaultValue: String(Math.floor(p.location.x)) }).textField('Z', 'e.g. -340', { defaultValue: String(Math.floor(p.location.z)) }).dropdown('Dimension', ['Overworld', 'Nether', 'The End'], { defaultValueIndex: 0 }).submitButton('Go'), p);
  if (r.canceled) return; const [x, z, d] = r.formValues; const X = Number(x); const Z = Number(z); if (!Number.isFinite(X) || !Number.isFinite(Z)) { say(p, '§cThose aren\'t coordinates'); return; }
  bifrost(p, { x: X + 0.5, z: Z + 0.5, dim: ['minecraft:overworld', 'minecraft:nether', 'minecraft:the_end'][Number(d) || 0], name: `${X}, ${Z}` });
}
async function markMenu(p) {
  const r = await show(new ModalFormData().title('Mark this spot').textField('Name', 'e.g. Home', { defaultValue: '' }).submitButton('Mark'), p); if (r.canceled) return;
  const l = p.location; const marks = pj(p, 'bifrost_marks', []); marks.unshift({ name: String(r.formValues[0]).trim().slice(0, 30) || `Mark ${marks.length + 1}`, x: Math.floor(l.x) + 0.5, y: Math.floor(l.y), z: Math.floor(l.z) + 0.5, dim: p.dimension.id });
  setPj(p, 'bifrost_marks', marks.slice(0, 20)); say(p, '§aMarked for the Bifrost');
}
// ---------- a basic map (for worlds without the Minimap pack): the ground round a centre, 8 blocks a square ----------
const GROUND = [[/water|ice|kelp|seagrass/, '9'], [/leaves|log|wood/, '2'], [/sand|sandstone/, 'e'], [/snow|powder/, 'f'], [/grass|moss|fern|flower|tall/, 'a'], [/lava|magma|netherrack|nylium/, 'c'], [/stone|deepslate|gravel|andesite|diorite|granite|tuff/, '7'], [/dirt|mud|podzol|farmland|path/, '6'], [/gold|quartz/, '6'], [/end_stone|purpur/, 'd']];
export const groundColour = (t) => (GROUND.find(([re]) => re.test(t))?.[1] ?? '8');
export function mapRows(dim, centre, me, cols = 17, rows = 13, step = 8) {
  const out = [];
  for (let r = 0; r < rows; r++) {
    let line = '';
    for (let c = 0; c < cols; c++) {
      const x = centre.x + (c - Math.floor(cols / 2)) * step; const z = centre.z + (r - Math.floor(rows / 2)) * step;
      if (Math.abs(me.x - x) < step / 2 && Math.abs(me.z - z) < step / 2) { line += '§f▲'; continue; }
      if (c === Math.floor(cols / 2) && r === Math.floor(rows / 2)) { line += '§c+'; continue; }
      let t; try { t = dim.getTopmostBlock({ x: Math.floor(x), z: Math.floor(z) })?.typeId; } catch { t = undefined; }
      line += t ? `§${groundColour(t)}█` : '§8░';
    }
    out.push(line);
  }
  return out;
}
async function mapMenu(p, centre = { x: Math.floor(p.location.x), z: Math.floor(p.location.z) }) {
  const rows = mapRows(p.dimension, centre, p.location);
  const f = new ActionFormData().title(`${UI.tiles}Bifrost: map`).body(`${rows.join('\n')}\n§r§7Each square: 8 blocks. §c+§7 the centre (${centre.x}, ${centre.z}), §f▲§7 you; ░ not loaded.`)
    .button('§bGo there\n§8the centre', iconOf('superhero:mjolnir')).button('North\n§8↑', iconOf('minecraft:compass')).button('South\n§8↓', iconOf('minecraft:compass')).button('West\n§8←', 'textures/ui/arrow_left').button('East\n§8→', 'textures/ui/arrow_right').button('Back to me', iconOf('minecraft:compass'));
  const r = await show(f, p); if (r.canceled || r.selection == null) return;
  if (r.selection === 0) return bifrost(p, { x: centre.x + 0.5, z: centre.z + 0.5, dim: p.dimension.id, name: `${centre.x}, ${centre.z}` });
  const d = 96; const mv = [null, [0, -d], [0, d], [-d, 0], [d, 0]][r.selection];
  return mapMenu(p, mv ? { x: centre.x + mv[0], z: centre.z + mv[1] } : undefined);
}

// ---------- Asgard: built around whoever's there, a chunk at a time ----------
const DONE = K('asgard_chunks'); let done = null;
const doneSet = () => (done ??= new Set(wj('asgard_chunks', [])));
const saveDone = () => setWj('asgard_chunks', [...doneSet()]);
const fill = (dim, x, y0, y1, z, block) => { if (y1 < y0) return; try { dim.fillBlocks(new BlockVolume({ x, y: y0, z }, { x, y: y1, z }), block); } catch { /* unloaded */ } };
const set = (dim, x, y, z, block) => { try { dim.getBlock({ x, y, z })?.setType(block); } catch { /* unloaded */ } };
/** One chunk of Asgard (if it's loaded): rock under grass, gold and quartz in it, the plaza and the rainbow bridge. → built? */
export function buildChunk(dim, cx, cz) {
  try { if (!dim.getBlock({ x: cx * 16, y: ASGARD.top, z: cz * 16 })) return false; } catch { return false; }
  for (let x = cx * 16; x < cx * 16 + 16; x++) for (let z = cz * 16; z < cz * 16 + 16; z++) {
    const dx = x - ASGARD.x; const dz = z - ASGARD.z; const c = asgardColumn(dx, dz, ASGARD); if (!c) continue;
    if (c.top != null) {
      fill(dim, x, c.bottom, c.top - 4, z, 'minecraft:stone');
      for (let y = c.bottom; y <= c.top - 4; y += 1) { const b = asgardRock(dx, y, dz); if (b !== 'minecraft:stone') set(dim, x, y, z, b); }
      fill(dim, x, c.top - 3, c.top - 1, z, 'minecraft:dirt');
      set(dim, x, c.top, z, c.plaza ? ((dx + dz) % 2 ? 'minecraft:smooth_quartz' : 'minecraft:quartz_block') : (Math.abs(dx) <= 1 || Math.abs(dz) <= 1) && Math.hypot(dx, dz) < 100 ? 'minecraft:gold_block' : 'minecraft:grass_block');
      if (c.plaza) fill(dim, x, c.top + 1, ASGARD.top + 1, z, 'minecraft:smooth_quartz');
    }
    if (c.bridge) set(dim, x, ASGARD.top + 1, z, RAINBOW[dx + 3]);
  }
  return true;
}
/** Odin's hall: quartz walls between gold pillars under a stepped gold roof, his throne at the end, lit; Odin on it. */
function buildHall(dim, cx, cz) {
  const y = ASGARD.top + 2; const X0 = cx - 11; const X1 = cx + 11; const Z0 = cz - 15; const Z1 = cz + 9;
  for (let x = X0; x <= X1; x++) for (let z = Z0; z <= Z1; z++) {
    const edge = x === X0 || x === X1 || z === Z0 || z === Z1; const pillar = edge && ((x - X0) % 4 === 0 || (z - Z0) % 4 === 0);
    for (let h = 0; h < 10; h++) { if (!edge) { set(dim, x, y + h, z, 'minecraft:air'); continue; } if (z === Z1 && Math.abs(x - cx) <= 2 && h < 5) { set(dim, x, y + h, z, 'minecraft:air'); continue; } set(dim, x, y + h, z, pillar ? 'minecraft:gold_block' : h === 0 || h === 9 ? 'minecraft:chiseled_quartz_block' : (h === 4 || h === 5) && !pillar ? 'minecraft:yellow_stained_glass' : 'minecraft:quartz_block'); }
  }
  for (let s = 0; s < 7; s++) for (let x = X0 - 1 + s; x <= X1 + 1 - s; x++) for (let z = Z0 - 1 + s; z <= Z1 + 1 - s; z++) if (x === X0 - 1 + s || x === X1 + 1 - s || z === Z0 - 1 + s || z === Z1 + 1 - s || s === 6) set(dim, x, y + 10 + s, z, 'minecraft:gold_block');
  for (let x = X0 + 2; x <= X1 - 2; x += 4) for (let z = Z0 + 2; z <= Z1 - 2; z += 4) set(dim, x, y + 9, z, 'minecraft:glowstone');
  for (let z = Z0 + 4; z <= Z1; z++) set(dim, cx, y - 1, z, 'minecraft:red_concrete'); // (the carpet to the throne)
  for (let x = cx - 2; x <= cx + 2; x++) for (let z = Z0 + 1; z <= Z0 + 3; z++) set(dim, x, y, z, 'minecraft:gold_block');
  set(dim, cx, y + 1, Z0 + 1, 'minecraft:gold_block'); set(dim, cx, y + 2, Z0 + 1, 'minecraft:gold_block'); set(dim, cx - 1, y + 1, Z0 + 2, 'minecraft:gold_block'); set(dim, cx + 1, y + 1, Z0 + 2, 'minecraft:gold_block');
  npc(dim, ODIN, { x: cx + 0.5, y: y + 1, z: Z0 + 2.5 }, 'Odin, All-Father');
  npc(dim, ASGARDIAN, { x: cx - 6.5, y, z: cz + 0.5 }, 'Asgardian Guard'); npc(dim, ASGARDIAN, { x: cx + 7.5, y, z: cz + 0.5 }, 'Asgardian Guard');
}
/** A trader's house: quartz walls, a gold pyramid roof, a lantern; an Asgardian inside. */
function buildHouse(dim, cx, cz, top) {
  const y = top + 1;
  for (let x = cx - 4; x <= cx + 4; x++) for (let z = cz - 4; z <= cz + 4; z++) {
    set(dim, x, y - 1, z, 'minecraft:smooth_quartz'); const edge = Math.abs(x - cx) === 4 || Math.abs(z - cz) === 4; const corner = Math.abs(x - cx) === 4 && Math.abs(z - cz) === 4;
    for (let h = 0; h < 5; h++) set(dim, x, y + h, z, !edge ? 'minecraft:air' : (z === cz + 4 && Math.abs(x - cx) <= 1 && h < 3) ? 'minecraft:air' : corner ? 'minecraft:gold_block' : h === 2 && !corner ? 'minecraft:glass' : 'minecraft:quartz_block');
  }
  for (let s = 0; s < 5; s++) for (let x = cx - 5 + s; x <= cx + 5 - s; x++) for (let z = cz - 5 + s; z <= cz + 5 - s; z++) set(dim, x, y + 5 + s, z, 'minecraft:gold_block');
  set(dim, cx, y + 4, cz, 'minecraft:lantern'); set(dim, cx - 2, y, cz - 2, 'minecraft:barrel');
  npc(dim, ASGARDIAN, { x: cx + 0.5, y, z: cz + 0.5 }, 'Asgardian Merchant');
}
function npc(dim, type, at, name) { try { const e = dim.spawnEntity(type, at); e.nameTag = name; } catch { /* unloaded */ } }
/** Each feature, once every chunk under it is built. */
function buildFeatures(dim) {
  const built = wj('asgard_built', []);
  for (const [what, dx, dz] of ASGARD_FEATURES) {
    const key = `${what}:${dx},${dz}`; if (built.includes(key)) continue;
    const x = ASGARD.x + dx; const z = ASGARD.z + dz; const half = what === 'hall' ? 18 : 6;
    const chunks = []; for (let cx = Math.floor((x - half) / 16); cx <= Math.floor((x + half) / 16); cx++) for (let cz = Math.floor((z - half) / 16); cz <= Math.floor((z + half) / 16); cz++) chunks.push(`${cx},${cz}`);
    if (!chunks.every((c) => doneSet().has(c))) continue;
    if (what === 'hall') buildHall(dim, x, z); else buildHouse(dim, x, z, asgardColumn(dx, dz, ASGARD)?.top ?? ASGARD.top);
    built.push(key); setWj('asgard_built', built);
  }
}
/** Each tick or two: the nearest unbuilt chunk of Asgard to a player there. */
export function buildAround() {
  const dim = world.getDimension('overworld');
  const here = world.getAllPlayers().filter((p) => inAsgard(p.location, p.dimension.id, ASGARD)); if (!here.length) return false;
  let best = null;
  for (const p of here) {
    const pcx = Math.floor(p.location.x / 16); const pcz = Math.floor(p.location.z / 16);
    for (let r = 0; r <= 6 && !best; r++) for (let a = -r; a <= r && !best; a++) for (let b = -r; b <= r && !best; b++) {
      if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; const cx = pcx + a; const cz = pcz + b; const k = `${cx},${cz}`;
      if (doneSet().has(k)) continue; const mx = cx * 16 + 8 - ASGARD.x; const mz = cz * 16 + 8 - ASGARD.z;
      if (Math.hypot(mx, mz) > ASGARD.radius + 40) { doneSet().add(k); continue; } best = { cx, cz, k };
    }
  }
  if (!best) return false;
  if (buildChunk(dim, best.cx, best.cz)) { doneSet().add(best.k); saveDone(); buildFeatures(dim); return true; }
  return false;
}
system.runInterval(() => { buildAround(); }, 3);
// Fallen off: home (where you left, or the world's spawn).
system.runInterval(() => {
  for (const p of world.getAllPlayers()) {
    if (!inAsgard(p.location, p.dimension.id, ASGARD) || p.location.y > ASGARD.fallY) continue;
    const r = pj(p, 'asgard_return', null); bifrost(p, r ? { ...r, name: 'Midgard' } : { x: 0, y: 80, z: 0, dim: 'minecraft:overworld', name: 'Midgard' });
    say(p, '§7You fell from Asgard… the Bifrost caught you');
  }
}, 10);

// ---------- trading with Odin and the Asgardians ----------
const invOf = (p) => { try { return p.getComponent('minecraft:inventory')?.container; } catch { return undefined; } };
const count = (c, type) => { let n = 0; for (let i = 0; c && i < c.size; i++) { const it = c.getItem(i); if (it?.typeId === type) n += it.amount; } return n; };
function take(c, type, n) { for (let i = 0; c && i < c.size && n > 0; i++) { const it = c.getItem(i); if (it?.typeId !== type) continue; const k = Math.min(n, it.amount); n -= k; if (it.amount > k) { it.amount -= k; c.setItem(i, it); } else c.setItem(i, undefined); } }
const nice = (t) => t.split(':')[1].split('_').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
const STONE_IDS = ['space', 'mind', 'reality', 'power', 'time', 'soul'].map((s) => K(`${s}_stone`));
/** Odin: treasures for experience. Any Infinity Stone counts as one. */
export async function odinMenu(p) {
  const c = invOf(p); const f = new ActionFormData().title(`${UI.cards}Odin, All-Father`).body('"Bring me the treasures of the Nine Realms, and I will grant you wisdom."');
  for (const [type, n, name, xp] of ODIN_TRADES) { const have = type === STONE_IDS[0] ? STONE_IDS.reduce((a, s) => a + count(c, s), 0) : count(c, type); f.button(`${n} × ${name}\n${have >= n ? '§a' : '§8'}→ ${xp} XP${have >= n ? ' · ready' : ''}`, iconOf(type)); }
  const r = await show(f, p); if (r.canceled || r.selection == null) return; return odinTrade(p, r.selection);
}
export function odinTrade(p, i) {
  const [type, n, name, xp] = ODIN_TRADES[i]; const c = invOf(p);
  const pool = type === STONE_IDS[0] ? STONE_IDS.filter((s) => count(c, s) > 0) : [type]; const have = pool.reduce((a, s) => a + count(c, s), 0);
  if (have < n) { say(p, `§cOdin asks for ${n} × ${name}`); return false; }
  take(c, pool[0], n); try { p.addExperience(xp); p.playSound('random.levelup'); } catch { /* left */ } say(p, `§6Odin grants you ${xp} experience`); return true;
}
export async function asgardianMenu(p) {
  const c = invOf(p); const f = new ActionFormData().title(`${UI.cards}Asgardian Merchant`).body('Gold for gems, gems for Uru.');
  for (const [give, n, get, m] of ASGARD_TRADES) f.button(`${m} × ${nice(get)}\n${count(c, give) >= n ? '§a' : '§8'}for ${n} × ${nice(give)}`, iconOf(get));
  const r = await show(f, p); if (r.canceled || r.selection == null) return; return asgardTrade(p, r.selection);
}
export function asgardTrade(p, i) {
  const [give, n, get, m] = ASGARD_TRADES[i]; const c = invOf(p); if (count(c, give) < n) { say(p, `§cThat takes ${n} × ${nice(give)}`); return false; }
  take(c, give, n); const left = c.addItem(new ItemStack(get, m)); if (left) p.dimension.spawnItem(left, p.location); try { p.playSound('random.orb'); } catch { /* left */ } say(p, `§aTraded for ${m} × ${nice(get)}`); return true;
}
world.beforeEvents.playerInteractWithEntity.subscribe((ev) => {
  const t = ev.target?.typeId; if (t !== ODIN && t !== ASGARDIAN) return; ev.cancel = true; const p = ev.player;
  system.run(() => (t === ODIN ? odinMenu(p) : asgardianMenu(p)).catch(() => {}));
});
void LAIRS;
