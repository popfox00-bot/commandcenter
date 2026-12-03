// Map Art Builder → 🕘 Recent codes: each code copied is remembered (its commands, the picture's name and the date it
// was uploaded, never the picture itself), on this device and, with Saved Files connected, as a small text file in
// your Drive (Saved Files/Map Art codes, encrypted there when Saved Files is), so your other devices list it too.
// A file is plain text: a few lines about it, then each command on its own line, so it can be read anywhere.

import { store } from '../../lib/dom.js';
import { filesIn } from '../../lib/saved-files.js';

export const KEY = 'cc.mapart.codes';
export const DRIVE_FOLDER = 'Map Art codes';
const MAX = 100;
const CMD = '/mapart:build ';

/** [{ id, name, at (uploaded, ms), saved (ms), pieces: [command text], info, file (Drive name), fileId, synced }], newest first. */
export const list = () => { const v = store.json(KEY, []); return Array.isArray(v) ? v.filter((e) => e && Array.isArray(e.pieces) && e.pieces.length) : []; };
const keep = (v) => { try { store.set(KEY, JSON.stringify(v.slice(0, MAX))); } catch { /* full: kept as it was */ } };
const pad = (n) => String(n).padStart(2, '0');
const stamp = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}${pad(d.getMinutes())}`; };
const tidy = (s) => String(s ?? '').replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[\\/:*?"<>|\n\r]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) || 'Map art';
/** Its file's name: "<name> <upload date and time> <its own short tag>.txt" (the tag: two codes of one upload, say
 * Standard and Large, aren't the same file, as Saved Files replaces a file of the same name). */
export const fileName = (e) => `${tidy(e.name)} ${stamp(e.at)} ${String(e.id ?? '').slice(-4)}.txt`;

/**
 * A code remembered (or, if the same commands are already there, that one moved to the top). `e`: { name, at,
 * pieces (the commands), info (a line about it: size, kinds, placement) }. → the entry.
 */
export function remember(e, now = Date.now()) {
  const pieces = e.pieces.map((p) => (p.startsWith(CMD) ? p : CMD + p)); const sig = pieces.join('\n');
  const v = list(); const had = v.find((x) => x.pieces.join('\n') === sig);
  if (had) { keep([had, ...v.filter((x) => x !== had)]); return had; }
  const entry = { id: `c${now.toString(36)}${Math.random().toString(36).slice(2, 6)}`, name: tidy(e.name), at: e.at ?? now, saved: now, pieces, info: String(e.info ?? ''), synced: false };
  entry.file = fileName(entry);
  keep([entry, ...v]); return entry;
}
/** The entry with these commands, if it's been saved (null if not). */
export function find(pieces) { const sig = pieces.map((p) => (p.startsWith(CMD) ? p : CMD + p)).join('\n'); return list().find((x) => x.pieces.join('\n') === sig) ?? null; }
/** One forgotten here. → the entry (or null). */
export function forget(id) { const v = list(); const e = v.find((x) => x.id === id) ?? null; keep(v.filter((x) => x.id !== id)); return e; }

/** An entry as its file's text. */
export function toText(e) {
  const d = new Date(e.at);
  return [`Map Art code: ${e.name}`, `Uploaded: ${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`, e.info ? `About: ${e.info}` : null,
    `Paste ${e.pieces.length === 1 ? 'this command' : `each of these ${e.pieces.length} commands (any order)`} into Minecraft's chat, with the Map Art (codes) add-on on the world:`, '', ...e.pieces, ''].filter((x) => x !== null).join('\n');
}
/** A file's text read back: { name, at, info, pieces } (null if it has no commands). */
export function fromText(text, file = '') {
  const lines = String(text ?? '').split(/\r?\n/).map((l) => l.trim());
  const pieces = lines.filter((l) => l.startsWith(CMD)); if (!pieces.length) return null;
  const name = lines.find((l) => l.startsWith('Map Art code: '))?.slice(14) || tidy(file);
  const m = lines.find((l) => l.startsWith('Uploaded: '))?.match(/(\d{4})-(\d\d)-(\d\d) (\d\d):(\d\d)/);
  const at = m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]).getTime() : Date.now();
  return { name, at, info: lines.find((l) => l.startsWith('About: '))?.slice(7) ?? '', pieces };
}

/**
 * This device's codes and Drive's brought together (`api`: a Saved Files client, encrypted where Saved Files is):
 * each not yet in Drive sent there; each in Drive not here brought here. → { sent, got }. Throws when it can't
 * (offline, locked): the codes stay here and go next time.
 */
export async function sync(api) {
  let sent = 0; let got = 0;
  for (const e of list().filter((x) => !x.synced)) {
    const f = await api.upload(new File([toText(e)], e.file, { type: 'text/plain' }), 'Map Art Builder', DRIVE_FOLDER);
    keep(list().map((x) => (x.id === e.id ? { ...x, synced: true, fileId: f?.id ?? x.fileId } : x))); sent++;
  }
  {
    const files = await filesIn(api, DRIVE_FOLDER);
    const known = new Set(list().map((x) => x.file));
    for (const f of files) {
      if (!/\.txt$/i.test(f.name) || known.has(f.name)) continue;
      const e = fromText(await (await api.download(f.id)).text(), f.name); if (!e) continue;
      const entry = { id: `d${f.id}`, ...e, saved: e.at, file: f.name, fileId: f.id, synced: true };
      keep([...list(), entry].sort((a, b) => b.at - a.at)); got++;
    }
  }
  return { sent, got };
}
/** One deleted here and (with `api`) its file in Drive too (to Drive's trash). */
export async function remove(id, api = null) {
  const e = forget(id);
  if (e?.fileId && api) await api.remove(e.fileId).catch(() => {});
  return e;
}
