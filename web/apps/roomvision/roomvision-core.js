// 🛋️ RoomVision: the rules. A floorplan (an image) is given its scale from one length you know; furniture, counters
// and appliances come in their standard sizes (inches); each placed piece has its centre on the plan (image pixels),
// its real size and a rotation. Lengths read and written in feet and inches (12' 6") or metres; pieces that overlap
// found (rugs and doors aside); rotations snapped; the room's open floor measured.

/** The catalog: [category id, name, icon, [[type, name, width (in), depth (in), shape, note]]]. Shapes are drawn by roomvision-draw.js. */
export const CATALOG = [
  ['living', 'Living', '🛋️', [
    ['sofa', 'Sofa', 84, 38, 'sofa'], ['loveseat', 'Loveseat', 60, 36, 'sofa'], ['sectional', 'Sectional (L)', 112, 84, 'sectional'],
    ['armchair', 'Armchair', 33, 34, 'armchair'], ['recliner', 'Recliner (open)', 36, 64, 'armchair'], ['coffee', 'Coffee table', 48, 24, 'table'],
    ['coffee-round', 'Round coffee table', 36, 36, 'round'], ['side', 'Side table', 20, 20, 'table'], ['tv', 'TV stand', 60, 18, 'tvstand'],
    ['bookshelf', 'Bookshelf', 36, 12, 'shelf'], ['console', 'Console table', 48, 14, 'table'], ['ottoman', 'Ottoman', 24, 24, 'round'],
  ]],
  ['bedroom', 'Bedroom', '🛏️', [
    ['bed-king', 'King bed', 76, 80, 'bed'], ['bed-queen', 'Queen bed', 60, 80, 'bed'], ['bed-full', 'Full bed', 54, 75, 'bed'],
    ['bed-twin', 'Twin bed', 38, 75, 'bed'], ['bed-twinxl', 'Twin XL bed', 38, 80, 'bed'], ['nightstand', 'Nightstand', 22, 16, 'table'],
    ['dresser', 'Dresser', 60, 18, 'dresser'], ['chest', 'Chest of drawers', 36, 18, 'dresser'], ['wardrobe', 'Wardrobe', 48, 24, 'wardrobe'],
    ['crib', 'Crib', 30, 54, 'bed'], ['vanity-desk', 'Makeup vanity', 42, 18, 'table'],
  ]],
  ['dining', 'Dining', '🍽️', [
    ['dining4', 'Dining table (4)', 48, 30, 'dining'], ['dining6', 'Dining table (6)', 72, 36, 'dining'], ['dining8', 'Dining table (8)', 96, 40, 'dining'],
    ['dining-round', 'Round table (4)', 42, 42, 'dining-round'], ['chair', 'Chair', 18, 20, 'chair'], ['stool', 'Bar stool', 16, 16, 'round'],
    ['buffet', 'Buffet / sideboard', 60, 18, 'dresser'],
  ]],
  ['kitchen', 'Kitchen', '🍳', [
    ['counter', 'Counter (base cabinet)', 36, 25, 'counter', 'Standard 25" deep; any length'], ['counter-corner', 'Corner counter', 36, 36, 'counter-corner'],
    ['island', 'Kitchen island', 72, 36, 'counter'], ['sink', 'Sink base', 36, 25, 'sink'], ['range', 'Range / stove', 30, 28, 'range'],
    ['fridge', 'Refrigerator', 36, 32, 'fridge'], ['dishwasher', 'Dishwasher', 24, 25, 'appliance'], ['microwave', 'Microwave cart', 24, 18, 'appliance'],
    ['pantry', 'Pantry cabinet', 30, 24, 'wardrobe'],
  ]],
  ['bath', 'Bath', '🛁', [
    ['tub', 'Bathtub', 60, 30, 'tub'], ['shower', 'Shower', 36, 36, 'shower'], ['toilet', 'Toilet', 20, 28, 'toilet'],
    ['vanity', 'Vanity (single)', 30, 21, 'sink'], ['vanity2', 'Vanity (double)', 60, 21, 'sink2'],
  ]],
  ['office', 'Office', '💻', [
    ['desk', 'Desk', 48, 24, 'desk'], ['desk-l', 'L-shaped desk', 60, 60, 'counter-corner'], ['office-chair', 'Office chair', 26, 26, 'round'],
    ['file', 'File cabinet', 15, 25, 'appliance'],
  ]],
  ['laundry', 'Laundry & more', '🧺', [
    ['washer', 'Washer', 27, 30, 'washer'], ['dryer', 'Dryer', 27, 30, 'washer'], ['water-heater', 'Water heater', 24, 24, 'round'],
    ['rug58', 'Rug 5×8', 60, 96, 'rug'], ['rug810', 'Rug 8×10', 96, 120, 'rug'], ['rug-runner', 'Runner rug', 30, 96, 'rug'],
    ['plant', 'Plant', 18, 18, 'plant'], ['lamp', 'Floor lamp', 14, 14, 'round'], ['piano', 'Upright piano', 58, 25, 'dresser'],
    ['door', 'Door swing', 32, 32, 'door', 'Shows the room a door needs'], ['box', 'Custom box', 24, 24, 'box'],
  ]],
];
/** A type's catalog entry: { type, name, w, d, shape, note, cat }. */
export function typeOf(type) {
  for (const [cat, , , items] of CATALOG) for (const [t, name, w, d, shape, note = ''] of items) if (t === type) return { type: t, name, w, d, shape, note, cat };
  return { type, name: 'Item', w: 24, d: 24, shape: 'box', note: '', cat: 'laundry' };
}
/** Pieces that may sit under or over others without counting as in the way. */
export const FLAT = new Set(['rug', 'door']);

// ---------- lengths ----------
/**
 * A length typed by hand → inches, or null. Takes 12' 6", 12'6, 12 ft 6 in, 150", 150 in, 3.5 m, 350 cm, 3500 mm, and a
 * bare number (feet when `unit` is 'ft', metres when 'm').
 */
export function parseLength(text, unit = 'ft') {
  const s = String(text ?? '').trim().toLowerCase().replace(/[’′]/g, "'").replace(/[”″]/g, '"').replace(/,/g, '.');
  if (!s) return null;
  let m;
  if ((m = /^(\d+(?:\.\d+)?)\s*(m|cm|mm)$/.exec(s))) return Number(m[1]) * { m: 39.37007874, cm: 0.3937007874, mm: 0.03937007874 }[m[2]];
  if ((m = /^(?:(\d+(?:\.\d+)?)\s*(?:'|ft|feet|foot))?\s*(?:(\d+(?:\.\d+)?)\s*(?:"|in|inch|inches)?)?$/.exec(s)) && (m[1] || m[2])) {
    const hasFeetMark = /'|ft|feet|foot/.test(s); const hasInchMark = /"|in/.test(s);
    if (m[1]) return Number(m[1]) * 12 + Number(m[2] ?? 0);
    // (A bare number: feet in feet, metres in metres; with an inch mark, inches.)
    if (hasInchMark || hasFeetMark) return Number(m[2]);
    return unit === 'm' ? Number(m[2]) * 39.37007874 : Number(m[2]) * 12;
  }
  return null;
}
/** Inches written for people: 12' 6" (to the half inch), or 3.81 m. */
export function formatLength(inches, unit = 'ft') {
  if (inches == null || !Number.isFinite(inches)) return '';
  if (unit === 'm') { const m = inches / 39.37007874; return m < 1 ? `${Math.round(m * 100)} cm` : `${m.toFixed(2)} m`; }
  const half = Math.round(inches * 2) / 2; const ft = Math.floor(half / 12); const inch = half - ft * 12;
  if (!ft) return `${inch}"`;
  return inch ? `${ft}' ${inch}"` : `${ft}'`;
}
/** A piece's size: 7' × 3' 2". */
export const formatSize = (w, d, unit) => `${formatLength(w, unit)} × ${formatLength(d, unit)}`;

// ---------- scale ----------
/** The scale (image pixels per inch) from a line drawn on the plan (two points) and its real length (inches). */
export function scaleFrom(a, b, inches) {
  const px = Math.hypot(b.x - a.x, b.y - a.y);
  return px > 0 && inches > 0 ? px / inches : null;
}

// ---------- geometry ----------
/** A placed piece's corners on the plan (image pixels): its centre, size in inches × scale, turned. */
export function corners(item, scale) {
  const hw = (item.w * scale) / 2; const hd = (item.d * scale) / 2; const r = (item.rot * Math.PI) / 180;
  const c = Math.cos(r); const s = Math.sin(r);
  return [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([x, y]) => ({ x: item.x + x * c - y * s, y: item.y + x * s + y * c }));
}
/** Whether two convex shapes (corner lists) overlap, more than touching (separating axis test). */
export function overlap(p, q, eps = 0.5) {
  for (const poly of [p, q]) {
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i]; const b = poly[(i + 1) % poly.length];
      const nx = b.y - a.y; const ny = a.x - b.x; const len = Math.hypot(nx, ny) || 1;
      const proj = (pts) => pts.map((v) => (v.x * nx + v.y * ny) / len);
      const pa = proj(p); const pb = proj(q);
      if (Math.max(...pa) - eps <= Math.min(...pb) || Math.max(...pb) - eps <= Math.min(...pa)) return false;
    }
  }
  return true;
}
/** The pieces in each other's way: a Set of ids (flat ones, rugs and door swings, aside). */
export function clashes(items, scale) {
  const out = new Set(); const solid = items.filter((it) => !FLAT.has(typeOf(it.type).shape));
  const shapes = solid.map((it) => corners(it, scale));
  for (let i = 0; i < solid.length; i++) for (let j = i + 1; j < solid.length; j++) if (overlap(shapes[i], shapes[j])) { out.add(solid[i].id); out.add(solid[j].id); }
  return out;
}
/** A rotation snapped to the nearest 15° when within `within` degrees of it (0–359). */
export function snapAngle(deg, within = 6) {
  const n = ((deg % 360) + 360) % 360; const near = Math.round(n / 15) * 15;
  return (Math.abs(n - near) <= within ? near : n) % 360;
}
/** The box around a placed piece (image pixels): { x0, y0, x1, y1 }. */
export function boxOf(item, scale) {
  const c = corners(item, scale);
  return { x0: Math.min(...c.map((p) => p.x)), y0: Math.min(...c.map((p) => p.y)), x1: Math.max(...c.map((p) => p.x)), y1: Math.max(...c.map((p) => p.y)) };
}
/**
 * A piece moved so its edges line up with another's nearby (within `px` image pixels) when both are square to the plan
 * (0/90/180/270°): { x, y, guides: [{ x } | { y }] }.
 */
export function snapTo(item, others, scale, px = 8) {
  const square = (a) => Math.round(a) % 90 === 0;
  if (!square(item.rot)) return { x: item.x, y: item.y, guides: [] };
  const b = boxOf(item, scale); let dx = 0; let dy = 0; let bx = px + 1; let by = px + 1; const guides = [];
  for (const o of others) {
    if (o.id === item.id || !square(o.rot)) continue;
    const ob = boxOf(o, scale);
    for (const [mine, theirs] of [[b.x0, ob.x0], [b.x0, ob.x1], [b.x1, ob.x0], [b.x1, ob.x1]]) { const d = theirs - mine; if (Math.abs(d) < Math.abs(bx)) { bx = d; dx = d; guides[0] = { x: theirs }; } }
    for (const [mine, theirs] of [[b.y0, ob.y0], [b.y0, ob.y1], [b.y1, ob.y0], [b.y1, ob.y1]]) { const d = theirs - mine; if (Math.abs(d) < Math.abs(by)) { by = d; dy = d; guides[1] = { y: theirs }; } }
  }
  return { x: item.x + (Math.abs(bx) <= px ? dx : 0), y: item.y + (Math.abs(by) <= px ? dy : 0), guides: guides.filter((g, i) => (i === 0 ? Math.abs(bx) <= px : Math.abs(by) <= px)) };
}

/** A new placed piece of a catalog type, centred at (x, y). */
export function place(type, x, y, list = []) {
  const t = typeOf(type); let n = 1; let id;
  do { id = `i${Date.now().toString(36)}${(n++).toString(36)}`; } while (list.some((i) => i.id === id));
  return { id, type, x, y, w: t.w, d: t.d, rot: 0, label: '', color: '' };
}

/** The area of furniture on the floor (square feet), rugs and doors aside. */
export const floorUsed = (items) => items.filter((it) => !FLAT.has(typeOf(it.type).shape)).reduce((a, it) => a + (it.w * it.d) / 144, 0);

/** A plan, filled in. */
export const normalPlan = (p) => ({ id: '', name: 'Floorplan', w: 0, h: 0, scale: 0, unit: 'ft', layouts: [{ id: 'l1', name: 'Layout 1', items: [] }], at: 0, ...(p ?? {}) });

/**
 * Where a new piece can go near (x, y) without landing on another: the point itself if it's free, else the nearest
 * free spot on a spiral around it, kept inside the plan (`W` × `H` pixels). → { x, y }.
 */
export function freeSpot(item, items, scale, W, H) {
  const hw = (item.w * scale) / 2; const hd = (item.d * scale) / 2;
  const inside = (x, y) => ({ x: Math.min(Math.max(x, hw), W - hw), y: Math.min(Math.max(y, hd), H - hd) });
  const solid = items.filter((o) => o.id !== item.id && !FLAT.has(typeOf(o.type).shape)).map((o) => corners(o, scale));
  const free = (p) => !solid.some((s) => overlap(corners({ ...item, ...p }, scale), s));
  const step = Math.max(hw, hd, 6) * 0.6;
  for (let ring = 0; ring < 40; ring++) {
    const n = ring ? ring * 8 : 1;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2; const p = inside(item.x + Math.cos(a) * ring * step, item.y + Math.sin(a) * ring * step);
      if (free(p)) return p;
    }
  }
  return inside(item.x, item.y);
}
