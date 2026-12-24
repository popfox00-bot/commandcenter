// The arrow keys: among the home screen's tiles and the Dock on any screen; on a TV (a remote) everywhere, and its
// Back button closes a dialog or goes back a screen.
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

test('home screen: the arrow keys move between tiles (right along the row, down a row), Enter opens the app', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
  await page.goto(`${origin}${BASE}#/`); await page.waitForSelector('#view-home .app-tile');
  const tiles = page.locator('#view-home .app-tile:visible');
  await tiles.first().focus();
  const at = () => page.evaluate(() => { const a = document.activeElement; const r = a.getBoundingClientRect(); return { app: a.dataset.app ?? a.getAttribute('aria-label'), x: Math.round(r.left), y: Math.round(r.top) }; });
  const a0 = await at();
  await page.keyboard.press('ArrowRight'); const a1 = await at();
  assert.ok(a1.x > a0.x && Math.abs(a1.y - a0.y) < 8, `right along the row: ${JSON.stringify([a0, a1])}`);
  await page.keyboard.press('ArrowDown'); const a2 = await at();
  assert.ok(a2.y > a1.y && Math.abs(a2.x - a1.x) < 30, `down a row: ${JSON.stringify([a1, a2])}`);
  await page.keyboard.press('ArrowUp'); assert.deepEqual(await at(), a1, 'up again');
  // (The home screen redrawn meanwhile (a reminder, a synced layout): the place is kept.)
  await page.evaluate(() => window.dispatchEvent(new Event('cc-layout')));
  assert.deepEqual(await at(), a1, 'still on the same tile after a redraw');
  // Enter opens it: the address changes (an app, in Command Center or on a page of its own), or a folder opens.
  const start = page.url();
  await page.keyboard.press('Enter');
  await Promise.race([page.waitForURL((u) => u.toString() !== start), page.waitForSelector('.home-folder')]);
  assert.deepEqual(errors.filter((e) => !/Execution context was destroyed/.test(e)), []);
  await context.close();
});

test('a TV: the arrows reach the buttons in an app too; Back closes a dialog, then goes back a screen; a text box keeps its arrows', async () => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
  await page.goto(`${origin}${BASE}#/`); await page.waitForSelector('#view-home', { state: 'attached' });
  await page.goto(`${origin}${BASE}#/notes`); await page.getByRole('button', { name: '+ Note' }).waitFor();
  await page.evaluate(() => { document.documentElement.dataset.device = 'tv'; }); // (what lib/screen-fit.js marks for a remote-only screen)
  // Nothing chosen yet: the first arrow picks the first thing on screen; more arrows move on.
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('ArrowDown');
  const first = await page.evaluate(() => document.activeElement?.tagName);
  assert.ok(['A', 'BUTTON', 'INPUT'].includes(first), `something chosen: ${first}`);
  const seen = new Set();
  for (let i = 0; i < 6; i++) { await page.keyboard.press(i % 2 ? 'ArrowRight' : 'ArrowDown'); seen.add(await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 60))); }
  assert.ok(seen.size >= 2, 'the arrows move between buttons');
  // A text box keeps its arrows.
  const search = page.getByPlaceholder('Search notes'); await search.fill('abc'); await search.focus();
  await page.keyboard.press('ArrowLeft');
  assert.equal(await page.evaluate(() => document.activeElement.placeholder), 'Search notes', 'still in the text box');
  // Back: a dialog closes first; then the screen before.
  await page.evaluate(() => { const d = document.createElement('dialog'); d.id = 'tv-test'; d.innerHTML = '<button>OK</button>'; document.body.append(d); d.showModal(); });
  await page.evaluate(() => document.querySelector('#tv-test button').focus());
  const back = (how) => page.evaluate((h) => (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...h })), how);
  await back({ key: 'BrowserBack' });
  assert.equal(await page.evaluate(() => document.querySelector('#tv-test').open), false, 'the dialog closed');
  await page.evaluate(() => document.querySelector('#view-app button, #view-app a')?.focus());
  await back({ key: 'Unidentified', keyCode: 461 }); // (an LG TV's Back)
  await page.waitForFunction(() => !location.hash.startsWith('#/notes'));
  assert.deepEqual(errors, []);
  await context.close();
});
