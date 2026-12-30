// Structures's guide (written by scripts/build-guides.mjs from its card).
export const GUIDE = {
 "ns": "structs",
 "key": "Structures",
 "title": "Structures",
 "blurb": "Save something you've built and have it build itself up again anywhere, layer by layer from the bottom: at once in Creative, or in Survival from the blocks in your inventory.",
 "howTo": [
  "Placements (as Litematica does it): use the wand in the air, then Placements, then New placement, and pick a design. It's laid out as a ghost with its corner where you stand: green sparks where each block still goes, red flames on blocks that are wrong, one layer at a time (the lowest not done, or pick one), the box's corners traced in light. Build on the sparks by hand, or use Build layer to place a layer from your inventory (free in Creative).",
  "Each placement's menu: Move it a block at a time (or to where you stand), turn it, mirror it, pick the layer, the Material list (what it still takes, and what you're short of), Verify (right, missing and wrong blocks, and where), hide or show the ghost, or remove it (the blocks stay).",
  "Select: use the wand on one corner of your build, then on the opposite corner (any two corners of the box, up to 64 each way). While you hold the wand the box is traced in sparkles. Name it and it's saved as a design (in the world, for anyone in it).",
  "Build: go somewhere else, sneak and use the wand on a block, pick a design, which way to turn it and whether to mirror it (left to right, or front to back), and confirm: its spot is outlined in green while you decide. Its corner goes on top of the block you used and it builds out east, south and up from there, layer by layer from the bottom (half a second a layer, 2 to 30 seconds).",
  "Creative: the design exactly, everything in it (what's in chests, sign writing, item frames' blocks), over whatever is there.",
  "Survival: only if you have every block it takes, in your inventory or in chests and barrels within 5 blocks of you (it says what's missing); they're taken as it starts, from you first. The spot must be clear (air, grass, snow, water). Chests and the like come empty and signs blank, so nothing is copied for free; blocks no item makes (bedrock, spawners, command blocks, portals) are left out. Water and lava come from buckets (you get the buckets back). Doors, beds and tall plants count once.",
  "Redstone: every block's settings are kept (repeater delays, comparator modes, which way pistons, observers and hoppers face), so a machine copied whole works like the first. It's built bottom up, so something may fire while it builds (an observer seeing the layer above, a piston pushing): switch a machine off (levers off, no power running) before you save it, and turn it on once it's built. Pistons are saved retracted best; TNT and fire are better left out.",
  "Library: ready-made designs to build without making them first: a Starter House (with a crafting table, furnace and chest), a Watchtower, a Farm Plot (farmland round water) and a Nether Portal Frame (light it yourself).",
  "Blueprints: in My designs, turn one into a Blueprint (it takes a paper). Keep it, put it in a chest or give it to a friend: hold it in your off hand and sneak-use the wand to build it straight away, or use it to add it to your designs.",
  "Undo: Undo my last build (in the wand's menu) puts back what was there. In Survival you get back the blocks of it still standing.",
  "Use the wand in the air for the menu: save the selection, your designs (blueprints, delete), undo, or clear the selection."
 ],
 "recipes": [
  [
   "Builder's Wand",
   "an emerald at the top right, a gold ingot in the middle, a stick at the bottom left (corner to corner)"
  ]
 ],
 "install": [
  "Tap Download, then open the .mcaddon file. Minecraft imports both packs.",
  "In a world's Behavior Packs add \"Structures v…\" (its resource pack comes with it). No experiments. Bedrock 1.26.50 or newer.",
  "Works alongside the other packs.",
  "Its guide: a book is given the first time one of its items comes into your inventory; type /instructions Structures for it any time (or /instructions for the list)."
 ],
 "tablesTitle": "Tiers and stats",
 "tables": [],
 "onJoin": false
};
