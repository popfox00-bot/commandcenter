// On a computer (a wide window and a mouse): a desk, all on the one screen. Three monitors on it, each its own part
// of Command Center (Productivity, Creativity, Games, as the home screen groups them, your moves included), each with
// its own app open at once: an app opens on its group's monitor and the others stay as they are (‹ back to its apps,
// ⤢ a wider monitor). Behind them a window: the sky as it is now where you are (its colour from the sun's height, day
// and night) and the weather outside (desk-sky.js). On the desk an alarm clock (set it, it rings, snooze) and a desk
// calendar (today, and what's next from Calendar). The Dock along the bottom and every app work as on the phone.
import { el, store } from './dom.js';
import { skyWindow } from './desk-sky.js';

const STATE = 'cc.desk'; // (session: each monitor's app)
export const ALARM = 'cc.desk.alarm'; // { time: 'HH:MM', on, rung (the day it last rang), snooze (ms) }
export const isDeskWidth = () => typeof matchMedia === 'function' && matchMedia('(min-width: 1400px) and (pointer: fine)').matches;

/**
 * The desk. `o`: { apps, categories: [[id, name]], catOf(id), homeApps(), mountInto(host, app, id), updatesCard(),
 * weather() (Weather's summary, or null), events() (→ Promise of Calendar's events) }. → { route(app, hash), screens } or null.
 */
export function startDesk(o) {
  if (!isDeskWidth()) return null;
  document.body.classList.add('desk-on');
  const cats = o.categories.slice(0, 3);
  const read = () => { try { return { screens: [null, null, null], ...(JSON.parse(sessionStorage.getItem(STATE)) ?? {}) }; } catch { return { screens: [null, null, null] }; } };
  const keep = (s) => { try { sessionStorage.setItem(STATE, JSON.stringify(s)); } catch { /* private mode */ } };
  const st = read();
  const root = el('section', { id: 'desk', class: 'desk', 'aria-label': 'Desk' });
  document.querySelector('#view-app').after(root);

  // ---- the window, behind the monitors ----
  const place = () => { const pl = store.json('cc.updates.place', null) ?? {}; return { lat: Number(pl.lat ?? 39.7436), lon: Number(pl.lon ?? -105.0617), name: pl.name || 'Lakewood, CO' }; };
  const weatherNow = () => { try { return o.weather() ?? null; } catch { return null; } };
  const sky = el('canvas', { class: 'desk-sky', 'aria-hidden': 'true' }); const label = el('span', { class: 'desk-window-label' });
  root.append(el('a', { class: 'desk-window', href: '#/updates/weather', 'aria-label': 'The window: the sky and the weather now (opens Weather)' }, sky, el('span', { class: 'desk-window-bars', 'aria-hidden': 'true' }), label));
  skyWindow(sky, () => ({ ...place(), sky: weatherNow()?.sky ?? '' }));
  const drawLabel = () => { const w = weatherNow(); label.textContent = w ? `${w.now != null ? `${w.now}° ` : ''}${w.sky || ''} · ${w.place}` : `${place().name} · tap for the forecast`; };
  drawLabel(); setInterval(drawLabel, 60_000);

  // ---- the monitors ----
  const row = el('div', { class: 'desk-monitors' }); root.append(row);
  const screens = cats.map(([id, name], i) => {
    const host = el('div', { class: 'dscreen-host' });
    const title = el('span', { class: 'dscreen-app' }); const back = el('a', { class: 'dscreen-back', href: '#/', 'aria-label': `${name}: its apps`, text: '‹' });
    const mon = el('div', { class: 'dmon', 'data-monitor': String(i + 1) });
    const wide = el('button', { type: 'button', class: 'icon-btn dscreen-wide', 'aria-label': `A wider monitor for ${name}`, 'aria-pressed': 'false', text: '⤢', onclick: () => { const on = mon.classList.toggle('wide'); wide.setAttribute('aria-pressed', String(on)); } });
    const node = el('section', { class: 'dscreen', 'data-screen': String(i + 1), 'aria-label': `${name} screen` },
      el('header', { class: 'dscreen-head' }, back, el('strong', { class: 'dscreen-name', text: name }), title, el('span', { class: 'grow' }), wide), host);
    back.addEventListener('click', (e) => { e.preventDefault(); close(i); });
    mon.append(el('div', { class: 'dmon-bezel' }, node, el('span', { class: 'dmon-led', 'aria-hidden': 'true' })), el('span', { class: 'dmon-neck', 'aria-hidden': 'true' }), el('span', { class: 'dmon-foot', 'aria-hidden': 'true' }));
    row.append(mon);
    return { i, id, name, node, host, title, back, mounted: null };
  });

  function launcher(s) {
    const apps = o.homeApps().filter((a) => o.catOf(a.id) === s.id);
    // (An app that's a page of its own (Games, Trade Desk…): opened inside this monitor.)
    const tile = (a) => el('a', { class: 'app-tile', href: a.href, 'data-app': a.id, 'aria-label': a.name, onclick: a.href.startsWith('#/') ? null : (e) => { e.preventDefault(); page(s.i, a); } }, el('span', { class: `app-icon tint-${a.tint}`, 'aria-hidden': 'true', text: a.icon }), el('span', { class: 'app-name', text: a.name }));
    let card = null; if (s.i === 0) { try { card = o.updatesCard(); } catch { card = null; } }
    s.host.replaceChildren(el('div', { class: 'dscreen-home' }, card, el('div', { class: 'dscreen-grid' }, apps.map(tile))));
    s.title.textContent = ''; s.back.hidden = true; s.node.classList.remove('has-app'); delete s.node.dataset.scene;
  }
  function close(i) { const s = screens[i]; s.mounted?.unmount?.(); s.mounted = null; st.screens[i] = null; keep(st); launcher(s); }
  /** The monitor an app opens on: its group's (an app inside another: that one's). */
  function screenOf(app) {
    let a = app; for (let k = 0; k < 4 && a && !o.catOf(a.id) && a.parent; k++) a = o.apps.find((x) => x.id === a.parent);
    const c = a ? o.catOf(a.id) : null; const i = cats.findIndex(([id]) => id === c);
    return i >= 0 ? i : 0;
  }
  function page(i, app) {
    const s = screens[i]; s.mounted?.unmount?.(); s.node.classList.add('has-app');
    s.host.replaceChildren(el('iframe', { class: 'dscreen-frame', src: app.href, title: app.name, allow: 'fullscreen; clipboard-write; autoplay' }));
    s.mounted = { id: app.id, unmount: null }; s.title.textContent = app.name; s.back.hidden = false; st.screens[i] = `page:${app.id}`; keep(st);
  }
  async function open(i, app, hash) {
    const s = screens[i];
    if (s.mounted?.id !== app.id) { s.mounted?.unmount?.(); s.mounted = null; s.node.classList.add('has-app'); s.mounted = await o.mountInto(s.host, app, app.id); }
    s.title.textContent = app.name; s.back.hidden = false; st.screens[i] = hash; keep(st);
    // (Its look inside the monitor: its backdrop.)
    import('./scenes.js').then((m) => { const k = m.sceneKey(app.id, hash); if (k) s.node.dataset.scene = k; else delete s.node.dataset.scene; }).catch(() => {});
    for (const x of screens) x.node.classList.toggle('current', x === s);
    document.title = `${app.name} · Command Center`;
  }
  function restore(i) { const h = st.screens[i]; if (h?.startsWith('page:')) { const pa = o.apps.find((a) => a.id === h.slice(5)); if (pa) { page(i, pa); return; } } const id = h?.split('/')[1]; const app = o.apps.find((a) => a.id === id && a.load); if (app) open(i, app, h); else launcher(screens[i]); }

  // ---- the desk: an alarm clock, a calendar ----
  root.append(el('div', { class: 'desk-top', 'aria-label': 'On the desk' }, alarmClock(), deskCalendar(o)));

  for (const s of screens) launcher(s);
  for (const s of screens) if (st.screens[s.i]) restore(s.i);
  return {
    screens,
    /** Show `app` on its monitor (or, with none, every monitor's apps): true when handled here. */
    async route(app, hash) {
      if (!app) { if (hash === '#/' || hash === '' || hash === '#') for (const s of screens) close(s.i); return true; }
      await open(screenOf(app), app, hash); return true;
    },
  };
}

// ---- the alarm clock: the time, an alarm to set; it rings (snooze 9 minutes, or stop) ----
const two = (n) => String(n).padStart(2, '0');
const hm = (d) => `${two(d.getHours())}:${two(d.getMinutes())}`;
const day = (d) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
/** Whether the alarm should ring at `now`: its time come today (not rung yet), or a snooze over. */
export function alarmDue(a, now = new Date()) {
  if (!a?.on || !a.time) return false;
  if (a.snooze) return now.getTime() >= a.snooze;
  return hm(now) === a.time && a.rung !== day(now);
}
function alarmClock() {
  const read = () => ({ time: '07:00', on: false, ...(store.json(ALARM, null) ?? {}) }); const write = (a) => store.set(ALARM, JSON.stringify(a));
  const face = el('span', { class: 'aclock-time', 'aria-live': 'off' }); const ampm = el('span', { class: 'aclock-ampm' }); const set = el('span', { class: 'aclock-set' });
  const btn = el('button', { type: 'button', class: 'aclock', 'aria-haspopup': 'dialog', 'aria-label': 'Alarm clock' }, el('span', { class: 'aclock-screen' }, face, ampm), set);
  const pop = el('div', { class: 'aclock-pop', role: 'dialog', 'aria-label': 'Alarm', hidden: true });
  let ringing = null;
  const draw = () => {
    const d = new Date(); const h = d.getHours() % 12 || 12; face.textContent = `${h}:${two(d.getMinutes())}`; ampm.textContent = d.getHours() < 12 ? 'AM' : 'PM';
    const a = read(); set.textContent = a.on ? `⏰ ${fmt(a.time)}${a.snooze ? ' (snoozed)' : ''}` : '⏰ off'; btn.classList.toggle('on', a.on);
    btn.setAttribute('aria-label', `Alarm clock: ${h}:${two(d.getMinutes())} ${ampm.textContent}; alarm ${a.on ? `set for ${fmt(a.time)}` : 'off'}`);
    if (!ringing && alarmDue(a, d)) ring();
  };
  const fmt = (t) => { const [H, M] = t.split(':').map(Number); return `${H % 12 || 12}:${two(M)} ${H < 12 ? 'AM' : 'PM'}`; };
  function ring() {
    const a = read(); write({ ...a, rung: day(new Date()), snooze: 0 });
    btn.classList.add('ringing'); let ctx = null;
    try { ctx = new (globalThis.AudioContext ?? globalThis.webkitAudioContext)(); } catch { ctx = null; }
    const beep = () => { if (!ctx) return; for (let k = 0; k < 3; k++) { const o2 = ctx.createOscillator(); const g = ctx.createGain(); o2.frequency.value = 880; g.gain.setValueAtTime(0.0001, ctx.currentTime + k * 0.18); g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + k * 0.18 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + k * 0.18 + 0.14); o2.connect(g).connect(ctx.destination); o2.start(ctx.currentTime + k * 0.18); o2.stop(ctx.currentTime + k * 0.18 + 0.16); } };
    beep(); const iv = setInterval(beep, 1200);
    const stop = () => { clearInterval(iv); try { ctx?.close(); } catch { /* none */ } ringing = null; btn.classList.remove('ringing'); pop.hidden = true; draw(); };
    ringing = { stop };
    pop.replaceChildren(el('strong', { class: 'aclock-ring', text: `⏰ ${fmt(a.time)}` }), el('div', { class: 'row' },
      el('button', { type: 'button', class: 'btn small-btn', text: 'Snooze 9 min', onclick: () => { write({ ...read(), snooze: Date.now() + 9 * 60_000 }); stop(); } }),
      el('button', { type: 'button', class: 'btn small-btn primary', text: 'Stop', onclick: () => { write({ ...read(), snooze: 0 }); stop(); } })));
    pop.hidden = false;
  }
  btn.addEventListener('click', () => {
    if (ringing) return; if (!pop.hidden) { pop.hidden = true; return; }
    const a = read(); const t = el('input', { type: 'time', value: a.time, 'aria-label': 'Alarm time' }); const on = el('input', { type: 'checkbox', checked: a.on ? true : null, 'aria-label': 'Alarm on' });
    const save = () => { write({ ...read(), time: t.value || '07:00', on: on.checked, rung: on.checked && t.value === hm(new Date()) ? day(new Date()) : read().rung, snooze: 0 }); draw(); };
    t.addEventListener('change', save); on.addEventListener('change', save);
    pop.replaceChildren(el('strong', { text: 'Alarm' }), el('label', { class: 'field' }, el('span', { text: 'Time' }), t), el('label', { class: 'switch-row' }, on, el('span', { text: 'On' })),
      el('p', { class: 'small muted', text: 'It rings here while Command Center is open on this computer.' }), el('button', { type: 'button', class: 'btn small-btn ghost', text: 'Done', onclick: () => { pop.hidden = true; } }));
    pop.hidden = false; t.focus();
  });
  draw(); setInterval(draw, 1000);
  return el('div', { class: 'desk-item desk-clock' }, btn, pop);
}

// ---- the desk calendar: the month, today's date and day; what's next from Calendar ----
function deskCalendar(o) {
  const month = el('span', { class: 'dcal-month' }); const num = el('span', { class: 'dcal-day' }); const wd = el('span', { class: 'dcal-weekday' }); const next = el('span', { class: 'dcal-next' });
  const card = el('a', { class: 'dcal', href: '#/updates/calendar', 'aria-label': 'Desk calendar (opens Calendar)' }, el('span', { class: 'dcal-rings', 'aria-hidden': 'true' }), month, num, wd, next);
  let shown = '';
  const draw = async () => {
    const d = new Date(); const key = day(d);
    if (shown !== key) { shown = key; month.textContent = d.toLocaleDateString([], { month: 'long' }); num.textContent = String(d.getDate()); wd.textContent = d.toLocaleDateString([], { weekday: 'long' }); }
    try {
      const list = await o.events(); const n = list.find((x) => x.at >= Date.now() - 3600_000);
      next.textContent = n ? `Next: ${n.title}${n.when ? ` · ${n.when}` : ''}` : 'Nothing coming up';
    } catch { next.textContent = ''; }
    card.setAttribute('aria-label', `Desk calendar: ${wd.textContent}, ${month.textContent} ${num.textContent}. ${next.textContent} (opens Calendar)`);
  };
  draw(); setInterval(draw, 60_000);
  return el('div', { class: 'desk-item desk-cal' }, card);
}
