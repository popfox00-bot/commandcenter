// 🔗 Links (in the Vault): what a saved link is and how the list is ordered. No network here (links-meta.js asks the
// sites about their links; links.js is the screen).

/** @typedef {{ id: string, n: number, url: string, title: string, site: string, kind: string, duration: number|null,
 *   cover: string, opens: number, lastOpened: number, fav: boolean, notes: string, added: number, titled: boolean,
 *   folders: string[], stars: string[] }} Link */
/** @typedef {{ id: string, name: string }} Folder */
/** @typedef {{ id: string, name: string, color: string }} Star */

/** A pasted address made a link: https added when it has no scheme; the tracking tags (utm_…, fbclid…) taken off. Null if it isn't one. */
export function cleanUrl(input) {
  const t = String(input ?? '').trim().replace(/^<|>$/g, '');
  if (!t || /\s/.test(t)) return null;
  let u;
  try { u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(t) ? t : `https://${t}`); } catch { return null; }
  if (!/^https?:$/.test(u.protocol) || !u.hostname.includes('.')) return null;
  for (const k of [...u.searchParams.keys()]) if (/^(utm_\w+|fbclid|gclid|igshid|mc_eid|si|feature)$/i.test(k) && !(k === 'si' && !/youtu|spotify/.test(u.hostname))) u.searchParams.delete(k);
  u.hash = u.hash === '#' ? '' : u.hash;
  return u.href;
}

/** The links in a bit of text (a share sheet's text, several pasted at once), cleaned, each once. */
export function linksIn(text) {
  const out = [];
  for (const m of String(text ?? '').matchAll(/(?:https?:\/\/|www\.)[^\s<>"']+/gi)) { const u = cleanUrl(m[0].replace(/[),.;!?]+$/, '')); if (u && !out.includes(u)) out.push(u); }
  if (!out.length) { const u = cleanUrl(text); if (u) out.push(u); }
  return out;
}

/** The site a link is on, as people say it: youtube.com, not www.youtube.com or m.youtube.com. */
export function siteOf(url) {
  try { return new URL(url).hostname.replace(/^(www|m|mobile|web)\./, ''); } catch { return ''; }
}

/** Where a link goes, when it's a kind known: { kind: 'youtube'|'vimeo'|'dailymotion'|'tiktok'|'video'|'image'|'page', id }. */
export function kindOf(url) {
  let u; try { u = new URL(url); } catch { return { kind: 'page', id: '' }; }
  const h = u.hostname.replace(/^(www|m|music)\./, '');
  if (h === 'youtu.be') return { kind: 'youtube', id: u.pathname.slice(1).split('/')[0] };
  if (h === 'youtube.com' || h === 'youtube-nocookie.com') {
    const v = u.searchParams.get('v'); if (v) return { kind: 'youtube', id: v };
    const m = u.pathname.match(/^\/(?:shorts|embed|live|v)\/([\w-]{6,})/); if (m) return { kind: 'youtube', id: m[1] };
  }
  if (h === 'vimeo.com' || h === 'player.vimeo.com') { const m = u.pathname.match(/\/(\d{5,})/); if (m) return { kind: 'vimeo', id: m[1] }; }
  if (h === 'dailymotion.com' || h === 'dai.ly') { const m = u.pathname.match(/(?:\/video\/|^\/)([a-z0-9]{5,})/i); if (m) return { kind: 'dailymotion', id: m[1] }; }
  if (h.endsWith('tiktok.com') && /\/video\/\d+/.test(u.pathname)) return { kind: 'tiktok', id: u.pathname.match(/\/video\/(\d+)/)[1] };
  if (/\.(mp4|m4v|webm|mov|ogv)$/i.test(u.pathname)) return { kind: 'video', id: '' };
  if (/\.(jpe?g|png|gif|webp|avif)$/i.test(u.pathname)) return { kind: 'image', id: '' };
  return { kind: 'page', id: '' };
}

/** A new link: numbered after the others (#n), titled "Link #n" until its own title is found. */
export function newLink(url, list, now = Date.now()) {
  const n = list.reduce((m, l) => Math.max(m, l.n ?? 0), 0) + 1;
  const { kind } = kindOf(url);
  return { id: `l${now.toString(36)}${Math.random().toString(36).slice(2, 6)}`, n, url, title: `Link #${n}`, site: siteOf(url), kind, duration: null, cover: '', opens: 0, lastOpened: 0, fav: false, notes: '', added: now, titled: false, folders: [], stars: [] };
}

/** 1:02:03, 4:05, 0:09. */
export function formatDuration(s) {
  if (s == null || !Number.isFinite(s) || s <= 0) return '';
  s = Math.round(s); const h = Math.floor(s / 3600); const m = Math.floor((s % 3600) / 60); const sec = s % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`;
}

/** An ISO 8601 length (PT1H2M3S, as pages give it) in seconds, or null. */
export function isoDuration(t) {
  const m = String(t ?? '').match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?$/i);
  if (!m || !m.slice(1).some(Boolean)) return null;
  return (+(m[1] ?? 0)) * 86400 + (+(m[2] ?? 0)) * 3600 + (+(m[3] ?? 0)) * 60 + (+(m[4] ?? 0));
}

/**
 * The list in order. sort: 'views' (most opened first, then the latest opened), 'recent' (the latest added), 'az'
 * (by title), 'last' (the latest opened). Favorites first when `favsFirst`. `q` filters by title, site, address or notes;
 * `onlyFavs` keeps only favorites.
 */
export function ordered(list, { sort = 'views', favsFirst = true, q = '', onlyFavs = false, folder = '', star = '' } = {}) {
  const needle = q.trim().toLowerCase();
  let out = list.filter((l) => (!onlyFavs || l.fav) && (!folder || (folder === '-' ? !(l.folders ?? []).length : (l.folders ?? []).includes(folder))) && (!star || (l.stars ?? []).includes(star)) && (!needle || [l.title, l.site, l.url, l.notes].some((t) => String(t ?? '').toLowerCase().includes(needle))));
  const by = {
    views: (a, b) => b.opens - a.opens || b.lastOpened - a.lastOpened || b.added - a.added,
    recent: (a, b) => b.added - a.added,
    last: (a, b) => b.lastOpened - a.lastOpened || b.opens - a.opens,
    az: (a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base', numeric: true }),
  }[sort] ?? ((a, b) => b.opens - a.opens);
  out = [...out].sort((a, b) => (favsFirst ? Number(b.fav) - Number(a.fav) : 0) || by(a, b));
  return out;
}

/**
 * The browsers a link can be opened in: { id, name, private } where private says what the Private setting does there:
 * 'link' (its link opens a private tab: Firefox, Brave), 'always' (Firefox Focus keeps nothing), or 'setting' (no app
 * can ask it for a private tab: the browser's own setting does it, `how` says which).
 */
export const BROWSERS = [
  { id: 'firefox', name: 'Firefox', private: 'link' },
  { id: 'focus', name: 'Firefox Focus', private: 'always' },
  { id: 'safari', name: 'Safari', private: 'setting', how: 'Leave Safari in Private Browsing (Safari → Tabs → Private): links from other apps then open as private tabs.' },
  { id: 'chrome', name: 'Chrome', private: 'setting', how: 'In Chrome: Settings → Privacy and Security → turn on "Ask to Open Links from Other Apps in Incognito". Chrome then offers Incognito for each link.' },
  { id: 'brave', name: 'Brave', private: 'link' },
  { id: 'edge', name: 'Edge', private: 'setting', how: 'Leave Edge in an InPrivate tab: links from other apps then open InPrivate.' },
  { id: 'tab', name: 'This browser', private: 'setting', how: 'Command Center\'s own browser can\'t be asked for a private tab: choose another browser for private links.' },
];
export const browserOf = (id) => BROWSERS.find((b) => b.id === id) ?? BROWSERS[0];

/** Old saved choices ('firefox' was private, 'tab' wasn't) as { how, private }. */
export function browserPrefs(p = {}) {
  const how = BROWSERS.some((b) => b.id === p.how) ? p.how : 'firefox';
  return { how, private: typeof p.private === 'boolean' ? p.private : !(p.how === 'tab') };
}

/**
 * The address to go to, to open `url` in a browser (BROWSERS): its app's own link scheme (asking for a private tab where
 * it can be asked, when `priv`), or the link itself.
 */
export function openAddress(url, how, priv = false) {
  const rest = url.replace(/^https?:\/\//i, ''); const secure = /^https:/i.test(url); const p = priv ? '&private=true' : '';
  if (how === 'firefox') return `firefox://open-url?url=${encodeURIComponent(url)}${p}`;
  if (how === 'focus') return `firefox-focus://open-url?url=${encodeURIComponent(url)}`;
  if (how === 'safari') return `x-safari-${secure ? 'https' : 'http'}://${rest}`;
  if (how === 'chrome') return `${secure ? 'googlechromes' : 'googlechrome'}://${rest}`;
  if (how === 'brave') return `brave://open-url?url=${encodeURIComponent(url)}${p}`;
  if (how === 'edge') return `microsoft-edge-${secure ? 'https' : 'http'}://${rest}`;
  return url;
}

/**
 * The stars whose names are in a title (whole words, any case), left out those taken off this link by hand
 * (`l.unstarred`): the ids to add.
 */
export function starsInTitle(title, stars, have = [], unstarred = []) {
  const t = ` ${String(title ?? '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ')} `;
  return stars.filter((s) => {
    if (have.includes(s.id) || unstarred.includes(s.id)) return false;
    const n = String(s.name).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    return n && t.includes(` ${n} `);
  }).map((s) => s.id);
}

/** Initials for a name (a star's or a folder's): "Watch later" WL, "Funny" FU, at most 2. */
export function initialsOf(name) {
  const words = String(name ?? '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '?';
  const s = words.length > 1 ? words[0][0] + words[1][0] : words[0].slice(0, 2);
  return s.toUpperCase();
}

/** The colors a star can be. */
export const STAR_COLORS = ['#f59e0b', '#ef4444', '#ec4899', '#8b5cf6', '#3b82f6', '#06b6d4', '#10b981', '#84cc16'];

/** A new folder or star, its id unique among `list`. */
export function newTag(name, list, extra = {}) {
  let id; do { id = `t${Math.random().toString(36).slice(2, 8)}`; } while (list.some((t) => t.id === id));
  return { id, name: String(name).trim().slice(0, 40), ...extra };
}

/** @typedef {{ links: Link[], folders: Folder[], stars: Star[], gone: Record<string, number>, at: number }} State */

/** A state, filled in where an older one had less. */
export function normalState(s) {
  const st = { links: [], folders: [], stars: [], gone: {}, at: 0, ...(s ?? {}) };
  st.links = (st.links ?? []).map((l) => ({ folders: [], stars: [], ...l, edited: l.edited ?? l.added ?? 0 }));
  st.folders = (st.folders ?? []).map((f) => ({ edited: 0, ...f })); st.stars = (st.stars ?? []).map((t) => ({ edited: 0, ...t }));
  return st;
}

/**
 * Two copies of the links (this phone's and another device's, from Saved Files) made one: each link, folder and star
 * as it was edited last (its `edited` time), those deleted (`gone`, with when) left out unless edited again after.
 */
export function mergeStates(a, b) {
  const A = normalState(a); const B = normalState(b);
  const gone = { ...A.gone }; for (const [k, t] of Object.entries(B.gone)) gone[k] = Math.max(gone[k] ?? 0, t);
  const merge = (x, y) => {
    const by = new Map();
    for (const it of [...x, ...y]) { const had = by.get(it.id); if (!had || (it.edited ?? 0) > (had.edited ?? 0)) by.set(it.id, it); }
    return [...by.values()].filter((it) => !(gone[it.id] >= (it.edited ?? 0)));
  };
  // (A folder or star deleted: taken off the links too.)
  const folders = merge(A.folders, B.folders); const stars = merge(A.stars, B.stars);
  const fid = new Set(folders.map((f) => f.id)); const sid = new Set(stars.map((s) => s.id));
  const links = merge(A.links, B.links).map((l) => ({ ...l, folders: (l.folders ?? []).filter((x) => fid.has(x)), stars: (l.stars ?? []).filter((x) => sid.has(x)) }));
  // (Kept in the order they were added, newest first, numbered as they were.)
  links.sort((p, q) => q.added - p.added);
  return { links, folders, stars, gone, at: Math.max(A.at, B.at) };
}

/** Whether two states hold the same (to tell whether a merge changed anything). */
export const sameState = (a, b) => JSON.stringify({ ...normalState(a), at: 0 }) === JSON.stringify({ ...normalState(b), at: 0 });
