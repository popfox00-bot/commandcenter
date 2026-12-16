// Auto-Crop on a letterboxed photo: plain bands above and below it (each its own colour, found apart), the clock and
// battery or the home bar allowed at the screen's very edges. A dark photo next to a black band still crops at the
// band's end; an app's layout around the media (bars and caption inside) isn't taken for a letterbox.
// (Synthetic copies of the shapes in real screenshots: no one's photos here.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canvas, rect, noise, textured, W, H } from './helpers/feed.js';
import { findMedia, byBands, downscale, AUTO_CROP_DEFAULTS } from '../web/tools/editor/autocrop.js';

const Y0 = 689; const Y1 = 1868; // the square photo, 1179 × 1179, in the middle of a 1179 × 2556 screenshot
const clock = (img, colour) => { rect(img, 60, 40, 200, 90, () => colour); rect(img, 960, 45, 1120, 85, () => colour); };
const homeBar = (img, colour) => rect(img, 390, H - 40, 790, H - 26, () => colour);
const crop = (img) => findMedia(img.px, img.w, img.h);
const exact = (m, what) => { assert.equal(m.method, 'letterbox', what); assert.deepEqual([m.x, m.y, m.width, m.height], [0, Y0, W, Y1 - Y0], what); assert.ok(m.confidence >= 0.9, what); };

test('a grey photo with a light stripe at its top, between black bands (the clock above, the home bar below)', () => {
  const img = canvas(W, H, [0, 0, 0]); clock(img, [255, 255, 255]); homeBar(img, [255, 255, 255]);
  rect(img, 0, Y0, W, Y0 + 30, () => [122, 122, 122]); rect(img, 0, Y0 + 30, W, Y0 + 40, () => [104, 104, 104]); rect(img, 0, Y0 + 40, W, Y0 + 270, () => [116, 116, 116]);
  rect(img, 0, Y0 + 270, W, Y1, (x, y) => { const v = 90 + 14 * noise(x, y, 0); return [v, v + 2, v - 2]; });
  exact(crop(img), 'grey photo');
});

test('a dark photo whose top is nearly black, next to a black band: cropped at the band, not where the photo lightens', () => {
  const img = canvas(W, H, [0, 0, 0]);
  rect(img, 0, Y0, W, Y0 + 660, (x, y) => (x > 940 ? [180, 130, 110] : (x - 300) ** 2 + (y - Y0 - 200) ** 2 < 120 ** 2 ? [60, 60, 70] : [4 * noise(x, y, 0), 3 * noise(x, y, 1), 3 * noise(x, y, 2)].map((v) => (noise(x, y, 5) > 0.3 ? v : v + 40))));
  rect(img, 0, Y0 + 660, W, Y1, () => [118, 118, 118]);
  exact(crop(img), 'dark photo');
});

test('bands of different colours: white above (dark clock), grey below', () => {
  const img = canvas(W, H, [255, 255, 255]); clock(img, [20, 20, 20]);
  rect(img, 0, Y1, W, H, () => [128, 128, 132]); homeBar(img, [30, 30, 30]);
  rect(img, 0, Y0, W, Y1, textured);
  exact(crop(img), 'white and grey bands');
});

test('buttons and words on the black band above the photo (a back arrow, a title, a close button) are stepped over: the crop goes down to the photo', () => {
  const img = canvas(W, H, [0, 0, 0]); clock(img, [255, 255, 255]); homeBar(img, [255, 255, 255]);
  // A viewer's top bar on the band, well above the photo: ‹ at the left, a title in the middle, ✕ at the right.
  rect(img, 40, 520, 90, 600, () => [255, 255, 255]); rect(img, 400, 535, 780, 585, (x) => ((x >> 4) % 2 ? [230, 230, 230] : [0, 0, 0])); rect(img, 1080, 525, 1140, 595, () => [255, 255, 255]);
  // And a row of icons on the band under the photo (like, share, save).
  for (const x0 of [60, 180, 300, 1060]) rect(img, x0, Y1 + 60, x0 + 70, Y1 + 130, () => [255, 255, 255]);
  rect(img, 0, Y0, W, Y1, textured);
  exact(crop(img), 'band with buttons on it');
});

test('a strip right against the photo that never gives way to the band again is the photo\'s, not stepped over', () => {
  const img = canvas(W, H, [0, 0, 0]);
  rect(img, 0, Y0, W, Y1, textured);
  const m = crop(img); assert.equal(m.y, Y0); assert.equal(m.y + m.height, Y1);
});

test('not a letterbox: an app\'s bars, action icons and caption on the band colour inside', () => {
  const img = canvas(W, H, [0, 0, 0]);
  rect(img, 0, 445, W, 1918, textured); rect(img, 0, 2000, W, 2300, textured); // the post's media, and the next post's
  const A = downscale(img.px, img.w, img.h, AUTO_CROP_DEFAULTS.analysisWidth);
  assert.equal(byBands(A, () => new Uint8ClampedArray(0), W, H), null, 'black rows across the middle: app layout');
  const flat = canvas(W, H, [40, 40, 40]); // (one colour all over: nothing in the middle)
  assert.equal(byBands(downscale(flat.px, W, H, 400), () => new Uint8ClampedArray(0), W, H), null);
});
