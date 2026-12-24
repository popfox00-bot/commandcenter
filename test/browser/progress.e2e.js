// The Saved pill and the work panel (`npm run test:web`, lib/progress-ui.js): a change in an app shows Saving… then
// Saved; a Notes backup to Saved Files is a card with a bar, then ✓ and what was done, and the pill says Synced; with
// Saved Files down, the card says what went wrong and the pill Not synced. Tap the pill: what's saved where.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, resolve, extname } from 'node:path';
import { chromium } from 'playwright';
import { fakeSavedFiles } from './fake-saved-files.js';

const WEB = resolve(import.meta.dirname, '../../web');
const BASE = '/commandcenter/web/';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.wasm': 'application/wasm' };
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

async function openApp(context, hash = '') {
  const page = await context.newPage(); const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${origin}${BASE}${hash}`);
  return { page, errors };
}
const pill = (page) => page.locator('#save-pill');

test('a change: the pill says Saving…, then Saved; its details say when, and that Saved Files isn\'t set up', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const { page, errors } = await openApp(context, '#/notes');
  await page.getByRole('button', { name: '+ Note' }).waitFor();
  // (Settled first: the page's own start-up writes hold "Saving…" a moment, so it's this change that moves it after. The
  // key has no "test" in it: keys like that are bookkeeping, not changes, and don't count.)
  await page.waitForFunction(() => document.querySelector('#save-pill')?.dataset.state === 'saved');
  assert.match(await pill(page).textContent(), /Saved/);
  // (Every state the pill passes through, recorded as it changes: the brief Saving… isn't missed between two looks.)
  await page.evaluate(() => {
    const p = document.querySelector('#save-pill'); window.__pillStates = [];
    new MutationObserver(() => { const s = p.dataset.state; if (window.__pillStates.at(-1) !== s) window.__pillStates.push(s); }).observe(p, { attributes: true, attributeFilter: ['data-state'] });
  });
  await page.evaluate(() => localStorage.setItem('cc.pill-check.change', '1'));
  await page.waitForFunction(() => { const s = window.__pillStates; const i = s.indexOf('saving'); return i >= 0 && s.indexOf('saved', i) > i; });
  await pill(page).click();
  const pop = page.getByRole('dialog', { name: 'Status details' });
  assert.match(await pop.textContent(), /On this phone.*saved just now.*Saved Files \(Drive\)Not set up/);
  await page.keyboard.press('Escape'); assert.ok(await pop.isHidden());
  // (A clock that doesn't move (set by hand, or a test's): the brief Saving… still ends.)
  await page.clock.setFixedTime(new Date('2026-12-16T12:00:00Z'));
  await page.evaluate(() => localStorage.setItem('cc.pill-check.change', '2'));
  await page.waitForFunction(() => document.querySelector('#save-pill')?.dataset.state === 'saved');
  assert.deepEqual(errors, []); await context.close();
});

test('a Notes backup: a card with its bar, then ✓ and what was done, the pill Synced; Saved Files down: what went wrong, Not synced', async () => {
  const fake = fakeSavedFiles(); const URL_ = 'https://script.google.com/macros/s/TEST/exec'; let down = false;
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await context.addInitScript((u) => localStorage.setItem('cc.savedFiles', JSON.stringify({ url: u, key: 'k3y' })), URL_);
  const { page, errors } = await openApp(context, '#/notes'); await fake.route(context, URL_, { delay: 500, down: () => down });
  await page.getByRole('region', { name: 'Encrypted Notes' }).getByRole('button', { name: 'Not now' }).click().catch(() => {});
  await page.getByRole('button', { name: '+ Note' }).click(); await page.fill('.nt-title', 'Groceries'); await page.fill('.nt-body', 'milk');
  await page.getByRole('button', { name: '‹ Notes' }).click();
  await page.getByRole('region', { name: 'Backup' }).getByRole('button', { name: 'Back up to Saved Files' }).click();
  const panel = page.getByRole('status', { name: 'Work in progress' });
  const card = panel.locator('.cc-task', { hasText: 'Backing up your notes to Saved Files' });
  await card.waitFor(); assert.equal(await card.getByRole('progressbar').count(), 1);
  await page.waitForFunction(() => document.querySelector('#save-pill')?.dataset.state === 'syncing');
  await panel.locator('.cc-task.done', { hasText: 'Backed up 1 note to Saved Files' }).waitFor();
  await page.waitForFunction(() => document.querySelector('#save-pill')?.dataset.state === 'synced');
  assert.match(await pill(page).textContent(), /Synced/);
  await panel.locator('.cc-task').first().waitFor({ state: 'detached', timeout: 8000 });
  // (Saved Files on its own (a look, a plain upload, as an app does when it opens): the pill only, yellow, no card.)
  await page.evaluate(async () => { const F = await import('./lib/saved-files.js'); const api = F.savedFiles(F.getConfig()); window.__look = api.list(); });
  await page.waitForFunction(() => document.querySelector('#save-pill')?.dataset.state === 'checking');
  assert.match(await pill(page).textContent(), /Checking…/);
  await page.evaluate(() => window.__look);
  await page.waitForTimeout(1200); assert.equal(await panel.locator('.cc-task').count(), 0, 'no card for it');
  await page.waitForFunction(() => document.querySelector('#save-pill')?.dataset.state === 'synced');
  // Saved Files down.
  down = true;
  await page.getByRole('region', { name: 'Backup' }).getByRole('button', { name: 'Back up to Saved Files' }).click();
  const bad = panel.locator('.cc-task.failed'); await bad.waitFor();
  assert.match(await bad.textContent(), /Backing up your notes to Saved Files: didn't finish/);
  await page.waitForFunction(() => document.querySelector('#save-pill')?.dataset.state === 'error');
  assert.match(await pill(page).textContent(), /Not synced/);
  await bad.getByRole('button', { name: 'Dismiss' }).click(); await bad.waitFor({ state: 'detached' });
  await pill(page).click(); assert.match(await page.getByRole('dialog', { name: 'Status details' }).textContent(), /didn't go through.*kept on this phone.*Done lately/);
  assert.deepEqual(errors.filter((e) => !/script\.google\.com|Failed to load resource/.test(e)), []); await context.close();
});
