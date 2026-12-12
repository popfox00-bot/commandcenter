// Private Socials' VSCO view (in the Vault: the switch at its top, Socials or VSCO). A quiet,
// black-and-white look. Type a VSCO username (or paste a vsco.co link) and it's kept as one of your accounts here,
// permanently (as Socials keeps its accounts), and opened on VSCO's own site in a new tab. The accounts are a list,
// each with its own page: a name and a note of yours, a picture of yours (cropped round in the photo editor), Open
// on VSCO, Edit and Remove. Nothing is fetched or saved from VSCO; the accounts stay on this device (and in the
// extras backup).

import { el, fill, store } from '../../lib/dom.js';
import { idb } from '../../lib/idb.js';

const LIST_KEY = 'cc.socials.vsco';
const avKey = (name) => `cc.socials.vsco.av.${name}`;

/** A VSCO username from what was typed: "@name", "name", "vsco.co/name/gallery", a full link. → '' if it isn't one. */
export function vscoName(raw) {
  let s = String(raw ?? '').trim();
  const m = /^(?:https?:\/\/)?(?:www\.)?vsco\.co\/([^/?#\s]+)/i.exec(s); if (m) s = m[1];
  s = s.replace(/^@/, '').toLowerCase();
  return /^[a-z0-9][a-z0-9_.-]{0,29}$/.test(s) ? s : '';
}
/** Its profile on VSCO's site. */
export const vscoUrl = (name) => `https://vsco.co/${encodeURIComponent(name)}/gallery`;

/** The accounts kept: [{ name, label, note, added, opened }], newest added first (an older list's names kept as they are). */
export function readAccounts(raw = store.json(LIST_KEY, [])) {
  const seen = new Set(); const out = [];
  for (const x of Array.isArray(raw) ? raw : []) {
    const name = vscoName(x?.name); if (!name || seen.has(name)) continue; seen.add(name);
    out.push({ name, label: String(x.label ?? '').slice(0, 60), note: String(x.note ?? '').slice(0, 300), added: Number(x.added ?? x.at) || 0, opened: Number(x.opened ?? x.at) || 0 });
  }
  return out;
}
/** An account added (once: an existing one just marked opened). → the list. */
export function addAccount(list, name, now = Date.now()) {
  const had = list.find((x) => x.name === name);
  return had ? list.map((x) => (x.name === name ? { ...x, opened: now } : x)) : [{ name, label: '', note: '', added: now, opened: now }, ...list];
}

/** The VSCO view in `host` (`onAdmin()`, `onFront(id)`: an Admin button and a front switch in its ⚙, where given). → cleanup. */
export function vscoFront(host, { onAdmin = null, onFront = null } = {}) {
  document.body.classList.add('socials-vsco');
  let list = readAccounts(); let view = { name: 'list' }; let alive = true;
  const keep = () => store.set(LIST_KEY, JSON.stringify(list));
  if (JSON.stringify(list) !== JSON.stringify(store.json(LIST_KEY, []))) keep(); // (an older list, kept in the new shape)
  const avatars = new Map(); const urls = [];
  const avatarOf = async (name) => { if (!avatars.has(name)) { const v = await idb.get(avKey(name)).catch(() => null); avatars.set(name, v?.buf ? URL.createObjectURL(new Blob([v.buf], { type: v.type || 'image/jpeg' })) : ''); if (avatars.get(name)) urls.push(avatars.get(name)); } return avatars.get(name); };
  const root = el('div', { class: 'vs' });
  const main = el('div', { class: 'vs-main' });
  const sheet = el('div', { class: 'sp-sheet vs-sheet', hidden: true, role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Settings' });
  const go = (v) => { view = v; draw(); root.scrollIntoView?.({ block: 'start' }); };
  const openOnVsco = (name) => { list = addAccount(list, name); keep(); window.open(vscoUrl(name), '_blank', 'noopener,noreferrer'); };

  // (A round picture: the one you chose, else the name's first letter.)
  function avatar(a, size = 'm') {
    const node = el('span', { class: `vs-av vs-av-${size}`, 'aria-hidden': 'true', text: a.name[0] });
    avatarOf(a.name).then((u) => { if (u) { node.textContent = ''; node.style.backgroundImage = `url("${u}")`; node.classList.add('pic'); } });
    return node;
  }

  function listView() {
    const input = el('input', { class: 'vs-q', type: 'search', autocapitalize: 'none', autocorrect: 'off', spellcheck: false, enterkeyhint: 'go', 'aria-label': 'VSCO username', placeholder: 'username or vsco.co link' });
    const note = el('p', { class: 'vs-note', 'aria-live': 'polite' });
    const add = (openIt) => {
      const n = vscoName(input.value);
      if (!n) { note.textContent = 'That isn\'t a VSCO username: letters, numbers, dots, dashes or underscores.'; note.classList.add('bad'); return; }
      const isNew = !list.some((x) => x.name === n);
      if (openIt) openOnVsco(n); else { list = addAccount(list, n); keep(); }
      input.value = ''; draw(); main.querySelector('.vs-note').textContent = isNew ? `Added @${n} to your accounts.` : `@${n} is already in your accounts.`;
    };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); add(true); } });
    fill(main,
      el('div', { class: 'vs-search' }, input, el('button', { type: 'button', class: 'vs-go', text: 'Open', onclick: () => add(true) })),
      el('div', { class: 'vs-addrow' }, note, el('button', { type: 'button', class: 'vs-plain', text: '＋ Add without opening', onclick: () => add(false) })),
      el('h2', { class: 'vs-h', text: list.length ? `Accounts · ${list.length}` : 'Accounts' }),
      list.length ? el('ul', { class: 'vs-list', 'aria-label': 'Your VSCO accounts' }, list.map((a) => el('li', { class: 'vs-row' },
        el('button', { type: 'button', class: 'vs-person', 'aria-label': `@${a.name}${a.label ? `, ${a.label}` : ''}: its page`, onclick: () => go({ name: 'profile', id: a.name }) }, avatar(a),
          el('span', { class: 'vs-person-text' }, el('strong', { text: a.label || a.name }), el('span', { class: 'vs-sub', text: a.label ? `@${a.name}` : a.note || ' ' }))),
        el('a', { class: 'vs-open', href: vscoUrl(a.name), target: '_blank', rel: 'noopener noreferrer', 'aria-label': `Open @${a.name} on VSCO`, text: '↗', onclick: () => { list = addAccount(list, a.name); keep(); } }))))
        : el('p', { class: 'vs-empty', text: 'Accounts you add show here, kept on this device.' }));
  }

  function profileView(id) {
    const a = list.find((x) => x.name === id); if (!a) { go({ name: 'list' }); return; }
    fill(main,
      el('button', { type: 'button', class: 'vs-back', text: '‹ Accounts', onclick: () => go({ name: 'list' }) }),
      el('div', { class: 'vs-profile' }, avatar(a, 'l'),
        el('h2', { class: 'vs-pname', text: a.label || a.name }), el('p', { class: 'vs-sub', text: `@${a.name}` }),
        a.note ? el('p', { class: 'vs-pnote', text: a.note }) : null,
        a.added > 1e12 ? el('p', { class: 'vs-sub small', text: `Added ${new Date(a.added).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}` }) : null),
      el('div', { class: 'vs-acts' },
        el('a', { class: 'vs-go vs-btn', href: vscoUrl(a.name), target: '_blank', rel: 'noopener noreferrer', text: 'Open on VSCO ↗', onclick: () => { list = addAccount(list, a.name); keep(); } }),
        el('button', { type: 'button', class: 'vs-plain vs-btn', text: 'Edit', onclick: () => go({ name: 'edit', id: a.name }) })));
  }

  function editView(id) {
    const a = list.find((x) => x.name === id); if (!a) { go({ name: 'list' }); return; }
    const label = el('input', { class: 'vs-field', type: 'text', maxlength: '60', value: a.label, 'aria-label': 'Name', placeholder: 'Name (yours to choose)' });
    const note = el('textarea', { class: 'vs-field', rows: 3, maxlength: '300', 'aria-label': 'Note', placeholder: 'A note' }); note.value = a.note;
    const status = el('p', { class: 'vs-note', 'aria-live': 'polite' });
    const file = el('input', { type: 'file', accept: 'image/*', class: 'vs-file', 'aria-label': `Choose a picture for @${a.name}` });
    const pic = avatar(a, 'l');
    file.addEventListener('change', async () => {
      const f = file.files?.[0]; file.value = ''; if (!f) return;
      const { cropPicture } = await import('../../lib/bg-image.js');
      const b = await cropPicture(f, { round: true, title: `@${a.name}` }); if (!b || !alive) return;
      await idb.set(avKey(a.name), { buf: await b.arrayBuffer(), type: b.type || 'image/jpeg', at: Date.now() });
      avatars.delete(a.name); editView(a.name); main.querySelector('.vs-note').textContent = 'Picture saved.';
    });
    fill(main,
      el('button', { type: 'button', class: 'vs-back', text: '‹ Back', onclick: () => go({ name: 'profile', id: a.name }) }),
      el('div', { class: 'vs-profile' }, pic, el('div', { class: 'vs-picacts' },
        el('label', { class: 'vs-plain vs-btn' }, avatars.get(a.name) ? 'Change picture' : 'Add a picture', file),
        el('button', { type: 'button', class: 'vs-plain vs-btn', text: 'Remove picture', hidden: !avatars.get(a.name), onclick: async () => { await idb.del(avKey(a.name)); avatars.delete(a.name); editView(a.name); } }))),
      el('p', { class: 'vs-sub', text: `@${a.name}` }), label, note, status,
      el('div', { class: 'vs-acts' },
        el('button', { type: 'button', class: 'vs-go vs-btn', text: 'Save', onclick: () => { list = list.map((x) => (x.name === a.name ? { ...x, label: label.value.trim().slice(0, 60), note: note.value.trim().slice(0, 300) } : x)); keep(); go({ name: 'profile', id: a.name }); } }),
        el('button', { type: 'button', class: 'vs-plain vs-btn vs-danger', text: 'Remove account', onclick: async () => {
          if (!confirm(`Remove @${a.name} from your accounts?`)) return;
          list = list.filter((x) => x.name !== a.name); keep(); await idb.del(avKey(a.name)).catch(() => {}); avatars.delete(a.name); go({ name: 'list' });
        } })));
  }

  function openSheet() {
    fill(sheet, el('div', { class: 'sp-sheet-card' },
      el('div', { class: 'sp-sheet-head' }, el('strong', { text: 'Settings' }), el('button', { type: 'button', class: 'sp-icon', 'aria-label': 'Close', text: '✕', onclick: () => { sheet.hidden = true; } })),
      onAdmin ? el('button', { type: 'button', class: 'btn block sp-admin sp-admin-top', text: '🔐 Admin', onclick: () => { sheet.hidden = true; onAdmin(); } }) : null,
      onFront ? frontSwitch('vsco', (id) => { sheet.hidden = true; onFront(id); }) : null,
      el('p', { class: 'small muted', text: 'VSCO profiles open on VSCO\'s own site. Nothing is downloaded from VSCO; your accounts here (names, notes, pictures you choose) are kept on this device and in the extras backup.' })));
    sheet.hidden = false;
  }
  function draw() { if (view.name === 'profile') profileView(view.id); else if (view.name === 'edit') editView(view.id); else listView(); }

  root.append(el('div', { class: 'vs-top' }, el('span', { class: 'vs-logo', text: 'vsco' }), el('button', { type: 'button', class: 'sp-icon vs-icon', 'aria-label': 'Settings', text: '⚙', onclick: openSheet })), main, sheet);
  host.append(root); draw();
  return () => { alive = false; document.body.classList.remove('socials-vsco'); for (const u of urls) URL.revokeObjectURL(u); };
}

/** Settings' Front switch: Sports or VSCO (the chosen one marked); `pick(id)` on a change. */
export function frontSwitch(now, pick) {
  return el('div', { class: 'sp-front' }, el('h3', { class: 'sp-sheet-h', text: 'Front' }),
    el('div', { class: 'segmented', role: 'radiogroup', 'aria-label': 'Front' }, [['sports', '🏆 Sports'], ['vsco', '◯ VSCO']].map(([id, t]) =>
      el('button', { type: 'button', role: 'radio', class: `seg${now === id ? ' active' : ''}`, 'aria-checked': String(now === id), text: t, onclick: () => { if (id !== now) pick(id); } }))));
}
