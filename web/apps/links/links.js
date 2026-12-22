// 🔗 Links (in the Vault): links kept to open again, encrypted with the Vault (links-store.js) and synced to Saved
// Files by themselves, so any device of yours with the Vault's password has them.
//
// Paste a link (or several) and it's added; 📋 pastes from the clipboard, 🖼 finds links in screenshots. Each is a
// compact row: a small cover, its title with its stars (named tags, each a colored badge with its initials), and in
// small print its length, its site and how many times it's been opened. A tap opens it, in the browser chosen (a
// private Firefox tab by default), and counts it. ★ marks a favorite. Above: folders and stars to show only those,
// search, and the order (views, opened, added, A–Z). ⌄ shows a link's details: notes, its folders (tap to put it in or
// take it out, or + Add folder), its stars (a dropdown), the title, the address, and Open in any browser. ⚙ Settings:
// the default browser, folders and stars, and the encryption and sync.

import { css, el } from '../../lib/dom.js';
import { linksIn, newLink, ordered, formatDuration, openAddress, siteOf, BROWSERS, browserOf, browserPrefs, starsInTitle, initialsOf, STAR_COLORS, newTag, normalState } from './links-core.js';
import * as store from './links-store.js';

css(new URL('./links.css', import.meta.url));

const PREFS = 'cc.links.prefs';
const SORTS = [['views', '👁 Views'], ['last', '⏱ Opened'], ['recent', '🕒 Added'], ['az', 'A–Z']];
const ICON = { firefox: '🦊', focus: '🕶', safari: '🧭', chrome: '🟡', brave: '🦁', edge: '🌊', tab: '🌐' };
const loadPrefs = () => { let p = {}; try { p = JSON.parse(localStorage.getItem(PREFS) ?? '{}') ?? {}; } catch { p = {}; } return { sort: 'views', ...p, ...browserPrefs(p) }; };

export function mount(host) {
  /** @type {import('./links-core.js').State} */ let st = normalState(null);
  const prefs = loadPrefs();
  let q = ''; let filter = { folder: '', star: '', favs: false }; const open = new Set(); let note = ''; let alive = true;
  let phase = 'loading';   // loading | locked | ready
  let view = 'list';       // list | settings
  let sync = { state: 'idle', remote: null, at: store.lastSynced(), err: '' }; // idle | syncing | synced | offline | off | error | other-key
  const savePrefs = () => { try { localStorage.setItem(PREFS, JSON.stringify({ how: prefs.how, private: prefs.private, sort: prefs.sort })); } catch { /* private window */ } };

  // ---------- keeping ----------
  let saving = Promise.resolve(); let syncTimer = 0;
  /** Kept (encrypted, on this phone), then sent to Saved Files a moment later. `touch`: these were changed now. */
  function save(...touch) {
    const now = Date.now(); for (const t of touch) if (t) t.edited = now;
    st.at = now;
    saving = saving.then(() => store.saveLocal(st)).catch((e) => tell(`Couldn't keep it: ${e.message}`));
    clearTimeout(syncTimer); syncTimer = setTimeout(syncNow, 1500);
  }
  async function syncNow() {
    if (phase !== 'ready' || !alive) return;
    const { getConfig, savedFiles } = await import('../../lib/saved-files.js');
    const cfg = getConfig();
    if (!cfg) { sync = { ...sync, state: 'off' }; drawStatus(); return; }
    if (navigator.onLine === false) { sync = { ...sync, state: 'offline' }; drawStatus(); return; }
    sync = { ...sync, state: 'syncing' }; drawStatus();
    try {
      await saving;
      const r = await store.sync(savedFiles(cfg), st);
      if (r.status === 'other-key') { sync = { ...sync, state: 'other-key', remote: r.remote }; draw(); return; }
      sync = { state: 'synced', remote: null, at: Date.now(), err: '' };
      if (r.changed) { st = r.state; draw(); } else drawStatus();
    } catch (e) { sync = { ...sync, state: 'error', err: e.message }; drawStatus(); }
  }

  // ---------- the screen ----------
  const root = el('div', { class: 'lk' }); host.append(root);
  const input = el('input', { type: 'url', class: 'lk-input', placeholder: 'Paste a link (or several) to add it', 'aria-label': 'Paste a link to add it', autocomplete: 'off', inputmode: 'url', enterkeyhint: 'done' });
  // (Pasted: added, no button needed. Typed: added on Enter, or when it looks like a whole link and you stop typing.)
  input.addEventListener('paste', () => setTimeout(() => { if (input.value.trim()) add(input.value); }, 0));
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); if (input.value.trim()) add(input.value); } });
  let typeTimer = 0; input.addEventListener('input', () => { clearTimeout(typeTimer); typeTimer = setTimeout(() => { if (/^https?:\/\/\S+\.\S+/i.test(input.value.trim())) add(input.value); }, 1600); });
  const addBar = el('div', { class: 'lk-add' }, input,
    el('button', { type: 'button', class: 'btn', 'aria-label': 'Paste from the clipboard', title: 'Paste', text: '📋', onclick: async () => { try { const t = await navigator.clipboard.readText(); if (t) add(t); else tell('The clipboard is empty.'); } catch { input.focus(); tell('Paste it into the box (long-press, Paste).'); } } }),
    shotBtn(),
    el('button', { type: 'button', class: 'btn', 'aria-label': 'Links settings', title: 'Settings', text: '⚙', onclick: () => { view = view === 'settings' ? 'list' : 'settings'; draw(); } }));
  const filters = el('div', { class: 'chips lk-filters', role: 'group', 'aria-label': 'Show' });
  const search = el('input', { type: 'search', class: 'lk-search', placeholder: 'Search', 'aria-label': 'Search links', oninput: () => { q = search.value; drawList(); } });
  const bar = el('div', { class: 'lk-bar' });
  const status = el('p', { class: 'lk-status small muted', 'aria-live': 'polite' });
  const shotsEl = el('section', { class: 'lk-shots', hidden: true, 'aria-label': 'Links in your screenshots' });
  const listEl = el('div', { class: 'lk-list', role: 'list' });
  const settingsEl = el('section', { class: 'lk-settings-page', 'aria-label': 'Links settings' });
  const lockedEl = el('section', { class: 'lk-locked' });

  let noteTimer0 = 0;
  /** A message in the status line, for a few seconds (then the count and sync again). */
  function tell(t) { note = t; drawStatus(); clearTimeout(noteTimer0); if (t && !t.includes('Finding')) noteTimer0 = setTimeout(() => { if (note === t) { note = ''; drawStatus(); } }, 6000); }
  function drawStatus() {
    const n = st.links.length;
    const syncText = { off: 'kept on this phone (connect Saved Files in Settings to sync)', offline: 'offline: syncs when back online', syncing: '☁ syncing…', synced: `☁ synced${sync.at ? ` ${ago(sync.at)}` : ''}`, error: `☁ not synced: ${sync.err}`, 'other-key': '☁ another device\'s links: unlock below', idle: '' }[sync.state] ?? '';
    status.textContent = note || (phase === 'ready' ? [`${n} link${n === 1 ? '' : 's'}`, '🔒 encrypted', syncText].filter(Boolean).join(' · ') : '');
  }
  const ago = (t) => { const s = Math.round((Date.now() - t) / 1000); return s < 60 ? 'just now' : s < 3600 ? `${Math.round(s / 60)} min ago` : s < 86400 ? `${Math.round(s / 3600)} h ago` : new Date(t).toLocaleDateString(); };

  // ---------- stars from titles ----------
  /** A star's name in the link's title: that star put on it (unless taken off by hand). → how many added. */
  function autoStar(l) {
    const add = starsInTitle(l.title, st.stars, l.stars ?? [], l.unstarred ?? []);
    if (add.length) l.stars = [...(l.stars ?? []), ...add];
    return add.length;
  }
  /** A new star put on the links whose titles name it. → how many. */
  function starTitled(s) {
    let n = 0; for (const l of st.links) if (starsInTitle(l.title, [s], l.stars ?? [], l.unstarred ?? []).length) { l.stars = [...(l.stars ?? []), s.id]; l.edited = Date.now(); n++; }
    return n;
  }
  /** The title set (typed, pasted, or found): its stars. */
  function setTitle(l, t) { l.title = t || `Link #${l.n}`; l.titled = true; const n = autoStar(l); save(l); return n; }

  // ---------- adding ----------
  function add(text) {
    const urls = linksIn(text);
    if (!urls.length) { tell('That isn\'t a web address.'); return; }
    input.value = ''; const fresh = [];
    for (const url of urls) {
      const had = st.links.find((l) => l.url === url);
      if (had) { tell(`Already saved: ${had.title}.`); flash(had.id); continue; }
      const l = newLink(url, st.links);
      // (Added while a folder or star is showing: in it.)
      if (filter.folder && filter.folder !== '-') l.folders = [filter.folder];
      if (filter.star) l.stars = [filter.star];
      st.links.unshift(l); fresh.push(l);
    }
    if (!fresh.length) return;
    save(...fresh); tell(fresh.length === 1 ? `Saved as ${fresh[0].title}. Finding its title…` : `${fresh.length} links saved. Finding their titles…`); drawList();
    for (const l of fresh) lookUp(l);
  }
  async function lookUp(l, again = false) {
    l.looking = true; drawItem(l);
    try {
      const { linkDetails } = await import('./links-meta.js');
      const d = await linkDetails(l.url);
      if (d.title && (!l.titled || again)) { l.title = d.title; l.titled = true; autoStar(l); }
      if (d.duration) l.duration = d.duration;
      if (d.cover) l.cover = d.cover;
      if (again) tell(d.title || d.cover || d.duration ? `Updated ${l.title}.` : `Nothing more could be found about ${l.title}: its site doesn't share it.`);
      else if (note.includes('Finding')) tell('');
    } catch { /* offline: it stays as it is */ }
    delete l.looking; save(l); if (alive) drawItem(l);
  }

  // ---------- opening ----------
  function openLink(l, how = prefs.how) {
    l.opens = (l.opens ?? 0) + 1; l.lastOpened = Date.now(); save(l);
    const to = openAddress(l.url, how, prefs.private);
    if (how === 'tab') window.open(to, '_blank', 'noopener,noreferrer');
    else {
      location.href = to;
      // (Still here a moment later: that browser isn't on this phone.)
      const at = Date.now(); const name = browserOf(how).name;
      setTimeout(() => { if (alive && document.visibilityState === 'visible' && Date.now() - at < 4000) tell(`It didn't open? ${name} may not be on this phone: install it, or choose another browser in ⚙ Settings.`); }, 1800);
    }
    drawList();
  }

  // ---------- links from screenshots ----------
  function shotBtn() {
    const file = el('input', { type: 'file', accept: 'image/*', multiple: true, class: 'visually-hidden', id: 'lk-shot-file' });
    file.addEventListener('change', () => { const files = [...file.files]; file.value = ''; if (files.length) fromShots(files); });
    return el('span', { class: 'lk-shot' }, el('label', { class: 'btn', for: 'lk-shot-file', title: 'Links from screenshots', 'aria-label': 'Links from screenshots', text: '🖼' }), file);
  }
  /** @type {{ url: string, crop: string, truncated: boolean, keep: boolean, shot: number }[]} */ let shot = [];
  let shotState = null;
  async function fromShots(files) {
    shot = []; shotState = { done: 0, total: files.length }; drawShots();
    try {
      const { readScreenshot, findLinks } = await import('./links-ocr.js');
      for (const [i, f] of files.entries()) {
        let r = null; try { r = await readScreenshot(f); } catch { r = null; }
        shotState.done++;
        if (r) for (const l of findLinks(r.lines)) {
          if (shot.some((x) => x.url === l.url)) continue;
          shot.push({ url: l.url, truncated: l.truncated, keep: !st.links.some((x) => x.url === l.url), shot: i + 1, crop: cropOf(r.canvas, r.lines[l.line]?.box) });
        }
        if (alive) drawShots();
      }
    } catch (e) { tell(`Couldn't read the screenshots: ${e.message}`); }
    shotState = null; if (alive) drawShots();
  }
  function cropOf(c, b) {
    if (!b) return '';
    const pad = Math.round((b.y1 - b.y0) * 0.4); const x0 = Math.max(0, b.x0 - pad); const y0 = Math.max(0, b.y0 - pad); const w = Math.min(c.width, b.x1 + pad) - x0; const h = Math.min(c.height, b.y1 + pad) - y0;
    const k = Math.min(1, 480 / w); const o = document.createElement('canvas'); o.width = Math.max(1, Math.round(w * k)); o.height = Math.max(1, Math.round(h * k));
    o.getContext('2d').drawImage(c, x0, y0, w, h, 0, 0, o.width, o.height);
    return o.toDataURL('image/jpeg', 0.8);
  }
  function drawShots() {
    shotsEl.hidden = !shotState && !shot.length;
    if (shotsEl.hidden) { shotsEl.replaceChildren(); return; }
    const n = shot.filter((x) => x.keep).length;
    const head = shotState ? `Reading screenshot ${Math.min(shotState.done + 1, shotState.total)} of ${shotState.total}… (on this phone)` : shot.length ? `${shot.length} link${shot.length === 1 ? '' : 's'} found: check them, then add` : 'No links found in the screenshot. A link needs its whole address showing (site.com/…).';
    shotsEl.replaceChildren(
      el('div', { class: 'lk-shots-head' }, el('strong', { text: '🖼 Links in your screenshots' }), el('span', { class: 'small muted', text: head })),
      ...shot.map((x, i) => {
        const had = st.links.some((l) => l.url === x.url);
        const field = el('input', { class: 'lk-shot-url', value: x.url, 'aria-label': `Link ${i + 1} found`, spellcheck: 'false', autocomplete: 'off', onchange: () => { x.url = field.value.trim(); } });
        return el('div', { class: `lk-shot-row${x.keep ? '' : ' off'}` },
          el('label', { class: 'lk-shot-pick' }, el('input', { type: 'checkbox', checked: x.keep, 'aria-label': `Add link ${i + 1}`, onchange: (e) => { x.keep = e.target.checked; drawShots(); } })),
          el('div', { class: 'lk-shot-body' },
            x.crop ? el('img', { class: 'lk-shot-crop', src: x.crop, alt: `Where it was found in screenshot ${x.shot}` }) : null,
            field,
            had || x.truncated ? el('span', { class: 'small lk-shot-flag', text: [had ? 'Already saved' : '', x.truncated ? 'Looks cut off in the screenshot (…): finish it before adding' : ''].filter(Boolean).join(' · ') }) : null));
      }),
      el('div', { class: 'row' },
        el('button', { type: 'button', class: 'btn primary', text: n ? `＋ Add ${n} link${n === 1 ? '' : 's'}` : '＋ Add', disabled: !n || !!shotState, onclick: () => { const urls = shot.filter((x) => x.keep).map((x) => x.url); shot = []; drawShots(); add(urls.map((u) => (/^https?:\/\//i.test(u) ? u : `https://${u}`)).join('\n')); } }),
        el('button', { type: 'button', class: 'btn ghost', text: 'Cancel', onclick: () => { shot = []; shotState = null; drawShots(); } })));
  }

  // ---------- a link ----------
  function flash(id) { const n = listEl.querySelector(`[data-id="${id}"]`); if (n) { n.scrollIntoView({ block: 'nearest' }); n.classList.remove('lk-flash'); void n.offsetWidth; n.classList.add('lk-flash'); } }
  function cover(l) { return l.cover ? el('img', { class: 'lk-cover', src: l.cover, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer', onerror: (e) => { e.target.replaceWith(initial(l)); } }) : initial(l); }
  function initial(l) {
    const s = (l.site || siteOf(l.url) || '?').replace(/\..*$/, '');
    let hue = 0; for (const ch of s) hue = (hue * 31 + ch.charCodeAt(0)) % 360;
    return el('span', { class: 'lk-cover lk-initial', style: { background: `hsl(${hue} 55% 42%)` }, 'aria-hidden': 'true', text: (s[0] ?? '?').toUpperCase() });
  }
  const meta = (l) => [l.duration ? `▶ ${formatDuration(l.duration)}` : '', l.site, `👁 ${l.opens ?? 0}`].filter(Boolean).join(' · ');
  const starsOf = (l) => (l.stars ?? []).map((id) => st.stars.find((s) => s.id === id)).filter(Boolean);
  const badge = (s) => el('span', { class: 'lk-star', style: { background: s.color }, title: s.name, 'aria-label': `Star: ${s.name}`, text: `★${initialsOf(s.name)}` });

  function item(l) {
    const isOpen = open.has(l.id); const stars = starsOf(l);
    return el('div', { class: `lk-item${l.fav ? ' fav' : ''}${isOpen ? ' expanded' : ''}`, 'data-id': l.id, role: 'listitem' },
      el('div', { class: 'lk-row' },
        el('button', { type: 'button', class: 'lk-open', title: l.url, 'aria-label': `Open ${l.title} (${meta(l)})`, onclick: () => openLink(l) },
          cover(l),
          el('span', { class: 'lk-text' },
            el('span', { class: 'lk-title-row' }, stars.length ? el('span', { class: 'lk-stars' }, ...stars.map(badge)) : null, el('span', { class: 'lk-title', text: l.title })),
            el('span', { class: 'lk-meta', text: l.looking ? `Finding its title… · ${l.site}` : meta(l) }))),
        el('button', { type: 'button', class: `lk-fav${l.fav ? ' on' : ''}`, 'aria-pressed': String(!!l.fav), 'aria-label': l.fav ? `Unfavorite ${l.title}` : `Favorite ${l.title}`, text: l.fav ? '★' : '☆', onclick: () => { l.fav = !l.fav; save(l); drawList(); } }),
        el('button', { type: 'button', class: 'lk-more', 'aria-expanded': String(isOpen), 'aria-label': `${isOpen ? 'Hide' : 'Show'} details of ${l.title}`, text: isOpen ? '⌃' : '⌄', onclick: () => { if (isOpen) open.delete(l.id); else open.add(l.id); drawItem(l); } })),
      isOpen ? details(l) : null);
  }

  /** A small inline box to name something new (a folder, a star); `done(name)` when it's named. */
  function nameBox(label, done) {
    const i = el('input', { class: 'lk-newname', placeholder: label, 'aria-label': label, maxlength: '40' });
    const go = () => { const v = i.value.trim(); if (v) done(v); };
    i.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
    const box = el('span', { class: 'lk-newbox' }, i, el('button', { type: 'button', class: 'chip active', text: 'Add', onclick: go }));
    setTimeout(() => i.focus(), 0);
    return box;
  }

  function details(l) {
    const when = (t) => (t ? new Date(t).toLocaleString([], { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : 'never');
    let noteTimer = 0;
    const notes = el('textarea', { class: 'lk-notes', rows: '2', placeholder: 'Notes', 'aria-label': `Notes for ${l.title}`, oninput: () => { l.notes = notes.value; clearTimeout(noteTimer); noteTimer = setTimeout(() => save(l), 500); } });
    notes.value = l.notes ?? '';
    const titled = (n) => { if (n) tell(`Starred from its title: ${starsOf(l).map((x) => x.name).join(', ')}.`); drawList(); };
    const title = el('input', { class: 'lk-title-edit', value: l.title, 'aria-label': `Title of link #${l.n}`, onchange: () => titled(setTitle(l, title.value.trim())) });
    // (📋 the title from the clipboard, as a link is pasted.)
    const pasteTitle = el('button', { type: 'button', class: 'btn lk-paste-title', 'aria-label': `Paste a title for link #${l.n}`, title: 'Paste the title', text: '📋', onclick: async () => {
      let t = ''; try { t = (await navigator.clipboard.readText()).replace(/\s+/g, ' ').trim().slice(0, 200); } catch { title.focus(); title.select(); tell('Paste it into the title box (long-press, Paste).'); return; }
      if (!t) { tell('The clipboard is empty.'); return; }
      if (/^\S+$/.test(t) && linksIn(t).length) { tell('That\'s a link, not a title.'); return; }
      title.value = t; const n = setTitle(l, t); drawList();
      tell(n ? `Title pasted, and starred: ${starsOf(l).map((x) => x.name).join(', ')}.` : 'Title pasted.');
    } });
    // Folders: a checkbox each (in it or not), and + Add folder.
    const folderRow = el('div', { class: 'lk-folders', role: 'group', 'aria-label': `Folders for ${l.title}` },
      el('span', { class: 'small muted', text: '📁 Folders' }),
      ...st.folders.map((f) => { const on = (l.folders ?? []).includes(f.id); return el('label', { class: `lk-check${on ? ' on' : ''}` }, el('input', { type: 'checkbox', checked: on, onchange: (e) => { l.folders = e.target.checked ? [...(l.folders ?? []), f.id] : (l.folders ?? []).filter((x) => x !== f.id); save(l); drawItem(l); drawFilters(); } }), el('span', { text: f.name })); }));
    const addFolder = el('button', { type: 'button', class: 'chip', text: '＋ Add folder', onclick: () => addFolder.replaceWith(nameBox('Folder name', (name) => { const f = newTag(name, st.folders, { edited: Date.now() }); st.folders.push(f); l.folders = [...(l.folders ?? []), f.id]; save(l, f); drawItem(l); drawFilters(); })) });
    folderRow.append(addFolder);
    // Stars: a dropdown of them (checkboxes), and + New star.
    const mine = starsOf(l);
    const dd = el('details', { class: 'lk-dd' },
      el('summary', { class: 'chip', 'aria-label': `Stars for ${l.title}` }, mine.length ? el('span', { class: 'lk-stars' }, ...mine.map(badge)) : el('span', { text: '★ Add stars' }), el('span', { 'aria-hidden': 'true', text: ' ▾' })),
      el('div', { class: 'lk-dd-menu', role: 'group', 'aria-label': 'Stars' },
        ...st.stars.map((s) => { const on = (l.stars ?? []).includes(s.id); return el('label', { class: 'lk-dd-item' }, el('input', { type: 'checkbox', checked: on, onchange: (e) => { const on2 = e.target.checked; l.stars = on2 ? [...(l.stars ?? []), s.id] : (l.stars ?? []).filter((x) => x !== s.id); l.unstarred = on2 ? (l.unstarred ?? []).filter((x) => x !== s.id) : [...new Set([...(l.unstarred ?? []), s.id])]; save(l); keepOpen(l); } }), badge(s), el('span', { text: s.name })); }),
        st.stars.length ? null : el('p', { class: 'small muted', text: 'No stars yet: name one below.' })));
    const menu = dd.querySelector('.lk-dd-menu');
    const newStar = el('button', { type: 'button', class: 'chip', text: '＋ New star', onclick: () => newStar.replaceWith(nameBox('Star name (e.g. Watch later)', (name) => { const s = newTag(name, st.stars, { color: STAR_COLORS[st.stars.length % STAR_COLORS.length], edited: Date.now() }); st.stars.push(s); l.stars = [...(l.stars ?? []), s.id]; const n = starTitled(s); save(l, s); if (n) tell(`★ ${s.name} also put on ${n} other link${n === 1 ? '' : 's'} with it in the title.`); drawList(); keepOpen(l); drawFilters(); })) });
    menu.append(newStar);
    return el('div', { class: 'lk-details' },
      notes,
      folderRow,
      el('div', { class: 'lk-starrow' }, el('span', { class: 'small muted', text: '★ Stars' }), dd),
      el('div', { class: 'lk-field lk-title-field small' }, el('span', { class: 'muted', text: 'Title' }), title, pasteTitle),
      el('div', { class: 'lk-url small' }, el('span', { class: 'muted', text: `#${l.n} · ` }), el('span', { class: 'lk-addr', text: l.url })),
      el('div', { class: 'lk-facts small muted' }, el('span', { text: `👁 Opened ${l.opens ?? 0} time${l.opens === 1 ? '' : 's'}` }), el('span', { text: `Last: ${when(l.lastOpened)}` }), el('span', { text: `Added: ${when(l.added)}` })),
      el('div', { class: 'lk-openin' }, el('span', { class: 'small muted', text: 'Open in' }),
        el('div', { class: 'chips' }, ...BROWSERS.map((b) => el('button', { type: 'button', class: `chip${b.id === prefs.how ? ' active' : ''}`, 'aria-label': `Open in ${b.name}${prefs.private ? ' (private)' : ''}`, text: `${ICON[b.id]} ${b.name}`, onclick: () => openLink(l, b.id) }))),
        el('span', { class: 'small muted', text: prefs.private ? '🔒 Private' : 'Not private' })),
      el('div', { class: 'chips' },
        el('button', { type: 'button', class: 'chip', text: '📋 Copy link', onclick: async () => { try { await navigator.clipboard.writeText(l.url); tell('Link copied.'); } catch { tell('Couldn\'t copy: select the address above.'); } } }),
        el('button', { type: 'button', class: 'chip', text: '↻ Find details', onclick: () => lookUp(l, true) }),
        l.opens ? el('button', { type: 'button', class: 'chip', text: '0 Reset views', onclick: () => { l.opens = 0; save(l); drawItem(l); } }) : null,
        el('button', { type: 'button', class: 'chip lk-del', text: '🗑 Delete', onclick: () => { if (!window.confirm(`Delete ${l.title}?`)) return; st.links = st.links.filter((x) => x !== l); st.gone[l.id] = Date.now(); open.delete(l.id); save(); tell(`Deleted ${l.title}.`); drawList(); } })));
  }
  /** Redrawn with its stars dropdown still open. */
  function keepOpen(l) { drawItem(l); listEl.querySelector(`[data-id="${l.id}"] .lk-dd`)?.setAttribute('open', ''); }
  function drawItem(l) { const n = listEl.querySelector(`[data-id="${l.id}"]`); if (n) n.replaceWith(item(l)); }

  // ---------- the list ----------
  function drawFilters() {
    const count = (f) => st.links.filter(f).length;
    const chip = (label, on, set, extra = {}) => el('button', { type: 'button', class: `chip${on ? ' active' : ''}`, 'aria-pressed': String(on), ...extra, onclick: () => { set(); drawFilters(); drawList(); } }, ...(Array.isArray(label) ? label : [label]));
    filters.replaceChildren(...[
      chip(`All ${st.links.length}`, !filter.folder && !filter.star && !filter.favs, () => { filter = { folder: '', star: '', favs: false }; }),
      chip(`★ Favorites ${count((l) => l.fav)}`, filter.favs, () => { filter.favs = !filter.favs; }),
      ...st.folders.map((f) => chip(`📁 ${f.name} ${count((l) => (l.folders ?? []).includes(f.id))}`, filter.folder === f.id, () => { filter.folder = filter.folder === f.id ? '' : f.id; })),
      st.folders.length ? chip(`📁 No folder ${count((l) => !(l.folders ?? []).length)}`, filter.folder === '-', () => { filter.folder = filter.folder === '-' ? '' : '-'; }) : null,
      ...st.stars.map((s) => chip([badge(s), ` ${s.name} ${count((l) => (l.stars ?? []).includes(s.id))}`], filter.star === s.id, () => { filter.star = filter.star === s.id ? '' : s.id; }))].filter(Boolean));
  }
  function drawList() {
    if (!alive) return;
    bar.replaceChildren(search, el('div', { class: 'segmented lk-sorts', role: 'tablist', 'aria-label': 'Order' }, ...SORTS.map(([id, label]) => el('button', { type: 'button', role: 'tab', class: `seg${prefs.sort === id ? ' active' : ''}`, 'aria-selected': String(prefs.sort === id), text: label, onclick: () => { prefs.sort = id; savePrefs(); drawList(); } }))));
    const shown = ordered(st.links, { sort: prefs.sort, q, onlyFavs: filter.favs, folder: filter.folder, star: filter.star });
    listEl.replaceChildren(...shown.map(item));
    if (!shown.length) listEl.append(el('p', { class: 'lk-empty muted', text: st.links.length ? 'None here.' : 'No links yet. Paste one above: its title, length and a picture of it are found when its site shares them.' }));
    drawStatus();
  }

  // ---------- settings ----------
  /** What Private mode does in the chosen browser. */
  function privateNote() {
    const b = browserOf(prefs.how);
    if (b.private === 'always') return el('p', { class: 'small lk-priv-note', text: '🕶 Firefox Focus is always private: it keeps no history, whether Private mode is on or not.' });
    if (!prefs.private) return el('p', { class: 'small muted lk-priv-note', text: `Off: links open in a normal ${b.name} tab.` });
    if (b.private === 'link') return el('p', { class: 'small lk-priv-note', text: `🔒 On: each link opens in a private ${b.name} tab, nothing kept in its history.` });
    return el('p', { class: 'small lk-priv-note warn', text: `🔒 On, with one step in ${b.name}: other apps can't ask it for a private tab, so: ${b.how}` });
  }

  function drawSettings() {
    const rowEdit = (items, kind) => items.map((t) => {
      const name = el('input', { class: 'lk-newname', value: t.name, 'aria-label': `${kind} name`, maxlength: '40', onchange: () => { t.name = name.value.trim() || t.name; save(t); drawFilters(); } });
      return el('div', { class: 'lk-set-row' },
        kind === 'Star' ? el('button', { type: 'button', class: 'lk-star lk-color', style: { background: t.color }, 'aria-label': `Change the color of ${t.name}`, text: `★${initialsOf(t.name)}`, onclick: () => { t.color = STAR_COLORS[(STAR_COLORS.indexOf(t.color) + 1) % STAR_COLORS.length]; save(t); drawSettings(); drawFilters(); } }) : el('span', { 'aria-hidden': 'true', text: '📁' }),
        name,
        el('span', { class: 'small muted', text: String(st.links.filter((l) => (kind === 'Star' ? l.stars : l.folders)?.includes(t.id)).length) }),
        el('button', { type: 'button', class: 'icon-btn', 'aria-label': `Delete ${kind.toLowerCase()} ${t.name}`, text: '🗑', onclick: () => {
          if (!window.confirm(`Delete the ${kind.toLowerCase()} "${t.name}"? Its links stay.`)) return;
          const key = kind === 'Star' ? 'stars' : 'folders'; st[key] = st[key].filter((x) => x !== t); st.gone[t.id] = Date.now();
          for (const l of st.links) if (l[key]?.includes(t.id)) { l[key] = l[key].filter((x) => x !== t.id); l.edited = Date.now(); }
          if (filter.folder === t.id) filter.folder = ''; if (filter.star === t.id) filter.star = '';
          save(); drawSettings(); drawFilters();
        } }));
    });
    const addF = el('button', { type: 'button', class: 'chip', text: '＋ Add folder', onclick: () => addF.replaceWith(nameBox('Folder name', (name) => { const f = newTag(name, st.folders, { edited: Date.now() }); st.folders.push(f); save(f); drawSettings(); drawFilters(); })) });
    const addS = el('button', { type: 'button', class: 'chip', text: '＋ New star', onclick: () => addS.replaceWith(nameBox('Star name', (name) => { const s = newTag(name, st.stars, { color: STAR_COLORS[st.stars.length % STAR_COLORS.length], edited: Date.now() }); st.stars.push(s); const n = starTitled(s); save(s); tell(n ? `★ ${s.name} put on ${n} link${n === 1 ? '' : 's'} with it in the title.` : ''); drawSettings(); drawFilters(); })) });
    const syncLine = { off: 'Saved Files isn\'t connected: your links are kept (encrypted) on this phone only. Connect it in Settings → Saved Files to have them on your other devices.', offline: 'Offline: changes sync when you\'re back online.', syncing: 'Syncing…', synced: `Synced ${ago(sync.at)}.`, error: `Not synced: ${sync.err}`, 'other-key': 'Your other device\'s links are waiting: unlock them below the list.', idle: '' }[sync.state] ?? '';
    settingsEl.replaceChildren(
      el('div', { class: 'lk-set-top' }, el('button', { type: 'button', class: 'btn ghost small-btn', text: '‹ Links', onclick: () => { view = 'list'; draw(); } }), el('h3', { text: '⚙ Links settings' })),
      el('section', { class: 'lk-set' }, el('h4', { text: '🌐 Open links in' }),
        el('div', { class: 'lk-how', role: 'radiogroup', 'aria-label': 'Open links in' }, ...BROWSERS.map((b) => el('label', { class: 'check' },
          el('input', { type: 'radio', name: 'lk-how', checked: prefs.how === b.id, onchange: () => { prefs.how = b.id; savePrefs(); drawSettings(); } }), el('span', { text: `${ICON[b.id]} ${b.name}` })))),
        el('label', { class: 'lk-private' },
          el('input', { type: 'checkbox', role: 'switch', checked: prefs.private, 'aria-label': 'Private mode', onchange: (e) => { prefs.private = e.target.checked; savePrefs(); drawSettings(); } }),
          el('span', {}, el('strong', { text: '🔒 Private mode' }), el('span', { class: 'small muted', text: ' for whichever browser is chosen above' }))),
        privateNote(),
        el('p', { class: 'small muted', text: 'The browser must be installed. Each link\'s ⌄ details can also open it once in any browser.' })),
      el('section', { class: 'lk-set' }, el('h4', { text: '📁 Folders' }), ...rowEdit(st.folders, 'Folder'), st.folders.length ? null : el('p', { class: 'small muted', text: 'None yet. A link can be in several.' }), addF),
      el('section', { class: 'lk-set' }, el('h4', { text: '★ Stars' }), ...rowEdit(st.stars, 'Star'), st.stars.length ? null : el('p', { class: 'small muted', text: 'Stars are named tags (Watch later, Funny…): each shows on a link as a colored badge with its initials. Tap a badge here to change its color.' }), addS),
      el('section', { class: 'lk-set' }, el('h4', { text: '🔒 Encryption & sync' }),
        el('p', { class: 'small', text: 'Your links, notes, covers, folders and stars are encrypted (AES-256) with the Vault\'s key, on this phone and in Saved Files (your Drive: Vault/links.ccl). The key is locked with your Vault password: any device of yours opens them with that password (or Face ID set to keep it). Changes sync by themselves and are merged link by link. Drive only ever holds encrypted data. Add a link and its site is asked for its title and picture, as opening it would.' }),
        el('p', { class: 'small muted', text: syncLine }),
        el('button', { type: 'button', class: 'btn', text: '☁ Sync now', onclick: () => syncNow().then(drawSettings) })),
    );
  }

  // ---------- locked ----------
  /** The Vault was opened without its key (Face ID that doesn't keep it): its password, once. */
  function drawLocked(why = '') {
    const pw = el('input', { type: 'password', class: 'lk-input', autocomplete: 'current-password', 'aria-label': 'Vault password', placeholder: 'Vault password' });
    const msg = el('p', { class: 'small bad-text', 'aria-live': 'polite', text: why });
    lockedEl.replaceChildren(el('form', { class: 'lk-unlock', onsubmit: async (e) => {
      e.preventDefault(); msg.textContent = '';
      const lock = await import('../../lib/hidden-lock.js');
      const wait = lock.waitLeft(); if (wait) { msg.textContent = `Too many tries: wait ${wait} s.`; return; }
      if (await lock.tryPassword(pw.value)) { await start(); } else { msg.textContent = 'That isn\'t the Vault password.'; pw.value = ''; }
    } }, el('h3', { text: '🔒 Your links are encrypted' }), el('p', { class: 'small muted', text: 'The Vault was opened with Face ID, which doesn\'t keep the key on this phone. Enter the Vault password once to open them (Vault → Face ID can then keep it).' }), pw, msg, el('button', { type: 'submit', class: 'btn primary', text: 'Open links' })));
  }

  /** Another device's links (made with its key): its Vault password, once, and this phone takes that key. */
  function otherKeyPanel() {
    if (sync.state !== 'other-key' || !sync.remote) return null;
    const theirs = el('input', { type: 'password', class: 'lk-input', autocomplete: 'off', 'aria-label': 'The Vault password on your other device', placeholder: 'Vault password on your other device' });
    const ours = el('input', { type: 'password', class: 'lk-input', autocomplete: 'current-password', 'aria-label': 'This phone\'s Vault password', placeholder: 'This phone\'s Vault password', hidden: true });
    const msg = el('p', { class: 'small bad-text', 'aria-live': 'polite' });
    return el('form', { class: 'lk-unlock lk-other', onsubmit: async (e) => {
      e.preventDefault(); msg.textContent = '';
      try {
        st = await store.adoptRemote(sync.remote, st, theirs.value, ours.hidden ? theirs.value : ours.value);
        sync = { ...sync, state: 'idle', remote: null }; tell('Your links from your other device are here, merged with this phone\'s.'); draw(); syncNow();
      } catch (err) { if (err.needOurs) ours.hidden = false; msg.textContent = err.message; }
    } }, el('strong', { text: '☁ Links from your other device' }), el('p', { class: 'small muted', text: 'Saved Files has links saved from another device, locked with its key. Enter the Vault password you use there (once): this phone will use the same key from then on.' }), theirs, ours, msg, el('button', { type: 'submit', class: 'btn primary', text: 'Unlock and merge' }));
  }

  // ---------- drawing ----------
  function draw() {
    if (!alive) return;
    if (phase === 'locked') { root.replaceChildren(lockedEl); return; }
    if (phase === 'loading') { root.replaceChildren(el('p', { class: 'muted', text: 'Opening your links…' })); return; }
    if (view === 'settings') { drawSettings(); root.replaceChildren(addBar, settingsEl); return; }
    root.replaceChildren(addBar, shotsEl, filters, bar, status, ...[otherKeyPanel()].filter(Boolean), listEl);
    drawFilters(); drawList();
  }

  async function start() {
    if (!store.unlocked()) { phase = 'locked'; drawLocked(); draw(); return; }
    try { st = await store.loadLocal(); } catch { phase = 'locked'; drawLocked('Your links are locked with another key: enter the Vault password.'); draw(); return; }
    for (const l of st.links) delete l.looking;
    phase = 'ready'; draw(); syncNow();
  }
  start();
  const onOnline = () => syncNow();
  window.addEventListener('online', onOnline);
  // (Every minute while it's open: what your other devices changed.)
  const poll = setInterval(() => { if (document.visibilityState === 'visible') syncNow(); }, 60000);
  return () => { alive = false; clearInterval(poll); clearTimeout(syncTimer); window.removeEventListener('online', onOnline); import('./links-ocr.js').then((m) => m.stopReading()).catch(() => {}); };
}
