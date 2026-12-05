// World (`npm run test:web`): the map (a country tapped: its bio from Wikipedia; a pin added with notes, a photo and a
// date of its own; kept), and Trivia (countries named any way, a live count, the clock, given up, the high score kept).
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


test('Travel (was World): a country tapped shows its bio; a pin with notes, a photo and a date; World Trivia (its own app in Games) counts answers (any spelling) and keeps the best', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const json = (body) => ({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
  await context.route('https://en.wikipedia.org/api/rest_v1/page/summary/**', (r) => { const t = decodeURIComponent(r.request().url().split('/summary/')[1]).replace(/_/g, ' '); return r.fulfill(json({ title: t, type: 'standard', extract: `${t} is a place.`, content_urls: { desktop: { page: `https://en.wikipedia.org/wiki/${t}` } }, thumbnail: { source: 'https://upload.wikimedia.org/test.png' } })); });
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  await context.route('https://upload.wikimedia.org/**', (r) => r.fulfill({ status: 200, contentType: 'image/png', headers: { 'access-control-allow-origin': '*' }, body: png }));
  const page = await context.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${origin}${BASE}index.html`);
  assert.equal(await page.locator('.app-tile[data-app="world"] .app-name').textContent(), 'Travel');
  await page.locator('.app-tile[data-app="world"]').click(); await page.waitForURL(/#\/world$/);
  await page.locator('#app-host').getByRole('heading', { name: 'Travel' }).waitFor(); assert.equal(await page.getByRole('tab', { name: '🏆 Trivia' }).count(), 0, 'no Trivia tab in Travel');
  const map = page.locator('canvas.world-map[data-ready="1"]'); await map.waitFor();
  // The middle of the opening view (10°E, 20°N): Niger. Tapped: its bio and picture (kept here).
  const box = await map.boundingBox(); await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  const place = page.getByRole('region', { name: 'Place' }); await place.getByRole('heading', { name: 'Niger' }).waitFor();
  await place.getByText('Niger is a place.').waitFor(); assert.match(await place.locator('.world-img').getAttribute('src'), /^data:image\/jpeg/);
  // A pin: tapped onto the map, named for the country; notes, a photo, a date of its own.
  await page.getByRole('button', { name: '📍 Add pin' }).click(); await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  const pin = page.getByRole('region', { name: 'Pinned place' }); await pin.getByRole('heading', { name: 'Niger' }).waitFor();
  assert.match(await pin.textContent(), /\(the day it was added\)/);
  await pin.getByLabel('Notes').fill('Saw the desert.'); await pin.getByLabel('Notes').press('Tab');
  await pin.getByLabel('Photos to add').setInputFiles({ name: 'p.png', mimeType: 'image/png', buffer: png });
  await page.getByText('Added 1 photo to Niger.').waitFor(); await pin.locator('.world-photo img').waitFor();
  await pin.getByLabel('Custom date').fill('2024-07-04'); await pin.getByLabel('Custom date').dispatchEvent('change');
  await page.getByRole('button', { name: 'Niger' }).waitFor(); assert.match(await page.locator('.law-row').textContent(), /Jul 4, 2024 · 1 📷/);
  await page.getByText('📱 Photos on this device only (Saved Files isn\'t set up).').waitFor(); // (with Saved Files and its encryption: on all your devices)
  await page.reload(); await page.locator('canvas.world-map[data-ready="1"]').waitFor();
  const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('cc.world')).pins[0]); assert.equal(kept.notes, 'Saw the desert.'); assert.equal(kept.date, '2024-07-04'); assert.equal(kept.photos.length, 1);
  await page.getByRole('button', { name: 'Niger' }).click(); await page.getByRole('region', { name: 'Pinned place' }).locator('.world-photo img').waitFor();
  // Trivia: Countries. Started; answers in any spelling fill in; the count goes up; given up: the score kept.
  // (World Trivia: its own app in Games, on the home screen; old #/travel links open Travel.)
  await page.goto(`${origin}${BASE}index.html#/travel`); await page.waitForURL(/#\/world$/);
  await page.goto(`${origin}${BASE}index.html#/`); await page.locator('.app-tile[data-app="worldtrivia"]').click(); await page.waitForURL(/#\/worldtrivia$/);
  await page.locator('#app-host').getByRole('heading', { name: 'World Trivia' }).waitFor();
  await page.getByRole('button', { name: 'Start' }).click();
  const box2 = page.getByLabel('Type a country');
  for (const [a, name] of [['ivory coast', 'Ivory Coast'], ['UK', 'United Kingdom'], ['uae', 'United Arab Emirates'], ['Rep of Congo', 'Republic of the Congo'], ['saint kitts', 'Saint Kitts and Nevis']]) { await box2.fill(a); await page.getByText(`✓ ${name}`, { exact: true }).waitFor(); assert.equal(await box2.inputValue(), ''); }
  // "Niger" taken the moment it's typed (cleared); then "Nigeria" typed on past it (found already: the box kept).
  await box2.pressSequentially('niger'); await page.getByText('✓ Niger', { exact: true }).waitFor(); assert.equal(await box2.inputValue(), '');
  await box2.pressSequentially('nigeri'); assert.equal(await box2.inputValue(), 'nigeri'); await box2.press('a'); await page.getByText('✓ Nigeria', { exact: true }).waitFor(); assert.equal(await box2.inputValue(), '');
  await box2.fill('uk'); assert.equal(await box2.inputValue(), 'uk'); await box2.press('Enter'); await page.getByText('United Kingdom: already found.').waitFor(); assert.equal(await box2.inputValue(), '');
  assert.equal(await page.getByLabel('Found').textContent(), '7 / 197');
  // Its map zooms in but never becomes a globe; ⤢ Whole map puts it back.
  const tm = page.locator('canvas.world-map'); const view0 = await tm.getAttribute('data-view');
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Zoom out' }).click();
  assert.equal((await tm.getAttribute('data-view')).split(' ')[2], '1.00', 'no further out than the flat map');
  await page.getByRole('button', { name: 'Zoom in' }).click(); await page.getByRole('button', { name: 'Zoom in' }).click(); await page.waitForTimeout(100);
  assert.ok(Number((await tm.getAttribute('data-view')).split(' ')[2]) > 3);
  await page.getByRole('button', { name: 'Reset zoom' }).click(); await page.waitForTimeout(800); assert.equal(await tm.getAttribute('data-view'), view0);
  assert.match(await page.getByLabel('Time left').textContent(), /^1[45]:\d\d$/);
  await page.getByRole('button', { name: 'Give up' }).click();
  await page.getByText(/New best! You found 7 of 197/).waitFor();
  assert.match(await page.getByRole('region', { name: 'High scores' }).textContent(), /7\/197/);
  // Europe's capitals.
  await page.getByRole('listitem').filter({ hasText: 'Europe capitals' }).click(); await page.getByRole('button', { name: 'Start' }).click();
  await page.getByLabel('Type a capital').fill('Paris'); await page.getByText('✓ Paris (France)').waitFor();
  await page.getByLabel('Type a capital').fill('kiev'); await page.getByText('✓ Kyiv (Ukraine)').waitFor();
  assert.equal(await page.getByLabel('Found').textContent(), '2 / 46');
  await page.getByRole('button', { name: 'Give up' }).click();
  // Flags: every flag shown; typing its country names it.
  await page.getByRole('listitem').filter({ hasText: 'Flags of the world' }).click(); await page.getByRole('button', { name: 'Start' }).click();
  assert.equal(await page.locator('.world-flag').count(), 197);
  await page.getByLabel('Type a country').fill('france'); await page.locator('.world-flag.got[data-iso="FR"]', { hasText: 'France' }).waitFor();
  await page.getByRole('button', { name: 'Give up' }).click(); assert.ok(await page.locator('.world-flag.miss').count() > 190);
  // US states: typed, on the US map.
  await page.getByRole('listitem').filter({ hasText: 'US states' }).click(); await page.getByRole('button', { name: 'Start' }).click();
  await page.getByLabel('Type a state').fill('colorado'); await page.getByText('✓ Colorado', { exact: true }).waitFor(); assert.equal(await page.getByLabel('Found').textContent(), '1 / 50');
  await page.getByRole('button', { name: 'Give up' }).click();
  // Find the country: tap where it is (worked out from the map's view); three wrong taps (the sea) show it.
  await page.getByRole('listitem').filter({ hasText: 'Find the country' }).click(); await page.getByRole('button', { name: 'Start' }).click();
  const fm = page.locator('canvas.world-map[data-ready="1"]'); await fm.waitFor(); const b = await fm.boundingBox();
  const spot = async (lon, lat) => { const [lon0, lat0, z] = (await fm.getAttribute('data-view')).split(' ').map(Number); const k = (b.width / (2 * Math.PI)) * z; return [b.x + b.width / 2 + ((lon - lon0) * Math.PI / 180) * k, b.y + b.height / 2 + ((lat0 - lat) * Math.PI / 180) * k]; };
  const sea = await spot(-100, -50); for (let i = 0; i < 3; i++) { await page.mouse.click(sea[0], sea[1]); await page.waitForTimeout(80); }
  await page.getByText(/^✗ .* was there \(in red\)\.$/).waitFor();
  let right = false;
  for (let i = 0; i < 8 && !right; i++) {
    const name = await page.locator('.world-ask strong').textContent();
    const at = await page.evaluate(async (n) => { const { COUNTRIES } = await import('./apps/world/world-data.js'); const c = COUNTRIES.find((x) => x.name === n); return [c.latlng[1], c.latlng[0]]; }, name);
    const [x, y] = await spot(at[0], at[1]); await page.mouse.click(x, y); await page.waitForTimeout(120);
    right = /^✓ /.test(await page.locator('.world > p[role="status"]').textContent());
    if (!right) await page.getByRole('button', { name: 'Skip' }).click();
  }
  assert.ok(right, 'a country found by tapping it'); assert.match(await page.getByLabel('Found').textContent(), /^1 \/ 197$/);
  await page.getByRole('button', { name: 'Give up' }).click();
  assert.deepEqual(errors, []);
  await context.close();
});
