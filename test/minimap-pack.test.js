// The Minimap add-on: a map in the corner (drawn with the pack's own glyphs, through the subtitle line its HUD shows as
// the map), explored chunks for the full map, places of your own and from the other packs, navigation.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { register } from 'node:module';
import { pathToFileURL } from 'node:url';
import { G, SIZE, KINDS, groundColour, kindOf } from '../web/apps/minecraft/addons/minimap/BP/scripts/data.js';
import { arrowFor, guideArrow, yawTo, distance, compass, otherSide, drawRows, regionOf, marksFor } from '../web/apps/minecraft/addons/minimap/BP/scripts/logic.js';

const ROOT = resolve(import.meta.dirname, '../web/apps/minecraft/addons/minimap');
const read = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));

test('the pack: a font page of map glyphs, a HUD that shows the subtitle line as the map when it carries the marker (and hides it as a subtitle), stable modules, its own ids', () => {
  const bp = read('BP/manifest.json'); assert.match(bp.header.name, /^Minimap v1\.0\.0$/); assert.deepEqual(bp.dependencies.filter((d) => d.module_name && d.version.includes('beta')), []);
  for (const f of read('files.json').files) assert.ok(existsSync(join(ROOT, f)), f);
  assert.ok(existsSync(join(ROOT, 'RP/font/glyph_E1.png')));
  const hud = read('RP/ui/hud_screen.json'); assert.equal(hud.namespace, 'hud'); assert.match(JSON.stringify(hud.cc_minimap.bindings), /#hud_subtitle_text_string/);
  assert.equal(hud.root_panel.modifications[0].value[0]['cc_minimap@hud.cc_minimap'] !== undefined, true);
  const sub = hud.hud_title_text.modifications[0]; assert.equal(sub.control_name, 'subtitle_frame'); assert.match(JSON.stringify(sub.value.subtitle_frame.bindings), /not \(\('%\.8s' \* #hud_subtitle_text_string\) = '§m§a§p§r'\)/);
  const A = resolve(import.meta.dirname, '../web/apps/minecraft/addons'); const uuids = (a) => ['BP', 'RP'].flatMap((k) => { const m = JSON.parse(readFileSync(join(A, a, k, 'manifest.json'), 'utf8')); return [m.header.uuid, ...m.modules.map((x) => x.uuid)]; });
  const all = ['ore-finder', 'enderite', 'vanilla-plus', 'structures', 'machines', 'tycoon', 'minimap'].flatMap(uuids); assert.equal(new Set(all).size, all.length);
});

test('the reckoning: ground colours, the eight arrows (and the guide arrow relative to facing), distance and compass, Nether coordinates, map rows with marks, regions of chunks', () => {
  assert.deepEqual(['minecraft:water', 'minecraft:grass_block', 'minecraft:oak_leaves', 'minecraft:sand', 'minecraft:stone', 'minecraft:snow', 'minecraft:netherrack'].map(groundColour), ['9', 'a', '2', 'e', '7', 'f', '4']);
  assert.deepEqual([arrowFor(180), arrowFor(-90), arrowFor(0), arrowFor(90)], [G.arrows[0], G.arrows[2], G.arrows[4], G.arrows[6]], 'north up, east right, south down, west left');
  assert.equal(guideArrow(180, { x: 0, z: 0 }, { x: 0, z: -50 }), G.arrows[0], 'facing north, a place to the north: straight ahead');
  assert.equal(guideArrow(180, { x: 0, z: 0 }, { x: 50, z: 0 }), G.arrows[2], 'one to the east: to the right'); assert.equal(guideArrow(-90, { x: 0, z: 0 }, { x: 0, z: -50 }), G.arrows[6], 'facing east, north is to the left');
  assert.equal(Math.round(yawTo({ x: 0, z: 0 }, { x: 0, z: 10 })) + 0, 0); assert.deepEqual([distance({ x: 0, z: 0 }, { x: 30, z: 40 }), compass({ x: 0, z: 0 }, { x: 10, z: 10 })], [50, 'south-east']);
  assert.deepEqual(otherSide({ x: 800, y: 64, z: -80 }, true), { x: 100, y: 64, z: -10 });
  const rows = drawRows((dx) => (dx < 0 ? 'a' : '9'), [{ dx: 1, dz: 0, glyph: G.skull, colour: 'c' }], { glyph: G.arrows[0], colour: 'f' }, 5);
  assert.equal(rows.length, 5); assert.equal(rows[2], `§a${G.cell}${G.cell}§f${G.arrows[0]}§c${G.skull}§9${G.cell}`); assert.equal(rows[0], `§a${G.cell}${G.cell}§9${G.cell}${G.cell}${G.cell}`, 'a colour code only when it changes');
  assert.deepEqual(regionOf(33, -1), { key: '1,-1', i: 31 * 32 + 1 });
  assert.deepEqual(marksFor([{ name: 'Lair', type: 'lair', x: 10, z: -4 }, { name: 'Far', type: 'home', x: 500, z: 0 }], { x: 0, z: 0 }, 2), [{ dx: 5, dz: -2, glyph: G.skull, colour: 'c', name: 'Lair' }]);
  assert.ok(KINDS.length >= 20); assert.equal(kindOf('nonsense')[0], 'other');
});

// ---------- in a stand-in for Minecraft ----------
const fakeUrl = pathToFileURL(resolve(import.meta.dirname, 'helpers/fake-minecraft.js')).href;
register(`data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, n) { if (s.startsWith('@minecraft/')) return { url: ${JSON.stringify(fakeUrl)}, shortCircuit: true }; return n(s, c); }`)}`);
const mc = await import(fakeUrl);
const M = await import(pathToFileURL(join(ROOT, 'BP/scripts/main.js')).href);
const { world, system, Dimension, Player, ItemStack, forms } = mc;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test('in play: the map in the corner every second (ground colours round you, your arrow in the middle, coordinates); explored chunks kept; places from another pack shown; navigation with a guide arrow, ending on arrival; hidden from settings', async () => {
  world.players.length = 0; world.props.clear(); const dim = new Dimension('minecraft:overworld', 'minecraft:air'); world.dims.set(dim.id, dim);
  for (let x = -20; x <= 20; x++) for (let z = -20; z <= 20; z++) dim.setBlock(x, 63, z, x > 6 ? 'minecraft:water' : 'minecraft:grass_block');
  const p = new Player(dim, { x: 0.5, y: 64, z: 0.5 }); p.view = { x: 0, y: 0, z: -1 };
  system.tick(20); assert.ok(p.subtitle.startsWith(`${M.MARK}S`), 'the map, small');
  const rows = p.subtitle.slice(M.MARK.length + 1).split('\n'); assert.equal(rows.filter((r) => r.includes(G.cell) || r.includes(G.arrows[0])).length, SIZE);
  assert.ok(rows[8].includes(`§f${G.arrows[0]}`), 'your arrow, pointing north'); assert.ok(rows[0].includes('§a') && rows[0].includes('§9'), 'grass to the west, water to the east'); assert.match(rows.at(-1), /§f0 64 0/);
  system.tick(20); assert.deepEqual([M.chunkColour(dim.id, -1, 0), M.chunkColour(dim.id, 0, 0)], ['a', '9'], 'chunks round you explored (sampled at their centres)');
  // Another pack tells of a lair: shown on the map and in places.
  system.sendScriptEvent('cc:place', JSON.stringify({ id: 'lair:test', type: 'lair', name: 'Castle Doom', x: 10, y: 64, z: -6, dim: dim.id, source: 'Superheroes' })); system.tick(2);
  assert.ok(M.placesFor(p).some((v) => v.name === 'Castle Doom')); system.tick(20); assert.ok(p.subtitle.includes(`§c${G.skull}`), 'the lair on the map');
  // Someone else's gravestone isn't shown to you.
  system.sendScriptEvent('cc:place', JSON.stringify({ id: 'grave:x', type: 'grave', name: 'Steve\'s gravestone', x: 2, y: 64, z: 2, dim: dim.id, owner: 'Steve' })); system.tick(2);
  assert.ok(!M.placesFor(p).some((v) => v.type === 'grave'));
  // Navigate to the lair: the guide arrow (it's ahead and to the right) and the distance; arriving ends it.
  M.startNav(p, M.placesFor(p).find((v) => v.name === 'Castle Doom')); system.tick(20); assert.match(p.subtitle, new RegExp(`§e${G.arrows[1]} Castle Doom 12m`));
  p.location = { x: 10, y: 64, z: -5 }; system.tick(20); assert.equal(M.navTarget(p), null); assert.match(p.bar.at(-1), /arrived: Castle Doom/);
  // Removed by its pack: gone.
  system.sendScriptEvent('cc:place_remove', JSON.stringify({ id: 'lair:test' })); system.tick(2); assert.ok(!M.placesFor(p).some((v) => v.name === 'Castle Doom'));
  // Save a place through the menu; settings hide the map.
  const save = M.savePlaceMenu(p); await wait(5); forms.at(-1).answer = ['Home sweet home', 0, false]; await save;
  assert.ok(M.placesFor(p).some((v) => v.name === 'Home sweet home' && v.type === 'home' && v.owner === p.name));
  const set = M.settingsMenu(p); await wait(5); forms.at(-1).answer = [false, 1, true, true, false]; await set; system.tick(20); assert.equal(p.subtitle, '', 'hidden');
  // A compass used: the menu; /minimap on brings the map back.
  world.afterEvents.itemUse.fire({ source: p, itemStack: new ItemStack('minecraft:compass') }); await wait(5); assert.equal(forms.at(-1).t, 'Minimap'); forms.at(-1).answer = null; await wait(30);
  system.commands['minimap:minimap'].cb({ sourceEntity: p }, 'on'); system.tick(1); system.tick(20); assert.ok(p.subtitle.startsWith(M.MARK));
  // A death: kept as a place.
  world.afterEvents.entityDie.fire({ deadEntity: p }); assert.ok(M.placesFor(p).some((v) => v.type === 'death'));
});
