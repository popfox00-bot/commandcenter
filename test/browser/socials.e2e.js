// Socials: behind its own password; make two accounts, post a photo from one, follow it from the other and
// see the post in that one's feed; like and comment; everything is still there after a reload (the password
// asked again); nothing is fetched from outside (but the Sports front's scores). With Saved Files set up: a second device opens the same
// Socials with the same password, encrypted in Drive, and changes go both ways.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASE, kit, photo, clip, fakeScript } from './socials-kit.js';
import { pickTab } from './menu-kit.js';

test('Socials on two devices: the same password opens the same Socials from Drive, encrypted there; a post on one reaches the other', async () => {
  const script = fakeScript(); const URL_ = 'https://script.google.com/macros/s/test/exec';
  const device = async () => {
    const ctx = await kit.browser.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.addInitScript(([u]) => { localStorage.setItem('cc.savedFiles', JSON.stringify({ url: u, key: 'k'.repeat(24) })); }, [URL_]);
    await ctx.route(URL_, async (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(script.handle(JSON.parse(route.request().postData()))) }));
    const page = await ctx.newPage(); await page.goto(`${kit.origin}${BASE}index.html#/socials/admin`);
    return { ctx, page };
  };
  // Device 1: a password (Drive has no Socials yet), an account, a post; sent to Drive, a recovery key shown once.
  const A = await device();
  await A.page.getByLabel('Password', { exact: true }).fill('heron42'); await A.page.getByLabel('Password again').fill('heron42');
  await A.page.getByRole('button', { name: 'Set password' }).click();
  await A.page.getByLabel('Username', { exact: true }).fill('maya'); await A.page.getByRole('button', { name: 'Create account' }).click();
  // (The recovery key comes with the first sync: before the post or after it, as it happens; it stays on screen until
  // "I've saved it", whatever's tapped meanwhile.)
  let key = '';
  const takeKey = async () => { key = await A.page.locator('.so-key').textContent(); await A.page.locator('.so-tabs button').nth(2).click({ timeout: 3000 }).catch(() => {}); assert.equal(await A.page.locator('.so-key').count(), 1, 'still shown after a tab was tapped'); await A.page.getByRole('button', { name: 'I\'ve saved it' }).click(); };
  await A.page.getByText('Welcome to your feed').or(A.page.getByText('Your recovery key')).first().waitFor();
  await A.page.waitForTimeout(800); if (await A.page.locator('.so-key').count()) await takeKey();
  await A.page.getByRole('button', { name: 'New post' }).first().click();
  await A.page.getByLabel('Photo or video').setInputFiles(await photo(A.page)); await A.page.getByRole('dialog', { name: 'Edit photo' }).getByRole('button', { name: 'Done' }).click(); await A.page.locator('.so-new-prev img').waitFor();
  await A.page.getByLabel('Caption').fill('From the first phone'); await A.page.getByRole('button', { name: 'Share' }).click();
  await A.page.locator('.so-post', { hasText: 'From the first phone' }).or(A.page.getByText('Your recovery key')).first().waitFor({ timeout: 30000 });
  if (!key) { await A.page.getByText('Your recovery key').waitFor({ timeout: 60000 }); await takeKey(); }
  assert.match(key, /^[A-Z2-9]{4}(-[A-Z2-9]{4}){7}$/);
  await A.page.getByRole('button', { name: 'Sync and password' }).click(); await A.page.getByRole('button', { name: 'Sync now' }).click();
  await A.page.waitForFunction(() => /^Synced/.test(document.querySelector('.so-sync-msg')?.textContent ?? '') && document.querySelector('.so-cloud')?.textContent === '☁');
  // (In Drive: only scrambled files, no caption, handle or photo readable.)
  assert.ok(script.files.some((f) => f.name === 'socials-data.ccs') && script.files.some((f) => /^socials-m-/.test(f.name)));
  const raw = script.files.filter((f) => f.name !== 'socials-key.json').map((f) => Buffer.from(f.data, 'base64').toString('latin1')).join('');
  assert.ok(!raw.includes('From the first phone') && !raw.includes('maya') && !raw.includes('JFIF'), 'encrypted in Drive');
  // Device 2: Socials found in Drive; a wrong password refused, the right one brings the account and post.
  const B = await device();
  await B.page.getByText('Your Socials is in your Drive').waitFor();
  await B.page.getByLabel('Password or recovery key').fill('wrong!');
  await B.page.getByRole('button', { name: 'Open' }).click(); await B.page.getByText('That doesn\'t open it.').waitFor();
  await B.page.getByLabel('Password or recovery key').fill('heron42'); await B.page.getByRole('button', { name: 'Open' }).click();
  // (The password's key made on this device (slow on purpose), then Drive's copy downloaded and opened: on a busy machine, a while.)
  // (If it never comes, what the second device shows instead is in the error, to see why.)
  await B.page.locator('.so-post', { hasText: 'From the first phone' }).waitFor({ timeout: 60000 }).catch(async (e) => {
    const seen = await B.page.locator('#app-host').innerText().catch(() => '(no page)');
    throw new Error(`${e.message}\n--- the second device shows ---\n${seen.slice(0, 1500)}`);
  });
  assert.ok(await B.page.locator('.so-pic img').evaluate((i) => i.complete && i.naturalWidth > 0), 'the photo came too');
  // Device 2 comments; device 1, syncing, sees it.
  await B.page.getByRole('button', { name: 'Comments', exact: true }).click();
  await B.page.getByLabel('Add a comment').fill('Seen on the second phone'); await B.page.getByRole('button', { name: 'Post', exact: true }).click();
  await B.page.getByRole('button', { name: 'Sync and password' }).click();
  // (An earlier "Synced" cleared first, so the wait is for this sync.)
  await B.page.evaluate(() => { const m = document.querySelector('.so-sync-msg'); if (m) m.textContent = ''; }); await B.page.getByRole('button', { name: 'Sync now' }).click();
  await B.page.waitForFunction(() => /^Synced/.test(document.querySelector('.so-sync-msg')?.textContent ?? '') && !document.querySelector('.so-cloud')?.textContent?.startsWith('⟳'));
  await A.page.getByRole('button', { name: 'Sync and password' }).click();
  // (An earlier "Synced" cleared first, so the wait is for this sync.)
  await A.page.evaluate(() => { const m = document.querySelector('.so-sync-msg'); if (m) m.textContent = ''; }); await A.page.getByRole('button', { name: 'Sync now' }).click();
  await A.page.waitForFunction(() => /^Synced/.test(document.querySelector('.so-sync-msg')?.textContent ?? '') && !document.querySelector('.so-cloud')?.textContent?.startsWith('⟳'));
  await A.page.getByRole('button', { name: 'Home' }).click();
  await A.page.getByRole('button', { name: 'Comments', exact: true }).click();
  await A.page.locator('.so-comment', { hasText: 'Seen on the second phone' }).waitFor({ timeout: 20000 });
  await A.ctx.close(); await B.ctx.close();
});

test('Socials: several photos and a video in one post (a carousel), and Reels shuffled, again on a pull down at the top', async () => {
  const page = await kit.browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(`${kit.origin}${BASE}index.html#/socials/admin`);
  await page.getByLabel('Password', { exact: true }).fill('heron42'); await page.getByLabel('Password again').fill('heron42');
  await page.getByRole('button', { name: 'Set password' }).click();
  await page.getByLabel('Username', { exact: true }).fill('owner.me'); await page.getByRole('button', { name: 'Create account' }).click();
  // Two photos picked at once (each through the editor), then a video added: three in one post.
  await page.getByRole('button', { name: 'New post' }).first().click();
  const p1 = await photo(page); const p2 = { ...(await photo(page)), name: 'b.png' };
  await page.getByLabel('Photo or video').setInputFiles([p1, p2]);
  for (let i = 0; i < 2; i++) {
    const d = page.getByRole('dialog', { name: 'Edit photo' }); await d.waitFor(); const h = await d.elementHandle();
    await d.getByRole('button', { name: 'Done' }).click(); await page.waitForFunction((e) => !e.isConnected, h);
  }
  await page.getByLabel('Add more photos or videos').setInputFiles(await clip(page));
  await page.locator('.so-mrow[data-status="ready"]').nth(2).waitFor();
  assert.equal(await page.locator('.so-mrow').count(), 3);
  await page.getByRole('button', { name: 'Remove 2' }).click();
  assert.equal(await page.locator('.so-mrow').count(), 2, 'one taken out');
  await page.getByLabel('Caption').fill('A day out'); await page.getByRole('button', { name: 'Share', exact: true }).click();
  const post = page.locator('.so-post', { hasText: 'A day out' }); await post.waitFor();
  assert.equal(await post.locator('.so-slide').count(), 2, 'a carousel of two');
  assert.equal(await post.locator('.so-count').textContent(), '1/2');
  await post.locator('.so-carousel').evaluate((t) => { t.scrollLeft = t.clientWidth; t.dispatchEvent(new Event('scroll')); });
  await page.waitForFunction(() => document.querySelector('.so-count')?.textContent === '2/2');
  assert.equal(await post.locator('.so-slide').nth(1).locator('video').count(), 1, 'the video second');
  // Reels: six videos; the order shuffled, and shuffled again on a pull down at the top.
  for (let i = 0; i < 5; i++) {
    await page.getByRole('button', { name: 'New post' }).first().click();
    await page.getByLabel('Photo or video').setInputFiles(await clip(page)); await page.locator('.so-new-prev video').first().waitFor();
    await page.getByLabel('Caption').fill(`Reel ${i}`); await page.getByRole('button', { name: 'Share', exact: true }).click();
    await page.locator('.so-reel').first().waitFor();
  }
  const order = () => page.locator('.so-reel').evaluateAll((els) => els.map((e) => e.dataset.post));
  const first = await order(); assert.equal(first.length, 5, 'only posts that start with a video');
  let changed = false;
  for (let t = 0; t < 4 && !changed; t++) {
    const box = await page.locator('.so-reels').boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + 30); await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2, box.y + 200, { steps: 8 }); await page.mouse.up();
    await page.getByText('Shuffled').first().waitFor();
    const now = await order(); assert.deepEqual([...now].sort(), [...first].sort(), 'the same reels'); changed = now.join() !== first.join();
  }
  assert.ok(changed, 'a new order after pulling down');
  await page.close();
});

test('Socials: each file shown loading then ready; reordered by dragging (or ↑ ↓); Edit post adds, removes and reorders; the Owner tagged in new posts; 3 comments generated at once', async () => {
  const page = await kit.browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${kit.origin}${BASE}index.html#/socials/admin`);
  await page.getByLabel('Password', { exact: true }).fill('heron42'); await page.getByLabel('Password again').fill('heron42');
  await page.getByRole('button', { name: 'Set password' }).click();
  await page.getByLabel('Username', { exact: true }).fill('owner.me'); await page.getByRole('button', { name: 'Create account' }).click();
  for (const h of ['amy', 'bo', 'cy']) {
    await page.locator('.so-switch').click(); await page.getByRole('button', { name: '+ Add New' }).click();
    await page.getByLabel('Username', { exact: true }).fill(h); await page.getByRole('button', { name: 'Create account' }).click();
  }
  // As cy (not the Owner): a video and a photo; each listed with its status, then ready.
  await page.getByRole('button', { name: 'New post' }).first().click();
  await page.getByLabel('Photo or video').setInputFiles([await clip(page), { ...(await photo(page)), name: 'pic.png' }]);
  await page.locator('.so-mrow').nth(1).waitFor();
  assert.match(await page.locator('.so-mrow').nth(1).textContent(), /pic\.png/);
  await page.getByRole('dialog', { name: 'Edit photo' }).getByRole('button', { name: 'Done' }).click();
  await page.locator('.so-mrow[data-status="ready"]').nth(1).waitFor({ timeout: 20000 });
  assert.match(await page.locator('.so-mrow').first().textContent(), /Video.*Ready ✓/);
  // The photo moved first: by its handle, dragged up.
  const handle = page.locator('.so-mrow').nth(1).locator('.drag-handle'); const hb = await handle.boundingBox();
  await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2); await page.mouse.down();
  await page.mouse.move(hb.x + hb.width / 2, hb.y - 60, { steps: 6 }); await page.mouse.up();
  assert.match(await page.locator('.so-mrow').first().textContent(), /1\. Photo/);
  assert.match(await page.getByRole('button', { name: /^👤 Tag/ }).textContent(), /1/, 'the Owner tagged already');
  // ✨ Suggest caption: made from the photo (read on the phone), with hashtags; again for another.
  await page.getByRole('button', { name: '✨ Suggest caption' }).click();
  // (A caption suggested: with its hashtags when the photo's read in time; on a busy machine reading it can run out of
  // time (15 s), and the caption comes without them. Either is a suggestion.)
  await page.waitForFunction(() => document.querySelector('.so-suggest')?.textContent === '✨ Suggest caption' && document.querySelector('textarea[aria-label="Caption"]')?.value.trim().length > 3, null, { timeout: 60000 });
  await page.getByLabel('Caption').fill('Trip to Denver #mountains');
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  const post = page.locator('.so-post', { hasText: 'Trip to Denver' }).first(); await post.waitFor();
  assert.match(await post.textContent(), /owner\.me/, 'the Owner tagged');
  assert.equal(await post.locator('.so-slide').first().locator('img').count(), 1, 'the photo first');
  // Edit post: a photo added, the video removed, the new photo moved up (↑ on its handle).
  await post.getByRole('button', { name: /More|Post options|⋯/ }).first().click();
  await page.getByRole('button', { name: /Edit/ }).first().click();
  await page.locator('.so-mrow').nth(1).waitFor();
  await page.getByLabel('Add more photos or videos').setInputFiles({ ...(await photo(page)), name: 'new.png' });
  await page.getByRole('dialog', { name: 'Edit photo' }).getByRole('button', { name: 'Done' }).click();
  await page.locator('.so-mrow[data-status="ready"]').nth(2).waitFor();
  await page.getByRole('button', { name: 'Remove 2' }).click();
  await page.locator('.so-mrow').nth(1).locator('.drag-handle').focus(); await page.keyboard.press('ArrowUp');
  assert.match(await page.locator('.so-mrow').first().textContent(), /new\.png/);
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  const edited = page.locator('.so-post', { hasText: 'Trip to Denver' }).first(); await edited.waitFor();
  assert.equal(await edited.locator('.so-slide').count(), 2, 'two photos now');
  assert.equal(await edited.locator('video').count(), 0, 'the video gone');
  // As the Owner: 3 comments at once, each from a different account.
  await page.locator('.so-switch').click(); await page.getByRole('button', { name: 'Use @owner.me (Owner)' }).click();
  await page.getByRole('button', { name: 'Search' }).click(); await page.locator('.so-grid .so-tile').first().click();
  await page.getByRole('button', { name: 'Generate 3 comments' }).click();
  await page.locator('.so-comment:not(.so-reply)').nth(2).waitFor();
  const comments = await page.locator('.so-comment:not(.so-reply)').allTextContents();
  assert.equal(new Set(comments).size, comments.length, 'all different');
  // (Its account's answers to them: none the same.)
  await page.waitForTimeout(500); const answers = (await page.locator('.so-comment.so-reply').allTextContents()).map((t) => t.replace(/\s*@\S+/, ''));
  assert.equal(new Set(answers).size, answers.length, `its answers all different: ${answers.join(' | ')}`);
  assert.deepEqual(errors, []);
  await page.close();
});

test('Socials: ✓ Accept All in Messages accepts every collab request at once', async () => {
  const page = await kit.browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(`${kit.origin}${BASE}index.html#/socials/admin`);
  await page.getByLabel('Password', { exact: true }).fill('heron42'); await page.getByLabel('Password again').fill('heron42');
  await page.getByRole('button', { name: 'Set password' }).click();
  await page.getByLabel('Username', { exact: true }).fill('owner.me'); await page.getByRole('button', { name: 'Create account' }).click();
  await page.locator('.so-switch').click(); await page.getByRole('button', { name: '+ Add New' }).click(); await page.getByLabel('Username', { exact: true }).fill('pal'); await page.getByRole('button', { name: 'Create account' }).click();
  await page.locator('.so-switch').click(); await page.getByRole('button', { name: 'Use @owner.me (Owner)' }).click();
  for (const cap of ['One together', 'Two together']) {
    await page.getByRole('button', { name: 'New post' }).first().click();
    await page.getByLabel('Photo or video').setInputFiles(await photo(page)); await page.getByRole('dialog', { name: 'Edit photo' }).getByRole('button', { name: 'Done' }).click();
    await page.locator('.so-new-prev img').waitFor(); await page.getByLabel('Caption').fill(cap);
    await page.getByRole('button', { name: /^🤝 Collab/ }).click();
    await page.getByRole('group', { name: 'Collab' }).getByRole('button', { name: 'Collab with @pal' }).click();
    await page.getByRole('button', { name: 'Share', exact: true }).click(); await page.locator('.so-post', { hasText: cap }).first().waitFor();
  }
  await page.locator('.so-switch').click(); await page.getByRole('button', { name: 'Use @pal' }).click();
  await page.getByRole('button', { name: /^Messages/ }).first().click();
  const bar = page.getByRole('group', { name: 'Collab requests' });
  assert.match(await bar.textContent(), /2 collab requests.*@owner\.me/);
  assert.match(await page.getByRole('button', { name: /^Messages/ }).first().getAttribute('aria-label'), /unread/);
  await bar.getByRole('button', { name: 'Accept All' }).click();
  assert.equal(await page.getByRole('group', { name: 'Collab requests' }).count(), 0, 'none left');
  assert.equal(await page.getByRole('button', { name: /^Messages/ }).first().getAttribute('aria-label'), 'Messages', 'their notifications cleared');
  assert.equal(await page.locator('.so-badge-inline').count(), 0, 'no unread chats');
  await page.getByRole('button', { name: /Chat with @owner\.me/ }).click();
  assert.equal(await page.getByText('You accepted: it\'s on your profile').count(), 2);
  await page.getByRole('button', { name: 'Back', exact: true }).click(); await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button', { name: 'Profile' }).click();
  assert.equal(await page.locator('.so-grid .so-tile').count(), 2, 'both on pal\'s profile');
  await page.close();
});

test('Socials\' Sports front: a nationally televised NFL game coming up (📺 Primetime); each team\'s players\' stats in a final, by the minimums set in its settings', async () => {
  const page = await kit.browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  const T = (id, abbr, name, short, color) => ({ id, abbreviation: abbr, displayName: name, shortDisplayName: short, color, alternateColor: 'ffffff' });
  const LAR = T('14', 'LAR', 'Los Angeles Rams', 'Rams', '003594'); const GB = T('9', 'GB', 'Green Bay Packers', 'Packers', '204e32');
  const DEN = T('7', 'DEN', 'Denver Broncos', 'Broncos', 'fb4f14'); const KC = T('12', 'KC', 'Kansas City Chiefs', 'Chiefs', 'e31837');
  const lead = (name, who, value) => ({ name, shortDisplayName: name.slice(0, 4).toUpperCase(), leaders: [{ displayValue: value, athlete: { shortName: who.replace(/^(\w)\w*\s/, '$1. '), displayName: who } }] });
  const game = (id, state, date, home, away, hs, as, extra = {}) => ({ id, date, competitions: [{ status: { type: { state, completed: state === 'post', shortDetail: state === 'post' ? 'Final' : '8:20 PM' } }, broadcasts: extra.broadcasts ?? [], headlines: [], leaders: [], competitors: [
    { homeAway: 'home', team: home, score: hs, records: [{ summary: '8-3' }], leaders: state === 'post' ? [lead('passingYards', 'Bo Nix', '22/30, 264 YDS, 2 TD'), lead('receivingYards', 'Courtland Sutton', '6 REC, 98 YDS, 1 TD')] : [] }, { homeAway: 'away', team: away, score: as, records: [{ summary: '7-4' }], leaders: [] }] }] });
  const A = (who, stats, pos) => ({ athlete: { shortName: who, position: { abbreviation: pos } }, stats });
  const box = { boxscore: { players: [
    { team: { id: '7' }, statistics: [{ name: 'passing', labels: ['C/ATT', 'YDS', 'AVG', 'TD', 'INT'], athletes: [A('B. Nix', ['22/30', '264', '8.8', '2', '0'], 'QB')] }, { name: 'rushing', labels: ['CAR', 'YDS', 'AVG', 'TD', 'LONG'], athletes: [A('J. Dobbins', ['16', '81', '5.1', '1', '19'], 'RB')] }, { name: 'receiving', labels: ['REC', 'YDS', 'AVG', 'TD', 'LONG'], athletes: [A('C. Sutton', ['6', '98', '16', '1', '41'], 'WR'), A('E. Engram', ['2', '18', '9', '0', '11'], 'TE')] }] },
    { team: { id: '12' }, statistics: [{ name: 'passing', labels: ['C/ATT', 'YDS', 'AVG', 'TD', 'INT'], athletes: [A('P. Mahomes', ['25/38', '241', '6.3', '1', '1'], 'QB')] }, { name: 'receiving', labels: ['REC', 'YDS', 'AVG', 'TD', 'LONG'], athletes: [A('T. Kelce', ['7', '64', '9.1', '0', '18'], 'TE')] }] }] },
    injuries: [{ team: { id: '7' }, injuries: [{ status: 'Out', athlete: { displayName: 'Marvin Mims Jr.', position: { abbreviation: 'WR' } } }, { status: 'Questionable', athlete: { displayName: 'Courtland Sutton' } }] }, { team: { id: '9' }, injuries: [{ status: 'Out', athlete: { displayName: 'Jordan Love', position: { abbreviation: 'QB' } } }] }] };
  await page.route('https://site.api.espn.com/**', (r) => {
    const u = r.request().url();
    const body = u.includes('/nfl/summary') ? box
      : u.includes('/nfl/scoreboard') ? { events: [game('500', 'post', new Date(Date.now() - 5 * 3600e3).toISOString(), DEN, KC, '27', '20'), game('501', 'pre', new Date(Date.now() + 4 * 3600e3).toISOString(), GB, LAR, null, null, { broadcasts: [{ market: 'national', names: ['NBC'] }] }), game('502', 'pre', new Date(Date.now() + 4 * 3600e3).toISOString(), DEN, KC, null, null, { broadcasts: [{ market: 'home', names: ['KDVR'] }] })] }
        : { events: [] };
    r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
  });
  await page.goto(`${kit.origin}${BASE}index.html#/socials`);
  const prime = page.locator('.sp-post[data-id="nfl:501"]'); await prime.waitFor();
  assert.match(await prime.locator('.sp-state').textContent(), /PRIMETIME/); assert.equal(await prime.locator('.sp-tv').textContent(), '📺 NBC');
  assert.match(await prime.locator('.sp-caption').textContent(), /Rams at Packers, .* on NBC\./);
  assert.equal(await page.locator('.sp-post[data-id="nfl:502"]').count(), 0, 'a local-TV game: not until it starts');
  // (Not started: who's out, from the injury report.)
  // (Its post is drawn again once the report's in: scrolled to, whichever copy is there.)
  const into = (sel) => page.evaluate((q) => document.querySelector(q)?.scrollIntoView({ block: 'center' }), sel);
  await into('.sp-post[data-id="nfl:501"]'); await prime.locator('.sp-out').first().waitFor({ timeout: 8000 });
  assert.match(await prime.locator('.sp-out-box').textContent(), /Injury report.*Packers.*🚫 OUT: Jordan Love \(QB\)/);
  await pickTab(page, { name: /Primetime/ });
  assert.deepEqual(await page.locator('.sp-post').evaluateAll((l) => l.map((x) => x.dataset.id)), ['nfl:501']);
  await pickTab(page, { name: /All/ });
  // The final: each team's players over the minimums.
  const fin = page.locator('.sp-post[data-id="nfl:500"]'); await into('.sp-post[data-id="nfl:500"]');
  await fin.locator('.sp-pl-team').first().waitFor({ timeout: 8000 });
  const den = fin.locator('.sp-pl-team', { hasText: 'Broncos' });
  assert.match(await den.textContent(), /B\. Nix QB22\/30, 264 pass yds, 2 TD/); assert.match(await den.textContent(), /C\. Sutton WR6 rec, 98 rec yds, 1 TD/);
  assert.doesNotMatch(await den.textContent(), /Engram/, '18 receiving yards: under 25');
  assert.match(await fin.locator('.sp-pl-team', { hasText: 'Chiefs' }).textContent(), /T\. Kelce/);
  assert.match(await den.locator('.sp-out').textContent(), /🚫 OUT: Marvin Mims Jr\. \(WR\)/, 'out, not the questionable');
  // Leaders by their full names, never cut off.
  const who = fin.locator('.sp-lwho', { hasText: 'Courtland Sutton' }); await who.waitFor();
  assert.ok(await who.evaluate((e) => e.scrollWidth <= e.clientWidth + 1 && getComputedStyle(e).textOverflow !== 'ellipsis'), 'the whole name shows');
  // Settings: receiving yards at least 70: Kelce's 64 out, Sutton's 98 still in.
  await page.getByRole('button', { name: 'Settings' }).click();
  // (No Admin in the settings (the accounts are Private Socials, in the Vault); rebounds, stocks and 3-pointers among the minimums.)
  assert.equal(await page.locator('.sp-sheet-card').getByRole('button', { name: /Admin/ }).count(), 0);
  for (const l of ['rebounds', 'stocks (steals + blocks)', '3-pointers made']) assert.equal(await page.getByLabel(`Least ${l} to show`).count(), 1, l);
  await page.getByLabel('Least receiving yards to show').fill('70'); await page.getByLabel('Least receiving yards to show').dispatchEvent('change');
  await page.getByRole('button', { name: 'Close' }).click();
  assert.doesNotMatch(await fin.locator('.sp-pl-team', { hasText: 'Chiefs' }).textContent(), /Kelce/);
  assert.match(await fin.locator('.sp-pl-team', { hasText: 'Broncos' }).textContent(), /Sutton/);
  assert.deepEqual(errors, []);
  await page.close();
});

test('Socials settings: the language slider (Tame → Explicit) kept; AI replies say plainly when the device can\'t run them; face recognition switch', async () => {
  const page = await kit.browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${kit.origin}${BASE}index.html#/socials/admin`);
  await page.getByLabel('Password', { exact: true }).fill('heron42'); await page.getByLabel('Password again').fill('heron42');
  await page.getByRole('button', { name: 'Set password' }).click();
  await page.getByLabel('Username', { exact: true }).fill('owner.me'); await page.getByRole('button', { name: 'Create account' }).click();
  await page.locator('.so-sync, [aria-label*="Sync"]').first().click();
  const slider = page.getByLabel('Language: tame to explicit'); await slider.waitFor();
  assert.equal(await slider.inputValue(), '0'); assert.match(await page.locator('.so-level-name').textContent(), /Tame/);
  await slider.fill('3'); assert.match(await page.locator('.so-level-name').textContent(), /Adult/);
  assert.equal(await page.evaluate(() => localStorage.getItem('cc.socials.level')), '3');
  await slider.fill('4'); assert.match(await page.locator('.so-level-name').textContent(), /Explicit/);
  assert.match(await page.locator('.so-level-note').textContent(), /Celebrity accounts stay at Adult/);
  await page.locator('.so-ai:not(.so-tts) p[aria-live]').filter({ hasText: /Not available on this device|Not downloaded/ }).waitFor();
  assert.ok(await page.getByText('Recognize faces in new posts').count() === 1);
  assert.deepEqual(errors, []);
  await page.close();
});

test('Socials: replies to comments: the post\'s account answers a comment on its post in a thread under it (in its own voice); Reply under a comment answers it; the Owner\'s posts left for you', async () => {
  const page = await kit.browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${kit.origin}${BASE}index.html#/socials/admin`);
  await page.getByLabel('Password', { exact: true }).fill('heron42'); await page.getByLabel('Password again').fill('heron42');
  await page.getByRole('button', { name: 'Set password' }).click();
  await page.getByLabel('Username', { exact: true }).fill('owner.me'); await page.getByRole('button', { name: 'Create account' }).click();
  await page.locator('.so-switch').click(); await page.getByRole('button', { name: '+ Add New' }).click(); await page.getByLabel('Username', { exact: true }).fill('amy'); await page.getByRole('button', { name: 'Create account' }).click();
  // A post from amy.
  await page.getByRole('button', { name: 'New post' }).first().click();
  await page.getByLabel('Photo or video').setInputFiles(await photo(page)); await page.getByRole('dialog', { name: 'Edit photo' }).getByRole('button', { name: 'Done' }).click();
  await page.locator('.so-mrow[data-status="ready"]').first().waitFor();
  await page.getByLabel('Caption').fill('Pizza night in Denver');
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  await page.locator('.so-post').first().waitFor();
  // The Owner comments on it: amy answers, under it.
  await page.locator('.so-switch').click(); await page.getByRole('button', { name: 'Use @owner.me (Owner)' }).click();
  const postId = await page.evaluate(async () => { const { loadState } = await import('./apps/socials/socials-store.js'); const { state } = await loadState(); return state.posts.find((p) => p.caption.startsWith('Pizza'))?.id; });
  assert.ok(postId);
  await page.getByRole('button', { name: 'Search' }).click(); await page.getByLabel('Search accounts').fill('amy');
  await page.locator('.so-person', { hasText: 'amy' }).locator('.so-person-main').click(); await page.locator('.so-tile').first().click();
  await page.getByLabel('Add a comment').fill('where is this?? looks amazing');
  await page.getByRole('button', { name: 'Post', exact: true }).click();
  // (Her automatic comments get answers too: this is hers to mine, found by what it answers.)
  const comments = () => page.evaluate(async (id) => { const { loadState } = await import('./apps/socials/socials-store.js'); const { state } = await loadState(); return state.posts.find((x) => x.id === id).comments.map((c) => ({ id: c.id, re: c.re ?? null, text: c.text, by: c.by })); }, postId);
  let mine; let answer;
  // (Answered a few seconds later: waited for by the clock, a minute at most, however busy the machine.)
  for (const until = Date.now() + 60_000; !answer && Date.now() < until;) { const cs = await comments(); mine = cs.find((c) => c.text === 'where is this?? looks amazing'); answer = cs.find((c) => c.re === mine?.id); if (!answer) await page.waitForTimeout(250); }
  if (!answer) console.log('no answer yet:', JSON.stringify(await comments()));
  assert.ok(answer, 'amy answers my comment'); assert.match(answer.text, /denv/i, 'where: from her caption (in her voice: Denverrr!!)');
  const reply = page.locator('.so-comment.so-reply', { hasText: answer.text }).first(); await reply.waitFor();
  assert.match(await reply.textContent(), /^amy /);
  // Reply under amy's answer: in the same thread.
  await reply.getByRole('button', { name: 'Reply to @amy' }).click();
  assert.equal(await page.getByRole('textbox', { name: 'Reply to @amy' }).inputValue(), '@amy ');
  await page.getByRole('textbox', { name: 'Reply to @amy' }).fill('@amy need to go!!');
  await page.getByRole('button', { name: 'Post', exact: true }).click();
  await page.locator('.so-comment.so-reply', { hasText: 'need to go!!' }).waitFor();
  const st = await comments();
  assert.deepEqual(st.filter((c) => c.re === mine.id).map((c) => c.text).sort(), [answer.text, '@amy need to go!!'].sort(), 'her answer and mine, both under my comment');
  assert.deepEqual(errors, []);
  await page.close();
});

test('Socials chat: the whole screen, its header at the top and the box at the bottom; the page itself never scrolls; the latest messages in sight', async () => {
  const page = await kit.browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${kit.origin}${BASE}index.html#/socials/admin`);
  await page.getByLabel('Password', { exact: true }).fill('heron42'); await page.getByLabel('Password again').fill('heron42');
  await page.getByRole('button', { name: 'Set password' }).click();
  await page.getByLabel('Username', { exact: true }).fill('owner.me'); await page.getByRole('button', { name: 'Create account' }).click();
  await page.locator('.so-switch').click(); await page.getByRole('button', { name: '+ Add New' }).click(); await page.getByLabel('Username', { exact: true }).fill('amy'); await page.getByRole('button', { name: 'Create account' }).click();
  await page.locator('.so-switch').click(); await page.getByRole('button', { name: 'Use @owner.me (Owner)' }).click();
  await page.getByRole('button', { name: 'Messages' }).first().click(); await page.getByRole('button', { name: 'Message @amy' }).click();
  for (let i = 1; i <= 14; i++) { await page.getByLabel('Message', { exact: true }).fill(`message number ${i}`); await page.getByRole('button', { name: 'Send', exact: true }).click(); }
  await page.locator('.so-bubble:not(.mine):not(.so-typing)').first().waitFor({ timeout: 10000 });
  await page.getByLabel('Message', { exact: true }).focus();
  const box = await page.evaluate(() => { const w = document.querySelector('.so-chat-wrap').getBoundingClientRect(); const head = document.querySelector('.so-chat-wrap .so-back').getBoundingClientRect(); const bar = document.querySelector('.so-chat-bar').getBoundingClientRect(); const list = document.querySelector('.so-chat'); return { top: w.top, bottom: w.bottom, head: head.top, bar: bar.bottom, vh: innerHeight, scrollY, scrolled: list.scrollHeight - list.scrollTop - list.clientHeight }; });
  assert.ok(Math.abs(box.top) < 1 && Math.abs(box.bottom - box.vh) < 1, `the whole screen: ${JSON.stringify(box)}`);
  assert.ok(box.head >= 0 && box.head < 80, 'its header at the top, in sight');
  assert.ok(Math.abs(box.bar - box.vh) < 1, 'the box at the bottom');
  assert.equal(box.scrollY, 0, 'the page itself not scrolled');
  assert.ok(box.scrolled < 40, 'the latest messages in sight');
  // The keyboard up (the visible part of the screen shorter): the chat fits what's left, header and box both in sight.
  await page.setViewportSize({ width: 390, height: 450 }); await page.waitForTimeout(200);
  const kb = await page.evaluate(() => ({ head: document.querySelector('.so-chat-wrap .so-back').getBoundingClientRect().top, bar: document.querySelector('.so-chat-bar').getBoundingClientRect().bottom, vh: visualViewport.height, last: document.querySelector('.so-chat').lastElementChild.getBoundingClientRect().bottom, barTop: document.querySelector('.so-chat-bar').getBoundingClientRect().top }));
  assert.ok(kb.head >= 0 && Math.abs(kb.bar - kb.vh) < 1 && kb.last <= kb.barTop + 1, `fits above the keyboard: ${JSON.stringify(kb)}`);
  await page.setViewportSize({ width: 390, height: 844 });
  // Leaving the chat: the page as it was.
  await page.getByRole('button', { name: 'Back', exact: true }).first().click();
  assert.equal(await page.evaluate(() => document.documentElement.classList.contains('so-chat-open')), false);
  assert.deepEqual(errors, []);
  await page.close();
});

test('Socials chat looks: 🎨 a theme for one chat (its bubbles and background change; other chats keep the usual look), a wallpaper of your own, back to the usual', async () => {
  const page = await kit.browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${kit.origin}${BASE}index.html#/socials/admin`);
  await page.getByLabel('Password', { exact: true }).fill('heron42'); await page.getByLabel('Password again').fill('heron42');
  await page.getByRole('button', { name: 'Set password' }).click();
  await page.getByLabel('Username', { exact: true }).fill('owner.me'); await page.getByRole('button', { name: 'Create account' }).click();
  for (const h of ['amy', 'ben']) { await page.locator('.so-switch').click(); await page.getByRole('button', { name: '+ Add New' }).click(); await page.getByLabel('Username', { exact: true }).fill(h); await page.getByRole('button', { name: 'Create account' }).click(); await page.getByText('Welcome to your feed').or(page.locator('.so-post').first()).first().waitFor(); }
  await page.locator('.so-switch').click(); await page.getByRole('button', { name: 'Use @owner.me (Owner)' }).click();
  await page.getByRole('button', { name: 'Messages' }).first().click(); await page.getByRole('button', { name: 'Message @amy' }).click();
  await page.getByLabel('Message', { exact: true }).fill('hey!'); await page.getByRole('button', { name: 'Send', exact: true }).click();
  const mineBg = () => page.locator('.so-bubble.mine').first().evaluate((b) => getComputedStyle(b).backgroundImage + getComputedStyle(b).backgroundColor);
  const usual = await mineBg();
  await page.getByRole('button', { name: 'Chat theme and wallpaper' }).click();
  const dlg = page.getByRole('dialog', { name: 'Chat look' });
  await dlg.getByRole('radio', { name: '🖤 Mono' }).click();
  assert.equal(await dlg.getByRole('radio', { name: '🖤 Mono' }).getAttribute('aria-checked'), 'true');
  await page.waitForFunction(() => document.querySelector('.so-chat-wrap')?.classList.contains('so-themed'));
  assert.notEqual(await mineBg(), usual);
  assert.match(await page.locator('.so-chat').evaluate((c) => getComputedStyle(c).backgroundColor), /rgb\(17, 17, 17\)/);
  // A wallpaper of your own: behind this chat.
  await dlg.getByLabel('Choose a picture for Chat wallpaper').setInputFiles(await photo(page)); await page.getByRole('dialog', { name: 'Chat wallpaper' }).getByRole('button', { name: 'Done' }).click();
  await page.waitForFunction(() => document.querySelector('.so-chat')?.classList.contains('so-wallpaper'));
  await dlg.getByRole('button', { name: 'Close' }).click();
  // Another chat keeps the usual look.
  await page.getByRole('button', { name: 'Back' }).click(); await page.getByRole('button', { name: 'Message @ben' }).click();
  await page.locator('.so-chat-bar').waitFor();
  assert.equal(await page.locator('.so-chat-wrap.so-themed').count(), 0); assert.equal(await page.locator('.so-chat.so-wallpaper').count(), 0);
  // Back to amy's: still Mono (kept); then the usual again.
  await page.getByRole('button', { name: 'Back' }).click(); await page.getByRole('button', { name: /Chat with @amy/ }).click();
  await page.waitForFunction(() => document.querySelector('.so-chat-wrap')?.classList.contains('so-themed'));
  await page.getByRole('button', { name: 'Chat theme and wallpaper' }).click();
  await page.getByRole('dialog', { name: 'Chat look' }).getByRole('radio', { name: 'Usual' }).click();
  await page.waitForFunction(() => !document.querySelector('.so-chat-wrap')?.classList.contains('so-themed'));
  assert.deepEqual(errors, []);
  await page.close();
});
