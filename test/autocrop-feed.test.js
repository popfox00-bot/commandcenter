// Auto-Crop on feed screenshots laid out as Instagram's (the media 0.027 W under the avatar, 0.08 W over the action
// icons; a flat tab bar at the bottom): the post shown whole is the one cropped to, even when the next post's photo
// fills more of the screen; an ad's "Learn more" bar under its media is cut off; a photo whose top fades into the
// app's color is cropped where the header puts it; a photo's own flat band with a caption is kept.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findMedia } from '../web/tools/editor/autocrop.js';

function canvas(w, h, color) {
  const px = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) { px[i * 4] = color[0]; px[i * 4 + 1] = color[1]; px[i * 4 + 2] = color[2]; px[i * 4 + 3] = 255; }
  return { px, w, h };
}
function rect(img, x0, y0, x1, y1, paint) {
  for (let y = Math.max(0, y0); y < Math.min(img.h, y1); y++) for (let x = Math.max(0, x0); x < Math.min(img.w, x1); x++) {
    const c = typeof paint === 'function' ? paint(x, y) : paint;
    const i = (y * img.w + x) * 4; img.px[i] = c[0]; img.px[i + 1] = c[1]; img.px[i + 2] = c[2];
  }
}
function circle(img, cx, cy, r, color) { rect(img, cx - r, cy - r, cx + r, cy + r, (x, y) => ((x - cx) ** 2 + (y - cy) ** 2 <= r * r ? color : null) ?? pixel(img, x, y)); }
function roundRect(img, x0, y0, x1, y1, r, paint) {
  rect(img, x0, y0, x1, y1, (x, y) => {
    const cx = x < x0 + r ? x0 + r : x >= x1 - r ? x1 - r - 1 : x; const cy = y < y0 + r ? y0 + r : y >= y1 - r ? y1 - r - 1 : y;
    return (x - cx) ** 2 + (y - cy) ** 2 <= r * r ? (typeof paint === 'function' ? paint(x, y) : paint) : pixel(img, x, y);
  });
}
const pixel = (img, x, y) => { const i = (y * img.w + x) * 4; return [img.px[i], img.px[i + 1], img.px[i + 2]]; };
/** A line of "text": glyph-sized blocks with letter and word gaps. */
function text(img, x0, y0, x1, size, color) { for (let x = x0, k = 0; x < x1; k++) { const word = 4 + (k % 4); for (let c = 0; c < word && x < x1; c++, x += Math.round(size * 0.7)) rect(img, x, y0, x + Math.round(size * 0.5), y0 + size, color); x += size; } }
// Deterministic noise and textures.
const noise = (x, y, k) => ((((x * 73856093) ^ (y * 19349663) ^ (k * 83492791)) >>> 0) % 1000) / 1000;
const textured = (x, y) => [110 + 70 * Math.sin(x / 37) + 30 * noise(x, y, 0), 120 + 60 * Math.cos(y / 53) + 30 * noise(x, y, 1), 90 + 80 * Math.sin((x + y) / 71) + 30 * noise(x, y, 2)];
const gradient = (y0, y1) => (x, y) => { const t = (y - y0) / (y1 - y0); return [60 + 150 * t, 140 - 60 * t, 200 - 120 * t]; };

const DARK = [13, 17, 23]; // #0d1117
const W = 1179; const H = 2556;

/**
 * A feed screenshot, iPhone size. Media at [mx0, mx1) × [my0, my1) painted with `paint`.
 * Everything else is app chrome: status bar, "Try Muse" banner, account header, carousel dots,
 * action bar with counts, caption and timestamp, the next post's header and media, a floating tab bar.
 */
function feed({ chrome = DARK, ink = [235, 235, 235], my0 = 445, my1 = 1918, mx0 = 0, mx1 = W, paint = textured, card = 0, tabBar = true, nextPost = true } = {}) {
  const img = canvas(W, H, chrome);
  text(img, 140, 45, 260, 36, ink); rect(img, 940, 50, 1100, 80, ink);                       // status bar
  roundRect(img, 98, 110, 1082, 210, 30, [79, 91, 230]); text(img, 480, 145, 700, 30, [255, 255, 255]); // "Try Muse"
  // As in the app, the header sits a fixed distance above the media and the action bar a fixed
  // distance below it, whatever the media's size.
  const a = my1 + 102;
  circle(img, 80, my0 - 75, 48, [200, 170, 90]); text(img, 160, my0 - 93, 400, 36, ink);    // header
  for (const y of [my0 - 87, my0 - 75, my0 - 63]) rect(img, 1080, y, 1140, y + 6, ink);
  if (card) roundRect(img, mx0, my0, mx1, my1, card, paint); else rect(img, mx0, my0, mx1, my1, paint); // media
  for (const x of [570, 600, 630]) circle(img, x, my1 + 47, 8, x === 570 ? [88, 101, 242] : [90, 90, 90]); // dots
  for (const x of [40, 250, 400, 550]) { roundRect(img, x, a, x + 56, a + 56, 14, ink); text(img, x + 70, a + 12, x + 120, 34, ink); }
  roundRect(img, 1100, a, 1148, a + 56, 6, ink);                                              // action bar
  text(img, 36, a + 110, 900, 34, ink); text(img, 36, a + 175, 220, 28, [130, 130, 130]);  // caption, time
  if (nextPost) { circle(img, 80, a + 350, 40, [70, 110, 220]); text(img, 150, a + 332, 420, 34, ink); rect(img, 30, a + 430, 780, H, [242, 242, 242]); rect(img, 800, a + 430, W, H, [180, 160, 140]); }
  if (tabBar) { roundRect(img, 150, 2330, 1030, 2470, 70, [36, 38, 46]); for (const x of [230, 400, 570, 740, 910]) roundRect(img, x - 28, 2372, x + 28, 2428, 10, [220, 220, 220]); }
  return img;
}

const LIGHT = [255, 255, 255]; const IGDARK = [0, 0, 0];
const near = (c, k = 0) => (x, y) => c.map((v, i) => Math.max(0, Math.min(255, v + (noise(x, y, i + k) - 0.5) * 6)));
// Media paints: how its edges meet the app.
const P = {
  textured: () => textured,
  topLikeApp: (chrome, my0, my1) => (x, y) => (y < my0 + (my1 - my0) * 0.3 ? near(chrome)(x, y) : textured(x, y)),
  bottomLikeApp: (chrome, my0, my1) => (x, y) => (y > my0 + (my1 - my0) * 0.7 ? near(chrome)(x, y) : textured(x, y)),
  bothLikeApp: (chrome, my0, my1) => (x, y) => (y < my0 + (my1 - my0) * 0.25 || y > my0 + (my1 - my0) * 0.75 ? near(chrome)(x, y) : textured(x, y)),
  meme: (chrome, my0, my1) => (x, y) => { const v = (y - my0) / (my1 - my0); const txt = (v > 0.08 && v < 0.12 || v > 0.16 && v < 0.2) && (x > 80 && x < 1100) && ((x >> 4) % 3); return txt ? (chrome[0] > 128 ? [10, 10, 10] : [245, 245, 245]) : v > 0.3 && v < 0.95 ? textured(x, y) : near(chrome)(x, y); },
  faint: (chrome) => near(chrome.map((v) => (v > 128 ? v - 14 : v + 14))),
  gradientToApp: (chrome, my0, my1) => (x, y) => { const t = (y - my0) / (my1 - my0); const c = textured(x, y); return t < 0.2 ? c.map((v, i) => v * (t / 0.2) + chrome[i] * (1 - t / 0.2)) : c; },
};

/** An Instagram-like feed laid out as Auto-Crop measured real ones: the media's top 0.027 W under the avatar, its bottom 0.08 W over the action icons. */
function ig({ chrome, ink, my0, my1, paint, cta = false, dots = false, stories = false, sub = [142, 142, 142] }) {
  const img = canvas(W, H, chrome);
  text(img, 120, 50, 230, 34, ink); rect(img, 930, 55, 1090, 85, ink);                          // status bar
  text(img, 40, 175, 330, 56, ink); for (const x of [960, 1080]) roundRect(img, x, 180, x + 56, 236, 14, ink); // app header
  if (stories) for (const x of [110, 330, 550, 770, 990]) { circle(img, x, 390, 92, [220, 60, 120]); circle(img, x, 390, 84, chrome); circle(img, x, 390, 78, [150, 150, 150]); text(img, x - 60, 500, x + 60, 26, ink); }
  const avatarBottom = Math.round(my0 - 0.027 * W); circle(img, 70, avatarBottom - 48, 48, [200, 170, 90]); text(img, 140, avatarBottom - 70, 420, 34, ink); text(img, 140, avatarBottom - 30, 300, 26, sub);
  for (const y of [avatarBottom - 56, avatarBottom - 46, avatarBottom - 36]) rect(img, 1100, y, 1140, y + 6, ink);
  rect(img, 0, my0, W, my1, paint);
  let after = my1;
  if (cta) { const c = chrome[0] > 128 ? [239, 239, 239] : [38, 38, 38]; rect(img, 0, my1, W, my1 + 118, c); text(img, 40, my1 + 42, 260, 34, ink); rect(img, 1110, my1 + 45, 1130, my1 + 75, ink); after = my1 + 118; }
  const a = Math.round(after + 0.08 * W);
  if (dots) for (const x of [560, 590, 620]) circle(img, x, a + 28, 8, x === 560 ? [0, 149, 246] : [168, 168, 168]);
  for (const x of [36, 150, 264]) roundRect(img, x, a, x + 58, a + 58, 14, ink); roundRect(img, 1090, a, 1140, a + 58, 6, ink);
  text(img, 36, a + 100, 380, 32, ink); text(img, 36, a + 160, 1000, 32, ink); text(img, 36, a + 210, 600, 32, ink); text(img, 36, a + 265, 420, 30, sub); text(img, 36, a + 315, 200, 24, sub);
  const n0 = a + 400; if (n0 + 200 < 2380) { circle(img, 70, n0 + 48, 48, [70, 110, 220]); text(img, 140, n0 + 30, 400, 34, ink); rect(img, 0, n0 + 130, W, 2380, textured); }
  rect(img, 0, 2380, W, 2382, chrome[0] > 128 ? [219, 219, 219] : [38, 38, 38]); for (const x of [118, 353, 589, 825, 1061]) roundRect(img, x - 30, 2420, x + 30, 2480, 12, ink); // tab bar
  return img;
}

const MODES = [['light', LIGHT, [20, 20, 20]], ['dark', IGDARK, [245, 245, 245]]];
const off = (m, my0, my1) => [m.y - my0, m.y + m.height - my1];
const within = (d, tol = 4) => Math.abs(d[0]) <= tol && Math.abs(d[1]) <= tol;

for (const [mode, chrome, ink] of MODES) {
  test(`${mode}: a wide photo near the top with the next post's photo filling the screen below: this post's photo (the tab bar isn't its action bar)`, () => {
    for (const [my0, mh] of [[420, 617], [420, 1179], [760, 617]]) {
      const img = ig({ chrome, ink, my0, my1: my0 + mh, paint: P.textured(chrome, my0, my0 + mh), stories: my0 > 600 });
      const d = off(findMedia(img.px, W, H), my0, my0 + mh);
      assert.ok(within(d), `media ${my0}..${my0 + mh}: off by ${d}`);
    }
  });

  test(`${mode}: an ad's call-to-action bar under its media is cut off`, () => {
    for (const [my0, mh] of [[420, 1179], [420, 617], [760, 617]]) for (const dots of [false, true]) {
      const img = ig({ chrome, ink, my0, my1: my0 + mh, paint: P.textured(chrome, my0, my0 + mh), cta: true, dots, stories: my0 > 600 });
      const d = off(findMedia(img.px, W, H), my0, my0 + mh);
      assert.ok(within(d), `media ${my0}..${my0 + mh}${dots ? ' (dots)' : ''}: off by ${d}`);
    }
  });

  test(`${mode}: a photo whose top fades into the app's color: cropped where the header puts its top, not where the fade ends`, () => {
    for (const [my0, mh] of [[420, 617], [760, 617], [420, 1179]]) {
      const img = ig({ chrome, ink, my0, my1: my0 + mh, paint: P.gradientToApp(chrome, my0, my0 + mh), stories: my0 > 600 });
      const d = off(findMedia(img.px, W, H), my0, my0 + mh);
      assert.ok(within(d), `media ${my0}..${my0 + mh}: off by ${d}`);
    }
  });
}

test('a photo of its own with a flat band at the bottom and a caption across it (not an ad bar): kept whole', () => {
  const chrome = LIGHT; const my0 = 420; const my1 = 1599;
  const paint = (x, y) => (y >= my1 - 120 ? ((y > my1 - 80 && y < my1 - 45 && x > 300 && x < 880 && (x >> 4) % 3) ? [255, 255, 255] : [40, 40, 60]) : textured(x, y));
  const img = ig({ chrome, ink: [20, 20, 20], my0, my1, paint });
  const d = off(findMedia(img.px, W, H), my0, my1);
  assert.ok(within(d), `off by ${d}`);
});
