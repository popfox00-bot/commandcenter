// Files too big for Saved Files: split into equal parts that each fit (lib/split-file.js), and Socials' big videos saved
// split into a folder of encrypted parts, joined back on another phone (socials-sync.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { byteParts, joinParts, partsNeeded, tooBig, partName, partsFolder, PART_MAX, splitFile } from '../web/lib/split-file.js';

test('byte parts: equal, each at most the limit, in order; joined back exactly; names and folder', async () => {
  const big = new Uint8Array(PART_MAX * 2 + 1234).map((_, i) => i % 251); const blob = new Blob([big], { type: 'application/zip' });
  assert.equal(partsNeeded(blob.size), 3); assert.equal(tooBig(26 * 1048576), true); assert.equal(tooBig(10 * 1048576), false);
  const parts = byteParts(blob); assert.equal(parts.length, 3);
  for (const p of parts) assert.ok(p.size <= PART_MAX); assert.ok(Math.max(...parts.map((p) => p.size)) - Math.min(...parts.map((p) => p.size)) <= 1, 'equal');
  const back = new Uint8Array(await joinParts(parts).arrayBuffer()); assert.equal(back.length, big.length); assert.ok(back.every((v, i) => v === big[i]), 'exactly the same');
  assert.equal(partName('trip.mov', 1, 5, { playable: true, ext: '.mp4' }), 'trip (part 2 of 5).mp4'); assert.equal(partName('notes.zip', 0, 3), 'notes.zip.part1of3'); assert.equal(partsFolder('trip.mov'), 'trip (parts)');
  const sp = await splitFile(new File([big], 'notes.zip', { type: 'application/zip' })); assert.equal(sp.playable, false); assert.deepEqual(sp.parts.map((p) => p.name), ['notes.zip.part1of3', 'notes.zip.part2of3', 'notes.zip.part3of3']);
});

/** A Saved Files stand-in with folders inside folders (by id), as the script has. */
function nestedDrive() {
  const folders = [{ id: 'root', name: '', parent: null }]; const files = []; let n = 0;
  const pathOf = (id) => { const out = []; for (let d = folders.find((x) => x.id === id); d && d.id !== 'root'; d = folders.find((x) => x.id === d.parent)) out.unshift(d.name); return out.join('/'); };
  return {
    files, dirs: folders,
    folders: async () => folders.filter((d) => d.id !== 'root').map((d) => ({ id: d.id, name: d.name, path: pathOf(d.id) })),
    browse: async (id) => ({ files: files.filter((f) => f.parent === id).map(({ id: fid, name }) => ({ id: fid, name })), folders: [], path: [] }),
    async mkdir(name, parent = '') { const d = { id: `d${++n}`, name, parent: parent || 'root' }; folders.push(d); return { id: d.id, name }; },
    async upload(file, from, folder) {
      if (file.size > 25 * 1024 * 1024) throw new Error('too big for Saved Files');
      let parent = 'root';
      if (folder?.id) parent = folder.id; else if (folder) { let d = folders.find((x) => x.name === folder && x.parent === 'root'); if (!d) { d = { id: `d${++n}`, name: folder, parent: 'root' }; folders.push(d); } parent = d.id; }
      const old = files.findIndex((f) => f.parent === parent && f.name === file.name); if (old >= 0) files.splice(old, 1);
      const f = { id: `x${++n}`, name: file.name, parent, bytes: new Uint8Array(await file.arrayBuffer()) }; files.push(f); return { id: f.id, name: f.name };
    },
    async download(id) { const f = files.find((x) => x.id === id); if (!f) throw new Error('gone'); return new File([f.bytes], f.name); },
  };
}

test('Socials: a video over 24 MB saved split goes to Drive as a folder of encrypted parts (each under 25 MB), and another phone gets the whole video back; one not chosen to split stays on its phone', async () => {
  const { syncSocials, pendingFiles, completeParts, partFile } = await import('../web/apps/socials/socials-sync.js');
  const { emptyState, addAccount, addPost, normalize } = await import('../web/apps/socials/socials-core.js');
  const drive = nestedDrive(); const pw = 'blue-heron-42'; const fast = { iterations: 1000 };
  const bytes = new Uint8Array(30 * 1024 * 1024).map((_, i) => (i * 7) % 256); bytes.set([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d], 0); // (an mp4's start)
  const video = new Blob([bytes], { type: 'video/mp4' }); const still = new Blob([new Uint8Array([0xff, 0xd8, 1, 2])], { type: 'image/jpeg' });
  const A = emptyState(); const me = addAccount(A, { handle: 'maya' });
  const split = addPost(A, me.id, { image: still, video, split: true, caption: 'Long one' });
  const kept = addPost(A, me.id, { image: still, video: new Blob([bytes], { type: 'video/mp4' }), caption: 'Not split' });
  assert.equal(split.split, true); assert.equal(normalize(JSON.parse(JSON.stringify({ ...A, posts: A.posts.map(({ image, video: v, ...p }) => p) }))).posts.find((p) => p.id === split.id).split, true, 'the choice kept');
  assert.equal(pendingFiles(A, [], false), 3, 'two stills and the split video; the other big video never goes');
  const r1 = await syncSocials(drive, A, pw, fast);
  const dir = drive.dirs.find((d) => d.name === `socials-m-${split.videoId}`); assert.ok(dir, 'its own folder');
  const parts = drive.files.filter((f) => f.parent === dir.id); assert.deepEqual(parts.map((f) => f.name).sort(), [partFile(0, 2), partFile(1, 2)]);
  for (const p of parts) assert.ok(p.bytes.length < 25 * 1024 * 1024, 'each fits');
  assert.ok(!drive.files.some((f) => f.name === `socials-m-${split.videoId}.ccs`)); assert.ok(!drive.files.some((f) => f.name === `socials-m-${kept.videoId}.ccs`), 'the unsplit one stays on its phone');
  assert.equal(pendingFiles(r1.state, r1.driveMedia, false), 0, 'nothing left to send');
  assert.ok(completeParts(parts.map((p) => p.name))); assert.equal(completeParts([partFile(0, 2)]), null, 'one missing: not complete');
  // Phone B: the whole video back, the same bytes.
  const r2 = await syncSocials(drive, emptyState(), pw, fast);
  const got = r2.state.posts.find((p) => p.id === split.id).video; assert.ok(got, 'there on the other phone');
  const back = new Uint8Array(await got.arrayBuffer()); assert.equal(back.length, bytes.length); assert.ok(back.every((v, i) => v === bytes[i]), 'exactly the video'); assert.equal(got.type, 'video/mp4');
  assert.equal(r2.state.posts.find((p) => p.id === kept.id).video, null, 'the unsplit one: not on this phone');
  // A sync cut off part-way (a part missing): the missing part sent next time, into the same folder.
  drive.files.splice(drive.files.findIndex((f) => f.parent === dir.id && f.name === partFile(1, 2)), 1);
  await syncSocials(drive, r1.state, pw, fast);
  assert.deepEqual(drive.files.filter((f) => f.parent === dir.id).map((f) => f.name).sort(), [partFile(0, 2), partFile(1, 2)]); assert.equal(drive.dirs.filter((d) => d.name === dir.name).length, 1, 'no second folder');
});

test('the face scanner finds the account a scan meant: by its id, else its handle (ids change when two devices merge), else the account the face matches now', async () => {
  const { resolveAccount } = await import('../web/tools/saved/scanner.js');
  const { emptyState, addAccount, setFace } = await import('../web/apps/socials/socials-core.js');
  const vec = (k) => Array.from({ length: 128 }, (_, i) => Math.sin(i * k) * 0.1);
  const s = emptyState(); const amy = addAccount(s, { handle: 'amy', avatar: new Blob(['a']) }); setFace(s, amy.id, vec(1));
  assert.equal((await resolveAccount(s, { id: amy.id }))?.id, amy.id);
  assert.equal((await resolveAccount(s, { id: 'stale-id', handle: '@Amy' }))?.id, amy.id, 'by handle');
  assert.equal((await resolveAccount(s, { id: 'stale-id', handle: 'renamed', d: vec(1).map((v) => v + 0.001) }))?.id, amy.id, 'by the face, as Socials is now');
  assert.equal(await resolveAccount(s, { id: 'stale-id', handle: 'nobody' }), null);
});
