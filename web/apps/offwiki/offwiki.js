// 📚 Wiki (home screen): the Offline Library's home in Command Center. Not the Minecraft wiki.
//   🌐 Read: Wikipedia live when there's internet (search as you type, full-text results, a clean reader, text size,
//      ★ keep an article on this phone to read offline, recent reads). Offline: your kept articles, and your drive.
//   💾 My drive: open the drive's library from this phone over Wi-Fi (the computer running SHARE), its address kept.
//   🧰 Set up: the steps to build the drive (an SSD, the libraries to put on it with their real sizes and what fits, the
//      Drive Kit to download, PREPARE while online, START offline, first-run steps, UPDATE and VERIFY), ticked off.
//   🩺 Small guides: the medical and repair libraries small enough to keep, their sizes, and what can live where.
// The libraries themselves (up to ~120 GB) go on the drive, downloaded from Kiwix by the kit: never stored here.

import { css, el } from '../../lib/dom.js';
import { idb } from '../../lib/idb.js';
import { LIBRARIES, GROUPS, CATALOG_DATE } from './offwiki-data.js';

css(new URL('./offwiki.css', import.meta.url));

const PREFS = 'cc.offwiki';
const KEPT = 'offwiki.kept';   // idb: [{ key, title, html, at }]
const DRIVES = [['256', 256], ['512', 512], ['1 TB', 1000], ['2 TB', 2000]];
const GB = (b) => (b >= 1e9 ? `${(b / 1e9).toFixed(b >= 1e11 ? 0 : 1)} GB` : `${Math.max(1, Math.round(b / 1e6))} MB`);
/** What a drive of `gb` (as sold) really holds once formatted (exFAT): about 93% (GB vs GiB, and the file system). */
export const usable = (gb) => Math.floor(gb * 1e9 * 0.93);
/** Hours to download `bytes` at `mbps` megabits a second. */
export const hours = (bytes, mbps) => (bytes * 8) / (mbps * 1e6) / 3600;

function loadPrefs() {
  const d = { tab: 'read', pick: LIBRARIES.filter((l) => l.pick).map((l) => l.file), drive: 512, mbps: 100, steps: [], drives: [], recent: [], size: 1 };
  try { return { ...d, ...JSON.parse(localStorage.getItem(PREFS) ?? '{}') }; } catch { return d; }
}

export function mount(host) {
  const st = loadPrefs();
  const save = () => { try { localStorage.setItem(PREFS, JSON.stringify(st)); } catch { /* private mode */ } };
  const root = el('div', { class: 'ow' }); host.append(root);
  let alive = true; let kept = [];
  idb.get(KEPT).then((k) => { kept = k ?? []; if (st.tab === 'read') draw(); }).catch(() => {});

  // ---------- 🌐 Read ----------
  let view = null; let results = null; let busy = ''; let err = ''; let ctl = null; let reader = null;
  async function openArticle(key, { push = true } = {}) {
    ctl?.abort(); ctl = new AbortController(); err = ''; busy = 'Opening…'; draw();
    const keptOne = kept.find((k) => k.key === key);
    try {
      if (navigator.onLine === false && keptOne) view = { ...keptOne, offline: true };
      else { reader ??= await import('./offwiki-read.js'); view = await reader.article(key, { signal: ctl.signal }); }
      st.recent = [{ key: view.key, title: view.title }, ...st.recent.filter((r) => r.key !== view.key)].slice(0, 20); save();
      if (push) history.pushState({ owArticle: view.key }, '', location.hash);
    } catch (e) {
      if (e.name === 'AbortError') return;
      if (keptOne) view = { ...keptOne, offline: true }; else err = navigator.onLine === false ? 'You\'re offline. Read a kept article, or open your drive (💾).' : `Couldn't open it: ${e.message}`;
    }
    busy = ''; draw(); root.querySelector('.ow-article')?.scrollIntoView({ block: 'start' });
  }
  const onPop = (e) => { if (view && !e.state?.owArticle) { view = null; draw(); } else if (e.state?.owArticle && e.state.owArticle !== view?.key) openArticle(e.state.owArticle, { push: false }); };
  window.addEventListener('popstate', onPop);

  function readTab() {
    const online = navigator.onLine !== false;
    if (view) {
      const isKept = kept.some((k) => k.key === view.key);
      const art = el('article', { class: `ow-article ow-size-${st.size}`, lang: 'en' });
      art.innerHTML = view.html; // (rebuilt from an allowlist by offwiki-read.js clean(): no scripts, styles or handlers)
      art.addEventListener('click', (e) => { const a = e.target.closest?.('a[href^="#wiki:"]'); if (a) { e.preventDefault(); openArticle(decodeURIComponent(a.getAttribute('href').slice(6))); } });
      return [
        el('div', { class: 'ow-readbar' },
          el('button', { type: 'button', class: 'btn ghost small-btn', text: '‹ Back', onclick: () => history.back() }),
          el('div', { class: 'segmented', role: 'group', 'aria-label': 'Text size' }, ...[[0, 'A−'], [1, 'A'], [2, 'A+']].map(([n, t]) => el('button', { type: 'button', class: `seg${st.size === n ? ' active' : ''}`, 'aria-pressed': String(st.size === n), text: t, onclick: () => { st.size = n; save(); draw(); } }))),
          el('button', { type: 'button', class: `btn small-btn${isKept ? ' active' : ''}`, 'aria-pressed': String(isKept), text: isKept ? '★ Kept' : '☆ Keep offline', onclick: async () => {
            kept = isKept ? kept.filter((k) => k.key !== view.key) : [{ key: view.key, title: view.title, html: view.html, at: Date.now() }, ...kept];
            await idb.set(KEPT, kept); draw();
          } })),
        view.offline ? el('p', { class: 'small ow-note', text: `📴 Kept on this phone ${new Date(view.at).toLocaleDateString()} (offline: text only).` }) : null,
        el('h2', { class: 'ow-title', text: view.title }), art,
        el('p', { class: 'small muted', text: 'From Wikipedia, under CC BY-SA 4.0.' }),
      ];
    }
    const box = el('input', { type: 'search', class: 'ow-search', placeholder: online ? 'Search Wikipedia' : 'Offline: search your kept articles', 'aria-label': 'Search Wikipedia', autocomplete: 'off', enterkeyhint: 'search' });
    const sugg = el('div', { class: 'ow-sugg', role: 'listbox', 'aria-label': 'Suggestions' });
    let timer = 0;
    box.addEventListener('input', () => {
      clearTimeout(timer); const q = box.value;
      if (!online) { sugg.replaceChildren(...kept.filter((k) => k.title.toLowerCase().includes(q.toLowerCase())).slice(0, 8).map(row)); return; }
      timer = setTimeout(async () => {
        try { reader ??= await import('./offwiki-read.js'); const s = await reader.suggest(q); if (box.value === q) sugg.replaceChildren(...s.map(row)); } catch { /* typing on */ }
      }, 150);
    });
    box.addEventListener('keydown', async (e) => {
      if (e.key !== 'Enter' || !box.value.trim() || !online) return;
      e.preventDefault(); busy = 'Searching…'; err = ''; draw();
      try { reader ??= await import('./offwiki-read.js'); results = { q: box.value, list: await reader.search(box.value) }; } catch (x) { err = `Couldn't search: ${x.message}`; }
      busy = ''; draw();
    });
    const row = (p) => el('button', { type: 'button', role: 'option', class: 'ow-row', onclick: () => openArticle(p.key) },
      p.thumb ? el('img', { src: p.thumb, alt: '', class: 'ow-thumb', loading: 'lazy' }) : el('span', { class: 'ow-thumb ow-nothumb', 'aria-hidden': 'true', text: (p.title[0] ?? '?').toUpperCase() }),
      el('span', { class: 'ow-row-text' }, el('strong', { text: p.title }), p.description ? el('span', { class: 'small muted', text: p.description }) : null));
    setTimeout(() => box.focus(), 0);
    return [
      online ? null : el('p', { class: 'ow-note', text: '📴 No internet: your kept articles are below, and your drive (💾 My drive) has everything.' }),
      box, sugg,
      results ? el('section', { class: 'ow-results', 'aria-label': 'Results' }, el('h3', { text: `Results for "${results.q}"` }),
        ...results.list.map((r) => { const ex = el('span', { class: 'small ow-ex' }); ex.innerHTML = r.excerpt; return el('button', { type: 'button', class: 'ow-row ow-result', onclick: () => openArticle(r.key) }, el('span', { class: 'ow-row-text' }, el('strong', { text: r.title }), r.description ? el('span', { class: 'small muted', text: r.description }) : null, ex)); }),
        results.list.length ? null : el('p', { class: 'muted', text: 'Nothing found.' })) : null,
      kept.length ? el('section', { class: 'ow-kept', 'aria-label': 'Kept on this phone' }, el('h3', { text: `★ Kept on this phone (${kept.length})` }), ...kept.map((k) => row({ key: k.key, title: k.title, description: `Kept ${new Date(k.at).toLocaleDateString()}` }))) : null,
      st.recent.length && online ? el('section', { 'aria-label': 'Recent' }, el('h3', { text: '🕘 Recent' }), el('div', { class: 'chips' }, ...st.recent.slice(0, 10).map((r) => el('button', { type: 'button', class: 'chip', text: r.title, onclick: () => openArticle(r.key) })))) : null,
      online ? el('div', { class: 'chips' }, el('span', { class: 'small muted', text: 'Essentials:' }), ...['Water purification', 'First aid', 'Food preservation', 'Emergency shelter', 'Solar power', 'Amateur radio'].map((t) => el('button', { type: 'button', class: 'chip', text: t, onclick: () => openArticle(t.replace(/ /g, '_')) }))) : null,
    ];
  }

  // ---------- 💾 My drive ----------
  function driveTab() {
    const addr = el('input', { class: 'ow-input', inputmode: 'url', placeholder: 'http://192.168.1.20:8400', 'aria-label': 'The drive\'s address', value: st.drives[0] ?? '' });
    const open = (a) => {
      let u = a.trim(); if (!u) { addr.focus(); return; }
      if (!/^https?:\/\//i.test(u)) u = `http://${u}`;
      try { const x = new URL(u); if (!x.port && !/^https?:\/\/[^/]+:\d+/.test(u)) x.port = '8400'; u = x.href; } catch { err = 'That isn\'t an address.'; draw(); return; }
      st.drives = [u, ...st.drives.filter((d) => d !== u)].slice(0, 5); save();
      window.open(u, '_blank', 'noopener'); draw();
    };
    return [
      el('section', { class: 'ow-card' }, el('h3', { text: '💾 Read your drive on this phone' }),
        el('ol', { class: 'ow-steps-simple' },
          el('li', { text: 'Plug the drive into a computer on your Wi-Fi.' }),
          el('li', { text: 'On the drive, double-click SHARE-Windows.bat (or SHARE-Mac.command). It shows an address like http://192.168.1.20:8400.' }),
          el('li', { text: 'Type it here, with your phone on the same Wi-Fi, and Open.' })),
        el('div', { class: 'ow-rowin' }, addr, el('button', { type: 'button', class: 'btn primary', text: 'Open', onclick: () => open(addr.value) })),
        st.drives.length ? el('div', { class: 'chips' }, ...st.drives.map((d) => el('button', { type: 'button', class: 'chip', text: d.replace(/^https?:\/\//, '').replace(/\/$/, ''), onclick: () => open(d) }))) : null,
        el('p', { class: 'small muted', text: 'It opens in its own tab: this app is a secure (https) page, and browsers don\'t let it load a plain http address on your network inside it. No internet is needed: the phone and the computer only need the same Wi-Fi.' })),
      el('section', { class: 'ow-card' }, el('h3', { text: '🖥 On the computer itself' }),
        el('p', { text: 'Double-click START-Windows.bat or START-Mac.command on the drive: the library opens in that computer\'s browser. Close the black window to stop it, then eject the drive.' })),
    ];
  }

  // ---------- 🧰 Set up ----------
  const picked = () => LIBRARIES.filter((l) => st.pick.includes(l.file));
  function setupTab() {
    const total = picked().reduce((a, l) => a + l.bytes, 0); const room = usable(st.drive); const fits = total <= room;
    const done = new Set(st.steps);
    const step = (id, title, ...body) => el('section', { class: `ow-step${done.has(id) ? ' done' : ''}` },
      el('label', { class: 'ow-step-head' }, el('input', { type: 'checkbox', checked: done.has(id), 'aria-label': `Done: ${title}`, onchange: (e) => { st.steps = e.target.checked ? [...st.steps, id] : st.steps.filter((x) => x !== id); save(); draw(); } }), el('strong', { text: title })),
      ...body);
    const libRows = GROUPS.map(([g, gname]) => {
      const libs = LIBRARIES.filter((l) => l.group === g);
      return el('div', { class: 'ow-group' }, el('h4', { text: gname }), ...libs.map((l) => el('label', { class: `ow-lib${st.pick.includes(l.file) ? ' on' : ''}` },
        el('input', { type: 'checkbox', checked: st.pick.includes(l.file), 'aria-label': l.name, onchange: (e) => { st.pick = e.target.checked ? [...st.pick, l.file] : st.pick.filter((f) => f !== l.file); save(); draw(); } }),
        el('span', { class: 'ow-lib-text' }, el('strong', { text: l.name }), el('span', { class: 'small muted', text: `${l.note} (${l.date})` })),
        el('span', { class: 'ow-lib-size', text: GB(l.bytes) }))));
    });
    return [
      el('p', { class: 'small muted', text: 'Build the drive once, while you have internet. After that it works with none. Tick each step off as you go.' }),
      step('drive', '1. Get a drive',
        el('p', { text: 'A USB SSD of 512 GB or more (1 TB if you want Project Gutenberg too). An SSD makes searching fast.' }),
        el('details', {}, el('summary', { text: 'Format it as exFAT (so Windows and Mac both read it)' }),
          el('p', { class: 'ow-warn', text: '⚠ Formatting erases everything on the drive. Check you picked the right one. The kit never formats anything: you do this step yourself.' }),
          el('p', { text: 'Windows: File Explorer → right-click the drive → Format… → File system: exFAT → name it OFFLINE LIBRARY → Start.' }),
          el('p', { text: 'Mac: Disk Utility → select the drive (the top line) → Erase → Format: ExFAT, Scheme: GUID Partition Map → Erase.' }))),
      step('choose', '2. Choose the libraries',
        el('div', { class: 'ow-fit' },
          el('div', { class: 'segmented', role: 'group', 'aria-label': 'Drive size' }, ...DRIVES.map(([n, gb]) => el('button', { type: 'button', class: `seg${st.drive === gb ? ' active' : ''}`, 'aria-pressed': String(st.drive === gb), text: n, onclick: () => { st.drive = gb; save(); draw(); } }))),
          el('div', { class: 'ow-meter', role: 'meter', 'aria-label': 'Space used', 'aria-valuemin': '0', 'aria-valuemax': String(room), 'aria-valuenow': String(total) }, el('span', { class: fits ? '' : 'over', style: { width: `${Math.min(100, (total / room) * 100)}%` } })),
          el('p', { class: `small ${fits ? '' : 'ow-warn'}`, text: `${GB(total)} chosen of about ${GB(room)} usable${fits ? ` · ${GB(room - total)} to spare` : ' · too much for this drive: untick some'}` })),
        ...libRows,
        el('p', { class: 'small muted', text: `Sizes from Kiwix's catalog (${CATALOG_DATE}). Newer versions come out every few months; PREPARE fetches these exact files, and UPDATE moves to newer ones.` })),
      step('kit', '3. Download the Drive Kit',
        el('p', { text: 'A small zip (about 40 KB) with the START, PREPARE, UPDATE, VERIFY and SHARE files and your list of libraries. Unzip it, then copy everything inside the "Offline Library" folder onto the top level of the drive.' }),
        el('button', { type: 'button', class: 'btn primary', text: `⬇ Drive Kit (${picked().length} libraries)`, disabled: !picked().length, onclick: downloadKit })),
      step('prepare', '4. Fill the drive (online)',
        el('p', { text: 'With the drive plugged in and internet on, double-click PREPARE-Windows.bat or PREPARE-Mac.command on the drive. It checks there\'s room, asks before downloading, resumes if stopped (just run it again), and checks every file against Kiwix\'s checksum.' }),
        el('label', { class: 'ow-speed' }, el('span', { class: 'small muted', text: 'Your internet speed (Mbps)' }), el('input', { type: 'number', class: 'ow-input', min: '1', value: st.mbps, onchange: (e) => { st.mbps = Math.max(1, Number(e.target.value) || 100); save(); draw(); } })),
        el('p', { class: 'small', text: `About ${(() => { const h = hours(total, st.mbps); return h < 1 ? `${Math.max(1, Math.round(h * 60))} minutes` : `${h.toFixed(h < 10 ? 1 : 0)} hours`; })()} at ${st.mbps} Mbps for ${GB(total)}. Leave the computer awake.` })),
      step('try', '5. Try it with the internet off',
        el('p', { text: 'Turn Wi-Fi off, double-click START-Windows.bat or START-Mac.command, search for something, read it. That is the real test.' }),
        el('details', {}, el('summary', { text: 'If the computer blocks it the first time' }),
          el('p', { text: 'Windows: "Windows protected your PC" → More info → Run anyway.' }),
          el('p', { text: 'Mac: right-click (or Control-click) START-Mac.command → Open → Open. Still refused: System Settings → Privacy & Security → Open Anyway (near the bottom).' }))),
      step('keep', '6. Keep it fresh',
        el('p', { text: 'Every 6 to 12 months, online: UPDATE (Windows or Mac file on the drive) downloads newer libraries and checks them before removing the old ones. VERIFY checks nothing is damaged. Print READ ME FIRST.txt and keep it with the drive.' })),
      el('details', { class: 'ow-card' }, el('summary', { text: 'What\'s built now, and what\'s next' }),
        el('p', { text: 'Now: the kit runs Kiwix\'s own reader (kiwix-serve) from the drive, which already has search, autocomplete and the article reader. The Kiwix apps in the drive\'s "fallback" folder open the same files on their own.' }),
        el('p', { text: 'Next (your project plan): the drive\'s own app with Essentials, favorites, notes, history and a status page, in place of Kiwix\'s reader page. Kiwix\'s reader for Mac is downloaded by PREPARE when Kiwix publishes it; that and the Windows steps haven\'t been tried on a real Mac or PC yet.' })),
    ];
  }
  async function downloadKit() {
    const { kitFiles } = await import('./offwiki-kit.js'); const { createZip } = await import('../../lib/zip.js');
    const te = new TextEncoder();
    const files = kitFiles(picked(), { made: new Date().toLocaleDateString() }).map((f) => ({ name: f.name, bytes: te.encode(f.text), mode: f.mode }));
    const blob = new Blob([createZip(files)], { type: 'application/zip' });
    const { downloadBlob } = await import('../../lib/files.js'); downloadBlob(blob, 'Offline Library kit.zip');
    if (!st.steps.includes('kit')) { st.steps.push('kit'); save(); draw(); }
  }

  // ---------- 🩺 Small guides ----------
  function guidesTab() {
    const small = LIBRARIES.filter((l) => l.group === 'medical' || l.file.startsWith('ifixit'));
    const verdict = (b) => (b < 95e6 ? ['✅', 'Fits: one file under GitHub\'s 100 MB limit'] : b < 600e6 ? ['⚠️', 'Possible split into 100 MB parts, but it eats most of the site\'s 1 GB'] : ['❌', 'Too big for the repo (over GitHub Pages\' 1 GB site limit)']);
    return [
      el('p', { text: 'The medical guides and iFixit, by size, and whether each could be kept in Command Center\'s own repo (GitHub Pages: 100 MB per file, about 1 GB for the whole site).' }),
      el('div', { class: 'ow-tablewrap' }, el('table', { class: 'ow-table' },
        el('thead', {}, el('tr', {}, ...['Guide', 'Size', 'In the repo?'].map((h) => el('th', { text: h })))),
        el('tbody', {}, ...[...small].sort((a, b) => a.bytes - b.bytes).map((l) => { const [icon, why] = verdict(l.bytes); return el('tr', {}, el('td', {}, el('strong', { text: l.name }), el('span', { class: 'small muted', text: ` ${l.date}` })), el('td', { class: 'ow-num', text: GB(l.bytes) }), el('td', { text: `${icon} ${why}` })); })))),
      el('section', { class: 'ow-card' }, el('h3', { text: 'The realistic way' }),
        el('p', { text: 'Even the small ones are better not kept in the repo: every new version would stay in its history forever, and each deploy would carry them. Two better homes:' }),
        el('ul', {}, el('li', { text: 'On the drive (the kit): any size, read with START or the Kiwix apps.' }),
          el('li', { text: 'On this phone: downloaded straight from Kiwix into the app\'s own storage, with a reader built into Command Center. Kiwix\'s server allows this (it answers other sites\' requests). This would be a next step: the small medical set (NHS medicines, first-aid manuals, military medicine, WikiMed intros: about 330 MB) would suit a phone well.' }))),
    ];
  }

  // ---------- drawing ----------
  const TABS = [['read', '🌐 Read'], ['drive', '💾 My drive'], ['setup', '🧰 Set up'], ['guides', '🩺 Small guides']];
  function draw() {
    if (!alive) return;
    const body = st.tab === 'drive' ? driveTab() : st.tab === 'setup' ? setupTab() : st.tab === 'guides' ? guidesTab() : readTab();
    root.replaceChildren(...[
      el('nav', { class: 'chips ow-tabs', role: 'tablist', 'aria-label': 'Wiki' }, ...TABS.map(([id, n]) => el('button', { type: 'button', role: 'tab', 'aria-selected': String(st.tab === id), class: `chip${st.tab === id ? ' active' : ''}`, text: n, onclick: () => { st.tab = id; save(); if (id !== 'read') view = null; draw(); } }))),
      busy ? el('p', { class: 'ow-busy', 'aria-live': 'polite', text: busy }) : null,
      err ? el('p', { class: 'bad-text small', role: 'alert', text: err }) : null,
      ...body].filter(Boolean));
  }
  const onNet = () => { if (st.tab === 'read' && !view) draw(); };
  window.addEventListener('online', onNet); window.addEventListener('offline', onNet);
  draw();
  return () => { alive = false; ctl?.abort(); window.removeEventListener('popstate', onPop); window.removeEventListener('online', onNet); window.removeEventListener('offline', onNet); };
}
