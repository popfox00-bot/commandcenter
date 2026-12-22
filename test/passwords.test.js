import { test } from 'node:test';
import assert from 'node:assert/strict';
import { base32Decode, base32Encode, hotp, totp, parseOtpauth, parseMigration, makePassword, makePassphrase, strength, mergeStates, parseRecovery, reused, shown, spaced } from '../web/apps/passwords/passwords-core.js';
import { WORDS } from '../web/apps/passwords/words.js';

// RFC 6238's test key ("12345678901234567890", and its SHA-256 / SHA-512 lengths) in base32.
const K1 = base32Encode(new TextEncoder().encode('12345678901234567890'));
const K256 = base32Encode(new TextEncoder().encode('12345678901234567890123456789012'));
const K512 = base32Encode(new TextEncoder().encode('1234567890123456789012345678901234567890123456789012345678901234'));

test('codes match RFC 4226 and RFC 6238\'s test vectors (SHA-1, SHA-256, SHA-512, 8 digits)', async () => {
  assert.deepEqual(await Promise.all([0, 1, 2, 9].map((c) => hotp({ secret: K1 }, c))), ['755224', '287082', '359152', '520489']);
  assert.equal((await totp({ secret: K1, digits: 8 }, 59000)).code, '94287082');
  assert.equal((await totp({ secret: K256, digits: 8, algorithm: 'SHA256' }, 59000)).code, '46119246');
  assert.equal((await totp({ secret: K512, digits: 8, algorithm: 'SHA512' }, 59000)).code, '90693936');
  assert.equal((await totp({ secret: K1, digits: 8 }, 1111111109000)).code, '07081804');
  assert.equal((await totp({ secret: K1 }, 59000)).left, 1);
  assert.deepEqual(base32Decode('mfrg gzdf-mz'), base32Decode('MFRGGZDFMZ'));
  assert.equal(base32Decode('not base32!'), null);
  assert.equal(spaced('123456'), '123 456');
});

test('setup links: otpauth:// (issuer from the label or the parameter); Google Authenticator\'s export, several at once', () => {
  assert.deepEqual(parseOtpauth('otpauth://totp/Example:alice@google.com?secret=JBSWY3DPEHPK3PXP&issuer=Example'), { type: 'totp', issuer: 'Example', account: 'alice@google.com', secret: 'JBSWY3DPEHPK3PXP', digits: 6, period: 30, algorithm: 'SHA1', counter: 0 }); // (the documentation's example key) secret-scan:allow
  assert.equal(parseOtpauth('otpauth://totp/ACME%20Co:john?secret=JBSWY3DPEHPK3PXP&algorithm=SHA256&digits=8&period=60').issuer, 'ACME Co'); // secret-scan:allow
  assert.equal(parseOtpauth('otpauth://totp/x?secret=!!'), null);
  // A migration payload: two accounts (secret "Hello!", name, issuer, SHA1, 6 digits, TOTP).
  const enc = (f, bytes) => [f * 8 + 2, bytes.length, ...bytes];
  const str = (s) => [...new TextEncoder().encode(s)];
  const acct = (name, issuer) => [...enc(1, str('Hello!')), ...enc(2, str(name)), ...enc(3, str(issuer)), 4 * 8, 1, 5 * 8, 1, 6 * 8, 2];
  const payload = new Uint8Array([...enc(1, acct('me@x.com', 'Site A')), ...enc(1, acct('bob', 'Site B')), 2 * 8, 1]);
  const data = btoa(String.fromCharCode(...payload));
  const got = parseMigration(`otpauth-migration://offline?data=${encodeURIComponent(data)}`);
  assert.deepEqual(got.map((g) => [g.issuer, g.account, g.secret, g.digits, g.type]), [['Site A', 'me@x.com', base32Encode(new TextEncoder().encode('Hello!')), 6, 'totp'], ['Site B', 'bob', base32Encode(new TextEncoder().encode('Hello!')), 6, 'totp']]);
});

test('passwords made at random: the length, every set used, look-alikes left out; passphrases from the EFF list; strength', () => {
  const p = makePassword({ length: 24 }); assert.equal(p.length, 24);
  assert.ok(/[a-z]/.test(p) && /[A-Z]/.test(p) && /\d/.test(p) && /[^A-Za-z0-9]/.test(p));
  assert.ok(!/[lIO01]/.test(makePassword({ length: 64 })), 'no look-alikes by default');
  assert.match(makePassword({ length: 10, upper: false, symbols: false, lower: false }), /^\d{10}$/);
  assert.equal(new Set(Array.from({ length: 50 }, () => makePassword())).size, 50);
  assert.equal(WORDS.length, 1296);
  const pp = makePassphrase(WORDS, { words: 5 }); assert.equal(pp.split('-').length, 5); assert.match(pp, /\d/); assert.match(pp, /[A-Z]/);
  assert.equal(strength('password1').score, 0);
  assert.ok(strength('correct-Horse-battery-staple7').score >= 3);
  assert.ok(strength(makePassword({ length: 20 })).score === 4);
  assert.ok(strength('Abc12345').score <= 1 && strength('Abc12345').hint);
});

test('merged between devices entry by entry; recovery codes; reuse; search and order', () => {
  const a = { items: [{ id: '1', title: 'A', password: 'x', edited: 5 }, { id: '2', title: 'B', edited: 1 }], gone: {} };
  const b = { items: [{ id: '1', title: 'A old', edited: 3 }, { id: '3', title: 'C', edited: 4 }], gone: { 2: 2 } };
  const m = mergeStates(a, b);
  assert.deepEqual(m.items.map((e) => [e.id, e.title]).sort(), [['1', 'A'], ['3', 'C']]);
  assert.deepEqual(parseRecovery('abcd-1234\nefgh-5678, ijkl-9012\n\n1234 5678').map((r) => r.code), ['abcd-1234', 'efgh-5678', 'ijkl-9012', '1234 5678']);
  assert.equal(reused([{ password: 'p' }, { password: 'p' }, { password: 'q' }]).length, 1);
  assert.deepEqual(shown([{ title: 'zeta' }, { title: 'Alpha', fav: true }, { title: 'beta', user: 'me@mail.com' }], '').map((e) => e.title), ['Alpha', 'beta', 'zeta']);
  assert.deepEqual(shown([{ title: 'zeta' }, { title: 'beta', user: 'me@mail.com' }], 'mail').map((e) => e.title), ['beta']);
});
