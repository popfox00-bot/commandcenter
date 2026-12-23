// Files on a computer: every tool in two columns (the work on the left, its tools beside it), line icons, nothing
// running off the side; and the photo the Cutout traces fills its side.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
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

/** A photo (a 600 × 400 gradient) and a short video file, made in the page. */
async function samples(page) {
  return page.evaluate(async () => {
    const c = new OffscreenCanvas(600, 400); const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 600, 400); g.addColorStop(0, '#c33'); g.addColorStop(1, '#33c'); x.fillStyle = g; x.fillRect(0, 0, 600, 400);
    return Array.from(new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer()));
  });
}

test('on a computer (1280 × 800): Collage, Cutout, Convert and Scan in two columns, with line icons, the page not wider than the window', async () => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
  await page.goto(`${origin}${BASE}#/files/collage`); await page.waitForSelector('.cl-canvas');
  const png = { name: 'grad.png', mimeType: 'image/png', buffer: Buffer.from(await samples(page)) };
  const twoCols = (sel) => page.evaluate((s) => { const n = [...document.querySelectorAll(s)].find((e) => e.offsetParent); if (!n) return 'missing'; const [a, b] = n.children; const ra = a.getBoundingClientRect(); const rb = b.getBoundingClientRect(); return rb.left >= ra.right - 1 && Math.abs(rb.top - ra.top) < 40 && document.scrollingElement.scrollWidth <= innerWidth; }, sel);
  // Collage: the canvas left, its tools beside it, the page not scrolling; icons, no ↶ ↷ ✕.
  await page.waitForSelector('.ed-layout.wide');
  assert.equal(await twoCols('.ed-layout.wide'), true, 'Collage');
  assert.deepEqual(await page.evaluate(() => [document.scrollingElement.scrollHeight <= innerHeight + 1, /[↶↷✕]/.test(document.querySelector('.ed-layout .ed-top').textContent), document.querySelectorAll('.ed-layout .ed-top svg').length >= 3]), [true, false, true]);
  // Cutout: a photo opened: two columns, tracing tools beside it with icons (no emoji).
  await page.goto(`${origin}${BASE}#/files/cutout`); await page.setInputFiles('#co-file', png);
  await page.waitForSelector('.co-canvas'); await page.waitForSelector('.ed-layout.wide');
  assert.equal(await twoCols('.ed-layout.wide'), true, 'Cutout');
  assert.equal(await page.evaluate(() => [...document.querySelectorAll('.co-modes .seg')].every((s) => s.querySelector('svg') && !/[✏➕🩹🪄🖌🗑]/u.test(s.textContent))), true, 'Cutout tools: icons');
  // Convert: the files left, the format and options beside them.
  await page.goto(`${origin}${BASE}#/files/convert`); await page.setInputFiles('#cv-files', [png, { ...png, name: 'b.png' }]);
  await page.waitForFunction(() => document.querySelectorAll('.file-list li').length === 2);
  assert.equal(await twoCols('.fx-split'), true, 'Convert');
  // Scan: the pages left, making the PDF beside them; the corners dialog keeps its buttons inside.
  await page.goto(`${origin}${BASE}#/files/scan`); await page.setInputFiles('#sc-files', png);
  await page.waitForSelector('dialog[open] .sheet');
  assert.equal(await page.evaluate(() => { const d = document.querySelector('dialog[open] .sheet'); const r = d.getBoundingClientRect(); return [...d.querySelectorAll('button')].every((b) => b.getBoundingClientRect().right <= r.right + 1); }), true, 'the corners dialog\'s buttons inside it');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => document.querySelectorAll('.scan-page').length === 1);
  assert.equal(await twoCols('.fx-split'), true, 'Scan');
  assert.equal(await page.evaluate(() => [...document.querySelectorAll('.scan-page .btn')].filter((b) => /^[⟳↑↓✕]$/.test(b.textContent.trim())).length), 0, 'page buttons: icons');
  assert.deepEqual(errors, []);
  await context.close();
});

test('on a phone (390 × 844): the same tools stay one column', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto(`${origin}${BASE}#/files/convert`); await page.waitForSelector('.fx-split', { state: 'attached' });
  assert.equal(await page.evaluate(() => getComputedStyle([...document.querySelectorAll('.fx-split')].find((e) => e.offsetParent)).display), 'block');
  await page.goto(`${origin}${BASE}#/files/collage`); await page.waitForSelector('.ed-layout');
  assert.equal(await page.evaluate(() => document.querySelector('.ed-layout').classList.contains('wide')), false);
  await context.close();
});
