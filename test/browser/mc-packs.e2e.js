// Minecraft → Resource Packs (`npm run test:web`), with Mojang's samples and Modrinth stood in for.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, resolve, extname } from 'node:path';
import { chromium } from 'playwright';

const WEB = resolve(import.meta.dirname, '../../web');
const BASE = '/commandcenter/web/';
const TYPES = { '.html': 'text/html', '.json': 'application/json', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png' };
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

import { readFileSync } from 'node:fs';
import { pickTab } from './menu-kit.js';
import { fakeSavedFiles } from './fake-saved-files.js';

const PNG = readFileSync(join(WEB, 'apps/gameoflife/icon-32.png'));
const PROJECTS = [{ slug: 'faithful-32x', title: 'Faithful 32x', description: 'The classic', downloads: 5.5e6, icon_url: null }, { slug: 'bare-bones', title: 'Bare Bones', description: 'Trailer style', downloads: 8.2e6, icon_url: null }];
async function open() {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', acceptDownloads: true });
  const seen = []; await context.route(/^https:\/\//, async (r) => {
    const u = new URL(r.request().url()); seen.push(u.href);
    if (u.hostname === 'raw.githubusercontent.com') {
      if (u.pathname.endsWith('.png')) return r.fulfill({ status: 200, contentType: 'image/png', headers: { 'access-control-allow-origin': '*' }, body: PNG });
      const id = u.pathname.match(/biomes\/(\w+)\.client_biome\.json$/)?.[1];
      if (id) return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ format_version: '1.21.120', 'minecraft:client_biome': { description: { identifier: `minecraft:${id}` }, components: { 'minecraft:fog_appearance': { fog_identifier: `minecraft:fog_${id}` } } } }) });
    }
    if (u.hostname === 'api.modrinth.com') {
      const j = (b) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(b) });
      if (u.pathname === '/v2/tag/game_version') return j([{ version: '26.3', version_type: 'release' }, { version: '26.3-rc1', version_type: 'snapshot' }, { version: '1.21.4', version_type: 'release' }]);
      if (u.pathname === '/v2/projects') return j(PROJECTS.filter((p) => JSON.parse(u.searchParams.get('ids')).includes(p.slug)));
      const slug = u.pathname.match(/^\/v2\/project\/([\w-]+)\/version$/)?.[1];
      if (slug) return j(slug === 'bare-bones' ? [] : [{ name: `${slug} 1.0`, game_versions: JSON.parse(u.searchParams.get('game_versions')), loaders: ['minecraft'], files: [{ primary: true, url: `https://cdn.modrinth.com/data/x/${slug}.zip`, size: 3 * 1024 * 1024, filename: `${slug}.zip` }] }]);
      if (u.pathname === '/v2/search') return j({ hits: [{ slug: 'faithful-32x' }] });
    }
    return r.abort();
  });
  const page = await context.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${origin}${BASE}index.html#/mcpacks`); await page.locator('.mp').waitFor();
  return { context, page, errors, seen };
}
async function unzip(page, dl) {
  const { readZip } = await import('../../web/lib/zip.js'); const files = await readZip(new Uint8Array(readFileSync(await dl.path())));
  return Object.fromEntries(files.map((f) => [f.name, f.bytes]));
}

test('Resource Packs: ★ Favourites for Bedrock (no Nether fog included), and a purple-netherite Java pack, built from Mojang\'s textures', async () => {
  const { context, page, errors, seen } = await open();
  await pickTab(page, { name: 'Bedrock', exact: true });
  await page.getByRole('button', { name: 'Build Favourites' }).click(); await page.locator('.mp-file').waitFor();
  assert.match(await page.locator('.mp-file').textContent(), /CC Favourites\.mcpack.*40 textures/);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('.mp-file').getByRole('button', { name: 'Save' }).click()]);
  const zip = await unzip(page, dl); const names = Object.keys(zip);
  for (const n of ['manifest.json', 'pack_icon.png', 'textures/blocks/diamond_ore.png', 'textures/blocks/deepslate/deepslate_gold_ore.png', 'textures/blocks/glass_silver.png', 'textures/colormap/grass.png', 'textures/misc/pumpkinblur.png', 'fogs/command_center_nether_clear.json', 'biomes/hell.client_biome.json', 'biomes/soulsand_valley.client_biome.json', 'biomes_client.json']) assert.ok(names.includes(n), n);
  const man = JSON.parse(new TextDecoder().decode(zip['manifest.json'])); assert.equal(man.header.name, 'Command Center Favourites'); assert.equal(man.modules[0].type, 'resources');
  assert.equal(JSON.parse(new TextDecoder().decode(zip['biomes/hell.client_biome.json']))['minecraft:client_biome'].components['minecraft:fog_appearance'].fog_identifier, 'command_center:nether_clear');
  assert.ok(seen.some((u) => u.endsWith('/resource_pack/textures/blocks/diamond_ore.png')));
  // Java: one feature, purple netherite, its own pack; the Java extras from Modrinth beside it.
  await pickTab(page, { name: 'Java', exact: true });
  assert.equal(await page.getByRole('checkbox', { name: 'No Nether fog' }).count(), 0, 'not a Java texture feature');
  for (const n of ['Vivid ores', 'Lush nature colours', 'Clear glass', 'Clear pumpkin view']) await page.getByRole('checkbox', { name: n }).uncheck();
  await page.getByRole('checkbox', { name: 'Coloured netherite' }).check(); await page.getByRole('radio', { name: 'Purple' }).click();
  await page.getByRole('button', { name: 'Build Java pack' }).click(); await page.locator('.mp-file').waitFor();
  const [dl2] = await Promise.all([page.waitForEvent('download'), page.locator('.mp-file').getByRole('button', { name: 'Save' }).click()]);
  assert.equal(dl2.suggestedFilename(), 'CC Purple netherite.zip');
  const j = await unzip(page, dl2);
  for (const n of ['pack.mcmeta', 'pack.png', 'assets/minecraft/textures/item/netherite_ingot.png', 'assets/minecraft/textures/block/netherite_block.png', 'assets/minecraft/textures/models/armor/netherite_layer_1.png', 'assets/minecraft/textures/entity/equipment/humanoid/netherite.png', 'assets/minecraft/textures/entity/equipment/humanoid_leggings/netherite.png']) assert.ok(j[n], n);
  assert.equal(JSON.parse(new TextDecoder().decode(j['pack.mcmeta'])).pack.pack_format, 34);
  await page.locator('.mp-extras .mp-row').first().waitFor(); assert.equal(await page.locator('.mp-extras .mp-row').count(), 3);
  assert.deepEqual(errors, []); await context.close();
});

test('Resource Packs: popular Java packs from Modrinth for the chosen version (or not yet), search; Bedrock links instead', async () => {
  const { context, page, errors } = await open();
  await pickTab(page, { name: 'Popular', exact: true });
  const faithful = page.locator('.mp-row', { hasText: 'Faithful 32x' }); await faithful.locator('a.btn').waitFor();
  assert.equal(await faithful.locator('a.btn').getAttribute('href'), 'https://cdn.modrinth.com/data/x/faithful-32x.zip'); assert.match(await faithful.textContent(), /5\.5M downloads.*3 MB/);
  await page.locator('.mp-row', { hasText: 'Bare Bones' }).getByText('Not for 26.3').waitFor();
  assert.deepEqual(await page.locator('.mp-ver option').allTextContents(), ['26.3', '1.21.4'], 'releases only');
  await page.getByLabel('Game version').selectOption('1.21.4'); await page.locator('.mp-row', { hasText: 'Bare Bones' }).getByText('Not for 1.21.4').waitFor();
  await page.getByLabel('Search resource packs').fill('faithful'); await page.getByLabel('Search resource packs').press('Enter');
  await page.getByRole('heading', { name: 'Found for 1.21.4' }).waitFor();
  await pickTab(page, { name: 'Bedrock', exact: true }); await pickTab(page, { name: 'Find packs' });
  assert.ok(await page.getByRole('link', { name: 'Faithful for Bedrock' }).count());
  assert.deepEqual(errors, []); await context.close();
});

test('Make your own: a photo as a block and a painting, through the photo editor (square / the painting\'s shape); kept; built for Bedrock (the atlas) and Java', async () => {
  const { context, page, errors } = await open();
  const photo = Buffer.from(await page.evaluate(async () => { const c = document.createElement('canvas'); c.width = 300; c.height = 200; const g = c.getContext('2d'); g.fillStyle = '#e03131'; g.fillRect(0, 0, 150, 200); g.fillStyle = '#1971c2'; g.fillRect(150, 0, 150, 200); return [...new Uint8Array(await (await new Promise((r) => c.toBlob(r, 'image/jpeg'))).arrayBuffer())]; }));
  await pickTab(page, { name: 'Make your own' });
  await page.getByLabel('Find what to replace').fill('dirt'); await page.getByRole('button', { name: 'Dirt', exact: true }).click();
  await page.locator('input[aria-label="Choose a photo"]').setInputFiles({ name: 'p.jpg', mimeType: 'image/jpeg', buffer: photo });
  const dlg = page.getByRole('dialog', { name: 'Your Dirt' }); await dlg.waitFor();
  assert.ok(await dlg.getByRole('button', { name: 'Square' }).count(), 'square frame offered');
  await dlg.getByRole('button', { name: 'Done' }).click(); await page.locator('canvas.mk-preview').waitFor();
  // (Pixelize starts on Full, at the game's 16 pixels; Soft and Off offered.)
  const pz = page.getByRole('group', { name: 'Pixelize' }); assert.equal(await pz.getByRole('button', { name: 'Full' }).getAttribute('aria-pressed'), 'true');
  assert.equal(await page.getByLabel('Pixels per block').inputValue(), '16');
  await page.getByRole('button', { name: 'Use it' }).click(); await page.locator('.mk-chip', { hasText: 'Dirt' }).waitFor();
  await pickTab(page, { name: 'Paintings' }); await page.getByRole('button', { name: 'Skeleton', exact: true }).click();
  await page.locator('input[aria-label="Choose a photo"]').setInputFiles({ name: 'p.jpg', mimeType: 'image/jpeg', buffer: photo });
  const d2 = page.getByRole('dialog', { name: 'Your Skeleton' }); await d2.waitFor(); assert.ok(await d2.getByRole('button', { name: '4×3 painting' }).count());
  await d2.getByRole('button', { name: 'Done' }).click(); await page.locator('canvas.mk-preview').waitFor();
  // (Photo-like instead: Pixelize off, 64 pixels a block.)
  await page.getByRole('group', { name: 'Pixelize' }).getByRole('button', { name: 'Off' }).click(); await page.getByLabel('Pixels per block').selectOption('64');
  await page.getByRole('button', { name: 'Use it' }).click();
  await page.locator('.mk-pack h3', { hasText: '2 textures' }).waitFor();
  // (Kept on this phone: still there after a reload.)
  await page.reload(); await pickTab(page, { name: 'Make your own' }); await page.locator('.mk-pack').waitFor();
  assert.deepEqual(await page.locator('.mk-chip').allTextContents(), ['Dirt', 'Skeleton']);
  await pickTab(page, { name: 'Bedrock', exact: true }); await page.getByRole('button', { name: 'Build Bedrock pack' }).click();
  await page.locator('.mk-pack .mp-file', { hasText: '.mcpack' }).waitFor();
  const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('.mk-pack').getByRole('button', { name: 'Save' }).click()]);
  const b = await unzip(page, dl); assert.deepEqual(Object.keys(b).sort(), ['manifest.json', 'pack_icon.png', 'textures/blocks/dirt.png', 'textures/painting/kz.png']);
  const size = (bytes) => [new DataView(bytes.buffer, bytes.byteOffset).getUint32(16), new DataView(bytes.buffer, bytes.byteOffset).getUint32(20)];
  assert.deepEqual(size(b['textures/blocks/dirt.png']), [16, 16]);
  const dirtColours = await page.evaluate(async (by) => { const bmp = await createImageBitmap(new Blob([new Uint8Array(by)], { type: 'image/png' })); const cv = new OffscreenCanvas(bmp.width, bmp.height); const g = cv.getContext('2d'); g.drawImage(bmp, 0, 0); const d = g.getImageData(0, 0, bmp.width, bmp.height).data; const set = new Set(); for (let i = 0; i < d.length; i += 4) set.add(`${d[i]},${d[i + 1]},${d[i + 2]}`); return set.size; }, [...b['textures/blocks/dirt.png']]);
  assert.ok(dirtColours <= 6, `pixelized: ${dirtColours} colours`); assert.deepEqual(size(b['textures/painting/kz.png']), [1024, 1024], 'the atlas scaled to the 64-pixel painting');
  await pickTab(page, { name: 'Java', exact: true }); assert.equal(await page.locator('.mk-pack .mp-file').count(), 0, 'Bedrock\'s pack not offered for Java');
  await page.getByRole('button', { name: 'Build Java pack' }).click(); await page.locator('.mk-pack .mp-file', { hasText: '.zip' }).waitFor();
  const [dl2] = await Promise.all([page.waitForEvent('download'), page.locator('.mk-pack').getByRole('button', { name: 'Save' }).click()]);
  const j = await unzip(page, dl2); assert.deepEqual(Object.keys(j).sort(), ['assets/minecraft/textures/block/dirt.png', 'assets/minecraft/textures/painting/skeleton.png', 'pack.mcmeta', 'pack.png']);
  assert.deepEqual(size(j['assets/minecraft/textures/painting/skeleton.png']), [256, 192]);
  assert.deepEqual(errors, []); await context.close();
});

test('Make your own → Build from scratch: a 16 × 16 grid coloured in (fill, a box, the pen, mirrored, undo and redo, picking a colour), kept, edited again and built into the pack', async () => {
  const { context, page, errors } = await open();
  await pickTab(page, { name: 'Make your own' });
  await page.getByLabel('Find what to replace').fill('dirt'); await page.getByRole('button', { name: 'Dirt', exact: true }).click();
  assert.ok(await page.getByRole('button', { name: 'Choose a photo' }).count(), 'a photo is still one way');
  await page.getByRole('button', { name: 'Build from scratch' }).click();
  const dlg = page.getByRole('dialog', { name: 'Draw your Dirt' }); await dlg.waitFor();
  assert.equal(await dlg.getByRole('img', { name: 'The grid: 16 × 16 pixels' }).count(), 1);
  assert.equal(await dlg.getByRole('img', { name: /Tiled/ }).count(), 1, 'a block shows tiled');
  const g = await dlg.locator('.px-grid').boundingBox(); const c = g.width / 16; const at = (x, y) => [g.x + (x + 0.5) * c, g.y + (y + 0.5) * c];
  const tap = async (x, y) => { const [px, py] = at(x, y); await page.mouse.click(px, py); };
  const drag = async (a, b) => { await page.mouse.move(...at(...a)); await page.mouse.down(); await page.mouse.move(...at(...b), { steps: 6 }); await page.mouse.up(); };
  // Fill all of it brown, a filled blue box, a red pen line mirrored to the other side.
  await dlg.getByRole('button', { name: 'Colour #835432' }).click(); await dlg.getByRole('button', { name: 'Fill' }).click(); await tap(0, 0);
  await dlg.getByRole('button', { name: 'Colour #3c44aa' }).click(); await dlg.getByRole('button', { name: 'Box' }).click(); await dlg.getByLabel('Filled shapes').check(); await drag([2, 2], [5, 5]);
  await dlg.getByLabel('Mirror').check(); await dlg.getByRole('button', { name: 'Colour #b02e26' }).click(); await dlg.getByRole('button', { name: 'Pen' }).click(); await drag([0, 10], [3, 10]);
  // A mistake taken back and put back again; Pick takes a colour off the grid.
  await dlg.getByRole('button', { name: 'Eraser' }).click(); await tap(8, 0);
  await dlg.getByRole('button', { name: 'Undo' }).click(); await dlg.getByRole('button', { name: 'Redo' }).click(); await dlg.getByRole('button', { name: 'Undo' }).click();
  await dlg.getByRole('button', { name: 'Pick colour' }).click(); await tap(3, 3);
  assert.match(await dlg.locator('.px-note').textContent(), /Picked #3c44aa/);
  assert.equal(await dlg.getByRole('button', { name: 'Pen' }).getAttribute('aria-pressed'), 'true', 'back to the pen');
  // The Gradient pen: a line along the bottom row shades from the colour toward a darker one, speckled.
  await dlg.getByLabel('Mirror').uncheck(); await dlg.getByRole('button', { name: 'Colour #f9801d' }).click(); await dlg.getByRole('button', { name: 'Gradient' }).click();
  await dlg.getByRole('group', { name: 'Gradient pen' }).waitFor(); await dlg.getByLabel('Gradient speed').selectOption('fast');
  await drag([0, 15], [15, 15]);
  await dlg.getByRole('button', { name: 'Done' }).click(); await page.locator('canvas.mk-preview').waitFor();
  assert.equal(await page.getByLabel('Pixels per block').count(), 0, 'a drawing keeps its own size'); await page.getByText('Drawn 16 × 16 pixels per block.').waitFor();
  await page.getByRole('button', { name: 'Use it' }).click(); await page.locator('.mk-chip', { hasText: 'Dirt' }).waitFor();
  // (Edit it again: the drawing comes back; Mojang's to start from; cancelled leaves it as it was.)
  await page.locator('.mk-chip', { hasText: 'Dirt' }).click(); await page.getByRole('button', { name: 'Edit the drawing' }).click();
  const d2 = page.getByRole('dialog', { name: 'Draw your Dirt' }); await d2.waitFor();
  await d2.getByRole('button', { name: 'Start from Mojang\'s' }).click(); await d2.getByText('Mojang\'s texture, to change as you like.').waitFor();
  await d2.getByRole('button', { name: 'Cancel' }).click(); await d2.waitFor({ state: 'detached' });
  await page.getByRole('button', { name: 'Build Java pack' }).click(); await page.locator('.mk-pack .mp-file', { hasText: '.zip' }).waitFor();
  const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('.mk-pack').getByRole('button', { name: 'Save' }).click()]);
  const j = await unzip(page, dl); const bytes = j['assets/minecraft/textures/block/dirt.png']; assert.ok(bytes);
  const px = await page.evaluate(async (b) => { const bmp = await createImageBitmap(new Blob([new Uint8Array(b)], { type: 'image/png' })); const cv = new OffscreenCanvas(bmp.width, bmp.height); const g2 = cv.getContext('2d'); g2.drawImage(bmp, 0, 0); const d = g2.getImageData(0, 0, bmp.width, bmp.height).data; const hex = (x, y) => { const i = (y * bmp.width + x) * 4; return `#${[d[i], d[i + 1], d[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join('')}/${d[i + 3]}`; }; return { w: bmp.width, h: bmp.height, bg: hex(0, 0), box: hex(4, 4), edge: hex(6, 6), pen: hex(1, 10), mirror: hex(14, 10), undone: hex(8, 0), shaded: new Set(Array.from({ length: 16 }, (_, x) => hex(x, 15))).size }; }, [...bytes]);
  assert.ok(px.shaded >= 6, `the gradient row has ${px.shaded} colours`); delete px.shaded;
  assert.deepEqual(px, { w: 16, h: 16, bg: '#835432/255', box: '#3c44aa/255', edge: '#835432/255', pen: '#b02e26/255', mirror: '#b02e26/255', undone: '#835432/255' });
  assert.deepEqual(errors, []); await context.close();
});

test('Make your own → texture packs: named, a new one made and used, switched, renamed, kept after a reload, built under its name, deleted', async () => {
  const { context, page, errors } = await open();
  page.on('dialog', (d) => d.accept(d.type() === 'prompt' ? (d.message().startsWith('Rename') ? 'Castle walls' : 'Castle') : undefined));
  await pickTab(page, { name: 'Make your own' });
  const bar = page.getByRole('region', { name: 'Texture packs' }); await bar.waitFor();
  // (The pack list as the page shows it, waited for: the app redraws it once a change is saved.)
  const packsShown = (want, chosen) => page.waitForFunction(([w, c]) => { const sel = document.querySelector('.mk-packsel'); return sel && JSON.stringify([...sel.options].map((o) => o.textContent)) === JSON.stringify(w) && (!c || sel.selectedOptions[0]?.textContent === c); }, [want, chosen], { timeout: 5000 });
  await packsShown(['My textures · 0'], 'My textures · 0');
  await bar.getByRole('button', { name: 'New pack' }).click();
  await packsShown(['My textures · 0', 'Castle · 0'], 'Castle · 0');
  // A drawing into it (the button says which pack).
  await page.getByLabel('Find what to replace').fill('dirt'); await page.getByRole('button', { name: 'Dirt', exact: true }).click();
  await page.getByRole('button', { name: 'Build from scratch' }).click(); const dlg = page.getByRole('dialog', { name: 'Draw your Dirt' }); await dlg.waitFor();
  await dlg.getByRole('button', { name: 'Fill' }).click(); const g = await dlg.locator('.px-grid').boundingBox(); await page.mouse.click(g.x + 5, g.y + 5);
  await dlg.getByRole('button', { name: 'Done' }).click();
  assert.match(await page.getByRole('button', { name: 'Use it' }).textContent(), /Use it in “Castle”/);
  await page.getByRole('button', { name: 'Use it' }).click(); await page.locator('.mk-pack h3', { hasText: '“Castle”: 1 texture' }).waitFor();
  // The other pack is still empty; back to Castle; renamed; kept after a reload.
  await bar.getByLabel('Texture pack').selectOption({ label: 'My textures · 0' }); await page.getByText('“My textures” is empty').waitFor();
  await bar.getByLabel('Texture pack').selectOption({ label: 'Castle · 1' }); await bar.getByRole('button', { name: 'Rename' }).click();
  await page.locator('.mk-pack h3', { hasText: '“Castle walls”: 1 texture' }).waitFor();
  await page.reload(); await pickTab(page, { name: 'Make your own' });
  await page.locator('.mk-pack h3', { hasText: '“Castle walls”: 1 texture' }).waitFor();
  await packsShown(['My textures · 0', 'Castle walls · 1'], 'Castle walls · 1');
  await pickTab(page, { name: 'Bedrock', exact: true }); await page.getByRole('button', { name: 'Build Bedrock pack' }).click();
  await page.locator('.mk-pack .mp-file', { hasText: 'Castle walls.mcpack' }).waitFor();
  // Deleted (asked first): back to the other pack.
  await page.getByRole('region', { name: 'Texture packs' }).getByRole('button', { name: 'Delete' }).click();
  await packsShown(['My textures · 0'], 'My textures · 0');
  assert.deepEqual(errors, []); await context.close();
});

test('Make your own: Pixelize with Mojang\'s colours; a texture pack backed up to Saved Files and restored on another device', async () => {
  const fake = fakeSavedFiles({ apart: ['Layout.json'] }); const URL_ = 'https://script.google.com/macros/s/TEST/exec';
  // (Each device: Saved Files set up, its script stood in for; Mojang's textures as in the other tests. Command
  // Center's own Layout.json, synced whenever Saved Files is set up, kept apart, so the test sees only its own files.)
  const device = async () => {
    const d = await open(); await fake.route(d.context, URL_);
    await d.page.evaluate((u) => localStorage.setItem('cc.savedFiles', JSON.stringify({ url: u, key: 'k3y' })), URL_);
    d.page.on('dialog', (x) => x.accept()); await d.page.reload(); await pickTab(d.page, { name: 'Make your own' }); return d;
  };
  const A = await device();
  const photo = Buffer.from(await A.page.evaluate(async () => { const c = document.createElement('canvas'); c.width = 200; c.height = 200; const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 200, 200); gr.addColorStop(0, '#2b8a3e'); gr.addColorStop(1, '#e8b04b'); g.fillStyle = gr; g.fillRect(0, 0, 200, 200); return [...new Uint8Array(await (await new Promise((r) => c.toBlob(r, 'image/jpeg'))).arrayBuffer())]; }));
  await A.page.getByLabel('Find what to replace').fill('dirt'); await A.page.getByRole('button', { name: 'Dirt', exact: true }).click();
  await A.page.locator('input[aria-label="Choose a photo"]').setInputFiles({ name: 'p.jpg', mimeType: 'image/jpeg', buffer: photo });
  await A.page.getByRole('dialog', { name: 'Your Dirt' }).getByRole('button', { name: 'Done' }).click(); await A.page.locator('canvas.mk-preview').waitFor();
  await A.page.getByRole('group', { name: 'Pixelize' }).getByRole('button', { name: 'Mojang\'s colours' }).click();
  await A.page.getByText('Only the colours of Mojang\'s own texture').waitFor();
  await A.page.getByRole('button', { name: 'Use it' }).click(); await A.page.locator('.mk-chip', { hasText: 'Dirt' }).waitFor();
  // Backed up: one file in Saved Files' Texture packs folder.
  await A.page.getByRole('button', { name: 'Back up to Saved Files' }).click(); await A.page.getByText('☁️ "My textures" backed up to Saved Files').waitFor();
  assert.deepEqual(fake.files.map((f) => f.name), ['My textures.ccpack.json']);
  // Another device: Restore… lists it; restoring brings the texture (it asks before replacing its own empty "My textures").
  const B = await device();
  await B.page.getByRole('button', { name: 'Restore…' }).click();
  await B.page.getByRole('list', { name: 'Texture pack backups' }).getByRole('button', { name: /My textures/ }).click();
  await B.page.getByText('⬇ Restored "My textures": 1 texture.').waitFor(); await B.page.locator('.mk-chip', { hasText: 'Dirt' }).waitFor();
  // Built there: the dirt in Mojang's colours (no more than the 16 taken from its own texture).
  await pickTab(B.page, { name: 'Java', exact: true }); await B.page.getByRole('button', { name: 'Build Java pack' }).click(); await B.page.locator('.mk-pack .mp-file', { hasText: '.zip' }).waitFor();
  const [dl] = await Promise.all([B.page.waitForEvent('download'), B.page.locator('.mk-pack').getByRole('button', { name: 'Save' }).click()]);
  const j = await unzip(B.page, dl); const dirt = j['assets/minecraft/textures/block/dirt.png']; assert.ok(dirt);
  const n = await B.page.evaluate(async (by) => { const bmp = await createImageBitmap(new Blob([new Uint8Array(by)], { type: 'image/png' })); const cv = new OffscreenCanvas(bmp.width, bmp.height); const g = cv.getContext('2d'); g.drawImage(bmp, 0, 0); const d = g.getImageData(0, 0, bmp.width, bmp.height).data; const set = new Set(); for (let i = 0; i < d.length; i += 4) set.add(`${d[i]},${d[i + 1]},${d[i + 2]}`); return set.size; }, [...dirt]);
  assert.ok(n >= 2 && n <= 16, `Mojang's colours: ${n}`);
  assert.deepEqual([...A.errors, ...B.errors], []); await A.context.close(); await B.context.close();
});

test('Minecraft → Behavior Packs: requests written, kept on the phone, copied to Drive as their own file (not Suggested improvements), deleted', async () => {
  const { fakeSavedFiles } = await import('./fake-saved-files.js');
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const fake = fakeSavedFiles({ key: 'k3y', apart: ['Layout.json'] }); await fake.route(context, 'https://script.google.com/macros/s/TEST/exec');
  await context.addInitScript(() => { if (!sessionStorage.getItem('set')) { sessionStorage.setItem('set', '1'); localStorage.setItem('cc.savedFiles', JSON.stringify({ url: 'https://script.google.com/macros/s/TEST/exec', key: 'k3y' })); } });
  const page = await context.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${origin}${BASE}index.html#/minecraft`); await page.getByRole('link', { name: /Behavior Packs/ }).click();
  const box = page.getByLabel('Behavior pack request'); await box.waitFor();
  await box.fill('Zombies don\'t burn in daylight'); await page.getByRole('button', { name: 'Save request' }).click();
  await box.fill('Creepers drop a firework star\nas well as gunpowder'); await page.getByRole('button', { name: 'Save request' }).click();
  await page.getByText('Copied to your Drive (Command Center/Minecraft behavior pack requests.md).').waitFor();
  assert.deepEqual(await page.locator('.bp-row .bp-body > span:first-child').allTextContents(), ['Creepers drop a firework star\nas well as gunpowder', 'Zombies don\'t burn in daylight']);
  const file = () => { const f = fake.kit.filter((k) => k.name === 'Minecraft behavior pack requests.md').at(-1); return f && { folder: f.folder, text: Buffer.from(f.data, 'base64').toString('utf8') }; };
  assert.equal(file().folder, 'Command Center');
  assert.match(file().text, /^# Command Center: Minecraft behavior pack requests[\s\S]*\): Zombies don't burn in daylight\n- \[ \] \d{4}-\d\d-\d\d \(b\w+\): Creepers drop a firework star \/ as well as gunpowder/);
  assert.ok(!fake.kit.some((k) => k.name === 'Suggested improvements.md'));
  await page.reload(); await page.locator('.bp-row').nth(1).waitFor(); assert.match(await page.locator('.bp-row').first().textContent(), /on your Drive/);
  await page.getByRole('button', { name: /Delete request: Zombies/ }).click(); await page.waitForFunction(() => document.querySelectorAll('.bp-row').length === 1);
  await page.waitForFunction(() => localStorage.getItem('cc.mcbehavior.dirty') !== '1');
  assert.doesNotMatch(file().text, /Zombies/);
  assert.equal(await page.evaluate(() => localStorage.getItem('cc.suggestions')), null, 'Settings\' suggestions untouched');
  assert.deepEqual(errors, []); await context.close();
});

test('Minecraft → 📖 Wiki: the name maker (styled word by word, previewed, the anvil code for Bedrock and a /give for Java, copied), and the search finds a table row', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await context.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${origin}${BASE}#/mcwiki`);
  await page.click('.wk-hero'); await page.waitForSelector('.wk-name');
  await page.fill('.wk-name', 'Fire Sword');
  await page.getByRole('tab', { name: 'Each word' }).click();
  await page.getByRole('button', { name: '↺ Plain' }).click();
  // "Fire" red and bold; "Sword" gold.
  await page.locator('.wk-part').nth(1).click();
  await page.getByRole('button', { name: /^Red §c/ }).click(); await page.getByRole('button', { name: /^Bold §l/ }).click();
  await page.locator('.wk-part').nth(0).click(); await page.locator('.wk-part').nth(1).click();
  await page.getByRole('button', { name: /^Gold §6$/ }).click();
  const codes = () => page.$$eval('.wk-code', (els) => els.map((e) => e.textContent));
  assert.equal((await codes())[0], '§c§lFire §r§6Sword');
  assert.match(await page.textContent('.wk-out'), /18\/30 characters/);
  // The preview: the game's colors, its shadow under them.
  assert.equal(await page.$eval('.wk-preview .wk-pp', (e) => getComputedStyle(e).color), 'rgb(255, 85, 85)');
  await page.getByRole('button', { name: 'Copy Paste into an anvil, sign or book' }).click();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), '§c§lFire §r§6Sword');
  // Java: a /give with the name (the anvil there takes no §).
  await page.getByRole('tab', { name: '☕ Java' }).click();
  assert.equal((await codes())[0], '/give @p diamond_sword[custom_name=[{text:"",italic:false},{text:"Fire ",color:"red",bold:true},{text:"Sword",color:"gold"}]]');
  // Kept: there again after a reload.
  await page.reload(); await page.waitForSelector('.wk-name');
  assert.equal(await page.inputValue('.wk-name'), 'Fire Sword');
  // Search: words in any order, to the table row with them.
  await page.goto(`${origin}${BASE}#/mcwiki`); await page.fill('.wk-search', 'diamond y');
  await page.waitForSelector('.wk-result');
  assert.match(await page.textContent('.wk-result'), /Ores.*Diamond/s);
  await page.click('.wk-result'); await page.waitForSelector('#wk-chart.wk-here');
  assert.deepEqual(errors, []); await context.close();
});

test('Minecraft → ⌨️ Commands (a named, max-enchanted sword for Java, then Bedrock; a game rule\'s name in each version; saved) and 🔨 Crafting (steps, raw materials, a step ticked; brewing)', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await context.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${origin}${BASE}#/mccommands`); await page.waitForSelector('.cmd-code');
  await page.locator('.cmd-quick .chip', { hasText: 'Netherite Sword' }).click();
  await page.fill('.cmd-name input', 'Dragonslayer');
  await page.getByRole('button', { name: '⬆ All at max' }).click();
  const cmd = () => page.textContent('.cmd-out .cmd-code');
  assert.match(await cmd(), /^\/give @p netherite_sword\[custom_name=\{text:"Dragonslayer",color:"gold",italic:false\},enchantments=\{[^}]*sharpness:5[^}]*\}\]$/);
  assert.ok(!/smite|bane_of_arthropods/.test(await cmd()), 'one of the damage enchantments');
  await page.getByRole('button', { name: '📋 Copy' }).click();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), await cmd());
  page.once('dialog', (d) => d.accept('Dragonslayer sword'));
  await page.getByRole('button', { name: '⭐ Save' }).click();
  // Bedrock: /give, then each /enchant; the name goes in an anvil.
  await page.getByLabel('Edition and version').selectOption('bedrock');
  assert.equal(await page.textContent('.cmd-out .cmd-code'), '/give @p netherite_sword 1');
  assert.match(await page.textContent('.cmd-out'), /\/enchant @p sharpness 5/);
  assert.match(await page.textContent('.cmd-out'), /anvil/);
  // Game rules: keep inventory in Java 1.21.11+ and before.
  await page.getByLabel('Edition and version').selectOption('java');
  await page.getByRole('tab', { name: '⚙️ Game rules' }).click();
  await page.getByRole('switch', { name: 'Keep your items when you die' }).check();
  assert.equal(await page.locator('.cmd-rule').first().locator('code').textContent(), '/gamerule keep_inventory true');
  await page.getByLabel('Edition and version').selectOption('java-1.21.5');
  assert.equal(await page.locator('.cmd-rule').first().locator('code').textContent(), '/gamerule keepInventory true');
  await page.getByRole('tab', { name: '⭐ Saved' }).click();
  assert.match(await page.textContent('.cmd-saved'), /Dragonslayer sword[\s\S]*custom_name/);
  // 🔨 Crafting: a beacon: sand smelted to glass, the raw materials, the steps.
  await page.goto(`${origin}${BASE}#/mccraft`); await page.waitForSelector('.crf-add');
  while (await page.locator('.crf-want').count()) await page.locator('.crf-want button[aria-label^="Remove"]').first().click();
  await page.fill('.crf-add .crf-input', 'Beacon'); await page.press('.crf-add .crf-input', 'Enter');
  assert.deepEqual(await page.$$eval('.crf-raw li', (els) => els.map((l) => l.textContent)), ['Sand5', 'Obsidian3', 'Nether Star1']);
  assert.match(await page.textContent('.crf-gather'), /1 coal/);
  assert.deepEqual(await page.$$eval('.crf-step strong', (els) => els.map((s) => s.textContent)), ['🔥 Smelt 5 Sand', '🔨 Craft Beacon ×1']);
  await page.locator('.crf-step input[type=checkbox]').first().check();
  assert.ok(await page.locator('.crf-step.done').count());
  // ⚗️ Brewing: a splash potion of invisibility, longer.
  await page.getByRole('tab', { name: '⚗️ Brewing' }).click();
  await page.getByRole('radio', { name: /^Invisibility/ }).click();
  await page.getByRole('button', { name: '⏱ Longer' }).click(); await page.getByRole('button', { name: '💥 Splash' }).click();
  assert.deepEqual(await page.$$eval('.crf-brew li strong', (els) => els.map((s) => s.textContent)), ['Nether Wart', 'Golden Carrot', 'Fermented Spider Eye', 'Redstone Dust', 'Gunpowder']);
  assert.deepEqual(errors, []); await context.close();
});
