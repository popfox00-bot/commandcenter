// 🔗 Links (in the Vault): what a saved link is and how the list is ordered. No network here (links-meta.js asks the
// sites about their links; links.js is the screen).

/** @typedef {{ id: string, n: number, url: string, title: string, site: string, kind: string, duration: number|null,
 *   cover: string, opens: number, lastOpened: number, fav: boolean, notes: string, added: number, titled: boolean }} Link */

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
  return { id: `l${now.toString(36)}${Math.random().toString(36).slice(2, 6)}`, n, url, title: `Link #${n}`, site: siteOf(url), kind, duration: null, cover: '', opens: 0, lastOpened: 0, fav: false, notes: '', added: now, titled: false };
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
export function ordered(list, { sort = 'views', favsFirst = true, q = '', onlyFavs = false } = {}) {
  const needle = q.trim().toLowerCase();
  let out = list.filter((l) => (!onlyFavs || l.fav) && (!needle || [l.title, l.site, l.url, l.notes].some((t) => String(t ?? '').toLowerCase().includes(needle))));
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
 * How a link is opened, by the choice in its settings: 'firefox' (a private tab in Firefox), 'focus' (Firefox Focus,
 * always private), 'tab' (a new tab of this browser). The address to go to.
 */
export function openAddress(url, how) {
  if (how === 'firefox') return `firefox://open-url?url=${encodeURIComponent(url)}&private=true`;
  if (how === 'focus') return `firefox-focus://open-url?url=${encodeURIComponent(url)}`;
  return url;
}
