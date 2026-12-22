import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanUrl, linksIn, siteOf, kindOf, newLink, formatDuration, isoDuration, ordered, openAddress } from '../web/apps/links/links-core.js';

test('links pasted: cleaned (https added, tracking tags off), each once; not a link, nothing', () => {
  assert.equal(cleanUrl('example.com/a?utm_source=x&id=3'), 'https://example.com/a?id=3');
  assert.equal(cleanUrl('https://youtu.be/abcDEF12345?si=xyz'), 'https://youtu.be/abcDEF12345');
  assert.equal(cleanUrl('hello there'), null);
  assert.equal(cleanUrl('javascript:alert(1)'), null);
  assert.deepEqual(linksIn('see https://a.com/x, and www.b.org/y. Also https://a.com/x'), ['https://a.com/x', 'https://www.b.org/y']);
});

test('the site and the kind of link: YouTube (watch, short, youtu.be), Vimeo, a video file, a picture, a page', () => {
  assert.equal(siteOf('https://m.youtube.com/watch?v=x'), 'youtube.com');
  assert.deepEqual(kindOf('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=5'), { kind: 'youtube', id: 'dQw4w9WgXcQ' });
  assert.deepEqual(kindOf('https://youtube.com/shorts/abcDEF12345'), { kind: 'youtube', id: 'abcDEF12345' });
  assert.deepEqual(kindOf('https://youtu.be/abcDEF12345'), { kind: 'youtube', id: 'abcDEF12345' });
  assert.deepEqual(kindOf('https://vimeo.com/76979871'), { kind: 'vimeo', id: '76979871' });
  assert.equal(kindOf('https://cdn.site.com/v/clip.mp4').kind, 'video');
  assert.equal(kindOf('https://site.com/p/photo.JPG').kind, 'image');
  assert.equal(kindOf('https://news.site.com/story').kind, 'page');
});

test('a new link is numbered after the others and titled "Link #n" until its own title is found', () => {
  const a = newLink('https://a.com', [], 1000); assert.equal(a.n, 1); assert.equal(a.title, 'Link #1'); assert.equal(a.site, 'a.com'); assert.equal(a.opens, 0);
  const b = newLink('https://b.com', [{ ...a, n: 7 }], 2000); assert.equal(b.n, 8); assert.equal(b.title, 'Link #8');
});

test('lengths: 4:05, 1:02:03; ISO lengths read', () => {
  assert.equal(formatDuration(245), '4:05'); assert.equal(formatDuration(3723), '1:02:03'); assert.equal(formatDuration(null), '');
  assert.equal(isoDuration('PT1H2M3S'), 3723); assert.equal(isoDuration('PT45S'), 45); assert.equal(isoDuration('nope'), null);
});

test('the list in order: favorites first, then most viewed; or added, opened, A–Z; searched; favorites only', () => {
  const L = (id, opens, fav, added, title, lastOpened = 0, notes = '') => ({ id, n: 1, url: `https://${id}.com`, title, site: `${id}.com`, opens, fav, added, lastOpened, notes });
  const list = [L('a', 3, false, 1, 'Alpha'), L('b', 9, false, 2, 'beta'), L('c', 1, true, 3, 'Gamma', 50), L('d', 0, false, 4, 'delta', 0, 'recipe')];
  assert.deepEqual(ordered(list).map((l) => l.id), ['c', 'b', 'a', 'd']);
  assert.deepEqual(ordered(list, { sort: 'recent', favsFirst: false }).map((l) => l.id), ['d', 'c', 'b', 'a']);
  assert.deepEqual(ordered(list, { sort: 'az', favsFirst: false }).map((l) => l.id), ['a', 'b', 'd', 'c']);
  assert.deepEqual(ordered(list, { q: 'recipe' }).map((l) => l.id), ['d']);
  assert.deepEqual(ordered(list, { onlyFavs: true }).map((l) => l.id), ['c']);
});

test('opened privately: a Firefox private tab, Firefox Focus, or this browser', () => {
  assert.equal(openAddress('https://a.com/x?y=1', 'firefox', true), 'firefox://open-url?url=https%3A%2F%2Fa.com%2Fx%3Fy%3D1&private=true');
  assert.equal(openAddress('https://a.com/', 'focus'), 'firefox-focus://open-url?url=https%3A%2F%2Fa.com%2F');
  assert.equal(openAddress('https://a.com/', 'tab'), 'https://a.com/');
});

import { fixLink, findLinks } from '../web/apps/links/links-ocr.js';

test('links read off a screenshot: misreadings put right, wrapped links joined, bare addresses with a known ending, cut-off ones said', () => {
  assert.equal(fixLink('http5://www.example.com/a').url, 'https://www.example.com/a');
  assert.equal(fixLink('htps//example.com').url, 'https://example.com/');
  assert.equal(fixLink('https:/ /youtu.be/abc123').url, 'https://youtu.be/abc123');
  assert.equal(fixLink('https://example . com / news / story').url, 'https://example.com/news/story');
  assert.equal(fixLink('(nytimes.com/2026/12/tides).').url, 'https://nytimes.com/2026/12/tides');
  assert.equal(fixLink('https://en.wikipedia.org/wiki/Tide_(film).').url, 'https://en.wikipedia.org/wiki/Tide_(film)');
  assert.equal(fixLink('file.js'), null, 'not a domain ending');
  assert.equal(fixLink('e.g.'), null);
  assert.equal(fixLink('example.com/long-path…').truncated, true);
  const lines = [
    { text: 'Check this out: https://www.example.com/articles/2026/how-to-', right: 0.97 },
    { text: 'fold-a-shirt?ref=notes and tell me', right: 0.6 },
    { text: 'Also youtube.com/watch?v=dQw4w9WgXcQ — and e.g. this file.js', right: 0.8 },
    { text: 'www.recipes.example.org/pasta', right: 0.5 },
    { text: 'same again https://www.example.com/articles/2026/how-to-fold-a-shirt?ref=notes', right: 0.9 },
  ];
  assert.deepEqual(findLinks(lines).map((l) => l.url), [
    'https://www.example.com/articles/2026/how-to-fold-a-shirt?ref=notes',
    'https://youtube.com/watch?v=dQw4w9WgXcQ',
    'https://www.recipes.example.org/pasta',
  ]);
});

import { mergeStates, initialsOf, BROWSERS, newTag, starsInTitle, browserPrefs } from '../web/apps/links/links-core.js';

test('two devices\' links merged: each link as last edited, deletions kept (unless edited after), a deleted folder taken off its links', () => {
  const L = (id, edited, extra = {}) => ({ id, n: 1, url: `https://${id}.com`, title: id, added: 1, edited, folders: [], stars: [], ...extra });
  const a = { links: [L('x', 5, { title: 'x new', folders: ['f1'] }), L('y', 2)], folders: [{ id: 'f1', name: 'Food', edited: 1 }], stars: [], gone: {}, at: 5 };
  const b = { links: [L('x', 3, { title: 'x old' }), L('z', 4)], folders: [], stars: [{ id: 's1', name: 'Later', color: '#f00', edited: 2 }], gone: { y: 3 }, at: 6 };
  const m = mergeStates(a, b);
  assert.deepEqual(m.links.map((l) => l.id).sort(), ['x', 'z'], 'y deleted on b after its last edit');
  assert.equal(m.links.find((l) => l.id === 'x').title, 'x new');
  assert.equal(m.stars.length, 1); assert.equal(m.at, 6);
  const m2 = mergeStates(m, { gone: { f1: 9 } });
  assert.deepEqual(m2.links.find((l) => l.id === 'x').folders, [], 'the deleted folder taken off');
  assert.equal(m2.folders.length, 0);
});

test('stars\' initials; the browsers (private ones marked); new tags', () => {
  assert.equal(initialsOf('Watch later'), 'WL'); assert.equal(initialsOf('funny'), 'FU'); assert.equal(initialsOf(''), '?');
  assert.deepEqual(BROWSERS.filter((b) => b.private === 'link').map((b) => b.id), ['firefox', 'brave'], 'asked for a private tab by their link');
  assert.equal(openAddress('https://a.com/x', 'firefox'), 'firefox://open-url?url=https%3A%2F%2Fa.com%2Fx', 'not private when Private is off');
  assert.equal(openAddress('https://a.com/x', 'brave', true), 'brave://open-url?url=https%3A%2F%2Fa.com%2Fx&private=true');
  assert.ok(BROWSERS.filter((b) => b.private === 'setting').every((b) => b.how), 'each other browser says how to make it private');
  assert.deepEqual(browserPrefs({ how: 'firefox' }), { how: 'firefox', private: true }, 'before: Firefox was private');
  assert.deepEqual(browserPrefs({ how: 'tab' }), { how: 'tab', private: false });
  assert.deepEqual(browserPrefs({ how: 'chrome', private: true }), { how: 'chrome', private: true });
  assert.equal(openAddress('https://a.com/x?y=1', 'safari'), 'x-safari-https://a.com/x?y=1');
  assert.equal(openAddress('https://a.com/x', 'chrome'), 'googlechromes://a.com/x');
  assert.equal(openAddress('https://a.com/x', 'brave'), 'brave://open-url?url=https%3A%2F%2Fa.com%2Fx');
  assert.equal(openAddress('https://a.com/x', 'edge'), 'microsoft-edge-https://a.com/x');
  const t = newTag('  Food  ', []); assert.equal(t.name, 'Food'); assert.match(t.id, /^t/);
});

test('the Vault key: made with the password, opened again only with it; what\'s sealed opens only with it; adopted from another device', async () => {
  const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
  globalThis.localStorage = mem(); globalThis.sessionStorage = mem();
  const vk = await import('../web/lib/vault-key.js');
  assert.equal(await vk.unlockWithPassword('pw-1'), true); assert.equal(vk.isUnlocked(), true);
  const box = await vk.seal({ hi: 'there' });
  assert.ok(!JSON.stringify(box).includes('there'));
  vk.forget(); assert.equal(vk.isUnlocked(), false);
  await assert.rejects(vk.open(box));
  assert.equal(await vk.unlockWithPassword('wrong'), false);
  assert.equal(await vk.unlockWithPassword('pw-1'), true);
  assert.deepEqual(await vk.open(box), { hi: 'there' });
  // Another device's key (wrapped with its password) taken by this one.
  const wrap = JSON.parse(localStorage.getItem('cc.vault.keywrap'));
  const raw = await vk.unwrap(wrap, 'pw-1'); assert.ok(raw);
  assert.equal(await vk.unwrap(wrap, 'nope'), null);
  globalThis.localStorage = mem(); globalThis.sessionStorage = mem();
  await vk.unlockWithPassword('other-pw');
  await vk.adopt(raw, 'other-pw');
  assert.deepEqual(await vk.open(box), { hi: 'there' }, 'opens what the first device sealed');
  vk.forget(); assert.equal(await vk.unlockWithPassword('other-pw'), true);
  assert.deepEqual(await vk.open(box), { hi: 'there' });
});

test('stars whose names are in a title: whole words, any case, not ones taken off by hand', () => {
  const stars = [{ id: 'a', name: 'Watch later' }, { id: 'b', name: 'Cat' }, { id: 'c', name: 'NBA' }];
  assert.deepEqual(starsInTitle('Funny CAT videos — nba highlights', stars), ['b', 'c']);
  assert.deepEqual(starsInTitle('Category: watch-later picks', stars), ['a'], '"Cat" not in "Category"; dashes as spaces');
  assert.deepEqual(starsInTitle('Cat and NBA', stars, ['b'], ['c']), [], 'had already, or taken off');
});
