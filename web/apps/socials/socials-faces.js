// Who's in a photo: each face found and described (face-api's face recognition, 128 numbers a face, on the
// phone: vendor/face), compared with the accounts' profile photos. A face close enough to one is that account
// (so a new post can make them collaborators by itself). The descriptions of profile photos are kept with
// their accounts (made once a photo). Nothing leaves the phone.

import { trackLoad } from '../../lib/diag.js';

let apiP = null;
function faceApi() {
  apiP ??= trackLoad('Face recognition (face-api)', (async () => {
    // (By its URL: the vendored bundle isn't ours to type-check.)
    const api = await import(new URL('../../vendor/face/face-api.esm.js', import.meta.url).href);
    const base = new URL('../../vendor/face/model/', import.meta.url).href;
    if (!api.tf.getBackend()) { try { await api.tf.setBackend('webgl'); } catch { await api.tf.setBackend('cpu'); } }
    await api.tf.ready();
    if (!api.nets.tinyFaceDetector.isLoaded) await api.nets.tinyFaceDetector.loadFromUri(base);
    if (!api.nets.faceLandmark68Net.isLoaded) await api.nets.faceLandmark68Net.loadFromUri(base);
    if (!api.nets.faceRecognitionNet.isLoaded) await api.nets.faceRecognitionNet.loadFromUri(base);
    return api;
  })());
  apiP.catch(() => { apiP = null; });
  return apiP;
}

/**
 * The faces in a photo, each described: [{ box: [x, y, w, h] (0..1), size (0..1 of its width), score, d: number[128] }].
 * Every face, not just the biggest: the detector sees a fixed-size picture (608 px), so a group's faces get small in a
 * wide or big photo. So it looks in passes: the whole photo; then, for a wide or tall one, square pieces of it across
 * (no width lost to the shape); then, when the faces found are small (or none were, in a big photo), pieces half that
 * size, where a face in the back is twice as big. A face seen in more than one pass is kept once; each face is then
 * described from a close-up of it (the same detail however far back it was). `thorough: false` (a video's stills):
 * the first two passes only.
 */
export async function facesIn(blob, { max = 1024, minScore = 0.45, thorough = true } = {}) {
  const api = await faceApi(); const bmp = await createImageBitmap(blob);
  const W = bmp.width; const H = bmp.height; const long = Math.max(W, H); const short = Math.min(W, H);
  try {
    const found = [];
    const opts = new api.TinyFaceDetectorOptions({ inputSize: 608, scoreThreshold: minScore });
    const look = async (sx, sy, sw, sh) => {
      const k = Math.min(1, max / Math.max(sw, sh)); const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(sw * k)); c.height = Math.max(1, Math.round(sh * k));
      c.getContext('2d').drawImage(bmp, sx, sy, sw, sh, 0, 0, c.width, c.height);
      for (const d of await api.detectAllFaces(c, opts)) found.push({ x: sx + d.box.x / k, y: sy + d.box.y / k, w: d.box.width / k, h: d.box.height / k, score: d.score, px: d.box.width });
    };
    const tiles = async (side) => {
      const step = side * 0.7; const xs = []; const ys = [];
      for (let x = 0; ; x += step) { xs.push(Math.min(x, W - side)); if (x + side >= W) break; }
      for (let y = 0; ; y += step) { ys.push(Math.min(y, H - side)); if (y + side >= H) break; }
      for (const y of ys) for (const x of xs) await look(Math.max(0, x), Math.max(0, y), Math.min(side, W), Math.min(side, H));
    };
    await look(0, 0, W, H);
    if (long / short > 1.35) await tiles(short);
    const small = found.some((f) => f.w < long * 0.07);
    if (thorough && short >= 400 && (small || (!found.length && long >= 1200))) await tiles(Math.max(short / 2, Math.min(short, 400)));
    // (The same face from more than one pass: kept once, from the pass that saw it biggest.)
    const iou = (a, b) => { const x = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)); const y = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)); const i = x * y; return i / (a.w * a.h + b.w * b.h - i); };
    const within = (a, b) => { const cx = a.x + a.w / 2; const cy = a.y + a.h / 2; return cx > b.x && cx < b.x + b.w && cy > b.y && cy < b.y + b.h; };
    const kept = [];
    for (const f of found.sort((a, b) => b.px - a.px || b.score - a.score)) if (!kept.some((k) => iou(f, k) > 0.3 || within(f, k) || within(k, f))) kept.push(f);
    // (Each described from a close-up: the face about 160 px across, with room around it.)
    const out = [];
    for (const f of kept) {
      const pad = f.w * 0.6; const sx = Math.max(0, f.x - pad); const sy = Math.max(0, f.y - pad);
      const sw = Math.min(W - sx, f.w + 2 * pad); const sh = Math.min(H - sy, f.h + 2 * pad); const k = Math.min(2.5, 160 / f.w);
      const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(sw * k)); c.height = Math.max(1, Math.round(sh * k));
      c.getContext('2d').drawImage(bmp, sx, sy, sw, sh, 0, 0, c.width, c.height);
      // (A face is a face when it's found again in its close-up, where it's in the middle: a hand, a sleeve or a
      // pattern a far-off pass took for one isn't. One the detector was very sure of but can't find again (turned
      // away, in shadow) is described from the box it was found in.)
      const cx = ((f.x - sx) + f.w / 2) * k; const cy = ((f.y - sy) + f.h / 2) * k;
      let one = null;
      for (const inputSize of [320, 416]) {
        const r = await api.detectSingleFace(c, new api.TinyFaceDetectorOptions({ inputSize, scoreThreshold: 0.3 })).withFaceLandmarks().withFaceDescriptor();
        const b = r?.detection.box; if (b && Math.abs(b.x + b.width / 2 - cx) < f.w * k * 0.35 && Math.abs(b.y + b.height / 2 - cy) < f.h * k * 0.35) { one = r; break; }
      }
      let desc = one?.descriptor ?? null;
      if (!desc && f.score >= 0.7) { const [face] = await api.extractFaces(c, [new api.Rect((f.x - sx) * k, (f.y - sy) * k, f.w * k, f.h * k)]); if (face) desc = await api.computeFaceDescriptor(face); }
      if (!desc) continue;
      out.push({ box: [f.x / W, f.y / H, f.w / W, f.h / H], size: f.w / W, score: Math.round(f.score * 100) / 100, d: Array.from(desc, (v) => Math.round(v * 10000) / 10000) });
    }
    return out.sort((a, b) => a.box[0] - b.box[0]);
  } finally { bmp.close?.(); }
}

/** A profile photo's face description (its biggest face), or null with none found. */
export async function faceOfAvatar(blob) {
  const faces = await facesIn(blob, { max: 640, minScore: 0.4, thorough: false });
  return faces.length ? faces.reduce((a, b) => (b.size > a.size ? b : a)).d : null;
}

/** How far apart two face descriptions are (face-api's measure: under ~0.5, the same person). */
export function faceDistance(a, b) {
  if (!a || !b || a.length !== b.length) return Infinity;
  let s = 0; for (let i = 0; i < a.length; i++) { const d = a[i] - b[i]; s += d * d; } return Math.sqrt(s);
}

/**
 * The accounts in a photo: for each face its closest account (by `known`: [{ id, d }]) if it's clearly them, each
 * account once, the closest first: [{ id, distance, face (its index in `faces`) }]. Clearly them means:
 * - close enough (`limit`);
 * - not a tiny face in the background (`minSize` of the photo's width, when the face's size is known);
 * - not about as close to someone else (the next account at least `margin` further away), unless very close;
 * - for an account with several faces to go by, when it isn't very close, near at least two of them (one stray
 *   face of theirs can't tag someone on its own);
 * - not closer to a face you said isn't them (`not`: [{ id, d }], ✕ or taken off a post) than to them.
 * With `maybe` (a distance past `limit`), the faces that are nearly them are suggested too, marked `maybe: true`.
 */
export function matchFaces(faces, known, limit = 0.5, { not = [], minSize = 0.04, margin = 0.06, sure = 0.36, maybe = 0 } = {}) {
  const hits = new Map();
  const notOf = (id, d) => not.reduce((m, x) => (x.id === id ? Math.min(m, faceDistance(d, x.d)) : m), Infinity);
  const byId = new Map(); for (const k of known ?? []) { const l = byId.get(k.id) ?? []; l.push(k.d); byId.set(k.id, l); }
  for (const [i, f] of (faces ?? []).entries()) {
    if (Number.isFinite(f.size) && f.size < minSize) continue;
    const ranked = [...byId].map(([id, ds]) => { const dist = ds.map((d) => faceDistance(f.d, d)).sort((x, y) => x - y); return { id, distance: dist[0], near: dist.filter((x) => x < limit + 0.05).length, n: ds.length }; })
      .filter((r) => !(notOf(r.id, f.d) < Math.max(0.12, r.distance))).sort((x, y) => x.distance - y.distance);
    const [best, next] = ranked;
    if (!best || best.distance >= limit + maybe) continue;
    // (Not clearly them: with `maybe`, still suggested, marked maybe (? to look at later), when it's within `maybe`
    // of the limit, or as close to someone else, or only one of their faces agrees; without it, no one.)
    const unsure = best.distance >= limit
      || (best.distance >= sure && next && next.distance - best.distance < margin) // (could be either)
      || (best.distance >= sure && best.n >= 3 && best.near < 2); // (only one of their faces agrees)
    if (unsure && !maybe) continue;
    const hit = { id: best.id, distance: best.distance, face: i, ...(unsure ? { maybe: true } : {}) };
    const had = hits.get(hit.id);
    // (Each account once: its surest face; a sure one before a maybe.)
    if (!had || (had.maybe && !hit.maybe) || (!!had.maybe === !!hit.maybe && had.distance > hit.distance)) hits.set(hit.id, hit);
  }
  return [...hits.values()].sort((a, b) => a.distance - b.distance);
}

// ---- Each account's faces: its profile photo's, and its posts' (a post's faces read once and kept with it,
// `p.faces`). A post with one face, posted alone (no collaborators), is that account; a post with several is
// shared out among who's in it (the poster, those tagged, collaborators): each face to the one it's clearly
// closest to. More of someone's faces, from more angles: matched better.

const closest = (d, set) => set.reduce((m, x) => Math.min(m, faceDistance(d, x)), Infinity);

/**
 * The faces to match against, from the state: [{ id, d }] (several for an account: its profile photo's, and
 * from its posts, the latest `perAccount`).
 */
export function faceSetsFrom(state, { perAccount = 12 } = {}) {
  const sets = new Map();
  for (const a of state.accounts ?? []) if (a.face && a.faceOf === a.avatarId) sets.set(a.id, [a.face]);
  // (Then the faces you confirmed as it (✓ It's them), the newest first.)
  for (const a of state.accounts ?? []) for (const d of [...(a.learned ?? [])].reverse()) { const s = sets.get(a.id) ?? []; s.push(d); sets.set(a.id, s); }
  const add = (id, d) => { const s = sets.get(id) ?? []; s.push(d); sets.set(id, s); };
  const posts = [...(state.posts ?? [])].filter((p) => !p.trashed && Array.isArray(p.faces) && p.faces.length).sort((a, b) => b.at - a.at);
  // (Alone in it first: those are sure.)
  // (But not one that isn't like them: a solo post can be of someone else (a friend, a view), so where an account has
  // faces you've confirmed (its profile photo's, ✓ It's them), a post's face counts only when it's near one of those,
  // and never one you said isn't them.)
  const anchors = new Map([...sets].map(([id, s]) => [id, [...s]]));
  const nots = new Map((state.accounts ?? []).map((a) => [a.id, a.notFaces ?? []]));
  const fits = (id, d) => !(closest(d, nots.get(id) ?? []) < 0.25) && (!anchors.get(id)?.length || closest(d, anchors.get(id)) < 0.55);
  for (const p of posts) {
    const collab = (p.collab ?? []).some((c) => c.status === 'accepted');
    if (p.faces.length === 1 && !collab && fits(p.by, p.faces[0])) add(p.by, p.faces[0]);
  }
  // (Then the posts with several in them: each face to who it's closest to, of who's in it, when it's clearly them.)
  for (const p of posts) {
    if (p.faces.length < 2) continue;
    const who = [...new Set([p.by, ...(p.tags ?? []), ...(p.collab ?? []).filter((c) => c.status === 'accepted').map((c) => c.id)])];
    if (p.faces.length > who.length) continue;
    const taken = new Set();
    for (const d of p.faces) {
      const ranked = who.filter((id) => !taken.has(id) && sets.get(id)?.length).map((id) => ({ id, dist: closest(d, sets.get(id)) })).sort((x, y) => x.dist - y.dist);
      if (ranked[0] && ranked[0].dist < 0.45 && (!ranked[1] || ranked[1].dist - ranked[0].dist > 0.08) && fits(ranked[0].id, d)) { add(ranked[0].id, d); taken.add(ranked[0].id); }
    }
  }
  const out = [];
  for (const [id, s] of sets) for (const d of s.slice(0, 1 + perAccount + (state.accounts?.find((a) => a.id === id)?.learned?.length ?? 0))) out.push({ id, d });
  return out;
}

/** The faces you said aren't each account (✕ Not them): [{ id, d }], for matchFaces' `not`. */
export const notFacesFrom = (state) => (state.accounts ?? []).flatMap((a) => (a.notFaces ?? []).map((d) => ({ id: a.id, d })));

/** Posts' faces read where they haven't been (their first photo), at most `limit` this time: how many were read. */
export async function fillPostFaces(state, { limit = 12 } = {}) {
  let n = 0;
  for (const p of [...(state.posts ?? [])].sort((a, b) => b.at - a.at)) {
    if (n >= limit) break;
    if (p.trashed || p.draft || Array.isArray(p.faces) || !p.image) continue;
    try { p.faces = (await facesIn(p.image)).slice(0, 8).map((f) => f.d); } catch { p.faces = []; }
    n++;
  }
  return n;
}
