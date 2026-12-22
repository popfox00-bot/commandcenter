// The Vault's Editor: one app for what's done to people in photos, each a way of its own: 🎭 Faces (FM: Quick Swap,
// Best face, Characters), 👕 Fashion (a piece of clothing from one photo put on someone in another) and 🎨 Reverse
// Fill (a label, logo or stain taken off, or a piece of clothing recolored) and 🩹 Blemish (a spot tapped or an
// area dragged across, taken out and rebuilt from around it). Along its top: the three, each with its
// icon and what it does, and under them the steps of the one open (done ✓, the one you're on lit), with what to do
// now. The tool itself is below, as it was: each keeps its own photo and session. Each way has its own address
// (#/fm, #/fashion, #/refill, so links, recents and Socials' Open in… go straight there); #/vedit opens the one
// used last.

import { css, cssReady, el } from '../../lib/dom.js';

css(new URL('./vedit.css', import.meta.url));

/** The three ways: [id (its app and address), icon, name, what it does]. */
export const MODES = [
  ['fm', '🎭', 'Faces', 'Swap a face · Characters · Best face'],
  ['fashion', '👕', 'Fashion', 'Put clothes from one photo on someone'],
  ['refill', '🎨', 'Reverse Fill', 'Take off a logo · Recolor clothes'],
  ['blemish', '🩹', 'Blemish', 'Tap or drag to blend away marks'],
  ['textrm', '🔤', 'Text Removal', 'Find text, take off just its letters'],
  ['cutout', '✂️', 'Background Remover', 'Cut out the subject · Stickers'],
];

/** Each way's steps: [id, icon, name]. The tool says which it's on (lib/adjust.js reportStep). */
export const STEPS = {
  fm: [['photo', '📷', 'Photo'], ['face', '🙂', 'Find faces'], ['change', '🎭', 'Swap or insert'], ['adjust', '🎚', 'Fit & blend'], ['save', '💾', 'Save']],
  fashion: [['photos', '📷', 'Two photos'], ['pick', '✂️', 'Pick the piece'], ['put', '🧍', 'Put it on'], ['adjust', '🎚', 'Fine-tune'], ['save', '💾', 'Save']],
  refill: [['photo', '📷', 'Photo'], ['piece', '👕', 'Choose the area'], ['color', '🎯', 'Pick the color'], ['fill', '✨', 'Remove & fill'], ['save', '💾', 'Save']],
  blemish: [['photo', '📷', 'Photo'], ['mark', '🩹', 'Tap or drag'], ['check', '✨', 'Fixing'], ['save', '💾', 'Save']],
  textrm: [['photo', '📷', 'Photo'], ['find', '🔎', 'Find text'], ['choose', '☑️', 'Choose'], ['remove', '✨', 'Remove'], ['save', '💾', 'Save']],
  cutout: [['photo', '📷', 'Photo'], ['find', '✂️', 'Cut out'], ['touch', '🖌', 'Touch up'], ['style', '✨', 'Sticker'], ['save', '💾', 'Save']],
};

const FIRST_HINT = {
  fm: 'Choose a photo with a face in it (or ⚡ Quick Swap with two).',
  fashion: 'Choose the photo of the person to dress, and the photo with the piece of clothing.',
  refill: 'Choose a photo: the clothes in it are found by themselves.',
  blemish: 'Choose a photo, then tap a spot or drag across a mark to blend it away.',
  textrm: 'Choose a photo: the text in it is found and listed for you to take off.',
  cutout: 'Choose a photo: its subject is cut out from the background, on this phone.',
};

const LAST_KEY = 'vedit.mode';
const lastMode = () => { try { const m = localStorage.getItem(LAST_KEY); return MODES.some(([id]) => id === m) ? m : 'fm'; } catch { return 'fm'; } };

async function mountTool(mode, host) {
  const mod = await (mode === 'fashion' ? import('../fashion/fashion.js') : mode === 'refill' ? import('../refill/refill.js') : mode === 'blemish' ? import('../blemish/blemish.js') : mode === 'textrm' ? import('../textrm/textrm.js') : mode === 'cutout' ? import('../cutout/cutout.js') : import('../fm/fm.js'));
  await cssReady(); // (its own style sheet in first)
  return mod.mount(host);
}

/** The Editor with one way open (`mode`: fm, fashion or refill). */
export function mountMode(host, mode) {
  try { localStorage.setItem(LAST_KEY, mode); } catch { /* private window */ }
  const steps = STEPS[mode];
  let on = steps[0][0];
  const tabs = el('nav', { class: 've-modes', 'aria-label': 'Editor: what to do' }, ...MODES.map(([id, icon, name, what]) => el('a', {
    class: `ve-mode${id === mode ? ' active' : ''}`, href: `#/${id}`, 'data-mode': id, 'aria-current': id === mode ? 'page' : null,
  }, el('span', { class: 've-mode-icon', 'aria-hidden': 'true', text: icon }), el('span', { class: 've-mode-text' }, el('strong', { text: name }), el('span', { class: 've-mode-what', text: what })))));
  const strip = el('ol', { class: 've-steps', 'aria-label': 'Steps' });
  const hint = el('p', { class: 've-hint', 'aria-live': 'polite', text: FIRST_HINT[mode] });
  // (The hint keeps one height, 3 lines, whatever it says: the photo below it never jumps.)
  const drawSteps = () => {
    const at = Math.max(0, steps.findIndex(([id]) => id === on));
    strip.replaceChildren(...steps.map(([id, icon, name], i) => el('li', {
      class: `ve-step${i < at ? ' done' : ''}${i === at ? ' now' : ''}`, 'data-step': id, 'aria-current': i === at ? 'step' : null,
    }, el('span', { class: 've-step-n', 'aria-hidden': 'true', text: i < at ? '✓' : String(i + 1) }), el('span', { class: 've-step-icon', 'aria-hidden': 'true', text: icon }), el('span', { class: 've-step-name', text: name }))));
  };
  drawSteps();
  const body = el('div', { class: 've-tool' });
  const shell = el('div', { class: 've', 'data-mode': mode },
    el('header', { class: 've-head' }, tabs, strip, hint), body);
  host.append(shell);
  body.addEventListener('edit-step', (e) => {
    const { step, hint: h } = /** @type {CustomEvent} */ (e).detail ?? {};
    if (step && steps.some(([id]) => id === step) && step !== on) { on = step; drawSteps(); }
    hint.textContent = h || (on === steps[0][0] ? FIRST_HINT[mode] : '');
  });
  let unmount = null; let gone = false;
  mountTool(mode, body).then((u) => { if (gone) u?.(); else unmount = typeof u === 'function' ? u : null; })
    .catch((err) => body.replaceChildren(el('p', { class: 'bad-text', text: `Couldn't open it: ${err.message}` })));
  return () => { gone = true; unmount?.(); };
}

/** The app at #/fm, #/fashion or #/refill: the Editor with that way open. */
export const forMode = (mode) => ({ mount: (host) => mountMode(host, mode) });

/** #/vedit (the Vault's Editor tile): the way used last. */
export function mount(host) {
  location.replace(`#/${lastMode()}`);
  host.append(el('p', { class: 'muted center', text: 'Opening the Editor…' }));
}
