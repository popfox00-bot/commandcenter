// Sell (`npm run test:web`): "Airpods" typed, the version picked from chips, the details filled in (some for you), a
// site picked, and the listing written in that site's look: title within its limit, description, item specifics,
// disclosures, Copy, Rewrite, tones, the step-by-step guide ticked; kept as a draft after a reload.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, resolve, extname } from 'node:path';
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';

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

test('Sell: Airpods → Pro 2 (USB-C) → details → eBay listing (copied, rewritten, guide ticked) → Etsy warns; a draft after a reload', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const page = await context.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`${origin}${BASE}index.html#/sell`);
  const box = page.getByRole('searchbox', { name: 'What are you selling?' }); await box.waitFor();
  await box.fill('Airpods');
  await page.locator('.sl-hit', { hasText: 'AirPods' }).first().click();
  await page.getByRole('heading', { name: 'Which AirPods?' }).waitFor();
  assert.ok(await page.getByRole('button', { name: '4 ANC' }).count() && await page.getByRole('button', { name: 'Pro 1' }).count(), 'the versions to pick from');
  await page.getByRole('button', { name: 'Pro 2 (USB-C)' }).first().click();
  // Details: the catalog's filled in; the rest asked.
  const known = page.locator('.sl-known'); await known.waitFor();
  assert.match(await known.textContent(), /Connector\s*USB-C/);
  assert.match(await page.locator('.sl-need').textContent(), /Still needed: Condition, Which parts/);
  await page.locator('#sl-f-condition').selectOption('good'); await page.locator('#sl-f-both').selectOption('Both earbuds and case');
  await page.getByText('Cleaned and disinfected').click(); await page.getByLabel('Original box').check();
  await page.locator('#sl-f-flaws').fill('light scuffs on the case');
  assert.equal(await page.locator('.sl-need').textContent(), 'All set.');
  await page.getByRole('button', { name: /Next: where to sell/ }).click();
  assert.match(await page.locator('.sl-site.sl-m-ebay').textContent(), /Best fit/);
  await page.locator('.sl-site.sl-m-ebay').click();
  // The listing, in eBay's look.
  await page.getByRole('heading', { name: 'eBay', level: 2 }).waitFor();
  const title = page.getByRole('textbox', { name: 'Title' });
  assert.equal(await title.inputValue(), 'Apple AirPods Pro (2nd generation) with MagSafe Case (USB-C) w/ Box');
  assert.match(await page.locator('.sl-block', { hasText: 'Title' }).locator('.sl-count').textContent(), /^67 \/ 80$/);
  const desc = page.getByRole('textbox', { name: 'Description' });
  assert.match(await desc.inputValue(), /HIGHLIGHTS[\s\S]*Light scuffs on the case\.[\s\S]*Worn in the ear before: cleaned and disinfected\./);
  assert.match(await page.locator('.sl-cond').textContent(), /Condition on eBay\s*Used/);
  assert.match(await page.locator('.sl-specs').textContent(), /BrandApple.*ModelAirPods Pro \(2nd generation\)/);
  await page.getByRole('button', { name: 'Copy the title' }).click();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), await title.inputValue(), 'copied');
  const before = await desc.inputValue();
  await page.getByRole('button', { name: /Rewrite/ }).click();
  await page.waitForFunction((b) => document.querySelector('textarea[aria-label="Description"]').value !== b, before);
  await page.getByRole('radio', { name: 'Friendly' }).click();
  assert.match(await page.getByRole('textbox', { name: 'Description' }).inputValue(), /my Apple AirPods/);
  await page.getByLabel('Done: Photos').check();
  assert.match(await page.getByRole('link', { name: /Check sold prices on eBay/ }).getAttribute('href'), /^https:\/\/www\.ebay\.com\/sch\/i\.html\?_nkw=.*LH_Sold=1/);
  // Etsy: its own look, and a warning (AirPods aren't handmade or vintage).
  await page.getByRole('button', { name: 'Etsy', pressed: false }).click();
  await page.getByRole('heading', { name: 'Etsy', level: 2 }).waitFor();
  assert.match(await page.getByRole('alert').textContent(), /handmade items, vintage items at least 20 years old/);
  assert.ok(await page.locator('.sl-tag').count() > 0, 'Etsy tags');
  // Kept: a draft after a reload, with the guide's tick.
  await page.waitForTimeout(500); await page.reload();
  await page.getByRole('tab', { name: /Drafts · 1/ }).click().catch(async () => { const { pickTab } = await import('./menu-kit.js'); await pickTab(page, { name: /Drafts · 1/ }); });
  await page.locator('.sl-draft', { hasText: 'AirPods Pro (2nd generation)' }).getByRole('button').first().click();
  await page.getByRole('heading', { name: 'Etsy', level: 2 }).waitFor();
  await page.getByRole('button', { name: 'eBay', pressed: false }).click();
  assert.ok(await page.getByLabel('Done: Photos').isChecked(), 'the guide\'s tick kept');
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('cc.sell')));
  assert.equal(stored.drafts[0].values.condition, 'good');
  assert.deepEqual(errors, []); await context.close();
});

test('Sell: not in the catalog: a kind picked, its details asked, a listing for Facebook Marketplace', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const page = await context.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`${origin}${BASE}index.html#/sell`);
  await page.getByRole('searchbox', { name: 'What are you selling?' }).fill('zorblax widget');
  await page.getByText('Not in the catalog').waitFor();
  await page.getByRole('combobox', { name: 'What kind of thing' }).selectOption('furniture');
  await page.locator('#sl-f-condition').selectOption('good'); await page.locator('#sl-f-brand').fill('West Elm'); await page.locator('#sl-f-model').fill('Mid-Century Dresser');
  await page.locator('#sl-f-dims').fill('56 x 18 x 34 in'); await page.getByText('Local pickup only').click();
  await page.getByRole('button', { name: /Next: where to sell/ }).click();
  assert.match(await page.locator('.sl-site.sl-m-facebook').textContent(), /Best fit/);
  await page.locator('.sl-site.sl-m-facebook').click();
  assert.equal(await page.getByRole('textbox', { name: 'Title' }).inputValue(), 'West Elm Mid-Century Dresser');
  assert.match(await page.getByRole('textbox', { name: 'Description' }).inputValue(), /Local pickup only: please bring help to load it\.[\s\S]*Pickup only\./);
  assert.match(await page.locator('.sl-cond').textContent(), /Used – Good/);
  assert.deepEqual(errors, []); await context.close();
});
