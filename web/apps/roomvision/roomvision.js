// 🛋️ RoomVision: furnish an apartment on its floorplan. Add a 2D floorplan (a photo, a screenshot or a PDF), set its
// scale once (draw along a wall you know the length of), then add furniture, counters and appliances in their standard
// sizes from the catalog (any size can be changed), drag them into place, turn them (a handle, snapped to 15°, or 90° at
// a tap), and see what fits: pieces in each other's way turn red, edges line up with their neighbours, dining tables
// show the room their chairs need, doors their swing. 📐 measures anything. Several layouts per plan (try the bed on the
// other wall); several plans. Kept on this phone; 💾 saves a picture of it. roomvision-core.js: the rules;
// roomvision-draw.js: how each piece looks from above.

import { css, el } from '../../lib/dom.js';
import { idb } from '../../lib/idb.js';
import * as R from './roomvision-core.js';
import { shapeSVG, CAT_FILL, esc } from './roomvision-draw.js';

css(new URL('./roomvision.css', import.meta.url));

const LIST = 'roomvision.plans';
const IMG = (id) => `roomvision.img.${id}`;
const NS = 'http://www.w3.org/2000/svg';
const COLORS = ['', '#fecaca', '#fed7aa', '#fde68a', '#bbf7d0', '#a5f3fc', '#bfdbfe', '#ddd6fe', '#fbcfe8', '#d6d3d1'];
/** The look of the drawing, inside the SVG itself (so a saved picture keeps it). */
const SVG_STYLE = `
.rv-body{fill:var(--rv-fill,#e5e7eb);stroke:#1f2937;stroke-width:var(--rv-sw,1.2)}
.rv-part{fill:rgba(0,0,0,.12);stroke:#1f2937;stroke-width:var(--rv-sw,1.2)}
.rv-soft{fill:#fff;stroke:#1f2937;stroke-width:calc(var(--rv-sw,1.2)*.7)}
.rv-inner{fill:none;stroke:rgba(0,0,0,.35);stroke-width:calc(var(--rv-sw,1.2)*.7)}
.rv-line{fill:none;stroke:#1f2937;stroke-width:calc(var(--rv-sw,1.2)*.8)}
.rv-faint{fill:none;stroke:rgba(0,0,0,.3);stroke-width:calc(var(--rv-sw,1.2)*.6)}
.rv-dark{fill:#374151}
.rv-basin{fill:#f8fafc;stroke:#1f2937;stroke-width:calc(var(--rv-sw,1.2)*.8)}
.rv-burner{fill:none;stroke:#1f2937;stroke-width:var(--rv-sw,1.2)}
.rv-rug{fill:var(--rv-fill,#fde68a);fill-opacity:.55;stroke:#92400e;stroke-width:var(--rv-sw,1.2)}
.rv-rug-in{fill:none;stroke:#92400e;stroke-dasharray:calc(var(--rv-sw,1.2)*3);stroke-width:calc(var(--rv-sw,1.2)*.6)}
.rv-pot{fill:#d6d3d1;stroke:#57534e;stroke-width:var(--rv-sw,1.2)}
.rv-leaf{fill:#4ade80;stroke:#166534;stroke-width:calc(var(--rv-sw,1.2)*.5)}
.rv-door{fill:none;stroke:#1f2937;stroke-width:calc(var(--rv-sw,1.2)*2)}
.rv-swing{fill:none;stroke:#1f2937;stroke-dasharray:calc(var(--rv-sw,1.2)*3);stroke-width:calc(var(--rv-sw,1.2)*.8)}
.rv-swing-area{fill:rgba(59,130,246,.08);stroke:none}
.rv-ghost{fill:rgba(255,255,255,.4);stroke:#6b7280;stroke-dasharray:calc(var(--rv-sw,1.2)*2);stroke-width:calc(var(--rv-sw,1.2)*.7)}
.rv-ghost-line{stroke:#6b7280;stroke-width:calc(var(--rv-sw,1.2)*.6)}
.rv-clash .rv-body,.rv-clash .rv-part{fill:#fca5a5;stroke:#b91c1c}
.rv-label{font:600 var(--rv-fs,12px) system-ui,sans-serif;fill:#111827;paint-order:stroke;stroke:rgba(255,255,255,.85);stroke-width:3px;text-anchor:middle;dominant-baseline:middle;pointer-events:none}
.rv-size{font:500 calc(var(--rv-fs,12px)*.85) system-ui,sans-serif;fill:#374151;paint-order:stroke;stroke:rgba(255,255,255,.85);stroke-width:3px;text-anchor:middle;dominant-baseline:middle;pointer-events:none}
`;

export function mount(host) {
  /** @type {any[]} */ let plans = [];
  let plan = null; let L = 0; let sel = ''; let tool = 'move'; let alive = true; let msg = '';
  let img = null; let imgUrl = '';    // the plan's picture (an object URL)
  let vb = { x: 0, y: 0, w: 1, h: 1 }; // the view (plan pixels)
  let draft = null;                    // a line being drawn: { a, b } (scale or measure)
  let measure = null;                  // the last measured line
  let guides = [];
  const root = el('div', { class: 'rv' }); host.append(root);
  const items = () => plan.layouts[L].items;
  const selected = () => items().find((i) => i.id === sel) ?? null;
  const unit = () => plan?.unit ?? 'ft';

  // ---------- keeping ----------
  let timer = 0;
  const save = () => { if (plan) plan.at = Date.now(); clearTimeout(timer); timer = setTimeout(() => idb.set(LIST, plans).catch(() => {}), 300); };
  async function load() { plans = ((await idb.get(LIST)) ?? []).map(R.normalPlan); draw(); }

  // ---------- adding a plan ----------
  const fileIn = el('input', { type: 'file', accept: 'image/*,application/pdf', class: 'visually-hidden', id: 'rv-file' });
  fileIn.addEventListener('change', async () => { const f = fileIn.files[0]; fileIn.value = ''; if (f) await addPlan(f); });
  async function addPlan(file) {
    msg = 'Opening the floorplan…'; draw();
    try {
      let blob = file;
      if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
        const { openPdf, renderPage, closePdf } = await import('../../lib/pdf-reader.js');
        const doc = await openPdf(file); const c = await renderPage(doc, 1, { dpi: 200, maxEdge: 3000 }); await closePdf(doc);
        blob = await new Promise((ok) => c.toBlob(ok, 'image/png'));
      }
      const bm = await createImageBitmap(blob);
      const p = R.normalPlan({ id: `p${Date.now().toString(36)}`, name: (file.name || 'Floorplan').replace(/\.[^.]+$/, '').slice(0, 40), w: bm.width, h: bm.height, at: Date.now() });
      bm.close?.();
      await idb.set(IMG(p.id), blob); plans.unshift(p); await idb.set(LIST, plans);
      msg = ''; await openPlan(p.id);
    } catch (e) { msg = `Couldn't open it: ${e.message}`; draw(); }
  }
  async function openPlan(id) {
    plan = plans.find((p) => p.id === id); L = 0; sel = ''; tool = plan.scale ? 'move' : 'scale'; measure = null; draft = null;
    const blob = await idb.get(IMG(id));
    if (imgUrl) URL.revokeObjectURL(imgUrl);
    imgUrl = blob ? URL.createObjectURL(blob) : ''; img = blob;
    fit(); draw();
  }

  // ---------- the view ----------
  const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'rv-svg'); svg.setAttribute('role', 'img');
  function fit() { if (!plan) return; const pad = Math.max(plan.w, plan.h) * 0.03; vb = { x: -pad, y: -pad, w: plan.w + pad * 2, h: plan.h + pad * 2 }; }
  const toPlan = (e) => { const m = svg.getScreenCTM(); if (!m) return { x: 0, y: 0 }; const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()); return { x: p.x, y: p.y }; };
  const pxPerScreen = () => vb.w / Math.max(1, svg.clientWidth || 1);

  /** The whole drawing (plan, pieces, lines) as SVG markup. `forExport`: without selection or handles. */
  function markup(forExport = false) {
    const s = plan.scale || 1; const sw = Math.max(0.6, forExport ? Math.max(plan.w, plan.h) / 900 : pxPerScreen() * 1.1);
    const fs = Math.max(6, forExport ? Math.max(plan.w, plan.h) / 70 : pxPerScreen() * 11);
    const clash = R.clashes(items(), s);
    // (On screen, the look comes from roomvision.css and the sizes are set from script: the app's CSP allows no inline
    // styles. A saved picture is its own document: it carries its style inside.)
    let out = forExport ? `<style>${SVG_STYLE}</style><g style="--rv-sw:${sw.toFixed(2)};--rv-fs:${fs.toFixed(1)}px">` : '<g>';
    if (!forExport) { svg.style.setProperty('--rv-sw', sw.toFixed(2)); svg.style.setProperty('--rv-fs', `${fs.toFixed(1)}px`); }
    out += `<image href="${forExport ? '__IMG__' : imgUrl}" x="0" y="0" width="${plan.w}" height="${plan.h}" preserveAspectRatio="none"/>`;
    if (plan.scale) {
      // (Rugs and door swings under the rest.)
      const order = [...items()].sort((a, b) => (R.FLAT.has(R.typeOf(b.type).shape) ? 1 : 0) - (R.FLAT.has(R.typeOf(a.type).shape) ? 1 : 0));
      for (const it of order) {
        const t = R.typeOf(it.type); const w = it.w * s; const d = it.d * s;
        const fill = it.color || CAT_FILL[t.cat] || '#e5e7eb';
        const name = it.label || t.name; const big = Math.min(w, d) > fs * 2.2 && w > fs * name.length * 0.45;
        const turn = ((it.rot % 360) + 360) % 360; const flip = turn > 90 && turn < 270 ? 180 : 0; // (text never upside down)
        out += `<g class="rv-item${clash.has(it.id) ? ' rv-clash' : ''}${!forExport && it.id === sel ? ' rv-sel' : ''}" data-id="${it.id}" transform="translate(${it.x.toFixed(1)} ${it.y.toFixed(1)}) rotate(${it.rot})" ${forExport ? `style="--rv-fill:${fill}"` : `data-fill="${fill}"`}>`
          + shapeSVG(t.shape, w, d, s)
          + (big ? `<g transform="rotate(${flip})"><text class="rv-label" y="${(-fs * 0.45).toFixed(1)}">${esc(name)}</text><text class="rv-size" y="${(fs * 0.65).toFixed(1)}">${esc(R.formatSize(it.w, it.d, unit()))}</text></g>` : '')
          + '</g>';
      }
    }
    if (!forExport) {
      const it = selected();
      if (it && plan.scale) {
        const c = R.corners(it, s); const top = { x: (c[0].x + c[1].x) / 2, y: (c[0].y + c[1].y) / 2 }; const r = (it.rot * Math.PI) / 180;
        const hx = top.x + Math.sin(r) * pxPerScreen() * 34; const hy = top.y - Math.cos(r) * pxPerScreen() * 34;
        out += `<polygon points="${c.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')}" class="rv-selbox"/>`;
        out += `<line x1="${top.x}" y1="${top.y}" x2="${hx}" y2="${hy}" class="rv-handle-line"/><circle cx="${hx}" cy="${hy}" r="${(pxPerScreen() * 12).toFixed(1)}" class="rv-handle" data-handle="rotate"/>`;
      }
      for (const g of guides) out += g.x != null ? `<line x1="${g.x}" y1="${vb.y}" x2="${g.x}" y2="${vb.y + vb.h}" class="rv-guide"/>` : `<line x1="${vb.x}" y1="${g.y}" x2="${vb.x + vb.w}" y2="${g.y}" class="rv-guide"/>`;
    }
    for (const ln of [draft, !forExport && tool === 'measure' ? measure : null].filter(Boolean)) {
      const mid = { x: (ln.a.x + ln.b.x) / 2, y: (ln.a.y + ln.b.y) / 2 };
      const len = plan.scale ? R.formatLength(Math.hypot(ln.b.x - ln.a.x, ln.b.y - ln.a.y) / plan.scale, unit()) : '';
      out += `<line x1="${ln.a.x}" y1="${ln.a.y}" x2="${ln.b.x}" y2="${ln.b.y}" class="rv-measure"/><circle cx="${ln.a.x}" cy="${ln.a.y}" r="${sw * 3}" class="rv-dot"/><circle cx="${ln.b.x}" cy="${ln.b.y}" r="${sw * 3}" class="rv-dot"/>`;
      if (len && tool !== 'scale') out += `<text x="${mid.x}" y="${mid.y - fs * 0.8}" class="rv-label rv-measure-text">${esc(len)}</text>`;
    }
    return `${out}</g>`;
  }
  function paint() {
    if (!plan) return;
    svg.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
    svg.setAttribute('aria-label', `${plan.name}: ${items().length} pieces`);
    svg.innerHTML = markup();
    for (const g of svg.querySelectorAll('[data-fill]')) g.style.setProperty('--rv-fill', g.getAttribute('data-fill'));
  }

  // ---------- pointer: move, turn, pan, pinch, draw lines ----------
  const pointers = new Map(); let drag = null;
  svg.addEventListener('pointerdown', (e) => {
    svg.setPointerCapture(e.pointerId); pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) { drag = { kind: 'pinch', start: [...pointers.values()], vb: { ...vb } }; return; }
    const p = toPlan(e); const target = /** @type {Element} */ (e.target);
    if (tool === 'scale' || tool === 'measure') { draft = { a: p, b: p }; drag = { kind: 'line' }; paint(); return; }
    if (target.closest?.('[data-handle="rotate"]') && selected()) { drag = { kind: 'rotate' }; return; }
    const g = target.closest?.('.rv-item');
    if (g && plan.scale) {
      const it = items().find((i) => i.id === g.getAttribute('data-id'));
      if (it) { sel = it.id; drag = { kind: 'move', it, dx: it.x - p.x, dy: it.y - p.y, moved: false }; paint(); drawPanel(); return; }
    }
    drag = { kind: 'pan', from: { x: e.clientX, y: e.clientY }, vb: { ...vb }, tapped: true };
  });
  svg.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return; pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!drag) return;
    if (drag.kind === 'pinch' && pointers.size === 2) {
      const [a0, b0] = drag.start; const [a1, b1] = [...pointers.values()];
      const k = Math.hypot(a0.x - b0.x, a0.y - b0.y) / Math.max(1, Math.hypot(a1.x - b1.x, a1.y - b1.y));
      const w = Math.min(plan.w * 3, Math.max(plan.w / 40, drag.vb.w * k)); const h = (w * drag.vb.h) / drag.vb.w;
      const cx = drag.vb.x + drag.vb.w / 2; const cy = drag.vb.y + drag.vb.h / 2; vb = { x: cx - w / 2, y: cy - h / 2, w, h }; paint(); return;
    }
    const p = toPlan(e);
    if (drag.kind === 'line') { draft.b = p; paint(); return; }
    if (drag.kind === 'move') {
      const it = drag.it; const want = { ...it, x: p.x + drag.dx, y: p.y + drag.dy };
      const snapped = R.snapTo(want, items(), plan.scale, pxPerScreen() * 10);
      it.x = snapped.x; it.y = snapped.y; guides = snapped.guides; drag.moved = true; paint(); return;
    }
    if (drag.kind === 'rotate') { const it = selected(); const a = (Math.atan2(p.y - it.y, p.x - it.x) * 180) / Math.PI + 90; it.rot = Math.round(R.snapAngle(a)); paint(); drawPanel(true); return; }
    if (drag.kind === 'pan') {
      const k = pxPerScreen(); const dx = (e.clientX - drag.from.x) * k; const dy = (e.clientY - drag.from.y) * k;
      if (Math.hypot(e.clientX - drag.from.x, e.clientY - drag.from.y) > 4) drag.tapped = false;
      vb = { ...drag.vb, x: drag.vb.x - dx, y: drag.vb.y - dy }; paint();
    }
  });
  const up = (e) => {
    pointers.delete(e.pointerId);
    if (!drag) return;
    const d = drag; drag = pointers.size ? drag : null;
    if (d.kind === 'pinch') { drag = null; return; }
    if (d.kind === 'line') { const ln = draft; draft = null; if (Math.hypot(ln.b.x - ln.a.x, ln.b.y - ln.a.y) < 4) { paint(); return; } if (tool === 'scale') askScale(ln); else { measure = ln; note = ''; paint(); drawPanel(); } return; }
    if (d.kind === 'move' || d.kind === 'rotate') { guides = []; save(); paint(); drawPanel(); return; }
    if (d.kind === 'pan' && d.tapped && sel) { sel = ''; paint(); drawPanel(); }
  };
  svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
  svg.addEventListener('wheel', (e) => {
    e.preventDefault(); const p = toPlan(e); const k = Math.exp(e.deltaY * 0.0015);
    const w = Math.min(plan.w * 3, Math.max(plan.w / 40, vb.w * k)); const s = w / vb.w;
    vb = { x: p.x - (p.x - vb.x) * s, y: p.y - (p.y - vb.y) * s, w, h: vb.h * s }; paint();
  }, { passive: false });

  // ---------- scale ----------
  const panel = el('div', { class: 'rv-panel' });
  function askScale(ln) {
    const input = el('input', { class: 'rv-input', placeholder: unit() === 'm' ? 'e.g. 3.6 m' : 'e.g. 12\' 6"', 'aria-label': 'How long is that line?', inputmode: 'text', autocomplete: 'off' });
    const err = el('p', { class: 'small bad-text', 'aria-live': 'polite' });
    const go = () => {
      const inches = R.parseLength(input.value, unit());
      if (!inches) { err.textContent = 'Type its length, like 12\' 6" or 3.8 m.'; return; }
      const had = plan.scale; plan.scale = R.scaleFrom(ln.a, ln.b, inches); save();
      tool = 'move'; draft = null; flash(had ? 'Scale changed: every piece keeps its real size.' : 'Scale set. ＋ Add furniture.'); draw();
    };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
    draft = ln; paint();
    panel.replaceChildren(el('div', { class: 'rv-ask' }, el('strong', { text: '📏 How long is the line you drew?' }), el('div', { class: 'rv-row' }, input, el('button', { type: 'button', class: 'btn primary', text: 'Set scale', onclick: go }), el('button', { type: 'button', class: 'btn ghost', text: 'Cancel', onclick: () => { draft = null; drawPanel(); paint(); } })), err));
    setTimeout(() => input.focus(), 0);
  }

  // ---------- the catalog ----------
  let catOpen = false; let catOn = 'living'; let catQ = '';
  function catalog() {
    const q = catQ.trim().toLowerCase();
    const list = q ? R.CATALOG.flatMap(([, , , its]) => its).filter(([, n]) => n.toLowerCase().includes(q)) : R.CATALOG.find(([id]) => id === catOn)[3];
    return el('section', { class: 'rv-cat', 'aria-label': 'Add furniture' },
      el('div', { class: 'rv-row' }, el('input', { type: 'search', class: 'rv-input', placeholder: 'Search (bed, sofa, fridge…)', 'aria-label': 'Search furniture', value: catQ, oninput: (e) => { catQ = e.target.value; drawPanel(); setTimeout(() => panel.querySelector('.rv-cat input')?.focus(), 0); } }),
        el('button', { type: 'button', class: 'btn ghost', text: 'Done', onclick: () => { catOpen = false; drawPanel(); } })),
      q ? null : el('div', { class: 'chips rv-cats', role: 'tablist' }, ...R.CATALOG.map(([id, name, icon]) => el('button', { type: 'button', role: 'tab', 'aria-selected': String(catOn === id), class: `chip${catOn === id ? ' active' : ''}`, text: `${icon} ${name}`, onclick: () => { catOn = id; drawPanel(); } }))),
      el('div', { class: 'rv-cat-grid' }, ...list.map(([type, name, w, d, shape]) => el('button', { type: 'button', class: 'rv-cat-item', 'aria-label': `Add ${name}, ${R.formatSize(w, d, unit())}`, onclick: () => addItem(type) },
        thumb(shape, w, d, R.typeOf(type).cat), el('span', { class: 'rv-cat-name', text: name }), el('span', { class: 'small muted', text: R.formatSize(w, d, unit()) })))));
  }
  function thumb(shape, w, d, cat) {
    const s = document.createElementNS(NS, 'svg'); const k = 60 / Math.max(w, d) * (shape.startsWith('dining') ? 0.62 : 1);
    s.setAttribute('viewBox', '-36 -36 72 72'); s.setAttribute('class', 'rv-thumb'); s.setAttribute('aria-hidden', 'true');
    s.innerHTML = `<g>${shapeSVG(shape, w * k, d * k, k)}</g>`;
    s.style.setProperty('--rv-fill', CAT_FILL[cat]); s.style.setProperty('--rv-sw', '1');
    return s;
  }
  function addItem(type) {
    const t = R.typeOf(type);
    const it = R.place(type, vb.x + vb.w / 2, vb.y + vb.h / 2, items());
    // (In the middle of the view, or the nearest spot clear of what's there, inside the plan.)
    Object.assign(it, R.freeSpot(it, items(), plan.scale, plan.w, plan.h));
    items().push(it); sel = it.id; catOpen = false; save(); paint(); drawPanel();
    flash(`${t.name} added: drag it into place.`);
  }

  // ---------- the selected piece ----------
  function piecePanel(it) {
    const t = R.typeOf(it.type); const clash = R.clashes(items(), plan.scale).has(it.id);
    const len = (key, label) => el('label', { class: 'rv-len' }, el('span', { class: 'small muted', text: label }),
      el('input', { class: 'rv-input', value: R.formatLength(it[key], unit()), 'aria-label': `${label} of ${t.name}`, autocomplete: 'off', onchange: (e) => { const v = R.parseLength(e.target.value, unit()); if (v && v > 0.5 && v < 2400) { it[key] = Math.round(v * 2) / 2; save(); paint(); } drawPanel(); } }));
    return el('section', { class: 'rv-piece', 'aria-label': `${t.name} selected` },
      el('div', { class: 'rv-row rv-piece-top' }, el('input', { class: 'rv-input rv-name', value: it.label || t.name, 'aria-label': 'Name', onchange: (e) => { it.label = e.target.value.trim() === t.name ? '' : e.target.value.trim(); save(); paint(); } }),
        el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Done', text: '✕', onclick: () => { sel = ''; paint(); drawPanel(); } })),
      clash ? el('p', { class: 'small rv-warn', text: '⚠ In the way of another piece: move it, or make one smaller.' }) : null,
      t.note ? el('p', { class: 'small muted', text: t.note }) : null,
      el('div', { class: 'rv-row' }, len('w', 'Width'), len('d', 'Depth'),
        el('button', { type: 'button', class: 'btn', 'aria-label': 'Swap width and depth', title: 'Swap', text: '⇄', onclick: () => { [it.w, it.d] = [it.d, it.w]; save(); paint(); drawPanel(); } })),
      el('div', { class: 'rv-row' },
        el('button', { type: 'button', class: 'btn', 'aria-label': 'Turn left 90°', text: '⟲ 90°', onclick: () => { it.rot = (it.rot + 270) % 360; save(); paint(); drawPanel(); } }),
        el('span', { class: 'rv-rot', text: `${it.rot}°` }),
        el('button', { type: 'button', class: 'btn', 'aria-label': 'Turn right 90°', text: '⟳ 90°', onclick: () => { it.rot = (it.rot + 90) % 360; save(); paint(); drawPanel(); } }),
        el('button', { type: 'button', class: 'btn', text: '⧉ Copy', onclick: () => { const c = { ...it, ...R.place(it.type, it.x + it.w * plan.scale * 0.3, it.y + it.d * plan.scale * 0.3, items()), w: it.w, d: it.d, rot: it.rot, label: it.label, color: it.color }; items().push(c); sel = c.id; save(); paint(); drawPanel(); } }),
        el('button', { type: 'button', class: 'btn rv-del', text: '🗑', 'aria-label': `Remove ${it.label || t.name}`, onclick: () => { plan.layouts[L].items = items().filter((x) => x !== it); sel = ''; save(); paint(); drawPanel(); } })),
      el('div', { class: 'rv-colors', role: 'radiogroup', 'aria-label': 'Color' }, ...COLORS.map((c) => el('button', { type: 'button', role: 'radio', 'aria-checked': String((it.color || '') === c), 'aria-label': c ? `Color ${c}` : 'Its usual color', class: `rv-color${(it.color || '') === c ? ' on' : ''}${c ? '' : ' auto'}`, style: c ? { background: c } : {}, onclick: () => { it.color = c; save(); paint(); drawPanel(); } }))),
      el('p', { class: 'small muted', text: 'Drag to move (edges line up with nearby pieces); turn it with the round handle, or ⟲ ⟳.' }));
  }

  let note = '';
  const flash = (t) => { note = t; drawPanel(); setTimeout(() => { if (note === t) { note = ''; drawPanel(); } }, 4000); };
  function drawPanel(quick = false) {
    if (!plan) return;
    const it = selected();
    if (quick && it) { const r = panel.querySelector('.rv-rot'); if (r) { r.textContent = `${it.rot}°`; return; } }
    const used = R.floorUsed(items()); const n = R.clashes(items(), plan.scale || 1).size;
    const status = el('p', { class: 'small muted rv-status', 'aria-live': 'polite', text: note || (plan.scale ? `${items().length} piece${items().length === 1 ? '' : 's'} · ${Math.round(used)} sq ft of furniture${n ? ` · ⚠ ${n} in each other's way` : ''}${measure && tool === 'measure' ? ` · 📐 ${R.formatLength(Math.hypot(measure.b.x - measure.a.x, measure.b.y - measure.a.y) / plan.scale, unit())}` : ''}` : '') });
    if (!plan.scale || tool === 'scale') {
      panel.replaceChildren(el('div', { class: 'rv-ask' }, el('strong', { text: plan.scale ? '📏 Set the scale again' : '📏 First, set the scale' }),
        el('p', { class: 'small', text: 'Draw a line along a wall (or a dimension on the plan) whose length you know, then type it. Every piece is then drawn at its real size.' }),
        plan.scale ? el('button', { type: 'button', class: 'btn ghost', text: 'Cancel', onclick: () => { tool = 'move'; draw(); } }) : null), status);
      return;
    }
    if (catOpen) { panel.replaceChildren(catalog()); return; }
    panel.replaceChildren(...[it ? piecePanel(it) : null, status].filter(Boolean));
  }

  // ---------- layouts ----------
  function layoutBar() {
    return el('div', { class: 'chips rv-layouts', role: 'tablist', 'aria-label': 'Layouts' },
      ...plan.layouts.map((l, i) => el('button', { type: 'button', role: 'tab', 'aria-selected': String(i === L), class: `chip${i === L ? ' active' : ''}`, text: l.name,
        onclick: () => { if (i === L) { const name = window.prompt('Rename this layout (empty: delete it)', l.name); if (name == null) return; if (!name.trim()) { if (plan.layouts.length > 1 && window.confirm(`Delete "${l.name}"?`)) { plan.layouts.splice(i, 1); L = 0; } } else l.name = name.trim().slice(0, 30); save(); draw(); return; } L = i; sel = ''; draw(); } })),
      el('button', { type: 'button', class: 'chip', text: '＋ Layout', title: 'A copy of this one, to try something else', onclick: () => { const copy = { id: `l${Date.now().toString(36)}`, name: `Layout ${plan.layouts.length + 1}`, items: items().map((x) => ({ ...x })) }; plan.layouts.push(copy); L = plan.layouts.length - 1; sel = ''; save(); draw(); flash('A copy of the layout: change it without losing the other.'); } }));
  }

  // ---------- export ----------
  async function exportPng() {
    flash('Making the picture…');
    const dataUrl = await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(img); });
    const body = markup(true).replace('__IMG__', dataUrl);
    const k = Math.min(1, 3000 / Math.max(plan.w, plan.h));
    const src = `<svg xmlns="${NS}" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${plan.w} ${plan.h}" width="${Math.round(plan.w * k)}" height="${Math.round(plan.h * k)}">${body}</svg>`;
    const im = new Image(); im.src = URL.createObjectURL(new Blob([src], { type: 'image/svg+xml' })); await im.decode();
    const c = document.createElement('canvas'); c.width = Math.round(plan.w * k); c.height = Math.round(plan.h * k);
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(im.src);
    const blob = await new Promise((ok) => c.toBlob(ok, 'image/png'));
    const name = `${plan.name} - ${plan.layouts[L].name}.png`.replace(/[\\/:*?"<>|]/g, '-');
    const { shareFiles, canShareFiles, downloadBlob } = await import('../../lib/files.js');
    const f = new File([blob], name, { type: 'image/png' });
    try { if (canShareFiles([f])) await shareFiles([f], plan.name); else { downloadBlob(blob, name); flash('Saved to your downloads.'); } } catch (e) { if (e?.name !== 'AbortError') flash(`Couldn't: ${e.message}`); }
  }

  // ---------- drawing ----------
  function plansView() {
    return [
      el('div', { class: 'rv-hero' }, el('strong', { text: '🛋️ Furnish your place on its floorplan' }), el('span', { class: 'small', text: 'Add a floorplan (a photo, a screenshot or a PDF), set its scale once, then place furniture, counters and appliances in their real sizes and see what fits.' }),
        el('label', { class: 'btn primary', for: 'rv-file', text: '＋ Add a floorplan' }), fileIn),
      msg ? el('p', { class: 'small', text: msg }) : null,
      plans.length ? el('div', { class: 'rv-plans', role: 'list' }, ...plans.map((p) => el('div', { class: 'rv-plan', role: 'listitem' },
        el('button', { type: 'button', class: 'rv-plan-open', onclick: () => openPlan(p.id) }, el('strong', { text: p.name }), el('span', { class: 'small muted', text: `${p.layouts.length} layout${p.layouts.length === 1 ? '' : 's'} · ${p.layouts.reduce((a, l) => a + l.items.length, 0)} pieces${p.scale ? '' : ' · scale not set'}` })),
        el('button', { type: 'button', class: 'icon-btn', 'aria-label': `Delete ${p.name}`, text: '🗑', onclick: async () => { if (!window.confirm(`Delete the floorplan "${p.name}" and its layouts?`)) return; plans = plans.filter((x) => x !== p); await idb.del(IMG(p.id)); await idb.set(LIST, plans); draw(); } })))) : null,
    ].filter(Boolean);
  }
  function planView() {
    const toolBtn = (id, label, aria) => el('button', { type: 'button', class: `btn${tool === id ? ' active' : ''}`, 'aria-pressed': String(tool === id), 'aria-label': aria, title: aria, text: label, onclick: () => { tool = tool === id && id !== 'move' ? 'move' : id; if (id !== 'measure') measure = null; sel = id === 'move' ? sel : ''; catOpen = false; draw(); } });
    return [
      el('div', { class: 'rv-top' },
        el('button', { type: 'button', class: 'btn ghost small-btn', text: '‹ Plans', onclick: () => { plan = null; sel = ''; draw(); } }),
        el('input', { class: 'rv-input rv-title', value: plan.name, 'aria-label': 'Floorplan name', onchange: (e) => { plan.name = e.target.value.trim() || 'Floorplan'; save(); } }),
        el('div', { class: 'segmented', role: 'group', 'aria-label': 'Units' }, ...[['ft', 'ft'], ['m', 'm']].map(([u, n]) => el('button', { type: 'button', class: `seg${unit() === u ? ' active' : ''}`, 'aria-pressed': String(unit() === u), text: n, onclick: () => { plan.unit = u; save(); draw(); } })))),
      layoutBar(),
      el('div', { class: 'rv-tools' },
        el('button', { type: 'button', class: 'btn primary', text: '＋ Add', disabled: !plan.scale, onclick: () => { catOpen = !catOpen; tool = 'move'; drawPanel(); } }),
        toolBtn('measure', '📐 Measure', 'Measure'), toolBtn('scale', '📏 Scale', 'Set the scale'),
        el('button', { type: 'button', class: 'btn', 'aria-label': 'Fit the plan', title: 'Fit the plan', text: '⤢', onclick: () => { fit(); paint(); } }),
        el('button', { type: 'button', class: 'btn', 'aria-label': 'Save a picture', text: '💾', disabled: !plan.scale, onclick: exportPng })),
      el('div', { class: `rv-stage rv-tool-${tool}` }, svg),
      panel,
    ];
  }
  function draw() {
    if (!alive) return;
    root.replaceChildren(...(plan ? planView() : plansView()));
    // (The view as tall as the plan is, for its width, up to most of the screen.)
    if (plan) { svg.style.aspectRatio = `${plan.w} / ${plan.h}`; paint(); drawPanel(); }
  }
  load();
  return () => { alive = false; clearTimeout(timer); idb.set(LIST, plans).catch(() => {}); if (imgUrl) URL.revokeObjectURL(imgUrl); };
}
