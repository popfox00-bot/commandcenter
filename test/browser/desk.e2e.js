// On a computer (`npm run test:web`): three screens side by side, an app open on each at once (its group's screen), kept
// after a reload; ‹ back to a screen's apps; Home clears them; the assistant opens on the right screen; the window's sky
// and weather, the alarm clock (set, rings, snooze), the desk calendar.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, resolve, extname } from 'node:path';
import { chromium } from 'playwright';

const WEB = resolve(import.meta.dirname, '../../web');
const BASE = '/commandcenter/web/';
const TYPES = { '.html': 'text/html', '.json': 'application/json', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png' };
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


test('Desk: three monitors, an app on each at once, kept after a reload; ‹ and Home; the assistant\'s app on its monitor', async () => {
  const context = await browser.newContext({ viewport: { width: 1600, height: 900 } });
  const page = await context.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${origin}${BASE}index.html`);
  const scr = (n) => page.locator(`.dscreen[data-screen="${n}"]`);
  await scr(3).waitFor(); assert.equal(await page.locator('.dscreen').count(), 3);
  assert.deepEqual(await page.locator('.dscreen-name').allTextContents(), ['Productivity', 'Creativity', 'Games']);
  assert.ok(await page.locator('#view-home').isHidden(), 'no phone home screen');
  // An app on each, all open at once (each asked how: one monitor).
  const one = async (n) => scr(n).getByRole('dialog').locator('[data-choice="1"]').click();
  await scr(1).locator('.app-tile[data-app="calculator"]').click(); await one(1); await scr(1).locator('.calc-pad').waitFor();
  await scr(2).locator('.app-tile[data-app="rap"]').click(); await one(2); await scr(2).getByRole('tab', { name: /Create/ }).waitFor();
  await scr(3).locator('.app-tile[data-app="minecraft"]').click(); await one(3); await page.waitForURL(/#\/minecraft/);
  await scr(1).getByRole('button', { name: '7' }).click();
  assert.deepEqual(await page.locator('.dscreen-app').allTextContents(), ['Calculator', 'Rap', 'Minecraft']);
  assert.ok(await scr(1).locator('.calc-pad').isVisible(), 'Calculator still open beside the others');
  // Kept after a reload.
  await page.reload(); await scr(2).getByRole('tab', { name: /Create/ }).waitFor();
  assert.deepEqual(await page.locator('.dscreen-app').allTextContents(), ['Calculator', 'Rap', 'Minecraft']);
  // ‹: that screen back to its apps, the others as they are.
  await scr(2).getByRole('link', { name: 'Creativity: its apps' }).click(); await scr(2).locator('.app-tile[data-app="socials"]').waitFor();
  assert.deepEqual(await page.locator('.dscreen-app').allTextContents(), ['Calculator', '', 'Minecraft']);
  // The assistant: Socials opens on the Creativity screen.
  await page.getByRole('button', { name: /^Assistant/ }).click(); await page.getByLabel('What to do', { exact: true }).fill('open socials'); await page.getByLabel('What to do', { exact: true }).press('Enter');
  await page.waitForURL(/#\/socials/); await page.waitForFunction(() => document.querySelectorAll('.dscreen-app')[1].textContent === 'Socials');
  // Home (the Dock's middle button): every screen back to its apps.
  await page.evaluate(() => { location.hash = '#/'; }); await page.waitForFunction(() => [...document.querySelectorAll('.dscreen-app')].every((e) => !e.textContent));
  assert.deepEqual(errors, []);
  await context.close();
});

test('Desk: a phone-sized window keeps the phone layout', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage(); await page.goto(`${origin}${BASE}index.html`);
  await page.locator('#view-home').waitFor(); assert.equal(await page.locator('.dscreen').count(), 0); assert.ok(await page.locator('#view-home').isVisible());
  await context.close();
});


test('Desk: the window shows the sky now and Weather\'s news; the phone on its stand Sports; the alarm clock set, ringing, snoozed; the desk calendar Calendar\'s events; no Updates card', async () => {
  const context = await browser.newContext({ viewport: { width: 1600, height: 900 } });
  const page = await context.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => { if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1');
    localStorage.setItem('cc.updates.place', JSON.stringify({ lat: 39.74, lon: -105.06, name: 'Lakewood, CO' }));
    const iso = (h) => new Date(Date.now() + h * 3600e3).toISOString();
    localStorage.setItem('cc.updates.weather', JSON.stringify({ at: Date.now(), hourly: [{ end: iso(1), tempF: 33, short: 'Light Snow', precip: 70 }],
      daily: [{ name: 'Today', start: iso(-2), end: iso(4), isDaytime: true, tempF: 36, short: 'Snow' }, { name: 'Tonight', start: iso(4), end: iso(16), isDaytime: false, tempF: 18, short: 'Clear', precip: 10 }, { name: 'Saturday', start: iso(16), end: iso(28), isDaytime: true, tempF: 44, short: 'Sunny' }],
      alerts: [{ event: 'Winter Storm Warning' }] }));
    localStorage.setItem('cc.updates.sports', JSON.stringify({ 'nfl:den': { games: [{ id: 'g1', date: iso(-0.01), state: 'in', detail: 'Q3 4:12', away: { abbr: 'KC', score: 10 }, home: { abbr: 'DEN', score: 17 }, tv: 'CBS' }] } })); });
  await page.goto(`${origin}${BASE}index.html`);
  const sky = page.locator('.desk-sky'); await page.waitForFunction(() => document.querySelector('.desk-sky')?.dataset.elev);
  assert.equal(await sky.getAttribute('data-weather'), 'snow'); assert.match(await page.locator('.desk-window-label').textContent(), /33° Light Snow · Lakewood, CO/);
  // (Weather's news in the window: today's high and low, rain, the alert, the periods ahead.)
  assert.equal(await page.locator('.desk-window-facts').textContent(), 'H 36° · L 18° · 70% rain');
  assert.match(await page.locator('.desk-window-alert').textContent(), /Winter Storm Warning/);
  assert.deepEqual(await page.locator('.desk-ahead strong').allTextContents(), ['Tonight', 'Saturday']);
  // (No Updates card on the monitors; Sports on the phone, live.)
  assert.equal(await page.locator('#desk .updates-card').count(), 0);
  const phone = page.locator('.dphone'); assert.match(await phone.locator('.dphone-head').textContent(), /Sports · Live/);
  assert.match(await phone.locator('.dphone-game.live').textContent(), /^NFLKC 10 @ DEN 17.*Q3 4:12.*CBS/); assert.equal(await phone.locator('.dphone-game.live .league-badge').textContent(), 'NFL');
  assert.match(await phone.locator('.dphone-game').getAttribute('href'), /#\/updates\/sports\/g1$/);
  // (The phone stands behind the clock and above it.)
  const pb = await page.locator('.desk-phone').boundingBox(); const cb = await page.locator('.desk-clock').boundingBox();
  assert.ok(pb.y < cb.y && pb.x < cb.x + cb.width, JSON.stringify({ pb, cb }));
  const { sunElevation } = await import('../../web/lib/desk-sky.js');
  assert.ok(Math.abs(Number(await sky.getAttribute('data-elev')) - sunElevation(new Date(), 39.74, -105.06)) < 1.5, 'the sun where it is now');
  // The desk calendar: today; what's next in Calendar.
  await page.evaluate(async () => { const { idb } = await import('./lib/idb.js'); const d = new Date(Date.now() + 86400e3); const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; await idb.set('calendar.events', [{ id: 'e1', title: 'Dentist', date: k, start: '09:30', allDay: false }]); });
  await page.reload(); const cal = page.locator('.dcal'); await cal.locator('.dcal-ev', { hasText: 'Dentist' }).waitFor();
  assert.match(await cal.getAttribute('aria-label'), /Coming up: Dentist · .* 9:30/);
  assert.equal(await cal.locator('.dcal-day').textContent(), String(new Date().getDate()));
  // The alarm clock: set for this minute, it rings; snoozed for 9 minutes.
  const clock = page.getByRole('button', { name: /^Alarm clock/ }); await clock.click();
  const pop = page.getByRole('dialog', { name: 'Alarm' }); const now = new Date(); const t = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  await pop.getByLabel('Alarm time').fill(t); await pop.getByLabel('Alarm on').check();
  // (Set for the minute it is: it doesn't ring at once (that minute's counted as rung); set it as rung earlier to hear it.)
  await page.evaluate(() => { const a = JSON.parse(localStorage.getItem('cc.desk.alarm')); a.rung = ''; localStorage.setItem('cc.desk.alarm', JSON.stringify(a)); });
  await pop.getByRole('button', { name: 'Snooze 9 min' }).waitFor({ timeout: 5000 });
  assert.ok(await page.locator('.aclock.ringing').count());
  await pop.getByRole('button', { name: 'Snooze 9 min' }).click(); await page.locator('.aclock.ringing').waitFor({ state: 'detached' });
  const a = await page.evaluate(() => JSON.parse(localStorage.getItem('cc.desk.alarm')));
  assert.ok(a.snooze > Date.now() + 8 * 60e3 && a.on && a.time === t, JSON.stringify(a));
  assert.match(await clock.getAttribute('aria-label'), /alarm set for/);
  assert.deepEqual(errors, []);
  await context.close();
});


test('Desk: the monitors touch; opening an app asks how (the best fit first); monitors joined and separated; full screen and back; ‹ big when it fits; each choice noted on this device', async () => {
  const context = await browser.newContext({ viewport: { width: 1600, height: 900 } });
  const page = await context.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${origin}${BASE}index.html`);
  const scr = (n) => page.locator(`.dscreen[data-screen="${n}"]`); await scr(3).waitFor();
  // Touching: each monitor's right edge is the next one's left.
  const boxes = await page.locator('.dmon').evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).map((r) => [Math.round(r.left), Math.round(r.right)]));
  assert.ok(Math.abs(boxes[0][1] - boxes[1][0]) <= 1 && Math.abs(boxes[1][1] - boxes[2][0]) <= 1, JSON.stringify(boxes));
  // Calculator (small): one monitor fits best; ‹ is big.
  await scr(1).locator('.app-tile[data-app="calculator"]').click();
  const pop = scr(1).getByRole('dialog', { name: 'Open Calculator' });
  assert.equal(await pop.locator('.btn.primary').getAttribute('data-choice'), '1');
  await pop.locator('[data-choice="1"]').click(); await scr(1).locator('.calc-pad').waitFor();
  assert.ok(await scr(1).evaluate((n) => n.classList.contains('fits')));
  // GTA (a big map) on Games: two monitors fit best; chosen: monitors 2 and 3 joined, Games' as wide as both.
  await scr(3).locator('.app-tile[data-app="gta"]').click();
  const pop2 = scr(3).getByRole('dialog', { name: 'Open GTA' });
  assert.equal(await pop2.locator('.btn.primary').getAttribute('data-choice'), '2');
  await pop2.locator('[data-choice="2"]').click(); await page.waitForURL(/#\/gta$/);
  await page.locator('.dmon[data-monitor="2"][hidden]').waitFor({ state: 'attached' });
  assert.equal(await page.getByRole('radio', { name: 'Join monitors 2 + 3' }).getAttribute('aria-checked'), 'true');
  const w3 = await scr(3).evaluate((n) => n.getBoundingClientRect().width); const w1 = await scr(1).evaluate((n) => n.getBoundingClientRect().width);
  await page.waitForTimeout(400); const w3b = await scr(3).evaluate((n) => n.getBoundingClientRect().width); assert.ok(w3b > w1 * 1.8, `${w3} ${w3b} vs ${w1}`);
  // Separate again: three monitors.
  await page.getByRole('radio', { name: 'Separate monitors' }).click(); assert.equal(await page.locator('.dmon:not([hidden])').count(), 3);
  // Full screen: the app over the desk; ‹ Desk back.
  await scr(3).getByRole('button', { name: /^Full screen/ }).click();
  const full = page.locator('.desk-full'); await full.getByRole('button', { name: '‹ Desk' }).waitFor(); assert.equal(await full.getAttribute('data-app'), 'gta');
  await full.getByRole('button', { name: '‹ Desk' }).click(); await full.waitFor({ state: 'hidden' });
  // Full Screen chosen when opening.
  await scr(2).locator('.app-tile[data-app="rap"]').click(); await scr(2).getByRole('dialog').locator('[data-choice="full"]').click();
  await full.getByRole('button', { name: '‹ Desk' }).waitFor(); assert.equal(await full.getAttribute('data-app'), 'rap');
  await page.keyboard.press('Escape'); await full.waitFor({ state: 'hidden' });
  // Each choice noted, on this device only.
  await page.waitForFunction(async () => ((await (await import('./lib/idb.js')).idb.get('desk.usage')) ?? []).filter((u) => u.ev === 'exit-full').length === 2);
  const used = await page.evaluate(async () => (await (await import('./lib/idb.js')).idb.get('desk.usage')) ?? []);
  const opens = used.filter((u) => u.ev === 'open');
  assert.deepEqual(opens.map((u) => [u.app, u.suggested, u.chosen]), [['calculator', 1, 1], ['gta', 2, 2], ['rap', 1, 'full']]);
  assert.ok(used.some((u) => u.ev === 'split') && used.some((u) => u.ev === 'full' && u.app === 'gta') && used.filter((u) => u.ev === 'exit-full').length === 2, JSON.stringify(used.map((u) => [u.ev, u.app])));
  assert.ok(opens.every((u) => u.w === 1600 && u.monW > 200));
  assert.deepEqual(errors, []);
  await context.close();
});
