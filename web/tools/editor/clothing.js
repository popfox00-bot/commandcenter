// @ts-check
// Reverse Fill's clothing pieces: the person in the photo found on the phone (lib/face-parts.js: what's clothes,
// skin, hair; lib/pose.js: their shoulders, hips, knees) and each piece they're wearing told apart as Fashion does
// (fashion-core.js `kindRegion`: a top from the chin to the waist, pants below it, a hat on the head, shoes at the
// feet…). Picked first, a piece keeps Reverse Fill inside it: a color picked on it is found only on it, not on
// whatever else in the photo is a similar color. Worked out on a smaller copy of the photo, each piece is brought
// to the photo's size a few pixels wider than it is (the color match still finds its real edge; nothing past it).

import { KINDS, peopleAt, bodyLayout, kindRegion } from '../fashion/fashion-core.js';

/** The pieces looked for, in the order shown. */
export const PIECE_KINDS = KINDS.filter(([id]) => id !== 'other');

/**
 * The pieces worn (pure: from the maps): [{ id, kind, icon, name, mask (w×h, 0/1), box, share }] in PIECE_KINDS order,
 * in a group photo one for each person wearing it (`poses`: Top · 1, Top · 2… from the left), each at least `min` of the
 * picture, one that's nearly the same as an earlier one (a jacket that is the top) left
 * out; and All clothes when there's more than one. `p`: the person's maps at w×h; `L` their layout; `pose` or null.
 */
export function piecesOf(p, L, pose, rgba, w, h, { min = 0.004, people = [] } = {}) {
  const out = [];
  const area = (m) => { let n = 0; for (let i = 0; i < m.length; i++) n += m[i]; return n; };
  const overlap = (a, b) => { let both = 0; let either = 0; for (let i = 0; i < a.length; i++) { if (a[i] && b[i]) both++; if (a[i] || b[i]) either++; } return either ? both / either : 0; };
  for (const [id, icon, name] of PIECE_KINDS) {
    // (A dress is a dress only where there isn't a top and a bottom found apart.)
    if (id === 'dress' && out.some((o) => o.kind === 'top') && out.some((o) => o.kind === 'bottom')) continue;
    let r = null; try { r = kindRegion(id, p, L, pose, { rgba }); } catch { r = null; }
    if (!r?.mask || !r.box) continue;
    const m = Uint8Array.from(r.mask, (v) => (v ? 1 : 0)); const n = area(m);
    if (n < w * h * min) continue;
    // (Nearly the same as a kind already found (a jacket that is the top): left out.)
    if (out.some((o) => o.kind !== id && overlap(o.whole, m) > 0.85)) continue;
    // (In a group photo, each person's own: one top for each of them, from the left, and nothing far from anyone.)
    const own = byPerson(m, people, w, h);
    // (A garment is a fair part of a person; a hat or shoes can be small.)
    const least = id === 'hat' || id === 'shoes' ? min * 0.75 : min * 3;
    if (own.length <= 1) { const one = own[0] ?? m; const k = area(one); if (k >= w * h * least) out.push({ id, kind: id, icon, name, mask: one, whole: m, box: boxOf(one, w, h), share: k / (w * h) }); continue; }
    own.forEach((sub, j) => { const k = area(sub); if (k >= w * h * least) out.push({ id: `${id}-${j + 1}`, kind: id, icon, name: `${name} · ${j + 1}`, mask: sub, whole: m, box: boxOf(sub, w, h), share: k / (w * h) }); });
  }
  if (out.length > 1) {
    const all = new Uint8Array(w * h);
    for (const o of out) for (let i = 0; i < all.length; i++) if (o.mask[i]) all[i] = 1;
    out.push({ id: 'all', kind: 'all', icon: '🧍', name: 'All clothes', mask: all, box: boxOf(all, w, h), share: area(all) / (w * h) });
  }
  return out.map(({ whole, ...o }) => o);
}

const boxOf = (m, w, h) => { let x0 = w; let y0 = h; let x1 = 0; let y1 = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (m[y * w + x]) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x >= x1) x1 = x + 1; if (y >= y1) y1 = y + 1; } return { x0, y0, x1, y1 }; };

/**
 * The people in the photo, each as a body line to share pieces out by: one for each face the person finder marked
 * (`p.face`, its patches of at least `min` of the picture), down from it; where a pose's nose is in that face, the
 * pose's own line (its shoulders, hips and ankles) instead. Poses with no face found (turned away) count too.
 * [{ a, b, sw, cx }] (the line's two ends, a shoulder's width, where across the picture), left to right.
 */
export function peopleFrom(p, poses, w, h, { min = 0.0008 } = {}) {
  const seen = new Uint8Array(w * h); const faces = [];
  for (let s0 = 0; s0 < w * h; s0++) {
    if (seen[s0] || p.face[s0] < 128) continue;
    const q = [s0]; seen[s0] = 1; let x0 = w; let y0 = h; let x1 = 0; let y1 = 0;
    for (let k = 0; k < q.length; k++) { const i = q[k]; const x = i % w; const y = (i / w) | 0; if (x < x0) x0 = x; if (y < y0) y0 = y; if (x >= x1) x1 = x + 1; if (y >= y1) y1 = y + 1;
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1]) if (j >= 0 && !seen[j] && p.face[j] >= 128) { seen[j] = 1; q.push(j); } }
    if (q.length >= w * h * min) faces.push({ x0, y0, x1, y1 });
  }
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const fromPose = (q) => {
    const sh = mid(q.shoulders[0], q.shoulders[1]); const hp = mid(q.hips[0], q.hips[1]);
    const sw = Math.max(8, Math.hypot(q.shoulders[1][0] - q.shoulders[0][0], q.shoulders[1][1] - q.shoulders[0][1]));
    const top = q.nose ?? [sh[0], sh[1] - sw * 0.8];
    const ok = q.ankles && (q.ankles[0][2] ?? 1) > 0.3 && (q.ankles[1][2] ?? 1) > 0.3;
    const foot = ok ? mid(q.ankles[0], q.ankles[1]) : [hp[0] + (hp[0] - sh[0]) * 2, hp[1] + (hp[1] - sh[1]) * 2.2];
    return { a: [top[0], top[1] - sw * 0.6], b: [foot[0], foot[1] + sw * 0.4], sw, cx: sh[0] };
  };
  const out = []; const used = new Set();
  for (const f of faces) {
    const fw = f.x1 - f.x0; const fh = f.y1 - f.y0; const cx = (f.x0 + f.x1) / 2;
    const k = (poses ?? []).findIndex((q, j) => !used.has(j) && q.nose && q.nose[0] >= f.x0 - fw * 0.2 && q.nose[0] <= f.x1 + fw * 0.2 && q.nose[1] >= f.y0 - fh * 0.2 && q.nose[1] <= f.y1 + fh * 0.2);
    if (k >= 0) { used.add(k); out.push(fromPose(poses[k])); continue; }
    // (No pose for them: straight down from the face, about two and a half faces wide at the shoulders.)
    out.push({ a: [cx, f.y0], b: [cx, h + fh * 4], sw: Math.max(8, fw * 2.4), cx });
  }
  (poses ?? []).forEach((q, j) => { if (!used.has(j)) out.push(fromPose(q)); });
  return out.sort((x, y) => x.cx - y.cx);
}

/**
 * A piece's pixels shared out among the people in the photo (`people`, peopleFrom): each to the person whose body
 * line it's nearest, by their shoulders' width; a pixel far from everyone (2.2 shoulder widths) is no one's. One mask
 * per person who has any, left to right; with no one known, the piece as it is.
 */
export function byPerson(m, people, w, h) {
  if (!people.length) return [m];
  const dist = (x, y, P) => { const [ax, ay] = P.a; const [bx, by] = P.b; const dx = bx - ax; const dy = by - ay; const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - (ax + t * dx), y - (ay + t * dy)) / P.sw; };
  const masks = people.map(() => new Uint8Array(w * h)); const any = people.map(() => 0);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (!m[i]) continue;
    let best = -1; let bd = 2.2; for (let k = 0; k < people.length; k++) { const d = dist(x, y, people[k]); if (d < bd) { bd = d; best = k; } }
    if (best >= 0) { masks[best][i] = 1; any[best]++; }
  }
  return masks.filter((_, k) => any[k]);
}

/**
 * A piece's mask (sw×sh) brought to the photo (W×H), `grow` photo pixels wider all round (so the color match, not
 * the smaller copy's blocky edge, decides where it ends): { mask, box }.
 */
export function toPhoto(mask, sw, sh, W, H, grow) {
  const out = new Uint8Array(W * H);
  const kx = sw / W; const ky = sh / H;
  for (let y = 0; y < H; y++) { const sy = Math.min(sh - 1, Math.floor((y + 0.5) * ky)); for (let x = 0; x < W; x++) if (mask[sy * sw + Math.min(sw - 1, Math.floor((x + 0.5) * kx))]) out[y * W + x] = 1; }
  // (Grown by a square of `grow`: rows, then columns, each a running count, so it's quick on a big photo.)
  const g = Math.max(0, Math.round(grow));
  if (g) {
    const tmp = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) { let run = 0; for (let x = -g; x < W + g; x++) { if (x + g < W && out[y * W + x + g]) run++; if (x - g - 1 >= 0 && out[y * W + x - g - 1]) run--; if (x >= 0 && x < W && run > 0) tmp[y * W + x] = 1; } }
    out.fill(0);
    for (let x = 0; x < W; x++) { let run = 0; for (let y = -g; y < H + g; y++) { if (y + g < H && tmp[(y + g) * W + x]) run++; if (y - g - 1 >= 0 && tmp[(y - g - 1) * W + x]) run--; if (y >= 0 && y < H && run > 0) out[y * W + x] = 1; } }
  }
  let x0 = W; let y0 = H; let x1 = 0; let y1 = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (out[y * W + x]) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x >= x1) x1 = x + 1; if (y >= y1) y1 = y + 1; }
  return { mask: out, box: x1 > x0 ? { x0, y0, x1, y1 } : null };
}

/**
 * A trace ({ mask, box } over a picture w wide) kept inside `inside` (a piece's mask): { ...t, mask, box }, or null
 * when nothing of it is on the piece.
 */
export function keepInside(t, inside, w) {
  if (!t) return t;
  const mask = new Uint8Array(t.mask.length); let x0 = w; let y0 = Infinity; let x1 = 0; let y1 = 0; let n = 0;
  for (let y = t.box.y0; y < t.box.y1; y++) for (let x = t.box.x0; x < t.box.x1; x++) { const i = y * w + x; if (t.mask[i] && inside[i]) { mask[i] = 1; n++; if (x < x0) x0 = x; if (y < y0) y0 = y; if (x >= x1) x1 = x + 1; if (y >= y1) y1 = y + 1; } }
  return n ? { ...t, mask, box: { x0, y0, x1, y1 } } : null;
}

/**
 * The pieces worn in `photo` (a canvas or image, W×H): found on a copy at most `max` px across, then each brought
 * to the photo's size. [] when there's no one, or the models can't load (Reverse Fill works without them).
 */
export async function findClothing(photo, { max = 640 } = {}) {
  const W = photo.width; const H = photo.height; const k = Math.min(1, max / Math.max(W, H));
  const w = Math.max(1, Math.round(W * k)); const h = Math.max(1, Math.round(H * k));
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')); g.drawImage(photo, 0, 0, w, h);
  const rgba = g.getImageData(0, 0, w, h).data;
  const { segmentPeople } = await import('../../lib/face-parts.js');
  const seg = await segmentPeople(c, max); if (!seg) return [];
  const p = peopleAt(/** @type {any} */ (seg), w, h);
  let poses = []; try { const { detectPoses } = await import('../../lib/pose.js'); poses = await detectPoses(c); } catch { poses = []; }
  // (The person shown biggest: their shoulders widest apart.)
  const pose = poses.length ? poses.reduce((a, b) => (Math.abs(b.shoulders[1][0] - b.shoulders[0][0]) > Math.abs(a.shoulders[1][0] - a.shoulders[0][0]) ? b : a)) : null;
  const L = bodyLayout(p, rgba, pose); if (!L) return [];
  const grow = Math.max(3, Math.round(1.5 / k));
  return piecesOf(p, L, pose, rgba, w, h, { people: peopleFrom(p, poses, w, h) }).map((o) => ({ ...o, ...toPhoto(o.mask, w, h, W, H, grow) })).filter((o) => o.box);
}
