// Command Center addition to WorldAtlas: several named worlds, each with its own seed, markers, categories and
// settings. WorldAtlas (built from the minecraft repository, otherwise unchanged) keeps everything in one IndexedDB
// database, "worldatlas"; this script runs before it and points it at the chosen world's own database (the first
// world keeps "worldatlas", so nothing already there moves). A new world's database is made with its seed before
// WorldAtlas opens it, so it starts on that seed with no markers. 🌍 (bottom left, above ‹ Minecraft) switches,
// adds, renames and deletes worlds. WorldAtlas's own sync (its Apps Script) stays with the first world: it keeps
// one document, so another world syncing there would mix the two.
(() => {
  'use strict';
  const REG = 'cc.worldatlas.worlds'; const CUR = 'cc.worldatlas.world'; const MAIN_DB = 'worldatlas'; const DEFAULT_SEED = '-2829401596156382806';
  const read = () => { try { const v = JSON.parse(localStorage.getItem(REG)); if (Array.isArray(v) && v.some((w) => w.id === 'main')) return v; } catch { /* fresh */ } return [{ id: 'main', name: 'My world', db: MAIN_DB }]; };
  const write = (v) => { try { localStorage.setItem(REG, JSON.stringify(v)); } catch { /* private mode */ } };
  const worlds = read(); write(worlds);
  let current = worlds.find((w) => w.id === localStorage.getItem(CUR)) ?? worlds[0];
  const realOpen = indexedDB.open.bind(indexedDB);

  // ---- WorldAtlas opens the chosen world's database ----
  indexedDB.open = (name, version) => realOpen(name === MAIN_DB ? current.db : name, version);
  // (Its sync is the first world's only.)
  if (current.id !== 'main') {
    const realFetch = window.fetch.bind(window);
    window.fetch = (input, init) => (/^https:\/\/script\.google(usercontent)?\.com\//.test(String(input?.url ?? input)) ? Promise.reject(new Error(`Sync is for your first world (${worlds[0].name}) only.`)) : realFetch(input, init));
  }

  // ---- seeds (64-bit, kept as decimal text), as WorldAtlas reads them ----
  function normalizeSeed(input) {
    const s = String(input ?? '').trim().replace(/^<|>$/g, '').trim();
    if (/^-?\d+$/.test(s)) {
      let v = BigInt(s); if (v < -(1n << 63n) || v >= 1n << 64n) return null;
      if (v >= 1n << 63n) v -= 1n << 64n; return v.toString();
    }
    return null;
  }
  const randomSeed = () => { const b = new BigUint64Array(1); crypto.getRandomValues(b); return normalizeSeed(String(b[0])); };

  // ---- a world's database ----
  function openRaw(db) {
    return new Promise((ok, no) => {
      const r = realOpen(db, 1);
      r.onupgradeneeded = () => { const d = r.result; for (const s of ['markers', 'categories', 'kv', 'tiles']) if (!d.objectStoreNames.contains(s)) d.createObjectStore(s, s === 'markers' || s === 'categories' ? { keyPath: 'id' } : undefined); };
      r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
    });
  }
  async function makeWorld(db, seed) {
    const d = await openRaw(db); const tx = d.transaction('kv', 'readwrite'); const kv = tx.objectStore('kv');
    kv.put({ seed, sharedUpdatedAt: new Date().toISOString() }, 'settings'); kv.put({ markers: {}, categories: {} }, 'tombstones'); kv.put(true, 'initialized');
    await new Promise((ok, no) => { tx.oncomplete = ok; tx.onerror = () => no(tx.error); }); d.close();
  }
  async function seedOf(w) {
    try {
      const d = await openRaw(w.db); const v = await new Promise((ok) => { const r = d.transaction('kv').objectStore('kv').get('settings'); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); }); d.close();
      return v?.seed ?? (w.id === 'main' ? DEFAULT_SEED : w.seed ?? '');
    } catch { return w.seed ?? ''; }
  }
  const removeDb = (db) => new Promise((ok) => { const r = indexedDB.deleteDatabase(db); r.onsuccess = r.onerror = r.onblocked = () => ok(); });
  const go = (w) => { localStorage.setItem(CUR, w.id); location.reload(); };

  // ---- 🌍 the worlds panel ----
  const h = (tag, attrs = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (v == null || v === false) continue; if (k === 'text') n.textContent = v; else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v === true ? '' : v); } for (const c of kids.flat()) if (c != null && c !== false) n.append(c); return n; };
  function panel() {
    const box = h('div', { class: 'cc-worlds', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Worlds' });
    const close = () => box.remove();
    const card = h('div', { class: 'cc-worlds-card' }); box.append(card);
    box.addEventListener('click', (e) => { if (e.target === box) close(); });
    async function draw(note = '') {
      const list = read(); const seeds = await Promise.all(list.map(seedOf));
      const name = h('input', { type: 'text', maxlength: '40', placeholder: 'Name', 'aria-label': 'New world name', autocomplete: 'off' });
      const seed = h('input', { type: 'text', inputmode: 'numeric', placeholder: 'Seed (a number)', 'aria-label': 'New world seed', autocomplete: 'off', spellcheck: 'false' });
      const msg = h('p', { class: 'cc-worlds-msg', role: 'status', text: note });
      card.replaceChildren(
        h('div', { class: 'cc-worlds-head' }, h('strong', { text: '🌍 Worlds' }), h('button', { type: 'button', class: 'cc-worlds-x', 'aria-label': 'Close', text: '✕', onclick: close })),
        h('p', { class: 'cc-worlds-hint', text: 'Each world has its own seed, markers and settings. Your first world keeps WorldAtlas sync.' }),
        h('ul', { class: 'cc-worlds-list' }, list.map((w, i) => h('li', { class: w.id === current.id ? 'on' : '' },
          h('div', { class: 'cc-worlds-what' }, h('strong', { text: w.name }), h('span', { text: `Seed ${seeds[i] || '?'}${w.id === current.id ? ' · open now' : ''}` })),
          h('div', { class: 'cc-worlds-acts' },
            w.id === current.id ? null : h('button', { type: 'button', class: 'cc-worlds-go', text: 'Open', 'aria-label': `Open ${w.name}`, onclick: () => go(w) }),
            h('button', { type: 'button', text: 'Rename', 'aria-label': `Rename ${w.name}`, onclick: () => { const n = prompt('World name', w.name); if (!n || !n.trim()) return; const v = read(); const x = v.find((y) => y.id === w.id); if (x) x.name = n.trim().slice(0, 40); write(v); if (w.id === current.id) { current.name = x.name; label(); } draw(); } }),
            w.id === 'main' || w.id === current.id ? null : h('button', { type: 'button', class: 'cc-worlds-del', text: 'Delete', 'aria-label': `Delete ${w.name}`, onclick: async () => { if (!confirm(`Delete "${w.name}" and all its markers? This can't be undone.`)) return; write(read().filter((y) => y.id !== w.id)); await removeDb(w.db); draw(`Deleted ${w.name}.`); } }))))),
        h('form', { class: 'cc-worlds-new', onsubmit: async (e) => {
          e.preventDefault(); const n = name.value.trim(); const s = normalizeSeed(seed.value);
          if (!n) { msg.textContent = 'Give the world a name.'; name.focus(); return; }
          if (!s) { msg.textContent = 'Enter its seed (in Minecraft: Settings → Game → Seed), or tap 🎲.'; seed.focus(); return; }
          if (read().some((w) => w.name.toLowerCase() === n.toLowerCase())) { msg.textContent = 'There\'s already a world with that name.'; return; }
          const id = `w${Date.now().toString(36)}`; const w = { id, name: n.slice(0, 40), db: `${MAIN_DB}-${id}`, seed: s };
          try { await makeWorld(w.db, s); } catch (err) { msg.textContent = `Couldn't make it: ${err?.message ?? err}`; return; }
          write([...read(), w]); go(w);
        } },
        h('strong', { text: '+ New world' }), name,
        h('div', { class: 'cc-worlds-seed' }, seed, h('button', { type: 'button', 'aria-label': 'Random seed', title: 'Random seed', text: '🎲', onclick: () => { seed.value = randomSeed(); } })),
        h('button', { type: 'submit', class: 'cc-worlds-go', text: 'Add and open' })),
        msg);
    }
    document.body.append(box); draw();
  }
  let btn = null;
  const label = () => { if (btn) { btn.textContent = `🌍 ${current.name}`; btn.setAttribute('aria-label', `World: ${current.name}. Change world`); } document.title = `${current.name} · WorldAtlas`; };
  function addButton() { btn = h('button', { type: 'button', class: 'cc-world', 'aria-label': `World: ${current.name}. Change world`, onclick: panel }); document.body.append(btn); label(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addButton); else addButton();
})();
