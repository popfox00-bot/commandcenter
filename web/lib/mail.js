// Email reminders, on the phone: what's due to be emailed (lib/mail-core.js) is sent to your Saved Files script,
// which emails each to your own address at its time (apps-script/saved-files.gs, version 6). Sent again only when
// it changes (and once a day, so the 30 days ahead keep rolling). Nothing at all is sent until an event has its
// own email reminder or a kind of reminder is switched on in Settings → Email.
import { store } from './dom.js';
import { idb } from './idb.js';
import { getConfig, savedFiles } from './saved-files.js';
import { KEY, SYNCED, eventEmails, appEmails, fingerprint } from './mail-core.js';

export const prefs = () => ({ kinds: [], ...(store.json(KEY, null) ?? {}) });
export const setPrefs = (p) => { store.set(KEY, JSON.stringify(p)); };

/** What would be emailed now: [{ id, at, subject, body }]. */
export async function pending(now = Date.now()) {
  const { occurrences, normalizeEvent } = await import('../apps/calendar/calendar-core.js');
  const events = ((await idb.get('calendar.events').catch(() => null)) ?? []).map(normalizeEvent).filter(Boolean);
  let list = eventEmails(events, occurrences, now);
  const kinds = prefs().kinds;
  if (kinds.length) {
    const r = await import('./reminders.js');
    const { scheduleOf } = await import('../apps/garage/garage-core.js').catch(() => ({}));
    const { plantReminders } = await import('../apps/plants/plants-core.js').catch(() => ({}));
    const { billReminders } = await import('../apps/bills/bills-core.js').catch(() => ({}));
    const { warrantyReminders } = await import('../apps/inventory/inventory-core.js').catch(() => ({}));
    const get = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
    const every = Object.fromEntries(Object.keys(r.DEFAULTS).map((k) => [k, true]));
    list = list.concat(appEmails(r.remindersFrom({ get, now, prefs: { ...every, ahead: r.settings().ahead }, scheduleOf, plantReminders, billReminders, warrantyReminders }), kinds, now));
  }
  return list.sort((a, b) => a.at - b.at).slice(0, 500);
}

/** Send what's to be emailed to the script, when it's changed (or `force`). → { sent, count, to } or { skipped }. */
export async function syncEmail({ force = false, now = Date.now(), fetch } = {}) {
  const cfg = getConfig(); if (!cfg) return { skipped: 'Saved Files isn\'t connected' };
  const list = await pending(now); const fp = fingerprint(list); const last = store.json(SYNCED, null);
  if (!force && last && last.fp === fp && now - last.at < 86400000) return { skipped: 'unchanged' };
  if (!list.length && !last) return { skipped: 'nothing to email' };
  const api = savedFiles(cfg, fetch ? { fetch } : {});
  const r = await api.remindSync(list);
  store.set(SYNCED, JSON.stringify({ fp, at: now, count: r.count, to: r.to }));
  return { sent: true, count: r.count, to: r.to };
}
/** In the background (app opened, reminders changed, an event saved): sync, quietly. */
export function syncSoon() { setTimeout(() => { syncEmail().catch(() => {}); }, 1500); }
