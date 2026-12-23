// Annotations for "write on PDF". One model drives both the on-screen preview (2D canvas) and the
// saved PDF (pdf-lib), so what you see is what gets saved. Original page content is kept as is
// (text stays selectable, vectors stay sharp); annotations are drawn on top as page content.
//
// Items use display coordinates of the page as shown (after the page's /Rotate), normalized 0..1
// with the origin at the top-left. Sizes are in PDF points (1/72 inch).
//   { page, type: 'text', u, v, text, size, color }          u,v = top-left of the text
//   { page, type: 'ink', points: [[u,v]...], width, color }
//   { page, type: 'sign', strokes: [[[u,v]...]...], width, color }   saved signature / initials
//   { page, type: 'check' | 'cross', u, v, size, color }      u,v = top-left of the mark's box
//   { page, type: 'box' | 'highlight' | 'whiteout', u1, v1, u2, v2, color, width }
//   { page, type: 'image', u1, v1, u2, v2, src }               src = a data: URL (PNG or JPEG)

export const LINE_HEIGHT = 1.2;
const ASCENT = 0.78; // Helvetica-ish ascent as a fraction of font size

export const FONT_STACK = 'Helvetica, Arial, sans-serif';

/**
 * page info: { width, height } of the unrotated page in points, { x, y } of its media box origin,
 * and `rotate` (0, 90, 180, 270). Display size swaps width/height for 90/270.
 */
export function displaySize(info) {
  return info.rotate % 180 ? { w: info.height, h: info.width } : { w: info.width, h: info.height };
}

/** Display-normalized (u,v) -> PDF user-space point (x, y) on the unrotated page. */
export function toPdf(info, u, v) {
  let a; let b;
  switch (((info.rotate % 360) + 360) % 360) {
    case 90: a = v; b = 1 - u; break;
    case 180: a = 1 - u; b = 1 - v; break;
    case 270: a = 1 - v; b = u; break;
    default: a = u; b = v;
  }
  return { x: info.x + a * info.width, y: info.y + (1 - b) * info.height };
}

/** Polylines (display-normalized) that draw a check or cross mark of `size` points. */
export function markLines(item, info) {
  const { w, h } = displaySize(info);
  const su = item.size / w; const sv = item.size / h;
  const P = (x, y) => [item.u + x * su, item.v + y * sv];
  if (item.type === 'check') return [[P(0.05, 0.55), P(0.38, 0.88), P(0.95, 0.12)]];
  return [[P(0.1, 0.1), P(0.9, 0.9)], [P(0.9, 0.1), P(0.1, 0.9)]];
}

const STROKED = new Set(['ink', 'sign', 'check', 'cross']);

/** Polylines for any stroked item. */
export function strokeLines(item, info) {
  if (item.type === 'ink') return [item.points];
  if (item.type === 'sign') return item.strokes;
  return markLines(item, info);
}

/** Move an item by (du, dv) in display-normalized units. */
export function moveItem(item, du, dv) {
  const P = ([u, v]) => [u + du, v + dv];
  if (item.type === 'sign') return { ...item, strokes: item.strokes.map((s) => s.map(P)) };
  if (item.type === 'ink') return { ...item, points: item.points.map(P) };
  if ('u1' in item) return { ...item, u1: item.u1 + du, v1: item.v1 + dv, u2: item.u2 + du, v2: item.v2 + dv };
  return { ...item, u: item.u + du, v: item.v + dv };
}

/**
 * A page's own turn added here (0, 90, 180, 270, clockwise), from its { type: 'rotate', page, turn } entry in the items:
 * kept with the marks, so undo takes it back with them.
 */
export function turnOf(items, page) { return items.find((it) => it.type === 'rotate' && it.page === page)?.turn ?? 0; }

/**
 * A mark turned with its page by `by` degrees clockwise (a multiple of 90), in display-normalized units: lines, boxes
 * and images exactly (each point or corner turned); text and check marks by their anchor, staying upright.
 */
export function rotateItem(item, by) {
  const k = (((by / 90) % 4) + 4) % 4; if (!k || item.type === 'rotate') return item;
  const P = ([u, v]) => { let a = u; let b = v; for (let i = 0; i < k; i++) [a, b] = [1 - b, a]; return [a, b]; };
  if (item.type === 'sign') return { ...item, strokes: item.strokes.map((s) => s.map(P)) };
  if (item.type === 'ink') return { ...item, points: item.points.map(P) };
  if ('u1' in item) { const [a1, b1] = P([item.u1, item.v1]); const [a2, b2] = P([item.u2, item.v2]); return { ...item, u1: Math.min(a1, a2), v1: Math.min(b1, b2), u2: Math.max(a1, a2), v2: Math.max(b1, b2) }; }
  const [u, v] = P([item.u, item.v]); return { ...item, u, v };
}

/** The items with page `page` turned once more by 90° clockwise: its marks turned with it, its turn noted. */
export function rotatePage(items, page) {
  const turn = (turnOf(items, page) + 90) % 360;
  const rest = items.filter((it) => !(it.type === 'rotate' && it.page === page)).map((it) => (it.page === page ? rotateItem(it, 90) : it));
  return turn ? [...rest, { type: 'rotate', page, turn }] : rest;
}

/**
 * The pages in the order they're shown and saved, as indices of the file's own pages (0-based), from the items'
 * { type: 'pages', order, removed } entry (one at most): its order first, then any page it doesn't mention (added
 * since, from another PDF) at the end; removed ones left out. With no entry: 0..n-1.
 */
export function pageOrder(items, n) {
  const e = items.find((it) => it.type === 'pages');
  const removed = new Set((e?.removed ?? []).filter((i) => i < n));
  const out = (e?.order ?? []).filter((i) => i >= 0 && i < n && !removed.has(i));
  const seen = new Set(out);
  for (let i = 0; i < n; i++) if (!seen.has(i) && !removed.has(i)) out.push(i);
  return out;
}

/** The items with the pages shown in `order` (file page indices) and `removed` taken out (undoable with the rest). */
export function withPages(items, n, order, removed) {
  const rest = items.filter((it) => it.type !== 'pages');
  const ident = removed.length === 0 && order.length === n && order.every((v, i) => v === i);
  return ident ? rest : [...rest, { type: 'pages', order: [...order], removed: [...new Set(removed)].sort((a, b) => a - b) }];
}

/** Page `at` (a file page index) moved `by` places (−1 up, +1 down) among the shown pages. */
export function movePage(items, n, at, by) {
  const order = pageOrder(items, n); const i = order.indexOf(at); const j = i + by;
  if (i < 0 || j < 0 || j >= order.length) return items;
  [order[i], order[j]] = [order[j], order[i]];
  return withPages(items, n, order, items.find((it) => it.type === 'pages')?.removed ?? []);
}

/** Page `at` taken out (the last one shown stays). */
export function removePage(items, n, at) {
  const order = pageOrder(items, n); if (order.length <= 1 || !order.includes(at)) return items;
  const removed = [...(items.find((it) => it.type === 'pages')?.removed ?? []), at];
  return withPages(items, n, order.filter((i) => i !== at), removed);
}

/**
 * Which shown pages "1-3, 5, 8-" means (1-based, as numbered on screen; an open end runs to the last page), in the
 * order written, each once. → 0-based positions, or null when it can't be read or names a page that isn't there.
 */
export function parseRanges(text, count) {
  const out = []; const t = String(text ?? '').replace(/\s+/g, '');
  if (!t) return null;
  for (const part of t.split(',')) {
    if (!part) continue;
    const m = part.match(/^(\d+)?(?:([-–])(\d+)?)?$/); if (!m || (!m[1] && !m[3])) return null;
    const a = m[1] ? Number(m[1]) : 1; const b = m[2] ? (m[3] ? Number(m[3]) : count) : a;
    if (a < 1 || b < 1 || a > count || b > count) return null;
    const step = a <= b ? 1 : -1;
    for (let k = a; k !== b + step; k += step) if (!out.includes(k - 1)) out.push(k - 1);
  }
  return out.length ? out : null;
}

export function textLines(item) {
  return String(item.text).split('\n');
}

const RECT_STYLE = {
  box: (it) => ({ stroke: it.color, fill: null, opacity: 1 }),
  highlight: () => ({ stroke: null, fill: '#ffd60a', opacity: 0.38 }),
  whiteout: () => ({ stroke: null, fill: '#ffffff', opacity: 1 }),
};

// ---------- preview ----------

// (Images decoded once for the preview; `onImageReady` is told when one has loaded, to draw again.)
const images = new Map(); let imageReady = null;
export function onImageReady(fn) { imageReady = fn; }
function imageOf(src) {
  let im = images.get(src);
  if (!im) { im = new Image(); im.onload = () => imageReady?.(); im.src = src; images.set(src, im); }
  return im.complete && im.naturalWidth ? im : null;
}

/** An image item's resize handle: its bottom-right corner (display-normalized). */
export function imageHandle(it) { return { u: Math.max(it.u1, it.u2), v: Math.max(it.v1, it.v2) }; }

/** Draw items of one page onto a 2D context sized pxW×pxH showing that page. */
export function drawPage(ctx, items, info, pxW, pxH) {
  const { w } = displaySize(info);
  const k = pxW / w; // px per point
  const X = (u) => u * pxW; const Y = (v) => v * pxH;
  for (const it of items) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (it.type === 'text') {
      ctx.fillStyle = it.color;
      ctx.font = `${it.size * k}px ${FONT_STACK}`;
      ctx.textBaseline = 'alphabetic';
      textLines(it).forEach((line, i) => ctx.fillText(line, X(it.u), Y(it.v) + (ASCENT + i * LINE_HEIGHT) * it.size * k));
    } else if (STROKED.has(it.type)) {
      ctx.strokeStyle = it.color;
      ctx.lineWidth = Math.max(1, (it.width ?? it.size * 0.14) * k);
      const lines = strokeLines(it, info);
      for (const pts of lines) {
        ctx.beginPath();
        ctx.moveTo(X(pts[0][0]), Y(pts[0][1]));
        if (pts.length === 1) ctx.lineTo(X(pts[0][0]) + 0.01, Y(pts[0][1]));
        for (const [u, v] of pts.slice(1)) ctx.lineTo(X(u), Y(v));
        ctx.stroke();
      }
    } else if (it.type === 'image') {
      const x = X(Math.min(it.u1, it.u2)); const y = Y(Math.min(it.v1, it.v2));
      const rw = Math.abs(X(it.u2) - X(it.u1)); const rh = Math.abs(Y(it.v2) - Y(it.v1));
      const im = imageOf(it.src);
      if (im) ctx.drawImage(im, x, y, rw, rh);
      // (A thin dashed frame and a corner to drag to resize: on screen only, not saved.)
      ctx.setLineDash([4, 3]); ctx.strokeStyle = 'rgba(10,63,209,0.7)'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, rw - 1, rh - 1);
      ctx.setLineDash([]); ctx.fillStyle = '#0a3fd1'; const hs = 9; ctx.fillRect(x + rw - hs, y + rh - hs, hs, hs);
    } else if (RECT_STYLE[it.type]) {
      const s = RECT_STYLE[it.type](it);
      const x = X(Math.min(it.u1, it.u2)); const y = Y(Math.min(it.v1, it.v2));
      const rw = Math.abs(X(it.u2) - X(it.u1)); const rh = Math.abs(Y(it.v2) - Y(it.v1));
      ctx.globalAlpha = s.opacity;
      if (s.fill) { ctx.fillStyle = s.fill; ctx.fillRect(x, y, rw, rh); }
      if (s.stroke) { ctx.strokeStyle = s.stroke; ctx.lineWidth = Math.max(1, (it.width ?? 1.5) * k); ctx.strokeRect(x, y, rw, rh); }
    }
    ctx.restore();
  }
}

/** Approximate text box in display-normalized units (for tapping and dragging text). */
export function textBox(item, info, measure = (s, size) => s.length * size * 0.52) {
  const { w, h } = displaySize(info);
  const lines = textLines(item);
  const wPt = Math.max(...lines.map((l) => measure(l, item.size)));
  const hPt = (lines.length - 1) * LINE_HEIGHT * item.size + item.size;
  return { u: item.u, v: item.v, w: wPt / w, h: hPt / h };
}

function distSeg(px, py, ax, ay, bx, by) {
  const dx = bx - ax; const dy = by - ay;
  const t = dx || dy ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy))) : 0;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/** Index (in `items`) of the topmost item of `page` near (u,v); tol in points. */
export function hitTest(items, page, u, v, info, tolPt = 8) {
  const { w, h } = displaySize(info);
  const P = (a, b) => [a * w, b * h];
  const [px, py] = P(u, v);
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    if (it.page !== page) continue;
    if (it.type === 'text') {
      const b = textBox(it, info);
      if (u >= b.u - tolPt / w && u <= b.u + b.w + tolPt / w && v >= b.v - tolPt / h && v <= b.v + b.h + tolPt / h) return i;
    } else if (STROKED.has(it.type)) {
      for (const pts of strokeLines(it, info)) {
        const q = pts.map(([a, b]) => P(a, b));
        if (q.length === 1 && Math.hypot(px - q[0][0], py - q[0][1]) <= tolPt) return i;
        for (let j = 1; j < q.length; j++) if (distSeg(px, py, ...q[j - 1], ...q[j]) <= tolPt + (it.width ?? 2)) return i;
      }
    } else if (RECT_STYLE[it.type] || it.type === 'image') {
      const [ax, ay] = P(Math.min(it.u1, it.u2), Math.min(it.v1, it.v2));
      const [bx, by] = P(Math.max(it.u1, it.u2), Math.max(it.v1, it.v2));
      if (px >= ax - tolPt && px <= bx + tolPt && py >= ay - tolPt && py <= by + tolPt) return i;
    }
  }
  return -1;
}

// ---------- saving ----------

function hexToRgb(lib, hex) {
  const n = parseInt(hex.slice(1), 16);
  return lib.rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

/** Replace characters the standard Helvetica font can't encode. Returns { text, replaced }. */
export function encodable(font, text) {
  let replaced = 0;
  const out = [...text].map((ch) => {
    if (ch === '\n') return ch;
    try { font.encodeText(ch); return ch; } catch { replaced += 1; return '?'; }
  }).join('');
  return { text: out, replaced };
}

/** Page info as this module expects it, from a pdf-lib page. */
export function pageInfoFromLib(page) {
  const mb = page.getMediaBox();
  return { x: mb.x, y: mb.y, width: mb.width, height: mb.height, rotate: page.getRotation().angle };
}

/**
 * Write `items` into the PDF `bytes` (`lib`: the pdf-lib module): everything added, not rasterized; its pages turned,
 * put in order and taken out as set in the items. `only`: positions among the shown pages to keep (some extracted into
 * a PDF of their own). → { bytes, replacedChars, pages }.
 */
export async function applyToPdf(lib, bytes, items, { only = null } = {}) {
  const doc = await lib.PDFDocument.load(bytes); // throws EncryptedPDFError for protected files
  const font = await doc.embedFont(lib.StandardFonts.Helvetica);
  const pages = doc.getPages();
  let replacedChars = 0;
  // (Each image embedded once, however many times it's placed.)
  const embedded = new Map();
  const embed = async (src) => {
    if (!embedded.has(src)) {
      const bin = Uint8Array.from(atob(src.slice(src.indexOf(',') + 1)), (c) => c.charCodeAt(0));
      embedded.set(src, await (/^data:image\/png/.test(src) ? doc.embedPng(bin) : doc.embedJpg(bin)));
    }
    return embedded.get(src);
  };
  // (Pages turned here: their rotation set first, so the marks are drawn on them as they're shown.)
  for (const it of items) if (it.type === 'rotate' && pages[it.page]) pages[it.page].setRotation(lib.degrees((pages[it.page].getRotation().angle + it.turn) % 360));
  for (const it of items) {
    const page = pages[it.page];
    if (!page || it.type === 'rotate' || it.type === 'pages') continue;
    const info = pageInfoFromLib(page);
    const rot = lib.degrees(info.rotate);
    const color = it.color ? hexToRgb(lib, it.color) : undefined;
    if (it.type === 'text') {
      const { h } = displaySize(info);
      textLines(it).forEach((line, i) => {
        if (!line) return;
        const enc = encodable(font, line);
        replacedChars += enc.replaced;
        const at = toPdf(info, it.u, it.v + ((ASCENT + i * LINE_HEIGHT) * it.size) / h);
        page.drawText(enc.text, { x: at.x, y: at.y, size: it.size, font, color, rotate: rot });
      });
    } else if (STROKED.has(it.type)) {
      const thickness = it.width ?? it.size * 0.14;
      const lines = strokeLines(it, info);
      for (const pts of lines) {
        const q = pts.map(([u, v]) => toPdf(info, u, v));
        if (q.length === 1) q.push({ x: q[0].x + 0.01, y: q[0].y });
        for (let j = 1; j < q.length; j++) {
          page.drawLine({ start: q[j - 1], end: q[j], thickness, color, lineCap: lib.LineCapStyle.Round });
        }
      }
    } else if (it.type === 'image') {
      // (Its display bottom-left corner, turned with the page, as text is.)
      const { w, h } = displaySize(info);
      const u0 = Math.min(it.u1, it.u2); const v1 = Math.max(it.v1, it.v2);
      const at = toPdf(info, u0, v1);
      page.drawImage(await embed(it.src), { x: at.x, y: at.y, width: Math.abs(it.u2 - it.u1) * w, height: Math.abs(it.v2 - it.v1) * h, rotate: rot });
    } else if (RECT_STYLE[it.type]) {
      const s = RECT_STYLE[it.type](it);
      const a = toPdf(info, it.u1, it.v1); const b = toPdf(info, it.u2, it.v2);
      page.drawRectangle({
        x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(b.x - a.x), height: Math.abs(b.y - a.y),
        ...(s.fill ? { color: hexToRgb(lib, s.fill), opacity: s.opacity } : {}),
        ...(s.stroke ? { borderColor: hexToRgb(lib, s.stroke), borderWidth: it.width ?? 1.5 } : {}),
      });
    }
  }
  // (Pages in their order, some taken out, or only those picked: copied, as they are, into a PDF of their own.)
  const order = pageOrder(items, pages.length); const keep = only ? only.map((i) => order[i]).filter((i) => i != null) : order;
  if (keep.length !== pages.length || keep.some((v, i) => v !== i)) {
    const out = await lib.PDFDocument.create();
    for (const pg of await out.copyPages(doc, keep)) out.addPage(pg);
    return { bytes: await out.save(), replacedChars, pages: keep.length };
  }
  return { bytes: await doc.save(), replacedChars, pages: keep.length };
}
