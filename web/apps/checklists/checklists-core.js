// Checklists' rules, apart from the screen: lists you use again and again (a gym bag, leaving the house, a travel
// day), each item ticked off and all unticked to start over; a few ready-made ones to start from.

const id = (p) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
export const TEMPLATES = [
  ['🏋️', 'Gym bag', ['Water bottle', 'Towel', 'Headphones', 'Shoes', 'Change of clothes', 'Lock', 'Deodorant']],
  ['🚪', 'Leaving the house', ['Keys', 'Wallet', 'Phone', 'Stove off', 'Lights off', 'Windows shut', 'Door locked']],
  ['✈️', 'Travel day', ['ID / passport', 'Boarding pass', 'Charger', 'Headphones', 'Snacks', 'Meds', 'Water bottle (empty)']],
  ['🌙', 'Before bed', ['Phone charging', 'Alarm set', 'Doors locked', 'Tomorrow\'s clothes out', 'Water by the bed']],
];
/** A new list (optionally from a template's items). */
export const newList = ({ icon = '📋', name = 'New list', items = [] } = {}, now = Date.now()) => ({ id: id('l'), icon, name, items: items.map((t) => ({ id: id('i'), text: t, done: false })), added: now, edited: now });
/** An item added (none twice, by its words). → the items. */
export function addItem(items, text) { const t = String(text).trim().slice(0, 80); return !t || items.some((x) => x.text.toLowerCase() === t.toLowerCase()) ? items : [...items, { id: id('i'), text: t, done: false }]; }
/** { done, total }. */
export const progress = (l) => ({ done: l.items.filter((x) => x.done).length, total: l.items.length });
/** Every item unticked. */
export const resetList = (l) => ({ ...l, items: l.items.map((x) => ({ ...x, done: false })) });
/** An item moved by `by` (−1 up, +1 down). */
export function moveItem(items, itemId, by) { const i = items.findIndex((x) => x.id === itemId); const j = i + by; if (i < 0 || j < 0 || j >= items.length) return items; const out = [...items]; [out[i], out[j]] = [out[j], out[i]]; return out; }

// ---------- packing ----------
/**
 * Packing lists: [icon, name, items]. An item "Socks | 1/day +1" is packed by the trip's length (one a day, one
 * spare); "Swimsuit | 2" is a set number.
 */
export const PACKING = [
  ['🧳', 'Weekend away', ['T-shirts | 1/day', 'Underwear | 1/day +1', 'Socks | 1/day +1', 'Pants or shorts | 2', 'Sleepwear', 'Toothbrush & toothpaste', 'Deodorant', 'Phone charger', 'Meds', 'ID & wallet']],
  ['✈️', 'Flight trip', ['ID / passport', 'Boarding pass', 'T-shirts | 1/day', 'Underwear | 1/day +1', 'Socks | 1/day +1', 'Pants | 1/3day', 'Sleepwear', 'Toiletries (in 100 ml bottles)', 'Phone charger', 'Power bank', 'Headphones', 'Meds', 'Water bottle (empty)', 'Snacks']],
  ['🏖️', 'Beach', ['Swimsuit | 2', 'Sunscreen', 'Sunglasses', 'Hat', 'Beach towel', 'Flip-flops', 'T-shirts | 1/day', 'Shorts | 1/2day', 'Underwear | 1/day +1', 'After-sun', 'Water bottle']],
  ['⛷️', 'Ski trip', ['Ski jacket', 'Ski pants', 'Thermal base layers | 1/2day +1', 'Ski socks | 1/day', 'Gloves', 'Goggles', 'Helmet', 'Neck warmer', 'Lip balm', 'Sunscreen', 'Hand warmers | 1/day']],
  ['💼', 'Work trip', ['Laptop & charger', 'Work outfits | 1/day', 'Shoes', 'Underwear | 1/day +1', 'Socks | 1/day +1', 'Business cards', 'Notebook', 'Phone charger', 'Toiletries', 'ID']],
  ['🏕️', 'Camping', ['Tent', 'Sleeping bag', 'Sleeping pad', 'Headlamp', 'Water | 4/day', 'Food | 3/day', 'Stove & fuel', 'Lighter', 'First-aid kit', 'Bug spray', 'Sunscreen', 'Warm layer', 'Socks | 1/day +1', 'Trash bags']],
];

/** "Socks | 1/day +1" → { text, qty, perDay, extra }: per day (1/day, 1/2day: one every two days) or a set number. */
export function parseSpec(spec) {
  const [t, rule = ''] = String(spec).split('|').map((s) => s.trim());
  const m = /^(\d+(?:\.\d+)?)\s*\/\s*(\d*)\s*day\s*(?:\+\s*(\d+))?$/i.exec(rule);
  if (m) return { text: t, qty: 0, perDay: Number(m[1]) / (Number(m[2]) || 1), extra: Number(m[3] ?? 0) };
  const n = /^(\d+)$/.exec(rule);
  return { text: t, qty: n ? Number(n[1]) : 0, perDay: 0, extra: 0 };
}
/** How many of an item to pack for `days` days (0: no number shown). */
export function qtyFor(item, days) {
  if (item.perDay && days > 0) return Math.max(1, Math.ceil(item.perDay * days - 1e-9)) + (item.extra ?? 0);
  return item.qty ?? 0;
}
/** A packing list from a template, its items with their rules. */
export function newPackingList([icon, name, specs], trip = null, now = Date.now()) {
  const l = newList({ icon, name, items: [] }, now);
  l.items = specs.map((s) => ({ id: id('i'), done: false, ...parseSpec(s) }));
  l.kind = 'packing'; l.trip = trip;
  return l;
}
/** The days of a trip, first and last both counted (0 without dates). */
export function tripDays(trip) {
  if (!trip?.start || !trip?.end) return 0;
  const d = Math.round((Date.parse(`${trip.end}T12:00:00`) - Date.parse(`${trip.start}T12:00:00`)) / 86400000) + 1;
  return d > 0 ? d : 0;
}
/** Where the trip is from `today` (YYYY-MM-DD): "in 5 days", "tomorrow", "today", "day 2 of 4", "over". */
export function tripWhen(trip, today) {
  if (!trip?.start) return '';
  const days = (a, b) => Math.round((Date.parse(`${b}T12:00:00`) - Date.parse(`${a}T12:00:00`)) / 86400000);
  const to = days(today, trip.start);
  if (to > 1) return `in ${to} days`;
  if (to === 1) return 'tomorrow';
  const n = tripDays(trip);
  if (to === 0) return n > 1 ? `today: day 1 of ${n}` : 'today';
  const into = -to + 1;
  return n && into <= n ? `day ${into} of ${n}` : 'over';
}
/** An item as shown: "Socks ×5". */
export const shownText = (item, days) => { const q = qtyFor(item, days); return q > 1 ? `${item.text} ×${q}` : item.text; };
