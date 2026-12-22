import { test } from 'node:test';
import assert from 'node:assert/strict';
import { brush, brushLine, blur, edge, bounds, coverage, outline, distanceOut, sticker, padFor } from '../web/tools/editor/cutout-core.js';

const W = 40; const H = 30;
/** A mask with a filled rectangle. */
function rect(x0, y0, x1, y1) { const m = new Uint8Array(W * H); for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) m[y * W + x] = 255; return m; }

test('the brush keeps (to 255) or erases (to 0), soft at its rim; a line leaves no gaps', () => {
  const m = new Uint8Array(W * H);
  brush(m, W, H, 20, 15, 5, true);
  assert.equal(m[15 * W + 20], 255); assert.equal(m[15 * W + 30], 0);
  assert.ok(m[15 * W + 24] > 0 && m[15 * W + 24] < 255, 'soft rim');
  brush(m, W, H, 20, 15, 2, false); assert.equal(m[15 * W + 20], 0);
  const l = new Uint8Array(W * H); brushLine(l, W, H, { x: 2, y: 2 }, { x: 37, y: 27 }, 2, true);
  for (let t = 0; t <= 1; t += 0.05) assert.equal(l[Math.round(2 + 25 * t) * W + Math.round(2 + 35 * t)], 255);
});

test('edges: moved out and in by about the asked amount, softened; the subject\'s box; coverage', () => {
  const m = rect(10, 10, 29, 19);
  const out = edge(m, W, H, { grow: 3, soft: 0 }); const inn = edge(m, W, H, { grow: -3, soft: 0 });
  const b0 = bounds(m, W, H); const bo = bounds(out, W, H); const bi = bounds(inn, W, H);
  assert.deepEqual(b0, { x: 10, y: 10, w: 20, h: 10 });
  assert.deepEqual(bo, { x: 7, y: 7, w: 26, h: 16 }, 'grown 3 all round'); assert.deepEqual(bi, { x: 13, y: 13, w: 14, h: 4 }, 'shrunk 3 all round');
  const soft = edge(m, W, H, { soft: 2 }); assert.ok(soft[15 * W + 10] > 0 && soft[15 * W + 10] < 255);
  assert.equal(bounds(new Uint8Array(W * H), W, H), null);
  assert.ok(Math.abs(coverage(m) - 200 / 1200) < 1e-9);
  assert.deepEqual(blur(m, W, H, 0), m);
});

test('the outline is a round ring the given width around the subject; distances', () => {
  const m = rect(18, 13, 21, 16);
  const d = distanceOut(m, W, H); assert.equal(d[15 * W + 19], 0); assert.equal(d[15 * W + 25], 4);
  const ring = outline(m, W, H, 4);
  assert.equal(ring[15 * W + 24], 255, '3 out: in the ring'); assert.equal(ring[15 * W + 27], 0, '6 out: past it');
  assert.ok(ring[(13 - 3) * W + (18 - 3)] < 128, 'the corner is rounded (√18 ≈ 4.2 away: only partly in)');
});

test('a sticker: trimmed and padded, the subject\'s pixels, the outline around, a shadow below; a background', () => {
  const rgba = new Uint8ClampedArray(W * H * 4); for (let i = 0; i < W * H; i++) rgba.set([200, 10, 10, 255], i * 4);
  const m = rect(10, 10, 19, 19);
  const line = { width: 3, color: [255, 255, 255] }; const shadow = { blur: 2, dx: 0, dy: 2, alpha: 0.5 };
  const pad = padFor(line, shadow);
  const s = sticker(rgba, m, W, H, { box: bounds(m, W, H), pad, line, shadow });
  assert.equal(s.width, 10 + pad * 2); assert.equal(s.height, 10 + pad * 2);
  const px = (x, y) => [...s.data.subarray((y * s.width + x) * 4, (y * s.width + x) * 4 + 4)];
  assert.deepEqual(px(pad + 5, pad + 5), [200, 10, 10, 255], 'the subject');
  assert.deepEqual(px(pad + 5, pad - 2), [255, 255, 255, 255], 'the outline');
  assert.equal(px(0, 0)[3], 0, 'clear around');
  assert.ok(px(pad + 5, pad + 10 + 4)[3] > 0, 'the shadow below the outline');
  const white = sticker(rgba, m, W, H, { background: [255, 255, 255] });
  assert.deepEqual([...white.data.subarray(0, 4)], [255, 255, 255, 255]);
});
