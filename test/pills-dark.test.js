// Remove Pills on a dark post: the counter pill and the person and sound buttons are found by their white text and
// symbols even where their see-through gray matches the dark photo around them, and filled wherever on the
// screenshot they are (not only in the corners of a media box found first, which may be the whole screenshot).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { findOverlays, removeIcons, patchPixels } from '../web/tools/editor/retouch.js';
import { readPng } from './helpers/png.js';

const fx = (n) => readPng(resolve(import.meta.dirname, 'fixtures', n));
const lum = (p, i) => 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
const noise = (x, y, k) => ((((x * 73856093) ^ (y * 19349663) ^ (k * 83492791)) >>> 0) % 1000) / 1000;
// The real white symbols (from the shared screenshots), as coverage around their centres.
function symbolOf(name, cx, cy, r) { const im = fx(name); return (dx, dy) => { const x = Math.round(cx + dx * r), y = Math.round(cy + dy * r); if (x < 0 || y < 0 || x >= im.w || y >= im.h || Math.hypot(dx, dy) > 0.95) return 0; return Math.max(0, Math.min(1, (lum(im.px, (y * im.w + x) * 4) - 120) / 110)); }; }
const MUTE = symbolOf('icon_mute.png', 100.5, 108.5, 39); const TAGS = symbolOf('icon_tags.png', 79, 64, 39);
const W = 1179, H = 2556, top = 330, MH = 1473, R = 42, ins = 36;
function shot({ bg, disc = 0.4, ui = [255, 255, 255], counter = '2/5' }) {
  const px = new Uint8ClampedArray(W * H * 4);
  const btn = [[ins + R, top + MH - ins - R, TAGS], [W - ins - R, top + MH - ins - R, MUTE]];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let c;
    if (y < top || y >= top + MH) c = ui; else {
      c = bg(x, y);
      for (const [bx, by, sym] of btn) { const d = Math.hypot(x - bx, y - by); if (d <= R + 0.5) { const k = Math.max(0, Math.min(1, R + 0.5 - d)); const s = sym((x - bx) / R, (y - by) / R); const dk = c.map((v) => v * disc); const m = dk.map((v) => v * (1 - s) + 255 * s); c = c.map((v, i) => v * (1 - k) + m[i] * k); } }
      // counter pill top right
      const ph = 70, pw = 120, px0 = W - ins - pw, py0 = top + ins, rr = ph / 2, qx = Math.min(px0 + pw - rr, Math.max(px0 + rr, x)), d = Math.hypot(x - qx, y - (py0 + rr));
      if (counter && d <= rr + 0.5) { const k = Math.max(0, Math.min(1, rr + 0.5 - d)); const u = (x - px0) / pw, v = (y - py0) / ph;
        const text = v > 0.3 && v < 0.7 && ((u > 0.3 && u < 0.35) || (Math.abs((u - 0.44) - (0.7 - v) * 0.25) < 0.025 && u > 0.38 && u < 0.52) || (u > 0.58 && u < 0.7 && (v < 0.35 || Math.abs(v - 0.5) < 0.04 || v > 0.65 || (u < 0.62 && v < 0.5) || (u > 0.66 && v > 0.5))));
        const cc = text ? [255, 255, 255] : c.map((t) => t * disc); c = c.map((t, i) => t * (1 - k) + cc[i] * k); }
    }
    const i = (y * W + x) * 4; px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; px[i + 3] = 255;
  }
  return { px, w: W, h: H };
}
const sampler = (img) => (x, y, w, h) => { const out = new Uint8ClampedArray(w * h * 4); for (let r = 0; r < h; r++) out.set(img.px.subarray(((y + r) * img.w + x) * 4, ((y + r) * img.w + x + w) * 4), r * w * 4); return out; };
const scenes = {
  light: (x, y) => [150 + 40 * Math.sin(x / 140) + 6 * noise(x, y, 0), 158 + 30 * Math.cos(y / 170), 170],
  dark: (x, y) => [22 + 8 * noise(x, y, 0), 22 + 8 * noise(x, y, 1), 26 + 8 * noise(x, y, 2)],
  black: (x, y) => [6 + 4 * noise(x, y, 0), 6, 8],
  darkvaried: (x, y) => [30 + 25 * Math.sin(x / 60) + 10 * noise(x, y, 0), 28 + 20 * Math.cos(y / 50), 35],
};

function applied(img, patches) {
  const out = Uint8ClampedArray.from(img.px);
  for (const p of patches) {
    const x0 = Math.round(p.x * img.w); const y0 = Math.round(p.y * img.h); const rgba = patchPixels(p);
    for (let y = 0; y < p.ph; y++) for (let x = 0; x < p.pw; x++) { const s = (y * p.pw + x) * 4; const a = rgba[s + 3] / 255; const d = ((y0 + y) * img.w + x0 + x) * 4; for (let k = 0; k < 3; k++) out[d + k] = Math.round(out[d + k] * (1 - a) + rgba[s + k] * a); }
  }
  return { ...img, px: out };
}

for (const name of ['dark', 'black', 'darkvaried']) {
  test(`a ${name} post on a full screenshot: the pill and both buttons found and filled, nothing white left, matching around`, () => {
    const img = shot({ bg: scenes[name] });
    const ov = findOverlays(sampler(img), W, H);
    assert.deepEqual(ov.map((o) => o.kind).sort(), ['button', 'button', 'pill']);
    // (The media box no better than the whole screenshot: Auto-Crop unsure.)
    const out = applied(img, removeIcons(sampler(img), W, H, { x: 0, y: 0, width: W, height: H }, { overlays: ov }));
    for (const o of ov) {
      let white = 0; let inS = 0; let inN = 0; let rS = 0; let rN = 0;
      for (let y = Math.floor(o.top) - 14; y < o.bottom + 14; y++) for (let x = Math.floor(o.x0) - 14; x < o.x1 + 14; x++) {
        const l = lum(out.px, (y * W + x) * 4); const inside = x >= o.x0 && x <= o.x1 && y >= o.top && y <= o.bottom;
        if (inside) { inS += l; inN++; if (l > 160) white++; } else { rS += l; rN++; }
      }
      assert.equal(white, 0, `${o.kind}: no white left`);
      assert.ok(Math.abs(inS / inN - rS / rN) < 8, `${o.kind}: filled ${(inS / inN).toFixed(0)} vs around ${(rS / rN).toFixed(0)}`);
    }
  });
}

test('without the overlays passed, a whole-screenshot box fills nothing (why they are passed)', () => {
  const img = shot({ bg: scenes.dark });
  assert.equal(removeIcons(sampler(img), W, H, { x: 0, y: 0, width: W, height: H }).length, 0);
});
