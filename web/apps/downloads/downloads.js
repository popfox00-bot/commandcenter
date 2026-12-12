// Downloads app: a video from a link (a CDN address that plays in the browser), with tabs:
// - Download: paste a link (📋 Paste, or press and hold in the box): it's checked at once (no button
//   to press), the site asked about the file, and its view shown (Download / Save to phone above the
//   stills). "+ Add to Queue" puts it in the queue (still checking there) and clears the box for the
//   next one.
// - Queue: every link added, with its state and, while downloading, its progress bar; tap one for
//   its view. "Download all" one after another.
// - History: the downloads kept on the phone (history.js).
// Routes: #/downloads, #/downloads/queue(/<id>), #/downloads/history.
// The one app that needs a connection. Only the video at a link is fetched, straight from its site:
// no other server, no cookies or sign-ins sent. Links pasted and the queue are kept in memory only
// (never written to the phone); a link cleared or removed is gone.

import { css, el, fill, store as ls } from '../../lib/dom.js';
import { formatBytes } from '../../lib/files.js';
import { linkFromText, formatTime, uniqueFiles, spreadMarks } from '../../tools/download/download-core.js';
import { looksLikeVideoFile } from '../../tools/download/find-videos.js';
import { findOnPage } from './finder.js';
import { getJobs } from '../../tools/download/download-jobs.js';
import { links, sizeAndLength } from './links.js';
import { linkView } from './link-view.js';
import { historyView } from './history.js';
import { progressBar, saveAll } from './job-ui.js';
import { drawStills } from './stills.js';

css(new URL('./downloads.css', import.meta.url));

const STRICT_KEY = 'cc.download.strict';
const FIND_KEY = 'cc.download.find';
const TABS = [['download', 'Download'], ['queue', 'Queue'], ['history', 'History']];

export function mount(host) {
  const jobs = getJobs();
  const bar = el('div', { class: 'chips studio-tabs dl-tabs', role: 'tablist', 'data-sections': true, 'aria-label': 'Downloads' });
  const panes = { download: el('section', { class: 'dl-pane' }), queue: el('section', { class: 'dl-pane', hidden: true }), history: el('section', { class: 'dl-pane', hidden: true }) };
  host.append(bar, panes.download, panes.queue, panes.history);
  const offs = [];

  // ---------- Download ----------
  const input = el('input', { type: 'url', class: 'dl-url', placeholder: 'Paste a video link (https://…/video.mp4)', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'go', 'aria-label': 'Video link' });
  const clearBtn = el('button', { class: 'dl-clear', type: 'button', 'aria-label': 'Clear the link', title: 'Clear the link and start again', text: '✕', hidden: true });
  const pasteBtn = el('button', { class: 'btn primary dl-paste', type: 'button', text: '📋 Paste' });
  const pasteHint = el('p', { class: 'small muted dl-paste-hint', hidden: true });
  const strict = el('input', { type: 'checkbox', checked: ls.get(STRICT_KEY) === '1' });
  strict.addEventListener('change', () => ls.set(STRICT_KEY, strict.checked ? '1' : '0'));
  // "Find videos": a page's link (not a video file's) is read by your Worker for the videos on it.
  const findSw = el('input', { type: 'checkbox', role: 'switch', class: 'dl-switch-input', checked: ls.get(FIND_KEY) === '1' });
  const findRow = el('label', { class: 'dl-switch' }, findSw, el('span', { class: 'dl-switch-track', 'aria-hidden': 'true' }), el('span', { text: 'Find videos on a page' }));
  const queueRow = el('div', { class: 'row wrap dl-queue-row' });
  const viewHost = el('div', { class: 'dl-current' });
  const finderHost = el('div', { class: 'dl-finder', hidden: true });
  fill(panes.download,
    el('div', { class: 'row dl-row' }, el('div', { class: 'dl-field' }, input, clearBtn), pasteBtn),
    pasteHint, findRow, finderHost,
    queueRow, viewHost,
    el('details', { class: 'dl-options small' }, el('summary', { text: 'Options & privacy' }),
      el('label', { class: 'dl-strict' }, strict, ' Only accept files the site labels as video'),
      el('p', { class: 'muted', text: 'Only the video at the link is downloaded, straight from its site: no other server, no cookies or sign-ins sent. Unsafe, local, expired or scam-looking links aren\'t opened. Links you paste and the queue aren\'t saved; clearing one forgets it. Downloads stay in History until you remove them.' })));

  let closeView = null; let shownId = '';
  function renderCurrent() {
    const cur = links.current();
    clearBtn.hidden = !input.value && !cur;
    const q = links.queue().length;
    fill(queueRow,
      cur && cur.check.ok && cur.state !== 'refused' ? el('button', { class: 'btn', text: '+ Queue', title: 'Keep this one checking in the queue, and paste another', onclick: () => { links.enqueue(); input.value = ''; lastChecked = ''; renderCurrent(); flash(`Queued (${links.queue().length}). Paste the next link.`); input.focus(); } }) : null,
      q ? el('a', { class: 'btn ghost', href: '#/downloads/queue', text: `Queue (${q}) ›` }) : null);
    if ((cur?.id ?? '') === shownId) return;
    closeView?.(); closeView = null; shownId = cur?.id ?? '';
    if (cur) closeView = linkView(viewHost, cur, { jobs }); else fill(viewHost);
  }
  const flashBox = el('p', { class: 'small ok-text dl-flash', hidden: true });
  queueRow.before(flashBox);
  let flashT = 0;
  const flash = (t) => { flashBox.textContent = t; flashBox.hidden = false; clearTimeout(flashT); flashT = setTimeout(() => { flashBox.hidden = true; }, 4000); };

  // Checked as soon as it's in: pasted, typed (once typing stops), or Enter.
  let lastChecked = '';
  let stopFinder = null;
  const closeFinder = () => { stopFinder?.(); stopFinder = null; finderHost.hidden = true; fill(finderHost); };
  /** A video's link opened as usual (from the box, or picked from a page's videos). */
  const openVideo = (v) => {
    lastChecked = v;
    const l = links.open(v, { strict: strict.checked });
    if (l.check.ok) { input.value = l.check.url; lastChecked = input.value; }
    pasteHint.hidden = true;
    renderCurrent();
  };
  const check = () => {
    const v = linkFromText(input.value);
    if (v !== input.value) input.value = v;
    if (!v) { links.close(); closeFinder(); lastChecked = ''; renderCurrent(); return; }
    if (v === lastChecked && (links.current() || !finderHost.hidden)) return;
    // Find videos on: a page's link is looked at for the videos on it.
    if (findSw.checked && !looksLikeVideoFile(/^[a-z]+:/i.test(v) ? v : `https://${v}`)) {
      lastChecked = v; links.close(); renderCurrent(); closeFinder();
      finderHost.hidden = false;
      stopFinder = findOnPage(finderHost, v, {
        onUse: (url) => { closeFinder(); input.value = url; openVideo(url); },
        onQueueAll: (urls) => { for (const u of urls) { links.open(u, { strict: strict.checked }); links.enqueue(); } flash(`Queued ${urls.length} (${links.queue().length} in the queue).`); renderCurrent(); },
      });
      return;
    }
    closeFinder();
    lastChecked = v;
    const l = links.open(v, { strict: strict.checked });
    if (l.check.ok) { input.value = l.check.url; lastChecked = input.value; }
    pasteHint.hidden = true;
    renderCurrent();
  };
  findSw.addEventListener('change', () => { ls.set(FIND_KEY, findSw.checked ? '1' : '0'); lastChecked = ''; if (input.value) check(); });
  let typing = 0;
  input.addEventListener('input', () => {
    clearBtn.hidden = !input.value && !links.current();
    clearTimeout(typing);
    if (!input.value) { check(); return; }
    if (/^\S+\.\S+$/.test(input.value.trim())) typing = setTimeout(check, 900);
  });
  input.addEventListener('paste', () => setTimeout(check, 0));
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { clearTimeout(typing); check(); } });
  // ✕: the link and all that was shown for it gone (and forgotten), ready for another.
  function clearCurrent() { input.value = ''; lastChecked = ''; links.close(); closeFinder(); pasteHint.hidden = true; renderCurrent(); }
  clearBtn.addEventListener('click', () => { clearCurrent(); input.focus(); });
  // 📋 Paste: what was copied, its link picked out of any text around it, then checked. An iPhone asks
  // first with a small "Paste" bubble by the button; some browsers won't hand it over at all.
  pasteBtn.addEventListener('click', async () => {
    pasteHint.textContent = 'If a small "Paste" bubble pops up by the button, tap it.';
    pasteHint.hidden = false;
    let text = '';
    try { text = (await navigator.clipboard?.readText?.()) ?? ''; } catch { /* not allowed, or the bubble dismissed */ }
    if (!text) {
      try {
        for (const item of (await navigator.clipboard?.read?.()) ?? []) {
          const type = item.types.find((t) => t === 'text/plain' || t === 'text/uri-list');
          if (type) { text = await (await item.getType(type)).text(); break; }
        }
      } catch { /* not allowed */ }
    }
    if (linkFromText(text)) { input.value = linkFromText(text); check(); return; }
    pasteHint.textContent = 'This browser didn\'t hand over what you copied. Press and hold in the box above and tap Paste: it\'s checked as soon as it\'s in.';
    input.focus(); input.select();
  });

  // ---------- Queue ----------
  const queueList = el('div', { class: 'dl-qlist' });
  const queueHead = el('div', { class: 'row wrap dl-qhead' });
  const queueItem = el('div', { class: 'dl-qitem', hidden: true });
  const queueFlash = el('p', { class: 'small ok-text dl-flash', hidden: true });
  fill(panes.queue, queueHead, queueFlash, queueList, queueItem);
  let qFlashT = 0;
  const flashQueue = (t) => { queueFlash.textContent = t; queueFlash.hidden = false; clearTimeout(qFlashT); qFlashT = setTimeout(() => { queueFlash.hidden = true; }, 5000); };
  let closeItem = null; let itemId = '';
  const rows = new Map(); // link id -> { node, update }

  const stateText = (l) => {
    if (!l.check.ok) return l.check.reasons[0].title;
    if (l.state === 'refused') return l.error;
    if (l.state === 'caution') return 'Has warnings: tap to read';
    if (l.state === 'asking') return 'Checking…';
    return sizeAndLength(l) || 'Checked';
  };
  /**
   * A row: the queued link, numbered in order (its number ringed green once downloaded, filled green
   * once saved to the phone), or, marked Now, the one on the Download tab.
   */
  function row(l, now = false) {
    const num = el('span', { class: 'dl-num', 'aria-hidden': 'true' });
    // Six small stills under it, side by side (drawn in the background, one link at a time; shared
    // with its view). Not for a site that doesn't let them be drawn (paused frames would be heavy).
    const strip = el('div', { class: 'dl-strip', hidden: true, 'aria-hidden': 'true' });
    let stripFor = '';
    const fillStrip = () => {
      const key = l.mode === 'drawn' && l.meta ? String(l.meta.duration) : '';
      if (key === stripFor) return; stripFor = key;
      strip.hidden = !key; if (!key) { fill(strip); return; }
      if (l.meta.width && l.meta.height) strip.style.setProperty('--dl-ar', `${l.meta.width} / ${l.meta.height}`);
      const marks = spreadMarks(l.meta.duration, 6);
      const pics = new Map(marks.map((m) => [m.mark, el('div', { class: 'dl-pic loading' })]));
      fill(strip, [...pics.values()]);
      drawStills(l, marks, { signal: l.abort.signal, prio: 0, onStill: (m, u) => { const p = pics.get(m.mark); if (p) { p.classList.remove('loading'); fill(p, el('img', { src: u, alt: '' })); } } })
        .catch(() => { strip.hidden = true; });
    };
    const title = el('strong', { class: 'dl-name' });
    const sub = el('span', { class: 'small muted' });
    const pb = progressBar(jobs);
    const x = el('button', { class: 'icon-btn dl-x', 'aria-label': 'Remove from the queue', title: 'Remove from the queue (a download already started stays in History)', text: '✕' });
    x.addEventListener('click', (e) => { e.stopPropagation(); if (now) clearCurrent(); else links.remove(l); });
    const node = el('article', { class: `card dl-qrow${now ? ' dl-now' : ''}`, role: 'button', tabIndex: 0 }, el('div', { class: 'dl-qline' }, now ? el('span', { class: 'dl-badge', text: 'Now' }) : num, el('div', { class: 'dl-title' }, title, sub), x), pb.node, strip);
    const open = () => { location.hash = now ? '#/downloads' : `#/downloads/queue/${l.id}`; };
    node.addEventListener('click', open); node.addEventListener('keydown', (e) => { if (e.key === 'Enter') open(); });
    const update = () => {
      const job = l.jobId ? jobs.get(l.jobId) : null;
      title.textContent = job?.name ?? links.name(l);
      sub.textContent = job ? (job.status === 'done' ? `${job.saved ? (job.cleared ? '✓ Saved · erased from the app' : '✓ Saved') : 'Downloaded'} · ${[formatBytes(job.loaded), job.duration ? formatTime(job.duration) : ''].filter(Boolean).join(' · ')}` : job.error || { running: 'Downloading', waiting: 'Waiting for the others', paused: 'Paused' }[job.status] || '') : stateText(l);
      sub.className = `small ${!l.check.ok || l.state === 'refused' || job?.error ? 'warn-text' : 'muted'}`;
      pb.node.hidden = !job || job.status === 'done';
      fillStrip();
      const done = job?.status === 'done';
      num.classList.toggle('done', done && !job.saved); num.classList.toggle('saved', done && !!job.saved);
      num.title = done ? (job.saved ? 'Saved to the phone' : 'Downloaded (not saved to the phone yet)') : '';
      if (job) pb.update(job);
      node.classList.toggle('dl-bad', !l.check.ok || l.state === 'refused');
    };
    const setNum = (n) => { num.textContent = String(n); node.setAttribute('aria-label', `${n}. ${title.textContent}`); };
    return { node, update, setNum };
  }
  function renderQueue() {
    const q = links.queue(); const cur = links.current();
    const shown = cur ? [cur, ...q] : q;
    for (const id of [...rows.keys()]) if (!shown.some((l) => l.id === id)) rows.delete(id);
    const ready = q.filter((l) => !l.jobId && (l.state === 'ready' || l.state === 'blocked'));
    const going = jobs.running();
    // Downloaded in the queue (the Now one too), each distinct file once.
    const doneJobs = shown.map((l) => (l.jobId ? jobs.get(l.jobId) : null)).filter((j) => j?.status === 'done' && !j.saved);
    const saveable = uniqueFiles(doneJobs);
    const unsaved = saveable.length > 0;
    fill(queueHead,
      ready.length ? el('button', { class: 'btn primary', text: `⬇️ Download all (${ready.length})`, title: 'Smallest first, a few at once while that\'s quicker', onclick: async () => {
        // Smallest first: the quickest are done first (the size not known: last).
        for (const l of [...ready].sort((a, b) => (a.pre?.total || Infinity) - (b.pre?.total || Infinity))) {
          const pre = l.pre;
          const j = await jobs.start({ url: l.check.url, host: l.check.host, kind: pre?.kind ?? null, total: pre?.total ?? 0, ranges: !!pre?.ranges, lastModified: pre?.lastModified ?? '', strict: l.strict, wait: true });
          links.setJob(l, j.id);
        }
      } }) : null,
      saveable.length ? el('button', { class: `btn ${unsaved ? 'primary' : ''}`, text: `💾 Save all (${saveable.length})`, title: 'Every downloaded file in the queue to the phone in one go (each file once)', onclick: async (e) => {
        const b = e.currentTarget; b.disabled = true;
        const n = await saveAll(shown.map((l) => (l.jobId ? jobs.get(l.jobId) : null)).filter(Boolean), jobs);
        b.disabled = false;
        if (n) flashQueue(`✓ Saved ${n} file${n === 1 ? '' : 's'} to the phone.`);
      } }) : null,
      el('a', { class: 'btn ghost', href: '#/downloads', text: '+ Add link' }),
      q.length ? el('button', { class: 'btn ghost dl-clear-all', text: '🗑 Clear all', onclick: () => clearQueue() }) : null,
      queueSize);
    drawQueueSize();
    const key = (l) => `${l === cur ? 'now:' : ''}${l.id}`;
    fill(queueList, shown.length ? shown.map((l) => (rows.get(key(l)) ?? rows.set(key(l), row(l, l === cur)).get(key(l))).node) : el('p', { class: 'muted small', text: 'Nothing here yet. Paste a link on Download, then tap + Queue to add the next.' }),
      going > 1 ? el('p', { class: 'small muted', text: `${going} downloading at once: they share the connection.` }) : null);
    for (const l of shown) rows.get(key(l)).update();
    q.forEach((l, i) => rows.get(key(l)).setNum(i + 1));
  }
  // (What the queue's downloads take on the phone now, live; a saved one's copy is erased, so it's nothing.)
  const queueSize = el('p', { class: 'small muted dl-qsize', 'aria-live': 'polite' });
  function drawQueueSize() {
    const list = [links.current(), ...links.queue()].filter(Boolean).map((l) => (l.jobId ? jobs.get(l.jobId) : null)).filter(Boolean);
    const n = jobs.sizeOf(list); const going = list.some((j) => j.status === 'running');
    queueSize.textContent = list.length ? `${formatBytes(n)} downloaded in the queue on this phone${going ? ' (and counting)' : ''}` : '';
    queueSize.hidden = !list.length;
  }
  /** Clear all: every link out of the queue, and what they downloaded (not saved yet) erased from the phone, checked. */
  async function clearQueue() {
    const q = links.queue(); const js = q.map((l) => (l.jobId ? jobs.get(l.jobId) : null)).filter((j) => j && !j.cleared);
    const size = jobs.sizeOf(js);
    if (!confirm(`Clear all ${q.length} from the queue?${js.length ? ` What they downloaded (${formatBytes(size)}, not saved to the phone yet) is erased from this phone too.` : ''}`)) return;
    for (const l of [...q]) links.remove(l);
    flashQueue('Clearing… erasing the downloads from this phone.');
    const r = await jobs.clearAll(js);
    flashQueue(r.left ? `⚠️ Cleared the queue, but part of ${r.removed === 1 ? 'a download' : 'the downloads'} couldn't be erased from this phone yet (${r.left} piece${r.left === 1 ? '' : 's'} left). Try Clear all in History.` : `✓ Queue cleared${js.length ? `: ${formatBytes(r.freed)} erased from this phone` : ''}.`);
  }
  function showQueueItem(id) {
    const l = id ? links.get(id) : null;
    if ((l?.id ?? '') === itemId) return;
    closeItem?.(); closeItem = null; itemId = l?.id ?? '';
    queueItem.hidden = !l; queueHead.hidden = !!l; queueList.hidden = !!l;
    if (!l) { fill(queueItem); return; }
    const inner = el('div');
    fill(queueItem, el('div', { class: 'row dl-qitem-head' }, el('a', { class: 'btn ghost small-btn dl-back', href: '#/downloads/queue', text: '‹ Queue' }), el('span', { class: 'dl-qurl small muted', text: links.name(l) })), inner);
    closeItem = linkView(inner, l, { jobs });
  }

  // ---------- History ----------
  offs.push(historyView(panes.history, { jobs, onAgain: (url) => { location.hash = '#/downloads'; input.value = url; lastChecked = ''; check(); } }));

  // ---------- tabs ----------
  function route() {
    const [, , tab = 'download', id = ''] = location.hash.split('/');
    const t = TABS.some(([k]) => k === tab) ? tab : 'download';
    const q = links.queue().length;
    fill(bar, TABS.map(([k, label]) => el('a', { class: `chip${k === t ? ' active' : ''}`, role: 'tab', 'aria-selected': String(k === t), href: k === 'download' ? '#/downloads' : `#/downloads/${k}`, text: k === 'queue' && q ? `${label} (${q})` : label })));
    for (const [k, p] of Object.entries(panes)) p.hidden = k !== t;
    if (t === 'queue') { renderQueue(); showQueueItem(id && links.get(id) ? id : ''); if (id && !links.get(id)) location.hash = '#/downloads/queue'; } else showQueueItem('');
  }
  const onHash = () => { if (/^#\/downloads(\/|$)/.test(location.hash)) route(); };
  window.addEventListener('hashchange', onHash);
  // The queue's header (Download all / Save all counts, how many at once) kept current, at most
  // twice a second; rows update on every change.
  let headT = 0;
  const queueSoon = () => { if (headT || panes.queue.hidden) return; headT = setTimeout(() => { headT = 0; if (!panes.queue.hidden) renderQueue(); }, 500); };
  offs.push(links.subscribe((l) => {
    renderCurrent();
    if (!l) { route(); return; }
    rows.get(l.id)?.update(); rows.get(`now:${l.id}`)?.update();
    queueSoon();
  }));
  let lastStates = '';
  offs.push(jobs.subscribe((j) => {
    drawQueueSize();
    if (!j || j.status === 'done') { renderQueue(); return; }
    for (const [, r] of rows) r.update();
    const states = jobs.list().map((x) => x.status).join();
    if (states !== lastStates) { lastStates = states; queueSoon(); }
  }));
  // Coming back to the app: the link being looked at is still here (this visit only).
  const cur = links.current(); if (cur) { input.value = cur.check.ok ? cur.check.url : cur.input; lastChecked = input.value; }
  renderCurrent();
  route();

  return () => {
    window.removeEventListener('hashchange', onHash);
    closeView?.(); closeItem?.();
    for (const f of offs) f();
    clearTimeout(typing); clearTimeout(flashT); clearTimeout(headT); stopFinder?.();
  };
}
