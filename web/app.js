// Command Center PWA shell: home screen of apps, hash routing, service worker updates.
// No build step; every module is plain ES modules served from this folder.

import { appIcon, icon } from './lib/icon.js';
import { readFolders, writeFolders, folderOf, drop as dropInFolder, takeOut, rename as renameFolder, plan as planTiles, pages as folderPages, tidy as tidyFolders } from './lib/home-folders.js';
import { $, el, store, cssReady } from './lib/dom.js';
import { APPS, FILES_APPS, CATEGORIES, redirect, homeApps, HOME_ORDER_KEY, HOME_HIDDEN_KEY, HOME_CATS_KEY, catOf, isHidden, isLocked } from './apps/index.js';
import { isOpen as hiddenOpen } from './lib/hidden-lock.js';
import { VERSION } from './version-now.js';
import { updatesCard, weatherSummary, weatherAhead, todayGames, gameSummary } from './lib/home-extras.js';
import { updateToLatest } from './lib/update.js';
import { mountDock, dockFavorites, setFavorite, dockChoices } from './lib/dock.js';
import { loadBg, showBg } from './lib/bg-image.js';
import { startEmojiIcons } from './lib/emoji-icons.js';
import { setupAppBar, showAppBar } from './lib/app-bar.js';
import { startScreenFit, toPx, uiZoom } from './lib/screen-fit.js';
import { startSpatialNav } from './lib/spatial-nav.js';
import { startWide } from './lib/wide.js';
import { startProgressUI } from './lib/progress-ui.js';
import { getConfig as savedFilesConfig } from './lib/saved-files.js';

// (Line icons in place of the emojis in the app's own words: lib/emoji-icons.js.)
startEmojiIcons();
// (Wide windows: an app's stack of cards in two columns.)
startWide($('#app-host'));
// (The Saved pill in the top bar and the work panel above the Dock: lib/progress-ui.js.)
startProgressUI({ savedFilesSetUp: () => !!savedFilesConfig() });

// (Fitted to the screen it's on, automatically: lib/screen-fit.js.)
startScreenFit();
// (A TV's remote, and the arrow keys on the home screen and Dock: lib/spatial-nav.js.)
startSpatialNav();
const views = { home: $('#view-home'), app: $('#view-app'), jobs: $('#view-jobs') };
let mountedApp = null;
// (The Dock along the bottom: Home in the middle, two Favorites each side.)
const dock = mountDock(document.body, APPS);
window.addEventListener('cc-dock', () => dock.draw());

// The home screen, in three parts: Updates (one card of previews: the next event, the weather, your
// game; it opens the Updates page), then each category (Productivity, Creativity, Games): small tiles, four
// across, in the order set (Settings → Edit Home Screen, or here). A long press on a tile starts editing: the
// tiles wiggle, and one dragged lands where it's let go, in that category too (Minecraft into Productivity…);
// Done (or Escape) stops. (Recent edits are shown in the apps they belong to: Files, its Photo Editor, the Vault.)
// (Reminders due with no notifications allowed: listed above Updates, each dismissed with ✓.)
let reminders = null;
function remindersCard() {
  const list = reminders?.homeList() ?? []; if (!list.length) return null;
  return el('section', { class: 'card rem-card', 'aria-label': 'Reminders' }, el('h2', { class: 'rem-h', text: '🔔 Reminders' }),
    el('ul', { class: 'rem-list' }, list.map((r) => el('li', { class: 'rem-row' },
      el('a', { class: 'rem-text', href: r.url }, el('strong', { text: r.title }), el('span', { class: 'small muted', text: r.body })),
      el('button', { type: 'button', class: 'icon-btn', 'aria-label': `Done: ${r.title}`, text: '✓', onclick: () => reminders.dismiss(r.id) })))));
}
window.addEventListener('cc-reminders', () => { if (!$('#view-home').hidden) renderHome(); });
setTimeout(() => { import('./lib/reminders.js').then((m) => { reminders = m; m.startReminders(); }).catch(() => {}); }, 600);

let editing = false;
/**
 * Draw the home screen, keeping keyboard focus where it was: it's redrawn now and then (reminders, a synced layout),
 * and a TV remote's or the arrow keys' place stays on the same tile.
 */
function renderHome() {
  const f = document.activeElement;
  const was = f?.closest?.('#view-home') ? (f.dataset.app ? `[data-app="${f.dataset.app}"]` : f.dataset.folder ? `[data-folder="${f.dataset.folder}"]` : null) : null;
  drawHome();
  if (was) $('#view-home').querySelector(`.app-tile${was}`)?.focus({ preventScroll: true });
}
function drawHome() {
  let card = null; try { card = updatesCard(); } catch { card = null; }
  const searchPill = el('button', { type: 'button', class: 'home-search', 'aria-label': 'Search', onclick: () => spotlight() }, icon('search', { size: 16 }), 'Search');
  const widgetsBox = el('div', { class: 'home-widgets', 'aria-label': 'Widgets', hidden: true });
  $('#home-extras').replaceChildren(...[searchPill, widgetsBox, remindersCard(), card].filter(Boolean));
  drawWidgets(widgetsBox);
  // (Without the ones hidden in Settings → Edit Home Screen.)
  const hidden = store.json(HOME_HIDDEN_KEY, []); const moved = store.json(HOME_CATS_KEY, {});
  // (The ones you use most first, unless you've chosen your own order: lib/usage.js.)
  let apps = homeApps(store.json(HOME_ORDER_KEY, null)).filter((a) => !isHidden(a.id, hidden)); if (sortByUse()) apps = byUse(apps);
  const hiddenApps = homeApps(store.json(HOME_ORDER_KEY, null)).filter((a) => isHidden(a.id, hidden));
  const tile = (a) => el('a', { class: 'app-tile', href: a.href, 'data-app': a.id, 'aria-label': a.name },
    appIcon(a),
    el('span', { class: 'app-name', text: a.name }),
    // (While editing: ✕ hides it from the home screen, ⭐ puts it in the Dock.)
    editing ? el('button', { type: 'button', class: 'tile-act tile-hide', 'aria-label': `Hide ${a.name}`, text: '✕', onclick: (e) => { e.preventDefault(); e.stopPropagation(); setHidden(a.id, true); } }) : null,
    editing && dockChoices(APPS).some((d) => d.id === a.id) ? el('button', { type: 'button', class: 'tile-act tile-dock', 'aria-label': `Put ${a.name} in the Dock`, text: '⭐', onclick: (e) => { e.preventDefault(); e.stopPropagation(); dockPicker(a); } }) : null);
  // (Folders: an app held over another while editing. lib/home-folders.js.)
  const folders = tidyFolders(readFolders(), new Set(APPS.map((a) => a.id)));
  const folderTile = (f) => el('a', { class: 'app-tile folder-tile', href: '#/', 'data-folder': f.folder, role: 'button', 'aria-label': `${f.name}: a folder of ${f.apps.length} apps` },
    el('span', { class: 'app-icon folder-icon', 'aria-hidden': 'true' }, ...f.apps.slice(0, 4).map((a) => appIcon(a, 'folder-mini'))),
    el('span', { class: 'app-name', text: f.name }));
  const grid = $('#app-grid'); grid.classList.toggle('editing', editing);
  grid.replaceChildren(...[
    editing ? el('div', { class: 'home-edit-bar' }, el('span', { class: 'small muted', text: 'Drag apps to move them, into any category. Hold one over another to make a folder. ✕ hides one, ⭐ puts it in the Dock.' }), el('button', { type: 'button', class: 'btn primary', text: 'Done', onclick: () => setEditing(false) })) : null,
    editing && hiddenApps.length ? el('div', { class: 'home-hidden', 'aria-label': 'Hidden apps' }, el('span', { class: 'small muted', text: 'Hidden:' }), ...hiddenApps.map((a) => el('button', { type: 'button', class: 'btn small', 'aria-label': `Show ${a.name}`, onclick: () => setHidden(a.id, false) }, '+ ', appIcon(a, 'st-mini-icon'), ` ${a.name}`))) : null,
    ...CATEGORIES.filter((c) => c.id !== 'updates').map((c) => {
      const mine = apps.filter((a) => catOf(a, moved) === c.id);
      // (While editing, empty categories show too, so an app can be put in one.)
      return mine.length || editing ? el('section', { class: 'home-cat', 'aria-label': c.name, 'data-cat': c.id },
        el('h2', { class: 'home-cat-title', text: c.name }),
        el('div', { class: 'app-grid' }, ...planTiles(mine, folders).map((x) => (x.folder ? folderTile(x) : tile(x.app))), editing && !mine.length ? el('p', { class: 'home-drop-here small muted', text: 'Drop apps here' }) : null)) : null;
    })].filter(Boolean));
  applyBadges();
}
/** Widgets (lib/widgets-core.js): small cards from the apps under Search, only those with something to say. */
async function drawWidgets(box) {
  try {
    const { widgets, KEY } = await import('./lib/widgets-core.js'); const off = store.json(KEY, null)?.off ?? [];
    const list = widgets((k) => store.json(k, null), Date.now(), off);
    box.replaceChildren(...list.map((w) => { const app = APPS.find((a) => a.id === w.app);
      return el('a', { class: `home-widget${w.tone ? ` ${w.tone}` : ''}`, href: w.hash, 'aria-label': `${w.title}: ${w.value}${w.lines.length ? `. ${w.lines.join('. ')}` : ''}` },
        el('span', { class: 'hw-head' }, app ? appIcon(app, 'hw-icon') : null, el('span', { class: 'hw-title', text: w.title })),
        el('strong', { class: 'hw-value', text: w.value }), ...w.lines.map((l) => el('span', { class: 'hw-line', text: l }))); }));
    box.hidden = !list.length; box.classList.toggle('one', list.length === 1);
  } catch { box.hidden = true; }
}
/** Red badges on icons (lib/badges.js): counted after the tiles are drawn; a folder's adds up its apps'. */
let badgeCounts = new Map();
async function applyBadges() {
  const b = await import('./lib/badges.js'); if (!b.badgesOn() || editing) { badgeCounts = new Map(); return; }
  badgeCounts = await b.countBadges(); const folders = readFolders();
  for (const t of document.querySelectorAll('#app-grid .app-tile')) {
    t.querySelector('.app-badge')?.remove();
    const n = t.dataset.folder ? (folders[t.dataset.folder]?.apps ?? []).reduce((s, id) => s + (badgeCounts.get(id) ?? 0), 0) : badgeCounts.get(t.dataset.app) ?? 0;
    if (n) { t.append(el('span', { class: 'app-badge', 'aria-hidden': 'true', text: b.badgeText(n) })); t.setAttribute('aria-label', `${t.getAttribute('aria-label').replace(/, \d+\+? new$/, '')}, ${b.badgeText(n)} new`); }
  }
}
/** Spotlight (lib/spotlight.js): every app you can open (not the Vault's while it's locked). */
function spotlight() {
  const apps = [...APPS, ...FILES_APPS].filter((a) => a.href && a.id !== 'updates' && (!isLocked(a) || hiddenOpen())).map((a) => ({ id: a.id, name: a.name, note: a.note, href: a.href }));
  import('./lib/spotlight.js').then((m) => m.openSpotlight(apps));
}
function setEditing(on) { editing = on; renderHome(); if (!on) scheduleLayoutSync(); }
function setHidden(id, hide) {
  const now = Array.isArray(store.json(HOME_HIDDEN_KEY, [])) ? store.json(HOME_HIDDEN_KEY, []) : [];
  store.set(HOME_HIDDEN_KEY, JSON.stringify(hide ? [...new Set([...now, id])] : now.filter((x) => x !== id))); renderHome(); scheduleLayoutSync();
}
/** ⭐: which of the Dock's four places the app goes in (one already there swaps). */
function dockPicker(app) {
  const fav = dockFavorites(APPS); const names = ['Left 1', 'Left 2', 'Right 1', 'Right 2'];
  const box = el('div', { class: 'home-dock-pick', role: 'dialog', 'aria-modal': 'true', 'aria-label': `Put ${app.name} in the Dock` });
  const close = () => box.remove();
  box.addEventListener('click', (e) => { if (e.target === box) close(); });
  box.append(el('div', { class: 'home-dock-pick-card card' },
    el('strong', { text: `${app.name} in the Dock: which place?` }),
    el('div', { class: 'home-dock-pick-slots' }, fav.map((id, i) => { const was = APPS.find((a) => a.id === id); return el('button', { type: 'button', class: `btn${id === app.id ? ' primary' : ''}`, 'aria-label': `${names[i]} (now ${was?.name ?? 'empty'})`, text: `${names[i]} · ${was ? `${was.icon} ${was.name}` : 'empty'}`, onclick: () => { setFavorite(APPS, i, app.id); window.dispatchEvent(new Event('cc-dock')); close(); scheduleLayoutSync(); } }); })),
    el('button', { type: 'button', class: 'btn ghost', text: 'Cancel', onclick: close })));
  document.body.append(box);
}
/** The order and categories as the tiles now stand on the screen, kept. */
function saveHomeFromScreen() {
  setSortByUse(false); // (an app dragged into place: your own order from now on)
  const grid = $('#app-grid'); const shown = []; const moved = { ...store.json(HOME_CATS_KEY, {}) };
  const folders = readFolders();
  for (const sec of grid.querySelectorAll('.home-cat')) for (const t of sec.querySelectorAll('.app-tile')) {
    // (A folder: its apps, in the folder's order, where it stands.)
    const ids = t.dataset.folder ? folders[t.dataset.folder]?.apps ?? [] : [t.dataset.app];
    for (const id of ids) {
      const app = APPS.find((a) => a.id === id); if (!app) continue; shown.push(app.id);
      if ((app.cat ?? 'productivity') === sec.dataset.cat) delete moved[app.id]; else moved[app.id] = sec.dataset.cat;
    }
  }
  // (Hidden apps keep their places among the rest.)
  const all = homeApps(store.json(HOME_ORDER_KEY, null)).map((a) => a.id); const set = new Set(shown); let k = 0;
  store.set(HOME_ORDER_KEY, JSON.stringify(all.map((id) => (set.has(id) ? shown[k++] : id))));
  store.set(HOME_CATS_KEY, JSON.stringify(moved));
}
(function homeGestures() {
  const grid = $('#app-grid'); let press = null; let drag = null;
  const tileAt = (x, y) => document.elementFromPoint(x, y)?.closest?.('#app-grid .app-tile, #app-grid .home-cat');
  grid.addEventListener('contextmenu', (e) => { if (e.target.closest('.app-tile')) e.preventDefault(); });
  grid.addEventListener('click', (e) => {
    if (document.querySelector('.qa')) { e.preventDefault(); return; }
    const f = e.target.closest('.folder-tile'); if (f) { e.preventDefault(); if (!editing) openFolder(f.dataset.folder, f); return; }
    if (editing && e.target.closest('.app-tile')) e.preventDefault();
  });
  grid.addEventListener('pointerdown', (e) => {
    const t = e.target.closest('.app-tile'); if (!t || e.button > 0 || e.target.closest('.tile-act')) return;
    if (editing) { startDrag(t, e); return; }
    // (A long press, half a second without moving: its menu of shortcuts (as the iPhone's). Held on longer, or moved
    // with the menu up: editing, the tiles wiggle.)
    press = { x: e.clientX, y: e.clientY, tile: t, timer: setTimeout(() => { navigator.vibrate?.(15); quickMenu(t); press.menu = true; press.timer = setTimeout(() => { press = null; closeQuick(); setEditing(true); }, 600); }, 500) };
  });
  const cancelPress = () => { if (press) { clearTimeout(press.timer); press = null; } };
  window.addEventListener('pointermove', (e) => {
    if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) { const wasMenu = press.menu; cancelPress(); if (wasMenu) { closeQuick(); setEditing(true); } }
    if (!drag) return;
    e.preventDefault();
    drag.ghost.style.transform = `translate(${toPx(e.clientX - drag.dx)}px, ${toPx(e.clientY - drag.dy)}px)`;
    const over = tileAt(e.clientX, e.clientY); if (!over || over === drag.tile) return;
    if (over.classList.contains('app-tile')) {
      const r = over.getBoundingClientRect(); const rx = (e.clientX - r.left) / r.width; const ry = (e.clientY - r.top) / r.height;
      // (Held over the middle of another app's icon, an app makes a folder with it (or goes into the folder): the icon
      // grows to say so after a moment. Near its edges, apps move aside as before.)
      if (!drag.tile.dataset.folder && rx > 0.2 && rx < 0.8 && ry < 0.72) {
        if (drag.hover?.tile !== over) { clearHover(); drag.hover = { tile: over, timer: setTimeout(() => { if (!drag) return; over.classList.add('folder-target'); drag.target = over; navigator.vibrate?.(10); }, 450) }; }
        return;
      }
      clearHover();
      const after = e.clientX > r.left + r.width / 2;
      over.parentNode.insertBefore(drag.tile, after ? over.nextSibling : over);
    } else { const g = over.querySelector('.app-grid'); if (g && !g.contains(drag.tile)) { g.querySelector('.home-drop-here')?.remove(); g.append(drag.tile); } }
  }, { passive: false });
  function clearHover() { if (!drag) return; if (drag.hover) clearTimeout(drag.hover.timer); drag.hover = null; drag.target?.classList.remove('folder-target'); drag.target = null; }
  const end = () => {
    if (press?.menu) { clearTimeout(press.timer); press = null; return; }
    cancelPress(); if (!drag) return; const { tile, target } = drag; clearHover(); drag.ghost.remove(); tile.classList.remove('dragging'); drag = null;
    if (target && tile.dataset.app) {
      // (Into a folder: next to its target on the screen first, so the folder keeps the target's place.)
      target.after(tile); const cat = target.closest('.home-cat')?.dataset.cat; const catName = CATEGORIES.find((c) => c.id === cat)?.name ?? 'Folder';
      const tid = target.dataset.folder ?? target.dataset.app; const { folders } = dropInFolder(readFolders(), { target: tid, dragged: tile.dataset.app, name: catName });
      writeFolders(folders); if (target.dataset.folder) tile.remove();
    }
    saveHomeFromScreen(); renderHome(); scheduleLayoutSync();
  };
  window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && editing) setEditing(false); });
  function startDrag(t, e) {
    e.preventDefault(); const r = t.getBoundingClientRect();
    const ghost = t.cloneNode(true); ghost.classList.add('home-ghost'); Object.assign(ghost.style, { width: `${toPx(r.width)}px`, left: '0px', top: '0px', transform: `translate(${toPx(r.left)}px, ${toPx(r.top)}px)` }); document.body.append(ghost);
    t.classList.add('dragging'); drag = { tile: t, ghost, dx: e.clientX - r.left, dy: e.clientY - r.top, hover: null, target: null };
  }
})();

/** A tile's long-press menu: its app's shortcuts (lib/quick-actions.js), then Edit Home Screen and Hide (or a folder's Open and Rename). */
function closeQuick() { const q = document.querySelector('.qa'); if (!q) return; q.classList.add('closing'); setTimeout(() => q.remove(), 140); }
async function quickMenu(t) {
  closeQuick(); const { quickFor } = await import('./lib/quick-actions.js');
  const app = APPS.find((a) => a.id === t.dataset.app); const fid = t.dataset.folder; const f = fid ? readFolders()[fid] : null;
  const go = (hash) => { closeQuick(); if (hash.startsWith('#')) location.hash = hash.slice(1); else location.href = hash; };
  const item = (label, ic, fn, cls = '') => el('button', { type: 'button', class: `qa-item ${cls}`, role: 'menuitem', onclick: (e) => { e.stopPropagation(); fn(); } }, el('span', { text: label }), icon(ic, { size: 18 }));
  const items = app ? [...quickFor(app.id).map(([label, ic, fn]) => item(label, ic, () => { closeQuick(); fn(go); }))] : [];
  const r = t.getBoundingClientRect(); const box = el('div', { class: 'qa', role: 'menu', 'aria-label': `${app?.name ?? f?.name ?? ''} menu` });
  const card = el('div', { class: 'qa-card' },
    el('div', { class: 'qa-head' }, app ? appIcon(app) : t.querySelector('.app-icon')?.cloneNode(true), el('strong', { text: app?.name ?? f?.name ?? '' })),
    ...items,
    app ? null : item('Open', 'folder-open', () => { closeQuick(); openFolder(fid, t); }),
    item('Edit Home Screen', 'layout-grid', () => { closeQuick(); setEditing(true); }, items.length || !app ? 'sep' : ''),
    app ? item('Hide from Home', 'x', () => { closeQuick(); setHidden(app.id, true); }, 'danger') : null);
  box.append(card); box.addEventListener('click', (e) => { if (e.target === box) closeQuick(); }); document.body.append(box);
  const w = 240 * uiZoom(); const left = Math.min(Math.max(12, r.left), innerWidth - w - 12); const below = r.bottom + 8; const h = (card.offsetHeight || 200) * uiZoom(); // (on the screen's pixels)
  card.style.setProperty('left', `${toPx(left)}px`); card.style.setProperty('top', `${toPx(below + h > innerHeight - 20 ? Math.max(12, r.top - h - 8) : below)}px`);
}

/**
 * A folder opened over the home screen: its name (tap to rename), its apps four at a time (swipe for more, with page
 * dots), a long press to take one out (back beside the folder); a tap outside, or Escape, closes it.
 */
function openFolder(id, from) {
  document.querySelector('.home-folder')?.remove();
  let edit = false; const box = el('div', { class: 'home-folder', role: 'dialog', 'aria-modal': 'true' });
  const close = () => { box.classList.add('closing'); setTimeout(() => box.remove(), 160); removeEventListener('keydown', esc); renderHome(); scheduleLayoutSync(); };
  const esc = (e) => { if (e.key === 'Escape') close(); }; addEventListener('keydown', esc);
  box.addEventListener('click', (e) => { if (e.target === box) close(); });
  function draw() {
    const f = readFolders()[id]; if (!f) { close(); return; }
    const hidden = store.json(HOME_HIDDEN_KEY, []); const apps = f.apps.map((a) => APPS.find((x) => x.id === a)).filter((a) => a && !isHidden(a.id, hidden));
    box.setAttribute('aria-label', `${f.name} folder`);
    const name = edit ? el('input', { class: 'home-folder-name-in', value: f.name, maxlength: '30', 'aria-label': 'Folder name', onchange: (e) => { writeFolders(renameFolder(readFolders(), id, e.target.value)); } })
      : el('button', { type: 'button', class: 'home-folder-name', 'aria-label': `Rename ${f.name}`, text: f.name, onclick: () => { edit = true; draw(); box.querySelector('.home-folder-name-in')?.focus(); } });
    const pg = folderPages(apps);
    const strip = el('div', { class: 'home-folder-pages' }, pg.map((page) => el('div', { class: 'home-folder-page' }, page.map((a) => {
      const t = el('a', { class: 'app-tile', href: a.href, 'data-app': a.id, 'aria-label': a.name, onclick: (e) => { if (edit) { e.preventDefault(); return; } if (!a.href.startsWith('#')) notePageOpen(a.id); box.remove(); } }, appIcon(a), el('span', { class: 'app-name', text: a.name }),
        edit ? el('button', { type: 'button', class: 'tile-act tile-out', 'aria-label': `Take ${a.name} out of ${f.name}`, text: '−', onclick: (e) => { e.preventDefault(); e.stopPropagation(); writeFolders(takeOut(readFolders(), a.id)); draw(); } }) : null);
      let hold = null; t.addEventListener('pointerdown', () => { hold = setTimeout(() => { edit = true; navigator.vibrate?.(15); draw(); }, 500); });
      for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) t.addEventListener(ev, () => clearTimeout(hold));
      t.addEventListener('contextmenu', (e) => e.preventDefault());
      return t; }))));
    const dots = pg.length > 1 ? el('div', { class: 'home-folder-dots', 'aria-hidden': 'true' }, pg.map((_, i) => el('span', { class: `home-folder-dot${i ? '' : ' on'}` }))) : null;
    strip.addEventListener('scroll', () => { const i = Math.round(strip.scrollLeft / strip.clientWidth); dots?.querySelectorAll('span').forEach((d, k) => d.classList.toggle('on', k === i)); }, { passive: true });
    box.replaceChildren(el('div', { class: 'home-folder-card' }, name, el('div', { class: `home-folder-grid${edit ? ' editing' : ''}` }, strip, dots),
      edit ? el('button', { type: 'button', class: 'btn primary home-folder-done', text: 'Done', onclick: () => { edit = false; draw(); } }) : el('p', { class: 'home-folder-hint small', text: 'Hold an app to take it out' })));
  }
  draw(); document.body.append(box);
  if (from) { const r = from.getBoundingClientRect(); box.style.setProperty('--ox', `${toPx(r.left + r.width / 2)}px`); box.style.setProperty('--oy', `${toPx(r.top + r.height / 3)}px`); }
}

import { startUsage, enterApp, notePageOpen, byUse, sortByUse, setSortByUse } from './lib/usage.js';
startUsage();
// (Spotlight: pull down at the top of the home screen, or "/" on a keyboard. The Live strip: what's running now.)
setupAppBar();
import('./lib/spotlight.js').then((m) => m.pullToSearch($('#view-home'), () => { if (!$('#view-home').hidden && !editing) spotlight(); })).catch(() => {});
addEventListener('keydown', (e) => { if (e.key === '/' && !e.metaKey && !e.ctrlKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName ?? '') && !document.activeElement?.isContentEditable && !document.querySelector('dialog[open], .spot')) { e.preventDefault(); spotlight(); } });
setTimeout(() => { import('./lib/live.js').then((m) => m.startLive({ games: () => todayGames() })).catch(() => {}); }, 800);
addEventListener('cc-activity', () => { if (!$('#view-home').hidden) { applyBadges(); const w = document.querySelector('.home-widgets'); if (w) drawWidgets(w); } });

async function route() {
  const moved = redirect(location.hash);
  if (moved) { location.replace(moved); return; }
  const [, section = ''] = (location.hash || '#/').split('/');
  const app = APPS.find((a) => a.id === section && a.load);
  // (An app of the Vault, opened while it's locked: its password first, then on to where it was going.)
  if (isLocked(app) && !hiddenOpen()) { try { sessionStorage.setItem('cc.hidden.next', location.hash); } catch { /* private mode */ } location.replace('#/hidden'); return; }
  const view = section === 'jobs' ? 'jobs' : app ? 'app' : 'home';
  // (How long each app's used, for putting the ones you use most first: lib/usage.js.)
  enterApp(view === 'app' ? app.id : null);
  // (On a computer: three screens, each app on its group's (lib/desk.js); Jobs as on the phone.)
  if (desk) {
    document.body.classList.toggle('desk-jobs', view === 'jobs');
    if (view !== 'jobs') {
      for (const node of Object.values(views)) node.hidden = true;
      $('#title').textContent = 'Command Center'; $('#jobs-actions').hidden = true; $('#version').hidden = false; $('#home-settings').hidden = false; $('#home-admin').hidden = false;
      setJobsActive(false); dock.draw(app?.id ?? '');
      showAppBar(null);
      if (!(view === 'app' && ['socials', 'privatesocials'].includes(app.id))) showBg(null);
      await desk.route(app, location.hash || '#/');
      return;
    }
  }
  if (view !== 'home') editing = false;
  if (view === 'home') { renderHome(); scheduleLayoutSync(); } // the order may have changed in Settings (or on another device)
  for (const [name, node] of Object.entries(views)) node.hidden = name !== view;
  // An app inside another (Files' Photo Editor…, the Vault's Downloads…): its own name, and back to
  // the one it's in.
  const tab = (location.hash || '').split('/')[2] ?? '';
  const inFiles = app?.id === 'files' ? FILES_APPS.find((f) => f.tabs.includes(tab)) : null;
  const parent = app?.parent ? APPS.find((a) => a.id === app.parent) : null;
  const holder = app?.in ? APPS.find((a) => a.id === app.in) : null; // (inside another app: the Editor's Faces, Fashion, Reverse Fill)
  const back = $('#app-exit');
  if (inFiles) { back.href = '#/files'; back.textContent = '‹ Files'; } else if (parent) { back.href = parent.href; back.textContent = `‹ ${parent.name}`; } else { back.href = '#/'; back.textContent = '‹ Home'; }
  $('#title').textContent = { home: 'Command Center', jobs: 'Jobs', app: inFiles?.name ?? holder?.name ?? app?.name }[view];
  $('#jobs-actions').hidden = view !== 'jobs';
  // (The version on every screen of the app's own (Home, each app, Jobs): which one is running is always in
  // sight. Apps with a page of their own (WorldAtlas, Trade Desk…) have their own look.)
  $('#version').hidden = false;
  $('#home-settings').hidden = view !== 'home'; $('#home-admin').hidden = view !== 'home';
  setJobsActive(view === 'jobs');
  dock.draw(view === 'app' ? app.id : view === 'jobs' ? 'jobs' : '');

  if (view !== 'app') showAppBar(null);
  if (mountedApp && (view !== 'app' || mountedApp.id !== app.id)) {
    mountedApp.unmount?.();
    mountedApp = null;
  }
  // (Background pictures: the Vault's behind it and its apps; Socials and Private Socials put up their own; elsewhere none.)
  const inVault = view === 'app' && (app.id === 'hidden' || isLocked(app)) && app.id !== 'privatesocials'; // (Private Socials puts up its own)
  if (!(view === 'app' && ['socials', 'privatesocials'].includes(app.id))) showBg(null);
  if (inVault && hiddenOpen()) { const here = location.hash; loadBg('vault').then((b) => { if (location.hash === here && hiddenOpen()) showBg(b); }); }
  if (view === 'app' && !mountedApp) { const m = await mountInto($('#app-host'), app, app.id); if (m.stale) return; mountedApp = m; }
  // (In an app: the top bar is its bar, ‹ Home and ☰ with its sections: lib/app-bar.js.)
  if (view === 'app') showAppBar($('#app-host'));
  // (Its look: a banner along its top and a backdrop behind it (lib/scenes.js); none on Home or Jobs.)
  await showScene(view === 'app' ? app : null);
  if (view !== 'app') document.title = view === 'home' ? 'Command Center' : `${$('#title').textContent} · Command Center`;
  window.scrollTo(0, 0);
}

let scenes = null;
async function showScene(app) {
  const key = app ? (scenes ??= await import('./lib/scenes.js').catch(() => null))?.sceneKey(app.id, location.hash) ?? null : null;
  if (key) document.body.dataset.scene = key; else delete document.body.dataset.scene;
  // (No banner across an app's top any more: the top bar (lib/app-bar.js) shows its name; the backdrop stays, with
  // the app's own art in its colours: lib/scene-art.js, once scenes.css (its palette) is in.)
  if (!key) { if (sceneArt) sceneArt.applyArt(document.body, null); return; }
  sceneArt ??= await import('./lib/scene-art.js').catch(() => null);
  await cssReady();
  if (document.body.dataset.scene === key) sceneArt?.applyArt(document.body, key, app.id);
}
let sceneArt = null;
/** Load a tool/app module and mount it; returns { id, unmount } (unmount may be null). */
async function mountInto(host, entry, id) {
  // (Two routes close together: only the last one asked mounts its app here, so it's never there twice.)
  const turn = (host.ccMount = (host.ccMount ?? 0) + 1);
  host.replaceChildren(el('p', { class: 'muted center', text: 'Loading…' }));
  document.title = `${entry.name} · Command Center`;
  try {
    const mod = await entry.load();
    await cssReady(); // (its own style sheet in first: nothing shown unstyled)
    if (host.ccMount !== turn) return { id, unmount: null, stale: true };
    host.replaceChildren();
    const unmount = mod.mount(host);
    return { id, unmount: typeof unmount === 'function' ? unmount : null };
  } catch (err) {
    host.replaceChildren(el('p', { class: 'bad-text', text: `Could not load ${entry.name}: ${err.message}` }));
    return { id, unmount: null };
  }
}

// Jobs (the automation runner's page): its code loaded the first time it's opened.
let jobsMod = null;
function setJobsActive(on) { if (on || jobsMod) (jobsMod ??= import('./jobs.js')).then((m) => m.setJobsActive(on)).catch(() => {}); }

// The version, small at the top right of the home screen; tap it for what changed in each.
$('#version').textContent = `v${VERSION}`;
$('#version').setAttribute('aria-label', `Version ${VERSION}: what's new`);
$('#version').addEventListener('click', async () => {
  const d = $('#versions');
  const { HISTORY } = await import('./version.js'); // (the whole history: loaded only when it's opened)
  // (Update to Latest Version, here too: checks now and installs a new one if there is.)
  const note = el('p', { class: 'small muted', 'aria-live': 'polite', text: `This is v${VERSION}.` });
  const upd = el('button', { type: 'button', class: 'btn primary block', text: 'Update to Latest Version', onclick: async () => { upd.disabled = true; await updateToLatest((t) => { note.textContent = t; }); upd.disabled = false; } });
  d.replaceChildren(
    el('div', { class: 'versions-head' }, el('h2', { id: 'versions-title', text: 'Version history' }),
      el('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Close', text: '✕', onclick: () => d.close() })),
    el('div', { class: 'versions-update' }, upd, note),
    el('ol', { class: 'versions-list' }, ...HISTORY.map((h) => el('li', { class: h.v === VERSION ? 'current' : '' },
      el('div', { class: 'versions-row' }, el('strong', { text: `v${h.v}` }), el('span', { class: 'small muted', text: new Date(`${h.date}T12:00:00`).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }) }), h.v === VERSION ? el('span', { class: 'small versions-now', text: 'This version' }) : null),
      el('p', { class: 'small', text: h.notes })))));
  d.showModal();
});
$('#versions').addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });
// (Offline: a small note under the top bar while there's no connection; everything kept on the phone still works.)
{
  const note = el('div', { id: 'offline-note', class: 'offline-note', role: 'status', hidden: true, text: '📴 Offline: everything on this phone still works; online parts (weather, scores, sync) wait for a connection.' });
  document.querySelector('.topbar').after(note);
  const show = () => { note.hidden = navigator.onLine !== false; };
  addEventListener('online', show); addEventListener('offline', show); show();
}
// (Admin, from Home: the Vault's password (or Face ID), nothing else asked or said; right, the Vault opens.
// Already open in this tab: straight in. No password set yet: the Vault itself sets one up.)
$('#home-admin').addEventListener('click', async () => {
  const lock = await import('./lib/hidden-lock.js');
  if (lock.isOpen() || !lock.hasPassword()) { location.hash = '#/hidden'; return; }
  const pk = await import('./lib/passkey.js');
  const pw = el('input', { type: 'password', class: 'admin-pw', autocomplete: 'current-password', 'aria-label': 'Admin password', placeholder: 'Admin password' });
  const err = el('p', { class: 'small bad-text admin-err', 'aria-live': 'polite' });
  const into = () => { dlg.close(); location.hash = '#/hidden'; };
  const dlg = el('dialog', { class: 'ed-dialog admin-pick', 'aria-label': 'Admin' }, el('form', { class: 'sheet admin-form', onsubmit: async (e) => {
    e.preventDefault(); err.textContent = '';
    const wait = lock.waitLeft(); if (wait) { err.textContent = `Wait ${wait} s.`; return; }
    if (await lock.tryPassword(pw.value)) { into(); return; }
    err.textContent = lock.waitLeft() ? `Wait ${lock.waitLeft()} s.` : 'Wrong password.'; pw.select();
  } },
    el('div', { class: 'admin-row' }, pw, el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Close', text: '✕', onclick: () => dlg.close() })),
    err,
    el('div', { class: 'row wrap' }, el('button', { type: 'submit', class: 'btn primary', text: 'Open' }),
      pk.hasPasskey('hidden') ? el('button', { type: 'button', class: 'btn', text: '🔓 Use Face ID', onclick: async () => { err.textContent = ''; const r = await pk.usePasskey('hidden'); if (r.ok) { lock.openWithPasskey(r.secret); into(); } else err.textContent = r.reason; } }) : null)));
  dlg.addEventListener('close', () => dlg.remove()); document.body.append(dlg); dlg.showModal(); pw.focus();
});

// (A computer: the three screens, set up before the first route.)
// (Layout sync, with Saved Files and its encryption, loaded only when it runs.)
function scheduleLayoutSync(delay) { return import('./lib/layout-sync.js').then((m) => m.scheduleLayoutSync(delay)).catch(() => null); }
// (The desk's code and styles are loaded only on a computer.)
const deskWide = typeof matchMedia === 'function' && matchMedia('(min-width: 1400px) and (pointer: fine)').matches;
const desk = !deskWide ? null : (await import('./lib/desk.js')).startDesk({ apps: APPS, categories: CATEGORIES.filter((c) => c.id !== 'updates').map((c) => [c.id, c.name]), catOf: (id) => { const a = APPS.find((x) => x.id === id); const moved = store.json(HOME_CATS_KEY, {}) ?? {}; return a && (a.cat || moved[id]) ? catOf(a, moved) : null; }, homeApps: () => { const list = homeApps(store.json(HOME_ORDER_KEY, null)).filter((a) => !isHidden(a.id, store.json(HOME_HIDDEN_KEY, []))); return sortByUse() ? byUse(list) : list; }, mountInto, weather: () => weatherSummary(), ahead: () => weatherAhead(), games: () => ({ today: todayGames(), next: gameSummary() }),
  // (The desk calendar's "next": Calendar's events of the next two weeks, from now on.)
  events: async () => { const { idb } = await import('./lib/idb.js'); const c = await import('./apps/calendar/calendar-core.js'); const { dayKey, addDays } = await import('./lib/calendar.js'); const list = ((await idb.get('calendar.events')) ?? []).map(c.normalizeEvent).filter(Boolean); const today = dayKey(); return c.occurrences(list, today, addDays(today, 14)).map(({ event, date }) => ({ title: event.title, when: `${date === today ? 'Today' : new Date(`${date}T12:00:00`).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}${event.allDay ? '' : ` ${c.clock(event.start)}`}`, at: Date.parse(`${date}T${event.allDay ? '23:59' : event.start || '00:00'}:00`) })); } });
// (Grown from a phone-sized window to a computer's, or back: the layout that fits, after a reload.)
if (typeof matchMedia === 'function') { const mq = matchMedia('(min-width: 1400px) and (pointer: fine)'); mq.addEventListener?.('change', () => { if (!!desk !== mq.matches) location.reload(); }); }
renderHome();
// (An app with a page of its own, opened from Home: its open counted; its time can't be seen from here.)
$('#app-grid').addEventListener('click', (e) => { const t = e.target.closest?.('.app-tile'); if (!t || editing) return; const a = APPS.find((x) => x.id === t.dataset.app); if (a && !a.href.startsWith('#')) notePageOpen(a.id); });
window.addEventListener('hashchange', route);
route();
// The assistant (🎙️ at the top, ⌘/Ctrl + K): say or type what to do; its code loaded the first time it's used.
let assistant = null;
const assistantReady = () => (assistant ??= import('./lib/assistant.js').then((m) => { m.startAssistant({ apps: APPS, locked: isLocked, vaultOpen: hiddenOpen, again: () => { if (mountedApp) { mountedApp.unmount?.(); mountedApp = null; } route(); } }); return m; }));
$('#assist').addEventListener('click', () => assistantReady().then((m) => m.openAssistant()));
document.addEventListener('keydown', (e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k' && !assistant) { e.preventDefault(); assistantReady().then((m) => m.openAssistant({ listen: false })); } });
// (The extras' weekly backup, when it's on and due: a little after opening, out of the way.)
// (Your layout on all your devices, through Saved Files: on opening, on coming back to the app, after changes.)
setTimeout(() => scheduleLayoutSync(0), 1500);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') scheduleLayoutSync(500); });
window.addEventListener('cc-dock', () => scheduleLayoutSync());
window.addEventListener('cc-layout', () => { if (!$('#view-home').hidden) renderHome(); });
setTimeout(() => { import('./lib/extras-backup.js').then((m) => m.autoBackup()).catch(() => {}); }, 15000);

// Service worker: offline support and updates. A new version installs in the background and then
// waits. If it is ready before the user has touched anything (i.e. right after opening the app), it
// is applied at once; otherwise a "tap to reload" bar appears, so nobody loses work mid-task.
if ('serviceWorker' in navigator) {
  let interacted = false;
  let reloading = false;
  for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, () => { interacted = true; }, { once: true, capture: true });

  const apply = (worker) => { reloading = true; worker.postMessage('skip-waiting'); };
  const offer = (reg) => {
    const waiting = reg.waiting;
    if (!waiting || !navigator.serviceWorker.controller) return; // first install: nothing to replace
    if (!interacted) { apply(waiting); return; }
    const bar = $('#update');
    bar.hidden = false;
    bar.onclick = () => apply(waiting);
  };
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (reloading) location.reload(); });

  navigator.serviceWorker.register('sw.js').then((reg) => {
    offer(reg); // an update may already be waiting from an earlier visit
    reg.addEventListener('updatefound', () => {
      const next = reg.installing;
      next?.addEventListener('statechange', () => { if (next.state === 'installed') offer(reg); });
    });
    // Home-screen apps stay alive in the background for days: check again whenever they return.
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
  }).catch(() => {});
}

// Press and hold on a drawing surface (the photo editor, cutout, collage, draw, scan, PDF): no
// "copy / save image" menu and no text selection starting there, so a long press just draws, traces,
// patches or uses the wand.
const HOLD_SURFACES = '.ed-stage, .co-stage, .cl-canvas, .dr-stage, .scan-edit, .pw-page, .sig-pad, .ed-expand-preview, .no-hold-select';
const onSurface = (t) => (t?.nodeType === 1 ? t : t?.parentElement)?.closest?.(HOLD_SURFACES);
for (const type of ['contextmenu', 'selectstart']) document.addEventListener(type, (e) => { if (onSurface(e.target)) e.preventDefault(); });

// A thin scroll bar on the right edge for phones: on a page with a drawing surface (which takes every
// touch, so a swipe on the photo traces rather than scrolls), slide along it to scroll. It glides: the
// page moves about as far as the finger does (never more than 2.5× it on a long page), eased frame by
// frame, and a tap doesn't jump. While it shows, the page leaves its strip clear (nothing under it).
{
  const thumb = el('span', { class: 'scroll-thumb' });
  const rail = el('div', { class: 'scroll-rail', 'aria-hidden': 'true', hidden: true }, thumb);
  document.body.append(rail);
  const coarse = matchMedia('(pointer: coarse)');
  let raf = 0; let drag = null; let glide = 0;
  const geometry = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    const th = Math.max(48, (innerHeight * innerHeight) / document.documentElement.scrollHeight);
    return { max, th, track: innerHeight - th };
  };
  const layout = () => {
    raf = 0;
    const { max, th, track } = geometry();
    const show = coarse.matches && max > 40 && !!document.querySelector(HOLD_SURFACES);
    rail.hidden = !show;
    document.body.classList.toggle('has-rail', show);
    if (!show) return;
    thumb.style.height = `${toPx(th)}px`;
    thumb.style.transform = `translateY(${toPx(max ? (scrollY / max) * track : 0)}px)`;
  };
  const soon = () => { if (!raf) raf = requestAnimationFrame(layout); };
  addEventListener('scroll', soon, { passive: true });
  addEventListener('resize', soon);
  coarse.addEventListener?.('change', soon);
  new MutationObserver(soon).observe(document.body, { childList: true, subtree: true });
  // Eased toward where the finger says, a little each frame (smooth, never a jump).
  const step = () => {
    glide = 0;
    if (!drag) return;
    const d = drag.target - scrollY;
    if (Math.abs(d) < 0.5) { if (drag.released) drag = null; return; }
    scrollTo(0, scrollY + d * 0.35);
    glide = requestAnimationFrame(step);
  };
  rail.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    rail.setPointerCapture(e.pointerId);
    const { max, track } = geometry();
    // How far the page goes per pixel the finger moves: the thumb's own pace, but at most 2.5×.
    drag = { y: e.clientY, from: scrollY, gain: Math.max(1, Math.min(2.5, track > 0 ? max / track : 1)), target: scrollY, max };
    rail.classList.add('active');
  });
  rail.addEventListener('pointermove', (e) => {
    if (!drag) return;
    drag.target = Math.max(0, Math.min(drag.max, drag.from + (e.clientY - drag.y) * drag.gain));
    if (!glide) glide = requestAnimationFrame(step);
  });
  // Let go: it glides the rest of the way there.
  const end = () => { if (drag) { drag.released = true; if (!glide) glide = requestAnimationFrame(step); } rail.classList.remove('active'); };
  rail.addEventListener('pointerup', end);
  rail.addEventListener('pointercancel', end);
  soon();
}
