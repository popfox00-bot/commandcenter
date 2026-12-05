// Parking's rules, apart from the screen: the searches it makes (OpenStreetMap's free place search, Nominatim, and its
// map data, Overpass: no account, no key), parking read from the map's tags (its kind, who may park, and the rate when
// it's mapped: "$2/hour", free, or paid with no rate listed), the nearest five, and links to see rates and book.

export const NOMINATIM = 'https://nominatim.openstreetmap.org/search';
export const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];

/** The place search: up to five matches for an address or a business. */
export const placeUrl = (q, near = null) => {
  const u = new URL(NOMINATIM); u.searchParams.set('q', q); u.searchParams.set('format', 'jsonv2'); u.searchParams.set('limit', '5'); u.searchParams.set('addressdetails', '0');
  // (Near your place first: a box about 150 km across, not limited to it.)
  if (near && Number.isFinite(near.lat)) u.searchParams.set('viewbox', [near.lon - 1, near.lat + 0.7, near.lon + 1, near.lat - 0.7].map((n) => n.toFixed(3)).join(','));
  return u.toString();
};
/** Nominatim's matches → [{ name, detail, lat, lon }]. */
export function placesOf(json) {
  return (Array.isArray(json) ? json : []).filter((p) => Number.isFinite(+p.lat) && Number.isFinite(+p.lon)).map((p) => {
    const parts = String(p.display_name ?? '').split(', ');
    return { name: p.name || parts[0] || 'Place', detail: parts.slice(1, 4).join(', '), lat: +p.lat, lon: +p.lon };
  });
}

/** The map query: parking lots, garages and parking along streets within `radius` metres. */
export const parkingQuery = (lat, lon, radius = 800) => `[out:json][timeout:20];(nwr["amenity"="parking"](around:${radius},${lat},${lon});nwr["amenity"="parking_space"]["parking_space"!="disabled"]["access"!="private"](around:${Math.min(radius, 300)},${lat},${lon}););out center tags 200;`;

/** Metres between two points. */
export function metres(a, b) {
  const R = 6371000; const rad = Math.PI / 180; const dLat = (b.lat - a.lat) * rad; const dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
/** A walk, said simply: "350 ft · 1 min walk", "0.4 mi · 8 min walk". */
export function walkOf(m) {
  const ft = m * 3.28084; const mins = Math.max(1, Math.round(m / 80));
  return `${ft < 1000 ? `${Math.round(ft / 10) * 10} ft` : `${(m / 1609.34).toFixed(1)} mi`} · ${mins} min walk`;
}

const KINDS = { 'multi-storey': 'Garage', underground: 'Underground garage', surface: 'Lot', 'street_side': 'Street parking', lane: 'Street parking', 'on_street': 'Street parking', rooftop: 'Rooftop lot', carports: 'Covered lot', garage_boxes: 'Garages' };
/** What kind of parking it is. */
export const kindOf = (t = {}) => KINDS[t.parking] ?? (t['building'] === 'parking' ? 'Garage' : t.amenity === 'parking_space' ? 'Parking spaces' : 'Parking');
/**
 * The rate, as mapped: { text, known } — "$2/hour" (its charge), "Free", "Paid (rate not listed)", or "Rate not listed".
 * `known` is true when an amount or Free is there.
 */
export function rateOf(t = {}) {
  const charge = String(t.charge ?? t['charge:conditional'] ?? '').trim();
  if (charge) return { text: niceCharge(charge), known: true };
  const fee = String(t.fee ?? '').toLowerCase();
  if (fee === 'no') return { text: 'Free', known: true };
  if (fee === 'yes') return { text: 'Paid (rate not listed)', known: false };
  if (fee) return { text: `Fee: ${t.fee}`, known: false };
  return { text: 'Rate not listed', known: false };
}
/** "2.00 USD/hour" → "$2.00/hour"; "3 EUR/hour" → "€3/hour"; anything else as it is. */
export function niceCharge(c) {
  const SYM = { USD: '$', CAD: 'CA$', EUR: '€', GBP: '£', AUD: 'A$' };
  return c.replace(/(\d+(?:[.,]\d+)?)\s*(USD|CAD|EUR|GBP|AUD)\b/g, (_, n, cur) => `${SYM[cur]}${n}`).replace(/\s*\/\s*/g, '/');
}
/** Who may park: '' (anyone), 'Customers only', 'Permit holders', or null (not open to the public: left out). */
export function accessOf(t = {}) {
  const a = String(t.access ?? '').toLowerCase();
  if (['private', 'no', 'delivery'].includes(a)) return null;
  if (a === 'customers' || a === 'destination') return 'Customers only';
  if (a === 'permit' || a === 'residents') return 'Permit holders';
  return '';
}

/**
 * Overpass's answer → the nearest `n` parking places open to the public, nearest first:
 * [{ id, name, kind, rate, access, hours, spaces, operator, lat, lon, m, walk }].
 */
export function parkingOf(json, from, n = 5) {
  const out = [];
  for (const e of json?.elements ?? []) {
    const t = e.tags ?? {}; const lat = e.lat ?? e.center?.lat; const lon = e.lon ?? e.center?.lon;
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    const access = accessOf(t); if (access === null) continue;
    const m = metres(from, { lat, lon }); const kind = kindOf(t);
    out.push({ id: `${e.type}/${e.id}`, name: t.name || t.operator || kind, kind, rate: rateOf(t), access, hours: t.opening_hours === '24/7' ? 'Open 24/7' : t.opening_hours || '', spaces: Number(t.capacity) || null, operator: t.name && t.operator ? t.operator : '', lat, lon, m, walk: walkOf(m) });
  }
  out.sort((a, b) => a.m - b.m || Number(b.rate.known) - Number(a.rate.known));
  // (One lot mapped twice, as a lot and its entrance a few metres off: kept once.)
  const kept = []; for (const p of out) if (!kept.some((k) => k.name === p.name && metres(k, p) < 40)) kept.push(p);
  return kept.slice(0, n);
}

/** Links for one spot: directions (Google Maps, Apple Maps). */
export const spotLinks = (p) => [
  { label: 'Directions', url: `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lon}&travelmode=driving` },
  { label: 'Apple Maps', url: `https://maps.apple.com/?daddr=${p.lat},${p.lon}&dirflg=d` },
];
/** Links for live rates and booking near the place: SpotHero, ParkWhiz, and a map search. */
export const rateLinks = (place) => [
  { label: 'SpotHero rates', url: `https://spothero.com/search?latitude=${place.lat}&longitude=${place.lon}` },
  { label: 'ParkWhiz rates', url: `https://www.parkwhiz.com/search/?lat=${place.lat}&lng=${place.lon}` },
  { label: 'Parking on Google Maps', url: `https://www.google.com/maps/search/${encodeURIComponent(`parking near ${place.name}`)}/@${place.lat},${place.lon},16z` },
];
