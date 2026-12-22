// The Vault's encrypted, synced stores (🔗 Links, 🔑 Passwords): each one's data encrypted with the Vault's data key
// (vault-key.js), on this phone (IndexedDB) and in Saved Files (your Drive: Vault/<file>), where every change goes by
// itself. That file holds the data encrypted, and the data key locked with the Vault's password: any device of yours
// opens it with that password. Copies from two devices are merged item by item (each store's `merge`). Drive never sees
// anything but what's encrypted.

import { idb } from './idb.js';
import * as vk from './vault-key.js';

export const DRIVE_FOLDER = 'Vault';
/** Every store's IndexedDB key (all, loaded or not): re-encrypted together when this phone takes another device's key. */
const STORES = new Set(['links.enc', 'passwords.enc']);

/**
 * Merging lists of { id, edited } kept in `state[key]` for each key, deletions in `state.gone` ({ id: when }): each item
 * as it was edited last, those deleted left out unless edited again after.
 */
export function mergeLists(a, b, keys) {
  const gone = { ...(a?.gone ?? {}) }; for (const [k, t] of Object.entries(b?.gone ?? {})) gone[k] = Math.max(gone[k] ?? 0, t);
  const out = { ...(a ?? {}), ...(b ?? {}), gone, at: Math.max(a?.at ?? 0, b?.at ?? 0) };
  for (const key of keys) {
    const by = new Map();
    for (const it of [...(a?.[key] ?? []), ...(b?.[key] ?? [])]) { const had = by.get(it.id); if (!had || (it.edited ?? 0) > (had.edited ?? 0)) by.set(it.id, it); }
    out[key] = [...by.values()].filter((it) => !(gone[it.id] >= (it.edited ?? 0)));
  }
  return out;
}

/**
 * A store. `o`: { local (IndexedDB key), file (its name in Saved Files' Vault folder), kind (written in the file),
 * syncedKey (localStorage: when it last matched), normal(state) (filled in), merge(a, b), same(a, b), migrate (async
 * (state, save) → state: older data brought in the first time) }.
 */
export function vaultStore({ local, file, kind, syncedKey, normal, merge, same, migrate = null }) {
  STORES.add(local);
  async function saveLocal(st) { await idb.set(local, { v: 1, box: await vk.seal(st) }); }
  async function loadLocal() {
    const v = await idb.get(local);
    let st = v?.box ? normal(await vk.open(v.box)) : normal(null);
    if (migrate) st = await migrate(st, saveLocal);
    return st;
  }
  async function driveFile(st) {
    const wrap = (() => { try { return JSON.parse(localStorage.getItem('cc.vault.keywrap') ?? 'null'); } catch { return null; } })();
    const body = { v: 1, kind, at: Date.now(), keyWrap: wrap, box: await vk.seal(st) };
    return new File([JSON.stringify(body)], file, { type: 'application/json' });
  }
  const mark = () => { try { localStorage.setItem(syncedKey, String(Date.now())); } catch { /* private mode */ } };
  /**
   * Sync with Saved Files: its copy downloaded and merged in, the merged copy sent back when it had less. `api`: a Saved
   * Files client. → { state, changed (this phone's copy changed), status: 'synced' | 'other-key' (the Drive copy was
   * made with another key: needs that device's Vault password; `remote` kept for it), remote }.
   */
  async function sync(api, st) {
    const { filesIn } = await import('./saved-files.js');
    const files = await filesIn(api, DRIVE_FOLDER).catch(() => []);
    const f = files.find((x) => x.name === file);
    if (!f) { await api.upload(await driveFile(st), '', DRIVE_FOLDER); mark(); return { state: st, changed: false, status: 'synced' }; }
    const remote = JSON.parse(await (await api.download(f.id)).text());
    let theirs;
    try { theirs = normal(await vk.open(remote.box)); } catch { return { state: st, changed: false, status: 'other-key', remote }; }
    const merged = normal(merge(st, theirs));
    const changed = !same(merged, st);
    if (changed) await saveLocal(merged);
    if (!same(merged, theirs)) await api.upload(await driveFile(merged), '', DRIVE_FOLDER);
    mark();
    return { state: merged, changed, status: 'synced' };
  }
  /**
   * The Drive copy made with another device's key, opened with the Vault password used there (`theirPw`). This phone
   * then takes that key (locked with `ourPw`, this phone's Vault password: the same if left out); everything the Vault
   * keeps on this phone is re-encrypted with it, and this store's data merged in. → the merged state, or throws why.
   */
  async function adoptRemote(remote, st, theirPw, ourPw = theirPw) {
    const theirs = normal(await adoptKey(remote, theirPw, ourPw));
    const merged = normal(merge(st, theirs));
    await saveLocal(merged);
    return merged;
  }
  return { loadLocal, saveLocal, sync, adoptRemote, unlocked: () => vk.isUnlocked(), lastSynced: () => { try { return Number(localStorage.getItem(syncedKey)) || 0; } catch { return 0; } } };
}

/** Another device's key taken (see adoptRemote): every store on this phone re-encrypted. → what `remote` holds. */
async function adoptKey(remote, theirPw, ourPw) {
  const raw = await vk.unwrap(remote.keyWrap, theirPw);
  if (!raw) throw new Error('That isn\'t the Vault password used on your other device.');
  if (!(await vk.passwordOpensLocal(ourPw))) { const e = new Error('Enter this phone\'s Vault password too.'); e.needOurs = true; throw e; }
  const theirs = await vk.openWith(raw, remote.box);
  // (What's kept here under the old key, opened now, sealed again under the new one.)
  const held = [];
  for (const key of STORES) { const v = await idb.get(key); if (v?.box) { try { held.push([key, await vk.open(v.box)]); } catch { /* not this key's: left */ } } }
  await vk.adopt(raw, ourPw);
  for (const [key, data] of held) await idb.set(key, { v: 1, box: await vk.seal(data) });
  // (Face ID kept the old key: let go, so it asks for the password once, and can be set to keep the new one.)
  (await import('./passkey.js')).forgetPasskeySecret('hidden');
  return theirs;
}
