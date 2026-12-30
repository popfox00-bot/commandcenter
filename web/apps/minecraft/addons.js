// Minecraft → Behavior Packs → Ready to download: add-ons built for Bedrock, each kept as its own files in
// web/apps/minecraft/addons/<name>/ (a behavior pack BP/ and its resource pack RP/, listed in files.json, which
// scripts/build-ore-finder.mjs writes), zipped here into one .mcaddon: opened on a phone, tablet or PC, Minecraft
// imports both packs.
import { el } from '../../lib/dom.js';
import { icon } from '../../lib/icon.js';
import { createZip } from '../../lib/zip.js';
import { downloadBlob } from '../../lib/files.js';
import { kept, forget, blobOf, dateText } from './uploads.js'; // (your own files, uploaded: used in place of the built ones)
import { mixPacks, needsBeta } from './addon-mix.js';
import { tierTables, bookPages } from './addons/ore-finder/BP/scripts/metals.js'; // (Mining Plus's tiers compared: from the pack's own numbers)

export const ADDONS = [
  {
    dir: 'ore-finder', folder: 'Mining Plus',
    title: 'Mining Plus',
    tables: tierTables(), tablesTitle: 'Tiers, stats and ore depths',
    book: bookPages(), // (its guide book: short pages with the items' pictures, in place of the card's text)
    blurb: 'New ores and metals with their own tools, armor and powers: Enderite, Emerald, Tungsten (Wolframite + Scheelite), Titanium (Rutile + Ilmenite, the strongest), Platinum (Sperrylite + Cooperite). Plus Ore Finders that mark every matching ore within 32 blocks through walls, and Spawner Locators.',
    icons: [['titanium_pickaxe', 'Titanium Pickaxe'], ['titanium_chestplate', 'Titanium Chestplate'], ['tungsten_sword', 'Tungsten Sword'], ['platinum_helmet', 'Platinum Helmet'], ['emerald_pickaxe', 'Emerald Pickaxe'], ['enderite_boots', 'Enderite Boots'], ['titanium_armored_elytra', 'Titanium Armored Elytra'], ['titanium_ingot', 'Titanium Ingot'], ['tungsten_ingot', 'Tungsten Ingot'], ['platinum_ingot', 'Platinum Ingot'], ['raw_rutile', 'Raw Rutile'], ['raw_ilmenite', 'Raw Ilmenite'], ['raw_wolframite', 'Raw Wolframite'], ['raw_scheelite', 'Raw Scheelite'], ['raw_sperrylite', 'Raw Sperrylite'], ['raw_cooperite', 'Raw Cooperite'], ['coal_finder', 'Coal Ore Finder'], ['iron_finder', 'Iron Ore Finder'], ['copper_finder', 'Copper Ore Finder'], ['gold_finder', 'Gold Ore Finder'], ['nether_gold_finder', 'Nether Gold Ore Finder'], ['redstone_finder', 'Redstone Ore Finder'], ['lapis_finder', 'Lapis Ore Finder'], ['diamond_finder', 'Diamond Ore Finder'], ['emerald_finder', 'Emerald Ore Finder'], ['quartz_finder', 'Nether Quartz Ore Finder'], ['debris_finder', 'Ancient Debris Finder'], ['search_beacon', 'Search Beacon'], ['spawner_locator', 'Spawner Locator (unassigned)'], ['zombie_spawner_locator', 'Zombie Spawner Locator'], ['skeleton_spawner_locator', 'Skeleton Spawner Locator'], ['spider_spawner_locator', 'Spider Spawner Locator'], ['cave_spider_spawner_locator', 'Cave Spider Spawner Locator'], ['blaze_spawner_locator', 'Blaze Spawner Locator'], ['magma_cube_spawner_locator', 'Magma Cube Spawner Locator']],
    recipes: [
  ['Raw ore into ingots', 'smelt Raw Wolframite, Scheelite, Rutile, Ilmenite, Sperrylite or Cooperite (furnace or blast furnace). Those ingots make no gear of their own'],
  ['Tungsten Ingot', '1 Wolframite Ingot and 1 Scheelite Ingot, anywhere in the grid'],
  ['Titanium Ingot', '1 Rutile Ingot and 1 Ilmenite Ingot, anywhere in the grid'],
  ['Platinum Ingot', '1 Sperrylite Ingot and 1 Cooperite Ingot'],
  ['Enderite Ingot', '9 Enderite Nuggets (Enderite ore in the End drops them)'],
  ['Tools and armor', 'the usual shapes, with sticks for handles: Enderite, Emerald (emeralds), Platinum, Tungsten or Titanium ingots'],
  ['Armored Elytra', 'an Enderite or Titanium chestplate with an Elytra, anywhere in the grid'],
  ['Upgrade templates (a choice: crafting the gear outright works too)', 'Enderite, Platinum, Tungsten or Titanium Upgrade: 7 diamonds round the metal\'s ingot, with end stone (Enderite), a quartz block (Platinum), deepslate (Tungsten) or netherrack (Titanium) under it; a template, 7 diamonds and that block copy it. At a smithing table: the template, a Diamond piece (Netherite too for Tungsten and Titanium; Tungsten too for Titanium) and the ingot make that piece in the new metal, enchantments kept'],
  ['Hammer and Excavator (Enderite, Emerald, Platinum, Tungsten, Titanium; Vanilla Plus has iron, diamond and netherite ones)', 'Hammer: 3 blocks of the metal across the top, 2 sticks below. Excavator: 1 block over 2 sticks'],
  ['Bows and shields (copper, iron, gold, diamond, netherite, and each Mining Plus metal)', 'a bow or a shield with 4 of the metal round it (ingots, or diamonds / emeralds)'],
  ['Bow upgrades, keeping enchantments', 'Bow Upgrade template: a bow, 2 string and an iron ingot (a template, 4 string and 2 iron ingots copy it). At a smithing table: the template, any bow (a plain one or another metal\'s) and the metal make that metal\'s bow. Or, anywhere: hold the bow, put 4 of the metal in your off hand, sneak and use'],
  ['Raw ore blocks', '9 raw Wolframite, Scheelite, Rutile, Ilmenite, Sperrylite or Cooperite make a block, and back'],
  ['Blocks and nuggets', '9 ingots make a block (Sperrylite and Cooperite make decorative Tiles); an ingot makes 9 nuggets and back'],
  ['Ore Finder (one for each ore)', '8 of the ore\'s drop around a compass: coal, raw iron, raw copper, raw gold, gold nuggets (Nether gold), redstone, lapis, diamonds, emeralds, quartz, ancient debris, Enderite nuggets, or raw Wolframite, Scheelite, Sperrylite, Rutile, Ilmenite or Cooperite'],
  ['Search Beacon', 'a nether star in the middle, diamonds above, below, left and right, blaze rods in the corners'],
  ['Spawner Locator (unassigned)', 'a Search Beacon and a compass, anywhere in the grid'],
    ],
    howTo: [
      'Where the ores are: Wolframite (y -56 to 24), Scheelite (y -48 to 32) and Sperrylite (deep, y -64 to 8) in the overworld\'s stone and deepslate; Rutile and Ilmenite in the Nether as rarely as Ancient Debris, at the same heights (mostly y 8 to 24); Cooperite in the Nether\'s netherrack; Enderite in the End\'s stone; and Emerald ore now in every overworld biome. An iron pickaxe or better for most; Rutile and Ilmenite need diamond or better. Fortune gives more of every new ore\'s drop (raw ore, or Enderite nuggets), Rutile and Ilmenite included.',
      'The tiers: Enderite, Emerald and Platinum are as strong as Diamond; Tungsten is stronger than Netherite; Titanium is the strongest of all. Tiers, stats and where each ore is: the tables below (Tiers, stats and ore depths), in this guide book, and in the Machines computer\'s library.',
      'Amethyst geodes: one geode in two holds 3 to 6 Sperrylite, Cooperite, Rutile or Ilmenite ores, in place of amethyst blocks (each geode is settled once, when you first come near it).',
      'Switches: sneak and use the Platinum boots (magnet), Platinum helmet (light) or Tungsten pickaxe (smelting) while holding it to turn its power on or off.',
      'Hammers and excavators (every Mining Plus metal; Emerald\'s with Fortune III, Titanium\'s with Efficiency V): mine a 3 × 3 across the face you hit (sneak for one block).',
      'Bows: once crafted, each metal\'s bow becomes Minecraft\'s own bow (the real draw animation), its metal shown by its coloured name (copper gold-brown, iron white, gold yellow, diamond aqua, netherite dark grey, Enderite purple, Emerald green, Platinum grey, Tungsten dark red, Titanium teal); its arrows hit harder and fly faster (see the table), and metal plating mends it as it wears. Shields: each metal\'s becomes a real shield once crafted (it raises and blocks as usual: sneak, or hold use), named for its metal, with plating that mends it as it wears, so it lasts as long as the table shows (Titanium\'s with Unbreaking III).',
      'Enderite: boots give slow falling when you fall fast (sneak to drop); the sword can blink what it hits a few blocks away (1 in 4); an Enderite Armored Elytra glides and carries a chestplate\'s armor. A beacon on a pyramid of Enderite blocks doubles its effect.',
      'Emerald: tools come enchanted with Fortune III (the sword with Looting III). A full suit gives Luck and Hero of the Village (cheaper trades).',
      'Platinum: very shiny (always glinting), lasts 30% longer than Diamond and takes enchantments best. A full suit gives Regeneration whenever you\'re at or below half health. The boots pull dropped items and experience to you; the helmet lights the way round you.',
      'Tungsten: the sword comes with Fire Aspect II and the bow with Flame. The pickaxe cuts obsidian and ancient debris fast and smelts what it mines (raw ores into ingots, cobblestone into stone, sand into glass…). A full suit gives Fire Resistance.',
      'Titanium: tools come with Efficiency V (the sword Sharpness V, the bow Power V), armor with Protection IV, and every Titanium item with Unbreaking III; very shiny. A full suit gives Speed. The Titanium Armored Elytra glides with Titanium chestplate armor.',
      'Ore Finder: swing it (Button 1, the attack button) or use it. Each matching ore block within 32 blocks every way is marked in its color for 30 seconds, only for you: a colored marker at its middle that shows through stone, and an outline round the block once you can see it. 10 uses, shown as a durability bar like a tool\'s; a search that finds nothing doesn\'t spend one.',
      'Spawner Locator (unassigned): hit or use it on a monster spawner. In a Nether fortress it becomes a Blaze one, in a bastion a Magma Cube one, in a mineshaft a Cave Spider one; at a dungeon (zombie, skeleton or spider) it listens for what spawns, so stay close a little while; if nothing spawns in a minute it asks you. Trial Chamber spawners aren\'t taken.',
    ],
    install: [
        'Tap Download, then open the .mcaddon file (on a phone: from Files or Downloads; on a PC: double-click). Minecraft opens and imports both packs.',
        'Create or edit a world: Behavior Packs → add "Mining Plus" (its resource pack comes with it). Remove any older "Ore Finder & Spawner Locator".',
        'In the world\'s settings, Experiments: turn on "Beta APIs" (the see-through outlines and the arrow use it; without it the whole pack\'s scripts don\'t run). Bedrock 1.26.50 or newer. New ores appear in newly explored chunks.',
        'Play: craft a compass, then a finder. In a world that\'s already open, leave and come back after adding the pack.',
      'Its guide: a book is given the first time one of its items comes into your inventory; type /instructions MiningPlus for it any time (or /instructions for the list).',
    ],
  },
  {
    dir: 'enderite', folder: 'Superheroes',
    title: 'Superheroes',
    blurb: 'Fan-made hero suits, built on Doom & Vibranium (Enderite is in Mining Plus now). A full suit makes you the hero, with powers: Doctor Doom, Black Panther (Vibranium), Wolverine (Adamantium), Iron Man (Hyperforged Steel), Captain America (a dyed leather suit and his shield), Thor (Uru and Mjölnir), Spider-Man, the Hulk, Ant-Man, Doctor Strange, Ghost Rider and Aquaman. Enderite and the metals\' tools, ores and beacons are all still here.',
    icons: [['doom_helmet', 'Doctor Doom Helmet'], ['doom_chestplate', 'Doctor Doom Chestplate'], ['vibranium_helmet', 'Black Panther Helmet'], ['vibranium_chestplate', 'Black Panther Chestplate'], ['adamantium_helmet', 'Wolverine Helmet'], ['adamantium_chestplate', 'Wolverine Chestplate'], ['hyperforged_helmet', 'Iron Man Helmet'], ['hyperforged_chestplate', 'Iron Man Chestplate'], ['captain_shield', "Captain America's Shield"], ['uru_helmet', 'Thor Helmet'], ['mjolnir', 'Mjölnir'], ['spider_helmet', 'Spider-Man Helmet'], ['gamma_trousers', 'Gamma Trousers (Hulk)'], ['pym_helmet', 'Ant-Man Helmet'], ['cloak_of_levitation', 'Cloak of Levitation'], ['eye_of_agamotto', 'Eye of Agamotto'], ['hellfire_helmet', 'Ghost Rider Helmet'], ['atlantean_chestplate', 'Aquaman Chestplate'], ['adamantium_ingot', 'Adamantium Ingot'], ['hyperforged_ingot', 'Hyperforged Steel Ingot'], ['vibranium_ingot', 'Vibranium Ingot'], ['latverian_ingot', 'Latverian Metal Ingot'], ['doom_pickaxe', 'Doom Pickaxe'], ['doom_bow', 'Doom Bow'], ['doom_cape', "Doom's Cape"], ['vibranium_sword', 'Vibranium Sword']],
    recipes: [
      ['Titan armor (Thanos)', 'Titan ingots (from the Sanctuary of Thanos) in the usual armor shapes'],
      ['Latverian Metal Ingot', 'an Ender Pearl, a Netherite ingot and a Netherite Upgrade template (a crafting table)'],
      ['Vibranium Ingot', 'Raw Vibranium smelted in a blast furnace (only there)'],
      ['Adamantium Ingot', 'Raw Adamantium smelted in a furnace or blast furnace'],
      ['Block of Hyperforged Steel', '5 iron ingots and 4 netherite ingots laid out as TNT is (iron where its gunpowder goes, netherite where its sand goes). A block makes 9 Hyperforged Steel Ingots'],
      ['Armor', 'the usual shapes in each metal\'s ingots: Doom (Latverian Metal) is Doctor Doom\'s, Vibranium Black Panther\'s, Adamantium Wolverine\'s, Hyperforged Steel Iron Man\'s'],
      ["Captain America's Shield", 'a shield\'s shape in Vibranium ingots, an iron ingot at the top middle'],
      ['Uru Ingot (Thor)', 'Raw Uru (from Uru ore in the Nether\'s netherrack, a diamond or better pickaxe) smelted in a blast furnace'],
      ['Mjölnir', 'six Uru ingots over a stick (an axe\'s head shape filled: UUU / UUU / stick)'],
      ['Spider Silk (Spider-Man)', 'a cobweb and two string, anywhere in the grid: 2'],
      ['Pym Particles (Ant-Man)', 'redstone, an amethyst shard and glowstone dust: 2'],
      ['Mystic Cloth (Doctor Strange)', 'blue wool, lapis lazuli and an ender pearl: 2'],
      ['Hellfire Chain (Ghost Rider)', 'an iron chain, blaze powder and soul sand: 2'],
      ['Atlantean Scale (Aquaman)', 'a prismarine crystal, a prismarine shard and a nautilus shell: 3'],
      ['Each hero\'s suit', 'the usual armor shapes in its material'],
      ['Gamma Trousers (Hulk)', 'leggings\' shape in purple wool with glowstone at the top middle'],
      ['Cloak of Levitation', 'a Mystic chestplate, red wool and a phantom membrane'],
      ['Sling Ring / Eye of Agamotto', 'four gold ingots round an ender pearl / an emerald (a plus shape)'],
      ['Tools', 'Doom (blaze rods for sticks) and Vibranium tools in the usual shapes; the Doom Bow from Latverian ingots and string'],
      ["Doom's Cape", 'a Doom chestplate with an Elytra (a crafting table: add-ons can\'t add anvil recipes)'],
    ],
    howTo: [
      'Finding lairs: type /lair for the lairs known in your world, nearest first (how far, which way, where); /lair and a hero (doom, panther, wolverine, ironman, cap, thor, spiderman, antman, strange, ghostrider, aquaman, hulk, thanos, loki, redskull, ultron, venom) for the nearest of theirs, with a star on the locator bar. If none is known yet, one is marked 600 to 1,200 blocks away and built as you come near (like a Lair Map). (The game\'s own /locate can\'t find an add-on\'s structures without an experiment.) Or /scriptevent superhero:lair doom.',
      'Controls: with a full suit on, each hero\'s thing in hand gives four powers: Use, Attack (swing), Sneak + Use (often a menu of more) and Sneak + Attack. Each hero\'s boss leaves their thing, or craft it from three of their material and one more. Stronger, and quicker to recharge, at higher suit levels.',
      'Doctor Doom (Doom\'s Gauntlet: 3 Latverian ingots + an emerald): Use: Doom Bolt · Attack: Electric Grip · Sneak + Use: Sorcery (Force Field, a Doombot, teleport behind a foe) · Sneak + Attack: Mystic Blast.',
      'Black Panther (Panther Claws: 3 vibranium ingots + flint): Use: Pounce · Attack: Claw Slash · Sneak + Use: Kimoyo Beads (Kinetic Burst of stored hits, heal, night vision) · Sneak + Attack: Stealth.',
      'Wolverine (Adamantium Claws: 3 adamantium ingots + an iron ingot): Use: Lunge · Attack: Slash · Sneak + Use: Berserker Rage, full heal, tracking · Sneak + Attack: Spin Slash.',
      'Iron Man (Repulsor Gauntlet: 3 Hyperforged ingots + a redstone block): Use: Repulsor · Attack: Armored Punch · Sneak + Use: J.A.R.V.I.S. (Unibeam, micro-missiles, thrusters, scan) · Sneak + Attack: Unibeam. Double-tap jump to fly.',
      'Captain America (his shield): Use: throw it · Sneak with it: block · Attack: Shield Bash · Sneak + Attack: Avengers, Assemble! (Strength and Resistance for everyone near).',
      'Thor (Mjölnir): Use: throw it · Attack: Thunder Strike · Sneak + Attack: lightning where you look · Sneak + Use (level 5): the Bifrost.',
      'Spider-Man (Web Shooters: 3 Spider Silk + an iron ingot): Use: Web Swing · Attack: Web Shot · Sneak + Use: Web Net, Spider-Sense, Web Glider · Sneak + Attack: Web Yank. Climb walls by walking into them.',
      'Ant-Man (Pym Regulator: 3 Pym Particles + redstone): Use: change size · Attack: Shrinking Punch · Sneak + Use: pick a size, or shrink a foe · Sneak + Attack: Giant Stomp.',
      'Doctor Strange (the Sling Ring): Use: portal · Attack: Mystic Bolt · Sneak + Use: set the portal\'s far end · Sneak + Attack: Spells (Shield of the Seraphim, Crimson Bands, Mirror Dimension, Astral Sight). The Eye of Agamotto turns back time.',
      'Ghost Rider (Penance Chain: 3 Hellfire Chain + a blaze rod): Use: Chain Lash · Attack: Hellfire Strike · Sneak + Use: Penance Stare · Sneak + Attack: Ring of Hellfire.',
      'Aquaman (Trident of Neptune: 3 Atlantean Scales + a prismarine shard): Use: Water Blast · Attack: Trident Strike (harder in water) · Sneak + Use: call the sea, breathe, swim · Sneak + Attack: Tidal Wave.',
      'Hulk (bare hands): Attack: Hulk Punch · Use (on the ground in front of you): Thunderclap · Sneak + Use: Gamma Leap · Sneak + Attack: SMASH.',
      'Thanos (the Infinity Gauntlet): Use: the stones\' powers · Attack: Titan Punch · Sneak + Attack: Power Stone Blast.',
      'Loki (his Scepter): Use: bend a mind · Attack: Scepter Blast · Sneak + Attack: Vanish · Sneak + Use (level 5): step to any spot in sight. Red Skull (the Tesseract): Use: blink · Attack: Cosmic Blast · Sneak + Attack: Hail Hydra (shield, nova, strength). Ultron (his Core): Use: blast · Attack: Eye Beam · Sneak + Attack: systems (jump-jet, overcharge, scan). Venom (bare hands): Attack: Bite · Use (on the ground): Tendril Pull · Sneak + Use: feed, camouflage, leap · Sneak + Attack: Tendril Storm.',
      'The Bifrost: in Thor\'s full suit, sneak and use a level-5 Mjölnir (forge it up at the Hero Forge). Heimdall opens the rainbow bridge to: Asgard; any spot on a basic map of the land round you (move it about); coordinates you type (any dimension); spots you\'ve marked; lairs you\'ve found; the other Command Center packs\' places (the Minimap\'s, gravestones, waystones…); or the world\'s spawn. You land from high up, floating down.',
      'Asgard: a floating island of grass, gold and quartz high in the sky, about 250 blocks across, reached only by the Bifrost; it builds itself around you as you arrive. Walk the rainbow bridge to Odin\'s golden hall. Odin trades treasures for lots of experience (5 gold blocks, a Nether Star, an Infinity Stone, the Dragon Egg…); the Asgardians in their gold-roofed houses trade gold for diamonds, diamonds for Uru and more. Fall off the edge and the Bifrost catches you, back where you left. Use the Bifrost again in Asgard to go home.',
      'Loki\'s Scepter at level 5: sneak and use it to step to any spot you can see, up to 96 blocks away.',
      'Vehicles: use one on the ground to set it down, use it to get on, sneak to get off, and sneak and hit it (empty) to pick it up again. Both go faster a level (level them at the Hero Forge like any hero item).',
      'Ghost Rider\'s Hellcycle (Ghost Rider\'s boss leaves it; or craft it: Hellfire Chain, a netherite ingot, Hellfire Chain across the top; magma, a blaze rod, magma below): walk forward to ride the way you look, back to reverse; it climbs single blocks, jump to hop, and its trail of fire burns whatever it runs down (you\'re fireproof on it).',
      'The Quinjet (glass, a Hyperforged Steel ingot, glass; ingot, an elytra, ingot; iron blocks at the bottom corners): four seats, the first flies it. Walk forward to fly the way you look (up, down, anywhere), hold jump to climb, let go to hover. Getting out in the air, you float down.',
      'The villains: Loki (Loki\'s Hideaway: cold forests and mountains), Red Skull (the Hydra Base: forests and plains), Ultron (Ultron\'s Foundry: badlands, deserts, plains) and Venom (the Symbiote Nest: dark forests, swamps, jungles). Beat each boss for his whole suit; their lair chests hold the suit\'s material (Trickster Leather, Hydra Alloy, Ultron Alloy, Symbiote Goo) to craft more, as any armor.',
      'Villain suits: Loki has Speed and Resistance (sneak and swing an empty hand to vanish, leaving a decoy); Red Skull has Strength and Resistance (sneak and swing for a Hydra blast); Ultron has Resistance, needs no air and sees in the dark (swing for an eye beam, sneak and swing to fly up); Venom has Strength, Speed and leaps, slows what he hits (sneak and swing to pull a foe in with a tendril).',
      'Their things (from their bosses, levelled at the Hero Forge too): Loki\'s Scepter (use it on a creature: for a while it fights the nearest other creature for you), the Tesseract (use it to blink to where you look, 8 blocks farther each level) and Ultron\'s Core (use it: a blast that hurts and throws back everything round you).',
      'Hero levels: every suit piece and hero item (Mjölnir, the shield, the Cloak, the Gauntlet…) starts at level 1. At the Hero Forge, two of the same at the same level (two Thor chestplates at level 1) become one a level up, up to 5, for some experience. A suit works at its lowest piece\'s level, so all four must be levelled: each level makes its powers stronger every two levels, adds Regeneration at 2, extra hearts at 4 and Absorption at 5, and its blasts and strikes hit 25% harder a level.',
      'The Hero Forge: a Netherite ingot, a diamond block and a Netherite ingot across the top; iron blocks either side of an anvil; obsidian along the bottom. Use it to forge.',
      'Lair sizes: from a single building (Spider-Man\'s tower, Pym\'s lab, the Sanctum, the Hellfire ruins) to outposts (S.H.I.E.L.D.\'s watchtower and barracks, the Weapon X bunker, Wakanda, Atlantis, the gamma crater) and walled towns (Castle Doom, Asgard with its Bifröst, the Sanctuary of Thanos), each with its hero\'s own blocks and a dozen or more kinds of vanilla block.',
      'Infinity Stones, each its own power when used: Space teleports you up to 48 blocks where you look; Mind dazes the mobs round you; Reality turns nearby monsters into chickens; Power blasts the mobs round you (not you, not blocks); Time ripens nearby crops and moves the day on; Soul draws life from nearby mobs into you. Each recharges; a whole Gauntlet can use any of them from its menu.',
      'Hero lairs: the world makes a lair for each hero, as rarely as villages, each in its own biomes and built from its own blocks (bricks, plating, lamps): Castle Doom (forests, taiga, hills), a Wakandan Temple (savanna, jungle), a Weapon X Bunker (taiga, snow), Avengers Tower (a skyscraper with a landing pad, plains), a S.H.I.E.L.D. Outpost (forest, plains), an Asgardian Hall (mountains), a Webbed Tower (dark forest), Pym Laboratory, the Sanctum Sanctorum (forests), Hellfire Ruins (desert, badlands), an Atlantean Shrine (on the sea floor), a Gamma Crater Lab (desert, savanna) and the Sanctuary of Thanos.',
      'Bosses and goons: come within 20 blocks of a lair\'s glowing core and its hero wakes, once, as a boss with a boss bar, with 4 goons (Doombots, Hydra Agents, Dark Elves, Symbiote Spawn, Outriders and more). Each boss has a power: Doom\'s fireballs, Iron Man\'s repulsors, Thor\'s lightning, Spider-Man\'s webs, Strange\'s blink and blindness, Ghost Rider\'s hellfire, the Hulk\'s smash, Wolverine\'s healing… Beat the boss and its whole suit drops (Captain America\'s leather dyed, the Hulk\'s trousers, Thor\'s Mjölnir, Strange\'s cloak and relics). Goons sometimes drop their hero\'s material. Each lair has a chest with its hero\'s material and treasure.',
      'Thanos: his Sanctuary holds six chests, each with one Infinity Stone (at random: you may need more than one Sanctuary), Titan ingots and gold. Thanos himself (300 health) drops the Titan suit (Strength II, Resistance, extra hearts) and the Infinity Gauntlet. Titan armor can also be crafted from Titan ingots.',
      'The Infinity Gauntlet: use it with stones in your inventory to set them. With all six: use it to teleport where you look (a second and a half between); sneak and use it for 30 seconds of Creative (once a Minecraft day; you\'re put back as you were) or to rewind 10 seconds (back where you were, with the health you had).',
      'Lair Maps: sneak and use a Cartographer villager for Lair Maps to any hero\'s lair (12 emeralds and a compass each). Use a map to set its course (600 to 1,200 blocks off, shown on your locator bar); when you come near, the lair is there.',
      'Doctor Doom (a full Doom suit, Doom\'s Cape counts): Resistance and Fire Resistance; sneak and swing an empty hand for a Doom Bolt that strikes and burns. The pieces: night vision, +50% speed, no fall damage, and the Cape flies.',
      'Black Panther (a full Vibranium suit): invincible (all but the void), Speed II, Strength II, Jump Boost II and night vision. Every hit the suit absorbs charges it; your next strike releases the stored energy. The boots alone stop fall damage, the helmet sees in the dark.',
      'Wolverine (a full Adamantium suit): a healing factor (Regeneration, stronger below half health), poison and wither don\'t hold, Resistance, and bare-handed hits strike with claws. Adamantium ore is rare, deep in deepslate below y −8; it needs a diamond or better pickaxe. Its armor wears twice as slowly. The chestplate alone heals.',
      'Iron Man (a full Hyperforged Steel suit): double-tap jump to fly (steer as you walk, jump rises, sneak lowers, sneak on the ground lands); swing an empty hand while flying or sneaking to fire a repulsor at the first creature in line. The helmet alone sees in the dark.',
      'Captain America: leather armor dyed red, white and blue (all four pieces, with both red and blue) and his Shield in either hand: Strength II, Resistance II, Speed. Use the shield to throw it: it ricochets to up to three foes. Sneak with it to block blows and shots from in front (anyone can block with it).',
      'Thor (a full Uru suit): Strength, Resistance, Fire Resistance, lightning can\'t hurt him. With Mjölnir in hand: double-tap jump to fly; sneak and swing it to call lightning where you look; use it to throw it (it comes back). Only the worthy: without the suit it\'s just a heavy hammer.',
      'Spider-Man: walk into a wall to climb it, no fall damage, Speed and Jump Boost II. Swing an empty hand to web-swing toward what you look at; sneak and swing to web a foe (slowed in a cobweb). Spider-sense tells you how many monsters are near.',
      'Hulk (wear the Gamma Trousers: they bring his whole green body): Strength II, rising to IV as he\'s hurt, Jump Boost III, Resistance, no fall damage. Sneak and swing an empty hand on the ground to SMASH everything within 6 blocks.',
      'Ant-Man: sneak and swing an empty hand to change size (normal, small, giant: you look it; your hitbox can\'t change). Small: Speed II, Jump Boost II, half damage from blows and shots, sharp strikes. Giant: Strength III, Resistance, slow, hits that send foes flying.',
      'Doctor Strange (with the Cloak of Levitation as the chestplate to fly): Slow Falling always; double-tap jump to fly. Sling Ring: sneak and use to set a portal point, use to step through (and use again to go back). Eye of Agamotto: use to turn back five seconds, place and health (every 30 s).',
      'Ghost Rider: fire and lava can\'t hurt him, Strength. Swing an empty hand to lash your chain (burns and pulls); sneak and swing for the Penance Stare (Weakness and Slowness II). Sprinting leaves a trail of fire that sets those it touches alight.',
      'Aquaman: breathes underwater (Conduit Power); in water, Dolphin\'s Grace, night vision and Strength II. Sneak and swing an empty hand in water to call the sea: dolphins and axolotls come (every 30 s).',
      'The metals: Vibranium ore inside amethyst geodes (a Netherite-or-better pickaxe, Mining Plus\'s Tungsten and Titanium too), Adamantium in deep deepslate. Tools, the Vibranium beacon (every effect) and the colored armor bar as before. Enderite, its gear and its beacon moved to the Mining Plus pack in 4.2.0.',
    ],
    install: [
      'Updating from a version before 4.0.0: every Superheroes id changed from enderite: to superhero:, so Superheroes items and blocks from the old version are gone from existing worlds (Minecraft can\'t carry them across). New gear, lairs and worlds work as usual.',
      'Tap Download, then open the .mcaddon file (on a phone: from Files or Downloads; on a PC: double-click). Minecraft opens and imports both packs.',
      'In the world\'s Behavior Packs, remove any older "Enderite, Doom & Vibranium" and add "Superheroes v…" (its resource pack comes with it); items you already have carry over. No experiments needed. Bedrock 1.26.50 or newer.',
      'New ore appears in newly made chunks. Works alongside Mining Plus (that one needs Beta APIs on).',
      'Fan-made for personal play: the heroes belong to their owners.',
      'Its guide: a book is given the first time one of its items comes into your inventory; type /instructions Superheroes for it any time (or /instructions for the list).',
    ],
  },
  {
    dir: 'vanilla-plus', folder: 'Vanilla Plus',
    title: 'Vanilla Plus',
    blurb: 'Everyday improvements that keep the game\'s feel: a repellent lantern, grappling hook, mining charges, seed planter, sprinklers, trash can, ender pouch, full-bright, quick stack, an experience bank, chunk loaders, a crop sickle, a Spider King boss with his spawner pickaxe, a vein miner, replanting, tool swap, a building wand, hammers and excavators, a magnet ring, a gravestone, backpacks, waystones, elevators, a coordinates line, armor stand swaps, an animal feeder and a mob net.',
    icons: [['iron_hammer', 'Iron Hammer'], ['diamond_hammer', 'Diamond Hammer'], ['netherite_hammer', 'Netherite Hammer'], ['diamond_excavator', 'Diamond Excavator'], ['building_wand', 'Building Wand'], ['magnet_ring', 'Magnet Ring'], ['backpack', 'Backpack'], ['large_backpack', 'Large Backpack'], ['mob_net', 'Mob Net'], ['full_bright_lens', 'Full-Bright Lens'], ['sickle', 'Sickle'], ['spawner_pickaxe', 'Spawner Pickaxe'], ['captured_spawner', 'Captured Spawner'], ['grappling_hook', 'Grappling Hook'], ['mining_charge', 'Mining Charge'], ['seed_planter', 'Seed Planter'], ['ender_pouch', 'Ender Pouch']],
    recipes: [
      ['Hammer (iron, diamond)', 'three blocks of iron or diamond across the top, two sticks down the middle (a pickaxe\'s shape in blocks). Netherite: a diamond hammer and a netherite ingot'],
      ['Excavator (iron, diamond)', 'a block of iron or diamond over two sticks (a shovel\'s shape in blocks). Netherite: a diamond excavator and a netherite ingot'],
      ['Building Wand', 'a diamond on two sticks, corner to corner'],
      ['Magnet Ring', 'iron above and below, redstone either side of lapis lazuli'],
      ['Backpack', 'leather all round a chest, string at the top middle'],
      ['Large Backpack', 'a chest in the middle, gold ingots at the four sides, leather in the corners'],
      ['Mob Net', 'six string over a stick'],
      ['Full-Bright Lens', 'glowstone with a gold nugget on each side (a plus shape)'],
      ['Sickle', 'two iron ingots across the top left, one at the middle right, a stick below the middle (a hook on a handle)'],
      ['Experience Bank', 'gold, emerald, gold across the top; emerald, enchanting table, emerald; three obsidian below'],
      ['Chunk Loader', 'obsidian in the corners, eyes of ender at the sides, a block of diamond in the middle'],
      ['Spawner Pickaxe', 'not crafted: the Spider King drops it'],
      ['Repellent Lantern', 'a lantern with an amethyst shard above, below and either side'],
      ['Grappling Hook', 'a tripwire hook at the top right, two leads down the diagonal'],
      ['Mining Charge', 'TNT, string and paper, anywhere in the grid: 4'],
      ['Seed Planter', 'two leather, string and wheat seeds, anywhere in the grid'],
      ['Sprinkler', 'copper ingots round a bucket (top corners, sides and bottom middle). Golden Sprinkler: a sprinkler and a block of gold'],
      ['Trash Can', 'iron ingots all round a cactus'],
      ['Ender Pouch', 'leather all round, an eye of ender at the top middle, the middle empty'],
      ['Waystone', 'stone bricks all round, an eye of ender at the top middle and a block of lapis in the centre'],
      ['Elevator', 'eight white wool round an ender pearl'],
      ['Animal Feeder', 'planks in a bowl (top corners and the bottom two rows) round a hay bale'],
    ],
    howTo: [
      'Vein miner: sneak while mining an ore with a pickaxe, or a log with an axe: the whole vein or tree comes out (up to 64 blocks, each a use of the tool). An ore and its deepslate twin count as one vein, and glowing redstone too.',
      'Torches from your pickaxe: use (not mine) a pickaxe on a block to place a torch from your inventory on that face (not on chests, doors and the like; sneak to skip).',
      'Farming: harvest a ripe crop and it\'s planted again from its own seeds. Or right-click a ripe crop (not holding bone meal) to harvest it without breaking it.',
      'Tool swap: when the tool in your hand breaks, the next one of its kind in your inventory comes to hand.',
      'Building wand: use it on a block to lay a 3 × 3 of that block on the face you clicked (sneak: 5 × 5), only over blocks of the same kind, from your inventory.',
      'Hammers and excavators: mine 3 × 3 across the face you look at (hammers what a pickaxe digs, excavators what a shovel does); sneak to mine one block.',
      'Magnet ring: use it to switch it on or off (its description says which). While it\'s on and in your inventory or off hand, drops and experience within 8 blocks come to you; sneak to pause it. In a chest or backpack it does nothing.',
      'Gravestone: when you die, a gravestone stands where you fell, holding everything you dropped and all your experience (not just the little the game drops). When you respawn a marker on the locator bar leads to it; use it to take everything back (armor goes straight back on). Only you can open it (anyone in Creative).',
      '/grave: where your gravestones are, in chat (newest first, how far), and the red star back on your locator bar.',
      'Backpacks: use one from your hand, anywhere, to open it: its things shown as a grid of tiles, four across (each item\'s picture, name and count); tap one to take it out, or Put in… to move things in (one at a time, or everything but your hotbar). The Backpack holds 27 stacks, the Large Backpack 54. What\'s inside is kept whole (enchantments, durability, names, even a shulker box\'s contents), and the backpack shows how full it is.',
      'Waystones: name one when you place it; use one to pick any other and travel there for 1 to 5 levels (by distance; 5 to another dimension).',
      'Elevators: stand on one and jump to go up to the next elevator above (two free blocks over it), sneak to go down; up to 32 blocks.',
      'Coordinates: hold a compass for your position, facing and biome; a clock in the other hand adds the day and time.',
      'Armor stands: sneak and use one with an empty hand to swap all your armor with its. (Holding something, sneak-use still poses it.)',
      'Animal feeder: give it wheat, carrots, seeds and the like; every 10 seconds it breeds two adults within 5 blocks of an animal that eats what it holds (up to 16 of a kind).',
      'Quick stack: sneak and use a chest or barrel with an empty hand: everything in your inventory (not your hotbar) of the kinds already in it goes in.',
      'Experience Bank: use it to put levels in (all, or 10) and take them out (10, or all), exactly, on the game\'s curve; it\'s your own account, the same at every bank. Fill bottles: turns your empty glass bottles into bottles o\' enchanting, 10 banked points each.',
      'Chunk Loader: place it and its whole chunk keeps running while you\'re away (farms, furnaces); the chunk\'s border lights up for 10 seconds, and again whenever you use the loader. Break it to let the chunk go. The game allows 10 at once.',
      'Sickle: harvest a ripe crop with it and every ripe crop in the 5 × 5 round it is harvested and replanted too (a use each).',
      'The Spider King: lay his rune on flat ground, 5 × 5: a diamond block in each corner; redstone dust on the four blocks next to the middle; string on the four diagonals next to the middle and on the middle of each edge (nothing on the other spots). Then place a cobweb in the middle. He wakes two seconds later: 300 health, poison bites, cave spider broods, webs at your feet. Defeated, he drops the Spawner Pickaxe (and string, spider eyes and diamonds).',
      'Spawner Pickaxe: mine a monster spawner to lift it whole (its mob kept) as a Captured Spawner; use that on a block to set the spawner down there. 16 uses. (A Captured Spawner from the Creative inventory has no spawner in it: it sets down a plain one; use a spawn egg on it to choose its mob.)',
      'Repellent Lantern: no monster spawns of itself within 32 blocks of one (any height; the edge of that circle lights up for 10 seconds when you place it); animals, spawners and spawn eggs are left alone. Lights like a lantern too.',
      'Grappling Hook: use it aimed at a block up to 32 away to be pulled there; falls in the 3 seconds after don\'t hurt. 120 uses.',
      'Mining Charge: use it on a block close by; a second later it blasts a 3 × 3 tunnel 8 deep the way you look. Ores drop as items; stone and dirt are cleared; chests, barrels, spawners and the unbreakable are left alone.',
      'Seed Planter: use it on farmland to sow the 5 × 5 round it from seeds you carry (the off hand\'s first): wheat, beetroot, carrots, potatoes, melon and pumpkin seeds; nether wart on soul sand.',
      'Sprinklers: every 5 seconds each crop within reach (Sprinkler 9 × 9, Golden 13 × 13, a block up or down too) may grow a stage. Wheat, carrots, potatoes, beetroot, nether wart and melon and pumpkin stems.',
      'Trash Can: use it holding something to destroy that; with an empty hand to take back the last thing you threw away (until you leave).',
      'Ender Pouch: use it anywhere to open your ender chest (the backpack\'s menu).',
      'Full-bright: use the Full-Bright Lens to switch it on or off (remembered): everything lit as by day, by night vision that never runs low, but only while the lens is in your inventory or off hand (put it in a chest and the light goes). (A behavior pack can\'t change the game\'s brightness setting, and lighting texture tricks don\'t work with every graphics mode, so this is the dependable way.)',
      'Mob net: use it on an animal (not monsters) to catch it, everything about it kept; use it on a block to let it out there.',
    ],
    install: [
      'Tap Download, then open the .mcaddon file. Minecraft imports both packs.',
      'In a world\'s Behavior Packs add "Vanilla Plus v…" (its resource pack comes with it). No experiments. Bedrock 1.26.50 or newer.',
      'Works alongside the Mining Plus and Superheroes packs.',
      'Its guide: a book is given the first time one of its items comes into your inventory; type /instructions VanillaPlus for it any time (or /instructions for the list).',
    ],
  },
  {
    dir: 'structures', folder: 'Structures',
    title: 'Structures',
    blurb: 'Save something you\'ve built and have it build itself up again anywhere, layer by layer from the bottom: at once in Creative, or in Survival from the blocks in your inventory.',
    icons: [['builders_wand', "Builder's Wand"], ['blueprint', 'Blueprint']],
    recipes: [
      ["Builder's Wand", 'an emerald at the top right, a gold ingot in the middle, a stick at the bottom left (corner to corner)'],
    ],
    howTo: [
      'Placements (as Litematica does it): use the wand in the air, then Placements, then New placement, and pick a design. It\'s laid out as a ghost with its corner where you stand: green sparks where each block still goes, red flames on blocks that are wrong, one layer at a time (the lowest not done, or pick one), the box\'s corners traced in light. Build on the sparks by hand, or use Build layer to place a layer from your inventory (free in Creative).',
      'Each placement\'s menu: Move it a block at a time (or to where you stand), turn it, mirror it, pick the layer, the Material list (what it still takes, and what you\'re short of), Verify (right, missing and wrong blocks, and where), hide or show the ghost, or remove it (the blocks stay).',
      'Select: use the wand on one corner of your build, then on the opposite corner (any two corners of the box, up to 64 each way). While you hold the wand the box is traced in sparkles. Name it and it\'s saved as a design (in the world, for anyone in it).',
      'Build: go somewhere else, sneak and use the wand on a block, pick a design, which way to turn it and whether to mirror it (left to right, or front to back), and confirm: its spot is outlined in green while you decide. Its corner goes on top of the block you used and it builds out east, south and up from there, layer by layer from the bottom (half a second a layer, 2 to 30 seconds).',
      'Creative: the design exactly, everything in it (what\'s in chests, sign writing, item frames\' blocks), over whatever is there.',
      'Survival: only if you have every block it takes, in your inventory or in chests and barrels within 5 blocks of you (it says what\'s missing); they\'re taken as it starts, from you first. The spot must be clear (air, grass, snow, water). Chests and the like come empty and signs blank, so nothing is copied for free; blocks no item makes (bedrock, spawners, command blocks, portals) are left out. Water and lava come from buckets (you get the buckets back). Doors, beds and tall plants count once.',
      'Redstone: every block\'s settings are kept (repeater delays, comparator modes, which way pistons, observers and hoppers face), so a machine copied whole works like the first. It\'s built bottom up, so something may fire while it builds (an observer seeing the layer above, a piston pushing): switch a machine off (levers off, no power running) before you save it, and turn it on once it\'s built. Pistons are saved retracted best; TNT and fire are better left out.',
      'Library: ready-made designs to build without making them first: a Starter House (with a crafting table, furnace and chest), a Watchtower, a Farm Plot (farmland round water) and a Nether Portal Frame (light it yourself).',
      'Blueprints: in My designs, turn one into a Blueprint (it takes a paper). Keep it, put it in a chest or give it to a friend: hold it in your off hand and sneak-use the wand to build it straight away, or use it to add it to your designs.',
      'Undo: Undo my last build (in the wand\'s menu) puts back what was there. In Survival you get back the blocks of it still standing.',
      'Use the wand in the air for the menu: save the selection, your designs (blueprints, delete), undo, or clear the selection.',
    ],
    install: [
      'Tap Download, then open the .mcaddon file. Minecraft imports both packs.',
      'In a world\'s Behavior Packs add "Structures v…" (its resource pack comes with it). No experiments. Bedrock 1.26.50 or newer.',
      'Works alongside the other packs.',
      'Its guide: a book is given the first time one of its items comes into your inventory; type /instructions Structures for it any time (or /instructions for the list).',
    ],
  },
  {
    dir: 'machines', folder: 'Machines',
    title: 'Machines',
    blurb: 'Powered machines: the 3D Printer, Auto-Smelter, Quarry, Mob Farm Collector a Computer on a Desk (with a Chair) full of apps and games, and a Phone with a camera and teleporting, run by Generators drawing on Batteries you charge with fuel or Solar Panels, joined up by Power Cables.',
    icons: [['raw_material_filament', 'Raw Material Filament']],
    recipes: [
      ['Raw Material Filament', 'a block of coal surrounded by eight string: 16'],
      ['Generator', 'a nether star in the middle, blocks of iron in the corners, blocks of redstone at the sides (as TNT is laid out)'],
      ['3D Printer', 'iron ingots down both sides, glass at the top middle, a dispenser in the middle, redstone at the bottom middle'],
      ['Battery', 'iron ingots in the corners, blocks of copper at the sides, a block of redstone in the middle'],
      ['Solar Panel', 'glass across the top, lapis, a daylight detector and lapis across the middle, iron ingots across the bottom'],
      ['Power Cable', 'copper ingots across the top and bottom, redstone across the middle: 16'],
      ['Auto-Smelter', 'iron ingots all round, a blast furnace in the middle, a block of redstone at the bottom middle'],
      ['Quarry', 'blocks of iron down both sides, a hopper at the top middle, a diamond pickaxe in the middle, a block of redstone at the bottom middle'],
      ['Mob Farm Collector', 'iron ingots round the top and bottom, a diamond sword at the top middle, hoppers at the sides, a block of redstone in the middle'],
      ['Desk', 'planks across the top, sticks down both sides below (any planks)'],
      ['Chair', 'a plank at the top left, planks across the middle, sticks at the bottom corners (any planks)'],
      ['Item Pipe', 'an iron ingot, glass, an iron ingot in a row: 4'],
      ['IT Chest', 'a chest in the middle, iron ingots at the sides, redstone in the corners (as TNT is laid out)'],
      ['Modem', 'lightning rods in the top corners, iron ingots either side of a block of redstone, iron ingots either side of a comparator'],
      ['Windmill', 'white wool, a stick, white wool across the top; a stick in the middle; a block of iron at the bottom middle'],
      ['Phone', 'copper ingots down both sides, a glass pane at the top middle, redstone in the middle, quartz at the bottom middle'],
      ['Computer', 'iron ingot, glass pane, iron ingot across the top; iron ingots either side of a block of redstone; copper ingot, quartz, copper ingot across the bottom'],
    ],
    howTo: [
      'Filament: hold Raw Material Filament (a block of coal surrounded by eight string makes 16) and use the printer with it (right-click, or press and hold on a phone or tablet): the whole stack goes in, up to 1024. Use the printer with an empty hand to see how much it holds.',
      'The original: use the printer holding what you want copied: it keeps one as the original (you need one to copy it). Use it with an empty hand to print, or to take the original back.',
      'Power: a Generator powers the machines against it (above, below or any side), or along Power Cables from it (up to 128). Redstone doesn\'t power them. A Generator only works with a charged Battery, against it or joined to it by Power Cables, and every job takes power from it. Cables are thin wires: their arms reach whatever they join.',
      'Charging a Battery (holds 20,000): use it, or its Generator, holding fuel: coal or charcoal 80, a block of coal 800, a blaze rod 120, a lava bucket 1,000 (you get the bucket back), a dried kelp block 200, wood 15. A Solar Panel set right on top of a battery charges it in daylight under open sky (4 every 2 seconds). Use a battery with an empty hand to see its charge. Breaking a battery loses its charge.',
      'Power each job takes: a copy from the printer as much as its filament; an item smelted 2; a block quarried 3; a mob 8.',
      'Printing: 1, 8 or a stack at a time, copies coming out on top. Each copy takes filament by how rare the item is: dirt, stone, wood and the like 1; most things 2; iron 4, gold 6, emeralds 12, diamonds 16, netherite 64, blocks of them nine times that, totems 128, and so on.',
      'Can\'t be printed: nether stars, enchanted golden apples, enchanted books, beacons, the dragon egg, elytra, any armor, tool, weapon or other gear (anything that wears out), anything enchanted, and shulker boxes and bundles (they\'d copy what\'s inside).',
      'Break a printer and its original and filament drop.',
      'Auto-Smelter: use it holding something to smelt (up to 256: ores, raw metals, sand, cobblestone, food, logs into charcoal and more). It smelts 4 a second with power, no fuel, into a hopper or chest under it, or keeps them for you to take with an empty hand.',
      'Quarry: put a chest or barrel against it and use it to start. It digs out its whole chunk from just under it to the bottom, 8 blocks a second, into the chest (ores give what a pickaxe would). It goes round bedrock, liquids, spawners, containers and machines, and stops when the chest is full or the power runs out.',
      'The office: a Desk, a Chair and a Computer. Use a chair to sit on it (jump or sneak to stand; sneak to place blocks against it). The Computer only goes on top of a Desk, and runs on power like the machines: join it to a Generator with Power Cables (or put one against it), with a charged Battery.',
      'The Computer\'s desktop: Wiki (a guide to every Command Center add-on and the Minecraft Wiki\'s pages, with search), Recipe Book (every crafting recipe in the game, and the add-ons\'), Games (2048, Tic-Tac-Toe, Minesweeper, Blackjack, Hangman, Minecraft Trivia, Higher or Lower, Rock Paper Scissors, scores kept), Mail (messages to other players in the world), Notes, To-Do, Calculator, Waypoints (saved spots, how far and which way, a sparkle trail to follow, Nether coordinates), Machine Manager (batteries, smelters, collectors, and quarries to start or stop from your desk), Music (the game\'s soundtracks and music discs), Clock & World, Timer (a reminder in minutes), Terminal (commands; Creative players can set the time and weather) and Settings (rename it, a colour, a PIN lock: the first to use a computer owns it). Each app opened takes 1 power.',
      'Item Pipes: hoppers in a chain that can also go up. Place each pipe facing the way items should go (sneak and use one with an empty hand to turn it): the first pipe takes from the container behind it (a chest, barrel, hopper, dropper, dispenser, shulker box or IT Chest) and the chain carries an item every 4 ticks to the container at its end. Pipes only carry within 16 of a pipe touching a Generator with a charged battery; for a longer chain, touch it to another Generator.',
      'IT Chests: a chest of their own that works like a chest (use the middle of it to open it) and joins with another IT Chest beside it into a double chest (never with other chests). Sneak and use one to give it a serial number.',
      'Network Storage (computer and phone): add an IT Chest by its serial number and it\'s kept on your network: see what\'s in each, or find an item in them all, from anywhere with WiFi.',
      'The Modem: WiFi for computers and phones within 100 blocks, while it has power (join it to a Generator). Mail, Network Storage and the Machine Manager need WiFi; everything else works without.',
      'The Windmill: set it on top of a Battery and it charges it day and night, more the higher it stands (1 to 8 power every 2 seconds).',
      'The Phone: use it to open its home screen: Camera, Photos, Waypoints & Teleport, Mail, Notes, To-Do, Calculator, Clock & World, Music, Games, Wiki, Recipe Book, Machine Manager, Timer and Settings. It runs on its own battery (shown in its description): charge it by using it on a charged Battery. Each app opened takes 1 of its 1,000.',
      'Camera (phone): takes a photo of where you stand: the coordinates, dimension, biome, which way you face, the block and mobs in view, and the time. Caption it. Photos are yours, the same on your phone and every computer: make one a waypoint, send it by Mail (the other player can save it), rename or delete it.',
      'Teleport (phone): from Waypoints or Photos, go straight there, even to another dimension: 20 battery plus 1 per 10 blocks (200 at most) in the same dimension, 250 to another; a few seconds between jumps.',
      'Mob Farm Collector: it kills monsters within 8 blocks of it (and farm animals too if you choose, never babies, named or tamed ones), puts their drops into a chest against it, and keeps their experience: use it to take it.',
    ],
    install: [
      'Tap Download, then open the .mcaddon file. Minecraft imports both packs.',
      'In a world\'s Behavior Packs add "Machines v…" (its resource pack comes with it). No experiments. Bedrock 1.26.50 or newer.',
      'Works alongside the other packs.',
      'Its guide: a book is given the first time one of its items comes into your inventory; type /instructions Machines for it any time (or /instructions for the list).',
    ],
  },
  {
    dir: 'tycoon', folder: 'Tycoon',
    title: 'Tycoon',
    blurb: 'A money game: mine the Money Block for cash (it grows straight back), upgrade, buy Cash Generators that earn while you play, rebirth for bigger multipliers. Use the Tycoon Starter on the ground to build the house that starts it.',
    icons: [['tycoon_starter', 'Tycoon Starter'], ['money_miner', 'Money Miner'], ['hundred_dollar_bill', '$100 Bill']],
    recipes: [
      ['Tycoon Starter', 'gold ingots in the corners, emeralds at the sides, a chest in the middle (or take one from the Creative inventory)'],
      ['Money Miner', 'three emeralds across the top, two sticks down the middle (also sold in the shop)'],
    ],
    howTo: [
      'Tycoon is played in a pocket world of its own: type /tycoon (or /cc:tycoon, or /scriptevent tycoon:enter, or use the Tycoon Starter) to go to your own plot, a floating island in the sky with your house on it (built the first time you go). The red Exit button beside the house door (or /tycoon again) takes you back to where you were. Income and the money board only run while you\'re there; fall off the island and you\'re back at your door.',
      'Floors: at the Shop Terminal, build another floor on top of your house (up to four more): each adds 25% to all your income for good (floors outlast rebirths), with an elevator up at the corner, four pads for generators and a ready ore line.',
      'Elevators: stand on one and jump to go up to the next elevator straight above (up to 40 blocks), or sneak to go down to the one below. Each new floor puts one in the corner; buy more at the Shop Terminal (two at a time) for your own builds.',
      'Ore lines: buy a Dropper (Iron, Gold or Diamond) and place it facing where the ore should go: every 2 seconds it drops an ore in front of it. Lay Conveyors from there (each carries things the way you faced when you placed it) to a Cash Collector, which sells each ore that reaches it for you.',
      'Ore Upgraders: set one in a conveyor line and each ore passing over it becomes the next ore up (Iron $5 → Gold $25 → Diamond $120 → Emerald $600), once for each upgrader: a long line with several is worth the most.',
      'Ores you pick up off a line sell at the Shop Terminal.',
      'Start: use the Tycoon Starter on the ground. A white-and-gold house is built round you with the Money Block in the middle, an Upgrade Station on one side and a Shop Terminal on the other, and you get a Money Miner pickaxe. Made for Creative worlds (blocks break at once), it works in Survival too.',
      'Money: mine the Money Block: $1 a break to begin with, and it grows straight back. Your money is on the sidebar, with everyone else\'s.',
      'Upgrade Station (use it): Pickaxe Speed (Efficiency on the Money Miner, then Haste), Cash per Break (+$1 a level), Lucky Strike (+2% a level of ten times the pay), Auto Miner (a break\'s worth every second, per level), Generator Boost (+50% a level). Each level costs more. A daily bonus once a Minecraft day.',
      'More upgrades: Combo Streak (quick breaks in a row pay more, +5% each), Double Break (a chance a break counts twice), Golden Touch (a chance the Money Block turns golden: its next break pays fifty times over), Gem Finder (diamonds and emeralds), Experience (a little with every break) and Bank Interest (your money grows every minute).',
      'Rebirth: at $100K (then $200K, $400K…) start again from nothing with everything multiplied: ×2 after one, ×3 after two. Generators stay, and each rebirth gives Rebirth Tokens (the first 1, the second 2…).',
      'Rebirth Shop (in the Upgrade Station): perks kept through every rebirth, for Rebirth Tokens: Golden Hands (+25% on everything), Head Start (start with money), Keep Upgrades (keep levels), Lucky Charm, Jackpot (lucky strikes pay up to 35×), Generator Discount, Quick Rebirth, Idle Earnings (earn while you\'re away, up to 8 hours) and an Overclocked Auto Miner.',
      'Shop Terminal (use it): Cash Generators ($250, dearer with each you own: place them anywhere and they earn you $2 a second), another Money Miner, diamonds, golden apples, building blocks, totems, netherite, elytra, a beacon and more. Withdraw $100 bills to give away; use bills to put them back.',
      'Milestones: $100, $1K, $10K… earned in all are announced, with bottles o\' enchanting.',
    ],
    install: [
      'Tap Download, then open the .mcaddon file. Minecraft imports both packs.',
      'In a world\'s Behavior Packs add "Tycoon v…" (its resource pack comes with it). No experiments. Bedrock 1.26.50 or newer.',
      'Works alongside the other packs.',
      'Its guide: a book is given the first time one of its items comes into your inventory; type /instructions Tycoon for it any time (or /instructions for the list).',
    ],
  },
  {
    dir: 'minimap', folder: 'Minimap',
    title: 'Minimap',
    blurb: 'A minimap in the upper left of the screen, a full map to scroll round, places of your own (an atlas) and satnav-style navigation; with the other Command Center packs it also shows their places: hero lairs, gravestones, waystones, photos, tycoon houses.',
    icons: [],
    recipes: [],
    howTo: [
      'The minimap: always in the upper left, the ground round you in colour (grass, forest, water, sand, snow, stone…), your arrow in the middle pointing the way you face, other players as blue dots, places as symbols, and your coordinates under it.',
      'The menu: use a compass or a map (or type /minimap). Sneak and use one for the full map straight away.',
      'Full map: every chunk you\'ve explored (one square each), your places on it; move it north, south, east and west, go back to yourself, or navigate to its centre.',
      'Save this place: name it and choose what it is (Home, Base, Village, Portal, Stronghold, Monument, Mansion, Ancient City, Trial Chamber, Outpost, Shipwreck, Ruined Portal, Mine, Farm…), kept for you, or shared with everyone in the world.',
      'Places (Atlas): every place, nearest first, with how far and which way, the same spot in the Nether (or Overworld), and the distance between any two.',
      'Navigate: pick a place (or a point on the full map): an arrow under the minimap points the way to go, relative to where you face, with the distance; a star on the locator bar; it ends when you arrive.',
      'Deaths: your last three deaths are kept as places.',
      'With the other packs: Superheroes\' lairs (found, and those your Lair Maps lead to), Vanilla Plus\'s gravestones (only yours) and waystones, Machines\' waypoints and photos, and Tycoon houses all show on the map and in Places.',
      'Settings: show or hide the minimap (or /minimap off and /minimap on), zoom (1, 2, 4 or 8 blocks a square), coordinates, other players, a larger map. (A pack can\'t add a button to the inventory screen, so the toggle is in the menu and the command.)',
    ],
    install: [
      'Tap Download, then open the .mcaddon file. Minecraft imports both packs.',
      'In a world\'s Behavior Packs add "Minimap v…" (its resource pack draws the map). No experiments. Bedrock 1.26.50 or newer.',
      'Works on its own, and with every other Command Center pack (it shows their places).',
      'Its guide: a book the first time you join a world with it; type /instructions Minimap for it any time (or /instructions for the list).',
    ],
  },
];

/** The add-on's files, zipped as a .mcaddon (its two packs as folders). → { blob, name, info }. */
/**
 * A file's bytes, tried again once (after a moment) if the network drops it, and every pack's files fetched a dozen at a
 * time rather than all at once: a choice of every pack is about 1,400 files, more than a phone or a small server takes in
 * one go ("Failed to fetch").
 */
async function bytesOf(url) {
  for (let i = 0; ; i++) {
    try { const r = await fetch(url); if (!r.ok) throw new Error(`${url.pathname.split('/').pop()}: ${r.status}`); return new Uint8Array(await r.arrayBuffer()); } catch (e) { if (i >= 2) throw e; await new Promise((ok) => setTimeout(ok, 300 * (i + 1))); }
  }
}
async function inTurn(list, fn, at = 12) {
  const out = new Array(list.length); let next = 0;
  await Promise.all(Array.from({ length: Math.min(at, list.length) }, async () => { while (next < list.length) { const i = next++; out[i] = await fn(list[i], i); } }));
  return out;
}
export async function buildAddon(a, base = new URL(`./addons/${a.dir}/`, import.meta.url)) {
  const info = await (await fetch(new URL('files.json', base))).json();
  const files = await inTurn(info.files, async (f) => ({ name: `${a.folder} ${f.slice(0, 2)}/${f.slice(3)}`, bytes: await bytesOf(new URL(f, base)) }));
  return { blob: new Blob([createZip(files)], { type: 'application/zip' }), name: info.file, info };
}


// ---------- one pack from several (the owner's choice, made at download time) ----------

/** The chosen add-ons fetched and made into one .mcaddon. */
export async function buildMix(chosen) {
  const packs = await inTurn(chosen, async (a) => { // (one pack after another, a dozen files at a time)
    const base = new URL(`./addons/${a.dir}/`, import.meta.url);
    const info = await (await fetch(new URL('files.json', base))).json();
    const files = await inTurn(info.files, async (f) => ({ path: f, bytes: await bytesOf(new URL(f, base)) }));
    return { a, info, files };
  }, 1);
  // (A pack needing a beta module (the Ore Finder's see-through outlines) goes in the same download as a pack of its
  // own: inside the mix it would make every pack's scripts need the Beta APIs experiment.)
  const beta = packs.filter(needsBeta); const mixed = packs.filter((x) => !needsBeta(x));
  const entries = mixed.length ? await mixPacks(mixed) : [];
  for (const { a, files } of beta) for (const { path, bytes } of files) if (/^(BP|RP)\//.test(path)) entries.push({ name: `${a.folder} ${path.slice(0, 2)}/${path.slice(3)}`, bytes });
  return { blob: new Blob([createZip(entries)], { type: 'application/zip' }), name: 'Command-Center-Mix.mcaddon', apart: beta.map((x) => x.a.title) };
}
/** The card to choose packs and download them as one. */
/**
 * A card's line for your own uploaded file, when there is one: its name and date, and buttons for the built-in version
 * and to remove it. → { line, use() → the kept file or undefined (when "the built-in one" was asked for once) }.
 */
function ownFile(target, status) {
  const line = el('p', { class: 'small bp-own', hidden: true }); let builtOnce = false;
  const draw = async () => {
    if (line.dataset.shown && !line.isConnected) { document.removeEventListener('cc-mcuploads', draw); return; } line.dataset.shown = '1';
    const v = await kept(target); line.hidden = !v; if (!v) { line.replaceChildren(); return; }
    line.replaceChildren(el('strong', { text: 'Your file: ' }), el('span', { text: `${v.name} (uploaded ${dateText(v.at)}). Download gives this one. ` }),
      el('button', { type: 'button', class: 'btn small', text: 'Download the built-in one', onclick: () => { builtOnce = true; line.closest('section')?.querySelector('button.btn.primary')?.click(); } }), ' ',
      el('button', { type: 'button', class: 'btn small', text: 'Remove my file', onclick: async () => { await forget(target); status.textContent = `${v.name} removed: Download builds the pack again.`; document.dispatchEvent(new Event('cc-mcuploads')); } }));
  };
  draw(); document.addEventListener('cc-mcuploads', draw);
  return { line, use: async () => { if (builtOnce) { builtOnce = false; return undefined; } return kept(target); } };
}

export function mixCard(list) {
  const KEY = 'cc.mcbehavior.mix'; let saved; try { saved = JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { saved = null; }
  const boxes = list.map((a) => el('input', { type: 'checkbox', value: a.dir, checked: saved ? saved.includes(a.dir) : true, 'aria-label': a.title }));
  const status = el('p', { class: 'small muted', 'aria-live': 'polite' }); const own = ownFile('mix', status);
  const btn = el('button', { type: 'button', class: 'btn primary', onclick: async () => {
    const mine = await own.use(); if (mine) { downloadBlob(blobOf(mine), mine.name); status.textContent = `${mine.name} saved (your own file): open it to add it to Minecraft.`; return; }
    const chosen = list.filter((a, i) => boxes[i].checked);
    if (!chosen.length) { status.textContent = 'Tick at least one pack.'; return; }
    try { localStorage.setItem(KEY, JSON.stringify(chosen.map((a) => a.dir))); } catch { /* private mode */ }
    btn.disabled = true; status.textContent = 'Packing…';
    try { const { blob, name, apart } = await buildMix(chosen); downloadBlob(blob, name); status.textContent = `${name} saved (${chosen.map((a) => a.title).join(', ')}): open it, then in a world add "Command Center Mix"${apart.length ? ` and ${apart.join(', ')} (kept apart: it needs the Beta APIs experiment, and the rest then don't)` : ' only'}. Take the separate packs off that world, or their effects happen twice.`; } catch (e) { status.textContent = `Couldn't pack them: ${e.message}`; }
    btn.disabled = false;
  } }, icon('download', { size: 16 }), el('span', { text: ' Download as one .mcaddon' }));
  return el('section', { class: 'card bp-addon bp-mix', 'aria-label': 'One pack from several' },
    el('h3', { text: 'One pack from several' }),
    el('p', { class: 'small', text: 'Tick the packs you want and download them together as a single behavior pack (and its resource pack), so a world needs just one to have them all. It\'s made from your choice when you download it; the same choice again updates it.' }),
    el('div', { class: 'bp-mix-list' }, ...list.map((a, i) => el('label', { class: 'row small' }, boxes[i], el('span', { text: a.title })))),
    el('div', { class: 'row' }, btn), own.line, status);
}

/** The card: what it does, how to set it up, and the download. */
export function addonCard(a) {
  const status = el('p', { class: 'small muted', 'aria-live': 'polite' }); const own = ownFile(a.dir, status);
  const btn = el('button', { type: 'button', class: 'btn primary', onclick: async () => {
    const mine = await own.use(); if (mine) { downloadBlob(blobOf(mine), mine.name); status.textContent = `${mine.name} saved (your own file): open it to add it to Minecraft.`; return; }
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
    el('div', { class: 'row' }, btn), own.line, status,
    el('details', { class: 'bp-more' }, el('summary', { text: 'Recipes (crafting table)' }),
      el('ul', { class: 'small' }, ...a.recipes.map(([what, how]) => el('li', {}, el('strong', { text: `${what}: ` }), el('span', { text: how }))))),
    el('details', { class: 'bp-more' }, el('summary', { text: 'How to use' }),
      el('ul', { class: 'small' }, ...a.howTo.map((t) => el('li', { text: t })))),
    el('details', { class: 'bp-more' }, el('summary', { text: 'Install and turn it on' }),
      steps(a.install)),
    // (Comparison tables, where a card has them: Mining Plus's tiers from Diamond up.)
    ...(a.tables ? [el('details', { class: 'bp-more' }, el('summary', { text: a.tablesTitle ?? 'Tiers and stats' }),
      ...a.tables.map((t) => el('div', { class: 'bp-table-wrap', role: 'region', tabindex: '0', 'aria-label': t.title },
        el('table', { class: 'bp-table small' }, el('caption', { text: t.title }),
          el('thead', {}, el('tr', {}, ...t.head.map((h) => el('th', { scope: 'col', text: h })))),
          el('tbody', {}, ...t.rows.map((r) => el('tr', { class: /vanilla/.test(r[0]) ? 'bp-vanilla' : '' }, el('th', { scope: 'row', text: r[0] }), ...r.slice(1).map((c) => el('td', { text: c })))))))))] : []));
}
