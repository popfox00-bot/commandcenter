// On a computer (a wide window and a mouse): a desk, all on the one screen. Three monitors on it, each its own part
// of Command Center (Productivity, Creativity, Games, as the home screen groups them, your moves included), each with
// its own app open at once: an app opens on its group's monitor and the others stay as they are (‹ back to its apps,
// ⤢ a wider monitor). Behind them a window: the sky as it is now where you are (its colour from the sun's height, day
// and night) and the weather outside (desk-sky.js). On the desk an alarm clock (set it, it rings, snooze) and a desk
// calendar (today, and what's coming up from Calendar) and a phone on a stand (Sports: today's games, live scores).
// What the phone's Updates card shows is on the desk itself: the weather in the window, events on the calendar, games
// on the phone. The Dock along the bottom and every app work as on the phone.
import { css, el, fill, store } from './dom.js';
import { skyWindow } from './desk-sky.js';
import { leagueBadge } from './league.js';

const STATE = 'cc.desk'; // (session: each monitor's app, which monitors are joined)
/** Where the desk's use is kept (this device only, nothing done with it yet): each app opened, the view suggested and chosen. */
export const USAGE = 'desk.usage';
/**
 * About how wide each app needs to be to show without squeezing (CSS px); others ~360 (phone-sized). From it: the view
 * suggested when an app is opened (one monitor, two, three, or full screen).
 */
export const NEED = { world: 720, gta: 720, worldtrivia: 640, lawschool: 720, garage: 640, draw: 820, files: 760, calendar: 720, minecraft: 620, mapart: 640, mcdesign: 640, tradedesk: 900, inkling: 820, games: 440, socials: 460, fm: 760, refill: 760, fashion: 760, downloads: 520, reader: 640, sports: 620, weather: 560, updates: 620 };
/** The view that fits `need` px best with monitors `w` px wide: 1, 2 or 3 monitors, or 'full'. */
export const fitFor = (need, w) => (need <= w ? 1 : need <= 2 * w ? 2 : need <= 3 * w ? 3 : 'full');
/** Which monitors join to give monitor `i` `n` of them (of 3): [first, last]; null for one. `free(j)`: monitor j has nothing open. */
export function spanFor(i, n, free = () => true) {
  if (n <= 1) return null; if (n >= 3) return [0, 2];
  return i === 0 ? [0, 1] : i === 2 ? [1, 2] : free(0) || !free(2) ? [0, 1] : [1, 2];
}
/** A use of the desk noted (appended, the last 2,000 kept; on this device only). */
let noting = Promise.resolve();
export function noteUse(e) {
  const entry = { at: Date.now(), w: innerWidth, h: innerHeight, ...e };
  // (One at a time, so two close together don't overwrite each other.)
  noting = noting.then(async () => {
    try { const { idb } = await import('./idb.js'); const list = (await idb.get(USAGE)) ?? []; list.push(entry); await idb.set(USAGE, list.slice(-2000)); } catch { /* not kept */ }
  });
  return noting;
}
export const ALARM = 'cc.desk.alarm'; // { time: 'HH:MM', on, rung (the day it last rang), snooze (ms) }
export const isDeskWidth = () => typeof matchMedia === 'function' && matchMedia('(min-width: 1400px) and (pointer: fine)').matches;

/**
 * The desk. `o`: { apps, categories: [[id, name]], catOf(id), homeApps(), mountInto(host, app, id),
 * weather() (Weather's summary, or null), ahead() (Weather's next periods: [{ name, tempF, short, precip }]),
 * games() (Sports: { today: [{ game, live, done }], next: { game, live } or null }), events() (→ Promise of Calendar's events) }. → { route(app, hash), screens } or null.
 */
export function startDesk(o) {
  if (!isDeskWidth()) return null;
  document.body.classList.add('desk-on');
  const cats = o.categories.slice(0, 3);
  const read = () => { try { return { screens: [null, null, null], span: null, ...(JSON.parse(sessionStorage.getItem(STATE)) ?? {}) }; } catch { return { screens: [null, null, null], span: null }; } };
  const keep = (s) => { try { sessionStorage.setItem(STATE, JSON.stringify(s)); } catch { /* private mode */ } };
  const st = read();
  const root = el('section', { id: 'desk', class: 'desk', 'aria-label': 'Desk' });
  // (Its own styles, only on a computer: shown once they're in.)
  root.style.visibility = 'hidden'; css(new URL('./desk.css', import.meta.url)).then(() => { root.style.visibility = ''; });
  document.querySelector('#view-app').after(root);

  // ---- the window, behind the monitors ----
  const place = () => { const pl = store.json('cc.updates.place', null) ?? {}; return { lat: Number(pl.lat ?? 39.7436), lon: Number(pl.lon ?? -105.0617), name: pl.name || 'Lakewood, CO' }; };
  const weatherNow = () => { try { return o.weather() ?? null; } catch { return null; } };
  // (Over the sky, Weather's news: now, today's high and low, rain, any alert, and the periods ahead.)
  const sky = el('canvas', { class: 'desk-sky', 'aria-hidden': 'true' }); const label = el('span', { class: 'desk-window-label' });
  const facts = el('span', { class: 'desk-window-facts' }); const alert = el('span', { class: 'desk-window-alert', hidden: true }); const ahead = el('span', { class: 'desk-window-ahead' });
  const win = el('a', { class: 'desk-window', href: '#/updates/weather' }, sky, el('span', { class: 'desk-window-bars', 'aria-hidden': 'true' }), el('span', { class: 'desk-window-news' }, el('span', { class: 'desk-window-line' }, label, facts, alert), ahead));
  root.append(win);
  skyWindow(sky, () => ({ ...place(), sky: weatherNow()?.sky ?? '' }));
  const drawLabel = () => {
    const w = weatherNow(); label.textContent = w ? `${w.now != null ? `${w.now}° ` : ''}${w.sky || ''} · ${w.place}` : `${place().name} · tap for the forecast`;
    facts.textContent = w ? [w.high != null ? `H ${w.high}°` : null, w.low != null ? `L ${w.low}°` : null, w.rain ? `${w.rain}% rain` : null].filter(Boolean).join(' · ') : ''; facts.hidden = !facts.textContent;
    alert.textContent = w?.alerts ? `⚠️ ${w.alert ?? 'Weather alert'}${w.alerts > 1 ? ` +${w.alerts - 1}` : ''}` : ''; alert.hidden = !w?.alerts;
    let next = []; try { next = (o.ahead?.() ?? []).slice(0, 4); } catch { next = []; }
    ahead.replaceChildren(...next.map((p) => el('span', { class: 'desk-ahead' }, el('strong', { text: p.name }), ` ${p.tempF != null ? `${p.tempF}°` : ''} ${p.short || ''}${p.precip ? ` · ${p.precip}%` : ''}`)));
    win.setAttribute('aria-label', `The window: ${[label.textContent, facts.textContent, alert.textContent, ...next.map((p) => `${p.name} ${p.tempF ?? ''}° ${p.short || ''}`)].filter(Boolean).join('. ')} (opens Weather)`);
  };
  drawLabel(); setInterval(drawLabel, 60_000); addEventListener('storage', (e) => { if (/^cc\.updates\./.test(e.key ?? '')) drawLabel(); });

  // ---- the monitors ----
  // (Side by side, touching. Above them: join monitors (1+2, 2+3, 1+2+3) into one, or keep them separate.)
  const join = el('div', { class: 'segmented desk-join', role: 'radiogroup', 'aria-label': 'Monitors' });
  const row = el('div', { class: 'desk-monitors' }); root.append(join, row);
  const screens = cats.map(([id, name], i) => {
    const host = el('div', { class: 'dscreen-host' });
    const title = el('span', { class: 'dscreen-app' }); const back = el('a', { class: 'dscreen-back', href: '#/', 'aria-label': `${name}: its apps`, text: '‹' });
    const mon = el('div', { class: 'dmon', 'data-monitor': String(i + 1) });
    const full = el('button', { type: 'button', class: 'icon-btn dscreen-full', 'aria-label': `Full screen: the app on ${name}`, title: 'Full screen', text: '⛶', hidden: true, onclick: () => { const s = screens[i]; const app = s.mounted && o.apps.find((a) => a.id === s.mounted.id); if (app) { noteUse({ ev: 'full', app: app.id, from: spanSize(i) }); fullScreen(app, st.screens[i]?.startsWith('page:') ? null : st.screens[i], i); } } });
    const node = el('section', { class: 'dscreen', 'data-screen': String(i + 1), 'aria-label': `${name} screen` },
      el('header', { class: 'dscreen-head' }, back, el('strong', { class: 'dscreen-name', text: name }), title, el('span', { class: 'grow' }), full), host);
    back.addEventListener('click', (e) => { e.preventDefault(); close(i); });
    mon.append(el('div', { class: 'dmon-bezel' }, node, el('span', { class: 'dmon-led', 'aria-hidden': 'true' })), el('span', { class: 'dmon-neck', 'aria-hidden': 'true' }), el('span', { class: 'dmon-foot', 'aria-hidden': 'true' }));
    row.append(mon);
    return { i, id, name, node, host, title, back, full, mon, mounted: null };
  });

  // ---- monitors joined: one of them (the one with the app) as wide as all of them, the others out of the way ----
  const spanSize = (i) => (st.span && i >= st.span[0] && i <= st.span[1] ? st.span[1] - st.span[0] + 1 : 1);
  const ownerOf = (sp) => { const inSpan = screens.slice(sp[0], sp[1] + 1); return (inSpan.find((x) => x.node.classList.contains('current') && x.mounted) ?? inSpan.find((x) => x.mounted) ?? inSpan[0]).i; };
  function applySpan() {
    const sp = st.span; const owner = sp ? (st.owner ?? ownerOf(sp)) : -1;
    for (const x of screens) {
      const inSpan = sp && x.i >= sp[0] && x.i <= sp[1];
      x.mon.hidden = !!inSpan && x.i !== owner; x.mon.style.flexGrow = inSpan && x.i === owner ? String(sp[1] - sp[0] + 1) : '';
      x.mon.classList.toggle('joined', !!inSpan && x.i === owner);
    }
    const visible = screens.filter((x) => !x.mon.hidden);
    for (const x of screens) { x.mon.classList.toggle('first', x === visible[0]); x.mon.classList.toggle('last', x === visible.at(-1)); }
    const cur = sp ? `${sp[0] + 1}+${sp[1] - sp[0] === 2 ? '2+3' : sp[1] + 1}` : 'sep';
    fill(join, [['sep', 'Separate'], ['1+2', '1 + 2'], ['2+3', '2 + 3'], ['1+2+3', '1 + 2 + 3']].map(([k, t]) => el('button', { type: 'button', role: 'radio', class: `seg${cur === k ? ' active' : ''}`, 'aria-checked': String(cur === k), 'aria-label': k === 'sep' ? 'Separate monitors' : `Join monitors ${t}`, text: t, onclick: () => setSpan(k === 'sep' ? null : k === '1+2' ? [0, 1] : k === '2+3' ? [1, 2] : [0, 2], null, 'button') })));
    for (const x of screens) fitMark(x);
    clearTimeout(fitT); fitT = setTimeout(() => { for (const x of screens) fitMark(x); }, 320); // (once the monitors have grown)
  }
  let fitT = 0;
  function setSpan(sp, owner = null, via = '') {
    const before = st.span ? st.span.join('-') : '';
    st.span = sp; st.owner = sp ? (owner ?? ownerOf(sp)) : null; keep(st); applySpan();
    if (via && before !== (sp ? sp.join('-') : '')) noteUse({ ev: sp ? 'join' : 'split', span: sp ? sp[1] - sp[0] + 1 : 1, via, app: st.owner != null ? screens[st.owner].mounted?.id ?? null : null });
  }
  // (Whether the app on a monitor fits it: then ‹ back is big; if not, ⛶ full screen stands out.)
  const monWidth = () => { const v = screens.find((x) => !x.mon.hidden && x.mon.style.flexGrow === ''); const r = (v ?? screens[0]).node.getBoundingClientRect(); return r.width || Math.max(320, (innerWidth - 400) / 3); };
  function fitMark(x) {
    const app = x.mounted && o.apps.find((a) => a.id === x.mounted.id); x.full.hidden = !app;
    if (!app) { x.node.classList.remove('fits', 'squeezed'); return; }
    const fits = needOf(app) <= x.node.getBoundingClientRect().width + 8;
    x.node.classList.toggle('fits', fits); x.node.classList.toggle('squeezed', !fits); x.full.classList.toggle('primary', !fits);
  }
  const needOf = (app) => NEED[app.id] ?? NEED[app.parent] ?? 360;
  addEventListener('resize', () => { for (const x of screens) fitMark(x); });

  // ---- opening an app from a monitor: asked how (1, 2 or 3 monitors, or full screen), the best fit first ----
  let pendingFull = null;
  function askOpen(s, a, go) {
    const w = monWidth(); const best = fitFor(needOf(a), w);
    const pick = (choice) => {
      pop.remove(); noteUse({ ev: 'open', app: a.id, need: needOf(a), monW: Math.round(w), suggested: best, chosen: choice, via: 'prompt' });
      if (choice === 'full') { pendingFull = a; go(); return; }
      setSpan(spanFor(s.i, choice, (j) => !screens[j].mounted), s.i); go();
    };
    const opt = (choice, text) => el('button', { type: 'button', class: `btn${choice === best ? ' primary' : ''}`, 'data-choice': String(choice), onclick: () => pick(choice) }, el('span', { text }), choice === best ? el('span', { class: 'fit-hint', text: 'Fits best' }) : null);
    const pop = el('div', { class: 'desk-open-pop', role: 'dialog', 'aria-label': `Open ${a.name}` },
      el('strong', { text: `Open ${a.name}` }),
      opt(1, 'Open with 1 monitor'), opt(2, 'Open with 2 monitors'), opt(3, 'Open with 3 monitors'), opt('full', 'Full Screen'),
      el('button', { type: 'button', class: 'btn ghost small-btn', text: 'Cancel', onclick: () => { pop.remove(); noteUse({ ev: 'open', app: a.id, suggested: best, chosen: null, via: 'prompt' }); } }));
    document.querySelectorAll('.desk-open-pop').forEach((p) => p.remove());
    s.node.append(pop); pop.querySelector('.btn.primary')?.focus();
    pop.addEventListener('keydown', (e) => { if (e.key === 'Escape') pop.remove(); });
  }

  // ---- full screen: the app over the whole desk, a page of its own; ‹ Desk back ----
  const fullBox = el('section', { class: 'desk-full', 'aria-label': 'Full screen', hidden: true });
  root.append(fullBox); let fullOff = null;
  async function fullScreen(app, hash, fromScreen = null) {
    if (fromScreen != null) { const s = screens[fromScreen]; s.mounted?.unmount?.(); s.mounted = null; st.screens[fromScreen] = null; launcher(s); }
    fullOff?.(); fullOff = null;
    const host = el('div', { class: 'desk-full-host' });
    fill(fullBox, el('header', { class: 'desk-full-head' }, el('button', { type: 'button', class: 'btn desk-full-back', text: '‹ Desk', onclick: () => exitFull() }), el('strong', { text: app.name })), host);
    fullBox.dataset.app = app.id; fullBox.hidden = false; root.classList.add('full-on'); st.full = hash ?? `page:${app.id}`; keep(st);
    if (!hash) { host.append(el('iframe', { class: 'dscreen-frame', src: app.href, title: app.name, allow: 'fullscreen; clipboard-write; autoplay' })); fullOff = () => {}; }
    else { const m = await o.mountInto(host, app, app.id); fullOff = () => m?.unmount?.(); }
    fullBox.dataset.app = app.id; document.title = `${app.name} · Command Center`;
  }
  function exitFull(go = true) {
    if (fullBox.hidden) return; const id = fullBox.dataset.app; fullOff?.(); fullOff = null; fill(fullBox); fullBox.hidden = true; root.classList.remove('full-on'); st.full = null; keep(st);
    noteUse({ ev: 'exit-full', app: id }); if (go && location.hash !== '#/') location.hash = '#/';
  }
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !fullBox.hidden && !document.querySelector('dialog[open]')) exitFull(); });

  function launcher(s) {
    const apps = o.homeApps().filter((a) => o.catOf(a.id) === s.id);
    // (An app that's a page of its own (Games, Trade Desk…): opened inside this monitor.)
    const tile = (a) => el('a', { class: 'app-tile', href: a.href, 'data-app': a.id, 'aria-label': a.name, onclick: (e) => { e.preventDefault(); askOpen(s, a, () => { if (!a.href.startsWith('#/')) { if (pendingFull) { pendingFull = null; fullScreen(a, null); } else page(s.i, a); } else if (location.hash === a.href) route(a, a.href); else location.hash = a.href; }); } }, el('span', { class: `app-icon tint-${a.tint}`, 'aria-hidden': 'true', text: a.icon }), el('span', { class: 'app-name', text: a.name }));
    s.host.replaceChildren(el('div', { class: 'dscreen-home' }, el('div', { class: 'dscreen-grid' }, apps.map(tile))));
    s.title.textContent = ''; s.back.hidden = true; s.node.classList.remove('has-app'); delete s.node.dataset.scene;
  }
  function close(i) { const s = screens[i]; s.mounted?.unmount?.(); s.mounted = null; st.screens[i] = null; keep(st); launcher(s); fitMark(s); }
  /** The monitor an app opens on: its group's (an app inside another: that one's). */
  function screenOf(app) {
    let a = app; for (let k = 0; k < 4 && a && !o.catOf(a.id) && a.parent; k++) a = o.apps.find((x) => x.id === a.parent);
    const c = a ? o.catOf(a.id) : null; const i = cats.findIndex(([id]) => id === c);
    return i >= 0 ? i : 0;
  }
  function page(i, app) {
    const s = screens[i]; s.mounted?.unmount?.(); s.node.classList.add('has-app');
    s.host.replaceChildren(el('iframe', { class: 'dscreen-frame', src: app.href, title: app.name, allow: 'fullscreen; clipboard-write; autoplay' }));
    s.mounted = { id: app.id, unmount: null }; s.title.textContent = app.name; s.back.hidden = false; st.screens[i] = `page:${app.id}`; keep(st); fitMark(s);
  }
  async function open(i, app, hash) {
    const s = screens[i];
    if (s.mounted?.id !== app.id) { s.mounted?.unmount?.(); s.mounted = null; s.node.classList.add('has-app'); const m = await o.mountInto(s.host, app, app.id); if (m.stale) return; s.mounted = m; }
    s.title.textContent = app.name; s.back.hidden = false; st.screens[i] = hash; keep(st); fitMark(s);
    // (Its look inside the monitor: its backdrop.)
    import('./scenes.js').then((m) => { const k = m.sceneKey(app.id, hash); if (k) s.node.dataset.scene = k; else delete s.node.dataset.scene; }).catch(() => {});
    for (const x of screens) x.node.classList.toggle('current', x === s);
    document.title = `${app.name} · Command Center`;
  }
  // (Monitor i shows the app: if it's hidden inside joined monitors, it becomes the one shown.)
  const show = (i) => { if (st.span && i >= st.span[0] && i <= st.span[1] && st.owner !== i) { st.owner = i; keep(st); applySpan(); } };
  function restore(i) { const h = st.screens[i]; if (h?.startsWith('page:')) { const pa = o.apps.find((a) => a.id === h.slice(5)); if (pa) { page(i, pa); return; } } const id = h?.split('/')[1]; const app = o.apps.find((a) => a.id === id && a.load); if (app) open(i, app, h); else launcher(screens[i]); }

  // ---- the desk: a phone on its stand (behind the clock), an alarm clock, a calendar ----
  root.append(el('div', { class: 'desk-top', 'aria-label': 'On the desk' }, deskPhone(o), alarmClock(), deskCalendar(o)));

  for (const s of screens) launcher(s);
  for (const s of screens) if (st.screens[s.i]) restore(s.i);
  applySpan();
  if (st.full && !st.full.startsWith('page:')) { const id = st.full.split('/')[1]; const fa = o.apps.find((a) => a.id === id && a.load); if (fa) fullScreen(fa, st.full); }
  /** Show `app` on its monitor (or full screen, if that was chosen; or, with none, every monitor's apps): true when handled here. */
  async function route(app, hash) {
    if (!app) { if (hash === '#/' || hash === '' || hash === '#') { exitFull(false); for (const s of screens) close(s.i); } return true; }
    if (pendingFull?.id === app.id) { pendingFull = null; await fullScreen(app, hash); return true; }
    if (!fullBox.hidden) { if (fullBox.dataset.app === app.id) return true; exitFull(false); }
    const i = screenOf(app); show(i); await open(i, app, hash); return true;
  }
  return { screens, route };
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

// ---- the desk calendar: the month, today's date and day; below them what's coming up from Calendar ----
function deskCalendar(o) {
  const month = el('span', { class: 'dcal-month' }); const num = el('span', { class: 'dcal-day' }); const wd = el('span', { class: 'dcal-weekday' }); const next = el('ul', { class: 'dcal-next' });
  const card = el('a', { class: 'dcal', href: '#/updates/calendar', 'aria-label': 'Desk calendar (opens Calendar)' }, el('span', { class: 'dcal-rings', 'aria-hidden': 'true' }), month, num, wd, next);
  let shown = '';
  const draw = async () => {
    const d = new Date(); const key = day(d);
    if (shown !== key) { shown = key; month.textContent = d.toLocaleDateString([], { month: 'long' }); num.textContent = String(d.getDate()); wd.textContent = d.toLocaleDateString([], { weekday: 'long' }); }
    let evs = [];
    try { evs = (await o.events()).filter((x) => x.at >= Date.now() - 3600_000).slice(0, 4); } catch { evs = []; }
    next.replaceChildren(...evs.map((n) => el('li', { class: 'dcal-ev' }, el('strong', { text: n.title || 'Untitled' }), n.when ? el('span', { text: n.when }) : null)));
    next.hidden = !evs.length; evs = evs.map((n) => `${n.title || 'Untitled'}${n.when ? ` · ${n.when}` : ''}`);
    card.setAttribute('aria-label', `Desk calendar: ${wd.textContent}, ${month.textContent} ${num.textContent}. ${evs.length ? `Coming up: ${evs.join('; ')}` : 'Nothing coming up'} (opens Calendar)`);
  };
  draw(); setInterval(draw, 60_000);
  return el('div', { class: 'desk-item desk-cal' }, card);
}

// ---- the phone on its stand: Sports (today's games of your teams, live ones first; else the next or latest) ----
const side = (x) => (x ? `${x.abbr || x.short || ''}${x.score != null ? ` ${x.score}` : ''}` : '');
const clockOf = (iso) => new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
/** The lines the phone shows: [{ id, teams, when, live }] and its heading. */
export function phoneLines(g) {
  if (g?.today?.length) return { head: g.today.some((x) => x.live) ? 'Live' : 'Today', lines: g.today.map(({ game, live, done }) => ({ id: game.id, league: game.league ?? '', teams: `${side(game.away)} @ ${side(game.home)}`, when: `${live ? `🔴 ${game.detail || 'Live'}` : done ? 'Final' : clockOf(game.date)}${game.tv && !done ? ` · 📺 ${game.tv}` : ''}`, live })) };
  const n = g?.next; if (!n?.game) return { head: 'No games', lines: [] };
  const { game } = n; const d = new Date(game.date); const dd = d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
  return { head: n.live ? 'Live' : game.completed ? 'Latest' : 'Next', lines: [{ id: game.id, league: game.league ?? '', teams: `${side(game.away)} @ ${side(game.home)}`, when: n.live ? `🔴 ${game.detail || 'Live'}` : game.completed ? `Final · ${dd}` : `${dd} ${clockOf(game.date)}${game.tv ? ` · 📺 ${game.tv}` : ''}`, live: !!n.live }] };
}
const cornerBadge = (league) => { const b = leagueBadge(league, { small: true }); b?.classList.add('corner'); return b; };
function deskPhone(o) {
  const head = el('span', { class: 'dphone-head' }); const list = el('span', { class: 'dphone-list' });
  const phone = el('div', { class: 'dphone', role: 'group' }, el('span', { class: 'dphone-notch', 'aria-hidden': 'true' }), el('span', { class: 'dphone-screen' }, el('a', { class: 'dphone-top', href: '#/updates/sports' }, el('span', { 'aria-hidden': 'true', text: '🏆' }), head), list));
  const draw = () => {
    let g = null; try { g = o.games?.() ?? null; } catch { g = null; }
    const { head: h, lines } = phoneLines(g); head.textContent = `Sports · ${h}`;
    list.replaceChildren(...(lines.length ? lines.map((x) => el('a', { class: `dphone-game has-league${x.live ? ' live' : ''}`, href: x.id ? `#/updates/sports/${encodeURIComponent(x.id)}` : '#/updates/sports' }, cornerBadge(x.league), el('strong', { text: x.teams }), el('span', { text: x.when })))
      : [el('a', { class: 'dphone-empty', href: '#/updates/sports', text: 'Open Sports to see your teams here' })]));
    phone.classList.toggle('live', lines.some((x) => x.live));
    phone.setAttribute('aria-label', `Phone: Sports · ${h}. ${lines.map((x) => `${x.teams}, ${x.when}`).join('; ') || 'no games'}`);
  };
  draw(); setInterval(draw, 30_000); addEventListener('storage', (e) => { if (/^cc\.updates\./.test(e.key ?? '')) draw(); });
  return el('div', { class: 'desk-item desk-phone' }, phone, el('span', { class: 'dphone-stand', 'aria-hidden': 'true' }));
}
