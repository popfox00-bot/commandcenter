// 📚 Wiki → 🩺 On this phone: the small medical guides downloaded from Kiwix straight onto this phone (the browser's own
// private storage: they stay until deleted), and read here with no internet at all. Each one: ⬇ Download (resumes
// after a stop, checked against Kiwix's checksum; offwiki-dl-worker.js), Open, 🗑. A .zim saved to Files can be added
// too, for when the browser can't download one directly. The reader: the library's own home page, search by title,
// a random article, links within it, its pictures, and its PDFs (opened full-screen); every page cleaned first
// (offwiki-read.js clean(): no scripts, styles or handlers), its outside links opened in the browser.

import { el } from '../../lib/dom.js';
import { idb } from '../../lib/idb.js';
import { LIBRARIES } from './offwiki-data.js';

const STATE = 'offwiki.phone';        // idb: { [file]: { bytes, sha256, checked, at } } (whole, checked downloads)
const KIWIX = 'https://download.kiwix.org/zim/';
/** The guides offered for the phone, smallest first: the medical ones, and the first-aid set picked together. */
export const PHONE = LIBRARIES.filter((l) => l.group === 'medical').sort((a, b) => a.bytes - b.bytes);
export const ESSENTIALS = ['nhs.uk_en_medicines_2026-09b.zim', 'irp.fas.org_en_military-medicine_2026-10.zim', 'zimgit-medicine_en_2024-08.zim', 'wikipedia_en_medicine_mini_2026-10.zim'];
const size = (b) => (b >= 1e9 ? `${(b / 1e9).toFixed(1)} GB` : `${Math.max(1, Math.round(b / 1e6))} MB`);

async function libraryDir() { const root = await navigator.storage.getDirectory(); return root.getDirectoryHandle('library', { create: true }); }

/** The phone library: { el, stop }. */
export function phoneLibrary() {
  const root = el('div', { class: 'owp' });
  let have = {}; const jobs = new Map(); let note = ''; let reading = null; let worker = null; let alive = true; let est = null;
  const save = () => idb.set(STATE, have);
  const w = () => (worker ??= new Worker(new URL('./offwiki-dl-worker.js', import.meta.url), { type: 'module' }));
  const refreshEstimate = () => navigator.storage?.estimate?.().then((e) => { est = e; draw(); }).catch(() => {});

  function onMessage({ data: d }) {
    const job = jobs.get(d.id); if (!job) return;
    if (d.type === 'progress') { job.done = d.done; job.total = d.total || job.total; drawJob(job); return; }
    jobs.delete(d.id);
    if (d.type === 'done') { have[job.file] = { bytes: d.bytes, sha256: d.sha256, checked: d.checked, at: Date.now(), name: job.name }; save(); note = d.checked ? `✓ ${job.name}: downloaded and checked.` : `✓ ${job.name}: on this phone.`; }
    else if (d.code === 'network') note = `${job.name}: the browser couldn't download it directly. Download it in your browser instead (the link below), then ➕ Add it from Files.`;
    else note = `${job.name}: ${d.message}`;
    refreshEstimate(); draw();
  }
  function start(l) {
    if (jobs.has(l.file)) return;
    navigator.storage?.persist?.().catch(() => {});
    const job = { id: l.file, file: l.file, name: l.name, done: 0, total: l.bytes }; jobs.set(l.file, job);
    w().onmessage = onMessage;
    w().postMessage({ type: 'download', id: l.file, file: l.file, url: KIWIX + l.path, shaUrl: `${KIWIX}${l.path}.sha256` });
    draw();
  }
  async function remove(file, name) {
    if (!window.confirm(`Delete ${name} from this phone?`)) return;
    try { await (await libraryDir()).removeEntry(file); } catch { /* gone already */ }
    delete have[file]; await save(); refreshEstimate(); draw();
  }
  const picker = el('input', { type: 'file', accept: '.zim,application/octet-stream', class: 'visually-hidden', id: 'owp-add' });
  picker.addEventListener('change', () => {
    const f = picker.files[0]; picker.value = ''; if (!f) return;
    if (!/\.zim$/i.test(f.name)) { note = 'That isn\'t a .zim library file.'; draw(); return; }
    const known = LIBRARIES.find((l) => l.file === f.name);
    const job = { id: f.name, file: f.name, name: known?.name ?? f.name.replace(/\.zim$/i, ''), done: 0, total: f.size }; jobs.set(f.name, job);
    w().onmessage = onMessage; w().postMessage({ type: 'import', id: f.name, file: f.name, blob: f }); draw();
  });

  // ---------- reading ----------
  async function open(file, name) {
    try {
      const { openZim } = await import('../../lib/zim.js');
      const blob = await (await (await libraryDir()).getFileHandle(file)).getFile();
      const zim = await openZim(blob);
      reading = { file, name, zim, page: null, stack: [], urls: [] };
      const main = await zim.mainPage(); await show(main ? (await zim.content(main)).entry.path : null);
    } catch (e) { note = `Couldn't open ${name}: ${e.message}`; reading = null; draw(); }
  }
  async function show(path, { push = true } = {}) {
    const r = reading; if (!r) return;
    if (!path) { r.page = null; draw(); return; }
    try {
      const e = await r.zim.get(path); if (!e) { note = 'That page isn\'t in this library.'; draw(); return; }
      const c = await r.zim.content(e);
      if (/pdf/.test(c.mime) || !/html/.test(c.mime)) { openBlob(c); return; }
      const { inert, clean } = await import('./offwiki-read.js');
      const { resolvePath } = await import('../../lib/zim.js');
      const here = c.entry.path; const html = new TextDecoder().decode(c.bytes);
      const t = /<title[^>]*>([^<]*)<\/title>/i.exec(html);
      const body = clean(inert(html).content, {
        link: (href) => (/^(https?:)?\/\//i.test(href) ? { href: href.startsWith('//') ? `https:${href}` : href, external: true } : /^(mailto|tel|javascript|data):/i.test(href) || !href || href.startsWith('#') ? null : { href: `#zim:${resolvePath(here, href)}` }),
        img: (src) => (/^(https?:)?\/\//i.test(src) || /^data:/i.test(src) || !src ? null : { zim: resolvePath(here, src) }),
      });
      if (push && r.page) r.stack.push(r.page.path);
      for (const u of r.urls.splice(0)) URL.revokeObjectURL(u);
      r.page = { path: c.entry.path, title: t ? new DOMParser().parseFromString(`<p>${t[1]}`, 'text/html').body.textContent : c.entry.title, html: body };
      draw();
    } catch (e) { note = `Couldn't open that page: ${e.message}`; draw(); }
  }
  function openBlob(c) {
    const url = URL.createObjectURL(new Blob([c.bytes], { type: c.mime || 'application/octet-stream' }));
    // (No noopener here: a blob address opened that way can fail to load in some browsers; a PDF is shown by the
    // browser's own viewer, which runs nothing of the file's.)
    reading.urls.push(url); window.open(url, '_blank');
  }
  /** The page's pictures, read from the library (each its own blob address). */
  async function fillImages(art) {
    const r = reading;
    for (const im of art.querySelectorAll('img[data-zim]')) {
      try { const e = await r.zim.get(im.dataset.zim); if (!e) { im.remove(); continue; } const c = await r.zim.content(e); const u = URL.createObjectURL(new Blob([c.bytes], { type: c.mime })); r.urls.push(u); im.src = u; } catch { im.remove(); }
    }
  }

  function readerView() {
    const r = reading;
    const box = el('input', { type: 'search', class: 'ow-search', placeholder: `Search ${r.name}`, 'aria-label': `Search ${r.name}`, autocomplete: 'off' });
    const found = el('div', { class: 'ow-sugg', role: 'listbox', 'aria-label': 'Pages' });
    let timer = 0;
    box.addEventListener('input', () => { clearTimeout(timer); const q = box.value; timer = setTimeout(async () => { const list = await r.zim.searchTitles(q, 12).catch(() => []); if (box.value === q) found.replaceChildren(...list.map((p) => el('button', { type: 'button', role: 'option', class: 'ow-row', onclick: () => show(p.path) }, el('span', { class: 'ow-row-text' }, el('strong', { text: p.title }))))); }, 120); });
    const art = el('article', { class: 'ow-article ow-size-1' });
    if (r.page) {
      art.innerHTML = r.page.html; // (rebuilt from an allowlist by clean(): no scripts, styles or handlers)
      art.addEventListener('click', (e) => { const a = e.target.closest?.('a[href^="#zim:"]'); if (a) { e.preventDefault(); show(a.getAttribute('href').slice(5)); } });
      fillImages(art);
    }
    return [
      el('div', { class: 'ow-readbar' },
        el('button', { type: 'button', class: 'btn ghost small-btn', text: r.stack.length ? '‹ Back' : '‹ Guides', onclick: () => { if (r.stack.length) show(r.stack.pop(), { push: false }); else { for (const u of r.urls) URL.revokeObjectURL(u); reading = null; draw(); } } }),
        el('strong', { class: 'owp-libname', text: r.name }),
        el('button', { type: 'button', class: 'btn small-btn', text: '🏠', 'aria-label': 'Home page', onclick: async () => { const m = await r.zim.mainPage(); show(m ? (await r.zim.content(m)).entry.path : null); } }),
        el('button', { type: 'button', class: 'btn small-btn', text: '🎲', 'aria-label': 'A random page', onclick: async () => { const e = await r.zim.random(); if (e) show(e.path); } })),
      box, found,
      r.page ? el('h2', { class: 'ow-title', text: r.page.title }) : el('p', { class: 'muted', text: 'Search for a page above.' }), r.page ? art : null,
      el('p', { class: 'small muted', text: '📴 Read from this phone: no internet needed.' }),
    ];
  }

  // ---------- the list ----------
  const jobEls = new Map();
  function drawJob(job) { const n = jobEls.get(job.id); if (!n) return; const pct = job.total ? Math.round((job.done / job.total) * 100) : 0; n.bar.style.width = `${pct}%`; n.text.textContent = `${size(job.done)} of ${size(job.total)} (${pct}%)`; }
  function card(l) {
    const got = have[l.file]; const job = jobs.get(l.file);
    const bar = el('span'); const text = el('span', { class: 'small muted' });
    if (job) jobEls.set(l.file, { bar, text });
    const actions = got
      ? [el('button', { type: 'button', class: 'btn primary small-btn', text: 'Open', onclick: () => open(l.file, l.name) }), el('button', { type: 'button', class: 'btn ghost small-btn', text: '🗑', 'aria-label': `Delete ${l.name}`, onclick: () => remove(l.file, l.name) })]
      : job ? [el('button', { type: 'button', class: 'btn small-btn', text: 'Stop', onclick: () => w().postMessage({ type: 'stop', id: l.file }) })]
        : [el('button', { type: 'button', class: 'btn small-btn', text: `⬇ ${size(l.bytes)}`, 'aria-label': `Download ${l.name} (${size(l.bytes)})`, onclick: () => start(l) })];
    const c = el('div', { class: `owp-card${got ? ' got' : ''}`, 'data-file': l.file },
      el('div', { class: 'owp-text' }, el('strong', { text: l.name }), el('span', { class: 'small muted', text: got ? `On this phone · ${size(got.bytes)}${got.checked ? ' · checked ✓' : ''}` : `${l.note} · ${size(l.bytes)}` }),
        job ? el('div', { class: 'owp-progress' }, el('div', { class: 'ow-meter' }, bar), text) : null),
      el('div', { class: 'owp-actions' }, ...actions));
    if (job) setTimeout(() => drawJob(job), 0);
    return c;
  }
  function listView() {
    jobEls.clear();
    const missing = PHONE.filter((l) => ESSENTIALS.includes(l.file) && !have[l.file] && !jobs.has(l.file));
    const essentialBytes = PHONE.filter((l) => ESSENTIALS.includes(l.file)).reduce((a, l) => a + l.bytes, 0);
    const others = Object.keys(have).filter((f) => !PHONE.some((l) => l.file === f));
    return [
      el('p', { text: 'Medical guides kept on this phone, to read with no internet at all. They download once from Kiwix and stay until you delete them.' }),
      est ? el('p', { class: 'small muted', text: `This browser can keep about ${size(Math.max(0, est.quota - est.usage))} more (${size(est.usage)} used).` }) : null,
      missing.length ? el('button', { type: 'button', class: 'btn primary', text: `⬇ First-aid essentials (${size(essentialBytes)})`, onclick: () => missing.forEach(start) }) : null,
      note ? el('p', { class: 'ow-note', role: 'status', text: note }) : null,
      el('div', { class: 'owp-list' }, ...PHONE.map(card), ...others.map((f) => card({ file: f, name: have[f].name ?? f, note: '', bytes: have[f].bytes }))),
      el('div', { class: 'owp-add' }, el('label', { class: 'btn', for: 'owp-add', text: '➕ Add a .zim from Files' }), picker),
      el('details', { class: 'ow-card' }, el('summary', { text: 'If a download won\'t start' }),
        el('p', { text: 'Some of Kiwix\'s mirrors don\'t let other sites download from them. Then open the guide\'s link below in your browser, save it to Files, and ➕ Add it here.' }),
        el('ul', { class: 'owp-links' }, ...PHONE.map((l) => el('li', {}, el('a', { href: KIWIX + l.path, target: '_blank', rel: 'noopener', text: `${l.name} (${size(l.bytes)})` }))))),
      el('details', { class: 'ow-card' }, el('summary', { text: 'Could these live in Command Center\'s repo instead?' }),
        el('p', { text: 'GitHub takes files of up to 100 MB and sites of about 1 GB, so only the four smallest would fit, and every new version would stay in the repo\'s history forever. Kept on the phone (here) or on the drive is better.' })),
    ];
  }

  function draw() { if (!alive) return; root.replaceChildren(...(reading ? readerView() : listView()).filter(Boolean)); }
  // (The reader's code loaded now, while online: it's then here when the internet isn't.)
  import('../../lib/zim.js').catch(() => {}); import('./offwiki-read.js').catch(() => {});
  idb.get(STATE).then((v) => { have = v ?? {}; draw(); }).catch(() => draw());
  refreshEstimate();
  return { el: root, stop: () => { alive = false; for (const u of reading?.urls ?? []) URL.revokeObjectURL(u); /* (downloads carry on in the worker until done) */ } };
}
