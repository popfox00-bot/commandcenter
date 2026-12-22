// 🔗 Links: a saved link's title, length and cover, asked of the site it's on, from the phone (no service in
// between). Each site's own public address for this (oEmbed: YouTube, Vimeo, Dailymotion, TikTok); for a video file,
// its own first seconds (its length and a frame); for a picture, itself; for any other page, the page itself when
// the site lets other pages read it (its title, og:image and video length tags). Whatever can't be had stays as it
// was: "Link #n" on its site.

import { kindOf, isoDuration } from './links-core.js';

const COVER_W = 192; // (covers are kept small, as JPEG data: shown offline, and light to keep)

/** fetch, given up on after `ms`. */
async function get(url, fetchImpl, ms = 8000, opts = {}) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  try { return await fetchImpl(url, { signal: ctl.signal, credentials: 'omit', referrerPolicy: 'no-referrer', ...opts }); } finally { clearTimeout(t); }
}
async function json(url, fetchImpl) { const r = await get(url, fetchImpl); if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); }

/**
 * A picture made a small cover (COVER_W wide, JPEG data), when the site lets it be read; else its address as it is (an
 * image shown from the site), or '' when there's none.
 */
export async function smallCover(src, fetchImpl = globalThis.fetch) {
  if (!src) return '';
  try {
    const r = await get(src, fetchImpl, 8000, { mode: 'cors' }); if (!r.ok) throw new Error('no');
    const bmp = await createImageBitmap(await r.blob());
    const k = Math.min(1, COVER_W / bmp.width); const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); bmp.close?.();
    return c.toDataURL('image/jpeg', 0.78);
  } catch { return src; }
}

/** A video file's length and a frame from it (a second in), by loading just its start. { duration, cover }. */
function videoFile(url) {
  return new Promise((resolve) => {
    const v = document.createElement('video'); v.muted = true; v.preload = 'metadata'; v.crossOrigin = 'anonymous'; v.playsInline = true;
    let done = false; const out = { duration: null, cover: '' };
    const finish = () => { if (done) return; done = true; v.removeAttribute('src'); v.load(); resolve(out); };
    setTimeout(finish, 10000);
    v.addEventListener('loadedmetadata', () => { if (Number.isFinite(v.duration)) out.duration = v.duration; try { v.currentTime = Math.min(1, (v.duration || 2) / 3); } catch { finish(); } });
    v.addEventListener('seeked', () => {
      try { const k = Math.min(1, COVER_W / v.videoWidth); const c = document.createElement('canvas'); c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k); c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); out.cover = c.toDataURL('image/jpeg', 0.78); } catch { /* a site that won't let its frames be read */ }
      finish();
    });
    v.addEventListener('error', finish);
    v.src = url;
  });
}

/** A page's own tags: its title, picture and length (og:, twitter:, itemprop, video:duration). */
export function pageTags(html, base) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const meta = (...names) => { for (const n of names) { const m = doc.querySelector(`meta[property="${n}"],meta[name="${n}"],meta[itemprop="${n}"]`); const c = m?.getAttribute('content')?.trim(); if (c) return c; } return ''; };
  const title = meta('og:title', 'twitter:title') || doc.querySelector('title')?.textContent?.trim() || '';
  let image = meta('og:image', 'og:image:url', 'twitter:image', 'thumbnailUrl');
  if (image) { try { image = new URL(image, base).href; } catch { image = ''; } }
  const len = meta('video:duration', 'og:video:duration', 'duration');
  const duration = /^\d+(\.\d+)?$/.test(len) ? Number(len) : isoDuration(len);
  return { title: title.replace(/\s+/g, ' ').slice(0, 200), image, duration };
}

/**
 * What can be found out about a link (see the top): { title?, duration?, cover? }, each only when found.
 * `fetchImpl` for tests.
 */
export async function linkDetails(url, { fetchImpl = globalThis.fetch } = {}) {
  const { kind, id } = kindOf(url); const out = {};
  const q = encodeURIComponent(url);
  try {
    if (kind === 'youtube') {
      out.cover = await smallCover(`https://i.ytimg.com/vi/${id}/mqdefault.jpg`, fetchImpl);
      const o = await json(`https://www.youtube.com/oembed?url=${q}&format=json`, fetchImpl).catch(() => null);
      if (o?.title) out.title = o.title;
    } else if (kind === 'vimeo') {
      const o = await json(`https://vimeo.com/api/oembed.json?url=${q}`, fetchImpl);
      if (o.title) out.title = o.title; if (o.duration) out.duration = o.duration;
      if (o.thumbnail_url) out.cover = await smallCover(o.thumbnail_url, fetchImpl);
    } else if (kind === 'dailymotion') {
      const o = await json(`https://api.dailymotion.com/video/${id}?fields=title,duration,thumbnail_360_url`, fetchImpl);
      if (o.title) out.title = o.title; if (o.duration) out.duration = o.duration;
      if (o.thumbnail_360_url) out.cover = await smallCover(o.thumbnail_360_url, fetchImpl);
    } else if (kind === 'tiktok') {
      const o = await json(`https://www.tiktok.com/oembed?url=${q}`, fetchImpl);
      if (o.title) out.title = o.title; if (o.thumbnail_url) out.cover = await smallCover(o.thumbnail_url, fetchImpl);
    } else if (kind === 'video') {
      Object.assign(out, Object.fromEntries(Object.entries(await videoFile(url)).filter(([, v]) => v)));
    } else if (kind === 'image') {
      out.cover = await smallCover(url, fetchImpl);
    } else {
      // (Most sites don't let another page read theirs: then nothing more is known, and that's fine.)
      const r = await get(url, fetchImpl, 8000, { mode: 'cors' });
      if (r.ok && /html/i.test(r.headers.get('content-type') ?? '')) {
        const t = pageTags((await r.text()).slice(0, 400000), url);
        if (t.title) out.title = t.title; if (t.duration) out.duration = t.duration;
        if (t.image) out.cover = await smallCover(t.image, fetchImpl);
      }
    }
  } catch { /* the site said no, or it's offline: what was found stays */ }
  if (!out.cover) delete out.cover;
  return out;
}
