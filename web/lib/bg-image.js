// Background pictures: your own photos behind a part of the app (Socials as a whole, an account's profile
// page, the Vault), kept on this phone (IndexedDB, as bytes; nothing uploaded). One layer behind the page,
// fixed, the picture covering it with a veil of the page's own background color over it so text stays
// readable in light and dark. Set from each part's settings: a picked photo opens in the photo editor first (crop
// it to the screen's shape or any other, move and zoom it into view, turn it, filters), and ✎ Edit opens it again
// from the original photo (kept too, so cropping again never loses any of it).

import { idb } from './idb.js';
import { el } from './dom.js';

const key = (name) => `cc.bg.${name}`;

/** A background picture kept under `name`, as a Blob, or null. */
export async function loadBg(name) {
  const v = await idb.get(key(name));
  return v?.buf ? new Blob([v.buf], { type: v.type || 'image/jpeg' }) : null;
}

/** A photo made at most `edge` px across (JPEG); as it is if it can't be read. */
async function shrinkTo(file, edge) {
  try {
    const bmp = await createImageBitmap(file); const k = Math.min(1, edge / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); bmp.close?.();
    return await new Promise((ok) => c.toBlob((b) => ok(b ?? file), 'image/jpeg', 0.86));
  } catch { return file; }
}
const put = async (k, blob) => idb.set(k, { buf: await blob.arrayBuffer(), type: blob.type || 'image/jpeg', at: Date.now() });

/**
 * A photo kept as `name`'s background: made at most 1600 px across (JPEG). `original`: the photo it was cropped
 * from, kept (at most 2400 px) for ✎ Edit. Returns it (a Blob).
 */
export async function saveBg(name, file, { original = null } = {}) {
  const blob = await shrinkTo(file, 1600);
  await put(key(name), blob);
  if (original) await put(`${key(name)}.orig`, await shrinkTo(original, 2400));
  return blob;
}
/** The photo `name`'s background was cropped from (else the background itself), or null. */
export async function loadBgOriginal(name) {
  const v = await idb.get(`${key(name)}.orig`);
  return v?.buf ? new Blob([v.buf], { type: v.type || 'image/jpeg' }) : loadBg(name);
}

/** `name`'s background taken away (and its original). */
export const removeBg = async (name) => { await idb.del(key(name)); await idb.del(`${key(name)}.orig`); };

/** The shape of the screen now (width / height), for cropping a background to fit it. */
export const screenRatio = () => { const w = globalThis.innerWidth || 390; const h = globalThis.innerHeight || 844; return Math.round((w / h) * 1000) / 1000; };
/**
 * A photo cropped in the photo editor: `round` for a round picture (the Vault's), else a background (the screen's
 * shape to start, or any other). Resolves to the finished picture, null if cancelled, or the photo as it is if the
 * editor can't run here (no WebGL 2).
 */
export async function cropPicture(file, { round = false, title = 'Picture' } = {}) {
  try {
    const { editPhoto, POST_SHAPES } = await import('../apps/socials/socials-editor.js');
    const screen = screenRatio();
    return await editPhoto(file, round ? { avatar: true, title, maxEdge: 720 } : { title, maxEdge: 1600, shapes: [['Screen', screen], ...POST_SHAPES], shape: screen, hint: 'Drag the frame over the part to show (the Screen shape fills the screen); drag a corner for any size; pinch or slide to zoom.' });
  } catch { return file; }
}

// The one layer, behind everything (made the first time it's asked for).
let layer = null; let url = '';
function theLayer() {
  if (!layer) { layer = el('div', { class: 'cc-bgimg', 'aria-hidden': 'true', hidden: true }); document.body.prepend(layer); }
  return layer;
}

/** The picture behind the page now (a Blob), or none (null). */
export function showBg(blob) {
  const l = theLayer();
  if (url) { URL.revokeObjectURL(url); url = ''; }
  if (!blob) { l.hidden = true; l.style.backgroundImage = ''; document.body.classList.remove('has-bgimg'); return; }
  url = URL.createObjectURL(blob);
  l.style.backgroundImage = `url("${url}")`; l.hidden = false; document.body.classList.add('has-bgimg');
}

/**
 * A settings row for a background: its picture (small), Choose… (cropped in the photo editor before it's kept),
 * ✎ Edit (cropped again from the original) and Remove. `name`: where it's kept; `label`; `onChange(blob|null)` once
 * it's changed; `round`: a round picture (the Vault's), not a background.
 */
export function bgSetting(name, label, onChange = () => {}, { round = false } = {}) {
  const thumb = el('span', { class: 'cc-bg-thumb', 'aria-hidden': 'true' });
  const status = el('span', { class: 'small muted' });
  const input = el('input', { type: 'file', accept: 'image/*', class: 'cc-bg-file', 'aria-label': `Choose a picture for ${label}` });
  const remove = el('button', { type: 'button', class: 'btn small-btn ghost', text: 'Remove', hidden: true });
  const edit = el('button', { type: 'button', class: 'btn small-btn', text: '✎ Edit', hidden: true, 'aria-label': `Edit ${label}: crop, move, zoom` });
  let turl = '';
  const paint = (b) => { if (turl) URL.revokeObjectURL(turl); turl = b ? URL.createObjectURL(b) : ''; thumb.style.backgroundImage = b ? `url("${turl}")` : ''; thumb.classList.toggle('none', !b); thumb.classList.toggle('round', round); remove.hidden = !b; edit.hidden = !b; status.textContent = b ? '' : 'None'; };
  // (Cropped in the photo editor first; kept with the photo it came from.)
  const keep = async (original) => {
    status.textContent = 'Opening the editor…'; const cropped = await cropPicture(original, { round, title: label });
    if (!cropped) { loadBg(name).then(paint); return; }
    status.textContent = 'Saving…'; const b = await saveBg(name, cropped, { original }); paint(b); onChange(b);
  };
  input.addEventListener('change', async () => { const f = input.files?.[0]; input.value = ''; if (f) await keep(f); });
  edit.addEventListener('click', async () => { const o = await loadBgOriginal(name); if (o) await keep(o); });
  remove.addEventListener('click', async () => { await removeBg(name); paint(null); onChange(null); });
  loadBg(name).then(paint);
  return el('div', { class: 'cc-bg-row' }, thumb, el('span', { class: 'cc-bg-label' }, el('strong', { text: label }), status),
    el('label', { class: 'btn small-btn' }, 'Choose…', input), edit, remove);
}
