// Downloads: pieces of screen shared by the link view, the queue and History: a download's progress
// bar, Save to phone, its fingerprint, a part picker, the check's verdict.

import { el, fill } from '../../lib/dom.js';
import { shareFiles, canShareFiles, downloadBlob, formatBytes } from '../../lib/files.js';
import { noteError } from '../../lib/diag.js';
import { sameFingerprint } from '../../lib/sha256.js';
import { formatTime, minuteMarks, uniqueFiles, saveBatches, SAVE_LIMIT, partsFor, partBounds } from '../../tools/download/download-core.js';
import { planPart } from '../../tools/download/mp4.js';
import { blobSource } from '../../tools/download/media-info.js';

/** A download's progress bar and its line ("45% · 120 MB of 340 MB · 3.1 MB/s · 1:10 left"). */
export function progressBar(jobs) {
  const bar = el('div', { class: 'progress-bar' });
  const label = el('span', { class: 'small muted progress-label' });
  const node = el('div', { class: 'progress' }, bar, label);
  const update = (job) => {
    const loaded = jobs.loadedOf(job); const total = job.total; const rate = jobs.rateOf(job);
    node.hidden = job.status === 'done';
    bar.style.width = total ? `${Math.min(100, (loaded / total) * 100).toFixed(1)}%` : `${(loaded / (loaded + 20e6)) * 100}%`;
    const of = total ? ` of ${formatBytes(total)}` : '';
    label.textContent = job.status === 'running'
      ? `${total ? `${Math.floor((loaded / total) * 100)}% · ` : ''}${formatBytes(loaded)}${of}${rate ? ` · ${formatBytes(rate)}/s` : ''}${rate && total ? ` · ${formatTime((total - loaded) / rate)} left` : ''}`
      : job.status === 'waiting' ? `Waiting for the other downloads to finish${loaded ? ` · ${formatBytes(loaded)}${of}` : ''}`
        : `${job.status === 'paused' ? 'Paused' : 'Stopped'} · ${formatBytes(loaded)}${of}`;
  };
  return { node, update };
}

/** The buttons for a download in its state (rebuilt only when that changes). */
export function jobButtons(job, jobs, { extra = [] } = {}) {
  const b = [];
  if (job.status === 'running') b.push(el('button', { class: 'btn', text: '⏸ Pause', onclick: () => jobs.pause(job) }));
  if (job.status === 'waiting') b.push(el('button', { class: 'btn', text: '▶ Start now', onclick: () => jobs.resume(job) }), el('button', { class: 'btn ghost', text: '⏸ Hold', onclick: () => jobs.pause(job) }));
  if (job.status === 'paused' || job.status === 'failed') {
    if (!['not-video', 'redirect'].includes(job.code)) b.push(el('button', { class: 'btn primary', text: job.status === 'paused' || (job.loaded && job.ranges) ? '▶ Continue' : '⟳ Try again', onclick: () => jobs.resume(job) }));
    if (job.code === 'blocked' && navigator.onLine) b.push(openInBrowser(job.url));
  }
  // (Saved: the app's copy erased, so there's nothing to save again; said while it goes and once it's done.)
  if (job.status === 'done' && job.saved) b.push(el('span', { class: `small dl-cleared ${job.clearError ? 'warn-text' : 'muted'}`, role: 'status', text: clearedText(job) }));
  else if (job.status === 'done') b.push(el('button', { class: 'btn primary', text: '💾 Save to phone', onclick: () => saveJob(job, jobs) }));
  return [...b, ...extra];
}
export const jobState = (job, jobs) => `${job.status}|${jobs.isLive(job)}|${job.hash}|${job.code ?? ''}|${job.details ? 1 : 0}|${job.saved ? 1 : 0}|${job.cleared ? 1 : job.clearing ? 2 : job.clearError ? 3 : 0}`;
/** A saved download's copy in the app: erased, being erased, or not erased (why). */
export const clearedText = (job) => (job.cleared ? '✓ Saved to the phone · erased from the app' : job.clearError ? `✓ Saved to the phone · ${job.clearError}` : '✓ Saved to the phone · erasing it from the app…');
/** What went wrong, said plainly. */
export const jobMessage = (job) => (job.error ? job.error + (job.code === 'blocked' && job.status === 'failed' ? ' Some sites only let their own pages fetch their videos: open it in the browser and save it from there (Share → Save to Files, or ⋮ → Download).' : '') : '');

/** How long a download (not a share) is given to read the file before it's erased (tests set 0). */
const clearAfter = () => { try { const v = sessionStorage.getItem('cc.download.clearAfter'); return v == null ? 60_000 : Number(v); } catch { return 60_000; } };
/** The size saved in one go (tests set a smaller one, to see parts without 600 MB files). */
const saveLimit = () => { try { return Number(sessionStorage.getItem('cc.download.saveLimit')) || SAVE_LIMIT; } catch { return SAVE_LIMIT; } };

/**
 * A file too big to save in one go, as parts each under the limit: an MP4 cut by time into halves (thirds…), each a
 * video that plays on its own (cut on the phone at key frames, made only when it's saved, straight from storage);
 * any other kind as pieces of the file (to put back together on a computer). → [{ name, label, make() → File }].
 */
export async function partsOf(f, limit = saveLimit()) {
  const n = partsFor(f.size, limit); const base = f.name.replace(/\.[^.]+$/, ''); const ext = (/\.[^.]+$/.exec(f.name) ?? [''])[0];
  const src = blobSource(f);
  try {
    const whole = await planPart(src, 0, 1e9); const b = partBounds(whole.end, n);
    return b.slice(0, n).map((from, k) => ({ name: `${base} (part ${k + 1} of ${n}).mp4`, label: `${formatTime(from)}–${formatTime(b[k + 1])}`, playable: true,
      make: async () => { const p = await planPart(src, from, b[k + 1]); return new File([p.head, ...p.ranges.map((r) => f.slice(r.offset, r.offset + r.length))], `${base} (part ${k + 1} of ${n}).mp4`, { type: 'video/mp4' }); } }));
  } catch {
    const size = Math.ceil(f.size / n);
    return Array.from({ length: n }, (_, k) => ({ name: `${base}${ext}.part${k + 1}of${n}`, label: `${formatBytes(Math.min(size, f.size - k * size))}`, playable: false,
      make: async () => new File([f.slice(k * size, Math.min(f.size, (k + 1) * size))], `${base}${ext}.part${k + 1}of${n}`, { type: 'application/octet-stream' }) }));
  }
}
/** The parts listed, each saved with its own tap (a share sheet each, so the phone never holds too much at once). → whether all were saved. */
function partsSheet(f, parts) {
  return new Promise((resolve) => {
    let saved = 0; const head = el('p', { class: 'small muted' });
    const tell = () => { head.textContent = saved < parts.length ? `${saved} of ${parts.length} saved. Save each part in turn.` : 'All parts saved.'; };
    const rows = parts.map((p, i) => {
      const btn = el('button', { class: 'btn primary', type: 'button', text: '💾 Save', 'aria-label': `Save part ${i + 1}` });
      const row = el('div', { class: 'dl-batch' }, el('div', { class: 'dl-title' }, el('strong', { text: `Part ${i + 1} of ${parts.length}` }), el('span', { class: 'small muted', text: p.label })), btn);
      btn.addEventListener('click', async () => {
        btn.disabled = true; btn.textContent = 'Saving…';
        try {
          const file = await p.make();
          if (canShareFiles([file]) ? await shareFiles([file], file.name) : (downloadBlob(file, file.name), true)) { saved++; btn.textContent = '✓ Saved'; btn.className = 'btn'; row.classList.add('saved'); rows[i + 1]?.querySelector('button')?.focus(); }
          else { btn.disabled = false; btn.textContent = '💾 Save'; }
        } catch (e) { noteError('Downloads: save part', e); btn.disabled = false; btn.textContent = '💾 Try again'; alert(`Couldn't save it: ${e.message}`); }
        tell();
      });
      return row;
    });
    const dlg = el('dialog', { class: 'ed-dialog dl-batches dl-parts' }, el('form', { method: 'dialog', class: 'sheet' },
      el('div', { class: 'card-head' }, el('h2', { text: `Save in ${parts.length} parts` }), el('button', { class: 'icon-btn', 'aria-label': 'Close', text: '✕' })),
      el('p', { class: 'small' , text: `At ${formatBytes(f.size)} it's too big for this phone to save in one go (it would run out of memory), so it's saved as ${parts.length} ${parts[0]?.playable ? `videos, each a part of it that plays on its own` : 'pieces of the file, to put back together on a computer'}.` }),
      head, ...rows, el('button', { class: 'btn ghost block', text: 'Done' })));
    tell();
    dlg.addEventListener('close', () => { dlg.remove(); resolve(saved === parts.length); });
    document.body.append(dlg); dlg.showModal();
  });
}

/** Save to phone: the share sheet (Save Video / Save to Files), or a download; a file too big for one go, in parts. */
export async function saveJob(job, jobs) {
  try {
    const f = await jobs.file(job);
    if (canShareFiles([f]) && f.size > saveLimit()) { if (await partsSheet(f, await partsOf(f))) await jobs.markSaved(job); return; }
    // The share sheet where there is one (cancelled: nothing saved, nothing else done); else a download.
    if (canShareFiles([f])) { if (await shareFiles([f], f.name)) await jobs.markSaved(job); return; }
    downloadBlob(f, f.name);
    // (A download reads the file from storage as it goes: erased a minute later.)
    await jobs.markSaved(job, { after: clearAfter() });
  } catch (e) { noteError('Downloads: save', e); alert(`Couldn't save it: ${e.message}`); }
}

/**
 * Save all: the downloads given, each distinct file once (uniqueFiles), to the phone. A phone's share
 * sheet copies every file it's given, and too many big videos at once make iOS close the app, so
 * they go in small batches (saveBatches): one batch is shared at once; several are listed in a sheet,
 * each saved with its own tap (a share sheet needs a tap of its own), only that batch's files made
 * (straight from storage, no copies). Where there's no share sheet for files, each is downloaded in
 * turn. Resolves how many were saved (counting on, while the batch sheet is open, via `onSaved`).
 */
export async function saveAll(list, jobs, { onSaved = () => {} } = {}) {
  const picked = uniqueFiles(list.filter((j) => j.status === 'done' && !j.saved)).map((p) => ({ ...p, size: p.item.loaded || p.item.total || 0 }));
  if (!picked.length) return 0;
  const done = async (batch, after = 0) => {
    for (const { item } of batch) await jobs.markSaved(item, { after });
    // (The same file downloaded twice counts as saved too.)
    const hashes = new Set(batch.map((p) => p.item.hash).filter(Boolean));
    for (const j of list) if (j.status === 'done' && !j.saved && hashes.has(j.hash)) await jobs.markSaved(j, { after });
  };
  const filesOf = (batch) => Promise.all(batch.map(({ item, name }) => jobs.file(item, name)));
  try {
    // No share sheet for files (a computer): each downloaded in turn, one file made at a time.
    if (!navigator.share || !canShareFiles([new File([new Blob()], 'x.mp4', { type: 'video/mp4' })])) {
      for (const p of picked) { const [f] = await filesOf([p]); downloadBlob(f, f.name); await done([p], clearAfter()); await new Promise((r) => setTimeout(r, 400)); }
      return picked.length;
    }
    // (Tests set a smaller limit, to see batches without 200 MB files.)
    let limit; try { limit = Number(sessionStorage.getItem('cc.download.batchBytes')) || undefined; } catch { /* none */ }
    const batches = saveBatches(picked, limit ? { maxBytes: limit } : {});
    if (batches.length === 1) {
      const files = await filesOf(batches[0]);
      if (files.length === 1 && files[0].size > saveLimit()) { if (!await partsSheet(files[0], await partsOf(files[0]))) return 0; await done(batches[0]); return 1; }
      if (!await shareFiles(files, `${files.length} video${files.length === 1 ? '' : 's'}`)) return 0;
      await done(batches[0]);
      return files.length;
    }
    return await batchSheet(batches, filesOf, done, onSaved);
  } catch (e) { noteError('Downloads: save all', e); alert(`Couldn't save them: ${e.message}`); return 0; }
}

/** The batches listed, each with its own Save (a tap per share sheet); resolves how many were saved when closed. */
function batchSheet(batches, filesOf, done, onSaved) {
  return new Promise((resolve) => {
    let saved = 0; const total = batches.reduce((n, b) => n + b.length, 0);
    const head = el('p', { class: 'small muted' });
    const tellHead = () => { head.textContent = `${saved} of ${total} saved. ${saved < total ? 'Save each batch in turn (a few at a time, so the phone doesn\'t run out of memory).' : 'All saved.'}`; };
    const rows = batches.map((b, i) => {
      const btn = el('button', { class: 'btn primary', type: 'button', text: '💾 Save' });
      const row = el('div', { class: 'dl-batch' },
        el('div', { class: 'dl-title' }, el('strong', { text: `Batch ${i + 1} of ${batches.length}` }), el('span', { class: 'small muted', text: `${b.length} file${b.length === 1 ? '' : 's'} · ${formatBytes(b.reduce((n, p) => n + p.size, 0))} · ${b.map((p) => p.name).join(', ')}` })),
        btn);
      btn.addEventListener('click', async () => {
        btn.disabled = true; btn.textContent = 'Saving…';
        try {
          const files = await filesOf(b);
          // (One file too big for one go: in parts.)
          if (files.length === 1 && files[0].size > saveLimit()) {
            if (await partsSheet(files[0], await partsOf(files[0]))) { await done(b); saved += b.length; onSaved(saved); btn.textContent = '✓ Saved'; btn.className = 'btn'; row.classList.add('saved'); } else { btn.disabled = false; btn.textContent = '💾 Save'; }
            tellHead(); return;
          }
          if (await shareFiles(files, `${files.length} video${files.length === 1 ? '' : 's'}`)) {
            await done(b); saved += b.length; onSaved(saved);
            btn.textContent = '✓ Saved'; btn.className = 'btn'; row.classList.add('saved');
            const next = rows[i + 1]?.querySelector('button'); next?.focus();
          } else { btn.disabled = false; btn.textContent = '💾 Save'; }
        } catch (e) { noteError('Downloads: save batch', e); btn.disabled = false; btn.textContent = '💾 Try again'; alert(`Couldn't save them: ${e.message}`); }
        tellHead();
      });
      return row;
    });
    const dlg = el('dialog', { class: 'ed-dialog dl-batches' }, el('form', { method: 'dialog', class: 'sheet' },
      el('div', { class: 'card-head' }, el('h2', { text: `Save ${total} files` }), el('button', { class: 'icon-btn', 'aria-label': 'Close', text: '✕' })),
      head, ...rows, el('button', { class: 'btn ghost block', text: 'Done' })));
    tellHead();
    dlg.addEventListener('close', () => { dlg.remove(); resolve(saved); });
    document.body.append(dlg); dlg.showModal();
  });
}

/** When the site won't let apps fetch it: open it in the browser (its own tab, nothing of this app sent). */
export function openInBrowser(url) {
  return el('a', { class: 'btn', href: url, target: '_blank', rel: 'noopener noreferrer', referrerpolicy: 'no-referrer', text: '↗ Open in the browser', title: 'Some sites only let their own pages fetch their videos: open it there and save it (Share → Save to Files, or ⋮ → Download).' });
}

/** The fingerprint (short, tap for all of it) and a box to check it against one you have. */
export function fingerprint(hex) {
  const full = el('code', { class: 'dl-hash', text: hex, hidden: true });
  const short = el('button', { class: 'linkish small', text: `🔏 Fingerprint ${hex.slice(0, 8)} ${hex.slice(8, 16)}…`, title: 'SHA-256: tap to show all of it' });
  short.addEventListener('click', () => { full.hidden = !full.hidden; try { navigator.clipboard?.writeText(hex); } catch { /* fine */ } });
  const box = el('input', { type: 'text', class: 'dl-fp-in', placeholder: 'Paste a SHA-256 to check it against', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Fingerprint to check' });
  const out = el('span', { class: 'small' });
  box.addEventListener('input', () => {
    if (!box.value.trim()) { out.textContent = ''; out.className = 'small'; return; }
    const same = sameFingerprint(hex, box.value);
    out.textContent = same ? '✓ Matches: this is the same file' : '✗ Doesn\'t match: not the file it should be (or a different version)';
    out.className = `small ${same ? 'ok-text' : 'warn-text'}`;
  });
  return [short, full, el('div', { class: 'row dl-fp-row' }, box), out];
}

/** From / To (minute marks) and a button. */
export function partPicker(duration, onGo, label) {
  const marks = minuteMarks(duration).map((m) => m.mark);
  const opts = (sel) => [...marks.map((t) => el('option', { value: String(t), text: formatTime(t), selected: t === sel })), el('option', { value: String(duration), text: `${formatTime(duration)} (end)`, selected: sel === duration })];
  const from = el('select', { 'aria-label': 'From' }, ...opts(0).slice(0, -1));
  const to = el('select', { 'aria-label': 'To' }, ...opts(duration));
  const go = el('button', { class: 'btn primary', text: label });
  const note = el('span', { class: 'muted small' });
  const valid = () => { const ok = Number(to.value) > Number(from.value); go.disabled = !ok; note.textContent = ok ? `About ${formatTime(Number(to.value) - Number(from.value))} long. It starts at the key frame at or just before, so it may begin a moment early.` : 'Pick an end after the start.'; };
  from.addEventListener('change', valid); to.addEventListener('change', valid); valid();
  go.addEventListener('click', () => onGo(Number(from.value), Number(to.value)));
  return el('div', { class: 'dl-part' }, el('div', { class: 'row wrap' }, el('label', { class: 'small' }, 'From ', from), el('label', { class: 'small' }, 'to ', to), go), note);
}

/** The check's result: ok / caution / danger, with its notes. */
export function verdict(level, title, notes) {
  return el('div', { class: `qr-verdict ${level}`, role: level === 'ok' ? 'status' : 'alert' },
    el('strong', { text: title }),
    ...notes.map((n) => el('span', { class: 'small' }, el('b', { text: n.title }), n.detail ? ` — ${n.detail}` : '')));
}

export { fill };
