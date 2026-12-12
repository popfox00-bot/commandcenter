// Socials' VSCO front (`npm run test:web`): chosen in ⚙ Settings; a username opens that profile on VSCO's own site.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, resolve, extname } from 'node:path';
import { chromium } from 'playwright';
import { pickTab } from './menu-kit.js';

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

test('Private Socials → VSCO (the switch at its top, in the Vault): each profile entered kept as an account for good (opened on VSCO, nothing fetched); its own page with a name, note and picture of yours; removed only when you say; back to Socials', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  const fetched = []; await context.route('https://**', (r) => { fetched.push(r.request().url()); r.abort(); });
  // (An older list, from before: kept as accounts.)
  await page.addInitScript(() => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('cc.socials.vsco', JSON.stringify([{ name: 'old.one', at: 1 }])); } });
  await context.addInitScript(() => { try { sessionStorage.setItem('cc.hidden.open', '1'); } catch { /* private mode */ } }); // (in the Vault: open here)
  await page.goto(`${origin}${BASE}index.html#/privatesocials`);
  await pickTab(page, { name: '◯ VSCO' });
  await page.locator('.vs').waitFor();
  assert.ok(await page.evaluate(() => document.body.classList.contains('socials-vsco')), 'the black-and-white look');
  assert.deepEqual(await page.locator('.vs-person strong').allTextContents(), ['old.one'], 'the older list kept as accounts');
  // A bad name: said so, nothing opened.
  await page.getByLabel('VSCO username').fill('two words'); await page.getByRole('button', { name: 'Open', exact: true }).click();
  await page.getByText(/isn't a VSCO username/).waitFor();
  // A link pasted: opened on VSCO in a new tab, and kept as an account.
  await page.evaluate(() => { window.__opened = []; window.open = (u, t, f) => { window.__opened.push([u, t, f]); return null; }; });
  await page.getByLabel('VSCO username').fill('https://vsco.co/Studio_42/gallery'); await page.getByRole('button', { name: 'Open', exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.__opened), [['https://vsco.co/studio_42/gallery', '_blank', 'noopener,noreferrer']]);
  await page.getByText('Added @studio_42 to your accounts.').waitFor();
  // One added without opening it.
  await page.getByLabel('VSCO username').fill('@ex.photos'); await page.getByRole('button', { name: '＋ Add without opening' }).click();
  assert.equal((await page.evaluate(() => window.__opened)).length, 1, 'not opened');
  assert.deepEqual(await page.locator('.vs-person strong').allTextContents(), ['ex.photos', 'studio_42', 'old.one']);
  assert.match(await page.locator('.vs-h').textContent(), /Accounts · 3/);
  assert.equal(await page.getByRole('link', { name: 'Open @studio_42 on VSCO' }).getAttribute('href'), 'https://vsco.co/studio_42/gallery');
  // Its page: Edit gives it a name and a note (and a picture of yours, cropped round).
  await page.getByRole('button', { name: '@studio_42: its page' }).click();
  await page.locator('.vs-profile').getByText('@studio_42').waitFor();
  assert.equal(await page.getByRole('link', { name: 'Open on VSCO ↗' }).getAttribute('href'), 'https://vsco.co/studio_42/gallery');
  await page.getByRole('button', { name: 'Edit' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Studio Forty-Two'); await page.getByLabel('Note', { exact: true }).fill('Film photos');
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEklEQVR4nGP4z8CAFWEXHbQSACj/P8Fu7N9hAAAAAElFTkSuQmCC', 'base64');
  await page.getByLabel('Choose a picture for @studio_42').setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: png });
  const ed = page.getByRole('dialog', { name: '@studio_42' }); await ed.waitFor(); await ed.getByRole('button', { name: 'Done' }).click();
  await page.getByText('Picture saved.').waitFor();
  await page.getByLabel('Name', { exact: true }).fill('Studio Forty-Two'); await page.getByLabel('Note', { exact: true }).fill('Film photos');
  await page.getByRole('button', { name: 'Save' }).click();
  await page.locator('.vs-pname', { hasText: 'Studio Forty-Two' }).waitFor(); await page.getByText('Film photos').waitFor();
  assert.equal(await page.locator('.vs-profile .vs-av.pic').count(), 1, 'its picture');
  // Kept after a reload, in the list with its name.
  await page.reload(); await page.locator('.vs').waitFor();
  assert.deepEqual(await page.locator('.vs-person strong').allTextContents(), ['ex.photos', 'Studio Forty-Two', 'old.one']);
  // Removed only when you say so.
  await page.getByRole('button', { name: '@old.one: its page' }).click(); await page.getByRole('button', { name: 'Edit' }).click();
  page.once('dialog', (d) => d.dismiss()); await page.getByRole('button', { name: 'Remove account' }).click();
  await page.getByRole('button', { name: '‹ Back' }).click(); await page.getByRole('button', { name: '‹ Accounts' }).click();
  assert.equal(await page.locator('.vs-row').count(), 3, 'kept when not confirmed');
  await page.getByRole('button', { name: '@old.one: its page' }).click(); await page.getByRole('button', { name: 'Edit' }).click();
  page.once('dialog', (d) => d.accept()); await page.getByRole('button', { name: 'Remove account' }).click();
  await page.locator('.vs-h', { hasText: 'Accounts · 2' }).waitFor();
  // Back to Socials (its password first): the usual look; VSCO remembered as where it was left otherwise.
  await pickTab(page, { name: '📸 Socials' });
  await page.locator('.so-input[type="password"]').first().waitFor(); assert.equal(await page.evaluate(() => document.body.classList.contains('socials-vsco')), false);
  assert.equal(await page.locator('.vs').count(), 0);
  assert.ok(!fetched.some((u) => /vsco/.test(u)), 'nothing fetched from VSCO');
  assert.deepEqual(errors, []);
  await context.close();
});
