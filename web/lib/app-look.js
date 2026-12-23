// Each app's look, in one place: its icon (a line icon from lib/icons.js) and its colour. The colour is the app's
// everywhere: its tile on Home, the Dock and the desk, its banner, and its accent inside the app. One palette for the
// whole app: deep, even-toned colours (white icons read clearly on all of them), kept apart within each category.
export const LOOK = {
  // Updates
  calendar: ['calendar-days', '#dc2626'], weather: ['cloud-sun', '#0284c7'], sports: ['trophy', '#059669'], updates: ['newspaper', '#b45309'],
  // Productivity
  notes: ['notebook-pen', '#d97706'], files: ['folder-open', '#2563eb'], draw: ['pen-tool', '#db2777'], units: ['ruler', '#0891b2'],
  clock: ['clock', '#4338ca'], calculator: ['calculator', '#52525b'], garage: ['car', '#475569'], parking: ['square-parking', '#1d4ed8'],
  lawschool: ['scale', '#9f1239'], world: ['plane', '#0369a1'], storage: ['hard-drive', '#334155'], laundrytimer: ['washing-machine', '#0e7490'],
  recipes: ['chef-hat', '#ea580c'], budget: ['wallet', '#047857'], workouts: ['dumbbell', '#dc2626'], plants: ['leaf', '#16a34a'],
  checklists: ['list-checks', '#0f766e'], gameoflife: ['sprout', '#65a30d'], bills: ['receipt', '#c2410c'], focus: ['target', '#4f46e5'], playlist: ['list-music', '#9333ea'], funfacts: ['lightbulb', '#d97706'], shorts: ['clapperboard', '#be185d'], flashcards: ['layers', '#0369a1'], sell: ['tag', '#0f766e'], meals: ['utensils', '#15803d'], inventory: ['package', '#92400e'],
  language: ['languages', '#4f46e5'], mail: ['mail', '#1e40af'],
  // Creativity
  rap: ['mic', '#7e22ce'], socials: ['camera', '#e11d48'], privatesocials: ['camera', '#be123c'], shopping: ['shopping-cart', '#0d9488'], events: ['ticket', '#be185d'], inkling: ['brush', '#27272a'], tradedesk: ['handshake', '#1e40af'],
  // Games
  games: ['gamepad-2', '#c2410c'], bballdraft: ['clipboard-list', '#ea580c'], 'fox-chess': ['crown', '#3f3f46'], 'fox-checkers': ['circle-dot', '#b91c1c'],
  'fox-roadgame': ['tv', '#0f766e'], 'fox-spellingbee': ['hexagon', '#a16207'], 'fox-dailyfive': ['spell-check', '#047857'], 'fox-solitaire': ['spade', '#166534'],
  'fox-tilematch': ['layers', '#7c3aed'], 'fox-blackjack': ['club', '#111827'], dailygrid: ['grid-3x3', '#1f2937'], wordladder: ['arrow-up-down', '#6d28d9'],
  quicktap: ['zap', '#b45309'], worldtrivia: ['globe', '#0369a1'], gta: ['tree-palm', '#c026d3'], fortnite: ['crosshair', '#5b21b6'], minecraft: ['pickaxe', '#15803d'],
  worldatlas: ['map', '#166534'], farms: ['wheat', '#a16207'], mcdesign: ['box', '#be185d'], mapart: ['brick-wall', '#1d4ed8'], mcpacks: ['swatch-book', '#4d7c0f'], mcbehavior: ['notebook-pen', '#9a3412'], offwiki: ['library', '#334155'], roomvision: ['sofa', '#c2410c'], cutout: ['scissors', '#0f766e'], passwords: ['key-round', '#b45309'], mccommands: ['square-terminal', '#14532d'], mccraft: ['hammer', '#92400e'], mcwiki: ['book-open', '#166534'],
  // Settings, the Vault and its apps, Files' tools
  settings: ['settings', '#52525b'], hidden: ['vault', '#334155'], jobs: ['timer', '#475569'], downloads: ['download', '#2563eb'], links: ['link', '#0f766e'], fm: ['drama', '#7e22ce'], vedit: ['wand-sparkles', '#7e22ce'], blemish: ['bandage', '#be123c'], textrm: ['type', '#4338ca'],
  refill: ['paint-bucket', '#d97706'], fashion: ['shirt', '#db2777'], saved: ['cloud', '#475569'], reader: ['book-lock', '#1f2937'],
  photo: ['image', '#2563eb'], video: ['clapperboard', '#7c3aed'], convert: ['refresh-ccw', '#059669'], pdf: ['file-text', '#dc2626'], scan: ['scan', '#27272a'],
};
const FALLBACK = ['layout-grid', '#475569'];
/** An app's (or any id's) look: { glyph, color }. */
export const lookOf = (id) => { const [glyph, color] = LOOK[id] ?? FALLBACK; return { glyph, color }; };
