// Minimap (Minecraft Bedrock, Script API): a map in the upper left of the screen, drawn with the pack's own font of
// coloured squares (sent through the HUD's subtitle line, which the pack's HUD shows as the map: the title line is
// left to other packs); the full map to scroll round (the chunks you've explored), places of your own (an atlas:
// home, villages, portals, strongholds… with Nether/Overworld coordinates and distances), and navigation: an arrow
// pointing the way and the distance, like a satnav. Other Command Center packs tell it their places (hero lairs,
// gravestones, waystones, photos, tycoon houses) by script event; on its own it's an ordinary minimap.
// Use a compass or map, or type /minimap, for its menu.
import { UI, iconOf } from './cc-guide.js'; // (the shared menu style)
import { world, system, CommandPermissionLevel, CustomCommandParamType, CustomCommandStatus, LocationWaypoint, WaypointTexture } from '@minecraft/server';
import { ActionFormData, ModalFormData } from '@minecraft/server-ui';
import { NS, G, SIZE, ZOOMS, KINDS, OWN_KINDS, kindOf, groundColour } from './data.js';
import { arrowFor, yawOf, guideArrow, distance, compass, otherSide, drawRows, regionOf, blankRegion, setChar, marksFor } from './logic.js';
import './cc-guide.js';

const K = (s) => `${NS}:${s}`;
/** Each kind of place's icon in the menus. */
const PLACE_ICON = { home: 'textures/items/bed_red', base: 'textures/blocks/chest_front', village: 'textures/items/emerald', portal: 'textures/blocks/obsidian', stronghold: 'textures/items/ender_eye', monument: 'textures/items/prismarine_shard', mansion: 'textures/items/totem', ancient_city: 'textures/items/echo_shard', trial: 'textures/items/trial_key', outpost: 'textures/items/crossbow_standby', shipwreck: 'textures/items/map_filled', ruined_portal: 'textures/items/gold_nugget', mine: 'textures/items/iron_pickaxe', farm: 'textures/items/wheat', death: 'textures/items/bone', lair: 'textures/items/nether_star', lair_map: 'textures/items/map_filled', grave: 'textures/items/bone', waystone: 'textures/items/ender_pearl', photo: 'textures/items/painting', tycoon: 'textures/items/gold_ingot', waypoint: 'textures/items/compass_item' };
export const MARK = '§m§a§p§r'; // (the subtitle the pack's HUD draws as the map starts with this)
const say = (p, t) => { try { p.onScreenDisplay.setActionBar(t); } catch { /* gone */ } };
const pj = (p, k, d) => { try { return JSON.parse(p.getDynamicProperty(K(k)) ?? 'null') ?? d; } catch { return d; } };
const setPj = (p, k, v) => { try { p.setDynamicProperty(K(k), JSON.stringify(v)); } catch { /* full */ } };
const wj = (k, d) => { try { return JSON.parse(world.getDynamicProperty(K(k)) ?? 'null') ?? d; } catch { return d; } };
const setWj = (k, v) => { try { world.setDynamicProperty(K(k), JSON.stringify(v)); } catch { /* full */ } };
const show = (f, p) => f.show(p).catch(() => ({ canceled: true }));
const dimName = (id) => String(id).replace('minecraft:', '').replace('the_', '');
export const settingsOf = (p) => ({ on: true, zoom: 2, coords: true, players: true, large: false, ...pj(p, 'settings', {}) });

// ---------- places: the player's own, and those the other packs tell it of ----------
/** Every place a player can see: their own, shared ones, and the packs' (gravestones only their owner's). */
export function placesFor(p) {
  const all = wj('places', {}); return Object.entries(all).map(([id, v]) => ({ id, ...v })).filter((v) => !v.owner || v.owner === p.name || v.shared);
}
export function savePlace(id, place) { const all = wj('places', {}); all[id] = place; setWj('places', all); }
export function removePlace(id) { const all = wj('places', {}); if (all[id]) { delete all[id]; setWj('places', all); } }
system.afterEvents.scriptEventReceive.subscribe(({ id, message }) => {
  if (id === 'cc:place') { let m; try { m = JSON.parse(message); } catch { return; } if (!m?.id || !Number.isFinite(m.x) || !Number.isFinite(m.z)) return; savePlace(`ext:${m.id}`, { name: String(m.name ?? 'Place').slice(0, 40), type: m.type ?? 'other', x: Math.floor(m.x), y: Math.floor(m.y ?? 64), z: Math.floor(m.z), dim: m.dim ?? 'minecraft:overworld', owner: m.owner, shared: !m.owner, source: m.source ?? '' }); }
  if (id === 'cc:place_remove') { let m; try { m = JSON.parse(message); } catch { return; } if (m?.id) removePlace(`ext:${m.id}`); }
});
// (On start, every pack is asked to tell its places again.)
system.runTimeout(() => { try { system.sendScriptEvent('cc:places_request', '{}'); } catch { /* none */ } }, 60);

// ---------- what's been explored: one character a chunk ----------
const regions = new Map(); // `${dim}:${rx},${rz}` → string (a cache of the world properties)
function regionStr(dim, key) { const k = `${dim}:${key}`; if (!regions.has(k)) regions.set(k, String(world.getDynamicProperty(K(`r:${k}`)) ?? blankRegion())); return regions.get(k); }
export function chunkColour(dim, cx, cz) { const { key, i } = regionOf(cx, cz); return regionStr(dim, key)[i]; }
function recordChunk(dim, cx, cz, c) {
  const { key, i } = regionOf(cx, cz); const s = regionStr(dim, key); if (s[i] === c) return;
  const n = setChar(s, i, c); regions.set(`${dim}:${key}`, n); try { world.setDynamicProperty(K(`r:${dim}:${key}`), n); } catch { /* full */ }
}
const topColour = (dimension, x, z) => { try { const b = dimension.getTopmostBlock({ x, z }); return b ? groundColour(b.typeId) : null; } catch { return null; } };

// ---------- the map in the corner ----------
export function hudText(p) {
  const s = settingsOf(p); const dim = p.dimension; const l = p.location; const cx0 = Math.floor(l.x); const cz0 = Math.floor(l.z); const scale = s.zoom;
  const colourAt = (dx, dz) => { const x = cx0 + dx * scale; const z = cz0 + dz * scale; const c = topColour(dim, x, z); if (c) return c; const k = chunkColour(dim.id, Math.floor(x / 16), Math.floor(z / 16)); return k === '.' ? '.' : k; };
  const places = placesFor(p).filter((v) => v.dim === dim.id);
  const marks = marksFor(places, l, scale);
  if (s.players) for (const o of world.getAllPlayers()) { if (o.id === p.id || o.dimension.id !== dim.id) continue; const dx = Math.round((o.location.x - l.x) / scale); const dz = Math.round((o.location.z - l.z) / scale); if (Math.abs(dx) <= 8 && Math.abs(dz) <= 8) marks.push({ dx, dz, glyph: G.dot, colour: 'b' }); }
  const rows = drawRows(colourAt, marks, { glyph: arrowFor(yawOf(p.getViewDirection())), colour: 'f' });
  const foot = [];
  if (s.coords) foot.push(`§f${cx0} ${Math.floor(l.y)} ${cz0}`);
  const t = navTarget(p);
  if (t) { if (t.dim !== dim.id) foot.push(`§e${t.name}: ${dimName(t.dim)}`); else foot.push(`§e${guideArrow(yawOf(p.getViewDirection()), l, t)} ${t.name} ${distance(l, t)}m`); }
  return `${MARK}${s.large ? 'L' : 'S'}${rows.join('\n')}${foot.length ? `\n${foot.join('\n')}` : ''}`;
}
let tick = 0;
system.runInterval(() => {
  tick++;
  for (const p of world.getAllPlayers()) {
    const s = settingsOf(p);
    // (Exploring: the chunk you're in, and those round it, kept for the full map.)
    if (tick % 2 === 0) { const ccx = Math.floor(p.location.x / 16); const ccz = Math.floor(p.location.z / 16); for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) { if (chunkColour(p.dimension.id, ccx + dx, ccz + dz) !== '.') continue; const c = topColour(p.dimension, (ccx + dx) * 16 + 8, (ccz + dz) * 16 + 8); if (c) recordChunk(p.dimension.id, ccx + dx, ccz + dz, c); } }
    // (Arrived: the navigation ends.)
    const t = navTarget(p); if (t && t.dim === p.dimension.id && distance(p.location, t) < 6) { stopNav(p); say(p, `§aYou've arrived: ${t.name}`); try { p.playSound('random.levelup', { pitch: 1.4 }); } catch { /* left */ } }
    try { p.onScreenDisplay.updateSubtitle(s.on ? hudText(p) : ''); } catch { /* gone */ }
  }
}, 20);

// ---------- navigation ----------
export const navTarget = (p) => pj(p, 'target', null);
const marks = new Map();
export function startNav(p, place) {
  stopNav(p); setPj(p, 'target', { name: place.name, x: place.x, y: place.y ?? 64, z: place.z, dim: place.dim });
  try { const wp = new LocationWaypoint({ dimension: world.getDimension(place.dim), x: place.x + 0.5, y: (place.y ?? 64) + 0.5, z: place.z + 0.5 }, { textureBoundsList: [{ lowerBound: 0, texture: WaypointTexture.SmallStar }] }, { red: 1, green: 0.85, blue: 0.2 }); p.locatorBar.addWaypoint(wp); marks.set(p.id, wp); } catch { /* locator bar off */ }
  say(p, `§eNavigating to ${place.name}: ${distance(p.location, place)} blocks ${compass(p.location, place)}`);
}
export function stopNav(p) { try { p.setDynamicProperty(K('target'), undefined); } catch { /* gone */ } const wp = marks.get(p.id); if (wp) { try { p.locatorBar.removeWaypoint(wp); } catch { /* gone */ } marks.delete(p.id); } }
// Deaths: kept as places (the last three).
world.afterEvents.entityDie.subscribe(({ deadEntity: p }) => {
  if (p?.typeId !== 'minecraft:player') return; const l = p.location; const id = `death:${p.name}:${Date.now()}`;
  savePlace(id, { name: `Death (${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })})`, type: 'death', x: Math.floor(l.x), y: Math.floor(l.y), z: Math.floor(l.z), dim: p.dimension.id, owner: p.name });
  const mine = Object.entries(wj('places', {})).filter(([k, v]) => v.type === 'death' && v.owner === p.name).sort(([a], [b]) => (a < b ? 1 : -1));
  for (const [k] of mine.slice(3)) removePlace(k);
});

// ---------- the menus ----------
export async function mainMenu(p) {
  const s = settingsOf(p); const t = navTarget(p);
  const f = new ActionFormData().title(`${UI.tiles}Minimap`).body(`${dimName(p.dimension.id)} · ${Math.floor(p.location.x)}, ${Math.floor(p.location.y)}, ${Math.floor(p.location.z)}${t ? `\n§eNavigating to ${t.name}` : ''}`)
    .button('Full map\n§8explored', iconOf('minecraft:filled_map')).button('Navigate\n§8to a place', iconOf('minecraft:compass')).button('Save\n§8this place', iconOf('minecraft:name_tag')).button('Places\n§8the atlas', iconOf('minecraft:writable_book')).button(`Settings\n§8${s.on ? 'shown' : 'hidden'} · ×${s.zoom}`, iconOf('minecraft:redstone'));
  if (t) f.button('§cStop\n§8navigating', iconOf('minecraft:barrier'));
  const r = await show(f, p); if (r.canceled || r.selection == null) return;
  return [fullMap, navigateMenu, savePlaceMenu, placesMenu, settingsMenu, () => { stopNav(p); say(p, '§7Navigation stopped'); }][r.selection](p);
}
/** The full map: the explored chunks round a centre you can move, the places on it. */
export async function fullMap(p, centre = { x: Math.floor(p.location.x / 16), z: Math.floor(p.location.z / 16) }) {
  const W = 25; const dim = p.dimension.id; const here = { x: Math.floor(p.location.x / 16), z: Math.floor(p.location.z / 16) };
  const colourAt = (dx, dz) => chunkColour(dim, centre.x + dx, centre.z + dz);
  const placeMarks = marksFor(placesFor(p).filter((v) => v.dim === dim).map((v) => ({ ...v, x: v.x / 16, z: v.z / 16 })), centre, 1, W);
  placeMarks.push({ dx: here.x - centre.x, dz: here.z - centre.z, glyph: arrowFor(yawOf(p.getViewDirection())), colour: 'f' });
  const rows = drawRows(colourAt, placeMarks, null, W);
  const legend = [...new Set(placeMarks.map((m) => m.name).filter(Boolean))].slice(0, 6).join(', ');
  const f = new ActionFormData().title('Full map').body(`${rows.join('\n')}\n§7Each square: a chunk (16 blocks). Centre: ${centre.x * 16}, ${centre.z * 16}${legend ? `\nOn it: ${legend}` : ''}`)
    .button('↑ North').button('↓ South').button('← West').button('→ East').button('Back to me').button('Navigate to the centre').button('§7← Menu');
  const r = await show(f, p); if (r.canceled || r.selection == null) return;
  const step = 8;
  if (r.selection <= 3) return fullMap(p, { x: centre.x + [0, 0, -step, step][r.selection], z: centre.z + [-step, step, 0, 0][r.selection] });
  if (r.selection === 4) return fullMap(p);
  if (r.selection === 5) { startNav(p, { name: `Map point ${centre.x * 16}, ${centre.z * 16}`, x: centre.x * 16 + 8, y: Math.floor(p.location.y), z: centre.z * 16 + 8, dim }); return undefined; }
  return mainMenu(p);
}
async function pickPlace(p, title) {
  const list = placesFor(p).sort((a, b) => (a.dim === p.dimension.id ? distance(p.location, a) : 1e9) - (b.dim === p.dimension.id ? distance(p.location, b) : 1e9));
  if (!list.length) { say(p, '§7No places yet: save one, or explore'); return null; }
  const f = new ActionFormData().title(`${UI.cards}${title}`);
  for (const v of list) { const [, kind] = kindOf(v.type); f.button(`${v.name}\n§8${kind} · ${v.dim === p.dimension.id ? `${distance(p.location, v)}m ${compass(p.location, v)}` : dimName(v.dim)}`, PLACE_ICON[v.type] ?? iconOf('minecraft:ender_pearl')); }
  const r = await show(f, p); return r.canceled || r.selection == null ? null : list[r.selection];
}
async function navigateMenu(p) { const v = await pickPlace(p, 'Navigate to…'); if (v) startNav(p, v); }
export async function savePlaceMenu(p) {
  const l = p.location; const names = OWN_KINDS.map((k) => kindOf(k)[1]);
  const r = await show(new ModalFormData().title('Save this place').label(`${Math.floor(l.x)}, ${Math.floor(l.y)}, ${Math.floor(l.z)} (${dimName(p.dimension.id)})`).textField('Name', 'e.g. Home, Desert village', { defaultValue: '' }).dropdown('Kind', names, { defaultValueIndex: 0 }).toggle('Shared with everyone in the world', { defaultValue: false }).submitButton('Save'), p);
  if (r.canceled) return; const [name, kind, shared] = r.formValues.filter((v) => v !== undefined);
  const k = OWN_KINDS[Number(kind)] ?? 'other';
  savePlace(`own:${p.name}:${Date.now()}`, { name: String(name).trim().slice(0, 40) || kindOf(k)[1], type: k, x: Math.floor(l.x), y: Math.floor(l.y), z: Math.floor(l.z), dim: p.dimension.id, owner: p.name, shared: !!shared });
  say(p, `§aSaved: ${String(name).trim() || kindOf(k)[1]}`);
}
async function placesMenu(p) {
  const v = await pickPlace(p, 'Places (Atlas)'); if (!v) return;
  const same = v.dim === p.dimension.id; const other = v.dim === 'minecraft:nether' ? otherSide(v, false) : otherSide(v, true); const mine = v.owner === p.name && String(v.id).startsWith('own:');
  const body = [`§l${v.name}§r · ${kindOf(v.type)[1]}`, `${v.x}, ${v.y}, ${v.z} (${dimName(v.dim)})`, same ? `${distance(p.location, v)} blocks ${compass(p.location, v)} of you` : 'In another dimension', `§7The same spot in the ${v.dim === 'minecraft:nether' ? 'Overworld' : 'Nether'}: ${other.x}, ${other.y}, ${other.z}`].join('\n');
  const f = new ActionFormData().title(`${UI.cards}Place`).body(body).button('Navigate there\n§8arrow and distance', iconOf('minecraft:compass')).button('Measure\n§8to another place', iconOf('minecraft:filled_map')); if (mine) f.button('§cDelete\n§8this place', iconOf('minecraft:barrier'));
  const r = await show(f, p); if (r.canceled || r.selection == null) return;
  if (r.selection === 0) startNav(p, v);
  if (r.selection === 1) { const w = await pickPlace(p, `From ${v.name} to…`); if (w) await show(new ActionFormData().title('Measure').body(`${v.name} → ${w.name}\n${v.dim === w.dim ? `${distance(v, w)} blocks ${compass(v, w)}` : 'In different dimensions'}`).button('OK'), p); }
  if (r.selection === 2 && mine) { removePlace(v.id); say(p, `§7Deleted ${v.name}`); }
}
export async function settingsMenu(p) {
  const s = settingsOf(p);
  const r = await show(new ModalFormData().title('Minimap settings').toggle('Show the minimap', { defaultValue: s.on }).dropdown('Zoom (blocks a square)', ZOOMS.map(String), { defaultValueIndex: Math.max(0, ZOOMS.indexOf(s.zoom)) }).toggle('Show coordinates', { defaultValue: s.coords }).toggle('Show other players', { defaultValue: s.players }).toggle('Larger map', { defaultValue: s.large }).submitButton('Save'), p);
  if (r.canceled) return; const [on, zoom, coords, players, large] = r.formValues.filter((v) => v !== undefined);
  setPj(p, 'settings', { on: !!on, zoom: ZOOMS[Number(zoom)] ?? 2, coords: !!coords, players: !!players, large: !!large }); say(p, on ? '§7Minimap shown' : '§7Minimap hidden');
}

// A compass or a map used: the menu (sneaking: the full map straight away).
world.afterEvents.itemUse.subscribe(({ source: p, itemStack: it }) => {
  if (p?.typeId !== 'minecraft:player' || !/^minecraft:(compass|recovery_compass|lodestone_compass|filled_map|empty_map|map)$/.test(it?.typeId ?? '')) return;
  (p.isSneaking ? fullMap(p) : mainMenu(p)).catch(() => {});
});
// /minimap [on|off|map|save|places]
system.beforeEvents?.startup?.subscribe?.(({ customCommandRegistry: r }) => {
  try {
    r.registerEnum('cc:minimap_action', ['on', 'off', 'map', 'save', 'places', 'settings']);
    r.registerCommand({ name: 'cc:minimap', cheatsRequired: false, description: 'The minimap: on, off, the full map, save this place, places, settings', permissionLevel: CommandPermissionLevel.Any, optionalParameters: [{ name: 'cc:minimap_action', type: CustomCommandParamType.Enum }] }, (origin, action) => {
      const p = origin.sourceEntity ?? origin.initiator; if (!p) return { status: CustomCommandStatus.Failure };
      system.run(() => {
        if (action === 'on' || action === 'off') { setPj(p, 'settings', { ...settingsOf(p), on: action === 'on' }); say(p, `§7Minimap ${action === 'on' ? 'shown' : 'hidden'}`); }
        else ({ map: fullMap, save: savePlaceMenu, places: placesMenu, settings: settingsMenu }[action] ?? mainMenu)(p).catch(() => {});
      });
      return { status: CustomCommandStatus.Success };
    });
  } catch { /* registered */ }
});
void KINDS;
