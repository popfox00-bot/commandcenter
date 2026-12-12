// The Dock's Favorites (web/lib/dock.js): four apps, never the hidden area's, any gone replaced, swapped
// when one's picked that's already there.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { APPS } from '../web/apps/index.js';
import { dockChoices, dockFavorites, DEFAULT_DOCK, setFavorite, DOCK_KEY, dockTucked, setDockTucked, DOCK_MODE_KEY } from '../web/lib/dock.js';

test('the Dock\'s Favorites: four, from the app\'s own apps (not the hidden area\'s), defaults to start', () => {
  const ids = dockChoices(APPS).map((a) => a.id);
  for (const x of ['hidden', 'magic', 'fm', 'fashion', 'downloads', 'saved', 'jobs', 'refill']) assert.ok(!ids.includes(x), `${x} not offered`);
  for (const x of ['notes', 'socials', 'clock', 'calendar', 'settings', 'games']) assert.ok(ids.includes(x), `${x} offered`);
  assert.deepEqual(dockFavorites(APPS, null), DEFAULT_DOCK);
  assert.deepEqual(dockFavorites(APPS, ['units', 'fm', 'nope']).slice(0, 1), ['units']);
  const f = dockFavorites(APPS, ['units', 'fm', 'nope']); assert.equal(f.length, 4); assert.equal(new Set(f).size, 4, 'each once'); assert.ok(!f.includes('fm'));
});

test('picking a Favorite already in the Dock swaps the two', () => {
  const mem = new Map(); globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)) };
  try {
    assert.deepEqual(setFavorite(APPS, 0, 'socials').slice(0, 4), ['socials', 'clock', 'notes', 'calculator']);
    assert.deepEqual(JSON.parse(mem.get(DOCK_KEY)).slice(0, 4), ['socials', 'clock', 'notes', 'calculator']);
    assert.deepEqual(setFavorite(APPS, 3, 'draw').slice(0, 4), ['socials', 'clock', 'notes', 'draw']);
    // (On a computer, eight: the four more to start with, each once; one picked there swaps too.)
    assert.deepEqual(dockFavorites(APPS, JSON.parse(mem.get(DOCK_KEY)), 8).slice(4), ['files', 'units', 'rap', 'shopping']);
    assert.deepEqual(setFavorite(APPS, 7, 'notes').slice(2, 3), ['shopping']);
    assert.equal(new Set(dockFavorites(APPS, JSON.parse(mem.get(DOCK_KEY)), 8)).size, 8);
  } finally { delete globalThis.localStorage; }
});

test('tucked away or shown, per app: Private Socials tucked to start, the rest shown; each kept', () => {
  assert.equal(dockTucked('privatesocials', {}), true); assert.equal(dockTucked('socials', {}), false); assert.equal(dockTucked('clock', {}), false); assert.equal(dockTucked('', {}), false);
  assert.equal(dockTucked('privatesocials', { privatesocials: 'shown' }), false); assert.equal(dockTucked('', { home: 'tucked' }), true);
  const mem = new Map(); globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)) };
  try { setDockTucked('clock', true); setDockTucked('', true); assert.deepEqual(JSON.parse(mem.get(DOCK_MODE_KEY)), { clock: 'tucked', home: 'tucked' }); assert.equal(dockTucked('clock'), true); } finally { delete globalThis.localStorage; }
});
