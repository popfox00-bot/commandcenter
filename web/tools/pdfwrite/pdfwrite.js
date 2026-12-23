// Write on PDF: type text (fill in forms), sign/draw, check and cross marks, boxes, highlight and
// white-out. ➕ Add: another PDF's pages at the end (combined into one), or an image laid on a page (moved
// and sized by hand). Pages are shown with pdf.js; saving writes into the original PDF with pdf-lib, so the
// existing content is not rasterized. Everything stays on this device.
import { toPx, uiZoom } from '../../lib/screen-fit.js';
import { el, store, carriedOn } from '../../lib/dom.js';
import { icon as lineIcon } from '../../lib/icon.js';
import { idb } from '../../lib/idb.js';
import { shareFiles, canShareFiles, downloadBlob, formatBytes, renameExt } from '../../lib/files.js';
import { openPdf, closePdf } from '../../lib/pdf-reader.js';
import { createHistory } from '../editor/state.js';
import { drawPage, hitTest, applyToPdf, displaySize, moveItem, FONT_STACK, onImageReady, imageHandle, turnOf, rotatePage, pageOrder, movePage, removePage, parseRanges } from './annotate.js';
import { sniffType, decodeImage, fitSize, drawToCanvas } from '../../lib/image.js';
import { KINDS, loadSignature, drawSignature, signItem } from './signature.js';

const SAVE_KEY = 'pdfwrite.session';
const PREFS_KEY = 'cc.pdfwrite.prefs';
const COLORS = ['#111111', '#0a3fd1', '#d70015'];
const TOOLS = [
  ['scroll', '✋', 'Scroll'], ['text', 'T', 'Text'], ['signature', '✒️', 'Signature'], ['initials', '✒', 'Initials'], ['ink', '✍', 'Draw'], ['check', '✓', 'Check'],
  ['cross', '✗', 'Cross'], ['box', '▭', 'Box'], ['highlight', '▮', 'Highlight'], ['whiteout', '⬜', 'White-out'], ['eraser', '⌫', 'Eraser'],
];
const DRAWING = new Set(['ink', 'box', 'highlight', 'whiteout']);
/** Line icons for the tools (lib/icons.js), in place of symbols. */
const TOOL_ICON = { scroll: 'hand', text: 'type', signature: 'signature', initials: 'pen-tool', ink: 'pen-line', check: 'check', cross: 'x', box: 'square', highlight: 'highlighter', whiteout: 'paint-bucket', eraser: 'eraser' };
const ic = (name, size = 18) => lineIcon(name, { size, stroke: 2 });

let pdfLibPromise;
const loadPdfLib = () => (pdfLibPromise ??= import('../../vendor/pdf-lib/pdf-lib.esm.min.js'));

/** mount(host, { file }) — `file` opens that PDF right away (e.g. from the converter). */
export function mount(host, { file: initialFile } = {}) {
  const prefs = { tool: 'text', color: '#111111', textSize: 12, inkWidth: 1.6, markSize: 14, signHeight: 34, initialsHeight: 22, ...store.json(PREFS_KEY, {}) };
  const savePrefs = () => store.set(PREFS_KEY, JSON.stringify(prefs));

  let file = null; let fileName = 'document.pdf'; let bytes = null;
  let doc = null; let pages = []; // [{ info, node, base, overlay, rendered }]
  let history = null; let saveTimer = 0; let observer = null;
  let drag = null; let draft = null; let layoutWatch = null; let nameLine = null; let shownOrder = '';
  let toolbar; let undoBtn; let redoBtn; let pagesBox; let scroller; let zoomLabel;
  let zoom = 1; let pinch = null; let zoomTimer = 0;
  const touches = new Map(); // pointerId -> {x, y} for two-finger zoom
  const ZOOMS = [1, 1.5, 2, 3, 4];
  const items = () => history.state;

  // ---------- open ----------

  function showStart(saved) {
    const input = el('input', { type: 'file', accept: 'application/pdf,.pdf', class: 'visually-hidden', id: 'pw-file' });
    input.addEventListener('change', () => { if (input.files[0]) open(input.files[0]); input.value = ''; });
    host.replaceChildren(...[
      saved ? el('section', { class: 'card resume' },
        el('strong', { text: `Continue with ${saved.name}?` }),
        el('span', { class: 'muted small', text: `Saved on this phone ${new Date(saved.savedAt).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}` }),
        el('div', { class: 'row' },
          el('button', { class: 'btn primary', text: 'Continue', onclick: () => open(saved.blob, saved.name, saved.items) }),
          el('button', { class: 'btn ghost', text: 'Discard', onclick: () => { idb.del(SAVE_KEY); showStart(null); } }))) : null,
      el('div', { class: 'drop' },
        el('label', { class: 'btn primary block', for: 'pw-file', text: 'Choose a PDF' }),
        el('p', { class: 'muted small center', text: 'Fill in forms, sign, check boxes, highlight or white-out. The original pages stay sharp and their text stays selectable.' })),
      input,
    ].filter(Boolean));
  }

  async function open(blob, name = blob.name || 'document.pdf', restored = null) {
    host.replaceChildren(el('p', { class: 'muted center', text: 'Opening…' }));
    try {
      bytes = new Uint8Array(await blob.arrayBuffer());
      if (doc) await closePdf(doc);
      doc = await openPdf(new Blob([bytes]));
      file = blob; fileName = name;
      history = createHistory(Array.isArray(restored) ? restored : []);
      await build();
      if (!restored) persist(true);
      // Check early whether the file can be saved (pdf-lib refuses protected PDFs).
      loadPdfLib().then((lib) => lib.PDFDocument.load(bytes, { updateMetadata: false })).catch((err) => {
        if (/encrypt/i.test(err.message)) banner('This PDF is password-protected: you can draw on it here, but it can\'t be saved. Remove the password first.');
      });
    } catch (err) {
      host.replaceChildren(el('p', { class: 'bad-text', text: err.message }), el('button', { class: 'btn', text: 'Back', onclick: () => showStart(null) }));
    }
  }

  function banner(text, ok = false) {
    host.querySelector('.pw-banner')?.remove();
    toolbar.after(el('p', { class: `pw-banner ${ok ? 'muted' : 'bad-text'} small`, text }));
  }

  // ---------- layout ----------

  async function build() {
    shownOrder = ''; // (a new document: its pages laid out afresh)
    undoBtn = el('button', { class: 'icon-btn', 'aria-label': 'Undo', title: 'Undo', onclick: () => { if (history.undo()) changed(); } }, ic('undo-2'));
    redoBtn = el('button', { class: 'icon-btn', 'aria-label': 'Redo', title: 'Redo', onclick: () => { if (history.redo()) changed(); } }, ic('redo-2'));
    toolbar = el('div', { class: 'pw-toolbar' });
    pagesBox = el('div', { class: 'pw-pages' });
    scroller = el('div', { class: 'pw-scroll' }, pagesBox);
    bindZoom();
    // (Wide: the pages in their own scrolling column, the tools in one beside them, the page itself still; narrow: one
    // column, as on a phone.)
    const layout = el('div', { class: 'pw-layout' },
      el('div', { class: 'pw-main' },
        el('div', { class: 'ed-top' },
          el('button', { class: 'icon-btn', 'aria-label': 'Close PDF', title: 'Close PDF', onclick: closeDoc }, ic('x')),
          el('div', { class: 'ed-top-mid' }, undoBtn, redoBtn),
          el('div', { class: 'row' },
            el('button', { class: 'btn small-btn', 'aria-label': 'Add a PDF or an image', onclick: openAdd }, ic('plus', 16), el('span', { text: 'Add' })),
            el('button', { class: 'btn primary small-btn', text: 'Done', onclick: openExport }))),
        nameLine = el('p', { class: 'muted small pw-name', text: `${fileName} · ${doc.numPages} page${doc.numPages === 1 ? '' : 's'}` }),
        scroller),
      el('aside', { class: 'pw-side', 'aria-label': 'Tools' }, toolbar));
    host.replaceChildren(layout);
    const fit = () => {
      const wide = layout.clientWidth >= 760;
      layout.classList.toggle('wide', wide);
      if (wide) {
        const box = layout.closest('.dscreen');
        // (Else the window, less what's kept below the page: the view's and the body's bottom padding, which clear the dock.)
        const pad = (n) => (n ? parseFloat(getComputedStyle(n).paddingBottom) || 0 : 0);
        const bottom = box ? box.getBoundingClientRect().bottom : innerHeight - (pad(layout.closest('.view')) + pad(document.body)) * uiZoom();
        // (Measured on the screen, set in the page's pixels; at least enough for the tools, even on a phone held sideways.)
        layout.style.height = `${Math.max(240, Math.floor(toPx(bottom - layout.getBoundingClientRect().top) - (box ? 12 : 0)))}px`;
      } else layout.style.height = '';
      rerenderVisible();
    };
    layoutWatch?.disconnect(); layoutWatch = new ResizeObserver(fit); layoutWatch.observe(layout);
    scroller.addEventListener('scroll', () => { clearTimeout(zoomTimer); zoomTimer = setTimeout(rerenderVisible, 120); }, { passive: true });
    requestAnimationFrame(fit);
    zoom = 1;
    applyZoom(1);
    renderToolbar();

    pages = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const vp = page.getViewport({ scale: 1 });
      const [x0, y0, x1, y1] = page.view;
      const info = { x: x0, y: y0, width: x1 - x0, height: y1 - y0, rotate: page.rotate };
      const base = el('canvas', { class: 'pw-base' });
      const overlay = el('canvas', { class: 'pw-overlay' });
      // (⟳ turns this page a quarter clockwise; its marks turn with it; undo takes it back.)
      // (Its own little bar on the corner: move it up or down, turn it a quarter clockwise, take it out. Undo takes any
      // of them back; they're saved into the PDF.)
      const i0 = n - 1; const N = doc.numPages;
      const pb = (name, label, act, cls = '') => el('button', { type: 'button', class: `pw-pb${cls}`, 'aria-label': label.replace('page', `page ${n}`), 'data-label': label, title: label, onclick: () => { commit(act()); if (/Move/.test(label)) pages[i0]?.node.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } }, ic(name, 16)); // (a page moved: followed into view)
      const bar = el('div', { class: 'pw-pagebar', role: 'group', 'aria-label': 'Page' },
        pb('arrow-up', 'Move page up', () => movePage(items(), N, i0, -1), ' pw-up'),
        pb('arrow-down', 'Move page down', () => movePage(items(), N, i0, 1), ' pw-down'),
        pb('rotate-cw', 'Rotate page', () => rotatePage(items(), i0), ' pw-rot'),
        pb('trash-2', 'Remove page', () => removePage(items(), N, i0), ' pw-del'));
      const node = el('div', { class: 'pw-page', 'data-page': String(i0) }, base, overlay, el('span', { class: 'pw-num small', text: String(n) }), bar);
      node.style.aspectRatio = `${vp.width} / ${vp.height}`;
      pagesBox.append(node);
      pages.push({ index: n - 1, info, baseRotate: page.rotate, node, base, overlay, rendered: 0 });
      bindPointer(pages[n - 1]);
    }
    observer?.disconnect();
    observer = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) renderPage(pages[Number(e.target.dataset.page)]);
    }, { rootMargin: '800px 0px' });
    for (const p of pages) observer.observe(p.node);
    updateTouch();
    changed(false);
  }

  function renderToolbar() {
    const sizeControl = () => {
      if (prefs.tool === 'text') return sizeSelect('Text size', prefs.textSize, [8, 9, 10, 11, 12, 14, 16, 18, 24, 32], 'pt', (v) => { prefs.textSize = v; });
      if (prefs.tool === 'ink') return sizeSelect('Pen', prefs.inkWidth, [0.8, 1.2, 1.6, 2.4, 3.5], 'pt', (v) => { prefs.inkWidth = v; });
      if (prefs.tool === 'check' || prefs.tool === 'cross') return sizeSelect('Mark size', prefs.markSize, [8, 10, 12, 14, 18, 24], 'pt', (v) => { prefs.markSize = v; });
      if (prefs.tool === 'signature') return sizeSelect('Signature height', prefs.signHeight, [20, 26, 34, 44, 56], 'pt', (v) => { prefs.signHeight = v; });
      if (prefs.tool === 'initials') return sizeSelect('Initials height', prefs.initialsHeight, [14, 18, 22, 28, 36], 'pt', (v) => { prefs.initialsHeight = v; });
      return null;
    };
    const signing = prefs.tool === 'signature' || prefs.tool === 'initials';
    const saved = signing ? loadSignature(prefs.tool) : null;
    const hint = {
      scroll: 'Scroll mode: swipe to move through the pages.', text: 'Tap to type. Tap text to edit it, or drag it to move it.',
      ink: 'Draw with your finger.', check: 'Tap to place a check mark.', cross: 'Tap to place a cross.',
      box: 'Drag to draw a box.', highlight: 'Drag over text to highlight it.', whiteout: 'Drag to cover something with white.',
      eraser: 'Tap anything you added to remove it.',
      signature: saved ? 'Tap where your signature goes. Drag a placed signature to move it.' : 'Tap "Draw signature" once; it is saved on this phone.',
      initials: saved ? 'Tap where your initials go. Drag placed initials to move them.' : 'Tap "Draw initials" once; it is saved on this phone.',
    }[prefs.tool];
    toolbar.replaceChildren(...[
      el('div', { class: 'chips pw-tools', role: 'toolbar', 'aria-label': 'Tools' }, ...TOOLS.map(([id, , label]) => el('button', {
        class: `chip${prefs.tool === id ? ' active' : ''}`, 'aria-pressed': String(prefs.tool === id), title: label,
        onclick: () => { prefs.tool = id; savePrefs(); renderToolbar(); updateTouch(); },
      }, ic(TOOL_ICON[id], 16), el('span', { text: label })))),
      ['text', 'ink', 'check', 'cross', 'box', 'signature', 'initials'].includes(prefs.tool) ? el('div', { class: 'ed-row' },
        el('div', { class: 'swatches' }, ...COLORS.map((c) => el('button', {
          class: `swatch${prefs.color === c ? ' active' : ''}`, style: { background: c }, 'aria-label': `Color ${c}`,
          onclick: () => { prefs.color = c; savePrefs(); renderToolbar(); },
        }))), sizeControl()) : null,
      signing ? el('button', {
        class: `btn small-btn${saved ? ' ghost' : ' primary'}`, text: saved ? `Redraw ${KINDS[prefs.tool].label.toLowerCase()}` : `Draw ${KINDS[prefs.tool].label.toLowerCase()}`,
        onclick: () => drawSignature(prefs.tool).then(() => renderToolbar()),
      }) : null,
      el('div', { class: 'ed-row' },
        el('p', { class: 'muted small pw-hint', text: hint }),
        el('div', { class: 'pw-zoom' },
          el('button', { class: 'icon-btn small-btn', 'aria-label': 'Zoom out', onclick: () => stepZoom(-1) }, ic('zoom-out', 16)),
          zoomLabel = el('button', { class: 'linkish small', 'aria-label': 'Fit width', text: `${Math.round(zoom * 100)}%`, onclick: () => setZoom(1) }),
          el('button', { class: 'icon-btn small-btn', 'aria-label': 'Zoom in', onclick: () => stepZoom(1) }, ic('zoom-in', 16)))),
    ].filter(Boolean));
  }

  function sizeSelect(label, value, options, unit, set) {
    const s = el('select', { 'aria-label': label }, ...options.map((o) => el('option', { value: String(o), text: `${o} ${unit}`, selected: o === value })));
    s.addEventListener('change', () => { set(Number(s.value)); savePrefs(); });
    return s;
  }

  /** Drawing tools capture touches; Scroll lets the finger scroll the page. */
  function updateTouch() {
    for (const p of pages) p.overlay.classList.toggle('capture', prefs.tool !== 'scroll');
  }

  async function renderPage(p) {
    const cssW = p.node.clientWidth;
    if (!cssW) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (p.rendered === cssW) return;
    p.rendered = cssW;
    try {
      const page = await doc.getPage(p.index + 1);
      const vp1 = page.getViewport({ scale: 1, rotation: p.info.rotate });
      // Sharp at the current zoom, but within iOS canvas limits (4096 px wide, 16.7 MP).
      let scale = Math.min(cssW * dpr, 4096) / vp1.width;
      scale = Math.min(scale, Math.sqrt(16e6 / (vp1.width * vp1.height)));
      const vp = page.getViewport({ scale, rotation: p.info.rotate });
      const c = p.base;
      c.width = Math.floor(vp.width); c.height = Math.floor(vp.height);
      await page.render({ canvasContext: c.getContext('2d'), viewport: vp, background: '#ffffff' }).promise;
      p.overlay.width = c.width; p.overlay.height = c.height;
      drawOverlay(p);
    } catch { p.rendered = 0; }
  }

  // ---------- zoom ----------

  function applyZoom(z, focus) {
    const old = { w: pagesBox.offsetWidth, h: pagesBox.offsetHeight };
    // (The pages scroll in their own column when wide; else with the page.)
    const inner = scroller.closest('.pw-layout.wide') ? scroller : null;
    const sy = () => (inner ? inner.scrollTop : window.scrollY);
    const top = pagesBox.getBoundingClientRect().top + sy();
    // Keep the content under the fingers (or the screen center) where it is.
    const fx = focus ? (scroller.scrollLeft + focus.x - scroller.getBoundingClientRect().left) / (old.w || 1) : null;
    const fy = focus ? (sy() + focus.y - top) / (old.h || 1) : null;
    zoom = z;
    pagesBox.style.width = `${z * 100}%`;
    if (focus && old.w) {
      scroller.scrollLeft = fx * pagesBox.offsetWidth - (focus.x - scroller.getBoundingClientRect().left);
      const y = top + fy * pagesBox.offsetHeight - focus.y;
      if (inner) inner.scrollTop = y; else window.scrollTo(window.scrollX, y);
    }
    if (zoomLabel) zoomLabel.textContent = `${Math.round(z * 100)}%`;
    clearTimeout(zoomTimer);
    zoomTimer = setTimeout(rerenderVisible, 220);
  }

  function setZoom(z, focus) { applyZoom(Math.min(4, Math.max(1, z)), focus); }

  function stepZoom(dir) {
    const next = dir > 0 ? ZOOMS.find((z) => z > zoom + 0.01) ?? 4 : [...ZOOMS].reverse().find((z) => z < zoom - 0.01) ?? 1;
    setZoom(next, { x: innerWidth / 2, y: innerHeight / 2 });
  }

  function rerenderVisible() {
    for (const p of pages) {
      const r = p.node.getBoundingClientRect();
      if (r.bottom > -innerHeight * 2 && r.top < innerHeight * 3) renderPage(p);
    }
  }

  /** Two fingers anywhere on the pages zoom, in every mode (a second finger cancels a stroke). */
  function bindZoom() {
    const dist = () => { const [a, b] = [...touches.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    const mid = () => { const [a, b] = [...touches.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
    scroller.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch') return;
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touches.size === 2) {
        if (drag?.kind === 'move') history.replace(drag.before);
        drag = null; draft = null;
        for (const p of pages) if (p.rendered) drawOverlay(p);
        pinch = { d0: dist(), z0: zoom };
      }
    }, true);
    scroller.addEventListener('pointermove', (e) => {
      if (!touches.has(e.pointerId)) return;
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && touches.size === 2) setZoom(pinch.z0 * (dist() / pinch.d0), mid());
    }, true);
    const up = (e) => {
      touches.delete(e.pointerId);
      if (touches.size < 2 && pinch) pinch = touches.size ? { ended: true } : null;
      if (!touches.size) pinch = null;
    };
    scroller.addEventListener('pointerup', up, true);
    scroller.addEventListener('pointercancel', up, true);
    // Trackpad pinch on a computer arrives as ctrl+wheel.
    scroller.addEventListener('wheel', (e) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      setZoom(zoom * Math.exp(-e.deltaY / 200), { x: e.clientX, y: e.clientY });
    }, { passive: false });
  }

  function drawOverlay(p) {
    const ctx = p.overlay.getContext('2d');
    ctx.clearRect(0, 0, p.overlay.width, p.overlay.height);
    const list = items().filter((it) => it.page === p.index);
    if (draft && draft.page === p.index) list.push(draft);
    drawPage(ctx, list, p.info, p.overlay.width, p.overlay.height);
  }

  function changed(save = true) {
    undoBtn.disabled = !history.canUndo;
    redoBtn.disabled = !history.canRedo;
    // (The pages in their order, those taken out hidden; numbered as shown, each one's buttons as far as they go.)
    const order = pageOrder(items(), pages.length); const key = order.join(',');
    if (key !== shownOrder) {
      shownOrder = key;
      for (const p of pages) p.node.hidden = !order.includes(p.index);
      for (const i of order) pagesBox.append(pages[i].node);
      order.forEach((i, k) => {
        const nd = pages[i].node; nd.querySelector('.pw-num').textContent = String(k + 1);
        for (const b of nd.querySelectorAll('.pw-pb')) b.setAttribute('aria-label', b.dataset.label.replace('page', `page ${k + 1}`));
        nd.querySelector('.pw-up').disabled = k === 0; nd.querySelector('.pw-down').disabled = k === order.length - 1; nd.querySelector('.pw-del').disabled = order.length === 1;
      });
      if (nameLine) nameLine.textContent = `${fileName} · ${order.length} page${order.length === 1 ? '' : 's'}${order.length < pages.length ? ` (${pages.length - order.length} taken out)` : ''}`;
    }
    // (A page turned, or turned back by undo: shown at its new angle, its shape swapped when it lies sideways.)
    for (const p of pages) {
      const r = (p.baseRotate + turnOf(items(), p.index)) % 360;
      if (r === p.info.rotate) continue;
      p.info = { ...p.info, rotate: r };
      const { w, h } = displaySize(p.info); p.node.style.aspectRatio = `${w} / ${h}`;
      p.rendered = 0; renderPage(p);
    }
    for (const p of pages) if (p.rendered) drawOverlay(p);
    if (save) persist();
  }

  function commit(next) { if (history.push(next)) changed(); }

  function persist(now = false) {
    clearTimeout(saveTimer);
    const write = () => idb.set(SAVE_KEY, { name: fileName, blob: file, items: items(), savedAt: Date.now() });
    if (now) write(); else saveTimer = setTimeout(write, 400);
  }

  // ---------- pointer ----------

  function bindPointer(p) {
    const pos = (e) => {
      const r = p.overlay.getBoundingClientRect();
      return { u: (e.clientX - r.left) / r.width, v: (e.clientY - r.top) / r.height, r };
    };
    const tolPt = (r) => (14 * displaySize(p.info).w) / r.width; // ~14 css px in points

    p.overlay.addEventListener('pointerdown', (e) => {
      if (pinch) return; // second finger of a zoom gesture
      const tool = prefs.tool;
      if (tool === 'scroll') return;
      const q = pos(e);
      const list = items();
      if (tool === 'eraser') {
        drag = { kind: 'tap', start: q, action: () => {
          const i = hitTest(items(), p.index, q.u, q.v, p.info, tolPt(q.r));
          if (i >= 0) commit(items().filter((_, j) => j !== i));
        } };
        p.overlay.setPointerCapture(e.pointerId);
        return;
      }
      // (An image laid on the page: dragged to move it, or by its corner to size it, whatever the tool.)
      {
        const i = hitTest(list, p.index, q.u, q.v, p.info, tolPt(q.r));
        if (i >= 0 && list[i].type === 'image') {
          const hd = imageHandle(list[i]);
          const nearCorner = Math.hypot((q.u - hd.u) * q.r.width, (q.v - hd.v) * q.r.height) < 22;
          drag = { kind: nearCorner ? 'resize' : 'move', i, start: q, orig: list[i], moved: false, before: list };
          p.overlay.setPointerCapture(e.pointerId);
          e.preventDefault();
          return;
        }
      }
      if (tool === 'signature' || tool === 'initials') {
        const i = hitTest(list, p.index, q.u, q.v, p.info, tolPt(q.r));
        if (i >= 0 && list[i].type === 'sign') {
          drag = { kind: 'move', i, start: q, orig: list[i], moved: false, before: list };
        } else {
          drag = { kind: 'tap', start: q, action: () => {
            const place = (sig) => { if (sig) commit([...items(), signItem(sig, p.index, p.info, q.u, q.v, tool === 'initials' ? prefs.initialsHeight : prefs.signHeight, prefs.color)]); };
            const sig = loadSignature(tool);
            if (sig) place(sig); else drawSignature(tool).then((s2) => { renderToolbar(); place(s2); });
          } };
        }
      } else if (tool === 'text') {
        const i = hitTest(list, p.index, q.u, q.v, p.info, tolPt(q.r));
        if (i >= 0 && list[i].type === 'text') {
          drag = { kind: 'move', i, start: q, orig: list[i], moved: false, before: list };
        } else {
          drag = { kind: 'tap', start: q, action: () => askText({ page: p.index, type: 'text', u: q.u, v: q.v - (prefs.textSize * 0.5) / displaySize(p.info).h, text: '', size: prefs.textSize, color: prefs.color }, -1) };
        }
      } else if (tool === 'check' || tool === 'cross') {
        const { w, h } = displaySize(p.info);
        drag = { kind: 'tap', start: q, action: () => commit([...items(), { page: p.index, type: tool, u: q.u - prefs.markSize / 2 / w, v: q.v - prefs.markSize / 2 / h, size: prefs.markSize, color: prefs.color }]) };
      } else if (tool === 'ink') {
        draft = { page: p.index, type: 'ink', points: [[q.u, q.v]], width: prefs.inkWidth, color: prefs.color };
        drag = { kind: 'draw' };
      } else if (DRAWING.has(tool)) {
        draft = { page: p.index, type: tool, u1: q.u, v1: q.v, u2: q.u, v2: q.v, color: prefs.color, width: 1.5 };
        drag = { kind: 'draw' };
      }
      p.overlay.setPointerCapture(e.pointerId);
      e.preventDefault();
      drawOverlay(p);
    });
    p.overlay.addEventListener('pointermove', (e) => {
      if (!drag || pinch) return;
      const q = pos(e);
      if (drag.kind === 'tap') {
        if (Math.hypot((q.u - drag.start.u) * q.r.width, (q.v - drag.start.v) * q.r.height) > 10) drag.cancelled = true;
      } else if (drag.kind === 'resize') {
        // (Its top-left stays; its aspect kept, by how far the corner went across.)
        const o = drag.orig; const u0 = Math.min(o.u1, o.u2); const v0 = Math.min(o.v1, o.v2);
        const ow = Math.abs(o.u2 - o.u1); const oh = Math.abs(o.v2 - o.v1);
        const nw = Math.max(0.03, ow + (q.u - drag.start.u)); const nh = (nw / ow) * oh;
        drag.moved = true;
        history.replace(items().map((it, j) => (j === drag.i ? { ...o, u1: u0, v1: v0, u2: u0 + nw, v2: v0 + nh } : it)));
        drawOverlay(p);
      } else if (drag.kind === 'move') {
        const du = q.u - drag.start.u; const dv = q.v - drag.start.v;
        if (Math.hypot(du * q.r.width, dv * q.r.height) > 4) drag.moved = true;
        if (!drag.moved) return;
        const next = items().map((it, j) => (j === drag.i ? moveItem(drag.orig, du, dv) : it));
        history.replace(next);
        drawOverlay(p);
      } else if (draft) {
        if (draft.points) {
          const [lu, lv] = draft.points[draft.points.length - 1];
          if (Math.hypot((q.u - lu) * q.r.width, (q.v - lv) * q.r.height) > 1.5) draft.points.push([q.u, q.v]);
        } else { draft.u2 = q.u; draft.v2 = q.v; }
        drawOverlay(p);
      }
    });
    const end = () => {
      if (!drag) return;
      if (drag.kind === 'tap') {
        if (!drag.cancelled && !pinch) drag.action();
      } else if (drag.kind === 'move' || drag.kind === 'resize') {
        const next = items();
        history.replace(drag.before);
        if (drag.moved) commit(next);
        else if (drag.orig.type === 'text') askText(drag.before[drag.i], drag.i);
      } else if (draft) {
        const it = draft;
        draft = null;
        const tiny = !it.points && Math.hypot(it.u2 - it.u1, it.v2 - it.v1) < 0.004;
        if (!tiny) commit([...items(), it]); else drawOverlay(p);
      }
      drag = null;
    };
    p.overlay.addEventListener('pointerup', end);
    p.overlay.addEventListener('pointercancel', end);
  }

  /** Add (index -1) or edit a text item. Empty text deletes it. */
  function askText(item, index) {
    const area = el('textarea', { rows: '3', class: 'ed-textarea', placeholder: 'Type here' });
    area.value = item.text;
    area.style.fontFamily = FONT_STACK;
    const dlg = el('dialog', { class: 'ed-dialog' }, el('form', { method: 'dialog', class: 'sheet' },
      el('h2', { text: index < 0 ? 'Add text' : 'Edit text' }), area,
      el('div', { class: 'row end' },
        index >= 0 ? el('button', { class: 'btn ghost', value: 'delete', text: 'Delete' }) : null,
        el('button', { class: 'btn ghost', value: 'cancel', text: 'Cancel' }),
        el('button', { class: 'btn primary', value: 'ok', text: index < 0 ? 'Add' : 'Save' }))));
    dlg.addEventListener('close', () => {
      const text = area.value.replace(/\s+$/, '');
      const list = items();
      if (dlg.returnValue === 'delete' || (dlg.returnValue === 'ok' && !text && index >= 0)) commit(list.filter((_, j) => j !== index));
      else if (dlg.returnValue === 'ok' && text) {
        const next = { ...item, text };
        commit(index < 0 ? [...list, next] : list.map((it, j) => (j === index ? next : it)));
      }
      dlg.remove();
    });
    document.body.append(dlg);
    dlg.showModal();
    area.focus();
  }

  // ---------- add a PDF or an image ----------

  function openAdd() {
    const pdfIn = el('input', { type: 'file', accept: 'application/pdf,.pdf', class: 'visually-hidden', id: 'pw-add-pdf' });
    const imgIn = el('input', { type: 'file', accept: 'image/*', class: 'visually-hidden', id: 'pw-add-img' });
    const dlg = el('dialog', { class: 'ed-dialog' }, el('div', { class: 'sheet' },
      el('h2', { text: 'Add to this PDF' }),
      el('label', { class: 'btn block', for: 'pw-add-pdf', text: '📄 Another PDF (its pages go at the end)' }),
      el('label', { class: 'btn block', for: 'pw-add-img', text: '🖼️ An image on this page' }),
      el('p', { class: 'muted small', text: 'An image can be dragged to move it, or by its corner to size it; ⌫ Eraser removes it.' }),
      el('div', { class: 'row end' }, el('button', { class: 'btn ghost', text: 'Cancel', onclick: () => dlg.close() })),
      pdfIn, imgIn));
    pdfIn.addEventListener('change', () => { const f = pdfIn.files[0]; dlg.close(); if (f) addPdf(f); });
    imgIn.addEventListener('change', () => { const f = imgIn.files[0]; dlg.close(); if (f) addImage(f); });
    dlg.addEventListener('close', () => dlg.remove());
    document.body.append(dlg);
    dlg.showModal();
  }

  /** Another PDF's pages appended to this one (what's been added to this one's pages stays where it is). */
  async function addPdf(f) {
    banner('Adding its pages…', true);
    try {
      const lib = await loadPdfLib();
      const mine = await lib.PDFDocument.load(bytes);
      const other = await lib.PDFDocument.load(new Uint8Array(await f.arrayBuffer()));
      const copied = await mine.copyPages(other, other.getPageIndices());
      for (const pg of copied) mine.addPage(pg);
      const out = await mine.save();
      const keep = items();
      await open(new File([out], fileName, { type: 'application/pdf' }), fileName, keep);
      persist(true);
      banner(`Added ${copied.length} page${copied.length === 1 ? '' : 's'} from ${f.name || 'the PDF'}.`, true);
    } catch (err) {
      banner(/encrypt/i.test(err.message) ? 'One of the PDFs is password-protected: remove the password first, then add it.' : `Couldn't add it: ${err.message}`);
    }
  }

  /** The page most in view (for placing an image). */
  function pageInView() {
    let best = pages[0]; let most = -1;
    for (const p of pages) { const r = p.node.getBoundingClientRect(); const seen = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0); if (seen > most) { most = seen; best = p; } }
    return best;
  }

  /** An image laid on the page in view: centered, 40% of its width, its own proportions. */
  async function addImage(f) {
    try {
      const type = await sniffType(f);
      const bmp = await decodeImage(f, type);
      const fit = fitSize(bmp.width, bmp.height, 1800);
      const c = drawToCanvas(bmp, fit.width, fit.height, null); bmp.close?.();
      // (PNG keeps transparency (a logo, a stamp); a photo as JPEG, smaller.)
      const src = type === 'image/png' || type === 'image/gif' || type === 'image/webp' ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.9);
      const p = pageInView(); if (!p) return;
      const { w, h } = displaySize(p.info);
      const wu = 0.4; const hu = Math.min(0.8, (wu * w * (fit.height / fit.width)) / h); const wu2 = (hu * h * (fit.width / fit.height)) / w;
      commit([...items(), { page: p.index, type: 'image', u1: 0.5 - wu2 / 2, v1: 0.5 - hu / 2, u2: 0.5 + wu2 / 2, v2: 0.5 + hu / 2, src }]);
    } catch (err) {
      banner(`Couldn't add the image: ${err.message}`);
    }
  }

  // ---------- close / save ----------

  function closeDoc() {
    if (items().length && !window.confirm('Close this PDF? What you added will be discarded.')) return;
    idb.del(SAVE_KEY);
    teardown();
    showStart(null);
  }

  function openExport() {
    const count = pageOrder(items(), pages.length).length;
    const status = el('p', { class: 'muted small', text: 'Preparing…' });
    const shareBtn = el('button', { class: 'btn primary', text: 'Share', disabled: true });
    const saveBtn = el('button', { class: 'btn', text: 'Save', disabled: true });
    // (All the pages, or some of them into a PDF of their own: "1-3, 5", numbered as shown.)
    const which = el('input', { type: 'text', class: 'pw-which', placeholder: `e.g. 1-${Math.min(3, count)}${count > 3 ? ', 5' : ''}`, 'aria-label': 'Pages to save', inputmode: 'numeric', disabled: true });
    const all = el('input', { type: 'radio', name: 'pw-pages', value: 'all', checked: true });
    const some = el('input', { type: 'radio', name: 'pw-pages', value: 'some' });
    const pick = count > 1 ? el('fieldset', { class: 'pw-pages-pick' }, el('legend', { class: 'small', text: 'Pages' }),
      el('label', { class: 'row' }, all, el('span', { text: `All ${count}` })),
      el('label', { class: 'row' }, some, el('span', { text: 'Only these (a PDF of their own):' }), which)) : null;
    const dlg = el('dialog', { class: 'ed-dialog' }, el('div', { class: 'sheet' },
      el('h2', { text: 'Save PDF' }), pick, status,
      el('div', { class: 'row end' }, el('button', { class: 'btn ghost', text: 'Close', onclick: () => dlg.close() }), saveBtn, shareBtn)));
    dlg.addEventListener('close', () => dlg.remove());
    document.body.append(dlg);
    dlg.showModal();
    let run = 0;
    const make = () => {
      const only = some.checked ? parseRanges(which.value, count) : null;
      saveBtn.disabled = true; shareBtn.disabled = true; status.className = 'muted small';
      if (some.checked && !only) { status.textContent = `Which pages? Numbers from 1 to ${count}, like 1-3, 5.`; return; }
      const mine = ++run; status.textContent = 'Preparing…';
      loadPdfLib()
        .then((lib) => applyToPdf(lib, bytes, items(), { only }))
        .then(({ bytes: out, replacedChars, pages: n }) => {
          if (mine !== run) return;
          const name = renameExt(fileName, 'pdf', only ? `-pages-${which.value.replace(/[^0-9,-]+/g, '').replace(/,/g, '_')}` : '-signed');
          const blob = new Blob([out], { type: 'application/pdf' });
          const f = new File([blob], name, { type: 'application/pdf' });
          status.textContent = `${name} · ${n} page${n === 1 ? '' : 's'} · ${formatBytes(blob.size)}${replacedChars ? ` · ${replacedChars} character(s) the PDF font can't show were replaced with "?"` : ''}`;
          saveBtn.disabled = false;
          saveBtn.onclick = () => downloadBlob(blob, name);
          shareBtn.hidden = !canShareFiles([f]);
          shareBtn.disabled = false;
          shareBtn.onclick = () => shareFiles([f], name).catch((e) => { status.textContent = e.message; });
        })
        .catch((err) => {
          if (mine !== run) return;
          status.textContent = /encrypt/i.test(err.message)
            ? 'This PDF is password-protected and can\'t be saved with changes. Remove the password, then try again.'
            : `Could not save: ${err.message}`;
          status.className = 'bad-text small';
        });
    };
    let t = 0;
    all.addEventListener('change', () => { which.disabled = true; make(); });
    some.addEventListener('change', () => { which.disabled = false; which.focus(); make(); });
    which.addEventListener('input', () => { clearTimeout(t); t = setTimeout(make, 350); });
    make();
  }

  function teardown() {
    clearTimeout(saveTimer);
    observer?.disconnect(); observer = null;
    if (doc) { closePdf(doc); doc = null; }
    pages = [];
  }

  onImageReady(() => { for (const p of pages) if (p.rendered) drawOverlay(p); });
  const onResize = () => { for (const p of pages) if (p.rendered) renderPage(p); };
  window.addEventListener('resize', onResize);

  if (initialFile) open(initialFile);
  // (Moved from a Desk monitor to full screen: the PDF that was open there carries on, without asking.)
  else { const carry = carriedOn(); idb.get(SAVE_KEY).then((saved) => (saved?.blob && carry ? open(saved.blob, saved.name, saved.items) : showStart(saved?.blob ? saved : null))); }

  const unmount = () => {
    if (history && file) persist(true);
    window.removeEventListener('resize', onResize);
    teardown();
  };
  unmount.openFile = (blob, name) => {
    if (history && items().length && !window.confirm('Open the new PDF? What you added to the current one will be discarded.')) return false;
    teardown();
    open(blob, name);
    return true;
  };
  /** Pages measure 0 wide while the tab is hidden; re-render the visible ones when it is shown. */
  unmount.show = () => { for (const p of pages) if (p.node.getBoundingClientRect().top < innerHeight * 2) renderPage(p); };
  return unmount;
}
