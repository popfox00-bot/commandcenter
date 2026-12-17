// Clean Up: remove anything from a photo (a person in the back, a sign, a speck, an overlay icon)
// by tapping it, brushing over it, or drawing around it, and the spot is rebuilt from the picture
// around it so it blends in (complete(): multi-scale patch matching, see retouch.js). Copy From Area:
// pick a spot elsewhere in the photo and the area is covered with a copy of it, one to one, its edge
// colors blended into the new surroundings (seamless cloning), for when the automatic fill looks
// smudged. Pure: RGBA in, patch pixels out ({ x0, y0, pw, ph, rgba }, alpha = coverage).

import { complete } from './retouch.js';
import { rgbToLab } from '../../lib/color-match.js';

/** Total length of a polyline. */
function pathLength(pts) {
  let L = 0;
  for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return L;
}

/** Twice the signed area of a polygon. */
function area2(pts) {
  let a = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) a += (pts[j][0] + pts[i][0]) * (pts[j][1] - pts[i][1]);
  return a;
}

/**
 * What a stroke means (points in pixels, brush radius r): 'tap' (barely moved: a dot of the brush),
 * 'lasso' (it comes back near where it started and goes around something: everything inside it), or
 * 'brush' (a line painted along the way).
 */
export function strokeShape(points, r) {
  const L = pathLength(points);
  if (L < r) return 'tap';
  const [x0, y0] = points[0]; const [x1, y1] = points.at(-1);
  const gap = Math.hypot(x1 - x0, y1 - y0);
  const enclosed = Math.abs(area2(points)) / 2;
  // Closed: the ends meet (within a few brush widths, or a quarter of the way round) and it goes
  // around more than a dot of the brush.
  if (points.length >= 4 && L > 3 * r && gap < Math.max(3 * r, L * 0.25) && enclosed > Math.PI * r * r) return 'lasso';
  return 'brush';
}

/**
 * The mask (1 = clean up) of a stroke over a w×h picture: a dot, a painted line, or a drawn shape and
 * its inside (with the line itself, so the edge of the thing goes too). { mask, shape, box }.
 */
export function strokeMask(points, r, w, h) {
  const shape = strokeShape(points, r);
  const mask = new Uint8Array(w * h);
  let bx0 = w; let by0 = h; let bx1 = 0; let by1 = 0;
  const mark = (x, y) => { mask[y * w + x] = 1; if (x < bx0) bx0 = x; if (y < by0) by0 = y; if (x >= bx1) bx1 = x + 1; if (y >= by1) by1 = y + 1; };
  const dab = (cx, cy) => {
    for (let y = Math.max(0, Math.floor(cy - r)); y < Math.min(h, Math.ceil(cy + r + 1)); y++) {
      for (let x = Math.max(0, Math.floor(cx - r)); x < Math.min(w, Math.ceil(cx + r + 1)); x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) mark(x, y);
    }
  };
  const pts = shape === 'tap' ? [points[0]] : points;
  pts.forEach(([x, y], k) => {
    if (!k) { dab(x, y); return; }
    const [px, py] = pts[k - 1]; const steps = Math.max(1, Math.ceil(Math.hypot(x - px, y - py) / Math.max(1, r / 3)));
    for (let s = 1; s <= steps; s++) dab(px + ((x - px) * s) / steps, py + ((y - py) * s) / steps);
  });
  if (shape === 'lasso') {
    // Inside the shape (even-odd, row by row).
    const ys = pts.map((p) => p[1]);
    for (let y = Math.max(0, Math.floor(Math.min(...ys))); y < Math.min(h, Math.ceil(Math.max(...ys)) + 1); y++) {
      const cy = y + 0.5; const xs = [];
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i]; const [xj, yj] = pts[j];
        if ((yi > cy) !== (yj > cy)) xs.push(xi + ((cy - yi) * (xj - xi)) / (yj - yi));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.max(0, Math.ceil(xs[k] - 0.5)); x < Math.min(w, Math.floor(xs[k + 1] - 0.5) + 1); x++) mark(x, y);
    }
  }
  return { mask, shape, box: bx1 > bx0 ? { x0: bx0, y0: by0, x1: bx1, y1: by1 } : null };
}

/** The mask grown by `n` pixels (4-neighbour steps), within the box grown the same. */
function grow(mask, w, h, box, n) {
  const out = Uint8Array.from(mask);
  const b = { x0: Math.max(0, box.x0 - n), y0: Math.max(0, box.y0 - n), x1: Math.min(w, box.x1 + n), y1: Math.min(h, box.y1 + n) };
  for (let s = 0; s < n; s++) {
    const prev = Uint8Array.from(out);
    for (let y = b.y0; y < b.y1; y++) for (let x = b.x0; x < b.x1; x++) {
      const i = y * w + x; if (prev[i]) continue;
      if ((x > 0 && prev[i - 1]) || (x < w - 1 && prev[i + 1]) || (y > 0 && prev[i - w]) || (y < h - 1 && prev[i + w])) out[i] = 1;
    }
  }
  return { mask: out, box: b };
}

/** The patch pixels of `img` (full w×h RGBA) over the mask's box, with a 1 px soft edge. */
function patchOf(img, mask, w, h, box, touched = null) {
  const m = touched ? 4 : 1;
  const x0 = Math.max(0, box.x0 - m); const y0 = Math.max(0, box.y0 - m);
  const pw = Math.min(w, box.x1 + m) - x0; const ph = Math.min(h, box.y1 + m) - y0;
  const rgba = new Uint8ClampedArray(pw * ph * 4);
  for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) {
    const X = x0 + x; const Y = y0 + y; const i = Y * w + X;
    let a;
    if (mask[i] || touched?.[i]) a = 255;
    else {
      // Just outside: half covered when next to the area (no hard step at the edge).
      let n = 0; for (const t of [X > 0 ? i - 1 : -1, X < w - 1 ? i + 1 : -1, i - w, i + w]) if (t >= 0 && t < w * h && mask[t]) n++;
      a = n ? 110 : 0;
    }
    if (!a) continue;
    const o = (y * pw + x) * 4; const s = i * 4;
    rgba[o] = img[s]; rgba[o + 1] = img[s + 1]; rgba[o + 2] = img[s + 2]; rgba[o + 3] = a;
  }
  return { x0, y0, pw, ph, rgba };
}

/**
 * A membrane: `diff` (3 floats a pixel, bw×bh) is fixed where `free` is 0 and spread smoothly over the
 * free pixels (over-relaxed Gauss-Seidel, a coarse pass first so big areas settle quickly).
 */
export function membrane(diff, free, bw, bh) {
  const relax = (buf, fr, W, H, sweeps) => {
    for (let it = 0; it < sweeps; it++) {
      for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) {
        const k = j * W + i; if (!fr[k]) continue;
        for (let c = 0; c < 3; c++) {
          const avg = (buf[(k - 1) * 3 + c] + buf[(k + 1) * 3 + c] + buf[(k - W) * 3 + c] + buf[(k + W) * 3 + c]) / 4;
          buf[k * 3 + c] += 1.85 * (avg - buf[k * 3 + c]);
        }
      }
    }
  };
  if (bw > 24 && bh > 24) {
    const cw = Math.ceil(bw / 4) + 1; const ch = Math.ceil(bh / 4) + 1;
    const cbuf = new Float32Array(cw * ch * 3); const cfree = new Uint8Array(cw * ch); const cnt = new Float32Array(cw * ch);
    for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) {
      const k = j * bw + i; if (free[k]) continue;
      const c2 = Math.floor(j / 4) * cw + Math.floor(i / 4); cnt[c2]++;
      for (let c = 0; c < 3; c++) cbuf[c2 * 3 + c] += diff[k * 3 + c];
    }
    for (let k = 0; k < cw * ch; k++) { if (cnt[k]) for (let c = 0; c < 3; c++) cbuf[k * 3 + c] /= cnt[k]; else cfree[k] = 1; }
    relax(cbuf, cfree, cw, ch, 120);
    for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) {
      const k = j * bw + i; if (!free[k]) continue;
      const c2 = Math.floor(j / 4) * cw + Math.floor(i / 4);
      for (let c = 0; c < 3; c++) diff[k * 3 + c] = cbuf[c2 * 3 + c];
    }
  }
  relax(diff, free, bw, bh, 160);
  return diff;
}

/**
 * The mean color of the pixels at offsets `idx` (into RGBA `px`), less those far from the rest: a mean,
 * then again over the pixels within two spreads (and 6 levels) of it.
 */
export function robustMean(px, idx) {
  const n = idx.length; const m = [0, 0, 0];
  for (const o of idx) { m[0] += px[o]; m[1] += px[o + 1]; m[2] += px[o + 2]; }
  m[0] /= n; m[1] /= n; m[2] /= n;
  if (n < 5) return m;
  let v = 0;
  for (const o of idx) v += (px[o] - m[0]) ** 2 + (px[o + 1] - m[1]) ** 2 + (px[o + 2] - m[2]) ** 2;
  const lim = (2 * Math.sqrt(v / n) + 6) ** 2;
  const r = [0, 0, 0]; let k = 0;
  for (const o of idx) {
    if ((px[o] - m[0]) ** 2 + (px[o + 1] - m[1]) ** 2 + (px[o + 2] - m[2]) ** 2 > lim) continue;
    r[0] += px[o]; r[1] += px[o + 1]; r[2] += px[o + 2]; k++;
  }
  return k ? [r[0] / k, r[1] / k, r[2] / k] : m;
}

/**
 * Evens out the light and color where a fill meets the picture: along the area's edge, how the
 * surroundings differ from the fill on average (over a few pixels, so texture doesn't count), spread
 * smoothly across the fill. In place, on `img` (the picture with the fill in it). With `allow`, only
 * those pixels count as the surroundings (where the area meets something else, it isn't matched to it).
 */
function evenEdges(orig, img, w, h, mask, box, allow = null, k3 = 3) {
  const b = { x0: Math.max(0, box.x0 - 1), y0: Math.max(0, box.y0 - 1), x1: Math.min(w, box.x1 + 1), y1: Math.min(h, box.y1 + 1) };
  const bw = b.x1 - b.x0; const bh = b.y1 - b.y0;
  const free = new Uint8Array(bw * bh); const diff = new Float32Array(bw * bh * 3);
  const so = []; const si = [];
  for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) {
    const x = b.x0 + i; const y = b.y0 + j; const k = j * bw + i;
    if (!mask[y * w + x]) continue;
    const edge = (x > 0 && !mask[y * w + x - 1]) || (x < w - 1 && !mask[y * w + x + 1]) || (y > 0 && !mask[(y - 1) * w + x]) || (y < h - 1 && !mask[(y + 1) * w + x]);
    if (!edge) { free[k] = 1; continue; }
    // The picture just outside, and the fill just inside, within k3 pixels: each a robust mean (what's far
    // off the rest, a stray dark speck or a bright edge of something else, left out).
    so.length = 0; si.length = 0;
    for (let dy = -k3; dy <= k3; dy++) for (let dx = -k3; dx <= k3; dx++) {
      const X = x + dx; const Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
      const o = (Y * w + X) * 4;
      if (mask[Y * w + X]) si.push(o); else if (!allow || allow[Y * w + X]) so.push(o);
    }
    if (so.length && si.length) {
      const mo = robustMean(orig, so); const mi = robustMean(img, si);
      for (let c = 0; c < 3; c++) diff[k * 3 + c] = mo[c] - mi[c];
    } else free[k] = 1; // nothing to match here: it follows its neighbours
  }
  membrane(diff, free, bw, bh);
  for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) {
    const x = b.x0 + i; const y = b.y0 + j; if (!mask[y * w + x]) continue;
    const o = (y * w + x) * 4; const k = j * bw + i;
    for (let c = 0; c < 3; c++) img[o + c] = img[o + c] + diff[k * 3 + c];
  }
}

/**
 * Clean up the masked area of `rgba` (w×h): rebuilt from the picture around it, coarse to fine (from
 * a tiny version of the area up: the layout first, then the texture), carried through so lines and
 * patterns run on, then its light and color evened out with the surroundings at the edge. The area is
 * grown by a couple of pixels first, so the soft rim of what's removed (its shadow, its anti-aliased
 * edge) goes too. Returns patch pixels, or null for an empty mask.
 */
export function cleanUp(rgba, w, h, mask, box, { avoid = null } = {}) {
  if (!box) return null;
  const g = grow(mask, w, h, box, 2);
  const R = Math.max(4, Math.ceil(Math.max(g.box.x1 - g.box.x0, g.box.y1 - g.box.y0) / 2));
  // (`avoid`: a mask over w×h not to copy from, nor match the edge to: what's being taken off, say.)
  const opts = { maxLevels: 6, minHole: 3, minSize: 24, ...(avoid ? { forbid: (x, y) => avoid[y * w + x] === 1 } : {}) };
  const done = complete(rgba, w, h, (x, y) => g.mask[y * w + x] === 1, g.box.x0, g.box.y0, g.box.x1, g.box.y1, R, null, opts);
  let allow = null;
  if (avoid) { allow = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) allow[i] = avoid[i] ? 0 : 1; }
  evenEdges(rgba, done, w, h, g.mask, g.box, allow);
  return patchOf(done, g.mask, w, h, g.box);
}

/**
 * Copy From Area: the masked area covered with the picture at an offset (dx, dy) from it, pixel for
 * pixel, then blended in at its edge: the differences in color along the edge are spread smoothly
 * (a membrane, as in seamless cloning) and eased out toward the middle, so it meets the surroundings
 * with no seam while the copy itself, texture, color and detail, stays as it was. Returns patch pixels, or null when the copy
 * would come from outside the picture.
 */
export function cloneFrom(rgba, w, h, mask, box, dx, dy) {
  if (!box) return null;
  dx = Math.round(dx); dy = Math.round(dy);
  const g = grow(mask, w, h, box, 1);
  const b = g.box; const m = g.mask;
  const bw = b.x1 - b.x0 + 2; const bh = b.y1 - b.y0 + 2; // one pixel of frame all round
  const at = (x, y) => (Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))) * 4;
  // Most of the copy must come from inside the picture.
  let outside = 0; let n = 0;
  for (let y = b.y0; y < b.y1; y++) for (let x = b.x0; x < b.x1; x++) if (m[y * w + x]) { n++; const X = x + dx; const Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) outside++; }
  if (!n || outside > n * 0.2) return null;
  // The membrane: 0 inside to start, the edge difference (picture − copy) on the frame around it.
  const free = new Uint8Array(bw * bh); const diff = new Float32Array(bw * bh * 3);
  for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) {
    const x = b.x0 - 1 + i; const y = b.y0 - 1 + j; const k = j * bw + i;
    const inside = x >= 0 && y >= 0 && x < w && y < h && m[y * w + x];
    if (inside) { free[k] = 1; continue; }
    const p = at(x, y); const q = at(x + dx, y + dy);
    for (let c = 0; c < 3; c++) diff[k * 3 + c] = rgba[p + c] - rgba[q + c];
  }
  membrane(diff, free, bw, bh);
  // The blend is full at the edge and fades out within a few pixels (a sixth of the area across), so
  // the copy meets its surroundings with no seam but stays itself, one to one, inside.
  const depth = new Float32Array(bw * bh).fill(Infinity); const q0 = [];
  for (let k = 0; k < bw * bh; k++) if (!free[k]) { depth[k] = 0; q0.push(k); }
  for (let head = 0; head < q0.length; head++) {
    const k = q0[head]; const i = k % bw;
    for (const t of [i > 0 ? k - 1 : -1, i < bw - 1 ? k + 1 : -1, k - bw, k + bw]) {
      if (t < 0 || t >= bw * bh || depth[t] <= depth[k] + 1) continue;
      depth[t] = depth[k] + 1; q0.push(t);
    }
  }
  const fade = Math.max(3, Math.min(bw, bh) / 6);
  const out = Uint8ClampedArray.from(rgba);
  for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) {
    const k = j * bw + i; if (!free[k]) continue;
    const x = b.x0 - 1 + i; const y = b.y0 - 1 + j; const o = (y * w + x) * 4; const q = at(x + dx, y + dy);
    const wt = Math.max(0, 1 - (depth[k] - 1) / fade);
    for (let c = 0; c < 3; c++) out[o + c] = rgba[q + c] + wt * diff[k * 3 + c];
  }
  return patchOf(out, m, w, h, b);
}

// ---------- Reverse Fill ----------

/** sRGB (0–255) → CIE Lab, for color distances that look right. */
export const toLab = rgbToLab;

/** The color at (x, y): the median of a small square around it (a speck or the grain doesn't count). */
export function sampleShade(rgba, w, h, x, y, rad = 2) {
  const ch = [[], [], []];
  for (let Y = Math.max(0, Math.round(y) - rad); Y <= Math.min(h - 1, Math.round(y) + rad); Y++) {
    for (let X = Math.max(0, Math.round(x) - rad); X <= Math.min(w - 1, Math.round(x) + rad); X++) for (let c = 0; c < 3; c++) ch[c].push(rgba[(Y * w + X) * 4 + c]);
  }
  return ch.map((v) => v.sort((a, b) => a - b)[v.length >> 1] ?? 0);
}

/**
 * Pixels just around `mask` (within `R`, inside `region` and `box`) tinted by what it holds (closer to the
 * shades `labs` than the surroundings a little farther out are), added to it, nearest first so a halo is
 * taken from the inside out and stops where the tint does. How many were added. In place.
 */
function takeHalo(rgba, w, h, mask, region, box, labs, R) {
  const bw = box.x1 - box.x0; const bh = box.y1 - box.y0;
  const dist = new Int16Array(bw * bh).fill(-1); const q = [];
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) if (mask[(box.y0 + y) * w + box.x0 + x]) { dist[y * bw + x] = 0; q.push(y * bw + x); }
  const far = R + 4;
  for (let hd = 0; hd < q.length; hd++) {
    const k = q[hd]; const x = k % bw; const y = (k / bw) | 0; if (dist[k] >= far) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const X = x + dx; const Y = y + dy; if (X < 0 || Y < 0 || X >= bw || Y >= bh) continue;
      const t = Y * bw + X; if (dist[t] >= 0) continue; dist[t] = dist[k] + 1; q.push(t);
    }
  }
  const lab = (k) => { const i = ((box.y0 + ((k / bw) | 0)) * w + box.x0 + (k % bw)) * 4; return toLab(rgba[i], rgba[i + 1], rgba[i + 2]); };
  const toShade = (c) => { let d = Infinity; for (const s of labs) d = Math.min(d, Math.sqrt((c[0] - s[0]) ** 2 * 0.6 + (c[1] - s[1]) ** 2 + (c[2] - s[2]) ** 2)); return d; };
  let added = 0;
  for (const k of q) {
    const d = dist[k]; if (d < 1 || d > R) continue;
    const x = k % bw; const y = (k / bw) | 0; const i = (box.y0 + y) * w + box.x0 + x;
    if (!region[i]) continue;
    // What's just beyond it: the pixels farther out (R+1 to R+4 from it) within a few of it.
    let n = 0; const m = [0, 0, 0];
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const X = x + dx; const Y = y + dy; if (X < 0 || Y < 0 || X >= bw || Y >= bh) continue;
      const t = Y * bw + X; if (dist[t] <= d) continue;
      const c = lab(t); m[0] += c[0]; m[1] += c[1]; m[2] += c[2]; n++;
    }
    if (n < 3) continue;
    const beyond = [m[0] / n, m[1] / n, m[2] / n]; const here = lab(k);
    if (toShade(here) + 4 < toShade(beyond)) { mask[i] = 1; added++; }
  }
  return added;
}

/**
 * Reverse Fill's area: inside the traced `region` (a mask over w×h, with its box), the pixels whose
 * color is near one of the picked `shades` ([r, g, b]s): within `tol` (ΔE, CIE Lab), or within half as
 * much again where they touch those (the same color in shadow, an anti-aliased edge), with the small
 * bits in between that the shades close around (the label's print, its lettering), and a pixel of rim
 * (`edge` pixels of it: a soft-edged thing's blur into what's around it).
 * { mask, box, count } (box null when nothing matched).
 */
export function shadeMask(rgba, w, h, region, box, shades, tol = 18, { edge = 0, halo = 0 } = {}) {
  const mask = new Uint8Array(w * h);
  if (!box || !shades.length) return { mask, box: null, count: 0 };
  const labs = shades.map(([r, g, b]) => toLab(r, g, b));
  const bw = box.x1 - box.x0; const bh = box.y1 - box.y0;
  const near = new Float32Array(bw * bh).fill(Infinity);
  for (let y = box.y0; y < box.y1; y++) for (let x = box.x0; x < box.x1; x++) {
    const i = y * w + x; if (!region[i]) continue;
    const [L, A, B] = toLab(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]);
    let d = Infinity;
    for (const s of labs) { const e = (L - s[0]) ** 2 * 0.6 + (A - s[1]) ** 2 + (B - s[2]) ** 2; if (e < d) d = e; }
    near[(y - box.y0) * bw + x - box.x0] = Math.sqrt(d);
  }
  // Sure matches, then the looser ones joined to them.
  const q = [];
  for (let k = 0; k < bw * bh; k++) if (near[k] <= tol) { mask[(box.y0 + ((k / bw) | 0)) * w + box.x0 + (k % bw)] = 1; q.push(k); }
  for (let head = 0; head < q.length; head++) {
    const k = q[head]; const i = k % bw; const j = (k / bw) | 0;
    for (const t of [i > 0 ? k - 1 : -1, i < bw - 1 ? k + 1 : -1, j > 0 ? k - bw : -1, j < bh - 1 ? k + bw : -1]) {
      if (t < 0) continue;
      const m = (box.y0 + ((t / bw) | 0)) * w + box.x0 + (t % bw);
      if (mask[m] || near[t] > tol * 1.5) continue;
      mask[m] = 1; q.push(t);
    }
  }
  let count = q.length;
  if (!count) return { mask, box: null, count: 0 };
  // What the matches close around (and the trace's edge doesn't reach): taken too, unless it's big.
  const seen = new Uint8Array(bw * bh); const limit = Math.max(64, count * 0.25);
  for (let k0 = 0; k0 < bw * bh; k0++) {
    const m0 = (box.y0 + ((k0 / bw) | 0)) * w + box.x0 + (k0 % bw);
    if (seen[k0] || mask[m0] || !region[m0]) continue;
    const comp = [k0]; seen[k0] = 1; let open = false;
    for (let head = 0; head < comp.length; head++) {
      const k = comp[head]; const i = k % bw; const j = (k / bw) | 0;
      if (i === 0 || j === 0 || i === bw - 1 || j === bh - 1) open = true;
      for (const t of [i > 0 ? k - 1 : -1, i < bw - 1 ? k + 1 : -1, j > 0 ? k - bw : -1, j < bh - 1 ? k + bw : -1]) {
        if (t < 0 || seen[t]) continue;
        const m = (box.y0 + ((t / bw) | 0)) * w + box.x0 + (t % bw);
        if (mask[m]) continue;
        if (!region[m]) { open = true; continue; }
        seen[t] = 1; comp.push(t);
      }
    }
    if (!open && comp.length <= limit) for (const k of comp) { mask[(box.y0 + ((k / bw) | 0)) * w + box.x0 + (k % bw)] = 1; count++; }
  }
  // A pixel of rim, inside the trace (with `edge`: that many, for a soft edge where it blends into what's around it).
  if (edge > 1) {
    for (let s2 = 1; s2 < edge; s2++) {
      const prev = Uint8Array.from(mask);
      for (let y = box.y0; y < box.y1; y++) for (let x = box.x0; x < box.x1; x++) {
        const i = y * w + x;
        if (!prev[i] && region[i] && ((x > 0 && prev[i - 1]) || (x < w - 1 && prev[i + 1]) || (y > 0 && prev[i - w]) || (y < h - 1 && prev[i + w]))) { mask[i] = 1; count++; }
      }
    }
  }
  // With `halo`: its soft edge's blur into what's around it, however wide (up to `halo` px): each pixel
  // near it that's closer to the picked shades than what's just beyond it (the background or surface a
  // few pixels farther out) is tinted by it, and goes too. Otherwise a faint outline of it is left.
  if (halo > 0) count += takeHalo(rgba, w, h, mask, region, box, labs, halo);
  const out = Uint8Array.from(mask);
  let x0 = w; let y0 = h; let x1 = 0; let y1 = 0;
  for (let y = box.y0; y < box.y1; y++) for (let x = box.x0; x < box.x1; x++) {
    const i = y * w + x;
    if (!mask[i] && region[i] && ((x > 0 && mask[i - 1]) || (x < w - 1 && mask[i + 1]) || (y > 0 && mask[i - w]) || (y < h - 1 && mask[i + w]))) { out[i] = 1; count++; }
    if (out[i]) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x >= x1) x1 = x + 1; if (y >= y1) y1 = y + 1; }
  }
  return { mask: out, box: { x0, y0, x1, y1 }, count };
}

/**
 * Everything within `pad` pixels of `sel` (a mask over w×h, within `box`), by a distance spread out from
 * it (3–4 chamfer: close to round). { mask, box } (its box grown by `pad`, inside the picture).
 */
export function roomAround(sel, w, h, b, pad) {
  const box = { x0: Math.max(0, b.x0 - pad), y0: Math.max(0, b.y0 - pad), x1: Math.min(w, b.x1 + pad), y1: Math.min(h, b.y1 + pad) };
  const bw = box.x1 - box.x0; const bh = box.y1 - box.y0;
  const dist = distanceFrom(sel, w, box);
  const mask = new Uint8Array(w * h);
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) if (dist[y * bw + x] <= pad) mask[(box.y0 + y) * w + box.x0 + x] = 1;
  return { mask, box };
}

/**
 * How far each pixel of `box` is from `sel` (a mask over a picture w wide), in pixels (two passes of a
 * chamfer distance: close to round). A box-sized Float32Array (Infinity where nothing of it is in the box).
 */
export function distanceFrom(sel, w, box) {
  const bw = box.x1 - box.x0; const bh = box.y1 - box.y0;
  const dist = new Float32Array(bw * bh).fill(Infinity);
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) if (sel[(box.y0 + y) * w + box.x0 + x]) dist[y * bw + x] = 0;
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
    const k = y * bw + x; let d = dist[k];
    if (x > 0) d = Math.min(d, dist[k - 1] + 1); if (y > 0) d = Math.min(d, dist[k - bw] + 1);
    if (x > 0 && y > 0) d = Math.min(d, dist[k - bw - 1] + 1.4142); if (x < bw - 1 && y > 0) d = Math.min(d, dist[k - bw + 1] + 1.4142);
    dist[k] = d;
  }
  for (let y = bh - 1; y >= 0; y--) for (let x = bw - 1; x >= 0; x--) {
    const k = y * bw + x; let d = dist[k];
    if (x < bw - 1) d = Math.min(d, dist[k + 1] + 1); if (y < bh - 1) d = Math.min(d, dist[k + bw] + 1);
    if (x < bw - 1 && y < bh - 1) d = Math.min(d, dist[k + bw + 1] + 1.4142); if (x > 0 && y < bh - 1) d = Math.min(d, dist[k + bw - 1] + 1.4142);
    dist[k] = d;
  }
  return dist;
}

/**
 * The area of the picked colors joined to the picked spots: what autoTrace outlines, and Fashion selects
 * a piece of clothing by (a tap on it). `seeds`: [x, y] pixels; `shades`: [r, g, b]s; `tol`: ΔE. Near a
 * picked shade, or of its hue however light or dark where it shades smoothly on (in shadow, in the light).
 * { sel (a mask over w×h), box, count }, or null when nothing at the spots matches.
 */
export function colorRegion(rgba, w, h, seeds, shades, tol = 18) {
  if (!seeds.length || !shades.length) return null;
  const labs = shades.map(([r, g, b]) => toLab(r, g, b));
  const near = (i) => { const [L, A, B] = toLab(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]); let d = Infinity; for (const c of labs) { const e = (L - c[0]) ** 2 * 0.6 + (A - c[1]) ** 2 + (B - c[2]) ** 2; if (e < d) d = e; } return Math.sqrt(d); };
  // (Its hue within `tol`, and its lightness within 2.5 × `tol`: a shadow on it, not something dark beside it.)
  // (Only for picked shades with a color to them: white, gray and black have no hue to follow, and a light
  // gray wall would pass for a white shirt in shadow.)
  const hueNear = (i) => { const [L, A, B] = toLab(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]); let d = Infinity; for (const c of labs) { if (Math.hypot(c[1], c[2]) < 10 || Math.abs(L - c[0]) > tol * 2.5) continue; const e = (A - c[1]) ** 2 + (B - c[2]) ** 2; if (e < d) d = e; } return Math.sqrt(d); };
  const sel = new Uint8Array(w * h); const seen = new Uint8Array(w * h); const q = [];
  const step = (i, j) => { const a = toLab(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]); const b = toLab(rgba[j * 4], rgba[j * 4 + 1], rgba[j * 4 + 2]); return Math.sqrt((a[0] - b[0]) ** 2 * 0.6 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2); };
  for (const [sx, sy] of seeds) {
    const x = Math.round(sx); const y = Math.round(sy); if (x < 0 || y < 0 || x >= w || y >= h) continue;
    // The spot itself, or the nearest matching pixel within a few of it (a tap just beside a thin line).
    let best = -1; let bd = Infinity;
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const X = x + dx; const Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const i = Y * w + X; const d = near(i); if (d <= tol * 1.5 && d + Math.hypot(dx, dy) < bd) { bd = d + Math.hypot(dx, dy); best = i; } }
    if (best >= 0 && !seen[best]) { seen[best] = 1; sel[best] = 1; q.push(best); }
  }
  if (!q.length) return null;
  let x0 = w; let y0 = h; let x1 = 0; let y1 = 0;
  for (let head = 0; head < q.length; head++) {
    const i = q[head]; const X = i % w; const Y = (i / w) | 0;
    if (X < x0) x0 = X; if (Y < y0) y0 = Y; if (X >= x1) x1 = X + 1; if (Y >= y1) y1 = Y + 1;
    for (const t of [X > 0 ? i - 1 : -1, X < w - 1 ? i + 1 : -1, Y > 0 ? i - w : -1, Y < h - 1 ? i + w : -1]) {
      if (t < 0 || sel[t]) continue;
      // Near a picked shade; or of its hue however light or dark, smoothly on from the pixel it's reached
      // from (the same thing in shadow, or catching the light: a step that small isn't an edge).
      // (Within `tol` of a picked shade: in. Within half as much again: in only where it shades smoothly on
      // from the pixel it's reached from, not across an edge.)
      const nt = near(t);
      if (nt > tol && !(nt <= tol * 1.5 && step(i, t) <= 8) && (hueNear(t) > tol || step(i, t) > 6)) continue;
      sel[t] = 1; q.push(t);
    }
  }
  return { sel, box: { x0, y0, x1, y1 }, count: q.length };
}

/**
 * Reverse Fill's automatic trace, from colors picked on the photo: what's joined to the picked spots
 * (`seeds`, [x, y] pixels) and near the picked `shades` ([r, g, b]s; within `tol`, ΔE, or half as much
 * again, or of the same hue however light or dark where it shades smoothly on from them: in shadow, in the light), the whole of it as one area however it winds (a label, a logo, a stain), then a loop around it
 * with room for the surface it's on (a quarter of its size, at least 12 px, at most 90): the trace Reverse
 * Fill takes the shades out of and fills from. { mask, box, sel, share } (`sel`: how many pixels were
 * selected; `share`: of the whole photo), or null when nothing at the spots matches.
 */
export function autoTrace(rgba, w, h, seeds, shades, tol = 18) {
  const r = colorRegion(rgba, w, h, seeds, shades, tol);
  if (!r) return null;
  const { sel, box: { x0, y0, x1, y1 }, count } = r;
  // The loop around it: everything within `pad` of what was selected.
  const size = Math.max(x1 - x0, y1 - y0);
  // (A quarter of its size, 12 to 90 px: room enough of the surface all around it to fill from.)
  const pad = Math.round(Math.max(12, Math.min(90, size / 4)));
  const { mask, box } = roomAround(sel, w, h, { x0, y0, x1, y1 }, pad);
  return { mask, box, sel: count, share: count / (w * h), pad };
}

/** Whether `allow` has room for a few whole 7×7 patches (and a couple of hundred pixels) near the box. */
function roomIn(allow, w, h, box, pad) {
  const x0 = Math.max(3, box.x0 - pad); const y0 = Math.max(3, box.y0 - pad); const x1 = Math.min(w - 3, box.x1 + pad); const y1 = Math.min(h - 3, box.y1 + pad);
  let n = 0; let patches = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) n += allow[y * w + x];
  if (n < 200) return false;
  for (let y = y0; y < y1 && patches < 4; y += 2) for (let x = x0; x < x1 && patches < 4; x += 2) {
    if (!allow[y * w + x]) continue;
    let ok = true;
    for (let dy = -3; dy <= 3 && ok; dy++) for (let dx = -3; dx <= 3; dx++) if (!allow[(y + dy) * w + x + dx]) { ok = false; break; }
    if (ok) patches++;
  }
  return patches >= 4;
}

/** Whether (x, y) of the mask is on its edge (within 2 px of a pixel outside it). */
function rimOf(mask, w, h, x, y) {
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    const X = x + dx; const Y = y + dy;
    if (X >= 0 && Y >= 0 && X < w && Y < h && !mask[Y * w + X]) return true;
  }
  return false;
}

/**
 * The surface the removed area sits on, of what's left inside the trace (the can, not the wall a rough
 * trace takes in beside it): with `from` (shades the user tapped on it), the pixels near those
 * colors; otherwise the left-over pixels split into patches of like color, and those bordering the
 * removed area the most (and any of the same color) kept. A mask over w×h.
 */
export function surfaceOf(rgba, w, h, region, hole, from = null) {
  const left = new Uint8Array(w * h);
  let x0 = w; let y0 = h; let x1 = 0; let y1 = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (!region[i] || hole[i]) continue;
    left[i] = 1; if (x < x0) x0 = x; if (y < y0) y0 = y; if (x >= x1) x1 = x + 1; if (y >= y1) y1 = y + 1;
  }
  if (x1 <= x0) return left;
  const lab = new Float32Array(w * h * 3);
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = y * w + x; if (left[i]) lab.set(toLab(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]), i * 3); }
  const dE = (i, c) => Math.sqrt((lab[i * 3] - c[0]) ** 2 * 0.6 + (lab[i * 3 + 1] - c[1]) ** 2 + (lab[i * 3 + 2] - c[2]) ** 2);
  const out = new Uint8Array(w * h);
  if (from?.length) {
    const cs = from.map(([r, g, b]) => toLab(r, g, b));
    let n = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = y * w + x; if (left[i] && cs.some((c) => dE(i, c) <= 22)) { out[i] = 1; n++; } }
    return n >= 200 ? out : left;
  }
  // Patches of like color (neighbours within a small step of each other).
  const seg = new Int32Array(w * h).fill(-1); const segs = [];
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const s0 = y * w + x; if (!left[s0] || seg[s0] >= 0) continue;
    const id = segs.length; const px = [s0]; seg[s0] = id; const sum = [0, 0, 0]; let touch = 0;
    for (let head = 0; head < px.length; head++) {
      const i = px[head]; const X = i % w; const Y = (i / w) | 0;
      for (let c = 0; c < 3; c++) sum[c] += lab[i * 3 + c];
      let edge = false;
      for (const t of [X > 0 ? i - 1 : -1, X < w - 1 ? i + 1 : -1, Y > 0 ? i - w : -1, Y < h - 1 ? i + w : -1]) {
        if (t < 0) continue;
        if (hole[t]) { edge = true; continue; }
        if (!left[t] || seg[t] >= 0) continue;
        if (dE(t, [lab[i * 3], lab[i * 3 + 1], lab[i * 3 + 2]]) > 12) continue;
        seg[t] = id; px.push(t);
      }
      if (edge) touch++;
    }
    segs.push({ px, touch, mean: sum.map((v) => v / px.length) });
  }
  const top = Math.max(...segs.map((s) => s.touch));
  if (!top) return left;
  const lead = segs.filter((s) => s.touch === top)[0];
  let n = 0;
  for (const s of segs) {
    const like = Math.sqrt((s.mean[0] - lead.mean[0]) ** 2 * 0.6 + (s.mean[1] - lead.mean[1]) ** 2 + (s.mean[2] - lead.mean[2]) ** 2) < 14;
    if (s.touch > top * 0.6 || (like && s.touch > 0)) for (const i of s.px) { out[i] = 1; n++; }
  }
  return n >= 200 ? out : left;
}

/**
 * The filled area (`mask` over w×h, its box) given the grain of the surface it's filled from (`allow`,
 * around it) where it's smoother (a fill drawn from a coarse level can be): the surface's fine texture
 * (each pixel less the 3×3 around it), measured, and what's missing added as a seeded grain, alike in
 * each channel. In place on `img`.
 */
function matchGrain(img, w, h, mask, box, allow) {
  const pad = Math.max(8, Math.round(Math.max(box.x1 - box.x0, box.y1 - box.y0) / 3));
  const x0 = Math.max(1, box.x0 - pad); const y0 = Math.max(1, box.y0 - pad); const x1 = Math.min(w - 1, box.x1 + pad); const y1 = Math.min(h - 1, box.y1 + pad);
  const lum = (i) => 0.299 * img[i * 4] + 0.587 * img[i * 4 + 1] + 0.114 * img[i * 4 + 2];
  const fine = (x, y) => { const i = y * w + x; let s = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) s += lum(i + dy * w + dx); return Math.abs(lum(i) - s / 9); };
  const all3 = (m, x, y) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!m[(y + dy) * w + x + dx]) return false; return true; };
  const tm = (d) => { if (d.length < 50) return NaN; d.sort((a, b) => a - b); const n = Math.floor(d.length * 0.97); let t = 0; for (let i = 0; i < n; i++) t += d[i]; return (1.25 * t) / n; };
  const sd = []; const fd = [];
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    if (allow[y * w + x] && !mask[y * w + x] && all3(allow, x, y)) sd.push(fine(x, y));
    else if (mask[y * w + x] && all3(mask, x, y)) fd.push(fine(x, y));
  }
  const gs = tm(sd); const gf = tm(fd);
  if (!(gs > 0) || !(gf >= 0) || gf >= gs * 0.95) return;
  const noise = Math.sqrt(gs * gs - gf * gf);
  // A grain a pixel or two across, as a photo's is (sensor noise and compression aren't single pixels):
  // seeded noise, each pixel the average of it and its neighbours', brought back to the strength wanted.
  const g = (x, y) => { let q = Math.imul(x, 0x9e3779b1) ^ Math.imul(y, 0x85ebca77); q = Math.imul(q ^ (q >>> 15), 0x2c1b3c6d); const u1 = (((q >>> 0) % 65535) + 1) / 65536; q = Math.imul(q ^ (q >>> 13), 0x297a2d39); const u2 = (q >>> 0) / 4294967296; return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2); };
  for (let y = box.y0; y < box.y1; y++) for (let x = box.x0; x < box.x1; x++) {
    const i = y * w + x; if (!mask[i]) continue;
    const n = noise * 1.6 * (g(x, y) * 0.4 + (g(x + 1, y) + g(x, y + 1) + g(x + 1, y + 1)) * 0.2);
    for (let c = 0; c < 3; c++) img[i * 4 + c] = Math.max(0, Math.min(255, img[i * 4 + c] + n));
  }
}

/**
 * A surface's own texture carried into its fill: skin (or fabric, wood…) isn't one color but a blend, soft shading
 * with blotches of warmer and cooler tone and a fine grain. The fill keeps its broad tone (already matched to the edge)
 * and takes its finer layers (each pixel less its surroundings, about 15 px around, in every channel, so the warm and
 * cool patches come too) from the surface itself: in tiles 16 px across, each copied from its own nearby spot of
 * clear surface, overlapping and blended so no seam or repeat shows (weighted to keep the texture's full strength).
 * Eased in over the first few pixels from the area's edge. `fill` (pixels to change) and `src` (the surface) over
 * w×h; `keep`: pixels not to change (near a line between two surfaces). In place on `img`.
 */
function carryTexture(orig, img, w, h, fill, box, src, keep = null) {
  const size = Math.max(box.x1 - box.x0, box.y1 - box.y0); const pad = Math.min(60, Math.max(30, Math.round(size * 0.75)));
  const x0 = Math.max(0, box.x0 - pad); const y0 = Math.max(0, box.y0 - pad); const x1 = Math.min(w, box.x1 + pad); const y1 = Math.min(h, box.y1 + pad);
  const bw = x1 - x0; const bh = y1 - y0; const N = bw * bh; const at = (x, y) => (y - y0) * bw + (x - x0);
  // (Blurred over `use` pixels only: a box blur of radius 6, four times (σ about 7.5 px), normalized.)
  const blurOver = (val, use) => {
    // (Running sums along each row, then each column: the same cost whatever the radius.)
    const R6 = 6; let a = Float32Array.from(val); let wgt = Float32Array.from(use);
    const run = (arr, len, count, stride, step) => {
      const out = new Float32Array(arr.length);
      for (let l = 0; l < count; l++) {
        const base = l * stride; let s = 0;
        for (let t = 0; t <= Math.min(R6, len - 1); t++) s += arr[base + t * step];
        for (let q = 0; q < len; q++) {
          out[base + q * step] = s;
          const add = q + R6 + 1; const drop = q - R6;
          if (add < len) s += arr[base + add * step]; if (drop >= 0) s -= arr[base + drop * step];
        }
      }
      return out;
    };
    for (let pass = 0; pass < 4; pass++) {
      a = run(a, bw, bh, bw, 1); wgt = run(wgt, bw, bh, bw, 1);
      a = run(a, bh, bw, 1, bw); wgt = run(wgt, bh, bw, 1, bw);
    }
    return Float32Array.from(a, (v, k) => (wgt[k] ? v / wgt[k] : 0));
  };
  const srcUse = new Float32Array(N); const allUse = new Float32Array(N); let nf = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = y * w + x; const k = at(x, y); if (src[i]) srcUse[k] = 1; if (src[i] || fill[i]) allUse[k] = 1; if (fill[i]) nf++; }
  if (!nf) return;
  const detail = [0, 1, 2].map(() => new Float32Array(N)); const base = [0, 1, 2].map(() => null);
  for (let c = 0; c < 3; c++) {
    const so = new Float32Array(N); const fo = new Float32Array(N);
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = y * w + x; const k = at(x, y); if (src[i]) so[k] = orig[i * 4 + c]; if (src[i] || fill[i]) fo[k] = fill[i] ? img[i * 4 + c] : orig[i * 4 + c]; }
    const bs = blurOver(Float32Array.from(so, (v, k) => v * srcUse[k]), srcUse);
    for (let k = 0; k < N; k++) if (srcUse[k]) detail[c][k] = so[k] - bs[k];
    base[c] = blurOver(Float32Array.from(fo, (v, k) => v * allUse[k]), allUse);
  }
  // (Clear surface: its texture reads true only away from its own edge, at least 3 px in.)
  const clear = new Uint8Array(N);
  for (let y = y0 + 3; y < y1 - 3; y++) for (let x = x0 + 3; x < x1 - 3; x++) { let ok = true; for (let dy = -3; dy <= 3 && ok; dy += 3) for (let dx = -3; dx <= 3; dx += 3) if (!srcUse[at(x + dx, y + dy)]) { ok = false; break; } if (ok) clear[at(x, y)] = 1; }
  const spots = []; for (let k = 0; k < N; k++) if (clear[k]) spots.push(k);
  if (spots.length < 64) return;
  const T = 16; const S = T / 2; const rnd = (a, b) => { let q = Math.imul(a, 0x9e3779b1) ^ Math.imul(b, 0x85ebca77); q = Math.imul(q ^ (q >>> 15), 0x2c1b3c6d); return (q >>> 0) / 4294967296; };
  const acc = [0, 1, 2].map(() => new Float32Array(N)); const w2 = new Float32Array(N);
  for (let ty = box.y0 - S; ty < box.y1 + S; ty += S) for (let tx = box.x0 - S; tx < box.x1 + S; tx += S) {
    // A nearby spot of clear surface for this tile, the whole tile clear there (tried a few, nearest first).
    let off = null;
    for (let tries = 0; tries < 40 && !off; tries++) {
      const k = spots[Math.floor(rnd(tx * 7 + tries, ty * 13 + tries) * spots.length)]; const sx = (k % bw) + x0; const sy = ((k / bw) | 0) + y0;
      const dx = sx - (tx + S); const dy = sy - (ty + S); let good = 0; let all = 0;
      for (let v = -S; v < S; v += 2) for (let u = -S; u < S; u += 2) { const X = tx + S + u + dx; const Y = ty + S + v + dy; all++; if (X >= x0 && Y >= y0 && X < x1 && Y < y1 && clear[at(X, Y)]) good++; }
      // (Mostly clear surface there; any pixel that isn't is left out of this tile.)
      if (good >= all * 0.8) off = [dx, dy];
    }
    if (!off) continue;
    for (let v = 0; v < T; v++) for (let u = 0; u < T; u++) {
      const x = tx + u; const y = ty + v; if (x < x0 || y < y0 || x >= x1 || y >= y1) continue; const i = y * w + x; if (!fill[i]) continue;
      const X = x + off[0]; const Y = y + off[1]; if (X < x0 || Y < y0 || X >= x1 || Y >= y1) continue; const j = at(X, Y); if (!clear[j]) continue;
      const wt = (1 - Math.abs(u + 0.5 - S) / S) * (1 - Math.abs(v + 0.5 - S) / S); const k = at(x, y);
      for (let c = 0; c < 3; c++) acc[c][k] += wt * detail[c][j]; w2[k] += wt * wt;
    }
  }
  // (Eased in from the area's edge: 4 px.)
  const ease = (x, y) => { for (let r = 1; r <= 4; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; const X = x + dx; const Y = y + dy; if (X >= 0 && Y >= 0 && X < w && Y < h && !fill[Y * w + X]) return r / 5; } return 1; };
  for (let y = box.y0; y < box.y1; y++) for (let x = box.x0; x < box.x1; x++) {
    const i = y * w + x; if (!fill[i] || keep?.[i]) continue; const k = at(x, y); if (!w2[k]) continue;
    const e = ease(x, y); const nrm = Math.sqrt(w2[k]);
    for (let c = 0; c < 3; c++) { const v = base[c][k] + acc[c][k] / nrm; img[i * 4 + c] = Math.max(0, Math.min(255, img[i * 4 + c] * (1 - e) + v * e)); }
  }
}

/**
 * The surfaces the area meets (skin and a shirt's edge, say): the surface pixels in a ring around it (`allow`, within
 * 4 px of `hole`) in up to three groups of like color (k-means in Lab; groups closer than a small step merged, tiny ones
 * dropped). [{ lab: [L, a, b], n }]; one entry when it's all one surface.
 */
export function surfacesAround(rgba, w, h, hole, box, allow) {
  const pts = [];
  const x0 = Math.max(0, box.x0 - 4); const y0 = Math.max(0, box.y0 - 4); const x1 = Math.min(w, box.x1 + 4); const y1 = Math.min(h, box.y1 + 4);
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const i = y * w + x; if (hole[i] || !allow[i]) continue;
    let near = false; for (let dy = -4; dy <= 4 && !near; dy++) for (let dx = -4; dx <= 4; dx++) { const X = x + dx; const Y = y + dy; if (X >= 0 && Y >= 0 && X < w && Y < h && hole[Y * w + X]) { near = true; break; } }
    if (near) pts.push(toLab(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]));
  }
  if (pts.length < 12) return [{ lab: pts[0] ?? [50, 0, 0], n: pts.length }];
  const d2 = (a, b) => (a[0] - b[0]) ** 2 * 0.6 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  // (k-means++ from the most common color, three rounds of picking the farthest, then Lloyd.)
  const c = [pts[Math.floor(pts.length / 2)]];
  for (let k = 1; k < 3; k++) { let far = null; let fd = -1; for (const p of pts) { const d = Math.min(...c.map((q) => d2(p, q))); if (d > fd) { fd = d; far = p; } } if (fd > 16 * 16) c.push(far); }
  let groups = [];
  for (let it = 0; it < 8; it++) {
    const sum = c.map(() => [0, 0, 0, 0]);
    for (const p of pts) { let b = 0; for (let k = 1; k < c.length; k++) if (d2(p, c[k]) < d2(p, c[b])) b = k; sum[b][0] += p[0]; sum[b][1] += p[1]; sum[b][2] += p[2]; sum[b][3]++; }
    groups = sum.filter((s) => s[3]).map((s) => ({ lab: [s[0] / s[3], s[1] / s[3], s[2] / s[3]], n: s[3] }));
    c.length = 0; for (const g of groups) c.push(g.lab);
  }
  // (Merged when alike; a group of a few stray pixels (a speck, an edge's in-between shade) isn't a surface.)
  groups.sort((a, b) => b.n - a.n);
  const out = [];
  for (const g of groups) { const like = out.find((o) => d2(o.lab, g.lab) < 18 * 18); if (like) { like.lab = like.lab.map((v, i) => (v * like.n + g.lab[i] * g.n) / (like.n + g.n)); like.n += g.n; } else out.push({ ...g }); }
  const total = out.reduce((t, g) => t + g.n, 0);
  return out.filter((g) => g.n >= total * 0.1);
}

/**
 * Where the area meets more than one surface: each part of the fill matched only to its own surface (its light and
 * color evened out from that surface's edge alone, so skin isn't tinted by the shirt beside it nor the shirt by the
 * skin), then the line between them redrawn smooth: each surface's share of every pixel (its pixels, blurred, the
 * line at half) turned into a crisp, anti-aliased edge about a pixel wide, following the line's own course on (so the
 * original shape carries through), each side keeping its own grain. In place on `img`.
 */
function blendSurfaces(orig, img, w, h, mask, box, allow, parts, k3) {
  const d2 = (a, b) => (a[0] - b[0]) ** 2 * 0.6 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  const nearest = (lab) => { let b = 0; for (let k = 1; k < parts.length; k++) if (d2(lab, parts[k].lab) < d2(lab, parts[b].lab)) b = k; return b; };
  const P = 6; const x0 = Math.max(0, box.x0 - P); const y0 = Math.max(0, box.y0 - P); const x1 = Math.min(w, box.x1 + P); const y1 = Math.min(h, box.y1 + P);
  const bw = x1 - x0; const bh = y1 - y0; const lab = new Int8Array(bw * bh).fill(-1);
  const at = (x, y) => (y - y0) * bw + (x - x0);
  // (Each pixel's surface: in the area by what was filled there, around it by what's there.)
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const i = y * w + x; const src = mask[i] ? img : allow[i] ? orig : null; if (!src) continue;
    lab[at(x, y)] = nearest(toLab(src[i * 4], src[i * 4 + 1], src[i * 4 + 2]));
  }
  // 1. Light and color, per surface.
  for (let k = 0; k < parts.length; k++) {
    const mk = new Uint8Array(w * h); const ak = new Uint8Array(w * h);
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = y * w + x; if (lab[at(x, y)] !== k) continue; if (mask[i]) mk[i] = 1; else ak[i] = 1; }
    evenEdges(orig, img, w, h, mk, box, ak, k3);
    // (Its own texture too, but not right at the line between surfaces: that's redrawn next.)
    const keep = new Uint8Array(w * h);
    for (let y = box.y0; y < box.y1; y++) for (let x = box.x0; x < box.x1; x++) {
      if (!mk[y * w + x]) continue;
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const X = x + dx; const Y = y + dy; if (X < x0 || Y < y0 || X >= x1 || Y >= y1) continue; const l = lab[at(X, Y)]; if (l >= 0 && l !== k) { keep[y * w + x] = 1; dy = 4; break; } }
    }
    carryTexture(orig, img, w, h, mk, box, ak, keep);
  }
  // 2. The line between them: each surface's share, blurred (σ 2 px: the pixel steps go, the course stays).
  const blur = (src) => {
    const r = 5; const ker = []; for (let t = -r; t <= r; t++) ker.push(Math.exp(-(t * t) / (2 * 2.0 * 2.0)));
    const tmp = new Float32Array(bw * bh); const out = new Float32Array(bw * bh);
    for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) { let s = 0; let n = 0; for (let t = -r; t <= r; t++) { const ii = i + t; if (ii < 0 || ii >= bw || lab[j * bw + ii] < 0) continue; s += src[j * bw + ii] * ker[t + r]; n += ker[t + r]; } tmp[j * bw + i] = n ? s / n : 0; }
    for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) { let s = 0; let n = 0; for (let t = -r; t <= r; t++) { const jj = j + t; if (jj < 0 || jj >= bh || lab[jj * bw + i] < 0) continue; s += tmp[jj * bw + i] * ker[t + r]; n += ker[t + r]; } out[j * bw + i] = n ? s / n : 0; }
    return out;
  };
  const share = parts.map((_, k) => blur(Float32Array.from(lab, (v) => (v === k ? 1 : 0))));
  // (A share's slope across an edge blurred so is about 0.2 a pixel: ×3.2 makes the step about 1.6 px wide, as a
  // photo's own edges are: soft, not blurry.)
  const weight = (v) => Math.max(0, Math.min(1, (v - 0.5) * 3.2 + 0.5));
  const changes = [];
  for (let y = box.y0; y < box.y1; y++) for (let x = box.x0; x < box.x1; x++) {
    const i = y * w + x; if (!mask[i]) continue; const q = at(x, y); const own = lab[q]; if (own < 0) continue;
    if (share[own][q] > 0.97) continue; // (well inside one surface: as filled)
    const wts = share.map((s) => weight(s[q])); const tot = wts.reduce((a, b) => a + b, 0); if (!tot) continue;
    // Each surface's color here: the mean of its own pixels within 3 px (filled or around).
    const mean = parts.map(() => [0, 0, 0, 0]);
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
      const X = x + dx; const Y = y + dy; if (X < x0 || Y < y0 || X >= x1 || Y >= y1) continue;
      const k = lab[at(X, Y)]; if (k < 0) continue; const j = Y * w + X; const src = mask[j] ? img : orig;
      mean[k][0] += src[j * 4]; mean[k][1] += src[j * 4 + 1]; mean[k][2] += src[j * 4 + 2]; mean[k][3]++;
    }
    if (!mean[own][3]) continue;
    const col = [0, 0, 0]; let wsum = 0;
    for (let k = 0; k < parts.length; k++) { if (!mean[k][3] || !wts[k]) continue; for (let c = 0; c < 3; c++) col[c] += (mean[k][c] / mean[k][3]) * wts[k]; wsum += wts[k]; }
    if (!wsum) continue;
    // (The pixel's own grain, its difference from its surface's mean, kept on top.)
    changes.push([i, [0, 1, 2].map((c) => col[c] / wsum + (img[i * 4 + c] - mean[own][c] / mean[own][3]))]);
  }
  for (const [i, v] of changes) for (let c = 0; c < 3; c++) img[i * 4 + c] = Math.max(0, Math.min(255, v[c]));
}

/**
 * The area's outline where it meets something that isn't the surface it's filled from (skin, when a shape is
 * recoloured from a swatch picked with Fill From, or the edge of a shirt a strap ran into): kept exactly as it was.
 * Each pixel along it is part of what was removed (R) and part of what's beside it (N); how much of each is read off
 * its place between the two, and the new color (F, the fill nearby) takes R's share, so the outline stays the
 * original shape, just as soft as it was, with nothing of the old color left in a rim. Pixels just outside the area
 * (its soft edge, left out of it) are changed too: `touched` marks them. In place on `img`.
 */
function keepOutline(orig, img, w, h, mask, box, allow, touched) {
  const R = 4; const x0 = Math.max(0, box.x0 - 3); const y0 = Math.max(0, box.y0 - 3); const x1 = Math.min(w, box.x1 + 3); const y1 = Math.min(h, box.y1 + 3);
  const other = (i) => !mask[i] && !allow[i];
  const near = (x, y, r, test) => { for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const X = x + dx; const Y = y + dy; if (X >= 0 && Y >= 0 && X < w && Y < h && test(Y * w + X)) return true; } return false; };
  const changes = [];
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const i = y * w + x; const inside = mask[i];
    // (Along the outline where it meets something else: in the area beside it, or that thing's pixels beside the area.)
    if (inside ? !near(x, y, 2, other) : !(other(i) && near(x, y, 2, (j) => mask[j]))) continue;
    // What was removed, what's beside it, and the new color, each from pixels nearby clear of the outline.
    const rIdx = []; const nIdx = []; const fIdx = [];
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      const X = x + dx; const Y = y + dy; if (X < 1 || Y < 1 || X >= w - 1 || Y >= h - 1) continue; const j = Y * w + X;
      if (mask[j] && !near(X, Y, 2, other)) { rIdx.push(j * 4); fIdx.push(j * 4); } else if (other(j) && !near(X, Y, 2, (k) => mask[k])) nIdx.push(j * 4);
    }
    if (rIdx.length < 3 || nIdx.length < 3) continue;
    const Rc = robustMean(orig, rIdx); const Nc = robustMean(orig, nIdx); const Fc = robustMean(img, fIdx);
    const rn = [0, 1, 2].map((c) => Rc[c] - Nc[c]); const len = rn[0] ** 2 + rn[1] ** 2 + rn[2] ** 2;
    if (len < 20 * 20) continue; // (the removed color and what's beside it alike: no outline to keep)
    const p = [orig[i * 4], orig[i * 4 + 1], orig[i * 4 + 2]];
    const a = Math.max(0, Math.min(1, ((p[0] - Nc[0]) * rn[0] + (p[1] - Nc[1]) * rn[1] + (p[2] - Nc[2]) * rn[2]) / len));
    // (Only a pixel that really is a mix of those two: one whose color is off that line (part removed color, part the
    // surface, say, where a strap's soft edge meets a shirt) is left to the fill.)
    const off = Math.hypot(...[0, 1, 2].map((c) => p[c] - (Nc[c] + a * rn[c])));
    if (off > 16 + 0.08 * Math.sqrt(len)) continue;
    // (Beside the area, only a pixel that clearly holds some of the removed color is part of its soft edge: grain on a
    // hard edge reads as a few percent, and the thing beside it must keep its own shape exactly.)
    if (!inside && a < 0.12) continue;
    // The pixel's own grain: what's left of it after its mix of the two.
    const v = [0, 1, 2].map((c) => Nc[c] + a * (Fc[c] - Nc[c]) + (p[c] - (Nc[c] + a * rn[c])) * (1 - a * 0.5));
    changes.push([i, v]);
  }
  for (const [i, v] of changes) { for (let c = 0; c < 3; c++) img[i * 4 + c] = Math.max(0, Math.min(255, v[c])); if (!mask[i]) touched[i] = 1; }
}

/**
 * Reverse Fill: the matched area (`mask`, `box`) removed and filled from what's left of the traced
 * `region` around it (the surface the label was on: the can, not what's behind the can), coarse to
 * fine, its light and color evened out with that surface. When too little of the surface is left to
 * copy from, from the picture around it as Clean Up does. Returns patch pixels, or null.
 */
export function reverseFill(rgba, w, h, mask, box, region, { from = null } = {}) {
  if (!box) return null;
  const g = grow(mask, w, h, box, 1);
  // The surface: what's left in the trace; when that's too thin to copy from (a loop drawn tight),
  // looked for a little farther out, still only the patches that border the area most.
  let rbox = null;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (region[y * w + x]) { if (!rbox) rbox = { x0: x, y0: y, x1: x + 1, y1: y + 1 }; else { rbox.x0 = Math.min(rbox.x0, x); rbox.x1 = Math.max(rbox.x1, x + 1); rbox.y1 = y + 1; } }
  if (!rbox) return null;
  let allow = null; let wide = false;
  for (const pad of [0, 6, 12, 24]) {
    const reg = pad ? grow(region, w, h, rbox, pad).mask : region;
    allow = surfaceOf(rgba, w, h, reg, g.mask, from);
    if (roomIn(allow, w, h, g.box, pad + 16)) { wide = pad > 0; break; }
    allow = null;
  }
  if (!allow) { const p = cleanUp(rgba, w, h, mask, box); return p && { ...p, wide: true }; }
  // The rim taken around the area stops where it reaches something else in the trace (the wall beside
  // the can): a rim pixel that looks like that stays as it is.
  for (let y = g.box.y0; y < g.box.y1; y++) for (let x = g.box.x0; x < g.box.x1; x++) {
    const i = y * w + x; if (!g.mask[i] || (mask[i] && !rimOf(mask, w, h, x, y))) continue;
    const c = toLab(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]);
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const X = x + dx; const Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
      const j = Y * w + X; if (!region[j] || g.mask[j] || allow[j]) continue;
      const o = toLab(rgba[j * 4], rgba[j * 4 + 1], rgba[j * 4 + 2]);
      if (Math.sqrt((c[0] - o[0]) ** 2 * 0.6 + (c[1] - o[1]) ** 2 + (c[2] - o[2]) ** 2) < 20) { g.mask[i] = 0; dy = 3; break; }
    }
  }
  const size = Math.max(g.box.x1 - g.box.x0, g.box.y1 - g.box.y0);
  const R = Math.max(4, Math.ceil(size / 2));
  // A surface with a pattern that repeats (tiles, bricks, stripes, a weave): filled by copying it from a
  // repeat away, so its lines run on through; otherwise rebuilt coarse to fine.
  // (Over the whole surface traced, every color of the pattern, not only the patches like the one it borders.)
  // A repeat needs room to be seen (a few of it), so it's looked for a little past the trace too (up to
  // 40 px): only a surface that keeps repeating there counts.
  const wide2 = grow(region, w, h, rbox, 40);
  const surf = wide2.mask; for (let i = 0; i < w * h; i++) if (g.mask[i]) surf[i] = 0;
  const rep = findRepeat(rgba, w, h, surf, g.mask, g.box);
  const copied = rep && repeatFill(rgba, w, h, g.mask, g.box, surf, rep);
  const done = copied
    ?? complete(rgba, w, h, (x, y) => g.mask[y * w + x] === 1, g.box.x0, g.box.y0, g.box.x1, g.box.y1, R, null, { maxLevels: 6, minHole: 3, minSize: 24, forbid: (x, y) => !allow[y * w + x] });
  // Its light and color evened out with the surface all around it, each edge pixel matched to a robust
  // mean of the surface within k3 px (wider for a bigger area: past its own tinted fringe, and not thrown
  // by a speck), spread smoothly across the fill; then the surface's grain.
  // (A pattern copied already has its light matched to where it's copied from, and its own grain.)
  // Meeting more than one surface (where skin meets a shirt): each part matched to its own, and the line between them
  // redrawn smooth and anti-aliased along its own course.
  if (!copied) {
    const k3 = Math.max(3, Math.min(8, Math.round(size / 40)));
    const parts = surfacesAround(rgba, w, h, g.mask, g.box, allow);
    if (parts.length > 1) blendSurfaces(rgba, done, w, h, g.mask, g.box, allow, parts, k3);
    else { evenEdges(rgba, done, w, h, g.mask, g.box, allow, k3); carryTexture(rgba, done, w, h, g.mask, g.box, allow); }
    matchGrain(done, w, h, g.mask, g.box, allow);
  }
  // Its outline where it meets anything that isn't its surface: kept, soft as it was, in the new color.
  const touched = new Uint8Array(w * h);
  keepOutline(rgba, done, w, h, g.mask, g.box, allow, touched);
  const p = patchOf(done, g.mask, w, h, g.box, touched);
  if (copied) p.pattern = true;
  return wide ? { ...p, wider: true } : p;
}

/**
 * Whether the surface around a hole (`allow`, near `box`; not `hole`) repeats: the shift along x and
 * along y (and, for rows that are offset like bricks, the x offset of the next row) at which it matches
 * itself best (normalized correlation of its lightness). A direction it doesn't change along (stripes
 * across it) counts as a shift of 1. { v1: [dx, 0], v2: [ox, dy], score } or null when it doesn't repeat.
 */
export function findRepeat(rgba, w, h, allow, hole, box, maxP = 64) {
  const pad = Math.min(maxP * 2, Math.max(24, Math.round(Math.max(box.x1 - box.x0, box.y1 - box.y0))));
  const x0 = Math.max(0, box.x0 - pad); const y0 = Math.max(0, box.y0 - pad); const x1 = Math.min(w, box.x1 + pad); const y1 = Math.min(h, box.y1 + pad);
  const ok = (x, y) => x >= x0 && y >= y0 && x < x1 && y < y1 && allow[y * w + x] && !hole[y * w + x];
  const L = (x, y) => { const i = (y * w + x) * 4; return 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2]; };
  // Sample points (every other pixel) on the surface.
  const pts = [];
  // (Staggered, so a shift by an odd number of pixels doesn't land on the same grid as the one before.)
  for (let y = y0; y < y1; y += 2) for (let x = x0 + ((y >> 1) & 1); x < x1; x += 2) if (ok(x, y)) pts.push(x, y);
  if (pts.length < 400) return null;
  const ncc = (dx, dy) => {
    let n = 0; let sa = 0; let sb = 0; let saa = 0; let sbb = 0; let sab = 0;
    for (let k = 0; k < pts.length; k += 2) {
      const x = pts[k]; const y = pts[k + 1]; if (!ok(x + dx, y + dy)) continue;
      const a = L(x, y); const b = L(x + dx, y + dy);
      n++; sa += a; sb += b; saa += a * a; sbb += b * b; sab += a * b;
    }
    if (n < 150) return -1;
    const va = saa - (sa * sa) / n; const vb = sbb - (sb * sb) / n;
    if (va < n * 9 || vb < n * 9) return 1; // flat: no pattern to speak of
    return (sab - (sa * sb) / n) / Math.sqrt(va * vb);
  };
  // A flat surface has nothing to repeat: leave it to the usual fill.
  if (ncc(1, 0) === 1 && ncc(0, 1) === 1) return null;
  const period = (axis) => {
    const at = (d) => (axis ? ncc(0, d) : ncc(d, 0));
    const c = []; for (let d = 1; d <= maxP; d++) c.push(at(d));
    if (Math.min(...c.slice(0, Math.min(c.length, 24))) > 0.8) return { p: 1, score: 1 }; // doesn't change along it
    // The best match past the first few pixels (which match anything smooth); the shortest that's nearly as good.
    let best = -1; for (let d = 3; d <= maxP; d++) if (c[d - 1] > best && c[d - 1] > c[d - 2] && (d === maxP || c[d - 1] >= c[d])) best = c[d - 1];
    if (best < 0.6) return null;
    // (A real repeat dips well below it in between: a smooth gradient or grain matches itself at every shift.)
    for (let d = 3; d <= maxP; d++) if (c[d - 1] >= best * 0.92 && c[d - 1] > c[d - 2] && (d === maxP || c[d - 1] >= c[d])) return Math.min(...c.slice(0, d - 1)) < c[d - 1] - 0.35 ? { p: d, score: c[d - 1] } : null;
    return null;
  };
  const px = period(0); const py = period(1);
  if (!px || !py || (px.p === 1 && py.p === 1)) return null;
  // Rows offset from each other (bricks): the shift into the next row that matches best.
  // (Then the row repeat may be a fraction of what was found straight down: half of it, offset across.)
  let ox = 0; let dy = py.p;
  if (px.p > 1 && py.p > 1) {
    for (const k of [3, 2]) {
      if (py.p % k || py.p / k < 3) continue;
      let b = -1; let bo = 0; for (let o = 1; o < px.p; o++) { const c = ncc(o, py.p / k); if (c > b) { b = c; bo = o; } }
      if (b >= py.score * 0.92) { dy = py.p / k; ox = bo; break; }
    }
  }
  return { v1: [px.p, 0], v2: [ox, dy], score: Math.min(px.score, py.score) };
}

/**
 * The hole filled by copying the surface a whole number of repeats away (`rep`, from findRepeat): each
 * pixel from the nearest place on the surface that lines up with it, then its light and color evened out
 * with what's around it. The picture with the fill in it, or null when much of it couldn't be reached.
 */
export function repeatFill(rgba, w, h, hole, box, allow, rep) {
  const ext = Math.max(box.x1 - box.x0, box.y1 - box.y0) + 4;
  const ki = Math.min(400, Math.ceil(ext / rep.v1[0]) + 2); const kj = Math.min(400, Math.ceil(ext / rep.v2[1]) + 2);
  const vecs = [];
  for (let j = -kj; j <= kj; j++) for (let i = -ki; i <= ki; i++) {
    if (!i && !j) continue;
    const dx = i * rep.v1[0] + j * rep.v2[0]; const dy = j * rep.v2[1];
    if (Math.abs(dx) > ext + rep.v1[0] || Math.abs(dy) > ext + rep.v2[1]) continue;
    vecs.push([dx, dy, dx * dx + dy * dy]);
  }
  vecs.sort((a, b) => a[2] - b[2]);
  // Each pixel of the hole, and of a ring 3 px around it, from the nearest place a whole number of repeats
  // away that's on the surface (the ring's own copy: how the light differs between a place and its repeat).
  const R = 3;
  const bx = { x0: Math.max(0, box.x0 - R), y0: Math.max(0, box.y0 - R), x1: Math.min(w, box.x1 + R), y1: Math.min(h, box.y1 + R) };
  const bw = bx.x1 - bx.x0; const bh = bx.y1 - bx.y0;
  const near = distanceFrom(hole, w, bx);
  const copy = new Float32Array(bw * bh * 3); const has = new Uint8Array(bw * bh);
  let n = 0; let miss = 0;
  for (let y = bx.y0; y < bx.y1; y++) for (let x = bx.x0; x < bx.x1; x++) {
    const k = (y - bx.y0) * bw + x - bx.x0; const i = y * w + x;
    const inHole = hole[i] === 1;
    if (!inHole && (near[k] > R || !allow[i])) continue;
    if (inHole) n++;
    for (const [dx, dy] of vecs) {
      const X = x + dx; const Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
      const j = Y * w + X; if (hole[j] || !allow[j]) continue;
      copy[k * 3] = rgba[j * 4]; copy[k * 3 + 1] = rgba[j * 4 + 1]; copy[k * 3 + 2] = rgba[j * 4 + 2]; has[k] = 1; break;
    }
    if (inHole && !has[k]) miss++;
  }
  if (!n || miss > n * 0.05) return null;
  // The light: on the ring, the photo less its copy (averaged over its ring neighbours: grain isn't light),
  // spread smoothly over the hole.
  const diff = new Float32Array(bw * bh * 3); const free = new Uint8Array(bw * bh).fill(1);
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
    const k = y * bw + x; const i = (bx.y0 + y) * w + bx.x0 + x;
    if (hole[i] || !has[k]) continue;
    const m = [0, 0, 0]; let c = 0;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const X = x + dx; const Y = y + dy; if (X < 0 || Y < 0 || X >= bw || Y >= bh) continue;
      const t = Y * bw + X; const ti = (bx.y0 + Y) * w + bx.x0 + X; if (hole[ti] || !has[t]) continue;
      for (let ch = 0; ch < 3; ch++) m[ch] += rgba[ti * 4 + ch] - copy[t * 3 + ch]; c++;
    }
    for (let ch = 0; ch < 3; ch++) diff[k * 3 + ch] = m[ch] / c;
    free[k] = 0;
  }
  membrane(diff, free, bw, bh);
  const out = Uint8ClampedArray.from(rgba);
  for (let y = box.y0; y < box.y1; y++) for (let x = box.x0; x < box.x1; x++) {
    const i = y * w + x; if (!hole[i]) continue;
    const k = (y - bx.y0) * bw + x - bx.x0; if (!has[k]) continue;
    for (let ch = 0; ch < 3; ch++) out[i * 4 + ch] = copy[k * 3 + ch] + diff[k * 3 + ch];
  }
  return out;
}
