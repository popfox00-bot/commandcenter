// 📚 Wiki → 🌐 Read: Wikipedia read live (when there's internet), through its public REST API (CORS-open, no key), its
// article HTML treated as untrusted: parsed, and rebuilt from an allowlist (text, headings, lists, tables, figures and
// images from Wikimedia's own servers), with no scripts, styles, frames, forms or event handlers; Wikipedia links turned
// into links within the app, others opened outside it. Articles can be kept on the phone to read offline (text only).

const API = 'https://en.wikipedia.org/w/rest.php/v1';
const TAGS = new Set(['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'dl', 'dt', 'dd', 'a', 'b', 'i', 'em', 'strong', 'small', 'sub', 'sup', 'span', 'div', 'section', 'blockquote', 'table', 'caption', 'thead', 'tbody', 'tfoot', 'tr', 'td', 'th', 'figure', 'figcaption', 'img', 'br', 'hr', 'code', 'pre', 'abbr', 'cite', 's', 'u', 'mark', 'q', 'time', 'bdi']);
const DROP = new Set(['script', 'style', 'link', 'meta', 'iframe', 'object', 'embed', 'form', 'input', 'button', 'select', 'textarea', 'noscript', 'template', 'svg', 'math', 'video', 'audio', 'source', 'base', 'frame', 'frameset', 'canvas']);
/** Wikipedia's page furniture (edit links, navigation boxes, maintenance banners), left out. */
const NOISE = '.mw-editsection, .navbox, .vertical-navbox, .sidebar, .metadata, .ambox, .mbox-small, .noprint, .mw-empty-elt, .hatnote.navigation-not-searchable, style, link';
/** Image hosts allowed (the app's CSP allows these too). */
const IMG_HOSTS = new Set(['upload.wikimedia.org', 'wikimedia.org']);

/** A title as Wikipedia's page key: spaces as underscores. */
export const keyOf = (title) => String(title ?? '').trim().replace(/ /g, '_');
const enc = (k) => encodeURIComponent(keyOf(k)).replace(/%2F/g, '/');

/** Title suggestions as you type: [{ key, title, description, thumb }]. */
export async function suggest(q, { signal } = {}) {
  if (!q.trim()) return [];
  const r = await fetch(`${API}/search/title?q=${encodeURIComponent(q)}&limit=8`, { signal });
  if (!r.ok) throw new Error(`Wikipedia answered ${r.status}`);
  return ((await r.json()).pages ?? []).map((p) => ({ key: p.key, title: p.title, description: p.description ?? '', thumb: safeSrc(p.thumbnail?.url) }));
}
/** Full-text search: [{ key, title, description, excerpt (safe HTML: only <mark>) }]. */
export async function search(q, { signal } = {}) {
  const r = await fetch(`${API}/search/page?q=${encodeURIComponent(q)}&limit=20`, { signal });
  if (!r.ok) throw new Error(`Wikipedia answered ${r.status}`);
  return ((await r.json()).pages ?? []).map((p) => ({ key: p.key, title: p.title, description: p.description ?? '', excerpt: excerptOf(p.excerpt ?? '') }));
}
/** An excerpt's text with its matches marked: everything but the matches made plain text. */
export function excerptOf(html) {
  const plain = (s) => s.replace(/<[^>]*>/g, '').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return String(html).split(/<span class="searchmatch">(.*?)<\/span>/).map((part, i) => (i % 2 ? `<mark>${esc(plain(part))}</mark>` : esc(plain(part)))).join('');
}

/** An article: { key, title, html (cleaned), at }. */
export async function article(key, { signal } = {}) {
  const r = await fetch(`${API}/page/${enc(key)}/html`, { signal, redirect: 'follow' });
  if (r.status === 404) throw new Error('There\'s no Wikipedia article with that name.');
  if (!r.ok) throw new Error(`Wikipedia answered ${r.status}`);
  const raw = await r.text();
  const tpl = inert(raw);
  const t = /<title[^>]*>([^<]*)<\/title>/i.exec(raw);
  const title = (t ? new DOMParser().parseFromString(`<p>${t[1]}`, 'text/html').body.textContent.trim() : '') || String(key).replace(/_/g, ' ');
  // (A redirect lands on the article's own name: kept as its key.)
  const m = /\/page\/([^/?]+)\/html/.exec(r.url);
  return { key: m ? decodeURIComponent(m[1]) : keyOf(key), title, html: clean(tpl.content), at: Date.now() };
}

/**
 * A page's HTML parsed into an inert <template> (nothing in it loads or runs, not even an image's onerror, while it's
 * cleaned), its body only; on…= attributes taken out of the text first, so the browser doesn't even weigh them
 * against the app's CSP.
 */
export function inert(raw) {
  const tpl = document.createElement('template');
  tpl.innerHTML = String(raw).replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '').replace(/^[\s\S]*?<body[^>]*>/i, '').replace(/<\/body>[\s\S]*$/i, '');
  return tpl;
}

/** An image address if it's on Wikimedia's servers (https), else ''. */
export function safeSrc(src) {
  if (!src) return '';
  try { const u = new URL(src, 'https://en.wikipedia.org/'); return u.protocol === 'https:' && IMG_HOSTS.has(u.hostname) ? u.href : ''; } catch { return ''; }
}

/**
 * The article's body rebuilt from the allowlist, as an HTML string: only allowed tags; only href (rewritten: Wikipedia
 * pages to `#wiki:<key>`, the web to https links), src (Wikimedia), alt, title, colspan and rowspan; nothing else.
 * `opts` changes how links and images are treated (a library on the phone): `link(href)` → { href, external } or null
 * (the link dropped, its text kept); `img(src)` → { src } or { zim: path } (filled in afterwards) or null.
 */
export function clean(body, { link = null, img = null } = {}) {
  for (const n of body.querySelectorAll(NOISE)) n.remove();
  const out = document.createElement('div');
  const walk = (src, dst) => {
    for (const n of src.childNodes) {
      if (n.nodeType === 3) { dst.append(n.textContent); continue; }
      if (n.nodeType !== 1) continue;
      const tag = n.tagName.toLowerCase();
      if (DROP.has(tag)) continue;
      if (!TAGS.has(tag)) { walk(n, dst); continue; } // (unknown wrappers: their contents kept)
      if (tag === 'img') {
        const raw = n.getAttribute('src') ?? '';
        const got = img ? img(raw) : { src: safeSrc(raw) }; if (!got || (!got.src && !got.zim)) continue;
        const im = document.createElement('img'); if (got.src) im.setAttribute('src', got.src); if (got.zim) im.setAttribute('data-zim', got.zim);
        im.setAttribute('alt', n.getAttribute('alt') ?? ''); im.setAttribute('loading', 'lazy');
        const w = Number(n.getAttribute('width')); if (w > 0 && w < 4000) im.setAttribute('width', String(w));
        dst.append(im); continue;
      }
      const e = document.createElement(tag);
      for (const a of ['title', 'colspan', 'rowspan', 'alt']) { const v = n.getAttribute(a); if (v && /^[\w\s.,:;'"()%-]{0,200}$/u.test(v)) e.setAttribute(a, v); }
      if (tag === 'a') {
        const href = n.getAttribute('href') ?? '';
        if (link) {
          const to = link(href);
          if (to?.href) { e.setAttribute('href', to.href); if (to.external) { e.setAttribute('target', '_blank'); e.setAttribute('rel', 'noopener noreferrer'); } }
          walk(n, e); dst.append(e); continue;
        }
        const wiki = /^\.\/([^#?]+)/.exec(href) || /^\/wiki\/([^#?]+)/.exec(href);
        if (wiki && !/^(File|Special|Help|Category|Template|Wikipedia|Portal|Talk|User):/i.test(decodeURIComponent(wiki[1]))) e.setAttribute('href', `#wiki:${decodeURIComponent(wiki[1])}`);
        else if (/^https?:\/\//i.test(href) || href.startsWith('//')) { e.setAttribute('href', href.startsWith('//') ? `https:${href}` : href); e.setAttribute('target', '_blank'); e.setAttribute('rel', 'noopener noreferrer'); }
      }
      walk(n, e); dst.append(e);
    }
  };
  walk(body, out);
  return out.innerHTML;
}
