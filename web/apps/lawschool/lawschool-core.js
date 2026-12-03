// Law School, its sums (no page, so it can be tested): the map projection (Albers USA, as the state shapes in
// us-states.js are drawn: lower 48, Alaska and Hawaii insets, scale 1300 in a 975 × 610 view), the schools you add
// with their status, and what Wikipedia says about a school (its summary, picture, place on the map and website).

export const KEY = 'cc.lawschool';
export const STATUSES = [['pending', 'Pending', '#8a8f98'], ['accepted', 'Accepted', '#16a34a'], ['waitlist', 'Waitlisted', '#d97706'], ['denied', 'Denied', '#dc2626']];
export const statusOf = (id) => STATUSES.find((s) => s[0] === id) ?? STATUSES[0];

// ---- Albers USA (d3-geo's geoAlbersUsa, scale 1300, translate [487.5, 305]) ----
const RAD = Math.PI / 180;
function conic(rotate, center, parallels, k, tx, ty) {
  const s0 = Math.sin(parallels[0] * RAD); const n = (s0 + Math.sin(parallels[1] * RAD)) / 2; const c = 1 + s0 * (2 * n - s0); const r0 = Math.sqrt(c) / n;
  const raw = (l, p) => { const r = Math.sqrt(c - 2 * n * Math.sin(p)) / n; return [r * Math.sin(l * n), r0 - r * Math.cos(l * n)]; };
  const wrap = (l) => { let x = l; while (x > Math.PI) x -= 2 * Math.PI; while (x < -Math.PI) x += 2 * Math.PI; return x; };
  const [cx, cy] = raw(center[0] * RAD, center[1] * RAD);
  return (lon, lat) => { const [x, y] = raw(wrap((lon + rotate) * RAD), lat * RAD); return [tx + k * (x - cx), ty - k * (y - cy)]; };
}
const K = 1300; const TX = 487.5; const TY = 305;
const lower48 = conic(96, [-0.6, 38.7], [29.5, 45.5], K, TX, TY);
const alaska = conic(154, [-2, 58.5], [55, 65], K * 0.35, TX - 0.307 * K, TY + 0.201 * K);
const hawaii = conic(157, [-3, 19.9], [8, 18], K, TX - 0.205 * K, TY + 0.212 * K);
/** A place (longitude, latitude) on the map: [x, y] in the 975 × 610 view. */
export function project(lon, lat) {
  if (lat > 50 && lon < -129) return alaska(lon, lat);
  if (lat < 24 && lon < -150) return hawaii(lon, lat);
  return lower48(lon, lat);
}

// ---- schools ----
/** A school you add: { id, name, state, lon, lat, status, notes, wiki, website, image, stats }. */
export function newSchool({ name, state }, id = `s${Date.now().toString(36)}`) {
  return { id, name: String(name).trim(), state, lon: null, lat: null, status: 'pending', notes: '', wiki: null, website: '', image: '', stats: { accept: '', lsat25: '', lsat50: '', lsat75: '', gpa25: '', gpa50: '', gpa75: '' } };
}
export const loadSchools = (raw) => (raw && Array.isArray(raw.schools) ? raw : { schools: [] });
/** A count of each status: { pending, accepted, waitlist, denied }. */
export const tally = (schools) => Object.fromEntries(STATUSES.map(([id]) => [id, schools.filter((s) => (s.status ?? 'pending') === id).length]));
/** Where to look up a school's official numbers (its ABA Standard 509 disclosure). */
export const disclosureSearch = (name) => `https://www.google.com/search?q=${encodeURIComponent(`${name} ABA 509 required disclosure`)}`;

// ---- Wikipedia and Wikidata (free, no key, CORS with origin=*) ----
export const wikiUrls = {
  search: (q) => `https://en.wikipedia.org/w/api.php?action=query&list=search&srlimit=5&format=json&origin=*&srsearch=${encodeURIComponent(q)}`,
  summary: (title) => `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}`,
  entity: (qid) => `https://www.wikidata.org/wiki/Special:EntityData/${encodeURIComponent(qid)}.json`,
};
/** The best article title from a search: one naming a law school first. */
export function bestTitle(json) {
  const hits = json?.query?.search ?? []; return (hits.find((h) => /law|school of law|college of law/i.test(h.title)) ?? hits[0])?.title ?? null;
}
/** What a summary gives: { title, extract, url, lon, lat, image (a thumbnail's address), qid }. */
export function fromSummary(j) {
  return { title: j?.title ?? '', extract: j?.extract ?? '', url: j?.content_urls?.desktop?.page ?? '', lon: j?.coordinates?.lon ?? null, lat: j?.coordinates?.lat ?? null, image: j?.thumbnail?.source ?? j?.originalimage?.source ?? '', qid: j?.wikibase_item ?? '' };
}
/** A Wikidata entity's official website (P856) and coordinates (P625), if it has them. */
export function fromEntity(j, qid) {
  const e = j?.entities?.[qid]; const site = e?.claims?.P856?.[0]?.mainsnak?.datavalue?.value ?? ''; const c = e?.claims?.P625?.[0]?.mainsnak?.datavalue?.value;
  return { website: typeof site === 'string' ? site : '', lon: c?.longitude ?? null, lat: c?.latitude ?? null };
}
