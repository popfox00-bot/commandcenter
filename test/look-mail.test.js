// The redesign (lib/app-look.js, lib/icons.js) and email (lib/mail-core.js, apps/mail/mail-core.js, the script).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { APPS, FILES_APPS } from '../web/apps/index.js';
import { LOOK, lookOf } from '../web/lib/app-look.js';
import { ICONS } from '../web/lib/icons.js';
import { eventEmails, appEmails, fingerprint, LEADS, KINDS } from '../web/lib/mail-core.js';
import { occurrences, normalizeEvent } from '../web/apps/calendar/calendar-core.js';
import { nameOf, addressOf, whenOf, avatarOf, pieces, splitQuoted, queryFor } from '../web/apps/mail/mail-core.js';

test('every app has its own icon and colour, and every icon is in the set', () => {
  for (const a of [...APPS, ...FILES_APPS]) { assert.ok(LOOK[a.id], `${a.id} has a look`); const { glyph, color } = lookOf(a.id); assert.ok(ICONS[glyph], `${a.id}: ${glyph}`); assert.match(color, /^#[0-9a-f]{6}$/); }
  for (const [g] of Object.values(LOOK)) assert.ok(ICONS[g], g);
  assert.deepEqual(lookOf('nope'), { glyph: 'layout-grid', color: '#475569' });
  // (Line icons only: no inline styles or scripts, drawn in currentColor by the <svg> around them.)
  for (const [n, body] of Object.entries(ICONS)) { assert.ok(!/style=|script|on\w+=/i.test(body), n); assert.ok(/<(path|circle|rect|line|polyline|polygon|ellipse)\b/.test(body), n); }
  // (White on every colour reads clearly: contrast at least 3:1, for the large icon.)
  const lum = (hex) => { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  for (const [id, [, color]] of Object.entries(LOOK)) assert.ok(1.05 / (lum(color) + 0.05) >= 3, `${id} ${color}`);
});

test('no emoji left on the app tiles, the Dock or the banners\' code paths', () => {
  for (const f of ['web/app.js', 'web/lib/dock.js', 'web/lib/desk.js', 'web/apps/hub.js', 'web/lib/scenes.js']) assert.ok(!/text: a\.icon|\$\{a\.icon\}/.test(readFileSync(f, 'utf8')), f);
  assert.ok(!/[🎙🔐⚙]/u.test(readFileSync('web/index.html', 'utf8').match(/<header[\s\S]*?<\/header>/)?.[0] ?? ''), 'top bar');
});

test('Calendar email reminders: when each is sent, repeats, all-day, only future, only what you chose', () => {
  const now = new Date(2026, 11, 7, 10, 0).getTime();
  const ev = (o) => normalizeEvent({ id: o.id, title: o.title ?? 'Dentist', date: o.date ?? '2026-12-09', start: '14:30', end: '15:30', location: 'Main St', notes: 'secret notes', repeat: 'none', ...o });
  const list = eventEmails([ev({ id: 'a', email: '60' }), ev({ id: 'b', email: '' }), ev({ id: 'c', title: 'Standup', date: '2026-12-07', start: '09:00', end: '', repeat: 'daily', email: '15' }), ev({ id: 'd', title: 'Holiday', allDay: true, start: '', date: '2026-12-10', email: '1440' })], occurrences, now);
  const a = list.find((r) => r.id.startsWith('cal:a:'));
  assert.equal(new Date(a.at).toString(), new Date(2026, 11, 9, 13, 30).toString());
  assert.equal(a.subject, 'Reminder: Dentist (in 1 hour)'); assert.match(a.body, /^Dentist\nWednesday, December 9, 2:30 PM – 3:30 PM\nWhere: Main St$/);
  assert.ok(!list.some((r) => /secret/.test(r.body)), 'notes stay on the phone'); assert.ok(!list.some((r) => r.id.startsWith('cal:b:')));
  const standups = list.filter((r) => r.id.startsWith('cal:c:'));
  assert.equal(standups[0].id, 'cal:c:2026-12-08:15', 'today\'s 8:45 has passed'); assert.equal(standups.length, 30);
  const d = list.find((r) => r.id.startsWith('cal:d:')); assert.equal(new Date(d.at).toString(), new Date(2026, 11, 9, 8, 0).toString()); assert.match(d.body, /\(all day\)/);
  assert.deepEqual(LEADS.map(([k]) => k), ['', '0', '15', '60', '1440', '10080']); assert.equal(normalizeEvent({ id: 'x', title: 't', date: '2026-12-09', email: '7' }).email, '');
});

test('app reminders by email: only the kinds switched on, without their emoji; a fingerprint that changes with them', () => {
  const now = Date.now(); const r = [{ id: 'bills:x:2026-12-20:ahead', at: now + 3600e3, title: '🧾 Water is due in 3 days', body: '$30' }, { id: 'plants:y:1', at: now + 7200e3, title: '🪴 Water Fern', body: '' }, { id: 'bills:old', at: now - 1, title: 'x', body: '' }];
  assert.deepEqual(appEmails(r, ['bills'], now).map((x) => [x.id, x.subject]), [['app:bills:x:2026-12-20:ahead', 'Water is due in 3 days']]);
  assert.deepEqual(appEmails(r, [], now), []); assert.ok(KINDS.some(([k]) => k === 'law'));
  assert.equal(fingerprint(appEmails(r, ['bills'], now)), fingerprint(appEmails(r, ['bills'], now))); assert.notEqual(fingerprint(appEmails(r, ['bills'], now)), fingerprint(appEmails(r, ['bills', 'plants'], now)));
});

test('Mail: senders, dates, links, quoted text, searches', () => {
  assert.equal(nameOf('"Ruiz, Ana" <ana@x.com>'), 'Ruiz, Ana'); assert.equal(nameOf('<bob@y.org>'), 'bob'); assert.equal(nameOf('Ana <a@x.com>, cat@z.com'), 'Ana, cat');
  assert.equal(addressOf('Ana <a@x.com>'), 'a@x.com');
  const now = new Date(2026, 11, 7, 18).getTime();
  assert.equal(whenOf(new Date(2026, 11, 7, 15, 5).getTime(), now), '3:05 PM'); assert.equal(whenOf(new Date(2026, 11, 3).getTime(), now), 'Dec 3'); assert.equal(whenOf(new Date(2025, 11, 3).getTime(), now), 'Dec 3, 2025');
  assert.equal(avatarOf('Ana <a@x.com>').color, avatarOf('Other name <a@x.com>').color); assert.equal(avatarOf('ana@x.com').letter, 'A');
  assert.deepEqual(pieces('See https://x.com/a?b=1. And javascript:alert(1)'), [{ text: 'See ' }, { link: 'https://x.com/a?b=1' }, { text: '. And javascript:alert(1)' }]);
  assert.deepEqual(splitQuoted('Thanks!\n\nOn Mon, Dec 7, 2026 at 3 PM Ana <a@x.com> wrote:\n> hi'), { body: 'Thanks!', quoted: 'On Mon, Dec 7, 2026 at 3 PM Ana <a@x.com> wrote:\n> hi' });
  assert.equal(queryFor('unread', ' invoice '), 'in:inbox is:unread invoice'); assert.equal(queryFor('all'), 'in:anywhere'); assert.equal(queryFor('all', 'x'), 'x');
});

test('the script: version 6, emails only your own address, Gmail read-only', () => {
  const gs = readFileSync('apps-script/saved-files.gs', 'utf8'); const manifest = JSON.parse(readFileSync('apps-script/appsscript.json', 'utf8'));
  assert.match(gs, /const VERSION = 6;/);
  for (const m of gs.matchAll(/MailApp\.sendEmail\(\{ to: (\w+)/g)) assert.equal(m[1], 'to');
  assert.ok(!/GmailApp|Users\.(Messages|Threads)\.(modify|trash|delete|send|insert)/.test(gs), 'nothing changed in your mail');
  assert.ok(manifest.oauthScopes.includes('https://www.googleapis.com/auth/gmail.readonly')); assert.ok(!manifest.oauthScopes.some((s) => s === 'https://mail.google.com/' || /gmail\.(modify|send|compose)/.test(s)));
  new Function(gs);
});
