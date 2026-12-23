// 📚 Wiki → 🩺 On this phone: the download worker. A library is written straight into the browser's own private storage
// (OPFS, library/<file>) a piece at a time, never held whole in memory; an interrupted one carries on from where it
// stopped (HTTP Range); every byte goes through SHA-256 as it arrives, and the sum is checked against Kiwix's own
// (<url>.sha256) at the end. A .zim already on the phone (Files) can be brought in the same way.
// Messages in: { type: 'download', id, file, url, shaUrl } | { type: 'import', id, file, blob } | { type: 'stop', id }.
// Out: { id, type: 'progress', done, total } | { id, type: 'done', sha256, bytes, checked } | { id, type: 'error', message, code }.

import { Sha256 } from '../../lib/sha256.js';

const running = new Map(); // id → AbortController
const CHUNK = 4 * 1024 * 1024;

async function handleFor(file) {
  const root = await navigator.storage.getDirectory();
  const dir = await root.getDirectoryHandle('library', { create: true });
  const fh = await dir.getFileHandle(file, { create: true });
  return fh.createSyncAccessHandle();
}

/** The bytes already there, put through the hash (a resumed download is checked whole). */
function hashExisting(access, hash, upto) {
  const buf = new Uint8Array(CHUNK);
  for (let at = 0; at < upto; at += CHUNK) { const n = access.read(buf, { at }); hash.update(buf.subarray(0, n)); if (n < CHUNK) break; }
}

async function write(id, access, stream, start, total, hash, signal) {
  const reader = stream.getReader(); let at = start; let last = 0;
  signal.addEventListener('abort', () => reader.cancel().catch(() => {}), { once: true });
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    access.write(value, { at }); at += value.length; hash.update(value);
    if (Date.now() - last > 250) { last = Date.now(); postMessage({ id, type: 'progress', done: at, total }); }
  }
  access.flush();
  return at;
}

self.onmessage = async ({ data: m }) => {
  if (m.type === 'stop') { running.get(m.id)?.abort(); return; }
  const ctl = new AbortController(); running.set(m.id, ctl);
  let access;
  try {
    if (!navigator.storage?.getDirectory) throw Object.assign(new Error('This browser can\'t keep library files. Use Safari or Chrome, up to date.'), { code: 'nostore' });
    access = await handleFor(m.file);
    const hash = new Sha256();
    if (m.type === 'import') {
      access.truncate(0);
      const bytes = await write(m.id, access, m.blob.stream(), 0, m.blob.size, hash, ctl.signal);
      postMessage({ id: m.id, type: 'done', sha256: hash.hex(), bytes, checked: false });
      return;
    }
    let have = access.getSize();
    let res = await fetch(m.url, { headers: have ? { Range: `bytes=${have}-` } : {}, signal: ctl.signal });
    if (res.status === 416) { res = null; } // (already whole)
    else if (!res.ok) throw Object.assign(new Error(`The library server answered ${res.status}.`), { code: 'http' });
    else if (have && res.status !== 206) { access.truncate(0); have = 0; } // (no resuming from this server: from the start)
    hashExisting(access, hash, have);
    const total = res ? have + Number(res.headers.get('content-length') || 0) : have;
    postMessage({ id: m.id, type: 'progress', done: have, total });
    const bytes = res ? await write(m.id, access, res.body, have, total, hash, ctl.signal) : have;
    if (ctl.signal.aborted) throw Object.assign(new Error('Stopped.'), { code: 'stopped' });
    const sum = hash.hex();
    let want = '';
    try { want = ((await (await fetch(m.shaUrl, { signal: ctl.signal })).text()).match(/^[0-9a-f]{64}/) ?? [''])[0]; } catch { /* no sum to check against */ }
    if (want && want !== sum) { access.truncate(0); throw Object.assign(new Error('The download was damaged (its checksum didn\'t match), so it was removed. Try again.'), { code: 'checksum' }); }
    postMessage({ id: m.id, type: 'done', sha256: sum, bytes, checked: !!want });
  } catch (e) {
    const code = e.code ?? (e.name === 'AbortError' ? 'stopped' : e instanceof TypeError ? 'network' : 'error');
    postMessage({ id: m.id, type: 'error', code, message: code === 'stopped' ? 'Stopped: tap Download to carry on.' : e.message });
  } finally {
    try { access?.close(); } catch { /* closed */ }
    running.delete(m.id);
  }
};
