// Mining Plus's guide (written by scripts/build-guides.mjs from its card).
export const GUIDE = {
 "ns": "miningplus",
 "key": "MiningPlus",
 "title": "Mining Plus",
 "blurb": "New ores and metals with their own tools, armor and powers: Enderite, Emerald, Tungsten (Wolframite + Scheelite), Titanium (Rutile + Ilmenite, the strongest), Platinum (Sperrylite + Cooperite). Plus Ore Finders that mark every matching ore within 32 blocks through walls, and Spawner Locators.",
 "howTo": [
  "Where the ores are: Wolframite (y -56 to 24), Scheelite (y -48 to 32) and Sperrylite (deep, y -64 to 8) in the overworld's stone and deepslate; Rutile and Ilmenite in the Nether as rarely as Ancient Debris, at the same heights (mostly y 8 to 24); Cooperite in the Nether's netherrack; Enderite in the End's stone; and Emerald ore now in every overworld biome. An iron pickaxe or better for most; Rutile and Ilmenite need diamond or better. Fortune works (not on Rutile and Ilmenite, as Ancient Debris).",
  "The tiers: Enderite, Emerald and Platinum are as strong as Diamond; Tungsten is stronger than Netherite; Titanium is the strongest of all.",
  "Enderite: boots give slow falling when you fall fast (sneak to drop); the sword can blink what it hits a few blocks away (1 in 4); an Enderite Armored Elytra glides and carries a chestplate's armor. A beacon on a pyramid of Enderite blocks doubles its effect.",
  "Emerald: tools come enchanted with Fortune III (the sword with Looting III). A full suit gives Luck and Hero of the Village (cheaper trades).",
  "Platinum: very shiny (always glinting), lasts 30% longer than Diamond and takes enchantments best. A full suit gives Regeneration.",
  "Tungsten: the pickaxe cuts obsidian and ancient debris fast. A full suit gives Fire Resistance.",
  "Titanium: tools come with Efficiency V (the sword Sharpness V), armor with Protection IV; very shiny. A full suit gives Speed. The Titanium Armored Elytra glides with Titanium chestplate armor.",
  "Ore Finder: swing it (Button 1, the attack button) or use it. Each matching ore block within 32 blocks every way is marked in its color for 30 seconds, only for you: a colored marker at its middle that shows through stone, and an outline round the block once you can see it. 10 uses, shown as a durability bar like a tool's; a search that finds nothing doesn't spend one.",
  "Spawner Locator (unassigned): hit or use it on a monster spawner. In a Nether fortress it becomes a Blaze one, in a bastion a Magma Cube one, in a mineshaft a Cave Spider one; at a dungeon (zombie, skeleton or spider) it listens for what spawns, so stay close a little while; if nothing spawns in a minute it asks you. Trial Chamber spawners aren't taken."
 ],
 "recipes": [
  [
   "Raw ore into ingots",
   "smelt Raw Wolframite, Scheelite, Rutile, Ilmenite, Sperrylite or Cooperite (furnace or blast furnace). Those ingots make no gear of their own"
  ],
  [
   "Tungsten Ingot",
   "2 Wolframite Ingots and 2 Scheelite Ingots, anywhere in the grid"
  ],
  [
   "Titanium Ingot",
   "2 Rutile Ingots and 2 Ilmenite Ingots, anywhere in the grid"
  ],
  [
   "Platinum Ingot",
   "1 Sperrylite Ingot and 1 Cooperite Ingot"
  ],
  [
   "Enderite Ingot",
   "9 Enderite Nuggets (Enderite ore in the End drops them)"
  ],
  [
   "Tools and armor",
   "the usual shapes, with sticks for handles: Enderite, Emerald (emeralds), Platinum, Tungsten or Titanium ingots"
  ],
  [
   "Armored Elytra",
   "an Enderite or Titanium chestplate with an Elytra, anywhere in the grid"
  ],
  [
   "Blocks and nuggets",
   "9 ingots make a block (Sperrylite and Cooperite make decorative Tiles); an ingot makes 9 nuggets and back"
  ],
  [
   "Ore Finder (one for each ore)",
   "8 of the ore's drop around a compass: coal, raw iron, raw copper, raw gold, gold nuggets (Nether gold), redstone, lapis, diamonds, emeralds, quartz, ancient debris, Enderite nuggets, or raw Wolframite, Scheelite, Sperrylite, Rutile, Ilmenite or Cooperite"
  ],
  [
   "Search Beacon",
   "a nether star in the middle, diamonds above, below, left and right, blaze rods in the corners"
  ],
  [
   "Spawner Locator (unassigned)",
   "a Search Beacon and a compass, anywhere in the grid"
  ]
 ],
 "install": [
  "Tap Download, then open the .mcaddon file (on a phone: from Files or Downloads; on a PC: double-click). Minecraft opens and imports both packs.",
  "Create or edit a world: Behavior Packs → add \"Mining Plus\" (its resource pack comes with it). Remove any older \"Ore Finder & Spawner Locator\".",
  "In the world's settings, Experiments: turn on \"Beta APIs\" (the see-through outlines and the arrow use it; without it the whole pack's scripts don't run). Bedrock 1.26.50 or newer. New ores appear in newly explored chunks.",
  "Play: craft a compass, then a finder. In a world that's already open, leave and come back after adding the pack.",
  "Its guide: a book is given the first time one of its items comes into your inventory; type /instructions MiningPlus for it any time (or /instructions for the list)."
 ],
 "tables": [
  {
   "title": "Armor",
   "head": [
    "Tier",
    "Armor points (head / chest / legs / boots)",
    "Damage cut, full set",
    "Durability (head / chest / legs / boots)",
    "Enchantability"
   ],
   "rows": [
    [
     "Diamond (vanilla)",
     "3 / 8 / 6 / 3 = 20",
     "toughness 2",
     "363 / 528 / 495 / 429",
     "10"
    ],
    [
     "Netherite (vanilla)",
     "3 / 8 / 6 / 3 = 20",
     "toughness 3, knockback resistance",
     "407 / 592 / 555 / 481",
     "15"
    ],
    [
     "Enderite",
     "3 / 8 / 6 / 3 = 20",
     "8% less",
     "363 / 528 / 495 / 429",
     "12"
    ],
    [
     "Emerald",
     "3 / 8 / 6 / 3 = 20",
     "8% less",
     "363 / 528 / 495 / 429",
     "14"
    ],
    [
     "Platinum",
     "3 / 8 / 6 / 3 = 20",
     "8% less",
     "472 / 686 / 644 / 558",
     "22"
    ],
    [
     "Tungsten",
     "3 / 8 / 6 / 3 = 20",
     "22% less",
     "509 / 740 / 694 / 601",
     "15"
    ],
    [
     "Titanium",
     "3 / 8 / 6 / 3 = 20",
     "38% less, plus Protection IV",
     "651 / 947 / 888 / 770",
     "18"
    ]
   ]
  },
  {
   "title": "Tools",
   "head": [
    "Tier",
    "Durability",
    "Mining speed",
    "Attack (sword / axe / pickaxe / shovel / hoe)",
    "Enchantability"
   ],
   "rows": [
    [
     "Diamond (vanilla)",
     "1561",
     "8",
     "7 / 6 / 5 / 4 / 4",
     "10"
    ],
    [
     "Netherite (vanilla)",
     "2031",
     "9",
     "8 / 7 / 6 / 5 / 5",
     "15"
    ],
    [
     "Enderite",
     "1561",
     "8",
     "7 / 6 / 5 / 4 / 4",
     "12"
    ],
    [
     "Emerald",
     "1561",
     "8",
     "7 / 6 / 5 / 4 / 4",
     "14"
    ],
    [
     "Platinum",
     "2029",
     "9",
     "7 / 6 / 5 / 4 / 4",
     "22"
    ],
    [
     "Tungsten",
     "2539",
     "10",
     "9 / 8 / 7 / 6 / 6",
     "15"
    ],
    [
     "Titanium",
     "3250",
     "11",
     "10 / 9 / 8 / 7 / 7",
     "18"
    ]
   ]
  },
  {
   "title": "Special features",
   "head": [
    "Tier",
    "Made from",
    "Gear",
    "Full armor set",
    "Extras"
   ],
   "rows": [
    [
     "Enderite",
     "Enderite ore (the End): 9 nuggets an ingot",
     "Sword: 1 hit in 4 blinks the target a few blocks away",
     "Boots alone: slow falling when falling fast (sneak to drop)",
     "Enderite Armored Elytra; Enderite beacon (doubles effects)"
    ],
    [
     "Emerald",
     "Emeralds (ore in every overworld biome)",
     "Fortune III on tools, Looting III on the sword (by itself)",
     "Luck + Hero of the Village",
     "—"
    ],
    [
     "Platinum",
     "1 Sperrylite + 1 Cooperite ingot",
     "Always glinting (very shiny)",
     "Regeneration",
     "Sperrylite and Cooperite alone: decorative Tiles"
    ],
    [
     "Tungsten",
     "2 Wolframite + 2 Scheelite ingots (overworld)",
     "Pickaxe cuts obsidian and ancient debris fast",
     "Fire Resistance",
     "—"
    ],
    [
     "Titanium",
     "2 Rutile + 2 Ilmenite ingots (Nether, as rare as Ancient Debris)",
     "Efficiency V on tools, Sharpness V on the sword (by itself); always glinting",
     "Speed",
     "Titanium Armored Elytra; Protection IV on every armor piece"
    ]
   ]
  }
 ],
 "onJoin": false
};
