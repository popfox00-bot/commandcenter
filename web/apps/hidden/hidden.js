// The Vault: reached from Files' ⚙ settings → Admin, behind its own password (web/lib/hidden-lock.js) or Face
// ID: set the first time, asked for after that. It says "Welcome!" and holds
// its apps on the shelves of a steel safe (its round door swung open above them): Downloads, Links, the Editor (Faces,
// Fashion, Reverse Fill, Blemish, Text Removal), Saved Files, Private Socials and Reader, each opened straight from here once it's unlocked; under them, recent edits.

import { appIcon } from '../../lib/icon.js';
import { css, el } from '../../lib/dom.js';
import { childrenOf } from '../index.js';
import { recentIn } from '../../lib/home-extras.js';
import { hasPassword, isOpen, setPassword, tryPassword, waitLeft, lock, openWithPasskey } from '../../lib/hidden-lock.js';
import { bgSetting, showBg, loadBg } from '../../lib/bg-image.js';
import { passkeysSupported, deviceCanPasskey, hasPasskey, passkeyOf, createPasskey, usePasskey, removePasskey } from '../../lib/passkey.js';
import { secret as vaultSecret, isUnlocked as vaultKeyOpen } from '../../lib/vault-key.js';

css(new URL('./hidden.css', import.meta.url));

export function mount(host) {
  const box = el('div', { class: 'hid' });
  host.append(box);

  function welcome() {
    // (Opened on the way to one of its apps: on to it.)
    let next = null; try { next = sessionStorage.getItem('cc.hidden.next'); sessionStorage.removeItem('cc.hidden.next'); } catch { next = null; }
    if (next && next !== '#/hidden') { location.replace(next); return; }
    loadBg('vault').then((b) => { if (isOpen()) showBg(b); });
    // (The safe: its door open above; its apps on steel shelves, each a case to open.)
    const list = childrenOf('hidden').filter((a) => !a.in); // (Faces, Fashion and Reverse Fill: in the Editor)
    const shelves = el('nav', { class: 'vault-shelves', 'aria-label': 'In the Vault' }, list.map((a) => el('a', { class: 'vault-case', href: a.href, 'data-app': a.id, 'aria-label': a.name },
      el('span', { class: 'vault-case-lid', 'aria-hidden': 'true' }), appIcon(a, 'vault-case-icon'),
      el('span', { class: 'vault-case-name', text: a.name }), el('span', { class: 'vault-case-note', text: a.note }))));
    const scene = el('section', { class: 'vault', 'aria-label': 'Vault' },
      el('div', { class: 'vault-top' }, vaultOpen(), el('div', { class: 'vault-title' }, el('h2', { class: 'hid-welcome', text: 'Vault' }), el('p', { class: 'small', text: `${list.length} apps, opened only while it's unlocked` }))),
      shelves);
    recentIn(scene, (href) => list.some((a) => a.href === href));
    box.replaceChildren(scene, el('section', { class: 'card hid-card vault-panel' },
      el('div', { class: 'row' }, el('button', { type: 'button', class: 'btn', text: '🔒 Lock', onclick: () => { lock(); ask(); location.hash = '#/'; } })),
      faceIdSetting(),
      el('div', { class: 'hid-bg' }, el('p', { class: 'small' }, el('strong', { text: 'Background ' }), 'behind the Vault and its apps: a picture of yours, kept only on this phone.'), bgSetting('vault', 'Vault background', (b) => showBg(b))),
      el('div', { class: 'hid-bg' }, el('p', { class: 'small' }, el('strong', { text: 'Picture ' }), 'in the open safe, round: one of yours, kept only on this phone.'), bgSetting(PROFILE, 'Vault picture', (b) => showProfile(b), { round: true }))));
  }

  // (Open: the door swung aside, and in the round doorway your picture (or a place for one).)
  const PROFILE = 'vault-profile'; let hole = null; let holeUrl = '';
  function showProfile(b) {
    if (!hole) return; if (holeUrl) URL.revokeObjectURL(holeUrl); holeUrl = b ? URL.createObjectURL(b) : '';
    hole.replaceChildren(b ? el('img', { src: holeUrl, alt: 'Vault picture' }) : el('span', { class: 'vault-hole-empty', 'aria-hidden': 'true', text: '👤' }));
    hole.classList.toggle('has-pic', !!b);
  }
  function vaultOpen() {
    hole = el('span', { class: 'vault-hole', role: 'img', 'aria-label': 'The open safe' });
    const box = el('div', { class: 'vault-open' }, hole, vaultDoor());
    showProfile(null); loadBg(PROFILE).then(showProfile).catch(() => {});
    return box;
  }

  // (The safe's round door, swung open: its wheel, its bolts, its hinges.)
  function vaultDoor() {
    const NS = 'http://www.w3.org/2000/svg'; const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 200 200'); svg.setAttribute('class', 'vault-door'); svg.setAttribute('aria-hidden', 'true');
    const bolts = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return `<circle cx="${100 + Math.cos(a) * 82}" cy="${100 + Math.sin(a) * 82}" r="5" fill="url(#vb)"/>`; }).join('');
    const spokes = Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2; return `<line x1="100" y1="100" x2="${100 + Math.cos(a) * 34}" y2="${100 + Math.sin(a) * 34}" stroke="url(#vh)" stroke-width="7" stroke-linecap="round"/><circle cx="${100 + Math.cos(a) * 36}" cy="${100 + Math.sin(a) * 36}" r="6" fill="url(#vh)"/>`; }).join('');
    svg.innerHTML = `<defs><radialGradient id="vd" cx="40%" cy="35%"><stop offset="0" stop-color="#d9dde3"/><stop offset=".6" stop-color="#8d949e"/><stop offset="1" stop-color="#4b5059"/></radialGradient><linearGradient id="vh" x1="0" x2="1"><stop offset="0" stop-color="#f3d27a"/><stop offset="1" stop-color="#a87b22"/></linearGradient><radialGradient id="vb"><stop offset="0" stop-color="#f1f3f6"/><stop offset="1" stop-color="#5d636c"/></radialGradient></defs>
      <rect x="2" y="70" width="18" height="16" rx="3" fill="#596069"/><rect x="2" y="114" width="18" height="16" rx="3" fill="#596069"/>
      <circle cx="100" cy="100" r="96" fill="#3c4148"/><circle cx="100" cy="100" r="90" fill="url(#vd)" stroke="#2e3238" stroke-width="3"/>
      <circle cx="100" cy="100" r="66" fill="none" stroke="#6b717a" stroke-width="2"/><circle cx="100" cy="100" r="58" fill="none" stroke="#a9afb7" stroke-width="1"/>${bolts}${spokes}
      <circle cx="100" cy="100" r="15" fill="url(#vh)" stroke="#7a5916" stroke-width="2"/><circle cx="100" cy="100" r="5" fill="#5a4210"/>`;
    return svg;
  }

  // (Face ID (a passkey) to open it, as well as the password: set up or turned off here, once it's open.)
  function faceIdSetting() {
    const box = el('div', { class: 'hid-faceid' }); let msg = '';
    const drawIt = async () => {
      if (!passkeysSupported()) { box.replaceChildren(); return; }
      const on = hasPasskey('hidden'); const note = el('p', { class: 'small muted', 'aria-live': 'polite', text: msg }); msg = '';
      box.replaceChildren(el('p', { class: 'small' }, el('strong', { text: 'Face ID ' }), on ? 'is on: it opens the Vault as well as your password.' : 'can open the Vault as well as your password (a passkey, kept in your phone\'s passwords).'),
        el('button', { type: 'button', class: 'btn', text: on ? 'Turn off Face ID' : 'Set up Face ID', onclick: async () => {
          if (on) { removePasskey('hidden'); drawIt(); return; }
          // (It keeps the Vault's data key too, where it can, so Face ID alone opens the Links kept encrypted.)
          try { const r = await createPasskey('hidden', 'Vault', { secret: vaultSecret() }); if (vaultSecret() && !r.prf) msg = 'Face ID is on. This phone\'s passkeys can\'t keep a secret, so Links asks for the Vault password once after a Face ID unlock.'; drawIt(); } catch (e) { note.textContent = e?.name === 'NotAllowedError' ? 'Cancelled.' : e.message; }
        } }),
        // (Set up before Links was encrypted: made again, so it keeps the data key too.)
        on && !passkeyOf('hidden')?.wrapped && vaultKeyOpen() ? el('button', { type: 'button', class: 'btn', text: '🔑 Let Face ID open Links too', onclick: async () => {
          try { const r = await createPasskey('hidden', 'Vault', { secret: vaultSecret() }); msg = r.prf ? 'Done: Face ID now opens your Links as well.' : 'This phone\'s passkeys can\'t keep a secret: Links will ask for the Vault password once after a Face ID unlock.'; drawIt(); } catch (e) { note.textContent = e?.name === 'NotAllowedError' ? 'Cancelled.' : e.message; }
        } }) : null, note);
      if (!on && !(await deviceCanPasskey())) note.textContent = 'This device may not have Face ID or a fingerprint for passkeys.';
    };
    drawIt(); return box;
  }

  function ask() {
    const first = !hasPassword();
    const pw = el('input', { type: 'password', class: 'hid-pw', autocomplete: first ? 'new-password' : 'current-password', 'aria-label': first ? 'New password' : 'Password' });
    const again = first ? el('input', { type: 'password', class: 'hid-pw', autocomplete: 'new-password', 'aria-label': 'The same again' }) : null;
    const note = el('p', { class: 'small muted', 'aria-live': 'polite', text: first ? 'Set a password for the Vault. It\'s kept only on this phone, as a hash.' : '' });
    const go = el('button', { type: 'submit', class: 'btn primary block', text: first ? 'Set password' : 'Open' });
    const form = el('form', { class: 'card hid-card', onsubmit: async (e) => {
      e.preventDefault();
      go.disabled = true;
      try {
        if (first) {
          if (pw.value !== again.value) { note.textContent = 'The two don\'t match.'; return; }
          await setPassword(pw.value); welcome(); return;
        }
        const wait = waitLeft(); if (wait) { note.textContent = `Too many tries: wait ${wait} s.`; return; }
        if (await tryPassword(pw.value)) { welcome(); return; }
        pw.value = ''; const w = waitLeft();
        note.textContent = w ? `Too many tries: wait ${w} s.` : 'That isn\'t it.';
        form.classList.remove('hid-shake'); void form.offsetWidth; form.classList.add('hid-shake');
      } catch (err) { note.textContent = err.message; } finally { go.disabled = false; pw.focus(); }
    } },
      el('h2', { text: first ? '🔐 Vault: set a password' : '🔐 Vault' }),
      pw, again, note, go);
    // (Face ID, when it's set up: as well as the password.)
    if (!first && hasPasskey('hidden')) {
      form.append(el('button', { type: 'button', class: 'btn block hid-faceid-btn', text: '🔓 Use Face ID', onclick: async () => {
        const r = await usePasskey('hidden');
        if (r.ok) { openWithPasskey(r.secret); welcome(); } else note.textContent = r.reason;
      } }));
    }
    // (Locked: the safe shut, its door in front.)
    box.replaceChildren(el('section', { class: 'vault vault-shut', 'aria-label': 'Vault (locked)' }, el('div', { class: 'vault-top vault-top-shut' }, vaultDoor()), form));
    showBg(null); // (Locked: no picture of its showing.)
    pw.focus();
  }

  if (isOpen()) welcome(); else ask();
  // (Come back to while still mounted, once locked: asked again, never the page as it was left.)
  const recheck = () => { if (!isOpen() && !box.querySelector('.hid-pw')) ask(); };
  window.addEventListener('hashchange', recheck);
  return () => window.removeEventListener('hashchange', recheck);
}
