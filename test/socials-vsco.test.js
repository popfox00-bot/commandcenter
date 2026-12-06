// Socials' VSCO front (web/apps/socials/socials-vsco.js): usernames read from what's typed, and VSCO's own profile link.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { vscoName, vscoUrl, readAccounts, addAccount } from '../web/apps/socials/socials-vsco.js';

test('a VSCO username from a name, an @name or a link; anything else refused', () => {
  assert.equal(vscoName('Example.Photos'), 'example.photos'); assert.equal(vscoName(' @studio_42 '), 'studio_42');
  assert.equal(vscoName('https://vsco.co/someone/gallery'), 'someone'); assert.equal(vscoName('vsco.co/someone?share=1'), 'someone');
  for (const bad of ['', 'two words', 'https://example.com/x', '../etc', 'a'.repeat(31), '-dash']) assert.equal(vscoName(bad), '', bad);
  assert.equal(vscoUrl('studio_42'), 'https://vsco.co/studio_42/gallery');
});

test('accounts kept for good: an older list taken in its new shape (bad names and repeats dropped); added once, newest first', () => {
  const list = readAccounts([{ name: 'studio_42', at: 5 }, { name: 'Studio_42', at: 4 }, { name: 'two words' }, { name: 'ex.photos', label: 'Ex', note: 'n', added: 3, opened: 9 }]);
  assert.deepEqual(list, [{ name: 'studio_42', label: '', note: '', added: 5, opened: 5 }, { name: 'ex.photos', label: 'Ex', note: 'n', added: 3, opened: 9 }]);
  const more = addAccount(list, 'new.one', 10); assert.deepEqual(more.map((a) => a.name), ['new.one', 'studio_42', 'ex.photos']);
  const again = addAccount(more, 'ex.photos', 11); assert.equal(again.length, 3); assert.equal(again.find((a) => a.name === 'ex.photos').opened, 11); assert.equal(again.find((a) => a.name === 'ex.photos').label, 'Ex');
});
