// Admin from Home (`npm run test:web`): Storage or Apps, each behind its own password; the open Vault's picture; league
// badges on game cards.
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

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

test('Admin on Home: only the Vault\'s password asked, then the Vault; Private Socials in it (its own password, VSCO beside it); Socials is the sports news; the open Vault shows your round picture; league badges on game cards', async () => {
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
  // Admin: the Vault's password asked, nothing else said; wrong refused, right opens the Vault.
  await page.evaluate(async () => { const l = await import('./lib/hidden-lock.js'); await l.setPassword('vault42'); l.lock(); });
  const admin = page.getByRole('button', { name: 'Admin' }); await admin.click();
  const dlg = page.getByRole('dialog', { name: 'Admin' }); await dlg.getByLabel('Admin password').waitFor();
  assert.equal(await dlg.locator('h1, h2, h3, p:not(.admin-err)').count(), 0, 'no heading or explanation');
  assert.equal(await dlg.getByRole('link').count(), 0, 'no choices');
  await dlg.getByLabel('Admin password').fill('nope'); await dlg.getByRole('button', { name: 'Open' }).click();
  await dlg.getByText('Wrong password.').waitFor();
  await dlg.getByLabel('Admin password').fill('vault42'); await dlg.getByRole('button', { name: 'Open' }).click();
  await page.waitForURL(/#\/hidden$/); await page.locator('.vault-open').waitFor();
  assert.equal(await admin.isHidden(), true, 'only on Home');
  // In the Vault: Private Socials, asking Socials' own password; VSCO switched to at its top.
  await page.locator('.vault-case[data-app="privatesocials"]').click(); await page.waitForURL(/#\/privatesocials$/);
  await page.locator('.so-input[type="password"]').first().waitFor();
  await pickTab(page, { name: '◯ VSCO' }); await page.getByLabel('VSCO username').waitFor();
  await pickTab(page, { name: '📸 Socials' }); await page.locator('.so-input[type="password"]').first().waitFor();
  // Socials, from Home: the sports news only (no Admin, no VSCO in its settings).
  await page.goto(`${origin}${BASE}index.html#/socials`); await page.locator('.sp-top').waitFor();
  await page.getByRole('button', { name: 'Settings' }).click();
  assert.equal(await page.locator('.sp-sheet').getByRole('button', { name: /Admin/ }).count(), 0);
  assert.equal(await page.locator('.sp-sheet').getByRole('radio', { name: /VSCO/ }).count(), 0);
  // Old links to Socials' accounts go to Private Socials.
  await page.goto(`${origin}${BASE}index.html#/socials/admin`); await page.waitForURL(/#\/privatesocials$/);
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
