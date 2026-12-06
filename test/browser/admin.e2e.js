// Admin from Home (`npm run test:web`): Storage or Apps, each behind its own password; the open Vault's picture; league
// badges on game cards.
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

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

test('Admin on Home: Storage (the Vault) or Apps (Socials\' accounts), each asking its own password; the open Vault shows your round picture; league badges on game cards', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => { if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1');
    localStorage.setItem('cc.updates.sports', JSON.stringify({ 'nba:den': { games: [{ id: 'g9', date: new Date(Math.min(Date.now() + 60e3, new Date().setHours(23, 59, 0, 0))).toISOString(), state: 'pre', away: { abbr: 'LAL' }, home: { abbr: 'DEN' } }] } })); });
  await page.goto(`${origin}${BASE}index.html`);
  // The home card's game: its league's badge in the corner.
  assert.equal(await page.locator('.upd-game-line .league-badge').textContent(), 'NBA');
  // Offline: a note under the top bar, gone once back online.
  const off = page.locator('#offline-note'); assert.equal(await off.isHidden(), true);
  await context.setOffline(true); await off.waitFor(); assert.match(await off.textContent(), /Offline: everything on this phone still works/);
  await context.setOffline(false); await off.waitFor({ state: 'hidden' });
  // Admin → Storage: the Vault, asking for its password.
  const admin = page.getByRole('button', { name: 'Admin' }); await admin.click();
  const dlg = page.getByRole('dialog', { name: 'Admin' }); await dlg.getByRole('link', { name: /Storage/ }).click();
  await page.waitForURL(/#\/hidden$/); await page.locator('.vault-shut .hid-pw').first().waitFor();
  assert.equal(await admin.isHidden(), true, 'only on Home');
  // Admin → Apps: Socials' accounts, asking Socials' password.
  await page.goto(`${origin}${BASE}index.html#/`); await admin.click(); await page.getByRole('dialog', { name: 'Admin' }).getByRole('link', { name: /Apps/ }).click();
  await page.waitForURL(/#\/socials\/admin$/); await page.locator('.so-input[type="password"]').first().waitFor();
  // The open Vault: the door swung aside, a place for a picture; one chosen shows in the round doorway.
  await page.evaluate(() => sessionStorage.setItem('cc.hidden.open', '1'));
  await page.goto(`${origin}${BASE}index.html#/hidden`); await page.locator('.vault-open .vault-hole-empty').waitFor();
  await page.getByLabel('Choose a picture for Vault picture').setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: PNG });
  // (Cropped first: the photo editor, round.)
  const ed = page.getByRole('dialog', { name: 'Vault picture' }); await ed.waitFor(); assert.equal(await ed.locator('.se-round').count(), 1, 'a round crop');
  await ed.getByRole('button', { name: 'Done' }).click();
  await page.locator('.vault-hole.has-pic img').waitFor();
  await page.reload(); await page.locator('.vault-hole.has-pic img').waitFor();
  assert.deepEqual(errors, []);
  await context.close();
});
