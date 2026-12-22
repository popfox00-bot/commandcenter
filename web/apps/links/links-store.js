// 🔗 Links' keeping (lib/vault-sync.js): the links, with their folders and stars, encrypted with the Vault's data key on
// this phone (IndexedDB `links.enc`) and in Saved Files (your Drive: Vault/links.ccl), synced by themselves and merged
// link by link (links-core.js mergeStates). The list from before 4.53 (not encrypted) is brought in and removed.

import { idb } from '../../lib/idb.js';
import { vaultStore } from '../../lib/vault-sync.js';
import { normalState, mergeStates, sameState } from './links-core.js';

const OLD = 'links.list';
export const DRIVE_FILE = 'links.ccl';

export const { loadLocal, saveLocal, sync, adoptRemote, unlocked, lastSynced } = vaultStore({
  local: 'links.enc', file: DRIVE_FILE, kind: 'command-center-links', syncedKey: 'cc.links.synced',
  normal: normalState, merge: mergeStates, same: sameState,
  async migrate(st, save) {
    const old = await idb.get(OLD);
    if (!Array.isArray(old) || !old.length) return st;
    const next = mergeStates(st, { links: old.map((l) => ({ ...l, edited: l.added ?? 0 })) });
    await save(next); await idb.del(OLD);
    return next;
  },
});
