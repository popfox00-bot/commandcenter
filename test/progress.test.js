// The app-wide work and save tracker (web/lib/progress.js): the Saved pill's state, tasks with steps, and the small
// steps (an upload) that only show under the task an app is running.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { task, snapshot, saveState, localSave, localSaved, localFailed, cloudSave, cloudCheck, withTask, _reset } from '../web/lib/progress.js';

beforeEach(() => _reset());

test('the Saved pill: idle, saving, saved; syncing, synced; a failed send is Not synced until one goes through', () => {
  assert.equal(snapshot().save.state, 'idle');
  const done = localSave(); assert.equal(snapshot().save.state, 'saving'); done(); assert.equal(snapshot().save.state, 'saved');
  const sent = cloudSave(); assert.equal(snapshot().save.state, 'syncing'); sent(); assert.equal(snapshot().save.state, 'synced');
  const s2 = cloudSave(); s2(false, new Error('offline')); assert.equal(snapshot().save.state, 'error'); assert.equal(snapshot().save.cloudError, 'offline');
  const s3 = cloudSave(); s3(); assert.equal(snapshot().save.state, 'synced');
  // (A change here after the last send: saved on the phone, not synced.)
  assert.equal(saveState({ localPending: 0, cloudPending: 0, localAt: 10000, cloudAt: 1000, cloudError: '', cloudErrorAt: 0, localError: '' }), 'saved');
  localFailed('full'); assert.equal(snapshot().save.state, 'error'); localSaved(); assert.notEqual(snapshot().save.state, 'error');
});

test('a task: steps out of a total, then done with what was done (or failed with why), and kept in Done lately', async () => {
  const t = task('Backing up', { total: 4 }); t.step(1, 'one'); let [s] = snapshot().tasks;
  assert.equal(s.fraction, 0.25); assert.equal(s.detail, 'one'); assert.equal(s.state, 'running');
  t.step(3, 'x', 6); [s] = snapshot().tasks; assert.equal(s.total, 6); assert.equal(s.fraction, 0.5);
  t.done('Backed up 4'); [s] = snapshot().tasks; assert.equal(s.state, 'done'); assert.equal(s.fraction, 1);
  assert.deepEqual(snapshot().recent.map((r) => [r.label, r.ok, r.message]), [['Backing up', true, 'Backed up 4']]);
  await assert.rejects(withTask('Exporting', async () => { throw new Error('no room'); }), /no room/);
  assert.deepEqual(snapshot().recent[0], { ...snapshot().recent[0], label: 'Exporting', ok: false, message: 'no room' });
});

test('an upload while a backup runs is the backup\'s detail, not a card of its own; on its own it is its own', () => {
  const b = task('Backing up your notes'); b.detail('2 of 5');
  const up = task('Saving to Saved Files', { minor: true, detail: 'Sending 3 KB…' });
  assert.equal(snapshot().tasks.length, 1); assert.equal(snapshot().tasks[0].detail, 'Sending 3 KB…');
  up.done(); assert.equal(snapshot().tasks[0].detail, '2 of 5');
  b.done();
  // (On its own (an app opening and checking in, a plain upload): no card at all; the pill shows it.)
  const alone = task('Checking Saved Files', { minor: true }); assert.equal(snapshot().tasks.filter((t) => t.state === 'running').length, 0); alone.done();
});

test('a look at Saved Files: the pill says Checking… (yellow) until it\'s back, and a failed look isn\'t Not synced', () => {
  const sent = cloudSave(); sent(); assert.equal(snapshot().save.state, 'synced');
  const look = cloudCheck(); assert.equal(snapshot().save.state, 'checking'); assert.equal(snapshot().tasks.length, 0);
  look(); assert.equal(snapshot().save.state, 'synced', 'back to what it was');
  const s2 = cloudSave(); assert.equal(snapshot().save.state, 'syncing', 'sending outranks checking'); s2();
});
