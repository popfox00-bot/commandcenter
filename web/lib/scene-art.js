// Each app's background art (since 4.43): a large, faint watermark of the app's own icon (lib/app-look.js) tilted in
// the bottom corner, and a sparse pattern of a few line icons that say what the app is about, all in the app's own
// colours (lib/scenes.css --ac / --ac-hi), faint enough to read over. Drawn as SVG on the phone (data: images, which
// the page's policy allows), set on <body> as CSS custom properties (--scene-mark, --scene-pattern; light and dark).
import { ICONS } from './icons.js';
import { LOOK } from './app-look.js';

/** The icons each app's pattern is made of. */
export const SCENE_ART = {
  notes: ["pen-line", "sticky-note", "notebook-pen", "list-checks"],
  files: ["folder", "file-text", "image", "paperclip"],
  draw: ["brush", "palette", "pencil", "pen-tool"],
  units: ["ruler", "scale", "thermometer", "gauge"],
  clock: ["clock", "globe", "alarm-clock", "hourglass"],
  calculator: ["calculator", "plus", "divide", "percent"],
  garage: ["wrench", "car", "fuel", "gauge"],
  lawschool: ["scale", "gavel", "book-open", "landmark"],
  world: ["plane", "map-pin", "compass", "globe"],
  worldtrivia: ["globe", "flag", "trophy", "map"],
  gta: ["car", "tree-palm", "map-pin", "star"],
  recipes: ["chef-hat", "utensils", "cooking-pot", "carrot"],
  budget: ["wallet", "piggy-bank", "coins", "chart-pie"],
  workouts: ["dumbbell", "timer", "flame", "heart-pulse"],
  bills: ["receipt", "calendar-clock", "credit-card", "banknote"],
  focus: ["target", "timer", "brain", "check"],
  playlist: ["music", "headphones", "disc-3", "audio-lines"],
  funfacts: ["lightbulb", "sparkles", "star", "telescope"],
  shorts: ["clapperboard", "film", "music", "image"],
  flashcards: ["layers", "graduation-cap", "book-open", "lightbulb"],
  sell: ["tag", "package", "badge-dollar-sign", "shopping-bag"],
  meals: ["utensils", "salad", "apple", "shopping-basket"],
  inventory: ["package", "box", "shield-check", "receipt"],
  mcbehavior: ["pickaxe", "box", "sword", "sparkles"],
  mcwiki: ["book-open", "pickaxe", "type", "search"],
  offwiki: ["library", "book-open", "hard-drive", "globe"],
  roomvision: ["sofa", "bed-double", "ruler", "house"],
  cutout: ["scissors", "image", "sparkles", "wand-sparkles"],
  passwords: ["key-round", "lock-keyhole", "shield-check", "smartphone"],
  mccommands: ["square-terminal", "sword", "sparkles", "flask-conical"],
  mccraft: ["hammer", "pickaxe", "flame", "flask-round"],
  mcpacks: ["paintbrush", "box", "grid-3x3", "pickaxe"],
  minecraft: ["pickaxe", "box", "sword", "trees"],
  events: ["ticket", "music", "calendar", "map-pin"],
  mail: ["mail", "send", "inbox", "at-sign"],
  language: ["languages", "message-circle", "book-open", "globe"],
  plants: ["sprout", "leaf", "droplet", "sun"],
  checklists: ["list-checks", "square-check", "clipboard-list", "check"],
  dailygrid: ["grid-3x3", "puzzle", "star", "trophy"],
  wordladder: ["type", "arrow-up-down", "letter-text", "trophy"],
  quicktap: ["zap", "hand", "timer", "trophy"],
  fortnite: ["map", "target", "crosshair", "trophy"],
  parking: ["car", "map-pin", "circle-parking", "clock"],
  shopping: ["shopping-bag", "tag", "shirt", "heart"],
  storage: ["hard-drive", "database", "server", "chart-pie"],
  settings: ["settings", "sliders-horizontal", "toggle-right", "wrench"],
  rap: ["mic", "music", "audio-lines", "headphones"],
  calendar: ["calendar", "clock", "bell", "calendar-check"],
  weather: ["sun", "cloud", "cloud-rain", "wind"],
  sports: ["trophy", "volleyball", "medal", "goal"],
  hidden: ["lock", "shield", "key-round", "eye-off"],
  downloads: ["download", "film", "link", "music"],
  links: ["link", "star", "film", "bookmark"],
  fm: ["scan-face", "sparkles", "wand-sparkles", "image"],
  vedit: ["wand-sparkles", "scan-face", "shirt", "paint-bucket"],
  blemish: ["bandage", "sparkles", "eraser", "image"],
  textrm: ["type", "eraser", "search", "image"],
  refill: ["paint-bucket", "sparkles", "eraser", "image"],
  fashion: ["shirt", "sparkles", "glasses", "gem"],
  saved: ["cloud", "folder", "lock", "file"],
  reader: ["book-open", "bookmark", "library", "glasses"],
};

const svg = (w, h, body) => `url("data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' viewBox='0 0 ${w} ${h}'>${body}</svg>`)}")`;
const glyph = (name, x, y, size, rot, color, alpha, width = 1.6) => {
  const inner = ICONS[name]; if (!inner) return '';
  const k = size / 24;
  // (Any part an icon fills in its own colour (a tag's hole) takes the app's colour too: there's no currentColor here.)
  return `<g transform='translate(${x} ${y}) rotate(${rot} ${size / 2} ${size / 2}) scale(${k})' fill='none' color='${color}' fill-opacity='${alpha}' stroke='${color}' stroke-opacity='${alpha}' stroke-width='${width / k}' stroke-linecap='round' stroke-linejoin='round'>${inner.replace(/currentColor/g, color).replace(/"/g, "'")}</g>`;
};
// (Where the pattern's icons sit in a 200 × 200 tile: spread out, each a little turned, so the repeat doesn't read as a grid.)
const SPOTS = [[18, 22, 30, -12], [118, 8, 24, 10], [70, 92, 34, 6], [148, 120, 26, -8], [22, 150, 22, 14], [110, 168, 18, -4]];

/** The art for an app: { mark, pattern } for light and for dark, as CSS url() values. */
export function artFor(key, appId, ac, hi) {
  const names = SCENE_ART[key] ?? [];
  const markName = (LOOK[appId] ?? LOOK[key] ?? [])[0] ?? names[0];
  const pattern = (color, alpha) => svg(200, 200, SPOTS.map(([x, y, s, r], i) => glyph(names[i % names.length], x, y, s, r, color, alpha)).join(''));
  const mark = (color, alpha) => svg(240, 240, glyph(markName, 12, 12, 216, -12, color, alpha, 1.1));
  return { markLight: mark(ac, 0.11), markDark: mark(hi, 0.09), patternLight: pattern(ac, 0.1), patternDark: pattern(hi, 0.075) };
}

/** Put an app's art on `node` (<body>), or take it off (key null). Colours from its palette, once its styles are in. */
export function applyArt(node, key, appId) {
  const props = ['--scene-mark-l', '--scene-mark-d', '--scene-pattern-l', '--scene-pattern-d'];
  if (!key || !SCENE_ART[key]) { for (const p of props) node.style.removeProperty(p); return; }
  const cs = getComputedStyle(node); const ac = cs.getPropertyValue('--ac').trim() || '#2563eb'; const hi = cs.getPropertyValue('--ac-hi').trim() || '#93c5fd';
  const a = artFor(key, appId, ac, hi);
  node.style.setProperty('--scene-mark-l', a.markLight); node.style.setProperty('--scene-mark-d', a.markDark);
  node.style.setProperty('--scene-pattern-l', a.patternLight); node.style.setProperty('--scene-pattern-d', a.patternDark);
}
