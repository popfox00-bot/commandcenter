// Build the Vanilla Plus add-on's files from its data (web/apps/minecraft/addons/vanilla-plus): items, blocks, the
// backpack entity, recipes, manifests, language file, art (drawn with scripts/enderite-art.mjs), and files.json (what
// the Minecraft app zips into a .mcaddon). Run: node scripts/build-vanilla-plus.mjs
import { writeFileSync, mkdirSync, readdirSync, statSync, rmSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';
import { deflateSync, crc32 } from 'node:zlib';
import * as ART from './enderite-art.mjs';
import { NS, id, BIG_TOOLS, WAND, MAGNET, LENS, REPELLENT, HOOK, CHARGE, PLANTER, SPRINKLER, GOLDEN_SPRINKLER, TRASH, POUCH, XP_BANK, CHUNK_LOADER, GRAVE, SPAWNER_PICKAXE, CAPTURED_SPAWNER, SICKLE, SPIDER_KING, BACKPACK, LARGE_BACKPACK, BACKPACK_ENTITY, NET, WAYSTONE, ELEVATOR, FEEDER } from '../web/apps/minecraft/addons/vanilla-plus/BP/scripts/data.js';

const ROOT = new URL('../web/apps/minecraft/addons/vanilla-plus/', import.meta.url).pathname;
const BP = join(ROOT, 'BP'); const RP = join(ROOT, 'RP');
for (const d of ['items', 'recipes', 'blocks', 'entities', 'loot_tables']) rmSync(join(BP, d), { recursive: true, force: true });
for (const d of ['textures', 'entity', 'models', 'texts', 'ui']) rmSync(join(RP, d), { recursive: true, force: true });
// (Raise VERSION with every change, or Minecraft may keep the copy it has.)
const VERSION = [1, 7, 2]; const MIN_ENGINE = [1, 26, 50];
// What changed in each version: shown in the pack's details in Minecraft, so a copy can be told from another.
const HISTORY = [['1.7.2', '/instructions (and /tycoon, /minimap) work in worlds without cheats'], ['1.7.1', 'tells the Minimap pack (if it\'s there) its places'], ['1.7.0', 'backpacks and the ender pouch shown as a grid of item tiles, four across, instead of a long list'], ['1.6.0', 'gravestones: your things and all your experience kept where you fell (in place of the death chest); a guide book for the pack, and /instructions VanillaPlus'], ['1.5.1', 'vanilla-style item art: outlines in each item\'s own colour, top-left light, vanilla shapes'], ['1.5.0', 'the magnet ring switches on and off; the ring and lens work only while you carry them; item icons in backpacks and the ender pouch; the experience bank closes after a choice; plain spawners from the Creative inventory; 10-second borders for the chunk loader and repellent lantern; the feeder reaches 5 blocks'], ['1.4.0', 'the repellent lantern, grappling hook, mining charges, seed planter, sprinklers, trash can and ender pouch'], ['1.3.0', 'quick stack, the experience bank (fills bottles), the chunk loader, the crop sickle, the Spider King (summoned by a rune) and his spawner pickaxe'], ['1.2.0', 'full-bright: the Full-Bright Lens switches it on and off'], ['1.1.0', 'backpacks open from your hand (a menu), contents kept whole; a Large Backpack (54)'], ['1.0.0', 'first release: vein miner, replanting, tool swap, building wand, hammers and excavators, magnet ring, death chest, backpack, waystones, elevators, coordinates, armor stand swap, animal feeder, mob net']];
const V = `v${VERSION.join('.')}`;
const historyText = `${V} (Command Center). Changes: ${HISTORY.map(([v, what]) => `${v}: ${what}`).join('; ')}.`;
// (Fixed, so an update replaces the pack rather than adding a second one.)
const UUID = {
  bp: '9b2e4c71-6d3a-4f8e-a1c5-3e7d9b0f2a61', bpData: '1c8f3a5e-7b2d-4e9a-b6c4-5d0e8f1a3b72', bpScript: '4e6a9c2f-8d1b-4a7e-9c3f-6b2d0e5a8c83',
  rp: '7d3f1b8e-2c6a-4b9d-8e5f-0a4c7e2d9b94', rpRes: 'a5c2e8f1-3d7b-4c6a-9f2e-8b1d4a7c0e15',
};
const json = (p, o) => { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, `${JSON.stringify(o, null, 2)}\n`); };
const short = (full) => full.split(':')[1];

json(join(BP, 'manifest.json'), {
  format_version: 2,
  header: { name: `Vanilla Plus ${V}`, description: `Everyday improvements: vein miner, replanting, tool swap, building wand, hammers, magnet ring, death chest, backpacks, waystones, elevators and more. ${historyText}`, uuid: UUID.bp, version: VERSION, min_engine_version: MIN_ENGINE },
  modules: [{ type: 'data', uuid: UUID.bpData, version: VERSION }, { type: 'script', language: 'javascript', uuid: UUID.bpScript, entry: 'scripts/main.js', version: VERSION }],
  dependencies: [{ uuid: UUID.rp, version: VERSION }, { module_name: '@minecraft/server', version: '2.10.0' }, { module_name: '@minecraft/server-ui', version: '2.0.0' }],
  metadata: { authors: ['Command Center'] },
});
json(join(RP, 'manifest.json'), {
  format_version: 2,
  header: { name: `Vanilla Plus ${V}`, description: `Art for the Vanilla Plus behavior pack. ${historyText}`, uuid: UUID.rp, version: VERSION, min_engine_version: MIN_ENGINE },
  modules: [{ type: 'resources', uuid: UUID.rpRes, version: VERSION }],
  dependencies: [{ uuid: UUID.bp, version: VERSION }],
});

// ---------- art ----------
function png(c) {
  const { w, h, px } = c; const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) Buffer.from(px.buffer, px.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const k = Buffer.alloc(4); k.writeUInt32BE(crc32(td) >>> 0); return Buffer.concat([l, td, k]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const write = (rel, c) => { const p = join(RP, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, png(c)); };
const itemTex = {}; const terrainTex = {};
const saveItem = (full, c) => { write(`textures/items/${short(full)}.png`, ART.finish(c)); itemTex[`${NS}_${short(full)}`] = { textures: `textures/items/${short(full)}` }; };
const saveBlock = (name, c) => { write(`textures/blocks/${name}.png`, c); terrainTex[`${NS}_${name}`] = { textures: `textures/blocks/${name}` }; };
const R = ART.ramp;
const MET = {
  iron: { m: R({ h: 210, s: 0.06, l: 0.68 }), a: R({ h: 0, s: 0.6, l: 0.45 }), t: R({ h: 210, s: 0.06, l: 0.4 }) },
  diamond: { m: R({ h: 182, s: 0.62, l: 0.6 }), a: R({ h: 190, s: 0.7, l: 0.75 }), t: R({ h: 190, s: 0.3, l: 0.35 }) },
  netherite: { m: R({ h: 290, s: 0.08, l: 0.3 }), a: R({ h: 30, s: 0.5, l: 0.45 }), t: R({ h: 290, s: 0.08, l: 0.2 }) },
};
const wood = ART.HANDLES.wood;
const SH = {
  wand: [
    '.............aa.', '............aAaa', '...........aaaa.', '..........hhaa..', '.........hhh....', '........hhh.....',
    '.......hhh......', '......hhh.......', '.....hhh........', '....hhh.........', '...hhh..........', '..hhh...........',
    '.hhh............', 'hhh.............', 'hh..............', '................'],
  backpack: [
    '................', '.....tttttt.....', '....t......t....', '...mmmmmmmmmm...', '..mMMmmmmmmmmm..', '..mMmmmmmmmmmm..',
    '..mmmmmaammmmm..', '..mmmmmaammmmm..', '..tttttttttttt..', '..mmmmmmmmmmmm..', '..mmmttttttmmm..', '..mmmtmmmmtmmm..',
    '..mmmtmmmmtmmm..', '..mmmmmmmmmmmm..', '...mmmmmmmmmm...', '................'],
  net: [
    '......tttt......', '....tt....tt....', '...t.s.s.s..t...', '..t.s.s.s.s..t..', '..ts.s.s.s.s.t..', '..t.s.s.s.s..t..',
    '...ts.s.s.s.t...', '....tt.s.stt....', '......tttt......', '.......hh.......', '......hh........', '.....hh.........',
    '....hh..........', '...hh...........', '..hh............', '................'],
};
for (const t of BIG_TOOLS) {
  const tier = t.id.split('_')[0];
  saveItem(id(t.id), ART.icon(t.kind === 'pickaxe' ? ART.SHAPES.hammer : ART.SHAPES.shovel, { ...MET[tier], h: wood }));
}
saveItem(WAND, ART.icon(SH.wand, { a: MET.diamond.a, h: wood }));
saveItem(MAGNET, ART.icon(ART.SHAPES.ring, { m: R({ h: 0, s: 0.7, l: 0.45 }), a: R({ h: 215, s: 0.1, l: 0.75 }) }));
saveItem(BACKPACK, ART.icon(SH.backpack, { m: R({ h: 28, s: 0.5, l: 0.4 }), t: R({ h: 25, s: 0.4, l: 0.25 }), a: R({ h: 44, s: 0.7, l: 0.55 }) }));
saveItem(LARGE_BACKPACK, ART.icon(SH.backpack, { m: R({ h: 150, s: 0.35, l: 0.32 }), t: R({ h: 28, s: 0.45, l: 0.28 }), a: R({ h: 44, s: 0.75, l: 0.58 }) }));
saveItem(LENS, ART.icon(ART.SHAPES.amulet, { m: R({ h: 40, s: 0.65, l: 0.5 }), t: R({ h: 35, s: 0.5, l: 0.35 }), a: R({ h: 52, s: 0.95, l: 0.75 }) }));
SH.sickle = [
  '................', '.....mmmmm......', '...mmMMmmmmm....', '..mMm.....mmm...', '..mm.......mmm..', '.mm.........mm..',
  '.m..........hm..', '...........hh...', '..........hhh...', '.........hhh....', '........hhh.....', '.......hhh......',
  '......ahh.......', '.....aaa........', '......a.........', '................'];
SH.cage = [
  '................', '..tttttttttttt..', '..tmmtmmtmmtmt..', '..tm.t..t..tmt..', '..tt.t..t..ttt..', '..tm.t.aa.ttmt..',
  '..tm.taaaatmmt..', '..tt.taaaattt...', '..tm.t.aa.tmmt..', '..tm.t..t..tmt..', '..tt.t..t..ttt..', '..tmmtmmtmmtmt..',
  '..tttttttttttt..', '................', '................', '................'];
saveItem(SICKLE, ART.icon(SH.sickle, { ...MET.iron, h: wood }));
saveItem(SPAWNER_PICKAXE, ART.icon(ART.SHAPES.pickaxe, { m: R({ h: 270, s: 0.45, l: 0.45 }), a: R({ h: 0, s: 0.8, l: 0.45 }), t: R({ h: 270, s: 0.3, l: 0.25 }), h: ART.HANDLES.string }));
saveItem(CAPTURED_SPAWNER, ART.icon(SH.cage, { t: R({ h: 215, s: 0.12, l: 0.3 }), m: R({ h: 215, s: 0.1, l: 0.18, spread: 0.5 }), a: R({ h: 18, s: 0.95, l: 0.55 }) }));
SH.hook = [
  '..........mmm...', '.........m...m..', '.........m....m.', '..........m..m..', '...........mm...', '..........ss....',
  '.........s......', '........s.......', '.......ss.......', '......s.........', '.....s..........', '....ss..........',
  '...hhh..........', '..hhhh..........', '..hhh...........', '................'];
SH.charge = [
  '................', '......s.........', '.......s........', '......ss........', '.....mmmmm......', '....mmmmmmm.....',
  '....mMmmmmm.....', '....mMtttmm.....', '....mmtttmm.....', '....mmtttmm.....', '....mmmmmmm.....', '....mMmmmmm.....',
  '....mmmmmmm.....', '.....mmmmm......', '................', '................'];
SH.seedbag = [
  '................', '......tttt......', '.......tt.......', '......mmmm......', '.....mmmmmm.....', '....mMmmmmmm....',
  '...mMmmaammmm...', '...mmmaaaammm...', '...mmmmaammmm...', '...mmmmmmmmmm...', '...mmmmmmmmmm...', '....mmmmmmmm....',
  '.....mmmmmm.....', '................', '................', '................'];
SH.pouch = [
  '................', '.....tttttt.....', '......tttt......', '.....mmmmmm.....', '....mMmmmmmm....', '...mMmmmmmmmm...',
  '...mmmmaammmm...', '...mmmaaaammm...', '...mmmmaammmm...', '...mmmmmmmmmm...', '...mmmmmmmmmm...', '....mmmmmmmm....',
  '.....mmmmmm.....', '................', '................', '................'];
saveItem(HOOK, ART.icon(SH.hook, { m: MET.iron.m, s: ART.HANDLES.string, h: wood }));
saveItem(CHARGE, ART.icon(SH.charge, { m: R({ h: 2, s: 0.72, l: 0.45 }), t: R({ h: 40, s: 0.3, l: 0.8, spread: 0.5 }), s: ART.HANDLES.string }));
saveItem(PLANTER, ART.icon(SH.seedbag, { m: R({ h: 38, s: 0.35, l: 0.55 }), t: R({ h: 30, s: 0.4, l: 0.3 }), a: R({ h: 95, s: 0.6, l: 0.45 }) }));
saveItem(POUCH, ART.icon(SH.pouch, { m: R({ h: 265, s: 0.35, l: 0.2, spread: 0.8 }), t: R({ h: 44, s: 0.7, l: 0.5 }), a: R({ h: 160, s: 0.7, l: 0.5 }) }));
saveItem(NET, ART.icon(SH.net, { t: R({ h: 30, s: 0.25, l: 0.55 }), s: ART.HANDLES.string, h: wood }));

// Blocks: a waystone (stone bricks carved with a glowing glyph), an elevator (wool, arrows up and down), a feeder (a
// wooden trough of hay).
const hashN = (x, y, k) => { let n = (x * 374761393 + y * 668265263 + k * 2147483647) | 0; n = (n ^ (n >>> 13)) * 1274126177; return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
function blockArt(paint) { const c = ART.canvas(16); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) c.set(x, y, paint(x, y)); return c; }
const stone = R({ h: 220, s: 0.04, l: 0.48 }); const glyph = R({ h: 270, s: 0.8, l: 0.62 });
saveBlock('waystone_side', blockArt((x, y) => {
  const mortar = y % 8 === 0 || (x + (y < 8 ? 0 : 8)) % 16 === 0; if (mortar) return stone[1];
  const g = (x >= 6 && x <= 9 && y >= 3 && y <= 12) && ((x === 7 || x === 8) || y === 5 || y === 10);
  return g ? glyph[(y % 3) + 3] : stone[Math.round(2.6 + hashN(x, y, 1) * 1.4)];
}));
saveBlock('waystone_top', blockArt((x, y) => (x === 0 || y === 0 || x === 15 || y === 15 ? stone[1] : (Math.abs(x - 7.5) + Math.abs(y - 7.5) < 3 ? glyph[4] : stone[Math.round(3 + hashN(x, y, 2))]))));
const wool = R({ h: 40, s: 0.05, l: 0.82, spread: 0.6 }); const arrow = R({ h: 200, s: 0.6, l: 0.5 });
saveBlock('elevator', blockArt((x, y) => {
  const up = y <= 6 && Math.abs(x - 7.5) <= y - 0.5 && y >= 2; const down = y >= 9 && Math.abs(x - 7.5) <= 13.5 - y;
  if (up || down) return arrow[3 + (x < 8 ? 1 : 0)];
  return x === 0 || y === 0 || x === 15 || y === 15 ? wool[2] : wool[Math.round(3 + hashN(x, y, 3) * 1.5)];
}));
const plank = R({ h: 32, s: 0.42, l: 0.42 }); const hay = R({ h: 48, s: 0.7, l: 0.55 });
saveBlock('feeder_side', blockArt((x, y) => (y < 3 ? hay[Math.round(3 + hashN(x, y, 4) * 2)] : y % 4 === 3 ? plank[1] : x === 0 || x === 15 ? plank[2] : plank[Math.round(3 + hashN(x, y, 5))])));
saveBlock('feeder_top', blockArt((x, y) => (x <= 1 || y <= 1 || x >= 14 || y >= 14 ? plank[x <= 1 || y <= 1 ? 4 : 2] : hay[Math.round(2.5 + hashN(x, y, 6) * 2.5)])));
// The experience bank: gold-trimmed with an experience orb; the chunk loader: obsidian with an ender eye.
const gold = R({ h: 44, s: 0.75, l: 0.52 }); const emer = R({ h: 105, s: 0.75, l: 0.5 });
saveBlock('xp_bank_side', blockArt((x, y) => {
  if (x <= 1 || x >= 14 || y <= 1 || y >= 14) return gold[x <= 1 || y <= 1 ? 4 : 2];
  const d = Math.hypot(x - 7.5, y - 7.5); if (d < 3.6) return emer[d < 1.6 ? 5 : d < 2.6 ? 4 : 3];
  return R({ h: 140, s: 0.2, l: 0.2 })[Math.round(2 + hashN(x, y, 8))];
}));
saveBlock('xp_bank_top', blockArt((x, y) => (x <= 1 || y <= 1 || x >= 14 || y >= 14 ? gold[3] : (x + y) % 4 === 0 ? emer[4] : gold[2])));
const obs = R({ h: 270, s: 0.35, l: 0.12, spread: 0.6 }); const eye = R({ h: 150, s: 0.6, l: 0.5 });
saveBlock('chunk_loader', blockArt((x, y) => {
  const d = Math.hypot(x - 7.5, y - 7.5); if (d < 2.2) return eye[d < 1 ? 1 : 4];
  if (d < 3.4) return eye[2];
  return obs[Math.round(2 + hashN(x, y, 9) * 2)];
}));
// The repellent lantern (an iron frame round a violet flame), sprinklers (copper, gold), the trash can.
const iron = R({ h: 210, s: 0.06, l: 0.5 }); const violet = R({ h: 275, s: 0.8, l: 0.6 });
saveBlock('repellent', blockArt((x, y) => {
  if (x <= 1 || x >= 14 || y <= 1 || y >= 14 || x === 7 || x === 8) return iron[x <= 1 || y <= 1 ? 4 : 2];
  const d = Math.hypot(x - 7.5, y - 8); return d < 4 ? violet[d < 1.8 ? 5 : d < 3 ? 4 : 3] : R({ h: 275, s: 0.3, l: 0.15 })[2];
}));
const copper = R({ h: 22, s: 0.6, l: 0.48 }); const water = R({ h: 205, s: 0.7, l: 0.55 });
const sprinkler = (metal) => blockArt((x, y) => {
  if (x <= 1 || x >= 14 || y <= 1 || y >= 14) return metal[x <= 1 || y <= 1 ? 4 : 2];
  if ((x === 4 || x === 11) && (y === 4 || y === 11)) return water[4];
  const d = Math.hypot(x - 7.5, y - 7.5); return d < 2.5 ? water[d < 1.2 ? 5 : 3] : metal[Math.round(2.5 + hashN(x, y, 10))];
});
saveBlock('sprinkler', sprinkler(copper)); saveBlock('golden_sprinkler', sprinkler(gold));
// The gravestone: weathered stone with a carved cross.
saveBlock('gravestone', blockArt((x, y) => { const cross = (x >= 7 && x <= 8 && y >= 3 && y <= 11) || (y >= 5 && y <= 6 && x >= 5 && x <= 10); if (cross) return stone[1]; return stone[Math.round(2.4 + hashN(x, y, 21) * 1.6)]; }));
saveBlock('trash_side', blockArt((x, y) => (x % 4 === 1 ? iron[1] : y <= 1 ? iron[4] : iron[Math.round(2.6 + hashN(x, y, 11))])));
saveBlock('trash_top', blockArt((x, y) => { const d = Math.hypot(x - 7.5, y - 7.5); return d > 6 ? iron[3] : d > 5 ? iron[1] : R({ h: 0, s: 0, l: 0.08, spread: 0.3 })[2]; }));
// The backpack as set down: leather, a flap and buckle (its own small model).
{ const L = R({ h: 28, s: 0.5, l: 0.4 }); const T = R({ h: 25, s: 0.4, l: 0.25 }); const G = R({ h: 44, s: 0.7, l: 0.55 });
  const c = ART.canvas(32, 32);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) c.set(x, y, (x + y) % 7 === 0 ? L[2] : L[3 + Math.round(hashN(x, y, 7))]);
  for (let x = 0; x < 32; x++) { c.set(x, 6, T[2]); c.set(x, 7, T[3]); }
  for (const [x, y] of [[8, 12], [9, 12], [8, 13], [9, 13]]) c.set(x, y, G[4]);
  write('textures/entity/backpack.png', c); }

// ---------- blocks ----------
const blocks = [];
const block = (full, name, faces, extra = {}) => {
  blocks.push([full, name]);
  json(join(BP, 'blocks', `${short(full)}.json`), { format_version: '1.26.50', 'minecraft:block': {
    description: { identifier: full, menu_category: { category: 'construction' } },
    components: {
      'minecraft:tags': [extra.tag ?? 'minecraft:is_pickaxe_item_destructible'],
      'minecraft:destructible_by_mining': { seconds_to_destroy: extra.seconds ?? 2 },
      'minecraft:destructible_by_explosion': { explosion_resistance: extra.resist ?? 6 },
      'minecraft:geometry': 'minecraft:geometry.full_block',
      'minecraft:material_instances': Object.fromEntries(Object.entries(faces).map(([k, v]) => [k, { texture: `${NS}_${v}`, render_method: 'opaque' }])),
      'minecraft:map_color': extra.map ?? '#888888',
      ...(extra.light ? { 'minecraft:light_emission': extra.light } : {}),
    },
  } });
};
block(WAYSTONE, 'Waystone', { '*': 'waystone_side', up: 'waystone_top', down: 'waystone_top' }, { seconds: 3, resist: 1200, light: 6, map: '#6e6a7a' });
block(ELEVATOR, 'Elevator', { '*': 'elevator' }, { seconds: 0.8, tag: 'minecraft:is_shears_item_destructible', map: '#dcdcdc' });
block(XP_BANK, 'Experience Bank', { '*': 'xp_bank_side', up: 'xp_bank_top', down: 'xp_bank_top' }, { seconds: 3, resist: 1200, light: 5, map: '#3a8a3a' });
block(CHUNK_LOADER, 'Chunk Loader', { '*': 'chunk_loader' }, { seconds: 8, resist: 1200, light: 7, map: '#1e1030' });
block(REPELLENT, 'Repellent Lantern', { '*': 'repellent' }, { seconds: 1.5, resist: 6, light: 13, map: '#7a3ab0' });
block(SPRINKLER, 'Sprinkler', { '*': 'sprinkler' }, { seconds: 2, resist: 6, map: '#b46a3c' });
block(GOLDEN_SPRINKLER, 'Golden Sprinkler', { '*': 'golden_sprinkler' }, { seconds: 2, resist: 6, map: '#d8b040' });
block(TRASH, 'Trash Can', { '*': 'trash_side', up: 'trash_top', down: 'trash_top' }, { seconds: 2, resist: 6, map: '#7a7f86' });
block(FEEDER, 'Animal Feeder', { '*': 'feeder_side', up: 'feeder_top', down: 'feeder_side' }, { seconds: 1.5, tag: 'minecraft:is_axe_item_destructible', map: '#a07a40' });
// The grid menus: menus whose title starts with the grid marker (the backpacks, the ender pouch) draw their buttons
// as rounded tiles, four across: the item's icon and its name and count. Every other menu is left as the game draws it.
{
  const GRID = '§g§r§g§r';
  const hasMarker = `(not ((#title_text - '${GRID}') = #title_text))`;
  const tileFace = (tex) => ({ type: 'panel', size: ['100%', '100%'], controls: [
    { bg: { type: 'image', texture: tex, nineslice_size: 4, size: ['100%', '100%'], layer: 1 } },
    { icon: { type: 'image', size: [24, 24], offset: [0, 6], anchor_from: 'top_middle', anchor_to: 'top_middle', layer: 3, bindings: [
      { binding_name: '#form_button_texture', binding_name_override: '#texture', binding_type: 'collection', binding_collection_name: 'form_buttons' },
      { binding_name: '#form_button_texture_file_system', binding_name_override: '#texture_file_system', binding_type: 'collection', binding_collection_name: 'form_buttons' },
      { binding_type: 'view', source_property_name: "(not ((#texture = '') or (#texture = 'loading')))", target_property_name: '#visible' } ] } },
    { label: { type: 'label', size: ['100% - 4px', 'default'], anchor_from: 'bottom_middle', anchor_to: 'bottom_middle', offset: [0, -3], text_alignment: 'center', font_scale_factor: 0.72, layer: 3, color: [1, 1, 1], text: '#form_button_text',
      bindings: [{ binding_name: '#form_button_text', binding_type: 'collection', binding_collection_name: 'form_buttons' }] } },
  ] });
  json(join(RP, 'ui', 'server_form.json'), {
    namespace: 'server_form',
    long_form_scrolling_content: { modifications: [{ array_name: 'controls', operation: 'insert_back', value: [{ 'cc_grid@server_form.cc_grid': {} }] }] },
    long_form_dynamic_buttons_panel: { modifications: [{ array_name: 'bindings', operation: 'insert_back', value: [{ binding_name: '#title_text' }, { binding_type: 'view', source_property_name: `((#title_text - '${GRID}') = #title_text)`, target_property_name: '#visible' }] }] },
    cc_grid: { type: 'grid', size: ['100% - 4px', 'default'], offset: [2, 0], anchor_from: 'top_middle', anchor_to: 'top_middle', grid_rescaling_type: 'horizontal', grid_item_template: 'server_form.cc_grid_tile', collection_name: 'form_buttons', maximum_grid_items: 64,
      bindings: [{ binding_name: '#form_button_length', binding_name_override: '#maximum_grid_items' }, { binding_name: '#title_text' }, { binding_type: 'view', source_property_name: hasMarker, target_property_name: '#visible' }] },
    cc_grid_tile: { type: 'panel', size: [54, 60], controls: [{ 'tile@common.button': {
      size: [50, 56], $pressed_button_name: 'button.form_button_click',
      bindings: [{ binding_type: 'collection_details', binding_collection_name: 'form_buttons' }, { binding_name: '#form_button_text', binding_type: 'collection', binding_collection_name: 'form_buttons' }, { binding_type: 'view', source_property_name: "(not (#form_button_text = ''))", target_property_name: '#visible' }],
      controls: [{ default: tileFace('textures/ui/cc_tile') }, { hover: tileFace('textures/ui/cc_tile_hover') }, { pressed: tileFace('textures/ui/cc_tile_pressed') }],
    } }] },
  });
  // The tiles: rounded squares (corners cut two pixels), dark glass with a lighter rim; lighter when hovered.
  const tile = (fill, rim) => { const c = ART.canvas(16); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const cx = Math.min(x, 15 - x); const cy = Math.min(y, 15 - y); if (cx + cy < 2) continue; c.set(x, y, cx === 0 || cy === 0 || cx + cy === 2 ? rim : fill); } return c; };
  write('textures/ui/cc_tile.png', tile([40, 42, 48, 220], [120, 124, 134, 255]));
  write('textures/ui/cc_tile_hover.png', tile([70, 74, 84, 230], [200, 204, 214, 255]));
  write('textures/ui/cc_tile_pressed.png', tile([24, 26, 30, 235], [90, 94, 104, 255]));
}
// The gravestone's shape: a headstone on a low base (one model, a cube each).
json(join(BP, 'blocks', 'gravestone.json'), { format_version: '1.26.50', 'minecraft:block': {
  description: { identifier: GRAVE, menu_category: { category: 'none' } },
  components: { 'minecraft:destructible_by_mining': { seconds_to_destroy: 600 }, 'minecraft:destructible_by_explosion': { explosion_resistance: 36000 },
    'minecraft:geometry': `geometry.${NS}.gravestone`, 'minecraft:material_instances': { '*': { texture: `${NS}_gravestone`, render_method: 'opaque' } },
    'minecraft:collision_box': { origin: [-7, 0, -3], size: [14, 15, 6] }, 'minecraft:selection_box': { origin: [-7, 0, -3], size: [14, 15, 6] }, 'minecraft:light_dampening': 0, 'minecraft:map_color': '#7a7a7a', 'minecraft:loot': 'loot_tables/empty.json' },
} });
blocks.push([GRAVE, 'Gravestone']);
json(join(BP, 'loot_tables', 'empty.json'), { pools: [] });
const gface = (w, h) => Object.fromEntries(['north', 'south', 'east', 'west', 'up', 'down'].map((f) => [f, { uv: [0, 0], uv_size: [w, h] }]));
json(join(RP, 'models', 'blocks', 'gravestone.geo.json'), { format_version: '1.12.0', 'minecraft:geometry': [{ description: { identifier: `geometry.${NS}.gravestone`, texture_width: 16, texture_height: 16 }, bones: [{ name: 'grave', pivot: [0, 0, 0], cubes: [{ origin: [-7, 0, -3], size: [14, 2, 6], uv: gface(14, 6) }, { origin: [-5, 2, -1], size: [10, 11, 2], uv: gface(10, 11) }, { origin: [-4, 13, -1], size: [8, 2, 2], uv: gface(8, 2) }] }] }] });
json(join(RP, 'blocks.json'), { format_version: '1.21.60', [GRAVE]: { sound: 'stone' }, [REPELLENT]: { sound: 'lantern' }, [SPRINKLER]: { sound: 'copper' }, [GOLDEN_SPRINKLER]: { sound: 'metal' }, [TRASH]: { sound: 'metal' }, [XP_BANK]: { sound: 'metal' }, [CHUNK_LOADER]: { sound: 'stone' }, [WAYSTONE]: { sound: 'stone' }, [ELEVATOR]: { sound: 'cloth' }, [FEEDER]: { sound: 'wood' } });

// ---------- the backpack's hidden container (the script loads it while its menu is open, and saves it away) ----------
json(join(BP, 'entities', 'backpack.json'), { format_version: '1.21.60', 'minecraft:entity': {
  description: { identifier: BACKPACK_ENTITY, is_spawnable: false, is_summonable: true, is_experimental: false },
  components: {
    'minecraft:inventory': { inventory_size: 54, container_type: 'container' },
    'minecraft:health': { value: 1000, max: 1000 },
    'minecraft:damage_sensor': { triggers: [{ cause: 'all', deals_damage: 'no' }] },
    'minecraft:collision_box': { width: 0.1, height: 0.1 },
    'minecraft:persistent': {}, 'minecraft:knockback_resistance': { value: 1 },
    'minecraft:pushable': { is_pushable: false, is_pushable_by_piston: false },
    'minecraft:type_family': { family: ['inanimate', 'backpack'] },
  },
} });
json(join(RP, 'entity', 'backpack.entity.json'), { format_version: '1.10.0', 'minecraft:client_entity': { description: {
  identifier: BACKPACK_ENTITY, materials: { default: 'entity_alphatest' }, textures: { default: 'textures/entity/backpack' },
  geometry: { default: `geometry.${NS}.backpack` }, render_controllers: ['controller.render.default'],
} } });
// (Nothing to see: a model with no cubes.)
json(join(RP, 'models', 'entity', 'backpack.geo.json'), { format_version: '1.12.0', 'minecraft:geometry': [{
  description: { identifier: `geometry.${NS}.backpack`, texture_width: 32, texture_height: 32, visible_bounds_width: 1, visible_bounds_height: 1, visible_bounds_offset: [0, 0.5, 0] },
  bones: [{ name: 'none', pivot: [0, 0, 0] }],
}] });

// ---------- the Spider King: a giant spider of a boss (the game's own spider model and animations, its cave
// spider's coat), its health on a boss bar; the script gives him his brood, his webs, his poison and his drops ----------
json(join(BP, 'entities', 'spider_king.json'), { format_version: '1.21.60', 'minecraft:entity': {
  description: { identifier: SPIDER_KING, is_spawnable: false, is_summonable: true, is_experimental: false, runtime_identifier: 'minecraft:spider' },
  components: {
    'minecraft:type_family': { family: ['spider', 'arthropod', 'monster', 'mob', 'boss'] },
    'minecraft:health': { value: 300, max: 300 },
    'minecraft:attack': { damage: 9 },
    'minecraft:scale': { value: 2.6 },
    'minecraft:collision_box': { width: 3.4, height: 2.2 },
    'minecraft:boss': { should_darken_sky: false, hud_range: 55, name: 'Spider King' },
    'minecraft:experience_reward': { on_death: '120' },
    'minecraft:knockback_resistance': { value: 0.8 },
    'minecraft:fire_immune': true,
    'minecraft:persistent': {},
    'minecraft:nameable': {},
    'minecraft:physics': {}, 'minecraft:pushable': { is_pushable: false, is_pushable_by_piston: true },
    'minecraft:movement': { value: 0.33 }, 'minecraft:movement.basic': {}, 'minecraft:jump.static': {},
    'minecraft:navigation.climb': { can_path_over_water: true }, 'minecraft:can_climb': {},
    'minecraft:breathable': { total_supply: 15, suffocate_time: 0 },
    'minecraft:block_movement_slowdown_immunity': { block_name: 'minecraft:web' },
    'minecraft:behavior.float': { priority: 0 },
    'minecraft:behavior.melee_attack': { priority: 2, speed_multiplier: 1.2, track_target: true },
    'minecraft:behavior.hurt_by_target': { priority: 1 },
    'minecraft:behavior.nearest_attackable_target': { priority: 2, must_see: false, within_radius: 32, entity_types: [{ filters: { test: 'is_family', subject: 'other', value: 'player' }, max_dist: 32 }] },
    'minecraft:behavior.random_stroll': { priority: 6, speed_multiplier: 0.8 },
    'minecraft:behavior.look_at_player': { priority: 7, look_distance: 16 },
    'minecraft:behavior.random_look_around': { priority: 7 },
  },
} });
json(join(RP, 'entity', 'spider_king.entity.json'), { format_version: '1.8.0', 'minecraft:client_entity': { description: {
  identifier: SPIDER_KING, materials: { default: 'spider', invisible: 'spider_invisible' }, textures: { default: 'textures/entity/spider/cave_spider' },
  geometry: { default: 'geometry.spider.v1.8' }, scripts: { scale: '2.6' },
  animations: { default_leg_pose: 'animation.spider.default_leg_pose', look_at_target: 'animation.spider.look_at_target', walk: 'animation.spider.walk' },
  animation_controllers: [{ move: 'controller.animation.spider.move' }], render_controllers: ['controller.render.spider'],
} } });

// ---------- items ----------
const items = []; const names = {};
const item = (full, name, components = {}, category = 'equipment') => {
  items.push(full); names[full] = name;
  json(join(BP, 'items', `${short(full)}.json`), { format_version: '1.21.60', 'minecraft:item': { description: { identifier: full, menu_category: { category } }, components: { 'minecraft:icon': `${NS}_${short(full)}`, 'minecraft:display_name': { value: name }, ...components } } });
};
const TIERTAG = { iron: 'minecraft:iron_tier', diamond: 'minecraft:diamond_tier', netherite: 'minecraft:netherite_tier' };
const REPAIR = { iron: 'minecraft:iron_ingot', diamond: 'minecraft:diamond', netherite: 'minecraft:netherite_ingot' };
for (const t of BIG_TOOLS) {
  const tier = t.id.split('_')[0]; const tag = t.kind === 'pickaxe' ? 'minecraft:is_pickaxe_item_destructible' : 'minecraft:is_shovel_item_destructible';
  item(id(t.id), t.name, {
    'minecraft:max_stack_size': 1, 'minecraft:hand_equipped': true,
    'minecraft:durability': { max_durability: t.durability },
    'minecraft:damage': { value: t.damage - 1 },
    'minecraft:enchantable': { slot: t.kind, value: tier === 'iron' ? 14 : tier === 'diamond' ? 10 : 15 },
    'minecraft:digger': { use_efficiency: true, destroy_speeds: [{ block: { tags: `q.any_tag('${tag}')` }, speed: t.speed }] },
    'minecraft:tags': { tags: [t.kind === 'pickaxe' ? 'minecraft:is_pickaxe' : 'minecraft:is_shovel', 'minecraft:is_tool', TIERTAG[tier]] },
    'minecraft:repairable': { repair_items: [{ items: [REPAIR[tier]], repair_amount: Math.round(t.durability / 4) }] },
  });
}
item(WAND, 'Building Wand', { 'minecraft:max_stack_size': 1, 'minecraft:hand_equipped': true, 'minecraft:rarity': 'uncommon' });
item(MAGNET, 'Magnet Ring', { 'minecraft:max_stack_size': 1, 'minecraft:allow_off_hand': true, 'minecraft:rarity': 'uncommon' });
item(BACKPACK, 'Backpack', { 'minecraft:max_stack_size': 1 });
item(LARGE_BACKPACK, 'Large Backpack', { 'minecraft:max_stack_size': 1, 'minecraft:rarity': 'uncommon' });
item(NET, 'Mob Net', { 'minecraft:max_stack_size': 1 });
item(HOOK, 'Grappling Hook', { 'minecraft:max_stack_size': 1, 'minecraft:durability': { max_durability: 120 } });
item(CHARGE, 'Mining Charge', { 'minecraft:max_stack_size': 16 });
item(PLANTER, 'Seed Planter', { 'minecraft:max_stack_size': 1 });
item(POUCH, 'Ender Pouch', { 'minecraft:max_stack_size': 1, 'minecraft:rarity': 'uncommon' });
item(SICKLE, 'Sickle', { 'minecraft:max_stack_size': 1, 'minecraft:hand_equipped': true, 'minecraft:durability': { max_durability: 500 }, 'minecraft:damage': { value: 3 }, 'minecraft:enchantable': { slot: 'hoe', value: 14 }, 'minecraft:repairable': { repair_items: [{ items: ['minecraft:iron_ingot'], repair_amount: 125 }] } });
item(SPAWNER_PICKAXE, 'Spawner Pickaxe', { 'minecraft:max_stack_size': 1, 'minecraft:hand_equipped': true, 'minecraft:rarity': 'epic', 'minecraft:glint': true, 'minecraft:durability': { max_durability: 16 }, 'minecraft:damage': { value: 4 }, 'minecraft:digger': { use_efficiency: false, destroy_speeds: [{ block: 'minecraft:mob_spawner', speed: 30 }, { block: { tags: "q.any_tag('minecraft:is_pickaxe_item_destructible')" }, speed: 6 }] }, 'minecraft:tags': { tags: ['minecraft:is_pickaxe', 'minecraft:is_tool', 'minecraft:diamond_tier'] } });
item(CAPTURED_SPAWNER, 'Captured Spawner', { 'minecraft:max_stack_size': 1, 'minecraft:rarity': 'rare' });
item(LENS, 'Full-Bright Lens', { 'minecraft:max_stack_size': 1, 'minecraft:glint': true, 'minecraft:rarity': 'uncommon' });

// ---------- recipes ----------
const recipes = [];
const shaped = (name, pattern, key, result, count = 1) => { recipes.push(name); json(join(BP, 'recipes', `${name}.json`), { format_version: '1.20.10', 'minecraft:recipe_shaped': { description: { identifier: `${NS}:${name}` }, tags: ['crafting_table'], pattern, key: Object.fromEntries(Object.entries(key).map(([k, v]) => [k, typeof v === 'string' ? { item: v } : v])), result: { item: result, count } } }); };
const shapeless = (name, ingredients, result, count = 1) => { recipes.push(name); json(join(BP, 'recipes', `${name}.json`), { format_version: '1.20.10', 'minecraft:recipe_shapeless': { description: { identifier: `${NS}:${name}` }, tags: ['crafting_table'], ingredients: ingredients.map((i) => ({ item: i })), result: { item: result, count } } }); };
for (const t of BIG_TOOLS) {
  if (t.upgrade) { shapeless(t.id, [id(t.upgrade), 'minecraft:netherite_ingot'], id(t.id)); continue; }
  shaped(t.id, t.kind === 'pickaxe' ? ['BBB', ' S ', ' S '] : ['B', 'S', 'S'], { B: t.material, S: 'minecraft:stick' }, id(t.id));
}
shaped('building_wand', ['  D', ' S ', 'S  '], { D: 'minecraft:diamond', S: 'minecraft:stick' }, WAND);
shaped('magnet_ring', [' I ', 'RLR', ' I '], { I: 'minecraft:iron_ingot', R: 'minecraft:redstone', L: 'minecraft:lapis_lazuli' }, MAGNET);
shaped('backpack', ['LSL', 'LCL', 'LLL'], { L: 'minecraft:leather', S: 'minecraft:string', C: 'minecraft:chest' }, BACKPACK);
shaped('large_backpack', ['LGL', 'GBG', 'LGL'], { L: 'minecraft:leather', G: 'minecraft:gold_ingot', B: 'minecraft:chest' }, LARGE_BACKPACK);
shaped('full_bright_lens', [' G ', 'GLG', ' G '], { G: 'minecraft:gold_nugget', L: 'minecraft:glowstone' }, LENS);
shaped('sickle', ['II ', '  I', ' S '], { I: 'minecraft:iron_ingot', S: 'minecraft:stick' }, SICKLE);
shaped('experience_bank', ['GEG', 'ETE', 'OOO'], { G: 'minecraft:gold_ingot', E: 'minecraft:emerald', T: 'minecraft:enchanting_table', O: 'minecraft:obsidian' }, XP_BANK);
shaped('chunk_loader', ['OEO', 'EDE', 'OEO'], { O: 'minecraft:obsidian', E: 'minecraft:ender_eye', D: 'minecraft:diamond_block' }, CHUNK_LOADER);
shaped('repellent_lantern', [' A ', 'ALA', ' A '], { A: 'minecraft:amethyst_shard', L: 'minecraft:lantern' }, REPELLENT);
shaped('grappling_hook', ['  H', ' L ', 'L  '], { H: 'minecraft:tripwire_hook', L: 'minecraft:lead' }, HOOK);
shapeless('mining_charge', ['minecraft:tnt', 'minecraft:string', 'minecraft:paper'], CHARGE, 4);
shapeless('seed_planter', ['minecraft:leather', 'minecraft:leather', 'minecraft:string', 'minecraft:wheat_seeds'], PLANTER);
shaped('sprinkler', ['C C', 'CBC', ' C '], { C: 'minecraft:copper_ingot', B: 'minecraft:bucket' }, SPRINKLER);
shapeless('golden_sprinkler', [SPRINKLER, 'minecraft:gold_block'], GOLDEN_SPRINKLER);
shaped('trash_can', ['III', 'ICI', 'III'], { I: 'minecraft:iron_ingot', C: 'minecraft:cactus' }, TRASH);
shaped('ender_pouch', ['LEL', 'L L', 'LLL'], { L: 'minecraft:leather', E: 'minecraft:ender_eye' }, POUCH);
shaped('mob_net', ['SSS', 'SSS', ' T '], { S: 'minecraft:string', T: 'minecraft:stick' }, NET);
shaped('waystone', ['SES', 'SAS', 'SSS'], { S: 'minecraft:stone_bricks', E: 'minecraft:ender_eye', A: 'minecraft:lapis_block' }, WAYSTONE);
shaped('elevator', ['WWW', 'WPW', 'WWW'], { W: 'minecraft:white_wool', P: 'minecraft:ender_pearl' }, ELEVATOR);
shaped('animal_feeder', ['P P', 'PHP', 'PPP'], { P: { tag: 'minecraft:planks' }, H: 'minecraft:hay_block' }, FEEDER);

// ---------- language, texture lists, pack icon, files ----------
json(join(RP, 'textures', 'item_texture.json'), { resource_pack_name: NS, texture_name: 'atlas.items', texture_data: itemTex });
json(join(RP, 'textures', 'terrain_texture.json'), { resource_pack_name: NS, texture_name: 'atlas.terrain', padding: 8, num_mip_levels: 4, texture_data: terrainTex });
mkdirSync(join(RP, 'texts'), { recursive: true });
writeFileSync(join(RP, 'texts', 'languages.json'), '["en_US"]\n');
writeFileSync(join(RP, 'texts', 'en_US.lang'), [`pack.name=Vanilla Plus`, ...blocks.map(([b, n]) => `tile.${b}.name=${n}`), `entity.${BACKPACK_ENTITY}.name=Backpack`, `entity.${SPIDER_KING}.name=Spider King`].join('\n') + '\n');
for (const dir of [BP, RP]) {
  const small = ART.icon(ART.SHAPES.hammer, { ...MET.diamond, h: wood }); const big = ART.canvas(64);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const c = small.get(x >> 2, y >> 2); big.set(x, y, c[3] ? c : [34, 40, 46, 255]); }
  writeFileSync(join(dir, 'pack_icon.png'), png(big));
}
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const files = [...walk(BP), ...walk(RP)].map((p) => relative(ROOT, p)).sort();
json(join(ROOT, 'files.json'), { name: 'Vanilla Plus', file: 'Vanilla-Plus.mcaddon', version: VERSION.join('.'), minGame: MIN_ENGINE.join('.'), items, names, blocks: blocks.map(([b]) => b), recipes, files });
console.log(`vanilla-plus: ${items.length} items, ${blocks.length} blocks, ${recipes.length} recipes, ${files.length} files`);
