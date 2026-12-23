// 📚 Wiki (the Offline Library) in the browser: Wikipedia read live (stood in for), an article kept and read offline, the drive opened over Wi-Fi, the setup steps and the Drive Kit downloaded.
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

import { readZip } from '../../web/lib/zip.js';

const WIKI = 'https://en.wikipedia.org/w/rest.php/v1';
const json = (body) => ({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });

test('📚 Wiki: search Wikipedia as you type, read an article (cleaned: nothing runs), keep it, read it offline; full-text results', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await context.route(`${WIKI}/search/title**`, (r) => r.fulfill(json({ pages: [{ key: 'Water_purification', title: 'Water purification', description: 'Making water safe to drink' }] })));
  await context.route(`${WIKI}/search/page**`, (r) => r.fulfill(json({ pages: [{ key: 'Boiling', title: 'Boiling', description: 'Phase change', excerpt: 'Rolling <span class="searchmatch">boil</span> for one minute' }] })));
  await context.route(`${WIKI}/page/Water_purification/html`, (r) => r.fulfill({ contentType: 'text/html', headers: { 'access-control-allow-origin': '*' }, body: '<html><head><title>Water purification</title></head><body><p>Boil water for a minute. <a href="./Boiling">Boiling</a></p><p onclick="window.__x=1">x</p><script>window.__x=2</script><span class="mw-editsection">edit</span></body></html>' }));
  await context.route(`${WIKI}/page/Boiling/html`, (r) => r.fulfill({ contentType: 'text/html', headers: { 'access-control-allow-origin': '*' }, body: '<html><head><title>Boiling</title></head><body><p>Water boils at 100 °C at sea level.</p></body></html>' }));
  const page = await context.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  const csp = []; page.on('console', (m) => { if (m.type() === 'error' && /Content Security Policy/.test(m.text())) csp.push(m.text()); });
  await page.goto(`${origin}${BASE}#/offwiki`); await page.waitForSelector('.ow-search');
  await page.fill('.ow-search', 'water');
  await page.getByRole('option', { name: /Water purification/ }).click();
  await page.waitForSelector('.ow-title >> text=Water purification');
  assert.match(await page.textContent('.ow-article'), /Boil water for a minute/);
  assert.equal(await page.evaluate(() => window.__x ?? 0), 0, 'nothing in the article ran');
  assert.ok(!(await page.innerHTML('.ow-article')).includes('edit'), 'Wikipedia\'s edit links left out');
  // A link inside it opens that article; ‹ Back returns.
  await page.click('.ow-article a[href="#wiki:Boiling"]'); await page.waitForSelector('.ow-title >> text=Boiling');
  await page.getByRole('button', { name: '‹ Back' }).click(); await page.waitForSelector('.ow-title >> text=Water purification');
  // ☆ Keep offline; then with no internet it's still there.
  await page.getByRole('button', { name: '☆ Keep offline' }).click(); await page.getByRole('button', { name: '★ Kept' }).waitFor();
  await page.getByRole('button', { name: '‹ Back' }).click(); await page.waitForSelector('.ow-search');
  await context.setOffline(true);
  await page.evaluate(() => window.dispatchEvent(new Event('offline')));
  await page.getByText(/No internet: your kept articles/).waitFor();
  await page.locator('.ow-kept .ow-row', { hasText: 'Water purification' }).click();
  await page.waitForSelector('.ow-title >> text=Water purification'); await page.getByText(/Kept on this phone/).waitFor();
  await context.setOffline(false); await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await page.getByRole('button', { name: '‹ Back' }).click(); await page.waitForSelector('.ow-search');
  // Full text: Enter.
  await page.fill('.ow-search', 'boil'); await page.press('.ow-search', 'Enter');
  await page.waitForSelector('.ow-results mark'); assert.equal(await page.textContent('.ow-results mark'), 'boil');
  assert.deepEqual(errors, []); assert.deepEqual(csp, [], 'nothing blocked by the CSP');
  await context.close();
});

test('📚 Wiki: the drive opened by its Wi-Fi address (kept); setup steps with what fits the drive; the Drive Kit (runnable scripts, the chosen libraries); the small guides table', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
  const page = await context.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await context.route('http://192.168.1.20:8400/**', (r) => r.fulfill({ contentType: 'text/html', body: '<title>Kiwix</title>Library' }));
  await page.goto(`${origin}${BASE}#/offwiki`); await page.waitForSelector('.ow-search');
  await page.getByRole('tab', { name: '💾 My drive' }).click();
  await page.getByLabel('The drive\'s address').fill('192.168.1.20');
  const popup = page.waitForEvent('popup'); await page.getByRole('button', { name: 'Open', exact: true }).click();
  assert.equal((await popup).url(), 'http://192.168.1.20:8400/', 'http and the drive\'s port added');
  assert.ok(await page.locator('.chip', { hasText: '192.168.1.20:8400' }).count(), 'kept for next time');
  // Set up: the picks fit 512 GB (and 256); all of Project Gutenberg too doesn't fit 256 GB.
  await page.getByRole('tab', { name: '🧰 Set up' }).click();
  assert.match(await page.textContent('.ow-fit'), /chosen of about 476 GB usable · \d+ GB to spare/);
  await page.getByRole('button', { name: '256', exact: true }).click();
  await page.getByLabel('Project Gutenberg (all books)').check();
  assert.match(await page.textContent('.ow-fit'), /too much for this drive/);
  await page.getByLabel('Project Gutenberg (all books)').uncheck();
  await page.getByLabel('Wikipedia: everything, with pictures').uncheck(); await page.getByLabel('Wikipedia: intros only').check();
  assert.match(await page.textContent('.ow-fit'), /to spare/);
  // The kit: a zip with the START files runnable and the libraries chosen.
  const dl = page.waitForEvent('download'); await page.getByRole('button', { name: /⬇ Drive Kit/ }).click();
  const d = await dl; assert.equal(d.suggestedFilename(), 'Offline Library kit.zip');
  const entries = await readZip(new Uint8Array(await (await import('node:fs/promises')).readFile(await d.path())));
  const names = entries.map((e) => e.name);
  assert.ok(names.includes('Offline Library/START-Mac.command') && names.includes('Offline Library/tools/prepare.ps1'));
  const list = new TextDecoder().decode(entries.find((e) => e.name.endsWith('libraries.txt')).bytes);
  assert.match(list, /wikipedia_en_all_mini_2026-09\.zim/); assert.ok(!/wikipedia_en_all_maxi/.test(list));
  assert.ok(await page.locator('.ow-step.done', { hasText: '3. Download the Drive Kit' }).count(), 'the step ticked');
  // Small guides: sizes and whether each fits the repo.
  await page.getByRole('tab', { name: '🩺 Small guides' }).click();
  const rows = await page.$$eval('.ow-table tbody tr', (trs) => trs.map((t) => t.textContent));
  assert.match(rows[0], /NHS Medicines.*15 MB.*✅/); assert.ok(rows.some((r) => /iFixit.*4\.3 GB.*❌/.test(r)));
  assert.deepEqual(errors, []);
  await context.close();
});
