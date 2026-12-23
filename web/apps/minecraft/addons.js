// Minecraft → Behavior Packs → Ready to download: add-ons built for Bedrock, each kept as its own files in
// web/apps/minecraft/addons/<name>/ (a behavior pack BP/ and its resource pack RP/, listed in files.json, which
// scripts/build-ore-finder.mjs writes), zipped here into one .mcaddon: opened on a phone, tablet or PC, Minecraft
// imports both packs.
import { el } from '../../lib/dom.js';
import { icon } from '../../lib/icon.js';
import { createZip } from '../../lib/zip.js';
import { downloadBlob } from '../../lib/files.js';

export const ADDONS = [
  {
    dir: 'ore-finder', folder: 'Ore Finder',
    title: 'Ore Finder & Spawner Locator',
    blurb: 'Ore Finders outline every matching ore within 32 blocks, through walls, for 30 seconds (10 uses each). Spawner Locators point to the nearest spawner of their mob.',
    icons: [['coal_finder', 'Coal Ore Finder'], ['iron_finder', 'Iron Ore Finder'], ['copper_finder', 'Copper Ore Finder'], ['gold_finder', 'Gold Ore Finder'], ['nether_gold_finder', 'Nether Gold Ore Finder'], ['redstone_finder', 'Redstone Ore Finder'], ['lapis_finder', 'Lapis Ore Finder'], ['diamond_finder', 'Diamond Ore Finder'], ['emerald_finder', 'Emerald Ore Finder'], ['quartz_finder', 'Nether Quartz Ore Finder'], ['debris_finder', 'Ancient Debris Finder'], ['search_beacon', 'Search Beacon'], ['spawner_locator', 'Spawner Locator (unassigned)'], ['zombie_spawner_locator', 'Zombie Spawner Locator'], ['skeleton_spawner_locator', 'Skeleton Spawner Locator'], ['spider_spawner_locator', 'Spider Spawner Locator'], ['cave_spider_spawner_locator', 'Cave Spider Spawner Locator'], ['blaze_spawner_locator', 'Blaze Spawner Locator'], ['magma_cube_spawner_locator', 'Magma Cube Spawner Locator']],
  },
];

/** The add-on's files, zipped as a .mcaddon (its two packs as folders). → { blob, name, info }. */
export async function buildAddon(a, base = new URL(`./addons/${a.dir}/`, import.meta.url)) {
  const info = await (await fetch(new URL('files.json', base))).json();
  const files = await Promise.all(info.files.map(async (f) => {
    const r = await fetch(new URL(f, base)); if (!r.ok) throw new Error(`${f}: ${r.status}`);
    return { name: `${a.folder} ${f.slice(0, 2)}/${f.slice(3)}`, bytes: new Uint8Array(await r.arrayBuffer()) };
  }));
  return { blob: new Blob([createZip(files)], { type: 'application/zip' }), name: info.file, info };
}

const RECIPES = [
  ['Ore Finder (one for each ore)', '8 of the ore\'s drop around a compass: coal, raw iron, raw copper, raw gold, gold nuggets (Nether gold), redstone, lapis, diamonds, emeralds, quartz or ancient debris'],
  ['Search Beacon', 'a nether star in the middle, diamonds above, below, left and right, blaze rods in the corners'],
  ['Spawner Locator (unassigned)', 'a Search Beacon and a compass, anywhere in the grid'],
];

/** The card: what it does, how to set it up, and the download. */
export function addonCard(a) {
  const status = el('p', { class: 'small muted', 'aria-live': 'polite' });
  const btn = el('button', { type: 'button', class: 'btn primary', onclick: async () => {
    btn.disabled = true; status.textContent = 'Packing…';
    try { const { blob, name } = await buildAddon(a); downloadBlob(blob, name); status.textContent = `${name} saved: open it to add both packs to Minecraft.`; } catch (e) { status.textContent = `Couldn't pack it: ${e.message}`; }
    btn.disabled = false;
  } }, icon('download', { size: 16 }), el('span', { text: ' Download .mcaddon' }));
  const steps = (items) => el('ol', { class: 'small bp-steps' }, ...items.map((t) => el('li', { text: t })));
  return el('section', { class: 'card bp-addon', 'aria-label': a.title },
    el('h3', { text: a.title }),
    el('p', { class: 'small', text: a.blurb }),
    // (Its items as they look in the game.)
    el('div', { class: 'bp-icons', role: 'list', 'aria-label': 'Its items' }, ...a.icons.map(([file, name]) => el('img', { role: 'listitem', class: 'bp-icon', src: new URL(`./addons/${a.dir}/RP/textures/items/${file}.png`, import.meta.url).href, alt: name, title: name, width: '32', height: '32' }))),
    el('div', { class: 'row' }, btn), status,
    el('details', { class: 'bp-more' }, el('summary', { text: 'Recipes (crafting table)' }),
      el('ul', { class: 'small' }, ...RECIPES.map(([what, how]) => el('li', {}, el('strong', { text: `${what}: ` }), el('span', { text: how }))))),
    el('details', { class: 'bp-more' }, el('summary', { text: 'How to use' }),
      el('ul', { class: 'small' },
        el('li', { text: 'Ore Finder: swing it (Button 1, the attack button) or use it. Each matching ore block within 32 blocks every way is outlined in its color, its own cube, through stone, for 30 seconds: only you see them. 10 uses; a search that finds nothing doesn\'t spend one.' }),
        el('li', { text: 'Spawner Locator (unassigned): hit or use it on a monster spawner. In a Nether fortress it becomes a Blaze one, in a bastion a Magma Cube one, in a mineshaft a Cave Spider one; at a dungeon (zombie, skeleton or spider) it listens for what spawns, so stay close a little while; if nothing spawns in a minute it asks you. Trial Chamber spawners aren\'t taken.' }),
        el('li', { text: 'A set Spawner Locator (unlimited): hold it and it points to the nearest spawner of its kind that it knows (one you set it on, or any it finds within 48 blocks as you explore; a dungeon\'s is known once you\'ve seen what it spawns): a marker on the locator bar, an arrow in front of you aimed at the block, and how far and how far up or down. Walk past one and it points to the next nearest.' }))),
    el('details', { class: 'bp-more' }, el('summary', { text: 'Install and turn it on' }),
      steps([
        'Tap Download, then open the .mcaddon file (on a phone: from Files or Downloads; on a PC: double-click). Minecraft opens and imports both packs.',
        'Create or edit a world: Behavior Packs → add "Ore Finder & Spawner Locator" (its resource pack comes with it).',
        'In the world\'s settings, Experiments: turn on "Beta APIs" (the see-through outlines and the arrow use it). Bedrock 1.26.50 or newer.',
        'Play: craft a compass, then a finder. In a world that\'s already open, leave and come back after adding the pack.',
      ])));
}
