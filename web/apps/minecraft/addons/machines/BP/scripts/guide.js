// Machines's guide (written by scripts/build-guides.mjs from its card).
export const GUIDE = {
 "ns": "machines",
 "key": "Machines",
 "title": "Machines",
 "blurb": "Powered machines: the 3D Printer, Auto-Smelter, Quarry, Mob Farm Collector a Computer on a Desk (with a Chair) full of apps and games, and a Phone with a camera and teleporting, run by Generators drawing on Batteries you charge with fuel or Solar Panels, joined up by Power Cables.",
 "howTo": [
  "Filament: hold Raw Material Filament (a block of coal surrounded by eight string makes 16) and use the printer with it (right-click, or press and hold on a phone or tablet): the whole stack goes in, up to 1024. Use the printer with an empty hand to see how much it holds.",
  "The original: use the printer holding what you want copied: it keeps one as the original (you need one to copy it). Use it with an empty hand to print, or to take the original back.",
  "Power: a Generator powers the machines against it (above, below or any side), or along Power Cables from it (up to 128). Redstone doesn't power them. A Generator only works with a charged Battery, against it or joined to it by Power Cables, and every job takes power from it. Cables are thin wires: their arms reach whatever they join.",
  "Charging a Battery (holds 20,000): use it, or its Generator, holding fuel: coal or charcoal 80, a block of coal 800, a blaze rod 120, a lava bucket 1,000 (you get the bucket back), a dried kelp block 200, wood 15. A Solar Panel set right on top of a battery charges it in daylight under open sky (4 every 2 seconds). Use a battery with an empty hand to see its charge. Breaking a battery loses its charge.",
  "Power each job takes: a copy from the printer as much as its filament; an item smelted 2; a block quarried 3; a mob 8.",
  "Printing: 1, 8 or a stack at a time, copies coming out on top. Each copy takes filament by how rare the item is: dirt, stone, wood and the like 1; most things 2; iron 4, gold 6, emeralds 12, diamonds 16, netherite 64, blocks of them nine times that, totems 128, and so on.",
  "Can't be printed: nether stars, enchanted golden apples, enchanted books, beacons, the dragon egg, elytra, any armor, tool, weapon or other gear (anything that wears out), anything enchanted, and shulker boxes and bundles (they'd copy what's inside).",
  "Break a printer and its original and filament drop.",
  "Auto-Smelter: use it holding something to smelt (up to 256: ores, raw metals, sand, cobblestone, food, logs into charcoal and more). It smelts 4 a second with power, no fuel, into a hopper or chest under it, or keeps them for you to take with an empty hand.",
  "Quarry: put a chest or barrel against it and use it to start. It digs out its whole chunk from just under it to the bottom, 8 blocks a second, into the chest (ores give what a pickaxe would). It goes round bedrock, liquids, spawners, containers and machines, and stops when the chest is full or the power runs out.",
  "The office: a Desk, a Chair and a Computer. Use a chair to sit on it (jump or sneak to stand; sneak to place blocks against it). The Computer only goes on top of a Desk, and runs on power like the machines: join it to a Generator with Power Cables (or put one against it), with a charged Battery.",
  "The Computer's desktop: Wiki (a guide to every Command Center add-on and the Minecraft Wiki's pages, with search), Recipe Book (every crafting recipe in the game, and the add-ons'), Games (2048, Tic-Tac-Toe, Minesweeper, Blackjack, Hangman, Minecraft Trivia, Higher or Lower, Rock Paper Scissors, scores kept), Mail (messages to other players in the world), Notes, To-Do, Calculator, Waypoints (saved spots, how far and which way, a sparkle trail to follow, Nether coordinates), Machine Manager (batteries, smelters, collectors, and quarries to start or stop from your desk), Music (the game's soundtracks and music discs), Clock & World, Timer (a reminder in minutes), Terminal (commands; Creative players can set the time and weather) and Settings (rename it, a colour, a PIN lock: the first to use a computer owns it). Each app opened takes 1 power.",
  "Item Pipes: hoppers in a chain that can also go up. Place each pipe facing the way items should go (sneak and use one with an empty hand to turn it): the first pipe takes from the container behind it (a chest, barrel, hopper, dropper, dispenser, shulker box or IT Chest) and the chain carries an item every 4 ticks to the container at its end. Pipes only carry within 16 of a pipe touching a Generator with a charged battery; for a longer chain, touch it to another Generator.",
  "IT Chests: a chest of their own that works like a chest (use the middle of it to open it) and joins with another IT Chest beside it into a double chest (never with other chests). Sneak and use one to give it a serial number.",
  "Network Storage (computer and phone): add an IT Chest by its serial number and it's kept on your network: see what's in each, or find an item in them all, from anywhere with WiFi.",
  "The Modem: WiFi for computers and phones within 100 blocks, while it has power (join it to a Generator). Mail, Network Storage and the Machine Manager need WiFi; everything else works without.",
  "The Windmill: set it on top of a Battery and it charges it day and night, more the higher it stands (1 to 8 power every 2 seconds).",
  "The Phone: use it to open its home screen: Camera, Photos, Waypoints & Teleport, Mail, Notes, To-Do, Calculator, Clock & World, Music, Games, Wiki, Recipe Book, Machine Manager, Timer and Settings. It runs on its own battery (shown in its description): charge it by using it on a charged Battery. Each app opened takes 1 of its 1,000.",
  "Camera (phone): takes a photo of where you stand: the coordinates, dimension, biome, which way you face, the block and mobs in view, and the time. Caption it. Photos are yours, the same on your phone and every computer: make one a waypoint, send it by Mail (the other player can save it), rename or delete it.",
  "Teleport (phone): from Waypoints or Photos, go straight there, even to another dimension: 20 battery plus 1 per 10 blocks (200 at most) in the same dimension, 250 to another; a few seconds between jumps.",
  "Mob Farm Collector: it kills monsters within 8 blocks of it (and farm animals too if you choose, never babies, named or tamed ones), puts their drops into a chest against it, and keeps their experience: use it to take it."
 ],
 "recipes": [
  [
   "Raw Material Filament",
   "a block of coal surrounded by eight string: 16"
  ],
  [
   "Generator",
   "a nether star in the middle, blocks of iron in the corners, blocks of redstone at the sides (as TNT is laid out)"
  ],
  [
   "3D Printer",
   "iron ingots down both sides, glass at the top middle, a dispenser in the middle, redstone at the bottom middle"
  ],
  [
   "Battery",
   "iron ingots in the corners, blocks of copper at the sides, a block of redstone in the middle"
  ],
  [
   "Solar Panel",
   "glass across the top, lapis, a daylight detector and lapis across the middle, iron ingots across the bottom"
  ],
  [
   "Power Cable",
   "copper ingots across the top and bottom, redstone across the middle: 16"
  ],
  [
   "Auto-Smelter",
   "iron ingots all round, a blast furnace in the middle, a block of redstone at the bottom middle"
  ],
  [
   "Quarry",
   "blocks of iron down both sides, a hopper at the top middle, a diamond pickaxe in the middle, a block of redstone at the bottom middle"
  ],
  [
   "Mob Farm Collector",
   "iron ingots round the top and bottom, a diamond sword at the top middle, hoppers at the sides, a block of redstone in the middle"
  ],
  [
   "Desk",
   "planks across the top, sticks down both sides below (any planks)"
  ],
  [
   "Chair",
   "a plank at the top left, planks across the middle, sticks at the bottom corners (any planks)"
  ],
  [
   "Item Pipe",
   "an iron ingot, glass, an iron ingot in a row: 4"
  ],
  [
   "IT Chest",
   "a chest in the middle, iron ingots at the sides, redstone in the corners (as TNT is laid out)"
  ],
  [
   "Modem",
   "lightning rods in the top corners, iron ingots either side of a block of redstone, iron ingots either side of a comparator"
  ],
  [
   "Windmill",
   "white wool, a stick, white wool across the top; a stick in the middle; a block of iron at the bottom middle"
  ],
  [
   "Phone",
   "copper ingots down both sides, a glass pane at the top middle, redstone in the middle, quartz at the bottom middle"
  ],
  [
   "Computer",
   "iron ingot, glass pane, iron ingot across the top; iron ingots either side of a block of redstone; copper ingot, quartz, copper ingot across the bottom"
  ]
 ],
 "install": [
  "Tap Download, then open the .mcaddon file. Minecraft imports both packs.",
  "In a world's Behavior Packs add \"Machines v…\" (its resource pack comes with it). No experiments. Bedrock 1.26.50 or newer.",
  "Works alongside the other packs.",
  "Its guide: a book is given the first time one of its items comes into your inventory; type /instructions Machines for it any time (or /instructions for the list)."
 ],
 "tablesTitle": "Tiers and stats",
 "tables": [],
 "onJoin": false
};
