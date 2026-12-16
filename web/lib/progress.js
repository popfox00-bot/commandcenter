// Work in progress and whether your changes are saved, app-wide (no DOM here; lib/progress-ui.js shows it).
//
// Two things are kept:
// - Tasks: anything that takes a while (a backup, an upload, Auto-Crop, an export). `task(label)` starts one;
//   it's shown once it has run a moment (quick ones never flash up) with a bar (how far, when that's known, or a
//   moving one when it isn't) and ends with a confirmation (✓ what was done) or what went wrong.
// - Saves: every change an app keeps on this phone (localStorage, IndexedDB) and every one sent to Saved Files
//   (Drive). The top bar's Saved pill reads this: Saving…, Saved · time, Syncing…, Synced · time, or Not synced.
//
// Apps don't need to do anything for saves: lib/progress-ui.js watches localStorage, lib/idb.js and
// lib/saved-files.js report theirs. Tasks are for the longer jobs an app runs itself.

const listeners = new Set();
let seq = 0;
const tasks = new Map(); // id → task (running, or finished and still being confirmed)
const recent = []; // finished: [{ id, label, ok, message, at }], newest first, at most 12
const save = { localSeq: 0, localPending: 0, localAt: 0, cloudChecking: 0, cloudPending: 0, cloudAt: 0, cloudError: '', cloudErrorAt: 0, localError: '' };
let raf = 0;

function emit() {
  if (raf) return;
  const run = () => { raf = 0; const snap = snapshot(); for (const f of listeners) { try { f(snap); } catch { /* a listener's own problem */ } } };
  raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame(run) : setTimeout(run, 0);
}
/** Called with a snapshot whenever something changes (at most once a frame). → unsubscribe. */
export function onProgress(f) { listeners.add(f); f(snapshot()); return () => listeners.delete(f); }

/** The tasks, recent ones and the save state, as they are now. */
export function snapshot() {
  return { tasks: [...tasks.values()].map((t) => ({ ...t })), recent: recent.slice(), save: { ...save, state: saveState() } };
}

/**
 * The pill's state: 'saving' (on this phone), 'syncing' (to Saved Files), 'error' (the last send to Saved Files
 * failed and nothing has gone since), 'synced' (sent to Saved Files after the last change here), 'saved' (kept on
 * this phone), or 'idle' (nothing changed yet this visit: everything's as it was kept).
 */
export function saveState(s = save) {
  if (s.cloudPending) return 'syncing';
  if (s.localPending) return 'saving';
  if (s.cloudChecking) return 'checking';
  if (s.localError) return 'error';
  if (s.cloudError && s.cloudErrorAt >= s.cloudAt) return 'error';
  if (s.cloudAt && s.cloudAt >= s.localAt - 1500) return 'synced';
  if (s.localAt) return 'saved';
  return 'idle';
}

// ---- saves ----
/** A change being kept on this phone: → done(ok = true, error). */
export function localSave() {
  save.localPending++; emit(); let over = false;
  return (ok = true, error = '') => {
    if (over) return; over = true; save.localPending = Math.max(0, save.localPending - 1);
    if (ok) { save.localAt = Date.now(); save.localSeq++; save.localError = ''; } else save.localError = String(error || 'Couldn\'t save on this phone');
    emit();
  };
}
/** A change kept on this phone, already done (a localStorage write). */
export function localSaved() { save.localAt = Date.now(); save.localSeq++; save.localError = ''; emit(); }
/** A change that couldn't be kept on this phone (storage full…). */
export function localFailed(error) { save.localError = String(error?.message ?? error ?? 'Couldn\'t save on this phone'); emit(); }
/** A send to Saved Files: → done(ok = true, error). */
export function cloudSave() {
  save.cloudPending++; emit(); let over = false;
  return (ok = true, error = '') => {
    if (over) return; over = true; save.cloudPending = Math.max(0, save.cloudPending - 1);
    if (ok) { save.cloudAt = Date.now(); save.cloudError = ''; } else { save.cloudError = String(error?.message ?? error ?? 'Couldn\'t reach Saved Files'); save.cloudErrorAt = Date.now(); }
    emit();
  };
}

/**
 * A look at Saved Files (a list, a download, a check-in when an app opens): only the pill shows it (Checking…, in
 * yellow), never a card. A read that fails isn't a change not sent, so it leaves Synced / Not synced as they were.
 */
export function cloudCheck() {
  save.cloudChecking++; emit(); let over = false;
  return () => { if (over) return; over = true; save.cloudChecking = Math.max(0, save.cloudChecking - 1); emit(); };
}

// ---- tasks ----
let group = null; // the task an app is running now: smaller steps under it (an upload) show as its detail

/**
 * Start something that takes a while. label: what it is ("Backing up your notes"). opts: total (steps, when known),
 * detail, confirm (show a ✓ when it ends even if it was quick: true for what you asked for; false for background
 * reads), minor (a step that only shows as the running task's detail, and not at all when none runs), cancel (a
 * function: shows ✕).
 * → { id, step(n, detail, total?), progress(fraction, detail), detail(text), done(message), fail(error) }
 */
export function task(label, { total = 0, detail = '', confirm = true, minor = false, cancel = null } = {}) {
  if (minor && group && tasks.has(group.id)) {
    const parent = group; const before = parent.detail;
    parent.detail = detail || label; emit();
    const back = () => { if (tasks.has(parent.id)) { parent.detail = before; emit(); } };
    return { id: 0, step: () => {}, progress: () => {}, detail: (t) => { parent.detail = t; emit(); }, done: back, fail: back, minor: true };
  }
  // (A step with no job of yours running (Saved Files' own uploads and check-ins): no card; the pill shows it.)
  if (minor) return { id: 0, step: () => {}, progress: () => {}, detail: () => {}, done: () => {}, fail: () => {}, minor: true };
  const id = ++seq;
  const t = { id, label: String(label), detail: String(detail), total, done: 0, fraction: null, state: 'running', message: '', started: Date.now(), ended: 0, confirm, cancel: typeof cancel === 'function', minor };
  tasks.set(id, t); if (!minor) group = t; emit();
  const finish = (ok, message) => {
    if (t.state !== 'running') return;
    t.state = ok ? 'done' : 'failed'; t.message = String(message ?? ''); t.ended = Date.now();
    if (ok) t.fraction = 1;
    if (group === t) group = [...tasks.values()].reverse().find((x) => x !== t && x.state === 'running' && !x.minor) ?? null;
    recent.unshift({ id, label: t.label, ok, message: t.message, at: t.ended }); recent.length = Math.min(recent.length, 12);
    emit();
    // (Kept a moment for its ✓ or ✕ to be read; a failure longer.)
    setTimeout(() => { tasks.delete(id); emit(); }, ok ? 2600 : 9000);
  };
  const api = {
    id,
    step(n, d, total) { if (total) t.total = total; t.done = n; if (t.total) t.fraction = Math.max(0, Math.min(1, n / t.total)); if (d != null) t.detail = String(d); emit(); },
    progress(f, d) { t.fraction = f == null ? null : Math.max(0, Math.min(1, f)); if (d != null) t.detail = String(d); emit(); },
    detail(d) { t.detail = String(d ?? ''); emit(); },
    done(message = '') { finish(true, message); },
    fail(error) { finish(false, error?.message ?? error ?? 'Something went wrong'); },
  };
  if (cancel) cancels.set(id, () => { try { cancel(); } finally { finish(false, 'Stopped'); } });
  return api;
}
const cancels = new Map();
/** Stop a task that can be stopped (its ✕). */
export function cancelTask(id) { const c = cancels.get(id); cancels.delete(id); c?.(); }
/** Dismiss a finished task now (its ✕ after it failed). */
export function dismissTask(id) { const t = tasks.get(id); if (t && t.state !== 'running') { tasks.delete(id); emit(); } }

/** Run `fn(t)` as a task: done with `doneMessage` (or what fn returns as { message }), or failed with its error. */
export async function withTask(label, fn, { done: doneMessage = '', ...opts } = {}) {
  const t = task(label, opts);
  try {
    const out = await fn(t);
    t.done(typeof doneMessage === 'function' ? doneMessage(out) : doneMessage);
    return out;
  } catch (e) { t.fail(e); throw e; }
}

/** For the tests: forget everything. */
export function _reset() { tasks.clear(); recent.length = 0; group = null; Object.assign(save, { localSeq: 0, localPending: 0, localAt: 0, cloudChecking: 0, cloudPending: 0, cloudAt: 0, cloudError: '', cloudErrorAt: 0, localError: '' }); }
