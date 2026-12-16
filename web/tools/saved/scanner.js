// Saved Files → 🔎 Scan for characters: a batch of files read for faces (a photo once; a video at many stills
// from all through it), each face compared with the Socials accounts' faces (their profile photos' and posts',
// socials-faces.js), and who it might be suggested, with how sure, the face beside the account's photo and the
// file's own pictures to check by. You say yes ("It's them") or no to each: a yes puts the file on that account
// in Socials as a draft (waiting for you to share it there) and marks the file matched (a 👤 on its row, and a
// filter by person). Files saved from the phone are scanned as they're saved. All on this phone: each file is
// downloaded from your Drive as when it's opened, and read here; nothing else leaves the phone.

import { idb } from '../../lib/idb.js';

// (Lists read to be changed and written back are read strictly (`{ strict: true }`): a read that failed (the
// phone's database connection lost) throws, never an empty list that would be written over the real one.)
const getList = (k, strict) => (strict ? idb.read(k) : idb.get(k));
import { el, fill } from '../../lib/dom.js';

const MATCHES = 'cc.saved.matches';

/** How sure a match is, from its distance (under 0.5 counts): 0.25 or closer ~100%, 0.5 ~50%. */
export const sureOf = (d) => Math.max(1, Math.min(99, Math.round(100 - Math.max(0, d - 0.25) * 200)));

/** How close a face is to an account's faces (`known`: [{ id, d }]): its smallest distance, or Infinity. */
export const distanceTo = (d, id, known) => (known ?? []).reduce((m, k) => (k.id === id ? Math.min(m, near(d, k.d)) : m), Infinity);
/** The account a face is closest to (under 0.5): { id, distance } or null. */
export const closestTo = (d, known) => (known ?? []).reduce((b, k) => { const x = near(d, k.d); return x < 0.5 && (!b || x < b.distance) ? { id: k.id, distance: x } : b; }, null);

/** The kept matches: [{ fileId, name, accountId, handle, sure, at }], newest first. */
export async function listMatches({ strict = false } = {}) { const v = await getList(MATCHES, strict); return Array.isArray(v) ? v : []; }
/** A match kept (once per file and account). */
export async function keepMatch(m) {
  const list = (await listMatches({ strict: true })).filter((x) => !(x.fileId === m.fileId && x.accountId === m.accountId));
  const next = [{ ...m, at: Date.now() }, ...list]; await idb.set(MATCHES, next);
  await dropMaybe(m.fileId, m.accountId).catch(() => {}); await dropRescan(m.fileId).catch(() => {}); return next;
}
/**
 * ? Maybe: a suggestion you weren't sure of, kept to look at again later (⚙ Character matches → Maybe), there to say
 * Yes or No, or to scan its file again: [{ fileId, name, accountId, handle, sure, d, crop: { buf, type }, at }],
 * newest first. A Yes or a No on it anywhere takes it off.
 */
const MAYBES = 'cc.saved.maybes';
export async function listMaybes({ strict = false } = {}) { const v = await getList(MAYBES, strict); return Array.isArray(v) ? v : []; }
export async function keepMaybe(m) {
  const list = (await listMaybes({ strict: true })).filter((x) => !(x.fileId === m.fileId && x.accountId === m.accountId));
  let crop = null; try { crop = m.crop ? { buf: await m.crop.arrayBuffer(), type: m.crop.type || 'image/jpeg' } : null; } catch { /* none */ }
  const next = [{ fileId: m.fileId, name: m.name, accountId: m.accountId, handle: m.handle, sure: m.sure, d: m.d ?? null, crop, at: Date.now() }, ...list].slice(0, 500);
  await idb.set(MAYBES, next); return next;
}
export async function dropMaybe(fileId, accountId) {
  const list = await listMaybes({ strict: true }); const next = list.filter((x) => !(x.fileId === fileId && x.accountId === accountId));
  if (next.length !== list.length) await idb.set(MAYBES, next); return next;
}
export async function dropMatch(fileId, accountId) { const next = (await listMatches({ strict: true })).filter((x) => !(x.fileId === fileId && x.accountId === accountId)); await idb.set(MATCHES, next); return next; }

/** Whether a listed file can be scanned (a photo or a video). */
export const scannable = (f) => !f.folder && !f.locked && (/^(image|video)\//.test(f.type ?? '') || /\.(jpe?g|png|heic|webp|gif|mov|mp4|m4v|webm)$/i.test(f.name ?? ''));
const isVideo = (f) => /^video\//.test(f.type ?? '') || /\.(mov|mp4|m4v|webm)$/i.test(f.name ?? '');

/**
 * The Socials accounts' faces to match against (their profile photos' and their posts', socials-faces.js):
 * { known: [{ id, d }], accounts: [{ id, handle, avatar }] }. Socials' data is encrypted: it must be unlocked
 * in this session (throws 'locked' if it isn't). Faces read for the first time are kept with Socials.
 */
export async function knownAccounts() {
  const S = await import('../../apps/socials/socials-store.js');
  if (await S.dataEncrypted() && !(await S.dataKey())) throw Object.assign(new Error('Socials is locked.'), { locked: true });
  const F = await import('../../apps/socials/socials-faces.js'); const { setFace } = await import('../../apps/socials/socials-core.js');
  const { state } = await S.loadState(); let changed = false;
  for (const a of state.accounts ?? []) {
    if (!a.avatar || (a.face && a.faceOf === a.avatarId)) continue;
    try { const d = await F.faceOfAvatar(a.avatar); setFace(state, a.id, d); if (d) changed = true; } catch { /* that one */ }
  }
  if (await F.fillPostFaces(state, { limit: 40 })) changed = true;
  if (changed) await S.saveState(state);
  return { known: F.faceSetsFrom(state), not: F.notFacesFrom(state), accounts: (state.accounts ?? []).map((a) => ({ id: a.id, handle: a.handle, avatar: a.avatar })) };
}

/**
 * The account a scan meant, in Socials as it is now: by its id; else by its handle (the id can change when two
 * devices' Socials are merged, or an account is made again); else, with the face, the account that face matches now.
 * Socials must be unlocked (throws 'Socials is locked.'). → the account, or null.
 */
export async function resolveAccount(state, { id, handle = '', d = null } = {}) {
  const C = await import('../../apps/socials/socials-core.js');
  const byId = id ? C.accountById(state, id) : null; if (byId) return byId;
  const h = String(handle).replace(/^@/, '').toLowerCase();
  const byHandle = h ? (state.accounts ?? []).find((a) => a.handle.toLowerCase() === h) : null; if (byHandle) return byHandle;
  if (Array.isArray(d)) { const F = await import('../../apps/socials/socials-faces.js'); const hit = F.matchFaces([{ d }], F.faceSetsFrom(state), 0.5, { not: F.notFacesFrom(state) })[0]; if (hit) return C.accountById(state, hit.id); }
  return null;
}
async function unlockedState() {
  const S = await import('../../apps/socials/socials-store.js');
  if (await S.dataEncrypted() && !(await S.dataKey())) throw Object.assign(new Error('Socials is locked.'), { locked: true });
  return { S, state: (await S.loadState()).state };
}

/** What you said about a face, learned by that account in Socials (✓: it's them; ✕ `not`: it isn't). */
export async function learn(accountId, d, { not = false, handle = '' } = {}) {
  if (!Array.isArray(d)) return false;
  const C = await import('../../apps/socials/socials-core.js'); const { S, state } = await unlockedState();
  const a = await resolveAccount(state, { id: accountId, handle, d: not ? null : d }); if (!a) return false;
  const changed = C.learnFace(state, a.id, d, { not });
  if (changed) await S.saveState(state);
  return changed;
}
/** The files scanned (by id → when), for the counts in ⚙ Character matches → Stats. */
const SCANNED = 'cc.saved.scanned';
export async function scannedIds({ strict = false } = {}) { const v = await getList(SCANNED, strict); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; }
async function markScanned(ids) { if (!ids.length) return; const m = await scannedIds({ strict: true }); for (const id of ids) m[id] = Date.now(); await idb.set(SCANNED, m); }
/** Whether a file's been scanned (recorded, or scanned before records were kept: its small pictures were made then). */
export async function wasScanned(id, rec = null) { return !!(rec ?? await scannedIds())[id] || !!(await idb.get(`cc.saved.thumb.${id}`)); }
/**
 * The counts: { files (photos and videos in `files`), scanned, unscanned, everScanned (all scans), byAccount:
 * [{ handle, files }] (files identified as each character, the most first), unknown (people not yet identified) }.
 */
export async function scanStats(files = []) {
  const rec = await scannedIds(); const list = files.filter(scannable); let scanned = 0;
  for (const f of list) if (await wasScanned(f.id, rec)) scanned++;
  const by = new Map(); for (const m of await listMatches()) { const set = by.get(m.handle) ?? new Set(); set.add(m.fileId); by.set(m.handle, set); }
  const strangers = (await listStrangers()).filter((g) => !g.hidden);
  return { files: list.length, scanned, unscanned: list.length - scanned, everScanned: Object.keys(rec).length, byAccount: [...by].map(([handle, set]) => ({ handle, files: set.size })).sort((a, b) => b.files - a.files || a.handle.localeCompare(b.handle)), unknown: strangers.length };
}

/** ✕ Not them: never suggested for that file again, and the face learned as not that account. */
const REJECTS = 'cc.saved.rejects';
export async function listRejects({ strict = false } = {}) { const v = await getList(REJECTS, strict); return Array.isArray(v) ? v : []; }
/**
 * To scan again: files where a suggestion was wrong (✕ No), so another look may find who it really is (the ones you
 * said No to are never suggested for that file again): [{ fileId, name, not: [handles], at }], newest first. Off the
 * list once the file's scanned again or a Yes is said for it.
 */
const RESCAN = 'cc.saved.rescan';
export async function listRescan({ strict = false } = {}) { const v = await getList(RESCAN, strict); return Array.isArray(v) ? v : []; }
export async function addRescan(fileId, name, handle = '') {
  const list = await listRescan({ strict: true }); const had = list.find((x) => x.fileId === fileId);
  const entry = { fileId, name: name || had?.name || fileId, not: [...new Set([...(had?.not ?? []), handle].filter(Boolean))], at: Date.now() };
  await idb.set(RESCAN, [entry, ...list.filter((x) => x.fileId !== fileId)].slice(0, 1000));
}
export async function dropRescan(ids) {
  const set = new Set([].concat(ids)); const list = await listRescan({ strict: true }); const next = list.filter((x) => !set.has(x.fileId));
  if (next.length !== list.length) await idb.set(RESCAN, next);
}
export async function rejectMatch(fileId, accountId, d = null, { name = '', handle = '' } = {}) {
  await addRescan(fileId, name, handle).catch(() => {});
  const list = (await listRejects({ strict: true })).filter((x) => !(x.fileId === fileId && x.accountId === accountId));
  await idb.set(REJECTS, [{ fileId, accountId, at: Date.now() }, ...list].slice(0, 2000));
  await dropMaybe(fileId, accountId).catch(() => {});
  if (d) await learn(accountId, d, { not: true }).catch(() => false);
}

// ---- Unknown people: faces matched to none of your accounts, grouped across scans (one group a person: each
// face joins the group with a face closest to it, under 0.45 apart), each face once per file. A group can be
// made a Socials account (its clearest face the profile photo; its files matched to it), or set aside ("Not
// someone": its faces keep joining it, hidden). Kept on this phone (Saved Files' storage, as the files' small
// pictures are).
const STRANGERS = 'cc.saved.strangers';
const near = (a, b) => { let t = 0; for (let i = 0; i < 128; i++) { const x = a[i] - b[i]; t += x * x; } return Math.sqrt(t); };
/** The groups: [{ id, faces: [{ d, fileId, name, size, crop: { buf, type } }], hidden, at }], the most files first. */
export async function listStrangers({ strict = false } = {}) { const v = await getList(STRANGERS, strict); return (Array.isArray(v) ? v : []).sort((a, b) => b.faces.length - a.faces.length || b.at - a.at); }
/** Unknown faces (from scanFiles' results) added to the groups. */
export async function addStrangers(results) {
  const groups = await listStrangers({ strict: true }); let changed = false;
  for (const r of results) for (const u of r.unknown ?? []) {
    let best = null; let bd = 0.45;
    for (const g of groups) for (const f of g.faces) { const x = near(u.d, f.d); if (x < bd) { bd = x; best = g; } }
    const face = { d: u.d, fileId: r.f.id, name: r.f.name, size: u.size, crop: u.crop ? { buf: await u.crop.arrayBuffer(), type: 'image/jpeg' } : null };
    if (best) {
      const same = best.faces.findIndex((f) => f.fileId === r.f.id);
      if (same >= 0) { if ((best.faces[same].size ?? 0) < u.size) { best.faces[same] = face; changed = true; } continue; }
      best.faces.push(face); best.faces = best.faces.slice(-40); best.at = Date.now();
    } else groups.push({ id: `u${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, faces: [face], hidden: false, at: Date.now() });
    changed = true;
  }
  if (changed) await idb.set(STRANGERS, groups.slice(0, 300));
  return changed;
}
const keepStrangers = (groups) => idb.set(STRANGERS, groups);
/** A group set aside (its faces keep joining it, not shown) or brought back. */
export async function hideStranger(id, hidden = true) { await keepStrangers((await listStrangers({ strict: true })).map((g) => (g.id === id ? { ...g, hidden } : g))); }
/** The clearest face of a group (the biggest). */
export const bestFace = (g) => g.faces.reduce((a, b) => ((b.size ?? 0) > (a.size ?? 0) && b.crop ? b : a), g.faces.find((f) => f.crop) ?? g.faces[0]);

/**
 * A group made a Socials account: its clearest face its profile photo (and its face), the group's other faces
 * learned as it; each of its files matched to it. `kind`: 'friend' or 'celebrity'. Resolves to { id, handle }.
 */
export async function strangerToAccount(groupId, { handle, name = '', kind = 'friend' }) {
  const g = (await listStrangers()).find((x) => x.id === groupId); if (!g) throw new Error('That group is gone.');
  const S = await import('../../apps/socials/socials-store.js'); const C = await import('../../apps/socials/socials-core.js');
  const { state } = await S.loadState();
  const problem = C.handleProblem(state, handle); if (problem) throw new Error(problem);
  const best = bestFace(g);
  const a = C.addAccount(state, { handle, name, kind, avatar: best.crop ? new Blob([best.crop.buf], { type: best.crop.type }) : null });
  if (a.avatarId) C.setFace(state, a.id, best.d);
  for (const f of g.faces) if (f !== best) C.learnFace(state, a.id, f.d);
  await S.saveState(state);
  const files = [...new Map(g.faces.map((f) => [f.fileId, f.name])).entries()];
  for (const [fileId, fname] of files) await keepMatch({ fileId, name: fname, accountId: a.id, handle: a.handle, sure: 100 });
  await keepStrangers((await listStrangers({ strict: true })).filter((x) => x.id !== groupId));
  return { id: a.id, handle: a.handle, files: files.map(([id, n]) => ({ id, name: n })) };
}

/**
 * A group identified as one of your Socials accounts (who it's supposed to be): its faces learned as that account
 * (later scans know them), each of its files matched to it, the group gone from Unknown people. → { id, handle, files }.
 */
export async function strangerToExisting(groupId, accountId) {
  const g = (await listStrangers()).find((x) => x.id === groupId); if (!g) throw new Error('That group is gone.');
  const C = await import('../../apps/socials/socials-core.js'); const { S, state } = await unlockedState();
  const a = await resolveAccount(state, { id: accountId }); if (!a) throw new Error('That account isn\'t in Socials any more.');
  for (const f of g.faces) C.learnFace(state, a.id, f.d);
  await S.saveState(state);
  const files = [...new Map(g.faces.map((f) => [f.fileId, f.name])).entries()];
  for (const [fileId, fname] of files) await keepMatch({ fileId, name: fname, accountId: a.id, handle: a.handle, sure: 100 });
  await keepStrangers((await listStrangers({ strict: true })).filter((x) => x.id !== groupId));
  return { id: a.id, handle: a.handle, files: files.map(([id, n]) => ({ id, name: n })) };
}
/** Your Socials accounts to identify someone as: [{ id, handle, name }] (Socials must be unlocked: throws 'locked'). */
export async function accountChoices() {
  const S = await import('../../apps/socials/socials-store.js');
  if (await S.dataEncrypted() && !(await S.dataKey())) throw Object.assign(new Error('Socials is locked.'), { locked: true });
  const { state } = await S.loadState(); return (state.accounts ?? []).map((a) => ({ id: a.id, handle: a.handle, name: a.name ?? '' })).sort((a, b) => a.handle.localeCompare(b.handle));
}

/**
 * Socials unlocked here with Face ID (its passkey), as Socials itself does: { ok } or { ok: false, reason }. A
 * passkey that gives the password back unlocks Socials' data; one that can't works only once the data's been
 * unlocked in this session (else the password, once).
 */
export async function unlockSocialsFaceId() {
  const P = await import('../../lib/passkey.js'); const S = await import('../../apps/socials/socials-store.js'); const { makeLock } = await import('../../lib/hidden-lock.js');
  if (!P.hasPasskey('socials')) return { ok: false, reason: 'Face ID isn\'t set up for Socials (Socials → Settings → Face ID).' };
  const r = await P.usePasskey('socials'); if (!r.ok) return { ok: false, reason: r.reason || 'Face ID didn\'t work.' };
  if (r.secret) { if (!(await S.unlockData(r.secret))) return { ok: false, reason: 'Face ID\'s saved password no longer unlocks Socials: enter the password.' }; }
  else if (await S.dataEncrypted() && !(await S.dataKey())) return { ok: false, reason: 'This Face ID can\'t unlock Socials\' data on this phone: enter the password (once a session).' };
  makeLock('cc.socials.lock', 'cc.socials.open').openWithPasskey();
  return { ok: true };
}
/** The form that unlocks Socials (Face ID when it's set up, or the password); `then()` once it's open. */
export function unlockForm(then, { note = 'Socials\' accounts are encrypted on this phone: unlock Socials to compare faces with them (until the app is closed).' } = {}) {
  const pw = el('input', { type: 'password', class: 'sc-pw', autocomplete: 'current-password', 'aria-label': 'Socials password' });
  const err = el('p', { class: 'small bad-text', role: 'alert' });
  const ok = el('button', { type: 'submit', class: 'btn primary', text: 'Unlock' });
  const face = el('button', { type: 'button', class: 'btn sc-faceid', text: '🔓 Use Face ID', hidden: true, onclick: async () => { face.disabled = true; err.textContent = ''; const r = await unlockSocialsFaceId().catch((e) => ({ ok: false, reason: e.message })); face.disabled = false; if (r.ok) then(); else err.textContent = r.reason; } });
  import('../../lib/passkey.js').then((P) => { face.hidden = !P.hasPasskey('socials'); }).catch(() => {});
  const form = el('form', { class: 'sc-unlock' }, el('p', { class: 'small', text: note }), face, pw, ok, err);
  form.addEventListener('submit', async (e) => { e.preventDefault(); ok.disabled = true; err.textContent = ''; const good = await unlockSocials(pw.value).catch(() => false); ok.disabled = false; if (good) then(); else err.textContent = 'That password doesn\'t unlock Socials.'; });
  return form;
}

/** Socials unlocked here with its password (for the scanner): true, or false if it's wrong. */
export async function unlockSocials(password) {
  const S = await import('../../apps/socials/socials-store.js'); const { makeLock } = await import('../../lib/hidden-lock.js');
  if (!(await makeLock('cc.socials.lock', 'cc.socials.open').tryPassword(password))) return false;
  return S.unlockData(password);
}

// (Small pictures of a file, kept on this phone so its row and the scan's review show what it is: a photo's
// own, made small; a video's stills from through it (four).)
const THUMB = (id) => `cc.saved.thumb.${id}`;
async function shrink(blob, edge, square = null) {
  const bmp = await createImageBitmap(blob); const W = bmp.width; const H = bmp.height;
  let sx = 0; let sy = 0; let sw = W; let sh = H;
  if (square) { // [x, y, w, h] (0–1): that part, a square around it with some room
    const [x, y, w, h] = square; const side = Math.min(Math.max(w * W, h * H) * 1.5, W, H);
    sx = Math.max(0, Math.min(W - side, (x + w / 2) * W - side / 2)); sy = Math.max(0, Math.min(H - side, (y + h / 2) * H - side / 2)); sw = side; sh = side;
  }
  const k = Math.min(1, edge / Math.max(sw, sh));
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(sw * k)); c.height = Math.max(1, Math.round(sh * k));
  c.getContext('2d').drawImage(bmp, sx, sy, sw, sh, 0, 0, c.width, c.height); bmp.close?.();
  return new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.8));
}
/** A file's small pictures (Blobs; [] if none made yet). */
export async function thumbsOf(id) { const v = await idb.get(THUMB(id)); return Array.isArray(v) ? v.map((p) => new Blob([p.buf], { type: p.type })) : []; }
async function keepThumbs(id, blobs) { if (blobs.length) await idb.set(THUMB(id), await Promise.all(blobs.map(async (b) => ({ buf: await b.arrayBuffer(), type: 'image/jpeg' })))); }

/**
 * Files scanned: each read (`local` (a Map of id → File, just picked) or else `download(id)`), its faces found
 * (a video's at `stills` stills) and matched with `known` ([{ id, d }]; `accounts`: [{ id, handle, avatar }]).
 * Each file's small pictures are kept (thumbsOf). `onProgress({ i, n, name, still, stills })`. Resolves to
 * [{ f, faces, pics: [Blob], hits: [{ id, handle, avatar, distance, sure, crop (the face, a Blob) }], error }]
 * (in the files' order); `cancelled()` stops between files.
 */
export async function scanFiles(files, { download, local = null, known, not = [], accounts = [], stills = 12, onProgress = () => {}, cancelled = () => false }) {
  const { facesIn, matchFaces } = await import('../../apps/socials/socials-faces.js');
  const out = []; const rejects = await listRejects();
  for (const [i, f] of files.entries()) {
    if (cancelled()) break;
    onProgress({ i, n: files.length, name: f.name, still: 0, stills: isVideo(f) ? stills : 1 });
    const faces = []; let error = ''; let pics = [];
    try {
      const file = local?.get(f.id) ?? await download(f.id);
      let shots = [file];
      if (isVideo(f)) { const { videoFrames } = await import('../../apps/socials/socials-editor.js'); shots = await videoFrames(file, { n: stills, edge: 720, wait: 5000 }); }
      for (const [k, s] of shots.entries()) {
        onProgress({ i, n: files.length, name: f.name, still: k + 1, stills: shots.length });
        try { for (const x of await facesIn(s, { thorough: !isVideo(f) })) faces.push({ ...x, shot: s }); } catch { /* that still */ }
      }
      const pick = isVideo(f) ? [0.1, 0.4, 0.65, 0.9].map((q) => shots[Math.min(shots.length - 1, Math.floor(q * shots.length))]).filter((x, j, a) => x && a.indexOf(x) === j) : shots;
      try { pics = await Promise.all(pick.map((b) => shrink(b, isVideo(f) ? 200 : 360))); await keepThumbs(f.id, pics); } catch { pics = []; }
    } catch (e) { error = e.message; }
    const hits = []; const used = new Set();
    // (Nearly them too, marked maybe: a face in a group is often smaller or turned, so a little further off.)
    for (const h of matchFaces(faces, known, 0.5, { not, maybe: 0.08 })) {
      const face = faces[h.face]; used.add(h.face);
      if (rejects.some((x) => x.fileId === f.id && x.accountId === h.id)) continue; // (✕ Not them, said before)
      const a = accounts.find((x) => x.id === h.id);
      let crop = null; try { crop = await shrink(face.shot, 120, face.box); } catch { /* none */ }
      hits.push({ id: h.id, handle: a?.handle ?? '?', avatar: a?.avatar ?? null, distance: h.distance, sure: sureOf(h.distance), crop, d: face.d, ...(h.maybe ? { maybe: true } : {}) });
    }
    // (The faces that are none of your accounts, for Unknown people: each person once (a video shows them many
    // times), their biggest; small, far-off faces left out.)
    const unknown = [];
    for (const [k, face] of faces.entries()) {
      if (used.has(k) || face.size < 0.06 || matchFaces([face], known, 0.5).length) continue;
      const same = unknown.find((u) => near(u.d, face.d) < 0.4);
      if (same && same.size >= face.size) continue;
      let crop = null; try { crop = await shrink(face.shot, 256, face.box); } catch { /* none */ }
      const u = { d: face.d, size: face.size, crop }; if (same) Object.assign(same, u); else unknown.push(u);
    }
    // (Every person in it, once each (their biggest), to single one out when a suggestion's file has several.)
    const all = [];
    for (const face of [...faces].sort((a, b) => b.size - a.size)) {
      if (face.size < 0.03 || all.some((u) => near(u.d, face.d) < 0.4) || all.length >= 8) continue;
      let crop = null; try { crop = await shrink(face.shot, 160, face.box); } catch { /* none */ }
      all.push({ d: face.d, size: face.size, crop });
    }
    out.push({ f, faces: faces.length, pics, hits, unknown, all, error });
  }
  try { await addStrangers(out); } catch { /* kept next time */ }
  try { await markScanned(out.filter((r) => !r.error).map((r) => r.f.id)); } catch { /* counted next time */ }
  try { await dropRescan(out.filter((r) => !r.error).map((r) => r.f.id)); } catch { /* still listed */ }
  return out;
}

/**
 * A file confirmed as an account: put on that account in Socials as a draft (its photo, or the video and a
 * still of it), marked as from Saved Files, waiting for you to look it over and share it there. Several people
 * in one file: the first confirmed has the draft, each one after is added to it as a collaborator (and
 * tagged), as a post with several people in it; asked when it's shared. Socials must be unlocked in this
 * session. `getFile()`: the file (only fetched when a new draft is made). Resolves to { draftId, owner (the
 * draft's account id), collab (true when added to one already there) }.
 */
export async function sendToSocials(accountId, f, getFile, { handle = '', d = null } = {}) {
  const C = await import('../../apps/socials/socials-core.js'); const { S, state } = await unlockedState();
  // (By its id, else its handle, else the account the face matches now: a scan's id can be out of date.)
  const acct = await resolveAccount(state, { id: accountId, handle, d });
  if (!acct) throw new Error(handle ? `@${String(handle).replace(/^@/, '')} isn't in Socials any more (renamed or removed?): scan again to match the face to your accounts now.` : 'That account isn\'t in Socials any more.');
  accountId = acct.id;
  const had = state.posts.find((p) => p.draft && !p.trashed && p.fromSaved?.fileId === f.id);
  if (had) {
    if (had.by !== accountId) {
      C.setCollabs(state, had.id, [...(had.collab ?? []).filter((c) => c.status !== 'declined').map((c) => c.id), accountId]);
      had.tags = [...new Set([...(had.tags ?? []), accountId])]; had.upd = Date.now();
      await S.saveState(state);
    }
    return { draftId: had.id, owner: had.by, collab: had.by !== accountId, accountId };
  }
  const file = await getFile();
  let image = null; let video = null;
  if (isVideo(f)) { const { prepareVideo } = await import('../../apps/socials/socials-editor.js'); const v = await prepareVideo(file); video = v.video; image = v.still; }
  else image = await shrink(file, 1440).catch(() => file);
  const p = C.addPost(state, accountId, { image, video, draft: true });
  p.fromSaved = { fileId: f.id, name: f.name, at: Date.now() };
  await S.saveState(state);
  return { draftId: p.id, owner: accountId, collab: false, accountId };
}

/**
 * Files just saved, scanned at once (from the files picked, nothing downloaded): resolves to the results (as
 * scanFiles) or { locked: true } when Socials is locked (scan them later from 🔎), or [] with nothing to match.
 */
export async function autoScan(saved, local) {
  const todo = saved.filter(scannable); if (!todo.length) return [];
  let k; try { k = await knownAccounts(); } catch (e) { if (e.locked) return { locked: true, files: todo }; return []; }
  if (!k.known.length) return [];
  return scanFiles(todo, { local, download: () => { throw new Error('Not on this phone.'); }, known: k.known, not: k.not, accounts: k.accounts, stills: 8 });
}

/**
 * The scanner, as a dialog over Saved Files: `files` (the folder's), `download(id)`. Pick which, scan, then a
 * yes or no on each suggestion: a yes puts the file on that account in Socials as a draft (to look over and
 * share there) and marks it matched here. `results` (from autoScan): straight to the review. `onChange()`
 * after a yes; `onClose()` once it's closed (its files' new small pictures to show).
 */
export function openScanner(files, { download, results: preset = null, onChange = () => {}, onClose = () => {} }) {
  const list = files.filter(scannable);
  const picked = new Set(list.map((f) => f.id));
  const body = el('div', { class: 'sc-body' });
  const dlg = el('dialog', { class: 'ed-dialog sc-dialog', 'aria-label': 'Scan for characters' }, el('div', { class: 'sheet' },
    el('div', { class: 'row space' }, el('h2', { text: '🔎 Scan for characters' }), el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Close', text: '✕', onclick: () => dlg.close() })), body));
  let stop = false;
  // (The accounts' faces, once read: to match a face singled out in the review.)
  let known = null;
  const getKnown = async () => (known ??= await knownAccounts());
  const urls = []; const url = (b) => { const u = URL.createObjectURL(b); urls.push(u); return u; };
  dlg.addEventListener('close', () => { stop = true; dlg.remove(); for (const u of urls) URL.revokeObjectURL(u); onClose(); });

  // (Only the ones not scanned yet.)
  const unscannedBtn = el('button', { type: 'button', class: 'btn small-btn ghost sc-unscanned', text: 'Not scanned yet', onclick: async () => { const rec = await scannedIds(); picked.clear(); for (const f of list) if (!(await wasScanned(f.id, rec))) picked.add(f.id); choose(); } });
  (async () => { const rec = await scannedIds(); let n = 0; for (const f of list) if (!(await wasScanned(f.id, rec))) n++; unscannedBtn.textContent = `Not scanned yet (${n})`; unscannedBtn.disabled = !n; })().catch(() => {});
  function choose() {
    if (!list.length) { fill(body, el('p', { class: 'muted', text: 'No photos or videos in this folder to scan.' })); return; }
    const count = el('span', {});
    const go = el('button', { type: 'button', class: 'btn primary block', onclick: run }, 'Scan ', count);
    const paint = () => { count.textContent = `${picked.size} file${picked.size === 1 ? '' : 's'}`; go.disabled = !picked.size; };
    fill(body,
      el('p', { class: 'small muted', text: 'Each file is downloaded and read on this phone: a photo once, a video at 12 stills from all through it. Faces are compared with your Socials accounts\' profile photos and posts, and who they might be is suggested for you to confirm.' }),
      el('div', { class: 'row wrap' }, el('button', { type: 'button', class: 'btn small-btn ghost', text: 'All', onclick: () => { list.forEach((f) => picked.add(f.id)); choose(); } }), el('button', { type: 'button', class: 'btn small-btn ghost', text: 'None', onclick: () => { picked.clear(); choose(); } }), unscannedBtn),
      el('ul', { class: 'sc-pick' }, list.map((f) => { const c = el('input', { type: 'checkbox', checked: picked.has(f.id) }); c.addEventListener('change', () => { if (c.checked) picked.add(f.id); else picked.delete(f.id); paint(); }); return el('li', {}, el('label', {}, c, ` ${isVideo(f) ? '🎬' : '🖼️'} ${f.name}`)); })),
      go);
    paint();
  }

  // (Socials locked: Face ID or its password, here, once a session.)
  function unlock(then) { fill(body, unlockForm(then)); }

  async function run() {
    const todo = list.filter((f) => picked.has(f.id));
    const status = el('p', { class: 'small', 'aria-live': 'polite', text: 'Getting your Socials accounts\' faces…' });
    const bar = el('div', { class: 'so-upbar-track', role: 'progressbar', 'aria-label': 'Scan progress', 'aria-valuemin': '0', 'aria-valuemax': '100' }, el('span', { class: 'so-upbar-fill' }));
    const cancel = el('button', { type: 'button', class: 'btn', text: 'Stop', onclick: () => { stop = true; cancel.disabled = true; status.textContent = 'Stopping after this file…'; } });
    fill(body, status, bar, cancel);
    let k;
    try { k = await knownAccounts(); } catch (e) { if (e.locked) { unlock(run); return; } fill(body, el('p', { class: 'bad-text', text: `Couldn't read Socials: ${e.message}` })); return; }
    if (!k.known.length) { fill(body, el('p', { class: 'muted', text: 'None of your Socials accounts has a profile photo with a face yet: add some there, then scan.' })); return; }
    known = k;
    const results = await scanFiles(todo, { download, known: k.known, not: k.not, accounts: k.accounts, cancelled: () => stop, onProgress: ({ i, n, name, still, stills }) => {
      const q = (i + (stills ? still / stills : 0)) / n; bar.firstChild.style.width = `${Math.max(3, Math.round(q * 100))}%`; bar.setAttribute('aria-valuenow', String(Math.round(q * 100)));
      status.textContent = `${i + 1} of ${n}: ${name}${stills > 1 ? ` (still ${still} of ${stills})` : ''}`;
    } });
    if (!dlg.isConnected) return;
    review(results);
  }

  /** After a No: the next closest of your accounts for that face (not one said No to, not one already suggested in the file), or null. */
  async function nextFor(r, h) {
    if (!Array.isArray(h.d)) return null;
    const k = await getKnown(); const rejects = await listRejects(); const matched = await listMatches();
    const skip = new Set([...(r.not ?? []), ...r.hits.map((x) => x.id), ...rejects.filter((x) => x.fileId === r.f.id).map((x) => x.accountId), ...matched.filter((x) => x.fileId === r.f.id).map((x) => x.accountId)]);
    let best = null;
    for (const a of k.accounts) { if (skip.has(a.id)) continue; const dist = distanceTo(h.d, a.id, k.known); if (dist < 0.58 && (!best || dist < best.distance)) best = { a, distance: dist }; }
    if (!best) return null;
    return { id: best.a.id, handle: best.a.handle, avatar: best.a.avatar ?? null, distance: best.distance, sure: sureOf(best.distance), crop: h.crop, d: h.d, ...(best.distance >= 0.5 ? { maybe: true } : {}) };
  }

  async function review(results) {
    const kept = await listMatches(); const keptOf = (fid, aid) => kept.find((m) => m.fileId === fid && m.accountId === aid);
    const withHits = results.filter((r) => r.hits.length); const faceless = results.filter((r) => !r.faces && !r.error).length; const unknown = results.filter((r) => r.faces && !r.hits.length).length;
    const errors = results.filter((r) => r.error);
    const preview = (r) => (r.pics.length ? el('div', { class: `sc-preview${isVideo(r.f) ? ' sc-stills' : ''}`, 'aria-label': isVideo(r.f) ? `Stills from ${r.f.name}` : `${r.f.name}`, role: 'img' }, r.pics.map((b) => el('img', { src: url(b), alt: '' }))) : null);
    fill(body,
      el('p', { class: 'small', text: `Scanned ${results.length} file${results.length === 1 ? '' : 's'}: ${withHits.length} with someone who might be one of your accounts${unknown ? `, ${unknown} with faces not recognized` : ''}${faceless ? `, ${faceless} with no faces found` : ''}.` }),
      errors.length ? el('p', { class: 'small bad-text', text: `Couldn't read ${errors.length}: ${errors.map((r) => r.f.name).join(', ')}` }) : null,
      results.some((r) => r.unknown?.length) ? el('p', { class: 'small' }, `👥 ${results.reduce((t, r) => t + (r.unknown?.length ?? 0), 0)} face${results.reduce((t, r) => t + (r.unknown?.length ?? 0), 0) === 1 ? '' : 's'} not one of your accounts: grouped by person in `, el('button', { type: 'button', class: 'so-link sc-link', text: 'Unknown people', onclick: () => { dlg.close(); openMatches({ download, tab: 'unknown', files }); } }), ', to make into accounts.') : null,
      withHits.length ? el('ul', { class: 'sc-results' }, withHits.map((r) => el('li', { class: 'sc-file' },
        el('strong', { class: 'sc-name', text: `${isVideo(r.f) ? '🎬' : '🖼️'} ${r.f.name}` }),
        preview(r),
        el('ul', { class: 'sc-hits' }, r.hits.map(function hitRow(h) {
          const was = keptOf(r.f.id, h.id);
          const note = el('span', { class: 'small sc-note', 'aria-live': 'polite', text: was ? `✓ Matched${was.draftId ? ' · a draft on Socials' : ''}` : '' });
          const faceEl = () => (h.crop ? el('img', { class: 'sc-face', src: url(h.crop), alt: `The face in ${r.f.name}` }) : el('span', { class: 'sc-face sc-noface', 'aria-hidden': 'true', text: '🙂' }));
          let face = faceEl(); const sure = el('span', { class: 'small muted', text: h.maybe ? ` maybe · ${h.sure}%` : ` ${h.sure}% likely` });
          const row = el('li', { class: `sc-hit${h.maybe ? ' sc-hit-maybe' : ''}` },
            el('span', { class: 'sc-pair' }, face,
              el('span', { class: 'sc-vs', 'aria-hidden': 'true', text: '↔' }),
              h.avatar ? el('img', { class: 'sc-av', src: url(h.avatar), alt: `@${h.handle}'s profile photo` }) : el('span', { class: 'sc-av sc-noface', 'aria-hidden': 'true', text: '👤' })),
            el('span', { class: 'sc-who' }, el('strong', { text: `@${h.handle}` }), sure, note));
          // (Several people in the file: single out the one meant, matched again on its own, before yes or no.)
          const several = (r.all?.length ?? 0) > 1 && !was;
          const picker = el('div', { class: 'sc-pickface', hidden: true });
          const rescan = el('button', { type: 'button', class: 'btn small-btn ghost', text: `🔍 Rescan: pick the face (${r.all?.length ?? 0} people)`, hidden: !several, 'aria-label': `Rescan ${r.f.name}: pick which face is @${h.handle}`, onclick: () => { picker.hidden = !picker.hidden; if (!picker.hidden) drawPicker(); } });
          function drawPicker() {
            fill(picker, el('p', { class: 'small', text: `Which one is @${h.handle}? Tap their face: it's matched again on its own.` }),
              el('div', { class: 'sc-faces' }, r.all.map((fc, j) => el('button', { type: 'button', class: `sc-facepick${fc.d === h.d ? ' on' : ''}`, 'aria-label': `Face ${j + 1} of ${r.all.length} in ${r.f.name}`, 'aria-pressed': String(fc.d === h.d), onclick: () => pick(fc) },
                fc.crop ? el('img', { src: url(fc.crop), alt: '' }) : el('span', { text: '🙂' })))));
          }
          async function pick(fc) {
            let k; try { k = await getKnown(); } catch (e) { if (e.locked) { fill(picker, unlockForm(() => drawPicker(), { note: 'Unlock Socials to match this face.' })); return; } note.textContent = `Couldn't: ${e.message}`; return; }
            const dist = distanceTo(fc.d, h.id, k.known); const best = closestTo(fc.d, k.known);
            h.d = fc.d; h.crop = fc.crop; h.distance = dist; h.sure = Number.isFinite(dist) && dist < 0.6 ? sureOf(dist) : 0;
            const nf = faceEl(); face.replaceWith(nf); face = nf;
            sure.textContent = h.sure ? ` ${h.sure}% likely (this face)` : ' not close (this face)';
            const other = best && best.id !== h.id ? k.accounts.find((a) => a.id === best.id) : null;
            note.textContent = other ? `This face looks more like @${other.handle} (${sureOf(best.distance)}%)` : 'Singled out: say yes or no for this face.';
            picker.hidden = true;
          }
          // (Yes / ? / No, green, amber and red: ? keeps it in ⚙ Character matches → Maybe, to look at or scan again later.)
          const answered = (cls) => { row.classList.remove('sc-ans-yes', 'sc-ans-maybe', 'sc-ans-no'); if (cls) row.classList.add(cls); };
          const yes = el('button', { type: 'button', class: 'btn small-btn sc-ans sc-ans-y', hidden: !!was, 'aria-label': `Yes: It's @${h.handle} in ${r.f.name}` }, el('span', { 'aria-hidden': 'true', text: '✓' }), ' Yes');
          yes.addEventListener('click', async () => {
            yes.disabled = true; no.disabled = true; maybe.disabled = true; rescan.hidden = true; picker.hidden = true; note.textContent = `Putting it in @${h.handle}'s drafts…`;
            try {
              const d = await sendToSocials(h.id, r.f, () => download(r.f.id), { handle: h.handle, d: h.d });
              if (d.accountId && d.accountId !== h.id) h.id = d.accountId; // (the account as it is now)
              learn(h.id, h.d, { handle: h.handle }).catch(() => false); // (more of their faces: matched better next time)
              await keepMatch({ fileId: r.f.id, name: r.f.name, accountId: h.id, handle: h.handle, sure: h.sure, draftId: d.draftId });
              const ownerHandle = r.hits.find((x) => x.id === d.owner)?.handle;
              note.textContent = d.collab ? `✓ Matched · added as a collaborator on ${ownerHandle ? `@${ownerHandle}'s` : 'the'} draft (it's one post with them both)` : `✓ Matched · a draft on @${h.handle}, waiting for your OK in Socials`;
              yes.hidden = true; no.hidden = true; maybe.hidden = true; answered('sc-ans-yes'); onChange();
            } catch (e) {
              // (Locked: unlocked right here (Socials' password), then it's tried again.)
              if (e.locked || e.message === 'Socials is locked.') { picker.hidden = false; fill(picker, unlockForm(() => { picker.hidden = true; yes.click(); }, { note: 'Unlock Socials to put it in the drafts.' })); note.textContent = ''; }
              else note.textContent = `Couldn't: ${e.message}`;
              yes.disabled = false; no.disabled = false; maybe.disabled = false;
            }
          });
          const maybe = el('button', { type: 'button', class: 'btn small-btn sc-ans sc-ans-m', hidden: !!was, 'aria-label': `Maybe: @${h.handle} in ${r.f.name}, to look at again later`, 'aria-pressed': 'false', onclick: async () => {
            maybe.disabled = true;
            try {
              await keepMaybe({ fileId: r.f.id, name: r.f.name, accountId: h.id, handle: h.handle, sure: h.sure, d: h.d, crop: h.crop });
              answered('sc-ans-maybe'); maybe.setAttribute('aria-pressed', 'true'); picker.hidden = true;
              note.textContent = '? Maybe: kept to look at again or scan again later (⚙ Character matches → Maybe). You can still say Yes or No now.';
            } catch (e) { note.textContent = `Couldn't keep it: ${e.message}`; }
            maybe.disabled = false;
          } }, el('span', { 'aria-hidden': 'true', text: '?' }), ' Maybe');
          // (No: not them, never suggested for this file again; the file goes on the Rescan list, and the next closest
          // of your accounts for this face, if any is near, is offered right below to answer too.)
          const no = el('button', { type: 'button', class: 'btn small-btn sc-ans sc-ans-n', 'aria-label': `No: Not @${h.handle} in ${r.f.name}`, hidden: !!was, onclick: async () => {
            answered('sc-ans-no'); row.classList.add('sc-no'); yes.hidden = true; no.hidden = true; maybe.hidden = true; rescan.hidden = true; picker.hidden = true;
            note.textContent = 'Not them (not suggested again) · on the Rescan list to try again';
            (r.not ??= new Set()).add(h.id);
            rejectMatch(r.f.id, h.id, h.d, { name: r.f.name, handle: h.handle }).catch(() => {});
            const next = await nextFor(r, h).catch(() => null);
            if (next && row.isConnected) { r.hits.push(next); const nr = hitRow(next); nr.classList.add('sc-hit-next'); row.after(nr); note.textContent = `Not them (not suggested again) · next closest: @${next.handle}`; }
          } }, el('span', { 'aria-hidden': 'true', text: '✕' }), ' No');
          row.append(el('span', { class: 'row sc-yesno' }, yes, maybe, no, rescan), picker); return row;
        }))))) : null,
      el('p', { class: 'small muted', text: 'Only suggestions until you say so. Yes puts the file on that account in Socials as a draft (nothing is shared until you share it there) and marks it matched here; No means it isn\'t them (not suggested again); ? Maybe keeps it to look at again or scan again later (⚙ Character matches → Maybe). "Maybe" under a name: it\'s nearly them, not clearly. Several people in one file: answer each; the first Yes has the draft and the others are added to it as collaborators.' }),
      el('button', { type: 'button', class: 'btn block', text: 'Done', onclick: () => dlg.close() }));
  }

  document.body.append(dlg); dlg.showModal();
  if (preset) review(preset); else choose();
}

/**
 * Character matches, as a page (in a dialog): Matches (the files you said were your Socials accounts, by account,
 * each removable) and Unknown people (faces that are none of your accounts, grouped by person: make one a Socials
 * account, or set it aside). `download(id)`: a file (to put a new account's files in its drafts); `tab`. Resolves
 * once it's closed.
 */
export async function openMatches({ download = null, tab = 'matches', files = [] } = {}) {
  const body = el('div', { class: 'sc-body' });
  const tabs = el('div', { class: 'row sc-tabs', role: 'tablist' });
  const dlg = el('dialog', { class: 'ed-dialog sc-dialog', 'aria-label': 'Character matches' }, el('div', { class: 'sheet' },
    el('div', { class: 'row space' }, el('h2', { text: '🧑‍🤝‍🧑 Character matches' }), el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Close', text: '✕', onclick: () => dlg.close() })), tabs, body));
  const urls = []; const url = (b) => { const u = URL.createObjectURL(b); urls.push(u); return u; };
  const closed = new Promise((ok) => dlg.addEventListener('close', () => { dlg.remove(); for (const u of urls) URL.revokeObjectURL(u); ok(); }));
  let showHidden = false;
  const paintTabs = async () => {
    const n = (await listStrangers()).filter((g) => !g.hidden).length; const m = (await listMaybes()).length; const re = (await listRescan()).length;
    fill(tabs, [['matches', 'Matches'], ['maybe', `? Maybe${m ? ` · ${m}` : ''}`], ['rescan', `🔁 Rescan${re ? ` · ${re}` : ''}`], ['unknown', `👥 Unknown people${n ? ` · ${n}` : ''}`], ['stats', '📊 Stats']].map(([id, label]) => el('button', { type: 'button', role: 'tab', class: `btn small-btn sv-chip${tab === id ? ' on' : ''}`, 'aria-selected': String(tab === id), text: label, onclick: () => { tab = id; draw(); } })));
  };
  async function matchesTab() {
    const list = await listMatches();
    const by = new Map(); for (const m of list) { if (!by.has(m.handle)) by.set(m.handle, []); by.get(m.handle).push(m); }
    fill(body,
      el('p', { class: 'small muted', text: 'Files you confirmed after a scan (🔎 Scan for characters), by account: each was put on that account in Socials as a draft. Kept on this phone. Removing one here only takes off the 👤 mark (the draft stays in Socials).' }),
      list.length ? [...by].map(([handle, ms]) => el('section', { class: 'sc-acc' }, el('h3', { text: `@${handle} · ${ms.length}` }),
        el('ul', { class: 'sc-matches' }, ms.map((m) => el('li', {}, el('span', { class: 'sc-mname', text: m.name }), el('span', { class: 'small muted', text: ` ${m.sure}% · ${new Date(m.at).toLocaleDateString([], { month: 'short', day: 'numeric' })}` }),
          el('button', { type: 'button', class: 'btn small-btn ghost', text: 'Remove', 'aria-label': `Remove ${m.name} as @${handle}`, onclick: async () => { await dropMatch(m.fileId, m.accountId); draw(); } })))))) : el('p', { class: 'muted', text: 'No matches kept yet.' }));
  }
  // (? Maybe: the suggestions you weren't sure of, by file: Yes or No now, or the files scanned again.)
  async function maybeTab(msg = '') {
    const list = await listMaybes();
    const by = new Map(); for (const m of list) { if (!by.has(m.fileId)) by.set(m.fileId, { name: m.name, items: [] }); by.get(m.fileId).items.push(m); }
    const here = files.filter((f) => by.has(f.id) && scannable(f));
    const rescan = here.length && download ? el('button', { type: 'button', class: 'btn small-btn primary', text: `🔁 Scan ${here.length === 1 ? 'it' : `these ${here.length}`} again`, 'aria-label': `Scan the ${here.length} maybe file${here.length === 1 ? '' : 's'} again`, onclick: () => { dlg.close(); openScanner(here, { download }); } }) : null;
    const rows = [];
    for (const [fileId, g] of by) {
      const pics = await thumbsOf(fileId).catch(() => []);
      rows.push(el('li', { class: 'sc-file' },
        el('strong', { class: 'sc-name', text: g.name }),
        pics.length ? el('div', { class: 'sc-preview', role: 'img', 'aria-label': g.name }, pics.slice(0, 4).map((b) => el('img', { src: url(b), alt: '' }))) : null,
        el('ul', { class: 'sc-hits' }, g.items.map((m) => {
          const note = el('span', { class: 'small sc-note', 'aria-live': 'polite' });
          const yes = el('button', { type: 'button', class: 'btn small-btn sc-ans sc-ans-y', 'aria-label': `Yes: It's @${m.handle} in ${m.name}`, disabled: !download, onclick: async () => {
            yes.disabled = true; no.disabled = true; note.textContent = `Putting it in @${m.handle}'s drafts…`;
            try {
              const d = await sendToSocials(m.accountId, files.find((x) => x.id === m.fileId) ?? { id: m.fileId, name: m.name }, () => download(m.fileId), { handle: m.handle, d: m.d });
              const id = d.accountId || m.accountId; if (m.d) learn(id, m.d, { handle: m.handle }).catch(() => false);
              await keepMatch({ fileId: m.fileId, name: m.name, accountId: id, handle: m.handle, sure: m.sure, draftId: d.draftId });
              await draw(`✓ ${m.name} is @${m.handle}: a draft on Socials, waiting for your OK.`);
            } catch (e) { note.textContent = e.locked || e.message === 'Socials is locked.' ? 'Socials is locked: scan once (it asks for the password), then try again.' : `Couldn't: ${e.message}`; yes.disabled = false; no.disabled = false; }
          } }, el('span', { 'aria-hidden': 'true', text: '✓' }), ' Yes');
          const no = el('button', { type: 'button', class: 'btn small-btn sc-ans sc-ans-n', 'aria-label': `No: Not @${m.handle} in ${m.name}`, onclick: async () => { await rejectMatch(m.fileId, m.accountId, m.d, { name: m.name, handle: m.handle }).catch(() => {}); await draw(`${m.name}: not @${m.handle} (not suggested again); on the Rescan list.`); } }, el('span', { 'aria-hidden': 'true', text: '✕' }), ' No');
          return el('li', { class: 'sc-hit sc-ans-maybe' },
            el('span', { class: 'sc-pair' }, m.crop ? el('img', { class: 'sc-face', src: url(new Blob([m.crop.buf], { type: m.crop.type })), alt: `The face in ${m.name}` }) : el('span', { class: 'sc-face sc-noface', 'aria-hidden': 'true', text: '🙂' })),
            el('span', { class: 'sc-who' }, el('strong', { text: `@${m.handle}?` }), el('span', { class: 'small muted', text: ` ${m.sure}% · ${new Date(m.at).toLocaleDateString([], { month: 'short', day: 'numeric' })}` }), note),
            el('span', { class: 'row sc-yesno' }, yes, no));
        }))));
    }
    fill(body,
      msg ? el('p', { class: 'small', role: 'status', text: msg }) : null,
      el('p', { class: 'small muted', text: 'Suggestions you answered ? Maybe after a scan, to look at again: say Yes or No here, or scan the files again (faces are found and matched afresh, with all you\'ve said since).' }),
      by.size && !here.length && files.length ? el('p', { class: 'small muted', text: 'Their files are in other folders: open one of those to scan it again.' }) : null,
      rescan,
      by.size ? el('ul', { class: 'sc-results' }, rows) : el('p', { class: 'muted', text: 'Nothing marked maybe.' }));
  }
  // (🔁 Rescan: files where a suggestion was wrong (No), to scan again for who it really is.)
  async function rescanTab(msg = '') {
    const list = await listRescan();
    const here = list.map((x) => files.find((f) => f.id === x.fileId)).filter((f) => f && scannable(f));
    const again = (fs) => { dlg.close(); openScanner(fs, { download }); };
    const rows = [];
    for (const x of list) {
      const f = files.find((y) => y.id === x.fileId); const pics = await thumbsOf(x.fileId).catch(() => []);
      rows.push(el('li', { class: 'sc-file sc-rescan' },
        el('div', { class: 'row space' }, el('strong', { class: 'sc-name', text: x.name }),
          el('span', { class: 'row' },
            f && download ? el('button', { type: 'button', class: 'btn small-btn', 'aria-label': `Scan ${x.name} again`, onclick: () => again([f]) }, '🔁 Scan again') : null,
            el('button', { type: 'button', class: 'btn small-btn ghost', text: 'Remove', 'aria-label': `Take ${x.name} off the Rescan list`, onclick: async () => { await dropRescan(x.fileId); draw(); } }))),
        pics.length ? el('div', { class: 'sc-preview', role: 'img', 'aria-label': x.name }, pics.slice(0, 4).map((b) => el('img', { src: url(b), alt: '' }))) : null,
        el('span', { class: 'small muted', text: `${x.not.length ? `Not ${x.not.map((h) => `@${h}`).join(', ')} (not suggested again)` : 'A suggestion was wrong'} · ${new Date(x.at).toLocaleDateString([], { month: 'short', day: 'numeric' })}${f ? '' : ' · in another folder'}` })));
    }
    fill(body,
      msg ? el('p', { class: 'small', role: 'status', text: msg }) : null,
      el('p', { class: 'small muted', text: 'Files where you said No to a suggestion: the first match was wrong, so scan them again for who it really is. The accounts you said No to are never suggested for them again, and each No teaches that face isn\'t them. A file leaves this list once it\'s scanned again or you say Yes for it.' }),
      here.length && download ? el('button', { type: 'button', class: 'btn small-btn primary', 'aria-label': `Scan the ${here.length} file${here.length === 1 ? '' : 's'} to rescan again`, onclick: () => again(here) }, `🔁 Scan ${here.length === 1 ? 'it' : `these ${here.length}`} again`) : null,
      list.length ? el('ul', { class: 'sc-results' }, rows) : el('p', { class: 'muted', text: 'Nothing to rescan.' }));
  }
  function makeForm(g, row) {
    const handle = el('input', { type: 'text', class: 'sc-in', 'aria-label': 'Username', placeholder: 'username', autocapitalize: 'none', autocomplete: 'off' });
    const name = el('input', { type: 'text', class: 'sc-in', 'aria-label': 'Name', placeholder: 'Name (optional)' });
    const kind = el('select', { class: 'sc-in', 'aria-label': 'Kind of account' }, el('option', { value: 'friend', text: 'Friend' }), el('option', { value: 'celebrity', text: 'Celebrity' }));
    const drafts = el('input', { type: 'checkbox', checked: false }); const err = el('p', { class: 'small bad-text', role: 'alert' });
    const go = el('button', { type: 'submit', class: 'btn primary', text: 'Make the account' });
    const files = [...new Set(g.faces.map((f) => f.fileId))].length;
    const form = el('form', { class: 'sc-make' }, handle, name, kind,
      download ? el('label', { class: 'small' }, drafts, ` Also put ${files === 1 ? 'the file' : `the ${files} files`} in its drafts (waiting for your OK)`) : null, el('div', { class: 'row' }, go, el('button', { type: 'button', class: 'btn ghost', text: 'Cancel', onclick: () => form.remove() })), err);
    form.addEventListener('submit', async (e) => {
      e.preventDefault(); err.textContent = ''; go.disabled = true;
      try {
        const made = await strangerToAccount(g.id, { handle: handle.value, name: name.value.trim(), kind: kind.value });
        let n = 0;
        if (drafts.checked && download) for (const f of made.files) { go.textContent = `Drafts… ${n + 1} of ${made.files.length}`; try { const d = await sendToSocials(made.id, f, () => download(f.id)); await keepMatch({ fileId: f.id, name: f.name, accountId: made.id, handle: made.handle, sure: 100, draftId: d.draftId }); n++; } catch { /* that one */ } }
        tab = 'unknown'; await draw(`@${made.handle} is a Socials account now, with this face as its profile photo; ${made.files.length} file${made.files.length === 1 ? '' : 's'} matched to it${n ? `, ${n} in its drafts` : ''}.`);
      } catch (x) { err.textContent = x.message === 'Socials is locked.' ? 'Socials is locked: scan once (it asks for the password), or open Socials, then try again.' : x.message; go.disabled = false; go.textContent = 'Make the account'; }
    });
    row.append(form); handle.focus();
  }
  async function unknownTab(msg = '') {
    const all = await listStrangers(); const shown = all.filter((g) => showHidden || !g.hidden);
    const hiddenN = all.filter((g) => g.hidden).length;
    fill(body,
      msg ? el('p', { class: 'small', role: 'status', text: msg }) : null,
      el('p', { class: 'small muted', text: 'Faces found by scans that are none of your Socials accounts, grouped by person (the most files first). Make one an account: its clearest face becomes the profile photo, its files are matched to it, and later scans know it.' }),
      shown.length ? el('ul', { class: 'sc-strangers' }, shown.map((g) => {
        const b = bestFace(g); const files = [...new Map(g.faces.map((f) => [f.fileId, f.name])).values()];
        const row = el('li', { class: `sc-stranger${g.hidden ? ' sc-hidden' : ''}` },
          el('div', { class: 'row sc-stranger-head' },
            b?.crop ? el('img', { class: 'sc-face sc-face-big', src: url(new Blob([b.crop.buf], { type: b.crop.type })), alt: `Unknown person in ${files.length} file${files.length === 1 ? '' : 's'}` }) : el('span', { class: 'sc-face sc-face-big sc-noface', text: '🙂' }),
            el('span', { class: 'sc-who' }, el('strong', { text: `In ${files.length} file${files.length === 1 ? '' : 's'}` }), el('span', { class: 'small muted', text: files.slice(0, 3).join(', ') + (files.length > 3 ? ` +${files.length - 3}` : '') }),
              g.faces.length > 1 ? el('span', { class: 'sc-more', 'aria-hidden': 'true' }, g.faces.filter((f) => f !== b && f.crop).slice(0, 5).map((f) => el('img', { src: url(new Blob([f.crop.buf], { type: f.crop.type })), alt: '' }))) : null)),
          el('div', { class: 'row wrap' },
            g.hidden ? el('button', { type: 'button', class: 'btn small-btn', text: 'Bring back', onclick: async () => { await hideStranger(g.id, false); draw(); } })
              : [el('button', { type: 'button', class: 'btn small-btn primary', text: '＋ Make a Socials account', 'aria-label': `Make a Socials account of the person in ${files.length} file${files.length === 1 ? '' : 's'}`, onclick: (e) => { e.currentTarget.disabled = true; makeForm(g, row); } }),
                el('button', { type: 'button', class: 'btn small-btn sc-identify-btn', text: '🏷 Identify', 'aria-label': `Identify the person in ${files.length} file${files.length === 1 ? '' : 's'}`, onclick: (e) => { e.currentTarget.disabled = true; identifyForm(g, row); } }),
                el('button', { type: 'button', class: 'btn small-btn ghost', text: 'Not someone', 'aria-label': `Not someone: set aside the person in ${files.length} file${files.length === 1 ? '' : 's'}`, onclick: async () => { await hideStranger(g.id, true); draw(); } })]));
        return row;
      })) : el('p', { class: 'muted', text: all.length ? 'None to show.' : 'No unknown faces yet: they\'re gathered as you scan.' }),
      hiddenN ? el('button', { type: 'button', class: 'so-link sc-link', text: showHidden ? 'Hide the ones set aside' : `Show the ${hiddenN} set aside`, onclick: () => { showHidden = !showHidden; draw(); } }) : null);
  }
  async function statsTab() {
    const st = await scanStats(files); const pct = st.files ? Math.round((st.scanned / st.files) * 100) : 0;
    const most = Math.max(1, ...st.byAccount.map((x) => x.files));
    fill(body,
      el('section', { class: 'sc-stats', 'aria-label': 'Scanned' },
        el('h3', { text: 'Photos and videos in this folder' }),
        st.files ? [el('div', { class: 'sc-statnums' },
          el('span', { class: 'sc-stat' }, el('strong', { text: String(st.scanned) }), el('span', { class: 'small muted', text: 'scanned' })),
          el('span', { class: 'sc-stat' }, el('strong', { text: String(st.unscanned) }), el('span', { class: 'small muted', text: 'not scanned yet' })),
          el('span', { class: 'sc-stat' }, el('strong', { text: String(st.files) }), el('span', { class: 'small muted', text: 'in all' }))),
        el('div', { class: 'so-upbar-track sc-statbar', role: 'progressbar', 'aria-label': 'Scanned so far', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(pct) }, el('span', { class: 'so-upbar-fill', style: { width: `${pct}%` } })),
        el('p', { class: 'small muted', text: `${pct}% scanned. ${st.everScanned} file${st.everScanned === 1 ? '' : 's'} scanned in all folders.` })]
          : el('p', { class: 'muted', text: 'No photos or videos in this folder.' })),
      el('section', { class: 'sc-stats', 'aria-label': 'Identified by character' },
        el('h3', { text: 'Identified, by character' }),
        st.byAccount.length ? el('ul', { class: 'sc-statlist' }, st.byAccount.map((x) => el('li', {}, el('span', { class: 'sc-stat-handle', text: `@${x.handle}` }),
          el('span', { class: 'sc-stat-bar', 'aria-hidden': 'true' }, el('span', { style: { width: `${Math.round((x.files / most) * 100)}%` } })),
          el('strong', { text: `${x.files} file${x.files === 1 ? '' : 's'}` })))) : el('p', { class: 'muted', text: 'None identified yet.' }),
        el('p', { class: 'small muted', text: `👥 ${st.unknown} unknown ${st.unknown === 1 ? 'person' : 'people'} not identified yet.` })));
  }
  function identifyForm(g, row) {
    const box = el('div', { class: 'sc-make sc-identify' }); row.append(box);
    const paint = async () => {
      let accounts; try { accounts = await accountChoices(); } catch (e) { if (e.locked) { fill(box, unlockForm(paint, { note: 'Unlock Socials to choose who this is.' })); return; } fill(box, el('p', { class: 'small bad-text', text: e.message })); return; }
      if (!accounts.length) { fill(box, el('p', { class: 'small muted', text: 'No Socials accounts yet: make one with ＋ instead.' })); return; }
      const who = el('select', { class: 'sc-in', 'aria-label': 'Who this is' }, el('option', { value: '', text: 'Who is this?' }), accounts.map((a) => el('option', { value: a.id, text: `@${a.handle}${a.name ? ` · ${a.name}` : ''}` })));
      const err = el('p', { class: 'small bad-text', role: 'alert' });
      const go = el('button', { type: 'button', class: 'btn primary', text: 'Identify', onclick: async () => {
        if (!who.value) { err.textContent = 'Choose who it is.'; return; }
        go.disabled = true; err.textContent = '';
        try { const done = await strangerToExisting(g.id, who.value); await draw(`Identified as @${done.handle}: ${done.files.length} file${done.files.length === 1 ? '' : 's'} matched, and later scans will know them.`); }
        catch (x) { err.textContent = x.message; go.disabled = false; }
      } });
      fill(box, el('p', { class: 'small', text: 'Who is this supposed to be? Their faces are learned as that account and their files matched to it.' }), who, el('div', { class: 'row' }, go, el('button', { type: 'button', class: 'btn ghost', text: 'Cancel', onclick: () => { box.remove(); row.querySelector('.sc-identify-btn')?.removeAttribute('disabled'); } })), err);
      who.focus();
    };
    paint();
  }
  async function draw(msg = '') { await paintTabs(); if (tab === 'unknown') await unknownTab(msg); else if (tab === 'maybe') await maybeTab(msg); else if (tab === 'rescan') await rescanTab(msg); else if (tab === 'stats') await statsTab(); else await matchesTab(); }
  document.body.append(dlg); dlg.showModal(); await draw(); return closed;
}
