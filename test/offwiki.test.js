import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LIBRARIES, GROUPS } from '../web/apps/offwiki/offwiki-data.js';
import { kitFiles, librariesTxt, readMe, TOOLS } from '../web/apps/offwiki/offwiki-kit.js';
import { excerptOf, keyOf, safeSrc } from '../web/apps/offwiki/offwiki-read.js';
import { createZip, readZip } from '../web/lib/zip.js';

test('the libraries: real Kiwix files (path, size, date), each in a group; the full Wikipedia about 119 GiB', () => {
  assert.ok(LIBRARIES.length >= 20);
  for (const l of LIBRARIES) {
    assert.match(l.path, /^[a-z_]+\/[\w.-]+_\d{4}-\d{2}[a-z]?\.zim$/, l.path); assert.equal(l.path.split('/')[1], l.file);
    assert.ok(l.bytes > 1e6 && GROUPS.some(([g]) => g === l.group) && /^\d{4}-\d{2}-\d{2}$/.test(l.date), l.file);
  }
  const wp = LIBRARIES.find((l) => l.file.startsWith('wikipedia_en_all_maxi'));
  assert.ok(Math.abs(wp.bytes / 2 ** 30 - 118.7) < 1, 'about 119 GiB');
  assert.ok(LIBRARIES.find((l) => l.file.startsWith('ifixit')).pick && LIBRARIES.find((l) => l.file.startsWith('wikipedia_en_medicine_maxi')).pick);
});

test('the Drive Kit: START/SHARE/PREPARE/UPDATE/VERIFY for each computer, scripts executable, the chosen libraries listed, nothing that erases a drive', () => {
  const libs = LIBRARIES.filter((l) => l.pick);
  const files = kitFiles(libs);
  const names = files.map((f) => f.name.replace('Offline Library/', ''));
  for (const n of ['READ ME FIRST.txt', 'OFFLINE-DRIVE.txt', 'START-Windows.bat', 'START-Mac.command', 'START-Linux.sh', 'SHARE-Windows.bat', 'SHARE-Mac.command', 'PREPARE-Windows.bat', 'PREPARE-Mac.command', 'UPDATE-Windows.bat', 'UPDATE-Mac.command', 'VERIFY-Windows.bat', 'VERIFY-Mac.command', 'tools/prepare.sh', 'tools/prepare.ps1', 'tools/libraries.txt']) assert.ok(names.includes(n), n);
  for (const f of files) if (/\.(command|sh)$/.test(f.name)) assert.equal(f.mode, 0o755, `${f.name} runs when double-clicked`);
  const txt = files.find((f) => f.name.endsWith('libraries.txt')).text;
  assert.equal(txt.trim().split('\n').filter((l) => !l.startsWith('#')).length, libs.length);
  const all = files.map((f) => f.text).join('\n');
  assert.ok(!/(^|[\s;&|(])(format(\.com)?\s+[a-z]:|diskutil\s+(erase|partition)|mkfs|diskpart|Format-Volume|Clear-Disk|rm -rf \/(\s|$)|dd if=)/im.test(all), 'never formats or erases a drive');
  // The reader only on this computer (127.0.0.1), outside links blocked; SHARE on every address.
  const start = files.find((f) => f.name.endsWith('START-Mac.command')).text; const share = files.find((f) => f.name.endsWith('SHARE-Mac.command')).text;
  assert.match(start, /--address=127\.0\.0\.1/); assert.match(start, /--blockexternal/); assert.match(start, /--attachToProcess=\$\$/); assert.match(share, /--address=0\.0\.0\.0/);
  assert.match(start, /\._\*\) ;;/, 'macOS ._ files skipped');
  assert.match(files.find((f) => f.name.endsWith('START-Windows.bat')).text, /\r\n/, 'Windows line endings');
  assert.match(readMe(), /START-Windows\.bat[\s\S]*START-Mac\.command[\s\S]*fallback/);
  assert.ok(readMe().split('\n').length < 60, 'one printed page');
  assert.equal(TOOLS.length, 5);
  assert.match(librariesTxt([{ path: 'a/b.zim', bytes: 5, name: 'B' }]), /^a\/b\.zim\t5\tB$/m);
});

test('zips keep a script runnable (Unix mode); search excerpts only mark matches; titles to keys; images only from Wikimedia', async () => {
  const z = createZip([{ name: 'a.sh', bytes: new TextEncoder().encode('#!/bin/sh\n'), mode: 0o755 }]);
  const dv = new DataView(z.buffer, z.byteOffset); let cd = -1;
  for (let i = 0; i < z.length - 4; i++) if (dv.getUint32(i, true) === 0x02014b50) { cd = i; break; }
  assert.equal(dv.getUint16(cd + 4, true) >> 8, 3, 'made by Unix'); assert.equal((dv.getUint32(cd + 38, true) >>> 16) & 0o777, 0o755);
  assert.equal((await readZip(z)).length, 1);
  assert.equal(excerptOf('Boil <span class="searchmatch">water</span> &amp; <b onclick="x">wait</b> <script>'), 'Boil <mark>water</mark> &amp; wait &lt;script&gt;'.replace('&lt;script&gt;', ''));
  assert.equal(keyOf(' First aid '), 'First_aid');
  assert.equal(safeSrc('//upload.wikimedia.org/a.png'), 'https://upload.wikimedia.org/a.png');
  assert.equal(safeSrc('https://evil.example/a.png'), ''); assert.equal(safeSrc('javascript:alert(1)'), '');
});

import { openAsBlob, readFileSync } from 'node:fs';
import { resolve as resolvePathFs } from 'node:path';
import { createHash, randomBytes } from 'node:crypto';
import { openZim, resolvePath } from '../web/lib/zim.js';
import { Sha256 } from '../web/lib/sha256.js';
import { PHONE, ESSENTIALS } from '../web/apps/offwiki/offwiki-phone.js';

const FIXTURE = resolvePathFs(import.meta.dirname, 'fixtures/web/medical-test.zim');

test('the ZIM reader: header, metadata, main page (through its redirect), entries by path, title search, pictures and PDFs, paths resolved', async () => {
  const z = await openZim(await openAsBlob(FIXTURE));
  assert.equal(z.head.major, 6); assert.equal(await z.title(), 'Medical test library');
  const main = await z.content(await z.mainPage());
  assert.equal(main.entry.path, 'index.html'); assert.match(new TextDecoder().decode(main.bytes), /Start here/);
  assert.deepEqual((await z.searchTitles('b')).map((t) => t.title), ['Bleeding', 'Burns']);
  assert.deepEqual((await z.searchTitles('DEH')).map((t) => t.title), ['Dehydration'], 'any case');
  assert.deepEqual(await z.searchTitles('zzz'), []);
  const img = await z.content(await z.get('images/bandage.png'));
  assert.equal(img.mime, 'image/png'); assert.deepEqual([...img.bytes.subarray(1, 4)], [80, 78, 71]);
  assert.equal((await z.get('manuals/first-aid.pdf')).mime, 'application/pdf');
  assert.equal(await z.get('missing.html'), null);
  assert.ok(/html/.test((await z.random()).mime));
  await assert.rejects(openZim(new Blob([new Uint8Array(100)])), /isn't a ZIM/);
  assert.equal(resolvePath('wiki/Burns', '../images/a%20b.png#x'), 'images/a b.png');
  assert.equal(resolvePath('a/b/c.html', './d.html'), 'a/b/d.html');
});

test('the app\'s SHA-256 a piece at a time (as the download worker uses it) matches the whole thing; the phone set is the small medical guides', () => {
  for (const n of [0, 1, 55, 56, 64, 1000, 70001]) {
    const b = randomBytes(n); const h = new Sha256(); for (let i = 0; i < n; i += 333) h.update(b.subarray(i, i + 333));
    assert.equal(h.hex(), createHash('sha256').update(b).digest('hex'), `${n} bytes`);
  }
  const f = readFileSync(FIXTURE); const whole = new Sha256(); whole.update(f); assert.equal(whole.hex(), createHash('sha256').update(f).digest('hex'));
  assert.ok(PHONE.every((l) => l.group === 'medical')); assert.ok(PHONE[0].bytes <= PHONE[PHONE.length - 1].bytes);
  assert.ok(ESSENTIALS.every((f2) => PHONE.some((l) => l.file === f2)));
  assert.ok(PHONE.filter((l) => ESSENTIALS.includes(l.file)).reduce((a, l) => a + l.bytes, 0) < 400e6, 'the essentials under 400 MB');
});
