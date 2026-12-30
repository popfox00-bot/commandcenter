// Build the Machines add-on's files (web/apps/minecraft/addons/machines): the 3D Printer and Generator blocks, Raw
// Material Filament, the printer's hidden memory, recipes, art, manifests, files.json. Run: node scripts/build-machines.mjs
import { writeFormUI } from './cc-form-ui.mjs';
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync, rmSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';
import { deflateSync, crc32 } from 'node:zlib';
import * as ART from './enderite-art.mjs';
import { NS, PRINTER, GENERATOR, FILAMENT, HOLDER, BATTERY, SOLAR, CABLE, SMELTER, QUARRY, COLLECTOR, CABLE_ARMS, DESK, CHAIR, COMPUTER, SEAT, PHONE, PIPE, IT_CHEST, IT_STORE, IT_STORE_DOUBLE, MODEM, WINDMILL, PIPE_ARMS } from '../web/apps/minecraft/addons/machines/BP/scripts/data.js';

const ROOT = new URL('../web/apps/minecraft/addons/machines/', import.meta.url).pathname;
const BP = join(ROOT, 'BP'); const RP = join(ROOT, 'RP');
for (const d of ['items', 'recipes', 'blocks', 'entities']) rmSync(join(BP, d), { recursive: true, force: true });
for (const d of ['textures', 'texts', 'entity', 'models']) rmSync(join(RP, d), { recursive: true, force: true });
// (Raise VERSION with every change, or Minecraft may keep the copy it has.)
const VERSION = [1, 7, 0]; const MIN_ENGINE = [1, 26, 60]; // (1.26.60: a seat's dismount_mode, as the cushion's)
const HISTORY = [['1.7.0', "sitting on a chair as on Minecraft's cushion: on the seat, facing the way the chair faces (toward its desk), getting up on top of it (needs Minecraft 1.26.60)"], ['1.6.6', "every recipe craftable again (each needed an unlock: Minecraft dropped them all), filament among them"], ['1.6.5', "a pack can give its own guide book (the shared guide runtime)"], ['1.6.4', "the library's Mining Plus guide brought up to date"], ['1.6.3', "the library's Mining Plus page: tiers, stats and ore depths; guide books past 50 pages come as volumes"], ['1.6.2', "the library shows a pack's comparison tables (Mining Plus: Tiers and stats)"], ['1.6.1', "the library's guides: Mining Plus in place of the Ore Finder; /instructions MiningPlus"], ['1.6.0', 'menus redesigned in the shared Command Center style: tiles (four across, an icon over a name) or cards (two across, an icon beside two lines) on rounded dark panels, instead of the plain list'], ['1.5.1', '/instructions (and /tycoon, /minimap) work in worlds without cheats'], ['1.5.0', 'item pipes (hoppers in a chain that also go up, powered within 16 of a generator), IT Chests with serial numbers and Network Storage on the computer and phone, the Modem (WiFi for online apps), the Windmill'], ['1.4.3', 'tells the Minimap pack (if it\'s there) its places'], ['1.4.2', 'a guide book on first getting one of its items, and /instructions'], ['1.4.1', 'vanilla-style item art: outlines in each item\'s own colour, top-left light, vanilla shapes'], ['1.4.0', 'the Phone: most of the computer\'s apps on its own battery (charged at a Battery), a Camera and Photos (the same on phone and computer), and teleporting to waypoints and photos'], ['1.3.0', 'the office: a Desk, a Chair to sit on, and a Computer (only on a desk, powered by cables) with a desktop of apps: Wiki, Recipe Book, games, Mail, Notes and more'], ['1.2.0', 'power cables are thin wires (their arms reach what they join) and link batteries to generators too; a solar panel charges the battery it sits on'], ['1.1.0', 'power: batteries (fuel, solar panels) for generators, power cables; the Auto-Smelter, Quarry and Mob Farm Collector'], ['1.0.0', 'first release: the 3D Printer, Raw Material Filament, and the Generator that powers it']];
const V = `v${VERSION.join('.')}`;
const historyText = `${V} (Command Center). Changes: ${HISTORY.map(([v, what]) => `${v}: ${what}`).join('; ')}.`;
const UUID = {
  bp: '4c9e1a7b-3f2d-4e8a-b6c1-9d5f0a3e7b81', bpData: '7e3b5d9f-1c4a-4b2e-8f6d-2a9c7e1b5d02', bpScript: 'a1d7f3c9-5e2b-4c8d-9a4f-6b0e3d7c1a93',
  rp: 'c6e2a8f4-9b1d-4f3c-a7e5-3d8b1f6c2e04', rpRes: 'f9b4d2e7-6c3a-4e1f-8d9b-5a2c7f0e3b15',
};
// (Recipes at format 1.20.10 and later need an 'unlock', or Minecraft drops them: every one of Mojang's has one.
// Ours are known from the start.)
const unlocked = (o) => { for (const k of ['minecraft:recipe_shaped', 'minecraft:recipe_shapeless']) if (o?.[k] && !o[k].unlock) o[k].unlock = [{ context: 'AlwaysUnlocked' }]; return o; };
const json = (p, o) => { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, `${JSON.stringify(unlocked(o), null, 2)}\n`); };
const short = (f) => f.split(':')[1];
json(join(BP, 'manifest.json'), {
  format_version: 2,
  header: { name: `Machines ${V}`, description: `The 3D Printer, Auto-Smelter, Quarry and Mob Farm Collector, and the Generators, Batteries, Solar Panels and Power Cables that power them. ${historyText}`, uuid: UUID.bp, version: VERSION, min_engine_version: MIN_ENGINE },
  modules: [{ type: 'data', uuid: UUID.bpData, version: VERSION }, { type: 'script', language: 'javascript', uuid: UUID.bpScript, entry: 'scripts/main.js', version: VERSION }],
  dependencies: [{ uuid: UUID.rp, version: VERSION }, { module_name: '@minecraft/server', version: '2.10.0' }, { module_name: '@minecraft/server-ui', version: '2.0.0' }],
  metadata: { authors: ['Command Center'] },
});
json(join(RP, 'manifest.json'), {
  format_version: 2,
  header: { name: `Machines ${V}`, description: `Art for the Machines behavior pack. ${historyText}`, uuid: UUID.rp, version: VERSION, min_engine_version: MIN_ENGINE },
  modules: [{ type: 'resources', uuid: UUID.rpRes, version: VERSION }],
  dependencies: [{ uuid: UUID.bp, version: VERSION }],
});
function png(c) {
  const { w, h, px } = c; const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) Buffer.from(px.buffer, px.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const k = Buffer.alloc(4); k.writeUInt32BE(crc32(td) >>> 0); return Buffer.concat([l, td, k]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const write = (rel, c) => { const p = join(RP, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, png(c)); };
const hashN = (x, y, k) => { let n = (x * 374761393 + y * 668265263 + k * 2147483647) | 0; n = (n ^ (n >>> 13)) * 1274126177; return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
const art = (paint) => { const c = ART.canvas(16); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) c.set(x, y, paint(x, y)); return c; };
const R = ART.ramp;
const steel = R({ h: 212, s: 0.1, l: 0.5 }); const glass = R({ h: 195, s: 0.55, l: 0.62 }); const red = R({ h: 2, s: 0.85, l: 0.5 }); const amber = R({ h: 38, s: 0.95, l: 0.55 });
const terrain = {}; const saveBlock = (n, c) => { write(`textures/blocks/${n}.png`, c); terrain[`${NS}_${n}`] = { textures: `textures/blocks/${n}` }; };
// The printer: a steel case with a window onto the print bed and a nozzle; its top a vent grille.
const printerFront = art((x, y) => {
  if (x <= 0 || x >= 15 || y <= 0 || y >= 15) return steel[x <= 0 || y <= 0 ? 4 : 1];
  if (x >= 2 && x <= 13 && y >= 2 && y <= 11) { if (x === 7 && y <= 5) return steel[2]; if (x >= 6 && x <= 8 && y === 6) return amber[4]; if (y === 11) return steel[2]; return glass[(x + y) % 5 === 0 ? 5 : 3]; }
  if (y === 13 && x >= 3 && x <= 5) return R({ h: 120, s: 0.8, l: 0.5 })[4];
  return steel[Math.round(2.6 + hashN(x, y, 1))];
});
saveBlock('printer_front', printerFront);
saveBlock('printer_side', art((x, y) => (x <= 0 || x >= 15 || y <= 0 || y >= 15 ? steel[x <= 0 || y <= 0 ? 4 : 1] : y % 4 === 2 ? steel[2] : steel[Math.round(2.8 + hashN(x, y, 2))])));
saveBlock('printer_top', art((x, y) => (x <= 0 || x >= 15 || y <= 0 || y >= 15 ? steel[4] : (x % 2 === 0 && y > 2 && y < 13) ? steel[1] : steel[3])));
// The generator: an iron frame round a red core with a glowing star at its heart.
saveBlock('generator', art((x, y) => {
  if (x <= 1 || x >= 14 || y <= 1 || y >= 14) return steel[x <= 1 || y <= 1 ? 4 : 2];
  const d = Math.hypot(x - 7.5, y - 7.5); if (d < 2) return R({ h: 55, s: 0.2, l: 0.92, spread: 0.3 })[4];
  if (d < 3.4) return amber[4]; return red[Math.round(2.5 + hashN(x, y, 3) * 1.5)];
}));
const block = (full, title, faces, light, map) => json(join(BP, 'blocks', `${short(full)}.json`), { format_version: '1.26.50', 'minecraft:block': {
  description: { identifier: full, menu_category: { category: 'construction' } },
  components: {
    'minecraft:tags': ['minecraft:is_pickaxe_item_destructible'], 'minecraft:destructible_by_mining': { seconds_to_destroy: 3 }, 'minecraft:destructible_by_explosion': { explosion_resistance: 30 },
    'minecraft:geometry': 'minecraft:geometry.full_block', 'minecraft:map_color': map,
    'minecraft:material_instances': Object.fromEntries(Object.entries(faces).map(([k, v]) => [k, { texture: `${NS}_${v}`, render_method: 'opaque' }])),
    ...(light ? { 'minecraft:light_emission': light } : {}),
  },
} });
block(PRINTER, '3D Printer', { '*': 'printer_side', north: 'printer_front', south: 'printer_front', up: 'printer_top' }, 0, '#8a929c');
block(GENERATOR, 'Generator', { '*': 'generator' }, 10, '#b02a20');
// 1.1.0's blocks.
const copper = R({ h: 22, s: 0.6, l: 0.5 }); const green = R({ h: 130, s: 0.7, l: 0.45 }); const navy = R({ h: 222, s: 0.6, l: 0.3 }); const fire = R({ h: 20, s: 0.95, l: 0.5 }); const dark = R({ h: 220, s: 0.08, l: 0.22 }); const blood = R({ h: 355, s: 0.7, l: 0.4 });
const frame = (x, y) => x <= 0 || x >= 15 || y <= 0 || y >= 15;
saveBlock('battery_side', art((x, y) => { if (frame(x, y)) return steel[x <= 0 || y <= 0 ? 4 : 1]; if (x >= 4 && x <= 11 && y >= 2 && y <= 13) { const lvl = 13 - y; return lvl < 7 ? green[lvl % 3 === 0 ? 3 : 4] : dark[2]; } return copper[Math.round(2.5 + hashN(x, y, 4))]; }));
saveBlock('battery_top', art((x, y) => (frame(x, y) ? steel[4] : Math.hypot(x - 5, y - 7.5) < 2 ? red[4] : Math.hypot(x - 10.5, y - 7.5) < 2 ? dark[4] : copper[3])));
saveBlock('solar_top', art((x, y) => (frame(x, y) ? steel[3] : (x % 5 === 0 || y % 5 === 0) ? steel[4] : navy[(x + y) % 4 === 0 ? 5 : 3])));
saveBlock('solar_side', art((x, y) => (y < 3 ? navy[3] : frame(x, y) ? steel[1] : steel[Math.round(2.5 + hashN(x, y, 5))])));
saveBlock('smelter_front', art((x, y) => { if (frame(x, y)) return steel[x <= 0 || y <= 0 ? 4 : 1]; if (x >= 4 && x <= 11 && y >= 7 && y <= 12) return fire[Math.round(2 + 3 * hashN(x, y, 7))]; if (y === 4 && x >= 3 && x <= 12) return dark[2]; return steel[Math.round(2.4 + hashN(x, y, 8))]; }));
saveBlock('quarry_side', art((x, y) => { if (frame(x, y)) return steel[x <= 0 || y <= 0 ? 4 : 1]; if ((x + y) % 6 < 2 && y > 9) return amber[4]; if (Math.abs(x - 7.5) < 1.5 && y >= 3 && y <= 12) return steel[5]; return dark[Math.round(2 + hashN(x, y, 9) * 1.5)]; }));
saveBlock('quarry_bottom', art((x, y) => (frame(x, y) ? steel[4] : Math.hypot(x - 7.5, y - 7.5) < 4 ? (Math.floor(Math.atan2(y - 7.5, x - 7.5) * 3) % 2 ? steel[5] : steel[2]) : dark[3])));
saveBlock('collector_side', art((x, y) => { if (frame(x, y)) return steel[x <= 0 || y <= 0 ? 4 : 1]; if (y >= 3 && y <= 12 && x % 3 === 1) return dark[1]; if (y === 13 && x >= 5 && x <= 10) return blood[4]; return steel[Math.round(2.2 + hashN(x, y, 10))]; }));
saveBlock('collector_top', art((x, y) => (frame(x, y) ? steel[4] : Math.hypot(x - 7.5, y - 7.5) < 5 ? (Math.hypot(x - 7.5, y - 7.5) < 2 ? dark[0] : (x + y) % 2 ? steel[1] : dark[2]) : steel[3])));
block(BATTERY, 'Battery', { '*': 'battery_side', up: 'battery_top', down: 'battery_top' }, 0, '#c06a35');
block(SOLAR, 'Solar Panel', { '*': 'solar_side', up: 'solar_top' }, 0, '#22325c');
// The cable: a thin wire, a node with an arm towards each thing it joins (block states the script sets).
json(join(BP, 'blocks', 'power_cable.json'), { format_version: '1.26.50', 'minecraft:block': {
  description: { identifier: CABLE, menu_category: { category: 'construction' }, states: Object.fromEntries(Object.values(CABLE_ARMS).map((st) => [st, [false, true]])) },
  components: {
    'minecraft:destructible_by_mining': { seconds_to_destroy: 0.3 }, 'minecraft:destructible_by_explosion': { explosion_resistance: 3 }, 'minecraft:map_color': '#c06a35',
    'minecraft:geometry': { identifier: `geometry.${NS}.cable`, bone_visibility: Object.fromEntries(Object.entries(CABLE_ARMS).map(([side, st]) => [side, `q.block_state('${st}')`])) },
    'minecraft:material_instances': { '*': { texture: `${NS}_cable_wire`, render_method: 'opaque' } },
    'minecraft:collision_box': { origin: [-3, 5, -3], size: [6, 6, 6] }, 'minecraft:selection_box': { origin: [-3, 5, -3], size: [6, 6, 6] },
    'minecraft:light_dampening': 0,
  },
} });
saveBlock('cable_wire', art((x, y) => (x % 4 === 0 ? copper[1] : y % 3 === 0 ? copper[5] : copper[3])));
const face = (u, v, w, h) => ({ uv: [u, v], uv_size: [w, h] });
const all = (w, h) => Object.fromEntries(['north', 'south', 'east', 'west', 'up', 'down'].map((f) => [f, face(0, 0, w, h)]));
const arm = (name, origin, size) => ({ name, parent: 'node', pivot: [0, 8, 0], cubes: [{ origin, size, uv: all(Math.max(size[0], size[2]), Math.max(size[1], 3)) }] });
json(join(RP, 'models', 'blocks', 'cable.geo.json'), { format_version: '1.12.0', 'minecraft:geometry': [{
  description: { identifier: `geometry.${NS}.cable`, texture_width: 16, texture_height: 16 },
  bones: [
    { name: 'node', pivot: [0, 8, 0], cubes: [{ origin: [-2, 6, -2], size: [4, 4, 4], uv: all(4, 4) }] },
    arm('north', [-1.5, 6.5, -8], [3, 3, 6]), arm('south', [-1.5, 6.5, 2], [3, 3, 6]),
    // (Bedrock's block models are mirrored on x: the model's +x is the world's west.)
    arm('east', [-8, 6.5, -1.5], [6, 3, 3]), arm('west', [2, 6.5, -1.5], [6, 3, 3]),
    arm('up', [-1.5, 10, -1.5], [3, 6, 3]), arm('down', [-1.5, 0, -1.5], [3, 6, 3]),
  ],
}] });
block(SMELTER, 'Auto-Smelter', { '*': 'printer_side', north: 'smelter_front', south: 'smelter_front', up: 'printer_top' }, 7, '#8a929c');
block(QUARRY, 'Quarry', { '*': 'quarry_side', down: 'quarry_bottom', up: 'printer_top' }, 0, '#3a3e46');
block(COLLECTOR, 'Mob Farm Collector', { '*': 'collector_side', up: 'collector_top' }, 0, '#8a929c');
// ---------- 1.3.0: the office ----------
const wood = R({ h: 28, s: 0.45, l: 0.45 }); const darkWood = R({ h: 24, s: 0.4, l: 0.3 }); const plastic = R({ h: 220, s: 0.06, l: 0.2 }); const sky = R({ h: 205, s: 0.65, l: 0.5 });
saveBlock('desk_top', art((x, y) => wood[(y % 4 === 0 ? 1 : 3) + (hashN(x, y, 11) > 0.8 ? 1 : 0)]));
saveBlock('desk_leg', art((x, y) => darkWood[x % 5 === 0 ? 1 : 3]));
saveBlock('chair', art((x, y) => (x % 8 === 0 || y % 8 === 0 ? darkWood[2] : wood[2 + (hashN(x, y, 12) > 0.85 ? 1 : 0)])));
saveBlock('computer_case', art((x, y) => (x === 0 || y === 0 || x === 15 || y === 15 ? plastic[1] : plastic[2 + (hashN(x, y, 13) > 0.9 ? 1 : 0)])));
// (Its screen: a desktop, a taskbar and a few app tiles.)
saveBlock('computer_screen', art((x, y) => {
  if (y >= 13) return y === 13 ? plastic[3] : plastic[2];
  if (y === 14 && x < 3) return amber[4];
  const tile = [[2, 2], [6, 2], [10, 2], [2, 6], [6, 6]].findIndex(([tx, ty]) => x >= tx && x < tx + 3 && y >= ty && y < ty + 3);
  if (tile >= 0) return [green, amber, red, glass, copper][tile][4];
  return sky[(x + y) % 7 === 0 ? 4 : 3];
}));
// Models: cubes with each face's texture mapped to its size (block models are 16 units a block; x is mirrored).
const cube = (origin, size, screenFace) => ({ origin, size, uv: Object.fromEntries(['north', 'south', 'east', 'west', 'up', 'down'].map((f) => { const [w, h] = f === 'north' || f === 'south' ? [size[0], size[1]] : f === 'east' || f === 'west' ? [size[2], size[1]] : [size[0], size[2]]; return [f, { uv: [0, 0], uv_size: [Math.min(16, w), Math.min(16, h)], ...(f === screenFace ? { material_instance: 'screen' } : {}) }]; })) });
const model = (name, cubes) => json(join(RP, 'models', 'blocks', `${name}.geo.json`), { format_version: '1.12.0', 'minecraft:geometry': [{ description: { identifier: `geometry.${NS}.${name}`, texture_width: 16, texture_height: 16 }, bones: [{ name: 'body', pivot: [0, 0, 0], cubes }] }] });
model('desk', [cube([-8, 13, -8], [16, 3, 16]), cube([-7, 0, -7], [2, 13, 2]), cube([5, 0, -7], [2, 13, 2]), cube([-7, 0, 5], [2, 13, 2]), cube([5, 0, 5], [2, 13, 2])]);
model('chair', [cube([-6, 7, -6], [12, 2, 12]), cube([-6, 9, 4], [12, 12, 2]), cube([-6, 0, -6], [2, 7, 2]), cube([4, 0, -6], [2, 7, 2]), cube([-6, 0, 4], [2, 7, 2]), cube([4, 0, 4], [2, 7, 2])]);
model('computer', [cube([-3, 0, 1], [6, 1, 4]), cube([-1, 1, 3], [2, 4, 1]), cube([-7, 4, 1], [14, 10, 2], 'north'), cube([-6, 0, -6], [12, 1, 4])]);
// Blocks that turn to face whoever places them.
const FACE = { north: 0, west: 90, south: 180, east: 270 };
const office = (full, geo, inst, extra = {}) => json(join(BP, 'blocks', `${short(full)}.json`), { format_version: '1.26.50', 'minecraft:block': {
  description: { identifier: full, menu_category: { category: 'construction' }, ...(extra.turns ? { traits: { 'minecraft:placement_direction': { enabled_states: ['minecraft:cardinal_direction'], y_rotation_offset: 180 } } } : {}) },
  components: {
    'minecraft:geometry': `geometry.${NS}.${geo}`, 'minecraft:material_instances': inst, 'minecraft:light_dampening': 0,
    'minecraft:destructible_by_mining': { seconds_to_destroy: extra.hard ? 2 : 1 }, 'minecraft:destructible_by_explosion': { explosion_resistance: 3 }, 'minecraft:map_color': extra.map ?? '#8a6a45',
    ...(extra.tags ? { 'minecraft:tags': extra.tags } : {}), ...(extra.box ? { 'minecraft:collision_box': extra.box, 'minecraft:selection_box': extra.box } : {}), ...(extra.light ? { 'minecraft:light_emission': extra.light } : {}),
    ...(extra.only ? { 'minecraft:placement_filter': { conditions: [{ allowed_faces: ['up'], block_filter: [extra.only] }] } } : {}),
  },
  ...(extra.turns ? { permutations: Object.entries(FACE).map(([d, r]) => ({ condition: `q.block_state('minecraft:cardinal_direction') == '${d}'`, components: { 'minecraft:transformation': { rotation: [0, r, 0] } } })) } : {}),
} });
office(DESK, 'desk', { '*': { texture: `${NS}_desk_leg`, render_method: 'opaque' }, up: { texture: `${NS}_desk_top`, render_method: 'opaque' } }, { tags: ['minecraft:is_axe_item_destructible'] });
office(CHAIR, 'chair', { '*': { texture: `${NS}_chair`, render_method: 'opaque' } }, { turns: true, tags: ['minecraft:is_axe_item_destructible'], box: { origin: [-6, 0, -6], size: [12, 9, 12] } });
office(COMPUTER, 'computer', { '*': { texture: `${NS}_computer_case`, render_method: 'opaque' }, screen: { texture: `${NS}_computer_screen`, render_method: 'opaque' } }, { turns: true, hard: true, map: '#2e3440', light: 4, box: { origin: [-7, 0, -6], size: [14, 14, 12] }, only: DESK, tags: ['minecraft:is_pickaxe_item_destructible'] });
// The seat: an invisible thing to ride on a chair.
// (Set out as Minecraft's own cushion is: the rider just above the seat, facing the way the chair does, getting up
// on top of it.)
json(join(BP, 'entities', 'seat.json'), { format_version: '1.26.60', 'minecraft:entity': {
  description: { identifier: SEAT, is_spawnable: false, is_summonable: true, is_experimental: false },
  components: {
    'minecraft:rideable': { seat_count: 1, family_types: ['player'], interact_text: 'Sit', pull_in_entities: false, dismount_mode: 'on_top_center', seats: [{ position: [0, 0.0625, 0], lock_rider_rotation: 90 }] },
    'minecraft:physics': { has_gravity: false, has_collision: false }, 'minecraft:collision_box': { width: 0.2, height: 0.2 }, 'minecraft:health': { value: 1000, max: 1000 },
    'minecraft:damage_sensor': { triggers: [{ cause: 'all', deals_damage: 'no' }] }, 'minecraft:pushable': { is_pushable: false, is_pushable_by_piston: false }, 'minecraft:knockback_resistance': { value: 1 },
    'minecraft:type_family': { family: ['inanimate', 'seat'] },
  },
} });
json(join(RP, 'entity', 'seat.entity.json'), { format_version: '1.10.0', 'minecraft:client_entity': { description: { identifier: SEAT, materials: { default: 'entity_alphatest' }, textures: { default: 'textures/blocks/generator' }, geometry: { default: `geometry.${NS}.nothing` }, render_controllers: ['controller.render.default'] } } });
// The desktop's app icons (16 × 16): a coloured tile and a white sign.
const GLYPH = {
  wiki: ['..........', '.########.', '.#......#.', '.#.####.#.', '.#......#.', '.#.####.#.', '.#......#.', '.#.###..#.', '.########.', '..........'],
  recipes: ['..........', '.###.###..', '.#.#.#.#..', '.###.###..', '..........', '.###.###..', '.#.#.#.#..', '.###.###..', '.......#..', '..........'],
  games: ['..........', '..........', '.########.', '.#.#..#.#.', '.###.###..', '.#.#..#.#.', '.########.', '..........', '..........', '..........'],
  mail: ['..........', '.########.', '.##....##.', '.#.#..#.#.', '.#..##..#.', '.#......#.', '.########.', '..........', '..........', '..........'],
  notes: ['..........', '..######..', '..#....#..', '..#.##.#..', '..#....#..', '..#.##.#..', '..#....#..', '..######..', '..........', '..........'],
  todo: ['..........', '.##.####..', '.##.......', '..........', '.##.####..', '.##.......', '..........', '.##.####..', '.##.......', '..........'],
  calc: ['..........', '.########.', '.#......#.', '.########.', '.#.#.#.#..', '.########.', '.#.#.#.#..', '.########.', '..........', '..........'],
  waypoints: ['..........', '....##....', '...####...', '..##..##..', '..##..##..', '...####...', '....##....', '....##....', '..........', '..........'],
  machines: ['..........', '....##....', '..######..', '..##..##..', '.###..###.', '..##..##..', '..######..', '....##....', '..........', '..........'],
  music: ['..........', '....#####.', '....#...#.', '....#...#.', '....#...#.', '..###.###.', '.####.###.', '..##......', '..........', '..........'],
  clock: ['..........', '...####...', '..#....#..', '.#...#..#.', '.#...#..#.', '.#....#.#.', '..#....#..', '...####...', '..........', '..........'],
  timer: ['..........', '...####...', '....##....', '..######..', '.#...#..#.', '.#..#...#.', '.#......#.', '..######..', '..........', '..........'],
  terminal: ['..........', '.########.', '.#......#.', '.#.#....#.', '.#..#...#.', '.#.#.##.#.', '.#......#.', '.########.', '..........', '..........'],
  settings: ['..........', '....##....', '.#.####.#.', '..##..##..', '.##....##.', '..##..##..', '.#.####.#.', '....##....', '..........', '..........'],
  camera: ['..........', '...###....', '.########.', '.#..##..#.', '.#.#..#.#.', '.#.#..#.#.', '.#..##..#.', '.########.', '..........', '..........'],
  photos: ['..........', '.########.', '.#......#.', '.#....#.#.', '.#...###..', '.#.#.###..', '.#######..', '.########.', '..........', '..........'],
  network: ['..........', '.##....##.', '.##....##.', '....##....', '....##....', '.########.', '.#..##..#.', '.#..##..#.', '.##....##.', '..........'],
  grass: ['..........', '.########.', '.########.', '.#.#.##.#.', '..........', '..........', '..........', '..........', '..........', '..........'],
  search: ['..........', '..####....', '.#....#...', '.#....#...', '.#....#...', '..####....', '......##..', '.......##.', '..........', '..........'],
};
const TILE = { network: 185, camera: 260, photos: 45, wiki: 210, recipes: 30, games: 280, mail: 0, notes: 50, todo: 120, calc: 190, waypoints: 160, machines: 15, music: 320, clock: 230, timer: 350, terminal: 100, settings: 220, grass: 105, search: 200 };
for (const [id, g] of Object.entries(GLYPH)) {
  const tile = R({ h: TILE[id], s: id === 'terminal' ? 0.15 : 0.6, l: id === 'terminal' ? 0.2 : 0.45 });
  write(`textures/machines/apps/${id}.png`, art((x, y) => {
    const rim = (x === 0 || x === 15 || y === 0 || y === 15); const corner = (x <= 0 || x >= 15) && (y <= 0 || y >= 15);
    if (corner) return [0, 0, 0, 0]; if (rim) return tile[1];
    const gx = x - 3; const gy = y - 3; if (gx >= 0 && gy >= 0 && gx < 10 && gy < 10 && g[gy][gx] === '#') return id === 'terminal' ? green[5] : [245, 245, 245, 255];
    return tile[y < 8 ? 4 : 3];
  }));
}
// ---------- 1.5.0: pipes, IT Chests, the Modem, the Windmill ----------
const cyan = R({ h: 185, s: 0.8, l: 0.55 }); const white = R({ h: 210, s: 0.05, l: 0.9, spread: 0.4 });
saveBlock('pipe', art((x, y) => (x % 5 === 0 ? copper[2] : (y + x) % 7 === 0 ? glass[5] : glass[2])));
saveBlock('it_chest_side', art((x, y) => { if (x === 0 || y === 0 || x === 15 || y === 15) return dark[1]; if ((x === 3 && y > 3 && y < 12) || (y === 11 && x > 2 && x < 10) || (x === 9 && y > 7 && y < 12) || (y === 4 && x > 5 && x < 13)) return cyan[4]; return dark[2 + (hashN(x, y, 30) > 0.92 ? 1 : 0)]; }));
saveBlock('it_chest_front', art((x, y) => { if (x === 0 || y === 0 || x === 15 || y === 15) return dark[1]; if (y === 7) return steel[2]; if (x >= 6 && x <= 9 && y >= 5 && y <= 9) return x === 7 && y === 7 ? green[5] : steel[4]; if ((x === 2 || x === 13) && y > 1 && y < 14) return cyan[4]; return dark[2]; }));
saveBlock('it_chest_top', art((x, y) => { if (x === 0 || y === 0 || x === 15 || y === 15) return dark[1]; if (x % 4 === 2 && y > 2 && y < 13) return dark[0]; if (y === 14 || y === 1) return cyan[4]; return dark[3]; }));
saveBlock('modem', art((x, y) => { if (x === 0 || y === 0 || x === 15 || y === 15) return plastic[1]; if (y === 11 && x % 3 === 1 && x > 1 && x < 14) return [green, amber, green, cyan, green][Math.floor(x / 3) % 5][5]; return plastic[2 + (hashN(x, y, 31) > 0.9 ? 1 : 0)]; }));
saveBlock('modem_top', art((x, y) => (x === 0 || y === 0 || x === 15 || y === 15 ? plastic[1] : (x === 3 && y === 3) || (x === 12 && y === 3) ? steel[5] : plastic[3])));
saveBlock('windmill', art((x, y) => (x % 4 === 0 ? white[2] : white[3 + (hashN(x, y, 32) > 0.9 ? 1 : 0)])));
// The pipe: a node with an arm to each side it joins, its flow the way it faces.
json(join(BP, 'blocks', 'item_pipe.json'), { format_version: '1.26.50', 'minecraft:block': {
  description: { identifier: PIPE, menu_category: { category: 'construction' }, states: Object.fromEntries(Object.values(PIPE_ARMS).map((st) => [st, [false, true]])), traits: { 'minecraft:placement_direction': { enabled_states: ['minecraft:facing_direction'] } } },
  components: {
    'minecraft:destructible_by_mining': { seconds_to_destroy: 0.5 }, 'minecraft:destructible_by_explosion': { explosion_resistance: 6 }, 'minecraft:map_color': '#9aa4ad',
    'minecraft:geometry': { identifier: `geometry.${NS}.pipe`, bone_visibility: Object.fromEntries(Object.entries(PIPE_ARMS).map(([side, st]) => [side, `q.block_state('${st}')`])) },
    'minecraft:material_instances': { '*': { texture: `${NS}_pipe`, render_method: 'blend' } },
    'minecraft:collision_box': { origin: [-4, 4, -4], size: [8, 8, 8] }, 'minecraft:selection_box': { origin: [-4, 4, -4], size: [8, 8, 8] }, 'minecraft:light_dampening': 0,
  },
} });
const parm = (name, origin, size) => ({ name, parent: 'node', pivot: [0, 8, 0], cubes: [cube(origin, size)] });
json(join(RP, 'models', 'blocks', 'pipe.geo.json'), { format_version: '1.12.0', 'minecraft:geometry': [{ description: { identifier: `geometry.${NS}.pipe`, texture_width: 16, texture_height: 16 }, bones: [
  { name: 'node', pivot: [0, 8, 0], cubes: [cube([-4, 4, -4], [8, 8, 8])] },
  parm('north', [-3, 5, -8], [6, 6, 4]), parm('south', [-3, 5, 4], [6, 6, 4]), parm('east', [-8, 5, -3], [4, 6, 6]), parm('west', [4, 5, -3], [4, 6, 6]), parm('up', [-3, 12, -3], [6, 4, 6]), parm('down', [-3, 0, -3], [6, 4, 6]),
] }] });
block(IT_CHEST, 'IT Chest', { '*': 'it_chest_side', north: 'it_chest_front', up: 'it_chest_top', down: 'it_chest_top' }, 3, '#22303a');
{ // (Its selection box a thin base, so aiming at the chest finds its container, which opens like a chest; the base is what's mined.)
  const f = join(BP, 'blocks', 'it_chest.json'); const j = JSON.parse(readFileSync(f, 'utf8'));
  j['minecraft:block'].components['minecraft:selection_box'] = { origin: [-8, 0, -8], size: [16, 4, 16] }; json(f, j);
}
block(MODEM, 'Modem', { '*': 'modem', up: 'modem_top' }, 5, '#2e3440');
// The windmill: a post with four white blades.
model('windmill', [cube([-1, 0, -1], [2, 16, 2]), cube([-7, 13, -2], [14, 2, 1]), cube([-1, 7, -2], [2, 14, 1]), cube([-2, 12, -3], [4, 4, 2])]);
office(WINDMILL, 'windmill', { '*': { texture: `${NS}_windmill`, render_method: 'opaque' } }, { turns: true, map: '#e8e8e8', box: { origin: [-7, 0, -3], size: [14, 16, 6] }, tags: ['minecraft:is_pickaxe_item_destructible'] });
// The IT Chest's container: a hidden chest-like entity in the middle of the block (a double one for two side by side).
for (const [full, size] of [[IT_STORE, 27], [IT_STORE_DOUBLE, 54]]) {
  json(join(BP, 'entities', `${full.split(':')[1]}.json`), { format_version: '1.21.60', 'minecraft:entity': { description: { identifier: full, is_spawnable: false, is_summonable: true, is_experimental: false }, components: {
    'minecraft:inventory': { inventory_size: size, container_type: 'chest', private: false }, 'minecraft:physics': { has_gravity: false, has_collision: false }, 'minecraft:collision_box': { width: full === IT_STORE ? 0.9 : 1.9, height: 0.7 },
    'minecraft:health': { value: 1000, max: 1000 }, 'minecraft:damage_sensor': { triggers: [{ cause: 'all', deals_damage: 'no' }] }, 'minecraft:pushable': { is_pushable: false, is_pushable_by_piston: false }, 'minecraft:persistent': {}, 'minecraft:knockback_resistance': { value: 1 }, 'minecraft:nameable': {}, 'minecraft:type_family': { family: ['inanimate', 'it_storage'] },
  } } });
  json(join(RP, 'entity', `${full.split(':')[1]}.entity.json`), { format_version: '1.10.0', 'minecraft:client_entity': { description: { identifier: full, materials: { default: 'entity_alphatest' }, textures: { default: 'textures/blocks/it_chest_side' }, geometry: { default: `geometry.${NS}.nothing` }, render_controllers: ['controller.render.default'] } } });
}
json(join(RP, 'blocks.json'), { format_version: '1.21.60', ...Object.fromEntries([PRINTER, GENERATOR, BATTERY, SOLAR, CABLE, SMELTER, QUARRY, COLLECTOR, COMPUTER, PIPE, IT_CHEST, MODEM].map((b) => [b, { sound: 'metal' }])), [DESK]: { sound: 'wood' }, [CHAIR]: { sound: 'wood' }, [WINDMILL]: { sound: 'wood' } });
json(join(RP, 'textures', 'terrain_texture.json'), { resource_pack_name: NS, texture_name: 'atlas.terrain', padding: 8, num_mip_levels: 4, texture_data: terrain });
// Raw Material Filament: a spool of black filament.
const SPOOL = [
  '................', '................', '...mmmmmmmmmm...', '...mmmmmmmmmm...', '....tttttttt....', '....tTtttttt....',
  '....tttttttt....', '....tTtttttt....', '....tttttttt....', '....tTtttttt....', '....tttttttt....', '...mmmmmmmmmm...',
  '...mmmmmmmmmm...', '................', '................', '................'];
const spool = ART.icon(SPOOL, { m: R({ h: 28, s: 0.35, l: 0.5 }), t: R({ h: 220, s: 0.1, l: 0.2, spread: 0.6 }) });
write('textures/items/raw_material_filament.png', ART.finish(spool));
// The phone: a slim black handset with a lit screen.
const HANDSET = [
  '................', '.....######.....', '....#mmmmmm#....', '....#ssssss#....', '....#sbsbss#....', '....#ssssss#....', '....#sbsbss#....', '....#ssssss#....',
  '....#sbsbss#....', '....#ssssss#....', '....#ssssss#....', '....#mmmmmm#....', '....#mmhmmm#....', '.....######.....', '................', '................'];
write('textures/items/phone.png', ART.finish(ART.icon(ART.VANILLA_SHAPES.handset, { k: R({ h: 220, s: 0.1, l: 0.14 }), m: R({ h: 220, s: 0.08, l: 0.3 }), s: R({ h: 205, s: 0.65, l: 0.55 }), b: R({ h: 45, s: 0.9, l: 0.7 }), h: R({ h: 0, s: 0, l: 0.62 }) }))); void HANDSET;
json(join(BP, 'items', 'phone.json'), { format_version: '1.21.60', 'minecraft:item': { description: { identifier: PHONE, menu_category: { category: 'items' } }, components: { 'minecraft:icon': `${NS}_phone`, 'minecraft:display_name': { value: 'Phone' }, 'minecraft:max_stack_size': 1, 'minecraft:allow_off_hand': true } } });
json(join(RP, 'textures', 'item_texture.json'), { resource_pack_name: NS, texture_name: 'atlas.items', texture_data: { [`${NS}_raw_material_filament`]: { textures: 'textures/items/raw_material_filament' }, [`${NS}_phone`]: { textures: 'textures/items/phone' } } });
json(join(BP, 'items', 'raw_material_filament.json'), { format_version: '1.21.60', 'minecraft:item': { description: { identifier: FILAMENT, menu_category: { category: 'items' } }, components: { 'minecraft:icon': `${NS}_raw_material_filament`, 'minecraft:display_name': { value: 'Raw Material Filament' }, 'minecraft:max_stack_size': 64 } } });
// The printer's memory: a hidden one-slot container (the original), high above it.
json(join(BP, 'entities', 'printer_memory.json'), { format_version: '1.21.60', 'minecraft:entity': {
  description: { identifier: HOLDER, is_spawnable: false, is_summonable: true, is_experimental: false },
  components: { 'minecraft:inventory': { inventory_size: 1, container_type: 'container' }, 'minecraft:health': { value: 1000, max: 1000 }, 'minecraft:damage_sensor': { triggers: [{ cause: 'all', deals_damage: 'no' }] }, 'minecraft:collision_box': { width: 0.1, height: 0.1 }, 'minecraft:persistent': {}, 'minecraft:pushable': { is_pushable: false, is_pushable_by_piston: false }, 'minecraft:type_family': { family: ['inanimate'] } },
} });
json(join(RP, 'entity', 'printer_memory.entity.json'), { format_version: '1.10.0', 'minecraft:client_entity': { description: { identifier: HOLDER, materials: { default: 'entity_alphatest' }, textures: { default: 'textures/blocks/generator' }, geometry: { default: `geometry.${NS}.nothing` }, render_controllers: ['controller.render.default'] } } });
json(join(RP, 'models', 'entity', 'nothing.geo.json'), { format_version: '1.12.0', 'minecraft:geometry': [{ description: { identifier: `geometry.${NS}.nothing`, texture_width: 16, texture_height: 16 }, bones: [{ name: 'none', pivot: [0, 0, 0] }] }] });
// The computer's library: every add-on's guide (from the Behavior Packs cards), the app's Minecraft Wiki pages, and the
// game's crafting recipes, as plain text for its menus.
{
  const { ADDONS } = await import('../web/apps/minecraft/addons.js');
  const { PAGES, GROUPS } = await import('../web/apps/minecraft/wiki-pages.js');
  const { RECIPES } = await import('../web/apps/minecraft/mc-recipes.js');
  const { ITEMS } = await import('../web/apps/minecraft/mc-game-data.js');
  // (A § in the text would colour or scramble it in the game's menus: shown as & instead.)
  const plain = (t) => String(t).replace(/§/g, '&').replace(/`/g, '');
  const blockText = (b) => {
    if (b.p) return plain(b.p);
    if (b.note) return `§7${plain(b.note)}§r`;
    if (b.list) return b.list.map((x) => `• ${plain(x)}`).join('\n');
    if (b.table) return [`§l${b.table.head.map(plain).join(' · ')}§r`, ...b.table.rows.map((r) => `• ${r.map(plain).join(' · ')}`)].join('\n');
    return '';
  };
  const guides = ADDONS.map((a) => ({ title: a.title, blurb: a.blurb, recipes: a.recipes, howTo: a.howTo, install: a.install, ...(a.tables ? { tables: a.tables, tablesTitle: a.tablesTitle ?? 'Tiers and stats' } : {}) }));
  const pages = PAGES.map((p) => ({ title: p.title, group: (GROUPS.find(([g]) => g === p.group) ?? [p.group, p.group])[1], blurb: plain(p.blurb ?? ''), sections: p.sections.map((sec) => ({ title: sec.title, text: sec.blocks.map(blockText).filter(Boolean).join('\n\n') })).filter((sec) => sec.text) }));
  const names = Object.fromEntries(ITEMS.map(([id, n]) => [id, n]));
  const lib = `// The computer's library (written by scripts/build-machines.mjs): add-on guides, Minecraft Wiki pages, recipes.\nexport const GUIDES = ${JSON.stringify(guides)};\nexport const PAGES = ${JSON.stringify(pages)};\nexport const RECIPES = ${JSON.stringify(RECIPES)};\nexport const NAMES = ${JSON.stringify(names)};\n`;
  writeFileSync(join(BP, 'scripts', 'library.js'), lib);
  console.log(`library: ${guides.length} guides, ${pages.length} pages, ${Object.keys(RECIPES).length} recipes, ${(lib.length / 1024).toFixed(0)} KB`);
}

// Recipes.
const recipes = [];
const shaped = (n, pattern, key, result, count = 1) => { recipes.push(n); json(join(BP, 'recipes', `${n}.json`), { format_version: '1.20.10', 'minecraft:recipe_shaped': { description: { identifier: `${NS}:${n}` }, tags: ['crafting_table'], pattern, key: Object.fromEntries(Object.entries(key).map(([k, v]) => [k, { item: v }])), result: { item: result, count } } }); };
shaped('raw_material_filament', ['SSS', 'SCS', 'SSS'], { S: 'minecraft:string', C: 'minecraft:coal_block' }, FILAMENT, 16);
shaped('generator', ['IRI', 'RNR', 'IRI'], { I: 'minecraft:iron_block', R: 'minecraft:redstone_block', N: 'minecraft:nether_star' }, GENERATOR);
shaped('battery', ['ICI', 'CRC', 'ICI'], { I: 'minecraft:iron_ingot', C: 'minecraft:copper_block', R: 'minecraft:redstone_block' }, BATTERY);
shaped('solar_panel', ['GGG', 'LDL', 'III'], { G: 'minecraft:glass', L: 'minecraft:lapis_lazuli', D: 'minecraft:daylight_detector', I: 'minecraft:iron_ingot' }, SOLAR);
shaped('power_cable', ['CCC', 'RRR', 'CCC'], { C: 'minecraft:copper_ingot', R: 'minecraft:redstone' }, CABLE, 16);
shaped('auto_smelter', ['III', 'IFI', 'IRI'], { I: 'minecraft:iron_ingot', F: 'minecraft:blast_furnace', R: 'minecraft:redstone_block' }, SMELTER);
shaped('quarry', ['IHI', 'IPI', 'IRI'], { I: 'minecraft:iron_block', H: 'minecraft:hopper', P: 'minecraft:diamond_pickaxe', R: 'minecraft:redstone_block' }, QUARRY);
shaped('mob_collector', ['ISI', 'HRH', 'III'], { I: 'minecraft:iron_ingot', S: 'minecraft:diamond_sword', H: 'minecraft:hopper', R: 'minecraft:redstone_block' }, COLLECTOR);
// (Desk and chair from any planks: a tag in the recipe.)
const tagged = (n, pattern, key, result) => { recipes.push(n); json(join(BP, 'recipes', `${n}.json`), { format_version: '1.20.10', 'minecraft:recipe_shaped': { description: { identifier: `${NS}:${n}` }, tags: ['crafting_table'], pattern, key, result: { item: result } } }); };
tagged('desk', ['PPP', 'S S', 'S S'], { P: { tag: 'minecraft:planks' }, S: { item: 'minecraft:stick' } }, DESK);
tagged('chair', ['P  ', 'PPP', 'S S'], { P: { tag: 'minecraft:planks' }, S: { item: 'minecraft:stick' } }, CHAIR);
shaped('computer', ['IGI', 'IRI', 'CQC'], { I: 'minecraft:iron_ingot', G: 'minecraft:glass_pane', R: 'minecraft:redstone_block', C: 'minecraft:copper_ingot', Q: 'minecraft:quartz' }, COMPUTER);
shaped('item_pipe', ['IGI'], { I: 'minecraft:iron_ingot', G: 'minecraft:glass' }, PIPE, 4);
shaped('it_chest', ['RIR', 'ICI', 'RIR'], { R: 'minecraft:redstone', I: 'minecraft:iron_ingot', C: 'minecraft:chest' }, IT_CHEST);
shaped('modem', ['L L', 'IRI', 'ICI'], { L: 'minecraft:lightning_rod', I: 'minecraft:iron_ingot', R: 'minecraft:redstone_block', C: 'minecraft:comparator' }, MODEM);
shaped('windmill', ['WSW', ' S ', ' I '], { W: 'minecraft:white_wool', S: 'minecraft:stick', I: 'minecraft:iron_block' }, WINDMILL);
shaped('phone', ['CGC', 'CRC', 'CQC'], { C: 'minecraft:copper_ingot', G: 'minecraft:glass_pane', R: 'minecraft:redstone', Q: 'minecraft:quartz' }, PHONE);
shaped('3d_printer', ['IGI', 'IDI', 'IRI'], { I: 'minecraft:iron_ingot', G: 'minecraft:glass', D: 'minecraft:dispenser', R: 'minecraft:redstone' }, PRINTER);
mkdirSync(join(RP, 'texts'), { recursive: true });
writeFileSync(join(RP, 'texts', 'languages.json'), '["en_US"]\n');
writeFileSync(join(RP, 'texts', 'en_US.lang'), [`pack.name=Machines`, `tile.${PRINTER}.name=3D Printer`, `tile.${GENERATOR}.name=Generator`, `tile.${BATTERY}.name=Battery`, `tile.${SOLAR}.name=Solar Panel`, `tile.${CABLE}.name=Power Cable`, `tile.${SMELTER}.name=Auto-Smelter`, `tile.${QUARRY}.name=Quarry`, `tile.${COLLECTOR}.name=Mob Farm Collector`, `tile.${DESK}.name=Desk`, `tile.${CHAIR}.name=Chair`, `tile.${COMPUTER}.name=Computer`, `tile.${PIPE}.name=Item Pipe`, `tile.${IT_CHEST}.name=IT Chest`, `tile.${MODEM}.name=Modem`, `tile.${WINDMILL}.name=Windmill`, `entity.${IT_STORE}.name=IT Chest`, `entity.${IT_STORE_DOUBLE}.name=IT Chest`, `entity.${SEAT}.name=Seat`, `entity.${HOLDER}.name=Printer Memory`].join('\n') + '\n');
// The pack icon: the printer's front, four times the size.
for (const dir of [BP, RP]) {
  const big = ART.canvas(64);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) big.set(x, y, printerFront.get(x >> 2, y >> 2));
  writeFileSync(join(dir, 'pack_icon.png'), png(big));
}
// The menus: the shared Command Center style (tiles and cards; scripts/cc-form-ui.mjs), the same in every pack.
writeFormUI(RP);
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const files = [...walk(BP), ...walk(RP)].map((p) => relative(ROOT, p)).sort();
json(join(ROOT, 'files.json'), { name: 'Machines', file: 'Machines.mcaddon', version: VERSION.join('.'), minGame: MIN_ENGINE.join('.'), items: [FILAMENT, PHONE], names: { [FILAMENT]: 'Raw Material Filament', [PHONE]: 'Phone' }, blocks: [PRINTER, GENERATOR, BATTERY, SOLAR, CABLE, SMELTER, QUARRY, COLLECTOR, DESK, CHAIR, COMPUTER, PIPE, IT_CHEST, MODEM, WINDMILL], recipes, files });
console.log(`machines: 1 item, 11 blocks, ${recipes.length} recipes, ${files.length} files`);
