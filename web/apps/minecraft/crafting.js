// 🔨 Minecraft → Crafting: add what you want to make and how many, and see it all: what to gather, what to smelt (and
// the coal for it), and each crafting step in order, how many times, with its recipe grid; tick steps off as you go,
// and mark things you already have so they aren't broken down. ⚗️ Brewing: a potion, longer or stronger, to drink,
// splash or linger, how many bottles: each step at the brewing stand and everything it takes. crafting-core.js: the rules.

import { css, el } from '../../lib/dom.js';
import { plan, stacks, SMELT, POTIONS, brew } from './crafting-core.js';
import { RECIPES } from './mc-recipes.js';
import { ITEMS } from './mc-game-data.js';

css(new URL('./crafting.css', import.meta.url));

const KEEP = 'cc.mccraft';
const NAME = new Map(ITEMS.map(([id, n]) => [id, n]));
const nameOf = (id) => NAME.get(id) ?? (id === 'water bottles' ? 'Water Bottles' : id.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()));
const MAKEABLE = [...new Set([...Object.keys(RECIPES), ...Object.keys(SMELT)])].filter((id) => NAME.has(id)).sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
const BY_NAME = new Map(MAKEABLE.map((id) => [nameOf(id).toLowerCase(), id]));
const IDEAS = ['beacon', 'enchanting_table', 'anvil', 'piston', 'hopper', 'rail', 'powered_rail', 'bookshelf', 'chest', 'torch', 'lantern', 'netherite_ingot'];

function load() {
  const d = { tab: 'craft', wants: [['chest', 4]], keep: [], ores: false, done: [], potion: 'night_vision', boost: '', form: 'drink', bottles: 3 };
  try { Object.assign(d, JSON.parse(localStorage.getItem(KEEP) ?? '{}')); } catch { /* private mode */ }
  return d;
}

export function mount(host) {
  const st = load();
  const save = () => { try { localStorage.setItem(KEEP, JSON.stringify(st)); } catch { /* private mode */ } };
  const root = el('div', { class: 'crf' }); host.append(root);

  // ---------- 🔨 Crafting ----------
  function grid(id) {
    const r = RECIPES[id];
    if (!r) return SMELT[id] ? el('p', { class: 'small muted', text: `Smelt ${nameOf(SMELT[id])} in a furnace.` }) : null;
    if (!r[1]) return el('p', { class: 'small muted', text: `Shapeless: ${r[2].map(nameOf).join(' + ')} → ${r[0]}` });
    const rows = r[1]; const w = Math.max(...rows.map((x) => x.length));
    return el('div', { class: 'crf-gridwrap' },
      el('div', { class: 'crf-grid', style: { gridTemplateColumns: `repeat(${w}, 46px)` }, role: 'img', 'aria-label': `Recipe: ${rows.map((x) => x.map((c) => (c ? nameOf(c) : 'empty')).join(', ')).join('; ')}` },
        ...rows.flatMap((row) => Array.from({ length: w }, (_, i) => el('span', { class: `crf-cell${row[i] ? '' : ' empty'}`, title: row[i] ? nameOf(row[i]) : '', text: row[i] ? short(nameOf(row[i])) : '' })))),
      el('span', { class: 'crf-arrow', 'aria-hidden': 'true', text: '→' }), el('span', { class: 'crf-cell out', text: `${short(nameOf(id))}${r[0] > 1 ? ` ×${r[0]}` : ''}` }));
  }
  const short = (n) => n.replace(/^(Oak|Spruce|Birch) /, '').split(' ').map((w) => w.slice(0, 5)).join(' ');

  function craftTab() {
    const add = el('input', { class: 'crf-input', list: 'crf-items', placeholder: 'Add something to make (search)', 'aria-label': 'Add something to make' });
    const qty = el('input', { class: 'crf-input crf-qty', type: 'number', min: '1', value: '1', 'aria-label': 'How many', inputmode: 'numeric' });
    const tryAdd = () => {
      const t = add.value.trim().toLowerCase(); const id = BY_NAME.get(t) ?? (MAKEABLE.includes(t.replace(/\s+/g, '_')) ? t.replace(/\s+/g, '_') : null);
      if (!id) { add.setCustomValidity('Pick one from the list'); add.reportValidity(); return; }
      const n = Math.max(1, Math.round(Number(qty.value) || 1)); const had = st.wants.find((w) => w[0] === id);
      if (had) had[1] += n; else st.wants.push([id, n]);
      st.done = []; save(); draw();
    };
    add.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); tryAdd(); } });
    add.addEventListener('change', () => { if (BY_NAME.has(add.value.trim().toLowerCase())) tryAdd(); });
    const p = plan(st.wants, RECIPES, { keep: st.keep, ores: st.ores });
    const doneSet = new Set(st.done);
    const tick = (key, label) => el('input', { type: 'checkbox', checked: doneSet.has(key), 'aria-label': `Done: ${label}`, onchange: (e) => { if (e.target.checked) st.done.push(key); else st.done = st.done.filter((x) => x !== key); save(); e.target.closest('.crf-step')?.classList.toggle('done', e.target.checked); } });
    const isWanted = (id) => st.wants.some((w) => w[0] === id);
    const steps = p.steps.map((s) => {
      const key = `${s.how}:${s.item}`; const label = `${s.how === 'smelt' ? 'Smelt' : 'Craft'} ${nameOf(s.item)}`;
      const open = el('details', { class: 'crf-recipe' }, el('summary', { class: 'small', text: 'Recipe' }), grid(s.item));
      return el('div', { class: `crf-step ${s.how}${doneSet.has(key) ? ' done' : ''}` },
        el('label', { class: 'crf-step-main' }, tick(key, label),
          el('span', {}, el('strong', { text: s.how === 'smelt' ? `🔥 Smelt ${s.times} ${nameOf(s.from[0][0])}` : `🔨 Craft ${nameOf(s.item)} ×${s.times}` }),
            el('span', { class: 'small muted', text: s.how === 'smelt' ? ` → ${s.makes} ${nameOf(s.item)}` : ` → ${s.makes}${s.leftover ? ` (${s.leftover} left over)` : ''} · uses ${s.from.map(([x, k]) => `${k * s.times} ${nameOf(x)}`).join(', ')}` }))),
        el('div', { class: 'crf-step-side' }, s.how === 'craft' ? open : null,
          !isWanted(s.item) ? el('button', { type: 'button', class: 'chip crf-have', title: 'Don\'t break it down: you have them', text: 'I have these', onclick: () => { st.keep.push(s.item); save(); draw(); } }) : null));
    });
    return [
      el('div', { class: 'crf-add' }, add, qty, el('button', { type: 'button', class: 'btn primary', text: '＋ Add', onclick: tryAdd })),
      el('datalist', { id: 'crf-items' }, ...MAKEABLE.map((id) => el('option', { value: nameOf(id) }))),
      st.wants.length ? null : el('div', { class: 'chips' }, el('span', { class: 'small muted', text: 'Ideas:' }), ...IDEAS.map((id) => el('button', { type: 'button', class: 'chip', text: nameOf(id), onclick: () => { st.wants.push([id, 1]); save(); draw(); } }))),
      el('div', { class: 'crf-wants', role: 'list', 'aria-label': 'What you want to make' }, ...st.wants.map((w, i) => el('div', { class: 'crf-want', role: 'listitem' },
        el('span', { class: 'crf-want-name', text: nameOf(w[0]) }),
        el('div', { class: 'crf-stepper' },
          el('button', { type: 'button', class: 'icon-btn', 'aria-label': `Fewer ${nameOf(w[0])}`, text: '−', onclick: () => { w[1] = Math.max(1, w[1] - 1); st.done = []; save(); draw(); } }),
          el('input', { class: 'crf-input crf-qty', type: 'number', min: '1', value: w[1], 'aria-label': `How many ${nameOf(w[0])}`, onchange: (e) => { w[1] = Math.max(1, Math.round(Number(e.target.value) || 1)); st.done = []; save(); draw(); } }),
          el('button', { type: 'button', class: 'icon-btn', 'aria-label': `More ${nameOf(w[0])}`, text: '+', onclick: () => { w[1] += 1; st.done = []; save(); draw(); } })),
        el('button', { type: 'button', class: 'icon-btn', 'aria-label': `Remove ${nameOf(w[0])}`, text: '✕', onclick: () => { st.wants.splice(i, 1); st.done = []; save(); draw(); } })))),
      st.wants.length ? el('div', { class: 'cmd-checks crf-opts' },
        el('label', { class: `crf-opt${st.ores ? ' on' : ''}` }, el('input', { type: 'checkbox', checked: st.ores, onchange: (e) => { st.ores = e.target.checked; save(); draw(); } }), el('span', { text: 'Ingots from ore too (raw iron, gold, copper; ancient debris)' })),
        st.keep.length ? el('span', { class: 'small muted' }, `You have: ${st.keep.map(nameOf).join(', ')} `, el('button', { type: 'button', class: 'chip', text: 'Break them down again', onclick: () => { st.keep = []; save(); draw(); } })) : null) : null,
      st.wants.length ? el('section', { class: 'crf-gather', 'aria-label': 'What to gather' },
        el('h3', { text: '⛏️ Gather' }),
        el('ul', { class: 'crf-raw' }, ...p.raw.map(([id, n]) => el('li', {}, el('span', { text: nameOf(id) }), el('strong', { text: stacks(n) })))),
        p.smelts ? el('p', { class: 'small muted', text: `🔥 ${p.smelts} smelt${p.smelts === 1 ? '' : 's'}: ${p.fuel} coal (or charcoal) to fuel them, 8 each.` }) : null) : null,
      p.steps.length ? el('section', { class: 'crf-steps', 'aria-label': 'Steps' }, el('h3', { text: '📋 Steps, in order' }), ...steps,
        st.done.length ? el('button', { type: 'button', class: 'chip', text: '↺ Untick all', onclick: () => { st.done = []; save(); draw(); } }) : null) : null,
    ];
  }

  // ---------- ⚗️ Brewing ----------
  function brewTab() {
    const P = POTIONS.find((x) => x[0] === st.potion) ?? POTIONS[0];
    if (st.boost === 'long' && !P[3]) st.boost = ''; if (st.boost === 'strong' && !P[4]) st.boost = '';
    const r = brew(P[0], st.bottles, { boost: st.boost, form: st.form });
    const seg = (key, opts, label) => el('div', { class: 'segmented', role: 'group', 'aria-label': label }, ...opts.map(([val, n, off]) => el('button', { type: 'button', class: `seg${st[key] === val ? ' active' : ''}`, 'aria-pressed': String(st[key] === val), disabled: !!off, text: n, onclick: () => { st[key] = val; save(); draw(); } })));
    return [
      el('div', { class: 'crf-potions', role: 'radiogroup', 'aria-label': 'Potion' }, ...POTIONS.map((x) => el('button', { type: 'button', role: 'radio', 'aria-checked': String(x[0] === P[0]), class: `crf-potion${x[0] === P[0] ? ' on' : ''}`, onclick: () => { st.potion = x[0]; save(); draw(); } }, el('strong', { text: x[1] }), el('span', { class: 'small muted', text: x[5] })))),
      seg('boost', [['', 'Normal'], ['long', '⏱ Longer', !P[3]], ['strong', '⬆ Stronger (II)', !P[4]]], 'Strength'),
      seg('form', [['drink', '🧴 Drink'], ['splash', '💥 Splash'], ['lingering', '☁️ Lingering']], 'Form'),
      el('label', { class: 'crf-bottles' }, el('span', { class: 'small muted', text: 'Bottles' }), el('input', { class: 'crf-input crf-qty', type: 'number', min: '1', value: st.bottles, onchange: (e) => { st.bottles = Math.max(1, Math.round(Number(e.target.value) || 1)); save(); draw(); } }), el('span', { class: 'small muted', text: `${r.batches} batch${r.batches === 1 ? '' : 'es'} of 3` })),
      el('section', { class: 'crf-steps' }, el('h3', { text: '⚗️ At the brewing stand' }),
        el('ol', { class: 'crf-brew' }, ...r.steps.map((s, i) => el('li', {}, i === 0 ? el('span', { text: `Put 3 water bottles in the stand.` }) : el('span', {}, 'Add ', el('strong', { text: nameOf(s.add) }), ` → ${s.makes}`)))),
        el('p', { class: 'small muted', text: `Repeat for each batch. Blaze powder fuels the stand: ${r.fuel} for ${r.brews} brew${r.brews === 1 ? '' : 's'} (20 each).` })),
      el('section', { class: 'crf-gather' }, el('h3', { text: '🎒 Everything it takes' }),
        el('ul', { class: 'crf-raw' }, ...r.need.map(([id, n]) => el('li', {}, el('span', { text: nameOf(id) }), el('strong', { text: String(n) }))), el('li', {}, el('span', { text: 'Blaze Powder (fuel)' }), el('strong', { text: String(r.fuel) }))),
        el('p', { class: 'small muted', text: 'Glass bottles: 3 glass makes 3. Nether wart grows on soul sand; blaze powder comes from blaze rods (Nether fortresses).' })),
    ];
  }

  function draw() {
    root.replaceChildren(
      el('nav', { class: 'chips', role: 'tablist', 'aria-label': 'Crafting or brewing' }, ...[['craft', '🔨 Crafting'], ['brew', '⚗️ Brewing']].map(([id, n]) => el('button', { type: 'button', role: 'tab', 'aria-selected': String(st.tab === id), class: `chip${st.tab === id ? ' active' : ''}`, text: n, onclick: () => { st.tab = id; save(); draw(); } }))),
      ...(st.tab === 'brew' ? brewTab() : craftTab()).filter(Boolean));
  }
  draw();
}
