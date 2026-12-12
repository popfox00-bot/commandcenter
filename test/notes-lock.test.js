// Encrypted Notes (web/apps/notes/notes-lock.js): the password set once, only a salt and a check value
// kept, unlock with the right password only, a wait after five wrong tries, and text/blobs sealed and opened.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeNotesLock, sealJSON, openJSON, sealBlob, openBlob } from '../web/apps/notes/notes-lock.js';

const memory = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), dump: () => [...m.values()].join('') }; };

test('Notes lock: set once, kept without the password, unlocks with the right one only', async () => {
  const store = memory(); const lock = makeNotesLock(store);
  assert.equal(lock.hasPassword(), false);
  await assert.rejects(lock.setPassword('abc'), /4 characters/);
  await lock.setPassword('river42');
  assert.ok(lock.hasPassword() && lock.isUnlocked());
  assert.doesNotMatch(store.dump(), /river42/);
  await assert.rejects(lock.setPassword('other1'), /already set/);
  lock.lock(); assert.equal(lock.isUnlocked(), false);
  // A fresh start (the app reloaded): locked until the password.
  const again = makeNotesLock(store);
  assert.equal(again.isUnlocked(), false);
  assert.equal(await again.unlock('wrong'), false);
  assert.equal(await again.unlock('river42'), true);
  assert.ok(again.key());
});

test('Notes lock: five wrong tries in a row mean a 30-second wait', async () => {
  const store = memory(); const lock = makeNotesLock(store); await lock.setPassword('river42'); lock.lock();
  const t0 = 1_000_000;
  for (let i = 0; i < 5; i++) assert.equal(await lock.unlock('nope', t0), false);
  assert.equal(lock.waitLeft(t0), 30);
  assert.equal(await lock.unlock('river42', t0 + 1000), false, 'refused while waiting');
  assert.equal(await lock.unlock('river42', t0 + 31_000), true);
});

test('Notes lock: text and files sealed with the key open again, and not with another', async () => {
  const a = makeNotesLock(memory()); await a.setPassword('river42');
  const b = makeNotesLock(memory()); await b.setPassword('river42');
  const sealed = await sealJSON(a.key(), { body: 'Card 7319', files: [{ name: 'x.pdf' }] });
  assert.doesNotMatch(JSON.stringify(sealed), /7319|x\.pdf/);
  assert.deepEqual(await openJSON(a.key(), sealed), { body: 'Card 7319', files: [{ name: 'x.pdf' }] });
  await assert.rejects(openJSON(b.key(), sealed), 'a different salt makes a different key');
  const blob = await sealBlob(a.key(), new Blob(['GIF89a…'], { type: 'image/gif' }));
  const back = await openBlob(a.key(), blob);
  assert.equal(back.type, 'image/gif'); assert.equal(await back.text(), 'GIF89a…');
});
