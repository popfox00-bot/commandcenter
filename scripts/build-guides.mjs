// Write each add-on's guide.js (its card's text from web/apps/minecraft/addons.js) and copy the shared guide runtime
// (cc-guide.js) into its scripts. Run before the packs' builders: node scripts/build-guides.mjs
import { writeFileSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';
const { ADDONS } = await import('../web/apps/minecraft/addons.js');
const NS = { 'ore-finder': 'miningplus', enderite: 'superhero', 'vanilla-plus': 'vplus', structures: 'structs', machines: 'machines', tycoon: 'tycoon', minimap: 'minimap' };
const KEY = { 'ore-finder': 'MiningPlus', enderite: 'Superheroes', 'vanilla-plus': 'VanillaPlus', structures: 'Structures', machines: 'Machines', tycoon: 'Tycoon', minimap: 'Minimap' };
const root = new URL('../web/apps/minecraft/addons/', import.meta.url).pathname; const runtime = new URL('./cc-guide-runtime.js', import.meta.url).pathname;
const plain = (t) => String(t).replace(/§/g, '&');
for (const a of ADDONS) {
  const dir = join(root, a.dir, 'BP', 'scripts');
  const g = { ns: NS[a.dir], key: KEY[a.dir], title: a.title, blurb: plain(a.blurb), howTo: a.howTo.map(plain), recipes: a.recipes.map(([w, h]) => [plain(w), plain(h)]), install: a.install.map(plain), ...(a.book ? { book: a.book } : {}), tablesTitle: a.tablesTitle ?? 'Tiers and stats', tables: (a.tables ?? []).map((t) => ({ title: plain(t.title), head: t.head.map(plain), rows: t.rows.map((r) => r.map(plain)) })), onJoin: !a.icons.length };
  writeFileSync(join(dir, 'guide.js'), `// ${a.title}'s guide (written by scripts/build-guides.mjs from its card).\nexport const GUIDE = ${JSON.stringify(g, null, 1)};\n`);
  copyFileSync(runtime, join(dir, 'cc-guide.js'));
  console.log(`guide: ${a.dir} (${g.howTo.length} how-to, ${g.recipes.length} recipes)`);
}
