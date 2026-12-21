// @ts-check
// 🔤 Text Removal, its tool on the photo. Once a photo is in, its text is found (text-find.js: letter-like shapes,
// each line checked by reading it, text-ocr.js) and suggested below the photo, each line with a picture of it and
// what it reads, highlighted on the photo in its own color (tap one there, or its card, to leave it in or take it
// out). Text the list missed: draw a line along it, and only its letters are taken (not the area drawn over). Then
// ✨ Remove text: just the letters' pixels are taken out and what's behind them rebuilt from around them (blemish.js,
// in a worker), all in one undo step.

import { el } from '../../lib/dom.js';
import { strokeMask, strokeShape } from './cleanup.js';
import { zoneKey } from '../../lib/adjust.js';
import { idb } from '../../lib/idb.js';

const EXAMPLES_KEY = 'textrm.examples'; // the example crops: [{ id, name, blob }] (kept on the phone, for every photo)

const COLORS = [[255, 45, 149], [56, 189, 248], [52, 211, 153], [251, 191, 36], [167, 139, 250], [248, 113, 113]];

/**
 * The tool. env: { source(), pixels(), state(), commit(next), makePatch(p, w, h), overlayToSource(x, y),
 * sourceToOverlayMatrix(), slider(opts), renderPanel(), schedule() }.
 */
export function textTool(env) {
  let on = false; let busy = false; let note = '';
  let pen = 6;             // the drawing line's radius, in screen px
  let drawMode = 'line';   // ✏️ 'line' (drawn along the text) or ⬚ 'box' (a box dragged around it)
  /** @type {any[]} */ let examples = []; // the example crops: { id, name, blob, url, feat (exampleFeatures), text (what it reads) }
  let examplesReady = loadExamples();
  /** @type {any[]} */ let found = [];   // suggestions: { id, text, mask, box, local, selected, drawn, color, zone, thumb }
  let reading = null;      // { of (the photo read), done, total } while it's being read
  let readOf = null;       // the photo it was read for
  let keepDrawn = false;   // (looking again at the same photo: what was drawn or boxed by hand stays)
  let seq = 0;

  // ---------- finding ----------

  async function findText() {
    const src = env.source(); if (!src || readOf === src) return;
    readOf = src; found = keepDrawn ? found.filter((f) => f.drawn) : []; keepDrawn = false; const my = ++seq;
    const w = src.width; const h = src.height;
    reading = { done: 0, total: 0 }; env.renderPanel();
    try {
      const [{ candidateLines, lineFromWords, lineMask }, { readCandidate }] = await Promise.all([import('./text-find.js'), import('./text-ocr.js')]);
      const px = env.pixels();
      await new Promise((r) => setTimeout(r, 30)); // (the panel says it's reading before the work starts)
      await examplesReady;
      const { likeExample, sameText } = await import('./text-find.js');
      const cands = candidateLines(px, w, h);
      if (my !== seq) return;
      // (With examples: each candidate compared with them first (color and shape); those like one are read first,
      // and need less to count as text.)
      const exs = examples.filter((e) => e.feat);
      for (const c of cands) {
        c.like = null;
        for (const [i, e] of exs.entries()) { const m = likeExample(px, w, c, e.feat); if (m.like && (!c.like || m.shape > c.like.shape)) c.like = { ...m, n: i + 1, ex: e }; }
      }
      cands.sort((a, b) => (b.like ? 1 : 0) - (a.like ? 1 : 0));
      reading.total = cands.length; env.renderPanel();
      for (const c of cands) {
        const words = await readCandidate(c, { min: c.like ? 2 : 3 });
        if (my !== seq || !on) return;
        reading.done++;
        const text = words.filter((q) => q.text).map((q) => q.text).join(' ');
        // (Reads as an example reads: like it, whatever it looked like.)
        const exText = exs.findIndex((e) => e.text && sameText(e.text, text));
        const like = c.like ? c.like.n : exText >= 0 ? exText + 1 : 0;
        const prefer = c.like?.ex.feat.lab ?? (exText >= 0 ? exs[exText].feat.lab : null);
        let ln = null;
        if (words.length) ln = lineFromWords(px, w, h, words, { text, prefer });
        // (Not read, but very like an example (its color and its letters' shapes): the letters as found.)
        else if (c.like && c.like.dE < 15 && c.like.shape > 0.55) ln = { ...c.like.part, words: [{ text: '', conf: 0, box: c.like.part.box }] };
        const m = ln?.seed ? lineMask(px, w, h, ln) : null;
        if (m) add({ text: text || `Like example ${like}`, mask: m.mask, box: m.box, drawn: false, like });
        env.renderPanel(); env.schedule();
      }
      found.sort((a, b) => (a.drawn ? 1 : 0) - (b.drawn ? 1 : 0) || (b.like ? 1 : 0) - (a.like ? 1 : 0)); found.forEach((f, i) => { f.n = i + 1; });
      note = found.length ? '' : 'No text found in this photo. If there is some, draw a line along it.';
    } catch (e) { note = `Couldn't read the photo: ${e.message}. Draw a line along text to take it off.`; } finally { if (my === seq) { reading = null; env.renderPanel(); env.schedule(); } }
  }

  /** A suggestion added: its mask kept as just its box, its highlight and its little picture made. */
  function add({ text, mask, box, drawn, like = 0 }) {
    const w = env.source().width; const bw = box.x1 - box.x0; const bh = box.y1 - box.y0;
    const local = new Uint8Array(bw * bh); for (let y = 0; y < bh; y++) local.set(mask.subarray((box.y0 + y) * w + box.x0, (box.y0 + y) * w + box.x1), y * bw);
    const color = COLORS[found.length % COLORS.length];
    const zone = document.createElement('canvas'); zone.width = bw; zone.height = bh;
    const zx = /** @type {CanvasRenderingContext2D} */ (zone.getContext('2d')); const d = zx.createImageData(bw, bh);
    for (let i = 0; i < bw * bh; i++) if (local[i]) d.data.set([...color, 210], i * 4);
    zx.putImageData(d, 0, 0);
    // (Its picture: the photo there, a little room around it.)
    const pad = Math.round(bh * 0.4); const px = env.pixels(); const H = env.source().height;
    const tx0 = Math.max(0, box.x0 - pad); const ty0 = Math.max(0, box.y0 - pad); const tx1 = Math.min(w, box.x1 + pad); const ty1 = Math.min(H, box.y1 + pad);
    const t = document.createElement('canvas'); t.width = tx1 - tx0; t.height = ty1 - ty0;
    const tx = /** @type {CanvasRenderingContext2D} */ (t.getContext('2d')); const td = tx.createImageData(t.width, t.height);
    for (let y = 0; y < t.height; y++) for (let x = 0; x < t.width; x++) { const i = ((ty0 + y) * w + tx0 + x) * 4; td.data.set([px[i], px[i + 1], px[i + 2], 255], (y * t.width + x) * 4); }
    tx.putImageData(td, 0, 0);
    found.push({ id: `t${found.length + 1}`, n: found.length + 1, text, local, box, selected: true, drawn, like, color, zone, thumb: t });
  }

  // ---------- on the photo ----------

  /** A tap on a suggestion (its letters, near enough) leaves it in or takes it out; a line drawn finds the letters under it. */
  async function stroke(st) {
    const src = env.source(); if (!src || busy) return;
    const w = src.width; const h = src.height;
    const pts = st.pts.map(([x, y]) => env.overlayToSource(x, y));
    const [ax, ay] = env.overlayToSource(st.pts[0][0], st.pts[0][1]); const [bx, by] = env.overlayToSource(st.pts[0][0] + st.r, st.pts[0][1]);
    const r = Math.max(1.5, Math.hypot(bx - ax, by - ay));
    if (strokeShape(pts, Math.max(r, 6)) === 'tap' && !(st.rect && Math.hypot(pts.at(-1)[0] - pts[0][0], pts.at(-1)[1] - pts[0][1]) > 8)) {
      const [x, y] = pts[0]; const reach = Math.max(6, r * 2);
      const hit = found.find((f) => x >= f.box.x0 - reach && x < f.box.x1 + reach && y >= f.box.y0 - reach && y < f.box.y1 + reach);
      if (hit) { hit.selected = !hit.selected; note = hit.selected ? `“${hit.text || 'Drawn text'}” will be taken off.` : `“${hit.text || 'Drawn text'}” stays.`; env.renderPanel(); env.schedule(); return; }
      note = 'That isn\'t on text found. Tap a highlighted line, or draw a line along text to find its letters.'; env.renderPanel(); return;
    }
    if (st.rect) { await boxed(pts, w, h); return; }
    const m = strokeMask(pts, r, w, h);
    if (!m.box) return;
    busy = true; note = 'Finding the letters under your line…'; env.renderPanel();
    try {
      const { textUnder, lineMask } = await import('./text-find.js');
      const px = env.pixels();
      const ln = textUnder(px, w, h, m.mask, m.box, r);
      const mm = ln ? lineMask(px, w, h, ln) : null;
      if (!mm) { note = 'No letters found under that line. Draw right along the text (or use 🩹 Blemish for a mark that isn\'t text).'; return; }
      add({ text: '', mask: mm.mask, box: mm.box, drawn: true });
      const f = found[found.length - 1]; f.text = `${ln.letters} letter${ln.letters === 1 ? '' : 's'} you drew over`;
      note = `Found ${ln.letters} letter${ln.letters === 1 ? '' : 's'} under your line (only those, not the area): added to the list, ready to take off.`;
    } catch (e) { note = `Couldn't look there: ${e.message}`; } finally { busy = false; env.renderPanel(); env.schedule(); }
  }

  /** A box dragged around text (from where the finger went down to where it lifted): the letters in it, not the box. */
  async function boxed(pts, w, h) {
    const [[ax, ay], [bx, by]] = [pts[0], pts.at(-1)];
    const box = { x0: Math.max(0, Math.floor(Math.min(ax, bx))), y0: Math.max(0, Math.floor(Math.min(ay, by))), x1: Math.min(w, Math.ceil(Math.max(ax, bx))), y1: Math.min(h, Math.ceil(Math.max(ay, by))) };
    if (box.x1 - box.x0 < 8 || box.y1 - box.y0 < 6) { note = 'Drag a box all the way around the text.'; env.renderPanel(); return; }
    busy = true; note = 'Finding the letters in your box…'; env.renderPanel();
    try {
      const [{ textInBox, lineMask }, { readAs }] = await Promise.all([import('./text-find.js'), import('./text-ocr.js')]);
      await examplesReady;
      const px = env.pixels();
      const ln = textInBox(px, w, h, box, { prefer: examples.find((e) => e.feat)?.feat.lab ?? null });
      const mm = ln ? lineMask(px, w, h, ln) : null;
      if (!mm) { note = 'No letters found in that box. Drag it snugly around the text (or use 🩹 Blemish for a mark that isn\'t text).'; return; }
      add({ text: `${ln.letters} letter${ln.letters === 1 ? '' : 's'} in your box`, mask: mm.mask, box: mm.box, drawn: true });
      const f = found[found.length - 1];
      note = `Found ${ln.letters} letter${ln.letters === 1 ? '' : 's'} in your box (only those, not the box): added to the list, ready to take off.`;
      // (And what it reads, for its card, when it reads as anything.)
      readAs(ln).then((t) => { if (t && found.includes(f)) { f.read = t; env.renderPanel(); } }).catch(() => {});
    } catch (e) { note = `Couldn't look there: ${e.message}`; } finally { busy = false; env.renderPanel(); env.schedule(); }
  }

  // ---------- examples of the text ----------

  /** The example crops kept on the phone, each looked at (its letters' color and shape) and read. */
  async function loadExamples() {
    let list = []; try { list = (await idb.get(EXAMPLES_KEY)) ?? []; } catch { list = []; }
    examples = [];
    for (const e of list) examples.push(await studyExample(e));
    if (on && env.source()) env.renderPanel();
  }
  async function studyExample(e) {
    const out = { ...e, url: URL.createObjectURL(e.blob), feat: null, text: '' };
    try {
      const bmp = await createImageBitmap(e.blob); const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
      const x = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d', { willReadFrequently: true })); x.drawImage(bmp, 0, 0); bmp.close?.();
      const { exampleFeatures } = await import('./text-find.js');
      out.feat = exampleFeatures(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
      if (out.feat) { const { readAs } = await import('./text-ocr.js'); out.text = await readAs(out.feat.line).catch(() => ''); }
    } catch { out.feat = null; }
    return out;
  }
  /** Example crops added (from the files picked): made no bigger than they need be, kept, looked at, and the photo looked at again with them. */
  async function addExamples(files) {
    for (const file of files) {
      try {
        const bmp = await createImageBitmap(file); const k = Math.min(1, 600 / Math.max(bmp.width, bmp.height));
        const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
        c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); bmp.close?.();
        const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
        examples.push(await studyExample({ id: `x${Date.now()}${Math.random().toString(36).slice(2, 6)}`, name: file.name || 'Example', blob }));
      } catch { note = `Couldn't open ${file.name || 'that file'}.`; }
    }
    examples = examples.slice(-12);
    await saveExamples();
    const bad = examples.filter((e) => !e.feat).length;
    note = bad ? 'No letters could be told apart in one of the examples: crop it closer around the text.' : 'Looking at the photo again with your examples…';
    lookAgain();
  }
  async function saveExamples() { try { await idb.set(EXAMPLES_KEY, examples.map(({ id, name, blob }) => ({ id, name, blob }))); } catch { /* storage full or off */ } }
  function removeExample(id) { const e = examples.find((q) => q.id === id); if (e?.url) URL.revokeObjectURL(e.url); examples = examples.filter((q) => q.id !== id); saveExamples(); lookAgain(); }
  /** The photo looked at again (the examples changed): what was drawn or boxed by hand is kept. */
  function lookAgain() { keepDrawn = !!env.source(); readOf = null; seq++; reading = null; env.renderPanel(); }

  function draw(ctx, dpr) {
    if (!found.length) return;
    const T = env.sourceToOverlayMatrix(); if (!T) return;
    ctx.save(); ctx.setTransform(...T); ctx.imageSmoothingEnabled = false;
    for (const f of found) { ctx.globalAlpha = f.selected ? 0.85 : 0.3; ctx.drawImage(f.zone, f.box.x0, f.box.y0); }
    ctx.restore();
    // (Each one's number, beside it.)
    ctx.save(); ctx.font = `700 ${12 * dpr}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const f of found) {
      const x = f.box.x0; const y = f.box.y0; const px = T[0] * x + T[2] * y + T[4]; const py = T[1] * x + T[3] * y + T[5];
      const R = 9 * dpr; const cx = Math.max(R, px - R * 0.4); const cy = Math.max(R, py - R * 0.4);
      ctx.globalAlpha = f.selected ? 1 : 0.55; ctx.fillStyle = `rgb(${f.color.join(',')})`; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0b1220'; ctx.fillText(String(f.n), cx, cy + 0.5);
    }
    ctx.restore();
  }

  // ---------- taking it off ----------

  let worker = null; let wseq = 0; const waiting = new Map();
  function fillAll(rgba, w, h, many) {
    if (worker === null) {
      try {
        worker = new Worker(new URL('./blemish-worker.js', import.meta.url), { type: 'module' });
        worker.onmessage = (e) => { const q = waiting.get(e.data.seq); if (!q) return; waiting.delete(e.data.seq); if (e.data.error) q.reject(new Error(e.data.error)); else q.resolve(e.data.patches); };
        worker.onerror = () => { for (const q of waiting.values()) q.fallback(); waiting.clear(); worker?.terminate(); worker = false; };
      } catch { worker = false; }
    }
    const here = async () => {
      const { blemishFill } = await import('./blemish.js'); const px = Uint8ClampedArray.from(rgba); const out = [];
      for (const { local, box } of many) {
        const mask = new Uint8Array(w * h); const bw = box.x1 - box.x0;
        for (let y = box.y0; y < box.y1; y++) mask.set(local.subarray((y - box.y0) * bw, (y - box.y0 + 1) * bw), y * w + box.x0);
        const p = blemishFill(px, w, h, mask, box); out.push(p);
        if (p) for (let y = 0; y < p.ph; y++) for (let x = 0; x < p.pw; x++) { const k = (y * p.pw + x) * 4; if (!p.rgba[k + 3]) continue; const i = ((p.y0 + y) * w + p.x0 + x) * 4; px[i] = p.rgba[k]; px[i + 1] = p.rgba[k + 1]; px[i + 2] = p.rgba[k + 2]; }
      }
      return out;
    };
    if (!worker) return here();
    return new Promise((resolve, reject) => {
      const n = ++wseq; waiting.set(n, { resolve, reject, fallback: () => here().then(resolve, reject) });
      worker.postMessage({ seq: n, rgba: Uint8ClampedArray.from(rgba), w, h, many: many.map((f) => ({ local: f.local, box: f.box })) });
    });
  }

  async function removeSelected() {
    const src = env.source(); const pick = found.filter((f) => f.selected); if (!src || !pick.length || busy) return;
    const w = src.width; const h = src.height;
    busy = true; note = `Taking off ${pick.length === 1 ? 'the text' : `${pick.length} lines of text`} and rebuilding what's behind…`; env.renderPanel(); env.schedule();
    try {
      const patches = (await fillAll(env.pixels(), w, h, pick)).filter(Boolean);
      if (!on) return;
      if (!patches.length) { note = 'Nothing could be filled there.'; return; }
      const s = env.state();
      env.commit({ ...s, patches: [...(s.patches ?? []), ...patches.map((p) => env.makePatch(p, w, h))] });
      found = found.filter((f) => !f.selected); found.forEach((f, i) => { f.n = i + 1; });
      note = `Done: just the letters were taken off and what's behind them rebuilt. Hold ◑ Before to compare; Undo brings the text back.`;
    } catch (e) { note = `Couldn't take it off: ${e.message}`; } finally { busy = false; env.renderPanel(); env.schedule(); }
  }

  // ---------- the panel ----------

  function panel() {
    findText();
    const title = (n, icon, text, sub = '') => el('div', { class: 'step-title' }, el('span', { class: 'step-n', text: String(n) }), el('span', { 'aria-hidden': 'true', text: icon }), el('strong', { text }), sub ? el('span', { class: 'muted small', text: sub }) : null);
    const picked = found.filter((f) => f.selected).length;
    const cards = found.map((f) => {
      const img = el('img', { src: (f.url ??= f.thumb.toDataURL('image/png')), alt: '' });
      return el('button', { type: 'button', class: `tx-card${f.selected ? ' active' : ''}`, 'aria-pressed': String(f.selected), 'aria-label': `${f.n}: ${f.text || 'text you drew over'}${f.selected ? ', will be taken off' : ', stays'}`,
        onclick: () => { f.selected = !f.selected; env.renderPanel(); env.schedule(); } },
      el('span', { class: 'tx-n', style: { background: `rgb(${f.color.join(',')})` }, text: String(f.n) }),
      el('span', { class: 'tx-thumb' }, img),
      el('span', { class: 'tx-text' }, el('strong', { text: f.drawn ? (f.read ? `“${f.read}”` : f.text.includes('box') ? '⬚ Boxed' : '✏️ Drawn') : `“${f.text}”` }), el('span', { class: 'small muted', text: [f.like ? `🧩 Like example ${f.like}` : '', f.drawn ? f.text : f.selected ? 'Will be taken off' : 'Stays'].filter(Boolean).join(' · ') })),
      el('span', { class: 'tx-check', 'aria-hidden': 'true', text: f.selected ? '✓' : '' }));
    });
    const status = reading ? (reading.total ? `Reading the photo for text… ${reading.done} of ${reading.total}` : 'Looking for text…') : found.length ? `${found.length} found · tap to leave one in` : env.state().patches?.length ? 'All taken off' : 'None found';
    return [
      el('div', { class: 'tx-found', role: 'group', 'aria-label': 'Text found' },
        title(2, '🔎', 'Text found', status),
        found.length ? el('div', { class: 'tx-cards' }, ...cards) : null,
        found.length > 1 ? el('div', { class: 'chips' },
          el('button', { type: 'button', class: 'chip', text: '☑ All', onclick: () => { found.forEach((f) => { f.selected = true; }); env.renderPanel(); env.schedule(); } }),
          el('button', { type: 'button', class: 'chip', text: '☐ None', onclick: () => { found.forEach((f) => { f.selected = false; }); env.renderPanel(); env.schedule(); } })) : null,
        found.length ? zoneKey([['#ff2d95', 'Bright: will be taken off'], ['rgba(255,45,149,.3)', 'Faint: stays']]) : null),
      el('div', { class: 'tx-draw', role: 'group', 'aria-label': 'Draw over text' },
        title(3, drawMode === 'box' ? '⬚' : '✏️', 'Or mark text it missed', 'only its letters are taken'),
        el('div', { class: 'segmented', role: 'tablist', 'aria-label': 'How to mark it' },
          ...[['line', '✏️ Draw along'], ['box', '⬚ Box around']].map(([id, label]) => el('button', { type: 'button', role: 'tab', class: `seg${drawMode === id ? ' active' : ''}`, 'aria-selected': String(drawMode === id), text: label, onclick: () => { drawMode = id; note = id === 'box' ? 'Drag a box around the text: the letters in it are found, not the whole box.' : 'Draw a line along the text: the letters it touches are found, each whole.'; env.renderPanel(); } }))),
        el('p', { class: 'small muted', text: drawMode === 'box' ? 'Drag from one corner of the text to the other. Only the letters inside your box are taken, not the box: the background in it stays.' : 'Draw a line along it (or circle it). Only the letters under your line are found and taken, not the area you draw over.' }),
        drawMode === 'line' ? env.slider({ min: 2, max: 30, value: pen, label: 'Text pen size', title: 'Pen size', icon: '✏️', low: 'Fine', high: 'Thick', onInput: (v) => { pen = v; }, onChange: () => {} }) : null),
      examplesPanel(),
      note ? el('p', { class: `small ${busy ? 'muted' : 'ok-text'}`, 'aria-live': 'polite', text: note }) : null,
      el('div', { class: 'tx-go', role: 'group', 'aria-label': 'Remove' },
        title(4, '✨', 'Remove'),
        el('button', { type: 'button', class: 'btn primary', text: picked ? `✨ Remove text (${picked})` : '✨ Remove text', disabled: !picked || busy, onclick: removeSelected })),
    ].filter(Boolean);
  }

  /** 🧩 Examples: crops of the text to look for (a watermark, a logo's words, a caption style), kept on the phone. */
  function examplesPanel() {
    const input = el('input', { type: 'file', accept: 'image/*', multiple: true, class: 'visually-hidden', id: 'tx-ex-file' });
    input.addEventListener('change', () => { const files = [...input.files]; input.value = ''; if (files.length) { note = 'Looking at your examples…'; env.renderPanel(); addExamples(files); } });
    return el('div', { class: 'tx-examples', role: 'group', 'aria-label': 'Examples of the text' },
      el('div', { class: 'step-title' }, el('span', { 'aria-hidden': 'true', text: '🧩' }), el('strong', { text: 'Examples of the text' }), el('span', { class: 'muted small', text: examples.length ? `${examples.length} · used for every photo` : 'optional' })),
      el('p', { class: 'small muted', text: 'Add crops of text like what you want gone (a watermark, a caption, a logo\'s words, from this photo or others). Text that looks like them (its color, its letters\' shapes) or reads the same is found even where it\'s hard to read, and listed first.' }),
      examples.length ? el('div', { class: 'tx-ex-list' }, ...examples.map((e, i) => el('div', { class: `tx-ex${e.feat ? '' : ' bad'}` },
        el('img', { src: e.url, alt: `Example ${i + 1}` }),
        el('span', { class: 'small' }, el('strong', { text: `${i + 1}` }), ' ', e.text ? `“${e.text}”` : e.feat ? 'Letters found' : 'No letters found: crop closer'),
        el('button', { type: 'button', class: 'icon-btn small-btn', 'aria-label': `Remove example ${i + 1}`, text: '✕', onclick: () => removeExample(e.id) })))) : null,
      el('label', { class: 'btn', for: 'tx-ex-file', text: '＋ Add example crops' }), input);
  }

  /** The step it's on (the Vault's Editor), and what to do now. */
  function step() {
    if (!env.source()) return ['photo', ''];
    if (busy) return ['remove', 'Taking off the letters and rebuilding what\'s behind them from around them…'];
    if (reading) return ['find', 'Reading the photo for text (on this phone): each line found is listed below the photo as it\'s read.'];
    if (found.length) return ['choose', 'The text found is highlighted and listed below the photo: tap any to leave it in, draw along any it missed, then ✨ Remove text.'];
    if (env.state().patches?.length) return ['save', 'Hold ◑ Before to compare with the photo as it was; Done saves it. Draw along any text left to take it off too.'];
    return ['choose', 'No text found: draw a line along any text to find its letters.'];
  }

  return {
    get on() { return on; },
    get busy() { return busy; },
    start() { on = true; },
    stop() { on = false; note = ''; found = []; readOf = null; reading = null; seq++; import('./text-ocr.js').then((m) => m.stopReading()).catch(() => {}); },
    /** A stroke starting at `pt` (overlay px; `k` overlay px per screen px): a thin pen. */
    strokeAt(pt, k) { return drawMode === 'box' ? { pts: [pt], r: 2 * k, rect: true } : { pts: [pt], r: pen * k }; },
    stroke,
    draw,
    panel,
    step,
  };
}
