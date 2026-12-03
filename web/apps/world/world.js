// World: the whole world on a map you scroll round and zoom (far out, a globe; in on the US, its states and counties).
// Map: pin places of your own, each with notes and photos, dated the day you added it unless you give it a date; tap a
// big city or one of the 50 most populous countries for its picture and a short bio (from Wikipedia, kept here after
// the first look). Trivia: name every country of the world, every US state capital, or each continent's capitals in
// 15 minutes; each one you get fills in on the map (a small green burst), and your best scores and times are kept.
import { css, el, fill, store } from '../../lib/dom.js';
import { idb } from '../../lib/idb.js';
import { COUNTRIES, TOP50, CITIES } from './world-data.js';
import { KEY, SCORES_KEY, GAMES, game, play, tapPlay, flagOf, clock, record, newPin, pinDate, loadWorld, wiki, norm } from './world-core.js';
import { worldMap, load, STATE_CODES, VIEWS } from './world-map.js';
import { syncPhotos, canSync } from './world-photos.js';
import { scheduleLayoutSync } from '../../lib/layout-sync.js';
import { connectedSecure, knownHeader } from '../../lib/saved-files.js';
import { unlocked } from '../../lib/vault.js';
import { takeIntent } from '../../lib/intents.js';

css(new URL('./world.css', import.meta.url));

const byId = new Map(COUNTRIES.map((c) => [c.id, c])); const byIso = new Map(COUNTRIES.map((c) => [c.iso2, c]));
const countryOf = (f) => (f ? byId.get(f.id) ?? COUNTRIES.find((c) => norm(c.name) === norm(f.properties?.name)) ?? null : null);
const CITY_LIST = Object.entries(CITIES).flatMap(([iso2, list]) => list.map(([name, lon, lat, pop]) => ({ name, lon, lat, pop, iso2 })));
const GREEN = '#2fb344'; const MISSED = '#e5484d';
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
  let scores = store.json(SCORES_KEY, {}) ?? {};
  let tab = 'map'; let adding = false; let mapStage = null; let mapView; let place = null; let pinId = null; let map = null; let tmap = null;
  let gameId = 'countries'; let run = null; let result = null; let timer = 0;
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
      view: mapView, isoOf: (f) => countryOf(f)?.iso2,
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

  // ---- the Trivia tab ----
  let small = new Set(); // (countries too small to see: a dot for each)
  load('geo/countries.json', 'countries').then(async (w) => { const { geoArea } = await import('../../vendor/d3/d3-geo.min.mjs'); small = new Set(w.features.filter((f) => geoArea(f) < 0.0004).map((f) => countryOf(f)?.iso2).filter(Boolean)); const have = new Set(w.features.map((f) => countryOf(f)?.iso2)); for (const c of COUNTRIES) if (!have.has(c.iso2)) small.add(c.iso2); }).catch(() => {});
  function triviaPane() {
    const g = game(gameId); const best = (id) => scores[id]?.[0];
    const picker = el('div', { class: 'world-games', role: 'list' }, GAMES.map((id) => { const x = game(id); const b = best(id); return el('button', { type: 'button', role: 'listitem', class: `world-game${id === gameId ? ' active' : ''}`, disabled: !!run, onclick: () => { gameId = id; result = null; render(); } }, el('strong', { text: x.name }), el('span', { class: 'small muted', text: b ? `Best ${b.score}/${b.total} · ${clock(b.ms)}` : `${x.items.length} to find` })); }));
    const canvas = el('canvas', { class: 'world-map', role: 'img', 'aria-label': `${g.name} map` });
    const found = run?.found ?? new Set(); const over = !run && result?.gameId === gameId; const reveal = over ? result.found : null;
    tmap?.destroy(); tmap = worldMap(canvas, {
      region: g.region === 'us' ? 'us' : 'world', flat: true, view: g.region === 'us' ? undefined : (VIEWS[g.region] ?? VIEWS.world),
      fill: (f, k) => {
        if (g.region === 'us') { const code = STATE_CODES[f.id]; if (found.has(code) || reveal?.has(code)) return k.mix(GREEN, 0.4); return null; }
        const c = countryOf(f); if (!c) return null;
        if (g.kind === 'countries' || g.kind === 'flags' || g.kind === 'find') { if (found.has(c.iso2) || reveal?.has(c.iso2)) return GREEN; if (run?.missed?.has(c.iso2) || (over && result.missed?.has(c.iso2))) return k.mix(MISSED, 0.6); if (over && g.kind !== 'find') return k.mix(MISSED, 0.45); return null; }
        if (g.kind === 'landmarks') return null;
        return g.region === c.continent ? (found.has(c.iso2) || reveal?.has(c.iso2) ? k.mix(GREEN, 0.4) : k.mix(k.colors.primary, 0.12)) : null;
      },
      dots: () => {
        const got = (k) => found.has(k) || reveal?.has(k);
        if (g.kind === 'landmarks') { const miss = run?.missed ?? result?.missed ?? new Set(); return g.items.filter((i) => got(i.key) || miss.has(i.key)).map((i) => ({ at: i.at, color: got(i.key) ? GREEN : MISSED, label: `${i.emoji} ${i.label}` })); }
        if (g.kind === 'states') return [];
        if (g.kind !== 'capitals') return g.items.filter((i) => small.has(i.iso2) && (got(i.key) || over)).map((i) => { const c = byIso.get(i.iso2); return { at: c.latlng ? [c.latlng[1], c.latlng[0]] : c.cap, color: got(i.key) ? GREEN : MISSED, r: 3.5 }; });
        return g.items.filter((i) => got(i.key) || over).map((i) => ({ at: i.at, color: got(i.key) ? GREEN : MISSED, label: i.label }));
      },
      // (Find the country, Landmarks: a tap is the answer.)
      onTap: g.tap ? (h) => { if (!run?.guess) return; const iso = countryOf(h.country)?.iso2 ?? null; const r = run.guess(iso); if (!r) return; const it = r.item;
        if (r.right) { msg.textContent = `✓ ${it.label}`; tmap.burst(it.at ?? [h.lon, h.lat]); count.firstChild.textContent = String(run.found.size); count.classList.remove('pop'); void count.offsetWidth; count.classList.add('pop'); }
        else msg.textContent = r.revealed ? `✗ ${it.label} was ${g.kind === 'landmarks' ? `in ${byIso.get(it.iso2)?.name ?? it.iso2}` : 'there (in red)'}.` : `✗ Not there${countryOf(h.country) ? ` (that's ${countryOf(h.country).name})` : ''}: ${3 - r.tries} more tr${3 - r.tries === 1 ? 'y' : 'ies'}.`;
        if (r.revealed && it.at) tmap.burst(it.at);
        drawAsk(); tmap.draw(); if (run.done) finish(); } : null,
    });
    const ask = el('div', { class: 'world-ask', 'aria-live': 'polite' });
    const drawAsk = () => { const it = run?.current; fill(ask, it ? [el('span', { class: 'small muted', text: `${run.index + 1} of ${g.items.length} · tap ` }), el('strong', { text: g.kind === 'landmarks' ? `${it.emoji} ${it.label}` : it.label }), el('button', { type: 'button', class: 'btn small-btn ghost', text: 'Skip', onclick: () => { const sk = run.skip(); msg.textContent = `Skipped ${sk.label}.`; drawAsk(); tmap.draw(); if (run.done) finish(); } })] : []); };
    // (Flags of the world: every flag, each named once you've typed its country.)
    const flags = g.kind === 'flags' ? el('div', { class: 'world-flags', 'aria-label': 'Flags' }, g.items.map((i) => { const got = found.has(i.key) || reveal?.has(i.key); return el('div', { class: `world-flag${got ? ' got' : over ? ' miss' : ''}`, 'data-iso': i.iso2 }, el('span', { class: 'world-flag-emoji', 'aria-hidden': 'true', text: flagOf(i.iso2) }), el('span', { class: 'world-flag-name', text: got || over ? i.label : '?' })); })) : null;
    const count = el('div', { class: 'world-count', 'aria-live': 'polite', 'aria-label': 'Found' }, el('strong', { text: String(found.size) }), ` / ${g.items.length}`);
    const time = el('div', { class: 'world-clock', 'aria-label': 'Time left', text: clock(run ? run.left() : 15 * 60 * 1000) });
    const what = g.kind === 'capitals' ? 'capital' : g.kind === 'states' ? 'state' : 'country';
    const input = g.tap ? null : el('input', { type: 'text', class: 'world-answer', 'aria-label': `Type a ${what}`, placeholder: run ? `Type a ${what}…` : 'Press Start', disabled: !run, autocomplete: 'off', autocapitalize: 'off', spellcheck: false });
    // (A new one is taken the moment it's typed and the box cleared: "Niger" goes in at once; one found already
    // doesn't stop you typing on, so "Nigeria" can follow. Enter on one found already says so and clears.)
    const tryIt = (enter) => {
      if (!run) return; const r = run.answer(input.value); if (!r) return;
      if (r.again) { if (enter) { input.value = ''; msg.textContent = `${r.again.label}: already found.`; } return; }
      input.value = '';
      count.firstChild.textContent = String(run.found.size); if (flags) { const fl = flags.querySelector(`[data-iso="${r.item.iso2}"]`); if (fl) { fl.classList.add('got'); fl.lastChild.textContent = r.item.label; fl.scrollIntoView({ block: 'nearest' }); } }
      msg.textContent = g.kind !== 'capitals' ? `✓ ${r.item.label}` : `✓ ${r.item.label}${r.item.country ? ` (${r.item.country})` : ''}`;
      const at = r.item.at ?? (() => { const c = byIso.get(r.item.iso2); const f = c && (tmap.countryAt(c.latlng ? [c.latlng[1], c.latlng[0]] : c.cap)); return f && countryOf(f)?.iso2 === c.iso2 ? tmap.centroid(f) : c?.latlng ? [c.latlng[1], c.latlng[0]] : c?.cap; })();
      tmap.draw(); if (at) tmap.burst(at); count.classList.remove('pop'); void count.offsetWidth; count.classList.add('pop');
      if (run.done) finish();
    };
    input?.addEventListener('input', () => tryIt(false)); input?.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); tryIt(true); } });
    if (g.tap) drawAsk();
    if (run) { clearInterval(timer); timer = setInterval(() => { if (!run) return; const l = run.left(); time.textContent = clock(l); time.classList.toggle('low', l < 60000); if (l <= 0) finish(); }, 250); setTimeout(() => input?.focus(), 0); }
    const list = scores[gameId] ?? [];
    return el('div', { class: 'world-trivia' },
      el('section', { class: 'card' }, el('h2', { text: 'Trivia' }), picker),
      el('section', { class: 'card world-play', 'aria-label': g.name },
        el('div', { class: 'world-bar' }, el('div', {}, el('h2', { text: g.name }), el('p', { class: 'small muted', text: { countries: 'Name every country in 15 minutes. Any spelling of its name works (UK, Ivory Coast, DRC…).', flags: 'Every flag in the world: type its country to name it (any spelling works).', find: 'A country is named: tap it on the map. Three wrong and it\'s shown, then the next.', states: 'Name all 50 US states in 15 minutes.', landmarks: 'A famous place is named: tap the country it\'s in. Three wrong and it\'s shown.' }[g.kind] ?? `Name every capital${g.region === 'us' ? ' of the 50 states' : ` in ${g.region}`} in 15 minutes.` })), time),
        el('div', { class: 'world-bar' }, count,
          run ? el('button', { type: 'button', class: 'btn small-btn ghost', text: 'Give up', onclick: () => finish() }) : el('button', { type: 'button', class: 'btn primary', text: over ? 'Play again' : 'Start', onclick: () => { run = g.tap ? tapPlay(g) : play(g); result = null; msg.textContent = 'Go!'; render(); } })),
        g.tap ? ask : input,
        flags,
        el('div', { class: 'world-stage' }, canvas,
          el('div', { class: 'world-tools' }, el('button', { type: 'button', class: 'btn small-btn ghost', text: '⤢ Whole map', 'aria-label': 'Reset zoom', onclick: () => tmap.reset() }), el('span', { class: 'grow' }), el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Zoom out', text: '−', onclick: () => tmap.zoomBy(1 / 1.8) }), el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Zoom in', text: '+', onclick: () => tmap.zoomBy(1.8) }))),
        over ? el('p', { class: 'world-result', text: `${result.isBest ? '🏆 New best! ' : ''}You found ${result.score} of ${result.total} in ${clock(result.ms)}.${result.score < result.total ? ' The ones you missed are in red.' : ''}` }) : null,
        over && result.score < result.total ? el('details', {}, el('summary', { text: `Missed (${result.total - result.score})` }), el('p', { class: 'small', text: g.items.filter((i) => !result.found.has(i.key)).map((i) => (i.country ? `${i.label} (${i.country})` : g.kind === 'landmarks' ? `${i.label} (${byIso.get(i.iso2)?.name ?? i.iso2})` : i.label)).join(', ') })) : null),
      el('section', { class: 'card', 'aria-label': 'High scores' }, el('h2', { text: 'High scores' }),
        list.length ? el('ol', { class: 'world-scores' }, list.map((s) => el('li', {}, el('strong', { text: `${s.score}/${s.total}` }), el('span', { text: clock(s.ms) }), el('span', { class: 'small muted', text: day(s.at) })))) : el('p', { class: 'small muted', text: 'No games yet.' })));
  }
  function finish() {
    if (!run) return; clearInterval(timer); const g = run.game; const r = run.end(); const found = new Set(run.found); const missed = new Set(run.missed ?? []); run = null;
    const k = record(scores, g.id, r); scores = k.scores; store.set(SCORES_KEY, JSON.stringify(scores));
    result = { ...r, gameId: g.id, found, missed, isBest: k.isBest }; msg.textContent = `Time! ${r.score} of ${r.total}.`; render();
  }

  function render() {
    const pin = data.pins.find((p) => p.id === pinId);
    if (tab !== 'map' && map) { mapView = map.view; map.destroy(); map = null; } if (tab !== 'trivia') { tmap?.destroy(); tmap = null; }
    fill(headSlot,
      el('section', { class: 'card world-head' },
        el('div', { class: 'card-head' }, el('div', {}, el('h2', { text: 'World' }), el('p', { class: 'small muted', text: tab === 'map' ? 'Drag to move, pinch to zoom (far out, a globe). Tap a country or city for its bio.' : 'How many can you name in 15 minutes?' }))),
        el('div', { class: 'segmented', role: 'tablist', 'aria-label': 'World' }, [['map', '🗺️ Map'], ['trivia', '🏆 Trivia']].map(([id, t]) => el('button', { type: 'button', role: 'tab', class: `seg${tab === id ? ' active' : ''}`, 'aria-selected': String(tab === id), text: t, onclick: () => { if (run) finish(); tab = id; render(); } })))),
    );
    if (tab === 'map') {
      const st = mapPane(); if (stageSlot.firstChild !== st) fill(stageSlot, st);
      const btn = st.addBtn; btn.classList.toggle('primary', adding); btn.setAttribute('aria-pressed', String(adding)); btn.textContent = adding ? 'Tap the map to pin…' : '📍 Add pin';
      fill(cardsSlot, pin ? pinCard(pin) : null, place ? placeCard(place) : null, pinsList());
    } else { fill(stageSlot); fill(cardsSlot, triviaPane()); }
  }
  // (Pins from your other devices, when your layout comes in: shown, and their photos fetched as they're needed.)
  const onLayout = () => { const fresh = loadWorld(store.json(KEY, null)); data.pins = fresh.pins; data.removed = fresh.removed; data.removedPhotos = fresh.removedPhotos; if (pinId && !data.pins.some((x) => x.id === pinId)) pinId = null; render(); map?.draw(); };
  window.addEventListener('cc-layout', onLayout);
  // (From the assistant: a Trivia game, started; or a place shown on the map.)
  const intent = takeIntent('world');
  if (intent?.trivia && GAMES.includes(intent.trivia)) { tab = 'trivia'; gameId = intent.trivia; if (intent.start) { const g = game(gameId); run = g.tap ? tapPlay(g) : play(g); msg.textContent = 'Go!'; } }
  render();
  if (intent?.map && tab === 'map') requestAnimationFrame(() => map?.flyTo(intent.map[0], intent.map[1], 4));
  setTimeout(() => syncNow(new Set()), 1200);
  return () => { window.removeEventListener('cc-layout', onLayout); clearTimeout(photoTimer); clearInterval(timer); map?.destroy(); tmap?.destroy(); for (const u of urls.values()) URL.revokeObjectURL(u); };
}
