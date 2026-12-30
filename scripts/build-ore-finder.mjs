// Build Mining Plus (the Ore Finder & Spawner Locator, and new metals: scripts/mining-plus-metals.mjs): its files from its data (web/apps/minecraft/addons/ore-finder): the
// items, recipes, manifests, language file and item icons (16 × 16 pixel art), and files.json (what the Minecraft
// app zips into a .mcaddon to download). Run: node scripts/build-ore-finder.mjs
import { writeFormUI } from './cc-form-ui.mjs';
import { finish as ART_finish, canvas as ART_canvas } from './enderite-art.mjs';
import { writeFileSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';
import { deflateSync, crc32 } from 'node:zlib';
import { buildMetals } from './mining-plus-metals.mjs';
import { GLYPH_ICONS } from '../web/apps/minecraft/addons/ore-finder/BP/scripts/metals.js';
import { NS, FINDERS, SPAWNER_MOBS, USES, RADIUS, HIGHLIGHT_SECONDS, locatorId } from '../web/apps/minecraft/addons/ore-finder/BP/scripts/data.js';

const ROOT = new URL('../web/apps/minecraft/addons/ore-finder/', import.meta.url).pathname;
const BP = join(ROOT, 'BP'); const RP = join(ROOT, 'RP');
// (Raise VERSION with every change, or Minecraft may keep the copy it has.)
const VERSION = [2, 5, 0]; const MIN_ENGINE = [1, 26, 50]; // (Script API @minecraft/server 2.10.0)
// What changed in each version: shown in the pack's details in Minecraft, so a copy can be told from another.
const HISTORY = [
  ['2.5.0', "metal bows become Minecraft's own bow once crafted (the real draw animation), their tier in a coloured name and lore, their extra durability as plating; shields named in the same colours"], ['2.4.0', "hammers and excavators for every metal (Enderite, Emerald with Fortune III, Platinum, Tungsten, Titanium)"], ['2.3.0', "a new guide book: short full pages with the items' own pictures (a font page of icons); metal shields become real shields (they raise and block as Minecraft's own) with metal plating that mends them"], ['2.2.0', "bow upgrades keeping enchantments (the Bow Upgrade at a smithing table, or a bow held with 4 of a metal in the off hand); one amethyst geode in two gets 3-6 of Platinum's and Titanium's ores; Fortune on every new ore, Rutile and Ilmenite included"], ['2.1.0', "tiered bows and shields (copper, iron, gold, diamond, netherite and each metal), Tungsten and Titanium hammers and excavators, optional smithing upgrade templates, raw ore blocks, the Tungsten pickaxe's smelting, Platinum magnet boots and light helmet (sneak + use to switch), Platinum, Cooperite, Rutile and Ilmenite ores in amethyst geodes, the ore depth chart; Tungsten and Titanium ingots from 1 + 1, Platinum's Regeneration only at or below half health, Titanium gear Unbreaking III, the Tungsten sword Fire Aspect II and bow Flame"], ['2.0.1', "the tiers compared, Diamond up (armor, tools, special features) in its guide book"], ['2.0.0', 'Mining Plus: the Ore Finder joined by new metals: Enderite (moved from Superheroes, now Diamond tier, slow-fall boots, an armored elytra), Emerald gear (Fortune III / Looting III; a full suit gives Luck), Tungsten (Wolframite + Scheelite: above Netherite), Titanium (Rutile + Ilmenite from the Nether: the strongest, Efficiency V and Protection IV, an armored elytra), Platinum (Sperrylite + Cooperite: Diamond tier, very shiny), each with its own art and powers; Ore Finders for the new ores; every id now miningplus:'],
  ['1.2.0', 'menus redesigned in the shared Command Center style: tiles (four across, an icon over a name) or cards (two across, an icon beside two lines) on rounded dark panels, instead of the plain list'], ['1.1.4', '/instructions (and /tycoon, /minimap) work in worlds without cheats'], ['1.1.3', 'a guide book on first getting one of its items, and /instructions'], ['1.1.2', 'vanilla-style item art: outlines in each item\'s own colour, top-left light, vanilla shapes'], 
  ['1.1.1', 'its version in its name and details'],
  ['1.1.0', 'markers show ores through walls; a durability bar for its 10 uses'],
  ['1.0.0', 'first release'],
];
const V = `v${VERSION.join('.')}`;
const historyText = `${V} (Command Center). Changes: ${HISTORY.map(([v, what]) => `${v}: ${what}`).join('; ')}.`;
// (Fixed, so an update replaces the pack rather than adding a second one.)
const UUID = {
  bp: '6f0c2a6e-3b1d-4c5e-9a71-2d8e4f0b9c11', bpData: '8a4d1f73-5e2b-4b9c-8f06-7c1e3d2a5b42', bpScript: 'c3e9b2a4-1d7f-4e68-a5c0-9b2f6e4d8a73',
  rp: 'd1b7e5c8-9a3f-4f21-b6d4-0e8c2a7f5b94', rpRes: 'e4a2c9f6-7b1d-4d3e-8c5a-1f9b6e0d2c85',
};
const json = (p, o) => { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, `${JSON.stringify(o, null, 2)}\n`); };

// ---------- manifests ----------

json(join(BP, 'manifest.json'), {
  format_version: 2,
  header: { name: `Mining Plus ${V}`, description: `New ores and metals (Enderite, Emerald, Tungsten, Titanium, Platinum) with their tools and armor; Ore Finders outline ores through walls; Spawner Locators point to the nearest spawner. Turn on the Beta APIs experiment. ${historyText}`, uuid: UUID.bp, version: VERSION, min_engine_version: MIN_ENGINE },
  modules: [
    { type: 'data', uuid: UUID.bpData, version: VERSION },
    { type: 'script', language: 'javascript', uuid: UUID.bpScript, entry: 'scripts/main.js', version: VERSION },
  ],
  dependencies: [
    { uuid: UUID.rp, version: VERSION },
    { module_name: '@minecraft/server', version: '2.10.0' },
    { module_name: '@minecraft/server-ui', version: '2.0.0' },
    { module_name: '@minecraft/debug-utilities', version: '1.0.0-beta' },
  ],
  metadata: { authors: ['Command Center'] },
});
json(join(RP, 'manifest.json'), {
  format_version: 2,
  header: { name: `Mining Plus ${V}`, description: `Art for the Mining Plus behavior pack: ores, metals, tools and armor. ${historyText}`, uuid: UUID.rp, version: VERSION, min_engine_version: MIN_ENGINE },
  modules: [{ type: 'resources', uuid: UUID.rpRes, version: VERSION }],
  dependencies: [{ uuid: UUID.bp, version: VERSION }],
});

// ---------- items ----------

const items = [];
const item = (id, name, extra = {}) => { items.push(id); json(join(BP, 'items', `${id}.json`), { format_version: '1.21.60', 'minecraft:item': { description: { identifier: `${NS}:${id}`, menu_category: { category: 'equipment' } }, components: { 'minecraft:icon': `${NS}_${id}`, 'minecraft:display_name': { value: name }, 'minecraft:max_stack_size': 1, ...extra } } }); };
// (A tool's durability bar: one point a use.)
for (const f of FINDERS) item(f.id, f.name, { 'minecraft:glint': true, 'minecraft:rarity': 'uncommon', 'minecraft:durability': { max_durability: USES } });
item('search_beacon', 'Search Beacon', { 'minecraft:glint': true, 'minecraft:rarity': 'epic', 'minecraft:max_stack_size': 16 });
item('spawner_locator', 'Spawner Locator (unassigned)', { 'minecraft:rarity': 'rare' });
for (const m of SPAWNER_MOBS) item(`${m.mob}_spawner_locator`, `${m.name} Spawner Locator`, { 'minecraft:rarity': 'epic', 'minecraft:glint': true });

// ---------- recipes ----------

const recipe = (id, body) => json(join(BP, 'recipes', `${id}.json`), { format_version: '1.20.10', ...body });
for (const f of FINDERS) {
  recipe(f.id, { 'minecraft:recipe_shaped': {
    description: { identifier: `${NS}:${f.id}` }, tags: ['crafting_table'],
    pattern: ['###', '#C#', '###'], key: { '#': { item: f.drop }, C: { item: 'minecraft:compass' } },
    unlock: [{ item: f.drop }], result: { item: `${NS}:${f.id}` },
  } });
}
recipe('search_beacon', { 'minecraft:recipe_shaped': {
  description: { identifier: `${NS}:search_beacon` }, tags: ['crafting_table'],
  pattern: ['BDB', 'DSD', 'BDB'], key: { B: { item: 'minecraft:blaze_rod' }, D: { item: 'minecraft:diamond' }, S: { item: 'minecraft:nether_star' } },
  unlock: [{ item: 'minecraft:nether_star' }], result: { item: `${NS}:search_beacon` },
} });
recipe('spawner_locator', { 'minecraft:recipe_shapeless': {
  description: { identifier: `${NS}:spawner_locator` }, tags: ['crafting_table'],
  ingredients: [{ item: `${NS}:search_beacon` }, { item: 'minecraft:compass' }],
  unlock: [{ item: `${NS}:search_beacon` }], result: { item: `${NS}:spawner_locator` },
} });

// ---------- textures (16 × 16 pixel art) ----------

const hex = (h, a = 255) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), a];
const mix = (a, b, t) => a.map((v, i) => Math.round(v * (1 - t) + b[i] * t));
function canvas(n = 16) {
  const px = new Uint8Array(n * n * 4);
  const set = (x, y, c) => { if (x < 0 || y < 0 || x >= n || y >= n || !c) return; const i = (y * n + x) * 4; px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; px[i + 3] = c[3] ?? 255; };
  const disc = (cx, cy, r, c) => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) set(x, y, typeof c === 'function' ? c(x, y) : c); };
  const line = (x0, y0, x1, y1, c) => { const dx = Math.abs(x1 - x0); const dy = -Math.abs(y1 - y0); const sx = x0 < x1 ? 1 : -1; const sy = y0 < y1 ? 1 : -1; let e = dx + dy; for (;;) { set(x0, y0, c); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } } };
  return { px, n, set, disc, line };
}
function png({ px, n, w = n, h = n }) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; Buffer.from(px.buffer, y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1); }
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc32(td) >>> 0); return Buffer.concat([len, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
/** A compass: a metal rim, a face (painted by `face`), and a needle pointing up-right (`tip`) with a pale tail. */
function compass({ rim = '#8f8f8f', rimDark = '#3b3b3b', rimLight = '#d6d6d6', face, tip, tail = '#e8e8e8', gem }) {
  const c = canvas();
  c.disc(7.5, 7.5, 7.4, hex(rimDark));
  c.disc(7.5, 7.5, 6.5, (x, y) => (x + y < 12 ? hex(rimLight) : hex(rim)));
  c.disc(7.5, 7.5, 5.2, face);
  // (Glass glint.)
  c.set(5, 4, [255, 255, 255, 140]); c.set(4, 5, [255, 255, 255, 110]);
  c.line(8, 7, 11, 4, hex(tip)); c.line(8, 8, 11, 5, mix(hex(tip), [0, 0, 0, 255], 0.3));
  c.line(7, 8, 5, 10, hex(tail)); c.set(7, 7, hex('#1a1a1a')); c.set(8, 8, hex('#1a1a1a'));
  if (gem) { c.set(7, 0, hex(gem)); c.set(8, 0, hex(gem)); c.set(7, 1, mix(hex(gem), [255, 255, 255, 255], 0.4)); c.set(8, 1, hex(gem)); }
  return c;
}
const tex = {};
// (Finished as vanilla icons are: outlines a deep shade of what they outline, lit top-left; see enderite-art.mjs.)
const vanillaFinish = (c) => { if (c.n !== 16) return c; const a = ART_canvas(16); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const i = (y * 16 + x) * 4; if (c.px[i + 3]) a.set(x, y, [c.px[i], c.px[i + 1], c.px[i + 2], c.px[i + 3]]); } const f = ART_finish(a); c.px.set(f.px); return c; };
const ICONS = {}; // (every icon drawn, for the guide book's font page)
const save = (name, c0) => { const c = vanillaFinish(c0); ICONS[name] = { w: c.n, h: c.n, get: (x, y) => { const i = (y * c.n + x) * 4; return [c.px[i], c.px[i + 1], c.px[i + 2], c.px[i + 3]]; } }; const p = join(RP, 'textures', 'items', `${name}.png`); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, png(c)); tex[`${NS}_${name}`] = { textures: `textures/items/${name}` }; };

// Ore Finders: a stone face speckled with the ore, its needle and set gem in the ore's color.
for (const f of FINDERS) {
  const speck = new Set(['5,9', '6,10', '9,10', '10,9', '4,7', '10,11', '6,6']);
  const stone = f.id === 'quartz_finder' || f.id === 'nether_gold_finder' ? '#6b2d2d' : f.id === 'debris_finder' ? '#4a3b33' : '#7a7a7a';
  save(f.id, compass({ face: (x, y) => (speck.has(`${x},${y}`) ? hex(f.gem) : (x + y) % 5 === 0 ? mix(hex(stone), [0, 0, 0, 255], 0.2) : hex(stone)), tip: f.gem, gem: f.gem }));
}
// Spawner Locators: a spawner's cage on the face, in each mob's colors.
const cage = (bg, bar) => (x, y) => (x % 3 === 1 || y % 3 === 1 ? hex(bar) : hex(bg));
save('spawner_locator', compass({ rim: '#b08d2e', rimLight: '#e3c35a', rimDark: '#4a3a10', face: cage('#1d2228', '#4a5560'), tip: '#9aa3ad' }));
for (const m of SPAWNER_MOBS) {
  const c = compass({ rim: m.body, rimLight: m.accent, rimDark: '#1a1a1a', face: cage(mix(hex(m.body), [0, 0, 0, 255], 0.45).map((v, i) => (i < 3 ? v : 255)).reduce((s, v, i) => (i < 3 ? s + v.toString(16).padStart(2, '0') : s), '#'), m.accent), tip: m.needle });
  if (m.mob === 'spider' || m.mob === 'cave_spider') { c.set(6, 9, hex('#ff2a2a')); c.set(9, 9, hex('#ff2a2a')); }
  if (m.mob === 'blaze') { c.set(5, 10, hex('#fff27a')); c.set(10, 10, hex('#fff27a')); }
  if (m.mob === 'magma_cube') { c.set(6, 10, hex('#ffd23a')); c.set(9, 10, hex('#ffd23a')); }
  save(`${m.mob}_spawner_locator`, c);
}
// Search Beacon: a nether star in a beacon's glow, diamonds around it, blaze rods at the corners.
{
  const c = canvas();
  for (let y = 1; y < 15; y++) for (let x = 1; x < 15; x++) c.set(x, y, hex('#1b1430'));
  c.disc(7.5, 7.5, 5.5, (x, y) => mix(hex('#7ef7ff'), hex('#1b1430'), Math.hypot(x - 7.5, y - 7.5) / 6));
  for (const [x, y] of [[7, 4], [8, 4], [7, 11], [8, 11], [4, 7], [4, 8], [11, 7], [11, 8]]) c.set(x, y, hex('#4ee6e6'));
  for (const [x, y] of [[7, 6], [8, 6], [6, 7], [7, 7], [8, 7], [9, 7], [6, 8], [7, 8], [8, 8], [9, 8], [7, 9], [8, 9]]) c.set(x, y, hex('#ffffff'));
  for (const [x, y] of [[1, 1], [2, 2], [13, 13], [14, 14], [14, 1], [13, 2], [1, 14], [2, 13]]) c.set(x, y, hex('#f5b81b'));
  save('search_beacon', c);
}
// The metals (scripts/mining-plus-metals.mjs): their blocks, items, recipes, ore generation, art and worn armor.
const writePng = (rel, c) => { const p = join(RP, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, png({ px: c.px, w: c.w, h: c.h })); };
const metalNames = {}; const metalItems = [];
const METALS = buildMetals({ BP, RP, json, write: writePng, items: metalItems, names: metalNames, itemTex: tex, icons: ICONS });
// The guide book's pictures: a font page (RP/font/glyph_E3.png: 16 × 16 icons, one a character from U+E300), in the
// order of GLYPH_ICONS, so the book can show an item inline (the Minimap's page is E1; this one is its own).
{
  const page = ART_canvas(256);
  GLYPH_ICONS.forEach((name, i) => { const ic = ICONS[name]; if (!ic) throw new Error(`guide icon missing: ${name}`); const ox = (i % 16) * 16; const oy = Math.floor(i / 16) * 16; for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const c = ic.get(x, y); if (c[3]) page.set(ox + x, oy + y, c); } });
  writePng('font/glyph_E3.png', page);
}
json(join(RP, 'textures', 'item_texture.json'), { resource_pack_name: NS, texture_name: 'atlas.items', texture_data: tex });

// Pack icons: the diamond finder, four times the size.
for (const dir of [BP, RP]) {
  const big = canvas(64); const small = compass({ face: (x, y) => (['5,9', '6,10', '9,10', '10,9', '4,7'].includes(`${x},${y}`) ? hex('#4ee6e6') : hex('#7a7a7a')), tip: '#4ee6e6', gem: '#4ee6e6' });
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const i = ((y >> 2) * 16 + (x >> 2)) * 4; big.set(x, y, [small.px[i], small.px[i + 1], small.px[i + 2], small.px[i + 3]]); }
  writeFileSync(join(dir, 'pack_icon.png'), png(big));
}

// ---------- language, and what's in the add-on ----------

mkdirSync(join(RP, 'texts'), { recursive: true });
writeFileSync(join(RP, 'texts', 'languages.json'), '["en_US"]\n');
writeFileSync(join(RP, 'texts', 'en_US.lang'), `pack.name=Mining Plus\npack.description=Art for the Mining Plus behavior pack.\n${Object.entries(METALS.blockNames).map(([b, n]) => `tile.${b}.name=${n}`).join('\n')}\n`);
// The menus: the shared Command Center style (tiles and cards; scripts/cc-form-ui.mjs), the same in every pack.
writeFormUI(RP);
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const files = [...walk(BP), ...walk(RP)].map((p) => relative(ROOT, p)).sort();
json(join(ROOT, 'files.json'), { name: 'Mining Plus', file: 'Mining-Plus.mcaddon', blocks: METALS.blocks, recipes: METALS.recipes.length, version: VERSION.join('.'), minGame: MIN_ENGINE.join('.'), uses: USES, radius: RADIUS, seconds: HIGHLIGHT_SECONDS, items: [...items.map((i) => `${NS}:${i}`), ...metalItems], finders: FINDERS.map((f) => ({ id: `${NS}:${f.id}`, name: f.name, drop: f.drop })), locators: SPAWNER_MOBS.map((m) => ({ id: locatorId(m.mob), name: `${m.name} Spawner Locator` })), files });
console.log(`mining-plus: ${items.length + metalItems.length} items, ${METALS.blocks.length} blocks, ${METALS.recipes.length} recipes, ${files.length} files`);
