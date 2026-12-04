// Travel (was World): the whole world on a map you scroll round and zoom (far out, a globe; in on a country, its states
// or provinces). Pin places of your own, each with notes and photos, dated the day you added it unless you give it a
// date; tap a big city or a country for its picture and a short bio (from Wikipedia, kept here after the first look).
// (Trivia is its own app now, in Games: trivia.js.)
import { css, el, fill, store } from '../../lib/dom.js';
import { idb } from '../../lib/idb.js';
import { COUNTRIES, TOP50, CITIES } from './world-data.js';
import { KEY, newPin, pinDate, loadWorld, wiki, norm } from './world-core.js';
import { worldMap } from './world-map.js';
import { syncPhotos, canSync } from './world-photos.js';
import { scheduleLayoutSync } from '../../lib/layout-sync.js';
import { connectedSecure, knownHeader } from '../../lib/saved-files.js';
import { unlocked } from '../../lib/vault.js';
import { takeIntent } from '../../lib/intents.js';

css(new URL('./world.css', import.meta.url));

const byId = new Map(COUNTRIES.map((c) => [c.id, c])); const byIso = new Map(COUNTRIES.map((c) => [c.iso2, c]));
const countryOf = (f) => (f ? byId.get(f.id) ?? COUNTRIES.find((c) => norm(c.name) === norm(f.properties?.name)) ?? null : null);
const CITY_LIST = Object.entries(CITIES).flatMap(([iso2, list]) => list.map(([name, lon, lat, pop]) => ({ name, lon, lat, pop, iso2 })));
const day = (ms) => new Date(ms).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
const isoDay = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

export function mount(host) {
  const data = loadWorld(store.json(KEY, null));
  // (Kept here, and with your layout on your other devices; a pin changed is stamped, so the newer copy wins there.)
  const save = (pin) => { if (pin) pin.edited = Date.now(); store.set(KEY, JSON.stringify(data)); scheduleLayoutSync(); photosSoon(); };
  // ---- photos on all your devices: through Saved Files, encrypted ----
  let photoState = { why: '', busy: false, last: null }; let photoTimer = 0;
  const syncEnv = () => ({ api: connectedSecure(), header: knownHeader(), unlocked: !!unlocked() });
  async function syncNow(want = null) {
    const env = syncEnv(); const can = canSync(env); photoState.why = can.ok ? '' : can.why;
    if (!can.ok || photoState.busy || navigator.onLine === false) { drawPhotoState(); return null; }
    photoState.busy = true; drawPhotoState();
    try { const r = await syncPhotos(env.api, data, { want }); photoState.last = { ...r, at: Date.now() }; store.set(KEY, JSON.stringify(data)); if (r.down) render(); return r; }
    catch { photoState.last = { failed: 1, at: Date.now() }; return null; }
    finally { photoState.busy = false; drawPhotoState(); }
  }
  function photosSoon() { clearTimeout(photoTimer); photoTimer = setTimeout(() => syncNow(new Set()), 2500); }
  const photoLine = el('p', { class: 'small muted world-sync', 'aria-live': 'polite' });
  function drawPhotoState() {
    const n = data.pins.reduce((k, p) => k + p.photos.length, 0); const l = photoState.last;
    photoLine.textContent = !n ? '' : photoState.busy ? '☁️ Syncing photos…' : photoState.why === 'none' ? '📱 Photos on this device only (Saved Files isn\'t set up).' : photoState.why === 'plain' ? '📱 Photos on this device only: turn on Saved Files encryption (Files → Saved Files) to keep them on all your devices, encrypted.' : photoState.why === 'locked' ? '🔒 Unlock Saved Files (Files → Saved Files) to sync photos with your other devices.' : l?.failed ? '⚠️ Some photos didn\'t sync (offline?): tried again later.' : l ? `☁️ Photos on all your devices (encrypted in Saved Files) · ${new Date(l.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : '';
  }
  let adding = false; let mapStage = null; let place = null; let pinId = null; let map = null;
  const urls = new Map(); const msg = el('p', { class: 'small', role: 'status' });
  const root = el('div', { class: 'world' }); host.append(root);
  // (The map stays put while the cards around it change: a tap, then another, lands on the same map.)
  const headSlot = el('div', { class: 'world-slot' }); const stageSlot = el('div', { class: 'world-slot' }); const cardsSlot = el('div', { class: 'world-slot' }); root.append(headSlot, stageSlot, cardsSlot, msg);

  // ---- photos: kept on this device (IndexedDB), shown from there ----
  const photoUrl = async (id) => { if (urls.has(id)) return urls.get(id); let b = await idb.get(`world.photo.${id}`); if (!b) { await syncNow(new Set([id])); b = await idb.get(`world.photo.${id}`); } if (!b) return null; const u = URL.createObjectURL(b); urls.set(id, u); return u; };
  async function addPhotos(pin, files) {
    let n = 0;
    for (const f of files) {
      if (!f.type.startsWith('image/')) continue;
      let blob = f;
      try { const bmp = await createImageBitmap(f); const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height)); const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); bmp.close?.(); blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.85)) ?? f; } catch { /* kept as it is */ }
      const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`; await idb.set(`world.photo.${id}`, blob); pin.photos.push({ id, at: Date.now() }); n++;
    }
    save(pin); msg.textContent = n ? `Added ${n} photo${n > 1 ? 's' : ''} to ${pin.name}.` : 'No photos added (pick pictures).'; render();
  }

  // ---- a place's picture and bio: Wikipedia once, then kept here ----
  async function bio(title, hint) {
    const k = `world.wiki.${title}`; const kept = await idb.get(k); if (kept) return kept;
    const get = async (u) => { const r = await fetch(u, { credentials: 'omit', referrerPolicy: 'no-referrer' }); if (!r.ok) throw new Error(`${r.status}`); return r.json(); };
    let s = null; try { s = await get(wiki.summary(title)); } catch { /* try a search */ }
    if (!s || s.type === 'disambiguation' || !s.extract) { const q = await get(wiki.search(`${title} ${hint ?? ''}`.trim())); const t = q?.query?.search?.[0]?.title; if (t) s = await get(wiki.summary(t)); }
    if (!s?.extract) throw new Error('none');
    const out = { title: s.title, extract: s.extract, url: s.content_urls?.desktop?.page ?? null, image: null };
    const src = s.thumbnail?.source ?? s.originalimage?.source;
    if (src) { try { const b = await (await fetch(src, { credentials: 'omit' })).blob(); const bmp = await createImageBitmap(b); const r = Math.min(1, 640 / bmp.width); const c = document.createElement('canvas'); c.width = Math.round(bmp.width * r); c.height = Math.round(bmp.height * r); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); bmp.close?.(); out.image = c.toDataURL('image/jpeg', 0.8); } catch { /* no picture */ } }
    await idb.set(k, out); return out;
  }
  function openPlace(p) { place = { ...p, info: null, failed: false }; pinId = null; render(); const me = place; bio(p.title, p.hint).then((i) => { if (place === me) { me.info = i; render(); } }).catch(() => { if (place === me) { me.failed = true; render(); } }); }

  // ---- the Map tab ----
  function mapPane() {
    // (One map, kept while you're on this tab: re-drawn, not re-made, when the cards below change.)
    if (map) { map.draw(); return mapStage; }
    const canvas = el('canvas', { class: 'world-map', role: 'img', 'aria-label': 'World map: drag to move, pinch or scroll to zoom' });
    map = worldMap(canvas, {
      isoOf: (f) => countryOf(f)?.iso2,
      pins: () => data.pins.map((p) => ({ ...p, label: p.name, color: p.id === pinId ? '#0b74de' : '#e5484d' })),
      cities: () => CITY_LIST,
      fill: (f, k) => { const c = countryOf(f); return c && place?.iso2 === c.iso2 && !place.city && !place.region ? k.mix(k.colors.primary, 0.25) : null; },
      onTap: (h) => {
        if (adding) { const c = countryOf(h.country); const p = newPin({ name: h.city?.name ?? c?.name ?? '', lon: h.lon, lat: h.lat }); data.pins.push(p); adding = false; pinId = p.id; place = null; save(); msg.textContent = `Pinned ${p.name}. Add notes or photos below.`; render(); return; }
        if (h.pin) { pinId = h.pin.id; place = null; render(); return; }
        if (h.city) { const c = byIso.get(h.city.iso2); openPlace({ title: h.city.name, hint: c?.name, city: h.city, iso2: h.city.iso2 }); return; }
        const c = countryOf(h.country);
        // (Zoomed in: the state or province tapped (a US state, or another country's region), with its country.)
        const reg = h.region ?? (c?.iso2 === 'US' && h.state ? h.state : null);
        if (c && reg && map.view[2] >= 3.5) { const rn = reg.properties?.name ?? ''; openPlace({ title: rn, hint: c.name, iso2: c.iso2, at: [h.lon, h.lat], region: { name: rn, type: reg.properties?.type || (c.iso2 === 'US' ? 'State' : 'Region') } }); return; }
        if (c) openPlace({ title: c.name, hint: 'country', iso2: c.iso2 });
      },
    });
    const addBtn = el('button', { type: 'button', class: 'btn small-btn', 'aria-pressed': 'false', text: '📍 Add pin', onclick: () => { adding = !adding; render(); } });
    mapStage = el('div', { class: 'card world-stage' }, canvas,
      el('div', { class: 'world-tools' },
        addBtn,
        el('button', { type: 'button', class: 'btn small-btn ghost', text: '⤢', 'aria-label': 'Reset zoom', title: 'Whole map', onclick: () => map.reset() }),
        el('span', { class: 'grow' }),
        el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Zoom out', text: '−', onclick: () => map.zoomBy(1 / 1.8) }),
        el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Zoom in', text: '+', onclick: () => map.zoomBy(1.8) })));
    mapStage.addBtn = addBtn; return mapStage;
  }
  function pinCard(p) {
    const photos = el('div', { class: 'world-photos' });
    Promise.all(p.photos.map(async (ph) => ({ ph, u: await photoUrl(ph.id) }))).then((list) => fill(photos, list.filter((x) => x.u).map(({ ph, u }) => el('figure', { class: 'world-photo' }, el('img', { src: u, alt: `Photo at ${p.name}` }), el('figcaption', { class: 'small muted' }, day(ph.at), el('button', { type: 'button', class: 'linkish', 'aria-label': 'Remove photo', text: '✕', onclick: async () => { if (!confirm('Remove this photo?')) return; p.photos = p.photos.filter((x) => x !== ph); (data.removedPhotos ??= []).push(ph.id); await idb.del(`world.photo.${ph.id}`); save(p); render(); } }))))));
    const file = el('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true, 'aria-label': 'Photos to add', onchange: () => { addPhotos(p, [...file.files]); } });
    return el('section', { class: 'card world-pin', 'aria-label': 'Pinned place' },
      el('div', { class: 'card-head' }, el('h2', { text: p.name }), el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Close', text: '✕', onclick: () => { pinId = null; render(); } })),
      el('p', { class: 'small muted', text: `${day(pinDate(p))}${p.date ? '' : ' (the day it was added)'} · ${p.lat.toFixed(3)}, ${p.lon.toFixed(3)}` }),
      el('label', { class: 'field' }, el('span', { text: 'Name' }), el('input', { type: 'text', value: p.name, 'aria-label': 'Pin name', onchange: (e) => { p.name = e.target.value.trim() || p.name; save(p); render(); } })),
      el('label', { class: 'field' }, el('span', { text: 'Date (leave empty for the day it was added)' }), el('input', { type: 'date', value: p.date ?? '', placeholder: isoDay(p.addedAt), 'aria-label': 'Custom date', onchange: (e) => { p.date = e.target.value || null; save(p); render(); } })),
      el('label', { class: 'field' }, el('span', { text: 'Notes' }), el('textarea', { rows: 3, 'aria-label': 'Notes', placeholder: 'What happened here…', onchange: (e) => { p.notes = e.target.value; save(p); msg.textContent = 'Notes saved.'; } }, p.notes)),
      photos,
      el('div', { class: 'row wrap' },
        el('button', { type: 'button', class: 'btn small-btn primary', text: '📷 Add photos', onclick: () => file.click() }), file,
        el('button', { type: 'button', class: 'btn small-btn ghost', text: 'Show on map', onclick: () => map.flyTo(p.lon, p.lat, Math.max(4, map.view[2])) }),
        el('button', { type: 'button', class: 'btn small-btn ghost', text: 'Remove pin', onclick: async () => { if (!confirm(`Remove ${p.name} and its photos?`)) return; for (const ph of p.photos) { (data.removedPhotos ??= []).push(ph.id); await idb.del(`world.photo.${ph.id}`); } (data.removed ??= []).push(p.id); data.pins = data.pins.filter((x) => x !== p); pinId = null; save(); render(); } })));
  }
  function placeCard(pl) {
    const c = byIso.get(pl.iso2); const rank = TOP50.indexOf(pl.iso2); const cities = !pl.city && !pl.region && CITIES[pl.iso2];
    return el('section', { class: 'card world-place', 'aria-label': 'Place' },
      el('div', { class: 'card-head' }, el('div', {}, el('h2', { text: pl.city ? pl.city.name : pl.region ? pl.region.name : c?.name ?? pl.title }),
        el('p', { class: 'small muted', text: pl.region ? `${pl.region.type} · ${c?.name ?? ''}` : pl.city ? `${c?.name ?? ''} · about ${(pl.city.pop / 1e6).toFixed(1)} million people` : [c?.continent, c?.capital ? `capital ${c.capital}` : '', rank >= 0 ? `#${rank + 1} by population` : ''].filter(Boolean).join(' · ') })),
        el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Close', text: '✕', onclick: () => { place = null; render(); } })),
      pl.info?.image ? el('img', { class: 'world-img', src: pl.info.image, alt: pl.info.title }) : null,
      pl.info ? el('p', { class: 'world-bio', text: pl.info.extract }) : el('p', { class: 'small muted', text: pl.failed ? 'Couldn\'t load its bio (offline?). Try again later.' : 'Loading its picture and bio…' }),
      cities ? el('div', { class: 'world-cities' }, el('span', { class: 'small muted', text: 'Biggest cities' }), el('div', { class: 'chips' }, cities.map(([name, lon, lat, pop]) => el('button', { type: 'button', class: 'chip', text: name, onclick: () => { map.flyTo(lon, lat, Math.max(5, map.view[2])); openPlace({ title: name, hint: c?.name, city: { name, lon, lat, pop, iso2: pl.iso2 }, iso2: pl.iso2 }); } })))) : null,
      el('div', { class: 'row wrap' },
        pl.info?.url ? el('a', { class: 'btn small-btn ghost', href: pl.info.url, target: '_blank', rel: 'noopener noreferrer', text: 'Wikipedia' }) : null,
        el('button', { type: 'button', class: 'btn small-btn ghost', text: '📍 Pin here', onclick: () => { const at = pl.at ? pl.at : pl.city ? [pl.city.lon, pl.city.lat] : c?.latlng ? [c.latlng[1], c.latlng[0]] : null; if (!at) return; const p = newPin({ name: pl.city?.name ?? pl.region?.name ?? c.name, lon: at[0], lat: at[1] }); data.pins.push(p); pinId = p.id; place = null; save(); render(); } })));
  }
  function pinsList() {
    const list = [...data.pins].sort((a, b) => pinDate(b) - pinDate(a));
    drawPhotoState();
    return el('section', { class: 'card' }, el('h2', { text: 'Your places' }), photoLine,
      list.length ? el('ul', { class: 'law-list' }, list.map((p) => el('li', {}, el('button', { type: 'button', class: 'law-row', 'aria-label': p.name, onclick: () => { pinId = p.id; place = null; render(); map?.flyTo(p.lon, p.lat, Math.max(4, map.view[2])); } },
        el('span', { text: '📍' }), el('span', { class: 'law-row-name', text: p.name }), el('span', { class: 'small muted', text: `${day(pinDate(p))}${p.photos.length ? ` · ${p.photos.length} 📷` : ''}` })))))
        : el('p', { class: 'small muted', text: 'Tap 📍 Add pin, then the map, to keep a place with notes and photos.' }));
  }


  function render() {
    const pin = data.pins.find((p) => p.id === pinId);
    if (!headSlot.firstChild) fill(headSlot,
      el('section', { class: 'card world-head' },
        el('div', { class: 'card-head' }, el('div', {}, el('h2', { text: 'Travel' }), el('p', { class: 'small muted', text: 'Drag to move, pinch to zoom (far out, a globe). Tap a country or city for its bio; 📍 pin your places with notes and photos.' })),
          el('a', { class: 'btn small-btn ghost', href: '#/worldtrivia', text: '🏆 World Trivia' }))));
    const st = mapPane(); if (stageSlot.firstChild !== st) fill(stageSlot, st);
    const btn = st.addBtn; btn.classList.toggle('primary', adding); btn.setAttribute('aria-pressed', String(adding)); btn.textContent = adding ? 'Tap the map to pin…' : '📍 Add pin';
    fill(cardsSlot, pin ? pinCard(pin) : null, place ? placeCard(place) : null, pinsList());
  }
  // (Pins from your other devices, when your layout comes in: shown, and their photos fetched as they're needed.)
  const onLayout = () => { const fresh = loadWorld(store.json(KEY, null)); data.pins = fresh.pins; data.removed = fresh.removed; data.removedPhotos = fresh.removedPhotos; if (pinId && !data.pins.some((x) => x.id === pinId)) pinId = null; render(); map?.draw(); };
  window.addEventListener('cc-layout', onLayout);
  // (From the assistant: a place shown on the map.)
  const intent = takeIntent('world');
  render();
  if (intent?.map) requestAnimationFrame(() => map?.flyTo(intent.map[0], intent.map[1], 4));
  setTimeout(() => syncNow(new Set()), 1200);
  return () => { window.removeEventListener('cc-layout', onLayout); clearTimeout(photoTimer); map?.destroy(); for (const u of urls.values()) URL.revokeObjectURL(u); };
}
