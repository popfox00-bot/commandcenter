// Mail (Productivity): your Gmail, read-only, through your own Saved Files script (version 6): the inbox, unread,
// starred, sent and all mail, Gmail's own search, and each conversation's messages as plain text (links open in a
// new tab; pictures and trackers aren't loaded). Nothing is sent, changed, marked read or deleted. Other accounts
// show if Gmail collects them (Gmail → Settings → Accounts → Check mail from other accounts). The last list loaded
// is kept on this phone to look at offline.
import { takeIntent } from '../../lib/intents.js';
import { css, el, fill } from '../../lib/dom.js';
import { idb } from '../../lib/idb.js';
import { icon } from '../../lib/icon.js';
import { getConfig, savedFiles } from '../../lib/saved-files.js';
import { NEEDS_VERSION } from '../../lib/mail-core.js';
import { FILTERS, queryFor, nameOf, addressOf, whenOf, avatarOf, pieces, splitQuoted } from './mail-core.js';

css(new URL('./mail.css', import.meta.url));
const CACHE = 'cc.mail.cache';

export function mount(host) {
  const cfg = getConfig(); const api = cfg ? savedFiles(cfg) : null;
  let filter = 'inbox'; let typed = ''; let threads = []; let next = ''; let busy = ''; let err = ''; let open = null; let offline = false; let alive = true; let asked = 0;
  if (takeIntent('mail')?.action === 'unread') filter = 'unread';
  const root = el('div', { class: 'ml' }); host.append(root);

  const avatar = (from) => { const a = avatarOf(from); const n = el('span', { class: 'ml-av', 'aria-hidden': 'true', text: a.letter }); n.style.setProperty('--av', a.color); return n; };
  async function load(more = false) {
    if (!api) return; busy = more ? 'Loading more…' : 'Loading…'; err = ''; draw();
    // (Only the newest request's answer counts: a folder tapped and then a search, the folder's answer coming last, isn't shown over the search's.)
    const mine = ++asked;
    try {
      const r = await api.inbox({ q: queryFor(filter, typed), page: more ? next : '', max: 25 });
      if (mine !== asked) return;
      threads = more ? [...threads, ...r.threads] : r.threads; next = r.next; offline = false;
      if (!more && filter === 'inbox' && !typed) idb.set(CACHE, { at: Date.now(), threads: threads.slice(0, 50) }).catch(() => {});
    } catch (e) {
      if (mine !== asked) return;
      err = /Unknown action/.test(e.message) ? `Your Saved Files script needs updating to version ${NEEDS_VERSION} for Mail (see Settings → Email).` : e.message;
      if (!more && !threads.length) { const c = await idb.get(CACHE).catch(() => null); if (c?.threads?.length) { threads = c.threads; offline = true; } }
    }
    busy = ''; if (alive) draw();
  }
  async function openThread(t) {
    open = { id: t.id, subject: t.subject, loading: true }; draw(); window.scrollTo?.(0, 0);
    try { const th = await api.thread(t.id); if (open?.id === t.id) open = { ...th, loading: false }; } catch (e) { if (open?.id === t.id) open = { ...open, loading: false, error: e.message }; }
    if (alive) draw();
  }
  const words = (text) => pieces(text).map((p) => (p.link ? el('a', { href: p.link, target: '_blank', rel: 'noopener noreferrer', text: p.link }) : p.text));

  function listView() {
    const search = el('input', { type: 'search', class: 'ml-search', value: typed, placeholder: 'Search mail (from:, subject:, has:attachment…)', 'aria-label': 'Search mail', enterkeyhint: 'search' });
    search.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); typed = search.value; load(); } });
    return [
      el('div', { class: 'ml-top' }, el('div', { class: 'ml-searchrow' }, icon('search', { size: 18, cls: 'ml-searchic' }), search),
        el('button', { type: 'button', class: 'icon-btn ml-refresh', 'aria-label': 'Refresh', onclick: () => load() }, icon('refresh-cw', { size: 18 }))),
      el('div', { class: 'ml-filters', role: 'tablist', 'aria-label': 'Folders' }, FILTERS.map(([id, label]) => el('button', { type: 'button', role: 'tab', class: `ml-filter${filter === id ? ' on' : ''}`, 'aria-selected': String(filter === id), text: label, onclick: () => { filter = id; load(); } }))),
      offline ? el('p', { class: 'small muted ml-note', text: 'Offline: your inbox as it was last loaded.' }) : null,
      err ? el('p', { class: 'small warn-text', role: 'alert', text: err }) : null,
      busy && !threads.length ? el('p', { class: 'small muted', role: 'status', text: busy }) : null,
      el('ul', { class: 'ml-list', 'aria-label': 'Conversations' }, threads.map((t) => el('li', {}, el('button', { type: 'button', class: `ml-row${t.unread ? ' unread' : ''}`, onclick: () => openThread(t) },
        avatar(t.from),
        el('span', { class: 'ml-rowtext' },
          el('span', { class: 'ml-line1' }, el('span', { class: 'ml-from', text: nameOf(t.from) + (t.count > 1 ? ` (${t.count})` : '') }), el('span', { class: 'ml-when', text: whenOf(t.date) })),
          el('span', { class: 'ml-subject', text: t.subject || '(no subject)' }),
          el('span', { class: 'ml-snippet', text: t.snippet.replace(/&#39;/g, '\'').replace(/&quot;/g, '"').replace(/&amp;/g, '&') })),
        t.starred ? el('span', { class: 'ml-star', 'aria-label': 'Starred' }, icon('star', { size: 16 })) : null)))),
      !busy && !err && !threads.length ? el('p', { class: 'small muted', text: 'Nothing here.' }) : null,
      next ? el('button', { type: 'button', class: 'btn ml-more', disabled: !!busy, text: busy || 'Load more', onclick: () => load(true) }) : null,
    ];
  }
  function threadView() {
    return [el('section', { class: 'card ml-thread', 'aria-label': 'Conversation' },
      el('div', { class: 'ml-threadtop' }, el('button', { type: 'button', class: 'linkish ml-back', onclick: () => { open = null; draw(); } }, icon('chevron-left', { size: 18 }), 'Back'),
        el('a', { class: 'small ml-gmail', href: `https://mail.google.com/mail/u/0/#all/${encodeURIComponent(open.id)}`, target: '_blank', rel: 'noopener noreferrer', text: 'Open in Gmail' })),
      el('h2', { class: 'ml-h', text: open.subject || '(no subject)' }),
      open.loading ? el('p', { class: 'small muted', role: 'status', text: 'Opening…' }) : null,
      open.error ? el('p', { class: 'small warn-text', role: 'alert', text: open.error }) : null,
      (open.messages ?? []).map((m, i, all) => { const { body, quoted } = splitQuoted(m.text); return el('article', { class: 'ml-msg' },
        el('header', { class: 'ml-msghead' }, avatar(m.from), el('div', { class: 'ml-msgwho' }, el('strong', { text: nameOf(m.from) }), el('span', { class: 'small muted', text: `${addressOf(m.from)} · ${whenOf(m.date)}` }), el('span', { class: 'small muted ml-to', text: `To ${nameOf(m.to)}${m.cc ? `, cc ${nameOf(m.cc)}` : ''}` }))),
        el('div', { class: 'ml-body' }, ...words(body || '(no text)')),
        quoted ? el('details', { class: 'ml-quoted', open: i === all.length - 1 && !body ? true : null }, el('summary', { class: 'small', text: 'Show quoted text' }), el('div', { class: 'ml-body muted' }, ...words(quoted))) : null,
        m.files?.length ? el('p', { class: 'small ml-files' }, icon('paperclip', { size: 14 }), ` ${m.files.join(', ')} (open in Gmail)`) : null); }))];
  }
  function draw() {
    if (!api) { fill(root, el('section', { class: 'card ml-setup' }, el('h2', { text: 'Your Gmail, read-only' }), el('p', { text: 'Mail reads your inbox through your own Saved Files script: nothing goes anywhere else, and nothing in your mail is changed.' }), el('a', { class: 'btn primary', href: '#/settings/saved', text: 'Connect Saved Files' }), el('p', { class: 'small muted', text: `Then update the script to version ${NEEDS_VERSION} (Settings → Email explains how).` }))); return; }
    fill(root, ...(open ? threadView() : listView()));
  }
  draw(); load();
  return () => { alive = false; };
}
