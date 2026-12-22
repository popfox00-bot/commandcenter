// Each app's look (lib/scenes.js): every app (but those with a look of their own) has a scene, a picture and a line
// about it; Updates' tabs each theirs; the Vault's apps theirs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('every app has its scene (Socials and Private Socials keep their own), with a backdrop in scenes.css', async () => {
  globalThis.document ??= { head: { append() {} }, createElement: () => ({}) };
  const { SCENES, sceneKey } = await import('../web/lib/scenes.js');
  const { APPS } = await import('../web/apps/index.js');
  const own = new Set(['socials', 'privatesocials', 'jobs']);
  const missing = APPS.filter((a) => a.load && !own.has(a.id) && !sceneKey(a.id, `#/${a.id}`)).map((a) => a.id);
  assert.deepEqual(missing, []);
  const css = readFileSync(new URL('../web/lib/scenes.css', import.meta.url), 'utf8');
  for (const k of Object.keys(SCENES)) { assert.match(css, new RegExp(`\\[data-scene="${k}"\\]`), `${k}: a backdrop`); assert.ok(SCENES[k].tag.length > 5); }
  assert.equal(sceneKey('updates', '#/updates/sports'), 'sports'); assert.equal(sceneKey('updates', '#/updates/weather'), 'weather'); assert.equal(sceneKey('updates', '#/updates'), 'calendar');
  assert.equal(sceneKey('mapart'), 'minecraft'); assert.equal(sceneKey('socials'), null);
  assert.ok(!APPS.some((a) => a.id === 'magic'), 'no Magic'); assert.deepEqual(APPS.filter((a) => a.parent === 'hidden').map((a) => a.id).sort(), ['blemish', 'cutout', 'downloads', 'fashion', 'fm', 'links', 'passwords', 'privatesocials', 'reader', 'refill', 'saved', 'textrm', 'vedit']);
});
