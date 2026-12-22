import { test } from 'node:test';
import assert from 'node:assert/strict';
import { give, summon, effect, teleport, gamerule, GAMERULES, enchantCategoriesOf, clashes, snbt } from '../web/apps/minecraft/commands-core.js';
import { plan, brew, stacks } from '../web/apps/minecraft/crafting-core.js';
import { ENCHANTMENTS, ITEMS, MOBS, EFFECTS } from '../web/apps/minecraft/mc-game-data.js';
import { RECIPES } from '../web/apps/minecraft/mc-recipes.js';

test('/give in each Java form: a name (italic off), lore, enchantments, unbreakable; Bedrock: /give then /enchant, keep on death', () => {
  const o = { target: '@s', item: 'Diamond Sword', count: 1, name: 'Edge', color: 'gold', bold: true, lore: ['Sharp'], enchantments: { sharpness: 5, unbreaking: 3 }, unbreakable: true };
  assert.equal(give({ ...o, version: 'java' }).lines[0], '/give @s diamond_sword[custom_name={text:"Edge",color:"gold",bold:true,italic:false},lore=[{text:"Sharp",color:"gray",italic:false}],enchantments={sharpness:5,unbreaking:3},unbreakable={}]');
  assert.equal(give({ ...o, version: 'java-1.20.5' }).lines[0], '/give @s diamond_sword[custom_name=\'{"text":"Edge","color":"gold","bold":true,"italic":false}\',lore=[\'{"text":"Sharp","color":"gray","italic":false}\'],enchantments={levels:{sharpness:5,unbreaking:3}},unbreakable={}]');
  const b = give({ ...o, version: 'bedrock', keepOnDeath: true, lock: 'slot', count: 2 });
  assert.deepEqual(b.lines, ['/give @s diamond_sword 2 0 {"minecraft:keep_on_death":{},"minecraft:item_lock":{"mode":"lock_in_slot"}}', '/enchant @s sharpness 5', '/enchant @s unbreaking 3']);
  assert.ok(b.notes.some((n) => /anvil/.test(n)), 'Bedrock: names in an anvil');
  assert.equal(give({ version: 'java', item: 'apple', count: 16 }).lines[0], '/give @p apple 16');
  assert.equal(snbt({ 'a b': 'x"y' }), '{"a b":"x\\"y"}');
});

test('/summon: Java flags and babies (IsBaby or Age); Bedrock: the name, entity_born; /effect; /tp to a dimension', () => {
  assert.equal(summon({ version: 'java', mob: 'zombie', name: 'Bob', showName: true, noAI: true, baby: true }).lines[0], '/summon zombie ~ ~ ~ {CustomName:{text:"Bob",italic:false},CustomNameVisible:1b,NoAI:1b,IsBaby:1b}');
  assert.match(summon({ version: 'java', mob: 'cow', baby: true }).lines[0], /Age:-24000/);
  assert.equal(summon({ version: 'bedrock', mob: 'cow', name: 'Daisy', baby: true }).lines[0], '/summon cow ~ ~ ~ 0 0 minecraft:entity_born "Daisy"');
  assert.equal(summon({ version: 'bedrock', mob: 'cow', name: 'Daisy' }).lines[0], '/summon cow "Daisy" ~ ~ ~');
  assert.equal(summon({ version: 'java', mob: 'pig', times: 3 }).lines.length, 3);
  assert.equal(effect({ version: 'java', target: '@a', effect: 'speed', level: 2, seconds: 60, hideParticles: true }).lines[0], '/effect give @a speed 60 1 true');
  assert.equal(effect({ version: 'bedrock', effect: 'night_vision', level: 1, infinite: true }).lines[0], '/effect @p night_vision infinite 0');
  assert.equal(effect({ version: 'bedrock', clear: 'all' }).lines[0], '/effect @p clear');
  assert.equal(teleport({ version: 'java', x: '0', y: '70', z: '0', dimension: 'the_nether' }).lines[0], '/execute in minecraft:the_nether run tp @p 0 70 0');
  assert.equal(teleport({ version: 'bedrock', x: '1', y: '', z: '2', dimension: 'the_nether' }).lines[0], '/execute in nether run tp @p 1 ~ 2');
});

test('game rules: Java 1.21.11+ names, the older names, Bedrock\'s; a rule a version lacks says so', () => {
  const keep = GAMERULES.find((r) => r[1] === 'keep_inventory');
  assert.equal(gamerule(keep, true, 'java').lines[0], '/gamerule keep_inventory true');
  assert.equal(gamerule(keep, true, 'java-1.21.5').lines[0], '/gamerule keepInventory true');
  assert.equal(gamerule(keep, true, 'bedrock').lines[0], '/gamerule keepinventory true');
  const coords = GAMERULES.find((r) => r[3] === 'showcoordinates');
  assert.deepEqual(gamerule(coords, true, 'java').lines, []);
  const sleep = GAMERULES.find((r) => r[1] === 'players_sleeping_percentage');
  assert.equal(gamerule(sleep, 0, 'java').lines[0], '/gamerule players_sleeping_percentage 0');
});

test('enchantments that fit an item; clashes; the game data is there', () => {
  const fits = (item) => ENCHANTMENTS.filter((e) => enchantCategoriesOf(item).includes(e[3])).map((e) => e[0]);
  assert.ok(fits('netherite_sword').includes('sharpness') && fits('netherite_sword').includes('looting') && !fits('netherite_sword').includes('efficiency'));
  assert.ok(fits('diamond_boots').includes('feather_falling') && !fits('diamond_boots').includes('respiration'));
  assert.ok(fits('bow').includes('infinity'));
  assert.equal(enchantCategoriesOf('apple'), null);
  assert.deepEqual(clashes({ sharpness: 5, smite: 5, unbreaking: 3 }, ENCHANTMENTS).map((c) => c.sort()), [['sharpness', 'smite']]);
  assert.ok(ITEMS.length > 1000 && MOBS.some((m) => m[0] === 'creeper') && EFFECTS.some((e) => e[0] === 'unluck'));
});

test('crafting: every step in order with how many times and what\'s left; raw materials; smelting and coal; things you have kept whole', () => {
  const p = plan([['chest', 10], ['torch', 64]], RECIPES);
  assert.deepEqual(p.raw, [['oak_log', 22], ['coal', 16]]);
  assert.deepEqual(p.steps.map((s) => [s.item, s.times]), [['stick', 4], ['torch', 16], ['oak_planks', 22], ['chest', 10]].sort((a, b) => p.steps.findIndex((s) => s.item === a[0]) - p.steps.findIndex((s) => s.item === b[0])));
  assert.ok(p.steps.findIndex((s) => s.item === 'oak_planks') < p.steps.findIndex((s) => s.item === 'chest'), 'planks before chests');
  const beacon = plan([['beacon', 1]], RECIPES);
  assert.deepEqual(beacon.raw, [['sand', 5], ['obsidian', 3], ['nether_star', 1]]);
  assert.equal(beacon.fuel, 1);
  assert.deepEqual(plan([['iron_block', 2]], RECIPES).raw, [['iron_ingot', 18]], 'ingots, not nuggets');
  assert.deepEqual(plan([['iron_block', 1]], RECIPES, { ores: true }).raw, [['raw_iron', 9]]);
  assert.deepEqual(plan([['chest', 1]], RECIPES, { keep: ['oak_planks'] }).raw, [['oak_planks', 8]]);
  const pick = plan([['diamond_pickaxe', 1]], RECIPES); assert.equal(pick.steps.find((s) => s.item === 'oak_planks').leftover, 2);
  assert.equal(stacks(130), '130 (2 stacks + 2)'); assert.equal(stacks(5), '5');
});

test('brewing: the steps from water to the potion, longer or stronger, splash or lingering; what it takes for N bottles', () => {
  const r = brew('invisibility', 5, { boost: 'long', form: 'splash' });
  assert.deepEqual(r.steps.slice(1).map((s) => s.add), ['nether_wart', 'golden_carrot', 'fermented_spider_eye', 'redstone', 'gunpowder']);
  assert.equal(r.batches, 2);
  assert.deepEqual(Object.fromEntries(r.need), { glass_bottle: 6, nether_wart: 2, golden_carrot: 2, fermented_spider_eye: 2, redstone: 2, gunpowder: 2 });
  assert.equal(r.fuel, 1);
  assert.deepEqual(brew('weakness', 3).steps.slice(1).map((s) => s.add), ['fermented_spider_eye'], 'weakness: no nether wart');
  assert.deepEqual(brew('healing', 3, { boost: 'long' }).steps.slice(1).map((s) => s.add), ['nether_wart', 'glistering_melon_slice'], 'healing can\'t be longer');
});
