// Clean Up (web/tools/editor/cleanup.js): what a stroke means (tap, brush, circle around), the area it
// covers, filling it in from the picture around it, and Copy From Area (a copy blended in).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { strokeShape, strokeMask, cleanUp, cloneFrom, shadeMask, reverseFill, sampleShade, toLab, surfaceOf, autoTrace } from '../web/tools/editor/cleanup.js';

const noise = (x, y, k) => ((((x * 73856093) ^ (y * 19349663) ^ (k * 83492791)) >>> 0) % 1000) / 1000;
function scene(w, h, paint) {
  const px = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) px.set([...paint(x, y), 255], (y * w + x) * 4);
  return px;
}
const circle = (cx, cy, r, n = 24) => Array.from({ length: n + 1 }, (_, i) => [cx + r * Math.cos((i / n) * 2 * Math.PI), cy + r * Math.sin((i / n) * 2 * Math.PI)]);
const count = (m) => m.reduce((s, v) => s + v, 0);
/** The picture with a patch painted on (as applyPatches does, by its coverage). */
function painted(px, w, p) {
  const out = Uint8ClampedArray.from(px);
  for (let y = 0; y < p.ph; y++) for (let x = 0; x < p.pw; x++) {
    const s = (y * p.pw + x) * 4; const a = p.rgba[s + 3] / 255; if (!a) continue;
    const o = ((p.y0 + y) * w + p.x0 + x) * 4;
    for (let c = 0; c < 3; c++) out[o + c] = out[o + c] * (1 - a) + p.rgba[s + c] * a;
  }
  return out;
}

test('a stroke is a tap, a brushed line, or a circle drawn around something', () => {
  assert.equal(strokeShape([[50, 50]], 10), 'tap');
  assert.equal(strokeShape([[50, 50], [52, 51], [53, 50]], 10), 'tap', 'a wobble is still a tap');
  assert.equal(strokeShape([[10, 50], [60, 50], [110, 52], [160, 50]], 10), 'brush');
  assert.equal(strokeShape(circle(100, 100, 50), 10), 'lasso');
  // Not quite closed, but nearly: still around it.
  assert.equal(strokeShape(circle(100, 100, 50).slice(0, 22), 10), 'lasso');
  // A U shape: the ends are far apart.
  assert.equal(strokeShape([[20, 20], [20, 120], [120, 120], [120, 20]], 8), 'brush');
});

test('the area: a dot, a line as wide as the brush, or everything inside the circle (and its line)', () => {
  const w = 200; const h = 200;
  const dot = strokeMask([[100, 100]], 10, w, h);
  assert.ok(Math.abs(count(dot.mask) - Math.PI * 100) < 40);
  const line = strokeMask([[20, 100], [180, 100]], 5, w, h);
  assert.equal(line.shape, 'brush');
  assert.ok(count(line.mask) > 160 * 9 && count(line.mask) < 172 * 11, `about 10 px wide (${count(line.mask)})`);
  assert.equal(line.mask[50 * w + 100], 0);
  const ring = strokeMask(circle(100, 100, 60), 4, w, h);
  assert.equal(ring.shape, 'lasso');
  assert.equal(ring.mask[100 * w + 100], 1, 'the inside');
  assert.equal(ring.mask[100 * w + 162], 1, 'the line itself');
  assert.equal(ring.mask[100 * w + 170], 0, 'not beyond it');
  assert.deepEqual([ring.box.x0 <= 37, ring.box.x1 >= 163], [true, true]);
});

test('clean up: a red box on a striped, grainy wall is gone, the stripes carried through it', () => {
  const w = 160; const h = 120;
  const wall = (x, y) => (Math.floor(y / 10) % 2 ? [200, 190, 170] : [120, 110, 100]).map((v, c) => v + 20 * noise(x, y, c) - 10);
  const box = (x, y) => x >= 64 && x < 96 && y >= 44 && y < 76;
  const px = scene(w, h, (x, y) => (box(x, y) ? [220, 30, 30] : wall(x, y)));
  const { mask, box: b } = strokeMask(circle(80, 60, 26), 4, w, h);
  const out = painted(px, w, cleanUp(px, w, h, mask, b));
  let red = 0; let off = 0; let n = 0;
  for (let y = 44; y < 76; y++) for (let x = 64; x < 96; x++) {
    const o = (y * w + x) * 4;
    if (out[o] > 180 && out[o + 1] < 80) red++;
    // Each row should look like its stripe: light rows light, dark rows dark.
    const want = Math.floor(y / 10) % 2 ? 190 : 110; const lum = (out[o] + out[o + 1] + out[o + 2]) / 3;
    if (Math.abs(lum - want) > 35) off++;
    n++;
  }
  assert.equal(red, 0, 'no red left');
  assert.ok(off < n * 0.15, `the stripes run through (${off} of ${n} pixels off)`);
  // Outside the area, nothing changes.
  for (const [x, y] of [[10, 10], [150, 110], [40, 60]]) assert.deepEqual([...out.slice((y * w + x) * 4, (y * w + x) * 4 + 3)], [...px.slice((y * w + x) * 4, (y * w + x) * 4 + 3)]);
});

test('copy from area: the area becomes a copy of the spot picked, its edge blended into the light around it', () => {
  const w = 200; const h = 120;
  // A checkered tile pattern on the left half, plain sand on the right, with a lighting gradient
  // across; a black blot on the sand.
  const light = (x) => x * 0.25;
  const px = scene(w, h, (x, y) => {
    if (Math.hypot(x - 150, y - 60) < 15) return [10, 10, 10];
    if (x < 100) return (Math.floor(x / 8) + Math.floor(y / 8)) % 2 ? [60 + light(x), 60 + light(x), 60 + light(x)] : [180 + light(x), 180 + light(x), 180 + light(x)];
    return [190 + light(x) * 0.2, 170 + light(x) * 0.2, 130];
  });
  const { mask, box } = strokeMask([[150, 60]], 18, w, h);
  // Copy the sand from 30 px above... (not much of a test of texture, but of the blend: the copy is sand)
  const sand = cloneFrom(px, w, h, mask, box, 0, -38);
  const out = painted(px, w, sand);
  const o = (60 * w + 150) * 4;
  assert.ok(Math.abs(out[o] - px[(20 * w + 150) * 4]) < 6 && out[o + 2] > 110, `the blot is sand now (${[...out.slice(o, o + 3)]})`);
  // Copy the tiles: the pattern comes across one to one (shifted), its brightness eased toward the sand
  // only gradually, so the checks stay as crisp as the original.
  const tiles = cloneFrom(px, w, h, mask, box, -100, 0);
  const t = painted(px, w, tiles);
  const contrast = (img, x0) => { let lo = 255; let hi = 0; for (let x = x0 - 6; x <= x0 + 6; x++) { const v = img[(60 * w + x) * 4]; lo = Math.min(lo, v); hi = Math.max(hi, v); } return hi - lo; };
  assert.ok(contrast(t, 150) > 80, `the checks are copied, crisp (${contrast(t, 150)})`);
  assert.equal(cloneFrom(px, w, h, mask, box, 120, 0), null, 'a copy from outside the picture: nothing');
});

// A blue can with a white and red label (black print on it) in front of a striped green wall, and a
// white tile on the wall outside the trace.
function canScene(w = 160, h = 160) {
  const can = (x, y) => [30 + 20 * (x - 40) / 80 + noise(x, y, 1) * 14, 60 + noise(x, y, 2) * 14, 170 + 30 * Math.sin(((x - 40) / 80) * Math.PI) + noise(x, y, 3) * 14];
  const paint = (x, y) => {
    if (x < 40 || x >= 120) return x >= 4 && x < 16 && y >= 70 && y < 82 ? [245, 245, 245] : (Math.floor(y / 6) % 2 ? [70, 120, 60] : [95, 140, 80]).map((v, c) => v + noise(x, y, c) * 10);
    if (y >= 60 && y < 100) {
      if ((x >= 60 && x < 64 && y >= 72 && y < 86) || (x >= 90 && x < 98 && y >= 76 && y < 80)) return [20, 20, 20]; // print
      return y < 70 || y >= 92 ? [200 + noise(x, y, 4) * 20, 30, 35] : [238 + noise(x, y, 5) * 12, 238, 232];
    }
    return can(x, y);
  };
  return { px: scene(w, h, paint), can, w, h };
}

test('Reverse Fill: the picked shades inside the trace (and the print they close around) are found, nothing outside it', () => {
  const { px, w, h } = canScene();
  const trace = strokeMask([[30, 50], [130, 50], [130, 110], [30, 110], [30, 52]], 2, w, h);
  assert.equal(trace.shape, 'lasso');
  const white = sampleShade(px, w, h, 80, 80); const red = sampleShade(px, w, h, 80, 64);
  assert.ok(white[0] > 230 && red[0] > 190 && red[1] < 50, 'the shades sampled');
  const m = shadeMask(px, w, h, trace.mask, trace.box, [white, red], 18);
  let label = 0; let labelIn = 0; let other = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const onLabel = x >= 40 && x < 120 && y >= 60 && y < 100;
    if (onLabel) { label++; if (m.mask[y * w + x]) labelIn++; } else if (m.mask[y * w + x] && !(Math.abs(x - 40) <= 1 || Math.abs(x - 119) <= 1 || Math.abs(y - 60) <= 1 || Math.abs(y - 99) <= 1)) other++;
  }
  assert.ok(labelIn / label > 0.99, `the whole label, its print too (${labelIn}/${label})`);
  assert.ok(other < 20, `not the can or the wall (${other} px)`);
  assert.equal(m.mask[76 * w + 10], 0, 'the white tile outside the trace stays');
  assert.equal(shadeMask(px, w, h, trace.mask, trace.box, [], 18).box, null);
});

test('Reverse Fill: the label is filled from the can around it (blue, its shading), not from the wall behind', () => {
  const { px, can, w, h } = canScene();
  const trace = strokeMask([[30, 50], [130, 50], [130, 110], [30, 110], [30, 52]], 2, w, h);
  const m = shadeMask(px, w, h, trace.mask, trace.box, [sampleShade(px, w, h, 80, 80), sampleShade(px, w, h, 80, 64)], 18);
  const p = reverseFill(px, w, h, m.mask, m.box, trace.mask);
  assert.ok(p && !p.wide);
  const out = painted(px, w, p);
  let blue = 0; let n = 0; let err = 0;
  for (let y = 62; y < 98; y++) for (let x = 42; x < 118; x++) {
    const o = (y * w + x) * 4; n++;
    if (out[o + 2] > out[o + 1] + 60 && out[o + 2] > out[o] + 60) blue++;
    const t = can(x, y); err += Math.abs(out[o] - t[0]) + Math.abs(out[o + 1] - t[1]) + Math.abs(out[o + 2] - t[2]);
  }
  assert.ok(blue / n > 0.97, `blue can where the label was (${(100 * blue / n).toFixed(1)}%)`);
  assert.ok(err / n / 3 < 22, `close to the can's own color and shading (mean error ${(err / n / 3).toFixed(1)})`);
  // The wall beside the can, inside the trace, is untouched.
  for (const [x, y] of [[34, 80], [125, 70]]) for (let c = 0; c < 3; c++) assert.equal(out[(y * w + x) * 4 + c], px[(y * w + x) * 4 + c]);
  // Plain Clean Up of the same area may pull the wall in; Reverse Fill doesn't: no green inside.
  let green = 0;
  for (let y = 62; y < 98; y++) for (let x = 42; x < 118; x++) { const o = (y * w + x) * 4; if (out[o + 1] > out[o + 2]) green++; }
  assert.equal(green, 0);
});

test('Reverse Fill: with nothing of the surface left in the trace, it looks just past it for the surface', () => {
  const w = 80; const h = 80;
  const px = scene(w, h, (x, y) => (x >= 20 && x < 60 && y >= 20 && y < 60 ? [240, 240, 240] : [40, 90, 200]));
  const trace = strokeMask([[21, 21], [58, 21], [58, 58], [21, 58], [21, 23]], 1, w, h);
  const m = shadeMask(px, w, h, trace.mask, trace.box, [[240, 240, 240]], 18);
  const p = reverseFill(px, w, h, m.mask, m.box, trace.mask);
  assert.ok(p?.wider && !p.wide, 'filled from the surface just outside the trace');
  const out = painted(px, w, p); const o = (40 * w + 40) * 4;
  assert.ok(out[o + 2] > 150 && out[o] < 100);
  assert.deepEqual(toLab(255, 255, 255).map((v) => Math.round(v) + 0), [100, 0, 0]);
});

test('Reverse Fill: the surface is found by itself (the can, bordering the label most), or is what Fill From picks', () => {
  const { px, w, h } = canScene();
  const trace = strokeMask([[30, 50], [130, 50], [130, 110], [30, 110], [30, 52]], 2, w, h);
  const m = shadeMask(px, w, h, trace.mask, trace.box, [sampleShade(px, w, h, 80, 80), sampleShade(px, w, h, 80, 64)], 18);
  const auto = surfaceOf(px, w, h, trace.mask, m.mask);
  assert.equal(auto[55 * w + 80], 1, 'the can above the label');
  assert.equal(auto[105 * w + 80], 1, 'and below it');
  assert.equal(auto[80 * w + 34], 0, 'not the wall');
  // Fill From the wall's shades: the wall it is.
  const wall = surfaceOf(px, w, h, trace.mask, m.mask, [sampleShade(px, w, h, 34, 61), sampleShade(px, w, h, 34, 67)]);
  assert.equal(wall[80 * w + 34], 1);
  assert.equal(wall[55 * w + 80], 0);
});

test('Reverse Fill\'s own trace: from a picked spot, the whole of that thing (its shaded side too), not what\'s beside it, with room around it', () => {
  // 200×120: a dark wall; a white disc (centre 100,60, r 30) shaded to grey on its right; a cream blob touching it; a white square far off.
  const w = 200; const h = 120; const rgba = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = (y * w + x) * 4; let c = [40, 45, 40];
    const d = Math.hypot(x - 100, y - 60);
    if (d < 30) { const v = 245 - Math.max(0, x - 100) * 3; c = [v, v, v - 4]; }
    else if (Math.hypot(x - 60, y - 60) < 14) c = [235, 205, 140];
    if (x >= 170 && x < 190 && y >= 10 && y < 30) c = [245, 245, 241];
    rgba.set([...c, 255], o);
  }
  const t = autoTrace(rgba, w, h, [[90, 60]], [sampleShade(rgba, w, h, 90, 60)], 18);
  assert.ok(t);
  // Its shaded side (as dark as 155) is in; the cream blob beside it, the square far off and the wall aren't.
  const inSel = (x, y) => t.mask[y * w + x];
  assert.equal(t.sel > 2400 && t.sel < 2900, true, `the disc, all of it: ${t.sel}`);
  assert.ok(inSel(126, 60), 'its shaded side');
  // The trace: around it with room (8 px at least), not reaching the square.
  assert.ok(inSel(135, 60) && !inSel(165, 60), 'room around it');
  assert.ok(!inSel(180, 20), 'not the square far off');
  assert.ok(t.box.x0 >= 50 && t.box.x1 <= 150);
  // Nothing of that color at the spot: null.
  assert.equal(autoTrace(rgba, w, h, [[10, 10]], [[245, 245, 241]], 18), null);
});

test('Reverse Fill\'s own trace: picked in two places, both found (each with room around it), nothing between', () => {
  const w = 200; const h = 100; const rgba = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const white = Math.hypot(x - 40, y - 50) < 15 || Math.hypot(x - 160, y - 50) < 15;
    rgba.set(white ? [245, 245, 240, 255] : [40, 60, 160, 255], (y * w + x) * 4);
  }
  const t = autoTrace(rgba, w, h, [[40, 50], [160, 50]], [[245, 245, 240]], 18);
  assert.ok(t.mask[50 * w + 40] && t.mask[50 * w + 160], 'both');
  assert.ok(t.mask[50 * w + 62] && t.mask[50 * w + 138], 'with room around each');
  assert.ok(!t.mask[50 * w + 100], 'not between them');
});

test('Reverse Fill takes a soft-edged thing\'s halo too (its blur into what\'s around it), and stops where the tint does', () => {
  // 120×120 dark background; a white disc (r 20) at the middle, its edge blurred over 8 px.
  const w = 120; const h = 120; const rgba = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const d = Math.hypot(x - 60, y - 60); const t = Math.max(0, Math.min(1, (28 - d) / 8)); const v = 40 + t * 200;
    rgba.set([v, v, v, 255], (y * w + x) * 4);
  }
  const region = new Uint8Array(w * h).fill(1); const box = { x0: 0, y0: 0, x1: w, y1: h };
  const plain = shadeMask(rgba, w, h, region, box, [[240, 240, 240]], 18);
  const withHalo = shadeMask(rgba, w, h, region, box, [[240, 240, 240]], 18, { halo: 12 });
  const reach = (m) => { let r = 0; for (let x = 60; x < w; x++) if (m.mask[60 * w + x]) r = x - 60; return r; };
  assert.ok(reach(plain) < 27, `without: stops inside the blur (${reach(plain)})`);
  assert.ok(reach(withHalo) >= reach(plain) + 2 && reach(withHalo) <= 30, `with: farther out through the blur, to the background (${reach(plain)} → ${reach(withHalo)})`);
  assert.equal(withHalo.mask[60 * w + 100], 0, 'not the background beyond');
});

test('Reverse Fill on a pattern (bricks, stripes): its repeat is found and copied, so its lines run on; plain grain isn\'t taken for one', async () => {
  const { findRepeat } = await import('../web/tools/editor/cleanup.js');
  const w = 240; const h = 200;
  const scene = (f) => { const px = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) px.set([...f(x, y), 255], (y * w + x) * 4); return px; };
  const brick = (x, y) => { const off = Math.floor(y / 16) % 2 ? 12 : 0; return ((x + off) % 24 < 2 || y % 16 < 2) ? [200, 200, 195] : [160, 70, 50]; };
  const hole = new Uint8Array(w * h); const allow = new Uint8Array(w * h); const box = { x0: 95, y0: 80, x1: 145, y1: 120 };
  for (let y = 60; y < 140; y++) for (let x = 70; x < 170; x++) allow[y * w + x] = 1;
  for (let y = 80; y < 120; y++) for (let x = 95; x < 145; x++) hole[y * w + x] = 1;
  assert.deepEqual(findRepeat(scene(brick), w, h, allow, hole, box), { v1: [24, 0], v2: [12, 16], score: 1 });
  let s = 5; const rnd = () => (s = (s * 1103515245 + 12345) >>> 0, s / 4294967296);
  assert.equal(findRepeat(scene((x, y) => [120 + x * 0.2 + rnd() * 10, 130, 140 - y * 0.1]), w, h, allow, hole, box), null);
  // Filled: a green sticker on the bricks taken off, the bricks run on through (pixel for pixel, but for the edge).
  const truth = scene(brick); const px = Uint8ClampedArray.from(truth);
  for (let y = 80; y < 120; y++) for (let x = 95; x < 145; x++) px.set([20, 200, 90, 255], (y * w + x) * 4);
  const t = autoTrace(px, w, h, [[120, 100]], [[20, 200, 90]], 18);
  const m = shadeMask(px, w, h, t.mask, t.box, [[20, 200, 90]], 18);
  const p = reverseFill(px, w, h, m.mask, m.box, t.mask);
  assert.equal(p.pattern, true);
  let same = 0; let n = 0;
  for (let y = 84; y < 116; y++) for (let x = 99; x < 141; x++) {
    const o = ((y - p.y0) * p.pw + x - p.x0) * 4; const i = (y * w + x) * 4; n++;
    if (Math.abs(p.rgba[o] - truth[i]) + Math.abs(p.rgba[o + 1] - truth[i + 1]) < 30) same++;
  }
  assert.ok(same / n > 0.9, `bricks run on: ${Math.round((100 * same) / n)}%`);
});

// ---- Reverse Fill on skin: its blend, a smooth line between surfaces, a recoloured shape's outline ----
const hashR = (x, y, k) => ((((x * 73856093) ^ (y * 19349663) ^ (k * 83492791)) >>> 0) % 10000) / 10000;
const vnoise = (x, y, s, k) => { const X = Math.floor(x / s); const Y = Math.floor(y / s); const fx = x / s - X; const fy = y / s - Y; const u = fx * fx * (3 - 2 * fx); const v = fy * fy * (3 - 2 * fy); return (hashR(X, Y, k) * (1 - u) + hashR(X + 1, Y, k) * u) * (1 - v) + (hashR(X, Y + 1, k) * (1 - u) + hashR(X + 1, Y + 1, k) * u) * v - 0.5; };
/** Skin as it is: soft shading, blotches of warmer and cooler tone, a fine pore grain. */
const skinAt = (x, y, W = 240) => {
  const shade = 0.82 + 0.22 * (x / W); const blotch = vnoise(x, y, 11, 1) * 0.9 + vnoise(x, y, 5, 2) * 0.6; const warm = vnoise(x, y, 8, 3);
  const pore = (hashR(x, y, 4) - 0.5) * 7 + (hashR(x >> 1, y >> 1, 5) - 0.5) * 5;
  return [214 * shade + blotch * 18 + warm * 14 + pore, 162 * shade + blotch * 14 - warm * 4 + pore, 134 * shade + blotch * 12 - warm * 10 + pore];
};
const boxBlur = (img, w, h, r) => { let a = Float32Array.from(img); for (let p = 0; p < 2; p++) for (const [dx, dy] of [[1, 0], [0, 1]]) { const b = new Float32Array(a.length); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) { let s = 0; let n = 0; for (let t = -r; t <= r; t++) { const X = x + t * dx; const Y = y + t * dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; s += a[(Y * w + X) * 4 + c]; n++; } b[(y * w + x) * 4 + c] = s / n; } a = b; } return a; };
const sdOf = (a) => { const m = a.reduce((s, v) => s + v, 0) / a.length; return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / a.length); };

test('Reverse Fill on skin: the fill is the skin\'s own blend (its blotches, its warmer and cooler patches, its grain), not one flat color', () => {
  const w = 240; const h = 200; const d = (x, y) => Math.hypot((x - 120) / 48, (y - 100) / 34) - 1;
  const px = scene(w, h, (x, y) => { const a = Math.max(0, Math.min(1, 0.5 - d(x, y) * 25)); return skinAt(x, y).map((q, c) => q * (1 - a) + [40, 32, 70][c] * a); });
  const trace = strokeMask([[52, 48], [188, 48], [188, 152], [52, 152], [52, 50]], 2, w, h);
  const m = shadeMask(px, w, h, trace.mask, trace.box, [sampleShade(px, w, h, 120, 100)], 18, { halo: 4 });
  const out = painted(px, w, reverseFill(px, w, h, m.mask, m.box, trace.mask));
  const b1 = boxBlur(out, w, h, 1); const b6 = boxBlur(out, w, h, 6);
  const layers = (inside) => { const f = []; const mid = []; const warm = [];
    for (let y = 8; y < h - 8; y++) for (let x = 8; x < w - 8; x++) { const v = d(x, y); if (inside ? v > -0.15 : (v < 0.15 || v > 0.6 || x < 54 || x > 186 || y < 50 || y > 150)) continue; const o = (y * w + x) * 4;
      f.push(out[o + 1] - b1[o + 1]); mid.push(b1[o + 1] - b6[o + 1]); warm.push((b1[o] - b1[o + 2]) - (b6[o] - b6[o + 2])); }
    return { fine: sdOf(f), mid: sdOf(mid), warm: sdOf(warm) }; };
  const fill = layers(true); const skin = layers(false);
  for (const k of ['fine', 'mid', 'warm']) assert.ok(fill[k] / skin[k] > 0.85 && fill[k] / skin[k] < 1.2, `${k}: the fill's ${(fill[k] / skin[k]).toFixed(2)} of the skin's`);
});

test('Reverse Fill across skin and a shirt\'s edge: each side its own color (no smudge of one in the other), the line carried on through, soft, not in steps', () => {
  const w = 220; const h = 180; const TEAL = [30, 128, 120];
  const edgeX = (y) => 120 + 18 * Math.sin(y / 30); const cover = (x, y) => Math.max(0, Math.min(1, x + 0.5 - edgeX(y)));
  const truthAt = (x, y) => { const a = cover(x, y); return skinAt(x, y, w).map((v, c) => v * (1 - a) + (TEAL[c] + (noise(x, y, 2) - 0.5) * 6) * a); };
  const pd = (x, y) => Math.hypot((x - 122) / 26, (y - 90) / 16) - 1;
  const px = scene(w, h, (x, y) => { const a = Math.max(0, Math.min(1, 0.5 - pd(x, y) * 11)); return truthAt(x, y).map((v, c) => v * (1 - a) + [28, 36, 78][c] * a); });
  const trace = strokeMask([[80, 60], [165, 60], [165, 120], [80, 120], [80, 62]], 2, w, h);
  const m = shadeMask(px, w, h, trace.mask, trace.box, [sampleShade(px, w, h, 122, 90)], 18, { halo: 4 });
  const out = painted(px, w, reverseFill(px, w, h, m.mask, m.box, trace.mask));
  let wrong = 0; let n = 0; let smudge = 0; let soft = 0; let rows = 0; let off = 0;
  for (let y = 78; y < 103; y++) {
    let mid = false; let first = null;
    for (let x = 100; x < 145; x++) {
      if (pd(x, y) > 0) continue; n++; const o = (y * w + x) * 4; const v = [out[o], out[o + 1], out[o + 2]];
      const A = skinAt(x, y, w); const ab = TEAL.map((b, c) => b - A[c]); const t = Math.max(0, Math.min(1, ab.reduce((s, q, c) => s + q * (v[c] - A[c]), 0) / ab.reduce((s, q) => s + q * q, 0)));
      if (Math.hypot(...v.map((q, c) => q - (A[c] + t * ab[c]))) > 30) smudge++;
      if (Math.abs(x - edgeX(y)) > 2.5 && (t > 0.5) !== (cover(x, y) > 0.5)) wrong++;
      if (Math.abs(x - edgeX(y)) <= 2 && t > 0.2 && t < 0.8) mid = true;
      if (first == null && t > 0.5) first = x;
    }
    rows++; if (mid) soft++; if (first != null) off += Math.abs(first - edgeX(y));
  }
  assert.equal(smudge, 0, 'nothing that is neither skin, shirt nor a blend of the two');
  assert.ok(wrong / n < 0.01, `each side its own surface (${wrong} wrong)`);
  assert.ok(soft / rows > 0.8, `a soft edge, not steps: ${soft} of ${rows} rows have an in-between pixel`);
  assert.ok(off / rows < 1.6, `the line runs on where it was going (${(off / rows).toFixed(2)} px off)`);
});

test('Reverse Fill recolouring a shape (Fill From a swatch): its outline kept exactly, as soft as it was, with no rim of the old color; what\'s beside it untouched', () => {
  const w = 200; const h = 160; const NAVY = [30, 38, 82]; const MAROON = [128, 28, 44];
  const sd = (x, y) => { const a = Math.atan2(y - 80, x - 80); return Math.hypot(x - 80, y - 80) - (34 + 5 * Math.sin(5 * a)); };
  const cov = (x, y) => Math.max(0, Math.min(1, 0.5 - sd(x, y) / 1.4)); const swatch = (x, y) => x >= 150 && x < 185 && y >= 30 && y < 130;
  const px = scene(w, h, (x, y) => { let v = swatch(x, y) ? MAROON.map((q) => q + (noise(x, y, 4) - 0.5) * 10) : skinAt(x, y, w); const a = cov(x, y); return v.map((q, c) => q * (1 - a) + (NAVY[c] + (noise(x, y, 3) - 0.5) * 8) * a); });
  const trace = strokeMask([[30, 25], [190, 25], [190, 135], [30, 135], [30, 27]], 2, w, h);
  const m = shadeMask(px, w, h, trace.mask, trace.box, [sampleShade(px, w, h, 80, 80)], 18, { halo: 3 });
  const out = painted(px, w, reverseFill(px, w, h, m.mask, m.box, trace.mask, { from: [sampleShade(px, w, h, 165, 80)] }));
  let rim = 0; let n = 0; let covErr = 0; let maroon = 0; let inside = 0; let skinMoved = 0;
  for (let y = 30; y < 130; y++) for (let x = 30; x < 130; x++) {
    const d = sd(x, y); const o = (y * w + x) * 4; const v = [out[o], out[o + 1], out[o + 2]];
    const A = skinAt(x, y, w); const ab = MAROON.map((b, c) => b - A[c]); const t = Math.max(0, Math.min(1, ab.reduce((s, q, c) => s + q * (v[c] - A[c]), 0) / ab.reduce((s, q) => s + q * q, 0)));
    if (Math.abs(d) <= 2.5) { n++; covErr += Math.abs(t - cov(x, y)); if (Math.hypot(...v.map((q, c) => q - (A[c] + t * ab[c]))) > 28) rim++; }
    if (d < -4) { inside++; if (t > 0.75) maroon++; }
    if (d > 4) for (let c = 0; c < 3; c++) if (out[o + c] !== px[o + c]) { skinMoved++; break; }
  }
  assert.equal(rim, 0, `no rim of the old color along the outline (${rim} of ${n})`);
  assert.ok(covErr / n < 0.05, `the outline where it was, as soft (${(covErr / n).toFixed(3)})`);
  assert.equal(maroon, inside, 'the new color inside');
  assert.equal(skinMoved, 0, 'the skin around it untouched');
});
