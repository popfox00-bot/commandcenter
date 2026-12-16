// Sell: finding the item, the details it needs, and the listing written for each site, all on the phone (no service,
// no AI: a catalog and sentence patterns). search() narrows what you typed to a product and its exact version;
// fieldsFor() is what to ask; listing() writes the title, description, item specifics, disclosures and tags.
import { APPLE } from './data/catalog-apple.js';
import { TECH } from './data/catalog-tech.js';
import { LIFE } from './data/catalog-life.js';
import { CATEGORY, CONDITIONS } from './data/categories.js';
import { MARKETS } from './markets.js';

export const CATALOG = [...APPLE, ...TECH, ...LIFE];
export const productById = (id) => CATALOG.find((p) => p.id === id) ?? null;
export const variantOf = (p, id) => p?.variants.find((v) => v.id === id) ?? null;
export const kindOf = (p, v) => CATEGORY[v?.cat ?? p?.cat] ?? CATEGORY.other;
/** How many things the catalog knows (every version of every product). */
export const catalogSize = () => CATALOG.reduce((n, p) => n + (p.generic ? 0 : p.variants.length), 0);

// ---- search ----
export const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\+/g, ' plus ').replace(/["”]/g, ' ').replace(/[^a-z0-9.]+/g, ' ').replace(/\s+/g, ' ').trim();
const words = (s) => norm(s).split(' ').filter(Boolean);
function near(a, b) { // (one letter off, for words of 4 or more)
  if (Math.abs(a.length - b.length) > 1 || a.length < 4) return false;
  let i = 0; let j = 0; let miss = 0;
  while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++miss > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } }
  return miss + (a.length - i) + (b.length - j) <= 1;
}
const hit = (t, ws) => ws.some((w) => w === t || (/[a-z]/.test(t) && /\d/.test(t) && t.length >= 3 && w.endsWith(t)) || (!/^\d/.test(t) && w.startsWith(t)) || (/^\d+$/.test(t) && w.replace(/[^0-9]/g, '') === t && /^\d/.test(w)) || near(t, w));
const productText = (p) => [p.name, p.brand, ...(p.aliases ?? [])].join(' ');
const ownText = (v) => `${v.name} ${v.short ?? ''} ${v.group ?? ''} ${v.specs?.Brand ?? ''}`;
// (A version is matched by its own words and the product's, but not by alias words that name only some versions:
// "macbook air" is an alias of Mac, yet "air" mustn't match a MacBook Pro.)
const baseWords = new WeakMap();
function productBase(p) {
  if (baseWords.has(p)) return baseWords.get(p);
  const own = p.variants.map((v) => words(ownText(v))); const in1 = (ws, w) => ws.some((x) => x === w || (w.length >= 3 && /\d/.test(w) && x.endsWith(w)));
  const some = (w) => own.some((ws) => in1(ws, w)) && !own.every((ws) => in1(ws, w));
  const ws = [...new Set([...words(`${p.name} ${p.brand}`), ...words((p.aliases ?? []).join(' ')).filter((w) => !some(w))])];
  baseWords.set(p, ws); return ws;
}
const variantWords = (p, v) => [...productBase(p), ...words(ownText(v))];
// (Words that say nothing about which one: "used", "my", "for sale"…)
const FILLER = new Set(['used', 'my', 'a', 'an', 'the', 'for', 'sale', 'selling', 'sell', 'new', 'old', 'good', 'condition', 'with', 'and', 'in']);

/**
 * What you typed → the best matches, the closest first: [{ product, variant (when what you typed says which one,
 * e.g. "airpods pro 2"; else null: ask), score }]. Up to `limit`.
 */
export function search(query, { limit = 8, slack = false } = {}) {
  const q = words(query).filter((t) => !FILLER.has(t)); if (!q.length) return [];
  const out = [];
  for (const p of CATALOG) {
    const pw = words(productText(p)); const pScore = q.filter((t) => hit(t, pw)).length;
    let best = []; let bestScore = 0;
    for (const v of p.variants) {
      if (p.generic) continue;
      const vw = variantWords(p, v); const s = q.filter((t) => hit(t, vw)).length;
      if (s > bestScore) { bestScore = s; best = [v]; } else if (s === bestScore && s > 0) best.push(v);
    }
    const all = (s) => s === q.length || (slack && q.length >= 3 && s >= q.length - 1);
    // (Exactly this version: what you typed says more than the product does.)
    const exact = (v) => { const vs = words(`${v.short} ${v.name}`); return q.every((t) => hit(t, [...vs, ...pw])) && words(v.short ?? '').every((t) => q.some((x) => x === t || t.startsWith(x))); };
    if (bestScore > pScore && all(bestScore)) {
      const sure = best.filter(exact);
      for (const v of (sure.length === 1 ? sure : best).slice(0, 6)) out.push({ product: p, variant: v, score: bestScore + (sure.includes(v) ? 0.6 : 0) + (v.year ?? 0) / 1e5 });
    } else if (pScore && all(pScore)) {
      // (The versions that match everything typed, shown first when it asks which one: "jordan 1" → the Jordan 1s.)
      let narrow = p.generic ? [] : p.variants.filter((v) => q.every((t) => hit(t, variantWords(p, v))));
      if (narrow.length === p.variants.length) narrow = [];
      out.push({ product: p, variant: p.variants.length === 1 ? p.variants[0] : narrow.length === 1 ? narrow[0] : null, narrow, score: pScore + (p.generic ? -0.4 : 0) + (words(p.name).join(' ') === q.join(' ') ? 0.5 : 0) });
    }
  }
  if (!out.length && !slack && q.length >= 3) return search(query, { limit, slack: true });
  return out.sort((a, b) => b.score - a.score).slice(0, limit);
}

/** The versions of a product in groups (e.g. iPhone 15, iPhone 14…): [{ name, variants }], or one group. */
export function groupsOf(p) {
  const groups = []; for (const v of p.variants) { const g = v.group ?? ''; let e = groups.find((x) => x.name === g); if (!e) groups.push(e = { name: g, variants: [] }); e.variants.push(v); }
  return groups;
}

// ---- the details ----
/** What to ask for this product: its kind's fields, with the choices this version comes in. */
export function fieldsFor(p, v) {
  const kind = kindOf(p, v); const opts = v?.opts ?? {};
  let fields = kind.fields.map((f) => {
    const list = opts[f.k];
    if (Array.isArray(list) && list.length) return { ...f, type: 'select', options: [...list, ...(f.k === 'color' ? ['Other'] : [])] };
    return f;
  });
  // (A general entry ("Clothing (any brand)"): ask the brand and what it is, when the kind doesn't already.)
  if (p?.generic || !p) {
    const add = [];
    if (!fields.some((f) => f.k === 'brand') && !['cards', 'books', 'handmade', 'videogame', 'lego'].includes(kind.id)) add.push({ k: 'brand', label: 'Brand', type: 'text', spec: 'Brand' });
    if (!fields.some((f) => ['model', 'title', 'card', 'what'].includes(f.k))) add.push({ k: 'model', label: 'What it is (name / model)', type: 'text', req: true, spec: 'Model' });
    fields = [fields[0], ...add, ...fields.slice(1)];
  }
  return fields;
}
/** Values filled in for you (from the catalog) when a version is picked. */
export function prefill(p, v) {
  const out = {}; const opts = v?.opts ?? {};
  for (const [k, list] of Object.entries(opts)) if (Array.isArray(list) && list.length === 1) out[k] = list[0];
  return out;
}
/** Fields still empty that a listing needs. */
export const missing = (fields, values) => fields.filter((f) => f.req && (values[f.k] == null || values[f.k] === '' || (Array.isArray(values[f.k]) && !values[f.k].length)));

// ---- writing ----
const label = (f, val) => { const o = (f.options ?? []).find((x) => (Array.isArray(x) ? x[0] : x) === val); return Array.isArray(o) ? o[1] : val; };
const pick = (list, seed, salt = 0) => list[Math.abs((seed * 31 + salt * 17) % list.length)];
const sentence = (s) => { const t = String(s ?? '').trim(); return t ? (/[.!?)]$/.test(t) ? t : `${t}.`) : ''; };
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const list = (items) => (items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`);
const CONDITION_WORDS = {
  new: ['brand new and factory sealed', 'new in its sealed box', 'brand new, still sealed'],
  openbox: ['new: opened but never used', 'new and unused (the box has been opened)', 'open box and unused'],
  likenew: ['in like-new condition, with no real signs of use', 'in excellent, like-new condition', 'barely used and in like-new shape'],
  good: ['in good used condition, with light signs of normal use', 'in good condition, with minor cosmetic wear', 'gently used and in good working order'],
  fair: ['in fair condition, with visible wear', 'well used, with noticeable cosmetic wear', 'in fair shape: it shows its use'],
  parts: ['for parts or repair', 'not working, sold for parts or repair', 'for parts only'],
};

/** The item's full name: the version's, or what you typed for a general one. */
export function itemName(p, v, values) {
  // (A card or a game: its own name, not the catalog's.)
  const kind = kindOf(p, v).id;
  if (kind === 'cards' && values.card) return `${values.game && values.game !== 'Other' ? `${values.game} ` : ''}${values.card}`;
  if (kind === 'videogame' && values.title) return `${values.title}${values.platform ? ` (${values.platform})` : ''}`;
  if (kind === 'books' && values.title) return values.title;
  if (!p || p.generic || !v) return [values.brand, values.model || values.title || values.card || values.what].filter(Boolean).join(' ').trim() || values.title || 'Item';
  const name = v.name; const brandName = v.specs?.Brand ?? p.brand;
  return brandName && !norm(name).startsWith(norm(brandName)) ? `${brandName} ${name}` : name;
}

/** Item specifics: [[name, value]] (the catalog's, then what you said). */
export function specificsOf(p, v, values, fields, market = 'ebay') {
  const out = new Map();
  const brandName = values.brand || v?.specs?.Brand || p?.brand; if (brandName) out.set('Brand', brandName);
  if (v && !p?.generic) out.set('Model', v.specs?.Model ?? v.name);
  for (const [k, val] of Object.entries(v?.specs ?? {})) if (val && k !== 'Brand') out.set(k, val);
  for (const f of fields) { const val = values[f.k]; if (!f.spec || val == null || val === '' || val === 'Other') continue; out.set(f.spec, Array.isArray(val) ? val.join(', ') : label(f, val)); }
  if (v?.year) out.set('Release Year', String(v.year));
  const c = values.condition; if (c) out.set('Condition', MARKETS[market]?.cond[c] || label(fields.find((f) => f.k === 'condition') ?? { options: CONDITIONS }, c));
  return [...out];
}

/** The disclosures for this item: [sentence]. */
export function disclosuresOf(p, v, values) {
  const kind = kindOf(p, v); const out = [];
  for (const d of kind.disclose ?? []) { try { const s = d(values, p, v); if (s) out.push(s); } catch { /* that one */ } }
  for (const s of p?.disclose ?? []) out.push(s);
  return [...new Set(out)];
}

/** A title of at most `max` characters: the name first, then what buyers search for, in order, while it fits. */
export function titleFor(p, v, values, max = 80) {
  const name = itemName(p, v, values); const kind = kindOf(p, v).id;
  const extras = [];
  const add = (s) => { if (s && !norm(name + ' ' + extras.join(' ')).includes(norm(s))) extras.push(s); };
  if (values.condition === 'new') add('New Sealed'); else if (values.condition === 'openbox') add('Open Box');
  if (kind === 'sneakers') { add(values.dept && values.size ? `${values.dept.replace(/ \(.+\)/, '')} Size ${values.size}` : values.size ? `Size ${values.size}` : ''); add(values.colorway); add(values.sku); }
  if (kind === 'clothing') { add(values.size ? `Size ${values.size}` : ''); add(values.dept); add(values.color); add(values.tags === 'New with tags' ? 'NWT' : ''); }
  add(values.storage); add(values.ram ? `${values.ram} RAM` : '');
  if (values.carrier === 'Unlocked') add('Unlocked'); else if (values.carrier && values.carrier !== 'Other carrier') add(values.carrier);
  add(values.connect && values.connect !== 'Wi-Fi' && values.connect !== 'GPS' ? values.connect : '');
  add(values.size && !['sneakers', 'clothing'].includes(kind) ? values.size : '');
  add(values.color && values.color !== 'Other' && kind !== 'clothing' ? values.color : '');
  if (kind === 'cards') { add(values.set); add(values.number ? `#${values.number}` : ''); add(values.graded && values.graded !== 'Raw (ungraded)' ? `${values.graded} ${values.grade ?? ''}`.trim() : ''); add(values.foil); }
  if (kind === 'lego') { add(values.setno); add(values.complete === 'Sealed' ? 'Sealed' : values.complete === '100% complete' ? 'Complete' : ''); }
  if (kind === 'books') { add(values.author); add(values.format); add(values.edition); }
  if (kind === 'jewelry') { add(values.metal); add(values.stone); }
  if (kind === 'handmade') { add(values.madeby === 'vintage' ? `Vintage${values.era ? ` ${values.era}` : ''}` : values.madeby === 'me' ? 'Handmade' : ''); add(values.material); }
  if (kind === 'console' && values.controllers && values.controllers !== 'None') add(`${values.controllers} Controller${values.controllers === '1' ? '' : 's'}`);
  if (kind === 'tools') add(values.kit === 'Tool only (bare)' ? 'Tool Only' : values.kit ? 'Kit' : '');
  if ((values.included ?? []).includes('Original box') && values.condition !== 'new') add('w/ Box');
  if (values.condition === 'parts') add('For Parts / Repair');
  let title = name;
  if (title.length > max) title = title.slice(0, max).replace(/\s+\S*$/, '');
  for (const e of extras) if (`${title} ${e}`.length <= max) title = `${title} ${e}`;
  return title;
}

/** Tags for Etsy (up to 13, 20 characters each). */
export function tagsFor(p, v, values) {
  const kind = kindOf(p, v); const raw = [itemName(p, v, values), values.brand, p?.name, kind.name, values.material, values.color, values.era, values.madeby === 'vintage' ? 'vintage' : values.madeby === 'me' ? 'handmade' : '', values.style, ...(v?.hl ?? []).slice(0, 2)];
  const tags = []; for (const r of raw) { const t = norm(r).replace(/\./g, ''); if (!t) continue; let cut = t; if (t.length > 20) { cut = ''; for (const w of t.split(' ')) { if (`${cut} ${w}`.trim().length > 20) break; cut = `${cut} ${w}`.trim(); } } if (cut && !tags.includes(cut)) tags.push(cut); }
  return tags.slice(0, 13);
}

/**
 * The listing for `market` in `tone` ('pro', 'friendly' or 'brief'); `seed` picks the wording (Rewrite changes it).
 * → { title, description, conditionNote, specifics, disclosures, tags, condition (the site's word), warnings }.
 */
export function listing({ product: p, variant: v, values = {}, market = 'ebay', tone = 'pro', seed = 0 }) {
  const M = MARKETS[market] ?? MARKETS.ebay; const kind = kindOf(p, v); const fields = fieldsFor(p, v);
  const name = itemName(p, v, values); const cond = values.condition ?? 'good';
  const condWords = pick(CONDITION_WORDS[cond] ?? CONDITION_WORDS.good, seed, 1);
  const disclosures = disclosuresOf(p, v, values);
  const specifics = specificsOf(p, v, values, fields, market);
  const included = values.included ?? [];
  const highlights = [...(v?.hl ?? [])];
  for (const k of ['storage', 'ram', 'size', 'connect', 'material', 'color']) { const f = fields.find((x) => x.k === k); if (f && values[k] && values[k] !== 'Other') highlights.push(`${f.label.replace(/ \(.+\)/, '')}: ${label(f, values[k])}`); }
  const flaws = values.flaws ? sentence(cap(values.flaws)) : '';
  const testedLine = values.tested && cond !== 'parts' ? pick(['Fully tested and working.', 'Tested: everything works as it should.', 'Tested and in full working order.'], seed, 2) : '';
  const conditionLine = sentence(`${tone === 'friendly' ? 'It\'s' : 'This one is'} ${condWords}`) + (flaws ? ` ${flaws}` : cond === 'likenew' || cond === 'new' || cond === 'openbox' ? '' : ' Please see the photos for the details.');
  const includedLine = included.length ? `${pick(['Included:', 'What you get:', 'Comes with:'], seed, 3)} ${list([name.split(' ').length > 4 ? 'the item' : name, ...included.map((s) => s.toLowerCase().replace(/^original /, 'the original '))])}.` : `${pick(['Included: only the item shown.', 'Comes with the item shown only.', 'What you see is what you get: just the item.'], seed, 3)}`;
  const intro = tone === 'friendly'
    ? pick([`Selling my ${name}.`, `Up for grabs: my ${name}.`, `Letting go of my ${name}.`], seed, 4)
    : tone === 'brief' ? `${name}.` : pick([`For sale: ${name}.`, `You're looking at ${/^[aeiou]/i.test(name) ? 'an' : 'a'} ${name}.`, `Offered here: ${name}.`], seed, 4);
  const why = v?.year && kind.id !== 'clothing' && tone !== 'brief' && v.year > 2000 ? ` ${pick([`Released in ${v.year}.`, `The ${v.year} model.`, `(${v.year} release.)`], seed, 5)}` : '';
  const shipLine = M.id === 'facebook'
    ? (values.pickup ? 'Pickup only. Message me with a time that works.' : pick(['Pickup nearby, or I can ship it. Message me with any questions.', 'Local pickup or shipping available. Happy to answer questions.', 'Pickup or shipping: message me and we\'ll sort it out.'], seed, 6))
    : M.id === 'etsy' ? pick(['Carefully packed and shipped with tracking.', 'Packed with care and shipped with tracking.'], seed, 6)
      : values.pickup ? 'Local pickup only.' : pick(['Ships fast and well packed, with tracking.', 'Carefully packed and shipped within one business day, with tracking.', 'Ships quickly with tracking, packed securely.'], seed, 6);
  const close = tone === 'brief' ? '' : tone === 'friendly' ? pick(['Thanks for looking!', 'Any questions, just ask!', 'Thanks for checking it out!'], seed, 7) : pick(['Please ask if you have any questions. Thank you for looking.', 'Questions are welcome: thank you for looking.', 'Feel free to message with any questions.'], seed, 7);

  let description;
  if (M.style === 'notes') {
    description = [`${cap(condWords)}.`, flaws, testedLine, includedLine, ...disclosures.filter((d) => !/ships by ground|shipped in a sleeve/i.test(d)).slice(0, 4)].filter(Boolean).join(' ');
  } else if (M.style === 'casual') {
    description = [`${intro}${why}`, conditionLine, testedLine, includedLine, disclosures.length ? disclosures.join(' ') : '', shipLine, close].filter(Boolean).join('\n\n');
  } else if (M.style === 'story') {
    const story = values.madeby === 'me' ? pick(['Made by hand in my studio, start to finish.', 'Handmade by me, one at a time.'], seed, 8) : values.madeby === 'vintage' ? `A vintage piece${values.era ? ` from ${values.era}` : ''}, with the character that only comes with age.` : `${cap(name)}, ready for its next home.`;
    description = [story, highlights.length ? `Details:\n${highlights.map((h) => `• ${h}`).join('\n')}` : '', values.dims ? `Size: ${values.dims}.` : '', conditionLine, includedLine, disclosures.join(' '), shipLine, close].filter(Boolean).join('\n\n');
  } else {
    const sec = (h, body) => (body ? (tone === 'brief' ? body : `${h}\n${body}`) : '');
    description = [
      `${intro}${why}`,
      sec('HIGHLIGHTS', highlights.length ? highlights.map((h) => `• ${h}`).join('\n') : ''),
      sec('CONDITION', [conditionLine, testedLine].filter(Boolean).join(' ')),
      sec('INCLUDED', includedLine),
      sec('PLEASE NOTE', disclosures.join('\n')),
      sec('SHIPPING', shipLine),
      close,
    ].filter(Boolean).join('\n\n');
  }
  if (M.descMax && description.length > M.descMax) description = description.slice(0, M.descMax - 1).replace(/\s+\S*$/, '') + '…';
  const conditionNote = [cap(condWords), flaws.replace(/\.$/, ''), testedLine.replace(/\.$/, ''), included.length ? `Includes ${list(included.map((s) => s.toLowerCase()))}` : ''].filter(Boolean).join('. ').slice(0, 1000) + '.';

  const warnings = [];
  const need = missing(fields, values); if (need.length) warnings.push(`Still needed: ${need.map((f) => f.label).join(', ')}.`);
  if (M.id === 'amazon' && cond === 'parts') warnings.push('Amazon doesn\'t allow items for parts or not working: list it on eBay instead.');
  if (M.id === 'etsy' && !(M.fits?.(kind.id, values))) warnings.push(M.rule);
  if (M.id === 'etsy' && kind.id === 'handmade' && !values.madeby) warnings.push('Say whether you made it, it\'s vintage (20+ years old) or it\'s a craft supply: Etsy allows only those.');
  return { title: titleFor(p, v, values, M.titleMax), description, conditionNote, specifics, disclosures, tags: M.id === 'etsy' ? tagsFor(p, v, values) : [], condition: M.cond[cond] || '', warnings, searchText: name };
}

// ---- drafts ----
export const newDraft = (id = `d${Date.now().toString(36)}`) => ({ id, productId: '', variantId: '', values: {}, market: 'ebay', tone: 'pro', seed: 0, done: {}, at: Date.now() });
