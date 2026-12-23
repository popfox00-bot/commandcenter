// A reader for ZIM files (Kiwix's format for offline libraries: https://wiki.openzim.org/wiki/ZIM_file_format), on any
// Blob or File: only the pieces asked for are read (a few bytes for an index entry, one cluster for an article), so a
// library of hundreds of MB opens at once on a phone. Entries found by path (binary search of the path list) or by
// title (title prefix, from the front-articles title list where the file has one); clusters uncompressed (none, or
// Zstandard, which every Kiwix file made since 2021 uses; the older xz isn't read). Works in browsers and Node.

import { decompress as zstd } from '../vendor/fzstd/fzstd.mjs';

const dec = new TextDecoder();

/** Opens a ZIM. `blob`: a Blob or File. → a reader (see the methods below), or throws if it isn't a ZIM. */
export async function openZim(blob) {
  const read = async (pos, len) => new Uint8Array(await blob.slice(Number(pos), Number(pos) + len).arrayBuffer());
  const h = new DataView((await read(0, 80)).buffer);
  if (h.getUint32(0, true) !== 72173914) throw new Error('That isn\'t a ZIM file.');
  const u64 = (dv, o) => Number(dv.getBigUint64(o, true));
  const head = {
    major: h.getUint16(4, true), minor: h.getUint16(6, true), entryCount: h.getUint32(24, true), clusterCount: h.getUint32(28, true),
    pathPtrPos: u64(h, 32), titlePtrPos: u64(h, 40), clusterPtrPos: u64(h, 48), mimeListPos: u64(h, 56), mainPage: h.getUint32(64, true), checksumPos: u64(h, 72),
  };
  // The MIME types: zero-terminated strings, ended by an empty one.
  const mimeRaw = await read(head.mimeListPos, Math.min(4096, head.pathPtrPos - head.mimeListPos || 4096));
  const mimes = []; for (let i = 0, s = 0; i < mimeRaw.length; i++) if (!mimeRaw[i]) { if (i === s) break; mimes.push(dec.decode(mimeRaw.subarray(s, i))); s = i + 1; }

  const direntCache = new Map(); const clusterCache = new Map();
  const pathPtr = async (i) => u64(new DataView((await read(head.pathPtrPos + i * 8, 8)).buffer), 0);
  const clusterPtr = async (i) => (i >= head.clusterCount ? head.checksumPos : u64(new DataView((await read(head.clusterPtrPos + i * 8, 8)).buffer), 0));
  /** The entry (directory entry) at a file position. */
  async function direntAt(pos) {
    if (direntCache.has(pos)) return direntCache.get(pos);
    let buf = await read(pos, 512);
    const dv = new DataView(buf.buffer);
    const mime = dv.getUint16(0, true); const ns = String.fromCharCode(buf[3]);
    const redirect = mime === 0xffff; const extra = redirect ? 12 : (mime === 0xfffe || mime === 0xfffd ? 8 : 16);
    // (Path and title: two zero-terminated strings after the fixed part; read more when they're long.)
    let end1 = buf.indexOf(0, extra); let end2 = end1 < 0 ? -1 : buf.indexOf(0, end1 + 1);
    if (end2 < 0) { buf = await read(pos, 8192); end1 = buf.indexOf(0, extra); end2 = buf.indexOf(0, end1 + 1); }
    const path = dec.decode(buf.subarray(extra, end1)); const title = dec.decode(buf.subarray(end1 + 1, end2)) || path;
    const e = { ns, path, title, mime: redirect ? 'redirect' : mimes[mime] ?? '', redirect, redirectIndex: redirect ? dv.getUint32(8, true) : -1,
      cluster: redirect ? -1 : dv.getUint32(8, true), blob: redirect ? -1 : dv.getUint32(12, true) };
    direntCache.set(pos, e); if (direntCache.size > 4000) direntCache.delete(direntCache.keys().next().value);
    return e;
  }
  const entryAt = async (i) => direntAt(await pathPtr(i));

  /** A cluster, uncompressed: { data, offsets (blob n is data[offsets[n] .. offsets[n + 1]]) }. */
  async function cluster(n) {
    if (clusterCache.has(n)) return clusterCache.get(n);
    const start = await clusterPtr(n); const end = await clusterPtr(n + 1);
    const raw = await read(start, end - start);
    const kind = raw[0] & 0x0f; const extended = (raw[0] & 0x10) !== 0;
    let data;
    if (kind === 0 || kind === 1) data = raw.subarray(1);
    else if (kind === 5) data = zstd(raw.subarray(1));
    else throw new Error('This library uses an older compression (xz) that the phone reader doesn\'t open. Read it on the drive, or download a newer version.');
    const dv = new DataView(data.buffer, data.byteOffset, data.byteLength); const w = extended ? 8 : 4;
    const first = extended ? u64(dv, 0) : dv.getUint32(0, true); const count = first / w;
    const offsets = new Array(count); for (let i = 0; i < count; i++) offsets[i] = extended ? u64(dv, i * 8) : dv.getUint32(i * 4, true);
    const c = { data, offsets };
    clusterCache.set(n, c); if (clusterCache.size > 8) clusterCache.delete(clusterCache.keys().next().value);
    return c;
  }
  /** An entry's content (redirects followed): { entry, bytes, mime }. */
  async function content(e) {
    for (let hops = 0; e?.redirect && hops < 10; hops++) e = await entryAt(e.redirectIndex);
    if (!e || e.redirect) throw new Error('A redirect loop in the library.');
    const c = await cluster(e.cluster);
    return { entry: e, mime: e.mime, bytes: c.data.subarray(c.offsets[e.blob], c.offsets[e.blob + 1]) };
  }
  /** The index of the entry at `ns` + `path` (binary search of the path list), or -1. */
  async function findIndex(ns, path) {
    const key = `${ns}/${path}`; let lo = 0; let hi = head.entryCount - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1; const e = await entryAt(mid); const k = `${e.ns}/${e.path}`;
      if (k === key) return mid; if (k < key) lo = mid + 1; else hi = mid - 1;
    }
    return -1;
  }
  /** An entry by its path (content namespace "C" in new files, "A" in old ones), or null. */
  async function get(path) {
    for (const ns of head.minor >= 1 ? ['C'] : ['A', '-', 'I']) { const i = await findIndex(ns, path); if (i >= 0) return entryAt(i); }
    return null;
  }
  const meta = async (name) => { const i = await findIndex('M', name); return i < 0 ? '' : dec.decode((await content(await entryAt(i))).bytes); };

  // Title search: the front articles' title list (X/listing/titleOrdered/v1: entry indexes in title order) where the
  // file has one; else the whole title pointer list (header), content entries only.
  let titleList = null;
  async function titles() {
    if (titleList) return titleList;
    const i = await findIndex('X', 'listing/titleOrdered/v1');
    if (i >= 0) { const b = (await content(await entryAt(i))).bytes; titleList = { kind: 'v1', count: b.length / 4, at: async (k) => new DataView(b.buffer, b.byteOffset + k * 4, 4).getUint32(0, true) }; }
    else titleList = { kind: 'all', count: head.entryCount, at: async (k) => new DataView((await read(head.titlePtrPos + k * 4, 4)).buffer).getUint32(0, true) };
    return titleList;
  }
  /** Articles whose titles start with `q` (any case): [{ path, title, mime }], up to `limit`. */
  async function searchTitles(q, limit = 20) {
    const t = await titles(); const want = q.trim().toLowerCase(); if (!want) return [];
    const ns = head.minor >= 1 ? 'C' : 'A';
    const keyAt = async (k) => { const e = await entryAt(await t.at(k)); return [t.kind === 'all' ? e.ns : ns, e.title.toLowerCase(), e]; };
    // (Lower bound of the prefix; titles are sorted by their exact bytes, so a case-blind match also scans a little.)
    let lo = 0; let hi = t.count;
    while (lo < hi) { const mid = (lo + hi) >> 1; const [n, title] = await keyAt(mid); if (n < ns || (n === ns && title < want)) lo = mid + 1; else hi = mid; }
    const out = [];
    for (let k = Math.max(0, lo - 50); k < t.count && out.length < limit && k < lo + 400; k++) {
      const [n, title, e] = await keyAt(k);
      if (n === ns && title.startsWith(want) && !e.redirect && /html/.test(e.mime) && !out.some((o) => o.path === e.path)) out.push({ path: e.path, title: e.title, mime: e.mime });
    }
    return out;
  }
  /** The main page's entry. */
  const mainPage = async () => (head.mainPage === 0xffffffff ? null : entryAt(head.mainPage));
  /** A random article. */
  async function random() {
    const t = await titles();
    for (let tries = 0; tries < 20; tries++) { const e = await entryAt(await t.at(Math.floor(Math.random() * t.count))); if (/html/.test(e.mime) && (head.minor < 1 || e.ns === 'C')) return e; }
    return mainPage();
  }

  return { head, mimes, entryAt, get, content, meta, searchTitles, mainPage, random, title: () => meta('Title') };
}

/** A path inside a ZIM resolved against the page it's on: "../images/a.png" from "wiki/Burns" → "images/a.png". */
export function resolvePath(from, href) {
  const clean = href.split('#')[0].split('?')[0]; if (!clean) return '';
  const parts = clean.startsWith('/') ? [] : from.split('/').slice(0, -1);
  for (const p of clean.split('/')) { if (p === '..') parts.pop(); else if (p && p !== '.') parts.push(p); }
  try { return decodeURIComponent(parts.join('/')); } catch { return parts.join('/'); }
}
