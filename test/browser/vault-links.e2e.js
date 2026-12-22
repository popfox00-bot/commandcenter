// 🔗 Links (in the Vault), in the browser: saving, opening and counting, kept encrypted; links read off a screenshot;
// folders and stars; Private mode per browser; titles pasted and stars from titles; synced to Saved Files and opened on
// a second device with the Vault password. (Apart from the Download tests, so their load is shared out among CI's parts.)

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, resolve, extname } from 'node:path';
import { chromium } from 'playwright';
import { fakeSavedFiles } from './fake-saved-files.js';

const WEB = resolve(import.meta.dirname, '../../web');
const BASE_PATH = '/commandcenter/web/';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.wasm': 'application/wasm', '.traineddata': 'application/octet-stream', '.gz': 'application/gzip' };

let server; let browser; let origin;

before(async () => {
  server = createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (!path.startsWith(BASE_PATH)) { res.writeHead(404).end(); return; }
    const rel = path.slice(BASE_PATH.length) || 'index.html';
    try { res.writeHead(200, { 'content-type': TYPES[extname(rel)] ?? 'application/octet-stream' }).end(await readFile(join(WEB, rel))); } catch { res.writeHead(404).end(); }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  origin = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined });
  // (The Vault open, as after its password.)
  const plain = browser.newContext.bind(browser);
  browser.newContext = async (o) => { const c = await plain(o); await c.addInitScript(() => { try { sessionStorage.setItem('cc.hidden.open', '1'); } catch { /* private mode */ } }); return c; };
});
after(async () => { await browser?.close(); server?.close(); });

/** The Vault's password set (as the first time it's opened): its key made, so Links can open. */
const vaultPassword = (page, pw = 'vault-pass') => page.evaluate(async ([base, p]) => { const m = await import(`${base}lib/hidden-lock.js`); await m.setPassword(p); }, [BASE_PATH, pw]);

test('Vault → 🔗 Links: links saved (a YouTube video titled and given its cover by YouTube; a page it can\'t read as "Link #2" on its site), opened and counted, ★ favorites first, notes in ⌄ details, kept', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  // (The sites, as they'd answer: YouTube's own oEmbed and thumbnail; the news site lets no other page read it.)
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAACAAAAASCAIAAAC1qksFAAAAIUlEQVR4nGM8oaHBQEvARFPTRy0YtWDUglELRi0YtQAKAPYfATxSDevAAAAAAElFTkSuQmCC', 'base64'); // (a small red picture)
  await context.route('https://www.youtube.com/oembed**', (r) => r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ title: 'How to Fold a Shirt Fast', author_name: 'Folds' }) }));
  await context.route('https://i.ytimg.com/**', (r) => r.fulfill({ contentType: 'image/png', headers: { 'access-control-allow-origin': '*' }, body: png }));
  await context.route('https://news.example.org/**', (r) => r.abort());
  const page = await context.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${origin}${BASE_PATH}#/hidden`);
  await vaultPassword(page);
  await page.click('#app-host .vault-case[data-app="links"]');
  await page.waitForSelector('.lk-input');
  // (Added on Enter, or as soon as it's pasted: no Add button.)
  await page.fill('.lk-input', 'https://www.youtube.com/watch?v=abcDEF12345&utm_source=share');
  await page.press('.lk-input', 'Enter');
  await page.waitForSelector('.lk-title >> text=How to Fold a Shirt Fast');
  assert.match(await page.getAttribute('.lk-item .lk-cover', 'src'), /^data:image\/jpeg/, 'its cover, kept small');
  await page.fill('.lk-input', 'news.example.org/story-123');
  await page.press('.lk-input', 'Enter');
  await page.waitForSelector('.lk-title >> text=Link #2');
  await page.waitForFunction(() => [...document.querySelectorAll('.lk-meta')].some((m) => m.textContent === 'news.example.org · 👁 0'));
  // Opened (here: this browser, chosen in ⚙): counted, and most viewed first.
  await page.evaluate(() => { window.__opened = []; window.open = (u) => { window.__opened.push(u); return null; }; });
  await page.getByRole('button', { name: 'Links settings' }).click(); await page.getByLabel('🌐 This browser').check();
  assert.match(await page.textContent('.lk-priv-note'), /can't be asked for a private tab/, 'Private mode on: this browser can\'t, and says so');
  await page.getByRole('button', { name: '‹ Links' }).click();
  const titles = () => page.$$eval('.lk-title', (els) => els.map((e) => e.textContent));
  await page.getByRole('button', { name: /^Open Link #2/ }).click();
  await page.getByRole('button', { name: /^Open Link #2/ }).click();
  assert.deepEqual(await page.evaluate(() => window.__opened), ['https://news.example.org/story-123', 'https://news.example.org/story-123']);
  assert.deepEqual(await titles(), ['Link #2', 'How to Fold a Shirt Fast'], 'most viewed first');
  assert.match(await page.textContent('.lk-item:first-child .lk-meta'), /👁 2/);
  // ★ the other: favorites first.
  await page.getByRole('button', { name: 'Favorite How to Fold a Shirt Fast' }).click();
  assert.deepEqual(await titles(), ['How to Fold a Shirt Fast', 'Link #2']);
  // ⌄ Details, hidden until asked: notes, the address, the views.
  assert.equal(await page.locator('.lk-notes').count(), 0);
  await page.getByRole('button', { name: 'Show details of Link #2' }).click();
  await page.fill('.lk-notes', 'the article about tides');
  assert.match(await page.textContent('.lk-details'), /Opened 2 times/);
  assert.match(await page.textContent('.lk-details'), /news\.example\.org\/story-123/);
  await page.waitForTimeout(600);
  // Kept: after a reload, all as it was (and the search finds the note).
  await page.reload(); await page.waitForSelector('.lk-title >> text=How to Fold a Shirt Fast');
  assert.deepEqual(await titles(), ['How to Fold a Shirt Fast', 'Link #2']);
  await page.fill('.lk-search', 'tides'); assert.deepEqual(await titles(), ['Link #2']);
  // Kept encrypted: nothing of it readable in storage.
  const raw = await page.evaluate(async (base) => { const { idb } = await import(`${base}lib/idb.js`); return JSON.stringify([await idb.get('links.enc'), await idb.get('links.list')]); }, BASE_PATH);
  assert.ok(!/tides|Shirt|news\.example/.test(raw), 'encrypted');
  assert.deepEqual(errors, []); await context.close();
});

test('Vault → 🔗 Links → 🖼 links from a screenshot (a notes app: one link wrapped onto the next line, one without https, one cut off): read on the phone, each listed to check, added one by one', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await context.route(/example\.(com|org|net)/, (r) => r.abort());
  const page = await context.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${origin}${BASE_PATH}#/hidden`); await vaultPassword(page);
  await page.goto(`${origin}${BASE_PATH}#/links`); await page.waitForSelector('.lk-input');
  // A screenshot of a note, as a phone shows it.
  const shot = await page.evaluate(async () => {
    const c = new OffscreenCanvas(780, 620); const x = c.getContext('2d');
    x.fillStyle = '#fffdf6'; x.fillRect(0, 0, 780, 620); x.fillStyle = '#1c1c1e'; x.font = '30px sans-serif';
    const lines = ['Things to watch later', '', 'The tides article: https://www.example.com/', 'articles/2026/tides-and-moons?id=42', '', 'Recipe: recipes.example.org/pasta-night', '', 'Shop: https://shop.example.net/item/9…', '', 'Call mum on Sunday.'];
    lines.forEach((t, i) => x.fillText(t, 30, 60 + i * 52));
    return Array.from(new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer()));
  });
  await page.setInputFiles('#lk-shot-file', { name: 'note.png', mimeType: 'image/png', buffer: Buffer.from(shot) });
  await page.waitForSelector('.lk-shots-head >> text=/found: check them/', { timeout: 60000 });
  const found = await page.$$eval('.lk-shot-url', (els) => els.map((e) => e.value));
  assert.ok(found.includes('https://www.example.com/articles/2026/tides-and-moons?id=42'), `the wrapped link, joined: ${found}`);
  assert.ok(found.includes('https://recipes.example.org/pasta-night'), `the one without https: ${found}`);
  assert.ok(found.some((u) => u.startsWith('https://shop.example.net/item/9')), `the cut-off one: ${found}`);
  assert.equal(found.length, 3, `just the links: ${found}`);
  assert.match(await page.textContent('.lk-shots'), /Looks cut off/);
  // The cut-off one left out; the others added, each its own link.
  const cut = found.findIndex((u) => u.startsWith('https://shop.example.net'));
  await page.getByRole('checkbox', { name: `Add link ${cut + 1}` }).uncheck();
  await page.getByRole('button', { name: '＋ Add 2 links' }).click();
  await page.waitForFunction(() => document.querySelectorAll('.lk-item').length === 2);
  assert.equal(await page.isHidden('.lk-shots'), true);
  await page.waitForFunction(() => [...document.querySelectorAll('.lk-meta')].every((m) => !m.textContent.startsWith('Finding')));
  const sites = await page.$$eval('.lk-meta', (els) => els.map((e) => e.textContent.split(' · ')[0]).sort());
  assert.deepEqual(sites, ['example.com', 'recipes.example.org']);
  assert.deepEqual(errors, []); await context.close();
});

test('Vault → 🔗 Links: folders (tap a checkbox, or ＋ Add folder) and named stars (a dropdown) in ⌄ details, stars on the row as initials, shown by folder or star; encrypted and synced to Saved Files; another device opens them with the Vault password and its edits come back', async () => {
  const drive = fakeSavedFiles({ apart: ['Layout.json'] });
  const device = async () => {
    const c = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await c.addInitScript(() => localStorage.setItem('cc.savedFiles', JSON.stringify({ url: 'https://script.google.com/macros/s/TEST/exec', key: 'k3y' })));
    await drive.route(c, 'https://script.google.com/macros/s/TEST/exec');
    await c.route(/example\.(com|org|net)/, (r) => r.abort());
    const p = await c.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`${origin}${BASE_PATH}#/hidden`); await vaultPassword(p, 'same-pass');
    await p.goto(`${origin}${BASE_PATH}#/links`); await p.waitForSelector('.lk-input');
    return { c, p, errs };
  };
  const A = await device(); const page = A.p;
  for (const u of ['https://recipes.example.com/pasta', 'https://news.example.org/tides']) { await page.fill('.lk-input', u); await page.press('.lk-input', 'Enter'); }
  await page.waitForFunction(() => document.querySelectorAll('.lk-item').length === 2);
  // ⌄ details of Link #1: ＋ Add folder "Food", then a new star "Watch later".
  await page.getByRole('button', { name: 'Show details of Link #1' }).click();
  await page.getByRole('button', { name: '＋ Add folder' }).click();
  await page.fill('.lk-newname', 'Food'); await page.press('.lk-newname', 'Enter');
  assert.equal(await page.locator('.lk-folders .lk-check.on').textContent(), 'Food');
  await page.locator('.lk-dd summary').click();
  await page.getByRole('button', { name: '＋ New star' }).click();
  await page.fill('.lk-dd .lk-newname', 'Watch later'); await page.press('.lk-dd .lk-newname', 'Enter');
  // The star on the collapsed row, as its initials.
  await page.getByRole('button', { name: 'Hide details of Link #1' }).click();
  assert.equal(await page.textContent('[data-id] .lk-stars .lk-star'), '★WL');
  // Link #2 into the folder by its checkbox.
  await page.getByRole('button', { name: 'Show details of Link #2' }).click();
  await page.locator('.lk-folders .lk-check', { hasText: 'Food' }).click();
  // Shown by folder, then by star.
  await page.locator('.lk-filters .chip', { hasText: '📁 Food 2' }).click();
  assert.equal(await page.locator('.lk-item').count(), 2);
  await page.locator('.lk-filters .chip', { hasText: '📁 Food 2' }).click();
  await page.locator('.lk-filters .chip', { hasText: 'Watch later 1' }).click();
  assert.equal(await page.locator('.lk-item').count(), 1);
  // 📋 Paste a title: a star's name in it, that star put on (and Private mode: Brave's private link).
  await A.c.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.locator('.lk-filters .chip', { hasText: 'All' }).click();
  if (!(await page.getByRole('button', { name: 'Paste a title for link #2' }).count())) await page.getByRole('button', { name: 'Show details of Link #2' }).click();
  await page.evaluate(() => navigator.clipboard.writeText('Tides explained — watch later'));
  await page.getByRole('button', { name: 'Paste a title for link #2' }).click();
  await page.waitForSelector('.lk-title >> text=Tides explained — watch later');
  assert.match(await page.textContent('.lk-status'), /starred: Watch later/);
  assert.equal(await page.locator('[data-id] .lk-title-row .lk-star', { hasText: '★WL' }).count(), 2, 'both now starred');
  await page.getByRole('button', { name: 'Links settings' }).click();
  await page.getByLabel('🦁 Brave').check();
  assert.equal(await page.getByRole('switch', { name: 'Private mode' }).isChecked(), true, 'private by default');
  assert.match(await page.textContent('.lk-priv-note'), /private Brave tab/);
  await page.getByLabel('🟡 Chrome').check();
  assert.match(await page.textContent('.lk-priv-note'), /Incognito/);
  await page.getByLabel('🦁 Brave').check();
  await page.getByRole('button', { name: '‹ Links' }).click();
  // Synced: one file in Saved Files' Vault folder, with nothing readable in it.
  await page.waitForTimeout(2500); await page.waitForSelector('.lk-status >> text=/synced/', { timeout: 15000 });
  const file = drive.files.find((f) => f.name === 'links.ccl');
  assert.ok(file, 'Vault/links.ccl in Saved Files');
  const body = Buffer.from(file.data, 'base64').toString();
  assert.ok(!/pasta|tides|Food|Watch later|example/.test(body), 'encrypted on the Drive');
  // Another device, same Vault password: its own key at first, so it asks for the other device's password once.
  const B = await device();
  await B.p.waitForSelector('text=Links from your other device', { timeout: 15000 });
  await B.p.fill('.lk-other input[type=password]', 'same-pass'); await B.p.getByRole('button', { name: 'Unlock and merge' }).click();
  await B.p.waitForFunction(() => document.querySelectorAll('.lk-item').length === 2);
  assert.equal(await B.p.textContent('.lk-stars .lk-star'), '★WL');
  // An edit there (a third link) comes back to the first.
  await B.p.fill('.lk-input', 'https://shop.example.net/item'); await B.p.press('.lk-input', 'Enter');
  await B.p.waitForSelector('.lk-status >> text=/synced/', { timeout: 15000 });
  await B.p.waitForTimeout(1800); await B.p.waitForSelector('.lk-status >> text=/synced/', { timeout: 15000 });
  await page.reload(); await page.waitForSelector('.lk-filters');
  await page.waitForFunction(() => /All 3/.test(document.querySelector('.lk-filters').textContent), null, { timeout: 15000 });
  assert.deepEqual([...A.errs, ...B.errs], []);
  await A.c.close(); await B.c.close();
});
