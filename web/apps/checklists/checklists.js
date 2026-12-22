// Checklists (Productivity): lists you use again and again: tick things off, then ↺ Start over unticks them all.
// Start one from scratch or from a ready-made one (Gym bag, Leaving the house, Travel day, Before bed). 🧳 Packing
// lists (Weekend away, Flight trip, Beach, Ski, Work, Camping) take a trip's dates: how many of each to pack follows
// its length (socks one a day and a spare), it counts down to the trip, and 📅 puts the trip in Calendar. Items can be
// added, moved and removed; a list renamed or deleted. Kept on this phone (and your other devices, with your
// layout). checklists-core.js has the rules.
import { record } from '../../lib/activity-mod.js';
import { css, el, fill, store } from '../../lib/dom.js';
import { scheduleLayoutSync } from '../../lib/layout-sync.js';
import { TEMPLATES, newList, addItem, progress, resetList, moveItem, PACKING, newPackingList, parseSpec, tripDays, tripWhen, shownText, qtyFor } from './checklists-core.js';
import { setIntent } from '../../lib/intents.js';

const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

css(new URL('./checklists.css', import.meta.url));
export const KEY = 'cc.checklists';

export function mount(host) {
  const data = { lists: [], ...(store.json(KEY, null) ?? {}) };
  const save = (l) => { if (l) l.edited = Date.now(); store.set(KEY, JSON.stringify(data)); scheduleLayoutSync(); };
  let openId = null; let editing = false;
  const root = el('div', { class: 'cl' }); host.append(root);
  const replace = (l, next) => { const i = data.lists.indexOf(l); data.lists[i] = next; return next; };

  function home() {
    const name = el('input', { type: 'text', maxlength: '40', 'aria-label': 'New list name', placeholder: 'A new list…' });
    const add = () => { const l = newList({ name: name.value.trim() || 'New list' }); data.lists.push(l); save(l); openId = l.id; editing = true; draw(); };
    name.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
    const have = new Set(data.lists.map((l) => l.name));
    fill(root,
      el('section', { class: 'card', 'aria-label': 'Your lists' }, el('h2', { text: 'Your lists' }),
        data.lists.length ? el('ul', { class: 'cl-lists' }, data.lists.map((l) => { const p = progress(l); return el('li', {}, el('button', { type: 'button', class: 'cl-listrow', 'aria-label': `${l.name}: ${p.done} of ${p.total} done`, onclick: () => { openId = l.id; editing = false; draw(); } },
          el('span', { class: 'cl-icon', 'aria-hidden': 'true', text: l.icon }), el('strong', { text: l.name }), el('span', { class: `small ${p.total && p.done === p.total ? 'cl-alldone' : 'muted'}`, text: p.total ? (p.done === p.total ? '✓ All done' : `${p.done}/${p.total}`) : 'Empty' }))); }))
          : el('p', { class: 'small muted', text: 'No lists yet: start one, or pick a ready-made one below.' }),
        el('div', { class: 'cl-new' }, name, el('button', { type: 'button', class: 'btn primary', text: '＋ New list', onclick: add }))),
      packingCard(),
      el('section', { class: 'card', 'aria-label': 'Ready-made' }, el('h2', { text: 'Ready-made' }),
        el('div', { class: 'chips cl-templates' }, TEMPLATES.map(([icon, n, items]) => el('button', { type: 'button', class: 'chip', disabled: have.has(n), text: `${icon} ${n}${have.has(n) ? ' ✓' : ''}`, onclick: () => { const l = newList({ icon, name: n, items }); data.lists.push(l); save(l); openId = l.id; editing = false; draw(); } })))));
  }

  /** 🧳 Packing: a template, the trip's dates (optional), and the list is made with what to pack and how many. */
  let packPick = null;
  function packingCard() {
    const start = el('input', { type: 'date', 'aria-label': 'Trip starts', value: today() });
    const end = el('input', { type: 'date', 'aria-label': 'Trip ends' });
    const make = () => {
      const trip = start.value ? { start: start.value, end: end.value && end.value >= start.value ? end.value : start.value } : null;
      const l = newPackingList(packPick, trip); data.lists.push(l); save(l); openId = l.id; editing = false; packPick = null; draw();
    };
    return el('section', { class: 'card', 'aria-label': 'Packing' }, el('h2', { text: '🧳 Packing' }),
      el('p', { class: 'small muted', text: 'Pick a trip: how many of each to pack follows how long it is.' }),
      el('div', { class: 'chips cl-templates' }, PACKING.map((t) => el('button', { type: 'button', class: `chip${packPick === t ? ' active' : ''}`, 'aria-pressed': String(packPick === t), text: `${t[0]} ${t[1]}`, onclick: () => { packPick = packPick === t ? null : t; draw(); } }))),
      packPick ? el('div', { class: 'cl-trip' }, el('label', {}, el('span', { class: 'small muted', text: 'From' }), start), el('label', {}, el('span', { class: 'small muted', text: 'To' }), end),
        el('button', { type: 'button', class: 'btn primary', text: `Make the ${packPick[1]} list`, onclick: make })) : null);
  }

  /** A packing list's trip: its dates, how long, how soon; 📅 to Calendar. */
  function tripBar(l) {
    const days = tripDays(l.trip); const when = tripWhen(l.trip, today());
    const setTrip = (k, v) => { l.trip = { ...(l.trip ?? {}), [k]: v }; if (l.trip.start && (!l.trip.end || l.trip.end < l.trip.start)) l.trip.end = l.trip.start; save(l); draw(); };
    return el('div', { class: 'cl-tripbar' },
      el('div', { class: 'cl-trip' },
        el('label', {}, el('span', { class: 'small muted', text: 'From' }), el('input', { type: 'date', value: l.trip?.start ?? '', 'aria-label': 'Trip starts', onchange: (e) => setTrip('start', e.target.value) })),
        el('label', {}, el('span', { class: 'small muted', text: 'To' }), el('input', { type: 'date', value: l.trip?.end ?? '', 'aria-label': 'Trip ends', onchange: (e) => setTrip('end', e.target.value) }))),
      days ? el('p', { class: 'small cl-when', text: `${days} day${days === 1 ? '' : 's'}${when ? ` · ${when}` : ''}` }) : el('p', { class: 'small muted', text: 'Set the dates: how many of each to pack follows how long the trip is.' }),
      l.trip?.start ? el('button', { type: 'button', class: 'btn small-btn', text: '📅 Add to Calendar', onclick: () => {
        setIntent('calendar', { action: 'event', event: { title: `${l.icon} ${l.name}`, date: l.trip.start, allDay: true, repeat: days > 1 ? 'daily' : 'none', until: days > 1 ? l.trip.end : '', notes: `Packing: Checklists → ${l.name}` } });
        location.hash = '#/calendar';
      } }) : null);
  }

  function listPage(l) {
    const p = progress(l); const item = el('input', { type: 'text', maxlength: '80', 'aria-label': 'Add an item', placeholder: l.kind === 'packing' ? 'Add (e.g. Socks | 1/day +1)' : 'Add an item…' });
    const add = () => {
      const spec = parseSpec(item.value); const n = addItem(l.items, spec.text); if (n === l.items) { item.select(); return; }
      if (spec.qty || spec.perDay) Object.assign(n[n.length - 1], { qty: spec.qty, perDay: spec.perDay, extra: spec.extra });
      l.items = n; save(l); draw(); root.querySelector('[aria-label="Add an item"]')?.focus();
    };
    const days = tripDays(l.trip);
    item.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
    fill(root, el('section', { class: 'card cl-page', 'aria-label': 'Checklist' },
      el('div', { class: 'card-head' }, el('button', { type: 'button', class: 'linkish', text: '‹ Lists', onclick: () => { openId = null; draw(); } }),
        el('button', { type: 'button', class: 'btn small-btn ghost', 'aria-pressed': String(editing), text: editing ? 'Done editing' : 'Edit', onclick: () => { editing = !editing; draw(); } })),
      editing ? el('div', { class: 'cl-titleedit' }, el('input', { type: 'text', class: 'cl-iconin', value: l.icon, maxlength: '4', 'aria-label': 'List icon', onchange: (e) => { l.icon = e.target.value.trim() || '📋'; save(l); } }),
        el('input', { type: 'text', value: l.name, maxlength: '40', 'aria-label': 'List name', onchange: (e) => { l.name = e.target.value.trim() || l.name; save(l); } }))
        : el('h2', { class: 'cl-title', text: `${l.icon} ${l.name}` }),
      l.kind === 'packing' ? tripBar(l) : null,
      p.total ? el('div', { class: 'cl-bar', role: 'progressbar', 'aria-label': 'Done', 'aria-valuemin': '0', 'aria-valuemax': String(p.total), 'aria-valuenow': String(p.done) }, el('span', { style: { width: `${Math.round((p.done / p.total) * 100)}%` } })) : null,
      p.total && p.done === p.total ? el('p', { class: 'cl-alldone', role: 'status', text: '✓ All done' }) : null,
      el('ul', { class: 'cl-items' }, l.items.map((x, i) => el('li', { class: x.done ? 'done' : '' },
        el('label', {}, el('input', { type: 'checkbox', 'aria-label': shownText(x, days), checked: x.done, onchange: (e) => { const was = progress(l); x.done = e.target.checked; if (x.done) { record('checklists:item'); const p2 = progress(l); if (p2.total && p2.done === p2.total && was.done < was.total) record('checklists:done'); } save(l); draw(); } }), el('span', { text: shownText(x, days) })),
        editing ? el('span', { class: 'cl-acts' },
          el('button', { type: 'button', class: 'icon-btn', 'aria-label': `Fewer ${x.text}`, text: '−', disabled: qtyFor(x, days) <= 1, onclick: () => { x.qty = Math.max(0, qtyFor(x, days) - 1); x.perDay = 0; x.extra = 0; save(l); draw(); } }),
          el('button', { type: 'button', class: 'icon-btn', 'aria-label': `More ${x.text}`, text: '+', onclick: () => { x.qty = Math.max(1, qtyFor(x, days)) + 1; x.perDay = 0; x.extra = 0; save(l); draw(); } }),
          el('button', { type: 'button', class: 'icon-btn', 'aria-label': `Move ${x.text} up`, text: '↑', disabled: i === 0, onclick: () => { l.items = moveItem(l.items, x.id, -1); save(l); draw(); } }),
          el('button', { type: 'button', class: 'icon-btn', 'aria-label': `Move ${x.text} down`, text: '↓', disabled: i === l.items.length - 1, onclick: () => { l.items = moveItem(l.items, x.id, 1); save(l); draw(); } }),
          el('button', { type: 'button', class: 'icon-btn', 'aria-label': `Remove ${x.text}`, text: '✕', onclick: () => { l.items = l.items.filter((y) => y !== x); save(l); draw(); } })) : null))),
      el('div', { class: 'cl-new' }, item, el('button', { type: 'button', class: 'btn', text: 'Add', onclick: add })),
      el('div', { class: 'row wrap' },
        p.done ? el('button', { type: 'button', class: 'btn primary', text: '↺ Start over', onclick: () => { save(replace(l, resetList(l))); draw(); } }) : null,
        editing ? el('button', { type: 'button', class: 'btn ghost cl-danger', text: 'Delete list', onclick: () => { if (!confirm(`Delete ${l.name}?`)) return; data.lists = data.lists.filter((y) => y !== l); save(); openId = null; editing = false; draw(); } }) : null)));
  }
  function draw() { const l = data.lists.find((x) => x.id === openId); if (l) listPage(l); else home(); }
  const onLayout = () => { const f = store.json(KEY, null); if (f?.lists) { data.lists = f.lists; draw(); } };
  window.addEventListener('cc-layout', onLayout);
  draw();
  return () => window.removeEventListener('cc-layout', onLayout);
}
