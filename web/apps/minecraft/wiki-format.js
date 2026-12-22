// 📖 Minecraft Wiki → Formatting codes: the § codes (colors and formatting), and a name styled with them made into
// what each place in the game takes: the § codes themselves (an anvil, a sign or a book in Bedrock; chat in both),
// & codes (server plugins), a /give command with a custom name (Java, which doesn't take § in an anvil), a /tellraw
// line, and a server's MOTD (\u00A7). Facts as the Minecraft Wiki's Formatting codes page gives them.

/** The color codes: [code, id, name, hex, java, bedrock]. (Bedrock's gray is lighter; its material colors, g–v, are its own.) */
export const COLORS = [
  ['0', 'black', 'Black', '#000000', true, true],
  ['1', 'dark_blue', 'Dark Blue', '#0000AA', true, true],
  ['2', 'dark_green', 'Dark Green', '#00AA00', true, true],
  ['3', 'dark_aqua', 'Dark Aqua', '#00AAAA', true, true],
  ['4', 'dark_red', 'Dark Red', '#AA0000', true, true],
  ['5', 'dark_purple', 'Dark Purple', '#AA00AA', true, true],
  ['6', 'gold', 'Gold', '#FFAA00', true, true],
  ['7', 'gray', 'Gray', '#AAAAAA', true, true],
  ['8', 'dark_gray', 'Dark Gray', '#555555', true, true],
  ['9', 'blue', 'Blue', '#5555FF', true, true],
  ['a', 'green', 'Green', '#55FF55', true, true],
  ['b', 'aqua', 'Aqua', '#55FFFF', true, true],
  ['c', 'red', 'Red', '#FF5555', true, true],
  ['d', 'light_purple', 'Light Purple', '#FF55FF', true, true],
  ['e', 'yellow', 'Yellow', '#FFFF55', true, true],
  ['f', 'white', 'White', '#FFFFFF', true, true],
  ['g', 'minecoin_gold', 'Minecoin Gold', '#DDD605', false, true],
  ['h', 'material_quartz', 'Quartz', '#E3D4D1', false, true],
  ['i', 'material_iron', 'Iron', '#CECACA', false, true],
  ['j', 'material_netherite', 'Netherite', '#443A3B', false, true],
  ['m', 'material_redstone', 'Redstone', '#971607', false, true],
  ['n', 'material_copper', 'Copper', '#B4684D', false, true],
  ['p', 'material_gold', 'Gold (material)', '#DEB12D', false, true],
  ['q', 'material_emerald', 'Emerald', '#47A036', false, true],
  ['s', 'material_diamond', 'Diamond', '#2CBAA8', false, true],
  ['t', 'material_lapis', 'Lapis', '#21497B', false, true],
  ['u', 'material_amethyst', 'Amethyst', '#9A5CC6', false, true],
  ['v', 'material_resin', 'Resin', '#EB7114', false, true],
];
/** Bedrock's §7 gray is lighter than Java's. */
export const BEDROCK_GRAY = '#C6C6C6';

/** The formatting codes: [code, key (as in a text component), name, java, bedrock]. Bedrock has no underline or strikethrough (its §m and §n are colors). */
export const FORMATS = [
  ['l', 'bold', 'Bold', true, true],
  ['o', 'italic', 'Italic', true, true],
  ['n', 'underlined', 'Underline', true, false],
  ['m', 'strikethrough', 'Strikethrough', true, false],
  ['k', 'obfuscated', 'Obfuscated', true, true],
];

/** How long a name an anvil takes (codes count in Bedrock). */
export const ANVIL_LIMIT = { bedrock: 30, java: 50 };

export const colorOf = (code) => COLORS.find((c) => c[0] === code) ?? null;
export const colorsFor = (edition) => COLORS.filter((c) => (edition === 'java' ? c[4] : c[5]));
export const formatsFor = (edition) => FORMATS.filter((f) => (edition === 'java' ? f[3] : f[4]));
/** The color shown for a code in an edition (hex). */
export const hexOf = (code, edition = 'java') => (code === '7' && edition === 'bedrock' ? BEDROCK_GRAY : colorOf(code)?.[3] ?? '#FFFFFF');
/** The game's drop shadow under text of a color: the same color at a quarter of its brightness. */
export function shadowOf(hex) {
  const n = parseInt(hex.slice(1), 16); const q = (v) => Math.floor(v / 4);
  return `#${[q(n >> 16), q((n >> 8) & 255), q(n & 255)].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/** @typedef {{ text: string, color: string|null, bold?: boolean, italic?: boolean, underlined?: boolean, strikethrough?: boolean, obfuscated?: boolean }} Part */

/** A name split into parts to style one by one: 'whole' (one part), 'words' (each word, its space with it) or 'letters'. */
export function splitName(text, by = 'whole') {
  if (by === 'letters') return [...text].map((ch) => ({ text: ch }));
  if (by === 'words') return (text.match(/\S+\s*|\s+/g) ?? []).map((t) => ({ text: t }));
  return text ? [{ text }] : [];
}

/** Colors spread over parts, one after another (🌈 a rainbow, a gradient of a few), spaces skipped. */
export function spread(parts, codes) {
  let k = 0;
  return parts.map((p) => (p.text.trim() ? { ...p, color: codes[k++ % codes.length] } : p));
}

const FKEYS = FORMATS.map((f) => f[1]);
const fcode = Object.fromEntries(FORMATS.map((f) => [f[1], f[0]]));

/**
 * The § codes for parts (see the top), as short as they can be and right for the edition: a part's color first, then its
 * formatting (in Java a color code ends the formatting before it, so formatting always comes after the color); formatting
 * that stops is ended with §r. `mark`: '§' or '&'.
 */
export function toCodes(parts, { edition = 'java', mark = '§' } = {}) {
  const allowed = new Set(formatsFor(edition).map((f) => f[1]));
  let out = ''; let cur = { color: null, f: new Set() };
  for (const p of parts) {
    if (!p.text) continue;
    // (A space shows no color: it just carries on, unless it's underlined or struck through, which show on it.)
    if (!p.text.trim() && !p.underlined && !p.strikethrough) { out += p.text; continue; }
    const want = new Set(FKEYS.filter((k) => p[k] && allowed.has(k)));
    const color = p.color ?? null;
    const drops = [...cur.f].some((k) => !want.has(k));
    const colorChanges = color !== cur.color;
    if (drops || (colorChanges && color == null)) {
      // (Something ends: everything reset, then this part's style from scratch.)
      out += `${mark}r`; cur = { color: null, f: new Set() };
      if (color) { out += mark + color; cur.color = color; }
      for (const k of want) out += mark + fcode[k];
      cur.f = want;
    } else {
      if (colorChanges) {
        out += mark + color; cur.color = color;
        // (Java: a color ends the formatting before it, so it's given again. Bedrock keeps it.)
        if (edition === 'java') { for (const k of want) out += mark + fcode[k]; cur.f = new Set(want); }
      }
      for (const k of want) if (!cur.f.has(k)) { out += mark + fcode[k]; cur.f.add(k); }
    }
    out += p.text;
  }
  return out;
}

/** A part as a text component's fields (only those set). */
function comp(p) {
  const o = { text: p.text };
  if (p.color) o.color = colorOf(p.color)?.[1] ?? 'white';
  for (const k of FKEYS) if (p[k]) o[k] = true;
  return o;
}
/** SNBT (Java 1.21.5+ commands): keys bare, strings in double quotes. */
function snbt(v) {
  if (Array.isArray(v)) return `[${v.map(snbt).join(',')}]`;
  if (v && typeof v === 'object') return `{${Object.entries(v).map(([k, x]) => `${k}:${snbt(x)}`).join(',')}}`;
  if (typeof v === 'string') return JSON.stringify(v);
  return String(v);
}

/**
 * The name as a text component list for an item's custom name: an empty first part that turns italics off (item names are
 * italic otherwise; every part after it inherits from it), then each part.
 */
export function nameComponents(parts) {
  return [{ text: '', italic: false }, ...parts.filter((p) => p.text).map(comp)];
}

/**
 * /give with a custom name, in Java (an anvil there doesn't take §). `version`: '1.21.5' (SNBT components, the current
 * form) or '1.20.5' (1.20.5–1.21.4: a JSON string).
 */
export function giveCommand(parts, { item = 'diamond_sword', version = '1.21.5', target = '@p' } = {}) {
  const id = String(item || 'diamond_sword').trim().toLowerCase().replace(/^minecraft:/, '').replace(/\s+/g, '_');
  const list = nameComponents(parts);
  if (version === '1.20.5') return `/give ${target} ${id}[custom_name='${JSON.stringify(list).replace(/'/g, "\\'")}']`;
  return `/give ${target} ${id}[custom_name=${snbt(list)}]`;
}

/** /tellraw: the name said in chat (Java: a JSON text component; Bedrock: rawtext with § codes). */
export function tellraw(parts, { edition = 'java', target = '@a' } = {}) {
  if (edition === 'bedrock') return `/tellraw ${target} ${JSON.stringify({ rawtext: [{ text: toCodes(parts, { edition }) }] })}`;
  return `/tellraw ${target} ${JSON.stringify(['', ...parts.filter((p) => p.text).map(comp)])}`;
}

/** A server's MOTD line, as server.properties takes it (§ written \u00A7). */
export const motd = (parts) => `motd=${toCodes(parts, { edition: 'java' }).replace(/§/g, '\\u00A7')}`;

/** How long a name is in an anvil: every character, codes included (Bedrock counts them). */
export const anvilLength = (s) => [...s].length;
