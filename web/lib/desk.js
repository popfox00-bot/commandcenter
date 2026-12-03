// On a computer (a wide window and a mouse): three screens side by side, each its own part of Command Center
// (Productivity, Creativity, Games, as the home screen groups them, your moves included), each with its own app
// open at once. An app opens on its group's screen; the others stay as they are. Each screen has its apps to tap
// (and ‹ back to them), ⤢ to give it more room. 🖥️ Spread spreads them over your monitors: each screen in a window
// of its own, placed on its own monitor where the browser allows (Window Management), and kept in step (one opened
// from another goes to its screen's window). The Dock along the bottom and every app work as on the phone.
import { el } from './dom.js';

const STATE = 'cc.desk'; // (session: each screen's app, and whether spread)
export const isDeskWidth = () => typeof matchMedia === 'function' && matchMedia('(min-width: 1400px) and (pointer: fine)').matches;
const single = () => Number(new URLSearchParams(location.search).get('screen')) || 0; // (1–3: a window of one screen)

/**
 * The three screens. `o`: { apps, categories: [[id, name]], catOf(app), homeApps(), mountInto(host, app, id), updatesCard() }.
 * → { route(app, hash) (true: handled), screens } or null (not a computer).
 */
export function startDesk(o) {
  if (!isDeskWidth() && !single()) return null;
  document.body.classList.add('desk-on'); if (single()) document.body.classList.add('desk-single');
  const cats = o.categories.slice(0, 3);
  const read = () => { try { return { screens: [null, null, null], spread: false, ...(JSON.parse(sessionStorage.getItem(STATE)) ?? {}) }; } catch { return { screens: [null, null, null], spread: false }; } };
  const keep = (s) => { try { sessionStorage.setItem(STATE, JSON.stringify(s)); } catch { /* private mode */ } };
  let st = read();
  const root = el('section', { id: 'desk', class: 'desk', 'aria-label': 'Screens' });
  document.querySelector('#view-app').after(root);
  const screens = cats.map(([id, name], i) => {
    const host = el('div', { class: 'dscreen-host' });
    const title = el('span', { class: 'dscreen-app' }); const back = el('a', { class: 'dscreen-back', href: '#/', 'aria-label': `${name}: its apps`, text: '‹' });
    const wide = el('button', { type: 'button', class: 'icon-btn dscreen-wide', 'aria-label': `More room for ${name}`, 'aria-pressed': 'false', text: '⤢', onclick: () => { const on = node.classList.toggle('wide'); wide.setAttribute('aria-pressed', String(on)); } });
    const node = el('section', { class: 'dscreen', 'data-screen': String(i + 1), 'aria-label': `${name} screen` },
      el('header', { class: 'dscreen-head' }, back, el('strong', { class: 'dscreen-name', text: name }), title, el('span', { class: 'grow' }), wide), host);
    back.addEventListener('click', (e) => { e.preventDefault(); close(i); });
    root.append(node);
    return { i, id, name, node, host, title, back, mounted: null };
  });
  // (The spread controls: a bar above the screens.)
  const bar = el('div', { class: 'desk-bar' });
  root.before(bar);

  function launcher(s) {
    const apps = o.homeApps().filter((a) => o.catOf(a.id) === s.id);
    // (An app that's a page of its own (Games, Trade Desk…): opened inside this screen.)
    const tile = (a) => el('a', { class: 'app-tile', href: a.href, 'data-app': a.id, 'aria-label': a.name, onclick: a.href.startsWith('#/') ? null : (e) => { e.preventDefault(); page(s.i, a); } }, el('span', { class: `app-icon tint-${a.tint}`, 'aria-hidden': 'true', text: a.icon }), el('span', { class: 'app-name', text: a.name }));
    let card = null; if (s.i === 0) { try { card = o.updatesCard(); } catch { card = null; } }
    s.host.replaceChildren(el('div', { class: 'dscreen-home' }, card, el('div', { class: 'home-grid dscreen-grid' }, apps.map(tile))));
    s.title.textContent = ''; s.back.hidden = true; s.node.classList.remove('has-app');
  }
  function close(i) { const s = screens[i]; s.mounted?.unmount?.(); s.mounted = null; st.screens[i] = null; keep(st); launcher(s); }
  /** The screen an app opens on: its group's (an app inside another: that one's). */
  function screenOf(app) {
    if (single()) return single() - 1;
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
    for (const x of screens) x.node.classList.toggle('current', x === s);
    document.title = `${app.name} · Command Center`;
  }

  // ---- spread over monitors: a window per screen, kept in step ----
  const ch = typeof BroadcastChannel === 'function' ? new BroadcastChannel('cc-desk') : null;
  const wins = new Map(); // (screen index → its window, from this one)
  ch?.addEventListener('message', (e) => {
    const m = e.data ?? {};
    if (m.type === 'open' && single() - 1 === m.screen) { ch.postMessage({ type: 'ack', id: m.id }); if (location.hash !== m.hash) location.hash = m.hash; else window.focus(); }
    if (m.type === 'bye' && !single()) { wins.delete(m.screen); if (!wins.size) { st.spread = false; keep(st); drawBar(); showAll(); } }
  });
  if (single()) window.addEventListener('pagehide', () => ch?.postMessage({ type: 'bye', screen: single() - 1 }));
  const asked = new Map();
  ch?.addEventListener('message', (e) => { if (e.data?.type === 'ack') asked.get(e.data.id)?.(); });
  /** Sent to the window showing that screen; → whether one took it. */
  function sendTo(i, hash) {
    if (!ch || !st.spread) return Promise.resolve(false);
    const id = `${Date.now()}-${Math.random()}`;
    return new Promise((resolve) => { const t = setTimeout(() => { asked.delete(id); resolve(false); }, 600); asked.set(id, () => { clearTimeout(t); asked.delete(id); resolve(true); }); ch.postMessage({ type: 'open', screen: i, hash, id }); });
  }
  function showAll() { for (const s of screens) s.node.hidden = false; root.classList.remove('spread'); }
  async function spread() {
    // (Where the browser can tell, each window on a monitor of its own; else side by side to drag there.)
    let places = [];
    try { if (typeof window.getScreenDetails === 'function') { const d = await window.getScreenDetails(); const others = d.screens.filter((x) => x !== d.currentScreen); places = [others[0], others[1] ?? others[0]].filter(Boolean).map((x) => ({ left: x.availLeft, top: x.availTop, width: x.availWidth, height: x.availHeight })); } } catch { places = []; }
    const w = Math.round(screen.availWidth / 3);
    for (const i of [1, 2]) {
      const p = places[i - 1] ?? { left: (screen.availLeft ?? 0) + w * i, top: screen.availTop ?? 0, width: w, height: screen.availHeight };
      const url = `${location.pathname}?screen=${i + 1}${st.screens[i] ?? '#/'}`;
      const win = window.open(url, `cc-screen-${i + 1}`, `popup,left=${p.left},top=${p.top},width=${p.width},height=${p.height}`);
      if (win) wins.set(i, win);
    }
    if (!wins.size) { bar.querySelector('.desk-note').textContent = 'The browser blocked the new windows: allow pop-ups for this site, then try again.'; return; }
    st.spread = true; keep(st);
    for (const s of screens) if (s.i > 0) { s.mounted?.unmount?.(); s.mounted = null; s.node.hidden = true; }
    root.classList.add('spread'); drawBar();
  }
  function gather() { for (const w2 of wins.values()) { try { w2.close(); } catch { /* gone */ } } wins.clear(); st.spread = false; keep(st); showAll(); for (const s of screens) if (!s.mounted && st.screens[s.i]) restore(s.i); drawBar(); }
  function drawBar() {
    bar.replaceChildren(...[single()
      ? el('span', { class: 'small muted', text: `Screen ${single()} of 3 · ${screens[single() - 1].name}` })
      : st.spread
        ? [el('span', { class: 'small muted', text: '🖥️ Spread over your monitors: apps open on their screen\'s window.' }), el('button', { type: 'button', class: 'btn small-btn', text: 'Bring them back', onclick: gather })]
        : [el('button', { type: 'button', class: 'btn small-btn', text: '🖥️ Spread over 3 monitors', onclick: spread, title: 'Each screen in a window of its own, on its own monitor' })],
      el('span', { class: 'small muted desk-note', 'aria-live': 'polite' })].flat());
  }
  function restore(i) { const h = st.screens[i]; if (h?.startsWith('page:')) { const pa = o.apps.find((a) => a.id === h.slice(5)); if (pa) { page(i, pa); return; } } const id = h?.split('/')[1]; const app = o.apps.find((a) => a.id === id && a.load); if (app) open(i, app, h); else launcher(screens[i]); }

  if (single()) { for (const s of screens) s.node.hidden = s.i !== single() - 1; root.classList.add('one'); }
  for (const s of screens) launcher(s);
  if (!single()) { if (st.spread) { st.spread = false; keep(st); } for (const s of screens) if (st.screens[s.i]) restore(s.i); }
  drawBar();

  return {
    screens,
    /** Show `app` (or, with none, every screen's apps): true when handled here. */
    async route(app, hash) {
      if (!app) { if (hash === '#/' || hash === '' || hash === '#') { for (const s of screens) if (!single() || s.i === single() - 1) close(s.i); } return true; }
      const i = screenOf(app);
      // (Spread: on its screen's window, if that window's there.)
      if (!single() && i > 0 && st.spread && await sendTo(i, hash)) { history.replaceState(null, '', st.screens[0] ?? '#/'); return true; }
      await open(i, app, hash); return true;
    },
  };
}
