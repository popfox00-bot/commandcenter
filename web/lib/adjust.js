// Adjustments made easy to read (the Vault's Editor: Faces, Fashion, Reverse Fill): a slider with an icon and its
// name above it, what its two ends mean under it ("Exact" … "Loose"), and a line saying what it does.
// The slider itself (its input and its value) is the tool's own: this only frames it.

import { el } from './dom.js';

/**
 * A slider framed as an adjustment. `slider`: the tool's range row (an input[type=range] and its output).
 * { icon, title, help, low, high } (all but title optional). Returns the box (class `adj`).
 */
export function adjustBox({ icon = '', title, help = '', low = '', high = '' }, slider) {
  const head = el('div', { class: 'adj-head' },
    icon ? el('span', { class: 'adj-icon', 'aria-hidden': 'true', text: icon }) : null,
    el('strong', { class: 'adj-title', text: title }));
  // (The value, beside the name: moved from the end of the slider's row.)
  const out = slider.querySelector('output'); if (out) { out.classList.add('adj-value'); head.append(out); }
  return el('div', { class: 'adj' }, head, slider,
    low || high ? el('div', { class: 'adj-ends', 'aria-hidden': 'true' }, el('span', { text: low ? `◂ ${low}` : '' }), el('span', { text: high ? `${high} ▸` : '' })) : null,
    help ? el('p', { class: 'adj-help', text: help }) : null);
}

/**
 * The colors on the photo, said in words: [[color, what it shows]] as dots in a row (class `zone-key`).
 */
export function zoneKey(list) {
  return el('div', { class: 'zone-key', role: 'note', 'aria-label': 'What the colors on the photo show' },
    ...list.filter(Boolean).map(([color, text]) => el('span', { class: 'zone-key-item' }, el('span', { class: 'zone-key-dot', style: { background: color }, 'aria-hidden': 'true' }), el('span', { text }))));
}

/** Tells the Editor around a tool which step it's on, and what to do now (lib: the Vault's Editor, apps/vedit). */
export function reportStep(node, step, hint = '') {
  node?.dispatchEvent(new CustomEvent('edit-step', { bubbles: true, detail: { step, hint } }));
}
