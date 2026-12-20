// @ts-check
// 🩹 Blemish: a spot tapped, or an area dragged across, taken out (text, a logo, a design, a mark) and filled with
// what's around it, so it looks as if it was never there. All on the phone, worked out from the photo alone:
//
// 1. The spot (`spotMask`): what in the stroke stands out from the photo around it. The colors just outside the
//    stroke are grouped (k-means in Lab); a pixel in the stroke far from all of them is part of the spot. Joined
//    to the stroke, it's followed past the stroke's edge a little (a letter the stroke only clipped is taken
//    whole), then grown by its soft rim (anti-aliasing, a shadow, a glow). When nothing stands out (a stain of
//    nearly the same color) or nearly everything does, the stroke itself is the spot.
// 2. The fill (`blemishFill`): rebuilt from patches of the photo around it, coarse to fine (an image pyramid):
//    each 7×7 patch over the hole is matched to the most alike whole patch of the surroundings (PatchMatch:
//    random guesses, spread to neighbours, searched nearer and nearer), compared by color and by the slope of
//    the light (so edges and lines carry on through), and each pixel is then the vote of all the patches over
//    it, weighted by how well each matched (Wexler et al.'s completion), a few rounds a level. At the last
//    level the votes are sharpened so the texture stays crisp instead of averaged.
// 3. The seam (`seamless`): the synthesized texture is put in by its gradients, not its values: what the
//    patches made of the ring just outside is compared with the photo there, and that difference is spread
//    smoothly over the hole (a Laplace solve: Poisson / seamless cloning), so the light and color meet the
//    photo exactly at the edge while the texture inside stays as built.
// 4. The grain: where the fill came out smoother than the photo around it (votes average a little), the fine
//    detail of the very pixels it was copied from is added back, scaled to the photo's own grain. No blur
//    anywhere.

import { rgbToLab } from '../../lib/color-match.js';
import { membrane } from './cleanup.js';

const P = 3; // patches 7×7

/** A small seeded random number generator (xorshift): the same fill each time for the same photo and stroke. */
function rng(seed = 0x9e3779b9) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

/** Grows `mask` (w×h, within `box`) by `n` pixels (a square), returning the new mask and its box. */
function dilate(mask, w, h, box, n) {
  const b = { x0: Math.max(0, box.x0 - n), y0: Math.max(0, box.y0 - n), x1: Math.min(w, box.x1 + n), y1: Math.min(h, box.y1 + n) };
  if (n <= 0) return { mask: Uint8Array.from(mask), box: b };
  const tmp = new Uint8Array(w * h); const out = new Uint8Array(w * h);
  // Rows then columns (a square), each with a running count.
  for (let y = box.y0; y < box.y1; y++) {
    let run = 0;
    for (let x = b.x0 - n; x < b.x1 + n; x++) {
      const add = x + n; const sub = x - n - 1;
      if (add >= 0 && add < w && mask[y * w + add]) run++;
      if (sub >= 0 && sub < w && mask[y * w + sub]) run--;
      if (x >= b.x0 && x < b.x1 && run > 0) tmp[y * w + x] = 1;
    }
  }
  for (let x = b.x0; x < b.x1; x++) {
    let run = 0;
    for (let y = b.y0 - n; y < b.y1 + n; y++) {
      const add = y + n; const sub = y - n - 1;
      if (add >= 0 && add < h && tmp[add * w + x]) run++;
      if (sub >= 0 && sub < h && tmp[sub * w + x]) run--;
      if (y >= b.y0 && y < b.y1 && run > 0) out[y * w + x] = 1;
    }
  }
  return { mask: out, box: b };
}

function boxOf(mask, w, box) {
  let x0 = Infinity; let y0 = Infinity; let x1 = -1; let y1 = -1; let n = 0;
  for (let y = box.y0; y < box.y1; y++) for (let x = box.x0; x < box.x1; x++) if (mask[y * w + x]) { n++; if (x < x0) x0 = x; if (x >= x1) x1 = x + 1; if (y < y0) y0 = y; if (y >= y1) y1 = y + 1; }
  return n ? { x0, y0, x1, y1, n } : null;
}

/** k-means (k groups, farthest-point start) of Lab colors `pts` (flat, 3 a color): the centers. */
export function kmeansLab(pts, k, iters = 8) {
  const n = pts.length / 3; if (!n) return [];
  k = Math.min(k, n);
  const c = [[pts[0], pts[1], pts[2]]];
  const dmin = new Float32Array(n).fill(Infinity);
  while (c.length < k) {
    const last = c[c.length - 1]; let far = 0; let fd = -1;
    for (let i = 0; i < n; i++) { const d = (pts[i * 3] - last[0]) ** 2 + (pts[i * 3 + 1] - last[1]) ** 2 + (pts[i * 3 + 2] - last[2]) ** 2; if (d < dmin[i]) dmin[i] = d; if (dmin[i] > fd) { fd = dmin[i]; far = i; } }
    if (fd <= 1) break;
    c.push([pts[far * 3], pts[far * 3 + 1], pts[far * 3 + 2]]);
  }
  const sum = c.map(() => [0, 0, 0, 0]);
  for (let it = 0; it < iters; it++) {
    for (const s of sum) s.fill(0);
    for (let i = 0; i < n; i++) {
      let bj = 0; let bd = Infinity;
      for (let j = 0; j < c.length; j++) { const d = (pts[i * 3] - c[j][0]) ** 2 + (pts[i * 3 + 1] - c[j][1]) ** 2 + (pts[i * 3 + 2] - c[j][2]) ** 2; if (d < bd) { bd = d; bj = j; } }
      const s = sum[bj]; s[0] += pts[i * 3]; s[1] += pts[i * 3 + 1]; s[2] += pts[i * 3 + 2]; s[3]++;
    }
    for (let j = 0; j < c.length; j++) if (sum[j][3]) c[j] = [sum[j][0] / sum[j][3], sum[j][1] / sum[j][3], sum[j][2] / sum[j][3]];
  }
  return c;
}

/**
 * The spot in a stroke (`stroke`, a w×h mask within `box`, `r` its brush radius in photo pixels): what the photo
 * around it can't reach. Starting from all around the stroke (a little way out), the surface is followed in, a
 * pixel at a time, wherever the color changes only a little from one pixel to the next (shading, folds, grain:
 * steps no bigger than the surface's own, measured around the stroke). Text, a logo, a sticker or a mark has a
 * sharp edge, so what's behind its edge is never reached: that's the spot, with the part of it just past the stroke
 * (a letter the stroke only clipped), grown by its soft rim. A white T-shirt crossing the stroke is reached from
 * where it comes in, white letters on it aren't. When almost nothing or almost everything is left unreached (a
 * soft stain, or the stroke all one thing), the stroke itself is the spot.
 * { mask, box, snapped } (snapped: found this way), or null for an empty stroke.
 */
export function spotMask(rgba, w, h, stroke, box, { r = 12, snap = true } = {}) {
  const sb = boxOf(stroke, w, box); if (!sb) return null;
  const rim = Math.max(2, Math.round(r * 0.15));
  const whole = (why = '') => { const g = dilate(stroke, w, h, sb, 1); const b = boxOf(g.mask, w, g.box); return b && { mask: g.mask, box: b, snapped: false, why }; };
  if (!snap) return whole();
  const reach = Math.max(6, Math.round(r * 0.8));
  const past = Math.max(3, Math.round(r * 0.35)); // (how far past the stroke a letter it clipped is followed)
  const zone = dilate(stroke, w, h, sb, reach); const zb = zone.box;
  const zw = zb.x1 - zb.x0; const zh = zb.y1 - zb.y0;
  // Lab colors over the zone (and a pixel past it), once.
  const lab = new Float32Array(zw * zh * 3);
  for (let y = 0; y < zh; y++) for (let x = 0; x < zw; x++) { const i = (zb.y0 + y) * w + zb.x0 + x; const L = rgbToLab(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]); lab.set(L, (y * zw + x) * 3); }
  const step = (a, b) => Math.sqrt((lab[a * 3] - lab[b * 3]) ** 2 + (lab[a * 3 + 1] - lab[b * 3 + 1]) ** 2 + (lab[a * 3 + 2] - lab[b * 3 + 2]) ** 2);
  const inZ = (k) => zone.mask[(zb.y0 + ((k / zw) | 0)) * w + zb.x0 + (k % zw)] === 1;
  const inS = (k) => stroke[(zb.y0 + ((k / zw) | 0)) * w + zb.x0 + (k % zw)] === 1;
  // The surface's own steps, around the stroke (outside it): how big a step can still be the surface.
  const steps = [];
  for (let y = 0; y < zh; y++) for (let x = 0; x < zw - 1; x++) { const k = y * zw + x; if (inZ(k) && !inS(k) && inZ(k + 1) && !inS(k + 1)) steps.push(step(k, k + 1)); }
  for (let y = 0; y < zh - 1; y++) for (let x = 0; x < zw; x++) { const k = y * zw + x; if (inZ(k) && !inS(k) && inZ(k + zw) && !inS(k + zw)) steps.push(step(k, k + zw)); }
  if (steps.length < 20) return whole('little to compare');
  steps.sort((p, q) => p - q);
  const tau = Math.max(6, Math.min(22, steps[Math.floor(steps.length * 0.9)] * 1.3));
  // Followed in from all around, past where a letter the stroke clipped would be followed (so its rest, just past
  // the stroke, isn't where the surface starts from).
  const mid = dilate(stroke, w, h, sb, past + 1);
  const seen = new Uint8Array(zw * zh); const q = [];
  for (let k = 0; k < zw * zh; k++) {
    if (!inZ(k)) continue; const i = (zb.y0 + ((k / zw) | 0)) * w + zb.x0 + (k % zw);
    if (!mid.mask[i]) { seen[k] = 1; q.push(k); }
  }
  for (let n = 0; n < q.length; n++) {
    const k = q[n]; const x = k % zw; const y = (k / zw) | 0;
    for (const j of [x > 0 ? k - 1 : -1, x < zw - 1 ? k + 1 : -1, y > 0 ? k - zw : -1, y < zh - 1 ? k + zw : -1]) {
      if (j < 0 || seen[j] || !inZ(j)) continue;
      if (step(k, j) <= tau) { seen[j] = 1; q.push(j); }
    }
  }
  // Not reached, in the stroke: each patch of it kept if a good part of it is unlike the surface right around it
  // (text and marks are; a pocket of shirt boxed in by folds isn't, it's the same cloth).
  const out = new Uint8Array(w * h); const grow = []; let inStroke = 0; let strokeN = 0;
  const comp = new Int32Array(zw * zh).fill(-1);
  for (let k0 = 0; k0 < zw * zh; k0++) {
    if (!inS(k0)) continue; strokeN++;
    if (seen[k0] || comp[k0] >= 0) continue;
    const members = [k0]; comp[k0] = k0; let x0 = zw; let y0 = zh; let x1 = 0; let y1 = 0;
    for (let n = 0; n < members.length; n++) {
      const k = members[n]; const x = k % zw; const y = (k / zw) | 0; if (x < x0) x0 = x; if (y < y0) y0 = y; if (x >= x1) x1 = x + 1; if (y >= y1) y1 = y + 1;
      for (const j of [x > 0 ? k - 1 : -1, x < zw - 1 ? k + 1 : -1, y > 0 ? k - zw : -1, y < zh - 1 ? k + zw : -1]) if (j >= 0 && inS(j) && !seen[j] && comp[j] < 0) { comp[j] = k0; members.push(j); }
    }
    // The surface around it: the reached pixels near it, their colors grouped.
    const pad = 8; const around = [];
    for (let y = Math.max(0, y0 - pad); y < Math.min(zh, y1 + pad); y++) for (let x = Math.max(0, x0 - pad); x < Math.min(zw, x1 + pad); x++) { const k = y * zw + x; if (seen[k] && inZ(k)) around.push(lab[k * 3], lab[k * 3 + 1], lab[k * 3 + 2]); }
    let keep = true;
    if (around.length >= 30) {
      const cs = kmeansLab(around.length > 6000 ? around.slice(0, 6000) : around, 4);
      let far = 0; const lim = (2 * tau) ** 2;
      for (const k of members) { let d = Infinity; for (const c of cs) d = Math.min(d, (lab[k * 3] - c[0]) ** 2 + (lab[k * 3 + 1] - c[1]) ** 2 + (lab[k * 3 + 2] - c[2]) ** 2); if (d > lim) far++; }
      keep = far >= members.length * 0.25;
    }
    if (!keep) continue;
    for (const k of members) { const i = (zb.y0 + ((k / zw) | 0)) * w + zb.x0 + (k % zw); out[i] = 1; grow.push(k); inStroke++; }
  }
  const share = inStroke / Math.max(1, strokeN);
  if (share < 0.02 || share > 0.9) return whole(`share ${share.toFixed(2)}`);
  // Past the stroke: only what's the spot's own colors (the rest of a clipped letter), not whatever else is there.
  const spotCols = []; for (let n = 0; n < grow.length; n += Math.max(1, Math.floor(grow.length / 2000))) spotCols.push(lab[grow[n] * 3], lab[grow[n] * 3 + 1], lab[grow[n] * 3 + 2]);
  const cents = kmeansLab(spotCols, 4);
  const near = dilate(stroke, w, h, sb, past); // (a little way past the stroke only)
  const likeSpot = (j) => cents.some((c) => (lab[j * 3] - c[0]) ** 2 + (lab[j * 3 + 1] - c[1]) ** 2 + (lab[j * 3 + 2] - c[2]) ** 2 < 15 * 15);
  for (let n = 0; n < grow.length; n++) {
    const k = grow[n]; const x = k % zw; const y = (k / zw) | 0;
    for (const j of [x > 0 ? k - 1 : -1, x < zw - 1 ? k + 1 : -1, y > 0 ? k - zw : -1, y < zh - 1 ? k + zw : -1]) {
      if (j < 0 || seen[j] || !inZ(j) || inS(j)) continue;
      const i = (zb.y0 + ((j / zw) | 0)) * w + zb.x0 + (j % zw); if (out[i] || !near.mask[i] || !likeSpot(j)) continue;
      out[i] = 1; grow.push(j);
    }
  }
  // Its soft rim (anti-aliasing, a shadow, a glow), kept within reach of the stroke.
  const g = dilate(out, w, h, zb, rim);
  const keep = dilate(stroke, w, h, sb, reach + rim);
  for (let i = g.box.y0 * w; i < g.box.y1 * w; i++) if (g.mask[i] && !keep.mask[i]) g.mask[i] = 0;
  const b = boxOf(g.mask, w, g.box);
  return b ? { mask: g.mask, box: b, snapped: true } : whole();
}

/** Whether a level has at least one whole patch with nothing missing in it (something to copy). */
function hasSource({ hole, w, h }) {
  for (let y = P; y < h - P; y++) for (let x = P; x < w - P; x++) {
    let ok = true;
    for (let dy = -P; dy <= P && ok; dy++) for (let dx = -P; dx <= P; dx++) if (hole[(y + dy) * w + x + dx]) { ok = false; break; }
    if (ok) return true;
  }
  return false;
}

/** One level of the pyramid: the colors (3 floats a pixel), what's missing, its size. */
function downLevel(img, hole, w, h) {
  const W = Math.max(1, w >> 1); const H = Math.max(1, h >> 1);
  const o = new Float32Array(W * H * 3); const oh = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let n = 0; let r = 0; let g = 0; let b = 0; let anyHole = 0;
    for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
      const X = Math.min(w - 1, x * 2 + dx); const Y = Math.min(h - 1, y * 2 + dy); const i = Y * w + X;
      if (hole[i]) { anyHole = 1; continue; }
      r += img[i * 3]; g += img[i * 3 + 1]; b += img[i * 3 + 2]; n++;
    }
    const k = y * W + x;
    if (anyHole) oh[k] = 1;
    if (n) { o[k * 3] = r / n; o[k * 3 + 1] = g / n; o[k * 3 + 2] = b / n; }
  }
  return { img: o, hole: oh, w: W, h: H };
}

/** The light's slope across and down (of the luminance), a pixel each: what the patches compare too. */
function slopes(img, w, h, gx, gy) {
  const Y = (i) => 0.299 * img[i * 3] + 0.587 * img[i * 3 + 1] + 0.114 * img[i * 3 + 2];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    gx[i] = (Y(y * w + Math.min(w - 1, x + 1)) - Y(y * w + Math.max(0, x - 1))) * 0.5;
    gy[i] = (Y(Math.min(h - 1, y + 1) * w + x) - Y(Math.max(0, y - 1) * w + x)) * 0.5;
  }
}

/**
 * The hole of one level filled by patches (see the top). `L`: { img, hole, w, h }; `nnf`: a guess carried up from
 * the level below (or null); `iters` rounds; `sharp` the last level's sharper votes. Fills `L.img` in place and
 * returns { nnf, targets, synth } (synth: what the patches make of every pixel they cover, the ring too).
 */
function fillLevel(L, nnf, iters, sharp, rand, near = 16, lambda = 1.2) {
  const { w, h, img, hole } = L;
  const N = w * h;
  // Whole patches with nothing missing in them: what can be copied (an integral image of the hole).
  const ii = new Int32Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { row += hole[y * w + x]; ii[(y + 1) * (w + 1) + x + 1] = ii[y * (w + 1) + x + 1] + row; } }
  const holesIn = (x0, y0, x1, y1) => ii[y1 * (w + 1) + x1] - ii[y0 * (w + 1) + x1] - ii[y1 * (w + 1) + x0] + ii[y0 * (w + 1) + x0];
  const valid = new Uint8Array(N); const sources = [];
  for (let y = P; y < h - P; y++) for (let x = P; x < w - P; x++) if (!holesIn(x - P, y - P, x + P + 1, y + P + 1)) { valid[y * w + x] = 1; sources.push(y * w + x); }
  if (!sources.length) return null;
  // The patches to fill: every one over a missing pixel.
  const targets = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const x0 = Math.max(0, x - P); const y0 = Math.max(0, y - P); const x1 = Math.min(w, x + P + 1); const y1 = Math.min(h, y + P + 1);
    if (holesIn(x0, y0, x1, y1)) targets.push(y * w + x);
  }
  const map = nnf ?? new Int32Array(N).fill(-1);
  const d = new Float32Array(N).fill(Infinity);
  const gx = new Float32Array(N); const gy = new Float32Array(N);
  const cl = (v, hi) => (v < 0 ? 0 : v > hi ? hi : v);
  const lam2 = lambda * lambda;
  // (Nearer is likelier: a patch from right by the hole costs nothing extra, one `near` away as much as every
  // pixel of it off by ~15 levels, and more the farther. What's behind a spot is most often what's beside it.)
  const kNear = (49 * 3 * 225) / (near * near);
  const dist = (t, s, best) => {
    const tx = t % w; const ty = (t / w) | 0; const sx = s % w; const sy = (s / w) | 0;
    let sum = kNear * ((sx - tx) ** 2 + (sy - ty) ** 2);
    if (sum >= best) return sum;
    for (let dy = -P; dy <= P; dy++) {
      const ry = cl(ty + dy, h - 1) * w; const sr = (sy + dy) * w;
      for (let dx = -P; dx <= P; dx++) {
        const a = ry + cl(tx + dx, w - 1); const b = sr + sx + dx;
        const r = img[a * 3] - img[b * 3]; const g = img[a * 3 + 1] - img[b * 3 + 1]; const bl = img[a * 3 + 2] - img[b * 3 + 2];
        const u = gx[a] - gx[b]; const v = gy[a] - gy[b];
        sum += r * r + g * g + bl * bl + lam2 * (u * u + v * v);
      }
      if (sum >= best) return sum;
    }
    return sum;
  };
  // (A guess that isn't a whole patch any more: the nearest that is, else any.)
  for (const t of targets) { const s = map[t]; if (s < 0 || !valid[s]) map[t] = sources[(rand() * sources.length) | 0]; }
  const isT = new Uint8Array(N); for (const t of targets) isT[t] = 1;
  const synth = new Float32Array(N * 3); const wsum = new Float32Array(N);
  const vote = (sharpen) => {
    // How alike each patch's match is: weights from a spread taken from the matches themselves.
    const ds = targets.map((t) => d[t]).filter(Number.isFinite).sort((a, b) => a - b);
    const s2 = Math.max(1, ds[Math.floor(ds.length * (sharpen ? 0.45 : 0.75))] ?? 1);
    synth.fill(0); wsum.fill(0);
    for (const t of targets) {
      const s = map[t]; const wt = Math.exp(-d[t] / (2 * s2)) + 1e-6;
      const tx = t % w; const ty = (t / w) | 0; const sx = s % w; const sy = (s / w) | 0;
      for (let dy = -P; dy <= P; dy++) {
        const py = ty + dy; if (py < 0 || py >= h) continue;
        for (let dx = -P; dx <= P; dx++) {
          const px = tx + dx; if (px < 0 || px >= w) continue;
          const p = py * w + px; const q = (sy + dy) * w + sx + dx;
          synth[p * 3] += wt * img[q * 3]; synth[p * 3 + 1] += wt * img[q * 3 + 1]; synth[p * 3 + 2] += wt * img[q * 3 + 2]; wsum[p] += wt;
        }
      }
    }
    for (let p = 0; p < N; p++) {
      if (!wsum[p]) continue;
      synth[p * 3] /= wsum[p]; synth[p * 3 + 1] /= wsum[p]; synth[p * 3 + 2] /= wsum[p];
      if (hole[p]) { img[p * 3] = synth[p * 3]; img[p * 3 + 1] = synth[p * 3 + 1]; img[p * 3 + 2] = synth[p * 3 + 2]; }
    }
  };
  // A guess carried up from below: the hole drawn from it first.
  if (nnf) { slopes(img, w, h, gx, gy); for (const t of targets) d[t] = dist(t, map[t], Infinity); vote(false); }
  const maxR = Math.max(w, h);
  for (let it = 0; it < iters; it++) {
    slopes(img, w, h, gx, gy);
    for (const t of targets) d[t] = dist(t, map[t], Infinity);
    // PatchMatch: a sweep forward then back, each match tried from its neighbours' (shifted), then searched
    // around itself, nearer and nearer.
    for (let pass = 0; pass < 2; pass++) {
      const fwd = (it * 2 + pass) % 2 === 0; const step = fwd ? 1 : -1;
      for (let k = fwd ? 0 : targets.length - 1; k >= 0 && k < targets.length; k += step) {
        const t = targets[k]; const tx = t % w; const ty = (t / w) | 0;
        let best = map[t]; let bd = d[t];
        const tryS = (s) => { if (s < 0 || s >= N || !valid[s] || s === best) return; const dd = dist(t, s, bd); if (dd < bd) { bd = dd; best = s; } };
        const nx = tx - step; const ny = ty - step;
        if (nx >= 0 && nx < w && isT[ty * w + nx]) { const s = map[ty * w + nx]; if (s >= 0) { const sx = (s % w) + step; if (sx >= 0 && sx < w) tryS(s + step); } }
        if (ny >= 0 && ny < h && isT[ny * w + tx]) { const s = map[ny * w + tx]; if (s >= 0) tryS(s + step * w); }
        for (let R = maxR; R >= 1; R >>= 1) {
          const bx = best % w; const by = (best / w) | 0;
          const sx = Math.round(bx + (rand() * 2 - 1) * R); const sy = Math.round(by + (rand() * 2 - 1) * R);
          if (sx >= P && sy >= P && sx < w - P && sy < h - P) tryS(sy * w + sx);
        }
        map[t] = best; d[t] = bd;
      }
    }
    vote(sharp && it === iters - 1);
  }
  return { map, targets, synth, wsum };
}

/** The match field carried up a level (each match twice as far, the pixel's place within it kept). */
function upNnf(map, targets, w, W, H) {
  const out = new Int32Array(W * H).fill(-1);
  const isT = new Uint8Array(map.length); for (const t of targets) isT[t] = 1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const cx = Math.min(w - 1, x >> 1); const cy = (y >> 1); const c = cy * w + cx;
    if (c >= map.length || !isT[c] || map[c] < 0) continue;
    const s = map[c]; const sx = (s % w) * 2 + (x & 1); const sy = ((s / w) | 0) * 2 + (y & 1);
    if (sx < W && sy < H) out[y * W + x] = sy * W + sx;
  }
  return out;
}

/** The first guess at the coarsest level (onion peeling, see blemishFill), in place on `L.img`. */
function onionPeel(L, rand, near) {
  const { w, h, img, hole } = L; const N = w * h;
  const known = new Uint8Array(N); let left = 0;
  for (let i = 0; i < N; i++) { known[i] = hole[i] ? 0 : 1; if (hole[i]) left++; }
  // The patches it can copy from: whole, nothing missing (at most a few thousand, a fair sample).
  let src = [];
  for (let y = P; y < h - P; y++) for (let x = P; x < w - P; x++) {
    let ok = true; for (let dy = -P; dy <= P && ok; dy++) for (let dx = -P; dx <= P; dx++) if (hole[(y + dy) * w + x + dx]) { ok = false; break; }
    if (ok) src.push(y * w + x);
  }
  if (!src.length) return;
  if (src.length > 3000) { for (let i = src.length - 1; i > 0; i--) { const j = (rand() * (i + 1)) | 0; [src[i], src[j]] = [src[j], src[i]]; } src = src.slice(0, 3000); }
  const kNear = (49 * 3 * 225) / (near * near);
  while (left > 0) {
    // This ring: the missing pixels next to something known.
    const ring = [];
    for (let i = 0; i < N; i++) {
      if (known[i]) continue; const x = i % w; const y = (i / w) | 0;
      if ((x > 0 && known[i - 1]) || (x < w - 1 && known[i + 1]) || (y > 0 && known[i - w]) || (y < h - 1 && known[i + w])) ring.push(i);
    }
    if (!ring.length) break;
    const vals = new Float32Array(ring.length * 3);
    ring.forEach((t, k) => {
      const tx = t % w; const ty = (t / w) | 0; let best = src[0]; let bd = Infinity;
      for (const s of src) {
        const sx = s % w; const sy = (s / w) | 0; let sum = kNear * ((sx - tx) ** 2 + (sy - ty) ** 2); let n = 0;
        if (sum >= bd) continue;
        for (let dy = -P; dy <= P && sum < bd; dy++) {
          const ty2 = ty + dy; if (ty2 < 0 || ty2 >= h) continue;
          for (let dx = -P; dx <= P; dx++) {
            const tx2 = tx + dx; if (tx2 < 0 || tx2 >= w) continue;
            const a = ty2 * w + tx2; if (!known[a]) continue;
            const b = (sy + dy) * w + sx + dx;
            const r = img[a * 3] - img[b * 3]; const g = img[a * 3 + 1] - img[b * 3 + 1]; const bl = img[a * 3 + 2] - img[b * 3 + 2];
            sum += r * r + g * g + bl * bl; n++;
          }
        }
        if (n && sum < bd) { bd = sum; best = s; }
      }
      vals[k * 3] = img[best * 3]; vals[k * 3 + 1] = img[best * 3 + 1]; vals[k * 3 + 2] = img[best * 3 + 2];
    });
    ring.forEach((t, k) => { img[t * 3] = vals[k * 3]; img[t * 3 + 1] = vals[k * 3 + 1]; img[t * 3 + 2] = vals[k * 3 + 2]; known[t] = 1; left--; });
  }
}

/**
 * The fill: the hole (`mask`, w×h, within `box`) rebuilt from the photo around it (see the top). Returns patch
 * pixels { x0, y0, pw, ph, rgba } (the hole opaque, nothing else), or null.
 */
export function blemishFill(rgba, w, h, mask, box, { seed = 1 } = {}) {
  const hb = boxOf(mask, w, box); if (!hb) return null;
  const hw = hb.x1 - hb.x0; const hh = hb.y1 - hb.y0;
  // (Room around it to copy from: by how thick the spot is more than how long, a long line of text takes from
  // above and below it, not from across the photo.)
  const thick = Math.min(hw, hh); const pad = Math.max(20, Math.min(160, Math.round(thick * 2.2 + Math.max(hw, hh) * 0.15) + 12));
  const cx0 = Math.max(0, hb.x0 - pad); const cy0 = Math.max(0, hb.y0 - pad); const cx1 = Math.min(w, hb.x1 + pad); const cy1 = Math.min(h, hb.y1 + pad);
  const cw = cx1 - cx0; const ch = cy1 - cy0;
  if (cw < 4 * P + 4 || ch < 4 * P + 4) return null;
  // Level 0: the photo around it, the hole in it.
  const img0 = new Float32Array(cw * ch * 3); const hole0 = new Uint8Array(cw * ch);
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const i = (cy0 + y) * w + cx0 + x; const k = y * cw + x;
    img0[k * 3] = rgba[i * 4]; img0[k * 3 + 1] = rgba[i * 4 + 1]; img0[k * 3 + 2] = rgba[i * 4 + 2]; hole0[k] = mask[i] ? 1 : 0;
  }
  const levels = [{ img: img0, hole: hole0, w: cw, h: ch }];
  // Down to a hole a couple of patches across (or the picture too small for more).
  while (levels.length < 7) {
    const L = levels[levels.length - 1];
    const span = thick / (2 ** (levels.length - 1));
    if (span <= 2 * P + 3 || L.w < 8 * P || L.h < 8 * P) break;
    const next = downLevel(L.img, L.hole, L.w, L.h);
    if (!hasSource(next)) break; // (nothing whole left to copy from at that size)
    levels.push(next);
  }
  // The coarsest: a first guess built from the edge in (onion peeling): ring by ring, each missing pixel takes the
  // middle of the patch around the photo whose known pixels best match what's known around it (the photo, and
  // what's been filled before it), nearer ones preferred. Then refined like every level.
  const rand = rng(seed * 2654435761);
  onionPeel(levels[levels.length - 1], rand, Math.max(4, (thick * 0.6) / (2 ** (levels.length - 1))));
  let nnf = null; let res = null;
  for (let l = levels.length - 1; l >= 0; l--) {
    const L = levels[l];
    const iters = l === 0 ? 6 : l === levels.length - 1 ? 10 : 6;
    res = fillLevel(L, nnf, iters, l === 0, rand, Math.max(4, (thick * 0.6) / (2 ** l)));
    if (!res) return null;
    if (l > 0) {
      const F = levels[l - 1];
      nnf = upNnf(res.map, res.targets, L.w, F.w, F.h);
    }
  }
  const out = levels[0].img;
  seamless(img0, out, hole0, res.synth, res.wsum, cw, ch);
  addGrain(out, hole0, res.map, cw, ch, levels[0]);
  // The patch: the hole, opaque.
  const pb = { x0: hb.x0, y0: hb.y0, x1: hb.x1, y1: hb.y1 };
  const pw = pb.x1 - pb.x0; const ph = pb.y1 - pb.y0; const px = new Uint8ClampedArray(pw * ph * 4);
  for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) {
    const X = pb.x0 + x; const Y = pb.y0 + y; if (!mask[Y * w + X]) continue;
    const k = (Y - cy0) * cw + (X - cx0); const o = (y * pw + x) * 4;
    px[o] = out[k * 3]; px[o + 1] = out[k * 3 + 1]; px[o + 2] = out[k * 3 + 2]; px[o + 3] = 255;
  }
  return { x0: pb.x0, y0: pb.y0, pw, ph, rgba: px };
}

/**
 * The seam: the fill put in by its gradients. Just outside the hole, the photo (`orig`, as it was there: out holds
 * it too) against what the patches made of the same pixels (`synth`, where they covered it), averaged over a few
 * pixels so the texture doesn't count; that difference is held at the edge and spread smoothly over the hole
 * (Laplace), and added to the fill.
 */
export function seamless(orig, out, hole, synth, wsum, w, h) {
  const diff = new Float32Array(w * h * 3); const free = new Uint8Array(w * h); const fixed = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) if (hole[i]) free[i] = 1;
  // The ring: the photo's pixels next to the hole that the patches covered.
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x; if (hole[i] || !wsum[i]) continue;
    if (!(hole[i - 1] || hole[i + 1] || hole[i - w] || hole[i + w] || hole[i - w - 1] || hole[i - w + 1] || hole[i + w - 1] || hole[i + w + 1])) continue;
    let n = 0; const m = [0, 0, 0];
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const X = x + dx; const Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
      const j = Y * w + X; if (hole[j] || !wsum[j]) continue;
      for (let c = 0; c < 3; c++) m[c] += orig[j * 3 + c] - synth[j * 3 + c];
      n++;
    }
    if (n) { for (let c = 0; c < 3; c++) diff[i * 3 + c] = m[c] / n; fixed[i] = 1; }
  }
  // (Elsewhere outside the hole, nothing to carry: free too, so it settles to its neighbours.)
  for (let i = 0; i < w * h; i++) if (!hole[i] && !fixed[i]) free[i] = 1;
  membrane(diff, free, w, h);
  for (let i = 0; i < w * h; i++) if (hole[i]) for (let c = 0; c < 3; c++) out[i * 3 + c] = synth[i * 3 + c] + diff[i * 3 + c];
}

/** The 3×3 mean of a channel's value at a pixel (clamped at the edges). */
function mean3(img, w, h, x, y, c) {
  let s = 0; let n = 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx; const Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; s += img[(Y * w + X) * 3 + c]; n++; }
  return s / n;
}

/**
 * The grain: where the fill is smoother than the photo around it, the fine detail of the pixels it was copied
 * from (each hole pixel's own match, centered on it) added back, scaled so its grain is the photo's.
 */
function addGrain(out, hole, map, w, h, L0) {
  const orig = L0.img; // (level 0's own colors: the photo outside, the fill inside)
  let rv = 0; let rn = 0; let fv = 0; let fn = 0;
  const near = new Uint8Array(w * h);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    if (hole[i]) { for (let c = 0; c < 3; c++) { const r = out[i * 3 + c] - mean3(out, w, h, x, y, c); fv += r * r; } fn++; continue; }
    // (The photo within a few pixels of the hole: its grain.)
    let close = false; for (let dy = -4; dy <= 4 && !close; dy += 2) for (let dx = -4; dx <= 4; dx += 2) { const X = x + dx; const Y = y + dy; if (X >= 0 && Y >= 0 && X < w && Y < h && hole[Y * w + X]) { close = true; break; } }
    if (!close) continue; near[i] = 1;
    for (let c = 0; c < 3; c++) { const r = orig[i * 3 + c] - mean3(orig, w, h, x, y, c); rv += r * r; } rn++;
  }
  if (!fn || !rn) return;
  rv /= rn; fv /= fn;
  if (fv >= rv * 0.8) return;
  // The detail of the matched pixels (from the photo, outside the hole: their own grain).
  let sv = 0; let sn = 0; const res = new Float32Array(w * h * 3); const has = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    if (!hole[i] || map[i] < 0) continue; const s = map[i]; const sx = s % w; const sy = (s / w) | 0;
    for (let c = 0; c < 3; c++) { const r = orig[s * 3 + c] - mean3(orig, w, h, sx, sy, c); res[i * 3 + c] = r; sv += r * r; }
    has[i] = 1; sn++;
  }
  if (!sn || !sv) return;
  sv /= sn;
  const k = Math.min(1, Math.sqrt(Math.max(0, rv - fv) / sv));
  for (let i = 0; i < w * h; i++) if (has[i]) for (let c = 0; c < 3; c++) out[i * 3 + c] += k * res[i * 3 + c];
}
