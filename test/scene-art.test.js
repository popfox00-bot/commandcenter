// Each app's background art (web/lib/scene-art.js): its pattern's icons are bundled, every app with a scene has art,
// and the art is a well-formed SVG image in the app's colours.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SCENE_ART, artFor } from '../web/lib/scene-art.js';
import { ICONS } from '../web/lib/icons.js';

test('every app with a scene has art, made of icons that are bundled', async () => {
  globalThis.document ??= { head: { append() {} }, createElement: () => ({}) };
  const { SCENES } = await import('../web/lib/scenes.js');
  assert.deepEqual(Object.keys(SCENES).filter((k) => !SCENE_ART[k]), []);
  for (const [k, names] of Object.entries(SCENE_ART)) { assert.ok(names.length >= 3, k); for (const n of names) assert.ok(ICONS[n], `${k}: ${n}`); }
});

test('the art: SVG images in the app\'s colours, faint, with no black left in them', () => {
  const a = artFor('sell', 'sell', '#0f766e', '#5eead4');
  for (const v of Object.values(a)) {
    assert.match(v, /^url\("data:image\/svg\+xml;utf8,/); const svg = decodeURIComponent(v.slice('url("data:image/svg+xml;utf8,'.length, -2));
    assert.match(svg, /^<svg xmlns='http:\/\/www.w3.org\/2000\/svg'/); assert.ok(!/currentColor|"/.test(svg), 'no currentColor, no double quotes');
    assert.ok(/stroke-opacity='0\.\d+'/.test(svg));
  }
  assert.ok(decodeURIComponent(a.patternLight).includes("stroke='#0f766e'") && decodeURIComponent(a.patternDark).includes("stroke='#5eead4'"));
});
