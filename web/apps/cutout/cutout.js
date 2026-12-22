// ✂️ Background Remover (Cutout), a way of the Vault's Editor: a photo's subject cut out from its background, found by a model run on the
// phone (web/tools/editor/cutout-worker.js: ⚡ Quick or 💎 Best, downloaded once), then touched up by hand (🖌 Keep and
// ✖ Erase brushes, edges softened or moved), and made a sticker: an outline in any color, a shadow, trimmed to the
// subject, on a clear, white or colored background. Saved as a PNG (shared, downloaded or copied). Nothing leaves the
// phone. The rules are in web/tools/editor/cutout-core.js.

import { css, el } from '../../lib/dom.js';
import { reportStep } from '../../lib/adjust.js';
import { shareFiles, canShareFiles, downloadBlob } from '../../lib/files.js';
import { brushLine, edge, bounds, coverage, sticker, padFor } from '../../tools/editor/cutout-core.js';

css(new URL('./cutout.css', import.meta.url));

const MAX = 1600; // (the longest side worked on)
const PREFS = 'cc.cutout';
const MODELS = { quick: ['⚡ Quick', 44, 'Fast; great on people, pets and things'], best: ['💎 Best', 115, 'Sharper on hair and fine edges; slower'] };
const LINE_COLORS = [['White', [255, 255, 255]], ['Black', [17, 17, 17]], ['Yellow', [250, 204, 21]], ['Pink', [244, 114, 182]], ['Sky', [56, 189, 248]], ['Lime', [132, 204, 22]]];
const BACKS = [['clear', 'Clear'], ['white', 'White'], ['color', 'Color']];

export function mount(host) {
  const prefs = (() => { try { return { model: 'quick', have: {}, line: 0, lineColor: 0, shadow: false, back: 'clear', backColor: '#a7f3d0', trim: true, grow: 0, soft: 1, ...JSON.parse(localStorage.getItem(PREFS) ?? '{}') }; } catch { return { model: 'quick', have: {}, line: 0, lineColor: 0, shadow: false, back: 'clear', backColor: '#a7f3d0', trim: true, grow: 0, soft: 1 }; } })();
  const savePrefs = () => { try { localStorage.setItem(PREFS, JSON.stringify(prefs)); } catch { /* private mode */ } };
  let photo = null;   // { rgba, w, h, name, canvas }
  let raw = null;     // the model's mask
  let mask = null;    // with touch-ups
  let step = 'photo'; let busy = ''; let err = ''; let tool = 'keep'; let size = 0; const undo = [];
  let worker = null; let alive = true;
  const root = el('div', { class: 'co' }); host.append(root);
  const view = el('canvas', { class: 'co-canvas', 'aria-label': 'The cutout' });
  const say = (s, hint) => { step = s; reportStep(host, s, hint); };

  // ---------- the photo ----------
  async function choose(file) {
    if (!file) return;
    err = ''; busy = 'Opening the photo…'; draw();
    try {
      const bm = await createImageBitmap(file, { imageOrientation: 'from-image' });
      const k = Math.min(1, MAX / Math.max(bm.width, bm.height));
      const w = Math.max(1, Math.round(bm.width * k)); const h = Math.max(1, Math.round(bm.height * k));
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bm, 0, 0, w, h); bm.close?.();
      photo = { rgba: g.getImageData(0, 0, w, h).data, w, h, name: (file.name || 'photo').replace(/\.[^.]+$/, ''), canvas: c };
      raw = null; mask = null; undo.length = 0; size = Math.max(8, Math.round(Math.max(w, h) / 30));
      busy = ''; find();
    } catch (e) { busy = ''; err = `Couldn't open that photo: ${e.message}`; draw(); }
  }

  // ---------- finding the subject ----------
  function find(download = !!prefs.have[prefs.model]) {
    if (!photo) return;
    const m = MODELS[prefs.model];
    if (!download) { busy = ''; say('find', `The ${m[0]} model (${m[1]} MB) downloads once, then works offline.`); draw(); return; }
    busy = prefs.have[prefs.model] ? 'Finding the subject… (on this phone)' : `Downloading the ${m[0]} model (${m[1]} MB, once)…`;
    say('find', busy); draw();
    worker ??= new Worker(new URL('../../tools/editor/cutout-worker.js', import.meta.url), { type: 'module' });
    const id = Date.now();
    worker.onmessage = ({ data: d }) => {
      if (!alive || d.id !== id) return;
      if (d.type === 'progress' && d.total) { busy = `Downloading the ${m[0]} model: ${Math.round((d.loaded / d.total) * 100)}% (once)`; drawBusy(); return; }
      if (d.type === 'error') {
        busy = '';
        if (d.needsDownload) { prefs.have[prefs.model] = false; savePrefs(); say('find', 'The model needs downloading again.'); }
        else err = `Couldn't find the subject: ${d.message}`;
        draw(); return;
      }
      if (d.type !== 'done') return;
      prefs.have[prefs.model] = true; savePrefs();
      raw = d.mask; mask = Uint8Array.from(raw); undo.length = 0; busy = '';
      if (coverage(mask) < 0.004) err = 'No clear subject was found: brush 🖌 Keep over it.';
      say('touch', 'Brush 🖌 Keep over anything missing, ✖ Erase what shouldn\'t be there; or go on to ✨ Sticker.');
      draw();
    };
    worker.postMessage({ id, type: 'find', model: prefs.model, download, image: { data: photo.rgba, width: photo.w, height: photo.h } });
  }

  // ---------- the result ----------
  const lineOf = () => (prefs.line ? { width: Math.round((prefs.line / 100) * Math.max(photo.w, photo.h) * 0.6), color: LINE_COLORS[prefs.lineColor][1] } : null);
  const shadowOf = () => (prefs.shadow ? { blur: Math.max(3, Math.round(Math.max(photo.w, photo.h) / 90)), dx: 0, dy: Math.round(Math.max(photo.w, photo.h) / 120), alpha: 0.45 } : null);
  const backOf = () => (prefs.back === 'white' ? [255, 255, 255] : prefs.back === 'color' ? hexRgb(prefs.backColor) : null);
  function result() {
    const m = edge(mask, photo.w, photo.h, { grow: prefs.grow, soft: prefs.soft });
    const line = lineOf(); const shadow = shadowOf(); const pad = padFor(line, shadow);
    const box = prefs.trim ? bounds(m, photo.w, photo.h) ?? { x: 0, y: 0, w: photo.w, h: photo.h } : { x: 0, y: 0, w: photo.w, h: photo.h };
    return sticker(photo.rgba, m, photo.w, photo.h, { box, pad: prefs.trim || line || shadow ? pad : 0, line, shadow, background: backOf() });
  }
  function paint() {
    if (!photo) return;
    const g = view.getContext('2d');
    if (!mask || step === 'touch') {
      view.width = photo.w; view.height = photo.h;
      g.clearRect(0, 0, photo.w, photo.h);
      if (!mask) { g.drawImage(photo.canvas, 0, 0); return; }
      // (Touching up: the photo faint behind, the subject as it'll be cut, so what to bring back shows.)
      g.globalAlpha = 0.25; g.drawImage(photo.canvas, 0, 0); g.globalAlpha = 1;
      const img = g.getImageData(0, 0, photo.w, photo.h); const cut = new ImageData(photo.w, photo.h);
      for (let i = 0; i < mask.length; i++) { const a = mask[i] / 255; const o = i * 4; cut.data[o] = photo.rgba[o]; cut.data[o + 1] = photo.rgba[o + 1]; cut.data[o + 2] = photo.rgba[o + 2]; cut.data[o + 3] = 255; for (let k = 0; k < 3; k++) cut.data[o + k] = Math.round(cut.data[o + k] * a + img.data[o + k] * (1 - a)); cut.data[o + 3] = Math.max(img.data[o + 3], mask[i]); }
      g.putImageData(cut, 0, 0); return;
    }
    const r = result(); view.width = r.width; view.height = r.height;
    g.putImageData(new ImageData(r.data, r.width, r.height), 0, 0);
  }

  // ---------- touching up ----------
  let last = null;
  const at = (e) => { const b = view.getBoundingClientRect(); return { x: ((e.clientX - b.left) / b.width) * view.width, y: ((e.clientY - b.top) / b.height) * view.height }; };
  view.addEventListener('pointerdown', (e) => { if (step !== 'touch' || !mask) return; view.setPointerCapture(e.pointerId); undo.push(Uint8Array.from(mask)); if (undo.length > 20) undo.shift(); last = at(e); brushLine(mask, photo.w, photo.h, last, last, size, tool === 'keep'); paint(); });
  view.addEventListener('pointermove', (e) => { if (!last) return; const p = at(e); brushLine(mask, photo.w, photo.h, last, p, size, tool === 'keep'); last = p; paint(); });
  const end = () => { if (last) { last = null; drawTools(); } };
  view.addEventListener('pointerup', end); view.addEventListener('pointercancel', end);

  // ---------- saving ----------
  async function blob() {
    const r = result(); const c = document.createElement('canvas'); c.width = r.width; c.height = r.height;
    c.getContext('2d').putImageData(new ImageData(r.data, r.width, r.height), 0, 0);
    return new Promise((ok) => c.toBlob(ok, 'image/png'));
  }
  async function saveIt(how) {
    const b = await blob(); const name = `${photo.name}-cutout.png`;
    try {
      if (how === 'copy') { await navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]); flash('Copied: paste it into a message as a sticker.'); }
      else if (how === 'share' && canShareFiles([new File([b], name, { type: 'image/png' })])) await shareFiles([new File([b], name, { type: 'image/png' })], 'Cutout');
      else { downloadBlob(b, name); flash('Saved to your downloads.'); }
      say('save', 'Saved. Choose another photo, or change the sticker and save again.');
    } catch (e) { if (e?.name !== 'AbortError') flash(`Couldn't: ${e.message}`); }
  }
  const note = el('p', { class: 'small co-flash', 'aria-live': 'polite' });
  const flash = (t) => { note.textContent = t; setTimeout(() => { if (note.textContent === t) note.textContent = ''; }, 4000); };

  // ---------- drawing ----------
  const busyEl = el('p', { class: 'co-busy', 'aria-live': 'polite' });
  const drawBusy = () => { busyEl.textContent = busy; busyEl.hidden = !busy; };
  const toolsEl = el('div', { class: 'co-tools' });
  const pick = el('input', { type: 'file', accept: 'image/*', class: 'visually-hidden', id: 'co-file' });
  pick.addEventListener('change', () => { const f = pick.files[0]; pick.value = ''; choose(f); });
  const seg = (items, on, set, label) => el('div', { class: 'segmented', role: 'group', 'aria-label': label }, ...items.map(([v, n]) => el('button', { type: 'button', class: `seg${on === v ? ' active' : ''}`, 'aria-pressed': String(on === v), text: n, onclick: () => set(v) })));

  function drawTools() {
    if (!photo) { toolsEl.replaceChildren(); return; }
    const models = el('div', { class: 'co-models', role: 'radiogroup', 'aria-label': 'Model' }, ...Object.entries(MODELS).map(([k, [n, mb, what]]) => el('button', { type: 'button', role: 'radio', 'aria-checked': String(prefs.model === k), class: `co-model${prefs.model === k ? ' on' : ''}`, onclick: () => { if (prefs.model === k) return; prefs.model = k; savePrefs(); find(); } },
      el('strong', { text: n }), el('span', { class: 'small muted', text: `${what} · ${prefs.have[k] ? 'on this phone' : `${mb} MB download`}` }))));
    if (!mask) {
      const m = MODELS[prefs.model];
      toolsEl.replaceChildren(models, busy ? null : el('button', { type: 'button', class: 'btn primary co-go', text: prefs.have[prefs.model] ? '✂️ Cut it out' : `⬇️ Download ${m[0]} (${m[1]} MB) and cut it out`, onclick: () => find(true) }),
        el('p', { class: 'small muted', text: 'The model downloads from Hugging Face once and is kept on this phone; your photo is never sent anywhere.' }));
      return;
    }
    const rows = [];
    rows.push(seg([['touch', '🖌 Touch up'], ['style', '✨ Sticker']], step === 'touch' ? 'touch' : 'style', (v) => { say(v, v === 'touch' ? 'Brush 🖌 Keep over anything missing, ✖ Erase what shouldn\'t be there.' : 'Add an outline or a shadow, then save it.'); draw(); }, 'Step'));
    if (step === 'touch') {
      rows.push(seg([['keep', '🖌 Keep'], ['erase', '✖ Erase']], tool, (v) => { tool = v; drawTools(); }, 'Brush'),
        el('label', { class: 'co-field' }, el('span', { class: 'small muted', text: 'Brush size' }), el('input', { type: 'range', min: '2', max: String(Math.round(Math.max(photo.w, photo.h) / 8)), value: size, 'aria-label': 'Brush size', oninput: (e) => { size = Number(e.target.value); } })),
        el('div', { class: 'row' },
          el('button', { type: 'button', class: 'btn', text: '↶ Undo', disabled: !undo.length, onclick: () => { mask = undo.pop(); paint(); drawTools(); } }),
          el('button', { type: 'button', class: 'btn ghost', text: '↺ As found', onclick: () => { undo.push(Uint8Array.from(mask)); mask = Uint8Array.from(raw); paint(); drawTools(); } })));
    } else {
      rows.push(
        el('label', { class: 'co-field' }, el('span', { class: 'small muted', text: `Outline: ${prefs.line ? `${prefs.line}` : 'none'}` }), el('input', { type: 'range', min: '0', max: '6', step: '1', value: prefs.line, 'aria-label': 'Outline width', oninput: (e) => { prefs.line = Number(e.target.value); savePrefs(); paint(); e.target.previousSibling.textContent = `Outline: ${prefs.line || 'none'}`; }, onchange: () => drawTools() })),
        prefs.line ? el('div', { class: 'co-colors', role: 'radiogroup', 'aria-label': 'Outline color' }, ...LINE_COLORS.map(([n, c], i) => el('button', { type: 'button', role: 'radio', 'aria-checked': String(prefs.lineColor === i), 'aria-label': n, class: `co-color${prefs.lineColor === i ? ' on' : ''}`, style: { background: `rgb(${c.join(',')})` }, onclick: () => { prefs.lineColor = i; savePrefs(); paint(); drawTools(); } }))) : null,
        el('div', { class: 'co-checks' },
          el('label', { class: `co-check${prefs.shadow ? ' on' : ''}` }, el('input', { type: 'checkbox', checked: prefs.shadow, onchange: (e) => { prefs.shadow = e.target.checked; savePrefs(); draw(); } }), el('span', { text: 'Shadow' })),
          el('label', { class: `co-check${prefs.trim ? ' on' : ''}` }, el('input', { type: 'checkbox', checked: prefs.trim, onchange: (e) => { prefs.trim = e.target.checked; savePrefs(); draw(); } }), el('span', { text: 'Trim to the subject' }))),
        el('div', { class: 'co-back' }, el('span', { class: 'small muted', text: 'Background' }), seg(BACKS, prefs.back, (v) => { prefs.back = v; savePrefs(); draw(); }, 'Background'),
          prefs.back === 'color' ? el('input', { type: 'color', value: prefs.backColor, 'aria-label': 'Background color', oninput: (e) => { prefs.backColor = e.target.value; savePrefs(); paint(); } }) : null),
        el('label', { class: 'co-field' }, el('span', { class: 'small muted', text: 'Edge: in ↔ out' }), el('input', { type: 'range', min: '-6', max: '6', value: prefs.grow, 'aria-label': 'Move the edge in or out', onchange: (e) => { prefs.grow = Number(e.target.value); savePrefs(); paint(); } })),
        el('label', { class: 'co-field' }, el('span', { class: 'small muted', text: 'Edge: sharp ↔ soft' }), el('input', { type: 'range', min: '0', max: '8', value: prefs.soft, 'aria-label': 'Soften the edge', onchange: (e) => { prefs.soft = Number(e.target.value); savePrefs(); paint(); } })),
        el('div', { class: 'row co-save' },
          el('button', { type: 'button', class: 'btn primary', text: '💾 Save PNG', onclick: () => saveIt(canShareFiles([new File([], 'x.png', { type: 'image/png' })]) ? 'share' : 'download') }),
          el('button', { type: 'button', class: 'btn', text: '📋 Copy', onclick: () => saveIt('copy') })), note);
    }
    toolsEl.replaceChildren(models, ...rows.filter(Boolean));
  }

  function draw() {
    if (!alive) return;
    drawBusy();
    if (!photo) {
      root.replaceChildren(...[el('label', { class: 'co-drop', for: 'co-file' }, el('span', { class: 'co-drop-icon', 'aria-hidden': 'true', text: '✂️' }), el('strong', { text: 'Choose a photo' }), el('span', { class: 'small muted', text: 'Its subject (a person, a pet, a thing) is cut out on this phone, to save as a PNG or a sticker.' })), pick, busyEl,
        err ? el('p', { class: 'bad-text small', text: err }) : null].filter(Boolean));
      return;
    }
    root.replaceChildren(...[
      el('div', { class: `co-stage${step === 'touch' ? ' touching' : ''}` }, view),
      busyEl, err ? el('p', { class: 'bad-text small', text: err }) : null,
      toolsEl,
      el('label', { class: 'btn ghost co-another', for: 'co-file', text: '📷 Another photo' }), pick].filter(Boolean));
    paint(); drawTools();
  }
  say('photo'); draw();
  return () => { alive = false; worker?.terminate(); };
}

function hexRgb(h) { const n = parseInt(String(h).replace('#', ''), 16) || 0; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
