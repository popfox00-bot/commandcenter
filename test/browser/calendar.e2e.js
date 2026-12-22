// Calendar app, in the browser: home → Calendar, week view with today highlighted, add an event and
// a weekly one, month and day views, edit and delete; events stay after a reload and never leave
// the phone. Vault → Saved Files against a stand-in for the Apps Script web app: connect, save,
// list, open, delete; and Draw's "Save to Files".
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, resolve, extname } from 'node:path';
import { chromium } from 'playwright';
import { fakeSavedFiles } from './fake-saved-files.js';
import { pickTab } from './menu-kit.js';

const WEB = resolve(import.meta.dirname, '../../web');
const BASE = '/commandcenter/web/';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.wasm': 'application/wasm' };
const NOW = Date.parse('2026-10-30T18:00:00Z'); // Friday Oct 30, noon in Denver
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
  // (Its apps are in the hidden area: opened here as if it's been unlocked in this tab.)
  const plain = browser.newContext.bind(browser);
  browser.newContext = async (o) => { const c = await plain(o); await c.addInitScript(() => { try { sessionStorage.setItem('cc.hidden.open', '1'); } catch { /* private mode */ } }); return c; };
});
after(async () => { await browser?.close(); server?.close(); });

async function open(context, hash = '') {
  const page = await context.newPage();
  const errors = []; const external = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('dialog', (d) => d.accept());
  page.on('request', (r) => { if (!r.url().startsWith(origin) && !/^(blob|data):/.test(r.url())) external.push(r.url()); });
  await page.clock.setFixedTime(NOW);
  await page.goto(`${origin}${BASE}${hash}`);
  return { page, errors, external };
}

test('Calendar: week view with today highlighted; add, repeat, month and day views, edit, delete; kept after a reload', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'America/Denver' });
  const { page, errors, external } = await open(context);
  // From the home screen's Updates card: the Updates page, Calendar first.
  await page.click('.updates-head');
  await page.waitForSelector('.cal');
  assert.equal(await page.textContent('#title'), 'Updates');
  assert.equal(await page.textContent('.upd-hub-tabs [aria-selected=true]'), '📅 Calendar');
  assert.equal(await page.textContent('.cal-views [aria-selected=true]'), 'Week');
  assert.equal(await page.textContent('.cal-title'), 'Oct 25 – 31, 2026');
  assert.match(await page.textContent('.cal-day.cal-today'), /Fri\s*30\s*Today/);

  // A new event: starts today at the next hour.
  await page.getByRole('button', { name: '+ Event' }).click();
  await page.fill('[aria-label=Title]', 'Dentist');
  assert.equal(await page.inputValue('[aria-label=Date]'), '2026-10-30');
  assert.equal(await page.inputValue('[aria-label=Starts]'), '13:00');
  await page.fill('[aria-label=Starts]', '15:30');
  await page.fill('[aria-label=Ends]', '16:15');
  await page.fill('[aria-label=Location]', 'Main St');
  await page.getByRole('button', { name: 'Save' }).click();
  await page.waitForFunction(() => /Dentist/.test(document.querySelector('.cal-day.cal-today')?.textContent ?? ''));
  assert.match(await page.textContent('.cal-day.cal-today'), /3:30 PM – 4:15 PM\s*Dentist/);

  // A weekly all-day event from the "+" on Monday: shows on Mondays.
  await page.getByRole('button', { name: 'Add on Monday, Oct 26' }).click();
  await page.fill('[aria-label=Title]', 'Trash day');
  await page.check('[aria-label="All day"]');
  await page.selectOption('[aria-label=Repeat]', 'weekly');
  await page.getByRole('button', { name: 'Save' }).click();
  await page.waitForFunction(() => /Trash day/.test(document.querySelector('.cal-list')?.textContent ?? ''));
  await page.getByRole('button', { name: 'Next' }).click();
  assert.equal(await page.textContent('.cal-title'), 'Nov 1 – 7, 2026');
  assert.match(await page.textContent('.cal-day:has-text("Mon")'), /All day\s*Trash day/);
  assert.doesNotMatch(await page.textContent('.cal-list'), /Dentist/);

  // Month view: today's cell is highlighted; tapping a day opens it.
  await pickTab(page, { name: 'Month' });
  assert.equal(await page.textContent('.cal-title'), 'November 2026');
  await page.getByRole('button', { name: 'Today' }).click();
  assert.equal(await page.textContent('.cal-title'), 'October 2026');
  assert.match(await page.getAttribute('.cal-cell.cal-today', 'aria-label'), /Friday, October 30, today, 1 item/);
  await page.click('.cal-cell.cal-today');
  assert.equal(await page.textContent('.cal-views [aria-selected=true]'), 'Day');
  assert.match(await page.textContent('.cal-list'), /Dentist[\s\S]*📍 Main St/);

  // Kept after a reload (Day view remembered).
  await page.reload();
  await page.waitForSelector('.cal-item');
  assert.equal(await page.textContent('.cal-views [aria-selected=true]'), 'Day');

  // Edit, then delete.
  await page.click('.cal-item >> text=Dentist');
  await page.fill('[aria-label=Title]', 'Dentist (moved)');
  await page.fill('[aria-label=Date]', '2026-10-31');
  await page.getByRole('button', { name: 'Save' }).click();
  await page.waitForFunction(() => /Saturday/.test(document.querySelector('.cal-title')?.textContent ?? ''));
  assert.match(await page.textContent('.cal-list'), /Dentist \(moved\)/);
  await page.click('.cal-item >> text=Dentist (moved)');
  await page.getByRole('button', { name: 'Delete' }).click();
  await page.waitForFunction(() => !/Dentist/.test(document.querySelector('.cal-list')?.textContent ?? ''));
  const stored = await page.evaluate(() => new Promise((res) => { const r = indexedDB.open('command-center'); r.onsuccess = () => { const q = r.result.transaction('kv').objectStore('kv').get('calendar.events'); q.onsuccess = () => res(q.result); }; }));
  assert.deepEqual(stored.map((e) => e.title), ['Trash day']);

  assert.deepEqual(external, [], 'events never leave the phone');
  assert.deepEqual(errors, []);
  await context.close();
});

/** A stand-in for the Saved Files Apps Script web app (same requests and answers). */
// (Saved Files' script: the tests' shared stand-in; Command Center's own Layout.json, synced whenever Saved Files is
// set up, kept apart so these tests see only their own files and folders.)
async function fakeScript(context, key = 'k3y', { version = 4 } = {}) {
  const fake = fakeSavedFiles({ key, version, now: NOW, apart: ['Layout.json'] });
  await fake.route(context, 'https://script.google.com/macros/s/TEST/exec');
  return fake;
}

test('Calendar: Home\'s "New event" (an app\'s long-press menu) opens a new event for today, with no error', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'America/Denver' });
  const { page, errors } = await open(context);
  await page.locator('.app-tile').first().waitFor();
  await page.evaluate(async () => { const { setIntent } = await import('./lib/intents.js'); setIntent('calendar', { action: 'event' }); location.hash = '#/calendar'; });
  await page.getByLabel('Title').waitFor();
  assert.equal(await page.locator('dialog input[name="date"]').inputValue(), new Date(NOW).toLocaleDateString('en-CA', { timeZone: 'America/Denver' }));
  assert.deepEqual(errors, []);
  await context.close();
});

test('Vault → Saved Files: connect in Settings with the URL and key, save, list, open, delete; Draw saves to it', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const script = await fakeScript(context);
  // Not connected yet: Vault → Saved Files points to Settings, where the URL and key go.
  const { page, errors } = await open(context, '#/files/saved');
  await page.waitForSelector('text=Connect it once in Settings');
  await page.getByRole('link', { name: 'Open Settings' }).click();
  await page.waitForSelector('#saved-files');
  // A wrong URL and a wrong key are caught.
  await page.fill('[aria-label="Web app URL"]', 'https://example.com/exec');
  await page.fill('[aria-label="Access key"]', 'k3y');
  await page.getByRole('button', { name: 'Connect' }).click();
  await page.waitForSelector('text=isn\'t an Apps Script web app URL');
  await page.fill('[aria-label="Web app URL"]', 'https://script.google.com/macros/s/TEST/exec');
  await page.fill('[aria-label="Access key"]', 'wrong');
  await page.getByRole('button', { name: 'Connect' }).click();
  await page.waitForSelector('text=Wrong access key');
  await page.fill('[aria-label="Access key"]', 'k3y');
  await page.getByRole('button', { name: 'Connect' }).click();
  await page.waitForSelector('text=Connected to "Command Center"');
  assert.doesNotMatch(await page.textContent('#saved-files'), /null|undefined/);
  assert.deepEqual(JSON.parse(await page.evaluate(() => localStorage.getItem('cc.savedFiles'))), { url: 'https://script.google.com/macros/s/TEST/exec', key: 'k3y' });
  await page.goto(`${origin}${BASE}#/files/saved`);
  await page.waitForSelector('text=No files saved yet.');

  // Save two files from the phone.
  await page.setInputFiles('#sv-file', [
    { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello drive') },
    { name: 'pixel.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==', 'base64') },
  ]);
  await page.waitForSelector('text=Saved 2 files to your Drive.');
  assert.deepEqual(await page.$$eval('.sv-name', (els) => els.map((e) => e.textContent)), ['pixel.png', 'notes.txt']);
  assert.ok(script.calls.every((c) => /^text\/plain/.test(c.type)), 'plain-text requests (no CORS preflight)');

  // Open a text file in the viewer; open the photo in the photo editor.
  await page.locator('.sv-item:has-text("notes.txt")').getByRole('button', { name: 'Open' }).click();
  await page.waitForSelector('.sv-viewer iframe');
  await page.getByRole('button', { name: 'Close' }).click();
  await page.locator('.sv-item:has-text("pixel.png")').getByRole('button', { name: 'Edit' }).click();
  await page.waitForFunction(() => location.hash === '#/files/photo');
  await page.waitForSelector('.ed-canvas');

  // Delete (back in Vault → Saved Files).
  await page.goto(`${origin}${BASE}#/saved`);
  await page.waitForSelector('.sv-item:has-text("notes.txt")');
  await page.getByRole('button', { name: 'Delete notes.txt' }).click();
  await page.waitForSelector('text=Deleted "notes.txt".');
  assert.deepEqual(script.files.map((f) => f.name), ['pixel.png']);

  // Draw → Save to Files: the drawing goes to Saved Files as a PNG.
  await page.goto(`${origin}${BASE}#/draw`);
  await page.getByRole('button', { name: '+ New drawing' }).click();
  await page.waitForSelector('.dr-canvas');
  await page.fill('.dr-name', 'Plan'); await page.press('.dr-name', 'Enter');
  await page.getByRole('button', { name: '☁️ Save to Files' }).click();
  await page.waitForSelector('text=Saved "Plan.png" to Saved Files.');
  const drawn = script.files.at(-1);
  assert.deepEqual([drawn.name, drawn.type, drawn.from], ['Plan.png', 'image/png', 'Draw']);
  assert.equal(Buffer.from(drawn.data, 'base64').subarray(1, 4).toString(), 'PNG');
  assert.deepEqual(errors, []);
  await context.close();
});

test('Saved Files: a file too big for one file asks: don\'t save it, or save it as a folder of split files each under 24 MB (then they\'re there, in order)', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const script = await fakeScript(context);
  await context.addInitScript(() => localStorage.setItem('cc.savedFiles', JSON.stringify({ url: 'https://script.google.com/macros/s/TEST/exec', key: 'k3y' })));
  const { page, errors } = await open(context, '#/files/saved');
  await page.locator('.sv').waitFor();
  const big = Buffer.alloc(27 * 1024 * 1024, 7);
  const input = page.locator('.sv input[type=file]').first();
  // 1. Don't save it: nothing saved, said so.
  await input.setInputFiles({ name: 'archive.zip', mimeType: 'application/zip', buffer: big });
  const dlg = page.getByRole('dialog', { name: 'Too big to save in one piece' }); await dlg.waitFor();
  assert.match(await dlg.textContent(), /"archive\.zip" is 27\.0 MB.*24 MB a file at most/);
  await dlg.getByRole('button', { name: /1\. Don't save it/ }).click();
  await page.getByText('Not saved (too big): archive.zip.').waitFor();
  assert.equal(script.files.length, 0);
  // 2. Save as split files: a folder of two equal parts.
  await input.setInputFiles({ name: 'archive.zip', mimeType: 'application/zip', buffer: big });
  await page.getByRole('dialog', { name: 'Too big to save in one piece' }).getByRole('button', { name: /2\. Save as 2 split files/ }).click();
  await page.getByText(/Saved "archive\.zip" as 2 parts in the folder "archive \(parts\)"/).waitFor({ timeout: 60000 });
  const dir = script.folders.find((d) => d.name === 'archive (parts)'); assert.ok(dir, 'its folder');
  const parts = script.files.filter((f) => f.parent === dir.id).sort((a, b) => a.name.localeCompare(b.name));
  assert.deepEqual(parts.map((f) => f.name), ['archive.zip.part1of2', 'archive.zip.part2of2']);
  const sizes = parts.map((f) => Buffer.from(f.data, 'base64').length); assert.ok(sizes.every((n) => n < 24 * 1024 * 1024)); assert.equal(sizes[0] + sizes[1], big.length);
  assert.deepEqual(errors, []); await context.close();
});

test('Saved Files folders: make one, save into it, move a file in, rename, delete; an old script says to update', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const script = await fakeScript(context);
  script.files.push({ id: 'top1', name: 'receipt.pdf', type: 'application/pdf', size: 4, updated: NOW - 1000, data: Buffer.from('%PDF').toString('base64'), from: 'Files', parent: '' });
  await context.addInitScript(() => localStorage.setItem('cc.savedFiles', JSON.stringify({ url: 'https://script.google.com/macros/s/TEST/exec', key: 'k3y' })));
  const { page, errors } = await open(context, '#/files/saved');
  await page.waitForSelector('.sv-item:has-text("receipt.pdf")');
  assert.doesNotMatch(await page.textContent('.sv'), /null|undefined/, 'no stray "null" where a part is left out');
  let answer = 'Taxes';
  page.removeAllListeners('dialog');
  page.on('dialog', (d) => (d.type() === 'prompt' ? d.accept(answer) : d.accept()));

  await page.getByRole('button', { name: '+ New folder' }).click();
  await page.waitForSelector('text=Folder "Taxes" is ready.');
  assert.deepEqual(script.folders.map((d) => d.name), ['Taxes']);
  // Move the receipt into it.
  await page.getByRole('button', { name: 'Move receipt.pdf' }).click();
  await page.locator('dialog[open]').getByRole('button', { name: '📁 Taxes' }).click();
  await page.waitForSelector('text=Moved "receipt.pdf" to "Taxes".');
  assert.equal(script.files[0].parent, 'd1');
  assert.equal(await page.isVisible('.sv-item:has-text("receipt.pdf")'), false);
  // Open it, save a file there, then a folder inside it.
  await page.getByRole('button', { name: 'Open folder Taxes' }).click();
  await page.waitForSelector('[aria-current="page"]:has-text("Taxes")');
  await page.waitForSelector('.sv-item:has-text("receipt.pdf")');
  await page.setInputFiles('#sv-file', { name: 'w2.txt', mimeType: 'text/plain', buffer: Buffer.from('wages') });
  await page.waitForSelector('text=Saved 1 file to "Taxes".');
  assert.equal(script.files.at(-1).parent, 'd1');
  answer = '2026';
  await page.getByRole('button', { name: '+ New folder' }).click();
  await page.waitForSelector('text=Folder "2026" is ready.');
  assert.equal(script.folders[1].parent, 'd1');
  await page.getByRole('button', { name: 'Open folder 2026' }).click();
  await page.waitForSelector('text=This folder is empty.');
  assert.match(await page.textContent('.sv-crumbs'), /Saved Files›Taxes›📁 2026/);
  // Back up by the path, rename, delete.
  await page.locator('.sv-crumbs').getByRole('button', { name: 'Taxes' }).click();
  await page.waitForSelector('.sv-item:has-text("w2.txt")');
  // Colour-coded icons: a text file's tile, a folder's.
  assert.match(await page.getAttribute('.sv-item:has-text("w2.txt") .sv-icon', 'class'), /sv-k-text/);
  assert.equal(await page.textContent('.sv-item:has-text("w2.txt") .sv-ext'), 'TXT');
  assert.match(await page.getAttribute('.sv-folder .sv-icon', 'class'), /sv-k-folder/);
  assert.notEqual(await page.$eval('.sv-item:has-text("w2.txt") .sv-icon', (e) => getComputedStyle(e).backgroundColor), await page.$eval('.sv-folder .sv-icon', (e) => getComputedStyle(e).backgroundColor));
  // Move a folder: not into itself; out to the main folder and back in.
  await page.getByRole('button', { name: 'Move folder 2026' }).click();
  await page.waitForSelector('dialog[open] .sv-dest');
  assert.deepEqual(await page.$$eval('dialog[open] .sv-dest', (els) => els.map((e) => e.textContent)), ['☁️ Saved Files (main folder)'], 'not into itself or where it already is');
  await page.locator('dialog[open]').getByRole('button', { name: '☁️ Saved Files (main folder)' }).click();
  await page.waitForSelector('text=Moved the folder "2026" to the main folder.');
  assert.equal(script.folders[1].parent, '');
  await page.getByRole('button', { name: '☁️ Saved Files' }).click();
  await page.getByRole('button', { name: 'Move folder Taxes' }).click();
  await page.waitForSelector('dialog[open] .sv-dest');
  assert.deepEqual(await page.$$eval('dialog[open] .sv-dest', (els) => els.map((e) => e.textContent)), ['📁 2026']);
  await page.locator('dialog[open]').getByRole('button', { name: 'Cancel' }).click();
  await page.getByRole('button', { name: 'Move folder 2026' }).click();
  await page.locator('dialog[open]').getByRole('button', { name: '📁 Taxes' }).click();
  await page.waitForSelector('text=Moved the folder "2026" to "Taxes".');
  assert.equal(script.folders[1].parent, 'd1');
  await page.getByRole('button', { name: 'Open folder Taxes' }).click();
  await page.waitForSelector('.sv-item:has-text("w2.txt")');
  answer = 'Tax 2026';
  await page.getByRole('button', { name: 'Rename folder 2026' }).click();
  await page.waitForSelector('text=Renamed to "Tax 2026".');
  await page.getByRole('button', { name: 'Delete folder Tax 2026' }).click();
  await page.waitForSelector('text=Deleted the folder "Tax 2026".');
  assert.deepEqual(script.folders.map((d) => d.name), ['Taxes']);
  await page.getByRole('button', { name: '☁️ Saved Files' }).click();
  await page.waitForSelector('.sv-item:has-text("Taxes")');
  assert.equal(await page.isVisible('.sv-crumbs'), false, 'no path in the main folder');
  assert.deepEqual(errors, []);
  await context.close();

  // A script from before folders: no folder buttons, a note to update it.
  const old = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await fakeScript(old, 'k3y', { version: 2 });
  await old.addInitScript(() => localStorage.setItem('cc.savedFiles', JSON.stringify({ url: 'https://script.google.com/macros/s/TEST/exec', key: 'k3y' })));
  const o = await open(old, '#/files/saved');
  await o.page.waitForSelector('text=update the Saved Files script to version 3');
  assert.equal(await o.page.isVisible('text=+ New folder'), false);
  assert.deepEqual(o.errors, []);
  await old.close();

  // Version 3: folders, but moving one says to update.
  const v3 = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const s3 = await fakeScript(v3, 'k3y', { version: 3 });
  s3.folders.push({ id: 'd1', name: 'A', parent: '' }, { id: 'd2', name: 'B', parent: '' });
  await v3.addInitScript(() => localStorage.setItem('cc.savedFiles', JSON.stringify({ url: 'https://script.google.com/macros/s/TEST/exec', key: 'k3y' })));
  const p3 = await open(v3, '#/files/saved');
  await p3.page.getByRole('button', { name: 'Move folder A' }).click();
  await p3.page.locator('dialog[open]').getByRole('button', { name: '📁 B' }).click();
  await p3.page.waitForSelector('text=Moving folders needs the newer Saved Files script (version 4)');
  assert.deepEqual(p3.errors, []);
  await v3.close();
});

test('Draw → Save to Files before Saved Files is connected: offers to connect it in Settings', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const { page, errors } = await open(context, '#/draw');
  await page.getByRole('button', { name: '+ New drawing' }).click();
  await page.waitForSelector('.dr-canvas');
  await page.getByRole('button', { name: '☁️ Save to Files' }).click(); // the confirm is accepted
  await page.waitForFunction(() => location.hash === '#/settings/saved');
  await page.waitForSelector('#saved-files >> text=Not connected.');
  assert.deepEqual(errors, []);
  await context.close();
});

test('Saved Files encryption: turn it on (recovery key shown once), files encrypted on the phone, unlocked once a session, old files encrypted, a file opened anywhere', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const script = await fakeScript(context);
  // An older file, saved before encryption.
  script.files.push({ id: 'old1', name: 'old.txt', type: 'text/plain', size: 9, updated: NOW - 1000, data: Buffer.from('old plain').toString('base64'), from: 'Files' });
  await context.addInitScript(() => localStorage.setItem('cc.savedFiles', JSON.stringify({ url: 'https://script.google.com/macros/s/TEST/exec', key: 'k3y' })));
  const { page, errors } = await open(context, '#/settings/saved');
  await page.waitForSelector('text=🔒 Turn on encryption');
  await page.fill('[aria-label="Choose a password"]', 'short');
  await page.fill('[aria-label="The same again"]', 'short');
  await page.getByRole('button', { name: '🔒 Turn on encryption' }).click();
  await page.waitForSelector('text=Choose a longer password');
  await page.fill('[aria-label="Choose a password"]', 'maple river candle orbit');
  await page.fill('[aria-label="The same again"]', 'maple river candle orbit');
  await page.getByRole('button', { name: '🔒 Turn on encryption' }).click();
  await page.waitForSelector('.vault-key', { timeout: 20000 });
  const recovery = await page.textContent('.vault-key');
  assert.match(recovery, /^([A-Z2-9]{4}-){7}[A-Z2-9]{4}$/);
  assert.equal(await page.isDisabled('dialog[open] >> text=Done'), true, 'Done only once you\'ve kept it');
  await page.check('#vault-saved');
  await page.click('dialog[open] >> text=Done');
  await page.waitForSelector('text=Encryption is on, and unlocked');
  await page.waitForSelector('text=The decryption kit (to open files without this app) is in the "Decryption" folder.');
  assert.deepEqual(script.kit.map((k) => `${k.folder}/${k.name}`), ['Decryption/decrypt.html', 'Decryption/decrypt.py', 'Decryption/FORMAT.md']);
  assert.match(Buffer.from(script.kit[0].data, 'base64').toString(), /Open encrypted Saved Files/, 'the real page, as plain files (they hold no keys)');
  const vault = script.files.find((f) => f.name === 'command-center-vault.json');
  assert.ok(vault && !Buffer.from(vault.data, 'base64').toString().includes('maple'), 'the vault file holds no password');

  // Vault → Saved Files: a new file is encrypted before it leaves the phone.
  await page.goto(`${origin}${BASE}#/files/saved`);
  await page.waitForSelector('.sv-item');
  await page.setInputFiles('#sv-file', { name: 'bank notes.txt', mimeType: 'text/plain', buffer: Buffer.from('account 12345') });
  await page.waitForSelector('text=Saved 1 file to your Drive.');
  const stored = script.files.at(-1);
  assert.match(stored.name, /^ccv\./); assert.equal(stored.type, 'application/octet-stream');
  assert.ok(!stored.name.includes('bank') && !Buffer.from(stored.data, 'base64').toString('latin1').includes('12345'), 'Drive sees neither the name nor the content');
  assert.match(await page.textContent('ul.sv-list:last-of-type'), /bank notes\.txt[\s\S]*🔒 encrypted/);
  assert.equal(await page.isVisible('.sv-list >> text=command-center-vault.json'), false, 'the vault file isn\'t listed');
  assert.equal(await page.locator('details.about >> text=Folder names are kept as they are in Drive').count(), 1, 'says (under ⓘ About) folder names aren\'t encrypted');
  // The kit's folder: its files are plain on purpose (no Encrypt button there).
  await page.getByRole('button', { name: 'Open folder Decryption' }).click();
  await page.waitForSelector('[aria-current="page"]:has-text("Decryption")');
  await page.getByRole('button', { name: '☁️ Saved Files' }).click();
  await page.waitForSelector('.sv-item:has-text("bank notes.txt")');

  // The older plain file: encrypt it.
  assert.match(await page.textContent('.sv-item:has-text("old.txt")'), /not encrypted/);
  await page.getByRole('button', { name: 'Encrypt old.txt' }).click();
  await page.waitForSelector('text=Encrypted 1 file');
  assert.ok(!script.files.some((f) => f.name === 'old.txt'), 'the plain copy is gone (to Drive\'s trash)');

  // Reloaded: locked. A wrong password doesn't open it; the recovery key does.
  await page.reload();
  await page.waitForSelector('text=🔒 Locked');
  assert.match(await page.textContent('ul.sv-list:last-of-type'), /🔒 Locked file/);
  await page.fill('[aria-label="Saved Files password"]', 'maple river candle orbiT');
  await page.getByRole('button', { name: 'Unlock' }).click();
  await page.waitForSelector('text=Wrong password or recovery key.');
  await page.fill('[aria-label="Saved Files password"]', recovery.toLowerCase());
  await page.getByRole('button', { name: 'Unlock' }).click();
  await page.waitForSelector('text=bank notes.txt');
  assert.match(await page.textContent('ul.sv-list:last-of-type'), /old\.txt/);

  // Open anywhere: the downloaded encrypted file, with the password, in Settings.
  await page.goto(`${origin}${BASE}#/settings/saved`);
  await page.click('summary >> text=Open an encrypted file');
  await page.setInputFiles('[aria-label="Encrypted file"]', { name: stored.name, mimeType: 'application/octet-stream', buffer: Buffer.from(stored.data, 'base64') });
  await page.fill('[aria-label="Password or recovery key for the file"]', 'maple river candle orbit');
  await page.getByRole('button', { name: 'Open file' }).click();
  await page.waitForSelector('text=Opened "bank notes.txt"', { timeout: 20000 });
  assert.deepEqual(errors, []);
  await context.close();
});

test('Saved Files ★ Favorites: starred files as two columns of cards (title, description), reordered by dragging, kept on the phone', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const script = await fakeScript(context);
  const fx = async (n) => (await readFile(join(import.meta.dirname, '../fixtures', n))).toString('base64');
  for (const [i, n] of ['counter_pill.png', 'icon_tags.png', 'icon_mute.png', 'feed_dark_gray_media_723.png'].entries()) script.files.push({ id: `p${i}`, name: n, type: 'image/png', size: 10, updated: NOW - i * 1000, data: await fx(n), from: 'Files', parent: '' });
  await context.addInitScript(() => localStorage.setItem('cc.savedFiles', JSON.stringify({ url: 'https://script.google.com/macros/s/TEST/exec', key: 'k3y' })));
  const { page, errors } = await open(context, '#/files/saved');
  await page.waitForSelector('.sv-item:has-text("icon_tags.png")');
  for (const n of ['counter_pill.png', 'icon_tags.png', 'icon_mute.png']) { await page.getByRole('button', { name: `Favorite ${n}` }).click(); await page.getByRole('button', { name: `Unfavorite ${n}` }).waitFor(); }
  await page.getByRole('button', { name: /★ Favorites \(3\)/ }).click();
  const cards = page.locator('.fv-card'); await cards.nth(2).waitFor();
  const titles = () => page.locator('.fv-title').allTextContents();
  assert.deepEqual(await titles(), ['icon mute', 'icon tags', 'counter pill'], 'the newest starred first; names as titles');
  // Two columns.
  const [a, b, c] = await Promise.all([0, 1, 2].map((i) => cards.nth(i).boundingBox()));
  assert.ok(Math.abs(a.y - b.y) < 2 && b.x > a.x && c.y > a.y + 50, 'two columns, filled from the top');
  assert.ok(a.height < 300 && a.width < 200, 'small enough for 4–6 on a screen');
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
  // A title and description of its own.
  await page.getByRole('button', { name: 'counter pill: details' }).click();
  await page.getByLabel('Title').fill('The pill'); await page.getByLabel('Description').fill('My favorite button');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.locator('.fv-desc', { hasText: 'My favorite button' }).waitFor();
  // Dragged to the front.
  const h = cards.nth(2).locator('.fv-handle'); const hb = await h.boundingBox(); const tb = await cards.nth(0).boundingBox();
  await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2); await page.mouse.down();
  await page.mouse.move(tb.x + 30, tb.y + 60, { steps: 8 }); await page.mouse.up();
  await page.waitForFunction(() => document.querySelector('.fv-title')?.textContent === 'The pill');
  assert.deepEqual((await titles())[0], 'The pill');
  // (Saved once dropped, then it says so: the cards move on screen while dragging, before the order is saved.)
  await page.getByText('Order kept.').waitFor();
  // Kept: after a reload, offline too (the cards come from the phone).
  await page.reload(); await page.waitForSelector('.sv-item'); await context.setOffline(true);
  await page.getByRole('button', { name: /★ Favorites \(3\)/ }).click(); await page.locator('.fv-card').nth(2).waitFor();
  assert.deepEqual(await titles(), ['The pill', 'icon mute', 'icon tags']);
  assert.equal(await page.locator('.fv-card img.fv-pic').count(), 3, 'their pictures kept');
  await context.setOffline(false);
  assert.deepEqual(errors, []);
  await context.close();
});

test('Saved Files 🔎 Scan for characters: pick files, scanned on the phone, suggestions only; Character matches kept and removable', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const script = await fakeScript(context);
  const fx = async (n) => (await readFile(join(import.meta.dirname, '../fixtures', n))).toString('base64');
  script.files.push({ id: 'p1', name: 'icon_tags.png', type: 'image/png', size: 10, updated: NOW, data: await fx('icon_tags.png'), from: 'Files', parent: '' });
  script.files.push({ id: 't1', name: 'notes.txt', type: 'text/plain', size: 4, updated: NOW - 1, data: Buffer.from('hi').toString('base64'), from: 'Files', parent: '' });
  await context.addInitScript(() => localStorage.setItem('cc.savedFiles', JSON.stringify({ url: 'https://script.google.com/macros/s/TEST/exec', key: 'k3y' })));
  const { page, errors, external } = await open(context, '#/files/saved');
  await page.waitForSelector('.sv-item:has-text("icon_tags.png")');
  await page.getByRole('button', { name: '🔎 Scan for characters' }).click();
  const dlg = page.getByRole('dialog', { name: 'Scan for characters' });
  assert.deepEqual((await dlg.locator('.sc-pick li').allTextContents()).map((t) => t.trim()), ['🖼️ icon_tags.png'], 'only photos and videos');
  await dlg.getByRole('button', { name: /^Scan 1 file/ }).click();
  await dlg.getByText('None of your Socials accounts has a profile photo with a face yet').waitFor({ timeout: 20000 });
  await dlg.getByRole('button', { name: 'Close' }).click();
  // Character matches: a kept one shows, by account, and can be removed.
  await page.evaluate(async () => { const { keepMatch } = await import('./tools/saved/scanner.js'); await keepMatch({ fileId: 'p1', name: 'icon_tags.png', accountId: 'a1', handle: 'amy', sure: 91 }); });
  await page.getByRole('button', { name: '⚙ Character matches' }).click();
  const m = page.getByRole('dialog', { name: 'Character matches' });
  await m.getByText('@amy · 1').waitFor(); assert.match(await m.textContent(), /icon_tags\.png.*91%/);
  await m.getByRole('button', { name: 'Remove icon_tags.png as @amy' }).click();
  await m.getByText('No matches kept yet.').waitFor();
  assert.deepEqual(external.filter((u) => !u.startsWith('https://script.google.com/')), [], 'nothing but your own Saved Files');
  assert.deepEqual(errors, []);
  await context.close();
});

test('Scan review: the file\'s picture and the face beside the account\'s photo; "It\'s them" puts a draft on that account in Socials (encrypted, waiting for your OK) and marks the file 👤, filterable by person', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const script = await fakeScript(context);
  const fx = async (n) => (await readFile(join(import.meta.dirname, '../fixtures', n))).toString('base64');
  script.files.push({ id: 'p1', name: 'icon_tags.png', type: 'image/png', size: 10, updated: NOW, data: await fx('icon_tags.png'), from: 'Files', parent: '' });
  script.files.push({ id: 'p2', name: 'icon_mute.png', type: 'image/png', size: 10, updated: NOW - 1, data: await fx('icon_mute.png'), from: 'Files', parent: '' });
  await context.addInitScript(() => localStorage.setItem('cc.savedFiles', JSON.stringify({ url: 'https://script.google.com/macros/s/TEST/exec', key: 'k3y' })));
  const { page, errors, external } = await open(context, 'index.html');
  // (Socials' recovery key comes with its first sync to Drive, whenever that is: put aside as it shows.)
  await page.addLocatorHandler(page.getByRole('button', { name: 'I\'ve saved it' }), (b) => b.click());
  // Socials, with its password and two accounts.
  // (Socials' accounts: Private Socials, in the Vault, open in these tests.)
  await page.evaluate(() => { location.hash = '#/privatesocials'; });
  const pw = ['her', 'on42'].join('');
  await page.getByLabel('Password', { exact: true }).fill(pw); await page.getByLabel('Password again').fill(pw);
  await page.getByRole('button', { name: 'Set password' }).click();
  await page.getByLabel('Username', { exact: true }).fill('maya'); await page.getByRole('button', { name: 'Create account' }).click();
  await page.getByText('Welcome to your feed').waitFor();
  await page.locator('.so-switch').click(); await page.getByRole('button', { name: '+ Add New' }).click();
  await page.getByLabel('Username', { exact: true }).fill('jordan'); await page.getByRole('button', { name: 'Create account' }).click();
  const saved = page.getByRole('button', { name: 'I\'ve saved it' }); await saved.or(page.getByText('Welcome to your feed')).first().waitFor(); if (await saved.count()) await saved.click({ timeout: 3000 }).catch(() => {}); // (the locator handler above may have tapped it already)
  await page.getByText('Welcome to your feed').waitFor();
  await page.locator('.so-switch').click(); await page.getByRole('button', { name: /^Use @maya/ }).click();
  await page.locator('.so-switch', { hasText: 'maya' }).waitFor();
  // Saved Files: a scan's review (its results as the scanner makes them: the faces themselves can't be faked here).
  await page.goto(`${origin}${BASE}#/files/saved`); await page.waitForSelector('.sv-item:has-text("icon_tags.png")');
  await page.evaluate(async () => {
    const { openScanner, knownAccounts } = await import('./tools/saved/scanner.js');
    const { accounts } = await knownAccounts(); const jordan = accounts.find((a) => a.handle === 'jordan'); const maya = accounts.find((a) => a.handle === 'maya');
    const pic = await (await fetch('./icons/icon-192.png')).blob();
    const f = { id: 'p1', name: 'icon_tags.png', type: 'image/png' };
    const files = (await import('./lib/saved-files.js')); const api = files.secureFiles(files.savedFiles(files.getConfig()));
    openScanner([f], { download: (id) => api.download(id), results: [{ f, faces: 1, pics: [pic], hits: [{ id: jordan.id, handle: 'jordan', avatar: null, distance: 0.3, sure: 89, crop: pic }, { id: maya.id, handle: 'maya', avatar: null, distance: 0.35, sure: 80, crop: pic }], error: '' }] });
  });
  const dlg = page.getByRole('dialog', { name: 'Scan for characters' });
  await dlg.locator('.sc-preview img').waitFor();
  assert.equal(await dlg.getByRole('img', { name: 'The face in icon_tags.png' }).count(), 2, 'each face, to compare');
  assert.match(await dlg.locator('.sc-hit').first().textContent(), /@jordan\s*89% likely/);
  await dlg.getByRole('button', { name: 'It\'s @jordan in icon_tags.png' }).click();
  await dlg.getByText('✓ Matched · a draft on @jordan, waiting for your OK in Socials').waitFor({ timeout: 20000 });
  // (Two people in it: the second added to the same draft as a collaborator.)
  await dlg.getByRole('button', { name: 'It\'s @maya in icon_tags.png' }).click();
  await dlg.getByText('✓ Matched · added as a collaborator on @jordan\'s draft (it\'s one post with them both)').waitFor({ timeout: 20000 });
  await dlg.getByRole('button', { name: 'Done' }).click();
  // Marked in Files, and a filter by person.
  await page.reload(); await page.waitForSelector('.sv-item:has-text("icon_mute.png")');
  assert.equal(await page.locator('.sv-item:has-text("icon_tags.png") .sv-match').textContent(), '👤 @jordan, @maya', 'both matched');
  assert.equal(await page.locator('.sv-item:has-text("icon_tags.png") .sv-thumb img').count(), 0, 'no picture kept for it until a real scan');
  await page.getByRole('button', { name: '👤 @jordan' }).click();
  await page.waitForFunction(() => document.querySelectorAll('.sv-item:not(.sv-folder)').length === 1);
  assert.match(await page.locator('.sv-item:not(.sv-folder)').textContent(), /icon_tags\.png/);
  await page.getByRole('button', { name: '👤 @maya' }).click();
  await page.waitForFunction(() => document.querySelectorAll('.sv-item:not(.sv-folder)').length === 1);
  assert.match(await page.locator('.sv-item:not(.sv-folder)').textContent(), /icon_tags\.png/, 'under each person');
  await page.getByRole('button', { name: 'Everyone' }).click();
  await page.waitForSelector('.sv-item:has-text("icon_mute.png")');
  // In Socials: the draft from Saved Files, waiting; opened on @jordan, ready to share. Kept encrypted.
  const raw = await page.evaluate(async () => (await import('./lib/idb.js')).idb.get('cc.socials'));
  assert.ok(raw?.enc === 1 && !JSON.stringify(raw).includes('icon_tags'), 'Socials\' data stays encrypted');
  await page.goto(`${origin}${BASE}index.html`);
  await page.evaluate(() => { location.hash = '#/privatesocials'; }); // (Socials' accounts: Private Socials, in the Vault)
  const pass = page.getByLabel('Password', { exact: true }); const drafts = page.getByRole('button', { name: /📥 1 draft from Saved Files waiting for your OK/ });
  await pass.or(drafts).first().waitFor();
  if (await pass.count()) { await pass.fill(pw); await page.getByRole('button', { name: /Unlock|Open/ }).first().click(); }
  await drafts.click();
  assert.match(await page.locator('.so-fs-item').textContent(), /@jordan.*icon_tags\.png/);
  await page.getByRole('button', { name: 'Open the draft on @jordan: icon_tags.png' }).click();
  assert.match(await page.locator('.so-switch').textContent(), /jordan/, 'switched to that account');
  assert.match(await page.locator('.so-main').textContent(), /Collab · 1/, 'maya a collaborator on it');
  await page.getByRole('button', { name: 'Share' }).waitFor();
  await page.waitForFunction(() => !document.querySelector('.so-main button.btn.primary')?.disabled);
  await page.getByRole('button', { name: 'Share' }).click();
  // (This test's stand-in Drive has no Socials folder, so each sync shows a new recovery key: put aside.)
  for (let i = 0; i < 6 && !(await page.locator('.so-post').count()); i++) { const k = page.getByRole('button', { name: 'I\'ve saved it' }); await k.or(page.locator('.so-post').first()).first().waitFor(); if (await k.count()) await k.click(); await page.waitForTimeout(300); }
  await page.locator('.so-post').first().waitFor();
  await page.getByRole('button', { name: 'Home' }).first().click().catch(() => {});
  assert.equal(await page.getByRole('button', { name: /draft.* from Saved Files/ }).count(), 0, 'nothing left waiting once shared');
  // ? Maybe: a face nearly @jordan (a group's face in the back), answered ? and kept; then Yes, later, from
  // ⚙ Character matches → Maybe, with Scan it again offered.
  await page.goto(`${origin}${BASE}#/files/saved`); await page.waitForSelector('.sv-item:has-text("icon_mute.png")');
  await page.evaluate(async () => {
    const { openScanner, knownAccounts } = await import('./tools/saved/scanner.js');
    const { accounts } = await knownAccounts(); const jordan = accounts.find((a) => a.handle === 'jordan');
    const pic = await (await fetch('./icons/icon-192.png')).blob();
    const files = (await import('./lib/saved-files.js')); const api = files.secureFiles(files.savedFiles(files.getConfig()));
    const f = { ...(await api.list()).find((x) => x.name === 'icon_mute.png'), type: 'image/png' }; window.__mute = f;
    openScanner([f], { download: (id) => api.download(id), results: [{ f, faces: 3, pics: [pic], hits: [{ id: jordan.id, handle: 'jordan', avatar: null, distance: 0.54, sure: 42, crop: pic, d: Array.from({ length: 128 }, () => 0.01), maybe: true }], error: '' }] });
  });
  const scan2 = page.getByRole('dialog', { name: 'Scan for characters' });
  assert.match(await scan2.locator('.sc-hit').first().textContent(), /@jordan\s*maybe · 42%/);
  assert.equal(await scan2.locator('.sc-ans').count(), 3, 'Yes, ? Maybe and No');
  await scan2.getByRole('button', { name: /^Maybe: @jordan in icon_mute\.png/ }).click();
  await scan2.getByText(/^\? Maybe: kept to look at again/).waitFor();
  assert.equal(await scan2.getByRole('button', { name: /^Maybe: @jordan/ }).getAttribute('aria-pressed'), 'true');
  assert.ok(await scan2.locator('.sc-hit.sc-ans-maybe').count(), 'the row marked maybe');
  await scan2.getByRole('button', { name: 'Done' }).click();
  await page.evaluate(async () => {
    const { openMatches } = await import('./tools/saved/scanner.js');
    const files = (await import('./lib/saved-files.js')); const api = files.secureFiles(files.savedFiles(files.getConfig()));
    openMatches({ tab: 'maybe', download: (id) => api.download(id), files: [window.__mute] });
  });
  const cm = page.getByRole('dialog', { name: 'Character matches' });
  await cm.getByRole('tab', { name: '? Maybe · 1' }).waitFor();
  // (Drawn just after the tab, once the files are looked at: waited for.)
  await cm.getByRole('button', { name: 'Scan the 1 maybe file again' }).waitFor({ timeout: 15000 });
  assert.equal(await cm.getByRole('button', { name: 'Scan the 1 maybe file again' }).count(), 1);
  await cm.getByRole('button', { name: 'Yes: It\'s @jordan in icon_mute.png' }).click();
  await cm.getByText('✓ icon_mute.png is @jordan: a draft on Socials, waiting for your OK.').waitFor({ timeout: 20000 });
  assert.equal(await cm.getByRole('tab', { name: /Maybe · / }).count(), 0, 'taken off Maybe');
  assert.ok((await page.evaluate(async () => (await import('./tools/saved/scanner.js')).listMatches())).some((m) => m.name === 'icon_mute.png' && m.handle === 'jordan'), 'kept as a match');
  await cm.getByRole('button', { name: 'Close' }).click();
  // ✕ No: the file goes on 🔁 Rescan (the first match was wrong), offered there to scan again; never @maya again for it.
  await page.evaluate(async () => {
    const { openScanner, knownAccounts } = await import('./tools/saved/scanner.js');
    const { accounts } = await knownAccounts(); const maya = accounts.find((a) => a.handle === 'maya');
    const pic = await (await fetch('./icons/icon-192.png')).blob(); const f = window.__mute;
    const files = (await import('./lib/saved-files.js')); const api = files.secureFiles(files.savedFiles(files.getConfig()));
    openScanner([f], { download: (id) => api.download(id), results: [{ f, faces: 2, pics: [pic], hits: [{ id: maya.id, handle: 'maya', avatar: null, distance: 0.4, sure: 70, crop: pic, d: Array.from({ length: 128 }, () => 0.02) }], error: '' }] });
  });
  const scan3 = page.getByRole('dialog', { name: 'Scan for characters' });
  await scan3.getByRole('button', { name: 'No: Not @maya in icon_mute.png' }).click();
  await scan3.getByText(/^Not them \(not suggested again\) · /).waitFor();
  await scan3.getByRole('button', { name: 'Done' }).click();
  const re = await page.evaluate(async () => (await import('./tools/saved/scanner.js')).listRescan());
  assert.deepEqual(re.map((x) => [x.name, x.not]), [['icon_mute.png', ['maya']]]);
  await page.evaluate(async () => {
    const { openMatches } = await import('./tools/saved/scanner.js');
    const files = (await import('./lib/saved-files.js')); const api = files.secureFiles(files.savedFiles(files.getConfig()));
    openMatches({ tab: 'rescan', download: (id) => api.download(id), files: [window.__mute] });
  });
  const cm2 = page.getByRole('dialog', { name: 'Character matches' });
  await cm2.getByRole('tab', { name: '🔁 Rescan · 1' }).waitFor();
  assert.match(await cm2.locator('.sc-rescan').textContent(), /icon_mute\.png.*Not @maya \(not suggested again\)/);
  await cm2.getByRole('button', { name: 'Scan icon_mute.png again' }).click();
  await page.getByRole('dialog', { name: 'Scan for characters' }).getByRole('button', { name: /^Scan 1 file/ }).waitFor();
  await page.getByRole('dialog', { name: 'Scan for characters' }).getByRole('button', { name: 'Close' }).click();
  // ✕ No on a face that's really someone else of yours: the next closest (@jordan) offered right below, to answer too.
  await page.evaluate(async () => {
    const S = await import('./tools/saved/scanner.js');
    const { accounts } = await S.knownAccounts(); const maya = accounts.find((a) => a.handle === 'maya'); const jordan = accounts.find((a) => a.handle === 'jordan');
    const D = Array.from({ length: 128 }, (_, i) => Math.sin(i) * 0.1); await S.learn(jordan.id, D, { handle: 'jordan' });
    const pic = await (await fetch('./icons/icon-192.png')).blob(); const f = { id: 'group-1', name: 'group.png', type: 'image/png' };
    S.openScanner([f], { download: async () => { throw new Error('not needed'); }, results: [{ f, faces: 3, pics: [pic], hits: [{ id: maya.id, handle: 'maya', avatar: null, distance: 0.45, sure: 60, crop: pic, d: D.map((x) => x + 0.001) }], error: '' }] });
  });
  const scan4 = page.getByRole('dialog', { name: 'Scan for characters' });
  await scan4.getByRole('button', { name: 'No: Not @maya in group.png' }).click();
  await scan4.getByText('Not them (not suggested again) · next closest: @jordan').waitFor();
  assert.equal(await scan4.getByRole('button', { name: 'Yes: It\'s @jordan in group.png' }).count(), 1, 'the next closest to answer');
  assert.equal(await scan4.locator('.sc-hit-next').count(), 1);
  await scan4.getByRole('button', { name: 'Done' }).click();
  assert.deepEqual(external.filter((u) => !u.startsWith('https://script.google.com/') && !u.startsWith('https://site.api.espn.com/')), [], 'nothing but your own Saved Files (and the Sports front\'s scores)');
  assert.deepEqual(errors, []);
  await context.close();
});

test('Settings → Saved Files: the extras kept only on this phone backed up (encrypted, to Saved Files → Backups) and restored with the backup password', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const script = await fakeScript(context);
  await context.addInitScript(() => localStorage.setItem('cc.savedFiles', JSON.stringify({ url: 'https://script.google.com/macros/s/TEST/exec', key: 'k3y' })));
  const { page, errors, external } = await open(context, '#/settings/saved');
  await page.evaluate(async () => {
    const { idb } = await import('./lib/idb.js');
    await idb.set('cc.saved.matches', [{ fileId: 'p1', name: 'beach.jpg', accountId: 'a1', handle: 'amy', sure: 90, at: 1 }]);
    await idb.set('cc.bg.vault', { buf: new Uint8Array([1, 2, 3, 250]).buffer, type: 'image/jpeg', at: 1 });
    await idb.set('cc.notes.other', 'not part of it');
    localStorage.setItem('cc.dock.mode', JSON.stringify({ socials: 'tucked' }));
  });
  await page.getByText('Back up the extras kept on this phone').click();
  const pw = ['tide', 'pool', '77'].join('-');
  await page.getByLabel('Backup password').fill(pw);
  await page.getByRole('button', { name: 'Back up to Saved Files' }).click();
  await page.getByText(/Backed up 3 things to Saved Files → Backups → cc-extras-\d{4}-\d\d-\d\d\.ccx \(encrypted\)/).waitFor({ timeout: 20000 });
  const up = script.kit.find((k) => k.folder === 'Backups');
  const text = Buffer.from(up.data, 'base64').toString();
  assert.ok(!/amy|beach|tucked/.test(text), 'encrypted: none of it readable in Drive');
  // Gone from the phone, then restored from the file: not with a wrong password; with the right one, all of it.
  await page.evaluate(async () => { const { idb } = await import('./lib/idb.js'); await idb.del('cc.saved.matches'); await idb.del('cc.bg.vault'); localStorage.removeItem('cc.dock.mode'); });
  const file = { name: up.name, mimeType: 'application/octet-stream', buffer: Buffer.from(up.data, 'base64') };
  await page.getByLabel('Backup password').fill('wrong-one');
  await page.setInputFiles('[aria-label="Backup file to restore"]', file);
  await page.getByText('That password doesn\'t open this backup.').waitFor();
  await page.getByLabel('Backup password').fill(pw);
  await page.setInputFiles('[aria-label="Backup file to restore"]', file);
  await page.getByText('Restored 3 things.').waitFor();
  const got = await page.evaluate(async () => { const { idb } = await import('./lib/idb.js'); return { m: await idb.get('cc.saved.matches'), bg: [...new Uint8Array((await idb.get('cc.bg.vault')).buf)], dock: localStorage.getItem('cc.dock.mode') }; });
  assert.equal(got.m[0].handle, 'amy'); assert.deepEqual(got.bg, [1, 2, 3, 250]); assert.equal(got.dock, '{"socials":"tucked"}');
  // Every week, by itself: on with the password (one now), not again until a week's gone by; it opens with the password.
  await page.getByLabel('Backup password').fill(pw);
  await page.getByLabel('Back up every week by itself').check();
  await page.getByText(/Weekly backups on\. Backed up now: cc-extras-/).waitFor({ timeout: 20000 });
  const n1 = script.kit.filter((k) => k.folder === 'Backups').length;
  const again = await page.evaluate(async () => { const m = await import('./lib/extras-backup.js'); return [await m.autoBackup(), await m.autoBackup({ now: Date.now() + 8 * 864e5 })]; });
  assert.deepEqual(again[0], { skipped: 'not due' }); assert.equal(again[1].done, true, 'a week on: again');
  assert.equal(script.kit.filter((k) => k.folder === 'Backups').length, n1 + 1);
  const weeklyFile = script.kit.filter((k) => k.folder === 'Backups').at(-1);
  const opened = await page.evaluate(async ([data, p]) => { const m = await import('./lib/extras-backup.js'); const blob = new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))]); return m.countOf(await m.open(blob, p)); }, [weeklyFile.data, pw]);
  assert.equal(opened, 3, 'opens with the backup password');
  await page.getByLabel('Back up every week by itself').uncheck(); await page.getByText('Weekly backups off.').waitFor();
  assert.deepEqual(external.filter((u) => !u.startsWith('https://script.google.com/')), []);
  assert.deepEqual(errors, []);
  await context.close();
});

test('Unknown people: faces that are none of your accounts, grouped by person across scans; made a Socials account (the face its profile photo, its files matched, known to later scans); or set aside', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const script = await fakeScript(context);
  const fx = async (n) => (await readFile(join(import.meta.dirname, '../fixtures', n))).toString('base64');
  for (const [id, n] of [['p1', 'icon_tags.png'], ['p2', 'icon_mute.png'], ['p3', 'counter_pill.png']]) script.files.push({ id, name: n, type: 'image/png', size: 10, updated: NOW, data: await fx(n), from: 'Files', parent: '' });
  await context.addInitScript(() => localStorage.setItem('cc.savedFiles', JSON.stringify({ url: 'https://script.google.com/macros/s/TEST/exec', key: 'k3y' })));
  const { page, errors } = await open(context, '#/files/saved');
  await page.waitForSelector('.sv-item:has-text("counter_pill.png")');
  // (Two scans' unknown faces, as the scanner leaves them: one person in two files, another in one.)
  await page.evaluate(async () => {
    const { addStrangers } = await import('./tools/saved/scanner.js');
    const vec = (k, e = 0) => Array.from({ length: 128 }, (_, i) => Math.sin(i * k) * 0.1 + (i % 2 ? e : -e));
    const crop = await (await fetch('./icons/icon-192.png')).blob();
    await addStrangers([{ f: { id: 'p1', name: 'icon_tags.png' }, unknown: [{ d: vec(5), size: 0.3, crop }, { d: vec(9), size: 0.2, crop }] }]);
    await addStrangers([{ f: { id: 'p2', name: 'icon_mute.png' }, unknown: [{ d: vec(5, 0.01), size: 0.4, crop }] }]);
  });
  await page.getByRole('button', { name: '⚙ Character matches' }).click();
  const dlg = page.getByRole('dialog', { name: 'Character matches' });
  await dlg.getByRole('tab', { name: '👥 Unknown people · 2' }).click();
  const first = dlg.locator('.sc-stranger').first();
  assert.match(await first.textContent(), /In 2 files.*icon_tags\.png, icon_mute\.png|In 2 files.*icon_mute\.png, icon_tags\.png/, 'the same person, both files');
  // Set aside, and back.
  await dlg.locator('.sc-stranger').nth(1).getByRole('button', { name: 'Not someone: set aside the person in 1 file' }).click();
  await dlg.getByRole('tab', { name: '👥 Unknown people · 1' }).waitFor();
  await dlg.getByRole('button', { name: 'Show the 1 set aside' }).click();
  await dlg.getByRole('button', { name: 'Bring back' }).click();
  await dlg.getByRole('tab', { name: '👥 Unknown people · 2' }).waitFor();
  // Made a Socials account.
  await first.getByRole('button', { name: /Make a Socials account/ }).click();
  await first.getByLabel('Username').fill('Lee.Park'); await first.getByLabel('Name', { exact: true }).fill('Lee');
  await first.getByRole('button', { name: 'Make the account' }).click();
  await dlg.getByText('@lee.park is a Socials account now, with this face as its profile photo; 2 files matched to it.').waitFor();
  await dlg.getByRole('tab', { name: '👥 Unknown people · 1' }).waitFor();
  const acc = await page.evaluate(async () => { const { loadState } = await import('./apps/socials/socials-store.js'); const { state } = await loadState(); const a = state.accounts.find((x) => x.handle === 'lee.park'); return { avatar: !!a?.avatar, face: a?.face?.length, learned: a?.learned?.length ?? 0, name: a?.name }; });
  assert.deepEqual(acc, { avatar: true, face: 128, learned: 1, name: 'Lee' }, 'its profile photo and faces');
  await dlg.getByRole('tab', { name: 'Matches' }).click();
  await dlg.getByText('@lee.park · 2').waitFor();
  await dlg.getByRole('button', { name: 'Close' }).click();
  await page.waitForFunction(() => document.querySelectorAll('.sv-match').length === 2);
  assert.equal(await page.locator('.sv-item:has-text("icon_mute.png") .sv-match').textContent(), '👤 @lee.park');
  // Later scans know it: a face like theirs now matches the account.
  const hit = await page.evaluate(async () => {
    const { knownAccounts } = await import('./tools/saved/scanner.js'); const { matchFaces } = await import('./apps/socials/socials-faces.js');
    const vec = (k, e = 0) => Array.from({ length: 128 }, (_, i) => Math.sin(i * k) * 0.1 + (i % 2 ? e : -e));
    const k = await knownAccounts(); return matchFaces([{ d: vec(5, 0.02) }], k.known, 0.5, { not: k.not }).map((h) => k.accounts.find((a) => a.id === h.id)?.handle);
  });
  assert.deepEqual(hit, ['lee.park']);
  assert.deepEqual(errors, []);
  await context.close();
});

test('Scanner: a suggestion in a file with several people rescanned to single one out; an unknown person identified as an account; Stats: scanned vs not, identified by character', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const script = await fakeScript(context);
  const fx = async (n) => (await readFile(join(import.meta.dirname, '../fixtures', n))).toString('base64');
  for (const [id, n] of [['p1', 'icon_tags.png'], ['p2', 'icon_mute.png'], ['p3', 'counter_pill.png']]) script.files.push({ id, name: n, type: 'image/png', size: 10, updated: NOW, data: await fx(n), from: 'Files', parent: '' });
  await context.addInitScript(() => localStorage.setItem('cc.savedFiles', JSON.stringify({ url: 'https://script.google.com/macros/s/TEST/exec', key: 'k3y' })));
  const { page, errors } = await open(context, '#/files/saved');
  await page.waitForSelector('.sv-item:has-text("counter_pill.png")');
  // (Socials with one account, @maya, whose face is known; a scan's review where her file has two people in it.)
  await page.evaluate(async () => {
    const S = await import('./apps/socials/socials-store.js'); const C = await import('./apps/socials/socials-core.js');
    const vec = (k, e = 0) => Array.from({ length: 128 }, (_, i) => Math.sin(i * k) * 0.1 + (i % 2 ? e : -e));
    const { state } = await S.loadState(); const a = C.addAccount(state, { handle: 'maya', name: 'Maya', kind: 'friend' }); C.learnFace(state, a.id, vec(5)); await S.saveState(state);
    const { idb } = await import('./lib/idb.js'); await idb.set('cc.saved.scanned', { p1: Date.now() });
    const pic = await (await fetch('./icons/icon-192.png')).blob();
    const { openScanner } = await import('./tools/saved/scanner.js');
    const files = (await import('./lib/saved-files.js')); const api = files.secureFiles(files.savedFiles(files.getConfig()));
    const f = { id: 'p1', name: 'icon_tags.png', type: 'image/png' };
    openScanner([f], { download: (id) => api.download(id), results: [{ f, faces: 2, pics: [pic], hits: [{ id: a.id, handle: 'maya', avatar: null, distance: 0.45, sure: 60, crop: pic, d: vec(9) }], all: [{ d: vec(9), size: 0.3, crop: pic }, { d: vec(5, 0.002), size: 0.2, crop: pic }], unknown: [], error: '' }] });
  });
  const dlg = page.getByRole('dialog', { name: 'Scan for characters' });
  await dlg.getByText('60% likely').waitFor();
  // Rescan: the two faces shown; the second picked is matched again on its own.
  await dlg.getByRole('button', { name: /Rescan icon_tags\.png: pick which face is @maya/ }).click();
  assert.equal(await dlg.locator('.sc-facepick').count(), 2);
  await dlg.getByRole('button', { name: 'Face 2 of 2 in icon_tags.png' }).click();
  await dlg.getByText(/\d+% likely \(this face\)/).waitFor();
  assert.match(await dlg.locator('.sc-hit .sc-note').textContent(), /Singled out/);
  assert.ok(Number((await dlg.locator('.sc-hit .sc-who .muted').textContent()).match(/(\d+)%/)[1]) > 90, 'her own face: sure');
  await dlg.getByRole('button', { name: 'Close' }).click();
  // Unknown people: one person in two files, identified as @maya.
  await page.evaluate(async () => {
    const { addStrangers } = await import('./tools/saved/scanner.js'); const crop = await (await fetch('./icons/icon-192.png')).blob();
    const vec = (k, e = 0) => Array.from({ length: 128 }, (_, i) => Math.sin(i * k) * 0.1 + (i % 2 ? e : -e));
    await addStrangers([{ f: { id: 'p2', name: 'icon_mute.png' }, unknown: [{ d: vec(7), size: 0.3, crop }] }, { f: { id: 'p3', name: 'counter_pill.png' }, unknown: [{ d: vec(7, 0.01), size: 0.3, crop }] }]);
  });
  await page.getByRole('button', { name: '⚙ Character matches' }).click();
  const cm = page.getByRole('dialog', { name: 'Character matches' });
  await cm.getByRole('tab', { name: '👥 Unknown people · 1' }).click();
  await cm.getByRole('button', { name: 'Identify the person in 2 files' }).click();
  await cm.getByLabel('Who this is').selectOption({ label: '@maya · Maya' });
  await cm.getByRole('button', { name: 'Identify', exact: true }).click();
  await cm.getByText('Identified as @maya: 2 files matched, and later scans will know them.').waitFor();
  const learned = await page.evaluate(async () => { const { loadState } = await import('./apps/socials/socials-store.js'); const { state } = await loadState(); return state.accounts.find((x) => x.handle === 'maya').learned.length; });
  assert.equal(learned, 2, 'their face learned as @maya (the two near-identical ones kept once)');
  // Stats: this folder's photos scanned and not; identified, by character.
  await cm.getByRole('tab', { name: '📊 Stats' }).click();
  await cm.getByText('Identified, by character').waitFor();
  assert.deepEqual(await cm.locator('.sc-stat strong').allTextContents(), ['1', '2', '3'], '1 scanned, 2 not yet, 3 in all');
  assert.equal(await cm.getByRole('progressbar', { name: 'Scanned so far' }).getAttribute('aria-valuenow'), '33');
  assert.deepEqual(await cm.locator('.sc-statlist li').allTextContents(), ['@maya2 files']);
  await cm.getByRole('button', { name: 'Close' }).click();
  // The scanner offers the ones not scanned yet.
  await page.getByRole('button', { name: '🔎 Scan for characters' }).click();
  const sc = page.getByRole('dialog', { name: 'Scan for characters' });
  await sc.getByRole('button', { name: 'Not scanned yet (2)' }).click();
  await sc.getByRole('button', { name: 'Scan 2 files' }).waitFor();
  assert.deepEqual(errors, []);
  await context.close();
});

test('a new phone set up from Drive with one password: Socials joined (its accounts come down), the extras restored, the Vault given the password', async () => {
  const pw = ['otter', 'bay', '31'].join('-');
  const cfgInit = () => localStorage.setItem('cc.savedFiles', JSON.stringify({ url: 'https://script.google.com/macros/s/TEST/exec', key: 'k3y' }));
  // The old phone: Socials (in Drive, encrypted) and a backup of the extras.
  const a = await browser.newContext({ viewport: { width: 390, height: 844 } }); const drive = await fakeScript(a); await a.addInitScript(cfgInit);
  const { page: pa } = await open(a, 'index.html#/socials/admin');
  await pa.getByLabel('Password', { exact: true }).fill(pw); await pa.getByLabel('Password again').fill(pw); await pa.getByRole('button', { name: 'Set password' }).click();
  await pa.getByLabel('Username', { exact: true }).fill('maya'); await pa.getByRole('button', { name: 'Create account' }).click();
  await pa.getByRole('button', { name: 'I\'ve saved it' }).click();
  await pa.waitForTimeout(500); // (its first sync done)
  await pa.evaluate(async (p) => {
    const { idb } = await import('./lib/idb.js'); await idb.set('cc.saved.matches', [{ fileId: 'x1', name: 'beach.jpg', accountId: 'a1', handle: 'maya', sure: 95, at: 1 }]);
    const X = await import('./lib/extras-backup.js'); const S = await import('./lib/saved-files.js');
    await S.savedFiles(S.getConfig()).upload(new File([await X.seal(await X.gather(), p)], X.fileName(), { type: 'application/octet-stream' }), 'Backup', X.FOLDER);
  }, pw);
  await a.close();
  // The new phone: the same Drive, nothing on it yet.
  const b = await browser.newContext({ viewport: { width: 390, height: 844 } }); const drive2 = await fakeScript(b);
  drive2.files.push(...drive.files); drive2.folders.push(...drive.folders); await b.addInitScript(cfgInit);
  const { page, errors } = await open(b, '#/settings/saved');
  await page.getByText('📲 Setting up a new phone?').click();
  await page.getByLabel('Your password').fill(pw);
  await page.getByRole('button', { name: '📲 Set up this phone' }).click();
  const step = (n) => page.locator('.np-step', { hasText: n });
  await step('Vault').locator('.small').filter({ hasNotText: 'Waiting' }).waitFor({ timeout: 30000 });
  assert.match(await step('Saved Files encryption').textContent(), /Not encrypted/);
  assert.match(await step('Socials').textContent(), /✓.*Joined/);
  assert.match(await step('Extras').textContent(), /✓.*Restored \d+ things from cc-extras-/);
  assert.match(await step('Vault').textContent(), /✓.*the same one/);
  assert.equal((await page.evaluate(async () => (await import('./lib/idb.js')).idb.get('cc.saved.matches')))[0].handle, 'maya', 'the extras back');
  // Socials opens with that password, and its account comes down from Drive.
  await page.goto(`${origin}${BASE}index.html#/socials/admin`);
  const pass = page.getByLabel('Password', { exact: true }); await pass.or(page.locator('.so-switch')).first().waitFor();
  if (await pass.count()) { await pass.fill(pw); await page.getByRole('button', { name: /^(Open|Unlock)$/ }).first().click(); }
  await page.locator('.so-switch', { hasText: 'maya' }).waitFor({ timeout: 20000 });
  assert.deepEqual(errors, []);
  await b.close();
});

test('Saved Files 🔎 Search: by name, kind, person and date across the folders seen (or all looked through), with their pictures; offline too', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const script = await fakeScript(context);
  const fx = async (n) => (await readFile(join(import.meta.dirname, '../fixtures', n))).toString('base64');
  script.folders.push({ id: 'd1', name: 'Trips', parent: '' }, { id: 'd2', name: 'Work', parent: '' });
  script.files.push({ id: 'p1', name: 'beach_day.png', type: 'image/png', size: 10, updated: NOW - 2 * 864e5, data: await fx('icon_tags.png'), from: 'Files', parent: 'd1' });
  script.files.push({ id: 'p2', name: 'beach-sunset.mp4', type: 'video/mp4', size: 10, updated: NOW - 400 * 864e5, data: await fx('icon_mute.png'), from: 'Files', parent: 'd1' });
  script.files.push({ id: 't1', name: 'budget beach house.pdf', type: 'application/pdf', size: 10, updated: NOW - 864e5, data: Buffer.from('%PDF').toString('base64'), from: 'Files', parent: 'd2' });
  script.files.push({ id: 'm1', name: 'notes.txt', type: 'text/plain', size: 2, updated: NOW, data: Buffer.from('hi').toString('base64'), from: 'Files', parent: '' });
  await context.addInitScript(() => localStorage.setItem('cc.savedFiles', JSON.stringify({ url: 'https://script.google.com/macros/s/TEST/exec', key: 'k3y' })));
  const { page, errors } = await open(context, '#/files/saved');
  await page.waitForSelector('.sv-item:has-text("notes.txt")');
  await page.evaluate(async () => { const { keepMatch } = await import('./tools/saved/scanner.js'); await keepMatch({ fileId: 'p1', name: 'beach_day.png', accountId: 'a1', handle: 'amy', sure: 90 }); });
  // Only the main folder seen so far: then every folder looked through.
  await page.getByRole('button', { name: '🔎 Search' }).click();
  await page.getByLabel('Search Saved Files').fill('beach');
  await page.getByText('0 of 1 file.').waitFor();
  await page.getByRole('button', { name: '⟳ Look through every folder' }).click();
  await page.getByText('3 of 4 files.').waitFor();
  const names = () => page.locator('.sv-results .sv-name').allTextContents();
  const want = (list, msg) => page.waitForFunction((l) => JSON.stringify([...document.querySelectorAll('.sv-results .sv-name')].map((e) => e.textContent)) === JSON.stringify(l), list, { timeout: 5000 }).catch(async () => assert.deepEqual(await names(), list, msg));
  await want(['budget beach house.pdf', 'beach_day.png', 'beach-sunset.mp4'], 'newest first, separators as spaces');
  assert.match(await page.locator('.sv-results .sv-item', { hasText: 'beach_day.png' }).textContent(), /👤 @amy.*📁 Trips/);
  await page.getByRole('button', { name: '🎞️ Videos' }).click(); await want(['beach-sunset.mp4']);
  await page.getByRole('button', { name: '📄 Documents' }).click(); await want(['budget beach house.pdf']);
  await page.getByRole('button', { name: 'All', exact: true }).click();
  await page.getByLabel('Person', { exact: true }).selectOption('amy'); await want(['beach_day.png']);
  await page.getByLabel('Person', { exact: true }).selectOption(''); await page.getByLabel('Date', { exact: true }).selectOption('older'); await want(['beach-sunset.mp4']);
  await page.getByLabel('Date', { exact: true }).selectOption('week'); await page.getByLabel('Search Saved Files').fill('trips beach'); await want(['beach_day.png'], 'by folder name too');
  // Folder: to where it is.
  await page.getByRole('button', { name: 'Go to the folder of beach_day.png' }).click();
  await page.waitForSelector('.sv-crumbs strong:has-text("Trips")');
  // Offline: still found (opening needs the connection).
  await page.reload(); await page.waitForSelector('.sv-item'); await context.setOffline(true);
  await page.getByRole('button', { name: 'Refresh' }).click(); // (the folder can't be loaded now)
  await page.getByRole('button', { name: '🔎 Search' }).click();
  await page.getByLabel('Search Saved Files').fill('budget');
  await page.locator('.sv-results .sv-name', { hasText: 'budget beach house.pdf' }).waitFor();
  await context.setOffline(false);
  assert.deepEqual(errors, []);
  await context.close();
});

test('home-screen shortcuts into Saved Files: 🔎 Search, and the scanner over the main folder', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const script = await fakeScript(context);
  const fx = async (n) => (await readFile(join(import.meta.dirname, '../fixtures', n))).toString('base64');
  script.files.push({ id: 'p1', name: 'icon_tags.png', type: 'image/png', size: 10, updated: NOW, data: await fx('icon_tags.png'), from: 'Files', parent: '' });
  await context.addInitScript(() => localStorage.setItem('cc.savedFiles', JSON.stringify({ url: 'https://script.google.com/macros/s/TEST/exec', key: 'k3y' })));
  const { page, errors } = await open(context, '#/saved/search');
  await page.getByRole('heading', { name: '🔎 Search' }).waitFor();
  assert.equal(await page.evaluate(() => location.hash), '#/saved');
  await page.goto(`${origin}${BASE}#/saved/scan`); await page.reload();
  await page.getByRole('dialog', { name: 'Scan for characters' }).getByText('icon_tags.png').waitFor();
  assert.deepEqual(errors, []);
  await context.close();
});

test('Splitting a video: equal-length clips that each play on their own (MP4), each under the limit, the whole length kept', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const { page, errors } = await open(context, '');
  const r = await page.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 320; c.height = 240; const x = c.getContext('2d');
    const rec = new MediaRecorder(c.captureStream(30), { mimeType: 'video/webm;codecs=vp8', videoBitsPerSecond: 2_000_000 }); const parts = []; rec.ondataavailable = (e) => parts.push(e.data);
    let t = 0; const iv = setInterval(() => { for (let i = 0; i < 40; i++) { x.fillStyle = `hsl(${(t * 7 + i * 37) % 360} 80% 50%)`; x.fillRect(Math.random() * 300, Math.random() * 220, 40, 40); } t++; }, 33);
    rec.start(); await new Promise((ok) => setTimeout(ok, 3000)); rec.stop(); await new Promise((ok) => { rec.onstop = ok; }); clearInterval(iv);
    const file = new File(parts, 'drive.webm', { type: 'video/webm' });
    const { splitFile } = await import('./lib/split-file.js'); const { openVideo } = await import('./tools/video/video-ops.js');
    const max = Math.ceil(file.size / 2.5);
    const sp = await splitFile(file, { max });
    const durs = []; for (const p of sp.parts) { const o = await openVideo(p.blob); durs.push(o.info.duration); }
    return { size: file.size, max, playable: sp.playable, names: sp.parts.map((p) => p.name), sizes: sp.parts.map((p) => p.blob.size), types: sp.parts.map((p) => p.blob.type), durs, total: (await openVideo(file)).info.duration };
  });
  assert.equal(r.playable, true, 'cut by time, not bytes'); assert.ok(r.names.length >= 3, `${r.names.length} clips`);
  assert.match(r.names[0], /^drive \(part 1 of \d\)\.mp4$/); assert.ok(r.sizes.every((n) => n <= r.max), JSON.stringify(r));
  assert.ok(r.types.every((t) => t === 'video/mp4'));
  const sum = r.durs.reduce((a, b) => a + b, 0); assert.ok(Math.abs(sum - r.total) < 0.5, `clips ${sum.toFixed(2)} s of ${r.total.toFixed(2)} s`);
  assert.ok(Math.max(...r.durs) - Math.min(...r.durs) < 0.6, `about equal: ${r.durs.map((d) => d.toFixed(2))}`);
  assert.deepEqual(errors, []); await context.close();
});
