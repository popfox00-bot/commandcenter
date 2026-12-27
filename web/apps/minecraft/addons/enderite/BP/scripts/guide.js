// Superheroes's guide (written by scripts/build-guides.mjs from its card).
export const GUIDE = {
 "ns": "superhero",
 "key": "Superheroes",
 "title": "Superheroes",
 "blurb": "Fan-made hero suits, built on Enderite, Doom & Vibranium. A full suit makes you the hero, with powers: Doctor Doom, Black Panther (Vibranium), Wolverine (Adamantium), Iron Man (Hyperforged Steel), Captain America (a dyed leather suit and his shield), Thor (Uru and Mjölnir), Spider-Man, the Hulk, Ant-Man, Doctor Strange, Ghost Rider and Aquaman. Enderite and the metals' tools, ores and beacons are all still here.",
 "howTo": [
  "Finding lairs: type /lair for the lairs known in your world, nearest first (how far, which way, where); /lair and a hero (doom, panther, wolverine, ironman, cap, thor, spiderman, antman, strange, ghostrider, aquaman, hulk, thanos, loki, redskull, ultron, venom) for the nearest of theirs, with a star on the locator bar. If none is known yet, one is marked 600 to 1,200 blocks away and built as you come near (like a Lair Map). (The game's own /locate can't find an add-on's structures without an experiment.) Or /scriptevent superhero:lair doom.",
  "Controls: with a full suit on, each hero's thing in hand gives four powers: Use, Attack (swing), Sneak + Use (often a menu of more) and Sneak + Attack. Each hero's boss leaves their thing, or craft it from three of their material and one more. Stronger, and quicker to recharge, at higher suit levels.",
  "Doctor Doom (Doom's Gauntlet: 3 Latverian ingots + an emerald): Use: Doom Bolt · Attack: Electric Grip · Sneak + Use: Sorcery (Force Field, a Doombot, teleport behind a foe) · Sneak + Attack: Mystic Blast.",
  "Black Panther (Panther Claws: 3 vibranium ingots + flint): Use: Pounce · Attack: Claw Slash · Sneak + Use: Kimoyo Beads (Kinetic Burst of stored hits, heal, night vision) · Sneak + Attack: Stealth.",
  "Wolverine (Adamantium Claws: 3 adamantium ingots + an iron ingot): Use: Lunge · Attack: Slash · Sneak + Use: Berserker Rage, full heal, tracking · Sneak + Attack: Spin Slash.",
  "Iron Man (Repulsor Gauntlet: 3 Hyperforged ingots + a redstone block): Use: Repulsor · Attack: Armored Punch · Sneak + Use: J.A.R.V.I.S. (Unibeam, micro-missiles, thrusters, scan) · Sneak + Attack: Unibeam. Double-tap jump to fly.",
  "Captain America (his shield): Use: throw it · Sneak with it: block · Attack: Shield Bash · Sneak + Attack: Avengers, Assemble! (Strength and Resistance for everyone near).",
  "Thor (Mjölnir): Use: throw it · Attack: Thunder Strike · Sneak + Attack: lightning where you look · Sneak + Use (level 5): the Bifrost.",
  "Spider-Man (Web Shooters: 3 Spider Silk + an iron ingot): Use: Web Swing · Attack: Web Shot · Sneak + Use: Web Net, Spider-Sense, Web Glider · Sneak + Attack: Web Yank. Climb walls by walking into them.",
  "Ant-Man (Pym Regulator: 3 Pym Particles + redstone): Use: change size · Attack: Shrinking Punch · Sneak + Use: pick a size, or shrink a foe · Sneak + Attack: Giant Stomp.",
  "Doctor Strange (the Sling Ring): Use: portal · Attack: Mystic Bolt · Sneak + Use: set the portal's far end · Sneak + Attack: Spells (Shield of the Seraphim, Crimson Bands, Mirror Dimension, Astral Sight). The Eye of Agamotto turns back time.",
  "Ghost Rider (Penance Chain: 3 Hellfire Chain + a blaze rod): Use: Chain Lash · Attack: Hellfire Strike · Sneak + Use: Penance Stare · Sneak + Attack: Ring of Hellfire.",
  "Aquaman (Trident of Neptune: 3 Atlantean Scales + a prismarine shard): Use: Water Blast · Attack: Trident Strike (harder in water) · Sneak + Use: call the sea, breathe, swim · Sneak + Attack: Tidal Wave.",
  "Hulk (bare hands): Attack: Hulk Punch · Use (on the ground in front of you): Thunderclap · Sneak + Use: Gamma Leap · Sneak + Attack: SMASH.",
  "Thanos (the Infinity Gauntlet): Use: the stones' powers · Attack: Titan Punch · Sneak + Attack: Power Stone Blast.",
  "Loki (his Scepter): Use: bend a mind · Attack: Scepter Blast · Sneak + Attack: Vanish · Sneak + Use (level 5): step to any spot in sight. Red Skull (the Tesseract): Use: blink · Attack: Cosmic Blast · Sneak + Attack: Hail Hydra (shield, nova, strength). Ultron (his Core): Use: blast · Attack: Eye Beam · Sneak + Attack: systems (jump-jet, overcharge, scan). Venom (bare hands): Attack: Bite · Use (on the ground): Tendril Pull · Sneak + Use: feed, camouflage, leap · Sneak + Attack: Tendril Storm.",
  "The Bifrost: in Thor's full suit, sneak and use a level-5 Mjölnir (forge it up at the Hero Forge). Heimdall opens the rainbow bridge to: Asgard; any spot on a basic map of the land round you (move it about); coordinates you type (any dimension); spots you've marked; lairs you've found; the other Command Center packs' places (the Minimap's, gravestones, waystones…); or the world's spawn. You land from high up, floating down.",
  "Asgard: a floating island of grass, gold and quartz high in the sky, about 250 blocks across, reached only by the Bifrost; it builds itself around you as you arrive. Walk the rainbow bridge to Odin's golden hall. Odin trades treasures for lots of experience (5 gold blocks, a Nether Star, an Infinity Stone, the Dragon Egg…); the Asgardians in their gold-roofed houses trade gold for diamonds, diamonds for Uru and more. Fall off the edge and the Bifrost catches you, back where you left. Use the Bifrost again in Asgard to go home.",
  "Loki's Scepter at level 5: sneak and use it to step to any spot you can see, up to 96 blocks away.",
  "Vehicles: use one on the ground to set it down, use it to get on, sneak to get off, and sneak and hit it (empty) to pick it up again. Both go faster a level (level them at the Hero Forge like any hero item).",
  "Ghost Rider's Hellcycle (Ghost Rider's boss leaves it; or craft it: Hellfire Chain, a netherite ingot, Hellfire Chain across the top; magma, a blaze rod, magma below): walk forward to ride the way you look, back to reverse; it climbs single blocks, jump to hop, and its trail of fire burns whatever it runs down (you're fireproof on it).",
  "The Quinjet (glass, a Hyperforged Steel ingot, glass; ingot, an elytra, ingot; iron blocks at the bottom corners): four seats, the first flies it. Walk forward to fly the way you look (up, down, anywhere), hold jump to climb, let go to hover. Getting out in the air, you float down.",
  "The villains: Loki (Loki's Hideaway: cold forests and mountains), Red Skull (the Hydra Base: forests and plains), Ultron (Ultron's Foundry: badlands, deserts, plains) and Venom (the Symbiote Nest: dark forests, swamps, jungles). Beat each boss for his whole suit; their lair chests hold the suit's material (Trickster Leather, Hydra Alloy, Ultron Alloy, Symbiote Goo) to craft more, as any armor.",
  "Villain suits: Loki has Speed and Resistance (sneak and swing an empty hand to vanish, leaving a decoy); Red Skull has Strength and Resistance (sneak and swing for a Hydra blast); Ultron has Resistance, needs no air and sees in the dark (swing for an eye beam, sneak and swing to fly up); Venom has Strength, Speed and leaps, slows what he hits (sneak and swing to pull a foe in with a tendril).",
  "Their things (from their bosses, levelled at the Hero Forge too): Loki's Scepter (use it on a creature: for a while it fights the nearest other creature for you), the Tesseract (use it to blink to where you look, 8 blocks farther each level) and Ultron's Core (use it: a blast that hurts and throws back everything round you).",
  "Hero levels: every suit piece and hero item (Mjölnir, the shield, the Cloak, the Gauntlet…) starts at level 1. At the Hero Forge, two of the same at the same level (two Thor chestplates at level 1) become one a level up, up to 5, for some experience. A suit works at its lowest piece's level, so all four must be levelled: each level makes its powers stronger every two levels, adds Regeneration at 2, extra hearts at 4 and Absorption at 5, and its blasts and strikes hit 25% harder a level.",
  "The Hero Forge: an Enderite ingot, a diamond block and an Enderite ingot across the top; iron blocks either side of an anvil; obsidian along the bottom. Use it to forge.",
  "Lair sizes: from a single building (Spider-Man's tower, Pym's lab, the Sanctum, the Hellfire ruins) to outposts (S.H.I.E.L.D.'s watchtower and barracks, the Weapon X bunker, Wakanda, Atlantis, the gamma crater) and walled towns (Castle Doom, Asgard with its Bifröst, the Sanctuary of Thanos), each with its hero's own blocks and a dozen or more kinds of vanilla block.",
  "Infinity Stones, each its own power when used: Space teleports you up to 48 blocks where you look; Mind dazes the mobs round you; Reality turns nearby monsters into chickens; Power blasts the mobs round you (not you, not blocks); Time ripens nearby crops and moves the day on; Soul draws life from nearby mobs into you. Each recharges; a whole Gauntlet can use any of them from its menu.",
  "Hero lairs: the world makes a lair for each hero, as rarely as villages, each in its own biomes and built from its own blocks (bricks, plating, lamps): Castle Doom (forests, taiga, hills), a Wakandan Temple (savanna, jungle), a Weapon X Bunker (taiga, snow), Avengers Tower (a skyscraper with a landing pad, plains), a S.H.I.E.L.D. Outpost (forest, plains), an Asgardian Hall (mountains), a Webbed Tower (dark forest), Pym Laboratory, the Sanctum Sanctorum (forests), Hellfire Ruins (desert, badlands), an Atlantean Shrine (on the sea floor), a Gamma Crater Lab (desert, savanna) and the Sanctuary of Thanos.",
  "Bosses and goons: come within 20 blocks of a lair's glowing core and its hero wakes, once, as a boss with a boss bar, with 4 goons (Doombots, Hydra Agents, Dark Elves, Symbiote Spawn, Outriders and more). Each boss has a power: Doom's fireballs, Iron Man's repulsors, Thor's lightning, Spider-Man's webs, Strange's blink and blindness, Ghost Rider's hellfire, the Hulk's smash, Wolverine's healing… Beat the boss and its whole suit drops (Captain America's leather dyed, the Hulk's trousers, Thor's Mjölnir, Strange's cloak and relics). Goons sometimes drop their hero's material. Each lair has a chest with its hero's material and treasure.",
  "Thanos: his Sanctuary holds six chests, each with one Infinity Stone (at random: you may need more than one Sanctuary), Titan ingots and gold. Thanos himself (300 health) drops the Titan suit (Strength II, Resistance, extra hearts) and the Infinity Gauntlet. Titan armor can also be crafted from Titan ingots.",
  "The Infinity Gauntlet: use it with stones in your inventory to set them. With all six: use it to teleport where you look (a second and a half between); sneak and use it for 30 seconds of Creative (once a Minecraft day; you're put back as you were) or to rewind 10 seconds (back where you were, with the health you had).",
  "Lair Maps: sneak and use a Cartographer villager for Lair Maps to any hero's lair (12 emeralds and a compass each). Use a map to set its course (600 to 1,200 blocks off, shown on your locator bar); when you come near, the lair is there.",
  "Doctor Doom (a full Doom suit, Doom's Cape counts): Resistance and Fire Resistance; sneak and swing an empty hand for a Doom Bolt that strikes and burns. The pieces: night vision, +50% speed, no fall damage, and the Cape flies.",
  "Black Panther (a full Vibranium suit): invincible (all but the void), Speed II, Strength II, Jump Boost II and night vision. Every hit the suit absorbs charges it; your next strike releases the stored energy. The boots alone stop fall damage, the helmet sees in the dark.",
  "Wolverine (a full Adamantium suit): a healing factor (Regeneration, stronger below half health), poison and wither don't hold, Resistance, and bare-handed hits strike with claws. Adamantium ore is rare, deep in deepslate below y −8; it needs a diamond or better pickaxe. Its armor wears twice as slowly. The chestplate alone heals.",
  "Iron Man (a full Hyperforged Steel suit): double-tap jump to fly (steer as you walk, jump rises, sneak lowers, sneak on the ground lands); swing an empty hand while flying or sneaking to fire a repulsor at the first creature in line. The helmet alone sees in the dark.",
  "Captain America: leather armor dyed red, white and blue (all four pieces, with both red and blue) and his Shield in either hand: Strength II, Resistance II, Speed. Use the shield to throw it: it ricochets to up to three foes. Sneak with it to block blows and shots from in front (anyone can block with it).",
  "Thor (a full Uru suit): Strength, Resistance, Fire Resistance, lightning can't hurt him. With Mjölnir in hand: double-tap jump to fly; sneak and swing it to call lightning where you look; use it to throw it (it comes back). Only the worthy: without the suit it's just a heavy hammer.",
  "Spider-Man: walk into a wall to climb it, no fall damage, Speed and Jump Boost II. Swing an empty hand to web-swing toward what you look at; sneak and swing to web a foe (slowed in a cobweb). Spider-sense tells you how many monsters are near.",
  "Hulk (wear the Gamma Trousers: they bring his whole green body): Strength II, rising to IV as he's hurt, Jump Boost III, Resistance, no fall damage. Sneak and swing an empty hand on the ground to SMASH everything within 6 blocks.",
  "Ant-Man: sneak and swing an empty hand to change size (normal, small, giant: you look it; your hitbox can't change). Small: Speed II, Jump Boost II, half damage from blows and shots, sharp strikes. Giant: Strength III, Resistance, slow, hits that send foes flying.",
  "Doctor Strange (with the Cloak of Levitation as the chestplate to fly): Slow Falling always; double-tap jump to fly. Sling Ring: sneak and use to set a portal point, use to step through (and use again to go back). Eye of Agamotto: use to turn back five seconds, place and health (every 30 s).",
  "Ghost Rider: fire and lava can't hurt him, Strength. Swing an empty hand to lash your chain (burns and pulls); sneak and swing for the Penance Stare (Weakness and Slowness II). Sprinting leaves a trail of fire that sets those it touches alight.",
  "Aquaman: breathes underwater (Conduit Power); in water, Dolphin's Grace, night vision and Strength II. Sneak and swing an empty hand in water to call the sea: dolphins and axolotls come (every 30 s).",
  "The metals: Enderite ore in the End (any pickaxe, Fortune), Vibranium ore inside amethyst geodes (an Enderite-or-better pickaxe), Adamantium in deep deepslate. Tools, beacons (Enderite doubles, Vibranium gives every effect) and the colored armor bar as before."
 ],
 "recipes": [
  [
   "Titan armor (Thanos)",
   "Titan ingots (from the Sanctuary of Thanos) in the usual armor shapes"
  ],
  [
   "Enderite Ingot",
   "9 Enderite Nuggets (one drops from each Enderite ore). Ingots make a Block of Enderite (9) and go back to 9 nuggets"
  ],
  [
   "Latverian Metal Ingot",
   "an Enderite ingot, a Netherite ingot and a Netherite Upgrade template (a crafting table)"
  ],
  [
   "Vibranium Ingot",
   "Raw Vibranium smelted in a blast furnace (only there)"
  ],
  [
   "Adamantium Ingot",
   "Raw Adamantium smelted in a furnace or blast furnace"
  ],
  [
   "Block of Hyperforged Steel",
   "5 iron ingots and 4 netherite ingots laid out as TNT is (iron where its gunpowder goes, netherite where its sand goes). A block makes 9 Hyperforged Steel Ingots"
  ],
  [
   "Armor",
   "the usual shapes in each metal's ingots: Doom (Latverian Metal) is Doctor Doom's, Vibranium Black Panther's, Adamantium Wolverine's, Hyperforged Steel Iron Man's"
  ],
  [
   "Captain America's Shield",
   "a shield's shape in Vibranium ingots, an iron ingot at the top middle"
  ],
  [
   "Uru Ingot (Thor)",
   "Raw Uru (from Uru ore in the Nether's netherrack, a diamond or better pickaxe) smelted in a blast furnace"
  ],
  [
   "Mjölnir",
   "six Uru ingots over a stick (an axe's head shape filled: UUU / UUU / stick)"
  ],
  [
   "Spider Silk (Spider-Man)",
   "a cobweb and two string, anywhere in the grid: 2"
  ],
  [
   "Pym Particles (Ant-Man)",
   "redstone, an amethyst shard and glowstone dust: 2"
  ],
  [
   "Mystic Cloth (Doctor Strange)",
   "blue wool, lapis lazuli and an ender pearl: 2"
  ],
  [
   "Hellfire Chain (Ghost Rider)",
   "an iron chain, blaze powder and soul sand: 2"
  ],
  [
   "Atlantean Scale (Aquaman)",
   "a prismarine crystal, a prismarine shard and a nautilus shell: 3"
  ],
  [
   "Each hero's suit",
   "the usual armor shapes in its material"
  ],
  [
   "Gamma Trousers (Hulk)",
   "leggings' shape in purple wool with glowstone at the top middle"
  ],
  [
   "Cloak of Levitation",
   "a Mystic chestplate, red wool and a phantom membrane"
  ],
  [
   "Sling Ring / Eye of Agamotto",
   "four gold ingots round an ender pearl / an emerald (a plus shape)"
  ],
  [
   "Tools",
   "Enderite, Doom (blaze rods for sticks) and Vibranium tools in the usual shapes; the Doom Bow from Latverian ingots and string"
  ],
  [
   "Doom's Cape / Enderite Armored Elytra",
   "a Doom or Enderite chestplate with an Elytra (a crafting table: add-ons can't add anvil recipes)"
  ]
 ],
 "install": [
  "Updating from a version before 4.0.0: every Superheroes id changed from enderite: to superhero:, so Superheroes items and blocks from the old version are gone from existing worlds (Minecraft can't carry them across). New gear, lairs and worlds work as usual.",
  "Tap Download, then open the .mcaddon file (on a phone: from Files or Downloads; on a PC: double-click). Minecraft opens and imports both packs.",
  "In the world's Behavior Packs, remove any older \"Enderite, Doom & Vibranium\" and add \"Superheroes v…\" (its resource pack comes with it); items you already have carry over. No experiments needed. Bedrock 1.26.50 or newer.",
  "New ore appears in newly made chunks. Works alongside the Ore Finder & Spawner Locator (that one needs Beta APIs on).",
  "Fan-made for personal play: the heroes belong to their owners.",
  "Its guide: a book is given the first time one of its items comes into your inventory; type /instructions Superheroes for it any time (or /instructions for the list)."
 ],
 "onJoin": false
};
