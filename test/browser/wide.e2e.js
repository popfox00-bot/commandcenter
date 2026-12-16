// Wide and narrow windows (`npm run test:web`, lib/wide.js): on an iPad-sized window the home screen is two columns and an
// app's stack of cards is two across (Settings), an app that opts out (Law School's tracker) keeps one; on a phone, and in
// a window narrower than a phone, one column with nothing cut off.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, resolve, extname } from 'node:path';
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';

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

const open = async (width, height = 820) => { const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block' }); const page = await context.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(String(e))); return { context, page, errors }; };
const boxes = (page, sel) => page.$$eval(sel, (ns) => ns.map((n) => { const r = n.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width) }; }));

test('an iPad-sized window: the home screen in two columns, Settings\' sections two across (opening one moves nothing), Law School\'s tracker in one', async () => {
  const { context, page, errors } = await open(1180);
  await page.goto(`${origin}${BASE}index.html#/`); await page.locator('#app-grid .app-tile').first().waitFor();
  const [extras] = await boxes(page, '#home-extras'); const [apps] = await boxes(page, '#app-grid');
  assert.ok(apps.x >= extras.x + extras.w, 'the apps at the right of your cards');
  await page.goto(`${origin}${BASE}index.html#/settings`);
  await page.waitForSelector('[data-cc-cols] > .card:nth-child(4)');
  const cards = await boxes(page, '[data-cc-cols] > .card');
  assert.equal(cards[0].y, cards[1].y, 'two side by side'); assert.ok(cards[1].x > cards[0].x + cards[0].w - 1);
  assert.ok(cards[0].w > 400, 'each half the page, not half a phone');
  const before = cards.map((c) => c.x);
  await page.locator('[data-cc-cols] > .card').first().locator('summary, button').first().click();
  await page.waitForTimeout(200);
  assert.deepEqual((await boxes(page, '[data-cc-cols] > .card')).map((c) => c.x), before, 'opening a section moves no card to the other column');
  await page.goto(`${origin}${BASE}index.html#/lawschool`); await page.locator('.law').waitFor(); await page.waitForTimeout(200);
  assert.equal(await page.locator('[data-cc-cols]').count(), 0, 'Law School\'s tracker opts out');
  assert.deepEqual(errors, []); await context.close();
});

for (const width of [390, 340]) {
  test(`a ${width} px window: one column, nothing wider than the window`, async () => {
    const { context, page, errors } = await open(width, 760);
    for (const route of ['', 'settings', 'garage']) {
      await page.goto(`${origin}${BASE}index.html#/${route}`); await page.waitForTimeout(600);
      assert.equal(await page.locator('[data-cc-cols]').count(), 0);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${route || 'home'}: no sideways scroll`);
    }
    assert.deepEqual(errors, []); await context.close();
  });
}

test('each app\'s background art: its pattern and watermark in its colours while it\'s open, none on Home', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const page = await context.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`${origin}${BASE}index.html#/workouts`);
  await page.waitForFunction(() => /data:image\/svg\+xml/.test(getComputedStyle(document.body).backgroundImage));
  const art = await page.evaluate(() => decodeURIComponent(document.body.style.getPropertyValue('--scene-pattern-l')));
  assert.match(art, /stroke='#dc2626'/, 'Workouts\' red');
  await page.goto(`${origin}${BASE}index.html#/`); await page.locator('#app-grid .app-tile').first().waitFor();
  assert.ok(!/data:image\/svg/.test(await page.evaluate(() => getComputedStyle(document.body).backgroundImage)), 'none on Home');
  assert.deepEqual(errors, []); await context.close();
});
