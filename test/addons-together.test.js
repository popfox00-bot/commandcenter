// The two Bedrock add-ons side by side in one world (Ore Finder & Spawner Locator, Superheroes): no pack
// ids, item, block or recipe names, files or texture keys in common; both scripts running together in the stand-in
// for Minecraft's script API, each doing its own job without getting in the other's way.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { register } from 'node:module';
import { pathToFileURL } from 'node:url';

const ADDONS = resolve(import.meta.dirname, '../web/apps/minecraft/addons');
const read = (a, p) => JSON.parse(readFileSync(join(ADDONS, a, p), 'utf8'));
const A = 'ore-finder'; const B = 'enderite';

test('nothing in common: pack ids, item and block names, recipe ids, texture keys; one changes the HUD', () => {
  const uuids = (a) => [read(a, 'BP/manifest.json'), read(a, 'RP/manifest.json')].flatMap((m) => [m.header.uuid, ...m.modules.map((x) => x.uuid)]);
  const both = [...uuids(A), ...uuids(B)]; assert.equal(new Set(both).size, both.length);
  const ia = read(A, 'files.json').items; const ib = read(B, 'files.json').items;
  assert.deepEqual(ia.filter((i) => ib.includes(i)), []);
  assert.ok(ia.every((i) => i.startsWith('miningplus:')) && ib.every((i) => i.startsWith('superhero:')), 'each in its own namespace');
  const recipeIds = (a) => read(a, 'files.json').files.filter((f) => f.startsWith('BP/recipes/')).map((f) => Object.values(read(a, f)).find((v) => v?.description)?.description.identifier);
  const ra = recipeIds(A); const rb = recipeIds(B); assert.deepEqual(ra.filter((r) => rb.includes(r)), []);
  const ta = Object.keys(read(A, 'RP/textures/item_texture.json').texture_data); const tb = Object.keys(read(B, 'RP/textures/item_texture.json').texture_data);
  assert.deepEqual(ta.filter((t) => tb.includes(t)), []);
  assert.equal(read(A, 'files.json').files.some((f) => f.startsWith('RP/ui/hud')), false, 'only one pack changes the HUD');
  assert.equal(readFileSync(join(ADDONS, A, 'RP/ui/server_form.json'), 'utf8'), readFileSync(join(ADDONS, B, 'RP/ui/server_form.json'), 'utf8'), 'the shared menu style: byte for byte the same in both');
});

// ---------- both scripts in one world ----------

const fakeUrl = pathToFileURL(resolve(import.meta.dirname, 'helpers/fake-minecraft.js')).href;
register(`data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, n) { if (s.startsWith('@minecraft/')) return { url: ${JSON.stringify(fakeUrl)}, shortCircuit: true }; return n(s, c); }`)}`);
const mc = await import(fakeUrl);
await import(pathToFileURL(join(ADDONS, A, 'BP/scripts/main.js')).href);
await import(pathToFileURL(join(ADDONS, B, 'BP/scripts/main.js')).href);
const { world, system, debugDrawer, Dimension, Player, ItemStack } = mc;

test('together: an Ore Finder outlines diamonds while Doom armor works (night vision, speed, colored armor bar), and a Doom Pickaxe\'s 3 × 3 runs', () => {
  const dim = new Dimension('together');
  for (const [x, y, z] of [[4, 0, 0], [5, 0, 0]]) dim.setBlock(x, y, z, 'minecraft:diamond_ore');
  const p = new Player(dim, { x: 0.5, y: 0, z: 0.5 });
  p.gear.Head = new ItemStack('superhero:doom_helmet'); p.gear.Legs = new ItemStack('superhero:doom_leggings');
  p.hand = new ItemStack('miningplus:diamond_finder');
  system.tick(10);
  world.afterEvents.playerSwingStart.fire({ player: p, heldItemStack: p.hand });
  assert.equal(debugDrawer.shapes.filter((s) => s.bound).length, 2, 'the finder outlined both');
  assert.equal(debugDrawer.shapes.filter((s) => s.text != null && s.depthTest === false).length, 2, 'with markers seen through stone');
  assert.equal(p.hand.getComponent('minecraft:durability').damage, 50, 'one use worn off its bar');
  assert.ok(p.getEffect('night_vision')); assert.ok(Math.abs(p.movement.currentValue - 0.15) < 1e-9);
  assert.equal(p.titles.at(-1), `ENDARMOR:${'D'.repeat(9)}${'0'.repeat(11)}`, 'the armor bar: 9 points in Doom green (helmet 3, leggings 6)');
  // Swinging a Doom Pickaxe isn't taken for a finder; its 3 × 3 still mines.
  p.hand = new ItemStack('superhero:doom_pickaxe'); p.view = { x: 1, y: 0, z: 0 }; system.tick(10);
  const shapes = debugDrawer.shapes.length;
  world.afterEvents.playerSwingStart.fire({ player: p, heldItemStack: p.hand });
  assert.equal(debugDrawer.shapes.length, shapes, 'no outlines from a pickaxe');
  dim.setBlock(10, 0, 0, 'minecraft:air');
  world.afterEvents.playerBreakBlock.fire({ player: p, block: dim.getBlock({ x: 10, y: 0, z: 0 }), brokenBlockPermutation: { type: { id: 'minecraft:stone' } }, itemStackBeforeBreak: p.hand });
  assert.equal(dim.commands.filter((c) => c.endsWith('air destroy')).length, 8);
});

test('together: a Spawner Locator is set on a fortress spawner while wearing Doom armor; both packs\' messages and markers stay their own', () => {
  const dim = new Dimension('together-nether');
  dim.setBlock(0, 70, 0, 'minecraft:mob_spawner');
  for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) dim.setBlock(x, 69, z, 'minecraft:nether_brick');
  const p = new Player(dim, { x: 3, y: 70, z: 0 });
  for (const [slot, piece] of [['Head', 'helmet'], ['Chest', 'chestplate'], ['Legs', 'leggings'], ['Feet', 'boots']]) p.gear[slot] = new ItemStack(`superhero:doom_${piece}`);
  p.hand = new ItemStack('miningplus:spawner_locator'); system.tick(20);
  world.afterEvents.entityHitBlock.fire({ damagingEntity: p, hitBlock: dim.getBlock({ x: 0, y: 70, z: 0 }) });
  assert.equal(p.hand.typeId, 'miningplus:blaze_spawner_locator');
  system.tick(4);
  assert.equal(p.waypoints.length, 1, 'the locator\'s marker');
  assert.match(p.titles.at(-1), /^ENDARMOR:D{20}$/, 'the Doom armor bar');
  const ev = { hurtEntity: p, damageSource: { cause: 'entityAttack' }, damage: 10, cancel: false }; world.beforeEvents.entityHurt.fire(ev);
  assert.ok(Math.abs(ev.damage - 10 / 1.4375) < 1e-9, 'the armor still resists');
});

// ---------- one pack from several (Behavior Packs → "One pack from several") ----------
import { mixPacks } from '../web/apps/minecraft/addon-mix.js';

test('one pack from several: the chosen packs merged into one behavior and one resource pack (scripts each in a folder, started by one main.js; texture lists, block sounds and names merged; new manifests, the same ids for the same choice); every pack\'s script running from it', async () => {
  const load = (dir) => { const info = read(dir, 'files.json'); return { a: { dir, title: info.name }, info, files: info.files.map((f) => ({ path: f, bytes: new Uint8Array(readFileSync(join(ADDONS, dir, f))) })) }; };
  const all = ['ore-finder', 'enderite', 'vanilla-plus', 'structures', 'machines'].map(load);
  const entries = await mixPacks(all); const byName = new Map(entries.map((e) => [e.name, e.bytes])); const txt = (n) => new TextDecoder().decode(byName.get(n));
  const bp = JSON.parse(txt('Command Center Mix BP/manifest.json')); const rp = JSON.parse(txt('Command Center Mix RP/manifest.json'));
  assert.equal(bp.dependencies[0].uuid, rp.header.uuid); assert.equal(rp.dependencies[0].uuid, bp.header.uuid);
  assert.deepEqual(bp.dependencies.slice(1).map((d) => d.module_name).sort(), ['@minecraft/debug-utilities', '@minecraft/server', '@minecraft/server-ui']);
  assert.match(bp.header.description, /Mining Plus .*Machines \d/);
  const mine = new Set(all.flatMap((x) => ['BP', 'RP'].flatMap((k) => { const m = read(x.a.dir, `${k}/manifest.json`); return [m.header.uuid, ...m.modules.map((y) => y.uuid)]; })));
  assert.ok([bp.header.uuid, rp.header.uuid].every((u) => !mine.has(u)), 'its own ids');
  const again = JSON.parse(new TextDecoder().decode((await mixPacks(all)).find((e) => e.name.endsWith('BP/manifest.json')).bytes)); assert.equal(again.header.uuid, bp.header.uuid, 'the same choice: the same pack');
  const two = JSON.parse(new TextDecoder().decode((await mixPacks(all.slice(2, 4))).find((e) => e.name.endsWith('BP/manifest.json')).bytes)); assert.notEqual(two.header.uuid, bp.header.uuid, 'another choice: another pack');
  assert.equal(txt('Command Center Mix BP/scripts/main.js').match(/^import '\.\/[a-z-]+\/main\.js';$/gm).length, 5);
  const items = JSON.parse(txt('Command Center Mix RP/textures/item_texture.json')).texture_data;
  for (const x of all) for (const k of Object.keys(read(x.a.dir, 'RP/textures/item_texture.json').texture_data)) assert.ok(k in items, k);
  assert.ok('machines:power_cable' in JSON.parse(txt('Command Center Mix RP/blocks.json')) && 'vplus:sprinkler' in JSON.parse(txt('Command Center Mix RP/blocks.json')));
  assert.match(txt('Command Center Mix RP/texts/en_US.lang'), /tile\.machines:generator\.name=Generator/); assert.equal(txt('Command Center Mix RP/texts/en_US.lang').match(/^pack\.name=/gm).length, 1);
  assert.ok(byName.has('Command Center Mix BP/blocks/power_cable.json') && byName.has('Command Center Mix BP/scripts/vanilla-plus/icons.js'));
  // Its scripts, written out and started (in a process of their own, with the stand-in): all five load from one main.js.
  const { mkdtempSync, mkdirSync, writeFileSync } = await import('node:fs'); const { tmpdir } = await import('node:os'); const { dirname } = await import('node:path'); const { execFileSync } = await import('node:child_process');
  const dir = mkdtempSync(join(tmpdir(), 'cc-mix-'));
  for (const [n, b] of byName) if (n.startsWith('Command Center Mix BP/scripts/')) { const f = join(dir, n.slice('Command Center Mix BP/'.length)); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, b); }
  const run = `import { register } from 'node:module'; register('data:text/javascript,' + encodeURIComponent('export async function resolve(s, c, n) { if (s.startsWith("@minecraft/")) return { url: ${JSON.stringify(fakeUrl)}, shortCircuit: true }; return n(s, c); }')); const mc = await import(${JSON.stringify(fakeUrl)}); await import(${JSON.stringify(pathToFileURL(join(dir, 'scripts/main.js')).href)}); console.log('started', mc.system.intervals.length);`;
  const said = execFileSync(process.execPath, ['--input-type=module', '-e', run], { encoding: 'utf8', timeout: 60000 });
  assert.match(said, /^started \d+/m); assert.ok(Number(said.match(/started (\d+)/)[1]) > 10, 'every pack\'s timers running');
});

test('one pack from Superheroes and the Minimap: both change the HUD, so their hud_screen.json files are merged (the armor bar and the minimap both kept)', async () => {
  const load = (dir) => { const info = read(dir, 'files.json'); return { a: { dir, title: info.name }, info, files: info.files.map((f) => ({ path: f, bytes: new Uint8Array(readFileSync(join(ADDONS, dir, f))) })) }; };
  const entries = await mixPacks([load('enderite'), load('minimap')]);
  const hud = JSON.parse(new TextDecoder().decode(entries.find((e) => e.name === 'Command Center Mix RP/ui/hud_screen.json').bytes));
  assert.ok(hud.superhero_armor_bar && hud.cc_minimap, 'both kept'); assert.equal(hud.hud_title_text.modifications.length, 2, 'both packs\' changes to the title, one after the other');
  assert.ok(entries.some((e) => e.name === 'Command Center Mix RP/font/glyph_E1.png'));
});

test('every pack at once makes one pack: files two packs both have, differently (both elevator blocks, both collector textures), kept, the later one moved into its pack\'s folder with its own mentions of it following', async () => {
  const dirs = ['ore-finder', 'enderite', 'vanilla-plus', 'structures', 'machines', 'tycoon', 'minimap'];
  const load = (dir) => { const info = read(dir, 'files.json'); return { a: { dir, title: info.name }, info, files: info.files.map((f) => ({ path: f, bytes: new Uint8Array(readFileSync(join(ADDONS, dir, f))) })) }; };
  const entries = await mixPacks(dirs.map(load)); const names = new Set(entries.map((e) => e.name)); const text = (n) => new TextDecoder().decode(entries.find((e) => e.name === n).bytes);
  assert.ok(names.has('Command Center Mix BP/blocks/elevator.json') && names.has('Command Center Mix BP/blocks/tycoon/elevator.json'), 'both elevators');
  assert.match(text('Command Center Mix BP/blocks/tycoon/elevator.json'), /tycoon:elevator/);
  const terrain = JSON.parse(text('Command Center Mix RP/textures/terrain_texture.json')).texture_data;
  assert.equal(terrain.tycoon_collector_top.textures, 'textures/blocks/tycoon/collector_top'); assert.ok(names.has('Command Center Mix RP/textures/blocks/tycoon/collector_top.png'));
  assert.equal(terrain.machines_collector_top?.textures ?? 'textures/blocks/collector_top', 'textures/blocks/collector_top', 'the first pack\'s left where it was');
  for (const d of dirs) assert.match(text('Command Center Mix BP/scripts/main.js'), new RegExp(`import './${d}/main.js'`));
});

test('every chat command the packs add works without cheats (Bedrock\'s custom commands need cheats unless told otherwise, and say "Unknown command" in a survival world)', () => {
  const dirs = ['ore-finder', 'enderite', 'vanilla-plus', 'structures', 'machines', 'tycoon', 'minimap']; let n = 0;
  for (const d of dirs) for (const f of read(d, 'files.json').files.filter((x) => x.startsWith('BP/scripts/') && x.endsWith('.js'))) {
    const src = readFileSync(join(ADDONS, d, f), 'utf8'); const calls = src.match(/registerCommand\(\{[^}]*/g) ?? [];
    for (const c of calls) { n++; assert.match(c, /cheatsRequired: false/, `${d}/${f}: ${c.slice(0, 60)}`); }
  }
  assert.ok(n >= 9, 'instructions in every pack, /tycoon, /minimap');
});

test('the shared menu style: every pack carries the same file, and one pack made from them all carries it once', async () => {
  const dirs = ['ore-finder', 'enderite', 'vanilla-plus', 'structures', 'machines', 'tycoon', 'minimap'];
  const files = dirs.map((d) => readFileSync(join(ADDONS, d, 'RP/ui/server_form.json'), 'utf8')); assert.equal(new Set(files).size, 1, 'byte for byte the same');
  const load = (dir) => { const info = read(dir, 'files.json'); return { a: { dir, title: info.name }, info, files: info.files.map((f) => ({ path: f, bytes: new Uint8Array(readFileSync(join(ADDONS, dir, f))) })) }; };
  const e = await mixPacks(dirs.map(load)); const ui = JSON.parse(new TextDecoder().decode(e.find((x) => x.name.endsWith('RP/ui/server_form.json')).bytes));
  assert.equal(ui.long_form_scrolling_content.modifications.length, 1, 'once');
});

test('every chat command in every pack shares one namespace (cc:): Minecraft refuses an add-on\'s command in a namespace other than its first, which is how /tycoon, /lair and /minimap went missing', () => {
  const dirs = ['ore-finder', 'enderite', 'vanilla-plus', 'structures', 'machines', 'tycoon', 'minimap']; const names = [];
  for (const d of dirs) for (const f of read(d, 'files.json').files.filter((x) => x.startsWith('BP/scripts/') && x.endsWith('.js'))) {
    const src = readFileSync(join(ADDONS, d, f), 'utf8');
    for (const m of src.matchAll(/register(?:Command\(\{ name|Enum\()[:(]?\s*'([a-z_]+:[a-z_]+)'/g)) names.push(m[1]);
  }
  assert.ok(names.includes('cc:tycoon') && names.includes('cc:lair') && names.includes('cc:minimap') && names.includes('cc:instructions'), names.join(', '));
  assert.deepEqual([...new Set(names.map((n) => n.split(':')[0]))], ['cc']);
});

test('a pack needing a beta script module is known (it goes beside the mix, not in it): only the Ore Finder', async () => {
  const { needsBeta } = await import('../web/apps/minecraft/addon-mix.js');
  const dirs = ['ore-finder', 'enderite', 'vanilla-plus', 'structures', 'machines', 'tycoon', 'minimap'];
  const load = (dir) => ({ files: [{ path: 'BP/manifest.json', bytes: new Uint8Array(readFileSync(join(ADDONS, dir, 'BP/manifest.json'))) }] });
  assert.deepEqual(dirs.filter((d) => needsBeta(load(d))), ['ore-finder']);
});

test('every crafting recipe in every pack has an unlock (Minecraft drops a 1.20.10+ recipe without one, as filament and the feeder were)', () => {
  const dirs = ['ore-finder', 'enderite', 'vanilla-plus', 'structures', 'machines', 'tycoon', 'minimap']; let n = 0;
  for (const d of dirs) for (const f of read(d, 'files.json').files.filter((x) => x.startsWith('BP/recipes/'))) {
    const r = read(d, f); const body = r['minecraft:recipe_shaped'] ?? r['minecraft:recipe_shapeless']; if (!body) continue;
    assert.ok(Array.isArray(body.unlock) && body.unlock.length, `${d}/${f}: no unlock`); n++;
  }
  assert.ok(n > 250, `${n} recipes checked`);
});
