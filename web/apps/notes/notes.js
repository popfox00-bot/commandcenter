// Notes app: notes (text or checklists, with photos, voice memos and files of any kind) and a grocery list
// that sorts itself by store section with an icon per food type. "My items" remembers what you buy,
// including a photo of the exact brand, so whoever shops gets the right one. Everything stays on the
// phone (IndexedDB). A note can be encrypted (notes-lock.js): then only its title shows until Unlock,
// and its text, checklist, photos, memos and files are kept encrypted.
// Routes: #/notes (notes), #/notes/grocery.

import { takeIntent, setIntent } from '../../lib/intents.js';
import { linkables, noteLinks, backlinks, mentions } from '../../lib/links-core.js';
import { record } from '../../lib/activity-mod.js';
import { css, el, about, store } from '../../lib/dom.js';
import { idb } from '../../lib/idb.js';
import { task } from '../../lib/progress.js';
import { sniffType, decodeImage, fitSize, drawToCanvas, canvasToBlob } from '../../lib/image.js';
import { shareFiles, canShareFiles, downloadBlob, formatBytes } from '../../lib/files.js';
import { makeNotesLock, sealJSON, openJSON, sealBlob, openBlob } from './notes-lock.js';
import { CATEGORIES, CATEGORY, categorize, itemIcon, makeItem, findInCatalog, suggest, groupItems, listToText, sortNotes, notePreview, normalizeName } from './notes-core.js';

css(new URL('./notes.css', import.meta.url));

const NOTES_KEY = 'notes.v1';
const GROCERY_KEY = 'grocery.v1';
const photoKey = (id) => `notes.photo.${id}`;
const memoKey = (id) => `notes.memo.${id}`;
const fileKey = (id) => `notes.file.${id}`;
const LATER_KEY = 'cc.notes.lock.later'; // "Not now" on the Encrypted Notes set-up card
const FACE_LATER_KEY = 'cc.notes.faceid.later'; // "Not now" on the Face ID offer
const PASSKEY_AREA = 'notes';
const passkeys = () => import('../../lib/passkey.js');
const flag = (k) => { try { return localStorage.getItem(k) === '1'; } catch { return false; } };
const setFlag = (k) => { try { localStorage.setItem(k, '1'); } catch { /* private mode */ } };

// One lock for this app's lifetime: unlocked, every encrypted note stays open until a reload or Lock.
const lock = makeNotesLock();
const isMedia = (t) => /^(image|video|audio)\//.test(t ?? '');
const EXT_TYPES = { gif: 'image/gif', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic', heif: 'image/heif', avif: 'image/avif', svg: 'image/svg+xml', mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', aac: 'audio/aac', ogg: 'audio/ogg', pdf: 'application/pdf', txt: 'text/plain', md: 'text/markdown', csv: 'text/csv', json: 'application/json', zip: 'application/zip' };
const typeOf = (file) => file.type || EXT_TYPES[(/\.([a-z0-9]+)$/i.exec(file.name ?? '')?.[1] ?? '').toLowerCase()] || 'application/octet-stream';
const isText = (t) => /^text\/|\/json$/.test(t ?? '');
const fileIcon = (t) => (t.startsWith('image/') ? '🖼️' : t.startsWith('video/') ? '🎬' : t.startsWith('audio/') ? '🎵' : t === 'application/pdf' ? '📕' : isText(t) ? '📄' : /zip/.test(t) ? '🗜️' : '📎');
const MAX_FILE = 250 * 1024 * 1024;

/** Keep a photo/memo/file record; an encrypted note's blobs are encrypted first. */
async function putRec(k, rec, locked) {
  if (!locked) return idb.set(k, rec);
  const key = lock.key(); if (!key) throw new Error('Unlock Notes first.');
  const out = { sealed: true };
  for (const [f, v] of Object.entries(rec)) out[f] = v instanceof Blob ? await sealBlob(key, v) : v;
  return idb.set(k, out);
}
/** A record back, decrypted when it was encrypted (null while Notes is locked). */
async function getRec(k) {
  const rec = await idb.get(k);
  if (!rec?.sealed) return rec;
  const key = lock.key(); if (!key) return null;
  const out = {};
  for (const [f, v] of Object.entries(rec)) if (f !== 'sealed') out[f] = v?.iv && v?.data ? await openBlob(key, v) : v;
  return out;
}
const recKeys = (n) => [...(n.photos ?? []).map(photoKey), ...(n.memos ?? []).map((m) => memoKey(m.id)), ...(n.files ?? []).map((f) => fileKey(f.id))];
/** Encrypt (or decrypt) a note's photos, memos and files where they're kept. */
async function reseal(n, locked) {
  for (const k of recKeys(n)) { const rec = await getRec(k); if (rec) await putRec(k, rec, locked); }
}

// ---------- voice memos ----------

/** A type of audio this browser can record: AAC on iPhone, Opus elsewhere. */
const memoType = () => ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg'].find((t) => globalThis.MediaRecorder?.isTypeSupported?.(t)) ?? '';
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/**
 * Record from the microphone until stop() is called: { stop: () => Promise<{ blob, seconds }>, cancel }.
 * Throws when there's no microphone or it isn't allowed.
 */
async function startRecording(onTick) {
  if (!navigator.mediaDevices?.getUserMedia || !globalThis.MediaRecorder) throw new Error('Recording isn\'t available in this browser.');
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { throw new Error('Allow the microphone for this app to record a memo.'); }
  const type = memoType();
  const rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
  const chunks = []; const t0 = Date.now();
  rec.addEventListener('dataavailable', (e) => { if (e.data.size) chunks.push(e.data); });
  const timer = setInterval(() => onTick?.((Date.now() - t0) / 1000), 250);
  rec.start(1000);
  const end = () => { clearInterval(timer); stream.getTracks().forEach((t) => t.stop()); };
  return {
    stop: () => new Promise((resolve) => {
      rec.addEventListener('stop', () => { end(); resolve({ blob: new Blob(chunks, { type: rec.mimeType || type || 'audio/webm' }), seconds: (Date.now() - t0) / 1000 }); }, { once: true });
      rec.stop();
    }),
    cancel: () => { try { rec.stop(); } catch { /* stopped */ } end(); },
  };
}
const uid = () => crypto.randomUUID();

// ---------- photos ----------

/** Store a photo (downscaled JPEG + thumbnail). Returns its id. */
async function savePhoto(file, locked = false) {
  const bitmap = await decodeImage(file, await sniffType(file));
  const big = fitSize(bitmap.width, bitmap.height, 1600);
  const small = fitSize(bitmap.width, bitmap.height, 360);
  const full = await canvasToBlob(drawToCanvas(bitmap, big.width, big.height, '#ffffff'), 'image/jpeg', 0.85);
  const thumb = await canvasToBlob(drawToCanvas(bitmap, small.width, small.height, '#ffffff'), 'image/jpeg', 0.8);
  bitmap.close?.();
  const id = uid();
  await putRec(photoKey(id), { full, thumb, at: Date.now() }, locked);
  return id;
}

export function mount(host) {
  const urls = new Map(); // `${id}:${size}` -> object URL
  const photoUrl = async (id, size = 'thumb') => {
    const k = `${id}:${size}`;
    if (urls.has(k)) return urls.get(k);
    const rec = await getRec(photoKey(id));
    if (!rec?.[size]) return null;
    const u = URL.createObjectURL(rec[size]);
    urls.set(k, u);
    return u;
  };
  /** An <img> that fills in once the photo is read from storage. */
  const photoImg = (id, cls, size = 'thumb') => {
    const img = el('img', { class: cls, alt: '' });
    photoUrl(id, size).then((u) => { if (u) img.src = u; else img.remove(); });
    return img;
  };
  function viewPhoto(id, caption = '') {
    const dlg = el('dialog', { class: 'nt-viewer' },
      el('div', { class: 'nt-viewer-body' }, photoImg(id, 'nt-viewer-img', 'full'), caption ? el('p', { text: caption }) : null,
        el('button', { class: 'btn', text: 'Close', onclick: () => dlg.close() })));
    dlg.addEventListener('close', () => dlg.remove());
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
    document.body.append(dlg);
    dlg.showModal();
  }
  /** Camera / library buttons; calls onFile(file). Inputs get unique ids so labels work. */
  function photoButtons(onFile, { camera = '📷 Take photo', library = 'Choose photo' } = {}) {
    const mk = (capture) => {
      const id = `nt-in-${uid().slice(0, 8)}`;
      const input = el('input', { type: 'file', accept: 'image/*,.heic,.heif', class: 'visually-hidden', id, ...(capture ? { capture: 'environment' } : {}) });
      input.addEventListener('change', () => { const f = input.files[0]; input.value = ''; if (f) onFile(f); });
      return [el('label', { class: `btn small-btn${capture ? ' primary' : ''}`, for: id, text: capture ? camera : library }), input];
    };
    return el('div', { class: 'row wrap nt-photo-btns' }, ...mk(true), ...mk(false));
  }

  const seg = el('div', { class: 'segmented nt-tabs', role: 'tablist', 'data-sections': true });
  const panes = { notes: el('section', { class: 'nt-pane' }), grocery: el('section', { class: 'nt-pane' }) };
  host.append(seg, ...Object.values(panes));
  const current = () => (location.hash.split('/')[2] === 'grocery' ? 'grocery' : 'notes');
  function show() {
    const id = current();
    seg.replaceChildren(...[['notes', '📝 Notes'], ['grocery', '🛒 Grocery']].map(([k, label]) => el('a', {
      class: `seg${k === id ? ' active' : ''}`, role: 'tab', 'aria-selected': String(k === id), text: label, href: k === 'notes' ? '#/notes' : '#/notes/grocery',
    })));
    for (const [k, p] of Object.entries(panes)) p.hidden = k !== id;
    (id === 'notes' ? notes : grocery).render();
  }

  // =====================================================================
  // Grocery
  // =====================================================================

  const grocery = (() => {
    const pane = panes.grocery;
    let data = { items: [], catalog: [] };
    let loaded = false;
    let view = 'list'; // list | catalog
    let typed = '';
    const save = () => idb.set(GROCERY_KEY, data);
    const load = async () => { if (!loaded) { data = { items: [], catalog: [], ...((await idb.get(GROCERY_KEY)) ?? {}) }; loaded = true; } };
    const catalogOf = (item) => (item.catalogId ? data.catalog.find((c) => c.id === item.catalogId) : null);

    function add(text) {
      const t = text.trim();
      if (!t) return;
      const item = makeItem(t, data.catalog);
      const dup = data.items.find((i) => !i.done && normalizeName(i.name) === normalizeName(item.name));
      if (dup) { if (item.qty) dup.qty = item.qty; } else { data.items.push(item); record('notes:grocery'); }
      typed = '';
      save(); render(true);
    }
    function addFromCatalog(c) {
      if (!data.items.some((i) => !i.done && i.catalogId === c.id)) { data.items.push({ id: uid(), name: c.name, qty: '', done: false, category: c.category, catalogId: c.id, added: Date.now() }); record('notes:grocery'); }
      typed = '';
      save(); render(true);
    }
    function toggle(item) {
      item.done = !item.done;
      item.doneAt = item.done ? Date.now() : null;
      save(); render();
    }
    function clearCart() {
      const done = data.items.filter((i) => i.done);
      for (const i of done) {
        let c = catalogOf(i) ?? findInCatalog(data.catalog, i.name);
        if (!c) { c = { id: uid(), name: i.name, category: i.category, brand: '', note: '', photoId: null, timesBought: 0 }; data.catalog.push(c); }
        c.timesBought = (c.timesBought ?? 0) + 1;
        c.lastBought = Date.now();
      }
      data.items = data.items.filter((i) => !i.done);
      save(); render();
    }
    async function shareList() {
      const text = listToText(data.items, data.catalog);
      try {
        if (navigator.share) { await navigator.share({ title: 'Grocery list', text }); return; }
      } catch (err) { if (err?.name === 'AbortError') return; }
      try { await navigator.clipboard.writeText(text); alert('List copied. Paste it into a message.'); } catch { alert(text); }
    }

    // ---------- item / catalog editor ----------

    function editItem(item, { catalogOnly = false } = {}) {
      // When editing a list item, brand + photo live on its "My items" entry so they're remembered.
      let entry = catalogOnly ? item : catalogOf(item) ?? findInCatalog(data.catalog, item.name);
      const draft = {
        name: item.name, qty: catalogOnly ? '' : item.qty ?? '', note: catalogOnly ? '' : item.note ?? '',
        category: item.category, brand: entry?.brand ?? '', photoId: entry?.photoId ?? null, remember: !!entry || catalogOnly,
      };
      const photoBox = el('div', { class: 'nt-edit-photo' });
      const drawPhoto = () => photoBox.replaceChildren(...[
        draft.photoId ? el('button', { class: 'nt-photo-big', onclick: () => viewPhoto(draft.photoId, draft.brand || draft.name) }, photoImg(draft.photoId, '', 'full')) : el('p', { class: 'muted small', text: 'Add a photo of the exact product (brand, size, label) so it\'s easy to find on the shelf.' }),
        photoButtons(async (f) => { draft.photoId = await savePhoto(f); draft.remember = true; rememberBox.checked = true; drawPhoto(); }, draft.photoId ? { camera: '📷 Retake', library: 'Choose another' } : undefined),
        draft.photoId ? el('button', { class: 'btn small-btn ghost', text: 'Remove photo', onclick: () => { draft.photoId = null; drawPhoto(); } }) : null,
      ].filter(Boolean));
      const field = (label, key, attrs = {}) => {
        const input = el('input', { value: draft[key] ?? '', ...attrs });
        input.addEventListener('input', () => { draft[key] = input.value; });
        return el('label', {}, label, input);
      };
      const cat = el('select', { 'aria-label': 'Store section' }, ...CATEGORIES.map((c) => el('option', { value: c.id, text: `${c.icon} ${c.name}`, selected: c.id === draft.category })));
      cat.addEventListener('change', () => { draft.category = cat.value; });
      const rememberBox = el('input', { type: 'checkbox', class: 'qr-check-input', id: 'nt-remember', checked: draft.remember });
      rememberBox.addEventListener('change', () => { draft.remember = rememberBox.checked; });

      const dlg = el('dialog', { class: 'ed-dialog' }, el('form', { method: 'dialog', class: 'sheet nt-edit' },
        el('h2', { text: catalogOnly ? 'My item' : 'Edit item' }),
        field('Item', 'name', { required: true, autocapitalize: 'sentences' }),
        catalogOnly ? null : field('Quantity', 'qty', { placeholder: 'e.g. 2, 1 lb, 3 cans' }),
        field('Brand / exact product', 'brand', { placeholder: 'e.g. Tillamook Medium Cheddar 2 lb' }),
        catalogOnly ? null : field('Note for this trip', 'note', { placeholder: 'e.g. if on sale' }),
        el('label', { class: 'field' }, el('span', { text: 'Store section' }), cat),
        el('h3', { text: 'Photo' }), photoBox,
        catalogOnly ? null : el('label', { class: 'qr-checkbox', for: 'nt-remember' }, rememberBox, ' Remember in My items (brand and photo come back next time)'),
        el('div', { class: 'row space' },
          el('button', { type: 'button', class: 'btn ghost bad-text', text: 'Delete', onclick: () => dlg.close('delete') }),
          el('div', { class: 'row' }, el('button', { value: 'cancel', class: 'btn ghost', formnovalidate: true, text: 'Cancel' }), el('button', { value: 'save', class: 'btn primary', text: 'Save' })))));
      drawPhoto();
      dlg.addEventListener('close', () => {
        const how = dlg.returnValue;
        dlg.remove();
        if (how === 'delete') {
          if (catalogOnly) {
            if (!confirm(`Remove "${item.name}" from My items?`)) return;
            data.catalog = data.catalog.filter((c) => c !== item);
            for (const i of data.items) if (i.catalogId === item.id) i.catalogId = null;
            if (item.photoId) idb.del(photoKey(item.photoId));
          } else data.items = data.items.filter((i) => i !== item);
          save(); render(); return;
        }
        if (how !== 'save' || !draft.name.trim()) return;
        const name = draft.name.trim();
        if (catalogOnly) {
          if (item.photoId && item.photoId !== draft.photoId) idb.del(photoKey(item.photoId));
          Object.assign(item, { name, brand: draft.brand.trim(), category: draft.category, photoId: draft.photoId });
        } else {
          Object.assign(item, { name, qty: draft.qty.trim(), note: draft.note.trim(), category: draft.category });
          if (draft.remember) {
            if (!entry) { entry = { id: uid(), name, category: draft.category, brand: '', note: '', photoId: null, timesBought: 0 }; data.catalog.push(entry); }
            if (entry.photoId && entry.photoId !== draft.photoId) idb.del(photoKey(entry.photoId));
            Object.assign(entry, { name, brand: draft.brand.trim(), category: draft.category, photoId: draft.photoId });
            item.catalogId = entry.id;
          }
        }
        save(); render();
      });
      document.body.append(dlg);
      dlg.showModal();
    }

    // ---------- views ----------

    function itemRow(item) {
      const c = catalogOf(item);
      return el('li', { class: `nt-item${item.done ? ' done' : ''}` },
        el('button', { class: 'nt-check', role: 'checkbox', 'aria-checked': String(item.done), 'aria-label': `${item.done ? 'Uncheck' : 'Check'} ${item.name}`, onclick: () => toggle(item) }, item.done ? '✓' : ''),
        el('button', { class: 'nt-item-body', onclick: () => editItem(item) },
          el('span', { class: 'nt-item-icon', 'aria-hidden': 'true', text: itemIcon(item.name, item.category) }),
          el('span', { class: 'nt-item-text' },
            el('strong', { text: `${item.qty ? `${item.qty} ` : ''}${item.name}` }),
            c?.brand || item.note ? el('span', { class: 'muted small', text: [c?.brand, item.note].filter(Boolean).join(' · ') }) : null)),
        c?.photoId ? el('button', { class: 'nt-thumb-btn', 'aria-label': `Photo of ${item.name}`, onclick: () => viewPhoto(c.photoId, c.brand || c.name) }, photoImg(c.photoId, 'nt-thumb')) : null);
    }

    function addBar(focus) {
      const input = el('input', { class: 'nt-add-input', placeholder: 'Add item, e.g. 2 lb ground beef', value: typed, autocomplete: 'off', autocapitalize: 'sentences', enterkeyhint: 'done', 'aria-label': 'Add item' });
      const sugg = el('div', { class: 'chips nt-sugg' });
      const drawSugg = () => {
        const list = typed.trim() ? suggest(data.catalog, typed) : [...data.catalog].sort((a, b) => (b.timesBought ?? 0) - (a.timesBought ?? 0)).slice(0, 10);
        const guess = typed.trim() ? CATEGORY[categorize(typed)] : null;
        sugg.replaceChildren(...[
          guess && !list.length ? el('span', { class: 'muted small', text: `${itemIcon(typed, guess.id)} goes in ${guess.name}` }) : null,
          ...list.filter((c) => !data.items.some((i) => !i.done && i.catalogId === c.id)).map((c) => el('button', { class: 'chip nt-sugg-chip', onclick: () => addFromCatalog(c) },
            c.photoId ? photoImg(c.photoId, 'nt-chip-thumb') : el('span', { 'aria-hidden': 'true', text: itemIcon(c.name, c.category) }), ` ${c.name}`)),
        ].filter(Boolean));
      };
      input.addEventListener('input', () => { typed = input.value; drawSugg(); });
      const form = el('form', { class: 'nt-add' }, input, el('button', { class: 'btn primary', text: 'Add' }));
      form.addEventListener('submit', (e) => { e.preventDefault(); add(input.value); });
      drawSugg();
      if (focus) requestAnimationFrame(() => pane.querySelector('.nt-add-input')?.focus());
      return el('div', {}, form, sugg);
    }

    function renderList(focus) {
      const { groups, done } = groupItems(data.items);
      const open = data.items.length - done.length;
      const kids = [
        el('div', { class: 'row space nt-head' },
          el('strong', { text: open ? `${open} to get` : 'All done' }),
          el('div', { class: 'row' },
            el('button', { class: 'btn small-btn ghost', text: 'My items', onclick: () => { view = 'catalog'; render(); } }),
            el('button', { class: 'btn small-btn ghost', text: 'Share', onclick: shareList }))),
        addBar(focus),
      ];
      if (!data.items.length) kids.push(el('p', { class: 'muted small', text: 'Type what you need. Items sort themselves by store section, and anything you\'ve bought before shows up as a one-tap suggestion with its photo.' }));
      for (const g of groups) {
        kids.push(el('h3', { class: 'nt-section' }, `${g.category.icon} ${g.category.name}`, el('span', { class: 'muted', text: ` ${g.items.length}` })), el('ul', { class: 'nt-items' }, ...g.items.map(itemRow)));
      }
      if (done.length) {
        kids.push(el('div', { class: 'row space nt-section' }, el('h3', { text: `🛒 In the cart (${done.length})` }), el('button', { class: 'btn small-btn', text: 'Clear cart', onclick: clearCart })),
          el('ul', { class: 'nt-items' }, ...done.map(itemRow)));
      }
      pane.replaceChildren(...kids);
    }

    function renderCatalog() {
      const list = [...data.catalog].sort((a, b) => (CATEGORY[a.category]?.order ?? 99) - (CATEGORY[b.category]?.order ?? 99) || a.name.localeCompare(b.name));
      const addNew = () => {
        const c = { id: uid(), name: '', category: 'other', brand: '', note: '', photoId: null, timesBought: 0 };
        const name = prompt('Item name');
        if (!name?.trim()) return;
        c.name = name.trim(); c.category = categorize(name);
        data.catalog.push(c); save(); editItem(c, { catalogOnly: true });
      };
      pane.replaceChildren(
        el('div', { class: 'row space nt-head' },
          el('button', { class: 'btn small-btn ghost', text: '‹ List', onclick: () => { view = 'list'; render(); } }),
          el('button', { class: 'btn small-btn primary', text: '+ New', onclick: addNew })),
        about('Things you buy, with the brand and a photo of the exact product. Items you check off and clear land here automatically. Tap + to add one to the list.'),
        list.length ? el('ul', { class: 'nt-items nt-catalog' }, ...list.map((c) => el('li', { class: 'nt-item' },
          c.photoId ? el('button', { class: 'nt-thumb-btn', onclick: () => viewPhoto(c.photoId, c.brand || c.name) }, photoImg(c.photoId, 'nt-thumb')) : el('span', { class: 'nt-item-icon nt-big-icon', 'aria-hidden': 'true', text: itemIcon(c.name, c.category) }),
          el('button', { class: 'nt-item-body', onclick: () => editItem(c, { catalogOnly: true }) },
            el('span', { class: 'nt-item-text' }, el('strong', { text: c.name }), el('span', { class: 'muted small', text: [c.brand, c.timesBought ? `bought ${c.timesBought}×` : ''].filter(Boolean).join(' · ') || (CATEGORY[c.category] ?? CATEGORY.other).name }))),
          el('button', { class: 'btn small-btn', 'aria-label': `Add ${c.name} to the list`, text: data.items.some((i) => !i.done && i.catalogId === c.id) ? '✓' : '+', onclick: () => { addFromCatalog(c); view = 'catalog'; render(); } })))) : el('p', { class: 'muted small', text: 'Nothing saved yet.' }));
    }

    async function render(focus = false) {
      await load();
      if (view === 'catalog') renderCatalog(); else renderList(focus);
    }
    return { render };
  })();

  // =====================================================================
  // Notes
  // =====================================================================

  const notes = (() => {
    const pane = panes.notes;
    let list = [];
    let loaded = false;
    let query = '';
    let open = null; // note being edited
    let saveTimer = 0;
    // An encrypted note is kept as { id, title, locked, pinned, created, updated, sealed }: its text,
    // checklist, photos, memos and files only inside `sealed`. Unlocked, they're opened into the note
    // in memory (so `body` is there); still sealed, it has no body.
    const isSealed = (n) => n.locked && n.body === undefined;
    const PRIVATE = ['body', 'checklist', 'photos', 'memos', 'files'];
    async function unsealAll() {
      const key = lock.key(); if (!key) return;
      for (const n of list) if (isSealed(n)) { try { Object.assign(n, await openJSON(key, n.sealed)); n.files ??= []; n.memos ??= []; } catch { /* kept sealed */ } }
    }
    const load = async () => { if (!loaded) { list = (await idb.get(NOTES_KEY))?.notes ?? []; loaded = true; await unsealAll(); } };
    async function stored(n) {
      if (!n.locked) return n;
      const { id, title, pinned, created, updated } = n;
      const key = lock.key();
      const sealed = isSealed(n) || !key ? n.sealed : await sealJSON(key, Object.fromEntries(PRIVATE.map((f) => [f, n[f]])));
      return { id, title, locked: true, pinned, created, updated, sealed };
    }
    let writing = Promise.resolve();
    const saveNow = () => (writing = writing.then(async () => idb.set(NOTES_KEY, { notes: await Promise.all(list.map(stored)) })).catch((err) => console.warn('Notes not saved', err)));
    const saveSoon = () => { clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 400); };

    /**
     * Face ID (the Notes passkey): its secret gives the password back, which unlocks. Resolves to
     * { ok } or { ok: false, reason }.
     */
    async function faceUnlock() {
      const pk = await passkeys();
      const r = await pk.usePasskey(PASSKEY_AREA);
      if (!r.ok) return r;
      if (!r.secret) return { ok: false, reason: 'Face ID on this phone can\'t unlock encrypted notes: use the password.' };
      if (await lock.unlock(r.secret)) return { ok: true };
      // (The password it kept no longer works: turned off, so it isn't offered again.)
      pk.removePasskey(PASSKEY_AREA);
      return { ok: false, reason: 'Face ID needs setting up again: use the password.' };
    }
    /** Turn Face ID on for Encrypted Notes (asks for Face ID); `pw` is the Notes password. */
    async function turnOnFaceId(pw) {
      const pk = await passkeys();
      try {
        const r = await pk.createPasskey(PASSKEY_AREA, 'Encrypted Notes', { secret: pw });
        if (!r.prf) { pk.removePasskey(PASSKEY_AREA); alert('This phone\'s Face ID can\'t keep what unlocks encrypted notes (it needs iOS 18 or later with iCloud Keychain). Use the password.'); return false; }
        return true;
      } catch (e) { if (e?.name !== 'NotAllowedError') alert(e.message); return false; }
    }
    /** After the password was typed: offer Face ID once (where the phone has it and it isn't on yet). */
    async function offerFaceId(pw) {
      const pk = await passkeys();
      if (pk.hasPasskey(PASSKEY_AREA) || flag(FACE_LATER_KEY) || !(await pk.deviceCanPasskey())) return;
      await new Promise((resolve) => {
        const dlg = el('dialog', { class: 'ed-dialog', 'aria-label': 'Face ID for Encrypted Notes' });
        dlg.append(el('div', { class: 'sheet nt-lock-form' },
          el('h2', { text: '🙂 Unlock with Face ID?' }),
          el('p', { class: 'small muted', text: 'Face ID can unlock your encrypted notes instead of typing the password. The password still works, and you can turn Face ID off in Notes any time.' }),
          el('div', { class: 'row' },
            el('button', { type: 'button', class: 'btn ghost', text: 'Not now', onclick: () => { setFlag(FACE_LATER_KEY); dlg.close(); } }),
            el('button', { type: 'button', class: 'btn primary', text: 'Turn on Face ID', onclick: async () => { await turnOnFaceId(pw); dlg.close(); } }))));
        dlg.addEventListener('close', () => { dlg.remove(); resolve(); });
        document.body.append(dlg); dlg.showModal();
      });
    }

    /** Ask for the Notes password: to set it (the first time) or to unlock. The password once unlocked (null if not). */
    function askPassword({ setup = !lock.hasPassword(), faceId = false } = {}) {
      return new Promise((resolve) => {
        const pw = el('input', { type: 'password', class: 'nt-pw', placeholder: 'Password', autocomplete: setup ? 'new-password' : 'current-password', 'aria-label': 'Notes password' });
        const pw2 = setup ? el('input', { type: 'password', class: 'nt-pw', placeholder: 'Password again', autocomplete: 'new-password', 'aria-label': 'Password again' }) : null;
        const err = el('p', { class: 'small bad-text nt-pw-err', role: 'alert' });
        let ok = null;
        const dlg = el('dialog', { class: 'ed-dialog', 'aria-label': setup ? 'Set a Notes password' : 'Unlock notes' });
        const form = el('form', { class: 'sheet nt-lock-form' },
          el('h2', { text: setup ? '🔒 Set a Notes password' : '🔒 Unlock notes' }),
          setup ? el('p', { class: 'small muted', text: 'It encrypts the notes you choose: only their titles show until you tap Unlock, which opens them all until the app is closed. It can\'t be recovered, so keep it somewhere safe.' }) : null,
          pw, pw2, err,
          el('div', { class: 'row wrap' }, el('button', { type: 'button', class: 'btn ghost', text: 'Cancel', onclick: () => dlg.close() }),
            faceId ? el('button', { type: 'button', class: 'btn', text: '🙂 Use Face ID', onclick: async () => { err.textContent = ''; const r = await faceUnlock(); if (r.ok) { ok = ''; dlg.close(); } else err.textContent = r.reason; } }) : null,
            el('button', { class: 'btn primary', text: setup ? 'Set password' : 'Unlock' })));
        form.addEventListener('submit', async (e) => {
          e.preventDefault(); err.textContent = '';
          try {
            if (setup) {
              if (pw.value !== pw2.value) { err.textContent = 'The passwords don\'t match.'; return; }
              await lock.setPassword(pw.value);
            } else {
              if (lock.waitLeft()) { err.textContent = `Wait ${lock.waitLeft()} s.`; return; }
              if (!(await lock.unlock(pw.value))) { err.textContent = lock.waitLeft() ? `Wait ${lock.waitLeft()} s.` : 'Wrong password.'; pw.select(); return; }
            }
            ok = pw.value; dlg.close();
          } catch (x) { err.textContent = x.message; }
        });
        dlg.append(form);
        dlg.addEventListener('close', () => { dlg.remove(); resolve(ok); });
        document.body.append(dlg); dlg.showModal(); pw.focus();
      });
    }
    /**
     * Unlocked? Face ID first where it's on, else (or when it fails) the password, or setting it the first
     * time. Typed, Face ID is offered once after.
     */
    async function ensureUnlocked() {
      if (lock.isUnlocked()) return true;
      const pk = await passkeys();
      const face = lock.hasPassword() && pk.hasPasskey(PASSKEY_AREA);
      if (!(face && (await faceUnlock()).ok)) {
        const pw = await askPassword({ faceId: face });
        if (pw == null) return false;
        if (pw) await offerFaceId(pw);
      }
      await unsealAll();
      return true;
    }
    /** Lock again: encrypted notes go back to titles only. */
    async function relock() {
      clearTimeout(saveTimer); await saveNow();
      lock.lock();
      for (const u of urls.values()) URL.revokeObjectURL(u);
      urls.clear();
      if (open?.locked) open = null;
      loaded = false; render();
    }
    // ---- ☁️ backup to Saved Files (notes-backup.js) ----
    let backupMsg = '';
    async function savedApi() {
      const lib = await import('../../lib/saved-files.js'); const api = lib.connectedSecure();
      if (!api) throw new Error('Set up Saved Files first (Files → Saved Files).');
      return { lib, api };
    }
    const say = (t) => { backupMsg = t; const p = pane.querySelector('.nt-backup-msg'); if (p) p.textContent = t; };
    // (Each also a card in the work panel, lib/progress.js: how far, then ✓ or what went wrong.)
    const tracked = (t) => (text, i, n) => { say(text); if (n) t.step(i, text, n); else t.detail(text); };
    async function backUpNotes() {
      say('Backing up…'); const t = task('Backing up your notes to Saved Files');
      try {
        clearTimeout(saveTimer); await saveNow();
        const { lib, api } = await savedApi(); const b = await import('./notes-backup.js');
        const r = await b.backUpNotes({ idb, notesKey: NOTES_KEY, lockRecord: lock.record(), api, lib, onProgress: tracked(t) });
        t.done(`Backed up ${r.notes} note${r.notes === 1 ? '' : 's'} to Saved Files`);
        say(`☁️ Backed up ${r.notes} note${r.notes === 1 ? '' : 's'} and ${r.records} photo${r.records === 1 ? '' : 's'}, memo${r.records === 1 ? '' : 's'} and file${r.records === 1 ? '' : 's'} to Saved Files (${b.BACKUP_FOLDER}).${r.skipped.length ? ` ${r.skipped.length} too big for Saved Files (25 MB) left out.` : ''}`);
      } catch (e) { t.fail(e); say(`Couldn't back up: ${e?.message ?? e}`); }
    }
    async function restoreNotes() {
      say('Looking in Saved Files…');
      try {
        clearTimeout(saveTimer); await saveNow();
        const { lib, api } = await savedApi(); const b = await import('./notes-backup.js');
        const found = await b.findBackup({ api, lib }); if (!found) { say(`No Notes backup in Saved Files (${b.BACKUP_FOLDER}) yet.`); return; }
        const when = new Date(found.index.at).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
        if (!confirm(`Restore the Notes backup from ${when} (${found.index.notes.length} notes)? Notes here stay; a note in both keeps its newer copy.`)) { say(''); return; }
        const t = task('Restoring your notes from Saved Files');
        let r; try { r = await b.restoreNotes({ found, idb, notesKey: NOTES_KEY, lock, api, lib, askPassword: (why) => prompt(why), onProgress: tracked(t) }); } catch (e) { t.fail(e); throw e; }
        t.done(`Restored ${r.notes} note${r.notes === 1 ? '' : 's'}`);
        open = null; loaded = false; await load(); render();
        say(`⬇ Restored ${r.notes} note${r.notes === 1 ? '' : 's'} and ${r.records} photo${r.records === 1 ? '' : 's'}, memo${r.records === 1 ? '' : 's'} and file${r.records === 1 ? '' : 's'}.${r.adopted ? ' Encrypted ones open with the backup\'s Notes password (🔒 Unlock).' : ''}`);
      } catch (e) { say(`Couldn't restore: ${e?.message ?? e}`); }
    }

    async function openNote(n) {
      if (isSealed(n) && !(await ensureUnlocked())) return;
      if (isSealed(n)) { alert('This note couldn\'t be opened.'); return; }
      open = n; render();
    }

    function renderList() {
      const search = el('input', { type: 'search', placeholder: 'Search notes', value: query, 'aria-label': 'Search notes', class: 'nt-search' });
      const grid = el('div', { class: 'nt-grid' });
      const draw = () => {
        const shown = sortNotes(list, query);
        grid.replaceChildren(...(shown.length ? shown.map((n) => (n.locked
          // An encrypted note shows its title only, locked or not.
          ? el('button', { class: `nt-card nt-locked${n.pinned ? ' pinned' : ''}`, onclick: () => openNote(n) }, el('strong', { text: `${n.pinned ? '📌 ' : ''}${isSealed(n) ? '🔒' : '🔓'} ${n.title || 'Encrypted note'}` }))
          : el('button', { class: `nt-card${n.pinned ? ' pinned' : ''}`, onclick: () => openNote(n) },
          n.photos?.length ? photoImg(n.photos[0], 'nt-card-img') : null,
          el('strong', { text: `${n.pinned ? '📌 ' : ''}${n.title || (n.checklist ? 'Checklist' : 'Note')}` }),
          el('span', { class: 'small muted nt-card-text', text: notePreview(n) || (n.memos?.length ? 'Voice memo' : '') }),
          n.memos?.length ? el('span', { class: 'small nt-card-memos', text: `🎙 ${n.memos.length} · ${clock(n.memos.reduce((t, m) => t + (m.seconds || 0), 0))}` }) : null,
          n.files?.length ? el('span', { class: 'small nt-card-memos', text: `📎 ${n.files.length} file${n.files.length === 1 ? '' : 's'}` }) : null,
          el('span', { class: 'small muted', text: new Date(n.updated).toLocaleDateString([], { month: 'short', day: 'numeric' }) })))) : [el('p', { class: 'muted small', text: query ? 'No notes match.' : 'No notes yet. Tap New note.' })]));
      };
      search.addEventListener('input', () => { query = search.value; draw(); });
      draw();
      // The first time after this update: offer to set the Encrypted Notes password.
      let later = false; try { later = localStorage.getItem(LATER_KEY) === '1'; } catch { /* private mode */ }
      const setupCard = !lock.hasPassword() && !later ? el('div', { class: 'card nt-lock-setup', role: 'region', 'aria-label': 'Encrypted Notes' },
        el('strong', { text: '🔒 Encrypted Notes' }),
        el('p', { class: 'small muted', text: 'Set a password to encrypt the notes you choose. Only their titles show until you tap Unlock.' }),
        el('div', { class: 'row' },
          el('button', { class: 'btn small-btn primary', text: 'Set password', onclick: async () => { const pw = await askPassword({ setup: true }); if (pw) { await offerFaceId(pw); render(); } } }),
          el('button', { class: 'btn small-btn ghost', text: 'Not now', onclick: () => { try { localStorage.setItem(LATER_KEY, '1'); } catch { /* private mode */ } render(); } }))) : null;
      const lockBtn = lock.hasPassword() ? (lock.isUnlocked()
        ? el('button', { class: 'btn', text: '🔓 Lock', 'aria-label': 'Lock encrypted notes', onclick: relock })
        : el('button', { class: 'btn', text: '🔒 Unlock', 'aria-label': 'Unlock encrypted notes', onclick: async () => { if (await ensureUnlocked()) render(); } })) : null;
      // (Unlocked: Face ID for Encrypted Notes, on or off.)
      const faceRow = lock.isUnlocked() ? el('p', { class: 'small muted nt-faceid' }) : null;
      if (faceRow) passkeys().then(async (pk) => {
        if (pk.hasPasskey(PASSKEY_AREA)) faceRow.replaceChildren('🙂 Face ID unlocks encrypted notes. ', el('button', { class: 'btn small-btn ghost', text: 'Turn off Face ID', onclick: () => { pk.removePasskey(PASSKEY_AREA); render(); } }));
        else if (await pk.deviceCanPasskey()) faceRow.replaceChildren(el('button', { class: 'btn small-btn ghost', text: '🙂 Turn on Face ID for encrypted notes', onclick: async () => { const pw = await askPassword({ setup: false }); if (pw && await turnOnFaceId(pw)) render(); } }));
        else faceRow.remove();
      });
      pane.replaceChildren(...[
        setupCard,
        el('div', { class: 'row nt-head' }, search,
          el('button', { class: 'btn primary', text: '+ Note', onclick: () => newNote(false) }),
          el('button', { class: 'btn', text: '☑ List', 'aria-label': 'New checklist', onclick: () => newNote(true) }),
          el('button', { class: 'btn', text: '🎙 Memo', 'aria-label': 'New voice memo', onclick: () => newNote(false, { record: true }) }),
          lockBtn),
        faceRow,
        grid,
        el('section', { class: 'card nt-backup', 'aria-label': 'Backup' },
          el('strong', { text: '☁️ Backup' }),
          el('p', { class: 'small muted', text: 'Every note, with its photos, voice memos and files, to Saved Files, to keep or to open on another device. Encrypted notes stay encrypted with your Notes password.' }),
          el('div', { class: 'row wrap' },
            el('button', { class: 'btn small-btn', text: 'Back up to Saved Files', onclick: backUpNotes }),
            el('button', { class: 'btn small-btn', text: 'Restore…', onclick: restoreNotes })),
          el('p', { class: 'small nt-backup-msg', role: 'status', text: backupMsg }))].filter(Boolean));
    }

    function newNote(checklist, { record = false } = {}) {
      const n = { id: uid(), title: '', body: '', checklist: checklist ? [{ id: uid(), text: '', done: false }] : null, photos: [], memos: [], files: [], pinned: false, created: Date.now(), updated: Date.now() };
      list.push(n);
      open = n;
      saveNow();
      startMemo = record;
      render(!record);
    }
    let startMemo = false;   // a new note opened to record a memo right away
    let recording = null;    // { note, rec } while recording

    function closeNote() {
      const n = open;
      recording?.rec.cancel(); recording = null;
      open = null;
      // Throw away untouched empty notes.
      if (n && !n.title.trim() && !n.body.trim() && !(n.checklist ?? []).some((c) => c.text.trim()) && !n.photos.length && !n.memos?.length && !n.files?.length) list = list.filter((x) => x !== n);
      saveNow();
      render();
    }

    function renderEditor(focus) {
      const n = open;
      if (isSealed(n)) { open = null; renderList(); return; }
      n.files ??= [];
      const touch = () => { n.updated = Date.now(); saveSoon(); };
      const title = el('input', { class: 'nt-title', placeholder: 'Title', value: n.title, autocapitalize: 'sentences', 'aria-label': 'Title' });
      title.addEventListener('input', () => { n.title = title.value; touch(); });
      const body = el('textarea', { class: 'ed-textarea nt-body', placeholder: n.checklist ? 'Notes (optional)' : 'Write something…', 'aria-label': 'Note text' });
      body.value = n.body;
      const grow = () => { body.style.height = 'auto'; body.style.height = `${Math.max(140, body.scrollHeight + 4)}px`; };
      body.addEventListener('input', () => { n.body = body.value; touch(); grow(); drawLinksSoon(); });
      title.addEventListener('input', () => drawLinksSoon());
      // (Links: [[another note]], and things in the other apps named in the note; notes linking here.)
      const linksBox = el('section', { class: 'nt-links', 'aria-label': 'Links' });
      const items = linkables((k) => store.json(k, null)); let linkT = 0;
      const drawLinksSoon = () => { clearTimeout(linkT); linkT = setTimeout(drawLinks, 300); };
      function drawLinks() {
        const { notes: to, missing } = noteLinks(n, list); const from = backlinks(n, list); const ms = mentions(n, items);
        const chip = (text, onclick, cls = '') => el('button', { type: 'button', class: `nt-link ${cls}`, text, onclick });
        const pick = list.filter((x) => x !== n && x.title?.trim()).length ? el('select', { class: 'nt-linkpick', 'aria-label': 'Link a note' }, el('option', { value: '', text: '🔗 Link a note…' }), list.filter((x) => x !== n && x.title?.trim()).map((x) => el('option', { value: x.id, text: x.title }))) : null;
        pick?.addEventListener('change', () => { const x = list.find((y) => y.id === pick.value); if (!x) return; const at = body.selectionStart ?? body.value.length; const ins = `[[${x.title.trim()}]]`; body.value = body.value.slice(0, at) + ins + body.value.slice(at); n.body = body.value; touch(); grow(); drawLinks(); });
        linksBox.replaceChildren(...[
          to.length || ms.length || from.length || missing.length ? el('h3', { text: 'Links' }) : null,
          to.length || missing.length ? el('div', { class: 'nt-linkrow' }, el('span', { class: 'small muted', text: 'Notes:' }), ...to.map((x) => chip(`📝 ${x.title}`, () => openNote(x))), ...missing.map((t) => chip(`＋ ${t}`, () => { const m = { id: uid(), title: t, body: '', checklist: null, photos: [], memos: [], files: [], pinned: false, created: Date.now(), updated: Date.now() }; list.push(m); saveNow(); openNote(m); }, 'new'))) : null,
          ms.length ? el('div', { class: 'nt-linkrow' }, el('span', { class: 'small muted', text: 'Mentions:' }), ...ms.map((it) => chip(`${it.name} · ${it.kind}`, () => { if (it.intent) setIntent(it.intent.app, it.intent.data); location.hash = `#/${it.app}`; }))) : null,
          from.length ? el('div', { class: 'nt-linkrow' }, el('span', { class: 'small muted', text: 'Linked from:' }), ...from.map((x) => chip(`📝 ${x.title || 'Note'}`, () => openNote(x)))) : null,
          el('div', { class: 'nt-linkrow' }, pick, el('span', { class: 'small muted', text: 'Put a note\'s title in [[double brackets]] to link it; bills, trips, recipes and other things named here link by themselves.' }))].filter(Boolean));
      }

      const checklistBox = el('ul', { class: 'nt-checklist' });
      const drawChecklist = (focusId) => {
        if (!n.checklist) { checklistBox.replaceChildren(); return; }
        const rows = [...n.checklist.filter((c) => !c.done), ...n.checklist.filter((c) => c.done)];
        checklistBox.replaceChildren(...rows.map((c) => {
          const input = el('input', { value: c.text, class: c.done ? 'done' : '', 'aria-label': 'Checklist item', enterkeyhint: 'next' });
          input.addEventListener('input', () => { c.text = input.value; touch(); });
          input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') { e.preventDefault(); const next = { id: uid(), text: '', done: false }; n.checklist.splice(n.checklist.indexOf(c) + 1, 0, next); touch(); drawChecklist(next.id); }
            if (e.key === 'Backspace' && !input.value && n.checklist.length > 1) { e.preventDefault(); n.checklist = n.checklist.filter((x) => x !== c); touch(); drawChecklist(); }
          });
          if (c.id === focusId) requestAnimationFrame(() => input.focus());
          return el('li', { class: c.done ? 'done' : '' },
            el('button', { class: 'nt-check', role: 'checkbox', 'aria-checked': String(c.done), 'aria-label': c.done ? 'Uncheck' : 'Check', onclick: () => { c.done = !c.done; touch(); drawChecklist(); } }, c.done ? '✓' : ''),
            input,
            el('button', { class: 'btn small-btn ghost', 'aria-label': 'Remove item', text: '✕', onclick: () => { n.checklist = n.checklist.filter((x) => x !== c); touch(); drawChecklist(); } }));
        }), el('li', {}, el('button', { class: 'btn small-btn ghost', text: '+ Add item', onclick: () => { const c = { id: uid(), text: '', done: false }; n.checklist.push(c); touch(); drawChecklist(c.id); } })));
      };

      const photos = el('div', { class: 'nt-photos' });
      const drawPhotos = () => photos.replaceChildren(
        ...n.photos.map((pid) => el('div', { class: 'nt-photo' },
          el('button', { class: 'nt-photo-open', 'aria-label': 'Open photo', onclick: () => viewPhoto(pid) }, photoImg(pid, '')),
          el('button', { class: 'nt-photo-x', 'aria-label': 'Remove photo', text: '✕', onclick: () => { if (!confirm('Remove this photo?')) return; n.photos = n.photos.filter((x) => x !== pid); idb.del(photoKey(pid)); touch(); drawPhotos(); } }))),
        photoButtons(async (f) => { n.photos.push(await savePhoto(f, n.locked)); touch(); drawPhotos(); }));

      // Files: photos, GIFs, videos and audio show in the note; anything else is attached. Tap one
      // (or ⋯) to open, export or delete it.
      const filesBox = el('div', { class: 'nt-files' });
      const fileUrls = [];
      const exportFile = async (f, blob) => {
        const file = new File([blob], f.name, { type: f.type });
        try { if (canShareFiles([file])) { await shareFiles([file], f.name); return; } } catch { /* fall back to a download */ }
        downloadBlob(blob, f.name);
      };
      const viewFile = async (f, blob, url) => {
        let view;
        if (f.type.startsWith('image/')) view = el('img', { src: url, alt: f.name, class: 'nt-viewer-img' });
        else if (f.type.startsWith('video/')) view = el('video', { src: url, controls: true, autoplay: true, playsinline: true, class: 'nt-viewer-img' });
        else if (f.type.startsWith('audio/')) view = el('audio', { src: url, controls: true, autoplay: true, class: 'nt-audio' });
        else if (isText(f.type) && blob.size < 2_000_000) view = el('pre', { class: 'nt-viewer-text', text: await blob.text() });
        else { if (!window.open(url, '_blank')) downloadBlob(blob, f.name); return; }
        const dlg = el('dialog', { class: 'nt-viewer', 'aria-label': f.name },
          el('div', { class: 'nt-viewer-body' }, view, el('p', { text: f.name }),
            el('div', { class: 'row' }, el('button', { class: 'btn', text: 'Export', onclick: () => exportFile(f, blob) }), el('button', { class: 'btn', text: 'Close', onclick: () => dlg.close() }))));
        dlg.addEventListener('close', () => { view.pause?.(); dlg.remove(); });
        document.body.append(dlg); dlg.showModal();
      };
      const fileMenu = (f, blob, url) => {
        const dlg = el('dialog', { class: 'ed-dialog', 'aria-label': f.name });
        const act = (text, fn, cls = '') => el('button', { type: 'button', class: `btn ${cls}`, text, onclick: () => { dlg.close(); fn(); } });
        dlg.append(el('div', { class: 'sheet nt-file-sheet' },
          el('h2', { class: 'nt-file-name', text: `${fileIcon(f.type)} ${f.name}` }),
          el('p', { class: 'small muted', text: `${f.type} · ${formatBytes(f.size)}` }),
          blob ? act('Open', () => viewFile(f, blob, url), 'primary') : el('p', { class: 'small bad-text', text: 'This file couldn\'t be found.' }),
          blob ? act('Export', () => exportFile(f, blob)) : null,
          blob && isMedia(f.type) ? act(f.inline ? 'Show as an attachment' : 'Show in the note', () => { f.inline = !f.inline; touch(); drawFiles(); }) : null,
          act('Delete', () => { if (!confirm(`Delete ${f.name}?`)) return; n.files = n.files.filter((x) => x !== f); idb.del(fileKey(f.id)); touch(); drawFiles(); }, 'ghost bad-text'),
          el('button', { type: 'button', class: 'btn ghost', text: 'Close', onclick: () => dlg.close() })));
        dlg.addEventListener('close', () => dlg.remove());
        dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
        document.body.append(dlg); dlg.showModal();
      };
      const addFiles = async (picked) => {
        for (const file of picked) {
          if (file.size > MAX_FILE) { alert(`${file.name} is over ${formatBytes(MAX_FILE)}.`); continue; }
          const type = typeOf(file);
          const f = { id: uid(), name: file.name || 'file', type, size: file.size, inline: isMedia(type), at: Date.now() };
          try { await putRec(fileKey(f.id), { blob: new Blob([file], { type }), at: f.at }, n.locked); } catch (err) { alert(`${f.name} wasn't added: ${err.message}`); continue; }
          n.files.push(f);
        }
        touch(); drawFiles();
      };
      async function drawFiles() {
        const inline = []; const attached = []; const urlsNow = [];
        for (const f of n.files) {
          const rec = await getRec(fileKey(f.id));
          const blob = rec?.blob ?? null;
          const url = blob ? URL.createObjectURL(blob) : null; if (url) urlsNow.push(url);
          const menu = () => fileMenu(f, blob, url);
          const chip = () => el('button', { type: 'button', class: 'nt-file', onclick: menu },
            el('span', { 'aria-hidden': 'true', text: fileIcon(f.type) }), el('span', { class: 'nt-file-name', text: f.name }), el('span', { class: 'small muted', text: blob ? formatBytes(f.size) : 'missing' }));
          if (f.inline && url && isMedia(f.type)) {
            const media = f.type.startsWith('image/') ? el('img', { src: url, alt: f.name, class: 'nt-inline-media' })
              : f.type.startsWith('video/') ? el('video', { src: url, controls: true, playsinline: true, preload: 'metadata', class: 'nt-inline-media' })
                : el('audio', { src: url, controls: true, preload: 'metadata', class: 'nt-audio' });
            const fig = el('figure', { class: 'nt-inline' }, media,
              el('figcaption', {}, el('span', { class: 'small muted nt-file-name', text: f.name }), el('button', { type: 'button', class: 'btn small-btn ghost', 'aria-label': `Options for ${f.name}`, text: '⋯', onclick: menu })));
            // (A type this browser can't show, like HEIC outside Safari: shown as an attachment instead.)
            media.addEventListener('error', () => fig.replaceWith(chip()), { once: true });
            inline.push(fig);
          } else attached.push(chip());
        }
        fileUrls.splice(0).forEach((u) => URL.revokeObjectURL(u)); fileUrls.push(...urlsNow);
        const id = `nt-files-${uid().slice(0, 8)}`;
        const input = el('input', { type: 'file', multiple: true, class: 'visually-hidden', id });
        input.addEventListener('change', () => { const picked = [...input.files]; input.value = ''; if (picked.length) addFiles(picked); });
        filesBox.replaceChildren(...inline, attached.length ? el('div', { class: 'nt-file-list' }, ...attached) : '',
          el('div', { class: 'row wrap' }, el('label', { class: 'btn small-btn', for: id, text: '📎 Add files' }), input,
            n.files.length ? '' : el('span', { class: 'small muted', text: 'Photos, GIFs and videos show in the note; other files are attached.' })));
      }

      // Voice memos: record, play back, delete. Kept on this phone (IndexedDB).
      n.memos ??= [];
      const memos = el('div', { class: 'nt-memos' });
      const memoUrls = [];
      const drawMemos = async () => {
        memoUrls.splice(0).forEach((u) => URL.revokeObjectURL(u));
        const rows = [];
        for (const [k, m] of n.memos.entries()) {
          const rec = await getRec(memoKey(m.id));
          const u = rec?.blob ? URL.createObjectURL(rec.blob) : null; if (u) memoUrls.push(u);
          rows.push(el('div', { class: 'card nt-memo' },
            el('div', { class: 'row space' },
              el('strong', { class: 'small', text: `🎙 Memo ${k + 1} · ${clock(m.seconds || 0)}` }),
              el('span', { class: 'small muted', text: new Date(m.at).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) }),
              el('button', { class: 'btn small-btn ghost bad-text', 'aria-label': `Delete memo ${k + 1}`, text: '✕', onclick: () => { if (!confirm('Delete this voice memo?')) return; n.memos = n.memos.filter((x) => x !== m); idb.del(memoKey(m.id)); touch(); drawMemos(); } })),
            u ? el('audio', { controls: true, preload: 'metadata', src: u, class: 'nt-audio' }) : el('p', { class: 'small bad-text', text: 'This memo couldn\'t be found.' })));
        }
        const live = recording?.note === n;
        const timer = el('span', { class: 'nt-rec-time', text: live ? clock(recording.seconds ?? 0) : '' });
        const btn = el('button', { class: `btn${live ? ' nt-recording' : ''}`, 'aria-pressed': String(live), text: live ? '■ Stop' : '● Record a memo', onclick: () => (recording?.note === n ? stopMemo() : recordMemo()) });
        memos.replaceChildren(...rows, el('div', { class: 'row' }, btn, timer));
        if (live) recording.timerEl = timer;
      };
      const recordMemo = async () => {
        if (recording) return;
        try {
          const holder = { note: n, seconds: 0, timerEl: null };
          recording = holder;
          holder.rec = await startRecording((sec) => { holder.seconds = sec; if (holder.timerEl) holder.timerEl.textContent = `● ${clock(sec)}`; });
          drawMemos();
        } catch (err) { recording = null; alert(err.message); drawMemos(); }
      };
      const stopMemo = async () => {
        const holder = recording; if (!holder?.rec) return;
        recording = null;
        const { blob, seconds } = await holder.rec.stop();
        if (blob.size) {
          const m = { id: uid(), at: Date.now(), seconds, type: blob.type };
          await putRec(memoKey(m.id), { blob, at: m.at }, holder.note.locked);
          holder.note.memos.push(m);
          holder.note.updated = Date.now(); saveNow();
        }
        if (open === holder.note) drawMemos();
      };

      const toggleChecklist = () => {
        if (n.checklist) {
          // Checklist -> text: items become lines.
          const lines = n.checklist.filter((c) => c.text.trim()).map((c) => `${c.done ? '✓ ' : ''}${c.text}`);
          n.body = [n.body, ...lines].filter(Boolean).join('\n');
          n.checklist = null;
        } else {
          // Text -> checklist: each line becomes an item.
          const lines = n.body.split('\n').map((l) => l.trim()).filter(Boolean);
          n.checklist = (lines.length ? lines : ['']).map((t) => ({ id: uid(), text: t.replace(/^[-•*✓]\s*/, ''), done: t.startsWith('✓') }));
          n.body = '';
        }
        touch(); render();
      };
      const share = async () => {
        const text = [n.title, n.checklist ? n.checklist.map((c) => `${c.done ? '☑' : '☐'} ${c.text}`).join('\n') : '', n.body].filter(Boolean).join('\n\n');
        const files = [];
        for (const pid of n.photos) { const rec = await getRec(photoKey(pid)); if (rec?.full) files.push(new File([rec.full], `photo-${files.length + 1}.jpg`, { type: 'image/jpeg' })); }
        for (const [k, m] of (n.memos ?? []).entries()) { const rec = await getRec(memoKey(m.id)); if (rec?.blob) files.push(new File([rec.blob], `memo-${k + 1}.${/mp4|aac/.test(rec.blob.type) ? 'm4a' : 'webm'}`, { type: rec.blob.type })); }
        for (const f of n.files) { const rec = await getRec(fileKey(f.id)); if (rec?.blob) files.push(new File([rec.blob], f.name, { type: f.type })); }
        try {
          if (files.length && canShareFiles(files)) { await shareFiles(files, n.title || 'Note'); return; }
          if (navigator.share) { await navigator.share({ title: n.title || 'Note', text }); return; }
          await navigator.clipboard.writeText(text); alert('Copied.');
        } catch (err) { if (err?.name !== 'AbortError') alert(text); }
      };

      const toggleLock = async () => {
        if (n.locked) {
          if (!confirm('Stop encrypting this note? Its text and files will be kept unencrypted on this phone.')) return;
          await reseal(n, false); n.locked = false; delete n.sealed;
        } else {
          if (!(await ensureUnlocked())) return;
          n.locked = true; await reseal(n, true);
        }
        touch(); saveNow(); render();
      };

      pane.replaceChildren(
        el('div', { class: 'row space nt-head' },
          el('button', { class: 'btn small-btn ghost', text: '‹ Notes', onclick: closeNote }),
          el('div', { class: 'row' },
            el('button', { class: `btn small-btn${n.locked ? ' primary' : ' ghost'}`, 'aria-pressed': String(!!n.locked), text: n.locked ? '🔒 Encrypted' : '🔒 Encrypt', onclick: toggleLock }),
            el('button', { class: `btn small-btn${n.pinned ? ' primary' : ' ghost'}`, text: n.pinned ? '📌 Pinned' : '📌 Pin', onclick: () => { n.pinned = !n.pinned; touch(); render(); } }),
            el('button', { class: 'btn small-btn ghost', text: n.checklist ? '¶ Text' : '☑ Checklist', onclick: toggleChecklist }),
            el('button', { class: 'btn small-btn ghost', text: 'Share', onclick: share }))),
        title, checklistBox, body, el('h3', { text: 'Files' }), filesBox, linksBox, el('h3', { text: 'Photos' }), photos, el('h3', { text: 'Voice memos' }), memos,
        el('div', { class: 'row space' },
          el('span', { class: 'muted small', text: `Edited ${new Date(n.updated).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })} · saved on this phone${n.locked ? ', encrypted' : ''}` }),
          el('button', { class: 'btn small-btn ghost bad-text', text: 'Delete', onclick: () => {
            if (!confirm('Delete this note?')) return;
            for (const pid of n.photos) idb.del(photoKey(pid));
            for (const m of n.memos ?? []) idb.del(memoKey(m.id));
            for (const f of n.files ?? []) idb.del(fileKey(f.id));
            recording?.rec?.cancel(); recording = null;
            list = list.filter((x) => x !== n); open = null; saveNow(); render();
          } })));
      drawChecklist(focus && n.checklist ? n.checklist[0]?.id : null);
      drawLinks();
      drawPhotos();
      drawFiles();
      drawMemos();
      if (startMemo) { startMemo = false; recordMemo(); }
      requestAnimationFrame(grow);
      if (focus && !n.checklist) requestAnimationFrame(() => title.focus());
    }

    async function render(focus = false) {
      await load();
      if (open) renderEditor(focus); else renderList();
    }
    // (From a home-screen shortcut or Spotlight: a new note or checklist, or one opened.)
    const fromIntent = async (it) => { await load(); if (it.action === 'open') { const n = list.find((x) => x.id === it.id); if (n) openNote(n); else render(); } else newNote(it.action === 'checklist'); };
    return { render, fromIntent, flush: () => { clearTimeout(saveTimer); if (loaded) saveNow(); } };
  })();

  const onHash = () => { if (location.hash.startsWith('#/notes')) show(); };
  const onHide = () => { if (document.visibilityState === 'hidden') notes.flush(); };
  window.addEventListener('hashchange', onHash);
  document.addEventListener('visibilitychange', onHide);
  show();
  { const it = takeIntent('notes'); if (it && current() === 'notes') notes.fromIntent(it); }
  return () => {
    notes.flush();
    window.removeEventListener('hashchange', onHash);
    document.removeEventListener('visibilitychange', onHide);
    for (const u of urls.values()) URL.revokeObjectURL(u);
  };
}
