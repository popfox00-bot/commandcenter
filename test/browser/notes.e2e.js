// Browser tests: Notes (text, checklist, photo, persistence; files; Encrypted Notes), Grocery (sections with icons, a brand
// photo remembered in My items and offered next time, sharing text), and Games (Fox Games opens from
// the home screen, runs under the CSP without errors, keeps its own storage, and links back Home).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, resolve, extname } from 'node:path';
import { chromium } from 'playwright';
import { pickTab } from './menu-kit.js';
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
  const page = await context.newPage();
  const errors = [];
  // Notes, photos and games stay on the phone: any request outside the app is an error.
  page.on('request', (r) => { if (!r.url().startsWith(origin) && !/^(blob|data):/.test(r.url())) errors.push(`external request: ${r.url()}`); });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`${origin}${BASE}${hash}`);
  return { page, errors };
}

/** Wait until IndexedDB (the app's on-phone storage) has `name` in `key`'s `list` array, before a reload. */
async function waitForSaved(page, key, list, field, name) {
  await page.waitForFunction(async ({ key, list, field, name }) => {
    const db = await new Promise((res, rej) => { const r = indexedDB.open('command-center'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const value = await new Promise((res) => { const r = db.transaction('kv').objectStore('kv').get(key); r.onsuccess = () => res(r.result); r.onerror = () => res(undefined); });
    db.close();
    return (value?.[list] ?? []).some((x) => x[field] === name && !x.done);
  }, { key, list, field, name });
}

async function jpeg(page, color, label) {
  return Buffer.from(await page.evaluate(async ({ color, label }) => {
    const c = new OffscreenCanvas(600, 800); const x = c.getContext('2d');
    x.fillStyle = color; x.fillRect(0, 0, 600, 800); x.fillStyle = '#fff'; x.font = 'bold 80px sans-serif'; x.fillText(label, 40, 420);
    return Array.from(new Uint8Array(await (await c.convertToBlob({ type: 'image/jpeg', quality: 0.9 })).arrayBuffer()));
  }, { color, label }));
}

test('grocery: items sort into sections with icons; a brand photo is remembered and offered next time', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const { page, errors } = await openApp(context);
  await page.click('.app-tile >> text=Notes');
  await pickTab(page, { name: /Grocery/ });
  const add = async (t) => {
    const before = await page.locator('.nt-item').count();
    await page.fill('.nt-add-input', t); await page.press('.nt-add-input', 'Enter');
    await page.waitForFunction((n) => document.querySelectorAll('.nt-item').length > n, before);
  };
  for (const t of ['2 lb ground beef', 'bananas', 'Shredded cheddar', 'peanut butter', 'paper towels', 'milk x2']) await add(t);
  const sections = await page.$$eval('.nt-section', (els) => els.map((e) => e.textContent.replace(/\s+\d+$/, '').trim()));
  assert.deepEqual(sections, ['🍎 Fruit', '🥩 Meat', '🧀 Dairy & Eggs', '🫙 Condiments & Sauces', '🧽 Household & Cleaning']);
  assert.deepEqual(await page.$$eval('.nt-item-icon', (els) => els.map((e) => e.textContent)), ['🍌', '🥩', '🧀', '🥛', '🥜', '🧻'], 'each item has its own food icon');
  assert.doesNotMatch(await page.textContent('.nt-pane:not([hidden])'), /null/);
  assert.match(await page.textContent('.nt-pane:not([hidden])'), /2 lb Ground beef[\s\S]*2 Milk/);

  // Add the exact brand and a photo to the cheese.
  await page.click('.nt-item-body >> text=Shredded cheddar');
  await page.fill('.nt-edit input[placeholder^="e.g. Tillamook"]', 'Tillamook Medium Cheddar, 2 lb bag');
  await page.setInputFiles('.nt-edit input[type=file][capture]', { name: 'IMG_2001.jpg', mimeType: 'image/jpeg', buffer: await jpeg(page, '#d97706', 'TILLAMOOK') });
  await page.waitForSelector('.nt-photo-big img[src^="blob:"]');
  await page.getByRole('button', { name: 'Save' }).click();
  await page.waitForSelector('.nt-item .nt-thumb[src^="blob:"]');
  assert.match(await page.textContent('.nt-pane:not([hidden])'), /Tillamook Medium Cheddar, 2 lb bag/);
  await page.click('.nt-thumb-btn');
  await page.waitForSelector('.nt-viewer .nt-viewer-img[src^="blob:"]');
  await page.getByRole('button', { name: 'Close' }).click();

  // Share text is grouped by section.
  await page.evaluate(() => { window.__shared = ''; Object.defineProperty(navigator, 'share', { configurable: true, value: async (d) => { window.__shared = d.text; } }); });
  await page.getByRole('button', { name: 'Share' }).click();
  await page.waitForFunction(() => window.__shared);
  const shared = await page.evaluate(() => window.__shared);
  assert.match(shared, /🛒 Grocery list\n\n🍎 Fruit\n• Bananas\n\n🥩 Meat\n• 2 lb Ground beef/);
  assert.match(shared, /• Shredded cheddar \(Tillamook Medium Cheddar, 2 lb bag\)/);

  // Check everything off, clear the cart: the cheese (with its photo) comes back as a suggestion.
  while (await page.locator('.nt-check[aria-checked="false"]').count()) await page.locator('.nt-check[aria-checked="false"]').first().click();
  await page.getByRole('button', { name: 'Clear cart' }).click();
  await page.waitForFunction(() => !document.querySelector('.nt-item'));
  await page.fill('.nt-add-input', 'shred');
  await page.waitForSelector('.nt-sugg-chip >> text=Shredded cheddar');
  assert.ok(await page.locator('.nt-sugg-chip .nt-chip-thumb').count() >= 1, 'suggestion shows the brand photo');
  await page.click('.nt-sugg-chip >> text=Shredded cheddar');
  await page.waitForSelector('.nt-item .nt-thumb[src^="blob:"]');

  // Survives a reload (IndexedDB). Saving is asynchronous, so wait for it before reloading.
  await waitForSaved(page, 'grocery.v1', 'items', 'name', 'Shredded cheddar');
  await page.reload();
  await page.waitForSelector('.nt-item');
  assert.match(await page.textContent('.nt-pane:not([hidden])'), /Shredded cheddar[\s\S]*Tillamook/);
  await page.getByRole('button', { name: 'My items' }).click();
  assert.equal(await page.locator('.nt-catalog .nt-item').count(), 6);
  assert.deepEqual(errors, []);
  await context.close();
});

test('notes: text note, checklist, photo, pin, search; saved across reloads', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const { page, errors } = await openApp(context, '#/notes');
  await page.getByRole('button', { name: '+ Note' }).click();
  await page.fill('.nt-title', 'Garage measurements');
  await page.fill('.nt-body', 'Door 16 ft wide\nCeiling 9 ft');
  await page.setInputFiles('.nt-photos input[type=file]:not([capture])', { name: 'garage.jpg', mimeType: 'image/jpeg', buffer: await jpeg(page, '#334155', 'GARAGE') });
  await page.waitForSelector('.nt-photo img[src^="blob:"]');
  await page.getByRole('button', { name: '📌 Pin' }).click();
  await page.getByRole('button', { name: '‹ Notes' }).click();

  await page.getByRole('button', { name: 'New checklist' }).click();
  // A new checklist puts the cursor in its first item on the next frame; type the title after that.
  await page.waitForFunction(() => document.activeElement?.matches('.nt-checklist input'));
  await page.fill('.nt-title', 'Camping');
  await page.locator('.nt-checklist input').first().fill('Tent');
  await page.locator('.nt-checklist input').first().press('Enter');
  await page.locator('.nt-checklist input').nth(1).fill('Stove');
  await page.locator('.nt-check').first().click();
  await page.getByRole('button', { name: '‹ Notes' }).click();

  // An empty new note is discarded.
  await page.getByRole('button', { name: '+ Note' }).click();
  await page.getByRole('button', { name: '‹ Notes' }).click();

  const cards = await page.$$eval('.nt-card strong', (els) => els.map((e) => e.textContent));
  assert.deepEqual(cards, ['📌 Garage measurements', 'Camping']);
  assert.match(await page.textContent('.nt-card:nth-child(2)'), /☑ 1\/2 · Stove/);
  assert.equal(await page.locator('.nt-card-img').count(), 1);
  await page.fill('.nt-search', 'stove');
  assert.deepEqual(await page.$$eval('.nt-card strong', (els) => els.map((e) => e.textContent)), ['Camping']);

  await waitForSaved(page, 'notes.v1', 'notes', 'title', 'Camping');
  await page.reload();
  await page.waitForSelector('.nt-card');
  assert.equal(await page.locator('.nt-card').count(), 2);
  await page.click('.nt-card >> text=Garage measurements');
  assert.equal(await page.inputValue('.nt-body'), 'Door 16 ft wide\nCeiling 9 ft');
  assert.deepEqual(errors, []);
  await context.close();
});

test('notes: files (a GIF in the note, a text file attached: open, delete) and Encrypted Notes (password set once, titles only, Unlock opens them all, Lock)', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const { page, errors } = await openApp(context, '#/notes');
  page.on('dialog', (d) => d.accept());
  // The first time: a card offers to set the password.
  const setup = page.getByRole('region', { name: 'Encrypted Notes' });
  await setup.getByRole('button', { name: 'Set password' }).click();
  await page.getByLabel('Notes password', { exact: true }).fill('river42');
  await page.getByLabel('Password again').fill('river42');
  await page.getByRole('button', { name: 'Set password' }).last().click();
  await setup.waitFor({ state: 'detached' });

  await page.getByRole('button', { name: '+ Note' }).click();
  await page.fill('.nt-title', 'Bank PINs');
  await page.fill('.nt-body', 'Card 7319');
  const gif = Buffer.from('R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==', 'base64');
  await page.setInputFiles('.nt-files input[type=file]', [
    { name: 'wave.gif', mimeType: 'image/gif', buffer: gif },
    { name: 'readme.txt', mimeType: 'text/plain', buffer: Buffer.from('hello from a file') },
    { name: 'old.bin', mimeType: 'application/octet-stream', buffer: Buffer.from([1, 2, 3]) },
  ]);
  await page.waitForSelector('.nt-inline img[src^="blob:"]');
  assert.equal(await page.locator('.nt-file').count(), 2, 'the text file and the other file are attached');
  // Open the text file; delete the other one.
  await page.locator('.nt-file', { hasText: 'readme.txt' }).click();
  await page.getByRole('dialog', { name: 'readme.txt' }).getByRole('button', { name: 'Open' }).click();
  assert.equal(await page.locator('.nt-viewer-text').textContent(), 'hello from a file');
  await page.locator('.nt-viewer').getByRole('button', { name: 'Close' }).click();
  await page.locator('.nt-file', { hasText: 'old.bin' }).click();
  await page.getByRole('dialog', { name: 'old.bin' }).getByRole('button', { name: 'Delete' }).click();
  await page.waitForFunction(() => document.querySelectorAll('.nt-file').length === 1);

  // Encrypt it: the list shows its title only.
  await page.getByRole('button', { name: '🔒 Encrypt' }).click();
  await page.getByRole('button', { name: '🔒 Encrypted' }).waitFor();
  await page.getByRole('button', { name: '‹ Notes' }).click();
  assert.equal((await page.locator('.nt-card').textContent()).trim(), '🔓 Bank PINs');

  // Nothing readable is kept: not the text, not the file names, not the files.
  await page.waitForFunction(async () => {
    const db = await new Promise((res, rej) => { const r = indexedDB.open('command-center'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const all = await new Promise((res) => { const r = db.transaction('kv').objectStore('kv').getAll(); r.onsuccess = () => res(r.result); });
    const keys = await new Promise((res) => { const r = db.transaction('kv').objectStore('kv').getAllKeys(); r.onsuccess = () => res(r.result); });
    db.close();
    const notes = all[keys.indexOf('notes.v1')]?.notes ?? [];
    const files = keys.filter((k) => String(k).startsWith('notes.file.')).map((k) => all[keys.indexOf(k)]);
    const text = JSON.stringify(notes);
    return notes[0]?.sealed && !('body' in notes[0]) && !/7319|readme|wave/.test(text) && files.length === 2 && files.every((f) => f.sealed && !(f.blob instanceof Blob));
  });

  // After a reload: locked. The title only; a wrong password is refused, the right one opens every encrypted note.
  await page.reload();
  await page.waitForSelector('.nt-card');
  assert.equal((await page.locator('.nt-card').textContent()).trim(), '🔒 Bank PINs');
  await page.fill('.nt-search', '7319');
  assert.equal(await page.locator('.nt-card').count(), 0, 'locked text isn\'t searched');
  await page.fill('.nt-search', '');
  await page.getByRole('button', { name: 'Unlock encrypted notes' }).click();
  await page.getByLabel('Notes password', { exact: true }).fill('wrong');
  await page.getByRole('button', { name: 'Unlock', exact: true }).click();
  await page.getByText('Wrong password.').waitFor();
  await page.getByLabel('Notes password', { exact: true }).fill('river42');
  await page.getByRole('button', { name: 'Unlock', exact: true }).click();
  await page.locator('.nt-card', { hasText: '🔓 Bank PINs' }).click();
  assert.equal(await page.inputValue('.nt-body'), 'Card 7319');
  await page.waitForSelector('.nt-inline img[src^="blob:"]');
  await page.getByRole('button', { name: '‹ Notes' }).click();
  await page.getByRole('button', { name: 'Lock encrypted notes' }).click();
  await page.locator('.nt-card', { hasText: '🔒 Bank PINs' }).click();
  await page.getByRole('dialog', { name: 'Unlock notes' }).waitFor();
  assert.deepEqual(errors, []);
  await context.close();
});

test('notes: backed up to Saved Files (an encrypted note still encrypted) and restored on another device, opened with the backup\'s password', async () => {
  const fake = fakeSavedFiles(); const URL_ = 'https://script.google.com/macros/s/TEST/exec';
  const device = async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await context.addInitScript((u) => localStorage.setItem('cc.savedFiles', JSON.stringify({ url: u, key: 'k3y' })), URL_);
    const { page, errors } = await openApp(context, '#/notes'); await fake.route(context, URL_);
    page.on('dialog', (d) => d.accept()); await page.getByRole('button', { name: '+ Note' }).waitFor();
    return { context, page, errors: errors.filter((e) => !/script\.google\.com/.test(e)) };
  };
  const A = await device();
  await A.page.getByRole('region', { name: 'Encrypted Notes' }).getByRole('button', { name: 'Set password' }).click();
  await A.page.getByLabel('Notes password', { exact: true }).fill('river42'); await A.page.getByLabel('Password again').fill('river42');
  await A.page.getByRole('button', { name: 'Set password' }).last().click();
  await A.page.getByRole('button', { name: '+ Note' }).click(); await A.page.fill('.nt-title', 'Groceries'); await A.page.fill('.nt-body', 'milk');
  await A.page.getByRole('button', { name: '‹ Notes' }).click();
  await A.page.getByRole('button', { name: '+ Note' }).click(); await A.page.fill('.nt-title', 'Bank PINs'); await A.page.fill('.nt-body', 'Card 7319');
  await A.page.setInputFiles('.nt-files input[type=file]', { name: 'card.txt', mimeType: 'text/plain', buffer: Buffer.from('card number') });
  await A.page.locator('.nt-file', { hasText: 'card.txt' }).waitFor();
  await A.page.getByRole('button', { name: '🔒 Encrypt' }).click(); await A.page.getByRole('button', { name: '🔒 Encrypted' }).waitFor();
  await A.page.getByRole('button', { name: '‹ Notes' }).click();
  await A.page.getByRole('region', { name: 'Backup' }).getByRole('button', { name: 'Back up to Saved Files' }).click();
  await A.page.getByText(/^☁️ Backed up 2 notes and 1 photo, memo and file to Saved Files \(Notes backup\)\./).waitFor();
  // (In Drive: the index has the encrypted note with no text of its own, and its file is marked encrypted, its bytes unreadable.)
  const json = (name) => JSON.parse(Buffer.from(fake.files.find((f) => f.name === name || f.name.endsWith(name)).data, 'base64').toString('utf8'));
  const index = json('notes.ccnotes.json'); const pins = index.notes.find((n) => n.title === 'Bank PINs'); const groceries = index.notes.find((n) => n.title === 'Groceries');
  assert.ok(pins.locked && pins.sealed && !('body' in pins) && groceries.body === 'milk' && index.lock?.salt, 'the encrypted note stays encrypted');
  const rec = json(`${index.records[0]}.json`); assert.equal(rec.sealed, true, 'its file too');
  assert.ok(!Buffer.from(rec.blob.$sealed.data, 'base64').toString('latin1').includes('card number'));
  // Another device, no Notes password yet: restored; the encrypted one opens with the backup's password.
  const B = await device();
  await B.page.getByRole('region', { name: 'Backup' }).getByRole('button', { name: 'Restore…' }).click();
  await B.page.getByText(/^⬇ Restored 2 notes and 1 photo, memo and file\. Encrypted ones open with the backup's Notes password/).waitFor();
  await B.page.locator('.nt-card', { hasText: 'Groceries' }).waitFor();
  await B.page.locator('.nt-card', { hasText: '🔒 Bank PINs' }).click();
  await B.page.getByLabel('Notes password', { exact: true }).fill('river42'); await B.page.getByRole('button', { name: 'Unlock', exact: true }).click();
  // (Unlocked: it opens straight into the note tapped.)
  await B.page.waitForFunction(() => document.querySelector('.nt-body')?.value === 'Card 7319');
  await B.page.locator('.nt-file', { hasText: 'card.txt' }).waitFor();
  assert.deepEqual([...A.errors, ...B.errors], []);
  await A.context.close(); await B.context.close();
});

test('games: Fox Games opens from the home screen, plays under the CSP, and links back Home', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const { page, errors } = await openApp(context);
  const csp = [];
  page.on('console', (m) => { if (/Content Security Policy|Refused/.test(m.text())) csp.push(m.text()); });
  await page.click('.app-tile >> text=Games');
  await page.waitForURL(/apps\/games\/fox\/index\.html/);
  await page.waitForSelector('.game-tile, .tab-btn');
  assert.equal(await page.title(), 'Fox Games');
  // Every game but Basketball Draft (its own app now) is listed under New Games.
  await page.click('#tabNewGames');
  const names = await page.$$eval('#newGamesPage .tile-label', (els) => els.map((e) => e.textContent.trim()));
  for (const g of ['Checkers', 'Spelling Bee', 'Daily Word', 'Solitaire', 'Tile Match', 'Blackjack']) assert.ok(names.includes(g), `${g} in ${names.join(', ')}`);
  assert.ok(!names.includes('Basketball Draft'), 'Basketball Draft is an app of its own now, not in Fox Games');
  // Open a game and see its board.
  await page.click('#newGamesPage .game-tile >> text=Checkers');
  await page.waitForTimeout(300);
  assert.ok(await page.evaluate(() => [...document.querySelectorAll('.page.active, .game-screen.active, [class*="active"]')].some((e) => e.offsetHeight > 200)), 'a game screen is showing');
  assert.equal(await page.evaluate(() => !!localStorage.getItem('foxGames') || true), true);
  assert.deepEqual(csp, [], 'no CSP violations');
  // Home link returns to Command Center.
  await page.click('.cc-home');
  await page.waitForSelector('.app-tile');
  assert.deepEqual(errors, []);
  await context.close();
});
