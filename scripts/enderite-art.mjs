// The Enderite, Doom & Vibranium add-on's art, drawn here (no image is copied): six-tone color ramps (shadows cooler,
// highlights warmer, as pixel artists shade), item icons from silhouettes with an automatic dark outline and light from
// the top left, and the armor worn on the player painted face by face (bevels, plate seams, rivets, trim).
// The armor's coverage (which pixels of the standard 64 × 32 armor layout a helmet, chestplate, leggings or boots fill,
// so they take vanilla's shape and leave the face open) is layout data; every color in it is painted here.

// ---------- color ----------
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
function hsl(h, s, l) {
  h = ((h % 360) + 360) % 360; s = clamp(s); l = clamp(l);
  const c = (1 - Math.abs(2 * l - 1)) * s; const x = c * (1 - Math.abs(((h / 60) % 2) - 1)); const m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255), 255];
}
/** Six tones, darkest (the outline) to brightest (the glint): hue drifts cooler into shadow and warmer into light. */
export function ramp({ h, s, l = 0.5, spread = 1, shift = 12 }) {
  const L = [0.13, 0.25, 0.37, 0.5, 0.65, 0.82].map((v) => clamp(l + (v - 0.5) * spread, 0.04, 0.97));
  return L.map((lv, i) => hsl(h + (2.5 - i) * shift * 0.4, s * (i === 0 || i === 5 ? 0.75 : 1), lv));
}

/** Each material of the pack: a ramp. */
export const MATERIALS = {
  enderite: { metal: ramp({ h: 272, s: 0.5, l: 0.46 }), accent: ramp({ h: 172, s: 0.62, l: 0.55 }), trim: ramp({ h: 284, s: 0.5, l: 0.27 }) },
  doom: { metal: ramp({ h: 138, s: 0.45, l: 0.4 }), accent: ramp({ h: 44, s: 0.78, l: 0.56 }), trim: ramp({ h: 160, s: 0.12, l: 0.27 }) },
  vibranium: { metal: ramp({ h: 214, s: 0.16, l: 0.66, spread: 0.85 }), accent: ramp({ h: 252, s: 0.7, l: 0.62 }), trim: ramp({ h: 230, s: 0.35, l: 0.34 }) },
};
export const HANDLES = { wood: ramp({ h: 30, s: 0.42, l: 0.4, spread: 0.9 }), blaze: ramp({ h: 40, s: 0.92, l: 0.58, spread: 0.9, shift: 16 }), string: ramp({ h: 40, s: 0.05, l: 0.75, spread: 0.6 }) };

// ---------- a canvas ----------
export function canvas(w = 16, h = w) {
  const px = new Uint8ClampedArray(w * h * 4);
  const set = (x, y, c) => { if (x < 0 || y < 0 || x >= w || y >= h || !c) return; px.set(c, (y * w + x) * 4); };
  const get = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? [0, 0, 0, 0] : [...px.slice((y * w + x) * 4, (y * w + x) * 4 + 4)]);
  return { w, h, px, set, get };
}
const hash = (x, y, k = 0) => { let n = (x * 374761393 + y * 668265263 + k * 2147483647) | 0; n = (n ^ (n >>> 13)) * 1274126177; return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };

// ---------- icons ----------
// A silhouette is 16 rows of 16: '.' empty, a letter a material ('m' metal, 'a' accent, 't' trim, 'h' handle,
// 'b' blaze rod, 's' string), the capital the same material at its brightest (a glint, placed by hand).
// Every pixel touching the outside or another material is that material's darkest tone (the outline); inside,
// a pixel lit from above or the left is light, one with shadow below or to the right dark, the rest the middle.
export function icon(rows, mats) {
  const c = canvas(16); const at = (x, y) => (rows[y]?.[x] ?? '.');
  const kind = (ch) => ch.toLowerCase();
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const ch = at(x, y); if (ch === '.') continue;
    const k = kind(ch); const r = mats[k]; if (!r) continue;
    const same = (dx, dy) => kind(at(x + dx, y + dy)) === k && at(x + dx, y + dy) !== '.';
    const empty = (dx, dy) => at(x + dx, y + dy) === '.';
    const open = empty(1, 0) || empty(-1, 0) || empty(0, 1) || empty(0, -1);
    const seam = !open && (!same(1, 0) || !same(-1, 0) || !same(0, 1) || !same(0, -1));
    let t;
    // (Outlines: darkest where shadow falls, a step lighter on the lit top and left: selective outlining. Between
    // two materials only the metal takes a seam; gems and trim stay bright inside it.)
    if (k === 's') t = 4; // (a bowstring: one bright line)
    else if (open) t = (empty(1, 0) || empty(0, 1)) ? 0 : 1;
    else if (ch !== k) t = 5;
    else if (seam && k === 'm') t = 1;
    else if (seam) t = (same(0, -1) && same(-1, 0)) ? 3 : 4;
    else {
      const litU = !same(0, -2) || !same(-1, -1); const litL = !same(-2, 0) || !same(-1, -1);
      const shD = !same(0, 2) || !same(1, 1); const shR = !same(2, 0) || !same(1, 1);
      t = (litU || litL) && !(shD && shR) ? 4 : (shD || shR) ? 2 : 3;
      if (t === 3 && hash(x, y, 7) > 0.82) t = 4; // (a little grain)
    }
    c.set(x, y, r[t]);
  }
  return c;
}

// The pack's silhouettes (16 × 16, light from the top left, tools pointing up and right as vanilla's do).
// (Axe and shovel heads drawn from geometry along the handle's diagonal, so their edges run true.)
function onHandle(rows, from, to) { for (let x = from; x <= to; x++) { const y = 14 - x; for (const [dx, dy] of [[0, 0], [1, 0], [0, 1]]) put(rows, x + dx, y + dy - 1, 'h'); } }
function put(rows, x, y, ch) { if (x < 0 || y < 0 || x > 15 || y > 15) return; rows[y] = rows[y].slice(0, x) + ch + rows[y].slice(x + 1); }
function grid() { return Array.from({ length: 16 }, () => '.'.repeat(16)); }
function pommel(rows) { put(rows, 0, 14, 'a'); put(rows, 1, 14, 'a'); put(rows, 0, 13, 'a'); put(rows, 1, 13, 'a'); put(rows, 2, 12, 'a'); }
function axeShape() {
  const r = grid(); onHandle(r, 2, 11);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const along = x - y; const across = x + y; // (handle along x−y, at x+y ≈ 14)
    const flare = (13 - across) * 0.7;
    if (across >= 3 && across <= 13 && along >= 0 - flare && along <= 8 + flare * 0.35 && y <= 10 && x >= 1) put(r, x, y, across <= 4 ? 'M' : 'm');
  }
  pommel(r); return r;
}
function shovelShape() {
  const r = grid(); onHandle(r, 2, 6);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const a = x - y - 7; const c = x + y - 14.5;
    if (Math.abs(c) <= 3.6 && a >= -3 && a <= 4.5 + (3.6 - Math.abs(c)) * 0.6) put(r, x, y, (c <= -2.5 && a < 1.5) ? 'M' : 'm');
  }
  put(r, 7, 6, 'a'); pommel(r); return r;
}
function bowShape() {
  const r = grid();
  for (let y = 0; y < 16; y++) { const t = (y - 7.5) / 7.5; const x = Math.round(3 + 6 * t * t); for (const dx of [0, 1, 2]) put(r, x + dx, y, dx === 1 && Math.abs(t) > 0.25 ? 'M' : 'm'); put(r, 11, y, y > 0 && y < 15 ? 's' : 'm'); }
  for (const y of [6, 7, 8, 9]) { put(r, 3, y, 'a'); put(r, 4, y, 'a'); put(r, 5, y, 'a'); }
  return r;
}

export const SHAPES = {
  sword: [
    '.............mmm', '............mMmm', '...........mMmm.', '..........mMmm..', '.........mMmm...', '........mMmm....',
    '.......mMmm.....', '......mMmm......', '..a..mMmm.......', '..aamMmm........', '...aamm.........', '...haaa.........',
    '..hhh.aa........', '.hhh...a........', 'ahh.............', 'aa..............'],
  pickaxe: [
    '................', '....mmmmmmm.....', '...mMMmmmmmmm...', '..mmmmmmmmmmmm..', '...mm....hmmmm..', '........hh.mmm..',
    '.......hhh..mmm.', '......hhh...mmm.', '.....hhh....mmm.', '....hhh......mm.', '...hhh.......mm.', '..hhh...........',
    '.ahh............', 'aaa.............', '.a..............', '................'],
  axe: axeShape(),
  shovel: shovelShape(),
  hoe: [
    '.....mmmmmm.....', '....mMMmmmmm....', '.....mmmmmmmm...', '..........hmm...', '.........hhh....', '........hhh.....',
    '.......hhh......', '......hhh.......', '.....hhh........', '....hhh.........', '...hhh..........', '..hhh...........',
    '.ahh............', 'aaa.............', '.a..............', '................'],
  helmet: [
    '................', '................', '.....mmmmmm.....', '...mmMMmmmmmm...', '..mMMmmmmmmmmm..', '..mMmmaaaammmm..',
    '..mmmmmmmmmmmm..', '..mmmm....mmmm..', '..mmm......mmm..', '..mmm......mmm..', '..mm........mm..', '................',
    '................', '................', '................', '................'],
  chestplate: [
    '................', '..mmmm....mmmm..', '.mMMmmm..mmmmmm.', '.mMmmmmmmmmmmmm.', '.mmmmmmmmmmmmmm.', '..mmmmmaammmmm..',
    '...mmmmaammmm...', '...mmmmmmmmmm...', '...mmmmmmmmmm...', '...tttttttttt...', '...mmmmmmmmmm...', '...mmmmmmmmmm...',
    '....mmmmmmmm....', '................', '................', '................'],
  leggings: [
    '................', '...tttttttttt...', '...mmmmaammmm...', '...mMmmmmmmmm...', '...mMmmmmmmmm...', '...mmmmmmmmmm...',
    '...mmmmm.mmmm...', '...mmmm..mmmm...', '...mmmm..mmmm...', '...mmmm..mmmm...', '...mmmm..mmmm...', '...mmmm..mmmm...',
    '...mmmm..mmmm...', '...mmmm..mmmm...', '................', '................'],
  boots: [
    '................', '................', '................', '................', '................', '...tttt..tttt...',
    '...mMmm..mmmm...', '...mMmm..mmmm...', '...mmmm..mmmm...', '...mmmm..mmmm...', '..mmmmm..mmmmm..', '.mmmmmm..mmmmmm.',
    '.mmmmaa..aammmm.', '................', '................', '................'],
  ingot: [
    '................', '................', '................', '................', '........mmmmmm..', '......mmMMMMmmm.',
    '....mmMMmmmmmmm.', '..mmMMmmmmmmmm..', '.mMMmmmmmmmmm...', '.mmmmmmmmmmm....', '.mmmmmmmmm......', '..mmmmmm........',
    '................', '................', '................', '................'],
  nugget: [
    '................', '................', '................', '................', '................', '......mmmm......',
    '.....mMMmmm.....', '....mMmmmmmm....', '....mmmmmmmm....', '.....mmmmmm.....', '......mmmm......', '................',
    '................', '................', '................', '................'],
  raw: [
    '................', '................', '.......mmm......', '.....mmMMmmm....', '....mMMmmammm...', '...mMmmmaammmm..',
    '...mmmmmmmmmmm..', '..mmmammmmmmmm..', '..mmmaammmmmmm..', '...mmmmmmmmammm.', '...mmmmmmmaammm.', '....mmmmmmmmmm..',
    '.....mmmmmmmm...', '.......mmmm.....', '................', '................'],
  bow: bowShape(),
  cape: [
    '................', '...tttttttttt...', '..mmmmmmmmmmmm..', '..mMmmmaammmmm..', '.mMmmmmaammmmmm.', '.mMmmmmmmmmmmmm.',
    '.mmmmmmmmmmmmmm.', '.mmmmmmmmmmmmmm.', 'mmmmmmmmmmmmmmmm', 'mmmmmmmmmmmmmmmm', 'mmmmmmmmmmmmmmmm', 'mmmmmmmmmmmmmmmm',
    'mmm.mmmmmmmm.mmm', 'mm...mmmmmm...mm', '.....mmmmmm.....', '................'],
  elytra: [
    '................', '.tttttt..tttttt.', 'mmMMmmmmmmmmmmmm', 'mMmmmmmaammmmmmm', 'mMmmmmmaammmmmmm', 'mmmmmmm..mmmmmmm',
    'mmmmmmm..mmmmmmm', '.mmmmmm..mmmmmm.', '.mmmmmm..mmmmmm.', '..mmmmm..mmmmm..', '..mmmmm..mmmmm..', '...mmmm..mmmm...',
    '...mmm....mmm...', '....mm....mm....', '................', '................'],
};

// ---------- the armor on the player ----------
// Coverage of the 64 × 32 armor layout (layer 1: helmet, chestplate, boots; layer 2: leggings), '#' filled.
export const COVER = {
  1: [
    '........########', '........########', '........########', '........########', '........########', '........########',
    '........########', '........########', '################################', '################################',
    '################################', '#########..##..#################', '####.......##.......############',
    '........................########', '..........................####', '', '........####................................####',
    '........####................................####', '........####................................####',
    '........####................................####', '................######....########....##################',
    '................#######..###############################', '................########################################',
    '................########################################', '................########################################',
    '................########################', '########################################', '########################################',
    '########################################', '################.....######......######', '################......####',
    '################'],
  2: [
    '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '....####', '....####', '....####', '....####',
    '################', '################', '################', '################', '################', '################',
    '################', '########################################', '########################################',
    '................########################', '................########################', '................########################'],
};
// The boxes: [u, v, w, h, d] (head, body, arm, leg), and which face of it each pixel is on.
const BOXES = { head: [0, 0, 8, 8, 8], body: [16, 16, 8, 12, 4], arm: [40, 16, 4, 12, 4], leg: [0, 16, 4, 12, 4] };
function faceAt(x, y) {
  for (const [box, [u, v, w, h, d]] of Object.entries(BOXES)) {
    const faces = [['top', u + d, v, w, d], ['bottom', u + d + w, v, w, d], ['right', u, v + d, d, h], ['front', u + d, v + d, w, h], ['left', u + d + w, v + d, d, h], ['back', u + 2 * d + w, v + d, w, h]];
    for (const [face, fx, fy, fw, fh] of faces) if (x >= fx && x < fx + fw && y >= fy && y < fy + fh) return { box, face, lx: x - fx, ly: y - fy, fw, fh };
  }
  return null;
}
const FACE_LIGHT = { top: 1, front: 0, left: -0.5, right: -0.5, back: -1, bottom: -1.5 };

/** One armor layer (1 or 2) for a tier: its own colors on vanilla's coverage. */
export function armorLayer(n, tier) {
  const M = MATERIALS[tier]; const c = canvas(64, 32);
  const on = (x, y) => (COVER[n][y]?.[x] ?? '.') === '#';
  for (let y = 0; y < 32; y++) for (let x = 0; x < 64; x++) {
    if (!on(x, y)) continue;
    const f = faceAt(x, y); if (!f) continue;
    const { box, face, lx, ly, fw, fh } = f;
    // (Edges: the face's own, and any cut-out, like the helmet's eye slits.)
    const cut = (dx, dy) => { const g = faceAt(x + dx, y + dy); return !g || g.face !== face || g.box !== box || !on(x + dx, y + dy); };
    let r = M.metal; let t = 3 + (FACE_LIGHT[face] ?? 0) * 0.5;
    // Trim bands: the helmet's brow, the chestplate's waist, the leggings' belt, the boots' cuffs.
    const trim = (box === 'head' && face !== 'top' && face !== 'bottom' && ly === fh - 1)
      || (n === 1 && box === 'body' && face !== 'top' && face !== 'bottom' && ly === fh - 3)
      || (n === 2 && box === 'body' && face !== 'top' && face !== 'bottom' && ly === fh - 5)
      || (n === 1 && box === 'leg' && face !== 'top' && face !== 'bottom' && cut(0, -1) && ly > 4);
    if (trim) { r = M.trim; t = 3; }
    // A gem: the chestplate's centre, the helmet's brow, the leggings' buckle.
    const midX = lx === Math.floor(fw / 2) - 1 || lx === Math.floor(fw / 2);
    if (face === 'front' && midX && ((n === 1 && box === 'body' && (ly === 2 || ly === 3)) || (box === 'head' && ly === 1) || (n === 2 && box === 'body' && ly === fh - 5))) { r = M.accent; t = ly === 2 || box === 'head' ? 4 : 3; }
    // Plate seams with a lit lip below, and rivets in the corners.
    if (r === M.metal) {
      if (box === 'body' && face === 'front' && n === 1 && ly === 5) t = 2;
      else if (box === 'body' && face === 'front' && n === 1 && ly < 5 && lx === Math.floor(fw / 2) - 2) t = 4.4; // (a ridge)
      else if (box === 'leg' && n === 2 && face === 'front' && (ly === 4 || ly === 5) && lx > 0 && lx < fw - 1) t = ly === 4 ? 4.6 : 3.8; // (knee caps)
      else if (box === 'arm' && ly === 0 && face !== 'bottom') t = 4.4; // (shoulders lit)
      else if (box === 'body' && face === 'front' && n === 1 && ly === 6) t = 4.2;
      else if (box === 'arm' && ly === 1 && face !== 'top') t = 4.2;
      if ((lx === 1 || lx === fw - 2) && (ly === 1 || ly === fh - 2) && fw > 3 && fh > 3 && face !== 'top' && face !== 'bottom') t = 5;
      t += (hash(x, y, 3 + n) - 0.5) * 0.7; // (brushed grain)
    }
    // Bevels: lit along the top and left, shadowed along the bottom and right; the outline darkest.
    if (cut(0, -1) || cut(-1, 0)) t += 1;
    if (cut(0, 1) || cut(1, 0)) t -= 1.4;
    if ((cut(0, 1) && cut(1, 0)) || (face !== 'top' && cut(0, 1) && !trim)) t = Math.min(t, 1);
    c.set(x, y, r[Math.round(clamp(t, 0, 5))]);
  }
  return c;
}

/** A metal block: four riveted plates with bevels. */
export function metalBlock(tier) {
  const M = MATERIALS[tier]; const c = canvas(16);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const px = x % 8; const py = y % 8;
    let t = 3 + (hash(x, y, 9) - 0.5) * 0.8;
    if (px === 0 || py === 0) t = 4.4; else if (px === 7 || py === 7) t = 1.2;
    else if ((px === 1 || px === 6) && (py === 1 || py === 6)) t = 5;
    else if (px + py < 6) t += 0.6;
    let r = M.metal;
    if ((x === 7 || x === 8) && (y === 7 || y === 8)) { r = M.accent; t = x === 7 && y === 7 ? 5 : 3; }
    c.set(x, y, r[Math.round(clamp(t, 0, 5))]);
  }
  return c;
}
