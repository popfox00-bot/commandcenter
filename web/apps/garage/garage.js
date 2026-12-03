// Garage: your vehicles. For each: Schedule (each maintenance job, when it's next due by miles and date, marked done
// into its history), 3D (the car's shape from its real dimensions, turned and pinched, every part a dot to tap; find a
// part and it's shown), Parts (where each is, three DIY videos on YouTube, where to buy) and Details (built in for
// the 2013 Volvo S60 T5, and looked up once from NHTSA's free vehicle database: the VIN decoded, recalls, crash
// rating). Kept on this device (and on your others with Saved Files, as part of your layout).
import { css, el, fill, store } from '../../lib/dom.js';
import { KEY, loadGarage, newVehicle, nameOf, scheduleOf, markDone, intervalText, partsFor, searchParts, partLinks, videosFor, youTubeId, urls, vinSpecs, recallsOf, ratingOf } from './garage-core.js';
import { carViewer, shapeFor } from './garage-3d.js';
import { remindersChanged } from '../../lib/reminders.js';

css(new URL('./garage.css', import.meta.url));

const TABS = [['schedule', 'Schedule'], ['3d', '3D'], ['parts', 'Parts'], ['details', 'Details']];
const STATUS = { overdue: 'Overdue', soon: 'Due soon', ok: 'Up to date', unknown: 'No record' };
const fmtDate = (ms) => new Date(ms).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });

export function mount(host) {
  const g = loadGarage(store.json(KEY, null)); const save = () => { store.set(KEY, JSON.stringify(g)); remindersChanged(); };
  let tab = 'schedule'; let viewer = null; let adding = false; let part = null; let looking = false;
  const vehicle = () => g.vehicles.find((v) => v.id === g.current) ?? g.vehicles[0];
  const msg = el('p', { class: 'small', role: 'status' });
  const root = el('div', { class: 'gar' }); host.append(root);
  save();

  async function lookUp(v, force = false) {
    if (looking || (v.info && !force)) return; looking = true; render();
    const info = { at: Date.now(), specs: [], recalls: [], rating: null, errors: [] };
    const get = async (u) => { const r = await fetch(u, { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' }); if (!r.ok) throw new Error(`NHTSA answered ${r.status}`); return r.json(); };
    if (v.vin && v.vin.length === 17) { try { const d = vinSpecs(await get(urls.vin(v.vin))); info.specs = d.specs; if (d.trim && !v.trim) v.trim = d.trim; } catch (e) { info.errors.push(`VIN: ${e.message}`); } }
    try { info.recalls = recallsOf(await get(urls.recalls(v))); } catch (e) { info.errors.push(`Recalls: ${e.message}`); }
    try { info.rating = ratingOf(await get(urls.ratings(v))); } catch (e) { info.errors.push(`Ratings: ${e.message}`); }
    v.info = info; looking = false; save(); render();
  }

  function render() {
    viewer?.destroy(); viewer = null;
    const v = vehicle(); const rows = scheduleOf(v); const over = rows.filter((r) => r.due.status === 'overdue').length; const soon = rows.filter((r) => r.due.status === 'soon').length;
    fill(root,
      el('section', { class: 'card gar-head', 'aria-label': 'Your vehicle' },
        el('div', { class: 'card-head' },
          el('div', { class: 'gar-title' }, el('span', { class: 'gar-icon', 'aria-hidden': 'true', text: '🚗' }), el('div', {}, el('h2', { text: nameOf(v) }), el('p', { class: 'small muted', text: v.vin ? `VIN ${v.vin}` : v.builtIn ? 'Built in' : 'No VIN added' }))),
          el('button', { type: 'button', class: 'icon-btn', 'aria-label': adding ? 'Close' : 'Add vehicle', 'aria-expanded': String(adding), text: adding ? '✕' : '＋', onclick: () => { adding = !adding; render(); } })),
        g.vehicles.length > 1 ? el('label', { class: 'field' }, el('span', { text: 'Vehicle' }), (() => { const s = el('select', { 'aria-label': 'Vehicle' }, g.vehicles.map((x) => el('option', { value: x.id, text: nameOf(x), selected: x.id === v.id }))); s.addEventListener('change', () => { g.current = s.value; part = null; save(); render(); }); return s; })()) : null,
        el('div', { class: 'gar-stats' },
          el('label', { class: 'gar-odo' }, el('span', { class: 'small muted', text: 'Odometer' }), (() => { const i = el('input', { type: 'number', inputmode: 'numeric', min: '0', value: String(v.miles || ''), placeholder: '0', 'aria-label': 'Odometer' }); i.addEventListener('change', () => { v.miles = Math.max(0, Math.round(Number(i.value) || 0)); save(); render(); }); return i; })(), el('span', { class: 'small muted', text: 'mi' })),
          el('div', { class: 'gar-badges', 'aria-label': 'Maintenance' }, over ? el('span', { class: 'badge gar-b-over', text: `${over} overdue` }) : null, soon ? el('span', { class: 'badge gar-b-soon', text: `${soon} due soon` }) : null, !over && !soon ? el('span', { class: 'badge gar-b-ok', text: 'Nothing due' }) : null))),
      adding ? addForm() : null,
      el('div', { class: 'segmented', role: 'tablist', 'aria-label': 'Garage' }, TABS.map(([id, t]) => el('button', { type: 'button', role: 'tab', class: `seg${tab === id ? ' active' : ''}`, 'aria-selected': String(tab === id), text: t, onclick: () => { tab = id; render(); } }))),
      tab === 'schedule' ? schedulePane(v, rows) : tab === '3d' ? threeDPane(v) : tab === 'parts' ? partsPane(v) : detailsPane(v),
      msg);
    if (tab === 'details' && !v.info) lookUp(v);
  }

  function addForm() {
    const y = el('select', { 'aria-label': 'Year' }, Array.from({ length: 40 }, (_, i) => 2027 - i).map((n) => el('option', { value: String(n), text: String(n), selected: n === 2015 })));
    const field = (label, input) => el('label', { class: 'field' }, el('span', { text: label }), input);
    const make = el('input', { type: 'text', placeholder: 'Toyota', 'aria-label': 'Make', autocomplete: 'off' });
    const model = el('input', { type: 'text', placeholder: 'Camry', 'aria-label': 'Model', autocomplete: 'off' });
    const trim = el('input', { type: 'text', placeholder: 'Optional', 'aria-label': 'Trim', autocomplete: 'off' });
    const vin = el('input', { type: 'text', placeholder: '17 characters (optional)', 'aria-label': 'VIN', maxlength: '17', autocomplete: 'off', spellcheck: 'false' });
    const miles = el('input', { type: 'number', inputmode: 'numeric', placeholder: 'Current miles', 'aria-label': 'Miles' });
    return el('form', { class: 'card gar-add', onsubmit: (e) => {
      e.preventDefault();
      if (!make.value.trim() || !model.value.trim()) { msg.textContent = 'Enter at least the make and model.'; return; }
      if (vin.value && vin.value.trim().length !== 17) { msg.textContent = 'A VIN has 17 characters (or leave it empty).'; return; }
      const v = newVehicle({ year: y.value, make: make.value, model: model.value, trim: trim.value, vin: vin.value, miles: miles.value });
      if (g.vehicles.some((x) => x.id === v.id)) { msg.textContent = 'That vehicle is already in your garage.'; return; }
      g.vehicles.push(v); g.current = v.id; adding = false; tab = 'details'; save(); msg.textContent = `Added ${nameOf(v)}: looking it up…`; render();
    } },
    el('h2', { text: 'Add a vehicle' }),
    el('div', { class: 'gar-form-grid' }, field('Year', y), field('Make', make), field('Model', model), field('Trim', trim)), field('VIN', vin), field('Odometer', miles),
    el('p', { class: 'small muted', text: 'The first time, it\'s looked up in NHTSA\'s free vehicle database (the VIN decoded, recalls, crash rating), with a general maintenance schedule to adjust.' }),
    el('button', { type: 'submit', class: 'btn primary block', text: 'Add to garage' }));
  }

  // ---- Schedule ----
  function schedulePane(v, rows) {
    const when = (d) => d.status === 'unknown' ? 'Mark it done to start tracking' : [d.milesLeft != null ? (d.milesLeft < 0 ? `${(-d.milesLeft).toLocaleString()} mi overdue` : `in ${d.milesLeft.toLocaleString()} mi`) : null, d.dueAt != null ? (d.daysLeft < 0 ? `due since ${fmtDate(d.dueAt)}` : `by ${fmtDate(d.dueAt)}`) : null].filter(Boolean).join(' · ');
    return el('div', { class: 'gar-pane' },
      el('p', { class: 'small muted', text: v.builtIn ? 'Volvo\'s schedule for this car (service every 10,000 miles or 12 months), with a few jobs owners commonly add. Confirm in your owner\'s manual.' : 'A general schedule: adjust it to your owner\'s manual.' }),
      el('ul', { class: 'gar-list', 'aria-label': 'Maintenance schedule' }, rows.map(({ job, due }) => el('li', { class: `card gar-job gar-${due.status}` },
        el('div', { class: 'card-head' }, el('strong', { text: job.name }), el('span', { class: `badge gar-b-${due.status === 'overdue' ? 'over' : due.status}`, text: STATUS[due.status] })),
        el('p', { class: 'small gar-due', text: when(due) }),
        el('p', { class: 'small muted', text: [intervalText(job), job.last ? `last at ${job.last.miles.toLocaleString()} mi, ${fmtDate(job.last.at)}` : null, job.extra ? 'owner-recommended' : null].filter(Boolean).join(' · ') }),
        job.note ? el('p', { class: 'small muted gar-note', text: job.note }) : null,
        el('div', { class: 'row end' }, el('button', { type: 'button', class: 'btn small-btn', text: '✓ Mark done', 'aria-label': `Mark ${job.name} done`, onclick: () => {
          const m = prompt(`${job.name}: done at how many miles?`, String(v.miles || '')); if (m == null) return;
          markDone(v, job.id, { miles: Number(m) || v.miles }); save(); msg.textContent = `${job.name} marked done.`; render();
        } }))))),
      v.log.length ? el('details', { class: 'card gar-log' }, el('summary', { text: `Service history (${v.log.length})` }), el('ul', {}, v.log.map((l) => el('li', { class: 'small', text: `${fmtDate(l.at)} · ${l.miles.toLocaleString()} mi · ${l.name}` })))) : null);
  }

  // ---- 3D ----
  function threeDPane(v) {
    const parts = partsFor(v); const canvas = el('canvas', { class: 'gar-canvas', 'aria-label': `3D model of the ${nameOf(v)}: drag to turn, pinch to zoom, tap a dot for its part` });
    const card = el('div', { 'aria-live': 'polite' });
    const show = (p) => { part = p; fill(card, p ? partCard(v, p) : el('p', { class: 'small muted center', text: 'Tap a yellow dot for its part, or search above.' })); };
    const q = el('input', { type: 'search', placeholder: 'Find a part: oil filter, battery…', 'aria-label': 'Find a part', list: 'gar-part-list', autocomplete: 'off' });
    const go = () => { const hit = searchParts(q.value, parts)[0]; if (!hit) { msg.textContent = `No part matches "${q.value}".`; return; } msg.textContent = ''; viewer?.select(hit); show(hit); };
    q.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } }); q.addEventListener('change', go);
    const see = el('input', { type: 'checkbox', checked: true }); see.addEventListener('change', () => viewer?.setSeeThrough(see.checked));
    const pane = el('div', { class: 'gar-pane' },
      el('div', { class: 'gar-find' }, q, el('datalist', { id: 'gar-part-list' }, parts.map((p) => el('option', { value: p.name }))), el('button', { type: 'button', class: 'btn primary', text: 'Find', onclick: go })),
      el('div', { class: 'card gar-stage' }, canvas,
        el('div', { class: 'gar-zoom' }, el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Zoom in', text: '+', onclick: () => viewer?.zoomBy(1.2) }), el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Zoom out', text: '−', onclick: () => viewer?.zoomBy(1 / 1.2) })),
        el('div', { class: 'row space gar-stage-foot' }, el('label', { class: 'check' }, see, el('span', { class: 'small', text: 'See-through' })), el('span', { class: 'small muted', text: v.builtIn ? 'Shaped to the 2013 S60\'s dimensions · part spots approximate' : 'A typical body shape · part spots approximate' }))),
      card);
    requestAnimationFrame(() => { if (!canvas.isConnected) return; viewer = carViewer(canvas, { color: v.color || '#7a7f87', shape: shapeFor(v), parts, onPick: show }); if (part) viewer.select(part); show(part); });
    return pane;
  }
  /** A part: where it is, three DIY videos, videos you kept, where to buy. */
  function partCard(v, p) {
    v.videos ??= {}; const kept = v.videos[p.id] ?? [];
    const link = el('input', { type: 'url', placeholder: 'Paste a YouTube link to keep it here', 'aria-label': `Keep a video for ${p.name}`, autocomplete: 'off' });
    return el('section', { class: 'card gar-part', 'aria-label': p.name },
      el('div', { class: 'card-head' }, el('h2', { text: p.name }), el('span', { class: 'badge', text: p.system })),
      el('p', { class: 'small', text: p.where }),
      el('h3', { class: 'gar-sub', text: '▶️ DIY videos' }),
      el('ul', { class: 'gar-videos', 'aria-label': 'DIY videos' }, videosFor(v, p).map((x, i) => el('li', {}, el('a', { class: 'gar-video', href: x.url, target: '_blank', rel: 'noopener noreferrer', 'aria-label': `Video option ${i + 1}: ${x.title}` }, el('span', { class: 'gar-play', 'aria-hidden': 'true', text: '▶' }), el('span', { class: 'gar-video-text' }, el('strong', { text: x.title }), el('span', { class: 'small muted', text: `YouTube · ${x.sub}` })))))),
      kept.length ? el('ul', { class: 'gar-videos', 'aria-label': 'Videos you kept' }, kept.map((k) => el('li', { class: 'gar-kept' }, el('a', { class: 'gar-video', href: `https://www.youtube.com/watch?v=${k.id}`, target: '_blank', rel: 'noopener noreferrer' }, el('span', { class: 'gar-play', 'aria-hidden': 'true', text: '★' }), el('span', { class: 'gar-video-text' }, el('strong', { text: k.title || 'Your video' }), el('span', { class: 'small muted', text: `youtu.be/${k.id}` }))),
        el('button', { type: 'button', class: 'icon-btn', 'aria-label': `Remove ${k.title || 'video'}`, text: '✕', onclick: () => { v.videos[p.id] = kept.filter((x) => x !== k); save(); render(); } })))) : null,
      kept.length < 3 ? el('form', { class: 'gar-keep', onsubmit: (e) => { e.preventDefault(); const id = youTubeId(link.value); if (!id) { msg.textContent = 'That isn\'t a YouTube link.'; return; } const title = prompt('A name for it', p.name) ?? ''; v.videos[p.id] = [...kept, { id, title: title.trim().slice(0, 80) }]; save(); msg.textContent = 'Video kept for this part.'; render(); } }, link, el('button', { type: 'submit', class: 'btn small-btn', text: 'Keep' })) : null,
      el('div', { class: 'row wrap' }, el('span', { class: 'small muted', text: 'Parts:' }), partLinks(v, p).map(([t, u]) => el('a', { class: 'btn small-btn ghost', href: u, target: '_blank', rel: 'noopener noreferrer', text: t }))));
  }

  // ---- Parts ----
  function partsPane(v) {
    const parts = partsFor(v); const list = el('ul', { class: 'gar-list', 'aria-label': 'Parts' });
    const q = el('input', { type: 'search', placeholder: 'Search parts', 'aria-label': 'Search parts', autocomplete: 'off' });
    const draw = () => { const shown = q.value.trim() ? searchParts(q.value, parts) : parts; fill(list, shown.map((p) => el('li', { class: 'card gar-part-row' },
      el('div', {}, el('div', { class: 'card-head' }, el('strong', { text: p.name }), el('span', { class: 'badge', text: p.system })), el('p', { class: 'small muted', text: p.where })),
      el('div', { class: 'row end' }, el('button', { type: 'button', class: 'btn small-btn', text: 'Show in 3D', 'aria-label': `Show ${p.name} in 3D`, onclick: () => { part = p; tab = '3d'; render(); } }))))); };
    q.addEventListener('input', draw); draw();
    return el('div', { class: 'gar-pane' }, q, list);
  }

  // ---- Details ----
  function detailsPane(v) {
    const i = v.info; const specs = [...(v.specs ?? []), ...(i?.specs ?? []).filter(([k]) => !(v.specs ?? []).some(([s]) => s === k))];
    return el('div', { class: 'gar-pane' },
      el('section', { class: 'card' }, el('h2', { text: 'Specifications' }),
        specs.length ? el('dl', { class: 'gar-specs', 'aria-label': 'Specifications' }, specs.flatMap(([k, val]) => [el('dt', { text: k }), el('dd', { text: val })])) : el('p', { class: 'small muted', text: v.vin ? 'No details yet.' : 'Add the VIN for its full details.' }),
        i?.rating?.overall ? el('p', { class: 'small', text: `⭐ NHTSA overall crash rating: ${i.rating.overall} of 5${i.rating.description ? ` (${i.rating.description})` : ''}` }) : null),
      el('section', { class: 'card' }, el('div', { class: 'card-head' }, el('h2', { text: 'Recalls' }), i ? el('span', { class: 'badge', text: String(i.recalls.length) }) : null),
        looking ? el('p', { class: 'small muted', text: 'Looking it up at NHTSA…' }) : !i ? null : i.recalls.length ? el('ul', { class: 'gar-recalls', 'aria-label': 'Recalls' }, i.recalls.map((r) => el('li', {}, el('strong', { text: r.component || 'Recall' }), el('span', { class: 'small muted', text: ` · ${r.id}${r.date ? ` · ${r.date}` : ''}` }), el('p', { class: 'small', text: r.summary }), r.remedy ? el('p', { class: 'small muted', text: `Remedy: ${r.remedy}` }) : null))) : el('p', { class: 'small muted', text: i.errors.some((e) => /^Recalls/.test(e)) ? 'Couldn\'t load the recalls.' : 'No recalls listed for this model year.' })),
      i?.errors.length ? el('p', { class: 'small mab-err', text: `Couldn't look up everything (${i.errors.join('; ')}). Built-in details are shown; try again when online.` }) : null,
      el('div', { class: 'row wrap' },
        el('button', { type: 'button', class: 'btn', text: looking ? 'Looking up…' : '↻ Look up again', disabled: looking, onclick: () => lookUp(v, true) }),
        v.builtIn ? null : el('button', { type: 'button', class: 'btn ghost', text: 'Remove vehicle', onclick: () => { if (!confirm(`Remove ${nameOf(v)} and its history?`)) return; g.vehicles = g.vehicles.filter((x) => x.id !== v.id); g.current = g.vehicles[0]?.id; part = null; save(); render(); } })),
      i ? el('p', { class: 'small muted', text: `From NHTSA, ${fmtDate(i.at)}.` }) : null);
  }

  render();
  return () => { viewer?.destroy(); };
}
