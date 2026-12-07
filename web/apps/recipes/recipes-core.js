// Recipes' rules, apart from the screen: quantities read and scaled ("1 1/2 cups" × 2 → "3 cups", "½ tsp" × 3 →
// "1 1/2 tsp"), a pasted recipe read into its title, servings, ingredients and steps, and an ingredient's plain name
// for shopping ("2 cloves garlic, minced" → "garlic").

const UNICODE = { '½': 0.5, '⅓': 1 / 3, '⅔': 2 / 3, '¼': 0.25, '¾': 0.75, '⅛': 0.125, '⅜': 0.375, '⅝': 0.625, '⅞': 0.875, '⅕': 0.2 };
const NUM = String.raw`(?:\d+\s+\d+\/\d+|\d+\s*[½⅓⅔¼¾⅛⅜⅝⅞⅕]|\d+\/\d+|\d+(?:\.\d+)?|[½⅓⅔¼¾⅛⅜⅝⅞⅕])`;
const LEAD = new RegExp(`^(${NUM})(?:\\s*(?:-|–|to)\\s*(${NUM}))?`);

/** A quantity's number: "1 1/2" → 1.5, "½" → 0.5, "2½" → 2.5, "0.75" → 0.75; NaN if it isn't one. */
export function parseQty(s) {
  const t = String(s).trim();
  let m = /^(\d+)\s+(\d+)\/(\d+)$/.exec(t); if (m) return +m[1] + +m[2] / +m[3];
  m = /^(\d+)\s*([½⅓⅔¼¾⅛⅜⅝⅞⅕])$/.exec(t); if (m) return +m[1] + UNICODE[m[2]];
  m = /^(\d+)\/(\d+)$/.exec(t); if (m) return +m[2] ? +m[1] / +m[2] : NaN;
  if (t in UNICODE) return UNICODE[t];
  return /^\d+(?:\.\d+)?$/.test(t) ? Number(t) : NaN;
}
/** A number said as a cook would: 1.5 → "1 1/2", 0.333 → "1/3", 2.25 → "2 1/4", 0.15 → "0.15". */
export function formatQty(n) {
  if (!Number.isFinite(n)) return '';
  const whole = Math.floor(n + 1e-9); const frac = n - whole;
  const FR = [[0, ''], [1 / 8, '1/8'], [1 / 4, '1/4'], [1 / 3, '1/3'], [3 / 8, '3/8'], [1 / 2, '1/2'], [5 / 8, '5/8'], [2 / 3, '2/3'], [3 / 4, '3/4'], [7 / 8, '7/8'], [1, '']];
  const [v, s] = FR.reduce((b, f) => (Math.abs(f[0] - frac) < Math.abs(b[0] - frac) ? f : b));
  if (Math.abs(v - frac) > 0.04 && n < 10) return String(Math.round(n * 100) / 100);
  const w = v === 1 ? whole + 1 : whole;
  return w && s ? `${w} ${s}` : s || String(w);
}
/** An ingredient line with its leading quantity (or range) times `k`: "1 1/2 cups flour" × 2 → "3 cups flour". */
export function scaleLine(line, k) {
  if (k === 1) return line;
  const m = LEAD.exec(line); if (!m) return line;
  const a = parseQty(m[1]); const b = m[2] ? parseQty(m[2]) : NaN; if (!Number.isFinite(a)) return line;
  return `${formatQty(a * k)}${Number.isFinite(b) ? `–${formatQty(b * k)}` : ''}${line.slice(m[0].length)}`;
}

const UNITS = 'cups?|c\\.|tablespoons?|tbsps?|tbs|tbsp\\.|teaspoons?|tsps?|tsp\\.|grams?|g|kilograms?|kgs?|ounces?|oz|pounds?|lbs?|lb\\.|milliliters?|millilitres?|ml|liters?|litres?|l|quarts?|qt|pints?|pt|gallons?|cloves?|pinch(?:es)?|dash(?:es)?|cans?|jars?|packages?|pkgs?|sticks?|slices?|pieces?|bunch(?:es)?|heads?|sprigs?|handfuls?|large|medium|small|whole';
const UNIT_RE = new RegExp(`^(?:${UNITS})\\b\\.?\\s*(?:of\\s+)?`, 'i');
/** An ingredient's plain name, for shopping: "2 cloves garlic, minced" → "garlic", "1 (14 oz) can tomatoes" → "tomatoes". */
export function itemName(line) {
  let s = String(line).replace(LEAD, '').replace(/\([^)]*\)/g, ' ').trim();
  for (let i = 0; i < 3; i++) s = s.replace(UNIT_RE, '').trim();
  s = s.split(/,|;| - | – |\bfor\b|\bto taste\b|\boptional\b/i)[0].trim();
  return s.replace(/^(?:of|fresh|freshly|chopped|diced|minced|sliced|grated|ground)\s+/i, '').replace(/\s+/g, ' ').toLowerCase();
}

/** A recipe from pasted text: { title, servings, ingredients: [line], steps: [line], notes }. */
export function parseRecipeText(text) {
  const lines = String(text).split(/\r?\n/).map((l) => l.trim());
  let title = ''; let servings = 0; let part = 'pre'; const ingredients = []; const steps = []; const notes = [];
  for (const raw of lines) {
    if (!raw) continue;
    const l = raw.replace(/^[-*•▢☐□]\s*/, '');
    const sv = /\b(?:serves|servings|yield|makes)\b\s*:?\s*(\d+)/i.exec(l); if (sv && !servings) { servings = +sv[1]; if (l.length < 30) continue; }
    if (/^ingredients?\b:?$/i.test(l)) { part = 'ing'; continue; }
    if (/^(?:directions|method|steps|instructions|preparation)\b:?$/i.test(l)) { part = 'steps'; continue; }
    if (/^notes?\b:?$/i.test(l)) { part = 'notes'; continue; }
    if (part === 'pre') { if (!title) { title = l; continue; } if (LEAD.test(l)) { part = 'ing'; ingredients.push(l); continue; } notes.push(l); continue; }
    if (part === 'ing') ingredients.push(l);
    else if (part === 'steps') steps.push(l.replace(/^(?:step\s*)?\d+[.):]\s*/i, ''));
    else notes.push(l);
  }
  return { title: title || 'Untitled recipe', servings: servings || 4, ingredients, steps, notes: notes.join('\n') };
}

/** A new recipe. */
export const newRecipe = (r = {}, now = Date.now()) => ({ id: `r${now.toString(36)}${Math.random().toString(36).slice(2, 6)}`, title: 'New recipe', servings: 4, ingredients: [], steps: [], notes: '', tags: [], added: now, edited: now, ...r });
/** Recipes matching a search (title, ingredients, tags), newest edited first. */
export function findRecipes(list, q = '') {
  const t = String(q).trim().toLowerCase();
  return [...list].filter((r) => !t || [r.title, ...r.ingredients, ...(r.tags ?? [])].join(' ').toLowerCase().includes(t)).sort((a, b) => b.edited - a.edited);
}
