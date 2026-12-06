// Socials' VSCO front (`npm run test:web`): chosen in ⚙ Settings; a username opens that profile on VSCO's own site.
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

const F = (name, lat, lon, street, housenumber) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [lon, lat] }, properties: { osm_type: 'W', osm_id: Math.round(lat * 1e4), name, street, housenumber, city: 'Denver', state: 'Colorado' } });

test('Socials: ⚙ Settings → Front: VSCO; a black-and-white front; a username opens its profile on VSCO in a new tab (nothing fetched), kept under Recent; back to Sports', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  const fetched = []; await context.route('https://**', (r) => { fetched.push(r.request().url()); r.abort(); });
  await page.goto(`${origin}${BASE}index.html#/socials`);
  await page.locator('.sp').waitFor();
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('radio', { name: '◯ VSCO' }).click();
  await page.locator('.vs').waitFor(); assert.equal(await page.locator('.sp-feed').count(), 0, 'the Sports feed is gone');
  assert.ok(await page.evaluate(() => document.body.classList.contains('socials-vsco')), 'the black-and-white look');
  // A bad name: said so, nothing opened.
  await page.getByLabel('VSCO username').fill('two words'); await page.getByRole('button', { name: 'Open' }).click();
  await page.getByText(/isn't a VSCO username/).waitFor();
  // A link pasted: its profile opens on VSCO in a new tab.
  await page.evaluate(() => { window.__opened = []; window.open = (u, t, f) => { window.__opened.push([u, t, f]); return null; }; });
  await page.getByLabel('VSCO username').fill('https://vsco.co/Studio_42/gallery'); await page.getByRole('button', { name: 'Open' }).click();
  assert.deepEqual(await page.evaluate(() => window.__opened), [['https://vsco.co/studio_42/gallery', '_blank', 'noopener,noreferrer']]);
  assert.deepEqual(await page.locator('.vs-name').allTextContents(), ['sstudio_42']);
  assert.equal(await page.locator('.vs-name').getAttribute('href'), 'https://vsco.co/studio_42/gallery');
  // Kept after a reload: the front and the name.
  await page.reload(); await page.locator('.vs').waitFor(); assert.equal(await page.locator('.vs-row').count(), 1);
  await page.getByRole('button', { name: 'Remove studio_42' }).click(); assert.equal(await page.locator('.vs-row').count(), 0);
  // Back to Sports: the usual look.
  await page.getByRole('button', { name: 'Settings' }).click(); await page.getByRole('radio', { name: '🏆 Sports' }).click();
  await page.locator('.sp').waitFor(); assert.equal(await page.evaluate(() => document.body.classList.contains('socials-vsco')), false);
  assert.ok(!fetched.some((u) => /vsco/.test(u)), 'nothing fetched from VSCO');
  assert.deepEqual(errors, []);
  await context.close();
});
