// Browser tests for "write on PDF": annotate in the app, save, and read the result back.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdtemp, writeFile } from 'node:fs/promises';
import { join, resolve, extname } from 'node:path';
import { tmpdir } from 'node:os';
import { chromium } from 'playwright';
import * as lib from 'pdf-lib';

const WEB = resolve(import.meta.dirname, '../../web');
const BASE = '/commandcenter/web/';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.wasm': 'application/wasm' };
let server; let browser; let origin; let pdfPath;

before(async () => {
  server = createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const rel = path.startsWith(BASE) ? path.slice(BASE.length) || 'index.html' : null;
    try { res.writeHead(200, { 'content-type': TYPES[extname(rel)] ?? 'application/octet-stream' }).end(await readFile(join(WEB, rel))); } catch { res.writeHead(404).end(); }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  origin = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined });
  const doc = await lib.PDFDocument.create();
  const font = await doc.embedFont(lib.StandardFonts.Helvetica);
  for (let i = 0; i < 2; i++) doc.addPage([612, 792]).drawText(`Form page ${i + 1}  Name: ________`, { x: 72, y: 700, size: 14, font });
  pdfPath = join(await mkdtemp(join(tmpdir(), 'cc-pdfw-')), 'form.pdf');
  await writeFile(pdfPath, await doc.save());
});
after(async () => { await browser?.close(); server?.close(); });

async function textOf(bytes) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const fonts = resolve(import.meta.dirname, '../../node_modules/pdfjs-dist/standard_fonts') + '/';
  const task = pdfjs.getDocument({ data: new Uint8Array(bytes), isEvalSupported: false, standardFontDataUrl: fonts });
  const doc = await task.promise;
  const out = [];
  for (let n = 1; n <= doc.numPages; n++) out.push(...(await (await doc.getPage(n)).getTextContent()).items.map((i) => i.str));
  const pages = doc.numPages;
  await task.destroy();
  return { text: out.join('|'), pages };
}

async function openPdfTab(context) {
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`${origin}${BASE}#/files/pdf`);
  await page.setInputFiles('#pw-file', pdfPath);
  await page.waitForFunction(() => document.querySelectorAll('.pw-page').length === 2 && document.querySelector('.pw-base').width > 0);
  return { page, errors };
}

async function pageBox(page, n) {
  // Center the page: the sticky toolbar covers the top of the screen.
  return page.$eval(`.pw-page[data-page="${n}"] .pw-overlay`, (o) => {
    o.scrollIntoView({ block: 'center' });
    // (Then just below whatever stays stuck at the top, as someone would scroll it.)
    const stuck = Math.max(0, ...[...document.querySelectorAll('#app-host *')].filter((e) => getComputedStyle(e).position === 'sticky').map((e) => e.getBoundingClientRect().bottom));
    const top = o.getBoundingClientRect().top;
    if (top < stuck + 8) window.scrollBy(0, top - stuck - 8);
    const r = o.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height };
  });
}

test('type, sign and check on a PDF, then save a real PDF with the original text intact', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const { page, errors } = await openPdfTab(context);
  let b = await pageBox(page, 0);

  await page.getByRole('button', { name: 'Text', exact: true }).click();
  await page.mouse.click(b.x + b.w * 0.45, b.y + b.h * 0.11);
  await page.fill('.ed-textarea', 'Pat Example');
  await page.getByRole('button', { name: 'Add', exact: true }).click();

  await page.getByRole('button', { name: 'Draw', exact: true }).click();
  b = await pageBox(page, 0);
  await page.mouse.move(b.x + b.w * 0.2, b.y + b.h * 0.5);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(b.x + b.w * (0.2 + i * 0.04), b.y + b.h * (0.5 + (i % 2 ? 0.02 : -0.02)));
  await page.mouse.up();

  await page.getByRole('button', { name: 'Check', exact: true }).click();
  const b2 = await pageBox(page, 1);
  await page.mouse.click(b2.x + b2.w * 0.1, b2.y + b2.h * 0.3);

  // Edit the text by tapping it with the Text tool.
  await page.getByRole('button', { name: 'Text', exact: true }).click();
  b = await pageBox(page, 0);
  await page.mouse.click(b.x + b.w * 0.47, b.y + b.h * 0.115);
  await page.waitForSelector('.ed-dialog');
  await page.fill('.ed-textarea', 'Pat Q. Example');
  await page.getByRole('button', { name: 'Save', exact: true }).click();

  // The overlay shows ink where we signed.
  const inked = await page.$eval('.pw-page[data-page="0"] .pw-overlay', (o) => {
    const d = o.getContext('2d').getImageData(Math.floor(o.width * 0.3), Math.floor(o.height * 0.47), Math.floor(o.width * 0.1), Math.floor(o.height * 0.06)).data;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 0) return true;
    return false;
  });
  assert.ok(inked, 'signature drawn');

  await page.getByRole('button', { name: 'Done' }).click();
  await page.waitForFunction(() => /form-signed\.pdf/.test(document.querySelector('.ed-dialog .muted')?.textContent ?? ''));
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  const file = await dl;
  assert.equal(file.suggestedFilename(), 'form-signed.pdf');
  const { text, pages } = await textOf(await readFile(await file.path()));
  assert.equal(pages, 2);
  assert.match(text, /Form page 1/, 'original text kept as text');
  assert.match(text, /Pat Q\. Example/, 'typed text is real text');
  assert.doesNotMatch(text, /Pat Example/, 'edited, not duplicated');
  assert.deepEqual(errors, []);
  await context.close();
});

test('PDF work survives closing the app; eraser and undo work', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const { page } = await openPdfTab(context);
  await page.getByRole('button', { name: /Cross/ }).click();
  let b = await pageBox(page, 0); // measure after each tool tap (it may scroll)
  await page.mouse.click(b.x + b.w * 0.5, b.y + b.h * 0.6);
  await page.getByRole('button', { name: /Eraser/ }).click();
  b = await pageBox(page, 0);
  await page.mouse.click(b.x + b.w * 0.5, b.y + b.h * 0.6);
  await page.getByRole('button', { name: 'Undo' }).click(); // cross is back
  await page.waitForTimeout(600);
  await page.reload();
  await page.waitForSelector('text=Continue with form.pdf?');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.waitForFunction(() => document.querySelector('.pw-base')?.width > 0);
  const saved = await page.evaluate(async () => (await new Promise((r) => { const q = indexedDB.open('command-center'); q.onsuccess = () => { const g = q.result.transaction('kv').objectStore('kv').get('pdfwrite.session'); g.onsuccess = () => r(g.result); }; })).items);
  assert.equal(saved.length, 1);
  assert.equal(saved[0].type, 'cross');
  await context.close();
});

test('a PDF made in Convert can be sent to the PDF tab', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.goto(`${origin}${BASE}#/files/convert`);
  await page.setInputFiles('#cv-files', [resolve(import.meta.dirname, '../fixtures/web/tiny.jpg')]);
  await page.getByRole('radio', { name: 'PDF', exact: true }).click();
  await page.getByRole('button', { name: /^Convert/ }).click();
  await page.getByRole('button', { name: 'Write on it' }).click();
  await page.waitForFunction(() => location.hash === '#/files/pdf' && document.querySelectorAll('.pw-page').length === 1);
  await context.close();
});

test('signature: draw once, stamp twice, drag, and it is remembered', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const { page, errors } = await openPdfTab(context);
  await page.getByRole('button', { name: 'Signature', exact: true }).click();
  await page.getByRole('button', { name: 'Draw signature' }).click();
  const pad = await page.$eval('.sig-pad', (c) => { const r = c.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
  await page.mouse.move(pad.x + 30, pad.y + 120);
  await page.mouse.down();
  for (let i = 1; i < 20; i++) await page.mouse.move(pad.x + 30 + i * 12, pad.y + 120 - Math.sin(i / 2) * 40);
  await page.mouse.up();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.waitForSelector('.ed-dialog', { state: 'detached' });

  let b = await pageBox(page, 0);
  await page.mouse.click(b.x + b.w * 0.5, b.y + b.h * 0.7);
  b = await pageBox(page, 1);
  await page.mouse.click(b.x + b.w * 0.5, b.y + b.h * 0.7);
  assert.equal(await page.$$eval('.ed-dialog', (d) => d.length), 0, 'no pad the second time');

  // Drag the first signature down a bit.
  b = await pageBox(page, 0);
  await page.waitForTimeout(500); // autosave
  const items = async () => page.evaluate(async () => (await new Promise((r) => { const q = indexedDB.open('command-center'); q.onsuccess = () => { const g = q.result.transaction('kv').objectStore('kv').get('pdfwrite.session'); g.onsuccess = () => r(g.result); }; })).items);
  const before = await items();
  assert.equal(before.length, 2);
  assert.equal(before[0].type, 'sign');
  const [u0, v0] = before[0].strokes[0][0];
  await page.mouse.move(b.x + b.w * u0, b.y + b.h * v0);
  await page.mouse.down();
  await page.mouse.move(b.x + b.w * u0, b.y + b.h * (v0 + 0.1), { steps: 5 });
  await page.mouse.up();
  await page.waitForTimeout(600);
  const after = await items();
  assert.ok(Math.abs(after[0].strokes[0][0][1] - (v0 + 0.1)) < 0.02, 'moved down');

  // Remembered across sessions.
  assert.ok(await page.evaluate(() => !!JSON.parse(localStorage.getItem('cc.pdf.signatures')).signature));
  await page.getByRole('button', { name: 'Done' }).click();
  await page.waitForFunction(() => /form-signed\.pdf/.test(document.querySelector('.ed-dialog .muted')?.textContent ?? ''));
  assert.deepEqual(errors, []);
  await context.close();
});

test('zoom: buttons and a two-finger pinch enlarge pages and re-render them sharp', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const { page, errors } = await openPdfTab(context);
  const widths = () => page.$eval('.pw-page[data-page="0"]', (n) => ({ css: n.clientWidth, px: n.querySelector('.pw-base').width }));
  const w1 = await widths();
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await page.waitForFunction((w) => document.querySelector('.pw-base').width > w * 1.4, w1.px);
  const w2 = await widths();
  assert.ok(w2.css > w1.css * 1.4, `css ${w1.css} -> ${w2.css}`);
  assert.equal(await page.$eval('.pw-zoom .linkish', (b) => b.textContent), '150%');
  await page.getByRole('button', { name: 'Fit width' }).click();
  await page.waitForFunction((w) => document.querySelector('.pw-page').clientWidth === w, w1.css);

  // Pinch out with two fingers while a drawing tool is active: zooms, draws nothing.
  await page.getByRole('button', { name: 'Draw', exact: true }).click();
  const b = await pageBox(page, 0); // measure after the tap, which may scroll
  const cx = b.x + b.w / 2; const cy = 520; // middle of the screen, on the page
  const cdp = await context.newCDPSession(page);
  const touch = (type, d) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: cx - d, y: cy, id: 1 }, { x: cx + d, y: cy, id: 2 }] });
  await touch('touchStart', 40);
  for (let d = 50; d <= 120; d += 10) await touch('touchMove', d);
  await touch('touchEnd', 0);
  await page.waitForTimeout(500);
  const w3 = await widths();
  assert.ok(w3.css > w1.css * 2, `pinch zoomed ${w1.css} -> ${w3.css}`);
  const saved = await page.evaluate(async () => (await new Promise((r) => { const q = indexedDB.open('command-center'); q.onsuccess = () => { const g = q.result.transaction('kv').objectStore('kv').get('pdfwrite.session'); g.onsuccess = () => r(g.result); }; })).items);
  assert.equal(saved.length, 0, 'the pinch did not leave a stroke');
  await page.getByRole('button', { name: 'Text', exact: true }).click();
  await page.getByRole('button', { name: 'Fit width' }).click();
  const b2 = await pageBox(page, 0);
  const t = (type, d) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: b2.x + 150 - d, y: 520, id: 1 }, { x: b2.x + 150 + d, y: 520, id: 2 }] });
  await t('touchStart', 30); for (let d = 40; d <= 90; d += 10) await t('touchMove', d); await t('touchEnd', 0);
  await page.waitForTimeout(300);
  assert.equal(await page.$$eval('.ed-dialog', (d) => d.length), 0, 'pinching with the Text tool does not open the text box');
  assert.deepEqual(errors, []);
  await context.close();
});

test('➕ Add: a second PDF\'s pages combined at the end, and an image laid on a page, moved and saved into it', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const { page, errors } = await openPdfTab(context);
  // A second PDF of one page.
  const other = await lib.PDFDocument.create(); const font = await other.embedFont(lib.StandardFonts.Helvetica);
  other.addPage([612, 792]).drawText('Appendix page', { x: 72, y: 700, size: 14, font });
  const otherPath = join(await mkdtemp(join(tmpdir(), 'cc-pdfw2-')), 'appendix.pdf'); await writeFile(otherPath, await other.save());
  await page.getByRole('button', { name: 'Add a PDF or an image' }).click();
  await page.setInputFiles('#pw-add-pdf', otherPath);
  await page.waitForFunction(() => document.querySelectorAll('.pw-page').length === 3);
  await page.waitForSelector('text=Added 1 page from appendix.pdf.');
  // An image (a red square PNG) on the first page, dragged a little.
  const png = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 60; c.height = 60; const x = c.getContext('2d'); x.fillStyle = '#e00'; x.fillRect(0, 0, 60, 60); return c.toDataURL('image/png').split(',')[1]; });
  await page.getByRole('button', { name: 'Add a PDF or an image' }).click();
  await page.setInputFiles('#pw-add-img', { name: 'stamp.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  const cb = await pageBox(page, 0);
  await page.mouse.move(cb.x + cb.w * 0.5, cb.y + cb.h * 0.5); await page.mouse.down();
  await page.mouse.move(cb.x + cb.w * 0.6, cb.y + cb.h * 0.4, { steps: 5 }); await page.mouse.up();
  await page.getByRole('button', { name: 'Done' }).click();
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  const file = await dl;
  const out = await readFile(await file.path());
  const { text, pages } = await textOf(out);
  assert.equal(pages, 3, 'combined: 2 + 1 pages');
  assert.match(text, /Form page 1/); assert.match(text, /Appendix page/);
  const saved = await lib.PDFDocument.load(out);
  const xobj = saved.getPages()[0].node.Resources().lookup(lib.PDFName.of('XObject'));
  assert.ok(xobj && xobj.keys().length >= 1, 'the image is in the first page');
  assert.deepEqual(errors, []);
  await context.close();
});

test('↻ Rotate page: a page turned (shown sideways, its mark turned with it), undone and redone; saved with the page\'s rotation, the original text intact', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const { page, errors } = await openPdfTab(context);
  const ratio = (n) => page.$eval(`.pw-page[data-page="${n}"]`, (e) => { const r = e.getBoundingClientRect(); return Math.round((r.width / r.height) * 100) / 100; });
  assert.ok(await ratio(1) < 1, 'upright first');
  // A box on page 2, then the page turned: it lies sideways, the box with it.
  await page.getByRole('button', { name: 'Box', exact: true }).click();
  let b = await pageBox(page, 1);
  await page.mouse.move(b.x + b.w * 0.1, b.y + b.h * 0.1); await page.mouse.down(); await page.mouse.move(b.x + b.w * 0.3, b.y + b.h * 0.2, { steps: 4 }); await page.mouse.up();
  const box = () => page.evaluate(async () => { const { idb } = await import('./lib/idb.js'); await new Promise((r) => setTimeout(r, 500)); return (await idb.get('pdfwrite.session')).items; });
  const before = (await box()).find((i) => i.type === 'box');
  await page.getByRole('button', { name: 'Rotate page 2' }).click();
  await page.waitForFunction(() => { const r = document.querySelector('.pw-page[data-page="1"]').getBoundingClientRect(); return r.width > r.height; });
  assert.ok(await ratio(0) < 1, 'page 1 untouched');
  const after = await box();
  const turned = after.find((i) => i.type === 'box');
  assert.equal(after.find((i) => i.type === 'rotate')?.turn, 90);
  assert.ok(Math.abs(turned.u1 - (1 - before.v2)) < 1e-6 && Math.abs(turned.v1 - before.u1) < 1e-6, 'the box turned with its page');
  // Undo: upright again, the box back; redo: turned.
  await page.getByRole('button', { name: 'Undo' }).click();
  await page.waitForFunction(() => { const r = document.querySelector('.pw-page[data-page="1"]').getBoundingClientRect(); return r.width < r.height; });
  await page.getByRole('button', { name: 'Redo' }).click();
  await page.waitForFunction(() => { const r = document.querySelector('.pw-page[data-page="1"]').getBoundingClientRect(); return r.width > r.height; });
  // Saved: page 2 carries a 90° rotation; its text is still real text.
  await page.getByRole('button', { name: 'Done' }).click();
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  const out = await readFile(await (await dl).path());
  const saved = await lib.PDFDocument.load(out);
  assert.deepEqual(saved.getPages().map((p) => p.getRotation().angle), [0, 90]);
  assert.match((await textOf(out)).text, /Form page 2/);
  assert.deepEqual(errors, []);
  await context.close();
});

test('on a computer: the pages in their own column and every tool beside them (icons, no symbols); the page itself doesn\'t scroll', async () => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${origin}${BASE}#/files/pdf`);
  await page.setInputFiles('#pw-file', pdfPath);
  await page.waitForSelector('.pw-layout.wide .pw-side .pw-tools');
  const look = await page.evaluate(() => {
    const side = document.querySelector('.pw-side').getBoundingClientRect(); const main = document.querySelector('.pw-main').getBoundingClientRect();
    return { beside: side.left >= main.right - 1, toolsSeen: [...document.querySelectorAll('.pw-tools .chip')].every((c) => { const r = c.getBoundingClientRect(); return r.bottom <= innerHeight && r.width > 0; }), icons: document.querySelectorAll('.pw-tools .chip svg').length, symbols: /[✋✒✍▭▮⬜⌫]/.test(document.querySelector('.pw-tools').textContent), scrolls: getComputedStyle(document.querySelector('.pw-scroll')).overflowY };
  });
  assert.deepEqual(look, { beside: true, toolsSeen: true, icons: 11, symbols: false, scrolls: 'auto' });
  assert.deepEqual(errors, []);
  await context.close();
});

test('page tools: a page moved up, one taken out (undo brings it back), saved in that order; some pages extracted into a PDF of their own', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const { page, errors } = await openPdfTab(context);
  // (The form has 2 pages: one more added from another PDF, so there are three.)
  const other = await lib.PDFDocument.create(); const font = await other.embedFont(lib.StandardFonts.Helvetica);
  other.addPage([612, 792]).drawText('Appendix page', { x: 72, y: 700, size: 14, font });
  const otherPath = join(await mkdtemp(join(tmpdir(), 'cc-pdfw3-')), 'appendix.pdf'); await writeFile(otherPath, await other.save());
  await page.getByRole('button', { name: 'Add a PDF or an image' }).click();
  await page.setInputFiles('#pw-add-pdf', otherPath);
  await page.waitForFunction(() => document.querySelectorAll('.pw-page').length === 3);
  const shown = () => page.$$eval('.pw-page:not([hidden])', (n) => n.map((p) => `${p.dataset.page}:${p.querySelector('.pw-num').textContent}`));
  assert.deepEqual(await shown(), ['0:1', '1:2', '2:3']);
  // The appendix (shown 3rd) up one: 1, 3, 2.
  await page.getByRole('button', { name: 'Move page 3 up' }).click();
  assert.deepEqual(await shown(), ['0:1', '2:2', '1:3']);
  assert.equal(await page.getByRole('button', { name: 'Move page 1 up' }).isDisabled(), true, 'the first can\'t go up');
  // The first taken out; undo brings it back, redo takes it out again.
  await page.getByRole('button', { name: 'Remove page 1' }).click();
  assert.deepEqual(await shown(), ['2:1', '1:2']);
  assert.match(await page.locator('.pw-name').textContent(), /2 pages \(1 taken out\)/);
  await page.getByRole('button', { name: 'Undo' }).click(); assert.deepEqual(await shown(), ['0:1', '2:2', '1:3']);
  await page.getByRole('button', { name: 'Redo' }).click(); assert.deepEqual(await shown(), ['2:1', '1:2']);
  // Saved: the appendix, then form page 2.
  await page.getByRole('button', { name: 'Done' }).click();
  let dl = page.waitForEvent('download'); await page.getByRole('button', { name: 'Save', exact: true }).click();
  let out = await readFile(await (await dl).path()); let t = await textOf(out);
  assert.equal(t.pages, 2); assert.match(t.text, /Appendix page.*Form page 2/); assert.doesNotMatch(t.text, /Form page 1/);
  // Only page 2 (as shown): a PDF of its own.
  await page.getByRole('radio', { name: /Only these/ }).check();
  await page.getByRole('textbox', { name: 'Pages to save' }).fill('2');
  await page.waitForFunction(() => /1 page ·/.test(document.querySelector('dialog[open] .sheet')?.textContent ?? ''));
  dl = page.waitForEvent('download'); await page.getByRole('button', { name: 'Save', exact: true }).click();
  out = await readFile(await (await dl).path()); t = await textOf(out);
  assert.equal(t.pages, 1); assert.match(t.text, /Form page 2/);
  assert.deepEqual(errors, []);
  await context.close();
});
