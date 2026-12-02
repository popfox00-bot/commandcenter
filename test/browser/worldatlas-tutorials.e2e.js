// Minecraft → Farms (once WorldAtlas' Tutorials): reached from the Minecraft app; the farms it starts with (3D, supply list, space needed);
// a new design drawn layer by layer (palette, search, air), its supply list, a video link; kept after a reload.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, resolve, extname } from 'node:path';
import { chromium } from 'playwright';

const WEB = resolve(import.meta.dirname, '../../web');
const BASE = '/commandcenter/web/';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.wasm': 'application/wasm' };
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

test('Farms: from the Minecraft app (WorldAtlas just the map, back to Minecraft); a farm\'s 3D view, supply list and size; a design drawn layer by layer, kept after a reload', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  // Minecraft: WorldAtlas, Farms and Design. WorldAtlas is just the map now (no Tutorials), back to Minecraft.
  await page.goto(`${origin}${BASE}index.html#/minecraft`);
  await page.locator('.hub-grid .app-name').nth(3).waitFor(); // (the hub is drawn once its module loads)
  assert.deepEqual(await page.$$eval('.hub-grid .app-name', (els) => els.map((e) => e.textContent)), ['WorldAtlas', 'Farms', 'Design', 'Map Art Builder']);
  await page.getByRole('link', { name: /WorldAtlas/ }).click();
  await page.waitForURL(/apps\/worldatlas\/index\.html/);
  assert.equal(await page.getByRole('link', { name: '📚 Tutorials' }).count(), 0);
  await page.getByRole('link', { name: '‹ Minecraft' }).click();
  await page.getByRole('link', { name: /Farms/ }).click();
  await page.getByRole('heading', { name: 'Farms' }).waitFor();
  assert.ok(await page.locator('.card').count() >= 5, 'the farms it starts with');
  // A farm: its 3D view drawn, the space it takes, its supply list, built up layer by layer.
  await page.getByRole('button', { name: /Automatic Sugar Cane Farm/ }).click();
  await page.getByText('Space needed').waitFor();
  assert.deepEqual(await page.locator('.dim strong').allTextContents(), ['10', '4', '5']);
  const supply = await page.locator('.supply').textContent(); assert.match(supply, /Piston8/); assert.match(supply, /Observer8/); assert.match(supply, /Plants \(shown grown\)/);
  const painted = () => page.locator('.view3d canvas').evaluate((c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; });
  const all = await painted(); assert.ok(all > 1000, 'drawn in 3D');
  await page.getByLabel('Layers shown').fill('1'); assert.ok((await painted()) < all, 'fewer layers, less of it');
  assert.ok(await page.getByRole('link', { name: 'Videos (YouTube)' }).count());
  // A new design: 3×3, two layers.
  await page.getByRole('button', { name: '‹ Farms' }).click();
  await page.getByRole('button', { name: '+ New' }).click();
  await page.getByLabel('Name').fill('My hut'); await page.getByLabel('Name').dispatchEvent('change');
  await page.getByLabel('Width').fill('3'); await page.getByLabel('Depth').fill('3'); await page.getByLabel('Layers').fill('2');
  await page.getByRole('button', { name: 'Apply' }).click();
  await page.getByPlaceholder('https://youtube.com/…').fill('https://youtu.be/dQw4w9WgXcQ'); await page.getByLabel('Link title').fill('Build video');
  await page.getByRole('button', { name: 'Add link' }).click();
  await page.getByRole('button', { name: 'Layers', exact: true }).click();
  // Layer 1 all cobblestone (from the palette); one block taken out (air).
  await page.getByRole('button', { name: 'Cobblestone', exact: true }).click();
  await page.getByRole('button', { name: /Fill layer with Cobblestone/ }).click();
  await page.getByRole('button', { name: '⬚ Air (erase)' }).click();
  { const g = page.locator('.ed-grid'); const b = await g.boundingBox(); await g.click({ position: { x: b.width / 6, y: b.height / 6 } }); }
  // Layer 2: one block found by search.
  await page.getByRole('button', { name: 'Layer above', exact: true }).click();
  await page.getByLabel('Search all blocks').fill('crafting');
  await page.getByRole('button', { name: 'Crafting Table' }).click();
  { const g = page.locator('.ed-grid'); const b = await g.boundingBox(); await g.click({ position: { x: b.width / 2, y: b.height / 2 } }); }
  await page.getByRole('button', { name: '‹ Done' }).click();
  await page.getByRole('heading', { name: 'My hut' }).waitFor();
  const s2 = await page.locator('.supply').textContent(); assert.match(s2, /Cobblestone8/); assert.match(s2, /Crafting Table1/);
  // Kept after a reload.
  await page.reload(); await page.getByRole('button', { name: /My hut/ }).click();
  assert.match(await page.locator('.supply').textContent(), /Cobblestone8.*Crafting Table1/);
  assert.equal(await page.getByRole('link', { name: 'Build video' }).getAttribute('href'), 'https://youtu.be/dQw4w9WgXcQ');
  assert.deepEqual(errors, []);
  await page.close();
});

test('Minecraft → Design: a picture made into blocks, Standard and Large; materials, the placement map by section, row by row, saved', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
  const page = await context.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${origin}${BASE}index.html#/minecraft`);
  await page.getByRole('link', { name: /Design/ }).click();
  await page.waitForURL(/#\/mcdesign$/);
  // (A picture: a red sky over a blue sea, a white sun, 800 × 450.)
  const png = await page.evaluate(async () => { const c = document.createElement('canvas'); c.width = 800; c.height = 450; const x = c.getContext('2d'); x.fillStyle = '#a12722'; x.fillRect(0, 0, 800, 225); x.fillStyle = '#2c2e8f'; x.fillRect(0, 225, 800, 225); x.fillStyle = '#f4f4f4'; x.beginPath(); x.arc(400, 120, 60, 0, Math.PI * 2); x.fill(); const b = await new Promise((ok) => c.toBlob(ok, 'image/png')); return [...new Uint8Array(await b.arrayBuffer())]; });
  await page.locator('#mcd-photo').setInputFiles({ name: 'sunset.png', mimeType: 'image/png', buffer: Buffer.from(png) });
  await page.getByRole('tab', { name: 'Standard · 64×36' }).waitFor();
  const stats = async () => (await page.locator('.mcd-stats').innerText()).replace(/\s+/g, ' ');
  assert.match(await stats(), /^64×36 blocks wide × high 2,304 blocks \d+ kinds 1\.3 shulker boxes$/);
  const names = await page.locator('.mcd-mats tbody td:nth-child(2)').allTextContents();
  assert.ok(names.slice(0, 3).some((n) => /Red/.test(n)) && names.slice(0, 3).some((n) => /Blue/.test(n)) && names.some((n) => /White/.test(n)), names.join(', '));
  assert.match(await page.locator('.mcd-mats tfoot').innerText(), /2,304/);
  // The placement map: 4 × 3 sections of 16 (a wall: rows from the bottom); a section's rows spelled out.
  await page.getByText(/In 12 sections of 16 × 16/).waitFor();
  assert.match(await page.locator('.mcd-sec strong').textContent(), /^Section A3: columns 1–16, rows 21–36$/);
  const rows = page.locator('.mcd-rows li'); assert.equal(await rows.count(), 16);
  assert.match(await rows.first().textContent(), /^Row 21: .*16 Red/);
  // Large: twice the detail.
  await page.getByRole('tab', { name: 'Large · 128×72' }).click();
  assert.match(await stats(), /^128×72 blocks wide × high 9,216 blocks \d+ kinds 5\.3 shulker boxes$/);
  // Saved: the materials list.
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: '📋 Save the materials list' }).click()]);
  assert.equal(dl.suggestedFilename(), 'sunset-large-materials.csv');
  const csv = (await import('node:fs')).readFileSync(await dl.path(), 'utf8'); assert.match(csv, /^Code,Block,Blocks,Stacks\nA,"/); assert.match(csv, /In all,9216/);
  assert.deepEqual(errors, []);
  await context.close();
});

test('Minecraft → Design → 🧊 3D model: a checked .mapart3d.json, the same each time, top = the design; 128 × 128 in under 2 s at phone speed', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
  const page = await context.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${origin}${BASE}index.html#/mcdesign`);
  // (A square picture with detail: stripes of colour and light, 512 × 512, so Large is 128 × 128.)
  const png = await page.evaluate(async () => { const c = document.createElement('canvas'); c.width = 512; c.height = 512; const x = c.getContext('2d'); for (let i = 0; i < 16; i++) { x.fillStyle = `hsl(${i * 23}, 70%, ${20 + (i % 5) * 15}%)`; x.fillRect(0, i * 32, 512, 32); } x.fillStyle = '#fff'; x.fillRect(0, 0, 64, 64); const b = await new Promise((ok) => c.toBlob(ok, 'image/png')); return [...new Uint8Array(await b.arrayBuffer())]; });
  await page.locator('#mcd-photo').setInputFiles({ name: 'stripes.png', mimeType: 'image/png', buffer: Buffer.from(png) });
  await page.getByRole('tab', { name: 'Large · 128×128' }).click();
  // The 2D design is as it was; the 3D model is below it, with its size.
  assert.match((await page.locator('.mcd-stats').innerText()).replace(/\s+/g, ' '), /^128×128 blocks wide × high 16,384 blocks/);
  await page.getByRole('heading', { name: '🧊 3D model' }).waitFor();
  assert.match(await page.getByLabel('3D model size').textContent(), /^128 wide × 8 high × 128 deep · [\d,]+ blocks \(16,384 design \+ [\d,]+ filler\)$/);
  await page.getByLabel('Tallest').selectOption('32'); await page.getByLabel('Steps').selectOption('0'); await page.getByLabel('Shape').selectOption('solid');
  assert.match(await page.getByLabel('3D model size').textContent(), /^128 wide × 32 high × 128 deep · [\d,]+ blocks$/);
  // At about a phone's speed (the CPU slowed 4×): saved, checked, timed.
  const cdp = await context.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const save = async () => { const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: '🧊 Save the 3D model' }).click()]); await page.getByText(/^Saved stripes-large\.mapart3d\.json/).waitFor(); return dl; };
  const dl1 = await save();
  const secs = Number((await page.getByText(/^Saved stripes-large/).textContent()).match(/made in ([\d.]+) s/)[1]);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  console.log(`# 128×128 solid, 32 high, CPU 4× slower: ${secs} s`);
  assert.ok(secs < 2, `${secs} s`);
  assert.equal(dl1.suggestedFilename(), 'stripes-large.mapart3d.json');
  const fs = await import('node:fs'); const a = fs.readFileSync(await dl1.path());
  const dl2 = await save(); const b = fs.readFileSync(await dl2.path());
  assert.ok(a.equals(b), 'the same picture and settings: the same bytes');
  const { validateModel } = await import('../../web/apps/minecraft/design-3d.js');
  const m = JSON.parse(a.toString('utf8')); validateModel(m);
  assert.deepEqual(m.size, [128, 32, 128]); assert.equal(m.format, 'mapart-3d'); assert.equal(m.version, 1);
  // (From above: the picture's top-left white square is at the north-west corner, x 0–15, z 0–15.)
  const top = new Map(); for (const [x, y, z, i] of m.blocks) { const k = z * 128 + x; if (!top.has(k) || y > top.get(k)[0]) top.set(k, [y, m.palette[i]]); }
  assert.equal(top.size, 128 * 128);
  for (const [x, z] of [[2, 2], [10, 12]]) assert.match(top.get(z * 128 + x)[1], /white|snow|quartz/, `${x},${z}`);
  assert.doesNotMatch(top.get(2 * 128 + 100)[1], /white|snow|quartz/);
  assert.deepEqual(errors, []);
  await context.close();
});

test('Minecraft → Map Art Builder: 🔑 a code for the permanent add-on (and the add-on itself), 📦 an add-on file; designs sent from Design (flat and 3D)', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
  const page = await context.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${origin}${BASE}index.html#/minecraft`);
  await page.getByRole('link', { name: /Map Art Builder/ }).click();
  await page.waitForURL(/#\/mapart$/);
  await page.getByText('Choose a photo, open or paste a block map').waitFor();
  // 🖼 Upload a photo: the photo picker, then the photo in blocks (128 wide) with its code.
  const photo = await page.evaluate(async () => { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#2c2e8f'; x.fillRect(0, 0, 256, 128); x.fillStyle = '#f1af15'; x.fillRect(64, 32, 128, 64); const b = await new Promise((ok) => c.toBlob(ok, 'image/png')); return [...new Uint8Array(await b.arrayBuffer())]; });
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: '🖼 Upload a photo' }).click()]);
  await chooser.setFiles({ name: 'flag.png', mimeType: 'image/png', buffer: Buffer.from(photo) });
  await page.getByText('Your photo').waitFor();
  assert.match(await page.getByLabel('The art', { exact: true }).textContent(), /^128 × 64 · 8,192 blocks/);
  assert.match(await page.getByLabel('Code size').textContent(), /^1 command/);
  await page.getByRole('button', { name: '🖼 Upload another photo' }).waitFor();
  await page.reload(); await page.getByText('Choose a photo, open or paste a block map').waitFor();
  await page.getByRole('button', { name: 'Try a sample' }).click();
  assert.match(await page.getByLabel('The art', { exact: true }).textContent(), /^32 × 32 · 1,024 blocks · 11 kinds$/);
  // 🔑 Code (the first tab): one command, copied; it reads back as the same picture.
  assert.equal(await page.getByRole('tab', { name: '🔑 Code' }).getAttribute('aria-selected'), 'true');
  assert.match(await page.getByLabel('Code size').textContent(), /^1 command · \d+ characters · 11 kinds$/);
  const cmd = await page.locator('.mab-code .mab-cmd').textContent(); assert.match(cmd, /^\/mapart:build [一-跿]+$/);
  await page.getByRole('button', { name: 'Copy command 1' }).click(); await page.getByText(/^Copied: paste it/).waitFor();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), cmd);
  const { codeToArt } = await import('../../web/apps/minecraft/mapcode.js');
  const a = codeToArt(cmd.slice('/mapart:build '.length)); assert.deepEqual([a.w, a.h, a.wall, a.support, new Set(a.blocks).size], [32, 32, false, true, 11]);
  // Fewer kinds of block: a shorter code, the preview as it'll be built; plain characters; a wall.
  const len = (await page.getByLabel('Code size').textContent()).match(/(\d+) characters/)[1];
  await page.getByLabel('Kinds of block').selectOption('4');
  assert.match(await page.getByLabel('The art', { exact: true }).textContent(), /· 4 kinds$/);
  assert.ok(Number((await page.getByLabel('Code size').textContent()).match(/(\d+) characters/)[1]) < Number(len));
  await page.getByText('Code options').click(); await page.getByLabel('Characters').selectOption('plain');
  assert.match(await page.locator('.mab-code .mab-cmd').textContent(), /^\/mapart:build [A-Za-z0-9_-]+$/);
  await page.getByLabel('Placement').selectOption('wall');
  assert.equal(codeToArt((await page.locator('.mab-code .mab-cmd').textContent()).slice(14)).wall, true);
  // The permanent add-on.
  const fs = await import('node:fs'); const { readZip } = await import('../../web/lib/zip.js');
  const unzip = async (dl) => Object.fromEntries((await readZip(new Blob([fs.readFileSync(await dl.path())]))).map((f) => [f.name, f.bytes]));
  let [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Get the Map Art \(codes\) add-on/ }).click()]);
  assert.equal(dl.suggestedFilename(), 'MapArt_codes.mcaddon');
  let f = await unzip(dl); assert.ok(f['MapArt_codes/scripts/main.js'] && f['MapArt_codes/scripts/mapcode.js'] && f['MapArt_codes/manifest.json'] && f['MapArt_codes/structures/mapart_manual.mcstructure']);
  // 📦 Add-on file.
  await page.getByRole('tab', { name: '📦 Add-on file' }).click();
  assert.match(await page.getByLabel('The add-on').textContent(), /^1,024 blocks · 1 command$/);
  [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: '⬇️ Make the add-on' }).click()]);
  assert.equal(dl.suggestedFilename(), 'MapArt_sunset.mcaddon'); f = await unzip(dl); assert.ok(f['MapArt_sunset/manifest.json'] && f['MapArt_sunset/functions/manual.mcfunction']);
  assert.equal(await page.getByLabel('Commands to run').textContent(), '/function mapart/sunset\n/function mapart/sunset/done');
  // From Design: flat, then as a 3D model.
  await page.goto(`${origin}${BASE}index.html#/mcdesign`);
  const png = await page.evaluate(async () => { const c = document.createElement('canvas'); c.width = 320; c.height = 160; const x = c.getContext('2d'); x.fillStyle = '#a12722'; x.fillRect(0, 0, 320, 80); x.fillStyle = '#e9ecec'; x.fillRect(0, 80, 320, 80); const b = await new Promise((ok) => c.toBlob(ok, 'image/png')); return [...new Uint8Array(await b.arrayBuffer())]; });
  const design = async () => { await page.goto(`${origin}${BASE}index.html#/mcdesign`); await page.locator('#mcd-photo').setInputFiles({ name: 'flag.png', mimeType: 'image/png', buffer: Buffer.from(png) }); await page.getByRole('tab', { name: 'Standard · 64×32' }).waitFor(); };
  await design(); await page.getByRole('button', { name: '🧱 Add-on (flat)' }).click(); await page.waitForURL(/#\/mapart$/);
  await page.getByText('From Design · standard').waitFor();
  assert.match(await page.getByLabel('The art', { exact: true }).textContent(), /^64 × 32 · 2,048 blocks/);
  await page.getByRole('tab', { name: '🔑 Code' }).click(); await page.getByLabel('Placement').selectOption('flat');
  const flag = codeToArt((await page.locator('.mab-code .mab-cmd').textContent()).slice(14)); assert.deepEqual([flag.w, flag.h], [64, 32]);
  assert.ok(flag.blocks.some((b) => /red/.test(b)) && flag.blocks.some((b) => /white/.test(b)));
  await design(); await page.getByRole('button', { name: '🧱 Add-on (3D)' }).click(); await page.waitForURL(/#\/mapart$/);
  await page.getByRole('group', { name: '3D view' }).waitFor();
  await page.getByText('Codes are for flat pictures and walls').waitFor();
  await page.getByRole('tab', { name: '📦 Add-on file' }).click();
  assert.equal(await page.getByLabel('Art name').inputValue(), 'flag-standard-3d');
  [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: '⬇️ Make the add-on' }).click()]);
  assert.equal(dl.suggestedFilename(), 'MapArt_flag_standard_3d.mcaddon');
  f = await unzip(dl); assert.match(JSON.parse(new TextDecoder().decode(f['MapArt_flag_standard_3d/manifest.json'])).header.description, /^3D build 64×\d+×32/);
  assert.deepEqual(errors, []);
  await context.close();
});

test('Map Art Builder → 🕘 Recent codes: a copied code remembered (name and upload date, no picture), in Saved Files, and on another device', async () => {
  const files = []; const folders = []; let n = 0;
  const handle = (req) => {
    if (req.action === 'ping') return { ok: true, folder: 'Saved Files', version: 5 };
    if (req.action === 'folders') return { ok: true, folders: folders.map((f) => ({ id: f.id, name: f.name, path: f.name })) };
    if (req.action === 'list') return { ok: true, files: files.filter((f) => f.folder === (req.folder ?? '')).map(({ id, name, type }) => ({ id, name, type })), folders: [], path: [] };
    if (req.action === 'upload') { let fid = ''; if (req.folder) { let f = folders.find((x) => x.name === req.folder); if (!f) { f = { id: `d${++n}`, name: req.folder }; folders.push(f); } fid = f.id; } const f = { id: `f${++n}`, name: req.name, type: req.type, data: req.data, folder: fid }; files.push(f); return { ok: true, file: { id: f.id, name: f.name } }; }
    if (req.action === 'download') { const f = files.find((x) => x.id === req.id); return { ok: true, name: f.name, type: f.type, data: f.data }; }
    if (req.action === 'delete') { const i = files.findIndex((x) => x.id === req.id); if (i >= 0) files.splice(i, 1); return { ok: true }; }
    return { ok: false, error: 'unknown' };
  };
  const URL_ = 'https://script.google.com/macros/s/test/exec';
  const device = async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }); await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
    await ctx.addInitScript(([u]) => { localStorage.setItem('cc.savedFiles', JSON.stringify({ url: u, key: 'k'.repeat(24) })); }, [URL_]);
    // (Answers a little late, as Drive does: the panel redraws while it's being used.)
    await ctx.route(URL_, async (route) => { const body = JSON.stringify(handle(JSON.parse(route.request().postData()))); await new Promise((r) => setTimeout(r, 250)); await route.fulfill({ status: 200, contentType: 'application/json', body }); });
    const page = await ctx.newPage(); page.on('dialog', (d) => d.accept()); await page.goto(`${origin}${BASE}index.html#/mapart`); return { ctx, page };
  };
  // Device 1: a photo, its code copied: remembered, sent to Saved Files/Map Art codes as a text file of its commands.
  const one = await device(); const p1 = one.page;
  const photo = await p1.evaluate(async () => { const c = document.createElement('canvas'); c.width = 200; c.height = 100; const x = c.getContext('2d'); x.fillStyle = '#35399d'; x.fillRect(0, 0, 200, 100); x.fillStyle = '#e9ecec'; x.fillRect(50, 25, 100, 50); for (let i = 0; i < 60; i++) { x.fillStyle = ['#a12722', '#f1af15', '#5ea918', '#3aafd9'][i % 4]; x.fillRect((i * 37) % 196, (i * 23) % 96, 4, 4); } const b = await new Promise((ok) => c.toBlob(ok, 'image/png')); return [...new Uint8Array(await b.arrayBuffer())]; });
  await p1.locator('#mab-photo').setInputFiles({ name: 'castle.png', mimeType: 'image/png', buffer: Buffer.from(photo) });
  await p1.getByLabel('Code size').waitFor();
  const cmd = await p1.locator('.mab-pieces .mab-cmd').first().textContent();
  // 💾 Save Recent (above the Copy buttons): all its commands kept at once; the status says it's on every device.
  assert.equal(await p1.getByLabel('Save status').textContent(), 'Not saved yet.');
  await p1.getByRole('button', { name: 'Save Recent' }).click();
  await p1.waitForFunction(() => /^✅ Saved: on all your devices/.test(document.querySelector('[aria-label="Save status"]')?.textContent ?? ''));
  assert.equal(await p1.getByRole('button', { name: 'Save Recent' }).textContent(), '✓ Saved');
  await p1.getByText('🕘 Recent codes (1)').waitFor();
  // (Copying it after: still the one entry.)
  await p1.getByRole('button', { name: 'Copy command 1' }).click();
  await p1.getByText('🕘 Recent codes (1)').waitFor();
  await p1.waitForFunction(() => /☁️/.test(document.querySelector('.mab-recent-list li summary')?.textContent ?? ''));
  assert.match(await p1.locator('.mab-recent-list li summary').first().textContent(), /^castle · .+ · 1 command · ☁️$/);
  assert.equal(files.length, 1); assert.match(files[0].name, /^castle \d{4}-\d\d-\d\d \d{4}\.txt$/); assert.equal(folders[0].name, 'Map Art codes');
  const text = Buffer.from(files[0].data, 'base64').toString('utf8'); assert.ok(text.includes(cmd)); assert.match(text, /^Map Art code: castle\nUploaded: /); assert.ok(!/data:image|PNG/.test(text));
  // A code in several commands: Save Recent keeps them all as one entry.
  await p1.getByText('Code options').click(); await p1.getByLabel('Characters').selectOption('plain'); await p1.getByLabel('Piece length').selectOption('120');
  const parts = Number((await p1.getByLabel('Code size').textContent()).match(/^(\d+) commands/)?.[1] ?? 1); assert.ok(parts > 1, `${parts}`);
  await p1.getByRole('button', { name: 'Save Recent' }).click();
  await p1.waitForFunction(() => /^✅ Saved/.test(document.querySelector('[aria-label="Save status"]')?.textContent ?? ''));
  await p1.getByText('🕘 Recent codes (2)').waitFor();
  assert.match(await p1.locator('.mab-recent-list li summary').first().textContent(), new RegExp(`^castle · .+ · ${parts} commands · ☁️$`));
  assert.equal(files.length, 2); assert.equal(Buffer.from(files[1].data, 'base64').toString('utf8').split('\n').filter((l) => l.startsWith('/mapart:build ')).length, parts);
  await p1.getByLabel('Characters').selectOption('compact'); await p1.getByLabel('Piece length').selectOption('450');
  await p1.locator('.mab-recent-list li summary').first().click(); await p1.getByRole('button', { name: 'Delete castle' }).first().click(); await p1.getByText('🕘 Recent codes (1)').waitFor();
  // Kept after a reload, and its command copies from the list.
  await p1.reload(); await p1.getByRole('tab', { name: '🔑 Code' }).waitFor(); await p1.getByText('🕘 Recent codes (1)').waitFor();
  await p1.locator('.mab-recent-list li summary').first().click(); await p1.getByRole('button', { name: 'Copy castle command 1' }).click();
  assert.equal(await p1.evaluate(() => navigator.clipboard.readText()), cmd);
  // Device 2: the castle's code is there, from Saved Files.
  const two = await device(); const p2 = two.page;
  await p2.getByText('🕘 Recent codes (1)').waitFor(); await p2.getByText('1 code from your other devices.').waitFor();
  await p2.locator('.mab-recent-list li summary').first().click(); assert.equal(await p2.locator('.mab-recent-list .mab-cmd').first().textContent(), cmd);
  // Deleted there: gone from Saved Files too.
  await p2.getByRole('button', { name: 'Delete castle' }).click(); await p2.getByText('None yet: copy a code').waitFor(); assert.equal(files.length, 0);
  await one.ctx.close(); await two.ctx.close();
});

test('WorldAtlas → 🌍 Worlds: several named worlds, each with its own seed and markers; the first keeps its data and sync', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } }); const page = await context.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('dialog', (d) => d.accept());
  const seedShown = async () => { await page.getByRole('button', { name: 'Settings' }).click(); const v = await page.getByLabel('Seed', { exact: true }).inputValue(); await page.getByRole('button', { name: 'Close' }).first().click(); return v; };
  // (Read straight from IndexedDB on a page without the worlds script.)
  const plain = await context.newPage(); await plain.goto(`${origin}${BASE}decryption/decrypt.html`);
  const kv = (db) => plain.evaluate((name) => new Promise((ok) => { const r = indexedDB.open(name, 1); r.onsuccess = () => { const q = r.result.transaction('kv').objectStore('kv').get('settings'); q.onsuccess = () => { ok(q.result?.seed ?? null); r.result.close(); }; }; }), db);
  await page.goto(`${origin}${BASE}apps/worldatlas/index.html`);
  // The first world: "My world", WorldAtlas's own data as before (its default seed).
  await page.getByRole('button', { name: 'World: My world. Change world' }).waitFor();
  assert.equal(await seedShown(), '-2829401596156382806');
  // + New world: a name and a seed; it opens on that seed, with no markers.
  await page.getByRole('button', { name: /^World: / }).click();
  await page.getByLabel('New world name').fill('Hardcore'); await page.getByLabel('New world seed').fill('12345');
  await Promise.all([page.waitForEvent('load'), page.getByRole('button', { name: 'Add and open' }).click()]);
  await page.getByRole('button', { name: 'World: Hardcore. Change world' }).waitFor();
  assert.equal(await page.title(), 'Hardcore · WorldAtlas');
  assert.equal(await seedShown(), '12345');
  // Its seed changed in WorldAtlas's settings stays with it; the first world's is untouched.
  const dbs = (await plain.evaluate(() => indexedDB.databases())).map((d) => d.name).sort();
  assert.equal(dbs.length, 2); assert.ok(dbs.includes('worldatlas') && dbs.some((n) => /^worldatlas-w/.test(n)));
  assert.equal(await kv('worldatlas'), '-2829401596156382806', 'the first world keeps its own seed'); assert.equal(await kv(dbs.find((n) => n !== 'worldatlas')), '12345');
  // Its sync goes nowhere (the first world's only).
  assert.match(await page.evaluate(() => fetch('https://script.google.com/macros/s/x/exec').then(() => 'sent', (e) => e.message)), /first world \(My world\) only/);
  // A third world, an unsigned seed (stored signed, as WorldAtlas keeps it); the list; back to the first.
  await page.getByRole('button', { name: /^World: / }).click();
  await page.getByLabel('New world name').fill('Hardcore'); await page.getByLabel('New world seed').fill('5');
  await page.getByRole('button', { name: 'Add and open' }).click(); await page.getByText('There\'s already a world with that name.').waitFor();
  await page.getByLabel('New world name').fill('Island'); await page.getByLabel('New world seed').fill('18446744073709551615');
  await Promise.all([page.waitForEvent('load'), page.getByRole('button', { name: 'Add and open' }).click()]);
  assert.equal(await seedShown(), '-1');
  await page.getByRole('button', { name: /^World: / }).click();
  await page.locator('.cc-worlds-what').nth(2).waitFor();
  assert.deepEqual(await page.locator('.cc-worlds-what').evaluateAll((a) => a.map((x) => x.textContent)), ['My worldSeed -2829401596156382806', 'HardcoreSeed 12345', 'IslandSeed -1 · open now']);
  // Rename and delete (another world; the first and the open one can't be deleted).
  page.removeAllListeners('dialog'); page.once('dialog', (d) => d.accept('Speedrun'));
  await page.getByRole('button', { name: 'Rename Hardcore' }).click(); await page.getByText('SpeedrunSeed 12345').waitFor();
  assert.equal(await page.getByRole('button', { name: 'Delete My world' }).count(), 0); assert.equal(await page.getByRole('button', { name: 'Delete Island' }).count(), 0);
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Delete Speedrun' }).click(); await page.getByText('Deleted Speedrun.').waitFor();
  await Promise.all([page.waitForEvent('load'), page.getByRole('button', { name: 'Open My world' }).click()]);
  await page.getByRole('button', { name: 'World: My world. Change world' }).waitFor();
  assert.equal(await seedShown(), '-2829401596156382806');
  assert.equal((await plain.evaluate(() => indexedDB.databases())).length, 2, 'Speedrun\'s database gone');
  assert.deepEqual(errors, []);
  await context.close();
});
