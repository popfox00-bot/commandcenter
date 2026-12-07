// A stand-in for the Saved Files Apps Script (apps-script/saved-files.gs), for the browser tests: files and folders
// kept in memory, answering as the script does (ping, list (a folder's files and folders), folders, mkdir, rename,
// rmdir, movedir, move, upload (into a folder by name, made if needed, or by id; same names in the same folder
// replaced), download, delete). `version`: the script's version (3: folders; 4: moving folders), `key`: the access key
// it takes (any, if not given), `now`: the time its folders say they were changed. `apart`: file names answered but kept out of `files` (Command Center's own Layout.json,
// say, so a test sees only its own files).
export const NOW = Date.UTC(2026, 10, 18, 15, 0);

export function fakeSavedFiles({ key = null, version = 4, apart = [], now = NOW } = {}) {
  const files = []; const kit = []; const folders = []; const calls = []; let n = 0;
  // (Email, version 6: the reminders it was sent, test emails, and a small inbox.)
  const reminders = []; const tests = []; const inbox = [];
  const pathOf = (id) => { const out = []; for (let d = folders.find((x) => x.id === id); d; d = folders.find((x) => x.id === d.parent)) out.unshift({ id: d.id, name: d.name }); return out; };
  const info = ({ data, parent, ...f }) => f;
  /** One request (the parsed body) → the script's answer. */
  function handle(req, { type = '' } = {}) {
    calls.push({ action: req.action, type, folder: req.folder, folderId: req.folderId });
    if (key != null && req.key !== key) return { ok: false, error: 'Wrong access key' };
    const here = version >= 3 && req.action === 'list' ? (req.folder || '') : '';
    if (here && !folders.some((d) => d.id === here)) return { ok: false, error: 'No such folder' };
    switch (req.action) {
      case 'ping': return { ok: true, folder: 'Command Center', version };
      case 'list': {
        const list = files.filter((f) => (f.parent || '') === here).map(info).reverse();
        return version >= 3 ? { ok: true, files: list, folders: folders.filter((d) => d.parent === here).map(({ id, name }) => ({ id, name, updated: now })).sort((a, b) => a.name.localeCompare(b.name)), path: pathOf(here) } : { ok: true, files: list };
      }
      case 'folders': return { ok: true, folders: folders.map((d) => ({ id: d.id, name: d.name, path: pathOf(d.id).map((p) => p.name).join('/') })) };
      case 'mkdir': { const d = { id: `d${folders.length + 1}`, name: req.name, parent: req.parent || '' }; folders.push(d); return { ok: true, folder: { id: d.id, name: d.name, updated: now } }; }
      case 'rename': { const d = folders.find((x) => x.id === req.id); d.name = req.name; return { ok: true, folder: { id: d.id, name: d.name } }; }
      case 'rmdir': folders.splice(folders.findIndex((x) => x.id === req.id), 1); return { ok: true };
      case 'movedir': { if (version < 4) return { ok: false, error: 'Unknown action' }; const d = folders.find((x) => x.id === req.id); d.parent = req.to || ''; return { ok: true, folder: { id: d.id, name: d.name, parent: d.parent } }; }
      case 'move': { const f = files.find((x) => x.id === req.id); f.parent = req.to || ''; return { ok: true, file: { id: f.id } }; }
      case 'upload': {
        if (apart.includes(req.name)) return { ok: true, file: { id: `apart-${req.name}`, name: req.name } };
        let parent = req.folderId || '';
        if (req.folder) {
          kit.push({ folder: req.folder, name: req.name, data: req.data });
          if (!folders.some((d) => d.name === req.folder && !d.parent)) folders.push({ id: `d${folders.length + 1}`, name: req.folder, parent: '' });
          parent = folders.find((d) => d.name === req.folder && !d.parent).id;
          // (Same names in a folder replaced, as the script does.)
          const same = files.findIndex((x) => x.parent === parent && x.name === req.name); if (same >= 0) files.splice(same, 1);
        }
        n++; const f = { id: req.folder ? `k${kit.length}` : `f${n}`, name: req.name, type: req.type, size: Buffer.from(req.data, 'base64').length, updated: now + n, data: req.data, from: req.from, parent };
        files.push(f); return { ok: true, file: req.folder ? { id: f.id, name: f.name, folder: req.folder } : info(f) };
      }
      case 'download': { const f = files.find((x) => x.id === req.id); return f ? { ok: true, name: f.name, type: f.type, data: f.data } : { ok: false, error: 'No such file' }; }
      case 'delete': { const i = files.findIndex((x) => x.id === req.id); if (i >= 0) files.splice(i, 1); return { ok: true }; }
      case 'remindSync': if (version < 6) return { ok: false, error: 'Unknown action' }; reminders.splice(0, reminders.length, ...req.reminders); return { ok: true, count: req.reminders.length, to: 'me@example.com' };
      case 'remindTest': if (version < 6) return { ok: false, error: 'Unknown action' }; tests.push(Date.now()); return { ok: true, to: 'me@example.com' };
      case 'inbox': {
        if (version < 6) return { ok: false, error: 'Unknown action' };
        const words = String(req.q || '').split(/\s+/).filter((w) => w && !w.includes(':')).map((w) => w.toLowerCase());
        let list = inbox.filter((t) => words.every((w) => `${t.subject} ${t.from} ${t.snippet}`.toLowerCase().includes(w)));
        if (/is:unread/.test(req.q)) list = list.filter((t) => t.unread); if (/is:starred/.test(req.q)) list = list.filter((t) => t.starred);
        const start = Number(req.page || 0); const max = req.max || 25;
        return { ok: true, threads: list.slice(start, start + max).map(({ messages, ...t }) => t), next: start + max < list.length ? String(start + max) : '', total: list.length };
      }
      case 'thread': { const t = inbox.find((x) => x.id === req.id); return t ? { ok: true, thread: { id: t.id, subject: t.subject, messages: t.messages } } : { ok: false, error: 'No such conversation' }; }
      default: return { ok: false, error: 'Unknown action' };
    }
  }
  /** Answers `url` in `context` (`delay`: ms before each answer, as Drive's; `down()`: true while offline). */
  async function route(context, url, { delay = 0, down = () => false } = {}) {
    await context.route(url, async (r) => {
      if (down()) return r.abort('internetdisconnected');
      const body = handle(JSON.parse(r.request().postData()), { type: r.request().headers()['content-type'] });
      if (delay) await new Promise((ok) => setTimeout(ok, delay));
      return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
    });
  }
  return { files, kit, folders, calls, handle, route, reminders, tests, inbox };
}
