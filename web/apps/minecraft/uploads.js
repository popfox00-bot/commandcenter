// Minecraft → Behavior Packs → Your own files: a .mcaddon (or .mcpack, or .zip) uploaded from this phone and kept on it
// (IndexedDB), for a pack, the mix, or on its own. A pack's (or the mix's) card then downloads your file instead of
// building its own, until you remove it, so an updated pack sent to you needs no update of the app.
import { idb } from '../../lib/idb.js';

const PREFIX = 'mcupload:';
/** The biggest file kept (a full mix is about 2 MB; this leaves plenty of room). */
export const MAX_BYTES = 50 * 1024 * 1024;
export const ACCEPT = '.mcaddon,.mcpack,.mcworld,.zip';

/** Whether a file looks like a pack: one of those endings, and a zip inside (they all are). → '' or why not. */
export function problemWith(name, bytes) {
  if (!/\.(mcaddon|mcpack|mcworld|zip)$/i.test(name ?? '')) return 'Choose a .mcaddon, .mcpack or .zip file';
  if (!bytes?.byteLength) return 'That file is empty';
  if (bytes.byteLength > MAX_BYTES) return 'That file is too big (50 MB at most)';
  const b = new Uint8Array(bytes, 0, 4); if (!(b[0] === 0x50 && b[1] === 0x4b)) return 'That isn\'t a Minecraft pack (it isn\'t a zip inside)';
  return '';
}
/** Kept for `target` ('mix', a pack's folder name, or 'other:…'): → { name, size, at } (or throws why not). */
export async function keep(target, file) {
  const bytes = await file.arrayBuffer(); const why = problemWith(file.name, bytes); if (why) throw new Error(why);
  const meta = { target, name: file.name, size: bytes.byteLength, at: Date.now() };
  await idb.write(PREFIX + target, { ...meta, bytes });
  return meta;
}
/** One kept file (with its bytes), or undefined. */
export async function kept(target) { const v = await idb.get(PREFIX + target); return v?.bytes ? v : undefined; }
/** Every kept file, without the bytes, newest first. */
export async function keptList() {
  const keys = (await idb.keys()).filter((k) => typeof k === 'string' && k.startsWith(PREFIX)); const out = [];
  for (const k of keys) { const v = await idb.get(k); if (v?.bytes) out.push({ target: v.target, name: v.name, size: v.size, at: v.at }); }
  return out.sort((a, b) => b.at - a.at);
}
export const forget = (target) => idb.del(PREFIX + target);
/** A kept file as a Blob, with its name. */
export const blobOf = (v) => new Blob([v.bytes], { type: 'application/zip' });
export const sizeText = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
export const dateText = (t) => new Date(t).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
