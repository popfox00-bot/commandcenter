// Socials, more of its browser tests (split from socials.e2e.js so they run alongside it): part 2.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { BASE, kit, photo, clip, fakeScript } from './socials-kit.js';

test('Socials: accounts, a post, following, the feed, likes and comments, kept after a reload, all local', async () => {
  const page = await kit.browser.newPage({ viewport: { width: 390, height: 844 } });
  const outside = []; page.on('request', (r) => { if (!r.url().startsWith(kit.origin) && !r.url().startsWith('blob:') && !r.url().startsWith('data:') && !r.url().startsWith('https://site.api.espn.com/')) outside.push(r.url()); });
  // (The Sports front's scores: answered here, no games.)
  await page.route('https://site.api.espn.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"events":[]}' }));
  await page.goto(`${kit.origin}${BASE}index.html`);
  await page.locator('.app-name', { hasText: 'Socials' }).click();
  // It opens to its Sports front; the accounts are behind ⚙ → Admin.
  await page.locator('.sp-feed').waitFor();
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Admin' }).click();
  // Its own password, set the first time.
  await page.getByLabel('Password', { exact: true }).fill('heron42');
  await page.getByLabel('Password again').fill('heron42');
  await page.getByRole('button', { name: 'Set password' }).click();
  // The first account.
  await page.getByLabel('Username', { exact: true }).fill('Maya.Shoots');
  await page.getByLabel('Name', { exact: true }).fill('Maya');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.getByText('Welcome to your feed').waitFor();
  assert.match(await page.locator('.so-switch').textContent(), /maya\.shoots/, 'the handle cleaned up, in use');
  // A post from it.
  await page.getByRole('button', { name: 'New post' }).first().click();
  await page.getByLabel('Photo or video').setInputFiles(await photo(page));
  await page.getByRole('dialog', { name: 'Edit photo' }).getByRole('button', { name: 'Done' }).click();
  await page.locator('.so-new-prev img').waitFor();
  await page.getByLabel('Caption').fill('Sunset at the pier');
  await page.getByRole('button', { name: 'Share' }).click();
  await page.locator('.so-post').first().waitFor();
  assert.match(await page.locator('.so-post .so-caption').textContent(), /maya\.shoots Sunset at the pier/);
  // A second account: its feed is empty until it follows the first.
  await page.locator('.so-switch').click();
  await page.getByRole('button', { name: '+ Add New' }).click();
  await page.getByLabel('Username', { exact: true }).fill('jordan');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.getByText('Welcome to your feed').waitFor();
  assert.equal(await page.locator('.so-post').count(), 0, 'nothing followed yet');
  await page.getByRole('button', { name: 'Search' }).click();
  await page.getByLabel('Search accounts').fill('maya');
  await page.locator('.so-person', { hasText: 'maya.shoots' }).getByRole('button', { name: 'Follow' }).click();
  await page.locator('.so-person', { hasText: 'maya.shoots' }).getByRole('button', { name: 'Following' }).waitFor();
  await page.getByRole('button', { name: 'Home' }).click();
  await page.locator('.so-post').first().waitFor();
  assert.match(await page.locator('.so-post .so-caption').textContent(), /Sunset at the pier/, 'the followed account\'s post in the feed');
  // Like it and comment, as jordan.
  await page.getByRole('button', { name: 'Like', exact: true }).click();
  await page.getByText('1 like').waitFor();
  await page.getByRole('button', { name: 'Comments', exact: true }).click();
  await page.getByLabel('Add a comment').fill('Gorgeous!');
  await page.getByRole('button', { name: 'Post', exact: true }).click();
  await page.locator('.so-comment', { hasText: 'jordan Gorgeous!' }).waitFor();
  // (Saved: the comment written to the phone's storage before the page goes.)
  await page.waitForFunction(() => new Promise((res) => { const r = indexedDB.open('command-center'); r.onsuccess = () => { const g = r.result.transaction('kv').objectStore('kv').get('cc.socials'); g.onsuccess = () => res(!!g.result?.posts?.some((p) => p.comments.some((c) => c.text === 'Gorgeous!'))); g.onerror = () => res(false); }; r.onerror = () => res(false); }));
  // A reload: the accounts, who follows whom, the post, its like and comment all still there.
  await page.reload();
  // (The Sports front again; ⚙ → Admin; asked for the password again: a wrong one refused, the right one opens it.)
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Admin' }).click();
  await page.getByLabel('Password', { exact: true }).fill('nope');
  await page.getByRole('button', { name: 'Open' }).click();
  await page.getByText('Wrong password.').waitFor();
  assert.equal(await page.locator('.so-post').count(), 0, 'nothing shown while locked');
  await page.getByLabel('Password', { exact: true }).fill('heron42');
  await page.getByRole('button', { name: 'Open' }).click();
  await page.locator('.so-post').first().waitFor();
  assert.match(await page.locator('.so-switch').textContent(), /jordan/);
  assert.match(await page.locator('.so-likes').textContent(), /1 like/);
  assert.match(await page.locator('.so-post').textContent(), /jordan Gorgeous!/);
  assert.ok(await page.locator('.so-pic img').evaluate((i) => i.complete && i.naturalWidth > 0), 'the photo, kept on the phone');
  // Maya's profile: 1 post, 1 follower.
  await page.locator('.so-post-head .so-handle').click();
  assert.match(await page.locator('.so-stats').textContent(), /1posts1followers0following/);
  assert.deepEqual(outside, [], 'nothing fetched from outside');
  await page.close();
});

test('Socials: stories (new posts, on their circle), drafts, pinning, Recently deleted, comments on new posts, hashtags, and a zip of an account', async () => {
  const ctx = await kit.browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
  const page = await ctx.newPage();
  await page.goto(`${kit.origin}${BASE}index.html#/socials/admin`);
  await page.getByLabel('Password', { exact: true }).fill('heron42'); await page.getByLabel('Password again').fill('heron42');
  await page.getByRole('button', { name: 'Set password' }).click();
  await page.getByLabel('Username', { exact: true }).fill('owner.me'); await page.getByRole('button', { name: 'Create account' }).click();
  for (const h of ['ann', 'ben', 'cat']) { await page.locator('.so-switch').click(); await page.getByRole('button', { name: '+ Add New' }).click(); await page.getByLabel('Username', { exact: true }).fill(h); await page.getByRole('button', { name: 'Create account' }).click(); }
  await page.locator('.so-switch').click(); await page.getByRole('button', { name: 'Use @owner.me (Owner)' }).click();
  const newPhoto = async (cap, { draft = false } = {}) => {
    await page.getByRole('button', { name: 'New post' }).first().click();
    await page.getByLabel('Photo or video').setInputFiles(await photo(page)); await page.getByRole('dialog', { name: 'Edit photo' }).getByRole('button', { name: 'Done' }).click();
    await page.locator('.so-new-prev img').waitFor(); await page.getByLabel('Caption').fill(cap);
    await page.getByRole('button', { name: draft ? 'Save as draft' : 'Share', exact: true }).click();
  };
  // A draft: not shared; then opened and shared.
  await newPhoto('Sunset at the #beach', { draft: true });
  await page.getByRole('tab', { name: /Drafts \(1\)/ }).waitFor();
  await page.getByRole('button', { name: 'Home' }).click();
  assert.equal(await page.locator('.so-post').count(), 0, 'a draft isn\'t in the feed');
  await page.getByRole('button', { name: 'Profile' }).click(); await page.getByRole('tab', { name: /Drafts/ }).click();
  await page.getByRole('button', { name: /^Draft by owner\.me/ }).click();
  assert.equal(await page.getByLabel('Caption').inputValue(), 'Sunset at the #beach');
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  const post = page.locator('.so-post', { hasText: 'Sunset at the' }); await post.waitFor();
  // (Three of the other accounts said something nice.)
  assert.equal(await post.locator('.so-comment').count(), 2, 'two shown in the feed');
  assert.match(await post.getByRole('button', { name: 'View all 3 comments' }).textContent(), /3/);
  // The hashtag: a link to its posts.
  await post.getByRole('button', { name: '#beach' }).click();
  await page.getByText('1 post', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Search' }).click(); await page.getByLabel('Search accounts and hashtags').fill('#bea');
  await page.getByRole('button', { name: /#beach/ }).waitFor();
  // A second post; pin the first: first on the profile, 📌.
  await page.getByRole('button', { name: 'Home' }).click();
  await newPhoto('Second one');
  await page.locator('.so-post', { hasText: 'Sunset at the' }).getByRole('button', { name: 'Post options' }).click();
  await page.getByRole('button', { name: 'Pin to profile' }).click();
  await page.getByRole('button', { name: 'Profile' }).click();
  assert.match(await page.locator('.so-grid .so-tile').first().getAttribute('aria-label'), /\(pinned\): Sunset/);
  // Stories: the Owner's ring; tapping their circle opens them; as seen after.
  await page.getByRole('button', { name: 'Home' }).click();
  await page.getByRole('button', { name: "@owner.me's story, new" }).click();
  const sv = page.getByRole('dialog', { name: 'Stories' }); await sv.waitFor();
  assert.equal(await sv.locator('.so-sv-bar').count(), 2, 'both posts of today');
  await sv.getByRole('button', { name: 'Next' }).click(); await sv.getByRole('button', { name: 'Close' }).click();
  await page.getByRole('button', { name: "@owner.me's story" }).waitFor();
  assert.equal(await page.getByRole('button', { name: "@owner.me's story, new" }).count(), 0, 'seen');
  // Delete → Recently deleted (7 days) → restored.
  await page.locator('.so-post', { hasText: 'Second one' }).getByRole('button', { name: 'Post options' }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await page.getByText('Deleted: in Recently deleted for 7 days').waitFor();
  assert.equal(await page.locator('.so-post', { hasText: 'Second one' }).count(), 0);
  await page.getByRole('button', { name: /Sync and password/ }).click();
  await page.getByText('Recently deleted (1)').waitFor(); assert.match(await page.locator('.so-trash-row').textContent(), /7 days left/);
  await page.getByRole('button', { name: "Restore @owner.me's post" }).click();
  await page.getByRole('button', { name: 'Home' }).click(); await page.locator('.so-post', { hasText: 'Second one' }).waitFor();
  // A zip of the Owner's photos (each post's file and a list of captions).
  await page.getByRole('button', { name: 'Profile' }).click();
  const dl = page.waitForEvent('download'); await page.getByRole('button', { name: "Download @owner.me's photos and videos" }).click();
  const file = await dl; assert.equal(file.suggestedFilename(), 'owner.me-socials.zip');
  const bytes = await readFile(await file.path());
  const names = []; for (let i = 0; i + 30 < bytes.length; i++) if (bytes.readUInt32LE(i) === 0x04034b50) { const n = bytes.readUInt16LE(i + 26); names.push(bytes.subarray(i + 30, i + 30 + n).toString()); }
  assert.equal(names.filter((n) => /\.(jpg|png)$/.test(n)).length, 2, `two photos: ${names}`); assert.ok(names.includes('captions.txt'));
  await ctx.close();
});

test('Socials: 🔖 saved posts (in your own Saved tab), and views counted (feed, a post opened from a profile, once per account while the app\'s open)', async () => {
  const page = await kit.browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(`${kit.origin}${BASE}index.html#/socials/admin`);
  await page.getByLabel('Password', { exact: true }).fill('heron42'); await page.getByLabel('Password again').fill('heron42');
  await page.getByRole('button', { name: 'Set password' }).click();
  await page.getByLabel('Username', { exact: true }).fill('owner.me'); await page.getByRole('button', { name: 'Create account' }).click();
  await page.getByRole('button', { name: 'New post' }).first().click();
  await page.getByLabel('Photo or video').setInputFiles(await photo(page)); await page.getByRole('dialog', { name: 'Edit photo' }).getByRole('button', { name: 'Done' }).click();
  await page.locator('.so-new-prev img').waitFor(); await page.getByLabel('Caption').fill('Worth keeping'); await page.getByRole('button', { name: 'Share', exact: true }).click();
  const post = page.locator('.so-post', { hasText: 'Worth keeping' }); await post.waitFor();
  // (Seen in the feed for a second: one view.)
  await post.locator('.so-views').waitFor({ timeout: 8000 });
  assert.match(await post.locator('.so-views').textContent(), /1 view$/);
  // Saved: in the Saved tab.
  await post.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByText('Saved (your profile → 🔖)').waitFor();
  await page.getByRole('button', { name: 'Profile' }).click(); await page.getByRole('tab', { name: 'Saved' }).click();
  assert.equal(await page.locator('.so-grid .so-tile').count(), 1);
  // Opened again by the same account: not counted again; by another account: counted.
  await page.locator('.so-grid .so-tile').first().click();
  assert.match(await page.locator('.so-views').textContent(), /1 view$/, 'the same account, once');
  await page.locator('.so-switch').click(); await page.getByRole('button', { name: '+ Add New' }).click(); await page.getByLabel('Username', { exact: true }).fill('pal'); await page.getByRole('button', { name: 'Create account' }).click();
  await page.getByRole('button', { name: 'Search' }).click(); await page.locator('.so-grid .so-tile').first().click();
  assert.match(await page.locator('.so-views').textContent(), /2 views$/, 'another account: counted');
  // (pal's Saved: their own, empty.)
  await page.getByRole('button', { name: 'Profile' }).click(); await page.getByRole('tab', { name: 'Saved' }).click();
  assert.equal(await page.locator('.so-grid .so-tile').count(), 0);
  await page.close();
});

test('Socials: Tag and Collab folded and alphabetical, collab tags too; # Community hashtags by use; the account list by unread then last used; ✨ generated comments and DM replies (Owner only)', async () => {
  const page = await kit.browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(`${kit.origin}${BASE}index.html#/socials/admin`);
  await page.getByLabel('Password', { exact: true }).fill('heron42'); await page.getByLabel('Password again').fill('heron42');
  await page.getByRole('button', { name: 'Set password' }).click();
  await page.getByLabel('Username', { exact: true }).fill('owner.me'); await page.getByRole('button', { name: 'Create account' }).click();
  for (const h of ['zed', 'amy', 'mo']) { await page.locator('.so-switch').click(); await page.getByRole('button', { name: '+ Add New' }).click(); await page.getByLabel('Username', { exact: true }).fill(h); await page.getByRole('button', { name: 'Create account' }).click(); }
  await page.locator('.so-switch').click(); await page.getByRole('button', { name: 'Use @owner.me (Owner)' }).click();
  // Two posts with hashtags: #beach twice, #sun once.
  const newPhoto = async (cap) => {
    await page.getByRole('button', { name: 'New post' }).first().click();
    await page.getByLabel('Photo or video').setInputFiles(await photo(page)); await page.getByRole('dialog', { name: 'Edit photo' }).getByRole('button', { name: 'Done' }).click();
    await page.locator('.so-new-prev img').waitFor(); await page.getByLabel('Caption').fill(cap);
  };
  await newPhoto('Waves #beach #sun 🌊'); await page.getByRole('button', { name: 'Share', exact: true }).click(); await page.locator('.so-post', { hasText: 'Waves' }).first().waitFor();
  await newPhoto('Again #beach'); await page.getByRole('button', { name: 'Share', exact: true }).click(); await page.locator('.so-post', { hasText: 'Again' }).first().waitFor();
  await newPhoto('Pizza night 🍕');
  assert.equal(await page.getByRole('group', { name: 'Tag people' }).count(), 0, 'folded until opened');
  await page.getByRole('button', { name: /^👤 Tag/ }).click();
  assert.deepEqual(await page.getByRole('group', { name: 'Tag people' }).getByRole('button').allTextContents(), ['@amy', '@mo', '@zed'], 'alphabetical');
  await page.getByRole('button', { name: /^# Community/ }).click();
  assert.deepEqual((await page.getByRole('group', { name: 'Hashtags used before' }).getByRole('button').allTextContents()).map((t) => t.split(' ')[0]), ['#beach', '#sun'], 'the most used first');
  await page.getByRole('group', { name: 'Hashtags used before' }).getByRole('button', { name: /#sun/ }).click();
  assert.equal(await page.getByLabel('Caption').inputValue(), 'Pizza night 🍕 #sun');
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  // ✨ Generate comment on the post (as @mo, picked).
  const post = page.locator('.so-post', { hasText: 'Pizza night' }).first(); await post.waitFor();
  await post.getByRole('button', { name: 'Comments', exact: true }).click();
  await page.getByLabel('Comment as').selectOption({ label: '@mo' });
  await page.getByRole('button', { name: 'Generate 1 comment' }).click();
  await page.locator('.so-comment', { hasText: 'mo' }).first().waitFor();
  // DMs: the Owner writes to amy; amy answers by herself (typing… first), to what was said.
  await page.getByRole('button', { name: 'Messages' }).first().click();
  await page.getByRole('button', { name: 'Message @amy' }).click();
  await page.getByLabel('Message', { exact: true }).fill('Thank you so much! 🎉'); await page.getByRole('button', { name: 'Send', exact: true }).click();
  await page.getByLabel('@amy is typing').waitFor();
  assert.equal(await page.getByRole('button', { name: /Generate reply/ }).count(), 0, 'a reply on its way: no button');
  // (Its reply: one message or two; all in once "typing" is gone.)
  const theirs = page.locator('.so-bubble:not(.mine):not(.so-typing)');
  const settled = async () => { await page.waitForFunction(() => !document.querySelector('.so-typing'), null, { timeout: 12000 }); return (await theirs.allTextContents()).join(' '); };
  await theirs.first().waitFor({ timeout: 8000 });
  assert.match(await settled(), /Anytime|Of course|Always|problem|welcome|Aww|Yay|Love|amazing|No way|OMG|really/i);
  // And from the conversation: asked back, it answers about itself.
  const before = await theirs.count();
  await page.getByLabel('Message', { exact: true }).fill('how are you?'); await page.getByRole('button', { name: 'Send', exact: true }).click();
  await page.waitForFunction((n) => document.querySelectorAll('.so-bubble:not(.mine):not(.so-typing)').length > n, before, { timeout: 8000 });
  await settled();
  assert.match((await theirs.allTextContents()).slice(before).join(' '), /good|great|not bad|chilling|gym|dinner|movie|home|coffee|working|cleaning|walk|phone/i);
  // The account list: last used first (mo was made last, then amy (just replied), then zed)…
  const order = async () => (await page.locator('.so-person-main').evaluateAll((l) => l.map((e) => e.getAttribute('aria-label')))).map((t) => t.replace(/^Use @/, '').replace(/ \(Owner\)$/, ''));
  await page.getByRole('button', { name: 'Back', exact: true }).first().click(); // (a chat fills the screen: back to switch accounts)
  await page.locator('.so-switch').click();
  assert.deepEqual(await order(), ['owner.me', 'mo', 'amy', 'zed']);
  // …but one with an unread message goes to the top (below the Owner).
  await page.getByRole('button', { name: 'Use @owner.me (Owner)' }).click();
  await page.getByRole('button', { name: 'Messages' }).first().click(); await page.getByRole('button', { name: 'Message @zed' }).click();
  await page.getByLabel('Message', { exact: true }).fill('hi zed'); await page.getByRole('button', { name: 'Send', exact: true }).click();
  await page.getByRole('button', { name: 'Back', exact: true }).first().click();
  await page.locator('.so-switch').click();
  // (Zed's unread counted once the message is saved: on a slow machine, a moment later; the list opened again till then.)
  for (let t = Date.now(); Date.now() - t < 10000 && (await order()).join() !== 'owner.me,zed,mo,amy';) { await page.keyboard.press('Escape'); await page.waitForTimeout(300); if (!(await page.locator('.so-person-main').count())) await page.locator('.so-switch').click(); }
  assert.deepEqual(await order(), ['owner.me', 'zed', 'mo', 'amy']);
  await page.getByRole('button', { name: 'Use @amy' }).click(); await page.locator('.so-switch').click();
  assert.deepEqual(await order(), ['owner.me', 'zed', 'amy', 'mo'], 'used: amy up');
  // As mo, no Generate buttons (the Owner only).
  await page.getByRole('button', { name: 'Use @mo' }).click();
  await page.getByRole('button', { name: 'Search' }).click(); await page.locator('.so-grid .so-tile').first().click();
  await page.locator('.so-post').first().waitFor();
  assert.equal(await page.getByRole('button', { name: /^Generate \d comment/ }).count(), 0);
  await page.close();
});

test('Socials opens to its Sports front: games as posts in team colors (final, live), filtered by league, updated as games go on; Admin leads to the accounts', async () => {
  const page = await kit.browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  const team = (abbr, name, short, color, alt) => ({ abbreviation: abbr, displayName: name, shortDisplayName: short, color, alternateColor: alt });
  const L = (name, short, who, v) => ({ name, shortDisplayName: short, leaders: [{ displayValue: v, athlete: { shortName: who } }] });
  const ev = (id, state, detail, hs, as, home, away, extra = {}) => ({ id, date: new Date(Date.now() - 3600e3).toISOString(), competitions: [{ status: { type: { state, completed: state === 'post', shortDetail: detail } }, headlines: [], broadcasts: extra.bc ?? [], leaders: extra.leaders ?? [], competitors: [
    { homeAway: 'home', team: home, score: hs, records: [{ summary: '12-5' }], leaders: extra.hl ?? [] }, { homeAway: 'away', team: away, score: as, records: [{ summary: '10-7' }], leaders: [] }] }] });
  const DEN = team('DEN', 'Denver Nuggets', 'Nuggets', '0e2240', 'fec524'); const LAL = team('LAL', 'Los Angeles Lakers', 'Lakers', '552583', 'fdb927');
  let nbaState = 'in';
  await page.route('https://site.api.espn.com/**', (r) => {
    const u = r.request().url();
    const ymd = (d) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    const today = ymd(new Date()); const yest = ymd(new Date(Date.now() - 86400e3));
    const body = u.includes('/nba/') && u.endsWith(`dates=${today}`) ? { events: [nbaState === 'in' ? ev('1', 'in', '3rd 4:12', '78', '71', DEN, LAL, { hl: [L('points', 'PTS', 'N. Jokic', '24')], bc: [{ market: 'national', names: ['ESPN'] }, { market: 'home', names: ['Altitude'] }] }) : ev('1', 'post', 'Final', '112', '104', DEN, LAL, { hl: [L('points', 'PTS', 'N. Jokic', '34')] })] }
      : u.includes('/nhl/') && u.endsWith(`dates=${yest}`) ? { events: [ev('2', 'post', 'Final/SO', '3', '2', team('COL', 'Colorado Avalanche', 'Avalanche', '6f263d', '236192'), team('DAL', 'Dallas Stars', 'Stars', '006847', '8f8f8c'))] }
      : { events: [] };
    r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
  });
  await page.goto(`${kit.origin}${BASE}index.html#/socials`);
  const nba = page.locator('.sp-post[data-id="nba:1"]');
  await nba.waitFor();
  assert.match(await nba.locator('.sp-state').textContent(), /LIVE · 3rd 4:12/);
  assert.equal(await nba.locator('.sp-tv').textContent(), '📺 ESPN, Altitude', 'where it\'s on: TV and streaming');
  assert.match(await nba.locator('.sp-caption').textContent(), /Lakers 71, Nuggets 78/);
  const bg = await nba.locator('.sp-card').evaluate((c) => c.style.background);
  assert.match(bg, /rgb\(85, 37, 131\).*rgb\(14, 34, 64\)/, 'the two teams\' colors');
  assert.ok(await page.locator('.sp-post[data-id^="nhl:"]').count() >= 1, 'yesterday\'s NHL final');
  // Only the NHL.
  await page.getByRole('tab', { name: /NHL/ }).click();
  assert.equal(await page.locator('.sp-post[data-id^="nba:"]').count(), 0);
  await page.getByRole('tab', { name: /All/ }).click();
  // 📍 Area: Denver has both games (Nuggets, Avalanche); Dallas only the hockey; Los Angeles only the Lakers.
  const area = page.getByLabel('Area'); const ids = async () => (await page.locator('.sp-post').evaluateAll((a) => a.map((x) => x.dataset.id))).sort();
  await area.selectOption({ label: '📍 Denver' }); assert.deepEqual(await ids(), ['nba:1', 'nhl:2']);
  await area.selectOption({ label: '📍 Dallas–Fort Worth' }); assert.deepEqual(await ids(), ['nhl:2']);
  await area.selectOption({ label: '📍 Los Angeles' }); assert.deepEqual(await ids(), ['nba:1']);
  await area.selectOption({ label: '📍 Toronto' }); assert.match(await page.locator('.sp-empty').textContent(), /No Toronto games right now/);
  await page.getByRole('tab', { name: /All/ }).click(); assert.deepEqual(await ids(), ['nba:1', 'nhl:2']);
  // The game ends; on the next update its post is the final, with the stat leaders.
  nbaState = 'post';
  await page.getByRole('button', { name: 'Refresh' }).click();
  await page.waitForFunction(() => /FINAL/.test(document.querySelector('.sp-post[data-id="nba:1"] .sp-state')?.textContent ?? ''));
  assert.equal(await nba.locator('.sp-caption').textContent(), 'NBA Nuggets beat Lakers 112-104, behind N. Jokic\'s 34 PTS.');
  assert.match(await nba.locator('.sp-lteam', { hasText: 'Nuggets' }).textContent(), /PTS.*N\. Jokic.*34/);
  // Like.
  await nba.getByRole('button', { name: 'Like' }).click();
  assert.equal(await nba.getByRole('button', { name: 'Unlike' }).count(), 1);
  // ⚙ → Admin: Socials' own password, then the accounts.
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Admin' }).click();
  await page.getByLabel('Password', { exact: true }).waitFor();
  assert.equal(await page.locator('.sp-feed').count(), 0, 'the front gone');
  assert.deepEqual(errors, []);
  await page.close();
});

test('Socials: picking and posting a video never widens the page (nothing pushed off to the right, no zoom change)', async () => {
  const page = await kit.browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await page.goto(`${kit.origin}${BASE}index.html#/socials/admin`);
  await page.getByLabel('Password', { exact: true }).fill('heron42'); await page.getByLabel('Password again').fill('heron42');
  await page.getByRole('button', { name: 'Set password' }).click();
  await page.getByLabel('Username', { exact: true }).fill('owner.me'); await page.getByRole('button', { name: 'Create account' }).click();
  const widths = []; const measure = async (at) => widths.push([at, await page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth))]);
  await page.getByRole('button', { name: 'New post' }).first().click(); await measure('new');
  const v = { ...(await clip(page)), name: 'IMG_20261125_183455_very_long_icloud_drive_video_file_name_copy_2.webm' };
  await page.getByLabel('Photo or video').setInputFiles([v, { ...v, name: `B_${v.name}` }]);
  await page.locator('.so-mrow').first().waitFor(); await measure('loading');
  await page.locator('.so-mrow[data-status="ready"]').nth(1).waitFor({ timeout: 20000 }); await measure('ready');
  // (The preview held to its frame: inside the page's width, not over the buttons.)
  const vb = await page.locator('.so-new-prev video').boundingBox(); const fb = await page.locator('.so-new-prev').boundingBox();
  assert.ok(vb.x >= fb.x - 1 && vb.x + vb.width <= fb.x + fb.width + 1 && vb.y + vb.height <= fb.y + fb.height + 1, 'the video inside its frame');
  // (A video read from several of its frames: a caption suggested from them.)
  const frames = await page.evaluate(async () => { const { videoFrames } = await import('./apps/socials/socials-editor.js'); const v = document.querySelector('.so-new-prev video'); const b = await (await fetch(v.src)).blob(); return (await videoFrames(b)).length; });
  assert.ok(frames >= 2, `several frames (${frames})`);
  // (Auto-caption: written in from the video once it's read, while the caption's empty and untouched.)
  await page.locator('.so-autocap').waitFor({ timeout: 40000 });
  assert.ok((await page.getByLabel('Caption').inputValue()).length > 3, 'a caption written in');
  await page.getByRole('button', { name: '✨ Suggest caption' }).click();
  await page.waitForFunction(() => document.querySelector('textarea[aria-label="Caption"]')?.value.length > 3, null, { timeout: 30000 }); await measure('caption');
  await page.getByRole('button', { name: 'Share', exact: true }).click(); await measure('sharing');
  await page.locator('.so-reel').first().waitFor(); await measure('reels');
  await page.locator('.so-upbar', { hasText: 'Posted' }).waitFor(); await measure('posted');
  for (const [at, w] of widths) assert.ok(w <= 390, `${at}: the page is ${w}px wide`);
  await page.close();
});

test('backgrounds: a picture behind all of Socials, an account\'s own on its profile page; gone outside Socials', async () => {
  const page = await kit.browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${kit.origin}${BASE}index.html#/socials/admin`);
  await page.getByLabel('Password', { exact: true }).fill('heron42'); await page.getByLabel('Password again').fill('heron42');
  await page.getByRole('button', { name: 'Set password' }).click();
  await page.getByLabel('Username', { exact: true }).fill('owner.me'); await page.getByRole('button', { name: 'Create account' }).click();
  const layer = page.locator('.cc-bgimg');
  const bgOf = () => layer.evaluate((e) => (e.hidden ? '' : e.style.backgroundImage));
  await page.locator('.so-sync, [aria-label*="Sync"]').first().click();
  await page.getByLabel('Choose a picture for Socials background').setInputFiles(await photo(page)); await page.getByRole('dialog', { name: 'Socials background' }).getByRole('button', { name: 'Done' }).click();
  await page.waitForFunction(() => !document.querySelector('.cc-bgimg')?.hidden);
  const app = await bgOf(); assert.match(app, /^url\("blob:/);
  // The Owner's profile: its own picture there.
  await page.getByRole('button', { name: 'Profile' }).click();
  await page.getByRole('button', { name: 'Edit profile' }).click();
  await page.getByLabel('Choose a picture for Profile background').setInputFiles({ ...(await photo(page)), name: 'p.png' }); await page.getByRole('dialog', { name: 'Profile background' }).getByRole('button', { name: 'Done' }).click();
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: 'Done' }).click();
  await page.waitForFunction((a) => { const e = document.querySelector('.cc-bgimg'); return e && !e.hidden && e.style.backgroundImage !== a; }, app);
  assert.notEqual(await bgOf(), app, 'its own on the profile');
  await page.getByRole('button', { name: 'Home' }).first().click(); await page.waitForTimeout(200);
  // Out of Socials: none.
  await page.goto(`${kit.origin}${BASE}index.html#/clock`); await page.waitForTimeout(300);
  assert.equal(await layer.evaluate((e) => e.hidden), true);
  assert.deepEqual(errors, []);
  await page.close();
});

test('Socials is encrypted on the phone: nothing readable as kept; opened again with the password (and the new one after a change)', async () => {
  const page = await kit.browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${kit.origin}${BASE}index.html#/socials/admin`);
  await page.getByLabel('Password', { exact: true }).fill('heron42'); await page.getByLabel('Password again').fill('heron42');
  await page.getByRole('button', { name: 'Set password' }).click();
  await page.getByLabel('Username', { exact: true }).fill('secret.owner'); await page.getByRole('button', { name: 'Create account' }).click();
  await page.getByRole('button', { name: 'New post' }).first().click();
  await page.getByLabel('Photo or video').setInputFiles(await photo(page)); await page.getByRole('dialog', { name: 'Edit photo' }).getByRole('button', { name: 'Done' }).click();
  await page.locator('.so-mrow[data-status="ready"]').first().waitFor();
  await page.getByLabel('Caption', { exact: true }).fill('Top secret caption'); await page.getByRole('button', { name: 'Share', exact: true }).click();
  await page.locator('.so-post', { hasText: 'Top secret caption' }).waitFor();
  // As kept: nothing readable (no caption, no handle, the photo's bytes not a PNG).
  const kept = await page.evaluate(() => new Promise((res) => { const r = indexedDB.open('command-center'); r.onsuccess = () => { const st = r.result.transaction('kv').objectStore('kv'); const all = st.getAll(); const keys = st.getAllKeys(); all.onsuccess = () => keys.onsuccess = () => { const out = { text: false, png: false, plain: [] }; all.result.forEach((v, i) => { const k = String(keys.result[i]); if (!k.startsWith('cc.socials')) return; const bytes = v?.ct ?? v?.buf; const s = bytes ? new TextDecoder().decode(bytes) : JSON.stringify(v); if (/Top secret caption|secret\.owner/.test(s)) out.text = true; if (bytes && new Uint8Array(bytes).subarray(1, 4).every((b, j) => b === [80, 78, 71][j])) out.png = true; if ((k === 'cc.socials' || k.startsWith('cc.socials.m.')) && !v?.enc) out.plain.push(k); }); res(out); }; }; }));
  assert.deepEqual(kept, { text: false, png: false, plain: [] }, 'all of it encrypted');
  // Reopened (a new session): the password unlocks it.
  await page.evaluate(() => sessionStorage.clear()); await page.reload();
  await page.getByLabel('Password', { exact: true }).fill('heron42'); await page.getByRole('button', { name: 'Open' }).click();
  await page.locator('.so-post', { hasText: 'Top secret caption' }).waitFor();
  // The password changed: the new one opens it (the data as it was).
  await page.locator('.so-sync, [aria-label*="Sync"]').first().click();
  await page.getByLabel('Current password').fill('heron42'); await page.getByLabel('New password', { exact: true }).fill('falcon77'); await page.getByLabel('New password again').fill('falcon77');
  await page.getByRole('button', { name: 'Change password' }).click(); await page.waitForTimeout(800);
  await page.evaluate(() => sessionStorage.clear()); await page.reload();
  await page.getByLabel('Password', { exact: true }).fill('falcon77'); await page.getByRole('button', { name: 'Open' }).click();
  await page.locator('.so-post', { hasText: 'Top secret caption' }).waitFor();
  assert.deepEqual(errors, []);
  await page.close();
});

test('Socials read aloud: 🔊 on messages, comments and captions speaks in the account\'s voice; its Speaking voice and speed in Edit profile; new replies read aloud; natural voices offered as a download', async () => {
  const context = await kit.browser.newContext({ viewport: { width: 390, height: 844 } });
  // (The phone's speech, recorded: what's said, in which voice, how fast.)
  await context.addInitScript(() => {
    const voices = [{ voiceURI: 'v-sam', name: 'Samantha', lang: 'en-US', localService: true }, { voiceURI: 'v-dan', name: 'Daniel', lang: 'en-GB', localService: true }, { voiceURI: 'v-net', name: 'Online Voice', lang: 'en-US', localService: false }];
    globalThis.__said = [];
    // (What the audio player is given to play, and how long each is.)
    globalThis.__clips = []; const play0 = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () { const el = this; el.addEventListener('loadedmetadata', () => globalThis.__clips.push({ secs: el.duration }), { once: true }); return play0.call(this); };
    globalThis.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
    Object.defineProperty(globalThis, 'speechSynthesis', { value: { getVoices: () => voices, addEventListener() {}, cancel() {}, speak(u) { if (u.text.trim()) globalThis.__said.push({ text: u.text, voice: u.voice?.voiceURI, rate: u.rate }); else globalThis.__primed = (globalThis.__primed ?? 0) + 1; setTimeout(() => { u.onstart?.(); u.onend?.(); }, 30); } }, configurable: true });
  });
  const page = await context.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${kit.origin}${BASE}index.html#/socials/admin`);
  await page.getByLabel('Password', { exact: true }).fill('heron42'); await page.getByLabel('Password again').fill('heron42');
  await page.getByRole('button', { name: 'Set password' }).click();
  await page.getByLabel('Username', { exact: true }).fill('owner.me'); await page.getByRole('button', { name: 'Create account' }).click();
  // An account with its own speaking voice (only this phone's voices that speak on the device are offered).
  await page.locator('.so-switch').click(); await page.getByRole('button', { name: '+ Add New' }).click();
  await page.getByLabel('Username', { exact: true }).fill('kai');
  // The picker: each voice described by words, filtered by them; on-device voices only.
  await page.getByRole('button', { name: 'Choose its speaking voice' }).click();
  const vp = page.getByRole('dialog', { name: 'Speaking voice' });
  // The natural voices are listed before they're downloaded: ▶ plays each one's sample (made ahead, kept with the app) at once.
  await vp.getByRole('button', { name: 'Play Heart', exact: true }).click();
  await page.waitForFunction(() => (globalThis.__clips ?? []).some((x) => x.secs > 1));
  assert.equal(await page.evaluate(() => globalThis.__said.length), 0, 'a sample, not this phone\'s voice');
  await vp.getByRole('button', { name: '📱 This phone' }).click();
  await vp.locator('.vp-card', { hasText: 'Daniel' }).waitFor();
  assert.equal(await vp.locator('.vp-card', { hasText: 'Online Voice' }).count(), 0, 'on-device voices only');
  assert.match(await vp.locator('.vp-card', { hasText: 'Daniel' }).textContent(), /polished.*deep.*man.*British/);
  await vp.getByRole('button', { name: 'British', exact: true }).click();
  assert.deepEqual(await vp.locator('.vp-card strong').allTextContents(), ['Daniel']);
  await vp.getByRole('button', { name: 'Play Daniel' }).click();
  await page.waitForFunction(() => globalThis.__said.some((x) => x.voice === 'v-dan'));
  await vp.getByRole('button', { name: 'Use Daniel' }).click();
  await page.locator('.so-say-line', { hasText: 'Daniel · polished · deep · man · British' }).waitFor();
  await page.getByLabel('Speaking speed').selectOption('1.15'); await page.getByLabel('Speaking pitch').selectOption('0.88');
  await page.evaluate(() => { globalThis.__said.length = 0; });
  await page.getByRole('button', { name: '▶ Preview' }).click();
  await page.waitForFunction(() => globalThis.__said.length === 1);
  assert.equal(await page.evaluate(() => globalThis.__primed), 1, 'the phone\'s speech woken at the tap, once (silently)');
  assert.deepEqual(await page.evaluate(() => globalThis.__said[0].voice), 'v-dan');
  await page.getByRole('button', { name: 'Create account' }).click(); await page.getByText('Welcome to your feed').waitFor();
  // A post with a caption: 🔊 reads it (hashtags as words, no emojis).
  await page.getByRole('button', { name: 'New post' }).first().click();
  await page.getByLabel('Photo or video').setInputFiles(await photo(page)); await page.getByRole('dialog', { name: 'Edit photo' }).getByRole('button', { name: 'Done' }).click();
  await page.locator('.so-mrow[data-status="ready"]').first().waitFor();
  await page.getByLabel('Caption').fill('Sunset surf 🌅 #golden_hour'); await page.getByRole('button', { name: 'Share', exact: true }).click();
  await page.locator('.so-post').first().getByRole('button', { name: 'Comments', exact: true }).click();
  await page.getByRole('button', { name: 'Play @kai\'s caption aloud' }).click();
  await page.waitForFunction(() => globalThis.__said.some((x) => x.text === 'Sunset surf golden hour'));
  const said = await page.evaluate(() => globalThis.__said.find((x) => x.text === 'Sunset surf golden hour'));
  assert.equal(said.voice, 'v-dan'); assert.ok(said.rate > 1, 'faster');
  // Settings: read new replies aloud; natural voices offered (not downloaded here).
  await page.locator('.so-switch').click(); await page.getByRole('button', { name: /^Use @owner\.me/ }).click();
  await page.getByRole('button', { name: 'Sync and password' }).click();
  await page.getByText('🗣 Natural voices (on this phone)').waitFor();
  assert.match(await page.locator('.so-tts').textContent(), /28 voices.*Not downloaded \(about 330 MB, once\)/);
  // Replies play by themselves while you're chatting: on unless turned off.
  assert.equal(await page.getByRole('checkbox', { name: /Play replies while chatting/ }).isChecked(), true);
  // Sent to kai: its reply is spoken as it comes, in its voice (both lines, one after the other).
  await page.getByRole('button', { name: 'Messages' }).first().click(); await page.getByRole('button', { name: 'Message @kai' }).click();
  await page.getByLabel('Message', { exact: true }).fill('how was the surf today?'); await page.getByRole('button', { name: 'Send', exact: true }).click();
  await page.locator('.so-bubble:not(.mine):not(.so-typing)').first().waitFor({ timeout: 10000 });
  await page.waitForFunction(() => globalThis.__said.filter((x) => x.voice === 'v-dan').length >= 3);
  // Opening the chat again (not chatting): nothing plays by itself.
  await page.waitForFunction(() => !document.querySelector('.so-typing'), null, { timeout: 15000 }); await page.waitForTimeout(500);
  await page.getByRole('button', { name: 'Back' }).click(); await page.evaluate(() => { globalThis.__said.length = 0; });
  await page.getByRole('button', { name: /@kai/ }).first().click(); await page.locator('.so-chat-bar').waitFor(); await page.waitForTimeout(1500);
  assert.deepEqual(await page.evaluate(() => globalThis.__said.map((x) => x.text)), [], 'opening a chat plays nothing');
  // Voices made are kept on the phone across restarts: encrypted, under a name that doesn't give the words away.
  const kept = await page.evaluate(async () => {
    const S = await import('./apps/socials/socials-store.js');
    const audio = Float32Array.from({ length: 2400 }, (_, i) => Math.sin(i / 7) * 0.4);
    await S.voiceStore.put('n:af_heart|1.000|see you at the beach', audio, 24000);
    const back = await S.voiceStore.get('n:af_heart|1.000|see you at the beach');
    const { idb } = await import('./lib/idb.js');
    const keys = (await idb.keys()).map(String).filter((k) => k.startsWith('cc.socials.v.'));
    const rec = await idb.get(keys[0]);
    return { n: back?.audio.length, close: Math.abs(back.audio[100] - audio[100]) < 0.001, rate: back?.rate, keys, enc: rec?.enc === 1, plain: 'buf' in rec, other: await S.voiceStore.get('n:af_heart|1.000|something else') };
  });
  assert.equal(kept.n, 2400); assert.ok(kept.close); assert.equal(kept.rate, 24000); assert.equal(kept.keys.length, 1);
  assert.ok(!/beach|heart/i.test(kept.keys[0]), 'the name gives nothing away'); assert.ok(kept.enc && !kept.plain, 'encrypted'); assert.equal(kept.other, null);
  // 🔊 on a message bubble too.
  await page.locator('.so-bubble.mine').getByRole('button', { name: /Play @owner\.me's message aloud/ }).click();
  await page.waitForFunction(() => globalThis.__said.some((x) => x.text === 'how was the surf today?'));
  assert.deepEqual(errors, []);
  await context.close();
});

test('Socials group chats: 👥 New group with two accounts; the Owner\'s message is answered by them in turn, each named and in its own voice (played while chatting); listed in Messages; renamed and left', async () => {
  const context = await kit.browser.newContext({ viewport: { width: 390, height: 844 } });
  await context.addInitScript(() => {
    const voices = [{ voiceURI: 'v-sam', name: 'Samantha', lang: 'en-US', localService: true }, { voiceURI: 'v-dan', name: 'Daniel', lang: 'en-GB', localService: true }];
    globalThis.__said = [];
    globalThis.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
    Object.defineProperty(globalThis, 'speechSynthesis', { value: { getVoices: () => voices, addEventListener() {}, cancel() {}, speak(u) { if (u.text.trim()) globalThis.__said.push({ text: u.text, voice: u.voice?.voiceURI }); setTimeout(() => { u.onstart?.(); u.onend?.(); }, 30); } }, configurable: true });
  });
  const page = await context.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${kit.origin}${BASE}index.html#/socials/admin`);
  await page.getByLabel('Password', { exact: true }).fill('heron42'); await page.getByLabel('Password again').fill('heron42');
  await page.getByRole('button', { name: 'Set password' }).click();
  await page.getByLabel('Username', { exact: true }).fill('owner.me'); await page.getByRole('button', { name: 'Create account' }).click();
  for (const h of ['amy', 'ben']) { await page.locator('.so-switch').click(); await page.getByRole('button', { name: '+ Add New' }).click(); await page.getByLabel('Username', { exact: true }).fill(h); await page.getByRole('button', { name: 'Create account' }).click(); await page.getByText('Welcome to your feed').or(page.locator('.so-post').first()).first().waitFor(); }
  await page.locator('.so-switch').click(); await page.getByRole('button', { name: 'Use @owner.me (Owner)' }).click();
  await page.getByRole('button', { name: 'Messages' }).first().click();
  await page.getByRole('button', { name: '👥 New group' }).click();
  const start = page.getByRole('button', { name: /Pick at least two|Start the group/ });
  assert.equal(await start.isDisabled(), true);
  await page.getByLabel('Add @amy').check(); await page.getByLabel('Add @ben').check();
  await page.getByLabel('Group name').fill('Beach crew');
  await page.getByRole('button', { name: 'Start the group (3 people)' }).click();
  await page.getByRole('log', { name: 'Group chat Beach crew' }).waitFor();
  await page.getByLabel('Message', { exact: true }).fill('beach at 5 today?'); await page.getByRole('button', { name: 'Send', exact: true }).click();
  // One or more answer, one after the other, each named over its message, and played (while chatting).
  await page.locator('.so-bubble-who').first().waitFor({ timeout: 15000 });
  assert.match(await page.locator('.so-bubble-who').first().textContent(), /amy|ben/);
  await page.waitForFunction(() => globalThis.__said.length >= 1, null, { timeout: 15000 });
  await page.waitForFunction(() => !document.querySelector('.so-typing'), null, { timeout: 30000 });
  const answers = await page.locator('.so-bubble:not(.mine):not(.so-typing)').count();
  assert.ok(answers >= 1 && answers <= 2, `${answers} answers`);
  await page.waitForFunction((n) => globalThis.__said.length >= n, answers, { timeout: 15000 });
  // In Messages, with its last message; renamed; left (and gone from the list).
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByRole('button', { name: /^Group chat Beach crew/ }).waitFor();
  await page.getByRole('button', { name: /^Group chat Beach crew/ }).click();
  await page.getByRole('button', { name: 'About the group Beach crew' }).click();
  const dlg = page.getByRole('dialog', { name: 'Group' });
  await dlg.getByLabel('Group name').fill('Sunset crew'); await dlg.getByRole('button', { name: 'Save name' }).click();
  await page.getByRole('log', { name: 'Group chat Sunset crew' }).waitFor();
  await page.getByRole('button', { name: 'About the group Sunset crew' }).click();
  page.once('dialog', (d) => d.accept());
  await page.getByRole('dialog', { name: 'Group' }).getByRole('button', { name: 'Leave the group' }).click();
  await page.getByRole('button', { name: '👥 New group' }).waitFor();
  assert.equal(await page.getByRole('button', { name: /^Group chat/ }).count(), 0);
  assert.deepEqual(errors, []);
  await context.close();
});

test('Socials drafts: many photos and a video uploaded at once, each its own draft on the profile (saved to Saved Files, not shared); some selected in order and combined into one post; one tapped opens the editor; selected ones deleted', async () => {
  const script = fakeScript(); const URL_ = 'https://script.google.com/macros/s/test/exec';
  const ctx = await kit.browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(([u]) => { localStorage.setItem('cc.savedFiles', JSON.stringify({ url: u, key: 'k'.repeat(24) })); }, [URL_]);
  await ctx.route(URL_, async (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(script.handle(JSON.parse(route.request().postData()))) }));
  const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${kit.origin}${BASE}index.html#/socials/admin`);
  await page.getByLabel('Password', { exact: true }).fill('heron42'); await page.getByLabel('Password again').fill('heron42');
  await page.getByRole('button', { name: 'Set password' }).click();
  await page.getByLabel('Username', { exact: true }).fill('owner.me'); await page.getByRole('button', { name: 'Create account' }).click();
  await page.getByText('Welcome to your feed').waitFor();
  // (The first sync with Drive: the recovery key, shown once.)
  await page.getByRole('button', { name: 'I\'ve saved it' }).click({ timeout: 60000 });
  await page.getByRole('button', { name: 'Profile' }).click(); await page.getByRole('tab', { name: 'Drafts' }).click();
  const p = await photo(page); const files = [{ ...p, name: 'a.png' }, { ...p, name: 'b.png' }, { ...p, name: 'c.png' }, await clip(page)];
  await page.getByLabel('Upload photos and videos to drafts').setInputFiles(files);
  await page.getByRole('tab', { name: 'Drafts (4)' }).waitFor({ timeout: 30000 });
  assert.equal(await page.locator('.so-grid .so-tile').count(), 4);
  assert.match(await page.locator('.so-grid .so-tile').first().getAttribute('aria-label'), /^Draft by owner\.me/);
  // (Saved to Saved Files: every photo and the video, encrypted; nothing shared.)
  await page.getByText('Drafts ✓ Saved to Saved Files').waitFor({ timeout: 60000 });
  assert.ok(script.files.filter((f) => /^socials-m-.+\.ccs$/.test(f.name)).length >= 5, 'three photos, the video and its still');
  await page.getByRole('button', { name: 'Home' }).click(); assert.equal(await page.locator('.so-post').count(), 0, 'drafts aren\'t in the feed');
  // Select two (in the order they go in) and combine them: one draft, opened in the editor with both.
  await page.getByRole('button', { name: 'Profile' }).click(); await page.getByRole('tab', { name: /Drafts/ }).click();
  await page.getByRole('button', { name: 'Select', exact: true }).click();
  await page.getByText('Tap drafts in the order they go in the post.').waitFor();
  const tiles = page.locator('.so-grid .so-tile');
  await tiles.nth(2).click(); await tiles.nth(0).click();
  assert.match(await tiles.nth(2).getAttribute('aria-label'), /^Selected 1: draft/); assert.match(await tiles.nth(0).getAttribute('aria-label'), /^Selected 2: draft/);
  await page.getByText('2 selected · 2 photos or videos').waitFor();
  await page.getByRole('button', { name: 'Combine into one post (2)' }).click();
  await page.getByText('Draft · @owner.me').waitFor();
  await page.locator('.so-media-list .so-mrow').nth(1).waitFor(); assert.equal(await page.locator('.so-media-list .so-mrow').count(), 2, 'both in one post');
  await page.getByRole('button', { name: 'Save draft' }).click();
  await page.getByRole('tab', { name: 'Drafts (3)' }).waitFor();
  // One tapped: straight into the post editor.
  await page.locator('.so-grid .so-tile').last().click(); await page.getByLabel('Caption').waitFor(); await page.getByText('Draft · @owner.me').waitFor();
  await page.getByRole('button', { name: 'Save draft' }).click(); await page.getByRole('tab', { name: 'Drafts (3)' }).waitFor();
  // Selected ones deleted.
  await page.getByRole('button', { name: 'Select', exact: true }).click(); await page.locator('.so-grid .so-tile').first().click();
  page.once('dialog', (d) => d.accept()); await page.getByRole('button', { name: 'Delete (1)' }).click();
  await page.getByRole('tab', { name: 'Drafts (2)' }).waitFor();
  assert.deepEqual(errors, []); await ctx.close();
});
