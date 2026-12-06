// Socials' VSCO front: chosen instead of the Sports front in ⚙ Settings (Front: Sports or VSCO). A quiet,
// black-and-white look. Type a VSCO username (or paste a vsco.co link) and Open takes you to that profile on VSCO's own
// site in a new tab. Nothing is fetched or saved from VSCO; only the names you keep stay, on this device. Its ⚙ holds
// the front switch and Admin.

import { el, fill, store } from '../../lib/dom.js';

const SAVED_KEY = 'cc.socials.vsco';

/** A VSCO username from what was typed: "@name", "name", "vsco.co/name/gallery", a full link. → '' if it isn't one. */
export function vscoName(raw) {
  let s = String(raw ?? '').trim();
  const m = /^(?:https?:\/\/)?(?:www\.)?vsco\.co\/([^/?#\s]+)/i.exec(s); if (m) s = m[1];
  s = s.replace(/^@/, '').toLowerCase();
  return /^[a-z0-9][a-z0-9_.-]{0,29}$/.test(s) ? s : '';
}
/** Its profile on VSCO's site. */
export const vscoUrl = (name) => `https://vsco.co/${encodeURIComponent(name)}/gallery`;

/** The VSCO front in `host`; `onAdmin()` when Admin is chosen, `onFront(id)` when the front is switched. → cleanup. */
export function vscoFront(host, { onAdmin, onFront }) {
  document.body.classList.add('socials-vsco');
  const saved = () => store.json(SAVED_KEY, []) ?? [];
  const keep = (list) => store.set(SAVED_KEY, JSON.stringify(list.slice(0, 30)));
  const root = el('div', { class: 'vs' });
  const input = el('input', { class: 'vs-q', type: 'search', autocapitalize: 'none', autocorrect: 'off', spellcheck: false, enterkeyhint: 'go', 'aria-label': 'VSCO username', placeholder: 'username or vsco.co link' });
  const note = el('p', { class: 'vs-note', 'aria-live': 'polite' });
  const list = el('div', { class: 'vs-list' });
  const sheet = el('div', { class: 'sp-sheet vs-sheet', hidden: true, role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Settings' });

  function open(name) {
    const n = vscoName(name);
    if (!n) { note.textContent = 'That isn\'t a VSCO username: letters, numbers, dots, dashes or underscores.'; note.classList.add('bad'); return; }
    note.textContent = ''; note.classList.remove('bad');
    keep([{ name: n, at: Date.now() }, ...saved().filter((x) => x.name !== n)]); draw();
    window.open(vscoUrl(n), '_blank', 'noopener,noreferrer');
  }
  function draw() {
    const names = saved();
    fill(list, names.length ? [el('h2', { class: 'vs-h', text: 'Recent' }), ...names.map((x) => el('div', { class: 'vs-row' },
      el('a', { class: 'vs-name', href: vscoUrl(x.name), target: '_blank', rel: 'noopener noreferrer', onclick: () => { keep([{ ...x, at: Date.now() }, ...saved().filter((y) => y.name !== x.name)]); setTimeout(draw); } }, el('span', { class: 'vs-dot', 'aria-hidden': 'true', text: x.name[0] }), el('span', { text: x.name })),
      el('button', { type: 'button', class: 'vs-x', 'aria-label': `Remove ${x.name}`, text: '✕', onclick: () => { keep(saved().filter((y) => y.name !== x.name)); draw(); } }))),
    el('button', { type: 'button', class: 'vs-clear', text: 'Clear all', onclick: () => { keep([]); draw(); } })]
      : el('p', { class: 'vs-empty', text: 'Profiles you open show here.' }));
  }
  function openSheet() {
    fill(sheet, el('div', { class: 'sp-sheet-card' },
      el('div', { class: 'sp-sheet-head' }, el('strong', { text: 'Settings' }), el('button', { type: 'button', class: 'sp-icon', 'aria-label': 'Close', text: '✕', onclick: () => { sheet.hidden = true; } })),
      el('button', { type: 'button', class: 'btn block sp-admin sp-admin-top', text: '🔐 Admin', onclick: () => { sheet.hidden = true; onAdmin(); } }),
      frontSwitch('vsco', (id) => { sheet.hidden = true; onFront(id); }),
      el('p', { class: 'small muted', text: 'VSCO profiles open on VSCO\'s own site. Nothing is downloaded; only the names you open are kept, on this device.' })));
    sheet.hidden = false;
  }
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); open(input.value); } });
  root.append(
    el('div', { class: 'vs-top' }, el('span', { class: 'vs-logo', text: 'vsco' }), el('button', { type: 'button', class: 'sp-icon vs-icon', 'aria-label': 'Settings', text: '⚙', onclick: openSheet })),
    el('div', { class: 'vs-search' }, input, el('button', { type: 'button', class: 'vs-go', text: 'Open', onclick: () => open(input.value) })),
    note, list, sheet);
  host.append(root); draw();
  return () => { document.body.classList.remove('socials-vsco'); };
}

/** Settings' Front switch: Sports or VSCO (the chosen one marked); `pick(id)` on a change. */
export function frontSwitch(now, pick) {
  return el('div', { class: 'sp-front' }, el('h3', { class: 'sp-sheet-h', text: 'Front' }),
    el('div', { class: 'segmented', role: 'radiogroup', 'aria-label': 'Front' }, [['sports', '🏆 Sports'], ['vsco', '◯ VSCO']].map(([id, t]) =>
      el('button', { type: 'button', role: 'radio', class: `seg${now === id ? ' active' : ''}`, 'aria-checked': String(now === id), text: t, onclick: () => { if (id !== now) pick(id); } }))));
}
