// Email (`npm run test:web`): Calendar email reminders and Settings → Email through the Saved Files script, the Mail app, and the new app icons.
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

import { fakeSavedFiles } from './fake-saved-files.js';
import { pickTab } from './menu-kit.js';

const URL_ = 'https://script.google.com/macros/s/TEST/exec';
async function open({ version = 6, hash = '#/' } = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const fake = fakeSavedFiles({ version, apart: ['Layout.json'] });
  await context.route(/^https:\/\/(?!script\.google\.com)/, (r) => r.abort()); await fake.route(context, URL_);
  await context.addInitScript((u) => localStorage.setItem('cc.savedFiles', JSON.stringify({ url: u, key: 'k3y' })), URL_);
  const page = await context.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${origin}${BASE}index.html${hash}`);
  return { context, page, errors, fake };
}
const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString('en-CA'); };

test('App icons: every tile, the Dock and banners are line icons on the app\'s colour, no emoji', async () => {
  const { context, page, errors } = await open();
  await page.locator('.app-tile .app-icon').first().waitFor();
  const tiles = await page.$$eval('.home-cat .app-tile .app-icon', (els) => els.map((e) => ({ svg: !!e.querySelector('svg.ic path, svg.ic circle, svg.ic rect'), text: e.textContent.trim(), color: e.style.getPropertyValue('--app') })));
  assert.ok(tiles.length > 40); assert.ok(tiles.every((t) => t.svg && !t.text && /^#[0-9a-f]{6}$/.test(t.color)), JSON.stringify(tiles.find((t) => !t.svg || t.text)));
  assert.equal(await page.locator('.app-tile[data-app="notes"] .app-icon').evaluate((e) => e.style.getPropertyValue('--app')), '#d97706');
  assert.ok(await page.locator('.dock .app-icon svg, .cc-dock .app-icon svg').count() > 0);
  assert.equal(await page.locator('#assist svg.ic').count(), 1);
  // In an app: its backdrop, and no banner across its top (the top bar is all there is: ‹ Home, its name, ☰).
  await page.locator('.app-tile[data-app="bills"]').click(); await page.waitForFunction(() => document.body.classList.contains('in-app') && document.body.dataset.scene);
  assert.equal(await page.locator('.scene-banner').count(), 0);
  assert.equal(await page.textContent('#app-exit'), '‹ Home'); assert.ok(await page.locator('#app-exit').isVisible() && await page.locator('#app-menu-btn').isVisible());
  assert.deepEqual(errors, []); await context.close();
});

test('Email reminders: a Calendar event\'s own, kinds from Settings, a test email; only what you chose leaves the phone', async () => {
  const { context, page, errors, fake } = await open({ hash: '#/calendar' });
  await page.getByRole('button', { name: '+ Event' }).click();
  await page.getByLabel('Title').fill('Dentist'); await page.getByLabel('Date', { exact: true }).fill(day(2)); await page.getByLabel('Starts').fill('14:30'); await page.getByLabel('Ends').fill('15:30');
  await page.getByLabel('Location', { exact: true }).fill('Main St'); await page.getByRole('textbox', { name: 'Notes', exact: true }).fill('private notes');
  await page.getByLabel('Email reminder').selectOption('60');
  await page.getByRole('button', { name: 'Save' }).click();
  await page.waitForFunction(() => localStorage.getItem('cc.mail.synced'));
  assert.equal(fake.reminders.length, 1); const r = fake.reminders[0];
  assert.equal(r.subject, 'Reminder: Dentist (in 1 hour)'); assert.match(r.body, /^Dentist\n.*2:30 PM – 3:30 PM\nWhere: Main St$/); assert.ok(!JSON.stringify(fake.reminders).includes('private'));
  const start = new Date(`${day(2)}T14:30`).getTime(); assert.equal(r.at, start - 3600e3);
  // Settings → Email: bills too, a test email.
  await page.evaluate((d) => localStorage.setItem('cc.bills', JSON.stringify({ bills: [{ id: 'w', name: 'Water', icon: '🚰', kind: 'bill', amount: 30, freq: 'month', due: d, day: 1, cat: 'bills', autopay: false, remind: 3, note: '', trial: '', active: true, paid: [] }] })), day(10));
  await page.goto(`${origin}${BASE}index.html#/settings/email`);
  await page.getByRole('checkbox', { name: 'Bills due and free trials ending' }).check();
  await page.locator('.st-email [role="status"]').filter({ hasText: 'will be emailed to me@example.com' }).waitFor();
  assert.deepEqual(fake.reminders.map((x) => x.subject).sort(), ['Reminder: Dentist (in 1 hour)', 'Water is due in 3 days', 'Water is due today']);
  await page.getByRole('button', { name: 'Send a test email' }).click();
  await page.locator('.st-email [role="status"]').filter({ hasText: 'Sent to me@example.com' }).waitFor(); assert.equal(fake.tests.length, 1);
  assert.deepEqual(errors, []); await context.close();
});

test('Mail: the inbox, unread and starred, search, a conversation as plain text with its links; an old script says to update', async () => {
  const { context, page, errors, fake } = await open({ hash: '#/mail' });
  const t0 = Date.now();
  fake.inbox.push(
    { id: 'a1', subject: 'Your order shipped', from: 'Shop <orders@shop.com>', date: t0 - 60e3, snippet: 'Track it here', count: 1, unread: true, starred: false, messages: [{ id: 'm1', from: 'Shop <orders@shop.com>', to: 'Me <me@example.com>', cc: '', date: t0 - 60e3, text: 'Your order is on its way.\nTrack: https://shop.com/track/123\n\nOn Mon, Dec 7, 2026 at 3 PM You <me@example.com> wrote:\n> where is it', files: ['label.pdf'] }] },
    { id: 'b2', subject: 'Dinner Friday?', from: '"Ruiz, Ana" <ana@x.com>', date: t0 - 86400e3 * 2, snippet: 'Are you free', count: 3, unread: false, starred: true, messages: [{ id: 'm2', from: '"Ruiz, Ana" <ana@x.com>', to: 'me@example.com', cc: '', date: t0, text: 'Are you free?', files: [] }] });
  await page.locator('.ml-row').first().waitFor();
  assert.deepEqual(await page.locator('.ml-from').allTextContents(), ['Shop', 'Ruiz, Ana (3)']);
  assert.equal(await page.locator('.ml-row.unread').count(), 1);
  await pickTab(page, { name: 'Starred' }); await page.waitForFunction(() => document.querySelectorAll('.ml-row').length === 1);
  assert.deepEqual(await page.locator('.ml-subject').allTextContents(), ['Dinner Friday?']);
  // (The folder's answer slowed down, a search sent meanwhile: the search's answer stays, whichever comes last.)
  let slow = true; await context.route(URL_, async (r) => { const body = JSON.parse(r.request().postData()); if (slow && body.action === 'inbox' && !/order/.test(body.q)) { slow = false; await new Promise((ok) => setTimeout(ok, 800)); } return r.fallback(); });
  await pickTab(page, { name: 'Inbox' }); await page.getByLabel('Search mail').fill('order'); await page.getByLabel('Search mail').press('Enter');
  await page.waitForFunction(() => document.querySelectorAll('.ml-row').length === 1); await page.waitForTimeout(1000);
  assert.deepEqual(await page.locator('.ml-subject').allTextContents(), ['Your order shipped']);
  await page.locator('.ml-row').click(); await page.locator('.ml-msg').waitFor();
  assert.equal(await page.locator('.ml-h').textContent(), 'Your order shipped');
  assert.equal(await page.locator('.ml-body a').first().getAttribute('href'), 'https://shop.com/track/123');
  assert.equal(await page.locator('.ml-body a').first().getAttribute('rel'), 'noopener noreferrer');
  assert.match(await page.locator('.ml-msg').textContent(), /Show quoted text[\s\S]*label\.pdf \(open in Gmail\)/);
  assert.equal(await page.getByRole('link', { name: 'Open in Gmail' }).getAttribute('href'), 'https://mail.google.com/mail/u/0/#all/a1');
  // (Read-only: of mail, only listing and reading asked of the script; nothing emailed. Saved Files' own layout sync may run alongside.)
  assert.ok(fake.calls.every((c) => !['remindSync', 'remindTest'].includes(c.action)), JSON.stringify(fake.calls.map((c) => c.action)));
  assert.ok(fake.calls.some((c) => c.action === 'thread') && fake.tests.length === 0);
  await page.getByRole('button', { name: 'Back' }).click(); await page.locator('.ml-row').first().waitFor();
  assert.deepEqual(errors, []); await context.close();
  const old = await open({ version: 5, hash: '#/mail' });
  await old.page.getByRole('alert').filter({ hasText: 'needs updating to version 6' }).waitFor();
  await old.context.close();
});
