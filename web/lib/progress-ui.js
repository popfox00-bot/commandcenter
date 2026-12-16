// What lib/progress.js keeps, on screen, in every app:
// - The Saved pill in the top bar: ✓ Saved, Saving…, ☁ Syncing…, ☁ Synced, or ⚠ Not synced. Tap it for when this
//   phone last saved, when Saved Files (Drive) last got your changes (or why not), and what was done lately.
// - The work panel above the Dock: a card for each thing that takes a while, with its bar (how far, or a moving bar
//   when that isn't known) and how long it's been, then ✓ and what was done (or ✕ and what went wrong).
// Every change an app keeps in localStorage counts as a save here (the app doesn't have to say so); lib/idb.js and
// lib/saved-files.js report theirs.

import { onProgress, localSaved, localFailed, cancelTask, dismissTask } from './progress.js';

// (Writes that aren't your changes: what the app notes for itself as you use it.)
const NOT_CHANGES = /(^|[.:-])(usage|activity|lastroute|last-route|route|scroll|seen|cache|cached|diag|probe|test|session|tucked|open|recent-apps|resume)([.:-]|$)/i;

/** Count every localStorage write (but the app's own bookkeeping) as a change saved on this phone. */
export function watchLocalStorage(storage = globalThis.localStorage) {
  const proto = Object.getPrototypeOf(storage ?? {});
  if (!storage || !proto?.setItem || proto.setItem.ccWatched) return;
  const set = proto.setItem; const remove = proto.removeItem;
  const counts = (self, key) => self === storage && !NOT_CHANGES.test(String(key));
  proto.setItem = function setItem(key, value) {
    try { set.call(this, key, value); } catch (e) { if (counts(this, key)) localFailed(e?.name === 'QuotaExceededError' ? 'This phone\'s storage for the app is full' : e); throw e; }
    if (counts(this, key)) localSaved();
  };
  proto.setItem.ccWatched = true;
  proto.removeItem = function removeItem(key) { remove.call(this, key); if (counts(this, key)) localSaved(); };
}

const time = (t) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const ago = (t) => { const s = Math.round((Date.now() - t) / 1000); return s < 10 ? 'just now' : s < 60 ? `${s} s ago` : s < 3600 ? `${Math.round(s / 60)} min ago` : time(t); };
const secs = (ms) => (ms < 60000 ? `${Math.floor(ms / 1000)} s` : `${Math.floor(ms / 60000)} min ${Math.floor((ms % 60000) / 1000)} s`);
const h = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };

// (What it says, and what a screen reader says: "Status: …", words no other button uses.)
const PILL = {
  idle: ['ok', 'Saved', 'All kept on this phone', 'Status: all kept on this phone'],
  saving: ['busy', 'Saving…', 'Keeping your latest edit on this phone', 'Status: writing to this phone'],
  saved: ['ok', 'Saved', 'Your edits are kept on this phone', 'Status: kept on this phone'],
  checking: ['busy cloud', 'Checking…', 'Checking Saved Files', 'Status: checking Drive'],
  syncing: ['busy cloud', 'Syncing…', 'Sending your edits to Saved Files', 'Status: sending to Drive'],
  synced: ['ok cloud', 'Synced', 'Kept on this phone and in Saved Files', 'Status: in Drive too'],
  error: ['bad', 'Not synced', 'Your edits are kept on this phone, but the last send to Saved Files didn\'t go through', 'Status: the last send to Drive failed'],
};
const GLYPH = { ok: '✓', busy: '', bad: '!' };

/** Start the pill and the work panel. pill: the top bar's button. */
export function startProgressUI({ pill = document.getElementById('save-pill'), savedFilesSetUp = () => false } = {}) {
  watchLocalStorage();
  const panel = h('div', 'cc-work'); panel.id = 'cc-work'; panel.setAttribute('role', 'status'); panel.setAttribute('aria-live', 'polite'); panel.setAttribute('aria-label', 'Work in progress');
  document.body.append(panel);
  const pop = h('div', 'save-pop'); pop.id = 'save-pop'; pop.hidden = true; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'Status details');
  document.body.append(pop);
  let snap = null; let holding = false; let holdTimer = 0; let lastLocal = 0; let lastSeq = 0; let tick = 0;
  const cards = new Map(); // task id → card
  const shownIds = new Set(); // tasks that have been on screen (so their ✓ shows too)

  function pillState(s) {
    let st = s.save.state;
    // (A write to this phone is instant: "Saving…" stays a moment so it's seen, then "Saved".)
    // (Timed by a timer, not the clock: a phone's clock can jump.)
    if (s.save.localAt !== lastLocal || s.save.localSeq !== lastSeq) { lastLocal = s.save.localAt; lastSeq = s.save.localSeq; if (lastLocal) { holding = true; clearTimeout(holdTimer); holdTimer = setTimeout(() => { holding = false; draw(); }, 450); } }
    if ((st === 'saved' || st === 'synced' || st === 'idle') && holding) st = 'saving';
    return st;
  }
  function drawPill(s) {
    if (!pill) return;
    const st = pillState(s); const [cls, text, title, spoken] = PILL[st];
    const at = st === 'synced' ? s.save.cloudAt : s.save.localAt;
    pill.className = `save-pill ${cls}${pill.dataset.state !== st && cls.startsWith('ok') && pill.dataset.state ? ' pop' : ''}`;
    pill.dataset.state = st;
    const dot = h('span', 'save-pill-dot', GLYPH[cls.split(' ')[0]]); dot.setAttribute('aria-hidden', 'true');
    pill.replaceChildren(dot, h('span', 'save-pill-text', text), at && (st === 'saved' || st === 'synced') ? h('span', 'save-pill-time', time(at)) : '');
    pill.title = title; pill.setAttribute('aria-label', `${spoken}${at ? ` (${time(at)})` : ''}. Details`);
  }
  function drawPop(s) {
    if (pop.hidden) return;
    const v = s.save; const rows = [];
    const row = (icon, head, text, cls = '') => { const r = h('div', `save-pop-row ${cls}`); r.append(h('span', 'save-pop-icon', icon), h('div', 'save-pop-body')); r.lastChild.append(h('strong', '', head), h('span', 'small muted', text)); return r; };
    rows.push(row(v.localPending ? '…' : v.localError ? '!' : '✓', 'On this phone', v.localPending ? 'Saving now…' : v.localError ? v.localError : v.localAt ? `Your last change was saved ${ago(v.localAt)} (${time(v.localAt)}).` : 'No changes yet since the app opened: everything is as it was saved.', v.localError ? 'bad' : ''));
    const cloud = v.cloudPending ? ['…', 'Sending now…', ''] : v.cloudError && v.cloudErrorAt >= v.cloudAt ? ['!', `The last send didn't go through: ${v.cloudError} Your changes are kept on this phone; it'll send again next time.`, 'bad']
      : v.cloudAt ? ['☁', `Synced ${ago(v.cloudAt)} (${time(v.cloudAt)}).`, ''] : savedFilesSetUp() ? ['☁', 'Nothing sent yet since the app opened.', ''] : ['○', 'Not set up: Settings → Saved Files keeps backups and syncs your layout to Drive.', 'muted-row'];
    rows.push(row(cloud[0], 'Saved Files (Drive)', cloud[1], cloud[2]));
    const list = h('div', 'save-pop-recent');
    if (s.recent.length) {
      list.append(h('p', 'save-pop-head', 'Done lately'));
      for (const r of s.recent.slice(0, 6)) { const li = h('div', `save-pop-done ${r.ok ? '' : 'bad'}`); li.append(h('span', 'save-pop-icon', r.ok ? '✓' : '✕'), h('span', '', r.message ? `${r.label}: ${r.message}` : r.label), h('span', 'small muted', time(r.at))); list.append(li); }
    }
    const close = h('button', 'icon-btn save-pop-close', '✕'); close.type = 'button'; close.setAttribute('aria-label', 'Close'); close.onclick = () => togglePop(false);
    pop.replaceChildren(h('div', 'save-pop-top'), ...rows, list); pop.firstChild.append(h('strong', '', 'Where your edits are'), close);
  }
  function togglePop(open = pop.hidden) {
    pop.hidden = !open; pill?.setAttribute('aria-expanded', String(open));
    if (open) { drawPop(snap); pop.querySelector('.save-pop-close')?.focus(); }
  }
  pill?.setAttribute('aria-haspopup', 'dialog'); pill?.setAttribute('aria-expanded', 'false');
  pill?.addEventListener('click', (e) => { e.stopPropagation(); togglePop(); });
  document.addEventListener('click', (e) => { if (!pop.hidden && !e.target.closest?.('#save-pop')) togglePop(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !pop.hidden) togglePop(false); });

  function card(t) {
    let c = cards.get(t.id);
    if (!c) {
      c = h('div', 'cc-task'); c.dataset.id = String(t.id);
      const top = h('div', 'cc-task-top'); const icon = h('span', 'cc-task-icon'); icon.setAttribute('aria-hidden', 'true');
      const words = h('div', 'cc-task-words'); words.append(h('strong', 'cc-task-label'), h('span', 'cc-task-detail'));
      const x = h('button', 'cc-task-x', '✕'); x.type = 'button'; x.hidden = true;
      top.append(icon, words, h('span', 'cc-task-pct'), x);
      const bar = h('div', 'cc-task-bar'); bar.setAttribute('role', 'progressbar'); bar.setAttribute('aria-valuemin', '0'); bar.setAttribute('aria-valuemax', '100'); bar.append(h('span', 'cc-task-fill'));
      c.append(top, bar); panel.append(c); cards.set(t.id, c);
      x.onclick = () => { const id = Number(c.dataset.id); const tk = snap?.tasks.find((k) => k.id === id); if (tk?.state === 'running') cancelTask(id); else dismissTask(id); };
      requestAnimationFrame(() => c.classList.add('in'));
    }
    const running = t.state === 'running'; const pct = t.fraction == null ? null : Math.round(t.fraction * 100);
    c.className = `cc-task in ${t.state}${running && pct == null ? ' indeterminate' : ''}`;
    c.querySelector('.cc-task-icon').textContent = running ? '' : t.state === 'done' ? '✓' : '✕';
    c.querySelector('.cc-task-label').textContent = running ? t.label : t.state === 'done' ? (t.message || `${t.label}: done`) : `${t.label}: didn't finish`;
    const spent = (t.ended || Date.now()) - t.started;
    c.querySelector('.cc-task-detail').textContent = running ? [t.detail, t.total && !/\d+ of \d+/.test(t.detail) ? `${t.done} of ${t.total}` : '', spent > 2500 ? secs(spent) : ''].filter(Boolean).join(' · ') : t.state === 'done' ? (t.message ? t.label : `in ${secs(Math.max(1000, spent))}`) : t.message;
    c.querySelector('.cc-task-pct').textContent = running && pct != null ? `${pct}%` : '';
    const bar = c.querySelector('.cc-task-bar'); const fill = c.querySelector('.cc-task-fill');
    if (pct == null && running) { bar.removeAttribute('aria-valuenow'); fill.style.width = ''; } else { bar.setAttribute('aria-valuenow', String(running ? pct : 100)); fill.style.width = `${running ? pct : 100}%`; }
    bar.setAttribute('aria-label', t.label);
    const x = c.querySelector('.cc-task-x'); x.hidden = !(running ? t.cancel : t.state === 'failed'); x.setAttribute('aria-label', running ? `Stop: ${t.label}` : 'Dismiss');
    return c;
  }
  function drawPanel(s) {
    const now = Date.now(); const keep = new Set();
    for (const t of s.tasks) {
      const running = t.state === 'running';
      // (Shown once it has run a moment, so quick ones don't flash up; a background read only if it's slow;
      // its end shown if it was, or if it's something you asked for.)
      const wait = t.confirm ? 350 : 900;
      const show = running ? now - t.started >= wait : shownIds.has(t.id) || (t.confirm && !t.minor) || (t.state === 'failed');
      if (!show) continue;
      shownIds.add(t.id); keep.add(t.id); card(t);
    }
    for (const [id, c] of cards) if (!keep.has(id)) { cards.delete(id); c.classList.remove('in'); c.classList.add('out'); setTimeout(() => c.remove(), 260); }
    panel.classList.toggle('has-work', keep.size > 0);
    const waiting = s.tasks.some((t) => t.state === 'running' && !keep.has(t.id));
    const running = s.tasks.some((t) => t.state === 'running');
    // (While anything runs: redrawn each second for its time; and once more when a waiting one is due.)
    clearTimeout(tick); if (running || waiting) tick = setTimeout(draw, waiting ? 360 : 1000);
  }
  function draw() { if (!snap) return; drawPill(snap); drawPanel(snap); drawPop(snap); }
  onProgress((s) => { snap = s; draw(); });
  return { togglePop };
}
