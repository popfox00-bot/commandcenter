import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spotMask, blemishFill, kmeansLab } from '../web/tools/editor/blemish.js';
import { membrane } from '../web/tools/editor/cleanup.js';

// A photo-like surface: a light gradient, a woven texture (diagonal stripes) and fine grain; no text on it.
function surface(w, h, seed = 7) {
  let s = seed; const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  const px = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4; const light = 0.8 + 0.3 * (x / w); const stripe = ((x + y) % 10) < 5 ? 12 : -12; const g = (rnd() - 0.5) * 14;
    px[i] = (150 + stripe + g) * light; px[i + 1] = (120 + stripe + g) * light; px[i + 2] = (90 + stripe + g) * light; px[i + 3] = 255;
  }
  return px;
}
// "Text" on it: dark bars of letters, x 60–140, y 52–68.
function withText(px, w) {
  const out = Uint8ClampedArray.from(px);
  for (const [x0, x1] of [[60, 64], [70, 82], [88, 92], [98, 110], [116, 120], [126, 140]]) for (let y = 52; y < 68; y++) for (let x = x0; x < x1; x++) { const i = (y * w + x) * 4; out[i] = 25; out[i + 1] = 20; out[i + 2] = 30; }
  for (let x = 70; x < 82; x++) for (let y = 52; y < 55; y++) { const i = (y * w + x) * 4; out[i] = 25; out[i + 1] = 20; out[i + 2] = 30; }
  return out;
}
const W = 200; const H = 120;
const stroke = (x0, y0, x1, y1) => { const m = new Uint8Array(W * H); for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) m[y * W + x] = 1; return { m, box: { x0, y0, x1, y1 } }; };
const put = (px, p) => { const o = Uint8ClampedArray.from(px); for (let y = 0; y < p.ph; y++) for (let x = 0; x < p.pw; x++) { const k = (y * p.pw + x) * 4; if (!p.rgba[k + 3]) continue; const i = ((p.y0 + y) * W + p.x0 + x) * 4; o[i] = p.rgba[k]; o[i + 1] = p.rgba[k + 1]; o[i + 2] = p.rgba[k + 2]; } return o; };

test('the spot: the text in the stroke (and the rest of a letter just past its edge), with its rim; the surface in the stroke around it left', () => {
  const clean = surface(W, H); const photo = withText(clean, W);
  // A drag over the word that stops short of its last letter (x 126–140): it ends at x 135.
  const s = stroke(56, 46, 135, 74);
  const spot = spotMask(photo, W, H, s.m, s.box, { r: 12 });
  assert.ok(spot.snapped, `found by its colors (${spot.why})`);
  for (const [x, y] of [[62, 53], [75, 66], [130, 60], [76, 53], [138, 60]]) assert.equal(spot.mask[y * W + x], 1, `the letter at ${x},${y}`);
  // Inside the stroke but off the letters (above the word), and well off it: kept.
  assert.equal(spot.mask[47 * W + 100], 0, 'above the word, in the stroke');
  assert.equal(spot.mask[30 * W + 100], 0, 'the surface above');
  // A stroke over plain surface: nothing stands out, so the stroke itself.
  const plain = stroke(20, 90, 40, 100);
  assert.equal(spotMask(clean, W, H, plain.m, plain.box, { r: 5 }).snapped, false);
});

test('the fill: the surface rebuilt where the text was, its texture and grain, much closer than a smooth fill; no seam', () => {
  const clean = surface(W, H); const photo = withText(clean, W);
  const s = stroke(58, 50, 142, 70);
  const spot = spotMask(photo, W, H, s.m, s.box, { r: 10 });
  const t0 = Date.now();
  const p = blemishFill(photo, W, H, spot.mask, spot.box);
  const ms = Date.now() - t0;
  const out = put(photo, p);
  // The text is gone: no dark pixels left.
  let dark = 0; for (let y = 50; y < 70; y++) for (let x = 58; x < 142; x++) { const i = (y * W + x) * 4; if (out[i] < 70) dark++; }
  assert.equal(dark, 0, 'no text left');
  // Against the photo without the text: the fill's error, and a smooth fill's (the edge spread in, as a blur would).
  const smooth = Uint8ClampedArray.from(photo);
  { const bx = spot.box; const bw = bx.x1 - bx.x0 + 2; const bh = bx.y1 - bx.y0 + 2; const diff = new Float32Array(bw * bh * 3); const free = new Uint8Array(bw * bh);
    for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) { const X = bx.x0 - 1 + i; const Y = bx.y0 - 1 + j; const k = j * bw + i; if (spot.mask[Y * W + X]) free[k] = 1; else for (let c = 0; c < 3; c++) diff[k * 3 + c] = photo[(Y * W + X) * 4 + c]; }
    membrane(diff, free, bw, bh);
    for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) { const X = bx.x0 - 1 + i; const Y = bx.y0 - 1 + j; if (spot.mask[Y * W + X]) for (let c = 0; c < 3; c++) smooth[(Y * W + X) * 4 + c] = diff[(j * bw + i) * 3 + c]; } }
  // Texture: the fill's local contrast (stripes and grain) against the clean surface's, and the smooth fill's.
  const contrast = (px) => { let v = 0; let n = 0; for (let y = 52; y < 68; y++) for (let x = 62; x < 138; x++) { if (!spot.mask[y * W + x]) continue; const i = (y * W + x) * 4; v += Math.abs(px[i] - px[i + 4]) + Math.abs(px[i] - px[i + W * 4]); n++; } return v / n; };
  const c0 = contrast(clean); const cf = contrast(out); const cs = contrast(smooth);
  assert.ok(cf > c0 * 0.6 && cf < c0 * 1.5, `the fill has the surface's texture (${cf.toFixed(1)} vs ${c0.toFixed(1)})`);
  assert.ok(cs < c0 * 0.35, `a smooth fill hasn't (${cs.toFixed(1)})`);
  // Light: the fill's average matches the clean surface's there (the gradient carried through).
  const mean = (px) => { let v = 0; let n = 0; for (let y = 52; y < 68; y++) for (let x = 62; x < 138; x++) if (spot.mask[y * W + x]) { v += px[(y * W + x) * 4 + 1]; n++; } return v / n; };
  assert.ok(Math.abs(mean(out) - mean(clean)) < 6, `light matched (${mean(out).toFixed(1)} vs ${mean(clean).toFixed(1)})`);
  // The seam: the jump across the hole's edge no bigger than the surface's own pixel to pixel steps.
  let edge = 0; let en = 0;
  for (let y = 40; y < 80; y++) for (let x = 40; x < 160; x++) { const i = y * W + x; if (spot.mask[i] && !spot.mask[i - 1]) { for (let c = 0; c < 3; c++) edge += Math.abs(out[i * 4 + c] - out[(i - 1) * 4 + c]); en++; } }
  assert.ok(edge / en / 3 < c0 * 0.75, `no seam (${(edge / en / 3).toFixed(1)} vs ${c0.toFixed(1)} the surface's own)`);
  assert.ok(ms < 8000, `in reasonable time (${ms} ms)`);
});

test('the same photo and stroke: the same fill each time', () => {
  const photo = withText(surface(W, H), W); const s = stroke(58, 50, 142, 70);
  const spot = spotMask(photo, W, H, s.m, s.box, { r: 10 });
  const a = blemishFill(photo, W, H, spot.mask, spot.box); const b = blemishFill(photo, W, H, spot.mask, spot.box);
  assert.deepEqual(Array.from(a.rgba.slice(0, 400)), Array.from(b.rgba.slice(0, 400)));
});

test('k-means: two clear groups of colors found', () => {
  const pts = []; for (let i = 0; i < 50; i++) pts.push(20, 0, 0, 80, 10, 10);
  const c = kmeansLab(pts, 2).map((v) => Math.round(v[0])).sort((a, b) => a - b);
  assert.deepEqual(c, [20, 80]);
});
