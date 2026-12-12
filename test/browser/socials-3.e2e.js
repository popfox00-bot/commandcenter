// Socials, more of its browser tests (split from socials.e2e.js so they run alongside it): part 3.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASE, kit, photo, clip, fakeScript } from './socials-kit.js';
import { pickTab } from './menu-kit.js';

test('Socials extras: a photo fitted square and filtered Mono in the editor (nothing kept in the Photo Editor); a video with sound in Reels; DMs between accounts; the Owner listed first', async () => {
  const page = await kit.browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(`${kit.origin}${BASE}index.html#/socials/admin`);
  await page.getByLabel('Password', { exact: true }).fill('heron42'); await page.getByLabel('Password again').fill('heron42');
  await page.getByRole('button', { name: 'Set password' }).click();
  await page.getByLabel('Username', { exact: true }).fill('owner.me'); await page.getByRole('button', { name: 'Create account' }).click();
  // A colourful 64×48 photo, made Square and Mono in the editor.
  await page.getByRole('button', { name: 'New post' }).first().click();
  const colour = await page.evaluate(async () => { const c = new OffscreenCanvas(640, 480); const x = c.getContext('2d'); x.fillStyle = '#e33'; x.fillRect(0, 0, 320, 480); x.fillStyle = '#33e'; x.fillRect(320, 0, 320, 480); const b = await c.convertToBlob({ type: 'image/png' }); const s = new Uint8Array(await b.arrayBuffer()); let t = ''; for (const v of s) t += String.fromCharCode(v); return btoa(t); });
  await page.getByLabel('Photo or video').setInputFiles({ name: 'c.png', mimeType: 'image/png', buffer: Buffer.from(colour, 'base64') });
  const ed = page.getByRole('dialog', { name: 'Edit photo' });
  await ed.getByRole('button', { name: 'Square' }).click();
  await ed.getByRole('tab', { name: 'Filter' }).click();
  assert.ok(!(await ed.locator('.se-panel').textContent()).includes('null'), 'no stray text in the panel');
  await ed.getByRole('button', { name: 'Mono' }).click();
  await ed.getByRole('tab', { name: 'Edit' }).click();
  await ed.getByRole('button', { name: 'Brightness', exact: true }).click();
  await ed.getByRole('slider', { name: 'Brightness' }).fill('30');
  await ed.getByRole('button', { name: 'Done' }).click();
  await page.locator('.so-new-prev img').waitFor();
  const shot = await page.locator('.so-new-prev img').evaluate(async (img) => { await img.decode(); const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; const x = c.getContext('2d'); x.drawImage(img, 0, 0); const d = x.getImageData(c.width / 4, c.height / 2, 1, 1).data; return { w: c.width, h: c.height, px: [...d] }; });
  assert.equal(shot.w, shot.h, 'square');
  assert.ok(Math.abs(shot.px[0] - shot.px[1]) < 6 && Math.abs(shot.px[1] - shot.px[2]) < 6, `mono: ${shot.px}`);
  await page.getByLabel('Caption').fill('Squared'); await page.getByRole('button', { name: 'Share' }).click();
  await page.locator('.so-post', { hasText: 'Squared' }).waitFor();
  assert.ok(!(await page.locator('.so-top').textContent()).includes('null'), 'no stray text in the top bar');
  // (Nothing of it in the Photo Editor: no work in progress or recent edit there.)
  const kept = await page.evaluate(() => new Promise((res) => { const r = indexedDB.open('command-center'); r.onsuccess = () => { const g = r.result.transaction('kv').objectStore('kv').getAllKeys(); g.onsuccess = () => res(g.result); }; }));
  assert.ok(!kept.includes('editor.session'), `not in the Photo Editor: ${kept}`);
  // Edit the post's caption from its ⋯.
  await page.getByRole('button', { name: 'Post options' }).click(); await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.getByLabel('Caption').fill('Squared and edited'); await page.getByRole('button', { name: 'Save' }).click();
  await page.locator('.so-post', { hasText: 'Squared and edited' }).waitFor();
  assert.match(await page.locator('.so-post .so-dot').first().textContent(), /edited/);
  // A video, with its sound, shown in Reels.
  await page.getByRole('button', { name: 'New post' }).first().click();
  await page.getByLabel('Photo or video').setInputFiles(await clip(page));
  await page.locator('.so-new-prev video').waitFor();
  await page.getByLabel('Caption').fill('My first reel'); await page.getByRole('button', { name: 'Share' }).click();
  await page.locator('.so-reel', { hasText: 'My first reel' }).waitFor();
  assert.ok(await page.locator('.so-tab.active[aria-label="Reels"]').count(), 'on the Reels tab');
  await page.waitForFunction(() => { const v = document.querySelector('.so-reel video'); return v && v.readyState >= 2; });
  await page.getByRole('button', { name: 'Sound on' }).click();
  // (Its sound kept: audio decoded as it plays.)
  await page.waitForFunction(() => (document.querySelector('.so-reel video')?.webkitAudioDecodedByteCount ?? 0) > 0, null, { timeout: 10000 });
  assert.equal(await page.locator('.so-reel video').evaluate((v) => v.muted), false, 'sound turned on');
  assert.equal(await page.locator('.so-reel').count(), 1, 'only videos in Reels');
  // A second account; the Owner listed first, on its own.
  await page.locator('.so-switch').click();
  await page.getByRole('button', { name: '+ Add New' }).click();
  await page.getByLabel('Username', { exact: true }).fill('alt.acct'); await page.getByRole('button', { name: 'Create account' }).click();
  await page.locator('.so-switch').click();
  assert.deepEqual(await page.locator('.so-section').allTextContents(), ['Owner', 'Friends · 1', 'Celebrities']);
  assert.match(await page.locator('.so-person').first().textContent(), /owner\.meOwner/);
  // A DM from alt.acct to the Owner; the Owner sees it unread, answers.
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button', { name: 'Messages' }).click();
  await page.getByRole('button', { name: 'Message @owner.me' }).click();
  await page.getByLabel('Message', { exact: true }).fill('Hey owner!'); await page.getByRole('button', { name: 'Send' }).click();
  await page.locator('.so-bubble.mine', { hasText: 'Hey owner!' }).waitFor();
  await page.getByRole('button', { name: 'Back', exact: true }).click(); await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.locator('.so-switch').click(); await page.getByRole('button', { name: 'Use @owner.me (Owner)' }).click();
  await page.getByRole('button', { name: 'Messages, 1 unread' }).click();
  await page.getByRole('button', { name: /Chat with @alt\.acct, 1 unread/ }).click();
  await page.locator('.so-bubble:not(.mine)', { hasText: 'Hey owner!' }).waitFor();
  await page.getByLabel('Message', { exact: true }).fill('Hi alt'); await page.getByRole('button', { name: 'Send' }).click();
  await page.locator('.so-bubble.mine', { hasText: 'Hi alt' }).waitFor();
  assert.equal(await page.getByRole('button', { name: 'Messages', exact: true }).count(), 1, 'read: no unread badge');
  await page.close();
});

test('Socials offline: posts made offline wait for Saved Files, counted for the Owner (also after a refresh before syncing), and are saved once back online', async () => {
  const script = fakeScript(); const URL_ = 'https://script.google.com/macros/s/test/exec'; let down = false;
  const ctx = await kit.browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(([u]) => { localStorage.setItem('cc.savedFiles', JSON.stringify({ url: u, key: 'k'.repeat(24) })); }, [URL_]);
  await ctx.route(URL_, async (route) => (down ? route.abort('internetdisconnected') : route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(script.handle(JSON.parse(route.request().postData()))) })));
  const page = await ctx.newPage(); await page.goto(`${kit.origin}${BASE}index.html#/socials/admin`);
  await page.getByLabel('Password', { exact: true }).fill('heron42'); await page.getByLabel('Password again').fill('heron42');
  await page.getByRole('button', { name: 'Set password' }).click();
  await page.getByLabel('Username', { exact: true }).fill('owner.me'); await page.getByRole('button', { name: 'Create account' }).click();
  // (The first sync makes the copy in Drive: its recovery key, once.)
  await page.getByText('Your recovery key').waitFor({ timeout: 60000 }); await page.getByRole('button', { name: 'I\'ve saved it' }).click();
  await page.getByRole('button', { name: 'Sync and password' }).click();
  await page.getByText('Everything is saved to Saved Files.').waitFor();
  // Offline: two posts, still made and shown.
  await ctx.setOffline(true);
  for (const cap of ['Offline one', 'Offline two']) {
    await page.getByRole('button', { name: 'New post' }).first().click();
    await page.getByLabel('Photo or video').setInputFiles(await photo(page)); await page.getByRole('dialog', { name: 'Edit photo' }).getByRole('button', { name: 'Done' }).click();
    await page.locator('.so-new-prev img').waitFor(); await page.getByLabel('Caption').fill(cap); await page.getByRole('button', { name: 'Share' }).click();
    await page.locator('.so-post', { hasText: cap }).waitFor();
  }
  // The Owner sees how many wait (two photos, and the posts' file), and the ⏳ by the cloud.
  await page.getByRole('button', { name: /Sync and password: 3 files waiting/ }).click();
  await page.getByText('⏳ 3 files waiting to be saved to Saved Files').waitFor();
  assert.match(await page.locator('.so-waiting').textContent(), /offline/);
  // Refreshed before it could sync (Drive still unreachable): nothing lost, still counted.
  down = true; await ctx.setOffline(false);
  await page.reload();
  await page.getByLabel('Password', { exact: true }).fill('heron42'); await page.getByRole('button', { name: 'Open' }).click();
  await page.locator('.so-post', { hasText: 'Offline two' }).waitFor();
  await page.getByRole('button', { name: /3 files waiting/ }).click();
  await page.getByText('⏳ 3 files waiting to be saved to Saved Files').waitFor();
  // Not shown to an account that isn't the Owner.
  await page.locator('.so-switch').click(); await page.getByRole('button', { name: '+ Add New' }).click(); await page.getByLabel('Username', { exact: true }).fill('alt.acct'); await page.getByRole('button', { name: 'Create account' }).click();
  await page.getByRole('button', { name: /Sync and password/ }).click();
  assert.equal(await page.locator('.so-waiting:not([hidden])').count(), 0, 'only on the Owner account');
  // Back online: saved; nothing waiting.
  await page.getByRole('button', { name: 'Back', exact: true }).click(); await page.locator('.so-switch').click(); await page.getByRole('button', { name: 'Use @owner.me (Owner)' }).click();
  down = false;
  await page.getByRole('button', { name: /Sync and password/ }).click(); await page.getByRole('button', { name: 'Sync now' }).click();
  await page.getByText('Everything is saved to Saved Files.').waitFor({ timeout: 20000 });
  assert.equal(script.files.filter((f) => /^socials-m-/.test(f.name)).length, 2, 'both photos in Drive');
  await ctx.close();
});

test('Socials keeps photos as bytes: the older way (Blobs) moved over; a photo whose file is lost says so, then comes back from Drive', async () => {
  const script = fakeScript(); const URL_ = 'https://script.google.com/macros/s/test/exec'; let down = false;
  const ctx = await kit.browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(([u]) => { localStorage.setItem('cc.savedFiles', JSON.stringify({ url: u, key: 'k'.repeat(24) })); }, [URL_]);
  await ctx.route(URL_, async (route) => (down ? route.abort('internetdisconnected') : route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(script.handle(JSON.parse(route.request().postData()))) })));
  const page = await ctx.newPage(); await page.goto(`${kit.origin}${BASE}index.html#/socials/admin`);
  // (The app's storage, read or changed directly: `op` 'get' or 'delete' on `key`.)
  const kv = (op, key) => page.evaluate(([o, k]) => new Promise((res) => { const r = indexedDB.open('command-center'); r.onsuccess = () => { const q = r.result.transaction('kv', 'readwrite').objectStore('kv')[o](k); q.onsuccess = () => res(o === 'get' ? (q.result && (q.result.ct ? { bytes: q.result.ct.byteLength, enc: !!q.result.enc } : q.result.buf ? { bytes: q.result.buf.byteLength } : q.result.posts ? { image: q.result.posts[0].image === undefined ? 'none' : 'kept' } : null)) : true); q.onerror = () => res(null); }; r.onerror = () => res(null); }), [op, key]);
  // (Kept the older way, before this version: a Blob inside the one key.)
  down = true;
  const png = (await photo(page)).buffer.toString('base64');
  await page.evaluate(([b64]) => new Promise((res) => { const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)); const blob = new Blob([bytes], { type: 'image/png' }); const st = { accounts: [{ id: 'a1', handle: 'kikiparty', owner: true, following: [], at: 1, upd: 1 }], posts: [{ id: 'p1', by: 'a1', image: blob, imageId: 'img1', caption: 'From before', at: 2, upd: 2, likes: [], comments: [] }], me: 'a1' }; const r = indexedDB.open('command-center', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => { const t = r.result.transaction('kv', 'readwrite'); t.objectStore('kv').put(st, 'cc.socials'); t.oncomplete = res; }; }), [png]);
  await page.reload();
  await page.getByLabel('Password', { exact: true }).fill('heron42'); await page.getByLabel('Password again').fill('heron42');
  await page.getByRole('button', { name: 'Set password' }).click();
  await page.locator('.so-post', { hasText: 'From before' }).waitFor();
  assert.ok(await page.locator('.so-post .so-pic img').evaluate((i) => i.decode().then(() => i.naturalWidth > 0)), 'shown');
  const m1 = await kv('get', 'cc.socials.m.img1'); assert.ok(m1?.bytes > 0 && m1.enc, 'its bytes kept on their own, encrypted');
  assert.equal((await kv('get', 'cc.socials'))?.enc, true, 'the state encrypted (no Blob, nothing readable)');
  // (Nothing of it readable as it's kept: the caption not in the stored bytes.)
  assert.equal(await page.evaluate(() => new Promise((res) => { const r = indexedDB.open('command-center'); r.onsuccess = () => { const q = r.result.transaction('kv').objectStore('kv').get('cc.socials'); q.onsuccess = () => res(new TextDecoder().decode(q.result.ct).includes('From before')); }; })), false);
  // Sent to Drive; then its file lost on this device: the post says so (Drive unreachable), then gets it back.
  down = false; await page.getByRole('button', { name: /Sync and password/ }).click(); await page.getByRole('button', { name: 'Sync now' }).click();
  await page.getByText('Your recovery key').waitFor({ timeout: 60000 }); await page.getByRole('button', { name: 'I\'ve saved it' }).click();
  assert.ok(script.files.some((f) => f.name === 'socials-m-img1.ccs'));
  await kv('delete', 'cc.socials.m.img1');
  down = true; await page.reload();
  await page.getByLabel('Password', { exact: true }).fill('heron42'); await page.getByRole('button', { name: 'Open' }).click();
  await page.getByText('This photo couldn\'t be loaded on this device').waitFor();
  assert.equal(await page.locator('.so-post img[src^="blob:"]').count(), 0, 'no broken picture');
  down = false; await page.getByRole('button', { name: /Sync and password/ }).click(); await page.getByRole('button', { name: 'Sync now' }).click();
  await page.waitForFunction(() => /^Synced/.test(document.querySelector('.so-sync-msg')?.textContent ?? ''));
  await page.getByRole('button', { name: 'Home' }).click();
  await page.locator('.so-post .so-pic img').waitFor();
  assert.ok(await page.locator('.so-post .so-pic img').evaluate((i) => i.decode().then(() => i.naturalWidth > 0)), 'back from Drive');
  assert.ok((await kv('get', 'cc.socials.m.img1'))?.bytes > 0, 'and kept again');
  await ctx.close();
});

test('Socials: tag accounts in a post (and @mention them), share it in a DM, and on the Owner account open any photo in the Photo Editor, FM or Fashion', async () => {
  const page = await kit.browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(`${kit.origin}${BASE}index.html#/socials/admin`);
  await page.getByLabel('Password', { exact: true }).fill('heron42'); await page.getByLabel('Password again').fill('heron42');
  await page.getByRole('button', { name: 'Set password' }).click();
  await page.getByLabel('Username', { exact: true }).fill('owner.me'); await page.getByRole('button', { name: 'Create account' }).click();
  await page.locator('.so-switch').click(); await page.getByRole('button', { name: '+ Add New' }).click(); await page.getByLabel('Username', { exact: true }).fill('pal'); await page.getByRole('button', { name: 'Create account' }).click();
  // As pal: a photo, tagging the Owner, mentioning them in the caption.
  await page.getByRole('button', { name: 'New post' }).first().click();
  await page.getByLabel('Photo or video').setInputFiles(await photo(page)); await page.getByRole('dialog', { name: 'Edit photo' }).getByRole('button', { name: 'Done' }).click();
  await page.locator('.so-new-prev img').waitFor();
  await page.getByLabel('Caption').fill('Beach day with @owner.me!');
  await page.getByRole('button', { name: /^👤 Tag/ }).click();
  await page.getByRole('group', { name: 'Tag people' }).getByRole('button', { name: '@owner.me' }).click();
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  await page.locator('.so-post .so-tags', { hasText: 'with owner.me' }).waitFor();
  assert.equal(await page.locator('.so-post .so-caption .so-mention').textContent(), 'owner.me', 'the @mention a link');
  // Shared to the Owner in a DM.
  await page.getByRole('button', { name: 'Share', exact: true }).first().click();
  await page.getByRole('dialog', { name: 'Send to' }).getByRole('button', { name: '@owner.me (Owner)' }).click();
  await page.getByText('Sent to @owner.me').waitFor();
  // The Owner: the post in their Tagged grid, the shared post in their messages, opening it.
  await page.locator('.so-switch').click(); await page.getByRole('button', { name: 'Use @owner.me (Owner)' }).click();
  await page.getByRole('button', { name: 'Profile' }).click(); await pickTab(page, { name: 'Tagged' });
  assert.equal(await page.locator('.so-grid .so-tile').count(), 1, 'in their Tagged posts');
  await page.getByRole('button', { name: 'Messages, 1 unread' }).click();
  assert.match(await page.locator('.so-person').first().textContent(), /Shared a post/);
  await page.getByRole('button', { name: /Chat with @pal/ }).click();
  await page.getByRole('button', { name: /Shared post by @pal/ }).click();
  await page.locator('.so-post', { hasText: 'Beach day' }).waitFor();
  // Owner: ⋯ → Open in… → Fashion → the piece: Fashion opens (behind the hidden area's password) with it.
  await page.getByRole('button', { name: 'Post options' }).click();
  await page.getByRole('dialog', { name: 'Post options' }).getByRole('button', { name: 'Open in…' }).click();
  const apps = await page.getByRole('dialog', { name: 'Open in' }).getByRole('button').allTextContents();
  assert.deepEqual(apps, ['🖼️ Photo Editor', '🎭 FM', '👕 Fashion', 'Cancel']);
  await page.getByRole('dialog', { name: 'Open in' }).getByRole('button', { name: '🖼️ Photo Editor' }).click();
  await page.waitForFunction(() => location.hash === '#/files/photo');
  await page.locator('#view-app canvas').first().waitFor({ timeout: 20000 });
  // (Not offered to an account that isn't the Owner, on someone else's post.)
  // (Back in Socials in the same session: still open, no password asked.)
  await page.goto(`${kit.origin}${BASE}index.html#/socials/admin`);
  await page.locator('.so-switch').click(); await page.getByRole('button', { name: 'Use @pal' }).click();
  await page.locator('.so-post').first().waitFor();
  await page.getByRole('button', { name: 'Post options' }).first().click();
  assert.equal(await page.getByRole('dialog', { name: 'Post options' }).getByRole('button', { name: 'Open in…' }).count(), 0, 'pal (not the Owner): no Open in');
  await page.close();
});

test('Socials collab: invite while posting; a collab request in their messages; accepted, the same post on both profiles, "a and b"', async () => {
  const page = await kit.browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(`${kit.origin}${BASE}index.html#/socials/admin`);
  await page.getByLabel('Password', { exact: true }).fill('heron42'); await page.getByLabel('Password again').fill('heron42');
  await page.getByRole('button', { name: 'Set password' }).click();
  await page.getByLabel('Username', { exact: true }).fill('owner.me'); await page.getByRole('button', { name: 'Create account' }).click();
  await page.locator('.so-switch').click(); await page.getByRole('button', { name: '+ Add New' }).click(); await page.getByLabel('Username', { exact: true }).fill('pal'); await page.getByRole('button', { name: 'Create account' }).click();
  await page.locator('.so-switch').click(); await page.getByRole('button', { name: 'Use @owner.me (Owner)' }).click();
  await page.getByRole('button', { name: 'New post' }).first().click();
  await page.getByLabel('Photo or video').setInputFiles(await photo(page)); await page.getByRole('dialog', { name: 'Edit photo' }).getByRole('button', { name: 'Done' }).click();
  await page.locator('.so-new-prev img').waitFor(); await page.getByLabel('Caption').fill('Made together');
  await page.getByRole('button', { name: /^🤝 Collab/ }).click();
  await page.getByRole('group', { name: 'Collab' }).getByRole('button', { name: 'Collab with @pal' }).click();
  // (Collab tags them too.)
  assert.match(await page.getByRole('button', { name: /^👤 Tag/ }).textContent(), /· 1/);
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  await page.locator('.so-post', { hasText: 'Made together' }).waitFor();
  assert.doesNotMatch(await page.locator('.so-post-head').first().textContent(), /and pal/, 'not until pal accepts');
  // As pal: the request, accepted.
  await page.locator('.so-switch').click(); await page.getByRole('button', { name: 'Use @pal' }).click();
  await page.getByRole('button', { name: 'Messages, 1 unread' }).click();
  assert.match(await page.locator('.so-person').first().textContent(), /Collab request/);
  await page.getByRole('button', { name: /Chat with @owner\.me/ }).click();
  await page.getByText('@owner.me invited you to collaborate on this post').waitFor();
  await page.getByRole('button', { name: 'Accept' }).click();
  await page.getByText('You accepted: it\'s on your profile').waitFor();
  // On pal's profile, the same post, "owner.me and pal".
  await page.getByRole('button', { name: 'Back', exact: true }).click(); await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button', { name: 'Profile' }).click();
  assert.equal(await page.locator('.so-grid .so-tile').count(), 1, 'on pal\'s profile');
  await page.locator('.so-grid .so-tile').first().click();
  assert.match(await page.locator('.so-post-head').textContent(), /owner\.me and pal/);
  // pal leaves it: off pal's profile.
  await page.getByRole('button', { name: 'Post options' }).click();
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Remove me from this collab' }).click();
  await page.getByRole('button', { name: 'Profile' }).click();
  assert.equal(await page.locator('.so-grid .so-tile').count(), 0, 'left');
  await page.close();
});

test('Socials: + Add New under the Owner; Friends and Celebrities listed apart; a new profile photo posted whole; a custom crop shape, the frame dragged over the photo', async () => {
  const page = await kit.browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(`${kit.origin}${BASE}index.html#/socials/admin`);
  await page.getByLabel('Password', { exact: true }).fill('heron42'); await page.getByLabel('Password again').fill('heron42');
  await page.getByRole('button', { name: 'Set password' }).click();
  await page.getByLabel('Username', { exact: true }).fill('owner.me'); await page.getByRole('button', { name: 'Create account' }).click();
  // A celebrity, with a profile photo (a wide one: it's posted whole, not the square crop).
  await page.locator('.so-switch').click(); await page.getByRole('button', { name: '+ Add New' }).click();
  const wide = await page.evaluate(async () => { const c = new OffscreenCanvas(300, 100); const x = c.getContext('2d'); x.fillStyle = '#36c'; x.fillRect(0, 0, 300, 100); const b = await c.convertToBlob({ type: 'image/png' }); const s = new Uint8Array(await b.arrayBuffer()); let t = ''; for (const v of s) t += String.fromCharCode(v); return btoa(t); });
  await page.getByLabel('Profile picture').setInputFiles({ name: 'wide.png', mimeType: 'image/png', buffer: Buffer.from(wide, 'base64') });
  await page.getByRole('dialog', { name: 'Profile photo' }).getByRole('button', { name: 'Done' }).click();
  await page.getByLabel('Username', { exact: true }).fill('star');
  await page.getByRole('radio', { name: '⭐ Celebrity' }).click();
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.locator('.so-post', { hasText: 'New profile picture' }).waitFor();
  const dims = await page.locator('.so-post', { hasText: 'New profile picture' }).locator('.so-pic img').first().evaluate((im) => new Promise((ok) => { if (im.complete) ok([im.naturalWidth, im.naturalHeight]); else im.onload = () => ok([im.naturalWidth, im.naturalHeight]); }));
  assert.equal(dims[0] / dims[1], 3, `posted whole (3:1), not cropped: ${dims}`);
  // A friend.
  await page.locator('.so-switch').click(); await page.getByRole('button', { name: '+ Add New' }).click();
  await page.getByLabel('Username', { exact: true }).fill('pal'); await page.getByRole('button', { name: 'Create account' }).click();
  await page.locator('.so-switch').click();
  assert.deepEqual(await page.locator('.so-section').allTextContents(), ['Owner', 'Friends · 1', 'Celebrities · 1']);
  const sections = await page.evaluate(() => [...document.querySelectorAll('.so-section')].map((h) => [h.textContent, h.nextElementSibling?.textContent ?? '']));
  assert.match(sections[1][1], /pal/); assert.match(sections[2][1], /star/);
  // A post with a custom crop: 3:1 of a 64×48 photo.
  await page.getByRole('button', { name: 'Use @owner.me (Owner)' }).click();
  await page.getByRole('button', { name: 'New post' }).first().click();
  await page.getByLabel('Photo or video').setInputFiles(await photo(page));
  const dlg = page.getByRole('dialog', { name: 'Edit photo' });
  await dlg.getByRole('button', { name: 'Custom' }).click();
  await dlg.getByLabel('Custom width').fill('3'); await dlg.getByLabel('Custom height').fill('1');
  assert.equal(await dlg.locator('.se-cropbox').isVisible(), true, 'the frame shows over the whole photo');
  const fb = await dlg.locator('.se-cropbox').boundingBox(); const cb = await dlg.locator('.se-canvas').boundingBox();
  assert.ok(Math.abs(fb.width / fb.height - 3) < 0.1 && fb.width <= cb.width + 1, 'a 3:1 frame inside the photo');
  await dlg.getByRole('button', { name: 'Done' }).click();
  await page.locator('.so-new-prev img').waitFor();
  const nd = await page.locator('.so-new-prev img').evaluate((im) => new Promise((ok) => { if (im.complete) ok([im.naturalWidth, im.naturalHeight]); else im.onload = () => ok([im.naturalWidth, im.naturalHeight]); }));
  assert.ok(Math.abs(nd[0] / nd[1] - 3) < 0.1, `cropped 3:1: ${nd}`);
  await page.close();
});

test('Socials: two videos in one post: Reels plays them one after the other (a bar for each); from the profile the post opens to swipe through; a progress bar while posting', async () => {
  const page = await kit.browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(`${kit.origin}${BASE}index.html#/socials/admin`);
  await page.getByLabel('Password', { exact: true }).fill('heron42'); await page.getByLabel('Password again').fill('heron42');
  await page.getByRole('button', { name: 'Set password' }).click();
  await page.getByLabel('Username', { exact: true }).fill('owner.me'); await page.getByRole('button', { name: 'Create account' }).click();
  const a = await clip(page); const b = { ...(await clip(page)), name: 'clip2.webm' };
  await page.getByRole('button', { name: 'New post' }).first().click();
  await page.getByLabel('Photo or video').setInputFiles([a, b]);
  await page.locator('.so-mrow[data-status="ready"]').nth(1).waitFor({ timeout: 20000 });
  await page.getByLabel('Caption').fill('Two clips');
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  // (The progress bar: posted.)
  await page.locator('.so-upbar', { hasText: 'Posted' }).waitFor();
  // Reels: the first clip with two bars, then the second.
  await page.locator('.so-reel-segs').waitFor();
  assert.equal(await page.locator('.so-reel-seg').count(), 2);
  await page.waitForFunction(() => document.querySelector('.so-reel-video')?.dataset.clip === '1', null, { timeout: 15000 });
  assert.match(await page.locator('.so-reel-video').getAttribute('aria-label'), /2 of 2/);
  // The profile: its tile opens the post, two slides to swipe through.
  await page.getByRole('button', { name: 'Profile' }).click();
  await page.locator('.so-grid .so-tile').first().click();
  await page.locator('.so-carousel').waitFor();
  assert.equal(await page.locator('.so-carousel .so-slide').count(), 2);
  assert.equal(await page.locator('.so-carousel video').count(), 2);
  await page.locator('.so-carousel').evaluate((t) => t.scrollTo({ left: t.clientWidth }));
  await page.waitForFunction(() => document.querySelector('.so-count')?.textContent === '2/2');
  await page.close();
});

test('Socials: a hashtag taken back out by tapping it again; a video framed (Square) and shown through its frame; ⋯ → Download post: all, or the ones picked', async () => {
  const page = await kit.browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${kit.origin}${BASE}index.html#/socials/admin`);
  await page.getByLabel('Password', { exact: true }).fill('heron42'); await page.getByLabel('Password again').fill('heron42');
  await page.getByRole('button', { name: 'Set password' }).click();
  await page.getByLabel('Username', { exact: true }).fill('owner.me'); await page.getByRole('button', { name: 'Create account' }).click();
  // A first post with #sun, so # Community has it.
  await page.getByRole('button', { name: 'New post' }).first().click();
  await page.getByLabel('Photo or video').setInputFiles(await photo(page)); await page.getByRole('dialog', { name: 'Edit photo' }).getByRole('button', { name: 'Done' }).click();
  await page.locator('.so-new-prev img').waitFor(); await page.getByLabel('Caption').fill('First #sun');
  await page.getByRole('button', { name: 'Share', exact: true }).click(); await page.locator('.so-post', { hasText: 'First' }).first().waitFor();
  // A video and a photo; the video framed square.
  await page.getByRole('button', { name: 'New post' }).first().click();
  await page.getByLabel('Photo or video').setInputFiles([await clip(page), { ...(await photo(page)), name: 'pic.png' }]);
  await page.getByRole('dialog', { name: 'Edit photo' }).getByRole('button', { name: 'Done' }).click();
  await page.locator('.so-mrow[data-status="ready"]').nth(1).waitFor({ timeout: 20000 });
  await page.getByLabel('Caption').fill('Clip and pic');
  await page.getByRole('button', { name: /^# Community/ }).click();
  const chip = page.getByRole('group', { name: 'Hashtags used before' }).getByRole('button', { name: /#sun/ });
  await chip.click(); assert.equal(await page.getByLabel('Caption', { exact: true }).inputValue(), 'Clip and pic #sun');
  await chip.click(); assert.equal(await page.getByLabel('Caption', { exact: true }).inputValue(), 'Clip and pic', 'tapped again: taken out');
  await page.locator('.so-mrow').first().locator('.so-mrow-thumb').click();
  await page.getByRole('button', { name: '✂︎ Frame video' }).click();
  const fr = page.getByRole('dialog', { name: 'Frame video' }); await fr.waitFor();
  await fr.getByRole('button', { name: 'Square' }).click();
  await fr.getByRole('button', { name: 'Done' }).click();
  assert.match(await page.locator('.so-mrow').first().textContent(), /framed/);
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  await page.locator('.so-reel').first().waitFor();
  const box = await page.locator('.so-reel .so-vfit').first().boundingBox();
  assert.ok(box && Math.abs(box.width - box.height) < 2, `shown square in Reels (${box?.width}×${box?.height})`);
  // ⋯ → Download post: the picker, all or some.
  await page.getByRole('button', { name: 'Profile' }).click(); await page.locator('.so-grid .so-tile').first().click();
  await page.evaluate(() => { navigator.canShare = () => true; navigator.share = async (d) => { window.__shared = d.files.map((f) => f.name); }; });
  const post = page.locator('.so-post', { hasText: 'Clip and pic' }).first(); await post.waitFor();
  await post.getByRole('button', { name: 'Post options' }).click(); await page.getByRole('button', { name: 'Download post…' }).click();
  const dl = page.getByRole('dialog', { name: 'Download post' }); await dl.waitFor();
  assert.equal(await dl.locator('.so-dl-item').count(), 2);
  await dl.getByRole('button', { name: 'Photo 2' }).click();
  await dl.getByRole('button', { name: /Download selected \(1\)/ }).click();
  await page.waitForFunction(() => window.__shared);
  const one = await page.evaluate(() => window.__shared); assert.equal(one.length, 1); assert.match(one[0], /owner\.me_.*_1\.webm/);
  await page.evaluate(() => { window.__shared = null; });
  await post.getByRole('button', { name: 'Post options' }).click(); await page.getByRole('button', { name: 'Download post…' }).click();
  await page.getByRole('dialog', { name: 'Download post' }).getByRole('button', { name: 'Download all (2)' }).click();
  await page.waitForFunction(() => window.__shared);
  assert.equal((await page.evaluate(() => window.__shared)).length, 2);
  assert.deepEqual(errors, []);
  await page.close();
});

test('Socials: writing text never leaves the app: posting (photo read, auto-caption), generated comments and messages answered by themselves make no outside request', async () => {
  const page = await kit.browser.newPage({ viewport: { width: 390, height: 844 } });
  const outside = []; page.on('request', (r) => { const u = r.url(); if (!u.startsWith(kit.origin) && !u.startsWith('blob:') && !u.startsWith('data:')) outside.push(`${r.method()} ${u}`); });
  await page.goto(`${kit.origin}${BASE}index.html#/socials/admin`);
  await page.getByLabel('Password', { exact: true }).fill('heron42'); await page.getByLabel('Password again').fill('heron42');
  await page.getByRole('button', { name: 'Set password' }).click();
  await page.getByLabel('Username', { exact: true }).fill('owner.me'); await page.getByRole('button', { name: 'Create account' }).click();
  for (const h of ['amy', 'bo']) { await page.locator('.so-switch').click(); await page.getByRole('button', { name: '+ Add New' }).click(); await page.getByLabel('Username', { exact: true }).fill(h); await page.getByRole('button', { name: 'Create account' }).click(); }
  await page.locator('.so-switch').click(); await page.getByRole('button', { name: 'Use @owner.me (Owner)' }).click();
  // A post: its photo read and a caption written on the phone.
  await page.getByRole('button', { name: 'New post' }).first().click();
  await page.getByLabel('Photo or video').setInputFiles(await photo(page)); await page.getByRole('dialog', { name: 'Edit photo' }).getByRole('button', { name: 'Done' }).click();
  await page.locator('.so-mrow[data-status="ready"]').first().waitFor();
  await page.getByRole('button', { name: '✨ Suggest caption' }).click();
  await page.waitForFunction(() => document.querySelector('textarea[aria-label="Caption"]')?.value.length > 3, null, { timeout: 30000 });
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  const post = page.locator('.so-post').first(); await post.waitFor();
  // Comments generated.
  await post.getByRole('button', { name: 'Comments', exact: true }).click();
  await page.getByRole('button', { name: 'Generate 3 comments' }).click(); await page.locator('.so-comment').nth(2).waitFor();
  // A message, answered by itself.
  await page.getByRole('button', { name: 'Messages' }).first().click(); await page.getByRole('button', { name: 'Message @amy' }).click();
  await page.getByLabel('Message', { exact: true }).fill('i just got the job!!'); await page.getByRole('button', { name: 'Send', exact: true }).click();
  await page.locator('.so-bubble:not(.mine):not(.so-typing)').first().waitFor({ timeout: 10000 });
  assert.deepEqual(outside, [], 'nothing left the app');
  await page.close();
});

test('Socials: an account\'s Voice and Into in its profile (kept); home-screen shortcuts open a new post and messages, behind the password', async () => {
  const page = await kit.browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${kit.origin}${BASE}index.html#/socials/admin`);
  await page.getByLabel('Password', { exact: true }).fill('heron42'); await page.getByLabel('Password again').fill('heron42');
  await page.getByRole('button', { name: 'Set password' }).click();
  await page.getByLabel('Username', { exact: true }).fill('owner.me'); await page.getByRole('button', { name: 'Create account' }).click();
  await page.locator('.so-switch').click(); await page.getByRole('button', { name: '+ Add New' }).click();
  await page.getByLabel('Username', { exact: true }).fill('kai');
  await page.getByLabel('Voice', { exact: true }).selectOption('chill'); await page.getByLabel('Into').fill('surfing, dry humor');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.getByText('Welcome to your feed').waitFor();
  const acc = await page.evaluate(async () => { const { loadState } = await import('./apps/socials/socials-store.js'); const { state } = await loadState(); const a = state.accounts.find((x) => x.handle === 'kai'); return [a.voice, a.interests]; });
  assert.deepEqual(acc, ['chill', 'surfing, dry humor']);
  // Edit profile shows them, to change.
  await page.getByRole('button', { name: 'Profile' }).first().click();
  await page.getByRole('button', { name: 'Edit profile' }).click();
  assert.equal(await page.getByLabel('Voice', { exact: true }).inputValue(), 'chill'); assert.equal(await page.getByLabel('Into').inputValue(), 'surfing, dry humor');
  // Shortcuts: a new post (after the password), then messages.
  await page.goto(`${kit.origin}${BASE}index.html#/socials/new`); await page.reload();
  const pass = page.getByLabel('Password', { exact: true }); await pass.or(page.getByText(/New post as @/)).first().waitFor();
  if (await pass.count()) { await pass.fill('heron42'); await page.getByRole('button', { name: /^(Open|Unlock)$/ }).first().click(); }
  await page.getByText(/New post as @kai/).waitFor();
  assert.equal(await page.evaluate(() => location.hash), '#/privatesocials', 'the shortcut not left in the address');
  await page.goto(`${kit.origin}${BASE}index.html#/socials/inbox`); await page.reload();
  const pass2 = page.getByLabel('Password', { exact: true }); const inbox = page.getByText(/Messages · @kai/); await pass2.or(inbox).first().waitFor();
  if (await pass2.count()) { await pass2.fill('heron42'); await page.getByRole('button', { name: /^(Open|Unlock)$/ }).first().click(); }
  await inbox.first().waitFor();
  assert.deepEqual(errors, []);
  await page.close();
});

test('the phone\'s database connection cut mid-session (as iPhone Safari does under memory pressure): Socials and the scanner still see the accounts, no setup shown, no signing in again', async () => {
  const page = await kit.browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${kit.origin}${BASE}index.html#/socials/admin`);
  await page.getByLabel('Password', { exact: true }).fill('heron42'); await page.getByLabel('Password again').fill('heron42');
  await page.getByRole('button', { name: 'Set password' }).click();
  await page.getByLabel('Username', { exact: true }).fill('owner.me'); await page.getByRole('button', { name: 'Create account' }).click();
  await page.getByRole('button', { name: 'New post' }).first().waitFor();
  const cut = (how) => page.evaluate(async (h) => {
    const { idbDebug } = await import('./lib/idb.js'); const db = await idbDebug.connection();
    if (h === 'closed-by-browser') db.onclose?.(); // (Safari closing it: the close event)
    db.close(); // (and the connection unusable: every request on it fails)
    return idbDebug.opens();
  }, how);
  // Cut quietly (no close event): the next request fails, and a fresh connection is opened for it.
  const before = await cut('quiet');
  await page.evaluate(() => { location.hash = '#/notes'; }); await page.waitForURL(/#\/notes/);
  await page.evaluate(() => { location.hash = '#/socials/admin'; });
  await page.getByRole('button', { name: 'New post' }).first().waitFor();
  assert.equal(await page.locator('.so-welcome').count(), 0, 'no setup screen');
  assert.ok(await page.evaluate(async () => (await import('./lib/idb.js')).idbDebug.opens()) > before, 'a fresh connection opened');
  // The scanner's view of Socials: the account, read through the new connection.
  assert.deepEqual((await page.evaluate(async () => (await import('./tools/saved/scanner.js')).accountChoices())).map((a) => a.handle), ['owner.me']);
  // Closed by the browser (its close event): the same.
  await cut('closed-by-browser');
  assert.deepEqual((await page.evaluate(async () => (await import('./tools/saved/scanner.js')).accountChoices())).map((a) => a.handle), ['owner.me']);
  await page.evaluate(() => { location.hash = '#/notes'; }); await page.waitForURL(/#\/notes/);
  await page.evaluate(() => { location.hash = '#/socials/admin'; });
  await page.getByRole('button', { name: 'New post' }).first().waitFor();
  assert.equal(await page.locator('.so-welcome').count(), 0, 'no setup screen');
  // A read that can't be done at all (no database): an error, never "no accounts".
  const err = await page.evaluate(async () => {
    const open = IDBFactory.prototype.open; const { idbDebug } = await import('./lib/idb.js'); (await idbDebug.connection()).close();
    IDBFactory.prototype.open = function () { throw Object.assign(new Error('gone'), { name: 'UnknownError' }); };
    try { await (await import('./apps/socials/socials-store.js')).loadState(); return 'loaded'; } catch (e) { return e.message; } finally { IDBFactory.prototype.open = open; }
  });
  assert.match(err, /couldn't be read on this phone/);
  assert.deepEqual(errors, []);
  await page.close();
});
