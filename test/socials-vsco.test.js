// Socials' VSCO front (web/apps/socials/socials-vsco.js): usernames read from what's typed, and VSCO's own profile link.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { vscoName, vscoUrl } from '../web/apps/socials/socials-vsco.js';

test('a VSCO username from a name, an @name or a link; anything else refused', () => {
  assert.equal(vscoName('Example.Photos'), 'example.photos'); assert.equal(vscoName(' @studio_42 '), 'studio_42');
  assert.equal(vscoName('https://vsco.co/someone/gallery'), 'someone'); assert.equal(vscoName('vsco.co/someone?share=1'), 'someone');
  for (const bad of ['', 'two words', 'https://example.com/x', '../etc', 'a'.repeat(31), '-dash']) assert.equal(vscoName(bad), '', bad);
  assert.equal(vscoUrl('studio_42'), 'https://vsco.co/studio_42/gallery');
});
