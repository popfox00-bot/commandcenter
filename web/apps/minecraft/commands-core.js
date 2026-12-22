// ⌨️ Minecraft → Commands: the rules for writing commands, in Java (three forms: 1.21.11 and newer, 1.21.5–1.21.10,
// 1.20.5–1.21.4) and Bedrock. /give (a name, its color and style, lore, enchantments, unbreakable; Bedrock: keep on
// death, lock), /summon (a name, no AI, invulnerable, baby…), /effect, /tp (to a dimension) and /gamerule (its name in
// each version: Java 1.21.11 renamed them all). commands.js is the screen.

/** The editions and versions commands are written for. */
export const VERSIONS = [
  { id: 'java', name: 'Java 1.21.11+ (26.x)', edition: 'java', form: 'snbt', rules: 'new' },
  { id: 'java-1.21.5', name: 'Java 1.21.5 – 1.21.10', edition: 'java', form: 'snbt', rules: 'old' },
  { id: 'java-1.20.5', name: 'Java 1.20.5 – 1.21.4', edition: 'java', form: 'json', rules: 'old' },
  { id: 'bedrock', name: 'Bedrock', edition: 'bedrock', form: 'none', rules: 'bedrock' },
];
export const versionOf = (id) => VERSIONS.find((v) => v.id === id) ?? VERSIONS[0];

/** The 16 text colors (Java's names). */
export const TEXT_COLORS = ['black', 'dark_blue', 'dark_green', 'dark_aqua', 'dark_red', 'dark_purple', 'gold', 'gray', 'dark_gray', 'blue', 'green', 'aqua', 'red', 'light_purple', 'yellow', 'white'];
export const COLOR_HEX = { black: '#000000', dark_blue: '#0000AA', dark_green: '#00AA00', dark_aqua: '#00AAAA', dark_red: '#AA0000', dark_purple: '#AA00AA', gold: '#FFAA00', gray: '#AAAAAA', dark_gray: '#555555', blue: '#5555FF', green: '#55FF55', aqua: '#55FFFF', red: '#FF5555', light_purple: '#FF55FF', yellow: '#FFFF55', white: '#FFFFFF' };

/** SNBT (Java 1.21.5+): keys bare, strings in double quotes, `1b` for flags. */
export function snbt(v) {
  if (Array.isArray(v)) return `[${v.map(snbt).join(',')}]`;
  if (v && typeof v === 'object' && v.$raw != null) return v.$raw;
  if (v && typeof v === 'object') return `{${Object.entries(v).map(([k, x]) => `${/^[A-Za-z0-9_.+-]+$/.test(k) ? k : JSON.stringify(k)}:${snbt(x)}`).join(',')}}`;
  if (typeof v === 'string') return JSON.stringify(v);
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  return String(v);
}
const raw = (s) => ({ $raw: s });

/** A piece of text as Minecraft takes it: { text, color, bold, italic } (italic off unless asked: names are italic). */
function textOf({ text, color = '', bold = false, italic = false, underlined = false }) {
  const o = { text: String(text) };
  if (color) o.color = color;
  if (bold) o.bold = true;
  o.italic = !!italic;
  if (underlined) o.underlined = true;
  return o;
}
/** That text in a command: SNBT in 1.21.5+, a JSON string in quotes before. */
const textIn = (t, form) => (form === 'json' ? raw(`'${JSON.stringify(t).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`) : t);

const idOf = (s, fallback = '') => String(s || fallback).trim().toLowerCase().replace(/^minecraft:/, '').replace(/\s+/g, '_');
const tgt = (t) => String(t || '@p').trim() || '@p';

/**
 * /give. `o`: { version, target, item, count, name, color, bold, italic, lore: [lines], enchantments: { id: level },
 * unbreakable, keepOnDeath, lock ('' | 'inventory' | 'slot') }. → { lines: [command, …], notes: [what to know] }.
 */
export function give(o) {
  const v = versionOf(o.version); const item = idOf(o.item, 'diamond_sword'); const count = Math.max(1, Math.min(6400, Math.round(Number(o.count) || 1)));
  const ench = Object.entries(o.enchantments ?? {}).filter(([, l]) => Number(l) > 0).map(([id, l]) => [idOf(id), Math.min(255, Math.round(Number(l)))]);
  const lore = (o.lore ?? []).map((s) => String(s).trim()).filter(Boolean);
  const notes = [];
  if (v.edition === 'bedrock') {
    const comps = {};
    if (o.keepOnDeath) comps['minecraft:keep_on_death'] = {};
    if (o.lock) comps['minecraft:item_lock'] = { mode: o.lock === 'slot' ? 'lock_in_slot' : 'lock_in_inventory' };
    const lines = [`/give ${tgt(o.target)} ${item} ${count}${Object.keys(comps).length ? ` 0 ${JSON.stringify(comps)}` : ''}`];
    if (ench.length) {
      lines.push(...ench.map(([id, l]) => `/enchant ${tgt(o.target)} ${id} ${l}`));
      notes.push('Bedrock\'s /give can\'t enchant: hold the item, then run each /enchant (up to each enchantment\'s normal highest level).');
    }
    if (o.name || lore.length) notes.push('Bedrock commands can\'t name an item or give it lore: rename it in an anvil (the Wiki\'s name maker writes colored names for it).');
    if (o.unbreakable) notes.push('Bedrock has no unbreakable items by command: Unbreaking III and Mending come closest.');
    return { lines, notes };
  }
  const parts = [];
  if (o.name) parts.push(`custom_name=${snbt(textIn(textOf({ text: o.name, color: o.color, bold: o.bold, italic: o.italic }), v.form))}`);
  if (lore.length) parts.push(`lore=${snbt(lore.map((l) => textIn(textOf({ text: l, color: 'gray' }), v.form)))}`);
  if (ench.length) {
    const levels = Object.fromEntries(ench);
    parts.push(`enchantments=${v.form === 'json' ? snbt({ levels }) : snbt(levels)}`);
  }
  if (o.unbreakable) parts.push('unbreakable={}');
  if (ench.some(([, l]) => l > 10)) notes.push('Levels above 10 show as a number (enchantment.level.11…) in the tooltip; they still work.');
  return { lines: [`/give ${tgt(o.target)} ${item}${parts.length ? `[${parts.join(',')}]` : ''}${count > 1 ? ` ${count}` : ''}`], notes };
}

/** Mobs that are babies by IsBaby (the rest: by Age). */
const IS_BABY = new Set(['zombie', 'husk', 'drowned', 'zombie_villager', 'zombified_piglin', 'piglin', 'zoglin']);

/**
 * /summon. `o`: { version, mob, name, color, showName, noAI, invulnerable, persistent, silent, glowing, baby,
 * at: '~ ~ ~' or 'x y z', times }. → { lines, notes }.
 */
export function summon(o) {
  const v = versionOf(o.version); const mob = idOf(o.mob, 'zombie'); const at = String(o.at || '~ ~ ~').trim() || '~ ~ ~';
  const times = Math.max(1, Math.min(50, Math.round(Number(o.times) || 1)));
  const notes = [];
  let line;
  if (v.edition === 'bedrock') {
    const name = o.name ? ` ${JSON.stringify(String(o.name))}` : '';
    line = o.baby ? `/summon ${mob} ${at} 0 0 minecraft:entity_born${name}` : `/summon ${mob}${name} ${at}`;
    const off = [o.noAI && 'no AI', o.invulnerable && 'invulnerable', o.silent && 'silent', o.glowing && 'glowing', o.persistent && 'never despawns', o.showName && 'name always shown'].filter(Boolean);
    if (off.length) notes.push(`Bedrock's /summon can't set ${off.join(', ')}: a named mob never despawns, and a behavior pack can do the rest.`);
    if (o.baby) notes.push('Babies by entity_born: only mobs that have babies (cows, pigs, villagers, zombies…).');
  } else {
    const nbt = {};
    if (o.name) nbt.CustomName = textIn(textOf({ text: o.name, color: o.color }), v.form);
    if (o.name && o.showName) nbt.CustomNameVisible = raw('1b');
    if (o.noAI) nbt.NoAI = raw('1b');
    if (o.invulnerable) nbt.Invulnerable = raw('1b');
    if (o.persistent) nbt.PersistenceRequired = raw('1b');
    if (o.silent) nbt.Silent = raw('1b');
    if (o.glowing) nbt.Glowing = raw('1b');
    if (o.baby) { if (IS_BABY.has(mob)) nbt.IsBaby = raw('1b'); else nbt.Age = -24000; }
    line = `/summon ${mob} ${at}${Object.keys(nbt).length ? ` ${snbt(nbt)}` : ''}`;
    if (o.baby && !IS_BABY.has(mob)) notes.push('Age:-24000 makes animals babies (they grow up in 20 minutes); mobs without babies ignore it.');
  }
  if (times > 1) notes.push(`Run it ${times} times (or put it in a command block with a button) for ${times} of them.`);
  return { lines: Array.from({ length: times }, () => line), notes };
}

/** /effect give. `o`: { version, target, effect, level, seconds, infinite, hideParticles, clear }. */
export function effect(o) {
  const v = versionOf(o.version); const t = tgt(o.target); const id = idOf(o.effect, 'speed');
  if (o.clear) return { lines: [v.edition === 'bedrock' ? `/effect ${t} clear` : `/effect clear ${t}${id && o.clear === 'one' ? ` ${id}` : ''}`], notes: [] };
  const amp = Math.max(0, Math.min(255, Math.round(Number(o.level) || 1) - 1));
  const time = o.infinite ? 'infinite' : String(Math.max(1, Math.min(1000000, Math.round(Number(o.seconds) || 30))));
  const hide = o.hideParticles ? ' true' : '';
  const notes = [];
  if (v.edition === 'bedrock' && ['luck', 'unluck', 'glowing', 'dolphins_grace'].includes(id)) notes.push('That effect is Java only.');
  if (amp >= 4 && id === 'jump_boost') notes.push('Very high Jump Boost can mean big falls: Slow Falling helps.');
  return { lines: [v.edition === 'bedrock' ? `/effect ${t} ${id} ${time} ${amp}${hide}` : `/effect give ${t} ${id} ${time} ${amp}${hide}`], notes };
}

/** /tp. `o`: { version, target, x, y, z, dimension ('' | 'overworld' | 'the_nether' | 'the_end'), to (a player) }. */
export function teleport(o) {
  const v = versionOf(o.version); const t = tgt(o.target);
  if (o.to) return { lines: [`/tp ${t} ${String(o.to).trim()}`], notes: [] };
  const pos = [o.x, o.y, o.z].map((n) => (n === '' || n == null ? '~' : String(n).trim())).join(' ');
  if (!o.dimension) return { lines: [`/tp ${t} ${pos}`], notes: [] };
  const dim = v.edition === 'bedrock' ? { overworld: 'overworld', the_nether: 'nether', the_end: 'the_end' }[o.dimension] : `minecraft:${o.dimension}`;
  return { lines: [`/execute in ${dim} run tp ${t} ${pos}`], notes: o.dimension === 'the_nether' ? ['In the Nether, keep Y between 1 and 127: the roof is bedrock.'] : [] };
}

/**
 * The game rules people change most: [what it does, Java 1.21.11+ name, Java before, Bedrock, type, default, note].
 * (Java 1.21.11 renamed every rule into snake_case, and some changed: from the game's own command tree.)
 */
export const GAMERULES = [
  ['Keep your items when you die', 'keep_inventory', 'keepInventory', 'keepinventory', 'bool', false],
  ['Day and night go by', 'advance_time', 'doDaylightCycle', 'dodaylightcycle', 'bool', true, 'Off: the time stays where it is (set it with /time set day).'],
  ['Weather changes', 'advance_weather', 'doWeatherCycle', 'doweathercycle', 'bool', true],
  ['Mobs spawn', 'spawn_mobs', 'doMobSpawning', 'domobspawning', 'bool', true],
  ['Monsters spawn', 'spawn_monsters', '', '', 'bool', true, 'Java 1.21.11+ only.'],
  ['Phantoms come when you don\'t sleep', 'spawn_phantoms', 'doInsomnia', 'doinsomnia', 'bool', true],
  ['Mobs break and move blocks (creepers, endermen…)', 'mob_griefing', 'mobGriefing', 'mobgriefing', 'bool', true],
  ['TNT explodes', 'tnt_explodes', '', 'tntexplodes', 'bool', true, 'Java 1.21.11+ and Bedrock.'],
  ['Health comes back by itself', 'natural_health_regeneration', 'naturalRegeneration', 'naturalregeneration', 'bool', true],
  ['Come back to life at once (no death screen)', 'immediate_respawn', 'doImmediateRespawn', 'doimmediaterespawn', 'bool', false],
  ['Players can hurt each other', 'pvp', '', 'pvp', 'bool', true, 'Java 1.21.11+ and Bedrock.'],
  ['Fall damage', 'fall_damage', 'fallDamage', 'falldamage', 'bool', true],
  ['Fire damage', 'fire_damage', 'fireDamage', 'firedamage', 'bool', true],
  ['Drowning', 'drowning_damage', 'drowningDamage', 'drowningdamage', 'bool', true],
  ['Freezing (powder snow)', 'freeze_damage', 'freezeDamage', 'freezedamage', 'bool', true],
  ['Blocks drop items when broken', 'block_drops', 'doTileDrops', 'dotiledrops', 'bool', true],
  ['Mobs drop items', 'mob_drops', 'doMobLoot', 'domobloot', 'bool', true],
  ['Death messages in chat', 'show_death_messages', 'showDeathMessages', 'showdeathmessages', 'bool', true],
  ['Advancement messages in chat', 'show_advancement_messages', 'announceAdvancements', '', 'bool', true, 'Java only.'],
  ['Command blocks say what they did', 'command_block_output', 'commandBlockOutput', 'commandblockoutput', 'bool', true],
  ['Commands say what they did', 'send_command_feedback', 'sendCommandFeedback', 'sendcommandfeedback', 'bool', true],
  ['Show coordinates on screen', '', '', 'showcoordinates', 'bool', false, 'Bedrock only (Java: F3).'],
  ['Players who must sleep to skip the night (%)', 'players_sleeping_percentage', 'playersSleepingPercentage', 'playerssleepingpercentage', 'int', 100, '0: one player sleeping is enough; above 100: nobody can skip the night.'],
  ['Random tick speed (crops, leaves, fire)', 'random_tick_speed', 'randomTickSpeed', 'randomtickspeed', 'int', 3, 'Higher: crops grow faster. Very high values can slow the game.', 1],
  ['How far from spawn players respawn', 'respawn_radius', 'spawnRadius', 'spawnradius', 'int', 10, '', 5],
  ['Wandering traders come', 'spawn_wandering_traders', 'doTraderSpawning', '', 'bool', true, 'Java only.'],
  ['Pillager patrols come', 'spawn_patrols', 'doPatrolSpawning', '', 'bool', true, 'Java only.'],
  ['Vines spread', 'spread_vines', 'doVinesSpread', '', 'bool', true, 'Java only.'],
];

/** /gamerule for a rule (its row in GAMERULES) and value. → { lines, notes } (no line: not in that version). */
export function gamerule(row, value, version) {
  const v = versionOf(version); const [, nw, old, bed, type, , note] = row;
  const name = v.rules === 'new' ? nw : v.rules === 'old' ? old : bed;
  if (!name) return { lines: [], notes: [note || `Not in ${v.name}.`] };
  const val = type === 'bool' ? (value ? 'true' : 'false') : String(Math.max(0, Math.round(Number(value) || 0)));
  const notes = [];
  if (v.rules === 'new' && old) notes.push(`Before Java 1.21.11 it was ${old}.`);
  if (v.rules === 'old' && nw) notes.push(`From Java 1.21.11 on it's ${nw}.`);
  return { lines: [`/gamerule ${name} ${val}`], notes };
}

/**
 * The enchantment categories (minecraft-data's) an item takes, from its id. `null`: not an item that's enchanted.
 */
export function enchantCategoriesOf(item) {
  const id = idOf(item);
  const base = ['durability', 'vanishing'];
  if (/_sword$/.test(id)) return [...base, 'sharp_weapon', 'weapon', 'melee_weapon', 'fire_aspect', 'sweeping'];
  if (/_spear$/.test(id)) return [...base, 'sharp_weapon', 'weapon', 'melee_weapon', 'fire_aspect', 'lunge'];
  if (/_axe$/.test(id)) return [...base, 'sharp_weapon', 'weapon', 'mining', 'mining_loot'];
  if (/_(pickaxe|shovel|hoe)$/.test(id)) return [...base, 'mining', 'mining_loot'];
  if (id === 'mace') return [...base, 'mace', 'weapon', 'fire_aspect'];
  if (/_helmet$|^turtle_helmet$/.test(id)) return [...base, 'armor', 'head_armor', 'equippable'];
  if (/_chestplate$/.test(id)) return [...base, 'armor', 'equippable'];
  if (/_leggings$/.test(id)) return [...base, 'armor', 'leg_armor', 'equippable'];
  if (/_boots$/.test(id)) return [...base, 'armor', 'foot_armor', 'equippable'];
  if (id === 'bow') return [...base, 'bow'];
  if (id === 'crossbow') return [...base, 'crossbow'];
  if (id === 'trident') return [...base, 'trident'];
  if (id === 'fishing_rod') return [...base, 'fishing'];
  if (id === 'elytra') return [...base, 'equippable'];
  if (['shears', 'flint_and_steel', 'shield', 'carrot_on_a_stick', 'warped_fungus_on_a_stick', 'brush'].includes(id)) return base;
  if (id === 'book' || id === 'enchanted_book') return 'all';
  return null;
}

/** Chosen enchantments that can't normally go together: [[a, b], …] (from each one's "can't go with"). */
export function clashes(chosen, enchantments) {
  const ids = Object.keys(chosen).filter((k) => chosen[k] > 0); const out = [];
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
    const a = enchantments.find((e) => e[0] === ids[i]);
    if (a?.[6]?.includes(ids[j])) out.push([ids[i], ids[j]]);
  }
  return out;
}

/** Roman numerals for levels (I–X; above, the number). */
export const roman = (n) => (n >= 1 && n <= 10 ? ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'][n - 1] : String(n));
