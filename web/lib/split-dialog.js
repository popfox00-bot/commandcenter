// The question for a file too big for Saved Files: 1) don't save it there, or 2) save it as a folder of split files,
// each under 24 MB. → a promise of 'skip' or 'split'.
import { el } from './dom.js';

export function askSplit({ name, size, parts, what = 'Saved Files', keepNote = 'It isn\'t saved there.' }) {
  return new Promise((resolve) => {
    const mb = (n) => `${(n / 1048576).toFixed(n >= 104857600 ? 0 : 1)} MB`;
    const done = (v) => { dlg.close(); dlg.remove(); resolve(v); };
    const dlg = el('dialog', { class: 'ed-dialog split-dialog', 'aria-label': 'Too big to save in one piece' }, el('div', { class: 'sheet' },
      el('h2', { text: 'Too big to save in one piece' }),
      el('p', { text: `"${name}" is ${mb(size)}: ${what} takes 24 MB a file at most.` }),
      el('div', { class: 'split-choices' },
        el('button', { type: 'button', class: 'btn', onclick: () => done('skip') }, el('strong', { text: '1. Don\'t save it' }), el('span', { class: 'small', text: ` ${keepNote}` })),
        el('button', { type: 'button', class: 'btn primary', onclick: () => done('split') }, el('strong', { text: `2. Save as ${parts} split files` }), el('span', { class: 'small', text: ' Equal parts, each under 24 MB, together in one folder.' })))));
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); done('skip'); });
    document.body.append(dlg); dlg.showModal();
  });
}
