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
    blurb: 'Ore Finders mark every matching ore within 32 blocks, through walls, for 30 seconds (10 uses each, a durability bar). Spawner Locators point to the nearest spawner of their mob.',
    icons: [['coal_finder', 'Coal Ore Finder'], ['iron_finder', 'Iron Ore Finder'], ['copper_finder', 'Copper Ore Finder'], ['gold_finder', 'Gold Ore Finder'], ['nether_gold_finder', 'Nether Gold Ore Finder'], ['redstone_finder', 'Redstone Ore Finder'], ['lapis_finder', 'Lapis Ore Finder'], ['diamond_finder', 'Diamond Ore Finder'], ['emerald_finder', 'Emerald Ore Finder'], ['quartz_finder', 'Nether Quartz Ore Finder'], ['debris_finder', 'Ancient Debris Finder'], ['search_beacon', 'Search Beacon'], ['spawner_locator', 'Spawner Locator (unassigned)'], ['zombie_spawner_locator', 'Zombie Spawner Locator'], ['skeleton_spawner_locator', 'Skeleton Spawner Locator'], ['spider_spawner_locator', 'Spider Spawner Locator'], ['cave_spider_spawner_locator', 'Cave Spider Spawner Locator'], ['blaze_spawner_locator', 'Blaze Spawner Locator'], ['magma_cube_spawner_locator', 'Magma Cube Spawner Locator']],
    recipes: [
  ['Ore Finder (one for each ore)', '8 of the ore\'s drop around a compass: coal, raw iron, raw copper, raw gold, gold nuggets (Nether gold), redstone, lapis, diamonds, emeralds, quartz or ancient debris'],
  ['Search Beacon', 'a nether star in the middle, diamonds above, below, left and right, blaze rods in the corners'],
  ['Spawner Locator (unassigned)', 'a Search Beacon and a compass, anywhere in the grid'],
    ],
    howTo: [
      'Ore Finder: swing it (Button 1, the attack button) or use it. Each matching ore block within 32 blocks every way is marked in its color for 30 seconds, only for you: a colored marker at its middle that shows through stone, and an outline round the block once you can see it. 10 uses, shown as a durability bar like a tool\'s; a search that finds nothing doesn\'t spend one.',
      'Spawner Locator (unassigned): hit or use it on a monster spawner. In a Nether fortress it becomes a Blaze one, in a bastion a Magma Cube one, in a mineshaft a Cave Spider one; at a dungeon (zombie, skeleton or spider) it listens for what spawns, so stay close a little while; if nothing spawns in a minute it asks you. Trial Chamber spawners aren\'t taken.',
    ],
    install: [
        'Tap Download, then open the .mcaddon file (on a phone: from Files or Downloads; on a PC: double-click). Minecraft opens and imports both packs.',
        'Create or edit a world: Behavior Packs → add "Ore Finder & Spawner Locator" (its resource pack comes with it).',
        'In the world\'s settings, Experiments: turn on "Beta APIs" (the see-through outlines and the arrow use it). Bedrock 1.26.50 or newer.',
        'Play: craft a compass, then a finder. In a world that\'s already open, leave and come back after adding the pack.',
    ],
  },
  {
    dir: 'enderite', folder: 'Enderite',
    title: 'Enderite, Doom & Vibranium',
    blurb: 'Three new metals above Netherite. Enderite from ore in the End (15% stronger), Doom gear from Latverian Metal (25% above that), and Vibranium from ore inside amethyst geodes (50% above Doom), each set with its own powers. Its armor bar shows in its color, and Enderite or Vibranium blocks power beacons beyond vanilla.',
    icons: [['enderite_nugget', 'Enderite Nugget'], ['enderite_ingot', 'Enderite Ingot'], ['enderite_pickaxe', 'Enderite Pickaxe'], ['enderite_sword', 'Enderite Sword'], ['enderite_chestplate', 'Enderite Chestplate'], ['enderite_armored_elytra', 'Enderite Armored Elytra'], ['latverian_ingot', 'Latverian Metal Ingot'], ['doom_pickaxe', 'Doom Pickaxe'], ['doom_axe', 'Doom Axe'], ['doom_shovel', 'Doom Shovel'], ['doom_sword', 'Doom Sword'], ['doom_bow', 'Doom Bow'], ['doom_helmet', 'Doom Helmet'], ['doom_cape', "Doom's Cape"], ['raw_vibranium', 'Raw Vibranium'], ['vibranium_ingot', 'Vibranium Ingot'], ['vibranium_pickaxe', 'Vibranium Pickaxe'], ['vibranium_sword', 'Vibranium Sword'], ['vibranium_chestplate', 'Vibranium Chestplate']],
    recipes: [
      ['Enderite Ingot', '9 Enderite Nuggets (one drops from each Enderite ore). Ingots make a Block of Enderite (9) and go back to 9 nuggets'],
      ['Enderite tools and armor', 'the usual shapes, in Enderite ingots (tools with sticks)'],
      ['Enderite Armored Elytra', 'an Enderite Chestplate and an Elytra (a crafting table: add-ons can\'t add anvil recipes)'],
      ['Latverian Metal Ingot', 'an Enderite ingot, a Netherite ingot and a Netherite Upgrade template (a crafting table: the smithing table only upgrades armor and tools)'],
      ['Doom tools and armor', 'the usual shapes in Latverian Metal ingots, tools with blaze rods for sticks'],
      ['Doom Bow', 'a bow\'s shape with Latverian Metal ingots for sticks, and string'],
      ["Doom's Cape", 'a Doom Chestplate and an Elytra'],
      ['Vibranium Ingot', 'Raw Vibranium smelted in a blast furnace (only there)'],
      ['Vibranium tools and armor', 'the usual shapes in Vibranium ingots (tools with sticks)'],
    ],
    howTo: [
      'Enderite ore: in the End\'s stone, twice as common as coal, in veins as big as iron\'s. Any pickaxe gets a nugget (more with Fortune, as diamonds). Vibranium ore: glowing, only inside amethyst geodes; only an Enderite, Doom or Vibranium pickaxe gets Raw Vibranium (one, more with Fortune, as diamonds).',
      'Stats: each tier above the last in durability, mining speed, attack damage and enchantability, and armor that takes less damage than Netherite would (a full set: 87% Enderite, 70% Doom, 46% Vibranium).',
      'Enderite boots: you fall slowly (sneak to drop). Enderite Armored Elytra: a real elytra that also armors like the chestplate; the chestplate\'s durability is kept as plating that mends the elytra, so it lasts as long as both.',
      'Doom: the helmet gives night vision, the leggings +50% speed, the boots no fall damage. The pickaxe mines 3 × 3 (sneak for one block), the axe fells the whole tree (sneak for one log), the shovel digs stone at a diamond pickaxe\'s speed (more with Efficiency). The sword poisons (I for 10 s, II on a critical hit) and sets alight. The Doom Bow has Infinity and Flame, and its arrows poison for 5 s.',
      "Doom's Cape and a full Vibranium suit: fly. Double-tap jump to take off; steer as you walk, jump to rise, sneak to come down; sneak on the ground to land. A full Vibranium suit is also invincible (all but the void). Vibranium held or worn lights the way like a sea lantern.",
      'Beacons: on a pyramid wholly of Enderite blocks, use the beacon holding an ingot or gem to choose its power: it\'s doubled (Resistance II becomes IV). On a 3 × 3 of Vibranium blocks a beacon gives Haste II, Strength II, Resistance II, Jump Boost II, Regeneration and Speed II together, 50 blocks around, by itself.',
      'The armor bar: points from this armor show in its color (purple Enderite, green Doom, silver Vibranium).',
    ],
    install: [
      'Tap Download, then open the .mcaddon file (on a phone: from Files or Downloads; on a PC: double-click). Minecraft opens and imports both packs.',
      'Create a world (or edit one): Behavior Packs → add "Enderite, Doom & Vibranium" (its resource pack comes with it). No experiments needed. Bedrock 1.26.50 or newer.',
      'New ore appears in newly made chunks: the End for Enderite, geodes for Vibranium. Head to unexplored places.',
      'Works alongside the Ore Finder & Spawner Locator in the same world (add both; that one needs Beta APIs on).',
    ],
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
      el('ul', { class: 'small' }, ...a.recipes.map(([what, how]) => el('li', {}, el('strong', { text: `${what}: ` }), el('span', { text: how }))))),
    el('details', { class: 'bp-more' }, el('summary', { text: 'How to use' }),
      el('ul', { class: 'small' }, ...a.howTo.map((t) => el('li', { text: t })))),
    el('details', { class: 'bp-more' }, el('summary', { text: 'Install and turn it on' }),
      steps(a.install)));
}
