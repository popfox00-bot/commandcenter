// Inside an app, the top bar is all there is above it (no banner): ‹ Home (or ‹ Files, ‹ Vault…) to leave, always
// at the left; the app's name and the section you're in; and ☰, the menu. The app's sections (its main tab row,
// marked `data-sections`) are in the menu instead of across the top, with Home, Settings and what's new.
// Nothing about an app changes: its own tab row stays where it was, hidden, and a section picked in the menu
// clicks its tab.

const $ = (s) => document.querySelector(s);

let host = null; let observer = null; let raf = 0;

/** The app's main tab row (`data-sections`), if it has one. */
const sectionRow = () => host?.querySelector('[data-sections]') ?? null;
const tabsOf = (row) => [...row.querySelectorAll('[role=tab]')];
const isOn = (t) => t.getAttribute('aria-selected') === 'true' || t.classList.contains('active');
const label = (t) => (t.getAttribute('aria-label') || t.textContent || '').replace(/\s+/g, ' ').trim();

function syncSection() {
  raf = 0;
  const row = sectionRow();
  const sub = $('#app-section');
  if (!row) { sub.textContent = ''; $('#app-menu-btn').classList.remove('has-sections'); return; }
  row.classList.add('cc-in-menu');
  const on = tabsOf(row).find(isOn);
  sub.textContent = on ? label(on) : '';
  $('#app-menu-btn').classList.add('has-sections');
}
const soon = () => { if (!raf) raf = requestAnimationFrame(syncSection); };

function closeMenu() {
  const menu = $('#app-menu'); if (menu.hidden) return;
  menu.hidden = true; $('#app-menu-btn').setAttribute('aria-expanded', 'false');
}
function item(text, onclick, { role = 'menuitem', checked = null, href = null } = {}) {
  const n = document.createElement(href ? 'a' : 'button');
  if (href) n.href = href; else n.type = 'button';
  n.className = 'app-menu-item'; n.setAttribute('role', role); n.textContent = text;
  if (checked != null) n.setAttribute('aria-checked', String(checked));
  n.addEventListener('click', () => { closeMenu(); onclick?.(); });
  return n;
}
function openMenu() {
  const menu = $('#app-menu');
  const kids = [];
  const row = sectionRow();
  if (row) {
    const head = document.createElement('p'); head.className = 'app-menu-head'; head.textContent = 'Sections'; kids.push(head);
    for (const t of tabsOf(row)) kids.push(item(label(t), () => t.click(), { role: 'menuitemradio', checked: isOn(t) }));
    const hr = document.createElement('hr'); hr.className = 'app-menu-sep'; kids.push(hr);
  }
  const exit = $('#app-exit');
  kids.push(item(exit.textContent.replace(/^‹\s*/, '↩ Back to '), null, { href: exit.getAttribute('href') }));
  if (exit.getAttribute('href') !== '#/') kids.push(item('🏠 Home', null, { href: '#/' }));
  if (!location.hash.startsWith('#/settings')) kids.push(item('⚙️ Settings', null, { href: '#/settings' }));
  kids.push(item(`✨ What's new · ${$('#version').textContent}`, () => $('#version').click()));
  menu.replaceChildren(...kids);
  menu.hidden = false; $('#app-menu-btn').setAttribute('aria-expanded', 'true');
  (menu.querySelector('[aria-checked="true"]') ?? menu.querySelector('.app-menu-item'))?.focus();
}

/** Once, at start: the menu button's and the menu's behavior. */
export function setupAppBar() {
  $('#app-menu-btn').addEventListener('click', (e) => { e.stopPropagation(); if ($('#app-menu').hidden) openMenu(); else closeMenu(); });
  document.addEventListener('click', (e) => { if (!e.target.closest?.('#app-menu')) closeMenu(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });
  window.addEventListener('hashchange', closeMenu);
}

/** In an app (`appHost` its content) or not (null): the bar as it should be. */
export function showAppBar(appHost) {
  closeMenu();
  observer?.disconnect(); observer = null;
  host = appHost;
  document.body.classList.toggle('in-app', !!appHost);
  if (!appHost) { $('#app-section').textContent = ''; return; }
  // (The app redraws its sections or switches them: kept in the menu, and the one you're in shown.)
  observer = new MutationObserver(soon);
  observer.observe(appHost, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-selected', 'class'] });
  syncSection();
}
