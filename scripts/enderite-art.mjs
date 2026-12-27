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
  // (Vibranium is dark, as Black Panther's suit: near-black with a violet glow.)
  vibranium: { metal: ramp({ h: 262, s: 0.14, l: 0.24, spread: 0.85 }), accent: ramp({ h: 268, s: 0.75, l: 0.62 }), trim: ramp({ h: 220, s: 0.08, l: 0.66 }) },
  adamantium: { metal: ramp({ h: 212, s: 0.12, l: 0.64, spread: 1.05, shift: 6 }), accent: ramp({ h: 205, s: 0.35, l: 0.78 }), trim: ramp({ h: 215, s: 0.1, l: 0.4 }) },
  hyperforged: { metal: ramp({ h: 200, s: 0.06, l: 0.42 }), accent: ramp({ h: 2, s: 0.7, l: 0.45 }), trim: ramp({ h: 42, s: 0.7, l: 0.52 }) },
  uru: { metal: ramp({ h: 218, s: 0.22, l: 0.56 }), accent: ramp({ h: 205, s: 0.85, l: 0.7 }), trim: ramp({ h: 30, s: 0.4, l: 0.32 }) },
  loki: { metal: ramp({ h: 140, s: 0.5, l: 0.32 }), accent: ramp({ h: 44, s: 0.8, l: 0.55 }), trim: ramp({ h: 150, s: 0.3, l: 0.18 }) },
  hydra: { metal: ramp({ h: 220, s: 0.08, l: 0.4 }), accent: ramp({ h: 358, s: 0.8, l: 0.45 }), trim: ramp({ h: 205, s: 0.9, l: 0.62 }) },
  ultron: { metal: ramp({ h: 212, s: 0.12, l: 0.66 }), accent: ramp({ h: 4, s: 0.95, l: 0.55 }), trim: ramp({ h: 215, s: 0.1, l: 0.35 }) },
  symbiote: { metal: ramp({ h: 245, s: 0.15, l: 0.16, spread: 0.6 }), accent: ramp({ h: 220, s: 0.05, l: 0.92, spread: 0.3 }), trim: ramp({ h: 265, s: 0.5, l: 0.45 }) },
  spider: { metal: ramp({ h: 40, s: 0.05, l: 0.85, spread: 0.6 }), accent: ramp({ h: 358, s: 0.75, l: 0.45 }), trim: ramp({ h: 224, s: 0.6, l: 0.4 }) },
  pym: { metal: ramp({ h: 355, s: 0.75, l: 0.48 }), accent: ramp({ h: 200, s: 0.9, l: 0.7 }), trim: ramp({ h: 215, s: 0.1, l: 0.7 }) },
  mystic: { metal: ramp({ h: 222, s: 0.55, l: 0.36 }), accent: ramp({ h: 140, s: 0.8, l: 0.55 }), trim: ramp({ h: 44, s: 0.75, l: 0.55 }) },
  hellfire: { metal: ramp({ h: 220, s: 0.08, l: 0.55 }), accent: ramp({ h: 28, s: 0.95, l: 0.55 }), trim: ramp({ h: 15, s: 0.1, l: 0.2 }) },
  atlantean: { metal: ramp({ h: 28, s: 0.85, l: 0.52 }), accent: ramp({ h: 150, s: 0.6, l: 0.4 }), trim: ramp({ h: 44, s: 0.75, l: 0.55 }) },
};
/** The heroes' colors, for their armor worn and in the inventory. */
export const HERO = {
  doom: { steel: ramp({ h: 210, s: 0.07, l: 0.5 }), cloth: ramp({ h: 140, s: 0.42, l: 0.32 }), gold: ramp({ h: 44, s: 0.75, l: 0.55 }), leather: ramp({ h: 25, s: 0.35, l: 0.28 }), dark: ramp({ h: 220, s: 0.1, l: 0.12, spread: 0.4 }) },
  vibranium: { suit: ramp({ h: 262, s: 0.12, l: 0.16, spread: 0.55 }), weave: ramp({ h: 262, s: 0.14, l: 0.24, spread: 0.55 }), silver: ramp({ h: 220, s: 0.08, l: 0.74 }), eye: ramp({ h: 210, s: 0.2, l: 0.88, spread: 0.3 }), glow: ramp({ h: 268, s: 0.8, l: 0.62 }) },
  adamantium: { yellow: ramp({ h: 47, s: 0.85, l: 0.55 }), blue: ramp({ h: 222, s: 0.58, l: 0.38 }), dark: ramp({ h: 228, s: 0.2, l: 0.13, spread: 0.5 }), red: ramp({ h: 356, s: 0.65, l: 0.42 }), silver: ramp({ h: 212, s: 0.12, l: 0.7 }), eye: ramp({ h: 50, s: 0.1, l: 0.92, spread: 0.2 }) },
  hyperforged: { red: ramp({ h: 2, s: 0.7, l: 0.38 }), gold: ramp({ h: 42, s: 0.72, l: 0.52 }), dark: ramp({ h: 220, s: 0.1, l: 0.12, spread: 0.4 }), glow: ramp({ h: 188, s: 0.95, l: 0.72, spread: 0.45 }) },
  uru: { navy: ramp({ h: 226, s: 0.32, l: 0.2, spread: 0.7 }), silver: ramp({ h: 214, s: 0.1, l: 0.7 }), cape: ramp({ h: 356, s: 0.7, l: 0.38 }), leather: ramp({ h: 28, s: 0.3, l: 0.25 }), gold: ramp({ h: 44, s: 0.7, l: 0.52 }) },
  odin: { gold: ramp({ h: 44, s: 0.8, l: 0.52 }), beard: ramp({ h: 40, s: 0.08, l: 0.86, spread: 0.4 }), skin: ramp({ h: 25, s: 0.3, l: 0.6 }), robe: ramp({ h: 222, s: 0.5, l: 0.3 }), dark: ramp({ h: 220, s: 0.1, l: 0.12, spread: 0.4 }), eye: ramp({ h: 200, s: 0.4, l: 0.8, spread: 0.3 }) },
  asgardian: { silver: ramp({ h: 214, s: 0.1, l: 0.7 }), gold: ramp({ h: 44, s: 0.78, l: 0.52 }), cloth: ramp({ h: 356, s: 0.65, l: 0.38 }), skin: ramp({ h: 25, s: 0.32, l: 0.58 }), hair: ramp({ h: 35, s: 0.45, l: 0.4 }), eye: ramp({ h: 205, s: 0.6, l: 0.55, spread: 0.3 }) },
  loki: { green: ramp({ h: 140, s: 0.5, l: 0.3 }), gold: ramp({ h: 44, s: 0.8, l: 0.52 }), dark: ramp({ h: 150, s: 0.25, l: 0.13, spread: 0.45 }), skin: ramp({ h: 28, s: 0.3, l: 0.62 }), eye: ramp({ h: 135, s: 0.9, l: 0.6, spread: 0.4 }) },
  hydra: { red: ramp({ h: 358, s: 0.75, l: 0.42 }), dark: ramp({ h: 220, s: 0.08, l: 0.16, spread: 0.45 }), gray: ramp({ h: 220, s: 0.08, l: 0.42 }), eye: ramp({ h: 205, s: 0.9, l: 0.65, spread: 0.4 }) },
  ultron: { silver: ramp({ h: 212, s: 0.12, l: 0.66 }), dark: ramp({ h: 215, s: 0.12, l: 0.25, spread: 0.5 }), eye: ramp({ h: 4, s: 0.95, l: 0.55, spread: 0.4 }) },
  symbiote: { black: ramp({ h: 245, s: 0.18, l: 0.14, spread: 0.55 }), white: ramp({ h: 220, s: 0.05, l: 0.9, spread: 0.35 }), teeth: ramp({ h: 40, s: 0.15, l: 0.85, spread: 0.3 }), tongue: ramp({ h: 350, s: 0.7, l: 0.45 }) },
  spider: { red: ramp({ h: 358, s: 0.75, l: 0.42 }), blue: ramp({ h: 224, s: 0.62, l: 0.36 }), web: ramp({ h: 0, s: 0.5, l: 0.15, spread: 0.3 }), eye: ramp({ h: 200, s: 0.1, l: 0.92, spread: 0.2 }) },
  pym: { red: ramp({ h: 355, s: 0.72, l: 0.42 }), dark: ramp({ h: 225, s: 0.12, l: 0.14, spread: 0.45 }), silver: ramp({ h: 212, s: 0.1, l: 0.72 }), glow: ramp({ h: 10, s: 0.95, l: 0.6, spread: 0.45 }) },
  mystic: { blue: ramp({ h: 224, s: 0.5, l: 0.3 }), hair: ramp({ h: 25, s: 0.2, l: 0.14, spread: 0.45 }), gray: ramp({ h: 220, s: 0.05, l: 0.7 }), gold: ramp({ h: 44, s: 0.75, l: 0.55 }), eye: ramp({ h: 140, s: 0.85, l: 0.6, spread: 0.45 }), sash: ramp({ h: 18, s: 0.45, l: 0.33 }), tan: ramp({ h: 30, s: 0.4, l: 0.45 }), cape: ramp({ h: 356, s: 0.72, l: 0.4 }) },
  hellfire: { bone: ramp({ h: 45, s: 0.15, l: 0.82, spread: 0.6 }), dark: ramp({ h: 20, s: 0.1, l: 0.1, spread: 0.4 }), fire: ramp({ h: 28, s: 0.98, l: 0.58, spread: 0.9, shift: 20 }), leather: ramp({ h: 15, s: 0.12, l: 0.16, spread: 0.6 }), chain: ramp({ h: 214, s: 0.06, l: 0.66 }) },
  atlantean: { orange: ramp({ h: 28, s: 0.85, l: 0.5 }), scale: ramp({ h: 36, s: 0.9, l: 0.58 }), green: ramp({ h: 145, s: 0.55, l: 0.3 }), gold: ramp({ h: 44, s: 0.78, l: 0.55 }), hair: ramp({ h: 40, s: 0.55, l: 0.52 }) },
  captain: { blue: ramp({ h: 222, s: 0.62, l: 0.34 }), red: ramp({ h: 356, s: 0.7, l: 0.42 }), white: ramp({ h: 220, s: 0.06, l: 0.86, spread: 0.5 }), skin: ramp({ h: 28, s: 0.38, l: 0.55 }), leather: ramp({ h: 28, s: 0.35, l: 0.28 }) },
  titan: { gold: ramp({ h: 44, s: 0.78, l: 0.52 }), blue: ramp({ h: 224, s: 0.55, l: 0.32 }), skin: ramp({ h: 278, s: 0.28, l: 0.42 }), dark: ramp({ h: 270, s: 0.2, l: 0.16, spread: 0.45 }), eye: ramp({ h: 200, s: 0.4, l: 0.85, spread: 0.3 }) },
  hulk: { skin: ramp({ h: 105, s: 0.45, l: 0.38 }), shade: ramp({ h: 115, s: 0.45, l: 0.28 }), hair: ramp({ h: 140, s: 0.25, l: 0.1, spread: 0.4 }), purple: ramp({ h: 275, s: 0.5, l: 0.34 }), eye: ramp({ h: 100, s: 0.5, l: 0.85, spread: 0.3 }), dark: ramp({ h: 120, s: 0.3, l: 0.1, spread: 0.3 }) },
};
/** The colors an armor icon of each tier takes (metal, trim, accent). */
export const ARMOR_ICON = {
  doom: (H = HERO.doom) => ({ m: H.steel, t: H.cloth, a: H.gold }),
  vibranium: (H = HERO.vibranium) => ({ m: H.suit, t: H.silver, a: H.glow }),
  adamantium: (H = HERO.adamantium) => ({ m: H.yellow, t: H.blue, a: H.red }),
  hyperforged: (H = HERO.hyperforged) => ({ m: H.red, t: H.gold, a: H.glow }),
  uru: (H = HERO.uru) => ({ m: H.navy, t: H.silver, a: H.cape }),
  spider: (H = HERO.spider) => ({ m: H.red, t: H.blue, a: H.eye }),
  loki: (H = HERO.loki) => ({ m: H.green, t: H.gold, a: H.dark }),
  hydra: (H = HERO.hydra) => ({ m: H.dark, t: H.red, a: H.gray }),
  ultron: (H = HERO.ultron) => ({ m: H.silver, t: H.dark, a: H.eye }),
  symbiote: (H = HERO.symbiote) => ({ m: H.black, t: H.white, a: H.white }),
  pym: (H = HERO.pym) => ({ m: H.red, t: H.dark, a: H.silver }),
  mystic: (H = HERO.mystic) => ({ m: H.blue, t: H.sash, a: H.gold }),
  hellfire: (H = HERO.hellfire) => ({ m: H.leather, t: H.chain, a: H.fire }),
  atlantean: (H = HERO.atlantean) => ({ m: H.orange, t: H.green, a: H.gold }),
  titan: (H = HERO.titan) => ({ m: H.gold, t: H.blue, a: H.skin }),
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

function hammerShape() {
  const r = grid(); onHandle(r, 2, 7);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const a = x - y - 6.5; const c = x + y - 13.5; // (the head: a block across the handle's end)
    if (Math.abs(a) <= 2.8 && Math.abs(c) <= 5.2) put(r, x, y, a <= -1.5 ? 'M' : 'm');
  }
  put(r, 1, 13, 't'); put(r, 0, 14, 't'); put(r, 2, 12, 't'); put(r, 0, 15, 't'); // (the leather strap)
  return r;
}
function ringShape() {
  const r = grid();
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = Math.hypot(x - 7.5, y - 8.5); if (d >= 3.6 && d <= 6) put(r, x, y, d < 4.6 && x < 7 && y < 8 ? 'M' : 'm'); }
  for (const [x, y] of [[6, 2], [7, 2], [8, 2], [9, 2], [7, 1], [8, 1]]) put(r, x, y, 'a'); // (the gem)
  return r;
}
function amuletShape() {
  const r = grid();
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = Math.hypot(x - 7.5, y - 8.5); if (d <= 6) put(r, x, y, d < 2.6 ? 'a' : d < 3.4 ? 't' : 'm'); }
  for (const x of [6, 7, 8, 9]) put(r, x, 1, 't');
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
  spool: [
    '................', '................', '...mmmmmmmmmm...', '...mmmmmmmmmm...', '....tttttttt....', '....tTtttttt....',
    '....tttttttt....', '....tTtttttt....', '....tttttttt....', '....tTtttttt....', '....tttttttt....', '...mmmmmmmmmm...',
    '...mmmmmmmmmm...', '................', '................', '................'],
  cloth: [
    '................', '................', '................', '...mmmmmmmmmm...', '..mMMmmmmmmmmm..', '..mMmmmmmmmmmm..',
    '..mmmmmmmmmmmm..', '..tttttttttttt..', '..mmmmmmaammmm..', '..mmmmmmaammmm..', '..mmmmmmmmmmmm..', '..tttttttttttt..',
    '..mmmmmmmmmmmm..', '...mmmmmmmmmm...', '................', '................'],
  chain: [
    '................', '..mmmm..........', '.mm..mm.........', '.m....m.........', '.mm..mmaa.......', '..mmmmaaaa......',
    '......aa..aa....', '......a....a....', '......aa..aammm.', '.......aaaamm.mm', '........aamm..mm', '...........m...m',
    '...........mm.mm', '............mmm.', '................', '................'],
  vial: [
    '................', '......tttt......', '......tttt......', '.......mm.......', '.......mm.......', '......mmmm......',
    '.....maaaam.....', '....maAaaaam....', '....maaaaaam....', '....maaaaaam....', '....maaaaaam....', '.....maaaam.....',
    '......mmmm......', '................', '................', '................'],
  scale: [
    '................', '.......mm.......', '......mmmm......', '.....mMMmmm.....', '....mMmmmmmm....', '....mmmmmmmm....',
    '...mmmmaammmm...', '...mmmmaammmm...', '...mmmmmmmmmm...', '....mmmmmmmm....', '....tmmmmmmt....', '.....tmmmmt.....',
    '......tttt......', '................', '................', '................'],
  hammer: hammerShape(),
  ring: ringShape(),
  amulet: amuletShape(),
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

// ---------- the heroes' suits ----------
// Each hero's design says, for a pixel on a face of the armor's boxes, which part of the costume is there (a color
// role: a ramp of HERO[hero]) or nothing. Masked heroes cover the whole face; sleeves run the whole arm.
const GLOWS = new Set(['eye', 'glow', 'fire']);

const side = (face) => face !== 'top' && face !== 'bottom';
const DESIGNS = {
  // Doctor Doom: a steel mask (eye slits, a grille for a mouth) in a green hood; a green tunic over steel, a leather
  // belt with gold clasps; steel gauntlets and greaves.
  doom: ({ box, face, lx, ly, fw, fh, n }) => {
    if (box === 'head') {
      if (face !== 'front') return face === 'bottom' ? null : 'cloth';
      if (ly === 0 || lx === 0 || lx === 7) return 'cloth';
      if (ly === 3 && (lx === 1 || lx === 2 || lx === 5 || lx === 6)) return 'dark';
      if ((ly === 5 || ly === 6) && lx >= 2 && lx <= 5) return lx % 2 === 0 ? 'dark' : 'steel';
      return 'steel';
    }
    if (box === 'body') {
      if (!side(face)) return null;
      if (n === 1 && ly === 8) return face === 'front' && (lx === 3 || lx === 4) ? 'gold' : 'leather';
      if (n === 1 && face === 'front' && ly === 0 && (lx === 0 || lx === 7)) return 'gold';
      return 'cloth';
    }
    if (box === 'arm') return (ly <= 1 && face !== 'bottom') ? 'cloth' : 'steel';
    if (box === 'leg') return face === 'front' && n === 2 && (ly === 4 || ly === 5) ? 'steel' : n === 1 ? 'steel' : (ly <= 1 ? 'cloth' : 'steel');
    return 'steel';
  },
  // Black Panther: black weave all over (a faint pattern of triangles), white eyes on the mask with silver lines,
  // a silver fang necklace, violet glints of stored energy.
  vibranium: ({ box, face, lx, ly, fw, fh, n }) => {
    if (face === 'bottom' && box === 'head') return null;
    const weave = (lx + ly * 2) % 5 === 0 ? 'weave' : 'suit';
    if (box === 'head') {
      if (face === 'front') {
        if ((ly === 3 && (lx === 1 || lx === 2 || lx === 5 || lx === 6)) || (ly === 2 && (lx === 1 || lx === 6))) return 'eye';
        if ((ly === 1 && (lx === 3 || lx === 4)) || (ly === 5 && (lx === 2 || lx === 5))) return 'silver';
        return 'suit';
      }
      if (face === 'top' && (ly === 0 || ly === 7) && (lx === 0 || lx === 7)) return 'silver'; // (ears)
      return weave;
    }
    if (box === 'body' && face === 'front' && n === 1) {
      if ((ly === 0 && (lx <= 1 || lx >= 6)) || (ly === 1 && (lx === 2 || lx === 5)) || (ly === 2 && (lx === 3 || lx === 4))) return 'silver';
      if (ly === 3 && (lx === 3 || lx === 4)) return 'glow';
    }
    if (box === 'arm' && face === 'left' && ly >= 3 && ly <= 8 && lx === 1) return 'glow';
    if (box === 'leg' && face === 'front' && n === 2 && ly === 5 && (lx === 1 || lx === 2)) return 'silver';
    return side(face) || box === 'arm' ? weave : 'suit';
  },
  // Wolverine: a yellow mask with black fins sweeping up, white eyes, the jaw bare; yellow chest, blue sides with
  // black tiger stripes, a red belt with a silver buckle; blue arms, black gloves; yellow legs, blue boots.
  adamantium: ({ box, face, lx, ly, fw, fh, n }) => {
    if (box === 'head') {
      if (face === 'bottom') return null;
      if (face === 'front') {
        if (ly >= 5 && lx >= 1 && lx <= 6) return null; // (the jaw, bare)
        if (ly <= 3 && (lx <= 1 || lx >= 6)) return 'dark';
        if (ly === 3 && (lx === 2 || lx === 5)) return 'eye';
        return 'yellow';
      }
      if (face === 'top') return lx <= 1 || lx >= 6 ? 'dark' : 'yellow';
      if (face === 'left' || face === 'right') return ly <= 3 ? 'dark' : 'yellow';
      return 'yellow';
    }
    if (box === 'body') {
      if (!side(face)) return null;
      if (n === 1 && ly === 9) return face === 'front' && (lx === 3 || lx === 4) ? 'silver' : 'red';
      if (n === 2) return 'blue';
      if (face === 'front') { if (lx >= 2 && lx <= 5) return 'yellow'; return (ly + (lx < 2 ? lx : 7 - lx)) % 3 === 0 ? 'dark' : 'blue'; }
      if (face === 'left' || face === 'right') return (ly + lx) % 3 === 0 ? 'dark' : 'blue';
      return 'blue';
    }
    if (box === 'arm') return ly >= 9 ? 'dark' : 'blue';
    if (box === 'leg') return n === 1 ? (ly >= 11 ? 'dark' : 'blue') : (face === 'left' || face === 'right') && ly < 6 ? 'blue' : 'yellow';
    return 'yellow';
  },
  // Iron Man: red plate with gold: a gold faceplate with glowing eye slits, the arc reactor glowing in the chest, gold
  // abdomen and forearms, repulsors glowing in the palms and under the boots.
  hyperforged: ({ box, face, lx, ly, fw, fh, n }) => {
    if (box === 'head') {
      if (face === 'bottom') return null;
      if (face === 'front') {
        if (ly === 3 && (lx === 1 || lx === 2 || lx === 5 || lx === 6)) return 'glow';
        if (ly === 6 && lx >= 2 && lx <= 5) return 'dark';
        return ly >= 2 && lx >= 1 && lx <= 6 ? 'gold' : 'red';
      }
      if ((face === 'left' || face === 'right') && (ly === 3 || ly === 4) && (lx === 1 || lx === 2)) return 'gold';
      return 'red';
    }
    if (box === 'body') {
      if (!side(face)) return null;
      if (face === 'front' && n === 1) {
        if ((ly === 3 || ly === 4) && (lx === 3 || lx === 4)) return 'glow';
        if ((ly === 2 || ly === 5) && (lx === 3 || lx === 4)) return 'gold';
        if ((ly === 3 || ly === 4) && (lx === 2 || lx === 5)) return 'gold';
        if (ly >= 7 && ly <= 9 && lx >= 2 && lx <= 5) return 'gold';
      }
      if ((face === 'left' || face === 'right') && n === 1 && ly >= 2 && ly <= 8) return 'gold';
      return 'red';
    }
    if (box === 'arm') { if (face === 'bottom') return 'glow'; return ly >= 5 && ly <= 8 ? 'gold' : 'red'; }
    if (box === 'leg') {
      if (n === 1) return face === 'bottom' ? 'glow' : ly === 6 ? 'gold' : 'red';
      return face === 'front' && ly <= 4 ? 'gold' : 'red';
    }
    return 'red';
  },
  // Thor: a silver winged helmet (the face open), dark plate with silver discs, a red cape, silver bracers.
  uru: ({ box, face, lx, ly, n, cloak }) => {
    if (box === 'head') {
      if (face === 'bottom') return null;
      if (face === 'front') return ly <= 1 || ((lx === 0 || lx === 7) && ly <= 4) ? 'silver' : null;
      if (face === 'left' || face === 'right') { if (ly <= 4) return (ly + lx) % 3 === 0 && lx > 3 ? 'gold' : 'silver'; return null; } // (wings sweep back)
      return face === 'top' || ly <= 4 ? 'silver' : null;
    }
    if (box === 'body') {
      if (!side(face)) return null;
      if (face === 'back' && n === 1) return 'cape';
      if (face === 'front' && n === 1 && (lx === 1 || lx === 2 || lx === 5 || lx === 6) && [1, 2, 4, 5, 7, 8].includes(ly)) return 'silver';
      if (n === 1 && ly === 10) return 'leather';
      return 'navy';
    }
    if (box === 'arm') return ly >= 8 ? 'silver' : ly <= 1 ? 'cape' : 'navy';
    if (box === 'leg') return n === 1 ? (ly === 7 || ly === 10 ? 'leather' : 'navy') : 'navy';
    return 'navy';
  },
  // Spider-Man: a red mask with web lines and big white eyes; a red chest with a black spider, blue sides; red
  // shoulders and gloves, blue between; blue legs, red boots.
  spider: ({ box, face, lx, ly, n }) => {
    const webbed = (r) => (r === 'red' && (lx % 3 === 1 || ly % 3 === 2) ? 'web' : r);
    if (box === 'head') {
      if (face === 'bottom') return null;
      if (face === 'front') {
        if ((ly === 2 || ly === 3) && (lx === 1 || lx === 2 || lx === 5 || lx === 6)) return 'eye';
        if ((ly === 2 || ly === 3) && (lx === 0 || lx === 3 || lx === 4 || lx === 7)) return 'web';
      }
      return webbed('red');
    }
    if (box === 'body') {
      if (!side(face)) return null;
      if (face === 'front' && n === 1 && ((lx === 3 || lx === 4) && ly >= 2 && ly <= 4 || ((lx === 2 || lx === 5) && (ly === 2 || ly === 4)))) return 'web';
      if (face === 'back' && n === 1 && (lx === 3 || lx === 4) && ly >= 3 && ly <= 7) return 'web';
      if (face === 'front' && (lx <= 1 || lx >= 6) && ly >= 4) return 'blue';
      if ((face === 'left' || face === 'right') && ly >= 4) return 'blue';
      return n === 2 ? 'blue' : webbed('red');
    }
    if (box === 'arm') return ly <= 2 || ly >= 9 ? webbed('red') : 'blue';
    if (box === 'leg') return n === 1 ? webbed('red') : 'blue';
    return 'red';
  },
  // Ant-Man: a silver helmet with big red eyes and a breathing grille; a red suit with black panels and a silver belt.
  // Odin: a gold winged helmet, his eyepatch, a long white beard; gold armor over a blue robe.
  odin: ({ box, face, lx, ly }) => {
    if (box === 'head') {
      if (face === 'bottom') return 'beard';
      if (face === 'front') { if (ly <= 1) return 'gold'; if (ly === 3 && lx === 5) return 'eye'; if (ly === 3 && lx >= 1 && lx <= 3) return 'dark'; if (ly >= 4) return 'beard'; return 'skin'; }
      if ((face === 'left' || face === 'right') && ly <= 2) return 'gold';
      return ly <= 1 ? 'gold' : 'beard';
    }
    if (box === 'body') { if (face === 'front' && ly <= 4) return lx >= 2 && lx <= 5 ? 'beard' : 'gold'; if (ly === 6) return 'gold'; return 'robe'; }
    if (box === 'arm') return ly <= 3 ? 'gold' : ly >= 9 ? 'skin' : 'robe';
    if (box === 'leg') return ly >= 9 ? 'gold' : 'robe';
    return 'robe';
  },
  // An Asgardian: fair hair, a silver helm with a gold band, silver armor with gold trim over red cloth.
  asgardian: ({ box, face, lx, ly }) => {
    if (box === 'head') {
      if (face === 'bottom') return 'skin';
      if (face === 'front') { if (ly <= 1) return ly === 1 ? 'gold' : 'silver'; if (ly === 3 && (lx === 2 || lx === 5)) return 'eye'; if (lx === 0 || lx === 7) return 'hair'; return 'skin'; }
      if (face === 'top') return 'silver';
      return ly <= 1 ? 'silver' : 'hair';
    }
    if (box === 'body') { if (face === 'front' && (lx === 0 || lx === 7)) return 'gold'; if (ly === 7) return 'gold'; return ly < 7 ? 'silver' : 'cloth'; }
    if (box === 'arm') return ly <= 3 ? 'silver' : ly >= 9 ? 'gold' : 'cloth';
    if (box === 'leg') return ly >= 8 ? 'silver' : 'cloth';
    return 'cloth';
  },
  // Loki: a gold horned helmet over a green-and-black coat with gold trim.
  loki: ({ box, face, lx, ly, n }) => {
    if (box === 'head') {
      if (face === 'bottom') return null;
      if (face === 'top') return (lx <= 1 || lx >= 6) ? 'gold' : 'gold';
      if (face === 'front') { if (ly <= 1) return 'gold'; if (ly === 2 && (lx === 0 || lx === 7)) return 'gold'; if (ly >= 2 && (lx === 0 || lx === 7)) return 'gold'; if (ly === 3 && (lx === 2 || lx === 5)) return 'eye'; return ly >= 2 ? 'skin' : 'gold'; }
      return ly <= 2 ? 'gold' : 'dark';
    }
    if (box === 'body') { if (!side(face)) return null; if (face === 'front' && (lx === 3 || lx === 4)) return 'gold'; if (ly === 9) return 'gold'; return ly < 6 ? 'green' : 'dark'; }
    if (box === 'arm') return ly <= 2 ? 'gold' : ly >= 9 ? 'gold' : 'green';
    if (box === 'leg') return ly >= 9 ? 'gold' : n === 1 ? 'dark' : 'green';
    return 'green';
  },
  // Red Skull: a red skull face, a black uniform with a red belt band, grey gloves.
  hydra: ({ box, face, lx, ly }) => {
    if (box === 'head') {
      if (face === 'bottom') return null;
      if (face === 'front') { if ((ly === 2 || ly === 3) && (lx === 1 || lx === 2 || lx === 5 || lx === 6)) return 'dark'; if (ly === 5 && lx >= 3 && lx <= 4) return 'dark'; if (ly === 6 && lx >= 2 && lx <= 5) return lx % 2 ? 'dark' : 'red'; return 'red'; }
      return 'red';
    }
    if (box === 'body') { if (!side(face)) return null; if (ly === 9) return 'red'; if (face === 'front' && ly >= 2 && ly <= 4 && lx >= 2 && lx <= 5) return (lx + ly) % 2 ? 'red' : 'dark'; return 'dark'; }
    if (box === 'arm') return ly >= 9 ? 'gray' : 'dark';
    if (box === 'leg') return ly >= 8 ? 'gray' : 'dark';
    return 'dark';
  },
  // Ultron: a silver robot, its eyes and mouth a red glow, dark joints.
  ultron: ({ box, face, lx, ly }) => {
    if (box === 'head') {
      if (face === 'bottom') return null;
      if (face === 'front') { if (ly === 3 && (lx === 1 || lx === 2 || lx === 5 || lx === 6)) return 'eye'; if (ly === 6 && lx >= 2 && lx <= 5) return 'eye'; if (lx === 0 || lx === 7) return 'dark'; return 'silver'; }
      return ly % 3 === 0 ? 'dark' : 'silver';
    }
    if (box === 'body') { if (!side(face)) return null; if (face === 'front' && Math.abs(lx - 3.5) < 1 && ly >= 3 && ly <= 4) return 'eye'; if (ly === 6 || lx === 0 || lx === 7) return 'dark'; return 'silver'; }
    if (box === 'arm') return ly === 4 || ly === 8 ? 'dark' : 'silver';
    if (box === 'leg') return ly === 5 || ly === 9 ? 'dark' : 'silver';
    return 'silver';
  },
  // Venom: black all over, white spider on the chest, great white eyes and a jagged white grin.
  symbiote: ({ box, face, lx, ly }) => {
    if (box === 'head') {
      if (face === 'bottom') return null;
      if (face === 'front') { if ((ly === 1 || ly === 2 || ly === 3) && ((lx >= 0 && lx <= 2) || (lx >= 5 && lx <= 7)) && !(ly === 1 && (lx === 2 || lx === 5))) return 'white'; if (ly === 5 || ly === 7) return lx % 2 ? 'teeth' : 'black'; if (ly === 6) return lx >= 2 && lx <= 5 ? 'tongue' : 'teeth'; return 'black'; }
      return 'black';
    }
    if (box === 'body') { if (!side(face)) return null; if (face === 'front' && ((lx === 3 || lx === 4) && ly >= 1 && ly <= 6)) return 'white'; if (face === 'front' && ly === 3 && (lx <= 1 || lx >= 6)) return 'white'; if (face === 'front' && (ly - 2 === Math.abs(lx - 3.5) - 0.5)) return 'white'; return 'black'; }
    return 'black';
  },
  pym: ({ box, face, lx, ly, n }) => {
    if (box === 'head') {
      if (face === 'bottom') return null;
      if (face === 'front') {
        if ((ly === 2 || ly === 3) && (lx === 1 || lx === 2 || lx === 5 || lx === 6)) return 'glow';
        if ((ly === 5 || ly === 6) && lx >= 2 && lx <= 5) return lx % 2 ? 'dark' : 'silver';
        return 'silver';
      }
      if (face === 'top' && (lx === 1 || lx === 6) && ly <= 2) return 'red'; // (antennae)
      return ly >= 5 ? 'red' : 'silver';
    }
    if (box === 'body') {
      if (!side(face)) return null;
      if (n === 1 && ly === 9) return 'silver';
      if (face === 'front' && (lx === 1 || lx === 6)) return 'dark';
      if (face === 'front' && n === 1 && ly >= 2 && ly <= 4 && lx >= 3 && lx <= 4) return 'dark';
      return 'red';
    }
    if (box === 'arm') return ly >= 9 ? 'dark' : lx === 1 && face === 'left' ? 'dark' : 'red';
    if (box === 'leg') return n === 1 ? 'dark' : (lx === 1 && face === 'front' ? 'dark' : 'red');
    return 'red';
  },
  // Doctor Strange: dark hair greying at the temples (the face open); a blue tunic, the Eye of Agamotto on a gold
  // amulet, a wrapped sash; tan gloves and boots; the Cloak of Levitation red behind, its collar high.
  mystic: ({ box, face, lx, ly, n, cloak }) => {
    if (box === 'head') {
      if (face === 'bottom') return null;
      if (face === 'front') return ly === 0 ? 'hair' : (lx === 0 || lx === 7) && ly <= 2 ? 'gray' : null;
      if ((face === 'left' || face === 'right') && ly >= 1 && ly <= 3 && lx >= 4) return 'gray';
      return face === 'top' || ly <= 4 ? 'hair' : null;
    }
    if (box === 'body') {
      if (!side(face)) return null;
      if (cloak && face === 'back' && n === 1) return 'cape';
      if (cloak && n === 1 && ly === 0 && (lx <= 1 || lx >= 6)) return 'cape'; // (the collar)
      if (face === 'front' && n === 1 && (ly === 1 || ly === 2) && (lx === 3 || lx === 4)) return ly === 1 && lx === 3 ? 'eye' : 'gold';
      if (n === 1 && ly >= 7 && ly <= 9) return ly === 8 ? 'gold' : 'sash';
      return 'blue';
    }
    if (box === 'arm') { if (cloak && ly <= 1) return 'cape'; return ly >= 8 ? 'tan' : 'blue'; }
    if (box === 'leg') return n === 1 ? 'tan' : 'blue';
    return 'blue';
  },
  // Ghost Rider: a flaming skull (bone, dark sockets and teeth, fire for hair); a black leather jacket crossed by
  // silver chains, studded shoulders; leather trousers and boots.
  hellfire: ({ box, face, lx, ly, n }) => {
    if (box === 'head') {
      if (face === 'bottom') return null;
      if (face === 'front') {
        if (ly <= 1) return 'fire';
        if (ly === 3 && (lx === 1 || lx === 2 || lx === 5 || lx === 6)) return 'dark';
        if (ly === 4 && (lx === 3 || lx === 4)) return 'dark';
        if (ly === 6 && lx >= 1 && lx <= 6) return lx % 2 ? 'dark' : 'bone';
        return 'bone';
      }
      return face === 'top' || ly <= 3 || (face === 'back' && ly <= 5) ? 'fire' : 'bone';
    }
    if (box === 'body') {
      if (!side(face)) return null;
      if (n === 1 && face === 'front' && (lx === ly || lx === ly - 4)) return 'chain';
      if (n === 1 && face === 'back' && (7 - lx === ly || 7 - lx === ly - 4)) return 'chain';
      return 'leather';
    }
    if (box === 'arm') return ly <= 1 && (lx + ly) % 2 === 0 ? 'chain' : ly === 8 ? 'chain' : 'leather';
    if (box === 'leg') return n === 1 && ly === 8 ? 'chain' : 'leather';
    return 'leather';
  },
  // Aquaman: a gold circlet in long blond hair (the face open); orange scales, a gold belt; green gauntlets with fins,
  // green scaled legs and boots.
  atlantean: ({ box, face, lx, ly, n }) => {
    const scales = (lx + (ly % 2)) % 2 === 0 ? 'scale' : 'orange';
    if (box === 'head') {
      if (face === 'bottom') return null;
      if (face === 'front') return ly === 0 ? 'gold' : (lx === 0 || lx === 7) && ly <= 5 ? 'hair' : null;
      if (face === 'back' || face === 'top') return 'hair';
      return ly === 0 ? 'gold' : ly <= 6 ? 'hair' : null;
    }
    if (box === 'body') {
      if (!side(face)) return null;
      if (n === 1 && (ly === 9 || ly === 10)) return 'gold';
      return n === 2 ? 'green' : scales;
    }
    if (box === 'arm') return ly >= 6 ? (face === 'left' && ly <= 8 && lx >= 2 ? 'orange' : 'green') : scales;
    if (box === 'leg') return 'green';
    return 'orange';
  },
  // The Hulk (his trousers bring the rest): green skin, dark hair, a scowl; torn purple trousers, bare feet.
  // Captain America: a blue helmet with white wings and an A, a blue chest with the white star and red and white
  // stripes below, red gloves and boots, a brown belt.
  captain: ({ box, face, lx, ly }) => {
    if (box === 'head') {
      if (face === 'bottom') return 'skin';
      if (face === 'front') { if (ly >= 4) return 'skin'; if (ly === 3 && (lx === 2 || lx === 5)) return 'white'; if (ly <= 1 && (lx === 3 || lx === 4)) return 'white'; return 'blue'; }
      if ((face === 'left' || face === 'right') && ly >= 2 && ly <= 3 && lx >= 2 && lx <= 5) return 'white';
      return 'blue';
    }
    if (box === 'body') {
      if (face === 'front' && ly >= 1 && ly <= 4 && Math.abs(lx - 3.5) + Math.abs(ly - 2.5) <= 2) return 'white';
      if (ly === 10) return 'leather';
      if (face === 'front' && ly >= 6 && ly <= 9) return lx % 2 ? 'red' : 'white';
      return 'blue';
    }
    if (box === 'arm') return ly >= 8 ? 'red' : 'blue';
    if (box === 'leg') return ly >= 7 ? 'red' : 'blue';
    return 'blue';
  },
  // Thanos: a gold crested helmet over a purple face, gold shoulders and chest plates on blue, gold boots.
  titan: ({ box, face, lx, ly }) => {
    if (box === 'head') {
      if (face === 'top') return lx === 3 || lx === 4 ? 'gold' : 'gold';
      if (face === 'front') { if (ly <= 1) return 'gold'; if (ly === 3 && (lx === 2 || lx === 5)) return 'eye'; if (ly >= 2 && (lx === 0 || lx === 7)) return 'gold'; if (ly >= 5 && lx >= 2 && lx <= 5 && ly % 2) return 'dark'; return 'skin'; }
      return 'gold';
    }
    if (box === 'body') { if (face === 'front' && ly <= 5 && (lx <= 2 || lx >= 5)) return 'gold'; if (ly === 6 || ly === 10) return 'gold'; return ly < 6 && face === 'front' ? 'blue' : 'blue'; }
    if (box === 'arm') return ly <= 3 ? 'gold' : ly >= 8 ? 'skin' : 'blue';
    if (box === 'leg') return ly >= 8 ? 'gold' : 'blue';
    return 'blue';
  },
  hulk: ({ box, face, lx, ly }) => {
    if (box === 'head') {
      if (face === 'top' || face === 'back') return 'hair';
      if (face === 'bottom') return 'skin';
      if (face === 'front') {
        if (ly === 0) return 'hair';
        if (ly === 2 && lx >= 1 && lx <= 6 && lx !== 3 && lx !== 4) return 'dark';
        if (ly === 3 && (lx === 2 || lx === 5)) return 'eye';
        if (ly === 3 && (lx === 1 || lx === 6)) return 'dark';
        if (ly === 6 && lx >= 2 && lx <= 5) return 'dark';
        return 'skin';
      }
      return ly <= 1 ? 'hair' : 'skin';
    }
    if (box === 'body') {
      if (face === 'front' && (ly === 3 || (ly >= 6 && ly <= 9 && (lx === 3 || lx === 4 || ly === 7)))) return 'shade';
      return ly >= 11 ? 'purple' : 'skin';
    }
    if (box === 'arm') return ly === 4 && face === 'front' ? 'shade' : 'skin';
    if (box === 'leg') { if (ly <= 8) return 'purple'; if (ly === 9) return (lx + (face === 'front' ? 0 : 1)) % 2 ? 'purple' : 'skin'; return 'skin'; }
    return 'skin';
  },
};
/** Which pixels a hero's suit may fill: vanilla's coverage, plus the whole face (masks) and the whole arms (sleeves). */
function heroCover(n, x, y, full) {
  if (full) return !!faceAt(x, y);
  if ((COVER[n][y]?.[x] ?? '.') === '#') return true;
  if (n !== 1) return false;
  const f = faceAt(x, y); if (!f) return false;
  return (f.box === 'head' && f.face === 'front') || f.box === 'arm' || (f.box === 'body' && f.face !== 'top' && f.face !== 'bottom'); // (and the neck)
}

/** One armor layer of a hero's suit. */
export function heroLayer(n, hero, { cloak = false, full = false } = {}) {
  const H = HERO[hero]; const design = DESIGNS[hero]; const c = canvas(64, 32);
  const roleAt = (x, y) => { if (!heroCover(n, x, y, full)) return null; const f = faceAt(x, y); return f ? design({ ...f, n, cloak }) : null; };
  for (let y = 0; y < 32; y++) for (let x = 0; x < 64; x++) {
    const role = roleAt(x, y); if (!role) continue;
    const f = faceAt(x, y); const { face, lx, ly, fw, fh } = f; const r = H[role];
    if (role === 'fire') { c.set(x, y, r[clamp(Math.round(2 + (fh - ly) / fh * 3 + (hash(x, y, 21) - 0.5) * 1.6), 1, 5)]); continue; }
    if (GLOWS.has(role)) { c.set(x, y, r[(lx + ly) % 3 === 0 ? 5 : 4]); continue; }
    const cut = (dx, dy) => { const g = faceAt(x + dx, y + dy); return !g || g.face !== face || g.box !== f.box || !roleAt(x + dx, y + dy); };
    const other = (dx, dy) => !cut(dx, dy) && roleAt(x + dx, y + dy) !== role;
    let t = 3 + (FACE_LIGHT[face] ?? 0) * 0.5 + (hash(x, y, 5 + n) - 0.5) * 0.6;
    if (cut(0, -1) || cut(-1, 0)) t += 0.9;
    if (cut(0, 1) || cut(1, 0)) t -= 1.2;
    if (other(0, 1) || other(1, 0)) t -= 0.7; // (a little shadow where one part meets another)
    if ((lx === 1 || lx === fw - 2) && (ly === 1 || ly === fh - 2) && fw > 3 && fh > 3 && side(face) && (role === 'steel' || role === 'gold' || role === 'red')) t = 4.8; // (rivets)
    c.set(x, y, r[Math.round(clamp(t, 0, 5))]);
  }
  return c;
}

/** Captain America's shield: red and white rings round a blue centre with a white star. */
export function shieldIcon() {
  const c = canvas(16); const R = ramp({ h: 356, s: 0.72, l: 0.45 }); const W = ramp({ h: 220, s: 0.08, l: 0.86, spread: 0.5 }); const B = ramp({ h: 224, s: 0.65, l: 0.4 });
  const star = new Set(['7,5', '8,5', '7,6', '8,6', '5,7', '6,7', '7,7', '8,7', '9,7', '10,7', '6,8', '7,8', '8,8', '9,8', '6,9', '9,9', '5,10', '10,10']);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const d = Math.hypot(x - 7.5, y - 7.5); if (d > 7.6) continue;
    const r = d > 6.4 ? R : d > 5.1 ? W : d > 3.8 ? R : (star.has(`${x},${y}`) ? W : B);
    let t = d > 7 ? 0 : 3 + ((7.5 - x) + (7.5 - y)) * 0.12 + (hash(x, y, 11) - 0.5) * 0.4;
    if (d > 6.4 && d <= 7) t -= 0.3;
    c.set(x, y, r[Math.round(clamp(t, 0, 5))]);
  }
  return c;
}

/**
 * A mob's 64 × 64 skin (the player layout) in a hero's suit: the upper armor layer for head, body and arms, the lower
 * for the legs, each drawn over every face; left limbs copied from the right. `goon`: darker, with a plain visor.
 */
export function heroSkin(hero, { goon = false } = {}) {
  const top = heroLayer(1, hero, { full: true }); const low = heroLayer(2, hero, { full: true }); const c = canvas(64, 64); const base = underSkin(hero);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 64; x++) {
    const leg = x < 16 && y >= 16; const src = leg ? low : top; let px = src.get(x, y);
    if (!px[3] && leg) px = top.get(x, y);
    if (!px[3]) px = base.get(x, y); // (what the suit leaves open: the face and hair, the clothes)
    if (goon && px[3]) { px = [px[0] * 0.62, px[1] * 0.62, px[2] * 0.66, 255].map(Math.round); }
    c.set(x, y, px[3] ? px : null);
  }
  if (goon) { // (a dark visor with two red eyes over the face)
    for (let y = 9; y < 14; y++) for (let x = 8; x < 16; x++) c.set(x, y, y === 11 && (x === 10 || x === 13) ? [235, 40, 40, 255] : [24, 26, 32, 255]);
  }
  // Left arm (32,48) and left leg (16,48) from the right ones (40,16) and (0,16).
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { c.set(32 + x, 48 + y, c.get(40 + x, 16 + y)); c.set(16 + x, 48 + y, c.get(x, 16 + y)); }
  return c;
}

// ---------- vanilla finish (every item, every pack) ----------
const rgbHsl = ([r, g, b]) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b); const mn = Math.min(r, g, b); const l = (mx + mn) / 2; const d = mx - mn; const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0; let h = 0; if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [(h * 60 + 360) % 360, s, l]; };
const hslRgb = (h, s, l) => { const c = (1 - Math.abs(2 * l - 1)) * s; const x = c * (1 - Math.abs(((h / 60) % 2) - 1)); const m = l - c / 2; const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]; return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)]; };
/**
 * Finishes an item icon as vanilla's are: its outline a deep shade of the colour inside it (not black), its edges
 * lit on the top and left and shaded on the bottom and right, no pure black anywhere. Returns a new canvas.
 */
export function finish(src) {
  const w = src.w; const h = src.h; const out = canvas(w, h); const A = (x, y) => (src.get(x, y)[3] > 0);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const px = src.get(x, y); if (!px[3]) continue;
    const edge = !A(x + 1, y) || !A(x - 1, y) || !A(x, y + 1) || !A(x, y - 1);
    let [hh, s, l] = rgbHsl(px);
    if (edge) {
      // (The colour inside it, deepened: vanilla outlines take the hue of what they outline.)
      const inner = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].map(([dx, dy]) => src.get(x + dx, y + dy)).filter((q) => q[3] && rgbHsl(q)[2] > l);
      if (inner.length) { const q = inner.sort((a, b) => rgbHsl(b)[2] - rgbHsl(a)[2])[Math.floor(inner.length / 2)]; [hh, s] = rgbHsl(q); }
      const litSide = !A(x - 1, y) || !A(x, y - 1); const shadeSide = !A(x + 1, y) || !A(x, y + 1);
      l = Math.max(0.07, Math.min(l, shadeSide && !litSide ? 0.16 : 0.24)); s = Math.min(1, s * 1.05 + 0.04);
    } else l = Math.max(0.1, l);
    out.set(x, y, [...hslRgb(hh, s, l), 255]);
  }
  return out;
}
/** Vanilla-shaped silhouettes for the icons that were off-style. */
export const VANILLA_SHAPES = {
  gem: ['................', '................', '................', '.....mmmmmm.....', '....mMMMmmmm....', '...mMMmmmmmmm...', '..mMmmmmmmmmmm..', '..mmmmmmmmmmmm..', '...mmmmmmmmmm...', '....mmmmmmmm....', '.....mmmmmm.....', '......mmmm......', '.......mm.......', '................', '................', '................'],
  glove: ['................', '.......g.g......', '......gG.gG.g...', '......gg.gg.gG..', '....g.gg.gg.gg..', '....gGgggggggggg', '....gsgmgrgpgggg', '.....ggggggggggg', '.....ggtgggggggg', '......gggogggggg', '.......gggggggg.', '.......hhhhhhh..', '.......hHhhhhh..', '.......hhhhhhh..', '................', '................'],
  parchment: ['................', '.pppppppppppppp.', '.pqqqqqqqqqqqqp.', '.pqqwwqqqqqwqqp.', '.pqwwwwqqqwwwqp.', '.pqqwwqqqqqwqqp.', '.pqqqqqqqqqqqqp.', '.pqqqqqqqxqqqqp.', '.pqqqqqqxxxqqqp.', '.pqqwwqqqxqqqqp.', '.pqwwwwqqqqqwqp.', '.pqqwwqqqqqwwqp.', '.pqqqqqqqqqqqqp.', '.pppppppppppppp.', '................', '................'],
  note: ['................', '................', '................', '..............nn', '...........nnccn', '........nnccccn.', '.....nnccc$cccn.', '..nnccccc$$$ccn.', '.nccooccc$$cccn.', '.nccccccc$ccnn..', '.nccccooccnn....', '..nccccccn......', '..nnnnnnn.......', '................', '................', '................'],
  house: ['................', '.......rr.......', '......rRRr......', '.....rRRrrr.....', '....rRRrrrrr....', '...rRRrrrrrrr...', '..rrrrrrrrrrrr..', '...wwwwwwwssss..', '...wggwwwwssss..', '...wggwddwssss..', '...wwwwddwssss..', '...wwwwddwssss..', '...bbbbbbbbbbb..', '................', '................', '................'],
  handset: ['................', '.....kkkkkk.....', '....kmmmmmmk....', '....kmkkkkmk....', '....kssssssk....', '....ksSssssk....', '....kssssssk....', '....ksbsbssk....', '....kssssssk....', '....ksbsbssk....', '....kssssssk....', '....kmmmmmmk....', '....kmmhhmmk....', '.....kkkkkk.....', '................', '................'],
};


// ---------- 3.6.0: faces under the suits, and armor icons drawn from each hero's own suit ----------
/** Who's under each suit where it leaves them open: skin, hair (and a beard), eyes; dark clothes elsewhere. */
const UNDER = {
  uru: { hair: ramp({ h: 42, s: 0.6, l: 0.58 }), beard: true }, mystic: { hair: ramp({ h: 25, s: 0.2, l: 0.14, spread: 0.45 }), temples: true, beard: true },
  atlantean: { hair: ramp({ h: 40, s: 0.55, l: 0.52 }), beard: true, long: true }, loki: { hair: ramp({ h: 220, s: 0.15, l: 0.1, spread: 0.4 }), long: true },
  titan: { skin: ramp({ h: 278, s: 0.28, l: 0.42 }), hair: ramp({ h: 278, s: 0.28, l: 0.36 }) }, hulk: { skin: ramp({ h: 105, s: 0.45, l: 0.38 }), hair: ramp({ h: 140, s: 0.25, l: 0.1, spread: 0.4 }) },
  adamantium: { hair: ramp({ h: 25, s: 0.25, l: 0.12, spread: 0.45 }), beard: true }, hellfire: { skin: ramp({ h: 45, s: 0.15, l: 0.82, spread: 0.6 }), hair: ramp({ h: 28, s: 0.98, l: 0.58, spread: 0.9 }) },
};
export function underSkin(hero) {
  const U = UNDER[hero] ?? {}; const skin = U.skin ?? ramp({ h: 25, s: 0.32, l: 0.6 }); const hair = U.hair ?? ramp({ h: 28, s: 0.35, l: 0.22, spread: 0.5 }); const cloth = ramp({ h: 220, s: 0.12, l: 0.18, spread: 0.5 });
  const white = ramp({ h: 0, s: 0, l: 0.95, spread: 0.1 }); const iris = ramp({ h: 205, s: 0.5, l: 0.4 }); const grey = ramp({ h: 0, s: 0, l: 0.7, spread: 0.3 }); const c = canvas(64, 32);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 64; x++) {
    const f = faceAt(x, y); if (!f) continue; const { box, face, lx, ly } = f; let r = cloth;
    if (box === 'head') {
      r = skin;
      if (face === 'top' || face === 'back' || (face !== 'front' && face !== 'bottom' && (ly <= 2 || (U.long && ly <= 6)))) r = hair;
      if (face === 'front') {
        if (ly <= 1) r = hair; if (U.temples && ly <= 2 && (lx === 0 || lx === 7)) r = grey;
        if (ly === 3 && (lx === 1 || lx === 6)) r = white; if (ly === 3 && (lx === 2 || lx === 5)) r = iris;
        if (U.beard && (ly >= 6 || (ly === 5 && (lx <= 1 || lx >= 6)))) r = hair; if (ly === 6 && lx >= 3 && lx <= 4 && !U.beard) r = ramp({ h: 5, s: 0.4, l: 0.4 });
      }
      if (face === 'bottom') r = U.beard ? hair : skin;
    }
    if ((box === 'arm') && ly >= 9) r = skin;
    c.set(x, y, r[3 + (face === 'top' ? 1 : face === 'back' || face === 'bottom' ? -1 : 0)]);
  }
  return c;
}
/**
 * A hero's helmet or chestplate icon, drawn from their own suit (so each looks like that hero, not one shape in many
 * colours): the helmet the front of the head as the suit covers it; the chestplate the chest and both arms.
 */
export function heroIcon(piece, hero) {
  const L = heroLayer(1, hero); const c = canvas(16);
  if (piece === 'helmet') {
    // (An open-faced helmet, Thor's or Doctor Strange's say, shown on its hero's face, or it'd be a thin frame.)
    let n = 0; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (L.get(8 + x, 8 + y)[3]) n++;
    const face = n < 40 ? underSkin(hero) : null;
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { let px = L.get(8 + x, 8 + y); if (!px[3] && face) px = face.get(8 + x, 8 + y); if (!px[3]) continue; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) c.set(x * 2 + a, y * 2 + b, px); }
  }
  else if (piece === 'chestplate') {
    for (let y = 0; y < 12; y++) { for (let x = 0; x < 8; x++) { const px = L.get(20 + x, 20 + y); if (px[3]) c.set(4 + x, 2 + y, px); } for (let x = 0; x < 4; x++) { const px = L.get(44 + x, 20 + y); if (px[3]) { c.set(x, 2 + y, px); c.set(15 - x, 2 + y, px); } } }
  } else if (piece === 'leggings') {
    // (The legs as the leggings layer paints them, each leg widened to 6 and drawn a little taller, side by side.)
    const L2 = heroLayer(2, hero); const legs = heroLayer(2, hero, { full: true });
    for (let y = 0; y < 14; y++) for (let x = 0; x < 6; x++) { const sy = Math.min(11, Math.floor(y * 12 / 14)); const sx = Math.min(3, Math.floor(x * 4 / 6)); let px = L2.get(4 + sx, 20 + sy); if (!px[3]) px = legs.get(4 + sx, 20 + sy); if (!px[3]) continue; c.set(2 + x, 1 + y, px); c.set(13 - x, 1 + y, px); }
  } else {
    // (The boots: the feet of the suit, each foot twice the size.)
    const full = heroLayer(1, hero, { full: true });
    for (let y = 0; y < 8; y++) for (let x = 0; x < 6; x++) { const sy = 8 + Math.floor(y / 2); const sx = Math.min(3, Math.floor(x * 4 / 6)); let px = L.get(4 + sx, 20 + sy); if (!px[3]) px = full.get(4 + sx, 20 + sy); if (!px[3]) continue; c.set(1 + x, 5 + y, px); c.set(14 - x, 5 + y, px); } // (two boots, a gap between)
  }
  return finish(c);
}
