// @ts-check
// 🩹 Blemish, its tool on the photo: tap a spot, or drag across an area (text, a logo, a mark), and let go: what
// stands out there is found and filled from the photo around it (blemish.js, in a worker), as one undo step.
// Its own state; the editor hands it what it needs of the photo and the page (`env`, as for Reverse Fill).

import { el } from '../../lib/dom.js';
import { strokeMask } from './cleanup.js';
import { zoneKey } from '../../lib/adjust.js';

/**
 * The tool. env: { source(), pixels(), state(), commit(next), makePatch(p, w, h), overlayToSource(x, y),
 * sourceToOverlayMatrix(), slider(opts), renderPanel(), schedule() }.
 */
export function blemishTool(env) {
  let on = false; let busy = false; let note = '';
  let size = 9;             // the brush's radius, in screen px (a fine line: cover just what should go)
  let snap = true;          // 🎯 Snap to the spot: only what stands out in the stroke (else the whole stroke)
  let working = null;       // the stroke being fixed: { canvas, box } (a pink, striped overlay while it works)
  let fixed = 0;            // spots fixed on this photo
  let stripes = 0; let anim = 0;

  // ---------- off the page's thread ----------
  let worker = null; let seq = 0; const waiting = new Map();
  async function fixOff(rgba, w, h, stroke, box, r) {
    if (worker === null) {
      try {
        worker = new Worker(new URL('./blemish-worker.js', import.meta.url), { type: 'module' });
        worker.onmessage = (e) => { const q = waiting.get(e.data.seq); if (!q) return; waiting.delete(e.data.seq); if (e.data.error) q.reject(new Error(e.data.error)); else q.resolve(e.data); };
        worker.onerror = () => { for (const q of waiting.values()) q.fallback(); waiting.clear(); worker?.terminate(); worker = false; };
      } catch { worker = false; }
    }
    const here = async () => {
      const { spotMask, blemishFill } = await import('./blemish.js');
      const spot = spotMask(rgba, w, h, stroke, box, { r, snap });
      return { p: spot ? blemishFill(rgba, w, h, spot.mask, spot.box) : null, snapped: !!spot?.snapped };
    };
    if (!worker) return here();
    return new Promise((resolve, reject) => {
      const n = ++seq;
      waiting.set(n, { resolve, reject, fallback: () => here().then(resolve, reject) });
      worker.postMessage({ seq: n, rgba: Uint8ClampedArray.from(rgba), w, h, stroke, box, r, snap });
    });
  }

  /** The stroke drawn (overlay px, `r` its radius there): the spot under it found and filled. */
  async function stroke(st) {
    const src = env.source(); if (!src || busy) return;
    const w = src.width; const h = src.height;
    const pts = st.pts.map(([x, y]) => env.overlayToSource(x, y));
    const [ax, ay] = env.overlayToSource(st.pts[0][0], st.pts[0][1]); const [bx, by] = env.overlayToSource(st.pts[0][0] + st.r, st.pts[0][1]);
    const r = Math.max(2, Math.hypot(bx - ax, by - ay));
    const m = strokeMask(pts, r, w, h);
    if (!m.box) { note = 'That was off the photo: tap or drag on it.'; env.renderPanel(); return; }
    busy = true; working = { canvas: tint(m.mask, m.box, w), box: m.box };
    note = snap ? 'Finding what stands out there and filling it from around it…' : 'Filling it from around it…';
    env.renderPanel(); pulse();
    try {
      const { p, snapped } = await fixOff(env.pixels(), w, h, m.mask, m.box, r);
      if (!on) return;
      if (!p) { note = 'Nothing to fill there (too close to the edge, or too little around it to copy from).'; return; }
      const s = env.state();
      env.commit({ ...s, patches: [...(s.patches ?? []), env.makePatch(p, w, h)] });
      fixed++;
      note = `${snapped ? 'Gone: just what stood out there was taken, and' : 'Gone: the area was'} filled from the photo around it. Hold ◑ Before to compare; Undo takes it back.`;
    } catch (e) { note = `Couldn't fix it: ${e.message}`; } finally { busy = false; working = null; cancelAnimationFrame(anim); env.renderPanel(); env.schedule(); }
  }

  /** The stroke's area, pink, as a canvas over its box (shown striped while it's worked on). */
  function tint(mask, box, w) {
    const bw = box.x1 - box.x0; const bh = box.y1 - box.y0;
    const c = document.createElement('canvas'); c.width = bw; c.height = bh;
    const x = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')); const d = x.createImageData(bw, bh);
    for (let y = 0; y < bh; y++) for (let i = 0; i < bw; i++) if (mask[(box.y0 + y) * w + box.x0 + i]) d.data.set([255, 45, 149, 255], (y * bw + i) * 4);
    x.putImageData(d, 0, 0);
    return c;
  }
  function pulse() { cancelAnimationFrame(anim); const tick = () => { stripes = (stripes + 0.6) % 16; env.schedule(); if (busy) anim = requestAnimationFrame(tick); }; anim = requestAnimationFrame(tick); }

  function draw(ctx) {
    if (!working) return;
    const T = env.sourceToOverlayMatrix(); if (!T) return;
    // The area being fixed: pink, with light stripes moving across it (inside its shape) while it works.
    const c = working.canvas; const fx = (working.frame ??= document.createElement('canvas'));
    fx.width = c.width; fx.height = c.height; const x = /** @type {CanvasRenderingContext2D} */ (fx.getContext('2d'));
    x.drawImage(c, 0, 0); x.globalCompositeOperation = 'source-atop'; x.strokeStyle = 'rgba(255,255,255,.55)';
    x.lineWidth = Math.max(2, Math.round(Math.max(c.width, c.height) / 60)); const gap = x.lineWidth * 4;
    for (let s0 = -c.height + (stripes / 16) * gap; s0 < c.width; s0 += gap) { x.beginPath(); x.moveTo(s0, c.height); x.lineTo(s0 + c.height, 0); x.stroke(); }
    ctx.save(); ctx.setTransform(...T); ctx.globalAlpha = 0.55; ctx.imageSmoothingEnabled = false;
    ctx.drawImage(fx, working.box.x0, working.box.y0); ctx.restore();
  }

  function panel() {
    const title = (n, icon, text, sub = '') => el('div', { class: 'step-title' }, el('span', { class: 'step-n', text: String(n) }), el('span', { 'aria-hidden': 'true', text: icon }), el('strong', { text }), sub ? el('span', { class: 'muted small', text: sub }) : null);
    return [
      el('p', { class: 'small muted ed-clean-hint', text: 'Blemish: tap a spot, or drag across text, a logo, a mark or a stain, and let go. It\'s taken out and the space is rebuilt from the photo around it, its texture, light and lines carried through. All on this phone.' }),
      el('div', { class: 'bl-mark', role: 'group', 'aria-label': 'Mark the spot' },
        title(2, '🩹', 'Tap or drag across it', fixed ? `${fixed} fixed` : ''),
        env.slider({ min: 3, max: 45, value: size, label: 'Blemish brush size', title: 'Brush size', icon: '🖌', low: 'A speck', high: 'A wide stroke', help: 'How wide a tap or a drag covers. Cover what you want gone, with a little to spare.', onInput: (v) => { size = v; }, onChange: () => {} }),
        el('div', { class: 'chips' },
          el('button', { type: 'button', class: `chip${snap ? ' active' : ''}`, 'aria-pressed': String(snap), text: '🎯 Snap to the spot',
            onclick: () => { snap = !snap; note = snap ? 'Only what stands out in your stroke is taken (text, a logo), following it past the stroke a little; the rest stays as it is.' : 'All of your stroke is taken and rebuilt.'; env.renderPanel(); } })),
        zoneKey([['#ff2d95', busy ? 'Being fixed now' : 'Your stroke, while you draw it']])),
      note ? el('p', { class: `small ${busy ? 'muted' : 'ok-text'}`, 'aria-live': 'polite', text: note }) : null,
    ].filter(Boolean);
  }

  /** The step it's on (the Vault's Editor), and what to do now. */
  function step() {
    if (!env.source()) return ['photo', ''];
    if (busy) return ['check', 'Working: what stands out there is taken out and the space rebuilt from around it.'];
    if (env.state().patches?.length) return ['save', 'Hold ◑ Before to compare with the photo as it was; Done saves it. Tap or drag across anything else to fix it too.'];
    return ['mark', 'Tap a spot, or drag across text or a mark, and let go: it\'s taken out and filled from around it.'];
  }

  return {
    get on() { return on; },
    get busy() { return busy; },
    start() { on = true; },
    stop() { on = false; note = ''; working = null; fixed = 0; },
    /** A stroke starting at `pt` (overlay px; `k` overlay px per screen px): a brush of the chosen size. */
    strokeAt(pt, k) { return { pts: [pt], r: size * k }; },
    stroke,
    draw,
    panel,
    step,
  };
}
