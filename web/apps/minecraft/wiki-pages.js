// 📖 Minecraft Wiki: its pages, written for this app: the facts as the Minecraft Wiki (minecraft.fandom.com) gives
// them, in short, with drawn graphics instead of the game's pictures (which are Mojang's), and each page linked to its
// page on the wiki for the rest. Edition differences are marked (Java / Bedrock); versions are as of 1.21.
//
// A page: { id, title, icon, group, wiki (its page name on the wiki), blurb, sections: [{ id, title, blocks }] }.
// A block: { p } a paragraph (`code` in backticks), { list }, { table: { head, rows } }, { note }, { tool } (a tool
// of the app's own), { chart } (a drawn chart), { swatches: [[label, hex]] }.

export const GROUPS = [['basics', 'Text & commands'], ['survival', 'Survival'], ['world', 'The world'], ['mobs', 'Mobs & villagers'], ['tech', 'Redstone & tech']];

export const PAGES = [
  {
    id: 'formatting', title: 'Formatting codes', icon: '🎨', group: 'basics', wiki: 'Formatting_codes',
    blurb: 'Color and style names, signs, books and chat with § codes: make a name and copy it.',
    sections: [
      { id: 'maker', title: 'Make a name', blocks: [{ tool: 'formatting' }] },
      { id: 'colors', title: 'Color codes', blocks: [
        { p: 'A § (section sign) and a character change the color of the text after it. In Java, a color code also ends any formatting before it, so put the color first and the formatting after: `§c§lName`, not `§l§cName`.' },
        { chart: 'colors' },
        { note: 'Bedrock\'s gray (§7) is lighter (#C6C6C6), and Bedrock has colors of its own: §g Minecoin Gold, and the material colors §h quartz, §i iron, §j netherite, §m redstone, §n copper, §p gold, §q emerald, §s diamond, §t lapis, §u amethyst and §v resin (used by armor trims). In Bedrock, §m and §n are those colors, not strikethrough and underline.' },
      ] },
      { id: 'styles', title: 'Formatting codes', blocks: [
        { table: { head: ['Code', 'Does', 'Java', 'Bedrock'], rows: [['§k', 'Obfuscated (scrambles, keeps changing)', '✓', '✓'], ['§l', 'Bold', '✓', '✓'], ['§m', 'Strikethrough', '✓', '— (a color)'], ['§n', 'Underline', '✓', '— (a color)'], ['§o', 'Italic', '✓', '✓'], ['§r', 'Reset: back to plain, default color', '✓', '✓']] } },
      ] },
      { id: 'where', title: 'Where codes work', blocks: [
        { table: { head: ['Where', 'Java', 'Bedrock'], rows: [
          ['Anvil (renaming an item)', '✗ § can\'t be typed or pasted: use /give with a custom name (the maker above writes it)', '✓ paste the code: it counts toward the 30-character limit'],
          ['Signs', '✗ (✓ with commands or a data pack)', '✓'],
          ['Books & quills', '✗ (✓ with commands)', '✓'],
          ['Chat', '✗ typed § is refused; /tellraw and /title take colors', '✓'],
          ['World and server names, MOTD', '✓ (server.properties: write § as \\u00A7)', '✓ world names'],
          ['Resource pack and lang files', '✓', '✓'],
        ] } },
        { p: 'Typing §: on an iPhone, hold the & key on the symbols keyboard; on Android (Gboard) it\'s on the second symbols page, under ¶; on a PC, Alt+0167 (Windows) or Option+6 (Mac).' },
      ] },
      { id: 'json', title: 'Text components (JSON)', blocks: [
        { p: 'Commands such as /tellraw, /title and item names in Java take text components instead of § codes: `{text:"Hi",color:"red",bold:true}` (1.21.5+ in commands) or `{"text":"Hi","color":"red","bold":true}` (JSON). Colors are named (red, gold, dark_aqua…) or a hex like `#FF8800`; the style keys are bold, italic, underlined, strikethrough and obfuscated.' },
        { p: 'Item names are italic unless italic is set to false, which the maker above does.' },
      ] },
    ],
  },
  {
    id: 'commands', title: 'Commands', icon: '⌨️', group: 'basics', wiki: 'Commands',
    blurb: 'The everyday commands and how to aim them (target selectors).',
    sections: [
      { id: 'selectors', title: 'Target selectors', blocks: [
        { table: { head: ['Selector', 'Means'], rows: [['@p', 'The nearest player'], ['@a', 'All players'], ['@r', 'A random player'], ['@s', 'Whoever runs the command'], ['@e', 'All entities (mobs, items, arrows…)'], ['@n', 'The nearest entity (Java 1.21+)'], ['@initiator', 'The player who talked to an NPC (Bedrock)']] } },
        { p: 'Narrow them with arguments: `@e[type=zombie,distance=..10]`, `@a[gamemode=survival]`, `@e[type=item,limit=5,sort=nearest]`, `@p[name=Steve]`, `@a[scores={kills=5..}]`, `@e[tag=boss]`.' },
      ] },
      { id: 'everyday', title: 'Everyday commands', blocks: [
        { table: { head: ['Command', 'Does'], rows: [
          ['/gamemode survival|creative|adventure|spectator [player]', 'Changes game mode'],
          ['/give <player> <item> [count]', 'Gives an item (Java: with [components], e.g. custom names)'],
          ['/tp <who> <x y z | target>', 'Teleports (~ is relative: `/tp @s ~ ~10 ~`)'],
          ['/time set day|noon|night|midnight|<ticks>', 'Sets the time (day = 1000)'],
          ['/weather clear|rain|thunder [seconds]', 'Sets the weather'],
          ['/difficulty peaceful|easy|normal|hard', 'Sets the difficulty'],
          ['/effect give <who> <effect> [seconds] [level-1] [hideParticles]', 'Gives a status effect; /effect clear removes them'],
          ['/enchant <who> <enchantment> [level]', 'Enchants the held item (up to its normal maximum)'],
          ['/xp add <who> <amount> [points|levels]', 'Gives experience (Bedrock: /xp 10L @s for levels)'],
          ['/kill [targets]', 'Kills (careful: /kill alone kills you; /kill @e kills everything, players too)'],
          ['/clear [player] [item]', 'Empties an inventory'],
          ['/summon <entity> [x y z]', 'Makes a mob or entity appear'],
          ['/setblock x y z <block>', 'Places one block'],
          ['/fill x1 y1 z1 x2 y2 z2 <block> [replace|hollow|outline|keep|destroy]', 'Fills a box (32,768 blocks at most)'],
          ['/clone <from1> <from2> <to>', 'Copies an area'],
          ['/locate structure|biome|poi <name>', 'Finds the nearest (Bedrock: /locate structure village)'],
          ['/spawnpoint [player] [x y z]', 'Sets where a player respawns'],
          ['/setworldspawn [x y z]', 'Sets the world spawn'],
          ['/gamerule <rule> [value]', 'Changes a game rule (see Game rules)'],
          ['/tellraw <who> <text component>', 'Says formatted text in chat'],
          ['/title <who> title|subtitle|actionbar <text>', 'Shows big text on screen'],
          ['/playsound <sound> <source> <who>', 'Plays a sound'],
          ['/particle <name> <x y z>', 'Makes particles'],
          ['/seed', 'Shows the world seed (Java)'],
        ] } },
      ] },
      { id: 'execute', title: '/execute', blocks: [
        { p: 'Runs a command as, at or under conditions: `/execute as @a at @s run summon lightning_bolt ~ ~ ~`, `/execute if block ~ ~-1 ~ diamond_block run say on diamonds`. Sub-commands: as, at, positioned, rotated, facing, anchored, align, in (dimension), if / unless (block, entity, score, blocks, data…), store, run.' },
      ] },
    ],
  },
  {
    id: 'gamerules', title: 'Game rules', icon: '⚙️', group: 'basics', wiki: 'Game_rule',
    blurb: 'Keep your inventory, stop the night, turn off mob griefing…',
    sections: [
      { id: 'rules', title: 'The common rules', blocks: [
        { p: 'Set with `/gamerule <rule> <value>` (Bedrock names are all lowercase, as `keepinventory`).' },
        { table: { head: ['Rule', 'Default', 'Does'], rows: [
          ['keepInventory', 'false', 'Keep items and XP on death'],
          ['doDaylightCycle', 'true', 'Time passes (false: the time stays)'],
          ['doWeatherCycle', 'true', 'The weather changes'],
          ['doMobSpawning', 'true', 'Mobs spawn naturally'],
          ['mobGriefing', 'true', 'Creepers break blocks, endermen pick them up, villagers farm…'],
          ['doFireTick', 'true', 'Fire spreads and burns out'],
          ['doInsomnia', 'true', 'Phantoms come after 3 nights without sleep'],
          ['doImmediateRespawn', 'false', 'Respawn without the death screen'],
          ['naturalRegeneration', 'true', 'Health comes back when well fed'],
          ['showDeathMessages', 'true', 'Death messages in chat'],
          ['playersSleepingPercentage', '100', 'How many must sleep to skip the night (Java; Bedrock: playerssleepingpercentage)'],
          ['randomTickSpeed', '3 (Bedrock 1)', 'How fast crops grow, leaves decay, fire spreads'],
          ['doMobLoot / doTileDrops / doEntityDrops', 'true', 'Mobs drop loot / blocks drop items / entities drop items'],
          ['fallDamage / fireDamage / drowningDamage / freezeDamage', 'true', 'Those kinds of damage'],
          ['doPatrolSpawning / doTraderSpawning / doWardenSpawning', 'true', 'Pillager patrols / wandering traders / the warden'],
          ['disableRaids', 'false', 'No raids'],
          ['maxEntityCramming', '24', 'Mobs squeezed in one block before they take damage'],
          ['spawnRadius', '10 (Bedrock 5)', 'How far from spawn a new player appears'],
          ['commandBlockOutput / sendCommandFeedback', 'true', 'Command messages in chat'],
          ['tntExplodes', 'true', 'TNT explodes'],
          ['showCoordinates', 'false', 'Coordinates on screen (Bedrock)'],
          ['announceAdvancements', 'true', 'Advancements in chat (Java)'],
        ] } },
      ] },
    ],
  },
  {
    id: 'controls', title: 'Controls & debug keys', icon: '🎮', group: 'basics', wiki: 'Controls',
    blurb: 'F3 keys, perspective, hiding the HUD.',
    sections: [
      { id: 'keys', title: 'Java keys', blocks: [
        { table: { head: ['Key', 'Does'], rows: [['F1', 'Hide the HUD (for screenshots)'], ['F2', 'Screenshot'], ['F3', 'Debug screen: coordinates, facing, biome, light, FPS'], ['F5', 'Change perspective (first / third person)'], ['F3 + B', 'Show hitboxes'], ['F3 + G', 'Show chunk borders'], ['F3 + H', 'Advanced tooltips (durability, item IDs)'], ['F3 + T', 'Reload resource packs'], ['F3 + N', 'Switch between Creative and Spectator'], ['F3 + F4', 'Game mode switcher'], ['F3 + D', 'Clear chat'], ['F3 + P', 'Pause when the window loses focus'], ['F3 + I', 'Copy the targeted block or entity data'], ['Q / Ctrl+Q', 'Drop one / the whole stack'], ['Middle click', 'Pick block'], ['T / /', 'Chat / chat with a / started']] } },
      ] },
      { id: 'bedrock', title: 'Bedrock', blocks: [{ p: 'Coordinates: turn on Show Coordinates in the world\'s settings (or /gamerule showcoordinates true). Hide the HUD in Settings → Video → Hide HUD (F1 on PC). Perspective: Settings → Video → Camera Perspective (F5 on PC).' }] },
    ],
  },
  {
    id: 'enchantments', title: 'Enchantments', icon: '✨', group: 'survival', wiki: 'Enchanting',
    blurb: 'Every enchantment, its highest level, what it goes on and what it can\'t go with.',
    sections: [
      { id: 'list', title: 'All enchantments', blocks: [
        { table: { head: ['Enchantment', 'Max', 'Goes on', 'Notes'], rows: [
          ['Protection', 'IV', 'Armor', 'Only one of the four protections'], ['Fire Protection', 'IV', 'Armor', ''], ['Blast Protection', 'IV', 'Armor', ''], ['Projectile Protection', 'IV', 'Armor', ''],
          ['Feather Falling', 'IV', 'Boots', ''], ['Respiration', 'III', 'Helmet', 'Breathe longer underwater'], ['Aqua Affinity', 'I', 'Helmet', 'Mine underwater at normal speed'], ['Thorns', 'III', 'Armor', 'Hurts attackers; costs durability'],
          ['Depth Strider', 'III', 'Boots', 'Not with Frost Walker'], ['Frost Walker', 'II', 'Boots', 'Treasure; freezes water underfoot'], ['Soul Speed', 'III', 'Boots', 'Treasure; fast on soul sand'], ['Swift Sneak', 'III', 'Leggings', 'Treasure (ancient cities)'],
          ['Sharpness', 'V', 'Sword, axe', 'Only one of Sharpness, Smite, Bane of Arthropods'], ['Smite', 'V', 'Sword, axe, mace', 'More damage to undead'], ['Bane of Arthropods', 'V', 'Sword, axe, mace', 'Spiders, bees, silverfish…'],
          ['Knockback', 'II', 'Sword', ''], ['Fire Aspect', 'II', 'Sword, mace', ''], ['Looting', 'III', 'Sword', 'More mob drops'], ['Sweeping Edge', 'III', 'Sword', 'Java only'],
          ['Efficiency', 'V', 'Tools', 'Mine faster'], ['Silk Touch', 'I', 'Tools', 'Blocks drop themselves; not with Fortune'], ['Fortune', 'III', 'Tools', 'More ore drops'], ['Unbreaking', 'III', 'Anything with durability', ''],
          ['Power', 'V', 'Bow', ''], ['Punch', 'II', 'Bow', ''], ['Flame', 'I', 'Bow', ''], ['Infinity', 'I', 'Bow', 'Not with Mending (Java)'],
          ['Luck of the Sea', 'III', 'Fishing rod', ''], ['Lure', 'III', 'Fishing rod', ''],
          ['Loyalty', 'III', 'Trident', 'Not with Riptide'], ['Impaling', 'V', 'Trident', ''], ['Riptide', 'III', 'Trident', 'Launches you in rain or water'], ['Channeling', 'I', 'Trident', 'Lightning in thunderstorms; not with Riptide'],
          ['Multishot', 'I', 'Crossbow', 'Not with Piercing'], ['Quick Charge', 'III', 'Crossbow', ''], ['Piercing', 'IV', 'Crossbow', ''],
          ['Density', 'V', 'Mace', 'More damage per block fallen'], ['Breach', 'IV', 'Mace', 'Ignores some armor'], ['Wind Burst', 'III', 'Mace', 'Treasure (trial chambers); launches you up after a hit'],
          ['Mending', 'I', 'Anything with durability', 'Treasure; XP repairs the item'], ['Curse of Binding', 'I', 'Armor', 'Can\'t be taken off'], ['Curse of Vanishing', 'I', 'Anything', 'Disappears on death'],
        ] } },
        { note: 'Treasure enchantments never come from an enchanting table: find them in chests, fishing or villager trades (librarians), and apply them with an anvil.' },
      ] },
      { id: 'table', title: 'The enchanting table', blocks: [
        { p: 'Level 30 enchantments need 15 bookshelves, each with one block of air between it and the table (a ring two blocks out, one block high or two). It costs lapis lazuli (1–3) and 1–3 levels.' },
      ] },
    ],
  },
  {
    id: 'effects', title: 'Status effects', icon: '🧪', group: 'survival', wiki: 'Effect',
    blurb: 'Every effect, good or bad, and where it comes from.',
    sections: [
      { id: 'list', title: 'All effects', blocks: [
        { table: { head: ['Effect', 'Kind', 'Does', 'From'], rows: [
          ['Speed', '🟢', 'Faster walking', 'Swiftness potion, beacon'], ['Slowness', '🔴', 'Slower walking', 'Slowness potion, strays\' arrows'], ['Haste', '🟢', 'Faster mining and attacks', 'Beacon'], ['Mining Fatigue', '🔴', 'Slower mining', 'Elder guardians'],
          ['Strength', '🟢', 'More melee damage', 'Strength potion, beacon'], ['Instant Health', '🟢', 'Heals at once (hurts undead)', 'Healing potion'], ['Instant Damage', '🔴', 'Hurts at once (heals undead)', 'Harming potion'], ['Jump Boost', '🟢', 'Jump higher', 'Leaping potion, beacon'],
          ['Nausea', '🔴', 'Wobbly screen', 'Pufferfish, suspicious stew'], ['Regeneration', '🟢', 'Heals over time', 'Regeneration potion, golden apple, beacon'], ['Resistance', '🟢', 'Less damage', 'Turtle Master, enchanted golden apple, beacon'], ['Fire Resistance', '🟢', 'No fire or lava damage', 'Fire Resistance potion'],
          ['Water Breathing', '🟢', 'Breathe underwater', 'Water Breathing potion, turtle shell, conduit'], ['Invisibility', '🟢', 'Unseen (armor still shows)', 'Invisibility potion'], ['Blindness', '🔴', 'Can\'t see far', 'Suspicious stew'], ['Night Vision', '🟢', 'See in the dark', 'Night Vision potion'],
          ['Hunger', '🔴', 'Get hungry faster', 'Rotten flesh, husks'], ['Weakness', '🔴', 'Less melee damage', 'Weakness potion (cures zombie villagers with a golden apple)'], ['Poison', '🔴', 'Hurts over time, never below half a heart', 'Spiders (cave), bees, pufferfish'], ['Wither', '🔴', 'Hurts over time, can kill', 'Wither skeletons, the Wither'],
          ['Health Boost', '🟢', 'More hearts', 'Commands'], ['Absorption', '🟢', 'Extra yellow hearts', 'Golden apples'], ['Saturation', '🟢', 'Refills food', 'Suspicious stew (dandelion, blue orchid), commands'], ['Glowing', '⚪', 'Outline seen through walls', 'Spectral arrows (Java)'],
          ['Levitation', '🔴', 'Floats you up', 'Shulker bullets'], ['Slow Falling', '🟢', 'Fall slowly, no fall damage', 'Slow Falling potion'], ['Conduit Power', '🟢', 'Underwater breathing, vision, mining', 'Conduit'], ['Dolphin\'s Grace', '🟢', 'Swim faster', 'Dolphins'],
          ['Bad Omen', '🔴', 'Turns into a raid or trial omen', 'Ominous bottles'], ['Raid Omen / Trial Omen', '⚪', 'A raid starts / trial spawners turn ominous', 'Bad Omen in a village / a trial chamber'], ['Hero of the Village', '🟢', 'Discounts with villagers', 'Winning a raid'], ['Darkness', '🔴', 'Pulsing darkness', 'Wardens, sculk shriekers'],
          ['Wind Charged', '🔴', 'Bursts of wind on death', 'Wind Charging potion'], ['Weaving', '🔴', 'Leaves cobwebs on death', 'Weaving potion'], ['Oozing', '🔴', 'Slimes come out on death', 'Oozing potion'], ['Infested', '🔴', 'Silverfish when hurt', 'Infestation potion'],
          ['Luck / Bad Luck', '⚪', 'Better / worse loot', 'Commands (Java)'],
        ] } },
      ] },
    ],
  },
  {
    id: 'brewing', title: 'Brewing', icon: '⚗️', group: 'survival', wiki: 'Brewing',
    blurb: 'Every potion: the base, the ingredient, and how to make it stronger, longer or thrown.',
    sections: [
      { id: 'how', title: 'How it works', blocks: [
        { p: 'A brewing stand needs blaze powder as fuel. Water bottles + Nether Wart make Awkward Potions; an ingredient then makes the potion. After that: Redstone makes it last longer, Glowstone makes it stronger (level II, shorter), Gunpowder makes it a splash potion (thrown), and Dragon\'s Breath makes a splash potion lingering (a cloud).' },
        { chart: 'brewing' },
      ] },
      { id: 'potions', title: 'Potions', blocks: [
        { table: { head: ['Potion', 'Ingredient (into Awkward)', '+ Redstone', '+ Glowstone'], rows: [
          ['Swiftness', 'Sugar', '8:00', 'II'], ['Leaping', 'Rabbit\'s Foot', '8:00', 'II'], ['Healing', 'Glistering Melon Slice', '—', 'II'], ['Poison', 'Spider Eye', '1:30', 'II'],
          ['Water Breathing', 'Pufferfish', '8:00', '—'], ['Fire Resistance', 'Magma Cream', '8:00', '—'], ['Night Vision', 'Golden Carrot', '8:00', '—'], ['Strength', 'Blaze Powder', '8:00', 'II'],
          ['Regeneration', 'Ghast Tear', '1:30', 'II'], ['Turtle Master', 'Turtle Shell', '0:40', 'II'], ['Slow Falling', 'Phantom Membrane', '4:00', '—'],
          ['Wind Charging', 'Breeze Rod', '—', '—'], ['Weaving', 'Cobweb', '—', '—'], ['Oozing', 'Slime Block', '—', '—'], ['Infestation', 'Stone', '—', '—'],
        ] } },
        { p: 'Fermented Spider Eye turns a potion bad: Swiftness or Leaping → Slowness; Healing or Poison → Harming; Night Vision → Invisibility; a plain Water Bottle → Weakness.' },
      ] },
    ],
  },
  {
    id: 'food', title: 'Food', icon: '🍖', group: 'survival', wiki: 'Food',
    blurb: 'How much each food fills you up (hunger) and how long it lasts (saturation).',
    sections: [
      { id: 'table', title: 'Food values', blocks: [
        { p: 'Hunger points refill the food bar (20 = full, 2 per drumstick). Saturation is hidden: while you have it, the bar doesn\'t go down. High saturation foods keep you full longest.' },
        { table: { head: ['Food', 'Hunger', 'Saturation', 'Notes'], rows: [
          ['Golden Carrot', '6', '14.4', 'Best saturation'], ['Steak / Cooked Porkchop', '8', '12.8', ''], ['Rabbit Stew', '10', '12', ''], ['Cooked Mutton', '6', '9.6', ''], ['Cooked Salmon', '6', '9.6', ''],
          ['Golden Apple', '4', '9.6', 'Regeneration II, Absorption'], ['Enchanted Golden Apple', '4', '9.6', 'Regeneration, Absorption IV, Resistance, Fire Resistance'], ['Cooked Chicken', '6', '7.2', ''], ['Beetroot / Mushroom Stew', '6', '7.2', ''],
          ['Bread', '5', '6', ''], ['Baked Potato', '5', '6', ''], ['Cooked Cod', '5', '6', ''], ['Cooked Rabbit', '5', '6', ''], ['Pumpkin Pie', '8', '4.8', ''],
          ['Apple', '4', '2.4', ''], ['Chorus Fruit', '4', '2.4', 'Teleports you'], ['Carrot', '3', '3.6', ''], ['Honey Bottle', '6', '1.2', 'Cures poison'], ['Cake (a slice)', '2', '0.4', '7 slices; placed, not held'],
          ['Melon Slice', '2', '1.2', ''], ['Sweet Berries / Glow Berries', '2', '0.4', ''], ['Cookie', '2', '0.4', ''], ['Dried Kelp', '1', '0.6', 'Eaten fast'],
          ['Rotten Flesh', '4', '0.8', '80% chance of Hunger'], ['Spider Eye', '2', '3.2', 'Poison'], ['Pufferfish', '1', '0.2', 'Poison, Nausea, Hunger'],
        ] } },
      ] },
    ],
  },
  {
    id: 'gear', title: 'Tools & armor', icon: '🛡️', group: 'survival', wiki: 'Armor',
    blurb: 'Durability, armor points and what each tier can mine.',
    sections: [
      { id: 'tools', title: 'Tool tiers', blocks: [
        { table: { head: ['Tier', 'Durability', 'Mines up to'], rows: [['Wood', '59', 'Stone, coal'], ['Gold', '32', 'Like wood, but fastest'], ['Stone', '131', 'Iron, copper, lapis'], ['Iron', '250', 'Diamond, gold, redstone, emerald'], ['Diamond', '1561', 'Obsidian, ancient debris'], ['Netherite', '2031', 'Everything a pickaxe can']] } },
        { p: 'Netherite: a diamond item + a netherite ingot + a Netherite Upgrade template (found in bastions), at a smithing table.' },
      ] },
      { id: 'armor', title: 'Armor', blocks: [
        { chart: 'armor' },
        { table: { head: ['Set', 'Helmet', 'Chest', 'Legs', 'Boots', 'Total', 'Toughness'], rows: [['Leather', '1', '3', '2', '1', '7', '0'], ['Gold', '2', '5', '3', '1', '11', '0'], ['Chainmail', '2', '5', '4', '1', '12', '0'], ['Iron', '2', '6', '5', '2', '15', '0'], ['Diamond', '3', '8', '6', '3', '20', '2 each'], ['Netherite', '3', '8', '6', '3', '20', '3 each, +knockback resistance'], ['Turtle shell', '2', '', '', '', '', 'Water Breathing for 10 s']] } },
      ] },
    ],
  },
  {
    id: 'xp', title: 'Experience', icon: '🟢', group: 'survival', wiki: 'Experience',
    blurb: 'How much XP each level takes.',
    sections: [
      { id: 'levels', title: 'XP per level', blocks: [
        { p: 'Each level takes more than the last: levels 0–15 need 2×level+7 points each; 16–30 need 5×level−38; 31 and up need 9×level−158. Level 30 takes 1,395 points in all; level 50, 5,345.' },
        { table: { head: ['Level', 'Total XP'], rows: [['5', '55'], ['10', '160'], ['15', '315'], ['20', '550'], ['25', '910'], ['30', '1,395'], ['40', '2,920'], ['50', '5,345']] } },
        { p: 'You drop 7 × your level in XP on death (100 at most). Good XP: mob farms, smelting, breeding, trading, mining coal, lapis, redstone, diamonds, quartz and emeralds.' },
      ] },
    ],
  },
  {
    id: 'ores', title: 'Ores & where to dig', icon: '⛏️', group: 'world', wiki: 'Ore',
    blurb: 'The best height (Y level) for each ore, since 1.18.',
    sections: [
      { id: 'chart', title: 'Best Y levels', blocks: [
        { chart: 'ores' },
        { table: { head: ['Ore', 'Found at (Y)', 'Most at (Y)', 'Notes'], rows: [
          ['Coal', '0 to 320', '96 (and 136)', 'Less under 0'], ['Copper', '−16 to 112', '48', 'Far more in dripstone caves'], ['Iron', '−64 to 320', '16 (and 232)', 'Mountains have lots up high'], ['Lapis lazuli', '−64 to 64', '0', ''],
          ['Gold', '−64 to 32', '−16', 'Badlands: also 32 to 256'], ['Redstone', '−64 to 15', '−59', 'More the deeper'], ['Diamond', '−64 to 16', '−59', 'More the deeper; less exposed to air'], ['Emerald', '−16 to 320', '232', 'Only in mountains'],
          ['Nether Quartz', 'Nether 10 to 117', 'Even', ''], ['Nether Gold', 'Nether 10 to 117', 'Even', ''], ['Ancient Debris', 'Nether 8 to 119', '15', 'Blast-proof: dig with TNT or beds at Y 15'],
        ] } },
      ] },
    ],
  },
  {
    id: 'dimensions', title: 'Dimensions & coordinates', icon: '🌐', group: 'world', wiki: 'Coordinates',
    blurb: 'The Overworld, the Nether (1 block = 8) and the End.',
    sections: [
      { id: 'heights', title: 'Heights', blocks: [
        { table: { head: ['Dimension', 'From', 'To', 'Notes'], rows: [['Overworld', 'Y −64', 'Y 320', 'Sea level 63; deepslate below 0'], ['Nether', 'Y 0', 'Y 128 (bedrock roof at 127)', 'Lava sea at 31'], ['The End', 'Y 0', 'Y 256', 'The main island; outer islands 1,000+ away']] } },
      ] },
      { id: 'nether', title: 'Nether travel', blocks: [
        { p: 'One block in the Nether is 8 in the Overworld (X and Z; Y is the same). To link portals, build the Nether portal at your Overworld X ÷ 8, Z ÷ 8. A portal frame is obsidian, at least 4 wide and 5 tall (corners not needed), lit with flint and steel. WorldAtlas has a converter and portal planner.' },
      ] },
      { id: 'end', title: 'Getting to the End', blocks: [{ p: 'Eyes of Ender (ender pearl + blaze powder) fly toward the nearest stronghold. Fill its End portal frame (12 eyes) and jump in. Beat the Ender Dragon (200 health) to get the exit portal and end gateways to the outer islands and End cities (elytra).' }] },
    ],
  },
  {
    id: 'time', title: 'Day, night & ticks', icon: '🌙', group: 'world', wiki: 'Daylight_cycle',
    blurb: 'How long a day is, the times for /time set, and when mobs spawn.',
    sections: [
      { id: 'cycle', title: 'The day', blocks: [
        { p: 'A day is 24,000 ticks: 20 minutes (20 ticks a second). Day is 10 minutes, sunset and sunrise 1.5 minutes each, night 7 minutes.' },
        { table: { head: ['Time', 'Ticks', '/time set'], rows: [['Day (morning)', '1000', 'day'], ['Noon', '6000', 'noon'], ['Sunset', '12000', ''], ['Night', '13000', 'night'], ['Midnight', '18000', 'midnight'], ['Sunrise', '23000', '']] } },
        { p: 'You can sleep from about tick 12,542 (or in a thunderstorm). Monsters spawn in Java where the block light is 0 (sky light up to 7 at night); in Bedrock where light is 7 or less.' },
      ] },
      { id: 'moon', title: 'Moon phases', blocks: [{ p: 'Eight phases, one a night, starting at full moon. More slimes spawn in swamps under a fuller moon, and on a full moon more spiders have effects and cats spawn more often as black cats in witch huts.' }] },
    ],
  },
  {
    id: 'structures', title: 'Structures', icon: '🏛️', group: 'world', wiki: 'Structure',
    blurb: 'Where to find villages, temples, fortresses, ancient cities, trial chambers…',
    sections: [
      { id: 'list', title: 'Structures and what\'s in them', blocks: [
        { table: { head: ['Structure', 'Where', 'Worth it for'], rows: [
          ['Village', 'Plains, desert, savanna, taiga, snowy plains', 'Trades, beds, food, iron golems'], ['Pillager Outpost', 'Near villages', 'Allays, crossbows, Bad Omen'], ['Desert Pyramid', 'Desert', 'Chests under the blue tile (TNT trap!); archaeology'],
          ['Jungle Temple', 'Jungle', 'Chests behind a lever puzzle and tripwires'], ['Igloo', 'Snowy biomes', 'A basement with a zombie villager and a golden apple'], ['Witch Hut', 'Swamp', 'Witches, a black cat'],
          ['Ocean Monument', 'Deep ocean', '8 gold blocks, sponges, prismarine (guardians)'], ['Shipwreck / Ocean Ruins', 'Oceans, beaches', 'Treasure maps, archaeology'], ['Buried Treasure', 'Beaches (from a map)', 'Heart of the Sea (for a conduit)'],
          ['Woodland Mansion', 'Dark forest (far away)', 'Totems of undying (evokers)'], ['Stronghold', 'Underground (find with eyes of Ender)', 'The End portal, libraries'], ['Mineshaft', 'Underground, badlands', 'Rails, minecart chests, cave spiders'],
          ['Dungeon', 'Underground', 'A spawner and chests (saddles, music discs)'], ['Ruined Portal', 'Anywhere', 'Obsidian, gold, a quick Nether portal'], ['Trail Ruins', 'Taiga, jungle, birch forests', 'Archaeology: pottery sherds, trims'],
          ['Ancient City', 'Deep dark, around Y −51', 'Swift Sneak, enchanted gear (the warden!)'], ['Trial Chambers', 'Underground, Y −40 to −20', 'Trial keys, vaults, heavy core (mace), wind charges'],
          ['Nether Fortress', 'Nether', 'Blaze rods, nether wart, wither skeleton skulls'], ['Bastion Remnant', 'Nether', 'Gold, netherite upgrade template, ancient debris'], ['End City', 'Outer End islands', 'Elytra (on the End ship), shulker shells'],
        ] } },
      ] },
    ],
  },
  {
    id: 'mobs', title: 'Mobs', icon: '🐺', group: 'mobs', wiki: 'Mob',
    blurb: 'Health and what each mob does and drops.',
    sections: [
      { id: 'hostile', title: 'Hostile mobs', blocks: [
        { table: { head: ['Mob', 'Health', 'Notes and drops'], rows: [
          ['Zombie', '20', 'Burns in daylight; rotten flesh, sometimes iron'], ['Husk / Drowned', '20', 'Desert (no burning, Hunger) / water (tridents, copper)'], ['Skeleton', '20', 'Bows; bones, arrows'], ['Stray / Bogged', '20 / 16', 'Slowness / poison arrows'],
          ['Creeper', '20', 'Explodes; gunpowder (a music disc if a skeleton kills it)'], ['Spider', '16', 'Climbs walls; string, spider eyes'], ['Cave Spider', '12', 'Poison; mineshafts'], ['Enderman', '40', 'Don\'t look at its eyes; ender pearls'],
          ['Witch', '26', 'Throws potions; redstone, glowstone, sugar…'], ['Slime / Magma Cube', '1, 4 or 16', 'Splits; slimeballs / magma cream'], ['Phantom', '20', 'After 3 sleepless nights; phantom membrane'], ['Silverfish / Endermite', '8', 'Hide in blocks / from ender pearls'],
          ['Pillager', '24', 'Crossbows'], ['Vindicator', '24', 'Axes'], ['Evoker', '24', 'Fangs, vexes; totem of undying'], ['Ravager', '100', 'Raids; saddle'],
          ['Guardian', '30', 'Laser; prismarine, fish'], ['Elder Guardian', '80', 'Mining Fatigue; wet sponge'], ['Breeze', '30', 'Trial chambers; breeze rods'], ['Creaking', '— (break its heart)', 'Pale garden; only moves unseen'],
          ['Blaze', '20', 'Nether fortress; blaze rods'], ['Ghast', '10', 'Fireballs (hit them back); ghast tears'], ['Wither Skeleton', '20', 'Wither; coal, skulls'], ['Piglin Brute', '50', 'Bastions'],
          ['Hoglin / Zoglin', '40', 'Pork, leather'], ['Shulker', '30', 'End cities; Levitation; shulker shells'], ['Vex', '14', 'Summoned by evokers'],
        ] } },
      ] },
      { id: 'bosses', title: 'Bosses', blocks: [
        { table: { head: ['Boss', 'Health', 'Notes'], rows: [['Ender Dragon', '200', 'The End; destroy the end crystals on the pillars first'], ['Wither', '300 (Bedrock 600)', 'Summoned: soul sand T + 3 wither skeleton skulls; drops a Nether star (beacon)'], ['Warden', '500', 'Ancient cities; blind, finds you by sound and smell. Avoid it']] } },
      ] },
      { id: 'neutral', title: 'Neutral mobs', blocks: [
        { table: { head: ['Mob', 'Health', 'Notes'], rows: [['Wolf', '8 (tamed 40)', 'Tame with bones'], ['Bee', '10', 'Honey and pollination'], ['Iron Golem', '100', 'Protects villages; iron, poppies'], ['Polar Bear', '30', 'Angry near cubs'], ['Panda', '20', 'Bamboo jungles'], ['Llama', '15–30', 'Spits; caravans'], ['Goat', '10', 'Rams; goat horns'], ['Piglin', '16', 'Trade gold (bartering); wear gold armor'], ['Zombified Piglin', '20', 'Attack one and all attack'], ['Dolphin', '10', 'Dolphin\'s Grace; leads to treasure'], ['Enderman', '40', 'Neutral until looked at']] } },
      ] },
      { id: 'passive', title: 'Passive mobs', blocks: [
        { table: { head: ['Mob', 'Health', 'Notes'], rows: [['Cow / Mooshroom', '10', 'Beef, leather, milk (stew from mooshrooms)'], ['Pig', '10', 'Porkchops; ride with a saddle and carrot on a stick'], ['Sheep', '8', 'Wool, mutton'], ['Chicken', '4', 'Eggs, feathers'], ['Rabbit', '3', 'Rabbit\'s foot'], ['Horse / Donkey / Mule', '15–30', 'Saddle to ride; chests on donkeys and mules'], ['Camel', '32', 'Two riders; dash'], ['Cat', '10', 'Scares creepers and phantoms'], ['Fox', '10', 'Sweet berries; holds items'], ['Axolotl', '14', 'Fights in water'], ['Frog', '10', 'Froglights from magma cubes'], ['Turtle', '30', 'Scutes, turtle shell'], ['Armadillo', '12', 'Scutes for wolf armor'], ['Allay', '20', 'Collects items you give it'], ['Sniffer', '14', 'Finds ancient seeds'], ['Villager', '20', 'Trades (see Villagers)'], ['Strider', '20', 'Rides on lava']] } },
      ] },
    ],
  },
  {
    id: 'villagers', title: 'Villagers & trading', icon: '🧑‍🌾', group: 'mobs', wiki: 'Villager',
    blurb: 'Each job\'s workstation, levels, and how to get the best prices.',
    sections: [
      { id: 'jobs', title: 'Jobs and workstations', blocks: [
        { table: { head: ['Job', 'Workstation', 'Good for'], rows: [['Armorer', 'Blast Furnace', 'Diamond armor'], ['Butcher', 'Smoker', 'Emeralds for meat'], ['Cartographer', 'Cartography Table', 'Explorer maps, banners'], ['Cleric', 'Brewing Stand', 'Ender pearls, redstone, glowstone'], ['Farmer', 'Composter', 'Emeralds for crops; golden carrots'], ['Fisherman', 'Barrel', 'Emeralds for fish, string'], ['Fletcher', 'Fletching Table', 'Emeralds for sticks; arrows'], ['Leatherworker', 'Cauldron', 'Saddles, leather armor'], ['Librarian', 'Lectern', 'Enchanted books (Mending!), bookshelves'], ['Mason', 'Stonecutter', 'Building blocks, terracotta'], ['Shepherd', 'Loom', 'Wool, beds, banners'], ['Toolsmith', 'Smithing Table', 'Diamond tools'], ['Weaponsmith', 'Grindstone', 'Diamond swords and axes']] } },
        { p: 'A villager without a job takes a free workstation nearby. Until you trade with it, breaking and replacing the workstation rerolls its trades (useful for a librarian with Mending). Nitwits (green coats) never get a job.' },
      ] },
      { id: 'prices', title: 'Better prices', blocks: [{ list: ['Cure a zombie villager (Weakness potion + golden apple) for a big, lasting discount.', 'Win a raid: Hero of the Village gives discounts.', 'Trade often: prices rise if one trade is used a lot, and fall again over time.', 'Levels: Novice, Apprentice, Journeyman, Expert, Master, each opening new trades.'] }] },
    ],
  },
  {
    id: 'redstone', title: 'Redstone basics', icon: '🔴', group: 'tech', wiki: 'Redstone_circuits',
    blurb: 'Signal strength, repeaters, comparators, pistons, hoppers.',
    sections: [
      { id: 'signal', title: 'Signals', blocks: [
        { p: 'A power source (lever, button, redstone torch, redstone block, daylight detector, pressure plate, observer, target block…) sends a signal of strength 15, which drops by 1 for each block of redstone dust: it reaches 15 blocks. A repeater brings it back to 15.' },
        { table: { head: ['Part', 'Does'], rows: [['Repeater', 'Boosts to 15, one way only; delay of 1–4 redstone ticks (0.1–0.4 s); can be locked'], ['Comparator', 'Compares or subtracts signals; reads how full a container is'], ['Observer', 'Pulses when the block in front changes'], ['Piston / Sticky piston', 'Push up to 12 blocks; sticky pulls one back'], ['Hopper', 'Moves 2.5 items a second; a signal stops it'], ['Dropper / Dispenser', 'Drops / uses an item when powered'], ['Redstone torch', 'Turns off when its block is powered (NOT gate)'], ['Note block', 'Plays a note; the block under it sets the instrument'], ['Target block', 'Signal strength by how close to the middle you hit']] } },
        { p: 'Pistons can\'t move obsidian, bedrock, end portal frames, reinforced deepslate, or anything with a block entity in Java (chests, furnaces…). Slime and honey blocks move what\'s stuck to them.' },
      ] },
    ],
  },
  {
    id: 'farming', title: 'Farming', icon: '🌾', group: 'tech', wiki: 'Tutorials/Crop_farming',
    blurb: 'Growing crops, light, water and bone meal.',
    sections: [
      { id: 'crops', title: 'Crops', blocks: [
        { p: 'Crops grow on farmland (till dirt with a hoe) within 4 blocks of water, with light level 9 or more. Bone meal speeds them up. Plant in rows with alternating crops to grow faster in Java.' },
        { table: { head: ['Crop', 'Plant', 'Notes'], rows: [['Wheat', 'Seeds', 'Bread, breeding cows and sheep'], ['Carrots / Potatoes', 'Themselves', 'Pigs, rabbits; golden carrots'], ['Beetroot', 'Seeds', 'Soup, red dye'], ['Pumpkins / Melons', 'Seeds', 'Need a free block beside the stem'], ['Sugar Cane', 'Itself', 'Beside water on sand or dirt; paper, sugar'], ['Bamboo', 'Itself', 'Grows fast; scaffolding, fuel'], ['Cactus', 'Itself', 'Sand; green dye'], ['Nether Wart', 'Itself', 'Soul sand, any light; brewing'], ['Cocoa Beans', 'Themselves', 'On jungle logs'], ['Sweet Berries', 'Themselves', 'Bushes hurt']] } },
        { p: 'More on farms, with 3D designs: the Farms app in Minecraft.' },
      ] },
    ],
  },
];

/** Every page's text, for the search: [{ page, section, title, text }]. */
export function searchIndex(pages = PAGES) {
  const out = [];
  const textOf = (b) => [b.p, b.note, ...(b.list ?? []), ...(b.table ? [...b.table.head, ...b.table.rows.flat()] : []), ...(b.swatches ?? []).map((s) => s[0])].filter(Boolean).join(' ');
  for (const pg of pages) {
    out.push({ page: pg.id, section: '', title: pg.title, text: `${pg.title} ${pg.blurb}` });
    for (const s of pg.sections) out.push({ page: pg.id, section: s.id, title: `${pg.title} › ${s.title}`, text: `${s.title} ${s.blocks.map(textOf).join(' ')}`, rows: s.blocks.flatMap((b) => b.table?.rows ?? []) });
  }
  return out;
}

/**
 * The best matches for a search: every word of it must be found (in any order, any case), titles weighing more;
 * [{ page, section, title, snippet }], best first.
 */
export function search(q, index = searchIndex()) {
  const words = String(q ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  // (A word of one or two letters, as "y", counts only as a whole word; longer ones anywhere.)
  const esc = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const has = (text, w) => (w.length > 2 ? text.includes(w) : new RegExp(`(^|[^\\p{L}\\p{N}])${esc(w)}($|[^\\p{L}\\p{N}])`, 'u').test(text));
  const res = [];
  for (const e of index) {
    const hay = e.text.toLowerCase(); const title = e.title.toLowerCase();
    if (!words.every((w) => has(hay, w) || has(title, w))) continue;
    let score = 0; for (const w of words) { if (has(title, w)) score += 5; score += Math.min(3, hay.split(w).length - 1); }
    // (The row of a table that has the words, to show.)
    const row = (e.rows ?? []).find((r) => words.every((w) => has(r.join(' ').toLowerCase(), w)));
    const at = hay.indexOf(words[0]);
    const snippet = row ? row.filter(Boolean).join(' · ') : e.text.slice(Math.max(0, at - 40), at + 110).trim();
    res.push({ page: e.page, section: e.section, title: e.title, snippet, score: score + (row ? 4 : 0) });
  }
  return res.sort((a, b) => b.score - a.score).slice(0, 30);
}
