// Law School (for now): the schools you applied to, as pins on a map of the US, each coloured by its result. On the
// whole map, tap a pin to set its result (pending, accepted, waitlisted, denied); tap a state to zoom in on it. Zoomed
// in, tap a pin for the school: its result, its picture and summary (from Wikipedia), its website, and its admission
// numbers (acceptance rate, LSAT and GPA 25th–75th percentiles: enter them from its ABA 509 disclosure, linked).
// Kept on this device (and your others with Saved Files, as part of your layout).
import { css, el, fill, store } from '../../lib/dom.js';
import { WIDTH, HEIGHT, STATES } from './us-states.js';
import { SCHOOLS as ABA, YEAR as ABA_YEAR } from './aba509.js';
import { KEY, abaMatch, statsFor, STATUSES, statusOf, project, newSchool, loadSchools, tally, disclosureSearch, wikiUrls, bestTitle, fromSummary, fromEntity } from './lawschool-core.js';
import { remindersChanged } from '../../lib/reminders.js';
import { takeIntent } from '../../lib/intents.js';

css(new URL('./lawschool.css', import.meta.url));

const SVG = 'http://www.w3.org/2000/svg';
const s = (tag, attrs = {}, ...kids) => { const n = document.createElementNS(SVG, tag); for (const [k, v] of Object.entries(attrs)) { if (v == null) continue; if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v); } for (const c of kids.flat()) if (c) n.append(c); return n; };

export function mount(host) {
  const data = loadSchools(store.json(KEY, null)); const save = () => { store.set(KEY, JSON.stringify(data)); remindersChanged(); };
  let zoom = null; let picked = null; let adding = false; let statusFor = null; let anim = 0;
  const msg = el('p', { class: 'small', role: 'status' });
  const root = el('div', { class: 'law' }); host.append(root);
  const svg = s('svg', { class: 'law-map', viewBox: `0 0 ${WIDTH} ${HEIGHT}`, role: 'img', 'aria-label': 'Map of the United States with your law schools' });
  const stateOf = (code) => STATES.find((x) => x.code === code);
  const where = (sc) => (sc.lon != null && sc.lat != null ? project(sc.lon, sc.lat) : (() => { const b = stateOf(sc.state)?.box ?? [0, 0, WIDTH, HEIGHT]; return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; })());

  // ---- the view: the whole map, or a state (its box, padded, the map's shape) ----
  const boxFor = (code) => { if (!code) return [0, 0, WIDTH, HEIGHT]; const [x0, y0, x1, y1] = stateOf(code).box; let w = x1 - x0; let h = y1 - y0; const pad = Math.max(w, h) * 0.12; w += pad * 2; h += pad * 2; const ar = WIDTH / HEIGHT; if (w / h > ar) h = w / ar; else w = h * ar; const cx = (x0 + x1) / 2; const cy = (y0 + y1) / 2; return [cx - w / 2, cy - h / 2, w, h]; };
  let view = boxFor(null);
  function goTo(code) {
    const from = view; const to = boxFor(code); zoom = code; picked = null; statusFor = null; cancelAnimationFrame(anim); const t0 = performance.now();
    const step = (t) => { const k = Math.min(1, (t - t0) / 350); const e = 1 - (1 - k) ** 3; view = from.map((v, i) => v + (to[i] - v) * e); drawMap(); if (k < 1) anim = requestAnimationFrame(step); else render(); };
    anim = requestAnimationFrame(step);
  }

  function drawMap() {
    // (A pin the same size on screen whatever the zoom and the screen: map units a pixel.)
    svg.setAttribute('viewBox', view.join(' ')); const unit = view[2] / (svg.getBoundingClientRect().width || WIDTH);
    fill(svg,
      s('g', { class: 'law-states' }, STATES.map((st) => s('path', { d: st.d, class: `law-state${zoom === st.code ? ' on' : ''}${data.schools.some((x) => x.state === st.code) ? ' has' : ''}`, 'data-state': st.code, 'aria-label': st.name, onclick: () => { if (zoom !== st.code) goTo(st.code); } }, s('title', {}, st.name)))),
      s('g', { class: 'law-pins' }, data.schools.filter((sc) => !zoom || sc.state === zoom).map((sc) => {
        const [x, y] = where(sc); const [, label, color] = statusOf(sc.status); const r = (zoom ? 10 : 7) * unit;
        return s('g', { class: `law-pin${picked === sc.id ? ' on' : ''}`, 'data-school': sc.id, transform: `translate(${x} ${y})`, role: 'button', tabindex: '0', 'aria-label': `${sc.name}: ${label}`, onclick: (e) => { e.stopPropagation(); tapPin(sc); } },
          s('circle', { r: r * 1.6, fill: 'transparent' }), s('circle', { r, fill: color, stroke: '#fff', 'stroke-width': 2 * unit }),
          zoom ? (() => { const left = x > view[0] + view[2] * 0.55; return s('text', { x: left ? -r * 1.5 : r * 1.5, y: r * 0.45, 'font-size': 13 * unit, 'text-anchor': left ? 'end' : 'start', class: 'law-pin-label' }, sc.name); })() : null);
      })));
  }
  function tapPin(sc) { if (zoom) { picked = sc.id; statusFor = null; } else { statusFor = sc.id; picked = null; } render(); }

  async function lookUp(sc) {
    const get = async (u) => { const r = await fetch(u, { credentials: 'omit', referrerPolicy: 'no-referrer' }); if (!r.ok) throw new Error(`${r.status}`); return r.json(); };
    try {
      const title = bestTitle(await get(wikiUrls.search(`${sc.name} law school`))) ?? sc.name;
      const w = fromSummary(await get(wikiUrls.summary(title)));
      sc.wiki = { title: w.title, extract: w.extract, url: w.url }; if (w.lon != null) { sc.lon = w.lon; sc.lat = w.lat; }
      if (w.qid) { try { const e = fromEntity(await get(wikiUrls.entity(w.qid)), w.qid); if (e.website) sc.website = e.website; if (sc.lon == null && e.lon != null) { sc.lon = e.lon; sc.lat = e.lat; } } catch { /* without it */ } }
      // (Its picture, made small and kept here: the app shows only pictures of its own.)
      if (w.image) { try { const b = await (await fetch(w.image, { credentials: 'omit' })).blob(); const bmp = await createImageBitmap(b); const k = Math.min(1, 480 / bmp.width); const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); bmp.close?.(); sc.image = c.toDataURL('image/jpeg', 0.8); } catch { /* no picture */ } }
      msg.textContent = sc.lon != null ? `Found ${sc.name} on Wikipedia.` : `Found ${sc.name}, but not where it is: pinned in the middle of its state.`;
    } catch { msg.textContent = `Couldn't look up ${sc.name} (offline?): pinned in the middle of its state. Try ↻ later.`; }
    save(); render();
  }

  function render() {
    const t = tally(data.schools);
    drawMap();
    const z = zoom ? stateOf(zoom) : null; const sc = data.schools.find((x) => x.id === (picked ?? statusFor));
    fill(root,
      el('section', { class: 'card law-head' },
        el('div', { class: 'card-head' }, el('div', {}, el('h2', { text: z ? z.name : 'Your law schools' }), el('p', { class: 'small muted', text: z ? 'Tap a school for its details.' : 'Tap a state to zoom in; tap a pin to set its result.' })),
          z ? el('button', { type: 'button', class: 'btn small-btn', text: '‹ All states', onclick: () => goTo(null) }) : el('button', { type: 'button', class: 'icon-btn', 'aria-label': adding ? 'Close' : 'Add a school', 'aria-expanded': String(adding), text: adding ? '✕' : '＋', onclick: () => { adding = !adding; render(); } })),
        el('div', { class: 'law-tally', 'aria-label': 'Results' }, STATUSES.map(([id, label, color]) => el('span', { class: 'law-chip' }, el('span', { class: 'law-dot', style: { background: color } }), `${t[id]} ${label.toLowerCase()}`)))),
      adding && !z ? addForm() : null,
      el('div', { class: 'card law-stage' }, svg),
      statusFor && sc ? statusCard(sc) : null,
      picked && sc ? detailCard(sc) : null,
      el('section', { class: 'card' }, el('h2', { text: z ? `Schools in ${z.name}` : 'All schools' }),
        (() => { const list = data.schools.filter((x) => !z || x.state === z.code).sort((a, b) => a.name.localeCompare(b.name)); return list.length ? el('ul', { class: 'law-list' }, list.map((x) => { const [, label, color] = statusOf(x.status); return el('li', {}, el('button', { type: 'button', class: 'law-row', 'aria-label': `${x.name}, ${label}`, onclick: () => { if (zoom !== x.state) { goTo(x.state); setTimeout(() => { picked = x.id; render(); }, 380); } else { picked = x.id; render(); } } }, el('span', { class: 'law-dot', style: { background: color } }), el('span', { class: 'law-row-name', text: x.name }), el('span', { class: 'small muted', text: `${x.state} · ${label}` }))); })) : el('p', { class: 'small muted', text: z ? 'No schools here yet.' : 'Add the schools you applied to with ＋.' }); })()),
      msg);
  }

  let prefill = null;
  function addForm() {
    const name = el('input', { type: 'text', placeholder: 'e.g. University of Colorado Law School', 'aria-label': 'School name', autocomplete: 'off', value: prefill?.name ?? '' });
    const st = el('select', { 'aria-label': 'State' }, el('option', { value: '', text: 'State…' }), STATES.map((x) => el('option', { value: x.code, text: x.name, selected: prefill?.state && (x.code.toLowerCase() === prefill.state.toLowerCase() || x.name.toLowerCase() === prefill.state.toLowerCase()) ? true : null })));
    prefill = null;
    return el('form', { class: 'card law-add', onsubmit: async (e) => {
      e.preventDefault(); if (!name.value.trim()) { msg.textContent = 'Enter the school\'s name.'; return; } if (!st.value) { msg.textContent = 'Pick its state.'; return; }
      const sc = newSchool({ name: name.value, state: st.value }); data.schools.push(sc); adding = false; save(); msg.textContent = `Looking up ${sc.name}…`; render(); await lookUp(sc);
    } }, el('h2', { text: 'Add a school' }), el('label', { class: 'field' }, el('span', { text: 'Name' }), name), el('label', { class: 'field' }, el('span', { text: 'State' }), st),
    el('p', { class: 'small muted', text: 'It\'s looked up on Wikipedia for its picture, summary, place on the map and website.' }), el('button', { type: 'submit', class: 'btn primary block', text: 'Add school' }));
  }
  /** On the whole map: a pin's result, set. */
  function statusCard(sc) {
    return el('section', { class: 'card law-status', 'aria-label': `${sc.name}: result` }, el('div', { class: 'card-head' }, el('strong', { text: sc.name }), el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Close', text: '✕', onclick: () => { statusFor = null; render(); } })),
      el('div', { class: 'law-status-btns', role: 'group', 'aria-label': 'Result' }, STATUSES.map(([id, label, color]) => el('button', { type: 'button', class: `btn small-btn${sc.status === id ? ' active' : ''}`, 'aria-pressed': String(sc.status === id), onclick: () => { sc.status = id; save(); msg.textContent = `${sc.name}: ${label}.`; render(); } }, el('span', { class: 'law-dot', style: { background: color } }), label))));
  }
  /** Zoomed in: the school. */
  // (A school's deadlines: application, seat deposit, scholarship…; each a reminder, Settings → 🔔 Reminders.)
  function deadlinesBox(sc) {
    const list = [...(sc.deadlines ?? [])].sort((a, b) => a.date.localeCompare(b.date));
    const label = el('select', { 'aria-label': 'Deadline' }, ['Application', 'Seat deposit', 'Second deposit', 'Scholarship', 'Financial aid', 'Decision expected', 'Visit / admitted students day'].map((t) => el('option', { value: t, text: t })));
    const date = el('input', { type: 'date', 'aria-label': 'Deadline date' });
    const today = new Date().toISOString().slice(0, 10);
    return el('div', { class: 'law-deadlines' },
      el('h3', { class: 'law-sub', text: 'Deadlines' }),
      list.length ? el('ul', { class: 'law-dl-list' }, list.map((d) => el('li', { class: `law-dl${d.date < today ? ' past' : ''}` },
        el('span', { text: `${d.label}` }), el('span', { class: 'small muted', text: new Date(`${d.date}T12:00:00`).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }) }),
        el('button', { type: 'button', class: 'icon-btn', 'aria-label': `Remove ${d.label} deadline`, text: '✕', onclick: () => { sc.deadlines = (sc.deadlines ?? []).filter((x) => x !== d); save(); render(); } })))) : el('p', { class: 'small muted', text: 'None yet. Add them to be reminded (Settings → 🔔 Reminders).' }),
      el('form', { class: 'law-dl-add', onsubmit: (e) => { e.preventDefault(); if (!date.value) { date.focus(); return; } (sc.deadlines ??= []).push({ id: `d${Date.now().toString(36)}`, label: label.value, date: date.value }); save(); render(); } },
        label, date, el('button', { type: 'submit', class: 'btn small-btn', text: 'Add deadline' })));
  }
  function detailCard(sc) {
    const [, label, color] = statusOf(sc.status);
    // (Its ABA 509 numbers (every ABA-approved school's, kept in the app): filled in; what you type over them is kept.)
    const aba = abaMatch(sc, ABA); const st = statsFor(sc, aba);
    const num = (k, ph) => { const i = el('input', { type: 'text', inputmode: 'decimal', value: st[k] ?? '', placeholder: ph, 'aria-label': `${sc.name} ${k}` }); i.addEventListener('change', () => { sc.stats = { ...(sc.stats ?? {}), [k]: i.value.trim() }; save(); }); return i; };
    const money = (n) => (n == null ? '—' : `$${Math.round(n).toLocaleString('en-US')}`);
    const which = el('select', { 'aria-label': 'ABA school' }, el('option', { value: 'none', text: 'Not matched', selected: !aba ? true : null }), ABA.filter((x) => x.state === sc.state).map((x) => el('option', { value: x.id, text: `${x.name} (${x.city})`, selected: aba?.id === x.id ? true : null })));
    which.addEventListener('change', () => { sc.aba = which.value; sc.stats = {}; save(); render(); });
    return el('section', { class: 'card law-detail', 'aria-label': sc.name },
      sc.image ? el('img', { class: 'law-img', src: sc.image, alt: sc.name }) : null,
      el('div', { class: 'card-head' }, el('h2', { text: sc.name }), el('span', { class: 'badge law-badge', style: { background: color, color: '#fff' }, text: label })),
      // (Its result, here too.)
      el('div', { class: 'law-status-btns', role: 'group', 'aria-label': 'Result' }, STATUSES.map(([id, lbl, c]) => el('button', { type: 'button', class: `btn small-btn${sc.status === id ? ' active' : ''}`, 'aria-pressed': String(sc.status === id), onclick: () => { sc.status = id; save(); msg.textContent = `${sc.name}: ${lbl}.`; render(); } }, el('span', { class: 'law-dot', style: { background: c } }), lbl))),
      sc.wiki?.extract ? el('p', { class: 'small', text: sc.wiki.extract }) : el('p', { class: 'small muted', text: 'No summary yet: ↻ to look it up.' }),
      el('h3', { class: 'law-sub', text: 'Admissions' }),
      aba ? el('div', { class: 'law-facts' },
        el('div', {}, el('span', { class: 'small muted', text: 'Applied / admitted' }), el('strong', { text: `${aba.apps?.toLocaleString('en-US') ?? '—'} / ${aba.offers?.toLocaleString('en-US') ?? '—'}` })),
        el('div', {}, el('span', { class: 'small muted', text: 'Tuition (a year)' }), el('strong', { text: aba.tuitionOut && aba.tuitionOut !== aba.tuition ? `${money(aba.tuition)} · ${money(aba.tuitionOut)} non-res.` : money(aba.tuition) })),
        el('div', {}, el('span', { class: 'small muted', text: 'Scholarships' }), el('strong', { text: aba.grantPct != null ? `${aba.grantPct}% get one · median ${money(aba.grant50)}` : '—' })),
        el('div', {}, el('span', { class: 'small muted', text: 'First-time bar pass' }), el('strong', { text: aba.bar != null ? `${aba.bar}%` : '—' }))) : null,
      el('div', { class: 'law-stats' },
        el('label', { class: 'field' }, el('span', { text: 'Acceptance rate (%)' }), num('accept', 'e.g. 22')),
        el('div', { class: 'law-range' }, el('span', { class: 'small muted', text: 'LSAT 25th / 50th / 75th' }), el('div', { class: 'law-three' }, num('lsat25', '25th'), num('lsat50', 'median'), num('lsat75', '75th'))),
        el('div', { class: 'law-range' }, el('span', { class: 'small muted', text: 'GPA 25th / 50th / 75th' }), el('div', { class: 'law-three' }, num('gpa25', '25th'), num('gpa50', 'median'), num('gpa75', '75th')))),
      el('p', { class: 'small muted', text: aba ? `From ${aba.name}'s ABA Standard 509 disclosure (${ABA_YEAR} entering class). Type over any number to change it.` : 'Not matched to an ABA-approved school yet: pick it below, or type its numbers from its ABA 509 disclosure.' }),
      el('label', { class: 'field law-match' }, el('span', { text: 'ABA school' }), which),
      deadlinesBox(sc),
      el('div', { class: 'row wrap' },
        sc.website ? el('a', { class: 'btn small-btn primary', href: sc.website, target: '_blank', rel: 'noopener noreferrer', text: '🌐 Website' }) : null,
        el('a', { class: 'btn small-btn', href: disclosureSearch(sc.name), target: '_blank', rel: 'noopener noreferrer', text: '📊 509 disclosure' }),
        sc.wiki?.url ? el('a', { class: 'btn small-btn ghost', href: sc.wiki.url, target: '_blank', rel: 'noopener noreferrer', text: 'Wikipedia' }) : null,
        el('button', { type: 'button', class: 'btn small-btn ghost', text: '↻', 'aria-label': `Look up ${sc.name} again`, onclick: () => { msg.textContent = `Looking up ${sc.name}…`; lookUp(sc); } }),
        el('button', { type: 'button', class: 'btn small-btn ghost', text: 'Remove', onclick: () => { if (!confirm(`Remove ${sc.name}?`)) return; data.schools = data.schools.filter((x) => x.id !== sc.id); picked = null; save(); render(); } })));
  }

  // (From the assistant: a school shown (its result just set), or one to add, filled in.)
  const intent = takeIntent('lawschool');
  if (intent?.add) { adding = true; prefill = intent.add; }
  const shown = intent?.pick && data.schools.find((x) => x.id === intent.pick);
  if (shown) { zoom = shown.state; view = boxFor(shown.state); picked = shown.id; }
  render();
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => drawMap()) : null; ro?.observe(svg);
  return () => { cancelAnimationFrame(anim); ro?.disconnect(); };
}
