// 🔑 Passwords' keeping (lib/vault-sync.js): logins, two-factor codes and recovery codes encrypted with the Vault's data
// key on this phone (IndexedDB `passwords.enc`) and in Saved Files (your Drive: Vault/passwords.ccl), synced by
// themselves and merged entry by entry.

import { vaultStore } from '../../lib/vault-sync.js';
import { normalState, mergeStates, sameState } from './passwords-core.js';

export const DRIVE_FILE = 'passwords.ccl';
export const { loadLocal, saveLocal, sync, adoptRemote, unlocked, lastSynced } = vaultStore({
  local: 'passwords.enc', file: DRIVE_FILE, kind: 'command-center-passwords', syncedKey: 'cc.passwords.synced',
  normal: normalState, merge: mergeStates, same: sameState,
});
