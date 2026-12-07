// World's pin photos on all your devices: each kept in Saved Files → "World photos" (as world-<photo id>.jpg),
// encrypted with your Saved Files encryption (the vault), never sent unencrypted. A photo added here goes up; one
// added on another device (its pin came here with your layout) comes down the first time it's needed; one removed
// is removed there too. The pins themselves (names, notes, dates) travel with your layout.
import { mergeTrips } from './trips-core.js';
import { idb } from '../../lib/idb.js';

export const FOLDER = 'World photos';
export const fileName = (id) => `world-${id}.jpg`;
const idOf = (name) => /^world-([\w-]+)\.jpg$/.exec(name)?.[1] ?? null;
const local = (id) => `world.photo.${id}`;

/**
 * Whether photos can sync now: { ok } or { ok: false, why: 'none' (no Saved Files) | 'plain' (encryption isn't on) |
 * 'locked' (on, not unlocked on this device yet) }. `env`: { api, header, unlocked } (what's set up here).
 */
export function canSync({ api, header, unlocked }) {
  if (!api) return { ok: false, why: 'none' };
  if (!header) return { ok: false, why: 'plain' };
  if (!unlocked) return { ok: false, why: 'locked' };
  return { ok: true };
}

/**
 * One round: up what's only here, down what's only there (and wanted), away what was removed. `api`: an encrypting
 * Saved Files client. `data`: World's { pins, removedPhotos? }. `store` (for tests): { get, set, del, keys }.
 * → { up, down, removed, failed }.
 */
export async function syncPhotos(api, data, { store = idb, want = null } = {}) {
  const out = { up: 0, down: 0, removed: 0, failed: 0 };
  const folder = (await api.folders()).find((f) => f.name === FOLDER || f.path === FOLDER) ?? null;
  const there = new Map();
  if (folder) for (const f of (await api.browse(folder.id)).files) { const id = idOf(f.name); if (id) there.set(id, f); }
  const photos = data.pins.flatMap((p) => p.photos);
  const wanted = new Set(photos.map((ph) => ph.id));
  for (const ph of photos) {
    try {
      const blob = await store.get(local(ph.id));
      if (blob && !there.has(ph.id)) {
        const f = await api.upload(new File([blob], fileName(ph.id), { type: blob.type || 'image/jpeg' }), 'World', FOLDER);
        ph.cloud = f?.id ?? true; out.up++;
      } else if (!blob && there.has(ph.id) && (!want || want.has(ph.id))) {
        const file = await api.download(there.get(ph.id).id);
        await store.set(local(ph.id), new Blob([await file.arrayBuffer()], { type: file.type || 'image/jpeg' })); ph.cloud = there.get(ph.id).id; out.down++;
      } else if (there.has(ph.id)) ph.cloud = there.get(ph.id).id;
    } catch { out.failed++; }
  }
  // (Removed on any device: gone from Drive, and from this device.)
  for (const id of data.removedPhotos ?? []) {
    if (there.has(id) && !wanted.has(id)) { try { await api.remove(there.get(id).id); out.removed++; } catch { out.failed++; } }
    if (!wanted.has(id)) await store.del(local(id)).catch(() => {});
  }
  return out;
}

/** World's data from two devices made one (trips too: trips-core.js): every pin from both (of one in both: the newer copy, with the photos of both), less the ones removed. */
export function mergeWorld(mine, theirs) {
  if (!theirs?.pins) return mine; if (!mine?.pins) return theirs;
  const removed = [...new Set([...(mine.removed ?? []), ...(theirs.removed ?? [])])];
  const removedPhotos = [...new Set([...(mine.removedPhotos ?? []), ...(theirs.removedPhotos ?? [])])];
  const byId = new Map();
  for (const p of [...mine.pins, ...theirs.pins]) {
    const had = byId.get(p.id); if (!had) { byId.set(p.id, p); continue; }
    // (The newer copy's name, notes and date; the photos of both.)
    const newer = (p.edited ?? p.addedAt) >= (had.edited ?? had.addedAt) ? p : had;
    const photos = [...had.photos, ...p.photos.filter((ph) => !had.photos.some((x) => x.id === ph.id))].sort((x, y) => x.at - y.at);
    byId.set(p.id, { ...newer, photos });
  }
  const pins = [...byId.values()].filter((p) => !removed.includes(p.id)).map((p) => ({ ...p, photos: p.photos.filter((ph) => !removedPhotos.includes(ph.id)) }));
  // (Trips: each one's newer copy, less any removed on either.)
  const removedTrips = [...new Set([...(mine.removedTrips ?? []), ...(theirs.removedTrips ?? [])])];
  const trips = mergeTrips(mine.trips ?? [], theirs.trips ?? [], removedTrips);
  return { ...theirs, ...mine, pins, removed: removed.slice(-500), removedPhotos: removedPhotos.slice(-2000), trips, removedTrips: removedTrips.slice(-200) };
}
