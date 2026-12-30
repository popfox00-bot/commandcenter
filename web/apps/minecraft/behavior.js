// Minecraft → Behavior Packs: a text box for what a behavior pack should do or change, each request saved (on this
// phone, offline too) and copied to your Drive when Saved Files is connected, ready for the next time the app is
// worked on. behavior-core.js has the list. Above them, packs built from requests, ready to download (addons.js).
import { css, el } from '../../lib/dom.js';
import { icon } from '../../lib/icon.js';
import { requests as R } from './behavior-core.js';
import { ADDONS, addonCard, mixCard } from './addons.js';
import { keep, keptList, kept, forget, blobOf, sizeText, dateText, ACCEPT } from './uploads.js';
import { downloadBlob } from '../../lib/files.js';

css(new URL('./behavior.css', import.meta.url));

export function mount(host) {
  const box = el('textarea', { class: 'bp-text', rows: '5', maxlength: '4000', placeholder: 'e.g. Creepers drop gunpowder and a firework star · /home sets a spawn point · zombies don\'t burn in daylight', 'aria-label': 'Behavior pack request' });
  const list = el('ul', { class: 'bp-list', 'aria-label': 'Saved requests' });
  const note = el('p', { class: 'small muted bp-note', 'aria-live': 'polite' });
  const count = el('h3', { class: 'bp-count' });
  const save = el('button', { type: 'button', class: 'btn primary', onclick: () => { if (!box.value.trim()) { box.focus(); return; } R.add(box.value); box.value = ''; drawList(); sync(); } }, icon('check', { size: 16 }), ' Save request');
  box.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) save.click(); });

  async function sync() {
    const { getConfig, savedFiles } = await import('../../lib/saved-files.js');
    const cfg = getConfig(); const file = `${R.DRIVE_FOLDER}/${R.DRIVE_FILE}`;
    if (!cfg) { note.textContent = 'Kept on this phone. Connect Saved Files (Settings) to have them copied to your Drive.'; return; }
    if (!R.needsSync()) { note.textContent = R.list().length ? `All copied to your Drive (${file}).` : ''; return; }
    if (navigator.onLine === false) { note.textContent = 'Kept on this phone; copied to your Drive when you\'re back online.'; return; }
    note.textContent = 'Copying to your Drive…';
    try { await R.sync(savedFiles(cfg)); note.textContent = `Copied to your Drive (${file}).`; } catch (e) { note.textContent = `Kept on this phone; not copied yet: ${e.message}`; }
    drawList();
  }
  function drawList() {
    const items = R.list(); count.textContent = items.length ? `Saved requests (${items.length})` : 'Saved requests';
    list.replaceChildren(...(items.length ? [...items].reverse().map((q) => el('li', { class: 'bp-row' },
      el('span', { class: 'bp-body' }, el('span', { text: q.text }), el('span', { class: 'small muted', text: `${new Date(q.at).toLocaleDateString([], { month: 'short', day: 'numeric' })} · ${q.synced ? 'on your Drive' : 'on this phone'}` })),
      el('button', { type: 'button', class: 'icon-btn', 'aria-label': `Delete request: ${q.text.slice(0, 40)}`, text: '✕', onclick: () => { R.remove(q.id); drawList(); sync(); } })))
      : [el('li', { class: 'small muted', text: 'None yet.' })]));
  }
  host.append(el('div', { class: 'bp' },
    // (Built packs, ready for Minecraft: each a .mcaddon to download.)
    el('h3', { class: 'bp-ready', text: 'Ready to download' }), ownFilesCard(), mixCard(ADDONS), ...ADDONS.map(addonCard),
    el('section', { class: 'card bp-new', 'aria-label': 'New request' },
      el('h3', { text: 'What should your behavior pack do?' }),
      el('p', { class: 'small muted', text: 'New mobs, items, recipes, commands or game rules, or changes to how something works. Each one is saved on this phone (works offline) and copied to your Drive when Saved Files is connected, so it can be built into a behavior pack in a later update.' }),
      box, el('div', { class: 'row' }, save), note),
    el('section', { class: 'card' }, count, list)));
  drawList(); sync();
  const onOnline = () => { if (!host.isConnected) { window.removeEventListener('online', onOnline); return; } sync(); };
  window.addEventListener('online', onOnline);
}

/**
 * Your own files: upload a .mcaddon (an updated pack or mix sent to you) and choose what it's for; it's kept on this
 * phone, and that card's Download gives it from then on (until you remove it). "On its own" files are listed here.
 */
function ownFilesCard() {
  const input = el('input', { type: 'file', accept: ACCEPT, class: 'bp-file', 'aria-label': 'Choose a .mcaddon file' });
  const what = el('select', { 'aria-label': 'What it\'s for' },
    el('option', { value: 'mix', text: 'One pack from several (the mix)' }), ...ADDONS.map((a) => el('option', { value: a.dir, text: a.title })), el('option', { value: 'other', text: 'On its own (kept here)' }));
  const status = el('p', { class: 'small muted', 'aria-live': 'polite' });
  const list = el('ul', { class: 'bp-list', 'aria-label': 'Your files' });
  const titleOf = (t) => (t === 'mix' ? 'the mix' : t.startsWith('other:') ? 'on its own' : (ADDONS.find((a) => a.dir === t)?.title ?? t));
  const changed = () => document.dispatchEvent(new Event('cc-mcuploads'));
  async function draw() {
    if (list.dataset.shown && !list.isConnected) { document.removeEventListener('cc-mcuploads', draw); return; } list.dataset.shown = '1';
    const all = await keptList();
    list.replaceChildren(...(all.length ? all.map((v) => el('li', { class: 'bp-row' },
      el('span', { class: 'bp-body' }, el('span', { text: v.name }), el('span', { class: 'small muted', text: `For ${titleOf(v.target)} · ${sizeText(v.size)} · ${dateText(v.at)}` })),
      el('button', { type: 'button', class: 'btn small', 'aria-label': `Download ${v.name}`, text: 'Download', onclick: async () => { const f = await kept(v.target); if (f) downloadBlob(blobOf(f), f.name); } }),
      el('button', { type: 'button', class: 'icon-btn', 'aria-label': `Remove ${v.name}`, text: '✕', onclick: async () => { await forget(v.target); status.textContent = `${v.name} removed.`; changed(); } })))
      : [el('li', { class: 'small muted', text: 'None yet.' })]));
  }
  const save = el('button', { type: 'button', class: 'btn primary', onclick: async () => {
    const file = input.files?.[0]; if (!file) { status.textContent = 'Choose a file first.'; input.click(); return; }
    const target = what.value === 'other' ? `other:${Date.now().toString(36)}` : what.value;
    save.disabled = true; status.textContent = 'Saving…';
    try { const m = await keep(target, file); status.textContent = `${m.name} kept on this phone for ${titleOf(target)}${target.startsWith('other:') ? '' : ': its Download gives this file now'}.`; input.value = ''; changed(); }
    catch (e) { status.textContent = e.message || 'Couldn\'t keep that file (is the phone\'s storage full?)'; }
    save.disabled = false;
  } }, icon('check', { size: 16 }), el('span', { text: ' Keep this file' }));
  draw(); document.addEventListener('cc-mcuploads', draw);
  return el('section', { class: 'card bp-addon bp-own-files', 'aria-label': 'Your own files' },
    el('h3', { text: 'Your own files' }),
    el('p', { class: 'small', text: 'Got an updated pack or mix as a file? Upload it here and choose what it\'s for. It\'s kept on this phone (offline too), and that pack\'s Download gives your file instead of building its own, until you remove it.' }),
    el('div', { class: 'row' }, input), el('label', { class: 'row small' }, el('span', { text: 'For: ' }), what), el('div', { class: 'row' }, save), status, list);
}
