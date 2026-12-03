// World, its sums (no page, so it can be tested): answers matched to countries and capitals (any case, any accents,
// "St"/"Saint", "&"/"and", "The …", "Rep of …", and every other name a country goes by: UK, UAE, Ivory Coast…), the
// Trivia games (Countries, US state capitals, each continent's capitals), the timer and high scores, and your pins
// (a place, notes, photos, and its date: when it was added, or a date you give it).
import { COUNTRIES, US_CAPITALS } from './world-data.js';

export const KEY = 'cc.world';
export const SCORES_KEY = 'cc.world.scores';
export const GAME_MS = 15 * 60 * 1000;
export const CONTINENTS = ['Europe', 'Asia', 'Africa', 'North America', 'South America', 'Oceania'];

/** An answer made comparable: lower case, no accents or punctuation, "saint" for "st", "and" for "&", no "the". */
export function norm(s) {
  return String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/&/g, ' and ').replace(/['\u2018\u2019`\u00b4\u02bb\u02bd.]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()
    .replace(/\bst\b/g, 'saint').replace(/\bste\b/g, 'sainte').replace(/\brep\b/g, 'republic').replace(/\bdem\b/g, 'democratic').replace(/\bis\b/g, 'islands')
    .replace(/^the /, '').replace(/\s+/g, ' ');
}
/** The names an answer can be: each normalized, and the same without "republic of the"/"of", etc. */
function variants(name) {
  const n = norm(name); const out = new Set([n]);
  out.add(n.replace(/\bof the\b/g, '').replace(/\s+/g, ' ').trim()); out.add(n.replace(/\bof\b/g, '').replace(/\s+/g, ' ').trim()); out.add(n.replace(/\band\b/g, '').replace(/\s+/g, ' ').trim());
  return [...out].filter(Boolean);
}
/** A matcher over `items` ([{ key, names: [] }]): answer → the key it names, or null. Exact names only (no guesses). */
export function matcher(items) {
  const map = new Map();
  for (const it of items) for (const nm of it.names) for (const v of variants(nm)) if (!map.has(v)) map.set(v, it.key);
  return (answer) => { for (const v of variants(answer)) { const k = map.get(v); if (k) return k; } return null; };
}

// ---- the games ----
/** A Trivia game: { id, name, kind: 'countries' | 'capitals', region ('world' | 'us' | a continent), items: [{ key, label, names, at?, id? }] }. */
export function game(id) {
  if (id === 'countries') return { id, name: 'Countries of the world', kind: 'countries', region: 'world', items: COUNTRIES.filter((c) => c.id || c.iso2 === 'XK').map((c) => ({ key: c.iso2, label: c.name, names: c.names, id: c.id, iso2: c.iso2 })) };
  if (id === 'us-capitals') return { id, name: 'US state capitals', kind: 'capitals', region: 'us', items: US_CAPITALS.map((c) => ({ key: c.code, label: c.capital, names: capitalNames(c.capital), at: c.cap, state: c.code })) };
  const cont = CONTINENTS.find((c) => slug(c) === id.replace(/-capitals$/, ''));
  if (cont) return { id, name: `${cont} capitals`, kind: 'capitals', region: cont, items: COUNTRIES.filter((c) => c.continent === cont && c.capital && c.cap).map((c) => ({ key: c.iso2, label: c.capital, names: capitalNames(c.capital), at: c.cap, country: c.name, iso2: c.iso2 })) };
  return null;
}
export const slug = (s) => norm(s).replace(/ /g, '-');
export const GAMES = ['countries', 'us-capitals', ...CONTINENTS.map((c) => `${slug(c)}-capitals`)];
/** Other ways capitals are written. */
const CAPITAL_EXTRA = { 'Saint Paul': ['st paul'], 'Washington, D.C.': ['washington', 'washington dc', 'dc'], 'Kyiv': ['kiev'], 'New Delhi': ['delhi'], 'Mexico City': ['ciudad de mexico', 'cdmx'], 'City of Victoria': ['victoria'], 'Brasília': ['brasilia'], 'Bogotá': ['bogota'], 'Sanaʽa': ['sanaa', 'sana a'], "Sana'a": ['sanaa'], 'Nur-Sultan': ['astana'], 'Astana': ['nur sultan'], 'Naypyidaw': ['nay pyi taw', 'naypyitaw'], 'Yaoundé': ['yaounde'], 'Lomé': ['lome'], 'Asunción': ['asuncion'], 'Reykjavik': ['reykjavik'], 'Chișinău': ['chisinau'], 'Malé': ['male'], 'Nukuʻalofa': ['nukualofa', 'nuku alofa'], 'Andorra la Vella': ['andorra'], 'Vatican City': ['vatican'], 'Kuwait City': ['kuwait'], 'Panama City': ['panama'], 'Guatemala City': ['guatemala'], 'San Marino': ['san marino'], 'Luxembourg': ['luxembourg city'], 'Singapore': ['singapore'], 'Monaco': ['monaco'] };
export function capitalNames(cap) { return [cap, ...(CAPITAL_EXTRA[cap] ?? [])]; }

/** A game in play: answers checked, found counted; done when all are found or time's up. */
export function play(g, now = Date.now()) {
  const match = matcher(g.items); const found = new Set(); let ended = 0;
  const all = g.items.map((i) => [i.key, i.names.flatMap(variants)]);
  return {
    game: g, startedAt: now, found,
    /** An answer: → { item } for a new one found, { again: item } if found already, or null. */
    answer(text) { const key = match(text); if (!key) return null; const item = g.items.find((i) => i.key === key); if (found.has(key)) return { again: item }; found.add(key); return { item }; },
    /** Whether what's typed so far could still become a longer name not yet found ("Niger" → "Nigeria"): wait a moment then. */
    ambiguous(text) { const n = norm(text); if (!n) return false; return all.some(([k, vs]) => !found.has(k) && vs.some((v) => v.length > n.length && v.startsWith(n))); },
    left(t = Date.now()) { return Math.max(0, GAME_MS - (t - now)); },
    get done() { return !!ended || found.size === g.items.length; },
    end(t = Date.now()) { ended ||= t; return { score: found.size, total: g.items.length, ms: Math.min(GAME_MS, ended - now), at: ended }; },
  };
}
/** Minutes and seconds: "14:05". */
export const clock = (ms) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
/** A result kept, best first (more found, then faster); the ten best of each game. → { scores, best, isBest }. */
export function record(all, gameId, result) {
  const list = [...(all?.[gameId] ?? []), result].sort((a, b) => b.score - a.score || a.ms - b.ms).slice(0, 10);
  return { scores: { ...(all ?? {}), [gameId]: list }, best: list[0], isBest: list[0] === result };
}

// ---- pins ----
/** A pin: { id, name, lon, lat, notes, photos: [photo ids], addedAt, date (a day you give it, or null) }. */
export function newPin({ name = '', lon, lat }, now = Date.now()) {
  return { id: `p${now.toString(36)}${Math.random().toString(36).slice(2, 5)}`, name: String(name).trim() || 'Pinned place', lon, lat, notes: '', photos: [], addedAt: now, date: null };
}
/** A pin's date: the one you gave it, else when it (or its first photo) was added. → ms. */
export const pinDate = (p) => (p.date ? Date.parse(`${p.date}T12:00:00`) : p.addedAt);
export const loadWorld = (raw) => (raw && Array.isArray(raw.pins) ? raw : { pins: [] });

// ---- Wikipedia (free, no key, CORS with origin=*) ----
export const wiki = {
  search: (q) => `https://en.wikipedia.org/w/api.php?action=query&list=search&srlimit=3&format=json&origin=*&srsearch=${encodeURIComponent(q)}`,
  summary: (title) => `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(String(title).replace(/ /g, '_'))}`,
};
