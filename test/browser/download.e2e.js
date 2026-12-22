// Downloads (its own app) in the browser: a link checked as soon as it's in (signed links: expiry and
// token noted), the site asked the file's size and type, a still at its start and each minute drawn
// without playing it (tap one for every 10 seconds), downloaded with Save to phone above the stills,
// kept in History (after a reload too) with its fingerprint and details; a dropped download continued;
// a part of an MP4 fetched straight from the site; the queue (several links, each with its view and
// progress; one after another, or sharing the connection); leaving and coming back never downloads
// twice; cleared links leave nothing stored; a site that blocks apps gets frames and a link to open
// it; unsafe or expired links aren't fetched at all. The "CDN" is routed by Playwright.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, resolve, extname } from 'node:path';
import { chromium } from 'playwright';
import { planPart } from '../../web/tools/download/mp4.js';
import { pickTab } from './menu-kit.js';
import { fakeSavedFiles } from './fake-saved-files.js';

const WEB = resolve(import.meta.dirname, '../../web');
const BASE_PATH = '/commandcenter/web/';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.wasm': 'application/wasm' };

let server; let browser; let origin; let webm; let mp4;

before(async () => {
  webm = await readFile(resolve(import.meta.dirname, '../fixtures/web/clock.webm')); // 2:30, VP9, no sound
  mp4 = await readFile(resolve(import.meta.dirname, '../fixtures/web/clock.mp4')); // 2:30, H.264 + AAC
  server = createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (!path.startsWith(BASE_PATH)) { res.writeHead(404).end(); return; }
    const rel = path.slice(BASE_PATH.length) || 'index.html';
    try { res.writeHead(200, { 'content-type': TYPES[extname(rel)] ?? 'application/octet-stream' }).end(await readFile(join(WEB, rel))); } catch { res.writeHead(404).end(); }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  origin = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined });
  // (Its apps are in the hidden area: opened here as if it's been unlocked in this tab.)
  const plain = browser.newContext.bind(browser);
  browser.newContext = async (o) => { const c = await plain(o); await c.addInitScript(() => { try { sessionStorage.setItem('cc.hidden.open', '1'); sessionStorage.setItem('cc.download.clearAfter', '0'); } catch { /* private mode */ } }); return c; };
});
after(async () => { await browser?.close(); server?.close(); });

/**
 * Serves a file like a CDN (HEAD, byte ranges, a date), with or without letting other sites' apps
 * read it. `cutFirst`: the first whole-file answer stops part way (a dropped connection). `slow`:
 * whole-file answers wait that long (a download that takes a while).
 */
function cdn(file, { cors = true, type = 'video/webm', seen = [], cutFirst = 0, slow = 0 } = {}) {
  let cut = cutFirst;
  return async (route) => {
    const req = route.request(); const entry = { url: req.url(), method: req.method(), headers: req.headers() }; seen.push(entry);
    const headers = await req.allHeaders(); entry.headers = headers;
    // (Routed responses skip the browser's cross-site check, so a site that doesn't allow apps is
    // played out here: the requests an app could read are refused.)
    if (!cors && headers.origin) return route.abort('accessdenied');
    const base = { 'content-type': type, 'accept-ranges': 'bytes', 'last-modified': 'Tue, 10 Nov 2026 10:00:00 GMT', ...(cors ? { 'access-control-allow-origin': '*' } : {}) };
    if (req.method() === 'HEAD') return route.fulfill({ status: 200, headers: { ...base, 'content-length': String(file.length) }, body: '' });
    const m = /bytes=(\d+)-(\d*)/.exec(headers.range ?? '');
    if (!m) {
      if (slow) await new Promise((r) => setTimeout(r, slow));
      if (cut) { const n = cut; cut = 0; return route.fulfill({ status: 200, headers: { ...base, 'content-length': String(file.length) }, body: file.subarray(0, n) }); }
      return route.fulfill({ status: 200, headers: { ...base, 'content-length': String(file.length) }, body: file });
    }
    const a = Number(m[1]); const b = m[2] ? Math.min(Number(m[2]), file.length - 1) : file.length - 1;
    return route.fulfill({ status: 206, headers: { ...base, 'content-range': `bytes ${a}-${b}/${file.length}`, 'content-length': String(b - a + 1) }, body: file.subarray(a, b + 1) });
  };
}
/** The whole-file downloads asked for (not the stills' or checks' ranges). */
const downloads = (seen, url) => seen.filter((s) => s.method === 'GET' && !s.headers.range && (!url || s.url === url)).length;

async function openApp(context, hash = '#/downloads') {
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${origin}${BASE_PATH}${hash}`);
  await page.waitForSelector(hash === '#/downloads' ? '.dl-url' : hash === '#/hidden' ? '.vault-case' : '.app-tile');
  return { page, errors };
}
/** A link typed in and Enter (as checked when typing stops or it's pasted). */
const enter = async (page, url) => { await page.fill('.dl-url', url); await page.press('.dl-url', 'Enter'); };
const sha = (b) => createHash('sha256').update(b).digest('hex');
const tab = (page, name) => pickTab(page, { name: new RegExp(`^${name}`) });

test('downloads: its own app; checked as soon as it\'s in; stills and a closer look; Save above the stills; History with fingerprint, kept after a reload, saved, removed', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', acceptDownloads: true });
  const seen = [];
  await context.route('https://cdn.example.com/**', cdn(webm, { seen }));
  const { page, errors } = await openApp(context, '#/hidden');
  await page.click('#app-host .vault-case >> text=Downloads');
  await page.waitForSelector('.dl-url');
  assert.deepEqual(await page.$$eval('.dl-tabs [role=tab]', (els) => els.map((e) => e.textContent)), ['Download', 'Queue', 'History']);
  assert.equal(await page.locator('text=Check link').count(), 0, 'no button to press: it checks by itself');
  // Typed in: checked once typing stops (no Enter needed).
  await page.fill('.dl-url', 'https://cdn.example.com/v/clock.webm?utm_source=newsletter');
  await page.waitForSelector('.dl-ok');
  assert.equal(await page.inputValue('.dl-url'), 'https://cdn.example.com/v/clock.webm', 'tracking taken off');
  assert.match(await page.textContent('.dl-ok'), /Safe link · cdn\.example\.com/);
  // Just its size and length up front; the rest under More.
  await page.waitForFunction(() => document.querySelector('.dl-summary')?.textContent === '53 KB · 2:30');
  await page.waitForFunction(() => document.querySelectorAll('.dl-current .dl-six .dl-thumb img').length === 6, null, { timeout: 30000 });
  assert.deepEqual(await page.$$eval('.dl-current .dl-six figcaption', (els) => els.map((e) => e.textContent)), ['0:01', '0:30', '1:00', '1:30', '2:00', '2:29']);
  assert.equal(await page.isVisible('.dl-current .dl-more-body'), false, 'details folded away');
  await page.click('.dl-current .dl-more > summary');
  const more = await page.textContent('.dl-current .dl-more-body');
  for (const want of [/TypeWebM/, /Picture96×54/, /Fromcdn\.example\.com/, /Resumableyes/, /Tracking removedutm_source/]) assert.match(more, want);
  assert.equal(await page.evaluate(() => [...document.querySelectorAll('video')].every((v) => v.paused)), true, 'never played');
  // Each still the whole picture, all the video's own shape (96×54).
  assert.equal(await page.$eval('.dl-current .dl-pic', (p) => getComputedStyle(p).aspectRatio.replace(/\s/g, '')), '96/54');
  assert.equal(await page.$eval('.dl-current .dl-pic img', (i) => getComputedStyle(i).objectFit), 'contain');
  // A closer look at 0:30: six stills up to the next one.
  await page.click('.dl-current .dl-six .dl-thumb >> nth=1');
  await page.waitForFunction(() => document.querySelectorAll('.dl-closer .dl-thumb img').length === 6, null, { timeout: 30000 });
  assert.deepEqual(await page.$$eval('.dl-closer figcaption', (els) => els.map((e) => e.textContent)), ['0:30', '0:35', '0:40', '0:45', '0:50', '0:55']);
  await page.click('.dl-closer [aria-label=Close]');
  await page.waitForSelector('.dl-closer', { state: 'detached' });

  await page.click('.dl-actions >> text=⬇️ Download');
  await page.waitForSelector('.dl-actions >> text=💾 Save to phone');
  // Save to phone sits above the stills.
  assert.equal(await page.evaluate(() => !!(document.querySelector('.dl-actions').compareDocumentPosition(document.querySelector('.dl-current .dl-six')) & Node.DOCUMENT_POSITION_FOLLOWING)), true);
  const [dl1] = await Promise.all([page.waitForEvent('download'), page.click('.dl-actions >> text=💾 Save to phone')]);
  assert.equal(Buffer.compare(await readFile(await dl1.path()), webm), 0, 'the same bytes as the link');

  // History: its details and fingerprint. Saved to the phone, so the app's copy is erased (checked in storage).
  await tab(page, 'History');
  await page.waitForSelector('.dl-card >> text=✓ Saved to the phone · erased from the app');
  assert.equal(await page.textContent('.dl-card .dl-title .small'), '53 KB · 2:30');
  assert.match(await page.textContent('.dl-hist-head'), /1 download · 0 B on this phone/);
  assert.equal(await page.evaluate(async () => (await import('./tools/download/download-store.js')).store.left()), 0, 'nothing of it left in storage');
  await page.click('.dl-card .dl-more > summary');
  assert.match(await page.textContent('.dl-card .dl-more-body'), /Details96×54 · 2 fps · VP9 · no sound/);
  assert.match(await page.textContent('.dl-fp .linkish'), new RegExp(`Fingerprint ${sha(webm).slice(0, 8)} ${sha(webm).slice(8, 16)}`));
  await page.fill('.dl-fp-in', sha(webm).toUpperCase());
  assert.match(await page.textContent('.dl-fp .ok-text'), /Matches/);
  // Its record stays after a reload (saved, erased), with nothing to save again.
  await page.reload();
  await page.waitForSelector('.dl-card >> text=✓ Saved to the phone · erased from the app');
  assert.equal(await page.locator('.dl-card .dl-btns button', { hasText: 'Save to phone' }).count(), 0);
  // Nothing but the link was fetched, and no cookies or referrer went with it.
  assert.ok(seen.length > 0 && seen.every((s) => s.url === 'https://cdn.example.com/v/clock.webm'));
  assert.ok(seen.every((s) => !s.headers.cookie && !s.headers.referer));
  // ✕ removes it (and what it stored).
  await page.click('.dl-card .dl-x');
  await page.waitForSelector('text=Nothing downloaded yet.');
  await page.reload();
  await page.waitForSelector('text=Nothing downloaded yet.');
  // The old Files → Download address comes here.
  await page.goto(`${origin}${BASE_PATH}#/files/download`);
  await page.waitForFunction(() => location.hash === '#/downloads');
  assert.deepEqual(errors, []);
  await context.close();
});

test('downloads: a dropped download continues from where it stopped, with the whole file\'s fingerprint', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', acceptDownloads: true });
  const seen = [];
  await context.route('https://cdn.example.com/**', cdn(webm, { seen, cutFirst: 20_000 }));
  const { page, errors } = await openApp(context);
  await enter(page, 'https://cdn.example.com/v/clock.webm');
  await page.click('.dl-actions >> text=⬇️ Download');
  await page.waitForSelector('.dl-actions >> text=▶ Continue');
  assert.match(await page.textContent('.dl-actions .progress-label'), /Stopped · 20 KB of 53 KB/);
  await page.click('.dl-actions >> text=▶ Continue');
  await page.waitForSelector('.dl-actions >> text=💾 Save to phone');
  assert.ok(seen.some((s) => s.headers.range === 'bytes=20000-'), 'asked for the rest only');
  await tab(page, 'History');
  await page.click('.dl-card .dl-more > summary');
  assert.match(await page.textContent('.dl-fp .linkish'), new RegExp(sha(webm).slice(0, 8)));
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('.dl-card >> text=💾 Save to phone')]);
  assert.equal(Buffer.compare(await readFile(await dl.path()), webm), 0);
  assert.deepEqual(errors, []);
  await context.close();
});

test('downloads: an MP4\'s details before downloading, and just a part of it fetched from the site', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', acceptDownloads: true });
  const seen = [];
  await context.route('https://cdn.example.com/**', cdn(mp4, { seen, type: 'video/mp4' }));
  const { page, errors } = await openApp(context);
  await enter(page, 'https://cdn.example.com/v/clock.mp4');
  // (This browser can't play H.264, so its length comes from the MP4's own index.)
  await page.waitForFunction(() => document.querySelector('.dl-summary')?.textContent === '328 KB · 2:30');
  await page.click('.dl-current .dl-more > summary');
  await page.waitForSelector('.dl-partwrap select[aria-label=From]');
  assert.match(await page.textContent('.dl-current .dl-more-body'), /TypeMP4.*Picture96×54 · 10 fps · H\.264 · AAC mono 22\.1 kHz/s);
  await page.selectOption('.dl-partwrap select[aria-label=From]', '60');
  await page.selectOption('.dl-partwrap select[aria-label=To]', '120');
  // (The stills' own requests settle first, so only the part's are counted.)
  for (let n = -1; n !== seen.length;) { n = seen.length; await page.waitForTimeout(700); }
  const before = seen.length;
  await page.click('text=⬇️ Download part');
  await page.waitForSelector('.dl-actions >> text=💾 Save to phone');

  const asked = seen.slice(before).filter((s) => s.method === 'GET');
  assert.ok(asked.length && asked.every((s) => /^bytes=\d+-\d+$/.test(s.headers.range)), 'only ranges: the index and the part\'s frames');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('.dl-actions >> text=💾 Save to phone')]);
  const plan = await planPart({ size: mp4.length, read: async (o, n) => new Uint8Array(mp4.subarray(o, o + n)) }, 60, 120);
  const want = Buffer.concat([plan.head, ...plan.ranges.map((r) => mp4.subarray(r.offset, r.offset + r.length))]);
  assert.equal(Buffer.compare(await readFile(await dl.path()), want), 0, 'exactly the part');
  await tab(page, 'History');
  assert.equal(await page.textContent('.dl-card .dl-name'), 'clock (1.00–2.00).mp4');
  assert.deepEqual(errors, []);
  await context.close();
});

test('downloads: the queue — add links while one checks, each with its view and progress; one after another or sharing the connection; leaving and coming back never downloads twice', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', acceptDownloads: true });
  const seen = [];
  await context.route('https://cdn.example.com/**', cdn(webm, { seen, slow: 2500 }));
  const { page, errors } = await openApp(context);
  const A = 'https://cdn.example.com/v/a.webm'; const B = 'https://cdn.example.com/v/b.webm'; const C = 'https://cdn.example.com/v/c.webm';
  for (const u of [A, B, C]) {
    await enter(page, u);
    await page.click('.dl-queue-row >> text=+ Queue');
    assert.equal(await page.inputValue('.dl-url'), '', 'the box is ready for the next');
  }
  assert.match(await page.textContent('.dl-flash'), /Queued \(3\)/);
  await page.click('text=Queue (3) ›');
  await page.waitForSelector('.dl-qrow');
  assert.equal(await page.textContent('.dl-tabs .active'), 'Queue (3)');
  await page.waitForFunction(() => [...document.querySelectorAll('.dl-qrow')].every((r) => /53 KB · 2:30/.test(r.textContent)));
  assert.deepEqual(await page.$$eval('.dl-qrow .dl-name', (els) => els.map((e) => e.textContent)), ['a.webm', 'b.webm', 'c.webm']);
  assert.deepEqual(await page.$$eval('.dl-qrow .dl-num', (els) => els.map((e) => `${e.textContent}${e.className.replace('dl-num', '').trim()}`)), ['1', '2', '3'], 'numbered in order');
  // Six small stills under each, side by side.
  await page.waitForFunction(() => [...document.querySelectorAll('.dl-qrow')].every((r) => r.querySelectorAll('.dl-strip img').length === 6), null, { timeout: 30000 });
  assert.equal(await page.$eval('.dl-strip', (s) => getComputedStyle(s).gridTemplateColumns.split(' ').length), 6);
  // One opened: the same view as a single link (check, Download, stills).
  await page.click('.dl-qrow >> nth=0');
  await page.waitForSelector('.dl-qitem .dl-ok');
  await page.waitForFunction(() => document.querySelectorAll('.dl-qitem .dl-six .dl-thumb img').length === 6, null, { timeout: 30000 });
  await page.click('.dl-qitem .dl-actions >> text=⬇️ Download');
  await page.waitForSelector('.dl-qitem .progress-label');
  // Another while that one is going: it says they'd share the connection, and offers to wait.
  await page.click('text=‹ Queue');
  await page.click('.dl-qrow >> nth=1');
  await page.waitForSelector('.dl-qitem .dl-share-note');
  assert.match(await page.textContent('.dl-qitem .dl-share-note'), /Another download is going: now shares the connection/);
  await page.click('.dl-qitem >> text=⏳ After the others');
  await page.waitForSelector('.dl-qitem >> text=Waiting for the other downloads to finish');
  // The queue shows each one's progress bar.
  await page.click('text=‹ Queue');
  assert.equal(await page.$$eval('.dl-qrow .progress:not([hidden])', (els) => els.length), 2);
  // Leaving the app and coming back while it downloads: it carries on, not started again.
  await page.click('#app-exit');
  await page.waitForFunction(() => location.hash === '#/hidden');
  await page.click('#app-host .vault-case >> text=Downloads');
  await tab(page, 'Queue');
  // The rest one after another.
  await page.click('text=⬇️ Download all (1)');
  await page.waitForFunction(() => [...document.querySelectorAll('.dl-qrow')].every((r) => /Downloaded · 53 KB/.test(r.textContent)), null, { timeout: 30000 });
  for (const u of [A, B, C]) assert.equal(downloads(seen, u), 1, `${u} downloaded once`);
  // Downloaded: each number ringed green.
  assert.deepEqual(await page.$$eval('.dl-qrow .dl-num', (els) => els.map((e) => e.className)), ['dl-num done', 'dl-num done', 'dl-num done']);
  // Tap one that's done: Save to phone; back in the queue its number is filled green.
  await page.click('.dl-qrow >> nth=2');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('.dl-qitem >> text=💾 Save to phone')]);
  assert.equal(dl.suggestedFilename(), 'c.webm');
  await page.waitForSelector('.dl-qitem >> text=✓ Saved to the phone · erased from the app');
  await page.click('text=‹ Queue');
  assert.deepEqual(await page.$$eval('.dl-qrow .dl-num', (els) => els.map((e) => e.className)), ['dl-num done', 'dl-num done', 'dl-num saved']);
  assert.match(await page.textContent('.dl-qrow >> nth=2'), /✓ Saved · erased from the app · 53 KB/);
  // What the queue's downloads take on the phone: the two not saved (the saved one's erased).
  await page.waitForFunction(() => /^\d+(\.\d+)? KB downloaded in the queue on this phone$/.test(document.querySelector('.dl-qsize')?.textContent ?? '')); const qs = await page.textContent('.dl-qsize'); assert.ok(!/^0 /.test(qs), qs);
  // Removing from the queue: the link's gone (its download stays in History); the rest renumbered.
  await page.click('.dl-qrow >> nth=0 >> .dl-x');
  assert.equal(await page.$$eval('.dl-qrow', (els) => els.length), 2);
  assert.deepEqual(await page.$$eval('.dl-qrow .dl-num', (els) => els.map((e) => e.textContent)), ['1', '2']);
  await tab(page, 'History');
  assert.equal(await page.$$eval('.dl-card', (els) => els.length), 3);
  // The link on the Download tab shows at the top of the queue, marked Now.
  await tab(page, 'Download');
  await enter(page, 'https://cdn.example.com/v/now.webm');
  await tab(page, 'Queue');
  await page.waitForSelector('.dl-qrow.dl-now');
  assert.equal(await page.textContent('.dl-qrow >> nth=0 >> .dl-name'), 'now.webm');
  assert.equal(await page.textContent('.dl-qrow.dl-now .dl-badge'), 'Now');
  await page.click('.dl-qrow.dl-now');
  await page.waitForFunction(() => location.hash === '#/downloads');
  // Clear all in the queue: every link gone, and what they downloaded erased from the phone (checked).
  await tab(page, 'Queue');
  page.once('dialog', (d) => d.accept());
  await page.click('.dl-qhead >> text=🗑 Clear all');
  await page.waitForSelector('.dl-flash >> text=/✓ Queue cleared: 53 KB erased from this phone\./');
  assert.equal(await page.locator('.dl-qrow:not(.dl-now)').count(), 0);
  // Clear all in History: every one erased, and it says so once it's checked.
  await tab(page, 'History');
  assert.equal(await page.$eval('.dl-hist-head .dl-clear-all', (b) => getComputedStyle(b).whiteSpace), 'nowrap');
  page.once('dialog', (d) => d.accept());
  await page.click('.dl-hist-head >> text=🗑 Clear all');
  await page.waitForSelector('.dl-cleared-note.ok >> text=/✓ Cleared\. .*has been erased from this phone: checked, none of it remains\./');
  await page.waitForSelector('text=Nothing downloaded yet.');
  assert.equal(await page.evaluate(async () => (await import('./tools/download/download-store.js')).store.left()), 0);
  assert.deepEqual(errors, []);
  await context.close();
});

test('downloads: links pasted and cleared leave nothing stored; Paste picks the link out of what was copied; a refused clipboard says how; ✕ starts again', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await context.route('https://cdn.example.com/**', cdn(webm));
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
  const { page, errors } = await openApp(context);
  const paste = () => page.getByRole('button', { name: '📋 Paste', exact: true }).click();
  assert.equal(await page.isVisible('.dl-clear'), false, 'nothing to clear yet');
  await page.evaluate(() => navigator.clipboard.writeText('Watch this: https://cdn.example.com/v/secret-clip.webm?token=abc. So good'));
  await paste();
  await page.waitForSelector('.dl-ok');
  assert.equal(await page.inputValue('.dl-url'), 'https://cdn.example.com/v/secret-clip.webm?token=abc');
  await page.waitForFunction(() => document.querySelectorAll('.dl-current .dl-six .dl-thumb img').length === 6, null, { timeout: 30000 });
  await page.click('.dl-queue-row >> text=+ Queue');
  // Pasted into the box by hand: checked straight away.
  await page.evaluate(() => navigator.clipboard.writeText('https://cdn.example.com/v/other.webm'));
  await page.focus('.dl-url');
  await page.keyboard.press('ControlOrMeta+V');
  await page.waitForSelector('.dl-ok');
  // ✕: the link and everything shown for it gone.
  await page.click('.dl-clear');
  assert.equal(await page.inputValue('.dl-url'), '');
  assert.equal(await page.$$eval('.dl-current *', (els) => els.length), 0);
  assert.equal(await page.isVisible('.dl-clear'), false);
  assert.equal(await page.evaluate(() => document.activeElement?.classList.contains('dl-url')), true, 'ready to paste another');
  // Remove the queued one too: then nothing of either link is stored anywhere on the phone.
  await tab(page, 'Queue');
  await page.click('.dl-qrow .dl-x');
  const stored = await page.evaluate(async () => {
    const out = [];
    for (let i = 0; i < localStorage.length; i++) out.push(localStorage.key(i), localStorage.getItem(localStorage.key(i)));
    for (let i = 0; i < sessionStorage.length; i++) out.push(sessionStorage.key(i), sessionStorage.getItem(sessionStorage.key(i)));
    for (const { name } of await indexedDB.databases()) {
      const db = await new Promise((r) => { const q = indexedDB.open(name); q.onsuccess = () => r(q.result); });
      for (const s of db.objectStoreNames) out.push(JSON.stringify(await new Promise((r) => { const q = db.transaction(s).objectStore(s).getAll(); q.onsuccess = () => r(q.result); })));
      db.close();
    }
    out.push(...(await caches.keys()));
    return out.join('\n');
  });
  assert.ok(!/secret-clip|other\.webm|token=abc/.test(stored), 'no trace of the links');
  // A browser that won't hand over the clipboard: how to paste instead.
  await tab(page, 'Download');
  await page.evaluate(() => { Object.defineProperty(navigator.clipboard, 'readText', { value: () => Promise.reject(new DOMException('no', 'NotAllowedError')) }); Object.defineProperty(navigator.clipboard, 'read', { value: () => Promise.reject(new DOMException('no', 'NotAllowedError')) }); });
  await paste();
  await page.waitForSelector('.dl-paste-hint:not([hidden]) >> text=Press and hold in the box');
  assert.equal(await page.evaluate(() => document.activeElement?.classList.contains('dl-url')), true);
  assert.deepEqual(errors, []);
  await context.close();
});

test('downloads: a site that blocks apps shows frames and offers to open it; unsafe and expired links are never fetched; signed links noted', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const seen = [];
  await context.route('https://nocors.example.com/**', cdn(webm, { cors: false, seen }));
  await context.route('https://cdn.example.com/**', cdn(webm, { seen }));
  await context.route('http://**', (r) => { seen.push({ url: r.request().url() }); return r.continue(); });
  const { page, errors } = await openApp(context);
  await enter(page, 'https://nocors.example.com/v/clock.webm');
  await page.waitForSelector('.dl-current .dl-six .dl-thumb video');
  assert.equal(await page.textContent('.dl-summary'), '2:30');
  assert.deepEqual(await page.$$eval('.dl-current .dl-six figcaption', (els) => els.map((e) => e.textContent)), ['0:01', '0:30', '1:00', '1:30', '2:00', '2:29']);
  assert.match(await page.textContent('.dl-current .dl-more-body'), /Resumablethe site doesn't say/);
  await page.click('text=⬇️ Download');
  await page.waitForSelector('.dl-actions >> text=↗ Open in the browser');
  assert.equal(await page.getAttribute('.dl-actions a.btn', 'rel'), 'noopener noreferrer');
  assert.match(await page.textContent('.dl-actions .warn-text'), /only let their own pages/);

  const before = seen.length;
  const exp = Math.floor(Date.now() / 1000);
  for (const bad of ['http://cdn.example.com/a.mp4', 'https://192.168.0.2/a.mp4', 'https://cdn.example.com/live.m3u8', 'https://paypal-secure-login.com/a.mp4',
    `https://cdn.example.com/a.webm?Expires=${exp - 300}&Signature=abcDEF123456789xyz&Key-Pair-Id=K2`]) {
    await enter(page, bad);
    await page.waitForSelector('.qr-verdict.danger');
    assert.equal(await page.$$eval('.dl-current .dl-six .dl-thumb', (els) => els.length), 0, bad);
    assert.equal(await page.locator('.dl-queue-row button', { hasText: '+ Queue' }).count(), 0, `a refused link can't be queued (${bad})`);
  }
  assert.match(await page.textContent('.qr-verdict.danger'), /expired/);
  assert.equal(seen.length, before, 'nothing fetched for them');
  // A caution (an odd port) is asked about before anything is fetched.
  await enter(page, 'https://nocors.example.com:8443/v/clock.webm');
  await page.waitForSelector('.qr-verdict.caution');
  assert.equal(await page.isVisible('text=I trust it: continue'), true);
  assert.equal(seen.length, before);
  // A signed link: when it stops working, and its token, said; left exactly as it is.
  const signed = `https://cdn.example.com/v/clock.webm?Expires=${exp + 3600}&Signature=abcDEF123456789xyz&Key-Pair-Id=K2&utm_source=x`;
  await enter(page, signed);
  await page.waitForSelector('.dl-ok .dl-expiry');
  assert.match(await page.textContent('.dl-expiry'), /expires in (59|60) min/);
  assert.match(await page.textContent('.dl-current .dl-more-body'), /Has an access token in it/);
  assert.equal(await page.inputValue('.dl-url'), signed);
  assert.deepEqual(errors, []);
  await context.close();
});

test('downloads: 💾 Save all saves every downloaded file in the queue in one go, each file once, and fills every number green', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', acceptDownloads: true });
  await context.route('https://cdn.example.com/v/*.webm', cdn(webm));
  await context.route('https://cdn.example.com/v/*.mp4', cdn(mp4, { type: 'video/mp4' }));
  const { page, errors } = await openApp(context);
  // Two links to the same file (same bytes) and one other.
  for (const u of ['https://cdn.example.com/v/clip.webm', 'https://cdn.example.com/v/clip-copy.webm', 'https://cdn.example.com/v/talk.mp4']) {
    await enter(page, u);
    await page.waitForFunction(() => /KB/.test(document.querySelector('.dl-summary')?.textContent ?? ''));
    await page.click('.dl-queue-row >> text=+ Queue');
  }
  await page.click('text=Queue (3) ›');
  await page.waitForFunction(() => [...document.querySelectorAll('.dl-qrow')].every((r) => /KB/.test(r.textContent)));
  assert.equal(await page.locator('text=💾 Save all').count(), 0, 'nothing downloaded yet');
  await page.click('text=⬇️ Download all (3)');
  await page.waitForFunction(() => [...document.querySelectorAll('.dl-qrow')].every((r) => /Downloaded/.test(r.textContent)), null, { timeout: 30000 });
  assert.equal(await page.textContent('.dl-qhead button >> text=💾 Save all'), '💾 Save all (2)', 'the copy counts once');
  const saved = [];
  page.on('download', (d) => saved.push(d));
  await page.click('text=💾 Save all (2)');
  await page.waitForSelector('.dl-flash >> text=✓ Saved 2 files to the phone.');
  assert.deepEqual(saved.map((d) => d.suggestedFilename()).sort(), ['clip.webm', 'talk.mp4']);
  assert.equal(Buffer.compare(await readFile(await saved.find((d) => d.suggestedFilename() === 'talk.mp4').path()), mp4), 0);
  assert.deepEqual(await page.$$eval('.dl-qrow .dl-num', (els) => els.map((e) => e.className)), ['dl-num saved', 'dl-num saved', 'dl-num saved']);
  assert.deepEqual(errors, []);
  await context.close();
});

test('downloads: 💾 Save all on a phone shares batches packed by size (a tap per batch), so the phone never runs out of memory', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', acceptDownloads: true });
  // Five different files (the same video with a different tail each).
  await context.route('https://cdn.example.com/v/*.webm', async (route) => {
    const n = Number(/(\d)\.webm/.exec(route.request().url())[1]);
    return cdn(Buffer.concat([webm, Buffer.alloc(n * 7, n)]))(route);
  });
  // A phone's share sheet: takes files, and records what it was given each time.
  await context.addInitScript(() => {
    sessionStorage.setItem('cc.download.batchBytes', String(120 * 1024)); // (two of these files fit in one)
    window.__shared = [];
    navigator.canShare = (d) => !!d?.files?.length;
    navigator.share = async (d) => { window.__shared.push(d.files.map((f) => `${f.name}:${f.size}`)); };
  });
  const { page, errors } = await openApp(context);
  for (let i = 1; i <= 5; i++) {
    await enter(page, `https://cdn.example.com/v/clip${i}.webm`);
    await page.waitForFunction(() => /KB/.test(document.querySelector('.dl-summary')?.textContent ?? ''));
    await page.click('.dl-queue-row >> text=+ Queue');
  }
  await page.click('text=Queue (5) ›');
  await page.waitForFunction(() => [...document.querySelectorAll('.dl-qrow')].every((r) => /KB/.test(r.textContent)));
  await page.click('text=⬇️ Download all (5)');
  await page.waitForFunction(() => [...document.querySelectorAll('.dl-qrow')].every((r) => /Downloaded/.test(r.textContent)), null, { timeout: 30000 });
  await page.click('text=💾 Save all (5)');
  await page.waitForSelector('.dl-batches');
  assert.deepEqual(await page.$$eval('.dl-batch strong', (els) => els.map((e) => e.textContent)), ['Batch 1 of 3', 'Batch 2 of 3', 'Batch 3 of 3'], 'packed by size: 2 + 2 + 1');
  assert.deepEqual(await page.evaluate(() => window.__shared), [], 'nothing shared until a batch is tapped');
  for (let i = 0; i < 3; i++) {
    await page.click(`.dl-batch >> nth=${i} >> text=💾 Save`);
    await page.waitForSelector(`.dl-batch >> nth=${i} >> text=✓ Saved`);
  }
  assert.match(await page.textContent('.dl-batches .sheet > p'), /5 of 5 saved\. All saved\./);
  const shared = await page.evaluate(() => window.__shared);
  assert.deepEqual(shared.map((b) => b.length), [2, 2, 1]);
  assert.ok(shared.every((b) => b.reduce((n, x) => n + Number(x.split(':')[1]), 0) <= 120 * 1024), 'each batch within the limit');
  assert.deepEqual(shared.flat().map((x) => x.split(':')[0]).sort(), ['clip1.webm', 'clip2.webm', 'clip3.webm', 'clip4.webm', 'clip5.webm']);
  assert.deepEqual(shared.flat().map((x) => Number(x.split(':')[1])).sort((a, b) => a - b), [1, 2, 3, 4, 5].map((n) => webm.length + n * 7), 'each the whole file');
  await page.click('.dl-batches >> text=Done');
  await page.waitForSelector('.dl-flash >> text=✓ Saved 5 files to the phone.');
  assert.deepEqual(await page.$$eval('.dl-qrow .dl-num', (els) => els.map((e) => e.className)), Array(5).fill('dl-num saved'));
  assert.deepEqual(errors, []);
  await context.close();
});

test('downloads: ⬇️ Download all goes smallest first, several at once', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const seen = [];
  // Three files of different sizes (the same video with a longer tail each), each taking a while.
  const sizes = { big: 90_000, mid: 40_000, small: 2_000 };
  await context.route('https://cdn.example.com/v/*.webm', async (route) => {
    const name = /v\/(\w+)\.webm/.exec(route.request().url())[1];
    return cdn(Buffer.concat([webm, Buffer.alloc(sizes[name], 1)]), { seen, slow: 1500 })(route);
  });
  const { page, errors } = await openApp(context);
  for (const n of ['big', 'mid', 'small']) {
    await enter(page, `https://cdn.example.com/v/${n}.webm`);
    await page.waitForFunction(() => /KB/.test(document.querySelector('.dl-summary')?.textContent ?? ''));
    await page.click('.dl-queue-row >> text=+ Queue');
  }
  await page.click('text=Queue (3) ›');
  await page.waitForFunction(() => [...document.querySelectorAll('.dl-qrow')].every((r) => /KB/.test(r.textContent)));
  await page.click('text=⬇️ Download all (3)');
  // Several at once (small files: each one's start-up wait overlaps).
  await page.waitForFunction(() => [...document.querySelectorAll('.dl-qrow')].filter((r) => /Downloading/.test(r.textContent)).length >= 2, null, { timeout: 10000 });
  await page.waitForFunction(() => [...document.querySelectorAll('.dl-qrow')].every((r) => /Downloaded/.test(r.textContent)), null, { timeout: 30000 });
  // Started smallest first.
  const order = seen.filter((s) => s.method === 'GET' && !s.headers.range).map((s) => /v\/(\w+)\.webm/.exec(s.url)[1]);
  assert.deepEqual(order, ['small', 'mid', 'big']);
  assert.deepEqual(errors, []);
  await context.close();
});

test('downloads: 🔎 Find videos on a page (a switch): your Worker lists a page\'s videos; open one, or queue them all; off, it works as before', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await context.route('https://cdn.example.com/**', cdn(webm));
  const asked = [];
  // A stand-in for your Worker's /api/findvideos.
  await context.route('https://worker.example.com/api/findvideos', async (route) => {
    const req = route.request(); asked.push({ auth: req.headers().authorization, body: req.postDataJSON() });
    return route.fulfill({ status: 200, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type' }, body: JSON.stringify({
      page: 'https://news.example.com/story', direct: false, title: 'A story', streams: 1,
      videos: [{ url: 'https://cdn.example.com/v/first.webm', from: 'video', title: 'First clip', type: '', poster: '' }, { url: 'https://cdn.example.com/v/second.webm', from: 'meta', title: '', type: '', poster: '' }],
    }) });
  });
  await context.addInitScript(() => { localStorage.setItem('cc.workerUrl', 'https://worker.example.com'); localStorage.setItem('cc.apiToken', 't'.repeat(32)); });
  const { page, errors } = await openApp(context);
  assert.equal(await page.isChecked('.dl-switch-input'), false, 'off by default');
  // Off: a page's link is checked as a video link, as before (and refused: it's a web page).
  await enter(page, 'https://news.example.com/story.html');
  await page.waitForSelector('.qr-verdict.danger');
  assert.equal(asked.length, 0);
  // On: the page's videos, from your Worker.
  await page.click('.dl-switch');
  await page.waitForSelector('.dl-found');
  assert.match(await page.textContent('.dl-finder'), /2 videos on “A story”.*1 more stream only/s);
  assert.deepEqual(await page.$$eval('.dl-found .dl-name', (els) => els.map((e) => e.textContent)), ['First clip', 'second.webm']);
  assert.equal(asked[0].auth, `Bearer ${'t'.repeat(32)}`);
  assert.equal(asked[0].body.url, 'https://news.example.com/story.html', 'only the page\'s link goes to the Worker');
  // Open one: the usual view (checked, stills, Download).
  await page.click('.dl-found >> nth=0 >> text=Open');
  await page.waitForSelector('.dl-ok >> text=Safe link');
  assert.equal(await page.inputValue('.dl-url'), 'https://cdn.example.com/v/first.webm');
  await page.waitForFunction(() => document.querySelector('.dl-summary')?.textContent === '53 KB · 2:30');
  // Another page: queue them all.
  await enter(page, 'https://news.example.com/other');
  await page.waitForSelector('.dl-found');
  await page.click('text=+ Queue all 2');
  await page.waitForSelector('.dl-flash >> text=Queued 2');
  await tab(page, 'Queue');
  await page.waitForFunction(() => document.querySelectorAll('.dl-qrow:not(.dl-now)').length === 2);
  assert.deepEqual(errors, []);
  await context.close();
});

test('downloads: a video too big for the phone to save in one go is saved in parts: an MP4 as videos cut by time, each one that plays', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', acceptDownloads: true });
  await context.route('https://cdn.example.com/v/*.mp4', cdn(mp4, { type: 'video/mp4' }));
  await context.route('https://cdn.example.com/v/*.webm', cdn(webm));
  // A phone's share sheet (recording what it's given), and a small limit (the real one is 520 MB).
  await context.addInitScript(() => {
    sessionStorage.setItem('cc.download.saveLimit', String(150 * 1024));
    window.__shared = []; navigator.canShare = (d) => !!d?.files?.length;
    navigator.share = async (d) => { for (const f of d.files) window.__shared.push({ name: f.name, size: f.size, bytes: Array.from(new Uint8Array(await f.arrayBuffer())) }); };
  });
  const { page, errors } = await openApp(context);
  await enter(page, 'https://cdn.example.com/v/clock.mp4');
  await page.waitForFunction(() => document.querySelector('.dl-summary')?.textContent === '328 KB · 2:30');
  await page.click('.dl-current >> text=⬇️ Download'); await page.waitForSelector('.dl-actions >> text=💾 Save to phone');
  await page.click('.dl-actions >> text=💾 Save to phone');
  const sheet = page.locator('.dl-parts'); await sheet.waitFor();
  assert.match(await sheet.textContent(), /Save in 3 parts.*saved as 3 videos, each a part of it that plays on its own/s);
  assert.deepEqual(await sheet.locator('.dl-batch .small').allTextContents(), ['0:00–0:50', '0:50–1:40', '1:40–2:30']);
  assert.equal((await page.evaluate(() => window.__shared)).length, 0, 'nothing shared until a part is tapped');
  for (let i = 1; i <= 3; i++) { await sheet.getByRole('button', { name: `Save part ${i}` }).click(); await sheet.locator('.dl-batch').nth(i - 1).locator('text=✓ Saved').waitFor(); }
  assert.match(await sheet.textContent(), /All parts saved\./);
  const shared = await page.evaluate(() => window.__shared);
  assert.deepEqual(shared.map((f) => f.name), ['clock (part 1 of 3).mp4', 'clock (part 2 of 3).mp4', 'clock (part 3 of 3).mp4']);
  const src = { size: mp4.length, read: async (o, n) => new Uint8Array(mp4.subarray(o, o + n)) };
  // (Cut where the app cuts: three equal times of the whole.)
  const { partBounds } = await import('../../web/tools/download/download-core.js'); const bnd = partBounds((await planPart(src, 0, 1e9)).end, 3);
  for (const [k, [a, b]] of [[bnd[0], bnd[1]], [bnd[1], bnd[2]], [bnd[2], bnd[3]]].entries()) {
    const plan = await planPart(src, a, b); const want = Buffer.concat([plan.head, ...plan.ranges.map((r) => mp4.subarray(r.offset, r.offset + r.length))]);
    assert.equal(Buffer.compare(Buffer.from(shared[k].bytes), want), 0, `part ${k + 1}: a whole MP4 of its time`);
    assert.ok(shared[k].size < 150 * 1024, 'each under the limit');
  }
  await page.click('.dl-parts >> text=Done'); await page.waitForSelector('.dl-actions >> text=✓ Saved to the phone · erased from the app');
  assert.deepEqual(errors, []);
  await context.close();
});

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
