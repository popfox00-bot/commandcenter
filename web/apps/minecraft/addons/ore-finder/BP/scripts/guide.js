// Ore Finder & Spawner Locator's guide (written by scripts/build-guides.mjs from its card).
export const GUIDE = {
 "ns": "orefinder",
 "key": "OreFinder",
 "title": "Ore Finder & Spawner Locator",
 "blurb": "Ore Finders mark every matching ore within 32 blocks, through walls, for 30 seconds (10 uses each, a durability bar). Spawner Locators point to the nearest spawner of their mob.",
 "howTo": [
  "Ore Finder: swing it (Button 1, the attack button) or use it. Each matching ore block within 32 blocks every way is marked in its color for 30 seconds, only for you: a colored marker at its middle that shows through stone, and an outline round the block once you can see it. 10 uses, shown as a durability bar like a tool's; a search that finds nothing doesn't spend one.",
  "Spawner Locator (unassigned): hit or use it on a monster spawner. In a Nether fortress it becomes a Blaze one, in a bastion a Magma Cube one, in a mineshaft a Cave Spider one; at a dungeon (zombie, skeleton or spider) it listens for what spawns, so stay close a little while; if nothing spawns in a minute it asks you. Trial Chamber spawners aren't taken."
 ],
 "recipes": [
  [
   "Ore Finder (one for each ore)",
   "8 of the ore's drop around a compass: coal, raw iron, raw copper, raw gold, gold nuggets (Nether gold), redstone, lapis, diamonds, emeralds, quartz or ancient debris"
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
  "Create or edit a world: Behavior Packs → add \"Ore Finder & Spawner Locator\" (its resource pack comes with it).",
  "In the world's settings, Experiments: turn on \"Beta APIs\" (the see-through outlines and the arrow use it). Bedrock 1.26.50 or newer.",
  "Play: craft a compass, then a finder. In a world that's already open, leave and come back after adding the pack.",
  "Its guide: a book is given the first time one of its items comes into your inventory; type /instructions OreFinder for it any time (or /instructions for the list)."
 ],
 "onJoin": false
};
