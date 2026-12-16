// Resource Packs → Make your own: a photo of yours as a block, an item or a painting. Pick what to replace (each
// with Mojang's own texture beside it), choose a photo, and it opens in the photo editor already in the right shape
// (square, or the painting's own) to drag, pinch, resize, turn and filter. Then pick how many pixels per block, with
// Pixelize (Soft or Full: a few colours at the game's 16 pixels, so it looks like it belongs in Minecraft) and, for items,
// cut to the item's own outline. Or Build from scratch: drawn a pixel at a time on a grid the size of the real thing
// (pixel-editor.js, with a Gradient pen for shading). What you make goes into a texture pack you name: as many packs
// as you like, each kept on this phone to edit later and built into a pack (Java .zip or Bedrock .mcpack).
// maker-core.js has the rules.
import { task } from '../../lib/progress.js';
import { el, fill } from '../../lib/dom.js';
import { idb } from '../../lib/idb.js';
import { icon } from '../../lib/icon.js';
import { createZip } from '../../lib/zip.js';
import { downloadBlob, canShareFiles, shareFiles } from '../../lib/files.js';
import { texture, png, bytes, enc, packIcon } from './packs-io.js';
import { javaMeta, bedrockManifest, JAVA_RANGE } from './packs-core.js';
import { TARGETS, RESOLUTIONS, ATLAS, ratioOf, sizeOf, findTargets, posterize, pixelize, paletteOf, toPalette, maskBy, atlasRect, filesFor } from './maker-core.js';

const KEY = 'cc.mctex'; // (before named packs: one pack's textures, [{ id, key, photo: { buf, type }, res, pixel, mask, at }]; kept as it was)
const PACKS_KEY = 'cc.mctex.packs'; // { packs: [{ id, name, made: [...textures], at }], current: id }
const PIXELIZE_LEVELS = [['off', 'Off'], ['soft', 'Soft'], ['full', 'Full'], ['mojang', 'Mojang\'s colours']];
const PIXELIZE_HINT = {
  off: 'The photo as it is, scaled down smoothly.',
  soft: 'Fewer colours (12): still photo-like, a little blocky.',
  full: 'A handful of colours (6) at the game\'s 16 pixels: looks like it belongs in Minecraft.',
  mojang: 'Only the colours of Mojang\'s own texture it replaces (its browns, greys…), so it blends in with the blocks around it.',
};
// (Mojang's colours for each texture, worked out once: its own picture's up to 16 colours.)
const palettes = new Map();
const paletteFor = (t) => {
  if (!palettes.has(t.key)) palettes.set(t.key, vanilla(t).then((c) => paletteOf(c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height), 16)).catch((e) => { palettes.delete(t.key); throw e; }));
  return palettes.get(t.key);
};
// (Backups in Saved Files: one file a pack, its textures inside; encrypted there when Saved Files' encryption is on.)
const BACKUP_FOLDER = 'Texture packs'; const BACKUP_FORMAT = 'cc-texture-pack';
const backupName = (p) => `${p.name.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'Texture pack'}.ccpack.json`;
const newPackId = () => `pk${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
const KINDS = [['block', 'Blocks'], ['item', 'Items'], ['painting', 'Paintings']];

/** A made texture drawn at its size: the edited photo scaled down, pixel-art colours, an item's outline. → a canvas. */
export async function render(m, t) {
  const { w, h } = sizeOf(t, m.res); const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true });
  const bmp = await createImageBitmap(new Blob([m.photo.buf], { type: m.photo.type }));
  // (A drawing keeps its pixels sharp; a photo is scaled down smoothly.)
  g.imageSmoothingEnabled = !m.drawn; g.imageSmoothingQuality = 'high'; g.drawImage(bmp, 0, 0, w, h); bmp.close?.();
  const img = g.getImageData(0, 0, w, h);
  // (Pixelize: a few colours, as the game's own textures; an older texture's pixel-art colours as they were.)
  // (Mojang's colours need Mojang's texture: offline the first time, Full instead.)
  if (m.pixelize === 'mojang') { let pal = null; try { pal = await paletteFor(t); } catch { pal = null; } if (pal?.length) toPalette(img, pal); else pixelize(img, 'full'); }
  else if (m.pixelize && m.pixelize !== 'off') pixelize(img, m.pixelize); else if (m.pixel) posterize(img, 6);
  if (t.kind === 'item' && m.mask) {
    const v = await texture(t.bedrock); const s = document.createElement('canvas'); s.width = w; s.height = h; const sg = s.getContext('2d', { willReadFrequently: true });
    sg.imageSmoothingEnabled = false; sg.drawImage(v, 0, 0, w, h); maskBy(img, sg.getImageData(0, 0, w, h));
  }
  g.putImageData(img, 0, 0); return c;
}

/** Mojang's own picture for a target (a block's or item's, an animated strip's first frame; a painting cut from the atlas). → a canvas. */
export async function vanilla(t) {
  if (t.kind === 'painting') { const b = await texture(ATLAS); const r = atlasRect(t, b.width / 256); const c = document.createElement('canvas'); c.width = r.w; c.height = r.h; c.getContext('2d').drawImage(b, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h); return c; }
  const b = await texture(t.bedrock); const c = document.createElement('canvas'); c.width = b.width; c.height = Math.min(b.height, b.width); c.getContext('2d').drawImage(b, 0, 0); return c;
}

/** The pack of everything made, for an edition: { blob, file, count }. */
export async function buildMade(made, edition, name = 'My textures') {
  const { files: list, atlas } = filesFor(made, edition); const files = []; const java = edition === 'java';
  for (const f of list) files.push({ name: f.path, bytes: await bytes(await png(await render(f.made, f.target))) });
  if (atlas.length) {
    // (Bedrock keeps every painting in one picture: Mojang's, scaled up to the finest one made, each of yours pasted in its place.)
    const scale = Math.max(1, ...atlas.map((a) => a.made.res / 16)); const kz = await texture(ATLAS);
    const c = document.createElement('canvas'); c.width = c.height = 256 * scale; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(kz, 0, 0, c.width, c.height);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    for (const a of atlas) { const r = atlasRect(a.target, scale); g.imageSmoothingEnabled = !a.made.drawn; g.drawImage(await render(a.made, a.target), r.x, r.y, r.w, r.h); } // (a drawing scaled up stays sharp)
    files.push({ name: `textures/${ATLAS}.png`, bytes: await bytes(await png(c)) });
  }
  const desc = `${name}: ${made.length} texture${made.length === 1 ? '' : 's'} of my own. Made with Command Center.`;
  files.push(java ? { name: 'pack.mcmeta', bytes: enc(javaMeta(desc)) } : { name: 'manifest.json', bytes: enc(bedrockManifest(name, desc)) });
  files.push({ name: java ? 'pack.png' : 'pack_icon.png', bytes: await packIcon('#c2410c') });
  const file = `${name.replace(/[^\w +-]+/g, '').trim() || 'My textures'}${java ? '.zip' : '.mcpack'}`;
  return { blob: new Blob([createZip(files)], { type: java ? 'application/zip' : 'application/octet-stream' }), file, count: made.length, edition };
}

/** The tab: `edition()` the chosen edition ('java' or 'bedrock'). → its element (it redraws itself). */
export function makerView({ edition }) {
  const box = el('div', { class: 'mk' }); let made = []; let kind = 'block'; let q = ''; let pick = null; let draft = null; let busy = ''; let err = ''; let built = null;
  // (Your texture packs, each named, one being worked on: `made` is its textures.)
  let packs = []; let current = null;
  const pack = () => packs.find((p) => p.id === current) ?? packs[0];
  const thumbs = new Map(); const urls = []; const url = (blob) => { const u = URL.createObjectURL(blob); urls.push(u); return u; };
  const keep = () => { const p = pack(); if (p) { p.made = made; p.at = Date.now(); } return idb.set(PACKS_KEY, { packs, current }).catch(() => {}); };
  const switchTo = (id) => { current = id; made = pack()?.made ?? []; built = null; thumbs.clear(); };
  (async () => {
    let v = null; try { v = await idb.get(PACKS_KEY); } catch { v = null; }
    if (v?.packs?.length) { packs = v.packs; current = v.current; }
    else {
      // (The first time: what was made before named packs becomes "My textures".)
      let old = []; try { old = (await idb.get(KEY)) ?? []; } catch { old = []; }
      packs = [{ id: newPackId(), name: 'My textures', made: Array.isArray(old) ? old : [], at: Date.now() }]; current = packs[0].id;
      await idb.set(PACKS_KEY, { packs, current }).catch(() => {});
    }
    switchTo(pack().id); draw();
  })().catch(() => draw());
  // (A pack named, renamed, deleted, or another opened.)
  async function newPack() {
    const n = prompt('Name your new texture pack', `My pack ${packs.length + 1}`); if (!n?.trim()) return;
    const p = { id: newPackId(), name: n.trim().slice(0, 40), made: [], at: Date.now() }; packs.push(p); switchTo(p.id); await keep(); draw();
  }
  async function renamePack() {
    const p = pack(); const n = prompt('Rename this texture pack', p.name); if (!n?.trim()) return; p.name = n.trim().slice(0, 40); built = null; await keep(); draw();
  }
  async function deletePack() {
    const p = pack(); if (!confirm(`Delete "${p.name}" and its ${p.made.length} texture${p.made.length === 1 ? '' : 's'} from this phone?`)) return;
    packs = packs.filter((x) => x !== p);
    if (!packs.length) packs.push({ id: newPackId(), name: 'My textures', made: [], at: Date.now() });
    switchTo(packs[0].id); pick = null; draft = null; await keep(); draw();
  }
  // ---- ☁️ backups in Saved Files ----
  let packNote = ''; let restoring = null; // (null, or the backups found: [{ id, name, … }])
  const sfLib = () => import('../../lib/saved-files.js');
  async function savedApi() { const lib = await sfLib(); const api = lib.connectedSecure(); if (!api) throw new Error('Set up Saved Files first (Files → Saved Files).'); return { lib, api }; }
  async function backUp() {
    const p = pack(); if (!p.made.length) { packNote = 'Nothing in this pack to back up yet.'; draw(); return; }
    packNote = 'Backing up…'; draw(); const t = task(`Backing up "${p.name}" to Saved Files`, { total: p.made.length + 1 });
    try {
      const { lib, api } = await savedApi();
      const made = []; for (const [i, m] of p.made.entries()) { t.step(i, `Packing texture ${i + 1} of ${p.made.length}`); made.push({ ...m, photo: { type: m.photo.type, b64: await lib.toBase64(new Blob([m.photo.buf], { type: m.photo.type })) } }); }
      t.step(p.made.length, 'Sending it…');
      const file = new File([JSON.stringify({ format: BACKUP_FORMAT, version: 1, name: p.name, at: Date.now(), made })], backupName(p), { type: 'application/json' });
      await api.upload(file, 'Minecraft', BACKUP_FOLDER);
      packNote = `☁️ "${p.name}" backed up to Saved Files (${BACKUP_FOLDER}), ${p.made.length} texture${p.made.length === 1 ? '' : 's'}.`;
      t.done(`"${p.name}" backed up to Saved Files`);
    } catch (e) { t.fail(e); packNote = `Couldn't back it up: ${e?.message ?? e}`; }
    draw();
  }
  async function findBackups() {
    packNote = 'Looking in Saved Files…'; restoring = null; draw();
    try {
      const { lib, api } = await savedApi();
      restoring = (await lib.filesIn(api, BACKUP_FOLDER)).filter((f) => /\.ccpack\.json$/i.test(f.name)).map((f) => ({ ...f, api, lib }));
      packNote = restoring.length ? 'Pick a pack to restore:' : `No texture pack backups in Saved Files (${BACKUP_FOLDER}) yet.`;
    } catch (e) { packNote = `Couldn't reach Saved Files: ${e?.message ?? e}`; }
    draw();
  }
  async function restoreBackup(f) {
    packNote = `Restoring ${f.name}…`; draw(); const t = task('Restoring a texture pack from Saved Files');
    try {
      const data = JSON.parse(await (await f.api.download(f.id)).text());
      if (data?.format !== BACKUP_FORMAT || !Array.isArray(data.made)) throw new Error('That isn\'t a texture pack backup.');
      const made = data.made.filter((m) => m?.key && m.photo?.b64).map((m) => ({ ...m, photo: { type: m.photo.type, buf: null, b64: m.photo.b64 } }));
      for (const m of made) { m.photo.buf = await f.lib.fromBase64(m.photo.b64, m.photo.type).arrayBuffer(); delete m.photo.b64; }
      const name = String(data.name ?? f.name.replace(/\.ccpack\.json$/i, '')).slice(0, 40);
      let p = packs.find((x) => x.name.toLowerCase() === name.toLowerCase());
      if (p && !confirm(`Replace "${p.name}" (${p.made.length} texture${p.made.length === 1 ? '' : 's'}) with this backup (${made.length})?`)) { t.fail('Not restored'); packNote = ''; draw(); return; }
      if (!p) { p = { id: newPackId(), name, made: [], at: Date.now() }; packs.push(p); }
      p.made = made; switchTo(p.id); restoring = null; pick = null; draft = null; await keep();
      packNote = `⬇ Restored "${name}": ${made.length} texture${made.length === 1 ? '' : 's'}.`;
      t.done(`Restored "${name}"`);
    } catch (e) { t.fail(e); packNote = `Couldn't restore it: ${e?.message ?? e}`; }
    draw();
  }
  function packBar() {
    if (!packs.length) return null;
    const sel = el('select', { class: 'mk-packsel', 'aria-label': 'Texture pack', onchange: async (e) => { switchTo(e.target.value); pick = null; draft = null; await keep(); draw(); } },
      packs.map((p) => el('option', { value: p.id, selected: p.id === pack().id }, `${p.name} · ${p.made.length}`)));
    return el('section', { class: 'card mk-packbar', 'aria-label': 'Texture packs' },
      el('div', { class: 'mk-packbar-row' }, el('span', { class: 'mk-packbar-label' }, icon('package', { size: 16 }), el('span', { text: 'Texture pack' })), sel),
      el('div', { class: 'row wrap mk-packbar-acts' },
        el('button', { type: 'button', class: 'btn small-btn', onclick: newPack }, icon('plus', { size: 14 }), ' New pack'),
        el('button', { type: 'button', class: 'btn small-btn', onclick: renamePack }, icon('pencil', { size: 14 }), ' Rename'),
        el('button', { type: 'button', class: 'btn small-btn ghost danger-text', onclick: deletePack }, icon('trash-2', { size: 14 }), ' Delete')),
      el('div', { class: 'row wrap mk-packbar-acts' },
        el('button', { type: 'button', class: 'btn small-btn', onclick: backUp }, icon('cloud', { size: 14 }), ' Back up to Saved Files'),
        el('button', { type: 'button', class: 'btn small-btn', onclick: findBackups }, icon('download', { size: 14 }), ' Restore…')),
      el('p', { class: 'small mk-packnote', role: 'status', text: packNote }),
      restoring?.length ? el('ul', { class: 'mk-backups', 'aria-label': 'Texture pack backups' }, restoring.map((f) => el('li', {},
        el('button', { type: 'button', class: 'btn small-btn', onclick: () => restoreBackup(f) }, el('span', { text: f.name.replace(/\.ccpack\.json$/i, '') }), el('span', { class: 'small muted', text: f.updated ? new Date(f.updated).toLocaleDateString([], { month: 'short', day: 'numeric' }) : '' }))))) : null,
      el('p', { class: 'small muted', text: 'What you make goes into this pack. Each pack is kept on this phone: open it again here to change it, build it to use in Minecraft, or back it up to Saved Files to open on another device.' }));
  }
  const thumb = (t) => { const n = el('span', { class: `mk-thumb${t.kind === 'painting' ? ' wide' : ''}`, 'aria-hidden': 'true' });
    const mine = made.find((m) => m.key === t.key);
    const set = (u) => { n.style.setProperty('--tex', `url("${u}")`); };
    if (mine) { if (!thumbs.has(`m:${mine.id}`)) thumbs.set(`m:${mine.id}`, render(mine, t).then((c) => png(c)).then(url)); thumbs.get(`m:${mine.id}`).then(set).catch(() => {}); }
    else if (!thumbs.has(t.key)) {
      thumbs.set(t.key, vanilla(t).then((c) => png(c)).then(url));
    }
    if (!mine) thumbs.get(t.key)?.then(set).catch(() => {});
    return n; };

  async function choose(file) {
    if (!file || !pick) return; err = ''; busy = 'Opening the photo editor…'; draw();
    try {
      const { editPhoto } = await import('../socials/socials-editor.js'); const r = ratioOf(pick);
      const out = await editPhoto(file, { title: `Your ${pick.name}`, shapes: [[pick.kind === 'painting' ? `${pick.w}×${pick.h} painting` : 'Square', r]], shape: r, maxEdge: 1024, hint: `Drag the frame over what to use; pinch or slide to zoom; turn and filter it. It's made ${pick.kind === 'painting' ? `${pick.w} × ${pick.h} blocks` : 'square'} after.` });
      // (Pixelized at first, at the game's own 16 pixels a block: it looks at home in Minecraft. Off for a photo-like one.)
      if (out) draft = { id: `t${Date.now().toString(36)}`, key: pick.key, photo: { buf: await out.arrayBuffer(), type: out.type || 'image/jpeg' }, res: 16, pixelize: 'full', mask: pick.kind === 'item', at: Date.now() };
    } catch (e) { err = `Couldn't open it: ${e.message}`; }
    busy = ''; draw();
  }
  // Build from scratch: the grid (a block or item 16 × 16, or 32; a painting 16 a block), from the drawing so far if there is one.
  async function build(from) {
    if (!pick) return; err = ''; const t = pick;
    try {
      const { drawPixels } = await import('./pixel-editor.js'); const res = from?.drawn ? from.res : 16; const { w, h } = sizeOf(t, res);
      const start = from?.drawn ? await createImageBitmap(new Blob([from.photo.buf], { type: from.photo.type })) : null;
      const out = await drawPixels({ title: `Draw your ${t.name}`, width: w, height: h, start, base: () => vanilla(t), sizes: t.kind === 'painting' ? null : [16, 32], tiled: t.kind === 'block' });
      start?.close?.();
      if (out && pick === t) draft = { id: `t${Date.now().toString(36)}`, key: t.key, photo: { buf: await out.blob.arrayBuffer(), type: 'image/png' }, res: t.kind === 'painting' ? out.width / t.w : out.width, pixel: false, mask: false, drawn: true, at: Date.now() };
    } catch (e) { err = `Couldn't open the grid: ${e.message}`; }
    draw();
  }
  function pickerView() {
    const list = findTargets(q, kind);
    const search = el('input', { type: 'search', class: 'mk-search', value: q, placeholder: `Find a ${kind}`, 'aria-label': 'Find what to replace' });
    search.addEventListener('input', () => { q = search.value; const pos = search.selectionStart; draw(); const s = box.querySelector('.mk-search'); s?.focus(); s?.setSelectionRange(pos, pos); });
    return [
      el('div', { class: 'segmented mk-kinds', role: 'tablist', 'aria-label': 'What to replace' }, KINDS.map(([id, label]) => el('button', { type: 'button', role: 'tab', class: `seg${kind === id ? ' active' : ''}`, 'aria-selected': String(kind === id), text: label, onclick: () => { kind = id; q = ''; draw(); } }))),
      search,
      el('div', { class: `mk-grid${kind === 'painting' ? ' paintings' : ''}` }, list.map((t) => el('button', { type: 'button', class: `mk-target${made.some((m) => m.key === t.key) ? ' done' : ''}`, 'aria-label': `${t.name}${made.some((m) => m.key === t.key) ? ' (made)' : ''}`, onclick: () => { pick = t; draft = null; err = ''; draw(); } },
        thumb(t), el('span', { class: 'mk-tname', text: t.name }), t.kind === 'painting' ? el('span', { class: 'small muted', text: `${t.w}×${t.h}` }) : null))),
    ];
  }
  // (The preview: a block as an isometric cube, an item big and sharp, a painting in its frame.)
  async function preview(cv) {
    const t = pick; const m = draft; if (!m) return; const tex = await render(m, t); if (!box.contains(cv)) return;
    const W = cv.width; const H = cv.height; const g = cv.getContext('2d'); g.clearRect(0, 0, W, H); g.imageSmoothingEnabled = false;
    if (t.kind === 'block') {
      const w = tex.width; const S = 92; const k = S / w; const cx = W / 2; const top = (H - 2 * S) / 2 + 6;
      const face = (a, b, c, d, e, f, shade) => { g.setTransform(a, b, c, d, e, f); g.drawImage(tex, 0, 0); if (shade) { g.fillStyle = `rgb(0 0 0 / ${shade})`; g.fillRect(0, 0, w, w); } };
      face(k, k / 2, -k, k / 2, cx, top, 0);
      face(k, k / 2, 0, k, cx - S, top + S / 2, 0.18);
      face(k, -k / 2, 0, k, cx, top + S, 0.34);
      g.setTransform(1, 0, 0, 1, 0, 0);
    } else if (t.kind === 'item') { const s2 = Math.min(W, H) - 40; g.drawImage(tex, (W - s2) / 2, (H - s2) / 2, s2, s2); }
    else { const ar = t.w / t.h; let pw = W - 60; let ph = pw / ar; if (ph > H - 50) { ph = H - 50; pw = ph * ar; } const x = (W - pw) / 2; const y = (H - ph) / 2;
      g.fillStyle = '#6b4f2a'; g.fillRect(x - 8, y - 8, pw + 16, ph + 16); g.fillStyle = '#4a3519'; g.fillRect(x - 3, y - 3, pw + 6, ph + 6); g.drawImage(tex, x, y, pw, ph); }
  }
  function editView() {
    const t = pick; const file = el('input', { type: 'file', accept: 'image/*', hidden: true, 'aria-label': 'Choose a photo', onchange: () => { const f = file.files?.[0]; file.value = ''; choose(f); } });
    const mine = made.find((m) => m.key === t.key);
    const shown = el('canvas', { class: 'mk-preview', width: 340, height: 230, role: 'img', 'aria-label': `Your ${t.name}, as it will look` });
    if (draft) preview(shown);
    return [el('section', { class: 'card mk-edit', 'aria-label': `Make ${t.name}` },
      el('button', { type: 'button', class: 'linkish', onclick: () => { pick = null; draft = null; draw(); } }, icon('chevron-left', { size: 16 }), ' Choose another'),
      el('div', { class: 'mk-head' }, thumb(t), el('div', {}, el('h3', { text: t.name }), el('p', { class: 'small muted', text: t.kind === 'painting' ? `A ${t.w} × ${t.h} painting${t.w * t.h > 1 ? ' (place it on a wall that size)' : ''}` : t.kind === 'item' ? 'An item: in your hand and inventory' : 'A block: every side' }))),
      file,
      el('div', { class: 'row wrap mk-ways', role: 'group', 'aria-label': 'Make it from' },
        el('button', { type: 'button', class: 'btn primary', disabled: !!busy, onclick: () => file.click() }, icon('image', { size: 16 }), draft && !draft.drawn ? ' Choose a different photo' : mine && !draft ? ' Replace with a new photo' : ' Choose a photo'),
        el('button', { type: 'button', class: 'btn primary', disabled: !!busy, onclick: () => build(draft?.drawn ? draft : !draft && mine?.drawn ? mine : null) }, icon('grid-3x3', { size: 16 }), draft?.drawn || (!draft && mine?.drawn) ? ' Edit the drawing' : ' Build from scratch')),
      draft || mine ? null : el('p', { class: 'small muted', text: `A photo goes through the photo editor; from scratch is a ${t.kind === 'painting' ? `${t.w * 16} × ${t.h * 16}` : '16 × 16'} grid to colour in, pixel by pixel.` }),
      busy ? el('p', { class: 'small', role: 'status', text: busy }) : null, err ? el('p', { class: 'small warn-text', role: 'alert', text: err }) : null,
      draft ? [
        shown,
        draft.drawn ? el('p', { class: 'small muted', text: `Drawn ${draft.res} × ${draft.res} pixels per block.` }) : el('label', { class: 'field' }, el('span', { text: 'Pixels per block' }), el('select', { 'aria-label': 'Pixels per block', onchange: (e) => { draft.res = Number(e.target.value); draw(); } }, RESOLUTIONS.map((r) => el('option', { value: String(r), selected: draft.res === r }, `${r} × ${r}${r === 16 ? ' (the game\'s own)' : r >= 64 ? ' (photo-like)' : ''}`)))),
        draft.drawn ? null : el('div', { class: 'mk-pixelize', role: 'group', 'aria-label': 'Pixelize' },
          el('span', { class: 'mk-pixelize-label' }, icon('grid-3x3', { size: 16 }), el('strong', { text: 'Pixelize' })),
          el('div', { class: 'segmented mk-pixelize-seg' }, PIXELIZE_LEVELS.map(([v, label]) => el('button', { type: 'button', class: `seg${(draft.pixelize ?? (draft.pixel ? 'soft' : 'off')) === v ? ' active' : ''}`, 'aria-pressed': String((draft.pixelize ?? 'off') === v), text: label,
            onclick: () => { draft.pixelize = v; draft.pixel = false; if (v !== 'off' && draft.res > 32) draft.res = 16; draw(); } }))),
          el('p', { class: 'small muted', text: PIXELIZE_HINT[draft.pixelize ?? 'off'] })),
        t.kind === 'item' && !draft.drawn ? el('label', { class: 'mk-check' }, el('input', { type: 'checkbox', checked: draft.mask ? true : null, 'aria-label': 'Cut to the item\'s shape', onchange: (e) => { draft.mask = e.target.checked; draw(); } }), ` Cut to the ${t.name.toLowerCase()}'s own shape`) : null,
        el('div', { class: 'row wrap' }, el('button', { type: 'button', class: 'btn primary', 'aria-label': 'Use it', onclick: async () => { made = [...made.filter((m) => m.key !== t.key), draft]; await keep(); built = null; thumbs.delete(t.key); pick = null; draft = null; draw(); } }, icon('check', { size: 16 }), ` Use it in “${pack()?.name ?? 'My textures'}”`),
          el('button', { type: 'button', class: 'btn ghost', onclick: () => { draft = null; draw(); } }, 'Cancel'))] : null,
      mine && !draft ? el('button', { type: 'button', class: 'btn ghost mk-remove', onclick: async () => { made = made.filter((m) => m !== mine); await keep(); built = null; draw(); } }, 'Use Mojang\'s again') : null)];
  }
  function packCard() {
    if (!made.length) return el('p', { class: 'small muted mk-note', text: `“${pack()?.name ?? 'My textures'}” is empty: pick a block, item or painting, then a photo or draw it from scratch.` });
    const java = edition() === 'java'; if (built && built.edition !== edition()) built = null; const name = pack()?.name ?? 'My textures';
    return el('section', { class: 'card mk-pack', 'aria-label': 'Your pack' },
      el('h3', { text: `“${name}”: ${made.length} texture${made.length === 1 ? '' : 's'}` }),
      el('p', { class: 'small muted', text: 'Tap one to change it.' }),
      el('div', { class: 'mk-made' }, made.map((m) => { const t = TARGETS.find((x) => x.key === m.key); return t ? el('button', { type: 'button', class: 'mk-chip', onclick: () => { pick = t; kind = t.kind; draft = null; draw(); } }, thumb(t), el('span', { text: t.name })) : null; })),
      el('button', { type: 'button', class: 'btn primary', disabled: !!busy, onclick: async () => { busy = 'Building your pack…'; err = ''; draw(); try { built = await buildMade(made, edition(), name); } catch (e) { err = navigator.onLine === false ? 'You\'re offline: the first build needs a connection for Mojang\'s textures.' : `Couldn't build it: ${e.message}`; } busy = ''; draw(); } }, icon('download', { size: 16 }), ` Build ${java ? 'Java' : 'Bedrock'} pack`),
      built ? el('div', { class: 'mp-built', role: 'status' }, el('div', { class: 'mp-file' }, el('span', {}, el('strong', { text: built.file }), el('span', { class: 'small muted', text: `${built.count} textures · ${Math.round(built.blob.size / 1024)} KB` })),
        el('span', { class: 'mp-filebtns' }, el('button', { type: 'button', class: 'btn small-btn', onclick: () => downloadBlob(built.blob, built.file) }, icon('download', { size: 14 }), ' Save'),
          !java && canShareFiles([new File([built.blob], built.file)]) ? el('button', { type: 'button', class: 'btn small-btn primary', onclick: () => shareFiles([new File([built.blob], built.file)], built.file).catch(() => {}) }, 'Open in Minecraft') : null)),
        el('p', { class: 'small muted', text: java ? `Put it in your resourcepacks folder and move it to Selected. Made for ${JAVA_RANGE}.` : 'Open the .mcpack with Minecraft, then turn it on in Settings → Global Resources.' })) : null);
  }
  function draw() { fill(box, packBar(), ...(pick ? editView() : pickerView()), packCard()); }
  draw();
  box.redraw = draw; box.cleanup = () => { for (const u of urls) URL.revokeObjectURL(u); };
  return box;
}
