// 🔑 Passwords (in the Vault): your logins and two-factor codes, encrypted with the Vault and synced to your other
// devices through Saved Files (passwords-store.js).
//
// Each entry is a row: its site's initial, its title and user name, and (with two-factor on) its code now, with a ring
// for the seconds it has left: a tap copies it. 👤 copies the user name, 🔑 the password. ⌄ opens it to edit: the
// password shown or hidden, 🎲 a new one made, how strong it is; the site; 2FA from a QR code (a photo or screenshot of
// it, read on the phone), an otpauth:// link or the secret itself; recovery codes, ticked off as you use them; notes.
// ＋ New: a login, or a QR code to scan (Google Authenticator's export brings every account in it). 🎲 Generator:
// passwords or passphrases (EFF's word list). 🛡️ Check: weak and reused passwords, and logins without 2FA.

import { css, el } from '../../lib/dom.js';
import * as P from './passwords-core.js';
import * as store from './passwords-store.js';

css(new URL('./passwords.css', import.meta.url));

const PREFS = 'cc.passwords.prefs';
const RING = 2 * Math.PI * 9;

export function mount(host) {
  let st = P.normalState(null);
  const prefs = (() => { try { return { length: 20, lower: true, upper: true, digits: true, symbols: true, similar: false, mode: 'password', words: 5, ...JSON.parse(localStorage.getItem(PREFS) ?? '{}') }; } catch { return { length: 20, lower: true, upper: true, digits: true, symbols: true, similar: false, mode: 'password', words: 5 }; } })();
  const savePrefs = () => { try { localStorage.setItem(PREFS, JSON.stringify(prefs)); } catch { /* private mode */ } };
  let phase = 'loading'; let view = 'list'; let q = ''; const open = new Set(); const reveal = new Set(); let alive = true; let note = '';
  let sync = { state: 'idle', remote: null, at: store.lastSynced(), err: '' };
  const root = el('div', { class: 'pw' }); host.append(root);
  const listEl = el('div', { class: 'pw-list', role: 'list' });
  const status = el('p', { class: 'pw-status small muted', 'aria-live': 'polite' });

  // ---------- keeping ----------
  let saving = Promise.resolve(); let syncTimer = 0;
  function save(...touch) {
    const now = Date.now(); for (const t of touch) if (t) t.edited = now;
    st.at = now;
    saving = saving.then(() => store.saveLocal(st)).catch((e) => tell(`Couldn't keep it: ${e.message}`));
    clearTimeout(syncTimer); syncTimer = setTimeout(syncNow, 1500);
  }
  async function syncNow() {
    if (phase !== 'ready' || !alive) return;
    const { getConfig, savedFiles } = await import('../../lib/saved-files.js');
    const cfg = getConfig();
    if (!cfg) { sync = { ...sync, state: 'off' }; drawStatus(); return; }
    if (navigator.onLine === false) { sync = { ...sync, state: 'offline' }; drawStatus(); return; }
    sync = { ...sync, state: 'syncing' }; drawStatus();
    try {
      await saving;
      const r = await store.sync(savedFiles(cfg), st);
      if (r.status === 'other-key') { sync = { ...sync, state: 'other-key', remote: r.remote }; draw(); return; }
      sync = { state: 'synced', remote: null, at: Date.now(), err: '' };
      if (r.changed) { st = r.state; drawList(); } else drawStatus();
    } catch (e) { sync = { ...sync, state: 'error', err: e.message }; drawStatus(); }
  }
  let noteTimer = 0;
  function tell(t) { note = t; drawStatus(); clearTimeout(noteTimer); if (t) noteTimer = setTimeout(() => { if (note === t) { note = ''; drawStatus(); } }, 5000); }
  function drawStatus() {
    const n = st.items.length;
    const s = { off: 'on this phone (connect Saved Files to sync)', offline: 'offline', syncing: '☁ syncing…', synced: '☁ synced', error: `☁ not synced: ${sync.err}`, 'other-key': '☁ another device\'s: unlock below', idle: '' }[sync.state] ?? '';
    status.textContent = note || (phase === 'ready' ? [`${n} entr${n === 1 ? 'y' : 'ies'}`, '🔒 encrypted', s].filter(Boolean).join(' · ') : '');
  }

  // ---------- copying ----------
  let clearTimer = 0;
  async function copy(text, what) {
    try { await navigator.clipboard.writeText(text); } catch { tell('Couldn\'t copy: open it (⌄) and select it.'); return; }
    tell(`${what} copied. Cleared from the clipboard in 45 s.`);
    clearTimeout(clearTimer);
    clearTimer = setTimeout(() => { if (document.visibilityState === 'visible') navigator.clipboard.writeText('').catch(() => {}); }, 45000);
  }

  // ---------- codes, ticking ----------
  const codeEls = new Set(); // { code, ring, entry }: every code shown
  async function tickCodes() {
    for (const c of codeEls) {
      if (!c.code.isConnected) { codeEls.delete(c); continue; }
      if (c.entry.totp?.type === 'hotp') continue;
      try {
        const { code, left, period } = await P.totp(c.entry.totp);
        c.code.textContent = P.spaced(code); c.code.dataset.code = code;
        c.ring.style.strokeDashoffset = String(RING * (1 - left / period)); c.ring.parentNode.classList.toggle('low', left <= 5);
      } catch { c.code.textContent = '— —'; }
    }
  }
  const ticker = setInterval(tickCodes, 1000);
  function codeChip(e) {
    const code = el('span', { class: 'pw-code', text: '··· ···' });
    const ring = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    ring.setAttribute('cx', '11'); ring.setAttribute('cy', '11'); ring.setAttribute('r', '9'); ring.setAttribute('class', 'pw-ring-fg'); ring.style.strokeDasharray = String(RING);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('viewBox', '0 0 22 22'); svg.setAttribute('class', 'pw-ring'); svg.setAttribute('aria-hidden', 'true');
    const bg = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); bg.setAttribute('cx', '11'); bg.setAttribute('cy', '11'); bg.setAttribute('r', '9'); bg.setAttribute('class', 'pw-ring-bg');
    svg.append(bg, ring);
    const btn = el('button', { type: 'button', class: 'pw-codebtn', 'aria-label': `Copy the code for ${e.title || e.totp.issuer}`, onclick: async () => {
      if (e.totp.type === 'hotp') { e.totp.counter = (e.totp.counter ?? 0) + 1; const c = await P.hotp(e.totp, e.totp.counter); save(e); code.textContent = P.spaced(c); copy(c, 'Code'); return; }
      const c = code.dataset.code || (await P.totp(e.totp)).code; copy(c, 'Code');
    } }, e.totp.type === 'hotp' ? null : svg, code);
    if (e.totp.type === 'hotp') code.textContent = 'Next code';
    codeEls.add({ code, ring, entry: e });
    return btn;
  }

  // ---------- a row ----------
  const initial = (e) => {
    const s = (P.siteOf(e.url) || e.totp?.issuer || e.title || '?').replace(/\..*$/, '');
    let hue = 0; for (const ch of s) hue = (hue * 31 + ch.charCodeAt(0)) % 360;
    return el('span', { class: 'pw-initial', style: { background: `hsl(${hue} 50% 40%)` }, 'aria-hidden': 'true', text: (s[0] ?? '?').toUpperCase() });
  };
  const titleOf = (e) => e.title || e.totp?.issuer || P.siteOf(e.url) || e.user || 'Untitled';
  function row(e) {
    const isOpen = open.has(e.id);
    return el('div', { class: `pw-item${isOpen ? ' open' : ''}`, 'data-id': e.id, role: 'listitem' },
      el('div', { class: 'pw-row' }, initial(e),
        el('div', { class: 'pw-text' }, el('span', { class: 'pw-title', text: `${e.fav ? '★ ' : ''}${titleOf(e)}` }),
          el('span', { class: 'pw-sub' },
            e.user ? el('button', { type: 'button', class: 'pw-mini', 'aria-label': `Copy the user name for ${titleOf(e)}`, title: 'Copy user name', onclick: () => copy(e.user, 'User name') }, el('span', { 'aria-hidden': 'true', text: '👤' }), el('span', { class: 'pw-user', text: e.user })) : el('span', { class: 'pw-user small muted', text: e.totp?.account || P.siteOf(e.url) || '' }),
            e.password ? el('button', { type: 'button', class: 'pw-mini', 'aria-label': `Copy the password for ${titleOf(e)}`, title: 'Copy password', text: '🔑 ••••', onclick: () => { e.copied = Date.now(); copy(e.password, 'Password'); } }) : null)),
        e.totp ? codeChip(e) : null,
        el('button', { type: 'button', class: 'icon-btn', 'aria-expanded': String(isOpen), 'aria-label': `${isOpen ? 'Close' : 'Open'} ${titleOf(e)}`, text: isOpen ? '⌃' : '⌄', onclick: () => { if (isOpen) open.delete(e.id); else open.add(e.id); redraw(e); } })),
      isOpen ? details(e) : null);
  }
  function redraw(e) { const n = listEl.querySelector(`[data-id="${e.id}"]`); if (n) n.replaceWith(row(e)); tickCodes(); }

  // ---------- details ----------
  function details(e) {
    const input = (key, label, attrs = {}) => { const i = el('input', { class: 'pw-input', value: e[key] ?? '', 'aria-label': label, autocomplete: 'off', spellcheck: 'false', ...attrs, onchange: () => { e[key] = i.value.trim(); save(e); drawList(); } }); return i; };
    const shown = reveal.has(e.id);
    const pw = input('password', `Password for ${titleOf(e)}`, { type: shown ? 'text' : 'password', autocomplete: 'new-password', class: 'pw-input mono' });
    const meter = el('div', { class: 'pw-meter' });
    const drawMeter = (v) => { const s = P.strength(v); meter.replaceChildren(el('span', { class: `pw-bar s${s.score}`, style: { width: `${Math.max(6, s.score * 25)}%` } }), el('span', { class: 'small', text: v ? `${s.label} · ~${s.bits} bits${s.hint ? ` · ${s.hint}` : ''}` : 'No password' })); };
    pw.addEventListener('input', () => drawMeter(pw.value)); drawMeter(e.password);
    const reused = e.password ? st.items.filter((x) => x !== e && x.password === e.password) : [];
    return el('div', { class: 'pw-details' },
      el('label', { class: 'pw-field' }, el('span', { class: 'small muted', text: 'Title' }), input('title', 'Title', { placeholder: 'e.g. Bank' })),
      el('label', { class: 'pw-field' }, el('span', { class: 'small muted', text: 'User name or email' }), input('user', 'User name', { autocomplete: 'username' })),
      el('div', { class: 'pw-field' }, el('span', { class: 'small muted', text: 'Password' }),
        el('div', { class: 'pw-pwrow' }, pw,
          el('button', { type: 'button', class: 'icon-btn', 'aria-label': shown ? 'Hide the password' : 'Show the password', text: shown ? '🙈' : '👁', onclick: () => { if (shown) reveal.delete(e.id); else reveal.add(e.id); redraw(e); } }),
          el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Make a new password', title: 'Make a new one (🎲 Generator settings)', text: '🎲', onclick: () => { if (e.password && !window.confirm('Replace this password with a new one? Change it on the site too.')) return; e.password = generate(); reveal.add(e.id); save(e); redraw(e); tell('New password made: change it on the site too.'); } })),
        meter, reused.length ? el('p', { class: 'small pw-warn', text: `⚠ Also used for ${reused.map(titleOf).join(', ')}: a different one for each site is safer.` }) : null),
      el('label', { class: 'pw-field' }, el('span', { class: 'small muted', text: 'Website' }),
        el('div', { class: 'pw-pwrow' }, input('url', 'Website', { inputmode: 'url', placeholder: 'example.com' }), e.url ? el('a', { class: 'icon-btn', href: /^https?:/i.test(e.url) ? e.url : `https://${e.url}`, target: '_blank', rel: 'noopener noreferrer', 'aria-label': 'Open the website', text: '↗' }) : null)),
      twoFactor(e),
      recovery(e),
      el('label', { class: 'pw-field' }, el('span', { class: 'small muted', text: 'Notes' }), (() => { const t = el('textarea', { class: 'pw-input', rows: '2', 'aria-label': 'Notes', onchange: () => { e.notes = t.value; save(e); } }); t.value = e.notes ?? ''; return t; })()),
      el('div', { class: 'chips' },
        el('button', { type: 'button', class: `chip${e.fav ? ' active' : ''}`, text: e.fav ? '★ Favorite' : '☆ Favorite', onclick: () => { e.fav = !e.fav; save(e); drawList(); } }),
        el('button', { type: 'button', class: 'chip pw-del', text: '🗑 Delete', onclick: () => { if (!window.confirm(`Delete ${titleOf(e)}? Its password${e.totp ? ' and 2FA codes' : ''} will be gone from all your devices.`)) return; st.items = st.items.filter((x) => x !== e); st.gone[e.id] = Date.now(); open.delete(e.id); save(); drawList(); tell(`Deleted ${titleOf(e)}.`); } })));
  }

  function twoFactor(e) {
    if (e.totp) {
      return el('div', { class: 'pw-field pw-2fa' }, el('span', { class: 'small muted', text: `🔐 Two-factor codes${e.totp.issuer ? ` · ${e.totp.issuer}` : ''}${e.totp.account ? ` (${e.totp.account})` : ''}` }),
        el('div', { class: 'pw-pwrow' }, codeChip(e), el('span', { class: 'small muted', text: `${e.totp.digits} digits · ${e.totp.type === 'hotp' ? 'counter' : `every ${e.totp.period} s`}${e.totp.algorithm !== 'SHA1' ? ` · ${e.totp.algorithm}` : ''}` })),
        el('details', { class: 'pw-secret' }, el('summary', { class: 'small', text: 'Secret key' }), el('code', { class: 'pw-mono', text: e.totp.secret.replace(/(.{4})/g, '$1 ').trim() }),
          el('button', { type: 'button', class: 'chip', text: '🗑 Remove 2FA', onclick: () => { if (!window.confirm('Remove two-factor codes from this entry? Turn 2FA off on the site first, or you may be locked out.')) return; e.totp = null; save(e); redraw(e); } })));
    }
    const box = el('input', { class: 'pw-input mono', placeholder: 'otpauth://… or the secret key', 'aria-label': 'Two-factor secret key or setup link', autocomplete: 'off', spellcheck: 'false' });
    const addFrom = (text) => {
      const t = P.parseOtpauth(text) ?? (P.base32Decode(text) ? { type: 'totp', secret: text.replace(/[\s-]/g, '').toUpperCase(), digits: 6, period: 30, algorithm: 'SHA1', counter: 0, issuer: e.title || P.siteOf(e.url), account: e.user } : null);
      if (!t) { tell('That isn\'t a setup link or a secret key.'); return; }
      e.totp = t; if (!e.title && t.issuer) e.title = t.issuer; if (!e.user && t.account) e.user = t.account; save(e); redraw(e); tell('Two-factor codes added.');
    };
    return el('div', { class: 'pw-field pw-2fa' }, el('span', { class: 'small muted', text: '🔐 Two-factor codes' }),
      el('div', { class: 'pw-pwrow' }, box, el('button', { type: 'button', class: 'btn small-btn', text: 'Add', onclick: () => addFrom(box.value.trim()) })),
      scanButton('📷 Scan its QR code (photo or screenshot)', (codes) => { const first = codes.find((c) => /^otpauth:/i.test(c)); if (first) addFrom(first); else tell('No two-factor QR code found in that picture.'); }),
      el('p', { class: 'small muted', text: 'On the site, turn on two-factor with an "authenticator app": it shows a QR code (and a key to type). Scan it here, then type the code shown to finish.' }));
  }

  function recovery(e) {
    const left = e.recovery.filter((r) => !r.used).length;
    const paste = el('textarea', { class: 'pw-input mono', rows: '2', placeholder: 'Paste recovery (backup) codes', 'aria-label': 'Paste recovery codes' });
    return el('details', { class: 'pw-field pw-recovery', open: e.recovery.length > 0 && open.has(`${e.id}:rec`), ontoggle: (ev) => { if (ev.target.open) open.add(`${e.id}:rec`); else open.delete(`${e.id}:rec`); } },
      el('summary', { class: 'small', text: `🧾 Recovery codes${e.recovery.length ? ` · ${left} of ${e.recovery.length} left` : ''}` }),
      e.recovery.length ? el('div', { class: 'pw-codes' }, ...e.recovery.map((r) => el('label', { class: `pw-rc${r.used ? ' used' : ''}` }, el('input', { type: 'checkbox', checked: r.used, 'aria-label': `Used: ${r.code}`, onchange: (ev) => { r.used = ev.target.checked; save(e); redraw(e); } }), el('code', { text: r.code })))) : null,
      el('div', { class: 'pw-pwrow' }, paste, el('button', { type: 'button', class: 'btn small-btn', text: e.recovery.length ? 'Replace' : 'Keep', onclick: () => { const r = P.parseRecovery(paste.value); if (!r.length) { tell('No codes found in that.'); return; } if (e.recovery.length && !window.confirm('Replace the recovery codes kept now?')) return; e.recovery = r; open.add(`${e.id}:rec`); save(e); redraw(e); tell(`${r.length} recovery codes kept.`); } })),
      left ? el('button', { type: 'button', class: 'chip', text: '📋 Copy the next unused code', onclick: () => { const r = e.recovery.find((x) => !x.used); copy(r.code, 'Recovery code'); } }) : null);
  }

  /** A button that reads the QR codes in a photo or screenshot (on the phone), then `got(texts)`. */
  function scanButton(label, got) {
    const file = el('input', { type: 'file', accept: 'image/*', class: 'visually-hidden' });
    file.addEventListener('change', async () => {
      const f = file.files[0]; file.value = ''; if (!f) return;
      tell('Reading the QR code…');
      try { const { codesInPicture } = await import('../../tools/qr/qr.js'); const hits = await codesInPicture(f); got(hits.map((h) => h.text)); }
      catch (err) { tell(`Couldn't read it: ${err.message}`); }
    });
    return el('label', { class: 'btn pw-scan' }, label, file);
  }

  // ---------- new ----------
  function addLogin(fields = {}) { const e = P.newEntry(fields); st.items.unshift(e); open.add(e.id); save(e); view = 'list'; draw(); root.querySelector(`[data-id="${e.id}"] .pw-input`)?.focus(); return e; }
  function fromCodes(codes) {
    const found = [];
    for (const c of codes) { const m = P.parseMigration(c); if (m.length) found.push(...m); else { const t = P.parseOtpauth(c); if (t) found.push(t); } }
    if (!found.length) { tell('No two-factor QR code found in that picture.'); return; }
    const added = [];
    for (const t of found) {
      if (st.items.some((e) => e.totp?.secret === t.secret)) continue;
      const e = P.newEntry({ title: t.issuer || t.account, user: t.account, totp: t }); st.items.unshift(e); added.push(e);
    }
    if (!added.length) { tell('Already here.'); return; }
    save(...added); view = 'list'; draw();
    tell(added.length === 1 ? `Added ${titleOf(added[0])}.` : `Added ${added.length} accounts from your authenticator's export.`);
  }

  // ---------- generator ----------
  let words = null;
  function generate() { return prefs.mode === 'words' && words ? P.makePassphrase(words, { words: prefs.words }) : P.makePassword(prefs); }
  function generator() {
    if (prefs.mode === 'words' && !words) import('./words.js').then((m) => { words = m.WORDS; draw(); });
    const made = el('code', { class: 'pw-made pw-mono', text: generate() });
    const s = P.strength(made.textContent);
    const opt = (key, label) => el('label', { class: `pw-opt${prefs[key] ? ' on' : ''}` }, el('input', { type: 'checkbox', checked: prefs[key], onchange: (ev) => { prefs[key] = ev.target.checked; savePrefs(); draw(); } }), el('span', { text: label }));
    return el('section', { class: 'pw-gen' },
      el('div', { class: 'segmented', role: 'group', 'aria-label': 'Kind' }, ...[['password', '🔣 Password'], ['words', '📖 Passphrase']].map(([m, n]) => el('button', { type: 'button', class: `seg${prefs.mode === m ? ' active' : ''}`, 'aria-pressed': String(prefs.mode === m), text: n, onclick: () => { prefs.mode = m; savePrefs(); draw(); } }))),
      made, el('p', { class: 'small muted', text: `${s.label} · ~${prefs.mode === 'words' ? Math.round(prefs.words * Math.log2(1296) + 3.3) : s.bits} bits` }),
      prefs.mode === 'words'
        ? el('label', { class: 'pw-field' }, el('span', { class: 'small muted', text: `${prefs.words} words` }), el('input', { type: 'range', min: '3', max: '10', value: prefs.words, 'aria-label': 'Words', oninput: (ev) => { prefs.words = Number(ev.target.value); savePrefs(); draw(); } }))
        : el('div', { class: 'pw-field' }, el('span', { class: 'small muted', text: `${prefs.length} characters` }), el('input', { type: 'range', min: '8', max: '64', value: prefs.length, 'aria-label': 'Length', oninput: (ev) => { prefs.length = Number(ev.target.value); savePrefs(); draw(); } }),
          el('div', { class: 'pw-opts' }, opt('lower', 'a–z'), opt('upper', 'A–Z'), opt('digits', '0–9'), opt('symbols', '!@#'), opt('similar', 'Look-alikes (l 1 O 0)'))),
      el('div', { class: 'row' },
        el('button', { type: 'button', class: 'btn', text: '🎲 Another', onclick: () => draw() }),
        el('button', { type: 'button', class: 'btn primary', text: '📋 Copy', onclick: () => copy(made.textContent, 'Password') }),
        el('button', { type: 'button', class: 'btn', text: '＋ New login with it', onclick: () => { const e = addLogin({ password: made.textContent }); reveal.add(e.id); redraw(e); } })),
      prefs.mode === 'words' ? el('p', { class: 'small muted', text: 'Words from the EFF\'s short word list (CC BY 3.0 US): easy to type, hard to guess.' }) : null);
  }

  // ---------- check ----------
  function check() {
    const weak = st.items.filter((e) => e.password && P.strength(e.password).score <= 1);
    const reused = P.reused(st.items); const no2fa = st.items.filter((e) => e.password && !e.totp);
    const lowRec = st.items.filter((e) => e.recovery.length && e.recovery.filter((r) => !r.used).length <= 2);
    const list = (items, why) => el('ul', { class: 'pw-checklist' }, ...items.map((e) => el('li', {}, el('button', { type: 'button', class: 'pw-link', text: titleOf(e), onclick: () => { view = 'list'; open.add(e.id); draw(); root.querySelector(`[data-id="${e.id}"]`)?.scrollIntoView({ block: 'center' }); } }), why ? el('span', { class: 'small muted', text: ` · ${why(e)}` }) : null)));
    return el('section', { class: 'pw-check' },
      el('h3', { text: '🛡️ Check' }),
      el('div', { class: 'pw-check-item' }, el('strong', { text: `${weak.length ? '⚠' : '✓'} Weak passwords: ${weak.length}` }), weak.length ? list(weak, (e) => P.strength(e.password).label) : null),
      el('div', { class: 'pw-check-item' }, el('strong', { text: `${reused.length ? '⚠' : '✓'} Used more than once: ${reused.reduce((n, [, l]) => n + l.length, 0)}` }), ...reused.map(([, l]) => list(l, () => `same as ${l.length - 1} other${l.length === 2 ? '' : 's'}`))),
      el('div', { class: 'pw-check-item' }, el('strong', { text: `${no2fa.length ? 'ℹ' : '✓'} Logins without two-factor: ${no2fa.length}` }), no2fa.length ? list(no2fa) : null),
      lowRec.length ? el('div', { class: 'pw-check-item' }, el('strong', { text: `⚠ Few recovery codes left: ${lowRec.length}` }), list(lowRec, (e) => `${e.recovery.filter((r) => !r.used).length} left: make new ones on the site`)) : null,
      el('p', { class: 'small muted', text: 'Checked on this phone: nothing is sent anywhere.' }));
  }

  // ---------- locked, and another device's ----------
  function lockedView() {
    const pw = el('input', { type: 'password', class: 'pw-input', autocomplete: 'current-password', 'aria-label': 'Vault password', placeholder: 'Vault password' });
    const msg = el('p', { class: 'small bad-text', 'aria-live': 'polite' });
    return el('form', { class: 'pw-unlock', onsubmit: async (ev) => {
      ev.preventDefault(); msg.textContent = '';
      const lock = await import('../../lib/hidden-lock.js');
      const wait = lock.waitLeft(); if (wait) { msg.textContent = `Too many tries: wait ${wait} s.`; return; }
      if (await lock.tryPassword(pw.value)) await start(); else { msg.textContent = 'That isn\'t the Vault password.'; pw.value = ''; }
    } }, el('h3', { text: '🔒 Your passwords are encrypted' }), el('p', { class: 'small muted', text: 'The Vault was opened with Face ID, which doesn\'t keep the key on this phone. Enter the Vault password once (Vault → Face ID can then keep it).' }), pw, msg, el('button', { type: 'submit', class: 'btn primary', text: 'Open passwords' }));
  }
  function otherKeyPanel() {
    if (sync.state !== 'other-key' || !sync.remote) return null;
    const theirs = el('input', { type: 'password', class: 'pw-input', autocomplete: 'off', 'aria-label': 'The Vault password on your other device', placeholder: 'Vault password on your other device' });
    const ours = el('input', { type: 'password', class: 'pw-input', autocomplete: 'current-password', 'aria-label': 'This phone\'s Vault password', placeholder: 'This phone\'s Vault password', hidden: true });
    const msg = el('p', { class: 'small bad-text', 'aria-live': 'polite' });
    return el('form', { class: 'pw-unlock pw-other', onsubmit: async (ev) => {
      ev.preventDefault(); msg.textContent = '';
      try { st = await store.adoptRemote(sync.remote, st, theirs.value, ours.hidden ? theirs.value : ours.value); sync = { ...sync, state: 'idle', remote: null }; tell('Your other device\'s passwords are here, merged with this phone\'s.'); draw(); syncNow(); }
      catch (err) { if (err.needOurs) ours.hidden = false; msg.textContent = err.message; }
    } }, el('strong', { text: '☁ Passwords from your other device' }), el('p', { class: 'small muted', text: 'Saved Files has passwords saved from another device, locked with its key. Enter the Vault password you use there (once): this phone will use the same key from then on.' }), theirs, ours, msg, el('button', { type: 'submit', class: 'btn primary', text: 'Unlock and merge' }));
  }

  // ---------- drawing ----------
  function drawList() {
    if (!alive || phase !== 'ready' || view !== 'list') { drawStatus(); return; }
    const items = P.shown(st.items, q);
    listEl.replaceChildren(...items.map(row));
    if (!items.length) listEl.append(el('p', { class: 'muted pw-empty', text: st.items.length ? 'None match.' : 'Nothing here yet. ＋ Login to keep a password, or 📷 scan a two-factor QR code.' }));
    drawStatus(); tickCodes();
  }
  function draw() {
    if (!alive) return;
    if (phase === 'loading') { root.replaceChildren(el('p', { class: 'muted', text: 'Opening your passwords…' })); return; }
    if (phase === 'locked') { root.replaceChildren(lockedView()); return; }
    const search = el('input', { type: 'search', class: 'pw-input pw-search', placeholder: 'Search', 'aria-label': 'Search passwords', value: q, oninput: (ev) => { q = ev.target.value; drawList(); } });
    const tabs = el('div', { class: 'pw-bar' },
      el('button', { type: 'button', class: 'btn primary', text: '＋ Login', onclick: () => addLogin() }),
      scanButton('📷 Scan 2FA', fromCodes),
      el('button', { type: 'button', class: `btn${view === 'gen' ? ' active' : ''}`, 'aria-pressed': String(view === 'gen'), text: '🎲', 'aria-label': 'Generator', title: 'Password generator', onclick: () => { view = view === 'gen' ? 'list' : 'gen'; draw(); } }),
      el('button', { type: 'button', class: `btn${view === 'check' ? ' active' : ''}`, 'aria-pressed': String(view === 'check'), text: '🛡️', 'aria-label': 'Check', title: 'Check for weak and reused passwords', onclick: () => { view = view === 'check' ? 'list' : 'check'; draw(); } }));
    root.replaceChildren(tabs, view === 'gen' ? generator() : view === 'check' ? check() : search, status, ...[otherKeyPanel()].filter(Boolean), view === 'list' ? listEl : el('span'));
    drawList();
  }

  async function start() {
    if (!store.unlocked()) { phase = 'locked'; draw(); return; }
    try { st = await store.loadLocal(); } catch { phase = 'locked'; draw(); return; }
    phase = 'ready'; draw(); syncNow();
  }
  start();
  const onOnline = () => syncNow(); window.addEventListener('online', onOnline);
  const poll = setInterval(() => { if (document.visibilityState === 'visible') syncNow(); }, 60000);
  return () => { alive = false; clearInterval(ticker); clearInterval(poll); clearTimeout(syncTimer); window.removeEventListener('online', onOnline); };
}
