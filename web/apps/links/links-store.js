// 🔗 Links' keeping: the links (with their folders and stars) encrypted with the Vault's data key (lib/vault-key.js),
// on this phone (IndexedDB `links.enc`) and in Saved Files (your Drive: Vault/links.ccl), where every change goes by
// itself. That file holds the links encrypted, and the data key locked with the Vault's password: any device of yours
// opens it with that password. Copies from two devices are merged link by link (links-core.js mergeStates). Drive
// never sees a link, a title, a note or a picture: only what's encrypted.

import { idb } from '../../lib/idb.js';
import * as vk from '../../lib/vault-key.js';
import { normalState, mergeStates, sameState } from './links-core.js';

const LOCAL = 'links.enc';          // { box (sealed state) }
const OLD = 'links.list';           // (before 4.53: the links as they were, not encrypted)
const SYNCED = 'cc.links.synced';   // localStorage: when the Drive copy last matched this phone's
export const DRIVE_FOLDER = 'Vault'; export const DRIVE_FILE = 'links.ccl';

/** Whether the data key is open (the Vault opened with its password, or a Face ID that keeps it). */
export const unlocked = () => vk.isUnlocked();

/** This phone's links (opened), the old unencrypted list brought in (and removed) the first time. */
export async function loadLocal() {
  const v = await idb.get(LOCAL);
  let st = v?.box ? normalState(await vk.open(v.box)) : normalState(null);
  const old = await idb.get(OLD);
  if (Array.isArray(old) && old.length) {
    st = mergeStates(st, { links: old.map((l) => ({ ...l, edited: l.added ?? 0 })) });
    await saveLocal(st); await idb.del(OLD);
  }
  return st;
}

/** Kept on this phone, encrypted. */
export async function saveLocal(st) { await idb.set(LOCAL, { v: 1, box: await vk.seal(st) }); }

/** The file for Saved Files: the state sealed, and the data key locked with the Vault's password. */
async function driveFile(st) {
  const wrap = (() => { try { return JSON.parse(localStorage.getItem('cc.vault.keywrap') ?? 'null'); } catch { return null; } })();
  const body = { v: 1, kind: 'command-center-links', at: Date.now(), keyWrap: wrap, box: await vk.seal(st) };
  return new File([JSON.stringify(body)], DRIVE_FILE, { type: 'application/json' });
}

/**
 * Sync with Saved Files: its copy downloaded and merged in, and the merged copy sent back when it had less.
 * `api`: a Saved Files client. → { state, changed (this phone's copy changed), status: 'synced' | 'other-key' (the
 * Drive copy was made with another key: needs that device's Vault password, `remote` kept for it) , remote }.
 */
export async function sync(api, st) {
  const { filesIn } = await import('../../lib/saved-files.js');
  const files = await filesIn(api, DRIVE_FOLDER).catch(() => []);
  const f = files.find((x) => x.name === DRIVE_FILE);
  if (!f) { await api.upload(await driveFile(st), '', DRIVE_FOLDER); mark(); return { state: st, changed: false, status: 'synced' }; }
  const remote = JSON.parse(await (await api.download(f.id)).text());
  let theirs;
  try { theirs = await vk.open(remote.box); } catch { return { state: st, changed: false, status: 'other-key', remote }; }
  const merged = mergeStates(st, theirs);
  const changed = !sameState(merged, st);
  if (changed) await saveLocal(merged);
  if (!sameState(merged, theirs)) await api.upload(await driveFile(merged), '', DRIVE_FOLDER);
  mark();
  return { state: merged, changed, status: 'synced' };
}
const mark = () => { try { localStorage.setItem(SYNCED, String(Date.now())); } catch { /* private mode */ } };
export const lastSynced = () => { try { return Number(localStorage.getItem(SYNCED)) || 0; } catch { return 0; } };

/**
 * The Drive copy made with another device's key, opened with the Vault password used there (`theirPw`). This phone
 * then takes that key as its own (locked with `ourPw`, this phone's Vault password: the same one if left out), its
 * links merged in. → the merged state, or throws with why.
 */
export async function adoptRemote(remote, st, theirPw, ourPw = theirPw) {
  const raw = await vk.unwrap(remote.keyWrap, theirPw);
  if (!raw) throw new Error('That isn\'t the Vault password used on your other device.');
  if (!(await vk.passwordOpensLocal(ourPw))) { const e = new Error('Enter this phone\'s Vault password too.'); e.needOurs = true; throw e; }
  const theirs = normalState(await vk.openWith(raw, remote.box));
  await vk.adopt(raw, ourPw);
  // (Face ID kept the old key: let go, so it asks for the password once, and can be set to keep the new one.)
  (await import('../../lib/passkey.js')).forgetPasskeySecret('hidden');
  const merged = mergeStates(st, theirs);
  await saveLocal(merged);
  return merged;
}
