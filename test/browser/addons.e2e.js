// Minecraft → Behavior Packs → Ready to download: the Mining Plus add-on's card, and its .mcaddon (both
// packs, as Minecraft imports them).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, resolve, extname } from 'node:path';
import { chromium } from 'playwright';

const WEB = resolve(import.meta.dirname, '../../web');
const BASE = '/commandcenter/web/';
const TYPES = { '.html': 'text/html', '.json': 'application/json', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
let server; let browser; let origin;
before(async () => {
  server = createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const rel = path.startsWith(BASE) ? path.slice(BASE.length) || 'index.html' : null;
    try { res.writeHead(200, { 'content-type': TYPES[extname(rel)] ?? 'application/octet-stream' }).end(await readFile(join(WEB, rel))); } catch { res.writeHead(404).end(); }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  origin = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined });
});
after(async () => { await browser?.close(); server?.close(); });
import { readZip } from '../../web/lib/zip.js';

test('Behavior Packs: the Mining Plus card (recipes, how to use, install); Download gives a .mcaddon with both packs (the finders and the new metals)', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
  const page = await context.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
  await page.goto(`${origin}${BASE}#/mcbehavior`);
  const card = page.getByRole('region', { name: 'Mining Plus' });
  await card.waitFor();
  await card.getByText('Recipes (crafting table)').click();
  await card.getByText(/a nether star in the middle, diamonds above, below, left and right, blaze rods in the corners/).waitFor();
  await card.getByText(/1 Rutile Ingot and 1 Ilmenite Ingot/).waitFor();
  await card.locator('summary', { hasText: 'Tiers, stats and ore depths' }).click(); await card.getByRole('table', { name: 'Ore depths' }).waitFor(); await card.getByRole('table', { name: 'Armor' }).waitFor();
  assert.equal(await card.getByRole('table', { name: 'Tools' }).getByRole('row').count(), 8, 'a head row and 7 tiers, Diamond up');
  await card.getByText('Install and turn it on').click();
  await card.getByText(/Beta APIs/).waitFor();
  const dl = page.waitForEvent('download');
  await card.getByRole('button', { name: /Download \.mcaddon/ }).click();
  const file = await dl;
  assert.equal(file.suggestedFilename(), 'Mining-Plus.mcaddon');
  const entries = await readZip(new Uint8Array(await readFile(await file.path())));
  const names = entries.map((e) => e.name);
  for (const need of ['Mining Plus BP/manifest.json', 'Mining Plus RP/manifest.json', 'Mining Plus BP/scripts/main.js', 'Mining Plus BP/scripts/metals-main.js', 'Mining Plus BP/recipes/search_beacon.json', 'Mining Plus RP/textures/items/zombie_spawner_locator.png', 'Mining Plus BP/items/diamond_finder.json', 'Mining Plus BP/items/titanium_pickaxe.json', 'Mining Plus BP/blocks/rutile_ore.json', 'Mining Plus RP/textures/models/armor/titanium_1.png']) assert.ok(names.includes(need), need);
  const bp = JSON.parse(new TextDecoder().decode(entries.find((e) => e.name === 'Mining Plus BP/manifest.json').bytes));
  assert.match(bp.header.name, /^Mining Plus v\d+\.\d+\.\d+$/, 'its version in its name');
  await card.getByText(/saved: open it to add both packs/).waitFor();
  assert.deepEqual(errors, []);
  await context.close();
});

test('Behavior Packs: the Superheroes card (built on Doom & Vibranium); its .mcaddon has both packs (blocks, ore generation, the heroes\' armor, the HUD layer)', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
  const page = await context.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
  await page.goto(`${origin}${BASE}#/mcbehavior`);
  const card = page.getByRole('region', { name: 'Superheroes' });
  await card.waitFor();
  await card.getByText('How to use').click();
  await card.getByText(/Iron Man \(a full Hyperforged Steel suit\)/).waitFor();
  const dl = page.waitForEvent('download');
  await card.getByRole('button', { name: /Download \.mcaddon/ }).click();
  const file = await dl;
  assert.equal(file.suggestedFilename(), 'Superheroes.mcaddon');
  const names = (await readZip(new Uint8Array(await readFile(await file.path())))).map((e) => e.name);
  for (const need of ['Superheroes BP/manifest.json', 'Superheroes RP/manifest.json', 'Superheroes BP/scripts/main.js', 'Superheroes BP/blocks/vibranium_ore.json', 'Superheroes BP/feature_rules/vibranium_ore_rule.json', 'Superheroes RP/attachables/doom_chestplate.json', 'Superheroes RP/ui/hud_screen.json', 'Superheroes RP/textures/models/armor/hyperforged_1.png', 'Superheroes BP/recipes/hyperforged_steel_block_forged.json', 'Superheroes BP/items/captain_shield.json', 'Superheroes RP/models/blocks/ore.geo.json']) assert.ok(names.includes(need), need);
  assert.deepEqual(errors, []);
  await context.close();
});

test('Behavior Packs: the Vanilla Plus card; its .mcaddon has both packs (the backpack entity, waystones, the script)', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
  const page = await context.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
  await page.goto(`${origin}${BASE}#/mcbehavior`);
  const card = page.getByRole('region', { name: 'Vanilla Plus' });
  await card.waitFor();
  await card.getByText('How to use').click();
  await card.getByText(/Vein miner: sneak while mining/).waitFor();
  const dl = page.waitForEvent('download');
  await card.getByRole('button', { name: /Download \.mcaddon/ }).click();
  const file = await dl;
  assert.equal(file.suggestedFilename(), 'Vanilla-Plus.mcaddon');
  const names = (await readZip(new Uint8Array(await readFile(await file.path())))).map((e) => e.name);
  for (const need of ['Vanilla Plus BP/manifest.json', 'Vanilla Plus RP/manifest.json', 'Vanilla Plus BP/scripts/main.js', 'Vanilla Plus BP/entities/backpack.json', 'Vanilla Plus BP/blocks/waystone.json', 'Vanilla Plus RP/entity/backpack.entity.json']) assert.ok(names.includes(need), need);
  assert.deepEqual(errors, []);
  await context.close();
});

test('Behavior Packs: the Structures card; its .mcaddon has both packs (the wand, the script)', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
  const page = await context.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
  await page.goto(`${origin}${BASE}#/mcbehavior`);
  const card = page.getByRole('region', { name: 'Structures' });
  await card.waitFor(); await card.getByText('How to use').click(); await card.getByText(/Redstone: every block/).waitFor();
  const dl = page.waitForEvent('download'); await card.getByRole('button', { name: /Download \.mcaddon/ }).click(); const file = await dl;
  assert.equal(file.suggestedFilename(), 'Structures.mcaddon');
  const names = (await readZip(new Uint8Array(await readFile(await file.path())))).map((e) => e.name);
  for (const need of ['Structures BP/manifest.json', 'Structures RP/manifest.json', 'Structures BP/scripts/main.js', 'Structures BP/items/builders_wand.json']) assert.ok(names.includes(need), need);
  assert.deepEqual(errors, []); await context.close();
});

test('Behavior Packs: the Machines card; its .mcaddon has both packs (the printer, the generator, the script)', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
  const page = await context.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
  await page.goto(`${origin}${BASE}#/mcbehavior`);
  const card = page.getByRole('region', { name: 'Machines' });
  await card.waitFor(); await card.getByText('How to use').click(); await card.getByText(/only works with a charged Battery/).waitFor();
  const dl = page.waitForEvent('download'); await card.getByRole('button', { name: /Download \.mcaddon/ }).click(); const file = await dl;
  assert.equal(file.suggestedFilename(), 'Machines.mcaddon');
  const names = (await readZip(new Uint8Array(await readFile(await file.path())))).map((e) => e.name);
  for (const need of ['Machines BP/manifest.json', 'Machines RP/manifest.json', 'Machines BP/scripts/main.js', 'Machines BP/blocks/3d_printer.json', 'Machines BP/blocks/generator.json', 'Machines BP/recipes/raw_material_filament.json', 'Machines BP/blocks/battery.json', 'Machines BP/blocks/quarry.json']) assert.ok(names.includes(need), need);
  assert.deepEqual(errors, []); await context.close();
});

test('Behavior Packs: one pack from several: tick some, and the .mcaddon is ONE behavior and resource pack made from just those (the choice remembered)', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
  const page = await context.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
  await page.goto(`${origin}${BASE}#/mcbehavior`);
  const card = page.getByRole('region', { name: 'One pack from several' }); await card.waitFor();
  await card.getByRole('checkbox', { name: 'Mining Plus' }).uncheck(); await card.getByRole('checkbox', { name: 'Superheroes' }).uncheck(); await card.getByRole('checkbox', { name: 'Structures' }).uncheck(); await card.getByRole('checkbox', { name: 'Tycoon' }).uncheck(); await card.getByRole('checkbox', { name: 'Minimap' }).uncheck();
  const dl = page.waitForEvent('download'); await card.getByRole('button', { name: /Download as one \.mcaddon/ }).click(); const file = await dl;
  assert.equal(file.suggestedFilename(), 'Command-Center-Mix.mcaddon');
  const entries = await readZip(new Uint8Array(await readFile(await file.path()))); const names = entries.map((e) => e.name);
  assert.deepEqual([...new Set(names.map((n) => n.split('/')[0]))].sort(), ['Command Center Mix BP', 'Command Center Mix RP']);
  for (const need of ['Command Center Mix BP/scripts/main.js', 'Command Center Mix BP/scripts/vanilla-plus/main.js', 'Command Center Mix BP/scripts/machines/main.js', 'Command Center Mix BP/blocks/generator.json']) assert.ok(names.includes(need), need);
  assert.ok(!names.some((n) => /scripts\/(ore-finder|enderite|structures)\//.test(n)), 'only the ticked packs');
  await card.getByText(/Command-Center-Mix\.mcaddon saved \(Vanilla Plus, Machines\)/).waitFor();
  await page.reload(); await page.getByRole('region', { name: 'One pack from several' }).waitFor();
  assert.equal(await page.getByRole('checkbox', { name: 'Mining Plus' }).isChecked(), false, 'remembered');
  assert.deepEqual(errors, []); await context.close();
});

test('Behavior Packs: one pack from several, everything but Superheroes and Tycoon: Mining Plus (it needs Beta APIs) is kept a pack of its own in the same download, so the mix itself needs no experiment', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
  const page = await context.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
  await page.goto(`${origin}${BASE}#/mcbehavior`);
  const card = page.getByRole('region', { name: 'One pack from several' }); await card.waitFor();
  const boxes = card.getByRole('checkbox'); for (let i = 0; i < await boxes.count(); i++) await boxes.nth(i).check();
  await card.getByRole('checkbox', { name: 'Superheroes' }).uncheck(); await card.getByRole('checkbox', { name: 'Tycoon' }).uncheck();
  const dl = page.waitForEvent('download'); await card.getByRole('button', { name: /Download as one \.mcaddon/ }).click(); const file = await dl;
  const entries = await readZip(new Uint8Array(await readFile(await file.path()))); const names = entries.map((e) => e.name);
  const tops = [...new Set(names.map((n) => n.split('/')[0]))]; assert.equal(tops.length, 4, tops.join(', ')); assert.ok(tops.includes('Command Center Mix BP'));
  const mixMan = JSON.parse(new TextDecoder().decode(entries.find((e) => e.name === 'Command Center Mix BP/manifest.json').bytes));
  assert.ok(!mixMan.dependencies.some((d) => /beta/.test(String(d.version ?? ''))), 'the mix: stable modules only');
  for (const d of ['vanilla-plus', 'structures', 'machines', 'minimap']) assert.ok(names.includes(`Command Center Mix BP/scripts/${d}/main.js`), d);
  assert.ok(!names.some((n) => /Mix BP\/scripts\/(ore-finder|enderite|tycoon)\//.test(n)));
  const ore = tops.find((t) => t.endsWith(' BP') && !t.startsWith('Command Center Mix')); assert.ok(names.includes(`${ore}/scripts/main.js`), 'Mining Plus whole, apart'); assert.equal(ore, 'Mining Plus BP');
  await card.getByText(/kept apart: it needs the Beta APIs experiment/).waitFor();
  assert.deepEqual(errors, []); await context.close();
});

test('Behavior Packs: the Tycoon card; its .mcaddon has both packs (the money block, the starter house, the script)', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
  const page = await context.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
  await page.goto(`${origin}${BASE}#/mcbehavior`);
  const card = page.getByRole('region', { name: 'Tycoon' });
  await card.waitFor(); await card.getByText('How to use').click(); await card.getByText(/mine the Money Block/).first().waitFor();
  const dl = page.waitForEvent('download'); await card.getByRole('button', { name: /Download \.mcaddon/ }).click(); const file = await dl;
  assert.equal(file.suggestedFilename(), 'Tycoon.mcaddon');
  const names = (await readZip(new Uint8Array(await readFile(await file.path())))).map((e) => e.name);
  for (const need of ['Tycoon BP/manifest.json', 'Tycoon RP/manifest.json', 'Tycoon BP/scripts/main.js', 'Tycoon BP/blocks/money_block.json', 'Tycoon BP/structures/tycoon/starter_house.mcstructure']) assert.ok(names.includes(need), need);
  assert.deepEqual(errors, []); await context.close();
});

test('Behavior Packs: the Minimap card; its .mcaddon has both packs (the font page, the HUD, the script)', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
  const page = await context.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
  await page.goto(`${origin}${BASE}#/mcbehavior`);
  const card = page.getByRole('region', { name: 'Minimap' }); await card.waitFor(); await card.getByText('How to use').click(); await card.getByText(/always in the upper left/).waitFor();
  const dl = page.waitForEvent('download'); await card.getByRole('button', { name: /Download \.mcaddon/ }).click(); const file = await dl;
  assert.equal(file.suggestedFilename(), 'Minimap.mcaddon');
  const names = (await readZip(new Uint8Array(await readFile(await file.path())))).map((e) => e.name);
  for (const need of ['Minimap BP/manifest.json', 'Minimap RP/manifest.json', 'Minimap BP/scripts/main.js', 'Minimap RP/font/glyph_E1.png', 'Minimap RP/ui/hud_screen.json']) assert.ok(names.includes(need), need);
  assert.deepEqual(errors, []); await context.close();
});

test('Behavior Packs: one pack from several with EVERY pack ticked downloads (packs sharing a file name, like two elevators, still go together)', async () => {
  const context = await browser.newContext({ viewport: { width: 1170, height: 900 }, acceptDownloads: true });
  const page = await context.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
  await page.goto(`${origin}${BASE}#/mcbehavior`);
  const card = page.getByRole('region', { name: 'One pack from several' }); await card.waitFor();
  const boxes = card.getByRole('checkbox'); const n = await boxes.count(); assert.ok(n >= 7); for (let i = 0; i < n; i++) await boxes.nth(i).check();
  const dl = page.waitForEvent('download'); await card.getByRole('button', { name: /Download as one \.mcaddon/ }).click(); const file = await dl;
  const names = (await readZip(new Uint8Array(await readFile(await file.path())))).map((e) => e.name);
  for (const need of ['Command Center Mix BP/blocks/elevator.json', 'Command Center Mix BP/blocks/tycoon/elevator.json', 'Command Center Mix BP/scripts/minimap/main.js', 'Command Center Mix BP/scripts/enderite/main.js']) assert.ok(names.includes(need), need);
  assert.ok(!names.some((n) => n.startsWith('Command Center Mix BP/scripts/ore-finder/')), 'the Ore Finder apart (Beta APIs)');
  assert.doesNotMatch(await card.textContent(), /in two packs|couldn/i); assert.deepEqual(errors, []); await context.close();
});

test('Behavior Packs: your own files: a .mcaddon uploaded for a pack is kept on the phone, and that card\'s Download gives it (the built-in one still on hand); removed, the card builds its own again; not a pack: refused', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
  const page = await context.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
  await page.goto(`${origin}${BASE}#/mcbehavior`);
  const own = page.getByRole('region', { name: 'Your own files' }); await own.waitFor();
  const { createZip } = await import('../../web/lib/zip.js');
  const zip = Buffer.from(createZip([{ name: 'Minimap BP/manifest.json', bytes: new TextEncoder().encode('{"mine":true}') }]));
  // Not a pack: refused.
  await own.getByLabel('Choose a .mcaddon file').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
  await own.getByRole('button', { name: /Keep this file/ }).click(); await own.getByText(/Choose a \.mcaddon, \.mcpack or \.zip file/).waitFor();
  // A pack, for the Minimap.
  await own.getByLabel('Choose a .mcaddon file').setInputFiles({ name: 'Minimap-new.mcaddon', mimeType: 'application/octet-stream', buffer: zip });
  await own.getByLabel('What it\'s for').selectOption({ label: 'Minimap' }); await own.getByRole('button', { name: /Keep this file/ }).click();
  await own.getByText(/Minimap-new\.mcaddon kept on this phone for Minimap/).waitFor(); await own.getByText(/For Minimap/).waitFor();
  const card = page.getByRole('region', { name: 'Minimap', exact: true }); await card.getByText(/Your file:/).waitFor();
  let dl = page.waitForEvent('download'); await card.getByRole('button', { name: /Download \.mcaddon/ }).click(); let file = await dl;
  assert.equal(file.suggestedFilename(), 'Minimap-new.mcaddon'); assert.deepEqual(new Uint8Array(await readFile(await file.path())), new Uint8Array(zip), 'your file, as uploaded');
  dl = page.waitForEvent('download'); await card.getByRole('button', { name: 'Download the built-in one' }).click(); file = await dl; assert.equal(file.suggestedFilename(), 'Minimap.mcaddon', 'the built-in one, once');
  // Kept after a reload; removed, the card builds its own again.
  await page.reload(); const card2 = page.getByRole('region', { name: 'Minimap', exact: true }); await card2.getByText(/Your file:/).waitFor();
  await card2.getByRole('button', { name: 'Remove my file' }).click(); await card2.getByText(/removed: Download builds the pack again/).waitFor();
  dl = page.waitForEvent('download'); await card2.getByRole('button', { name: /Download \.mcaddon/ }).click(); file = await dl; assert.equal(file.suggestedFilename(), 'Minimap.mcaddon');
  await page.getByRole('region', { name: 'Your own files' }).getByText('None yet.').waitFor();
  assert.deepEqual(errors, []); await context.close();
});
