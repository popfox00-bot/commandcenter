// Face ID (passkeys) as well as the passwords: the hidden area, Socials and Encrypted Notes, on a virtual authenticator (a
// phone's Face ID stand-in). With the passkey's own secret (prf), Face ID alone opens Socials and it can sync;
// without it, Socials opens and its password is asked for only to sync. The passwords keep working. And
// Settings → Storage: bars against this device's limit and your Drive's.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, resolve, extname } from 'node:path';
import { chromium } from 'playwright';
import { fakeSavedFiles } from './fake-saved-files.js';

const WEB = resolve(import.meta.dirname, '../../web');
const BASE = '/commandcenter/web/';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json' };
let server; let browser; let origin;
before(async () => {
  server = createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const rel = path.startsWith(BASE) ? path.slice(BASE.length) || 'index.html' : null;
    try { res.writeHead(200, { 'content-type': TYPES[extname(rel)] ?? 'application/octet-stream' }).end(await readFile(join(WEB, rel))); } catch { res.writeHead(404).end(); }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  origin = `http://localhost:${server.address().port}`; // (passkeys need a name, not an IP address)
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined });
});
after(async () => { await browser?.close(); server?.close(); });

/** A page with a Face ID stand-in (`prf`: whether its passkeys can give the app a secret). */
async function faceIdPage({ prf = true, verified = true } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage(); const cdp = await ctx.newCDPSession(page);
  await cdp.send('WebAuthn.enable');
  const { authenticatorId } = await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: verified, automaticPresenceSimulation: true, hasPrf: prf } });
  return { ctx, page, cdp, authenticatorId };
}

test('Face ID opens the hidden area as well as its password; turned off, only the password', async () => {
  const { ctx, page, cdp, authenticatorId } = await faceIdPage();
  await page.goto(`${origin}${BASE}index.html#/hidden`);
  await page.getByLabel('New password').fill('secret1'); await page.getByLabel('The same again').fill('secret1');
  await page.getByRole('button', { name: 'Set password' }).click();
  await page.locator('.hid-welcome').waitFor();
  await page.getByRole('button', { name: 'Set up Face ID' }).click();
  await page.getByRole('button', { name: 'Turn off Face ID' }).waitFor();
  // Locked: Face ID opens it.
  await page.getByRole('button', { name: '🔒 Lock' }).click();
  await page.goto(`${origin}${BASE}index.html#/hidden`);
  await page.getByRole('button', { name: '🔓 Use Face ID' }).click();
  await page.locator('.hid-welcome').waitFor();
  // (A failed Face ID: not opened.)
  await page.getByRole('button', { name: '🔒 Lock' }).click();
  await cdp.send('WebAuthn.setUserVerified', { authenticatorId, isUserVerified: false });
  await page.goto(`${origin}${BASE}index.html#/hidden`);
  await page.getByRole('button', { name: '🔓 Use Face ID' }).click();
  await page.waitForTimeout(800);
  assert.equal(await page.locator('.hid-welcome').count(), 0, 'not opened by a failed Face ID');
  await cdp.send('WebAuthn.setUserVerified', { authenticatorId, isUserVerified: true });
  // The password still opens it; turning Face ID off removes the button.
  await page.getByLabel('Password').fill('secret1'); await page.getByRole('button', { name: 'Open' }).click();
  await page.locator('.hid-welcome').waitFor();
  await page.getByRole('button', { name: 'Turn off Face ID' }).click();
  await page.getByRole('button', { name: '🔒 Lock' }).click();
  await page.goto(`${origin}${BASE}index.html#/hidden`); await page.getByLabel('Password').waitFor();
  assert.equal(await page.getByRole('button', { name: '🔓 Use Face ID' }).count(), 0);
  await ctx.close();
});

for (const prf of [true, false]) {
  test(`Face ID opens Socials (${prf ? 'with prf: it can sync with no password' : 'without prf: the password asked for only to sync'})`, async () => {
    const { ctx, page } = await faceIdPage({ prf });
    await ctx.addInitScript(() => { try { sessionStorage.setItem('cc.hidden.open', '1'); } catch { /* private mode */ } }); // (Socials' accounts: in the Vault, open here)
    const URL_ = 'https://script.google.com/macros/s/test/exec';
    await ctx.addInitScript(([u]) => { localStorage.setItem('cc.savedFiles', JSON.stringify({ url: u, key: 'k'.repeat(24) })); }, [URL_]);
    // (Saved Files' script: the tests' shared stand-in; Socials' uploads counted, not Command Center's own layout file.)
    const fake = fakeSavedFiles({ apart: ['Layout.json'] }); await fake.route(ctx, URL_);
    const synced = () => fake.calls.filter((c) => c.action === 'upload' && c.folder !== 'Command Center').length;
    await page.goto(`${origin}${BASE}index.html#/socials/admin`);
    await page.getByLabel('Password', { exact: true }).fill('heron42'); await page.getByLabel('Password again').fill('heron42');
    await page.getByRole('button', { name: 'Set password' }).click();
    // (With Saved Files set up, Drive is looked in first (and the password's key made): a while on a busy machine.)
    await page.getByLabel('Username', { exact: true }).waitFor({ timeout: 60000 }); await page.getByLabel('Username', { exact: true }).fill('owner.me'); await page.getByRole('button', { name: 'Create account' }).click();
    await page.getByText('Your recovery key').waitFor({ timeout: 60000 }); await page.getByRole('button', { name: 'I\'ve saved it' }).click();
    await page.getByRole('button', { name: /Sync and password/ }).click();
    await page.getByRole('button', { name: 'Set up Face ID' }).click();
    await page.getByText(prf ? 'Face ID now opens Socials (and syncs).' : 'Face ID now opens Socials.', { exact: true }).waitFor();
    // Reloaded (the password forgotten): Face ID opens it.
    await page.reload();
    await page.getByRole('button', { name: '🔓 Use Face ID' }).click();
    await page.locator('.so-switch').waitFor();
    const before = synced();
    await page.getByRole('button', { name: /Sync and password/ }).click();
    if (prf) {
      await page.getByRole('button', { name: 'Sync now' }).click();
      await page.waitForFunction(() => /^Synced/.test(document.querySelector('.so-sync-msg')?.textContent ?? ''));
      assert.ok(synced() > before, 'synced with no password typed');
    } else {
      await page.getByText('Socials was opened with Face ID').waitFor();
      await page.getByLabel('Your Socials password').first().fill('heron42'); await page.getByRole('button', { name: 'Sync with it' }).click();
      await page.waitForFunction(() => /^Synced/.test(document.querySelector('.so-sync-msg')?.textContent ?? ''), null, { timeout: 20000 });
      assert.ok(synced() > before, 'synced once the password was given');
    }
    // Saved Files' character scanner: Face ID unlocks Socials there too (with prf, from a fresh start; without, once
    // the data's been unlocked this session, else it says the password's needed).
    // (Socials locked again, as a new session would be: its key and its open mark forgotten.)
    await page.evaluate(async () => { (await import('./apps/socials/socials-store.js')).lockData(); sessionStorage.removeItem('cc.socials.open'); });
    await page.goto(`${origin}${BASE}index.html#/files`); await page.reload(); await page.locator('#view-app').waitFor();
    const r = await page.evaluate(async () => { const S = await import('./tools/saved/scanner.js'); const before = !!(await (await import('./apps/socials/socials-store.js')).dataKey()); const res = await S.unlockSocialsFaceId(); const after = !!(await (await import('./apps/socials/socials-store.js')).dataKey()); return { before, ok: res.ok, reason: res.reason ?? '', after }; });
    assert.equal(r.before, false, 'locked again');
    if (prf) assert.deepEqual([r.ok, r.after], [true, true], 'Face ID unlocked Socials for the scanner');
    else { assert.equal(r.ok, false); assert.match(r.reason, /enter the password/); }
    await ctx.close();
  });
}

test('Settings → Storage: a bar against this device\'s limit (what makes it up), and your Drive\'s space', async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const URL_ = 'https://script.google.com/macros/s/test/exec';
  await ctx.addInitScript(([u]) => { localStorage.setItem('cc.savedFiles', JSON.stringify({ url: u, key: 'k'.repeat(24) })); }, [URL_]);
  await ctx.route(URL_, (route) => { const q = JSON.parse(route.request().postData()); route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(q.action === 'quota' ? { ok: true, used: 6 * 2 ** 30, limit: 15 * 2 ** 30 } : { ok: true }) }); });
  const page = await ctx.newPage();
  await page.goto(`${origin}${BASE}index.html#/settings`);
  await page.locator('summary', { hasText: 'Storage' }).click();
  const dev = page.getByRole('progressbar', { name: 'On this device' }); await dev.waitFor();
  assert.match(await dev.getAttribute('aria-valuetext'), / of .*\(.*%\)/);
  const drive = page.getByRole('progressbar', { name: 'Google Drive (Saved Files)' }); await drive.waitFor();
  assert.equal(await drive.getAttribute('aria-valuenow'), '40');
  assert.match(await page.locator('.st-limits').textContent(), /25 MB a file/);
  await ctx.close();
});

test('Game of Life Admin: no password in the app; the first Admin Login sets one (only its hash kept); Face ID offered, then asked for straight away at Admin Login; the password when it fails', async () => {
  const { ctx, page, cdp, authenticatorId } = await faceIdPage();
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  const src = await (await fetch(`${origin}${BASE}apps/gameoflife/index.html`)).text();
  assert.doesNotMatch(src, /ADMIN_PASSWORD|Cheese/i, 'no password in the page');
  const go = async () => {
    await page.goto(`${origin}${BASE}apps/gameoflife/index.html`); await page.locator('#settingsBtn').click();
    await page.getByRole('button', { name: 'Admin Login' }).click();
  };
  const sheet = page.getByRole('dialog', { name: 'Admin' });
  // First time: set it (two that don't match refused).
  await go();
  await sheet.getByRole('heading', { name: 'Set an Admin password' }).waitFor();
  await sheet.getByLabel('New password', { exact: true }).fill('moss42'); await sheet.getByLabel('New password again').fill('moss43');
  await sheet.getByRole('button', { name: 'Set password' }).click(); await sheet.getByText('The two don\'t match.').waitFor();
  await sheet.getByLabel('New password again').fill('moss42'); await sheet.getByRole('button', { name: 'Set password' }).click();
  // Signed in; Face ID offered: turned on.
  await sheet.getByRole('heading', { name: 'Use Face ID for Admin?' }).waitFor();
  await page.getByText('Admin Controls', { exact: true }).waitFor();
  await sheet.getByRole('button', { name: 'Turn on Face ID' }).click();
  await page.getByRole('button', { name: 'Turn off Face ID' }).waitFor();
  const kept = await page.evaluate(() => localStorage.getItem('cc.gol.admin'));
  assert.ok(kept && !kept.includes('moss42'), 'only a salted hash kept');
  // Next time: Admin Login asks for Face ID straight away, which signs in.
  await go();
  await page.getByText('Admin Controls', { exact: true }).waitFor();
  // Face ID failing: the password (a wrong one refused, the right one in), with Face ID there to try again.
  await cdp.send('WebAuthn.setUserVerified', { authenticatorId, isUserVerified: false });
  await go();
  await sheet.getByRole('heading', { name: 'Admin Login' }).waitFor();
  await sheet.getByRole('button', { name: '🔓 Use Face ID' }).waitFor();
  await sheet.getByLabel('Password', { exact: true }).fill('nope'); await sheet.getByRole('button', { name: 'Login' }).click();
  await sheet.getByText('Incorrect password.').waitFor();
  await sheet.getByLabel('Password', { exact: true }).fill('moss42'); await sheet.getByRole('button', { name: 'Login' }).click();
  await page.getByText('Admin Controls', { exact: true }).waitFor();
  // Face ID turned off: the next password sign-in offers it again; Not now stops asking.
  await cdp.send('WebAuthn.setUserVerified', { authenticatorId, isUserVerified: true });
  await page.getByRole('button', { name: 'Turn off Face ID' }).click();
  await go();
  await sheet.getByLabel('Password', { exact: true }).fill('moss42'); await sheet.getByRole('button', { name: 'Login' }).click();
  await sheet.getByRole('heading', { name: 'Use Face ID for Admin?' }).waitFor();
  await sheet.getByRole('button', { name: 'Not now' }).click();
  await go();
  await sheet.getByLabel('Password', { exact: true }).fill('moss42'); await sheet.getByRole('button', { name: 'Login' }).click();
  await page.getByText('Admin Controls', { exact: true }).waitFor();
  await page.waitForTimeout(400);
  assert.equal(await sheet.getByRole('heading', { name: 'Use Face ID for Admin?' }).count(), 0);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Admin on Home with Face ID set up for the Vault: 🔓 Use Face ID opens the Vault, no password typed', async () => {
  const { ctx, page } = await faceIdPage();
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${origin}${BASE}index.html`); await page.locator('.app-tile').first().waitFor();
  await page.evaluate(async () => {
    const l = await import('./lib/hidden-lock.js'); await l.setPassword('vault42');
    await (await import('./lib/passkey.js')).createPasskey('hidden', 'Vault'); l.lock();
  });
  await page.getByRole('button', { name: 'Admin' }).click();
  const dlg = page.getByRole('dialog', { name: 'Admin' });
  await dlg.getByRole('button', { name: '🔓 Use Face ID' }).click();
  await page.waitForURL(/#\/hidden$/); await page.locator('.vault-open').waitFor();
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Face ID unlocks Encrypted Notes (offered after the password is set); a failed Face ID falls back to the password', async () => {
  const { ctx, page, cdp, authenticatorId } = await faceIdPage();
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${origin}${BASE}index.html#/notes`);
  await page.getByRole('region', { name: 'Encrypted Notes' }).getByRole('button', { name: 'Set password' }).click();
  await page.getByLabel('Notes password', { exact: true }).fill('river42'); await page.getByLabel('Password again').fill('river42');
  await page.getByRole('button', { name: 'Set password' }).last().click();
  await page.getByRole('dialog', { name: 'Face ID for Encrypted Notes' }).getByRole('button', { name: 'Turn on Face ID' }).click();
  await page.getByRole('button', { name: 'Turn off Face ID' }).waitFor();
  await page.getByRole('button', { name: '+ Note' }).click();
  await page.fill('.nt-title', 'Safe code'); await page.fill('.nt-body', '4417');
  await page.getByRole('button', { name: '🔒 Encrypt' }).click(); await page.getByRole('button', { name: '🔒 Encrypted' }).waitFor();
  await page.getByRole('button', { name: '‹ Notes' }).click();
  await page.waitForTimeout(600);
  // After a reload: Unlock asks Face ID, which opens them.
  await page.reload(); await page.locator('.nt-card', { hasText: '🔒 Safe code' }).waitFor();
  await page.getByRole('button', { name: 'Unlock encrypted notes' }).click();
  await page.locator('.nt-card', { hasText: '🔓 Safe code' }).click();
  assert.equal(await page.inputValue('.nt-body'), '4417');
  await page.getByRole('button', { name: '‹ Notes' }).click();
  // A failed Face ID: the password is asked for (with Face ID offered again), and works.
  await page.getByRole('button', { name: 'Lock encrypted notes' }).click();
  await cdp.send('WebAuthn.setUserVerified', { authenticatorId, isUserVerified: false });
  await page.getByRole('button', { name: 'Unlock encrypted notes' }).click();
  const dlg = page.getByRole('dialog', { name: 'Unlock notes' });
  await dlg.getByRole('button', { name: '🙂 Use Face ID' }).waitFor();
  await dlg.getByLabel('Notes password', { exact: true }).fill('river42');
  await dlg.getByRole('button', { name: 'Unlock', exact: true }).click();
  await page.locator('.nt-card', { hasText: '🔓 Safe code' }).waitFor();
  // Turned off: Unlock asks for the password only.
  await page.getByRole('button', { name: 'Turn off Face ID' }).click();
  await page.getByRole('button', { name: '🙂 Turn on Face ID for encrypted notes' }).waitFor();
  await page.getByRole('button', { name: 'Lock encrypted notes' }).click();
  await page.getByRole('button', { name: 'Unlock encrypted notes' }).click();
  await page.getByRole('dialog', { name: 'Unlock notes' }).waitFor();
  assert.equal(await page.getByRole('button', { name: '🙂 Use Face ID' }).count(), 0);
  assert.deepEqual(errors, []);
  await ctx.close();
});
