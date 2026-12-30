// Build the Tycoon add-on (web/apps/minecraft/addons/tycoon): the Money Block, Upgrade Station, Shop Terminal and Cash
// Generator, the Money Miner, the Tycoon Starter and the $100 bill, their art, recipes, the starter house
// (.mcstructure), manifests and files.json. Run: node scripts/build-tycoon.mjs
import { writeFormUI } from './cc-form-ui.mjs';
import { writeFileSync, mkdirSync, readdirSync, statSync, rmSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';
import { deflateSync, crc32 } from 'node:zlib';
import * as ART from './enderite-art.mjs';
import { writeStructure } from './enderite-lairs.mjs';
import { NS, MONEY_BLOCK, GOLDEN_BLOCK, UPGRADE, SHOP, GENERATOR, MINER, STARTER, BILL, CONVEYOR, UPGRADER, COLLECTOR, ORES, DROPPERS, ELEVATOR, EXIT } from '../web/apps/minecraft/addons/tycoon/BP/scripts/data.js';

const ROOT = new URL('../web/apps/minecraft/addons/tycoon/', import.meta.url).pathname;
const BP = join(ROOT, 'BP'); const RP = join(ROOT, 'RP');
for (const d of ['items', 'recipes', 'blocks', 'structures', 'loot_tables']) rmSync(join(BP, d), { recursive: true, force: true });
for (const d of ['textures', 'texts']) rmSync(join(RP, d), { recursive: true, force: true });
const VERSION = [1, 5, 6]; const MIN_ENGINE = [1, 26, 50];
const HISTORY = [['1.5.6', "its recipes craftable again (each needed an unlock)"], ['1.5.5', "a pack can give its own guide book (the shared guide runtime)"], ['1.5.4', "guide books past 50 pages come as volumes"], ['1.5.3', "guide books can carry comparison tables (the shared guide runtime)"], ['1.5.2', "/instructions MiningPlus (the Ore Finder pack is Mining Plus now)"], ['1.5.1', '/tycoon now really registers (cc:tycoon), and your plot is built once the ground under it has loaded, on a glass pad meanwhile (no more falling and being lifted back)'], ['1.5.0', 'menus redesigned in the shared Command Center style: tiles (four across, an icon over a name) or cards (two across, an icon beside two lines) on rounded dark panels, instead of the plain list'], ['1.4.1', '/instructions (and /tycoon, /minimap) work in worlds without cheats'], ['1.4.0', 'Tycoon in a pocket world of its own: /tycoon (or the Tycoon Starter) takes you to your plot, the Exit button in the house (or /tycoon) back; income and the money board only there'], ['1.3.1', 'fixes: blocks in the house and floors that could show as unknown blocks, invisible structure-void blocks on the roof'], ['1.3.0', 'elevators in place of ladders: jump on one to go up to the next, sneak to go down'], ['1.2.0', 'floors to build on the house (+25% income each), droppers, conveyors, ore upgraders and the Cash Collector'], ['1.1.2', 'tells the Minimap pack (if it\'s there) its places'], ['1.1.1', 'a guide book on first getting one of its items, and /instructions'], ['1.1.0', 'six more upgrades (Combo Streak, Double Break, Golden Touch and the Golden Money Block, Gem Finder, Experience, Bank Interest) and the Rebirth Shop: Rebirth Tokens for perks kept through every rebirth'], ['1.0.1', 'vanilla-style item art: outlines in each item\'s own colour, top-left light, vanilla shapes'], ['1.0.0', 'first release: the Money Block, Upgrade Station, Shop Terminal, Cash Generators, the Money Miner, rebirths and the starter house']];
const V = `v${VERSION.join('.')}`; const historyText = `${V} (Command Center). Changes: ${HISTORY.map(([v, w]) => `${v}: ${w}`).join('; ')}.`;
const UUID = { bp: '8d2f6a1c-4b7e-4c39-9a5d-1e6f3b8c2a74', bpData: '3a9c5e7b-2d1f-4a68-b4c3-7e9d1f5a3b26', bpScript: 'e5b1d3f7-9a2c-4e6b-8d4f-2c7a9e1b5d38', rp: '6f4a2c8e-1d3b-4f57-a9e2-5b8d3c1f7a49', rpRes: 'b2d8f4a6-7c1e-4b39-9f5d-3a6c8e2b4d1a' };
// (Recipes at format 1.20.10 and later need an 'unlock', or Minecraft drops them: every one of Mojang's has one.
// Ours are known from the start.)
const unlocked = (o) => { for (const k of ['minecraft:recipe_shaped', 'minecraft:recipe_shapeless']) if (o?.[k] && !o[k].unlock) o[k].unlock = [{ context: 'AlwaysUnlocked' }]; return o; };
const json = (p, o) => { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, `${JSON.stringify(unlocked(o), null, 2)}\n`); };
const short = (f) => f.split(':')[1];
json(join(BP, 'manifest.json'), { format_version: 2,
  header: { name: `Tycoon ${V}`, description: `A money game: mine the Money Block, upgrade, buy Cash Generators, rebirth. Start with the Tycoon Starter. ${historyText}`, uuid: UUID.bp, version: VERSION, min_engine_version: MIN_ENGINE },
  modules: [{ type: 'data', uuid: UUID.bpData, version: VERSION }, { type: 'script', language: 'javascript', uuid: UUID.bpScript, entry: 'scripts/main.js', version: VERSION }],
  dependencies: [{ uuid: UUID.rp, version: VERSION }, { module_name: '@minecraft/server', version: '2.10.0' }, { module_name: '@minecraft/server-ui', version: '2.0.0' }], metadata: { authors: ['Command Center'] } });
json(join(RP, 'manifest.json'), { format_version: 2, header: { name: `Tycoon ${V}`, description: `Art for the Tycoon behavior pack. ${historyText}`, uuid: UUID.rp, version: VERSION, min_engine_version: MIN_ENGINE }, modules: [{ type: 'resources', uuid: UUID.rpRes, version: VERSION }], dependencies: [{ uuid: UUID.bp, version: VERSION }] });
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
const cash = R({ h: 120, s: 0.45, l: 0.42 }); const gold = R({ h: 44, s: 0.78, l: 0.52 }); const steel = R({ h: 212, s: 0.1, l: 0.5 }); const screen = R({ h: 200, s: 0.65, l: 0.5 }); const dark = R({ h: 220, s: 0.1, l: 0.18 });
const terrain = {}; const saveBlock = (n, c) => { write(`textures/blocks/${n}.png`, c); terrain[`${NS}_${n}`] = { textures: `textures/blocks/${n}` }; };
const DOLLAR = ['..#..', '.####', '#.#..', '.###.', '..#.#', '####.', '..#..'];
const glyph = (pat, x0, y0, x, y) => { const r = y - y0; const c = x - x0; return r >= 0 && r < pat.length && c >= 0 && c < pat[0].length && pat[r][c] === '#'; };
// The Money Block: bundled banknotes, a $ in the middle of each face.
saveBlock('money_block', art((x, y) => { if (y % 5 === 0) return cash[1]; if (glyph(DOLLAR, 6, 5, x, y)) return R({ h: 110, s: 0.5, l: 0.85, spread: 0.3 })[4]; if (x === 0 || x === 15) return cash[2]; return cash[3 + (hashN(x, y, 1) > 0.85 ? 1 : 0)]; }));
// The Golden Money Block: the same bundles in gold, its $ shining.
saveBlock('golden_money_block', art((x, y) => { if (y % 5 === 0) return gold[1]; if (glyph(DOLLAR, 6, 5, x, y)) return R({ h: 50, s: 0.95, l: 0.85, spread: 0.3 })[5]; if (x === 0 || x === 15) return gold[2]; return gold[3 + (hashN(x, y, 2) > 0.8 ? 1 : 0)]; }));
// The Upgrade Station: gold plate with a green arrow up.
const ARROW = ['...#...', '..###..', '.#####.', '#######', '..###..', '..###..', '..###..'];
saveBlock('upgrade_station', art((x, y) => (x <= 0 || y <= 0 || x >= 15 || y >= 15 ? gold[1] : glyph(ARROW, 4, 4, x, y) ? cash[4] : (x + y) % 4 === 0 ? gold[4] : gold[3])));
saveBlock('upgrade_top', art((x, y) => (x <= 0 || y <= 0 || x >= 15 || y >= 15 ? gold[1] : Math.hypot(x - 7.5, y - 7.5) < 3 ? cash[5] : gold[3])));
// The Shop Terminal: a screen with a cart over a steel case.
const CART = ['#......', '.######', '.#####.', '..####.', '.......', '..#..#.'];
saveBlock('shop_terminal', art((x, y) => { if (x <= 0 || x >= 15 || y <= 0 || y >= 15) return steel[1]; if (y >= 2 && y <= 9 && x >= 2 && x <= 13) return glyph(CART, 5, 3, x, y) ? R({ h: 0, s: 0, l: 0.95, spread: 0.2 })[4] : screen[3]; if (y === 12 && x >= 4 && x <= 11) return dark[2]; return steel[3]; }));
saveBlock('shop_side', art((x, y) => (x <= 0 || x >= 15 || y <= 0 || y >= 15 ? steel[1] : steel[2 + (y % 4 === 0 ? 0 : 1)])));
// The Cash Generator: a steel machine with a glowing slot of green bills.
saveBlock('cash_generator', art((x, y) => { if (x <= 0 || x >= 15 || y <= 0 || y >= 15) return steel[1]; if (y >= 5 && y <= 10 && x >= 3 && x <= 12) return cash[(x + y) % 3 === 0 ? 5 : 4]; if (y === 13 && x % 3 === 1) return gold[4]; return steel[3 + (hashN(x, y, 3) > 0.9 ? 1 : 0)]; }));
const block = (full, name, faces, { light = 0, seconds = 1.5, loot = false } = {}) => json(join(BP, 'blocks', `${short(full)}.json`), { format_version: '1.26.50', 'minecraft:block': {
  description: { identifier: full, menu_category: { category: 'construction' } },
  components: { 'minecraft:destructible_by_mining': { seconds_to_destroy: seconds }, 'minecraft:destructible_by_explosion': { explosion_resistance: 3600 }, 'minecraft:tags': ['minecraft:is_pickaxe_item_destructible'],
    'minecraft:material_instances': Object.fromEntries(Object.entries(faces).map(([k, v]) => [k, { texture: `${NS}_${v}`, render_method: 'opaque' }])), ...(light ? { 'minecraft:light_emission': light } : {}), ...(loot ? { 'minecraft:loot': 'loot_tables/empty.json' } : {}) },
} });
block(MONEY_BLOCK, 'Money Block', { '*': 'money_block' }, { seconds: 1.2, loot: true });
block(GOLDEN_BLOCK, 'Golden Money Block', { '*': 'golden_money_block' }, { seconds: 1.2, loot: true, light: 10 });
block(UPGRADE, 'Upgrade Station', { '*': 'upgrade_station', up: 'upgrade_top', down: 'upgrade_top' }, { light: 6 });
block(SHOP, 'Shop Terminal', { '*': 'shop_side', north: 'shop_terminal', south: 'shop_terminal' }, { light: 6 });
block(GENERATOR, 'Cash Generator', { '*': 'cash_generator' }, { light: 9 });
// ---------- 1.2.0: the ore line ----------
const belt = R({ h: 220, s: 0.08, l: 0.22 }); const amberR = R({ h: 38, s: 0.9, l: 0.55 }); const purple = R({ h: 285, s: 0.55, l: 0.5 });
const BELT_ARROW = ['...#...', '..###..', '.##.##.', '##...##'];
saveBlock('conveyor_top', art((x, y) => { if (x <= 1 || x >= 14) return steel[2 + (y % 4 === 0 ? 1 : 0)]; if (glyph(BELT_ARROW, 5, (y >= 8 ? 9 : 3), x, y)) return amberR[4]; return belt[(y % 3 === 0) ? 1 : 2]; }));
saveBlock('conveyor_side', art((x, y) => (y >= 12 ? steel[2 + (x % 4 === 0 ? 1 : 0)] : belt[2])));
saveBlock('upgrader_top', art((x, y) => { if (x <= 1 || x >= 14) return purple[2]; if (glyph(ARROW, 4, 4, x, y)) return purple[5]; return belt[(y % 3 === 0) ? 1 : 2]; }));
saveBlock('collector', art((x, y) => { if (x <= 0 || x >= 15 || y <= 0 || y >= 15) return gold[1]; if (glyph(DOLLAR, 6, 5, x, y)) return cash[5]; return (x + y) % 2 ? gold[3] : gold[4]; }));
saveBlock('collector_top', art((x, y) => { if (x <= 0 || x >= 15 || y <= 0 || y >= 15) return gold[1]; if (x > 2 && x < 13 && y > 2 && y < 13) return (x % 3 === 0 || y % 3 === 0) ? dark[1] : cash[2]; return gold[3]; }));
const tint = { [DROPPERS[0][0]]: R({ h: 25, s: 0.15, l: 0.75 }), [DROPPERS[1][0]]: gold, [DROPPERS[2][0]]: R({ h: 180, s: 0.6, l: 0.6 }) };
for (const [b] of DROPPERS) {
  saveBlock(`${short(b)}_front`, art((x, y) => { if (x <= 0 || x >= 15 || y <= 0 || y >= 15) return steel[1]; if (Math.hypot(x - 7.5, y - 8.5) < 3.5) return dark[0]; if (y < 4) return tint[b][4]; return steel[3]; }));
  saveBlock(`${short(b)}_side`, art((x, y) => { if (x <= 0 || x >= 15 || y <= 0 || y >= 15) return steel[1]; if (y < 4) return tint[b][4 - (x % 3 === 0 ? 1 : 0)]; return steel[2 + (hashN(x, y, 9) > 0.9 ? 1 : 0)]; }));
}
const FACE = { north: 0, west: 90, south: 180, east: 270 };
const turning = (full, faces, { geo = null, box = null, offset = 0 } = {}) => json(join(BP, 'blocks', `${short(full)}.json`), { format_version: '1.26.50', 'minecraft:block': {
  description: { identifier: full, menu_category: { category: 'construction' }, traits: { 'minecraft:placement_direction': { enabled_states: ['minecraft:cardinal_direction'], y_rotation_offset: offset } } },
  components: { 'minecraft:destructible_by_mining': { seconds_to_destroy: 0.8 }, 'minecraft:destructible_by_explosion': { explosion_resistance: 3600 }, 'minecraft:tags': ['minecraft:is_pickaxe_item_destructible'],
    ...(geo ? { 'minecraft:geometry': geo, 'minecraft:light_dampening': 0 } : {}), ...(box ? { 'minecraft:collision_box': box, 'minecraft:selection_box': box } : {}),
    'minecraft:material_instances': Object.fromEntries(Object.entries(faces).map(([k, v]) => [k, { texture: `${NS}_${v}`, render_method: 'opaque' }])) },
  permutations: Object.entries(FACE).map(([d, r]) => ({ condition: `q.block_state('minecraft:cardinal_direction') == '${d}'`, components: { 'minecraft:transformation': { rotation: [0, r, 0] } } })),
} });
// (A belt: a quarter-block high, its arrow along the way it carries.)
json(join(RP, 'models', 'blocks', 'belt.geo.json'), { format_version: '1.12.0', 'minecraft:geometry': [{ description: { identifier: `geometry.${NS}.belt`, texture_width: 16, texture_height: 16 }, bones: [{ name: 'belt', pivot: [0, 0, 0], cubes: [{ origin: [-8, 0, -8], size: [16, 4, 16], uv: { north: { uv: [0, 12], uv_size: [16, 4] }, south: { uv: [0, 12], uv_size: [16, 4] }, east: { uv: [0, 12], uv_size: [16, 4] }, west: { uv: [0, 12], uv_size: [16, 4] }, up: { uv: [16, 16], uv_size: [-16, -16] }, down: { uv: [0, 0], uv_size: [16, 16] } } }] }] }] });
const BELT = { origin: [-8, 0, -8], size: [16, 4, 16] };
turning(CONVEYOR, { '*': 'conveyor_side', up: 'conveyor_top' }, { geo: `geometry.${NS}.belt`, box: BELT });
turning(UPGRADER, { '*': 'conveyor_side', up: 'upgrader_top' }, { geo: `geometry.${NS}.belt`, box: BELT });
for (const [b] of DROPPERS) turning(b, { '*': `${short(b)}_side`, north: `${short(b)}_front` }, { offset: 180 });
block(COLLECTOR, 'Cash Collector', { '*': 'collector', up: 'collector_top' }, { light: 8 });
// The elevator: a steel pad with arrows up and down.
const LIFT = ['...#...', '..###..', '.#####.', '.......', '.#####.', '..###..', '...#...'];
saveBlock('elevator_top', art((x, y) => { if (x <= 0 || x >= 15 || y <= 0 || y >= 15) return gold[1]; if (glyph(LIFT, 4, 4, x, y)) return screen[5]; return (x === 1 || y === 1 || x === 14 || y === 14) ? gold[3] : steel[3]; }));
saveBlock('elevator_side', art((x, y) => { if (x <= 0 || x >= 15 || y <= 0 || y >= 15) return gold[1]; if (y === 7 || y === 8) return screen[4]; return steel[2 + (hashN(x, y, 11) > 0.9 ? 1 : 0)]; }));
// The Exit button: a red panel with a white arrow out of a door.
const EXIT_ART = ['..........', '.######...', '.#....#...', '.#....#.#.', '.#....####', '.#....#.#.', '.#....#...', '.######...', '..........', '..........'];
saveBlock('exit_button', art((x, y) => { if (x <= 0 || y <= 0 || x >= 15 || y >= 15) return gold[1]; if (glyph(EXIT_ART, 3, 3, x, y)) return R({ h: 0, s: 0, l: 0.95, spread: 0.2 })[4]; return R({ h: 356, s: 0.75, l: 0.42 })[(x + y) % 5 === 0 ? 4 : 3]; }));
block(EXIT, 'Exit', { '*': 'exit_button' }, { light: 6 });
block(ELEVATOR, 'Elevator', { '*': 'elevator_side', up: 'elevator_top', down: 'elevator_top' }, { light: 4 });
json(join(BP, 'loot_tables', 'empty.json'), { pools: [] });
json(join(RP, 'blocks.json'), { format_version: '1.21.60', [EXIT]: { sound: 'metal' }, [ELEVATOR]: { sound: 'metal' }, [CONVEYOR]: { sound: 'metal' }, [UPGRADER]: { sound: 'metal' }, [COLLECTOR]: { sound: 'metal' }, ...Object.fromEntries(DROPPERS.map(([b]) => [b, { sound: 'metal' }])), [MONEY_BLOCK]: { sound: 'wood' }, [GOLDEN_BLOCK]: { sound: 'metal' }, [UPGRADE]: { sound: 'metal' }, [SHOP]: { sound: 'metal' }, [GENERATOR]: { sound: 'metal' } });
json(join(RP, 'textures', 'terrain_texture.json'), { resource_pack_name: NS, texture_name: 'atlas.terrain', padding: 8, num_mip_levels: 4, texture_data: terrain });
// Items.
const itemTex = {}; const items = []; const names = {};
const item = (full, name, c, components) => { items.push(full); names[full] = name; write(`textures/items/${short(full)}.png`, ART.finish(c)); itemTex[`${NS}_${short(full)}`] = { textures: `textures/items/${short(full)}` }; json(join(BP, 'items', `${short(full)}.json`), { format_version: '1.21.60', 'minecraft:item': { description: { identifier: full, menu_category: { category: components['minecraft:digger'] ? 'equipment' : 'items' } }, components: { 'minecraft:icon': `${NS}_${short(full)}`, 'minecraft:display_name': { value: name }, ...components } } }); };
item(MINER, 'Money Miner', ART.icon(ART.SHAPES.pickaxe, { m: R({ h: 130, s: 0.55, l: 0.45 }), a: gold, t: R({ h: 130, s: 0.4, l: 0.3 }), h: ART.HANDLES.wood }), {
  'minecraft:max_stack_size': 1, 'minecraft:hand_equipped': true, 'minecraft:durability': { max_durability: 4000 }, 'minecraft:enchantable': { slot: 'pickaxe', value: 15 }, 'minecraft:rarity': 'rare',
  'minecraft:digger': { use_efficiency: true, destroy_speeds: [{ block: MONEY_BLOCK, speed: 6 }, { block: { tags: "q.any_tag('minecraft:is_pickaxe_item_destructible')" }, speed: 6 }] }, 'minecraft:tags': { tags: ['minecraft:is_pickaxe', 'minecraft:is_tool', 'minecraft:diamond_tier'] } });
const HOUSE = ['................', '.......##.......', '......####......', '.....######.....', '....########....', '...##########...', '..############..', '....wwwwwwww....', '....wggwwggw....', '....wggwwggw....', '....wwwddwww....', '....wwwddwww....', '....wwwddwww....', '....bbbbbbbb....', '................', '................'];
item(STARTER, 'Tycoon Starter', ART.icon(ART.VANILLA_SHAPES.house, { r: gold, w: R({ h: 40, s: 0.12, l: 0.86, spread: 0.4 }), s: R({ h: 40, s: 0.1, l: 0.62, spread: 0.4 }), g: screen, d: R({ h: 28, s: 0.4, l: 0.35 }), b: cash }), { 'minecraft:max_stack_size': 16, 'minecraft:rarity': 'epic', 'minecraft:glint': true });
const NOTE = ['................', '................', '................', '.##############.', '.#cccccccccccc#.', '.#cooccccccooc#.', '.#ccccc$$ccccc#.', '.#cccc$$$$cccc#.', '.#ccccc$$ccccc#.', '.#cooccccccooc#.', '.#cccccccccccc#.', '.##############.', '................', '................', '................', '................'];
item(BILL, '$100 Bill', ART.icon(ART.VANILLA_SHAPES.note, { n: R({ h: 120, s: 0.4, l: 0.3 }), c: R({ h: 105, s: 0.35, l: 0.66 }), o: R({ h: 110, s: 0.4, l: 0.45 }), $: R({ h: 120, s: 0.5, l: 0.28 }) }), { 'minecraft:max_stack_size': 64 });
const oreTint = [R({ h: 25, s: 0.2, l: 0.7 }), gold, R({ h: 180, s: 0.65, l: 0.6 }), R({ h: 140, s: 0.7, l: 0.45 })];
ORES.forEach(([o, name], i) => item(o, name, ART.icon(ART.SHAPES.raw, { m: oreTint[i], M: oreTint[i], r: oreTint[i] }), { 'minecraft:max_stack_size': 64 }));
json(join(RP, 'textures', 'item_texture.json'), { resource_pack_name: NS, texture_name: 'atlas.items', texture_data: itemTex });
// Recipes.
const recipes = []; const shaped = (n, pattern, key, result, count = 1) => { recipes.push(n); json(join(BP, 'recipes', `${n}.json`), { format_version: '1.20.10', 'minecraft:recipe_shaped': { description: { identifier: `${NS}:${n}` }, tags: ['crafting_table'], pattern, key: Object.fromEntries(Object.entries(key).map(([k, v]) => [k, { item: v }])), result: { item: result, count } } }); };
shaped('tycoon_starter', ['GEG', 'ECE', 'GEG'], { G: 'minecraft:gold_ingot', E: 'minecraft:emerald', C: 'minecraft:chest' }, STARTER);
shaped('money_miner', ['EEE', ' S ', ' S '], { E: 'minecraft:emerald', S: 'minecraft:stick' }, MINER);
// The starter house: a 15 × 9 × 15 white-and-gold house, glass windows and roof lights; the Money Block in the
// middle, the Upgrade Station and Shop Terminal beside it, four lit pads for Cash Generators.
{
  const S = [15, 9, 15]; const cells = new Map(); const set = (x, y, z, n) => cells.set(`${x},${y},${z}`, n ? { name: n } : null);
  for (let x = 0; x < 15; x++) for (let z = 0; z < 15; z++) {
    set(x, 0, z, (x + z) % 2 ? 'minecraft:smooth_quartz' : 'minecraft:quartz_bricks');
    for (let y = 1; y <= 6; y++) {
      const edge = x === 0 || x === 14 || z === 0 || z === 14; const corner = (x === 0 || x === 14) && (z === 0 || z === 14);
      if (!edge) { set(x, y, z, 'minecraft:air'); continue; }
      const win = (y === 3 || y === 4) && !corner && ((x === 0 || x === 14) ? z % 3 !== 0 : x % 3 !== 0);
      set(x, y, z, corner ? 'minecraft:gold_block' : y === 1 ? 'minecraft:quartz_bricks' : y === 6 ? 'minecraft:gold_block' : win ? 'minecraft:glass' : 'minecraft:white_concrete');
    }
    set(x, 7, z, (x % 4 === 2 && z % 4 === 2) ? 'minecraft:glowstone' : (x > 2 && x < 12 && z > 2 && z < 12) ? 'minecraft:glass' : 'minecraft:white_concrete');
    if (x === 0 || x === 14 || z === 0 || z === 14) set(x, 8, z, (x + z) % 2 ? 'minecraft:gold_block' : null);
  }
  for (const y of [1, 2, 3]) for (const x of [6, 7, 8]) set(x, y, 14, 'minecraft:air'); // the door
  set(7, 1, 7, MONEY_BLOCK); set(4, 1, 7, UPGRADE); set(10, 1, 7, SHOP); set(4, 1, 13, EXIT); // (the Exit beside the door)
  for (const [x, z] of [[3, 3], [11, 3], [3, 11], [11, 11]]) { set(x, 0, z, 'minecraft:emerald_block'); }
  for (let z = 8; z <= 13; z++) set(7, 0, z, 'minecraft:gold_block');
  const out = join(BP, 'structures', NS, 'starter_house.mcstructure'); mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, writeStructure(S, (x, y, z) => cells.get(`${x},${y},${z}`) ?? undefined));
}
// A floor for the top of the house: the same walls, a ladder hole at the corner, four lit pads, and a ready ore line
// (an Iron Dropper, conveyors and a Cash Collector) along the back.
{
  const S = [15, 9, 15]; const cells = new Map(); const set = (x, y, z, n, states) => cells.set(`${x},${y},${z}`, n ? { name: n, ...(states ? { states } : {}) } : null);
  for (let x = 0; x < 15; x++) for (let z = 0; z < 15; z++) {
    set(x, 0, z, (x + z) % 2 ? 'minecraft:smooth_quartz' : 'minecraft:quartz_bricks');
    for (let y = 1; y <= 6; y++) {
      const edge = x === 0 || x === 14 || z === 0 || z === 14; const corner = (x === 0 || x === 14) && (z === 0 || z === 14);
      if (!edge) { set(x, y, z, 'minecraft:air'); continue; }
      const win = (y === 3 || y === 4) && !corner && ((x === 0 || x === 14) ? z % 3 !== 0 : x % 3 !== 0);
      set(x, y, z, corner || y === 6 ? 'minecraft:gold_block' : y === 1 ? 'minecraft:quartz_bricks' : win ? 'minecraft:glass' : 'minecraft:white_concrete');
    }
    set(x, 7, z, (x % 4 === 2 && z % 4 === 2) ? 'minecraft:glowstone' : (x > 2 && x < 12 && z > 2 && z < 12) ? 'minecraft:glass' : 'minecraft:white_concrete');
    if (x === 0 || x === 14 || z === 0 || z === 14) set(x, 8, z, (x + z) % 2 ? 'minecraft:gold_block' : 'minecraft:air'); else set(x, 8, z, 'minecraft:air');
  }
  set(1, 0, 1, ELEVATOR);
  for (const [x, z] of [[3, 3], [11, 3], [7, 3], [7, 7]]) set(x, 0, z, 'minecraft:emerald_block');
  set(3, 1, 11, DROPPERS[0][0], { 'minecraft:cardinal_direction': 'east' });
  for (let x = 4; x <= 10; x++) set(x, 1, 11, CONVEYOR, { 'minecraft:cardinal_direction': 'east' });
  set(11, 1, 11, COLLECTOR);
  const out = join(BP, 'structures', NS, 'floor.mcstructure'); mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, writeStructure(S, (x, y, z) => cells.get(`${x},${y},${z}`) ?? undefined));
}
mkdirSync(join(RP, 'texts'), { recursive: true }); writeFileSync(join(RP, 'texts', 'languages.json'), '["en_US"]\n');
writeFileSync(join(RP, 'texts', 'en_US.lang'), ['pack.name=Tycoon', `tile.${MONEY_BLOCK}.name=Money Block`, `tile.${GOLDEN_BLOCK}.name=Golden Money Block`, `tile.${UPGRADE}.name=Upgrade Station`, `tile.${SHOP}.name=Shop Terminal`, `tile.${EXIT}.name=Exit (back to your world)`, `tile.${ELEVATOR}.name=Elevator`, `tile.${CONVEYOR}.name=Conveyor`, `tile.${UPGRADER}.name=Ore Upgrader`, `tile.${COLLECTOR}.name=Cash Collector`, ...DROPPERS.map(([b, n]) => `tile.${b}.name=${n}`), `tile.${GENERATOR}.name=Cash Generator`].join('\n') + '\n');
for (const dir of [BP, RP]) { const icon = ART.canvas(64); const mb = art((x, y) => { if (y % 5 === 0) return cash[1]; if (glyph(DOLLAR, 6, 5, x, y)) return R({ h: 110, s: 0.5, l: 0.85, spread: 0.3 })[4]; return cash[3]; }); for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) icon.set(x, y, mb.get(x >> 2, y >> 2)); writeFileSync(join(dir, 'pack_icon.png'), png(icon)); }
// The menus: the shared Command Center style (tiles and cards; scripts/cc-form-ui.mjs), the same in every pack.
writeFormUI(RP);
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const files = [...walk(BP), ...walk(RP)].map((p) => relative(ROOT, p)).sort();
json(join(ROOT, 'files.json'), { name: 'Tycoon', file: 'Tycoon.mcaddon', version: VERSION.join('.'), minGame: MIN_ENGINE.join('.'), items, names, blocks: [MONEY_BLOCK, GOLDEN_BLOCK, UPGRADE, SHOP, GENERATOR, CONVEYOR, UPGRADER, COLLECTOR, ...DROPPERS.map(([b]) => b), ELEVATOR, EXIT], recipes, files });
console.log(`tycoon: ${items.length} items, ${5 + 5 + DROPPERS.length} blocks, ${recipes.length} recipes, ${files.length} files`);
