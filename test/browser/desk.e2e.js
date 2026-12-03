// On a computer (`npm run test:web`): three screens side by side, an app open on each at once (its group's screen), kept
// after a reload; ‹ back to a screen's apps; Home clears them; the assistant opens on the right screen; a window of one screen.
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


test('Desk: three screens, an app on each at once, kept after a reload; ‹ and Home; the assistant\'s app on its screen; one screen alone', async () => {
  const context = await browser.newContext({ viewport: { width: 1600, height: 900 } });
  const page = await context.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${origin}${BASE}index.html`);
  const scr = (n) => page.locator(`.dscreen[data-screen="${n}"]`);
  await scr(3).waitFor(); assert.equal(await page.locator('.dscreen').count(), 3);
  assert.deepEqual(await page.locator('.dscreen-name').allTextContents(), ['Productivity', 'Creativity', 'Games']);
  assert.ok(await page.locator('#view-home').isHidden(), 'no phone home screen');
  // An app on each, all open at once.
  await scr(1).locator('.app-tile[data-app="calculator"]').click(); await scr(1).locator('.calc-pad').waitFor();
  await scr(2).locator('.app-tile[data-app="rap"]').click(); await scr(2).getByRole('tab', { name: /Create/ }).waitFor();
  await scr(3).locator('.app-tile[data-app="minecraft"]').click(); await page.waitForURL(/#\/minecraft/);
  await scr(1).getByRole('button', { name: '7' }).click();
  assert.deepEqual(await page.locator('.dscreen-app').allTextContents(), ['Calculator', 'Rap', 'Minecraft']);
  assert.ok(await scr(1).locator('.calc-pad').isVisible(), 'Calculator still open beside the others');
  // Kept after a reload.
  await page.reload(); await scr(2).getByRole('tab', { name: /Create/ }).waitFor();
  assert.deepEqual(await page.locator('.dscreen-app').allTextContents(), ['Calculator', 'Rap', 'Minecraft']);
  // ‹: that screen back to its apps, the others as they are.
  await scr(2).getByRole('link', { name: 'Creativity: its apps' }).click(); await scr(2).locator('.app-tile[data-app="socials"]').waitFor();
  assert.deepEqual(await page.locator('.dscreen-app').allTextContents(), ['Calculator', '', 'Minecraft']);
  // The assistant: Socials opens on the Creativity screen.
  await page.getByRole('button', { name: /^Assistant/ }).click(); await page.getByLabel('What to do', { exact: true }).fill('open socials'); await page.getByLabel('What to do', { exact: true }).press('Enter');
  await page.waitForURL(/#\/socials/); await page.waitForFunction(() => document.querySelectorAll('.dscreen-app')[1].textContent === 'Socials');
  // Home (the Dock's middle button): every screen back to its apps.
  await page.evaluate(() => { location.hash = '#/'; }); await page.waitForFunction(() => [...document.querySelectorAll('.dscreen-app')].every((e) => !e.textContent));
  // A window of one screen (as Spread opens on another monitor): just that screen, every app opening on it.
  const one = await context.newPage(); await one.goto(`${origin}${BASE}index.html?screen=2#/calculator`);
  await one.locator('.dscreen[data-screen="2"] .calc-pad').waitFor();
  assert.ok(await one.locator('.dscreen[data-screen="1"]').isHidden()); assert.ok(await one.locator('.dscreen[data-screen="3"]').isHidden());
  assert.deepEqual(errors, []);
  await context.close();
});

test('Desk: a phone-sized window keeps the phone layout', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage(); await page.goto(`${origin}${BASE}index.html`);
  await page.locator('#view-home').waitFor(); assert.equal(await page.locator('.dscreen').count(), 0); assert.ok(await page.locator('#view-home').isVisible());
  await context.close();
});

test('Desk: Spread over 3 monitors: a window per screen; an app opened from the first goes to its screen\'s window; brought back', async () => {
  const context = await browser.newContext({ viewport: { width: 1600, height: 900 } });
  const page = await context.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${origin}${BASE}index.html`); await page.locator('.dscreen[data-screen="3"]').waitFor();
  const opened = []; context.on('page', (p) => opened.push(p));
  await page.getByRole('button', { name: '🖥️ Spread over 3 monitors' }).click();
  await page.getByRole('button', { name: 'Bring them back' }).waitFor();
  for (let i = 0; i < 50 && opened.length < 2; i++) await page.waitForTimeout(100);
  assert.deepEqual(opened.map((p) => new URL(p.url()).searchParams.get('screen')).sort(), ['2', '3']);
  assert.equal(await page.evaluate(() => [...document.querySelectorAll('.dscreen')].filter((s) => !s.hidden).length), 1, 'this window: the first screen');
  const w2 = opened.find((p) => p.url().includes('screen=2')); await w2.locator('.dscreen[data-screen="2"]').waitFor();
  await page.evaluate(() => { location.hash = '#/rap'; });
  await w2.waitForFunction(() => document.querySelector('.dscreen[data-screen="2"] .dscreen-app')?.textContent === 'Rap');
  await page.getByRole('button', { name: 'Bring them back' }).click();
  await page.waitForFunction(() => [...document.querySelectorAll('.dscreen')].filter((s) => !s.hidden).length === 3);
  assert.deepEqual(errors, []);
  await context.close();
});
