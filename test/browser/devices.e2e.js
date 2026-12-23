// Every screen it might be on, fitted automatically: each app opened on a small phone, a phone held sideways, an iPad
// and a 4K screen: nothing runs off the side; sideways, the top bar and dock stay slim; a big screen is scaled up
// (lib/screen-fit.js), its Desk fitting the screen.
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



const src = readFileSync(join(WEB, 'apps/index.js'), 'utf8');
const APPS = [...src.matchAll(/id: '([^']+)'.*?href: '([^']+)'/g)].map((m) => ({ id: m[1], href: m[2] })).filter((a) => a.href.startsWith('#'));

/** Open home and every app on a screen of this size; what runs off the side (not clipped by a box that scrolls). */
async function sweep({ width, height, touch }) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1 });
  const page = await context.newPage(); const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort()); // (offline: no outside services)
  await page.goto(`${origin}${BASE}#/`); await page.waitForSelector('#view-home', { state: 'attached' }); await page.waitForTimeout(800);
  const bad = []; const chrome = [];
  for (const a of [{ id: 'home', href: '#/' }, ...APPS]) {
    await page.evaluate((h) => { location.hash = h; }, a.href); await page.waitForTimeout(350);
    const r = await page.evaluate(() => {
      const W = innerWidth; const off = [];
      if (document.scrollingElement.scrollWidth > document.documentElement.clientWidth + 1) off.push('the page scrolls sideways');
      for (const e of document.querySelectorAll('#app-host *, #view-home *')) {
        if (off.length > 2) break;
        const b = e.getBoundingClientRect(); if (!b.width || b.right <= W + 2 || e.closest('dialog:not([open]), [hidden]')) continue;
        let clipped = false; for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) { if (getComputedStyle(p).overflowX !== 'visible' || p.tagName.toLowerCase() === 'svg') { if (p.getBoundingClientRect().right <= W + 2) { clipped = true; break; } } }
        if (!clipped) off.push(`${e.tagName.toLowerCase()}.${String(e.className).split(' ')[0]} to ${Math.round(b.right)}`);
      }
      const top = document.querySelector('.topbar').getBoundingClientRect().height; const d = document.getElementById('dock');
      const db = d?.getBoundingClientRect(); const dock = db && db.height ? Math.max(0, innerHeight - db.top) : 0; // (none where an app hides it)
      return { off, chrome: Math.round(((top + dock) / innerHeight) * 100) };
    });
    if (r.off.length) bad.push(`${a.id}: ${r.off.join(', ')}`);
    chrome.push(r.chrome);
  }
  const html = await page.evaluate(() => ({ ...document.documentElement.dataset, short: document.documentElement.hasAttribute('data-short'), zoom: document.documentElement.style.zoom }));
  await context.close();
  return { bad, chrome: Math.max(...chrome), html, errors };
}

test('a small phone upright (375 × 667): every app fits across', async () => {
  const r = await sweep({ width: 375, height: 667, touch: true });
  assert.deepEqual(r.bad, []); assert.deepEqual(r.errors, []);
  assert.equal(r.html.device, 'phone'); assert.equal(r.html.orient, 'portrait');
});

test('a phone held sideways (844 × 390): every app fits across, and the top bar and dock keep to a quarter of the height', async () => {
  const r = await sweep({ width: 844, height: 390, touch: true });
  assert.deepEqual(r.bad, []); assert.deepEqual(r.errors, []);
  assert.deepEqual([r.html.device, r.html.orient, r.html.short], ['phone', 'landscape', true]);
  assert.ok(r.chrome <= 26, `top bar + dock: ${r.chrome}% of the height`);
});

test('an iPad upright (820 × 1180): every app fits across', async () => {
  const r = await sweep({ width: 820, height: 1180, touch: true });
  assert.deepEqual(r.bad, []); assert.deepEqual(r.errors, []);
  assert.equal(r.html.device, 'tablet');
});

test('a 4K screen (3840 × 2160): scaled up 2×, every app fits across, the Desk fits the screen', async () => {
  const r = await sweep({ width: 3840, height: 2160, touch: false });
  assert.deepEqual(r.bad, []); assert.deepEqual(r.errors, []);
  assert.deepEqual([r.html.device, r.html.zoom], ['desktop', '2']);
  const context = await browser.newContext({ viewport: { width: 3840, height: 2160 } }); const page = await context.newPage();
  await page.goto(`${origin}${BASE}#/`); await page.waitForSelector('.desk-monitors', { state: 'attached' }); await page.waitForTimeout(800);
  const fit = await page.evaluate(() => { const m = document.querySelector('.desk-monitors').getBoundingClientRect(); const t = document.querySelector('.topbar').getBoundingClientRect(); return { monitorsBottom: m.bottom <= innerHeight, monitorsWide: m.width > innerWidth * 0.6, topbar: t.height > 70 }; });
  assert.deepEqual(fit, { monitorsBottom: true, monitorsWide: true, topbar: true });
  await context.close();
});
