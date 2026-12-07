// Language's rules, apart from the screen: the languages, which on-device models a translation takes (Spanish ↔
// Romanian goes through English), text split into sentences (each model translates one sentence at a time), answers
// checked forgivingly (case, punctuation, a leading article, and accents: right but "watch the accent"), and the
// spaced review of words (Leitner boxes: right moves a word up a box and further off; wrong sends it back to box 1).

export const LANGS = [['en', 'English', '🇬🇧', 'en-US'], ['es', 'Spanish', '🇪🇸', 'es-ES'], ['ro', 'Romanian', '🇷🇴', 'ro-RO']];
export const langName = (c) => LANGS.find((l) => l[0] === c)?.[1] ?? c;
export const voiceLang = (c) => LANGS.find((l) => l[0] === c)?.[3] ?? c;
/** The on-device models (Opus-MT, converted for the browser), each about 113 MB, downloaded once when first used. */
export const MODELS = { 'en-es': 'Xenova/opus-mt-en-es', 'es-en': 'Xenova/opus-mt-es-en', 'en-ro': 'Xenova/opus-mt-en-ro', 'ro-en': 'Xenova/opus-mt-ROMANCE-en' };
export const MODEL_MB = 113;
/** The steps from one language to another: [[from, to, model]] (one, or two through English). */
export function route(from, to) {
  if (from === to) return [];
  if (MODELS[`${from}-${to}`]) return [[from, to, MODELS[`${from}-${to}`]]];
  return [[from, 'en', MODELS[`${from}-en`]], ['en', to, MODELS[`en-${to}`]]];
}
/** Text in sentences, keeping line breaks: [[sentence…], …] by paragraph. */
export function sentences(text, lang = 'en') {
  return String(text).split(/\n/).map((para) => {
    const t = para.trim(); if (!t) return [];
    try { if (typeof Intl !== 'undefined' && Intl.Segmenter) return [...new Intl.Segmenter(lang, { granularity: 'sentence' }).segment(t)].map((s) => s.segment.trim()).filter(Boolean); } catch { /* split below */ }
    return t.match(/[^.!?…]+[.!?…]*["')\]]*\s*/g)?.map((s) => s.trim()).filter(Boolean) ?? [t];
  });
}

// ---- answers ----
const ARTICLES = /^(the|a|an|el|la|los|las|un|una|unos|unas|lo|o|un|niște)\s+/i;
const plain = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[ʼ’]/g, "'");
const tidy = (s) => String(s).toLowerCase().replace(/[¿¡?!.,;:"“”«»()…]/g, ' ').replace(/\s+/g, ' ').trim();
/** Every way an answer may be given: "la casa / el hogar" → each, with and without its article. */
export function accepted(answer) {
  return String(answer).split(/\s*[/;]\s*/).flatMap((a) => { const t = tidy(a.replace(/\([^)]*\)/g, '')); return [t, t.replace(ARTICLES, '')]; }).filter(Boolean);
}
/** An answer checked: 'right', 'accent' (right but for its accents), or 'wrong'. */
export function check(given, answer) {
  const g = tidy(given); if (!g) return 'wrong'; const ok = accepted(answer);
  if (ok.includes(g) || ok.includes(g.replace(ARTICLES, ''))) return 'right';
  const pg = plain(g); if (ok.some((a) => plain(a) === pg || plain(a) === pg.replace(ARTICLES, ''))) return 'accent';
  return 'wrong';
}

// ---- spaced review ----
const DAY = 86400000; export const BOX_DAYS = [0, 1, 2, 4, 8, 16];
/** A word's review after an answer: box up (to 5) and due later if right, back to box 1 (due now) if wrong. */
export function review(card = {}, right, now = Date.now()) {
  const box = right ? Math.min(5, (card.box ?? 0) + 1) : 1;
  return { box, due: now + (right ? BOX_DAYS[box] * DAY : 0), seen: (card.seen ?? 0) + 1, right: (card.right ?? 0) + (right ? 1 : 0), wrong: (card.wrong ?? 0) + (right ? 0 : 1), last: now };
}
/** The words due for review now (seen before, their time come), the most overdue first. */
export const dueCards = (srs = {}, now = Date.now()) => Object.entries(srs).filter(([, c]) => c.due <= now).sort((a, b) => a[1].due - b[1].due).map(([k]) => k);
/** "Learned": seen and in box 3 or higher. */
export const learned = (c) => (c?.box ?? 0) >= 3;
/** Days in a row with any practice, up to today (or yesterday). */
export function streak(days = [], now = Date.now()) {
  const set = new Set(days); const d = new Date(now); d.setHours(12, 0, 0, 0); const key = (t) => new Date(t).toLocaleDateString('en-CA');
  if (!set.has(key(d))) d.setDate(d.getDate() - 1);
  let n = 0; while (set.has(key(d))) { n++; d.setDate(d.getDate() - 1); } return n;
}
/** Some wrong choices for a word: others from its topic (then any), shuffled with it. */
export function choicesFor(right, pool, n = 4, rand = Math.random) {
  const others = [...new Set(pool.filter((x) => x && x !== right))]; for (let i = others.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [others[i], others[j]] = [others[j], others[i]]; }
  const out = [right, ...others.slice(0, n - 1)]; for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}
