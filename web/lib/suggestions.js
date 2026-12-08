// Settings → Suggest Improvements: notes for future updates of the app, written any time (offline too) and
// kept on this phone; when Saved Files is connected and there's a connection, copied to your Google Drive
// as one plain-text file (Command Center/Suggested improvements.md, not encrypted, so it can be read when
// the app is next worked on: see CLAUDE.md), replaced each time with the whole list.
// `notebook()` makes another list like it (Minecraft → Behavior Packs keeps its own, in its own file).

import { store } from './dom.js';

export const DRIVE_FOLDER = 'Command Center';

/**
 * A list of notes kept on this phone and copied to Drive as one Markdown file.
 * { key, file (the Drive file's name), title (its heading), where (where in the app it's written), from (Saved Files' "from") }
 * → { KEY, DRIVE_FOLDER, DRIVE_FILE, list, add, remove, needsSync, toMarkdown, sync }.
 */
export function notebook({ key, file, title, where, from = 'Settings', prefix = 's' }) {
  const DIRTY = `${key}.dirty`;
  /** [{ id, text, at (ms), synced (bool) }], oldest first. */
  const list = () => { const v = store.json(key, []); return Array.isArray(v) ? v.filter((s) => s && typeof s.text === 'string') : []; };
  const save = (v) => store.set(key, JSON.stringify(v));
  /** One more (trimmed; nothing for an empty note). Returns the list. */
  function add(text, now = Date.now()) {
    const t = String(text ?? '').trim(); if (!t) return list();
    const v = [...list(), { id: `${prefix}${now.toString(36)}${Math.random().toString(36).slice(2, 6)}`, text: t, at: now, synced: false }];
    save(v); return v;
  }
  function remove(id) { const v = list().filter((s) => s.id !== id); save(v); store.set(DIRTY, '1'); return v; }
  /** Whether Drive's copy is behind (one not copied yet, or one taken off since). */
  const needsSync = () => list().some((s) => !s.synced) || store.get(DIRTY) === '1';
  /** The whole list as the Drive file's text: a heading, then a line each (date, then the note). */
  function toMarkdown(items = list(), now = new Date()) {
    const day = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    return [
      `# ${title}`,
      '',
      `Written in the app (${where}); this file is replaced with the whole list each time. Updated ${now.toISOString()}.`,
      '',
      ...(items.length ? items.map((s) => `- [ ] ${day(s.at)} (${s.id}): ${s.text.replace(/\s*\n\s*/g, ' / ')}`) : ['(none)']),
      '',
    ].join('\n');
  }
  /**
   * The list copied to Drive (`api`: a Saved Files client, plain: not encrypted), all of it marked as copied.
   * Resolves when done; throws when it can't (offline, not connected).
   */
  async function sync(api) {
    const items = list();
    await api.upload(new File([toMarkdown(items)], file, { type: 'text/markdown' }), from, DRIVE_FOLDER);
    const ids = new Set(items.map((s) => s.id));
    save(list().map((s) => (ids.has(s.id) ? { ...s, synced: true } : s)));
    store.set(DIRTY, '');
  }
  return { KEY: key, DRIVE_FOLDER, DRIVE_FILE: file, list, add, remove, needsSync, toMarkdown, sync };
}

const S = notebook({ key: 'cc.suggestions', file: 'Suggested improvements.md', title: 'Command Center: suggested improvements', where: 'Settings → Suggest Improvements' });
export const { KEY, DRIVE_FILE, list, add, remove, needsSync, toMarkdown, sync } = S;
