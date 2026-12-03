// The assistant (`npm run test:web`): 🎙️ opens it; typed requests done (World Trivia started, a Law School result set, a
// timer, a sum, a grocery item); a vague one asks which; a Vault app asks for the Vault's password first.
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


test('Assistant: typed requests done across the apps; asked when unsure; the Vault\'s password asked for its apps', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('cc.assistant.speak', 'off'); localStorage.setItem('cc.lawschool', JSON.stringify({ schools: [{ id: 's1', name: 'Santa Clara University School of Law', state: 'CA', status: 'pending', lon: -121.94, lat: 37.35 }, { id: 's2', name: 'Yale Law School', state: 'CT', status: 'pending' }] })); } });
  await page.goto(`${origin}${BASE}index.html`);
  const ask = async (text) => { if (!(await page.locator('dialog.asst[open]').count())) await page.getByRole('button', { name: /^Assistant/ }).click(); const box = page.getByLabel('What to do', { exact: true }); await box.fill(text); await box.press('Enter'); };
  // World Trivia, started.
  await ask('start world countries trivia');
  await page.waitForURL(/#\/world$/); await page.getByRole('button', { name: 'Give up' }).waitFor(); assert.match(await page.getByLabel('Time left').textContent(), /^1[45]:\d\d$/);
  await page.locator('dialog.asst[open]').waitFor({ state: 'detached' }).catch(() => {}); await page.getByLabel('Type a country').fill('france'); await page.getByText('✓ France', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Give up' }).click();
  // Law School: a result set, the school shown.
  await ask('change status in law school to accepted at Santa Clara');
  await page.waitForURL(/#\/lawschool$/); await page.getByRole('region', { name: 'Santa Clara University School of Law' }).waitFor();
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('cc.lawschool')).schools[0].status), 'accepted');
  assert.match(await page.locator('.law-badge').textContent(), /Accepted/);
  // A timer; a sum (answered in the panel); a grocery item.
  await ask('set a timer for 5 minutes'); await page.waitForURL(/#\/clock$/); await page.locator('.ck-left').waitFor(); assert.match(await page.locator('.ck-left').textContent(), /^[45]:\d\d$/);
  await ask('what is 18 percent of 64'); await page.locator('.asst-answer', { hasText: '11.52' }).waitFor();
  await page.getByLabel('What to do', { exact: true }).fill('add oat milk to my grocery list'); await page.getByLabel('What to do', { exact: true }).press('Enter');
  await page.waitForURL(/#\/notes\/grocery$/); await page.getByText('oat milk', { exact: false }).first().waitFor();
  // Vague: which did you mean (or say it another way).
  await ask('weather and minecraft stuff');
  const pick = page.getByRole('group', { name: 'Which did you mean?' }); await pick.waitFor();
  await pick.getByRole('button', { name: 'Open Minecraft' }).click(); await page.waitForURL(/#\/minecraft$/);
  // A Vault app: the Vault's password here first.
  await page.evaluate(async () => { const l = await import('./lib/hidden-lock.js'); await l.setPassword('heron42'); l.lock(); });
  await ask('open magic');
  const lock = page.getByRole('form', { name: 'Vault password' }); await lock.waitFor();
  await lock.getByLabel('Vault password').fill('nope'); await lock.getByRole('button', { name: 'Unlock' }).click(); await lock.getByText('That\'s not it.').waitFor();
  await lock.getByLabel('Vault password').fill('heron42'); await lock.getByRole('button', { name: 'Unlock' }).click();
  await page.waitForURL(/#\/magic/);
  assert.deepEqual(errors, []);
  await context.close();
});
