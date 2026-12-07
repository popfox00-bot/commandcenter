// Email reminders' rules, apart from the screen: which reminders go by email (each Calendar event's own choice,
// and the kinds of app reminders you switched on in Settings → Email), when each is sent, and its words. Only what
// you chose leaves the phone: a title, when, and where (an event's notes stay here). Your Saved Files script emails
// them to your own address (apps-script/saved-files.gs, version 6).

export const KEY = 'cc.mail'; // { kinds: ['bills', 'garage', …] } — app reminders also sent by email
export const SYNCED = 'cc.mail.synced'; // what was last sent to the script (a fingerprint), and when
export const NEEDS_VERSION = 6;
export const DAYS_AHEAD = 30;
/** A Calendar event's email reminder: minutes before it starts (all-day events: that day's 8 am, or the day before's). */
export const LEADS = [['', 'No email'], ['0', 'When it starts'], ['15', '15 minutes before'], ['60', '1 hour before'], ['1440', '1 day before'], ['10080', '1 week before']];
/** App reminders that can also go by email: [kind (reminder id prefix), what]. */
export const KINDS = [['bills', 'Bills due and free trials ending'], ['inventory', 'Warranties ending'], ['garage', 'Garage maintenance'], ['law', 'Law School deadlines'], ['plants', 'Plants to water'], ['parking', 'Parking meter'], ['clock', 'Clock timer']];

const pad = (n) => String(n).padStart(2, '0');
const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (key, hhmm = '00:00') => { const [y, m, d] = key.split('-').map(Number); const [h, mi] = hhmm.split(':').map(Number); return new Date(y, m - 1, d, h, mi); };
const clock = (hhmm) => parse('2000-01-01', hhmm).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
const longDay = (key) => parse(key).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

/**
 * Calendar events' email reminders in the next DAYS_AHEAD days: [{ id, at, subject, body }]. `occurrences`:
 * calendar-core's (events, from, to) → [{ event, date }] (repeats included).
 */
export function eventEmails(events, occurrences, now = Date.now()) {
  const from = dayKey(new Date(now - 7 * 86400000)); const to = dayKey(new Date(now + (DAYS_AHEAD + 8) * 86400000));
  const out = [];
  for (const { event: e, date } of occurrences(events.filter((x) => x.email), from, to)) {
    const mins = Number(e.email); if (!Number.isFinite(mins)) continue;
    const start = e.allDay ? parse(date, '08:00') : parse(date, e.start);
    const at = e.allDay ? start.getTime() - Math.ceil(mins / 1440) * 86400000 : start.getTime() - mins * 60000;
    if (at <= now || at > now + DAYS_AHEAD * 86400000) continue;
    const when = e.allDay ? `${longDay(date)} (all day)` : `${longDay(date)}, ${clock(e.start)}${e.end ? ` – ${clock(e.end)}` : ''}`;
    const soon = mins === 0 ? 'now' : mins < 60 ? `in ${mins} minutes` : mins < 1440 ? `in ${mins / 60} hour${mins === 60 ? '' : 's'}` : mins === 1440 ? 'tomorrow' : `in ${Math.round(mins / 1440)} days`;
    out.push({ id: `cal:${e.id}:${date}:${mins}`, at, subject: `Reminder: ${e.title} (${e.allDay && mins === 0 ? 'today' : soon})`, body: [e.title, when, e.location ? `Where: ${e.location}` : ''].filter(Boolean).join('\n') });
  }
  return out;
}
/** App reminders (lib/reminders.js's list) of the kinds switched on, in the next DAYS_AHEAD days: [{ id, at, subject, body }]. */
export function appEmails(list, kinds = [], now = Date.now()) {
  const on = new Set(kinds);
  return list.filter((r) => on.has(r.id.split(':')[0]) && r.at > now && r.at <= now + DAYS_AHEAD * 86400000)
    .map((r) => ({ id: `app:${r.id}`, at: r.at, subject: r.title.replace(/^\p{Extended_Pictographic}️?\s*/u, ''), body: r.body }));
}
/** A fingerprint of what's to be sent (to send again only when it changes). */
export const fingerprint = (list) => { let h = 2166136261; for (const c of JSON.stringify(list.map((r) => [r.id, r.at, r.subject, r.body]))) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36) + list.length; };
