// Build the Structures add-on's files (web/apps/minecraft/addons/structures): the Builder's Wand, its recipe and icon,
// manifests, language file, files.json. Run: node scripts/build-structures.mjs
import { writeFormUI } from './cc-form-ui.mjs';
import { writeFileSync, mkdirSync, readdirSync, statSync, rmSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';
import { deflateSync, crc32 } from 'node:zlib';
import * as ART from './enderite-art.mjs';
import { NS, WAND, BLUEPRINT } from '../web/apps/minecraft/addons/structures/BP/scripts/data.js';

const ROOT = new URL('../web/apps/minecraft/addons/structures/', import.meta.url).pathname;
const BP = join(ROOT, 'BP'); const RP = join(ROOT, 'RP');
for (const d of ['items', 'recipes']) rmSync(join(BP, d), { recursive: true, force: true });
for (const d of ['textures', 'texts']) rmSync(join(RP, d), { recursive: true, force: true });
// (Raise VERSION with every change, or Minecraft may keep the copy it has.)
const VERSION = [1, 3, 5]; const MIN_ENGINE = [1, 26, 50];
const HISTORY = [['1.3.5', "the Builder's Wand craftable again (its recipe needed an unlock)"], ['1.3.4', "a pack can give its own guide book (the shared guide runtime)"], ['1.3.3', "guide books past 50 pages come as volumes"], ['1.3.2', "guide books can carry comparison tables (the shared guide runtime)"], ['1.3.1', "/instructions MiningPlus (the Ore Finder pack is Mining Plus now)"], ['1.3.0', 'menus redesigned in the shared Command Center style: tiles (four across, an icon over a name) or cards (two across, an icon beside two lines) on rounded dark panels, instead of the plain list'], ['1.2.1', '/instructions (and /tycoon, /minimap) work in worlds without cheats'], ['1.2.0', 'placements, Litematica\'s way: a design laid out as a ghost (green sparks where blocks go, red flames where they\'re wrong), one layer at a time; move, turn and mirror it; the material list; the verifier; build a layer from your inventory'], ['1.1.2', 'a guide book on first getting one of its items, and /instructions'], ['1.1.1', 'vanilla-style item art: outlines in each item\'s own colour, top-left light, vanilla shapes'], ['1.1.0', 'mirroring and a preview outline, blueprints, undo, Survival builds from nearby chests, a library of ready-made designs'], ['1.0.0', 'first release: select a build with the Builder\'s Wand, save it, and have it build itself up anywhere']];
const V = `v${VERSION.join('.')}`;
const historyText = `${V} (Command Center). Changes: ${HISTORY.map(([v, what]) => `${v}: ${what}`).join('; ')}.`;
// (Fixed, so an update replaces the pack rather than adding a second one.)
const UUID = {
  bp: '2f7a9c41-8e3d-4b6a-9d15-7c0e4a2b8f61', bpData: '5d1b8e3f-2a6c-4f9d-8b47-1e9c3a7d5f02', bpScript: '8a4e2c9b-6f1d-4d3a-b5e8-2c7f0a9d4e13',
  rp: 'b3c8f1a6-4d9e-4a2b-8f7c-5e1a9d3b6c24', rpRes: 'e6f2b9d4-1a8c-4e5b-9d3f-7a0c2e8b4f35',
};
// (Recipes at format 1.20.10 and later need an 'unlock', or Minecraft drops them: every one of Mojang's has one.
// Ours are known from the start.)
const unlocked = (o) => { for (const k of ['minecraft:recipe_shaped', 'minecraft:recipe_shapeless']) if (o?.[k] && !o[k].unlock) o[k].unlock = [{ context: 'AlwaysUnlocked' }]; return o; };
const json = (p, o) => { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, `${JSON.stringify(unlocked(o), null, 2)}\n`); };
json(join(BP, 'manifest.json'), {
  format_version: 2,
  header: { name: `Structures ${V}`, description: `Select a build with the Builder's Wand, save it, and have it build itself up anywhere, layer by layer (Survival: from your inventory). ${historyText}`, uuid: UUID.bp, version: VERSION, min_engine_version: MIN_ENGINE },
  modules: [{ type: 'data', uuid: UUID.bpData, version: VERSION }, { type: 'script', language: 'javascript', uuid: UUID.bpScript, entry: 'scripts/main.js', version: VERSION }],
  dependencies: [{ uuid: UUID.rp, version: VERSION }, { module_name: '@minecraft/server', version: '2.10.0' }, { module_name: '@minecraft/server-ui', version: '2.0.0' }],
  metadata: { authors: ['Command Center'] },
});
json(join(RP, 'manifest.json'), {
  format_version: 2,
  header: { name: `Structures ${V}`, description: `Art for the Structures behavior pack. ${historyText}`, uuid: UUID.rp, version: VERSION, min_engine_version: MIN_ENGINE },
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
// The wand: a dark handle wrapped in gold, an emerald in a frame of three blocks at its tip.
const R = ART.ramp;
const WAND_ART = [
  '..........aaa...', '.........aAaat..', '.........aaattm.', '..........tmmm..', '.........ttmm...', '........hh......',
  '.......hhh......', '......hhh.......', '.....tht........', '....hhh.........', '...hhh..........', '..tht...........',
  '.hhh............', 'hhh.............', 'hh..............', '................'];
const icon = ART.icon(WAND_ART, { a: R({ h: 140, s: 0.75, l: 0.5 }), t: R({ h: 44, s: 0.7, l: 0.52 }), m: R({ h: 30, s: 0.4, l: 0.5 }), h: R({ h: 260, s: 0.2, l: 0.22 }) });
mkdirSync(join(RP, 'textures', 'items'), { recursive: true }); writeFileSync(join(RP, 'textures', 'items', 'builders_wand.png'), png(ART.finish(icon)));
// The blueprint: a blue sheet with white lines, rolled at the top.
const PAPER = [
  '................', '..tttttttttttt..', '..tmmmmmmmmmmt..', '..mmmmmmmmmmmm..', '..mmaaaaaaaamm..', '..mmammmmmamm..', '..mmamaaammamm..', '..mmamammmamm..',
  '..mmamaaaaamm..', '..mmammmmmamm..', '..mmaaaaaaaamm..', '..mmmmmmmmmmmm..', '..mmmmmmmmmmmm..', '..tmmmmmmmmmmt..', '..tttttttttttt..', '................'].map((r) => r.padEnd(16, '.').slice(0, 16));
const paper = ART.icon(ART.VANILLA_SHAPES.parchment, { p: R({ h: 215, s: 0.55, l: 0.32 }), q: R({ h: 212, s: 0.6, l: 0.48 }), w: R({ h: 205, s: 0.3, l: 0.85, spread: 0.3 }), x: R({ h: 0, s: 0, l: 0.95, spread: 0.2 }) }); void PAPER;
writeFileSync(join(RP, 'textures', 'items', 'blueprint.png'), png(ART.finish(paper)));
json(join(BP, 'items', 'blueprint.json'), { format_version: '1.21.60', 'minecraft:item': { description: { identifier: BLUEPRINT, menu_category: { category: 'items' } }, components: { 'minecraft:icon': `${NS}_blueprint`, 'minecraft:display_name': { value: 'Blueprint' }, 'minecraft:max_stack_size': 1, 'minecraft:allow_off_hand': true } } });
json(join(RP, 'textures', 'item_texture.json'), { resource_pack_name: NS, texture_name: 'atlas.items', texture_data: { [`${NS}_builders_wand`]: { textures: 'textures/items/builders_wand' }, [`${NS}_blueprint`]: { textures: 'textures/items/blueprint' } } });
json(join(BP, 'items', 'builders_wand.json'), { format_version: '1.21.60', 'minecraft:item': { description: { identifier: WAND, menu_category: { category: 'equipment' } }, components: { 'minecraft:icon': `${NS}_builders_wand`, 'minecraft:display_name': { value: "Builder's Wand" }, 'minecraft:max_stack_size': 1, 'minecraft:glint': true, 'minecraft:rarity': 'uncommon' } } });
json(join(BP, 'recipes', 'builders_wand.json'), { format_version: '1.20.10', 'minecraft:recipe_shaped': { description: { identifier: `${NS}:builders_wand` }, tags: ['crafting_table'], pattern: ['  E', ' G ', 'S  '], key: { E: { item: 'minecraft:emerald' }, G: { item: 'minecraft:gold_ingot' }, S: { item: 'minecraft:stick' } }, result: { item: WAND, count: 1 } } });
mkdirSync(join(RP, 'texts'), { recursive: true });
writeFileSync(join(RP, 'texts', 'languages.json'), '["en_US"]\n');
writeFileSync(join(RP, 'texts', 'en_US.lang'), 'pack.name=Structures\n');
for (const dir of [BP, RP]) {
  const big = ART.canvas(64);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const c = icon.get(x >> 2, y >> 2); big.set(x, y, c[3] ? c : [30, 36, 44, 255]); }
  writeFileSync(join(dir, 'pack_icon.png'), png(big));
}
// The menus: the shared Command Center style (tiles and cards; scripts/cc-form-ui.mjs), the same in every pack.
writeFormUI(RP);
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const files = [...walk(BP), ...walk(RP)].map((p) => relative(ROOT, p)).sort();
json(join(ROOT, 'files.json'), { name: 'Structures', file: 'Structures.mcaddon', version: VERSION.join('.'), minGame: MIN_ENGINE.join('.'), items: [WAND, BLUEPRINT], names: { [WAND]: "Builder's Wand", [BLUEPRINT]: 'Blueprint' }, recipes: ['builders_wand'], files });
console.log(`structures: 1 item, 1 recipe, ${files.length} files`);
