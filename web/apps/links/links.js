// 🔗 Links (in the Vault): links kept to open again. Each is a compact button with a small cover, its title and, in
// small print under it, its length, its site and how many times it's been opened (a title, length and cover found by
// asking the site: links-meta.js; else "Link #n" on its site). A tap opens it, in a private tab by default (Firefox's
// private browsing, or Firefox Focus; or a tab of this browser, as chosen), and counts it. ★ marks a favorite (kept at
// the top); the list is in order of views (or of when added, last opened, A–Z) and can be searched. ⌄ shows its
// details, hidden otherwise: notes, the address, when it was added and last opened, and what can be done with it.
// Kept on this phone only.

import { css, el } from '../../lib/dom.js';
import { idb } from '../../lib/idb.js';
import { linksIn, newLink, ordered, formatDuration, openAddress, siteOf } from './links-core.js';

css(new URL('./links.css', import.meta.url));

const KEY = 'links.list';
const PREFS = 'cc.links.prefs';
const HOW = [['firefox', '🕶 Firefox, private tab'], ['focus', '🕶 Firefox Focus'], ['tab', '🌐 This browser (not private)']];
const SORTS = [['views', '👁 Views'], ['last', '⏱ Opened'], ['recent', '🕒 Added'], ['az', 'A–Z']];

const loadPrefs = () => { try { return { how: 'firefox', sort: 'views', ...JSON.parse(localStorage.getItem(PREFS) ?? '{}') }; } catch { return { how: 'firefox', sort: 'views' }; } };

export function mount(host) {
  /** @type {import('./links-core.js').Link[]} */ let list = [];
  const prefs = loadPrefs();
  let q = ''; let onlyFavs = false; const open = new Set(); let note = ''; let alive = true; let loaded = false;
  const savePrefs = () => { try { localStorage.setItem(PREFS, JSON.stringify({ how: prefs.how, sort: prefs.sort })); } catch { /* private window */ } };
  const save = () => idb.set(KEY, list);

  const root = el('div', { class: 'lk' }); host.append(root);
  const input = el('input', { type: 'url', class: 'lk-input', placeholder: 'Paste a link (or several)', 'aria-label': 'Link to save', autocomplete: 'off', inputmode: 'url', enterkeyhint: 'done' });
  const addForm = el('form', { class: 'lk-add', novalidate: true, onsubmit: (e) => { e.preventDefault(); add(input.value); } },
    input,
    el('button', { type: 'button', class: 'btn', 'aria-label': 'Paste', title: 'Paste', text: '📋', onclick: async () => { try { const t = await navigator.clipboard.readText(); if (t) add(t); } catch { input.focus(); tell('Paste it into the box (long-press, Paste).'); } } }),
    el('button', { type: 'submit', class: 'btn primary', text: '＋ Add' }));
  const search = el('input', { type: 'search', class: 'lk-search', placeholder: 'Search', 'aria-label': 'Search links', oninput: () => { q = search.value; draw(); } });
  const bar = el('div', { class: 'lk-bar' });
  const status = el('p', { class: 'lk-status small muted', 'aria-live': 'polite' });
  const listEl = el('div', { class: 'lk-list' });
  const settings = el('details', { class: 'lk-settings' });
  root.append(addForm, bar, status, listEl, settings);

  function tell(t) { note = t; status.textContent = t || summary(); }
  const summary = () => (loaded ? `${list.length} link${list.length === 1 ? '' : 's'}${list.some((l) => l.fav) ? ` · ${list.filter((l) => l.fav).length} ★` : ''}` : 'Loading…');

  // ---------- adding ----------

  async function add(text) {
    const urls = linksIn(text);
    if (!urls.length) { tell('That isn\'t a web address.'); return; }
    input.value = ''; const fresh = [];
    for (const url of urls) {
      const had = list.find((l) => l.url === url);
      if (had) { tell(`Already saved: ${had.title}.`); flash(had.id); continue; }
      const l = newLink(url, list); list.unshift(l); fresh.push(l);
    }
    if (!fresh.length) return;
    save(); tell(fresh.length === 1 ? `Saved as ${fresh[0].title}. Finding its title…` : `${fresh.length} links saved. Finding their titles…`); draw();
    for (const l of fresh) lookUp(l);
  }

  /** Its title, length and cover, asked of its site (in the background); what's found replaces the placeholders. */
  async function lookUp(l, again = false) {
    l.looking = true; drawItem(l);
    try {
      const { linkDetails } = await import('./links-meta.js');
      const d = await linkDetails(l.url);
      if (d.title && (!l.titled || again)) { l.title = d.title; l.titled = true; }
      if (d.duration) l.duration = d.duration;
      if (d.cover) l.cover = d.cover;
      if (again) tell(d.title || d.cover || d.duration ? `Updated ${l.title}.` : `Nothing more could be found about ${l.title}: its site doesn't share it.`);
      else if (note.includes('Finding')) tell('');
    } catch { /* offline: it stays as it is */ }
    l.looking = false; delete l.looking; save(); if (alive) draw();
  }

  // ---------- opening ----------

  function openLink(l, how = prefs.how) {
    l.opens = (l.opens ?? 0) + 1; l.lastOpened = Date.now(); save();
    const to = openAddress(l.url, how);
    if (how === 'tab') window.open(to, '_blank', 'noopener,noreferrer');
    else {
      location.href = to;
      // (Still here a moment later: the app to open it in isn't on this phone.)
      const at = Date.now();
      setTimeout(() => { if (alive && document.visibilityState === 'visible' && Date.now() - at < 4000) tell(`It didn't open? ${how === 'focus' ? 'Firefox Focus' : 'Firefox'} may not be on this phone: install it, or choose how links open below (⚙).`); }, 1800);
    }
    draw();
  }

  // ---------- the list ----------

  function flash(id) { const n = listEl.querySelector(`[data-id="${id}"]`); if (n) { n.scrollIntoView({ block: 'nearest' }); n.classList.remove('lk-flash'); void n.offsetWidth; n.classList.add('lk-flash'); } }

  function cover(l) {
    if (l.cover) return el('img', { class: 'lk-cover', src: l.cover, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer', onerror: (e) => { e.target.replaceWith(initial(l)); } });
    return initial(l);
  }
  function initial(l) {
    const s = (l.site || siteOf(l.url) || '?').replace(/\..*$/, '');
    let hue = 0; for (const ch of s) hue = (hue * 31 + ch.charCodeAt(0)) % 360;
    return el('span', { class: 'lk-cover lk-initial', style: { background: `hsl(${hue} 55% 42%)` }, 'aria-hidden': 'true', text: (s[0] ?? '?').toUpperCase() });
  }
  function meta(l) {
    return [l.duration ? `▶ ${formatDuration(l.duration)}` : '', l.site, `👁 ${l.opens ?? 0}`].filter(Boolean).join(' · ');
  }

  function item(l) {
    const isOpen = open.has(l.id);
    const row = el('div', { class: `lk-item${l.fav ? ' fav' : ''}${isOpen ? ' expanded' : ''}`, 'data-id': l.id, role: 'listitem' },
      el('div', { class: 'lk-row' },
        el('button', { type: 'button', class: 'lk-open', title: l.url, 'aria-label': `Open ${l.title} (${meta(l)})`, onclick: () => openLink(l) },
          cover(l),
          el('span', { class: 'lk-text' }, el('span', { class: 'lk-title', text: l.title }), el('span', { class: 'lk-meta', text: l.looking ? `Finding its title… · ${l.site}` : meta(l) }))),
        el('button', { type: 'button', class: `lk-fav${l.fav ? ' on' : ''}`, 'aria-pressed': String(!!l.fav), 'aria-label': l.fav ? `Unfavorite ${l.title}` : `Favorite ${l.title}`, text: l.fav ? '★' : '☆', onclick: () => { l.fav = !l.fav; save(); draw(); } }),
        el('button', { type: 'button', class: 'lk-more', 'aria-expanded': String(isOpen), 'aria-label': `${isOpen ? 'Hide' : 'Show'} details of ${l.title}`, text: isOpen ? '⌃' : '⌄', onclick: () => { if (isOpen) open.delete(l.id); else open.add(l.id); drawItem(l); } })),
      isOpen ? details(l) : null);
    return row;
  }

  function details(l) {
    const when = (t) => (t ? new Date(t).toLocaleString([], { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : 'never');
    let noteTimer = 0;
    const notes = el('textarea', { class: 'lk-notes', rows: '2', placeholder: 'Notes', 'aria-label': `Notes for ${l.title}`, oninput: () => { l.notes = notes.value; clearTimeout(noteTimer); noteTimer = setTimeout(save, 400); } });
    notes.value = l.notes ?? '';
    const title = el('input', { class: 'lk-title-edit', value: l.title, 'aria-label': `Title of link #${l.n}`, onchange: () => { l.title = title.value.trim() || `Link #${l.n}`; l.titled = true; save(); draw(); } });
    return el('div', { class: 'lk-details' },
      notes,
      el('label', { class: 'lk-field small' }, el('span', { class: 'muted', text: 'Title' }), title),
      el('div', { class: 'lk-url small' }, el('span', { class: 'muted', text: `#${l.n} · ` }), el('span', { class: 'lk-addr', text: l.url })),
      el('div', { class: 'lk-facts small muted' },
        el('span', { text: `👁 Opened ${l.opens ?? 0} time${l.opens === 1 ? '' : 's'}` }), el('span', { text: `Last: ${when(l.lastOpened)}` }), el('span', { text: `Added: ${when(l.added)}` })),
      el('div', { class: 'chips' },
        el('button', { type: 'button', class: 'chip', text: '🌐 Open (not private)', onclick: () => openLink(l, 'tab') }),
        el('button', { type: 'button', class: 'chip', text: '📋 Copy link', onclick: async () => { try { await navigator.clipboard.writeText(l.url); tell('Link copied.'); } catch { tell('Couldn\'t copy: select the address above.'); } } }),
        el('button', { type: 'button', class: 'chip', text: '↻ Find details', onclick: () => lookUp(l, true) }),
        l.opens ? el('button', { type: 'button', class: 'chip', text: '0 Reset views', onclick: () => { l.opens = 0; save(); draw(); } }) : null,
        el('button', { type: 'button', class: 'chip lk-del', text: '🗑 Delete', onclick: () => { if (!window.confirm(`Delete ${l.title}?`)) return; list = list.filter((x) => x !== l); open.delete(l.id); save(); tell(`Deleted ${l.title}.`); draw(); } })));
  }

  function drawItem(l) { const n = listEl.querySelector(`[data-id="${l.id}"]`); if (n) n.replaceWith(item(l)); }

  function draw() {
    if (!alive) return;
    bar.replaceChildren(
      search,
      el('div', { class: 'segmented lk-sorts', role: 'tablist', 'aria-label': 'Order' }, ...SORTS.map(([id, label]) => el('button', { type: 'button', role: 'tab', class: `seg${prefs.sort === id ? ' active' : ''}`, 'aria-selected': String(prefs.sort === id), text: label, onclick: () => { prefs.sort = id; savePrefs(); draw(); } }))),
      el('button', { type: 'button', class: `chip lk-only${onlyFavs ? ' active' : ''}`, 'aria-pressed': String(onlyFavs), text: '★ Only', onclick: () => { onlyFavs = !onlyFavs; draw(); } }));
    const shown = ordered(list, { sort: prefs.sort, q, onlyFavs });
    listEl.setAttribute('role', 'list');
    listEl.replaceChildren(...shown.map(item));
    if (!shown.length) listEl.append(el('p', { class: 'lk-empty muted', text: !loaded ? '' : list.length ? 'None match.' : 'No links yet. Paste one above: its title, length and a picture of it are found when its site shares them.' }));
    status.textContent = note || summary();
    settings.replaceChildren(el('summary', { text: `⚙ Opening links: ${HOW.find(([id]) => id === prefs.how)[1]}` }),
      el('div', { class: 'lk-how', role: 'radiogroup', 'aria-label': 'Open links in' }, ...HOW.map(([id, label]) => el('label', { class: 'check' },
        el('input', { type: 'radio', name: 'lk-how', checked: prefs.how === id, onchange: () => { prefs.how = id; savePrefs(); tell(''); draw(); } }), el('span', { text: label })))),
      el('p', { class: 'small muted', text: 'Private by default: a link opens in Firefox\'s private browsing (or Firefox Focus, which is always private), so nothing of it is kept in the browser\'s history. Safari has no way for an app to open a private tab: with "This browser", it opens in a normal tab. ⌄ on a link has 🌐 Open (not private) for once.' }));
  }

  // ---------- start ----------

  draw();
  idb.get(KEY).then((v) => { if (!alive) return; list = Array.isArray(v) ? v : []; loaded = true; draw(); for (const l of list) if (l.looking) { delete l.looking; } });
  return () => { alive = false; };
}
