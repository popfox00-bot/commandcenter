// ✂️ Cutout: the rules, on plain arrays (no canvas), so they can be tested. A mask is a Uint8Array, one byte per pixel
// (255: the subject, 0: background, between: its soft edge), from the model (cutout-worker.js) and touched up by hand.
// Edges softened or moved in or out; the subject's box (to trim to); and a sticker: the subject with an outline around
// it (any color and width, rounded), and a soft shadow under it.

/** A circle of brush painted into a mask: `keep` (to 255) or erase (to 0), soft at its rim (`hard` 0–1). */
export function brush(mask, w, h, x, y, r, keep, hard = 0.7) {
  const x0 = Math.max(0, Math.floor(x - r)); const x1 = Math.min(w - 1, Math.ceil(x + r));
  const y0 = Math.max(0, Math.floor(y - r)); const y1 = Math.min(h - 1, Math.ceil(y + r));
  const inner = r * hard;
  for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
    const d = Math.hypot(xx - x, yy - y); if (d > r) continue;
    const a = d <= inner ? 1 : 1 - (d - inner) / Math.max(1e-6, r - inner);
    const i = yy * w + xx;
    mask[i] = keep ? Math.max(mask[i], Math.round(255 * a)) : Math.min(mask[i], Math.round(255 * (1 - a)));
  }
}

/** A line of brush from one point to the next (so a fast drag leaves no gaps). */
export function brushLine(mask, w, h, a, b, r, keep, hard) {
  const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / Math.max(1, r / 3)));
  for (let s = 0; s <= steps; s++) brush(mask, w, h, a.x + ((b.x - a.x) * s) / steps, a.y + ((b.y - a.y) * s) / steps, r, keep, hard);
}

/** A box blur, run twice (close to a Gaussian), of a one-byte-a-pixel image. */
export function blur(src, w, h, r) {
  if (r < 1) return Uint8Array.from(src);
  let a = Float32Array.from(src); const b = new Float32Array(a.length);
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < h; y++) { // across
      let sum = 0; const row = y * w;
      for (let x = -r; x <= r; x++) sum += a[row + Math.min(w - 1, Math.max(0, x))];
      for (let x = 0; x < w; x++) { b[row + x] = sum / (2 * r + 1); sum += a[row + Math.min(w - 1, x + r + 1)] - a[row + Math.max(0, x - r)]; }
    }
    for (let x = 0; x < w; x++) { // down
      let sum = 0;
      for (let y = -r; y <= r; y++) sum += b[Math.min(h - 1, Math.max(0, y)) * w + x];
      for (let y = 0; y < h; y++) { a[y * w + x] = sum / (2 * r + 1); sum += b[Math.min(h - 1, y + r + 1) * w + x] - b[Math.max(0, y - r) * w + x]; }
    }
  }
  return Uint8Array.from(a, (v) => Math.round(v));
}

/**
 * The mask's edge moved out (`grow` > 0 pixels) or in (< 0), exactly (by distance from the edge, so corners stay
 * round), then softened (`soft` pixels).
 */
export function edge(mask, w, h, { grow = 0, soft = 1 } = {}) {
  let m = mask;
  if (grow > 0) { const d = distanceOut(mask, w, h); m = Uint8Array.from(d, (v) => (v <= grow ? 255 : 0)); }
  else if (grow < 0) {
    const inv = Uint8Array.from(mask, (v) => 255 - v); const d = distanceOut(inv, w, h);
    m = Uint8Array.from(d, (v) => (v > -grow ? 255 : 0));
  }
  return soft >= 1 ? blur(m, w, h, Math.round(soft)) : Uint8Array.from(m);
}

/** The subject's box (pixels above `level`): { x, y, w, h }, or null when the mask is empty. */
export function bounds(mask, w, h, level = 16) {
  let x0 = w; let y0 = h; let x1 = -1; let y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (mask[y * w + x] > level) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/** How much of the picture the subject is (0–1): to tell when nothing was found. */
export const coverage = (mask) => { let n = 0; for (const v of mask) n += v; return n / 255 / mask.length; };

/**
 * The outline around the subject: the mask grown by `width` pixels, round (a distance from the subject), its own edge
 * smooth. → a mask the size of the image.
 */
export function outline(mask, w, h, width) {
  if (width < 1) return new Uint8Array(mask.length);
  const dist = distanceOut(mask, w, h);
  return Uint8Array.from(dist, (d) => (d <= width - 0.5 ? 255 : d >= width + 0.5 ? 0 : Math.round(255 * (width + 0.5 - d))));
}

/** For each pixel, how far it is from the subject (0 inside it): a two-pass chamfer distance (3-4 weights / 3). */
export function distanceOut(mask, w, h) {
  const INF = 1e9; const d = new Float32Array(w * h);
  for (let i = 0; i < d.length; i++) d[i] = mask[i] > 127 ? 0 : INF;
  const A = 1; const B = Math.SQRT2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; let v = d[i]; if (!v) continue;
    if (x > 0) v = Math.min(v, d[i - 1] + A);
    if (y > 0) { v = Math.min(v, d[i - w] + A); if (x > 0) v = Math.min(v, d[i - w - 1] + B); if (x < w - 1) v = Math.min(v, d[i - w + 1] + B); }
    d[i] = v;
  }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
    const i = y * w + x; let v = d[i]; if (!v) continue;
    if (x < w - 1) v = Math.min(v, d[i + 1] + A);
    if (y < h - 1) { v = Math.min(v, d[i + w] + A); if (x < w - 1) v = Math.min(v, d[i + w + 1] + B); if (x > 0) v = Math.min(v, d[i + w - 1] + B); }
    d[i] = v;
  }
  return d;
}

/**
 * A sticker, as RGBA (the size of `box` plus `pad` all round): the photo's pixels where the subject is, the outline
 * (`line`: { width, color [r,g,b] }) behind it, and a soft shadow (`shadow`: { blur, dx, dy, alpha }) behind both.
 * `rgba`: the photo; `mask`: the subject (edged); `box`: what to keep (bounds, or the whole picture).
 */
export function sticker(rgba, mask, w, h, { box = { x: 0, y: 0, w, h }, pad = 0, line = null, shadow = null, background = null } = {}) {
  const W = box.w + pad * 2; const H = box.h + pad * 2;
  const m = new Uint8Array(W * H); const px = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < box.h; y++) for (let x = 0; x < box.w; x++) {
    const s = (box.y + y) * w + box.x + x; const t = (y + pad) * W + x + pad;
    m[t] = mask[s]; px.set(rgba.subarray(s * 4, s * 4 + 3), t * 4);
  }
  const ring = line?.width ? outline(m, W, H, line.width) : null;
  // (The shape the shadow falls from: the subject and its outline.)
  const shape = ring ? Uint8Array.from(m, (v, i) => Math.max(v, ring[i])) : m;
  const sh = shadow ? blur(shape, W, H, Math.max(1, Math.round(shadow.blur))) : null;
  const out = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; const o = i * 4;
    // Back to front: the background (if any), the shadow, the outline, the subject.
    let r = 0; let g = 0; let b = 0; let a = 0;
    const over = (cr, cg, cb, ca) => { const na = ca + a * (1 - ca); if (na <= 0) return; r = (cr * ca + r * a * (1 - ca)) / na; g = (cg * ca + g * a * (1 - ca)) / na; b = (cb * ca + b * a * (1 - ca)) / na; a = na; };
    if (background) over(background[0], background[1], background[2], 1);
    if (sh) { const sx = x - Math.round(shadow.dx); const sy = y - Math.round(shadow.dy); const v = sx >= 0 && sy >= 0 && sx < W && sy < H ? sh[sy * W + sx] : 0; if (v) over(0, 0, 0, (v / 255) * shadow.alpha); }
    if (ring && ring[i]) over(line.color[0], line.color[1], line.color[2], ring[i] / 255);
    if (m[i]) over(px[o], px[o + 1], px[o + 2], m[i] / 255);
    out[o] = r; out[o + 1] = g; out[o + 2] = b; out[o + 3] = Math.round(a * 255);
  }
  return { data: out, width: W, height: H };
}

/** The padding a sticker needs for its outline and shadow not to be cut off. */
export const padFor = (line, shadow) => Math.ceil((line?.width ?? 0) + (shadow ? shadow.blur * 2 + Math.max(Math.abs(shadow.dx), Math.abs(shadow.dy)) : 0) + 2);
