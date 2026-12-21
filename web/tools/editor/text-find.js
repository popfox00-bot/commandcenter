// @ts-check
// 🔤 Text Removal's finding of text: where text is in a photo, down to its letters' own pixels (not their box), so
// what's taken off is just the letters and what's shown in their place is the background behind them. All on the
// phone, from the photo alone:
//
// 1. Letters (`glyphs`): pixels darker, or lighter, than the photo around them (a local mean and spread, from
//    integral images: a dark sign on a bright wall and white captions on a dark photo alike), joined into shapes.
//    A shape is kept as a letter when it looks like one: a sensible size, not a solid block nor a scatter, a sharp
//    edge against what's around it, and strokes of an even width (measured with a distance transform: the width at
//    each ridge of the shape; letters are drawn with one pen, a leaf or a shadow isn't).
// 2. Lines (`lineFromWords`): the photo is read for text first (Tesseract, on the phone: text-ocr.js), which finds
//    its lines and words; within each word the letters above are found, and only their pixels are the text (white
//    letters with a dark outline are found both ways, the letters and their outline, and kept as one).
// 3. Each line's letters at full size (`lineMask`): within its box at the photo's own size, each pixel nearer the
//    letters' color than the background's (a threshold between the two, measured there) and near where the letters
//    were found, then grown by their soft rim (anti-aliasing, an outline, a drop shadow).
// 4. Under a line drawn by hand (`textUnder`): the letters the line touches (each one whole, past the line too),
//    found the same way in the area around it, not the whole area drawn.

import { rgbToLab } from '../../lib/color-match.js';

const lum = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;
// The channels letters are looked for in: brightness, and color (red–green, blue–yellow: red letters over hair and a
// wall are darker than one and lighter than the other, but redder than both).
const CHANNELS = { L: (r, g, b) => lum(r, g, b), a: (r, g, b) => 128 + 2.2 * rgbToLab(r, g, b)[1], b: (r, g, b) => 128 + 2.2 * rgbToLab(r, g, b)[2] };

/** A channel (0–255: CHANNELS) of `rgba` (w×h) over a box, at scale `s` (≤ 1, box-averaged): { L, W, H }. */
function lumOf(rgba, w, h, box, s = 1, ch = 'L') {
  const f = CHANNELS[ch];
  const bw = box.x1 - box.x0; const bh = box.y1 - box.y0;
  const W = Math.max(1, Math.round(bw * s)); const H = Math.max(1, Math.round(bh * s));
  const L = new Float32Array(W * H);
  if (s >= 1) { for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) { const i = ((box.y0 + y) * w + box.x0 + x) * 4; L[y * W + x] = f(rgba[i], rgba[i + 1], rgba[i + 2]); } return { L, W, H }; }
  const n = new Float32Array(W * H);
  for (let y = 0; y < bh; y++) {
    const Y = Math.min(H - 1, Math.floor(y * s));
    for (let x = 0; x < bw; x++) { const X = Math.min(W - 1, Math.floor(x * s)); const i = ((box.y0 + y) * w + box.x0 + x) * 4; L[Y * W + X] += f(rgba[i], rgba[i + 1], rgba[i + 2]); n[Y * W + X]++; }
  }
  for (let k = 0; k < W * H; k++) L[k] /= n[k] || 1;
  return { L, W, H };
}

/** The local mean and spread of `L` (W×H) over a square `win` across, from integral images. */
function localStats(L, W, H, win) {
  const S = new Float64Array((W + 1) * (H + 1)); const Q = new Float64Array((W + 1) * (H + 1));
  for (let y = 0; y < H; y++) { let a = 0; let b = 0; for (let x = 0; x < W; x++) { const v = L[y * W + x]; a += v; b += v * v; S[(y + 1) * (W + 1) + x + 1] = S[y * (W + 1) + x + 1] + a; Q[(y + 1) * (W + 1) + x + 1] = Q[y * (W + 1) + x + 1] + b; } }
  const m = new Float32Array(W * H); const sd = new Float32Array(W * H); const r = win >> 1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const x0 = Math.max(0, x - r); const y0 = Math.max(0, y - r); const x1 = Math.min(W, x + r + 1); const y1 = Math.min(H, y + r + 1);
    const n = (x1 - x0) * (y1 - y0);
    const s = S[y1 * (W + 1) + x1] - S[y0 * (W + 1) + x1] - S[y1 * (W + 1) + x0] + S[y0 * (W + 1) + x0];
    const q = Q[y1 * (W + 1) + x1] - Q[y0 * (W + 1) + x1] - Q[y1 * (W + 1) + x0] + Q[y0 * (W + 1) + x0];
    m[y * W + x] = s / n; sd[y * W + x] = Math.sqrt(Math.max(0, q / n - (s / n) ** 2));
  }
  return { m, sd };
}

/**
 * The letter-like shapes in `L` (W×H): each { px (pixel indices), x0, y0, x1, y1, dark, lum, sw (stroke width),
 * contrast }. `win`: the local window; `minH`/`maxH` the heights a letter can be.
 */
export function glyphs(L, W, H, { win = 25, minH = 5, maxH = Infinity, relaxed = false, ch = 'L' } = {}) {
  const { m, sd } = localStats(L, W, H, win);
  const out = [];
  const label = new Int32Array(W * H);
  for (const dark of [true, false]) {
    const cand = new Uint8Array(W * H);
    for (let k = 0; k < W * H; k++) {
      const d = Math.max(10, 0.35 * sd[k]);
      if (sd[k] > 7 && (dark ? L[k] < m[k] - d : L[k] > m[k] + d)) cand[k] = 1;
    }
    label.fill(0); let next = 1;
    for (let k0 = 0; k0 < W * H; k0++) {
      if (!cand[k0] || label[k0]) continue;
      const px = [k0]; label[k0] = next; let x0 = W; let y0 = H; let x1 = 0; let y1 = 0; let sum = 0;
      for (let n = 0; n < px.length; n++) {
        const k = px[n]; const x = k % W; const y = (k / W) | 0; sum += L[k];
        if (x < x0) x0 = x; if (y < y0) y0 = y; if (x >= x1) x1 = x + 1; if (y >= y1) y1 = y + 1;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue; const X = x + dx; const Y = y + dy; if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
          const j = Y * W + X; if (cand[j] && !label[j]) { label[j] = next; px.push(j); }
        }
        if (px.length > 200000) break;
      }
      const id = next++;
      const bw = x1 - x0; const bh = y1 - y0; const area = px.length;
      // Size and fill: a letter, not a speck, a bar or a big blob.
      if (bh < minH || bh > maxH || area < (relaxed ? 6 : 10) || bw > W * 0.9) continue;
      const fill = area / (bw * bh);
      if (fill < 0.08 || (fill > 0.95 && bw > bh * 0.6)) continue; // (a solid block isn't a letter; an I or an l can be)
      if (bw / bh > 12 && fill > 0.6) continue; // (a rule or a bar)
      // The edge: how sharply it stands off what's just around it.
      let edge = 0; let en = 0;
      for (const k of px) {
        const x = k % W; const y = (k / W) | 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const X = x + dx; const Y = y + dy; if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
          const j = Y * W + X; if (label[j] === id) continue;
          edge += Math.abs(L[k] - L[j]); en++;
        }
      }
      const contrast = en ? edge / en : 0;
      if (contrast < (relaxed ? 18 : 26)) continue; // (text stands off sharply; a surface's own texture doesn't)
      // Stroke width: a distance transform inside it (3-4 chamfer), its ridges.
      const sw = strokeWidth(px, label, id, x0, y0, bw, bh, W);
      if (!sw || sw.var > (relaxed ? 0.9 : 0.75) || sw.w > Math.min(bw, bh) * 0.75 + 1.5) continue;
      out.push({ px, x0, y0, x1, y1, dark, ch, kind: `${ch}${dark ? '-' : '+'}`, lum: sum / area, sw: sw.w, contrast });
    }
  }
  return out;
}

/** A shape's stroke width (twice its distance transform along its ridges) and how much it varies (spread ÷ mean). */
function strokeWidth(px, label, id, x0, y0, bw, bh, W) {
  const d = new Float32Array((bw + 2) * (bh + 2)); const ww = bw + 2;
  for (let k = 0; k < d.length; k++) d[k] = 0;
  for (const k of px) { const x = (k % W) - x0 + 1; const y = ((k / W) | 0) - y0 + 1; d[y * ww + x] = 1e6; }
  for (let y = 1; y <= bh; y++) for (let x = 1; x <= bw; x++) { const k = y * ww + x; if (!d[k]) continue; d[k] = Math.min(d[k], d[k - 1] + 3, d[k - ww] + 3, d[k - ww - 1] + 4, d[k - ww + 1] + 4); }
  for (let y = bh; y >= 1; y--) for (let x = bw; x >= 1; x--) { const k = y * ww + x; if (!d[k]) continue; d[k] = Math.min(d[k], d[k + 1] + 3, d[k + ww] + 3, d[k + ww + 1] + 4, d[k + ww - 1] + 4); }
  const ridge = [];
  for (let y = 1; y <= bh; y++) for (let x = 1; x <= bw; x++) {
    const k = y * ww + x; const v = d[k]; if (!v) continue;
    if (v >= d[k - 1] && v >= d[k + 1] && v >= d[k - ww] && v >= d[k + ww]) ridge.push(v / 3);
  }
  if (!ridge.length) return null;
  const mean = ridge.reduce((a, b) => a + b, 0) / ridge.length;
  const sdv = Math.sqrt(ridge.reduce((a, b) => a + (b - mean) ** 2, 0) / ridge.length);
  return { w: 2 * mean, var: sdv / mean };
}

/** Letters joined into lines (see the top): groups of indices into `g`, each a line. */
export function groupLines(g) {
  const parent = g.map((_, i) => i);
  const find = (i) => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  const order = g.map((_, i) => i).sort((a, b) => g[a].x0 - g[b].x0);
  for (let a = 0; a < order.length; a++) {
    const A = g[order[a]]; const ha = A.y1 - A.y0;
    for (let b = a + 1; b < order.length; b++) {
      const B = g[order[b]]; const hb = B.y1 - B.y0; const hmax = Math.max(ha, hb); const hmin = Math.min(ha, hb);
      if (B.x0 - A.x1 > 1.1 * hmax) { if (B.x0 - A.x1 > 4 * hmax) break; continue; }
      if (A.kind !== B.kind || hmax / hmin > 2.2) continue;
      const ov = Math.min(A.y1, B.y1) - Math.max(A.y0, B.y0); if (ov < 0.5 * hmin) continue;
      if (Math.max(A.sw, B.sw) / Math.max(0.5, Math.min(A.sw, B.sw)) > 2.4) continue;
      if (Math.abs(A.lum - B.lum) > 45) continue;
      parent[find(order[a])] = find(order[b]);
    }
  }
  const groups = new Map();
  g.forEach((_, i) => { const r = find(i); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(i); });
  return [...groups.values()];
}

/**
 * Candidate lines of text in a photo, for the reader to check (see text-ocr.js): letter-like shapes found over the
 * whole photo, joined into lines (`groupLines`). Many are text; some are edges or patterns that look like letters,
 * which the reader then rejects. [line] as toLine gives (box, seed, …), at most `max`, likeliest first.
 */
export function candidateLines(rgba, w, h, { maxSide = 1200, max = 36 } = {}) {
  const s = Math.min(1, maxSide / Math.max(w, h));
  const area = { x0: 0, y0: 0, x1: w, y1: h };
  const out = [];
  for (const ch of Object.keys(CHANNELS)) {
    const { L, W, H } = lumOf(rgba, w, h, area, s, ch);
    const g = glyphs(L, W, H, { win: Math.max(15, Math.round(Math.min(W, H) / 25)) | 1, minH: 6, maxH: H * 0.3, ch });
    for (const idx of groupLines(g)) for (const gs of cleanLine(idx.map((i) => g[i]))) {
      const x0 = Math.min(...gs.map((q) => q.x0)); const x1 = Math.max(...gs.map((q) => q.x1)); const y0 = Math.min(...gs.map((q) => q.y0)); const y1 = Math.max(...gs.map((q) => q.y1));
      const long = gs.length === 1 && (x1 - x0) / (y1 - y0) >= 2.2;
      if (gs.length < 2 && !long) continue;
      const contrast = gs.reduce((a, q) => a + q.contrast, 0) / gs.length;
      out.push({ gs, score: gs.length * contrast * (ch === 'L' ? 1 : 0.8) });
    }
  }
  // (White letters with a dark outline, or letters found in brightness and in color: lines that overlap much, one.)
  out.sort((a, b) => b.score - a.score);
  const merged = [];
  const bx = (gs) => [Math.min(...gs.map((q) => q.x0)), Math.min(...gs.map((q) => q.y0)), Math.max(...gs.map((q) => q.x1)), Math.max(...gs.map((q) => q.y1))];
  for (const c of out) {
    const [ax0, ay0, ax1, ay1] = bx(c.gs);
    const o = merged.find((m) => { const [bx0, by0, bx1, by1] = bx(m.gs); const ix = Math.min(ax1, bx1) - Math.max(ax0, bx0); const iy = Math.min(ay1, by1) - Math.max(ay0, by0); return ix > 0 && iy > 0 && ix * iy > 0.5 * Math.min((ax1 - ax0) * (ay1 - ay0), (bx1 - bx0) * (by1 - by0)); });
    if (o) { o.gs.push(...c.gs); o.score += c.score * 0.25; } else merged.push({ gs: [...c.gs], score: c.score });
  }
  merged.sort((a, b) => b.score - a.score);
  // Each also as each of its kinds alone (the reader reads one clean kind better than all mixed).
  return merged.slice(0, max).map((m) => {
    const kinds = [...new Set(m.gs.map((q) => q.kind))].map((k) => m.gs.filter((q) => q.kind === k)).sort((a, b) => b.reduce((n, q) => n + q.px.length, 0) - a.reduce((n, q) => n + q.px.length, 0));
    const parts = kinds.length > 1 ? kinds.slice(0, 3).map((gs) => toLine(gs, area, s, w, h, { both: false, kind: gs[0].kind })) : [];
    // (How alike its letters are: their stroke widths' spread ÷ mean, and how sharply they stand out.)
    const sws = m.gs.map((q) => q.sw); const swm = sws.reduce((a, b) => a + b, 0) / sws.length; const swCV = Math.sqrt(sws.reduce((a, b) => a + (b - swm) ** 2, 0) / sws.length) / swm;
    const contrast = m.gs.reduce((a, q) => a + q.contrast, 0) / m.gs.length;
    return { ...toLine(m.gs, area, s, w, h, { both: kinds.length > 1, score: m.score, kind: kinds.length === 1 ? kinds[0][0].kind : null, swCV, contrast }), parts };
  });
}

/**
 * A group of letter-like shapes made a line of text: only those of the line's own height and on its baseline (an
 * edge or a plate's rim chained to a caption is let go), split where the gap is far wider than a space.
 */
function cleanLine(gs) {
  if (gs.length < 3) return [gs];
  const hs = gs.map((q) => q.y1 - q.y0).sort((a, b) => a - b); const hm = hs[hs.length >> 1];
  const mids = gs.map((q) => (q.y0 + q.y1) / 2).sort((a, b) => a - b); const mm = mids[mids.length >> 1];
  const kept = gs.filter((q) => { const hh = q.y1 - q.y0; return hh >= hm * 0.45 && hh <= hm * 1.6 && Math.abs((q.y0 + q.y1) / 2 - mm) <= hm * 0.45; }).sort((a, b) => a.x0 - b.x0);
  const parts = []; let cur = [];
  for (const q of kept) { if (cur.length && q.x0 - Math.max(...cur.map((c) => c.x1)) > hm * 1.6) { parts.push(cur); cur = []; } cur.push(q); }
  if (cur.length) parts.push(cur);
  return parts;
}

/**
 * A line made of the letters `hit` (from glyphs over `area` at scale `s`): its box at full size (with room for the
 * rim), the letters' pixels in it (`seed`), and what they're like.
 */
function toLine(hit, area, s, w, h, extra = {}) {
  const x0 = Math.min(...hit.map((q) => q.x0)); const y0 = Math.min(...hit.map((q) => q.y0)); const x1 = Math.max(...hit.map((q) => q.x1)); const y1 = Math.max(...hit.map((q) => q.y1));
  const hs = hit.map((q) => q.y1 - q.y0).sort((a, b) => a - b); const hh = hs[hs.length >> 1]; const pp = Math.ceil(hh * 0.3) + 2;
  const lb = { x0: Math.max(0, Math.floor((x0 - pp) / s) + area.x0), y0: Math.max(0, Math.floor((y0 - pp) / s) + area.y0), x1: Math.min(w, Math.ceil((x1 + pp) / s) + area.x0), y1: Math.min(h, Math.ceil((y1 + pp) / s) + area.y0) };
  const bw = lb.x1 - lb.x0; const bh = lb.y1 - lb.y0; const seed = new Uint8Array(bw * bh);
  const W = Math.max(1, Math.round((area.x1 - area.x0) * s));
  for (const q of hit) for (const k of q.px) {
    const X = k % W; const Y = (k / W) | 0;
    for (let y = Math.floor(Y / s); y < Math.ceil((Y + 1) / s); y++) for (let x = Math.floor(X / s); x < Math.ceil((X + 1) / s); x++) {
      const lx = x + area.x0 - lb.x0; const ly = y + area.y0 - lb.y0; if (lx >= 0 && ly >= 0 && lx < bw && ly < bh) seed[ly * bw + lx] = 1;
    }
  }
  const glyphBoxes = hit.map((q) => ({ x0: Math.floor(q.x0 / s) + area.x0, y0: Math.floor(q.y0 / s) + area.y0, x1: Math.ceil(q.x1 / s) + area.x0, y1: Math.ceil(q.y1 / s) + area.y0, kind: q.kind }));
  return { box: lb, seed, glyphBoxes, dark: hit[0].dark, ch: hit[0].ch, letters: hit.length, sw: hit.reduce((a, q) => a + q.sw, 0) / hit.length / s, hMed: hh / s, ...extra };
}

/**
 * Of the letters found, the kind (a channel and dark or light) that covers most; with its opposite too when that's
 * close (white letters with a dark outline).
 */
function onePolarity(hit) {
  const by = new Map(); for (const q of hit) by.set(q.kind, (by.get(q.kind) ?? 0) + q.px.length);
  const best = [...by.entries()].sort((a, b) => b[1] - a[1])[0][0];
  const opp = best.slice(0, -1) + (best.endsWith('-') ? '+' : '-');
  const both = (by.get(opp) ?? 0) > 0.25 * by.get(best);
  return { hit: hit.filter((q) => q.kind === best || (both && q.kind === opp)), both };
}

/**
 * A line of text read in the photo (by the OCR: `words`, each { box } in photo px, and what it read, `info`): the
 * letters' own pixels found within its words (see the top). A line, with `seed` null when no letters could be told
 * apart there (the words' boxes are then used as they are).
 */
export function lineFromWords(rgba, w, h, words, info = {}) {
  const hs = words.map((q) => q.box.y1 - q.box.y0).sort((a, b) => a - b); const lh = Math.max(4, hs[hs.length >> 1]);
  const ub = { x0: Math.min(...words.map((q) => q.box.x0)), y0: Math.min(...words.map((q) => q.box.y0)), x1: Math.max(...words.map((q) => q.box.x1)), y1: Math.max(...words.map((q) => q.box.y1)) };
  const pad = Math.ceil(lh * 0.6) + 4;
  const area = { x0: Math.max(0, ub.x0 - pad), y0: Math.max(0, ub.y0 - pad), x1: Math.min(w, ub.x1 + pad), y1: Math.min(h, ub.y1 + pad) };
  const s = Math.min(1, 90 / lh, 1400 / Math.max(area.x1 - area.x0, area.y1 - area.y0));
  const g = [];
  for (const ch of Object.keys(CHANNELS)) { const { L, W, H } = lumOf(rgba, w, h, area, s, ch); g.push(...glyphs(L, W, H, { win: Math.max(15, Math.round(lh * s * 1.8)) | 1, minH: Math.max(3, Math.round(lh * s * 0.25)), maxH: lh * s * 1.7, relaxed: true, ch })); }
  // Letters inside the words read (their middles within a word's box, a little grown).
  const inWord = (q) => { const cx = ((q.x0 + q.x1) / 2) / s + area.x0; const cy = ((q.y0 + q.y1) / 2) / s + area.y0; return words.some(({ box: b }) => { const gx = (b.x1 - b.x0) * 0.12 + 2; const gy = (b.y1 - b.y0) * 0.15 + 2; return cx >= b.x0 - gx && cx <= b.x1 + gx && cy >= b.y0 - gy && cy <= b.y1 + gy; }); };
  // (And not much bigger than a letter of the line: no frame or edge the word sits on.)
  const fits = (q) => (q.x1 - q.x0) / s < (ub.x1 - ub.x0) * 1.1 + 4 && (q.y1 - q.y0) / s < lh * 1.7;
  let found = g.filter((q) => inWord(q) && fits(q));
  const nChars = Math.max(1, words.filter((q) => q.text).reduce((n, q) => n + q.text.replace(/\s/g, '').length, 0));
  found = chooseLetters(found, rgba, w, h, area, s, words, { nChars, prefer: info.prefer ?? null });
  if (!found.length) {
    // (None told apart here: the letters as they were found to be read, if any.)
    const ln = { box: { ...area }, seed: new Uint8Array((area.x1 - area.x0) * (area.y1 - area.y0)), words, sw: lh / 8, hMed: lh, letters: 0, both: true, ...info };
    let any = false; for (const wd of words) if (wd.src?.seed) { mergeSeed(ln, wd.src, wd.box); any = true; }
    return any ? ln : { ...ln, seed: null };
  }
  const { hit, both } = onePolarity(found);
  const ln = toLine(hit, area, s, w, h, { both, words, ...info });
  // (And the very letters that were read, where they were found to read them: in their words' boxes.)
  for (const wd of words) if (wd.src?.seed) mergeSeed(ln, wd.src, wd.box);
  return ln;
}

/**
 * Which of the shapes found are the letters (see lineFromWords): of each kind (dark or light, in brightness or color),
 * the one whose colors are farthest from the background around `words` (their boxes; the background is what's
 * around them in `area`), that sits inside them, about as many as `nChars`; with its outline when it has one. With
 * `prefer` (a Lab color: an example's letters), the kind nearest that color is favored.
 */
function chooseLetters(found, rgba, w, h, area, s, words, { nChars = 1, prefer = null } = {}) {
  const byKind = new Map(); for (const q of found) { if (!byKind.has(q.kind)) byKind.set(q.kind, []); byKind.get(q.kind).push(q); }
  if (byKind.size < 2 && !prefer) return found;
  const grownIn = (X, Y) => words.some(({ box: b }) => { const g = Math.min(b.y1 - b.y0, b.x1 - b.x0) * 0.25 + 2; return X >= b.x0 - g && X < b.x1 + g && Y >= b.y0 - g && Y < b.y1 + g; });
  const ring = []; const step = Math.max(1, Math.round(Math.sqrt(((area.x1 - area.x0) * (area.y1 - area.y0)) / 4000)));
  for (let Y = area.y0; Y < area.y1; Y += step) for (let X = area.x0; X < area.x1; X += step) if (!grownIn(X, Y)) { const i = (Y * w + X) * 4; ring.push(...rgbToLab(rgba[i], rgba[i + 1], rgba[i + 2])); }
  if (ring.length < 30) return found;
  const cents = kmeans3(ring);
  const Wd = Math.max(1, Math.round((area.x1 - area.x0) * s));
  const labOf = (q) => { const m = [0, 0, 0]; let n = 0; const st = Math.max(1, Math.floor(q.px.length / 200)); for (let j = 0; j < q.px.length; j += st) { const k = q.px[j]; const X = Math.min(w - 1, Math.floor((k % Wd) / s) + area.x0); const Y = Math.min(h - 1, Math.floor(((k / Wd) | 0) / s) + area.y0); const i = (Y * w + X) * 4; const L = rgbToLab(rgba[i], rgba[i + 1], rgba[i + 2]); m[0] += L[0]; m[1] += L[1]; m[2] += L[2]; n++; } return n ? m.map((v) => v / n) : m; };
  const dist = (L, c) => Math.sqrt((L[0] - c[0]) ** 2 + (L[1] - c[1]) ** 2 + (L[2] - c[2]) ** 2);
  const inside = (q) => { const X0 = q.x0 / s + area.x0; const Y0 = q.y0 / s + area.y0; const X1 = q.x1 / s + area.x0; const Y1 = q.y1 / s + area.y0; return words.some(({ box: b }) => { const gx = (b.x1 - b.x0) * 0.04 + 2; const gy = (b.y1 - b.y0) * 0.12 + 2; return X0 >= b.x0 - gx && X1 <= b.x1 + gx && Y0 >= b.y0 - gy && Y1 <= b.y1 + gy; }); };
  const info = [...byKind.entries()].map(([k, a]) => {
    const pxN = a.reduce((t, q) => t + q.px.length, 0); let d = 0; const lab = [0, 0, 0];
    for (const q of a) { const L = labOf(q); d += Math.min(...cents.map((c) => dist(L, c))) * q.px.length; for (let c = 0; c < 3; c++) lab[c] += L[c] * q.px.length; }
    const ins = a.reduce((t, q) => t + (inside(q) ? q.px.length : 0), 0) / pxN;
    return { k, a, pxN, d: d / pxN, ins, lab: lab.map((v) => v / pxN) };
  });
  const maxPx = Math.max(...info.map((i) => i.pxN));
  // (Stands out from the background; inside the words; about as many as the characters; like the example, if any.)
  info.forEach((i) => { i.score = i.d * i.ins * i.ins * Math.min(1, i.pxN / (0.15 * maxPx)) * Math.min(1, i.a.length / (nChars * 0.6)) * (prefer ? Math.exp(-dist(i.lab, prefer) / 30) : 1); });
  info.sort((x, y) => y.score - x.score);
  const best = info[0]; const opp = info.find((i) => i.k === best.k.slice(0, -1) + (best.k.endsWith('-') ? '+' : '-'));
  return opp && opp.d >= best.d * 0.6 && opp.ins > 0.8 && opp.pxN > best.pxN * 0.04 ? [...best.a, ...opp.a] : best.a;
}

/** `src`'s letter pixels (its box and seed) within `clip` copied into `dst`'s seed, where its box covers them. */
function mergeSeed(dst, src, clip) {
  const db = dst.box; const dw = db.x1 - db.x0; const sb = src.box; const sw = sb.x1 - sb.x0;
  const x0 = Math.max(db.x0, sb.x0, clip.x0 - 2); const x1 = Math.min(db.x1, sb.x1, clip.x1 + 2); const y0 = Math.max(db.y0, sb.y0, clip.y0 - 2); const y1 = Math.min(db.y1, sb.y1, clip.y1 + 2);
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (src.seed[(y - sb.y0) * sw + x - sb.x0]) dst.seed[(y - db.y0) * dw + x - db.x0] = 1;
}

/** Three groups of Lab colors (flat, 3 a color): their centers (a few rounds of k-means from spread starts). */
function kmeans3(pts) {
  const n = pts.length / 3; const c = [0, Math.floor(n / 2), n - 1].map((i) => [pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2]]);
  for (let it = 0; it < 6; it++) {
    const sum = c.map(() => [0, 0, 0, 0]);
    for (let i = 0; i < n; i++) { let bj = 0; let bd = Infinity; for (let j = 0; j < 3; j++) { const d = (pts[i * 3] - c[j][0]) ** 2 + (pts[i * 3 + 1] - c[j][1]) ** 2 + (pts[i * 3 + 2] - c[j][2]) ** 2; if (d < bd) { bd = d; bj = j; } } const q = sum[bj]; q[0] += pts[i * 3]; q[1] += pts[i * 3 + 1]; q[2] += pts[i * 3 + 2]; q[3]++; }
    for (let j = 0; j < 3; j++) if (sum[j][3]) c[j] = [sum[j][0] / sum[j][3], sum[j][1] / sum[j][3], sum[j][2] / sum[j][3]];
  }
  return c;
}

/** Grows a mask (bw×bh) by n pixels (a square), returning a new one. */
function grow(mask, bw, bh, n) {
  if (n <= 0) return Uint8Array.from(mask);
  const tmp = new Uint8Array(bw * bh); const out = new Uint8Array(bw * bh);
  for (let y = 0; y < bh; y++) { let run = 0; for (let x = -n; x < bw + n; x++) { const a = x + n; const b = x - n - 1; if (a < bw && mask[y * bw + a]) run++; if (b >= 0 && mask[y * bw + b]) run--; if (x >= 0 && x < bw && run > 0) tmp[y * bw + x] = 1; } }
  for (let x = 0; x < bw; x++) { let run = 0; for (let y = -n; y < bh + n; y++) { const a = y + n; const b = y - n - 1; if (a < bh && tmp[a * bw + x]) run++; if (b >= 0 && tmp[b * bw + x]) run--; if (y >= 0 && y < bh && run > 0) out[y * bw + x] = 1; } }
  return out;
}

/**
 * A line's letters at full size (see the top): `line` from lineFromWords or textUnder (its box and seed). Returns a mask over the
 * whole photo (w×h) and its box, or null.
 */
export function lineMask(rgba, w, h, line, { rim = null } = {}) {
  const { box, seed } = line; const bw = box.x1 - box.x0; const bh = box.y1 - box.y0;
  // (Within a pixel or two of the letters found: their anti-aliased edge, not what else of their color is near.)
  const near = grow(seed, bw, bh, Math.max(1, Math.round(line.sw * 0.25)));
  // The letters' color and the background's, there (in the channel they were found in): a threshold between them.
  const fch = CHANNELS[line.ch ?? 'L'];
  let tl = 0; let tn = 0; let bl = 0; let bn = 0; const Lb = new Float32Array(bw * bh);
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
    const i = ((box.y0 + y) * w + box.x0 + x) * 4; const v = fch(rgba[i], rgba[i + 1], rgba[i + 2]); const k = y * bw + x; Lb[k] = v;
    if (seed[k]) { tl += v; tn++; } else if (!near[k]) { bl += v; bn++; }
  }
  if (!tn) return null;
  tl /= tn; bl = bn ? bl / bn : (line.dark ? 255 : 0);
  const thr = (tl + bl) / 2; const dark = tl < bl;
  const m = new Uint8Array(bw * bh);
  // (Outlined letters, found both ways: their pixels as found; one threshold can't split three colors.)
  if (!line.both) for (let k = 0; k < bw * bh; k++) if (near[k] && (dark ? Lb[k] < thr : Lb[k] > thr)) m[k] = 1;
  for (let k = 0; k < bw * bh; k++) if (seed[k]) m[k] = 1;
  // Its soft rim (anti-aliasing; an outline or a shadow of white letters is found as letters too).
  const r = rim ?? Math.max(2, Math.round(line.sw * 0.45) + 1);
  const g = grow(m, bw, bh, r);
  // (Read words: nothing outside their boxes, a little grown.)
  if (line.words?.length) for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
    const X = box.x0 + x; const Y = box.y0 + y;
    if (!line.words.some(({ box: b }) => { const gx = (b.y1 - b.y0) * 0.35 + r; return X >= b.x0 - gx && X < b.x1 + gx && Y >= b.y0 - gx && Y < b.y1 + gx; })) g[y * bw + x] = 0;
  }
  const full = new Uint8Array(w * h); let n = 0; let x0 = w; let y0 = h; let x1 = 0; let y1 = 0;
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) if (g[y * bw + x]) { const X = box.x0 + x; const Y = box.y0 + y; full[Y * w + X] = 1; n++; if (X < x0) x0 = X; if (Y < y0) y0 = Y; if (X >= x1) x1 = X + 1; if (Y >= y1) y1 = Y + 1; }
  // (Never far more than the words read could hold: a mask that is isn't the text's.)
  if (line.words?.length) { const area = line.words.reduce((t, { box: b }) => t + (b.x1 - b.x0 + 2 * r) * (b.y1 - b.y0 + 2 * r), 0); if (n > area * 1.2) return null; }
  return n ? { mask: full, box: { x0, y0, x1, y1 }, n } : null;
}

/**
 * The letters under a line drawn by hand (`stroke`, a w×h mask within `box`, `r` its radius): found in the area
 * around it (a few letter heights), those it touches, each whole. A line (as lineFromWords gives) or null.
 */
export function textUnder(rgba, w, h, stroke, box, r = 6) {
  // The area: the stroke's box grown generously (a letter taller than the line is drawn across).
  const pad = Math.max(24, Math.round(r * 6));
  const area = { x0: Math.max(0, box.x0 - pad), y0: Math.max(0, box.y0 - pad), x1: Math.min(w, box.x1 + pad), y1: Math.min(h, box.y1 + pad) };
  const s = Math.min(1, 900 / Math.max(area.x1 - area.x0, area.y1 - area.y0));
  const W = Math.max(1, Math.round((area.x1 - area.x0) * s));
  const g = [];
  for (const ch of Object.keys(CHANNELS)) { const c = lumOf(rgba, w, h, area, s, ch); g.push(...glyphs(c.L, c.W, c.H, { win: Math.max(15, Math.round(pad * s * 0.8)) | 1, minH: 4, maxH: c.H * 0.9, relaxed: true, ch })); }
  // Touched by the line: any of its pixels on it (at working size).
  const on = (q) => q.px.some((k) => { const X = Math.floor((k % W) / s) + area.x0; const Y = Math.floor(((k / W) | 0) / s) + area.y0; return stroke[Y * w + X] === 1; });
  let hit = g.filter(on);
  if (!hit.length) return null;
  // Its neighbours in the same line too (the line drawn across a word catches the letters it missed by a hair):
  // those of the touched letters' line.
  const lines = groupLines(g); const keep = new Set(hit);
  for (const idx of lines) if (idx.some((i) => keep.has(g[i])) && idx.length <= hit.length * 3 + 2) {
    // (Only letters between or just beside the touched ones, along the line.)
    const xs0 = Math.min(...hit.map((q) => q.x0)); const xs1 = Math.max(...hit.map((q) => q.x1)); const hh = Math.max(...hit.map((q) => q.y1 - q.y0));
    for (const i of idx) if (g[i].x1 >= xs0 - hh * 0.2 && g[i].x0 <= xs1 + hh * 0.2) keep.add(g[i]);
  }
  hit = [...keep];
  // (Nothing far bigger than the letters it caught: an edge or a frame running through.)
  const hs = hit.map((q) => q.y1 - q.y0).sort((p, q) => p - q); const hm = hs[hs.length >> 1];
  hit = hit.filter((q) => q.y1 - q.y0 <= hm * 2.2 && (q.x1 - q.x0) <= Math.max(hm * 4, (q.y1 - q.y0) * 3));
  if (!hit.length) return null;
  const one = onePolarity(hit);
  return toLine(one.hit, area, s, w, h, { both: one.both, drawn: true });
}

/**
 * The letters inside a box drawn around text (`box`, photo px): found there (any size that fits in it), those in lines
 * of letters (a few side by side, or the one long word), the kind that stands out from the box's own background (its
 * edges and what's just around it), not the whole box. A line (as lineFromWords gives, its `words` the box so nothing
 * outside it is taken) or null. `prefer`: an example's letters' Lab color, to favor letters like it.
 */
export function textInBox(rgba, w, h, box, { prefer = null } = {}) {
  const bw = box.x1 - box.x0; const bh = box.y1 - box.y0; if (bw < 6 || bh < 6) return null;
  const pad = Math.max(4, Math.round(Math.min(bw, bh) * 0.15));
  const area = { x0: Math.max(0, box.x0 - pad), y0: Math.max(0, box.y0 - pad), x1: Math.min(w, box.x1 + pad), y1: Math.min(h, box.y1 + pad) };
  const s = Math.min(1, 1200 / Math.max(area.x1 - area.x0, area.y1 - area.y0));
  const g = [];
  for (const ch of Object.keys(CHANNELS)) { const { L, W, H } = lumOf(rgba, w, h, area, s, ch); g.push(...glyphs(L, W, H, { win: Math.max(15, Math.round(Math.min(bh, 300) * s * 0.8)) | 1, minH: 4, maxH: bh * s * 1.02, relaxed: true, ch })); }
  // Inside the box (all of each shape, a pixel or two over).
  const inBox = (q) => q.x0 / s + area.x0 >= box.x0 - 2 && q.x1 / s + area.x0 <= box.x1 + 2 && q.y0 / s + area.y0 >= box.y0 - 2 && q.y1 / s + area.y0 <= box.y1 + 2;
  let found = g.filter(inBox);
  if (!found.length) return null;
  // (Letters come in lines: those in a line of a few, of one kind, when there are such lines.)
  const lines = groupLines(found).filter((l) => l.length >= 2);
  if (lines.length) { const keep = new Set(lines.flat()); found = found.filter((_, i) => keep.has(i)); }
  // The box itself is where the text is: the background is its edge band (its outer fifth) and what's around it.
  const inner = { x0: box.x0 + bw * 0.2, y0: box.y0 + bh * 0.2, x1: box.x1 - bw * 0.2, y1: box.y1 - bh * 0.2 };
  const words = [{ text: '', conf: 0, box }];
  found = chooseLetters(found, rgba, w, h, area, s, [{ box: { x0: Math.round(inner.x0), y0: Math.round(inner.y0), x1: Math.round(inner.x1), y1: Math.round(inner.y1) } }], { nChars: Math.max(1, Math.round(found.length * 0.6)), prefer });
  if (!found.length) return null;
  const { hit, both } = onePolarity(found);
  return toLine(hit, area, s, w, h, { both, words, boxed: true, kinds: [...new Set(hit.map((q) => q.kind))] });
}

/**
 * What an example crop of the text looks like (its pixels `rgba`, w×h; the text filling most of it): its letters (as
 * textInBox finds them in the whole crop), their color (Lab), their kind, and their shape, made small (a template
 * `tpl`: { tw, th, data } of 0–1, the letters' box scaled to 24 px high). Null when no letters are found in it.
 */
export function exampleFeatures(rgba, w, h) {
  const ln = textInBox(rgba, w, h, { x0: 0, y0: 0, x1: w, y1: h });
  if (!ln) return null;
  return { line: ln, lab: seedLab(rgba, w, ln), kinds: ln.kinds ?? [], tpl: template(ln), aspect: aspectOf(ln) };
}

/** The mean Lab color of a line's letters (its seed pixels, sampled). */
function seedLab(rgba, w, ln) {
  const { box, seed } = ln; const bw = box.x1 - box.x0; const m = [0, 0, 0]; let n = 0;
  const step = Math.max(1, Math.floor(seed.length / 6000));
  for (let k = 0; k < seed.length; k += step) if (seed[k]) { const i = ((box.y0 + Math.floor(k / bw)) * w + box.x0 + (k % bw)) * 4; const L = rgbToLab(rgba[i], rgba[i + 1], rgba[i + 2]); m[0] += L[0]; m[1] += L[1]; m[2] += L[2]; n++; }
  return n ? m.map((v) => v / n) : null;
}

/** The letters' own box within a line's seed. */
function seedBox(ln) {
  const { box, seed } = ln; const bw = box.x1 - box.x0; const bh = box.y1 - box.y0; let x0 = bw; let y0 = bh; let x1 = 0; let y1 = 0;
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) if (seed[y * bw + x]) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x >= x1) x1 = x + 1; if (y >= y1) y1 = y + 1; }
  return x1 > x0 ? { x0, y0, x1, y1 } : null;
}
const aspectOf = (ln) => { const b = seedBox(ln); return b ? (b.x1 - b.x0) / (b.y1 - b.y0) : 1; };

/** A line's letters scaled to `th` px high (and `tw` wide, or in proportion): coverage 0–1 per pixel. */
function template(ln, th = 24, tw = null) {
  const b = seedBox(ln); if (!b) return null;
  const bw = ln.box.x1 - ln.box.x0; const lw = b.x1 - b.x0; const lh = b.y1 - b.y0;
  const W = tw ?? Math.max(4, Math.round((lw / lh) * th)); const data = new Float32Array(W * th);
  for (let y = 0; y < th; y++) for (let x = 0; x < W; x++) {
    // (The share of the letters' pixels in this cell of the box.)
    const sx0 = b.x0 + (x / W) * lw; const sx1 = b.x0 + ((x + 1) / W) * lw; const sy0 = b.y0 + (y / th) * lh; const sy1 = b.y0 + ((y + 1) / th) * lh;
    let on = 0; let n = 0;
    for (let yy = Math.floor(sy0); yy < Math.max(Math.floor(sy0) + 1, Math.ceil(sy1)); yy++) for (let xx = Math.floor(sx0); xx < Math.max(Math.floor(sx0) + 1, Math.ceil(sx1)); xx++) { n++; if (ln.seed[yy * bw + xx]) on++; }
    data[y * W + x] = n ? on / n : 0;
  }
  return { tw: W, th, data };
}

/** How alike two templates of the same size are: their normalized correlation (−1–1). */
function correlate(a, b) {
  const n = a.length; let ma = 0; let mb = 0; for (let i = 0; i < n; i++) { ma += a[i]; mb += b[i]; } ma /= n; mb /= n;
  let num = 0; let da = 0; let db = 0;
  for (let i = 0; i < n; i++) { const x = a[i] - ma; const y = b[i] - mb; num += x * y; da += x * x; db += y * y; }
  return da && db ? num / Math.sqrt(da * db) : 0;
}

/**
 * How much a candidate line of the photo (from candidateLines, with its `parts`) looks like an example (from
 * exampleFeatures): for its kind of letters nearest the example's color, how far apart their colors are (ΔE, Lab) and
 * how alike their shapes are (the letters scaled to the example's template and correlated; only when they're about as
 * long for their height). { dE, shape, part (that kind's line), like (true when it's very likely the same text) }.
 */
export function likeExample(rgba, w, cand, ex) {
  let best = null;
  for (const part of [...(cand.parts ?? []), cand]) {
    const lab = seedLab(rgba, w, part); if (!lab || !ex.lab) continue;
    const dE = Math.sqrt((lab[0] - ex.lab[0]) ** 2 + (lab[1] - ex.lab[1]) ** 2 + (lab[2] - ex.lab[2]) ** 2);
    if (!best || dE < best.dE) best = { dE, part };
  }
  if (!best) return { dE: Infinity, shape: 0, part: null, like: false };
  let shape = 0;
  const ar = aspectOf(best.part);
  if (ex.tpl && ar / ex.aspect > 0.65 && ar / ex.aspect < 1.55) { const t = template(best.part, ex.tpl.th, ex.tpl.tw); if (t) shape = correlate(t.data, ex.tpl.data); }
  return { ...best, shape, like: best.dE < 22 && shape > 0.45 };
}

/** Whether two readings are the same text, or near enough (letters and digits, case aside; most of them alike). */
export function sameText(a, b) {
  const n = (t) => String(t ?? '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  const x = n(a); const y = n(b); if (x.length < 2 || y.length < 2) return false;
  if (x.includes(y) || y.includes(x)) return Math.min(x.length, y.length) >= 3;
  // (Edit distance, as a share of the longer.)
  const d = Array.from({ length: x.length + 1 }, (_, i) => [i, ...Array(y.length).fill(0)]);
  for (let j = 1; j <= y.length; j++) d[0][j] = j;
  for (let i = 1; i <= x.length; i++) for (let j = 1; j <= y.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1));
  return d[x.length][y.length] <= Math.max(x.length, y.length) * 0.3;
}
