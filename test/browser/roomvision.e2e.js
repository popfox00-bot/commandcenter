// 🛋️ RoomVision in the browser: a floorplan added, its scale set from a wall, furniture added from the catalog at its
// real size, dragged (edges lining up), turned, resized, in each other's way (red), a second layout, measured, kept, and
// saved as a picture.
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

test('🛋️ RoomVision: a floorplan, its scale from a 30\' wall, a queen bed at its real size, dragged, turned, resized; a clash shown; a second layout; measured; kept; saved as a picture', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  const csp = []; page.on('console', (m) => { if (m.type() === 'error' && /Content Security Policy/.test(m.text())) csp.push(m.text()); });
  await page.goto(`${origin}${BASE}#/roomvision`); await page.waitForSelector('.rv-hero');
  // A 640×480 plan: walls drawn 20 px to the foot (a 30' wall is 600 px).
  const png = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 640; c.height = 480; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 640, 480); g.strokeStyle = '#000'; g.lineWidth = 6; g.strokeRect(20, 20, 600, 440); return c.toDataURL('image/png').split(',')[1]; });
  await page.setInputFiles('#rv-file', { name: 'My apartment.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await page.waitForSelector('.rv-svg');
  assert.match(await page.textContent('.rv-ask'), /First, set the scale/);
  assert.ok(await page.getByRole('button', { name: '＋ Add' }).isDisabled(), 'no furniture before the scale');
  const toScreen = (x, y) => page.evaluate(([x, y]) => { const s = document.querySelector('.rv-svg'); const pt = new DOMPoint(x, y).matrixTransform(s.getScreenCTM()); return [pt.x, pt.y]; }, [x, y]);
  const line = async (a, b) => { const [ax, ay] = await toScreen(...a); const [bx, by] = await toScreen(...b); await page.mouse.move(ax, ay); await page.mouse.down(); await page.mouse.move(bx, by, { steps: 5 }); await page.mouse.up(); };
  await line([20, 20], [620, 20]);
  await page.getByLabel('How long is that line?').fill("30'"); await page.getByRole('button', { name: 'Set scale' }).click();
  // A queen bed: 60" × 80" is 100 × 133 px on this plan.
  await page.getByRole('button', { name: '＋ Add' }).click();
  await page.getByRole('tab', { name: /Bedroom/ }).click();
  await page.getByRole('button', { name: /^Add Queen bed, 5' × 6' 8"/ }).click();
  const box = () => page.evaluate(() => { const g = document.querySelector('.rv-item.rv-sel .rv-body'); const b = g.getBBox(); return { w: Math.round(b.width), h: Math.round(b.height) }; });
  assert.deepEqual(await box(), { w: 100, h: 133 });
  // Turned 90°, then made a king (76" wide) by typing its width.
  await page.getByRole('button', { name: 'Turn right 90°' }).click();
  assert.match(await page.$eval('.rv-item.rv-sel', (g) => g.getAttribute('transform')), /rotate\(90\)/);
  await page.getByLabel('Width of Queen bed').fill('76"'); await page.getByLabel('Width of Queen bed').press('Enter');
  assert.equal(await page.getByLabel('Width of Queen bed').inputValue(), '6\' 4"');
  // A sofa, then dragged onto the bed: both turn red, and it says so.
  await page.getByRole('button', { name: '＋ Add' }).click(); await page.getByRole('tab', { name: /Living/ }).click();
  await page.getByRole('button', { name: /^Add Sofa,/ }).click();
  const ids = await page.$$eval('.rv-item', (g) => g.map((x) => x.dataset.id));
  assert.equal(ids.length, 2);
  const bedAt = await page.evaluate((id) => { const r = document.querySelector(`.rv-item[data-id="${id}"]`).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, ids[0]);
  const sofaAt = await page.evaluate((id) => { const r = document.querySelector(`.rv-item[data-id="${id}"]`).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, ids[1]);
  assert.notDeepEqual(sofaAt, bedAt, 'the new sofa wasn\'t put on the bed');
  await page.mouse.move(...sofaAt); await page.mouse.down(); await page.mouse.move(...bedAt, { steps: 8 }); await page.mouse.up();
  assert.equal(await page.locator('.rv-item.rv-clash').count(), 2);
  assert.match(await page.textContent('.rv-piece'), /In the way of another piece/);
  // ＋ Layout: a copy, changed without changing the first.
  await page.getByRole('button', { name: '＋ Layout' }).click();
  { const r = await page.locator('.rv-item').first().boundingBox(); await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2); }
  await page.getByRole('button', { name: /^Remove/ }).click();
  assert.equal(await page.locator('.rv-item').count(), 1);
  await page.getByRole('tab', { name: 'Layout 1' }).click();
  assert.equal(await page.locator('.rv-item').count(), 2, 'Layout 1 as it was');
  // 📐 Measure: a line 15' long.
  await page.getByRole('button', { name: 'Measure' }).click();
  await line([20, 240], [320, 240]);
  assert.match(await page.textContent('.rv-status'), /📐 15'/);
  // Kept: after a reload, the plan and both layouts.
  await page.waitForTimeout(500);
  await page.reload(); await page.waitForSelector('.rv-plan');
  assert.match(await page.textContent('.rv-plan'), /My apartment[\s\S]*2 layouts · 3 pieces/);
  await page.locator('.rv-plan-open').click(); await page.waitForSelector('.rv-item');
  // 💾 A picture of it (a download here).
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save a picture' }).click();
  assert.equal((await dl).suggestedFilename(), 'My apartment - Layout 1.png');
  assert.deepEqual(errors, []); assert.deepEqual(csp, [], 'nothing blocked by the app\'s CSP');
  await context.close();
});
