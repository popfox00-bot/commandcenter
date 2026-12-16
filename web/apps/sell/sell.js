// Sell (Productivity): list something on eBay, Amazon, Facebook Marketplace or Etsy. Type what it is: the catalog
// narrows it to the exact version (AirPods → Pro 2 (USB-C), 4 with ANC…) and fills in what it knows; you answer the
// rest (condition, storage, colour, what's included), pick where to sell, and the app writes the title, the
// description (Professional, Friendly or Brief; Rewrite for other wording), the item specifics and the disclosures
// a buyer should see, with that site's step-by-step guide. All on the phone: a built-in catalog and sentence patterns,
// no account, no AI service. Drafts are kept on this phone (and your other devices, with your layout).
import { css, el, fill, store } from '../../lib/dom.js';
import { icon } from '../../lib/icon.js';
import { record } from '../../lib/activity-mod.js';
import { scheduleLayoutSync } from '../../lib/layout-sync.js';
import { CATEGORIES } from './data/categories.js';
import { MARKETS, MARKET_IDS } from './markets.js';
import { search, productById, variantOf, kindOf, groupsOf, fieldsFor, prefill, listing, itemName, missing, newDraft, catalogSize, CATALOG } from './sell-core.js';

css(new URL('./sell.css', import.meta.url));
export const KEY = 'cc.sell';
const TONES = [['pro', 'Professional'], ['friendly', 'Friendly'], ['brief', 'Brief']];
const STEPS = [['item', 'Item'], ['details', 'Details'], ['site', 'Site'], ['listing', 'Listing']];

async function copyText(text, btn) {
  try { await navigator.clipboard.writeText(text); } catch {
    const t = el('textarea', { class: 'sl-hidden-copy' }); t.value = text; document.body.append(t); t.select(); try { document.execCommand('copy'); } catch { /* none */ } t.remove();
  }
  if (btn) { const was = btn.textContent; btn.textContent = '✓ Copied'; btn.classList.add('done'); setTimeout(() => { btn.textContent = was; btn.classList.remove('done'); }, 1400); }
}

export function mount(host) {
  const data = { drafts: [], ...(store.json(KEY, null) ?? {}) };
  let tab = 'new'; let draft = newDraft(); let step = 'item'; let query = ''; let pendingProduct = null; let manualKind = '';
  const root = el('div', { class: 'sl' }); host.append(root);
  let saveTimer = 0;
  const save = () => { clearTimeout(saveTimer); saveTimer = setTimeout(() => { store.set(KEY, JSON.stringify(data)); scheduleLayoutSync(); }, 300); };
  const keepDraft = () => {
    if (!draft.productId && !draft.kind) return;
    draft.at = Date.now(); const i = data.drafts.findIndex((d) => d.id === draft.id);
    if (i >= 0) data.drafts[i] = draft; else data.drafts.unshift(draft);
    data.drafts = data.drafts.slice(0, 60); save();
  };
  const product = () => (draft.productId ? productById(draft.productId) : null);
  const variant = () => variantOf(product(), draft.variantId);
  const generic = () => (draft.kind ? { id: `kind-${draft.kind}`, name: CATEGORIES.find((c) => c.id === draft.kind)?.name ?? 'Item', cat: draft.kind, generic: true, variants: [] } : null);
  const item = () => product() ?? generic();

  function draw() {
    const tabs = el('div', { class: 'segmented sl-tabs', role: 'tablist', 'data-sections': true, 'aria-label': 'Sell' },
      [['new', 'New listing'], ['drafts', `Drafts${data.drafts.length ? ` · ${data.drafts.length}` : ''}`], ['guides', 'Guides']].map(([id, t]) => el('button', { type: 'button', role: 'tab', class: `seg${tab === id ? ' active' : ''}`, 'aria-selected': String(tab === id), text: t, onclick: () => { tab = id; draw(); } })));
    fill(root, tabs, tab === 'drafts' ? draftsView() : tab === 'guides' ? guidesView() : newView());
  }

  // ---------- the steps ----------
  function stepper() {
    const at = STEPS.findIndex(([id]) => id === step);
    const can = (id) => id === 'item' || (item() && (id === 'details' || id === 'site' || (id === 'listing' && draft.market)));
    return el('ol', { class: 'sl-steps', 'aria-label': 'Steps' }, STEPS.map(([id, t], i) => el('li', { class: `${i < at ? 'done' : ''}${i === at ? ' on' : ''}` },
      el('button', { type: 'button', disabled: !can(id), 'aria-current': i === at ? 'step' : null, onclick: () => { step = id; draw(); } }, el('span', { class: 'sl-step-n', text: i < at ? '✓' : String(i + 1) }), el('span', { text: t })))));
  }
  function newView() {
    return el('div', { class: 'sl-new' }, stepper(), step === 'details' ? detailsView() : step === 'site' ? siteView() : step === 'listing' ? listingView() : itemView());
  }

  // ---- 1. what is it ----
  function itemView() {
    const input = el('input', { type: 'search', class: 'sl-search-in', value: query, placeholder: 'What are you selling? e.g. AirPods, PS5, Jordan 1', 'aria-label': 'What are you selling?', autocomplete: 'off', enterkeyhint: 'search' });
    const results = el('div', { class: 'sl-results', 'aria-live': 'polite' });
    const paint = () => {
      query = input.value; const found = query.trim() ? search(query) : [];
      if (pendingProduct) { fill(results, whichOne(pendingProduct.product, pendingProduct.narrow)); return; }
      fill(results,
        query.trim() && !found.length ? el('p', { class: 'muted small', text: 'Not in the catalog: choose what kind of thing it is below, and fill in the details yourself.' }) : null,
        found.length ? el('ul', { class: 'sl-hits', role: 'list' }, found.map((r) => el('li', {}, el('button', { type: 'button', class: 'sl-hit', onclick: () => choose(r) },
          el('span', { class: 'sl-hit-name', text: r.variant ? itemName(r.product, r.variant, {}) : r.product.name }),
          el('span', { class: 'sl-hit-sub', text: [r.product.brand, kindOf(r.product, r.variant).name, r.variant ? (r.variant.year ? String(r.variant.year) : '') : r.product.generic ? 'any' : `${r.product.variants.length} versions`].filter(Boolean).join(' · ') }),
          el('span', { class: 'sl-hit-go', 'aria-hidden': 'true', text: '›' }))))) : null);
    };
    input.addEventListener('input', paint);
    const kindSel = el('select', { 'aria-label': 'What kind of thing', onchange: () => { if (!kindSel.value) return; startDraft({ kind: kindSel.value }); } },
      el('option', { value: '', text: 'Choose a kind…' }), ...[...new Set(CATEGORIES.map((c) => c.group))].map((g) => el('optgroup', { label: g }, CATEGORIES.filter((c) => c.group === g).map((c) => el('option', { value: c.id, text: c.name, selected: manualKind === c.id })))));
    const view = el('section', { class: 'card sl-card', 'aria-label': 'What are you selling' },
      el('h2', { class: 'sl-h', text: 'What are you selling?' }),
      el('div', { class: 'sl-search' }, el('span', { class: 'sl-search-ic', 'aria-hidden': 'true' }, icon('search', { size: 18 })), input),
      results,
      el('div', { class: 'sl-manual' }, el('span', { class: 'small muted', text: 'Not finding it?' }), kindSel),
      el('p', { class: 'small muted sl-foot', text: `${catalogSize().toLocaleString('en-US')} products and versions built in, from phones to sneakers. Everything is written on this phone.` }));
    paint(); setTimeout(() => { if (!pendingProduct) input.focus(); }, 30);
    return view;
  }
  function choose(r) {
    if (r.variant) { startDraft({ productId: r.product.id, variantId: r.variant.id }); return; }
    pendingProduct = { product: r.product, narrow: r.narrow ?? [] }; draw();
  }
  /** Which version: chips by group, the ones that match what you typed first, each with how to tell. */
  function whichOne(p, narrow = []) {
    const groups = groupsOf(p);
    const tip = el('p', { class: 'small sl-tell', 'aria-live': 'polite', text: p.tell ? `How to tell: ${p.tell}` : '' });
    const chip = (v) => el('button', { type: 'button', class: `sl-chip${narrow.includes(v) ? ' match' : ''}`, title: v.tell ?? '', onclick: () => { pendingProduct = null; startDraft({ productId: p.id, variantId: v.id }); }, onfocus: () => { if (v.tell) tip.textContent = `${v.short}: ${v.tell}`; }, onmouseenter: () => { if (v.tell) tip.textContent = `${v.short}: ${v.tell}`; } }, v.short ?? v.name);
    return el('div', { class: 'sl-which' },
      el('div', { class: 'sl-which-head' }, el('h3', { text: p.ask ?? `Which ${p.name}?` }), el('button', { type: 'button', class: 'btn small-btn ghost', text: '‹ Back', onclick: () => { pendingProduct = null; draw(); } })),
      narrow.length ? el('div', { class: 'sl-group' }, el('p', { class: 'sl-group-name', text: 'Matching what you typed' }), el('div', { class: 'sl-chips' }, narrow.map(chip))) : null,
      groups.map((g) => el('div', { class: 'sl-group' }, g.name ? el('p', { class: 'sl-group-name', text: g.name }) : null, el('div', { class: 'sl-chips' }, g.variants.map(chip)))),
      tip, el('button', { type: 'button', class: 'btn small-btn ghost', text: 'Not sure / another version', onclick: () => { pendingProduct = null; startDraft({ kind: p.cat, values: { brand: p.brand } }); } }));
  }
  function startDraft({ productId = '', variantId = '', kind = '', values = {} }) {
    draft = newDraft(); draft.productId = productId; draft.variantId = variantId; draft.kind = productId ? '' : kind; manualKind = kind;
    const p = productById(productId); const v = variantOf(p, variantId);
    draft.values = { ...prefill(p, v), ...values };
    draft.market = kindOf(p ?? { cat: kind }, v).markets?.[0] ?? 'ebay';
    step = 'details'; keepDraft(); record('sell:start'); draw(); window.scrollTo?.(0, 0);
  }

  // ---- 2. details ----
  function field(f) {
    const val = draft.values[f.k]; const id = `sl-f-${f.k}`;
    const set = (v) => { draft.values[f.k] = v; keepDraft(); paintNeed(); };
    let input;
    if (f.type === 'select') {
      input = el('select', { id }, el('option', { value: '', text: f.req ? 'Choose…' : '—' }), f.options.map((o) => { const [v, t] = Array.isArray(o) ? o : [o, o]; return el('option', { value: v, text: t, selected: val === v }); }));
      input.addEventListener('change', () => set(input.value));
    } else if (f.type === 'toggle') {
      input = el('input', { id, type: 'checkbox', checked: !!val }); input.addEventListener('change', () => set(input.checked));
      return el('label', { class: 'sl-toggle' }, input, el('span', { text: f.label }), f.help ? el('span', { class: 'small muted', text: ` · ${f.help}` }) : null);
    } else if (f.type === 'checks') {
      const now = new Set(val ?? []);
      return el('fieldset', { class: 'sl-checks' }, el('legend', { text: f.label }), f.options.map((o) => { const c = el('input', { type: 'checkbox', checked: now.has(o) }); c.addEventListener('change', () => { if (c.checked) now.add(o); else now.delete(o); set([...now]); }); return el('label', { class: 'sl-check' }, c, el('span', { text: o })); }));
    } else {
      input = el('input', { id, type: f.type === 'number' ? 'number' : 'text', inputmode: f.type === 'number' ? 'numeric' : null, value: val ?? '', placeholder: f.help ?? '' });
      input.addEventListener('input', () => set(input.value.trim()));
    }
    return el('div', { class: `field sl-field${f.type === 'text' && /flaws|measure|games|band|attachments|lens/.test(f.k) ? ' wide' : ''}` }, el('label', { for: id }, f.label, f.req ? el('span', { class: 'sl-req', 'aria-label': 'required', text: ' *' }) : null, f.unit ? el('span', { class: 'muted', text: ` (${f.unit})` }) : null), input, f.help && f.type === 'select' ? el('span', { class: 'small muted', text: f.help }) : null);
  }
  let paintNeed = () => {};
  function detailsView() {
    const p = item(); const v = variant(); if (!p) { step = 'item'; return itemView(); }
    const fields = fieldsFor(p, v); const kind = kindOf(p, v);
    const known = Object.entries(v?.specs ?? {}).filter(([, x]) => x);
    const need = el('p', { class: 'small sl-need', role: 'status' });
    paintNeed = () => { const m = missing(fields, draft.values); need.textContent = m.length ? `Still needed: ${m.map((f) => f.label).join(', ')}` : 'All set.'; need.classList.toggle('ok', !m.length); };
    const view = el('section', { class: 'card sl-card', 'aria-label': 'Details' },
      el('div', { class: 'sl-item-head' },
        el('div', {}, el('p', { class: 'sl-kicker', text: kind.name }), el('h2', { class: 'sl-h', text: product() && v ? itemName(p, v, draft.values) : p.name }), v?.year ? el('p', { class: 'small muted', text: `Released ${v.year}` }) : null),
        el('button', { type: 'button', class: 'btn small-btn ghost', text: 'Change item', onclick: () => { step = 'item'; draw(); } })),
      known.length ? el('div', { class: 'sl-known' }, el('p', { class: 'sl-known-h', text: 'Filled in for you' }), el('dl', {}, known.map(([k, x]) => [el('dt', { text: k }), el('dd', { text: x })]))) : null,
      v?.hl?.length ? el('ul', { class: 'sl-hl' }, v.hl.map((h) => el('li', { text: h }))) : null,
      el('div', { class: 'sl-form' }, fields.map(field)),
      need,
      el('div', { class: 'sl-actions' }, el('button', { type: 'button', class: 'btn primary', text: 'Next: where to sell ›', onclick: () => { step = 'site'; draw(); window.scrollTo?.(0, 0); } })));
    paintNeed();
    return view;
  }

  // ---- 3. where ----
  function siteView() {
    const p = item(); const v = variant(); const kind = kindOf(p, v);
    return el('section', { class: 'card sl-card', 'aria-label': 'Where to sell' },
      el('h2', { class: 'sl-h', text: 'Where to sell it' }),
      el('div', { class: 'sl-sites' }, MARKET_IDS.map((id) => {
        const M = MARKETS[id]; const best = kind.markets?.[0] === id;
        const fits = id !== 'etsy' || M.fits(kind.id, draft.values); const noParts = id === 'amazon' && draft.values.condition === 'parts';
        return el('button', { type: 'button', class: `sl-site sl-m-${id}${draft.market === id ? ' on' : ''}${!fits || noParts ? ' meh' : ''}`, 'aria-pressed': String(draft.market === id), onclick: () => { draft.market = id; keepDraft(); step = 'listing'; draw(); window.scrollTo?.(0, 0); } },
          el('span', { class: 'sl-site-name', text: M.name }),
          best ? el('span', { class: 'sl-badge', text: 'Best fit' }) : null,
          el('span', { class: 'sl-site-blurb', text: M.blurb }),
          !fits ? el('span', { class: 'sl-site-warn', text: 'Etsy takes only handmade, vintage (20+ years) and craft supplies.' }) : noParts ? el('span', { class: 'sl-site-warn', text: 'Amazon doesn\'t allow items for parts.' }) : null);
      })));
  }

  // ---- 4. the listing ----
  function listingView() {
    const p = item(); const v = variant(); const M = MARKETS[draft.market] ?? MARKETS.ebay;
    const L = listing({ product: p, variant: v, values: draft.values, market: M.id, tone: draft.tone, seed: draft.seed });
    const edits = (draft.edits ??= {})[M.id] ?? {};
    const box = (labelText, text, { rows = 1, max = 0, key }) => {
      const ta = el('textarea', { class: `sl-out${rows === 1 ? ' sl-out-title' : ''}`, rows: String(rows === 1 ? 2 : rows), 'aria-label': labelText });
      ta.value = edits[key] ?? text;
      const count = el('span', { class: 'sl-count' });
      const paint = () => { count.textContent = max ? `${ta.value.length} / ${max}` : `${ta.value.length} characters`; count.classList.toggle('over', !!max && ta.value.length > max); };
      ta.addEventListener('input', () => { (draft.edits[M.id] ??= {})[key] = ta.value; keepDraft(); paint(); }); paint();
      const copy = el('button', { type: 'button', class: 'btn small-btn sl-copy', 'aria-label': `Copy the ${labelText.toLowerCase()}`, onclick: (e) => copyText(ta.value, e.currentTarget) }, 'Copy');
      return el('div', { class: 'sl-block' }, el('div', { class: 'sl-block-head' }, el('h3', { text: labelText }), count, copy), ta);
    };
    const specText = L.specifics.map(([k, x]) => `${k}: ${x}`).join('\n');
    const tones = el('div', { class: 'segmented sl-tones', role: 'radiogroup', 'aria-label': 'Tone' }, TONES.map(([id, t]) => el('button', { type: 'button', role: 'radio', class: `seg${draft.tone === id ? ' active' : ''}`, 'aria-checked': String(draft.tone === id), text: t, onclick: () => { draft.tone = id; delete draft.edits[M.id]; keepDraft(); draw(); } })));
    const done = (draft.done ??= {})[M.id] ??= [];
    return el('div', { class: `sl-listing sl-m-${M.id}` },
      el('header', { class: 'sl-band' },
        el('div', {}, el('p', { class: 'sl-band-kicker', text: 'Listing for' }), el('h2', { text: M.name })),
        el('div', { class: 'sl-band-switch', role: 'group', 'aria-label': 'Site' }, MARKET_IDS.map((id) => el('button', { type: 'button', class: `sl-dot sl-m-${id}${id === M.id ? ' on' : ''}`, 'aria-label': MARKETS[id].name, 'aria-pressed': String(id === M.id), title: MARKETS[id].name, text: MARKETS[id].short, onclick: () => { draft.market = id; keepDraft(); draw(); } })))),
      L.warnings.length ? el('div', { class: 'sl-warn', role: 'alert' }, L.warnings.map((w) => el('p', { text: w }))) : null,
      el('section', { class: 'card sl-card' },
        el('div', { class: 'sl-gen-head' }, tones, el('button', { type: 'button', class: 'btn small-btn', onclick: () => { draft.seed = (draft.seed ?? 0) + 1; delete draft.edits[M.id]; keepDraft(); record('sell:rewrite'); draw(); } }, icon('sparkles', { size: 14 }), ' Rewrite')),
        box('Title', L.title, { max: M.titleMax, key: 'title' }),
        el('div', { class: 'sl-cond' }, el('span', { class: 'small muted', text: `Condition on ${M.short}` }), el('strong', { text: L.condition || '—' })),
        M.id === 'amazon' ? box('Condition note', L.description, { rows: 6, max: M.descMax, key: 'description' }) : box('Description', L.description, { rows: 14, key: 'description' }),
        M.specifics || M.id === 'ebay' ? el('div', { class: 'sl-block' }, el('div', { class: 'sl-block-head' }, el('h3', { text: M.id === 'etsy' ? 'Attributes' : 'Item specifics' }), el('button', { type: 'button', class: 'btn small-btn sl-copy', 'aria-label': 'Copy the item specifics', onclick: (e) => copyText(specText, e.currentTarget) }, 'Copy')),
          el('dl', { class: 'sl-specs' }, L.specifics.map(([k, x]) => [el('dt', { text: k }), el('dd', {}, el('span', { text: x }), el('button', { type: 'button', class: 'sl-mini', 'aria-label': `Copy ${k}`, text: '⧉', onclick: (e) => copyText(x, e.currentTarget) }))]))) : null,
        L.tags.length ? el('div', { class: 'sl-block' }, el('div', { class: 'sl-block-head' }, el('h3', { text: `Tags (${L.tags.length} of 13)` }), el('button', { type: 'button', class: 'btn small-btn sl-copy', 'aria-label': 'Copy the tags', onclick: (e) => copyText(L.tags.join(', '), e.currentTarget) }, 'Copy')), el('div', { class: 'sl-tags' }, L.tags.map((t) => el('span', { class: 'sl-tag', text: t })))) : null,
        L.disclosures.length ? el('div', { class: 'sl-block sl-disc' }, el('h3', { text: 'Disclosures (in the description)' }), el('ul', {}, L.disclosures.map((d) => el('li', { text: d })))) : null,
        el('a', { class: 'btn sl-sold', href: M.soldUrl(L.searchText), target: '_blank', rel: 'noopener noreferrer' }, icon('search', { size: 14 }), M.id === 'ebay' ? ' Check sold prices on eBay' : ` See similar on ${M.short}`)),
      el('section', { class: 'card sl-card sl-guide', 'aria-label': `${M.name}: step by step` },
        el('h3', { text: `${M.name}: step by step` }),
        el('ol', { class: 'sl-guide-steps' }, M.steps.map(([h, t], i) => { const c = el('input', { type: 'checkbox', checked: done.includes(i), 'aria-label': `Done: ${h}` }); c.addEventListener('change', () => { const s = new Set(draft.done[M.id]); if (c.checked) s.add(i); else s.delete(i); draft.done[M.id] = [...s]; keepDraft(); c.closest('li').classList.toggle('ticked', c.checked); }); return el('li', { class: done.includes(i) ? 'ticked' : '' }, el('label', {}, c, el('span', { class: 'sl-gs' }, el('strong', { text: h }), el('span', { text: t })))); })),
        el('ul', { class: 'sl-tips' }, M.tips.map((t) => el('li', { text: t })))),
      el('div', { class: 'sl-actions' }, el('button', { type: 'button', class: 'btn ghost', text: '‹ Details', onclick: () => { step = 'details'; draw(); } }), el('button', { type: 'button', class: 'btn', text: 'New listing', onclick: () => { draft = newDraft(); step = 'item'; query = ''; draw(); } })));
  }

  // ---------- drafts ----------
  function draftsView() {
    if (!data.drafts.length) return el('section', { class: 'card sl-card' }, el('p', { class: 'muted', text: 'No drafts yet: start a listing and it\'s kept here.' }));
    return el('section', { class: 'card sl-card', 'aria-label': 'Drafts' }, el('h2', { class: 'sl-h', text: 'Drafts' }),
      el('ul', { class: 'sl-drafts' }, data.drafts.map((d) => {
        const p = productById(d.productId); const v = variantOf(p, d.variantId); const name = p && v ? itemName(p, v, d.values) : itemName(null, null, d.values) || CATEGORIES.find((c) => c.id === d.kind)?.name || 'Item';
        return el('li', { class: `sl-draft sl-m-${d.market}` },
          el('button', { type: 'button', class: 'sl-draft-open', onclick: () => { draft = d; step = d.market ? 'listing' : 'details'; tab = 'new'; draw(); } },
            el('span', { class: 'sl-draft-name', text: name }), el('span', { class: 'small muted', text: `${MARKETS[d.market]?.name ?? ''} · ${new Date(d.at).toLocaleDateString([], { month: 'short', day: 'numeric' })}` })),
          el('button', { type: 'button', class: 'icon-btn', 'aria-label': `Delete the draft: ${name}`, text: '✕', onclick: () => { if (!confirm(`Delete the draft "${name}"?`)) return; data.drafts = data.drafts.filter((x) => x !== d); save(); draw(); } }));
      })));
  }
  // ---------- guides ----------
  function guidesView() {
    return el('div', { class: 'sl-guides' }, MARKET_IDS.map((id) => { const M = MARKETS[id]; return el('details', { class: `card sl-card sl-gcard sl-m-${id}` },
      el('summary', {}, el('span', { class: 'sl-gname', text: M.name }), el('span', { class: 'small muted', text: M.blurb })),
      el('ol', { class: 'sl-guide-steps plain' }, M.steps.map(([h, t]) => el('li', {}, el('span', { class: 'sl-gs' }, el('strong', { text: h }), el('span', { text: t }))))),
      M.rule ? el('p', { class: 'small sl-rule', text: M.rule }) : null,
      el('ul', { class: 'sl-tips' }, M.tips.map((t) => el('li', { text: t })))); }));
  }

  draw();
  return () => { clearTimeout(saveTimer); store.set(KEY, JSON.stringify(data)); };
}
export { CATALOG };
