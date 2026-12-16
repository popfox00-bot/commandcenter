// Socials (web/apps/socials/socials-core.js): accounts, following, the feed, likes, comments, removing,
// and state read back from storage made safe.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emptyState, addAccount, editAccount, removeAccount, toggleFollow, isFollowing, followersOf, addPost, feedFor, toggleLike, addComment, searchAccounts, normalize, cleanHandle, handleProblem, timeAgo, countLabel, postsBy, ownerOf, accountsInOrder, setOwner, editPost, reelsOf, sendMessage, conversation, conversationsOf, markRead, unreadCount, mergeStates, taggedIn, captionParts } from '../web/apps/socials/socials-core.js';

test('handles: cleaned as typed, never two the same', () => {
  assert.equal(cleanHandle(' @Maya Shoots!! '), 'mayashoots');
  const s = emptyState(); addAccount(s, { handle: 'maya' });
  assert.match(handleProblem(s, 'MAYA'), /already/);
  assert.match(handleProblem(s, '!!!'), /Pick a username/);
  assert.throws(() => addAccount(s, { handle: '@maya' }), /already/);
});

test('the first account is the one in use; the feed is your posts and those you follow, newest first', () => {
  const s = emptyState();
  const a = addAccount(s, { handle: 'a' }); const b = addAccount(s, { handle: 'b' }); const c = addAccount(s, { handle: 'c' });
  assert.equal(s.me, a.id);
  const pb = addPost(s, b.id, { caption: 'from b' }); pb.at = 1000;
  const pc = addPost(s, c.id, { caption: 'from c' }); pc.at = 2000;
  const pa = addPost(s, a.id, { caption: 'from a' }); pa.at = 1500;
  assert.deepEqual(feedFor(s, a.id).map((p) => p.caption), ['from a'], 'nothing followed: only your own');
  assert.equal(toggleFollow(s, a.id, b.id), true);
  assert.equal(toggleFollow(s, a.id, a.id), false, 'not yourself');
  assert.deepEqual(feedFor(s, a.id).map((p) => p.caption), ['from a', 'from b']);
  assert.ok(isFollowing(s, a.id, b.id) && !isFollowing(s, b.id, a.id));
  assert.deepEqual(followersOf(s, b.id).map((x) => x.handle), ['a']);
  assert.equal(toggleFollow(s, a.id, b.id), false, 'unfollowed');
  assert.deepEqual(feedFor(s, a.id).map((p) => p.caption), ['from a']);
});

test('likes and comments by the account in use; a post needs a photo or words', () => {
  const s = emptyState(); const a = addAccount(s, { handle: 'a' }); const b = addAccount(s, { handle: 'b' });
  assert.throws(() => addPost(s, a.id, { caption: '  ' }), /photo/);
  const p = addPost(s, a.id, { caption: 'hi' });
  assert.equal(toggleLike(s, p.id, b.id), true); assert.deepEqual(p.likes, [b.id]);
  assert.equal(toggleLike(s, p.id, b.id), false); assert.deepEqual(p.likes, []);
  assert.equal(addComment(s, p.id, b.id, '   '), null);
  assert.equal(addComment(s, p.id, b.id, ' nice ').text, 'nice');
});

test('editing and removing an account: its posts, follows, likes and comments go with it', () => {
  const s = emptyState(); const a = addAccount(s, { handle: 'a' }); const b = addAccount(s, { handle: 'b' });
  assert.throws(() => editAccount(s, b.id, { handle: 'a' }), /already/);
  editAccount(s, b.id, { handle: 'bee', bio: 'hello' }); assert.equal(b.handle, 'bee');
  const p = addPost(s, a.id, { caption: 'x' }); toggleFollow(s, a.id, b.id); toggleLike(s, p.id, b.id); addComment(s, p.id, b.id, 'yo');
  addPost(s, b.id, { caption: 'by b' });
  removeAccount(s, b.id);
  assert.equal(s.accounts.length, 1); assert.deepEqual(a.following, []); assert.deepEqual(p.likes, []); assert.deepEqual(p.comments, []);
  assert.deepEqual(postsBy(s, b.id), []);
  removeAccount(s, a.id); assert.equal(s.me, null);
});

test('search, time ago, counts, and state from storage made safe', () => {
  const s = emptyState(); addAccount(s, { handle: 'maya.shoots', name: 'Maya' }); addAccount(s, { handle: 'jordan' });
  assert.deepEqual(searchAccounts(s, '@MAY').map((a) => a.handle), ['maya.shoots']);
  assert.equal(searchAccounts(s, '').length, 2);
  assert.equal(timeAgo(0, 30_000), 'now'); assert.equal(timeAgo(0, 5 * 60_000), '5m'); assert.equal(timeAgo(0, 3 * 3600_000), '3h'); assert.equal(timeAgo(0, 2 * 86400_000), '2d');
  assert.equal(countLabel(1204), '1,204'); assert.equal(countLabel(12500), '12.5K'); assert.equal(countLabel(3_100_000), '3.1M');
  const n = normalize({ accounts: [{ id: 'x', handle: 'x', following: ['x', 'gone'] }, { bad: 1 }], posts: [{ id: 'p', by: 'gone' }, { id: 'q', by: 'x', likes: ['gone', 'x'] }], me: 'gone' });
  assert.equal(n.accounts.length, 1); assert.deepEqual(n.accounts[0].following, []); assert.equal(n.posts.length, 1); assert.deepEqual(n.posts[0].likes, ['x']); assert.equal(n.me, 'x');
  assert.deepEqual(normalize(null), emptyState());
});

/** A Saved Files script stand-in: folders in the main folder by name, files in each (same names replaced). */
function fakeDrive() {
  const folders = new Map(); let n = 0; const seen = [];
  return {
    seen,
    folders: async () => [...folders.keys()].map((name) => ({ id: `f:${name}`, name, path: name })),
    browse: async (id) => ({ files: [...(folders.get(id.slice(2)) ?? new Map()).values()].map(({ id: fid, name }) => ({ id: fid, name })), folders: [], path: [] }),
    async upload(file, from, folder) {
      const m = folders.get(folder) ?? new Map(); folders.set(folder, m);
      const bytes = new Uint8Array(await file.arrayBuffer()); seen.push(bytes);
      m.set(file.name, { id: `x${++n}`, name: file.name, bytes, type: file.type });
      return { id: `x${n}`, name: file.name };
    },
    async download(id) { for (const m of folders.values()) for (const f of m.values()) if (f.id === id) return new File([f.bytes], f.name, { type: f.type }); throw new Error('gone'); },
  };
}

test('sync between two phones through Drive: encrypted there, merged both ways, photos sent once, a wrong password refused', async () => {
  const { syncSocials, WrongPassword, opens, remoteHeader } = await import('../web/apps/socials/socials-sync.js');
  const drive = fakeDrive(); const pw = 'blue-heron-42'; const fast = { iterations: 1000 };
  const photo = new Blob([new Uint8Array([0xff, 0xd8, 1, 2, 3, 4, 5, 6, 7, 8])], { type: 'image/jpeg' });
  // Phone A: an account and a post with a photo, sent first (the copy in Drive made now: a recovery key).
  const A = emptyState(); const maya = addAccount(A, { handle: 'maya' }); addPost(A, maya.id, { image: photo, caption: 'Sunset at the pier' });
  const r1 = await syncSocials(drive, A, pw, fast);
  assert.ok(r1.recoveryKey, 'a recovery key, shown once'); assert.equal(r1.sent, 1);
  // (Nothing readable in Drive: no caption, no handle in any file sent but the key file's wrapped key.)
  const text = drive.seen.map((b) => new TextDecoder().decode(b)).join('\n');
  assert.ok(!text.includes('Sunset') && !text.includes('maya'), 'encrypted in Drive');
  assert.ok(await opens(await remoteHeader(drive), pw) && !(await opens(await remoteHeader(drive), 'nope')));
  // Phone B, empty: the same password brings everything, the photo too.
  const r2 = await syncSocials(drive, emptyState(), pw, fast);
  assert.equal(r2.recoveryKey, null); assert.equal(r2.fetched, 1);
  const B = r2.state;
  assert.deepEqual(B.posts.map((p) => p.caption), ['Sunset at the pier']);
  assert.deepEqual([...new Uint8Array(await B.posts[0].image.arrayBuffer())], [...new Uint8Array(await photo.arrayBuffer())]);
  // B adds an account that follows maya and likes the post; A meanwhile edits its bio. Both synced: both have both.
  const jo = addAccount(B, { handle: 'jordan' }); B.me = jo.id; toggleFollow(B, jo.id, maya.id); toggleLike(B, B.posts[0].id, jo.id);
  await new Promise((r) => setTimeout(r, 5));
  const A2 = r1.state; editAccount(A2, maya.id, { bio: 'photos' });
  const rb = await syncSocials(drive, B, pw, fast); assert.equal(rb.sent, 0, 'the photo isn\'t sent again');
  const ra = await syncSocials(drive, A2, pw, fast);
  assert.deepEqual(ra.state.accounts.map((a) => a.handle).sort(), ['jordan', 'maya']);
  assert.equal(ra.state.me, maya.id, 'each phone keeps the account it\'s using');
  assert.deepEqual(feedFor(ra.state, jo.id).map((p) => p.caption), ['Sunset at the pier']);
  assert.equal(ra.state.accounts.find((a) => a.handle === 'maya').bio, 'photos');
  // A deletes the post; B, syncing after, loses it too (not brought back).
  removeAccount(ra.state, jo.id);
  await syncSocials(drive, ra.state, pw, fast);
  const rb2 = await syncSocials(drive, rb.state, pw, fast);
  assert.deepEqual(rb2.state.accounts.map((a) => a.handle), ['maya'], 'a deletion on one phone reaches the other');
  // Another password: refused, nothing changed.
  await assert.rejects(syncSocials(drive, emptyState(), 'wrong-password', fast), WrongPassword);
});

test('the Owner: the first account, always listed first; made another; never two; a deleted Owner passes it on', () => {
  const s = emptyState(); const o = addAccount(s, { handle: 'me' }); const b = addAccount(s, { handle: 'b' }); const c = addAccount(s, { handle: 'c' });
  assert.ok(o.owner && !b.owner && !c.owner); o.at = 1; b.at = 2; c.at = 3;
  s.accounts.reverse();
  assert.deepEqual(accountsInOrder(s).map((a) => a.handle), ['me', 'b', 'c']);
  assert.equal(setOwner(s, c.id), true); assert.equal(ownerOf(s).handle, 'c'); assert.ok(!o.owner);
  assert.deepEqual(accountsInOrder(s).map((a) => a.handle), ['c', 'me', 'b']);
  // (Two marked Owner (two phones each made one): the one made so last.)
  o.owner = true; o.upd = c.upd + 10; assert.equal(normalize(s).accounts.filter((a) => a.owner).map((a) => a.handle).join(), 'me');
  // (None marked (an older copy): the oldest account.)
  const n = normalize({ accounts: [{ id: 'y', handle: 'y', at: 5 }, { id: 'x', handle: 'x', at: 1 }] }); assert.equal(ownerOf(n).handle, 'x');
  removeAccount(s, c.id); assert.equal(ownerOf(s).handle, 'me', 'passed on to the oldest');
});

test('messages between accounts: sent, in order, unread until read; merged from two phones; gone with an account', () => {
  const s = emptyState(); const a = addAccount(s, { handle: 'a' }); const b = addAccount(s, { handle: 'b' }); const c = addAccount(s, { handle: 'c' });
  assert.equal(sendMessage(s, a.id, a.id, 'me?'), null); assert.equal(sendMessage(s, a.id, b.id, '  '), null);
  const m1 = sendMessage(s, a.id, b.id, 'hi b'); m1.at = 1000; const m2 = sendMessage(s, b.id, a.id, 'hi a'); m2.at = 2000; const m3 = sendMessage(s, c.id, b.id, 'yo'); m3.at = 3000;
  s.reads = {};
  assert.deepEqual(conversation(s, a.id, b.id).map((m) => m.text), ['hi b', 'hi a']);
  assert.equal(unreadCount(s, b.id), 2); assert.deepEqual(conversationsOf(s, b.id).map((x) => [x.other.handle, x.unread]), [['c', 1], ['a', 1]]);
  markRead(s, b.id, a.id, 2000); assert.equal(unreadCount(s, b.id), 1);
  const other = JSON.parse(JSON.stringify(s)); const m4 = sendMessage(other, a.id, b.id, 'from the other phone');
  const merged = mergeStates(s, other); assert.ok(conversation(merged, a.id, b.id).some((m) => m.id === m4.id)); assert.equal(merged.reads[b.id][a.id], 2000);
  removeAccount(merged, c.id); assert.equal(conversationsOf(merged, b.id).length, 1);
  assert.equal(mergeStates(merged, other).messages.some((m) => m.from === c.id), false, 'not brought back by the other copy');
});

test('videos: Reels has only them, newest first; a post edited (caption, photo) is marked so', () => {
  const s = emptyState(); const a = addAccount(s, { handle: 'a' });
  const img = new Blob(['x']); const vid = new Blob(['v'], { type: 'video/mp4' });
  const p1 = addPost(s, a.id, { image: img, caption: 'photo' }); const v1 = addPost(s, a.id, { image: img, video: vid, caption: 'clip 1' }); v1.at = 1; const v2 = addPost(s, a.id, { video: vid, caption: 'clip 2' }); v2.at = 2;
  assert.equal(v1.kind, 'video'); assert.ok(v1.videoId); assert.equal(p1.kind, 'photo');
  assert.deepEqual(reelsOf(s).map((p) => p.caption), ['clip 2', 'clip 1']);
  const old = p1.imageId; editPost(s, p1.id, { caption: 'photo, edited', image: new Blob(['y']) });
  assert.equal(p1.caption, 'photo, edited'); assert.notEqual(p1.imageId, old); assert.ok(p1.edited > 0);
  assert.equal(normalize(JSON.parse(JSON.stringify({ ...s, posts: s.posts.map(({ image, video, ...p }) => p) }))).posts.find((p) => p.id === v2.id).kind, 'video', 'kept a video when its file isn\'t here');
});

test('tags, @mentions and shared posts: only real accounts; tagged posts per account; a post shared in a message; gone with the account', () => {
  const s = emptyState(); const a = addAccount(s, { handle: 'a' }); const b = addAccount(s, { handle: 'b.c' });
  const p = addPost(s, a.id, { caption: 'Hi @b.c and @nobody, @B.C.', tags: [b.id, b.id, 'ghost'] });
  assert.deepEqual(p.tags, [b.id], 'each once, real ones');
  assert.deepEqual(taggedIn(s, b.id).map((x) => x.id), [p.id]);
  assert.deepEqual(captionParts(s, p.caption).map((x) => x.handle ?? x.text), ['Hi ', 'b.c', ' and @nobody, ', 'b.c', '.']);
  assert.equal(sendMessage(s, a.id, b.id, '', { post: 'nope' }), null, 'nothing to send');
  const m = sendMessage(s, a.id, b.id, '', { post: p.id }); assert.equal(m.post, p.id);
  assert.equal(normalize(JSON.parse(JSON.stringify(s))).messages[0].post, p.id, 'kept');
  removeAccount(s, b.id); assert.deepEqual(p.tags, []);
});

test('posts of several: their photos and videos in order, each its own id; kept and merged; Reels shuffled', async () => {
  const { mediaOf, shuffled } = await import('../web/apps/socials/socials-core.js');
  const s = emptyState(); const a = addAccount(s, { handle: 'a' });
  const img = (t) => new Blob([t], { type: 'image/jpeg' }); const vid = new Blob(['v'], { type: 'video/mp4' });
  const p = addPost(s, a.id, { image: img('1'), caption: 'trip', more: [{ image: img('2') }, { image: img('s'), video: vid }, {}] });
  const m = mediaOf(p); assert.equal(m.length, 3, 'empty ones left out'); assert.deepEqual(m.map((x) => x.kind), ['photo', 'photo', 'video']);
  assert.equal(new Set(m.flatMap((x) => [x.imageId, x.videoId]).filter(Boolean)).size, 4, 'each its own id');
  const back = normalize(JSON.parse(JSON.stringify({ ...s, posts: s.posts.map(({ image, video, ...q }) => ({ ...q, more: q.more.map(({ image: i2, video: v2, ...r }) => r) })) })));
  assert.deepEqual(mediaOf(back.posts[0]).map((x) => x.imageId), m.map((x) => x.imageId), 'ids kept without the files');
  assert.ok(addPost(s, a.id, { image: img('x'), more: Array.from({ length: 15 }, () => ({ image: img('y') })) }).more.length <= 9, 'ten at most');
  let seed = 7; const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const order = shuffled([1, 2, 3, 4, 5, 6, 7, 8], rand); assert.deepEqual([...order].sort(), [1, 2, 3, 4, 5, 6, 7, 8]); assert.notDeepEqual(order, [1, 2, 3, 4, 5, 6, 7, 8]);
});

test('a post of several goes to another phone through Drive whole: every photo and video in it', async () => {
  const { syncSocials, pendingFiles } = await import('../web/apps/socials/socials-sync.js');
  const { mediaOf } = await import('../web/apps/socials/socials-core.js');
  const drive = fakeDrive(); const fast = { iterations: 1000 };
  const A = emptyState(); const a = addAccount(A, { handle: 'a' });
  addPost(A, a.id, { image: new Blob([new Uint8Array([0xff, 0xd8, 1])], { type: 'image/jpeg' }), more: [{ image: new Blob([new Uint8Array([0xff, 0xd8, 2])], { type: 'image/jpeg' }) }, { image: new Blob([new Uint8Array([0xff, 0xd8, 3])], { type: 'image/jpeg' }), video: new Blob([new Uint8Array([0, 0, 0, 0x20, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d])], { type: 'video/mp4' }) }] });
  assert.equal(pendingFiles(A, [], true), 5, 'four files and the posts');
  const r1 = await syncSocials(drive, A, 'pw-1234', fast); assert.equal(r1.sent, 4);
  assert.equal(pendingFiles(r1.state, r1.driveMedia, false), 0);
  const B = (await syncSocials(drive, emptyState(), 'pw-1234', fast)).state;
  const m = mediaOf(B.posts[0]);
  assert.deepEqual(m.map((x) => x.kind), ['photo', 'photo', 'video']);
  assert.deepEqual(await Promise.all(m.map(async (x) => (await x.image.arrayBuffer()).byteLength)), [3, 3, 3]);
  assert.equal(m[2].video.type, 'video/mp4');
});

test('drafts, pins and the trash: drafts aren\'t shared; three pinned at most, first on the profile; deleted posts come back for a week, then go', async () => {
  const c = await import('../web/apps/socials/socials-core.js');
  const s = emptyState(); const a = addAccount(s, { handle: 'a' }); const b = addAccount(s, { handle: 'b' }); toggleFollow(s, b.id, a.id);
  const old = addPost(s, a.id, { caption: 'old' }); old.at = 1000;
  const d = addPost(s, a.id, { caption: 'draft #x', draft: true });
  assert.deepEqual(feedFor(s, b.id).map((p) => p.caption), ['old'], 'a draft isn\'t in the feed');
  assert.deepEqual(c.draftsOf(s, a.id).map((p) => p.id), [d.id]); assert.equal(c.postsWithTag(s, 'x').length, 0, 'nor under its hashtag');
  const ps = [1, 2, 3, 4].map((i) => { const p = addPost(s, a.id, { caption: `p${i}` }); p.at = 2000 + i; return p; });
  c.togglePin(s, old.id); c.togglePin(s, ps[0].id); c.togglePin(s, ps[1].id);
  assert.throws(() => c.togglePin(s, ps[2].id), /3 posts/);
  assert.deepEqual(postsBy(s, a.id).slice(0, 3).map((p) => p.caption).sort(), ['old', 'p1', 'p2'], 'pinned first');
  assert.equal(c.togglePin(s, old.id), false, 'unpinned');
  c.trashPost(s, ps[3].id, 5000);
  assert.ok(!postsBy(s, a.id).some((p) => p.id === ps[3].id), 'deleted: off the profile');
  assert.equal(c.trashOf(s, 5000 + 86400000)[0].daysLeft, 6);
  c.restorePost(s, ps[3].id); assert.ok(postsBy(s, a.id).some((p) => p.id === ps[3].id), 'brought back');
  c.trashPost(s, ps[3].id, 5000);
  assert.equal(c.emptyOldTrash(s, 5000 + 6 * 86400000), 0, 'still there after six days');
  assert.equal(c.emptyOldTrash(s, 5000 + 8 * 86400000), 1, 'gone after more than seven');
  assert.equal(c.postById(s, ps[3].id), null); assert.ok(s.gone[ps[3].id], 'and gone from the other devices too');
});

test('stories, comments for new posts, hashtags', async () => {
  const c = await import('../web/apps/socials/socials-core.js');
  const s = emptyState(); const a = addAccount(s, { handle: 'a' }); for (const h of ['b', 'c', 'd', 'e']) addAccount(s, { handle: h });
  const now = 10 * 86400000;
  const p1 = addPost(s, a.id, { caption: 'yesterday' }); p1.at = now - 25 * 3600000;
  const p2 = addPost(s, a.id, { caption: 'this morning #Beach' }); p2.at = now - 5 * 3600000;
  const p3 = addPost(s, a.id, { caption: 'just now #beach #sun' }); p3.at = now - 60000;
  assert.deepEqual(c.storiesOf(s, a.id, now).map((p) => p.caption), ['this morning #Beach', 'just now #beach #sun'], 'the last 24 hours, oldest first');
  let seed = 3; const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const cm = c.autoComment(s, p3.id, { rand, now });
  assert.equal(cm.length, 3); assert.equal(new Set(cm.map((x) => x.by)).size, 3, 'three different accounts');
  assert.ok(cm.every((x) => x.by !== a.id && c.NICE_COMMENTS.includes(x.text)), 'not the poster; from the list');
  assert.ok(c.NICE_COMMENTS.every((t) => /\p{Extended_Pictographic}/u.test(t)), 'each with an emoji');
  const solo = emptyState(); const o = addAccount(solo, { handle: 'o' }); const q = addPost(solo, o.id, { caption: 'x' });
  assert.deepEqual(c.autoComment(solo, q.id), [], 'no one else: none');
  assert.deepEqual(c.postsWithTag(s, '#BEACH').map((p) => p.id), [p3.id, p2.id]);
  assert.deepEqual(c.searchTags(s, 'b'), [{ tag: 'beach', count: 2 }]);
  assert.deepEqual(c.searchTags(s, '').map((t) => t.tag), ['beach', 'sun']);
});

test('collabs: invited accounts get a request; accepted, the post is on their profile and their followers\' feeds; declined or left, it isn\'t; a draft\'s are asked when it\'s shared', async () => {
  const c = await import('../web/apps/socials/socials-core.js');
  const s = emptyState(); const a = addAccount(s, { handle: 'a' }); const b = addAccount(s, { handle: 'b' }); const d = addAccount(s, { handle: 'd' }); const f = addAccount(s, { handle: 'fan' });
  toggleFollow(s, f.id, b.id); // (fan follows b, not a)
  const p = addPost(s, a.id, { caption: 'together' });
  assert.deepEqual(c.setCollabs(s, p.id, [b.id, d.id, a.id, 'ghost']), [b.id, d.id], 'not the poster, real ones');
  const req = s.messages.filter((m) => m.collab === p.id); assert.deepEqual(req.map((m) => m.to).sort(), [b.id, d.id].sort(), 'a request each');
  assert.equal(c.unreadCount(s, b.id), 1);
  assert.ok(!postsBy(s, b.id).some((x) => x.id === p.id), 'not on b\'s profile until accepted');
  assert.equal(c.answerCollab(s, p.id, b.id, true), true); assert.equal(c.answerCollab(s, p.id, b.id, false), false, 'answered once');
  c.answerCollab(s, p.id, d.id, false);
  assert.ok(postsBy(s, b.id).some((x) => x.id === p.id), 'on b\'s profile');
  assert.ok(!postsBy(s, d.id).some((x) => x.id === p.id), 'not d\'s (declined)');
  assert.deepEqual(feedFor(s, f.id).map((x) => x.id), [p.id], 'in b\'s followers\' feed');
  assert.deepEqual(c.collabsOf(p), [b.id]);
  c.leaveCollab(s, p.id, b.id); assert.ok(!postsBy(s, b.id).some((x) => x.id === p.id), 'left');
  assert.equal(normalize(JSON.parse(JSON.stringify(s))).messages.filter((m) => m.collab).length, 2, 'requests kept');
  const dr = addPost(s, a.id, { caption: 'later', draft: true }); c.setCollabs(s, dr.id, [d.id]);
  assert.equal(s.messages.filter((m) => m.collab === dr.id).length, 0, 'a draft: not asked yet');
  dr.draft = false; c.sendCollabRequests(s, dr.id); assert.equal(s.messages.filter((m) => m.collab === dr.id).length, 1, 'asked when shared');
  removeAccount(s, d.id); assert.equal(dr.collab.length, 0);
});

test('saved posts (each account\'s own) and views (counted per device, added up, merged with nothing lost; a view isn\'t an edit); the popular likelier first', async () => {
  const c = await import('../web/apps/socials/socials-core.js');
  const s = emptyState(); const a = addAccount(s, { handle: 'a' }); const b = addAccount(s, { handle: 'b' });
  const p = addPost(s, a.id, { caption: 'one' }); const q = addPost(s, a.id, { caption: 'two' });
  assert.equal(c.toggleSave(s, b.id, p.id), true); c.toggleSave(s, b.id, q.id);
  assert.deepEqual(c.savedOf(s, b.id).map((x) => x.caption), ['two', 'one'], 'latest saved first');
  assert.deepEqual(c.savedOf(s, a.id), [], 'b\'s own');
  c.trashPost(s, q.id); assert.deepEqual(c.savedOf(s, b.id).map((x) => x.caption), ['one'], 'a deleted post isn\'t in it');
  assert.equal(c.toggleSave(s, b.id, p.id), false);
  // Views: two devices, merged.
  const upd = p.upd;
  c.addView(s, p.id, 'phone'); c.addView(s, p.id, 'phone');
  assert.equal(c.viewsOf(p), 2); assert.equal(p.upd, upd, 'a view isn\'t a change to it');
  const other = JSON.parse(JSON.stringify(s)); other.posts.find((x) => x.id === p.id).viewsBy = { phone: 1, ipad: 3 };
  toggleLike(other, p.id, b.id); other.posts.find((x) => x.id === p.id).upd = p.upd + 1000; // (the other device also liked it, later: its version wins…)
  const m = mergeStates(s, other); const mp = m.posts.find((x) => x.id === p.id);
  assert.equal(c.viewsOf(mp), 5, '…but views from both: phone 2, iPad 3'); assert.deepEqual(mp.likes, [b.id]);
  assert.equal(c.viewsOf(normalize(JSON.parse(JSON.stringify(m))).posts.find((x) => x.id === p.id)), 5, 'kept');
  // Ranking: a much-viewed post is first far more often than a never-seen one of the same age.
  const t = emptyState(); const o = addAccount(t, { handle: 'o' });
  const hot = addPost(t, o.id, { caption: 'hot' }); const cold = addPost(t, o.id, { caption: 'cold' }); hot.at = cold.at = 1000;
  for (let i = 0; i < 200; i++) c.addView(t, hot.id, 'd');
  let seed = 11; const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  let first = 0; for (let i = 0; i < 400; i++) if (c.rankPosts(t.posts, { now: 2000, rand })[0].id === hot.id) first++;
  assert.ok(first > 260 && first < 400, `the popular first most of the time, not always: ${first}/400`);
  const old = addPost(t, o.id, { caption: 'old' }); old.at = 2000 - 60 * 86400000; const fresh = addPost(t, o.id, { caption: 'fresh' }); fresh.at = 2000;
  let fr = 0; for (let i = 0; i < 400; i++) { const r = c.rankPosts([old, fresh], { now: 2000, rand }); if (r[0].id === fresh.id) fr++; }
  assert.ok(fr > 300, `newer likelier first: ${fr}/400`);
});

test('setMedia: a post\'s photos and videos added, removed and reordered; those it had keep their ids', async () => {
  const { emptyState, addAccount, addPost, setMedia, mediaOf } = await import('../web/apps/socials/socials-core.js');
  const s = emptyState(); const a = addAccount(s, { handle: 'amy' });
  const b = (t) => new Blob([t], { type: 'image/jpeg' });
  const p = addPost(s, a.id, { image: b('1'), more: [{ image: b('2') }, { image: b('s'), video: new Blob(['v'], { type: 'video/mp4' }) }] });
  const [one, two, three] = mediaOf(p);
  setMedia(s, p.id, [three, { kind: 'photo', image: b('new') }, one]);
  const now = mediaOf(p);
  assert.equal(p.kind, 'video'); assert.equal(now.length, 3);
  assert.equal(now[0].videoId, three.videoId); assert.equal(now[0].imageId, three.imageId);
  assert.ok(now[1].imageId && ![one.imageId, two.imageId, three.imageId].includes(now[1].imageId), 'a new id for the new one');
  assert.equal(now[2].imageId, one.imageId); assert.ok(p.edited > 0);
  assert.throws(() => setMedia(s, p.id, []), /at least one/);
});

test('collab requests: the ones not answered, and Accept All', async () => {
  const { emptyState, addAccount, addPost, setCollabs, pendingCollabsFor, acceptAllCollabs, collabsOf } = await import('../web/apps/socials/socials-core.js');
  const s = emptyState(); const o = addAccount(s, { handle: 'own' }); const a = addAccount(s, { handle: 'a' }); const b = addAccount(s, { handle: 'b' });
  const p1 = addPost(s, o.id, { image: new Blob(['1']) }); const p2 = addPost(s, b.id, { image: new Blob(['2']) }); const d = addPost(s, o.id, { image: new Blob(['3']), draft: true });
  setCollabs(s, p1.id, [a.id]); setCollabs(s, p2.id, [a.id]); setCollabs(s, d.id, [a.id]);
  assert.equal(pendingCollabsFor(s, a.id).length, 2, 'not the draft'); assert.equal(pendingCollabsFor(s, a.id, b.id).length, 1);
  assert.equal(acceptAllCollabs(s, a.id, o.id), 1); assert.deepEqual(collabsOf(p1), [a.id]); assert.equal(pendingCollabsFor(s, a.id).length, 1);
  assert.equal(acceptAllCollabs(s, a.id), 1); assert.equal(pendingCollabsFor(s, a.id).length, 0); assert.equal(acceptAllCollabs(s, a.id), 0);
});

test('a video\'s frame: made safe, kept with the post (through edits), shown through it; crop frames resized by a corner', async () => {
  const { emptyState, addAccount, addPost, setMedia, mediaOf, normalize, cleanFit } = await import('../web/apps/socials/socials-core.js');
  const { fitStyle, fitPosition } = await import('../web/apps/socials/socials-videofit.js');
  const { fitFromRect, resizeCrop, fitCrop } = await import('../web/apps/socials/socials-editor.js');
  assert.equal(cleanFit({ x: 0, y: 0, w: 1, h: 1, a: 1 }), null, 'the whole video: no frame');
  assert.equal(cleanFit({ x: 0.6, y: 0, w: 0.6, h: 1, a: 1 }), null, 'outside the video');
  assert.equal(cleanFit('x'), null);
  const f = cleanFit({ x: 0.25, y: 0.1, w: 0.5, h: 0.4, a: 0.7 });
  assert.deepEqual(fitStyle(f), { box: '0.7', video: { width: '200%', height: '250%', left: '-50%', top: '-25%' } });
  assert.equal(fitPosition(f), '50% 17%');
  const s = emptyState(); const a = addAccount(s, { handle: 'a' });
  const p = addPost(s, a.id, { image: new Blob(['s']), video: new Blob(['v']), fit: f, more: [{ image: new Blob(['p']) }] });
  assert.deepEqual(p.fit, f); assert.deepEqual(normalize(JSON.parse(JSON.stringify(s))).posts[0].fit, f);
  const [v, ph] = mediaOf(p); setMedia(s, p.id, [ph, { ...v, fit: { ...f, x: 0 } }]);
  assert.equal(p.fit, undefined, 'a photo first now: no frame on it'); assert.equal(p.more[0].fit.x, 0);
  // Corner drags: the opposite corner stays; inside the picture; never too small.
  const se = resizeCrop({ x: 0.2, y: 0.2, w: 0.5, h: 0.5 }, 'se', 0.1, -0.1); for (const [k2, v2] of Object.entries({ x: 0.2, y: 0.2, w: 0.6, h: 0.4 })) assert.ok(Math.abs(se[k2] - v2) < 1e-9, k2);
  const nw = resizeCrop({ x: 0.2, y: 0.2, w: 0.5, h: 0.5 }, 'nw', -0.5, 0.9); assert.ok(Math.abs(nw.x) < 1e-9 && Math.abs(nw.h - 0.08) < 1e-9 && Math.abs(nw.y + nw.h - 0.7) < 1e-9);
  // A frame as a shape, zoom and place, and back.
  const c = { x: 0.1, y: 0.3, w: 0.4, h: 0.5 }; const k = fitFromRect(c, 1600, 900); const back = fitCrop(k.ratio, k.zoom, k.px, k.py, 1600, 900);
  for (const key of ['x', 'y', 'w', 'h']) assert.ok(Math.abs(back[key] - c[key]) < 1e-6, `${key}: ${back[key]} vs ${c[key]}`);
});

test('faces: matched to accounts by how close their descriptions are (each account once, the closest first); an account\'s face kept with its photo', async () => {
  const { matchFaces, faceDistance } = await import('../web/apps/socials/socials-faces.js');
  const { emptyState, addAccount, editAccount, setFace, normalize } = await import('../web/apps/socials/socials-core.js');
  const vec = (k) => Array.from({ length: 128 }, (_, i) => Math.sin(i * k) * 0.1);
  const near = (v, e) => v.map((x, i) => x + (i % 2 ? e : -e));
  const A = vec(1); const B = vec(2); const C = vec(3);
  assert.ok(faceDistance(A, near(A, 0.02)) < 0.5); assert.ok(faceDistance(A, B) > 0.5); assert.equal(faceDistance(A, null), Infinity);
  const known = [{ id: 'amy', d: A }, { id: 'bo', d: B }];
  assert.deepEqual(matchFaces([{ d: near(B, 0.01) }, { d: near(A, 0.03) }, { d: C }], known).map((x) => x.id), ['bo', 'amy'], 'a stranger matched to no one');
  assert.deepEqual(matchFaces([{ d: near(A, 0.03) }, { d: near(A, 0.01) }], known).map((x) => x.id), ['amy'], 'each account once');
  assert.deepEqual(matchFaces([], known), []);
  const s = emptyState(); const a = addAccount(s, { handle: 'amy', avatar: new Blob(['p']) });
  setFace(s, a.id, A); assert.equal(a.face.length, 128); assert.equal(a.faceOf, a.avatarId);
  assert.equal(normalize(JSON.parse(JSON.stringify(s))).accounts[0].face.length, 128, 'kept');
  editAccount(s, a.id, { avatar: new Blob(['new']) });
  assert.equal(normalize(JSON.parse(JSON.stringify(s))).accounts[0].face, undefined, 'a new photo: the old face let go');
});

test('face sets: a profile photo\'s face, solo posts\' faces for their poster, and a group post\'s faces each to who it clearly is; drafts from Saved Files kept', async () => {
  const { faceSetsFrom, matchFaces } = await import('../web/apps/socials/socials-faces.js');
  const { emptyState, addAccount, setFace, addPost, normalize, savedDrafts } = await import('../web/apps/socials/socials-core.js');
  const vec = (k) => Array.from({ length: 128 }, (_, i) => Math.sin(i * k) * 0.1);
  const near = (v, e) => v.map((x, i) => x + (i % 2 ? e : -e));
  const A = vec(1); const B = vec(2); const C = vec(3);
  const s = emptyState(); const amy = addAccount(s, { handle: 'amy', avatar: new Blob(['a']) }); const bo = addAccount(s, { handle: 'bo', avatar: new Blob(['b']) }); const cy = addAccount(s, { handle: 'cy' });
  setFace(s, amy.id, A); setFace(s, bo.id, B);
  const solo = addPost(s, cy.id, { image: new Blob(['x']) }); solo.faces = [C]; // (cy has no profile face: a solo post is cy)
  const group = addPost(s, amy.id, { image: new Blob(['y']), tags: [bo.id] }); group.faces = [near(B, 0.02), near(A, 0.02)];
  const crowd = addPost(s, amy.id, { image: new Blob(['z']) }); crowd.faces = [near(A, 0.01), near(B, 0.01), C]; // (more faces than people in it: skipped)
  const sets = faceSetsFrom(s);
  const of = (id) => sets.filter((x) => x.id === id).length;
  assert.equal(of(cy.id), 1, 'a solo post counts for its poster'); assert.equal(of(amy.id), 2); assert.equal(of(bo.id), 2, 'the group post\'s faces shared out');
  assert.deepEqual(matchFaces([{ d: near(C, 0.01) }], sets).map((x) => x.id), [cy.id], 'now found by a post alone');
  assert.equal(matchFaces([{ d: near(A, 0.01) }], sets)[0].face, 0, 'which face it was');
  // A draft from Saved Files: kept through a save, listed as waiting.
  const d = addPost(s, bo.id, { image: new Blob(['q']), draft: true }); d.fromSaved = { fileId: 'f9', name: 'beach.jpg', at: 5 };
  const back = normalize(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(back.posts.find((p) => p.id === d.id).fromSaved, { fileId: 'f9', name: 'beach.jpg', at: 5 });
  assert.deepEqual(savedDrafts(back).map((p) => p.id), [d.id]);
  back.posts.find((p) => p.id === d.id).draft = false; assert.deepEqual(savedDrafts(back), [], 'shared: no longer waiting');
});

test('faces learned from what you said: ✓ more of an account\'s faces (matched better), ✕ faces that aren\'t it (not suggested again); kept, at most 24, the latest word wins', async () => {
  const { faceSetsFrom, matchFaces, notFacesFrom } = await import('../web/apps/socials/socials-faces.js');
  const { emptyState, addAccount, setFace, learnFace, normalize, LEARNED } = await import('../web/apps/socials/socials-core.js');
  const vec = (k) => Array.from({ length: 128 }, (_, i) => Math.sin(i * k) * 0.1);
  const near = (v, e) => v.map((x, i) => x + (i % 2 ? e : -e));
  const A = vec(1); const B = vec(2); const side = near(A, 0.035); // (amy from another angle: too far from her profile photo)
  const s = emptyState(); const amy = addAccount(s, { handle: 'amy', avatar: new Blob(['a']) }); const bo = addAccount(s, { handle: 'bo', avatar: new Blob(['b']) });
  setFace(s, amy.id, A); setFace(s, bo.id, B);
  assert.deepEqual(matchFaces([{ d: near(side, 0.03) }], faceSetsFrom(s)), [], 'not found from the profile photo alone');
  assert.ok(learnFace(s, amy.id, side)); assert.equal(learnFace(s, amy.id, near(side, 0.001)), false, 'much the same: once');
  assert.deepEqual(matchFaces([{ d: near(side, 0.03) }], faceSetsFrom(s)).map((x) => x.id), [amy.id], 'found once learned');
  // ✕ Not them: that face isn't amy, so it isn't suggested as her.
  const look = near(A, 0.02);
  assert.deepEqual(matchFaces([{ d: look }], faceSetsFrom(s)).map((x) => x.id), [amy.id]);
  learnFace(s, amy.id, look, { not: true });
  assert.deepEqual(matchFaces([{ d: look }], faceSetsFrom(s), 0.5, { not: notFacesFrom(s) }), [], 'not suggested again');
  assert.deepEqual(matchFaces([{ d: A }], faceSetsFrom(s), 0.5, { not: notFacesFrom(s) }).map((x) => x.id), [amy.id], 'her own photo still her');
  learnFace(s, amy.id, look); assert.equal(amy.notFaces.length, 0, 'said the other way: the latest wins');
  for (let i = 0; i < 40; i++) learnFace(s, bo.id, vec(10 + i));
  assert.equal(bo.learned.length, LEARNED, 'at most 24');
  const back = normalize(JSON.parse(JSON.stringify(s)));
  assert.equal(back.accounts.find((a) => a.id === bo.id).learned.length, LEARNED); assert.equal(back.accounts.find((a) => a.id === amy.id).learned.length, 2, 'kept');
});

test('faces, fewer false tags: a tiny face in the background, one about as close to two people, or one only a single stray face of theirs agrees with, tags no one; a solo post of someone else doesn\'t teach the wrong face', async () => {
  const { matchFaces, faceSetsFrom, faceDistance } = await import('../web/apps/socials/socials-faces.js');
  const { emptyState, addAccount, setFace, addPost, learnFace } = await import('../web/apps/socials/socials-core.js');
  const vec = (k) => Array.from({ length: 128 }, (_, i) => Math.sin(i * k) * 0.1);
  const near = (v, e) => v.map((x, i) => x + (i % 2 ? e : -e));
  const mix = (a, b, t) => a.map((x, i) => x * (1 - t) + b[i] * t);
  const A = vec(1); const B = vec(2); const C = vec(3);
  const known = [{ id: 'amy', d: A }, { id: 'bo', d: B }];
  assert.deepEqual(matchFaces([{ d: near(A, 0.01), size: 0.02 }], known), [], 'too small: someone in the background');
  assert.deepEqual(matchFaces([{ d: near(A, 0.01), size: 0.2 }], known).map((x) => x.id), ['amy'], 'a proper face is matched');
  // (Two lookalikes: a face about as close to each is neither.)
  const A2 = near(A, 0.07); const between = mix(A, A2, 0.5).map((x, i) => x + ((i >> 1) % 2 ? 0.005 : -0.005)); // (halfway, a little off to the side)
  assert.ok(faceDistance(between, A) < 0.5 && faceDistance(between, A2) < 0.5);
  const twins = [{ id: 'amy', d: A }, { id: 'ann', d: A2 }];
  assert.deepEqual(matchFaces([{ d: between }], twins), [], 'could be either');
  assert.deepEqual(matchFaces([{ d: between }], [twins[0]]).map((x) => x.id), ['amy'], 'with no lookalike, the same face is her');
  assert.deepEqual(matchFaces([{ d: near(A, 0.005) }], twins).map((x) => x.id), ['amy'], 'very close to one: that one');
  // (Many faces of bo, one of them stray (really amy's): a borderline face near only that one isn't bo.)
  const boSet = [B, near(B, 0.01), near(B, -0.01), near(A, 0.03)].map((d) => ({ id: 'bo', d }));
  const look = near(near(A, 0.03), 0.034); // (about 0.39 from the stray, far from bo's own)
  assert.ok(faceDistance(look, near(A, 0.03)) > 0.36 && faceDistance(look, near(A, 0.03)) < 0.5);
  assert.deepEqual(matchFaces([{ d: look }], boSet), [], 'one stray face can\'t tag them');
  // (A solo post of someone else on amy's profile: not learnt as amy, so that face isn't tagged as her.)
  const s = emptyState(); const amy = addAccount(s, { handle: 'amy', avatar: new Blob(['a']) }); setFace(s, amy.id, A);
  const friend = addPost(s, amy.id, { image: new Blob(['f']) }); friend.faces = [C];
  const selfie = addPost(s, amy.id, { image: new Blob(['s']) }); selfie.faces = [near(A, 0.02)];
  const sets = faceSetsFrom(s).filter((x) => x.id === amy.id);
  assert.equal(sets.length, 2, 'her profile face and her own selfie, not the friend'); assert.deepEqual(matchFaces([{ d: near(C, 0.005) }], faceSetsFrom(s)), []);
  // (Nor one you said isn't her.)
  const other = addPost(s, amy.id, { image: new Blob(['o']) }); other.faces = [near(A, -0.04)]; learnFace(s, amy.id, near(A, -0.04), { not: true });
  assert.equal(faceSetsFrom(s).filter((x) => x.id === amy.id).length, 2);
});

test('drafts combined: their photos and videos in the order picked, one draft on that account, the first caption, every tag and collaborator, ids kept (not uploaded again); the drafts gone', async () => {
  const { emptyState, addAccount, addPost, setCollabs, combineDrafts, mediaOf, draftsOf, postById } = await import('../web/apps/socials/socials-core.js');
  const s = emptyState(); const me = addAccount(s, { handle: 'me' }); const bo = addAccount(s, { handle: 'bo' }); const cy = addAccount(s, { handle: 'cy' });
  const d1 = addPost(s, me.id, { image: new Blob(['1']), draft: true });
  const d2 = addPost(s, me.id, { image: new Blob(['2s']), video: new Blob(['2v']), caption: 'Beach day', tags: [bo.id], draft: true });
  const d3 = addPost(s, me.id, { image: new Blob(['3a']), more: [{ image: new Blob(['3b']) }], caption: 'later', draft: true }); setCollabs(s, d3.id, [cy.id]);
  const shared = addPost(s, me.id, { image: new Blob(['x']) });
  const ids = [d2, d1, d3].flatMap((p) => mediaOf(p).map((m) => m.videoId ?? m.imageId));
  const p = combineDrafts(s, [d2.id, d1.id, d3.id]);
  assert.equal(p.draft, true); assert.equal(p.by, me.id); assert.equal(p.kind, 'video', 'the first picked is a video');
  assert.deepEqual(mediaOf(p).map((m) => m.kind), ['video', 'photo', 'photo', 'photo']);
  assert.deepEqual(mediaOf(p).map((m) => m.videoId ?? m.imageId), ids, 'the same files, by id, in that order');
  assert.equal(p.caption, 'Beach day'); assert.ok(p.tags.includes(bo.id)); assert.deepEqual(p.collab.map((c) => c.id), [cy.id]);
  assert.deepEqual(draftsOf(s, me.id).map((x) => x.id), [p.id], 'the three drafts are now one'); assert.ok(postById(s, shared.id), 'a shared post isn\'t touched');
  assert.throws(() => combineDrafts(s, [p.id]), /two or more/);
  assert.throws(() => combineDrafts(s, [p.id, shared.id]), /two or more/, 'only drafts');
  const o = addPost(s, bo.id, { image: new Blob(['b']), draft: true }); const q = addPost(s, me.id, { image: new Blob(['q']), draft: true });
  assert.throws(() => combineDrafts(s, [o.id, q.id]), /one account/);
  const many = Array.from({ length: 6 }, () => addPost(s, me.id, { image: new Blob(['m']), more: [{ image: new Blob(['n']) }], draft: true }));
  assert.throws(() => combineDrafts(s, many.map((x) => x.id)), /10 photos or videos at most/);
});

test('faces in a group: each person matched; with maybe, a face nearly someone is suggested marked maybe (a sure one first for that account), and a stranger still to no one', async () => {
  const { matchFaces, faceDistance } = await import('../web/apps/socials/socials-faces.js');
  const vec = (k) => Array.from({ length: 128 }, (_, i) => Math.sin(i * k + k) * 0.12);
  const toward = (v, w, t) => v.map((x, i) => x + (w[i] - x) * t);
  const A = vec(1); const B = vec(2); const C = vec(3); const D = vec(5); const X = vec(7);
  const known = [{ id: 'amy', d: A }, { id: 'bo', d: B }, { id: 'cy', d: C }, { id: 'di', d: D }];
  // (Four people in one photo, a little off each: all four.)
  const group = [A, B, C, D].map((v) => ({ d: toward(v, X, 0.12), size: 0.08 }));
  assert.deepEqual(matchFaces(group, known).map((x) => x.id).sort(), ['amy', 'bo', 'cy', 'di']);
  // (One further off, past the limit: none without maybe; with it, suggested as maybe.)
  let t = 0.1; while (faceDistance(toward(D, X, t), D) < 0.53) t += 0.01;
  const far = { d: toward(D, X, t), size: 0.06 };
  assert.ok(faceDistance(far.d, D) < 0.58);
  assert.deepEqual(matchFaces([far], known).map((x) => x.id), []);
  const m = matchFaces([far], known, 0.5, { maybe: 0.08 }); assert.deepEqual(m.map((x) => [x.id, !!x.maybe]), [['di', true]]);
  // (A sure face of di beats a maybe one; a stranger is still no one.)
  assert.deepEqual(matchFaces([far, group[3], { d: X }], known, 0.5, { maybe: 0.08 }).map((x) => [x.id, !!x.maybe]), [['di', false]]);
});
