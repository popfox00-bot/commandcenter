// Mining Plus's metals (web/apps/minecraft/addons/ore-finder; metals.js, metals-main.js): the tiers' numbers, the ores
// and where the world makes them, the alloys, every tool and armor piece with its art, and the script, run against a
// stand-in for Minecraft's script API (test/helpers/fake-minecraft.js): drops, auto-enchantments, suit powers, the
// armored elytras, damage, the Enderite sword, the Enderite beacon, and drops when another pack breaks an ore.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { register } from 'node:module';
import { pathToFileURL } from 'node:url';
import { NS, id, gear, TOOLS, ARMOR, TIERS, DIAMOND, NETHERITE, statsOf, ORES, ORE_BLOCKS, LESSER, ALLOYS, METAL_BLOCKS, NUGGETS, ARMORED_ELYTRA, ENDERITE_BLOCK, suitOf, fullSet, damageFactor, oreDrops, pickRank, autoEnchants, pyramidLevels, doubled, tierIdOf } from '../web/apps/minecraft/addons/ore-finder/BP/scripts/metals.js';

const ROOT = resolve(import.meta.dirname, '../web/apps/minecraft/addons/ore-finder');
const read = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));
const info = read('files.json');
const stat = (tid) => statsOf(TIERS.find((t) => t.id === tid));

// ---------- the numbers ----------

test('tiers: Enderite, Emerald and Platinum as Diamond; Tungsten above Netherite; Titanium the strongest of all', () => {
  for (const t of ['enderite', 'emerald']) { const s = stat(t); assert.equal(s.tool.durability, DIAMOND.tool.durability); assert.equal(s.damage.sword, DIAMOND.damage.sword); assert.equal(s.armor.chestplate.durability, DIAMOND.armor.chestplate[1]); }
  assert.equal(stat('platinum').damage.sword, DIAMOND.damage.sword, 'Platinum hits as Diamond'); assert.ok(stat('platinum').tool.enchant > stat('emerald').tool.enchant, 'and takes enchantments best');
  const w = stat('tungsten'); const ti = stat('titanium');
  assert.ok(w.tool.durability > NETHERITE.tool.durability && w.damage.sword > NETHERITE.damage.sword && w.armor.chestplate.durability > NETHERITE.armor.chestplate[1], 'Tungsten over Netherite');
  for (const k of ['durability', 'speed']) assert.ok(ti.tool[k] > w.tool[k], `Titanium ${k}`);
  for (const tool of TOOLS) assert.ok(ti.damage[tool] > w.damage[tool], `Titanium ${tool}`);
  const full = (tier) => ARMOR.map((piece) => ({ piece, tier }));
  assert.ok(damageFactor(full('titanium')) < damageFactor(full('tungsten')) && damageFactor(full('tungsten')) < damageFactor(full('enderite')) && damageFactor(full('enderite')) < 1, 'and it lets the least damage through');
  assert.ok(Math.abs(damageFactor(full('emerald')) - 0.92) < 1e-9);
});

test('the reckoning: suits (an armored elytra as its chestplate), ore drops by pickaxe, Fortune, Silk Touch; auto-enchantments; the beacon pyramid', () => {
  const worn = { helmet: gear('titanium', 'helmet'), chestplate: 'elytra:titanium', leggings: gear('titanium', 'leggings'), boots: gear('titanium', 'boots') };
  assert.equal(fullSet(suitOf(worn)), 'titanium'); assert.equal(fullSet(suitOf({ ...worn, boots: 'minecraft:diamond_boots' })), null);
  assert.ok(damageFactor(suitOf({ chestplate: 'elytra:enderite' })) < damageFactor(suitOf({ chestplate: gear('enderite', 'chestplate') })), 'the elytra also brings a chestplate\'s 8 points');
  assert.equal(tierIdOf(gear('platinum', 'hoe')), 'platinum'); assert.equal(tierIdOf(id('platinum_ingot')), null);
  assert.ok(pickRank(gear('titanium', 'pickaxe')) > pickRank('minecraft:netherite_pickaxe') && pickRank(gear('emerald', 'pickaxe')) === pickRank('minecraft:diamond_pickaxe'));
  // Rutile and Ilmenite: diamond or better; Fortune works on them too (on every Mining Plus ore).
  assert.deepEqual(oreDrops(id('rutile_ore'), 'minecraft:iron_pickaxe'), []);
  assert.deepEqual(oreDrops(id('rutile_ore'), 'minecraft:diamond_pickaxe', { fortune: 3 }, () => 0.99), [[id('raw_rutile'), 4]]);
  for (const o of ORES) assert.deepEqual(oreDrops(o.block, 'minecraft:netherite_pickaxe', { fortune: 3 }, () => 0.99), [[o.drop, 4]], `${o.key}: Fortune III, up to 4`);
  // Wolframite (and its deepslate twin): iron or better, Fortune adds.
  assert.deepEqual(oreDrops(id('deepslate_wolframite_ore'), 'minecraft:stone_pickaxe'), []);
  assert.deepEqual(oreDrops(id('deepslate_wolframite_ore'), 'minecraft:iron_pickaxe', { fortune: 3 }, () => 0.99), [[id('raw_wolframite'), 4]]);
  assert.deepEqual(oreDrops(id('scheelite_ore'), gear('tungsten', 'pickaxe'), { silk: true }), [[id('scheelite_ore'), 1]], 'Silk Touch: the ore itself');
  assert.deepEqual(oreDrops(id('enderite_ore'), 'minecraft:wooden_pickaxe'), [[id('enderite_nugget'), 1]], 'Enderite: any pickaxe');
  assert.equal(oreDrops('minecraft:stone', 'minecraft:iron_pickaxe'), null, 'not ours');
  assert.deepEqual(autoEnchants('emerald', 'pickaxe'), [['fortune', 3]]); assert.deepEqual(autoEnchants('emerald', 'sword'), [['looting', 3]]);
  assert.deepEqual(autoEnchants('titanium', 'shovel'), [['efficiency', 5], ['unbreaking', 3]]); assert.deepEqual(autoEnchants('titanium', 'boots'), [['protection', 4], ['unbreaking', 3]]); assert.deepEqual(autoEnchants('titanium', 'shield'), [['unbreaking', 3]]);
  assert.deepEqual(autoEnchants('tungsten', 'pickaxe'), []);
  const base = (lv) => (x, y, z) => (y < 10 && 10 - y <= lv && Math.abs(x) <= 10 - y && Math.abs(z) <= 10 - y ? ENDERITE_BLOCK : 'minecraft:air');
  assert.equal(pyramidLevels(0, 10, 0, base(4), ENDERITE_BLOCK), 4); assert.equal(pyramidLevels(0, 10, 0, base(2), ENDERITE_BLOCK), 2);
  assert.deepEqual([doubled(0), doubled(1)], [1, 3]);
});

// ---------- the files ----------

test('ores: their blocks (the game\'s own stone under their flecks, drops by script), deepslate twins, where they generate; emerald everywhere', () => {
  for (const o of ORES) {
    for (const b of [o.block, o.deep].filter(Boolean)) {
      const c = read(`BP/blocks/${b.split(':')[1]}.json`)['minecraft:block'].components;
      assert.equal(c['minecraft:geometry'], `geometry.${NS}.ore`); assert.equal(c['minecraft:loot'], 'loot_tables/empty.json');
      assert.equal(c['minecraft:material_instances']['*'].texture, b === o.deep ? 'deepslate' : o.base);
      assert.deepEqual(c['minecraft:tags'], ['minecraft:is_pickaxe_item_destructible']); assert.equal(c['minecraft:destructible_by_mining'].item_specific_speeds, undefined, 'nothing needing an experiment');
    }
    o.veins.forEach(([size, tries, y0, y1], i) => {
      const f = read(`BP/features/${o.key}_ore_${i}_feature.json`)['minecraft:ore_feature']; const r = read(`BP/feature_rules/${o.key}_ore_${i}_rule.json`)['minecraft:feature_rules'];
      assert.deepEqual(Object.keys(f).sort(), ['count', 'description', 'replace_rules']); assert.equal(f.count, size);
      assert.deepEqual([r.distribution.iterations, r.distribution.y.extent, r.conditions['minecraft:biome_filter'][0].value], [tries, [y0, y1], o.dim]);
      if (o.deep) assert.deepEqual(f.replace_rules.map((x) => x.places_block), [o.block, o.deep], 'stone and deepslate each its own');
    });
  }
  // Rutile and Ilmenite: as Ancient Debris (y 8-24 and 8-119, one vein each a chunk, in netherrack, basalt and blackstone).
  for (const k of ['rutile', 'ilmenite']) {
    const o = ORES.find((x) => x.key === k); assert.equal(o.dim, 'nether'); assert.deepEqual(o.veins.map((v) => [v[1], v[2], v[3]]), [[1, 8, 24], [1, 8, 119]]);
    assert.deepEqual(read(`BP/features/${k}_ore_0_feature.json`)['minecraft:ore_feature'].replace_rules[0].may_replace, ['minecraft:netherrack', 'minecraft:basalt', 'minecraft:blackstone']);
  }
  for (const k of ['wolframite', 'scheelite']) assert.equal(ORES.find((x) => x.key === k).dim, 'overworld');
  const em = read('BP/features/emerald_ore_feature.json')['minecraft:ore_feature'];
  assert.deepEqual(em.replace_rules.map((x) => x.places_block), ['minecraft:emerald_ore', 'minecraft:deepslate_emerald_ore']);
  assert.ok(read('RP/models/blocks/ore.geo.json')['minecraft:geometry'][0].bones[0].cubes[1].uv.up.material_instance === 'flecks');
  // (Each block named, and its sound.)
  const lang = readFileSync(join(ROOT, 'RP/texts/en_US.lang'), 'utf8'); const sounds = read('RP/blocks.json');
  for (const b of info.blocks) { assert.match(lang, new RegExp(`tile\\.${b}\\.name=.`)); assert.ok(sounds[b]?.sound, b); }
});

test('items and art: raw ores, ingots, nuggets, blocks; every tier\'s tools and armor (with worn layers); the armored elytras; each with its own icon', () => {
  const tex = read('RP/textures/item_texture.json').texture_data; const terrain = read('RP/textures/terrain_texture.json').texture_data;
  const icon = (full) => { const it = read(`BP/items/${full.split(':')[1]}.json`)['minecraft:item']; assert.equal(it.description.identifier, full); const t = tex[it.components['minecraft:icon']]; assert.ok(t && existsSync(join(ROOT, `RP/${t.textures}.png`)), `${full}: icon`); return it.components; };
  for (const k of LESSER) { icon(id(`raw_${k}`)); icon(id(`${k}_ingot`)); }
  for (const k of [...Object.keys(ALLOYS), 'enderite']) icon(id(`${k}_ingot`));
  for (const k of NUGGETS) icon(id(`${k}_nugget`));
  for (const k of METAL_BLOCKS) { const c = read(`BP/blocks/${k}_block.json`)['minecraft:block'].components; assert.ok(terrain[c['minecraft:material_instances']['*'].texture], `${k} block texture`); }
  for (const t of TIERS) {
    const s = statsOf(t);
    for (const tool of TOOLS) {
      const c = icon(gear(t.id, tool));
      assert.equal(c['minecraft:durability'].max_durability, s.tool.durability); assert.equal(c['minecraft:damage'].value, s.damage[tool] - 1);
      assert.ok(c['minecraft:tags'].tags.includes(t.base === 'netherite' ? 'minecraft:netherite_tier' : 'minecraft:diamond_tier'));
      assert.equal(!!c['minecraft:glint'], !!t.shiny, `${t.id}: shiny or not`);
    }
    for (const piece of ARMOR) {
      const c = icon(gear(t.id, piece)); assert.equal(c['minecraft:durability'].max_durability, s.armor[piece].durability);
      const a = read(`RP/attachables/${t.id}_${piece}.json`)['minecraft:attachable'].description;
      assert.ok(existsSync(join(ROOT, `RP/${a.textures.default}.png`)), a.textures.default);
    }
  }
  for (const t of ['enderite', 'titanium']) icon(ARMORED_ELYTRA(t));
  assert.ok(!existsSync(join(ROOT, `BP/items/${gear('wolframite', 'pickaxe').split(':')[1]}.json`)), 'the six ores make no gear of their own');
  // Tungsten's pickaxe cuts obsidian fast.
  const pick = read('BP/items/tungsten_pickaxe.json')['minecraft:item'].components['minecraft:digger'].destroy_speeds;
  assert.ok(pick.some((d) => d.block === 'minecraft:obsidian' && d.speed >= 30));
});

test('recipes: raw ores smelt into ingots; two ingots make each alloy; 9 ingots a block (Sperrylite and Cooperite decorative Tiles); gear in the usual shapes; the elytras', () => {
  for (const k of LESSER) { const r = read(`BP/recipes/${k}_ingot_smelting.json`)['minecraft:recipe_furnace']; assert.deepEqual([r.input, r.output, r.tags], [id(`raw_${k}`), id(`${k}_ingot`), ['furnace', 'blast_furnace']]); }
  const alloy = (k) => read(`BP/recipes/${k}_ingot.json`)['minecraft:recipe_shapeless'].ingredients.map((i) => `${i.item}×${i.count}`).sort();
  assert.deepEqual(alloy('tungsten'), [`${id('scheelite_ingot')}×1`, `${id('wolframite_ingot')}×1`], 'one of each');
  assert.deepEqual(alloy('titanium'), [`${id('ilmenite_ingot')}×1`, `${id('rutile_ingot')}×1`]);
  assert.deepEqual(alloy('platinum'), [`${id('cooperite_ingot')}×1`, `${id('sperrylite_ingot')}×1`]);
  assert.equal(read('BP/recipes/sperrylite_block.json')['minecraft:recipe_shaped'].result.item, id('sperrylite_block'));
  assert.match(readFileSync(join(ROOT, 'RP/texts/en_US.lang'), 'utf8'), /tile\.miningplus:cooperite_block\.name=Cooperite Tiles/);
  const sword = read('BP/recipes/emerald_sword.json')['minecraft:recipe_shaped']; assert.deepEqual([sword.key.I.item, sword.key.R.item], ['minecraft:emerald', 'minecraft:stick']);
  assert.deepEqual(read('BP/recipes/titanium_armored_elytra.json')['minecraft:recipe_shapeless'].ingredients.map((i) => i.item).sort(), [gear('titanium', 'chestplate'), 'minecraft:elytra'].sort());
  assert.ok(!info.files.some((f) => /recipes\/(wolframite|scheelite|rutile|ilmenite|sperrylite|cooperite)_(sword|pickaxe|axe|shovel|hoe|helmet|chestplate|leggings|boots)/.test(f)));
});

// ---------- the script ----------

const fakeUrl = pathToFileURL(resolve(import.meta.dirname, 'helpers/fake-minecraft.js')).href;
register(`data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, n) { if (s.startsWith('@minecraft/')) return { url: ${JSON.stringify(fakeUrl)}, shortCircuit: true }; return n(s, c); }`)}`);
const mc = await import(fakeUrl);
await import(pathToFileURL(join(ROOT, 'BP/scripts/main.js')).href);
const { world, system, Dimension, Player, ItemStack, EnchantmentType, Thing } = mc;
const mcMetals = await import('../web/apps/minecraft/addons/ore-finder/BP/scripts/metals.js');
const mcMain = await import(pathToFileURL(join(ROOT, 'BP/scripts/metals-main.js')).href);
let n = 0;
const fresh = (fill = 'minecraft:stone') => { world.players.length = 0; const d = new Dimension(`mp-${n++}`, fill); world.dims.set(d.id, d); return d; };
const breakIt = (p, dim, at, tool, type) => { dim.setBlock(at.x, at.y, at.z, 'minecraft:air'); world.afterEvents.playerBreakBlock.fire({ player: p, block: dim.getBlock(at), brokenBlockPermutation: { type: { id: type } }, itemStackBeforeBreak: tool }); };
const hurt = (p, cause, damage = 10) => { const ev = { hurtEntity: p, damageSource: { cause }, damage, cancel: false }; world.beforeEvents.entityHurt.fire(ev); return ev; };
const wearAll = (p, tier) => { for (const [slot, piece] of [['Head', 'helmet'], ['Chest', 'chestplate'], ['Legs', 'leggings'], ['Feet', 'boots']]) p.gear[slot] = new ItemStack(gear(tier, piece)); };
const lv = (it, e) => it.ench.find((x) => (x.type.id ?? x.type) === e)?.level ?? 0;

test('mining: ores drop by pickaxe (none for one too weak), Fortune adds; and when Vanilla Plus\'s vein miner breaks one (cc:mined)', () => {
  const dim = fresh(); const p = new Player(dim, { x: 0, y: 0, z: 0 });
  breakIt(p, dim, { x: 1, y: 0, z: 0 }, new ItemStack('minecraft:iron_pickaxe'), id('rutile_ore'));
  assert.equal(dim.items.length, 0); assert.match(p.bar.at(-1), /stronger pickaxe/);
  breakIt(p, dim, { x: 2, y: 0, z: 0 }, new ItemStack('minecraft:diamond_pickaxe'), id('rutile_ore'));
  assert.deepEqual(dim.items.map((d) => d.item.typeId), [id('raw_rutile')]);
  let most = 0; const f3 = new ItemStack('minecraft:iron_pickaxe'); f3.ench.push({ type: new EnchantmentType('fortune'), level: 3 });
  for (let i = 0; i < 60; i++) { dim.items.length = 0; breakIt(p, dim, { x: 3, y: 0, z: 0 }, f3, id('scheelite_ore')); most = Math.max(most, dim.items[0].item.amount); }
  assert.ok(most > 1 && most <= 4, `Fortune III: up to 4 (${most})`);
  dim.items.length = 0;
  system.sendScriptEvent('cc:mined', JSON.stringify({ dim: dim.id, x: 5, y: 0, z: 0, type: id('deepslate_wolframite_ore'), tool: 'minecraft:diamond_pickaxe', fortune: 0, silk: false }));
  system.tick(2);
  assert.deepEqual(dim.items.map((d) => d.item.typeId), [id('raw_wolframite')], 'another pack\'s break drops too');
});

test('gear enchants itself: Emerald tools Fortune III (the sword Looting III), Titanium tools Efficiency V and armor Protection IV (all Titanium Unbreaking III), the Tungsten sword Fire Aspect II, worn or carried', () => {
  const dim = fresh(); const p = new Player(dim, { x: 0, y: 0, z: 0 });
  p.inv[0] = new ItemStack(gear('emerald', 'pickaxe')); p.inv[1] = new ItemStack(gear('emerald', 'sword')); p.inv[2] = new ItemStack(gear('titanium', 'axe')); p.inv[3] = new ItemStack(gear('tungsten', 'pickaxe'));
  p.gear.Chest = new ItemStack(gear('titanium', 'chestplate'));
  system.tick(20);
  assert.equal(lv(p.inv[0], 'fortune'), 3); assert.equal(lv(p.inv[1], 'looting'), 3); assert.equal(lv(p.inv[2], 'efficiency'), 5); assert.equal(p.inv[3].ench.length, 0, 'Tungsten: none');
  assert.equal(lv(p.gear.Chest, 'protection'), 4); assert.equal(lv(p.gear.Chest, 'unbreaking'), 3);
  p.inv[5] = new ItemStack(gear('tungsten', 'sword')); p.inv[6] = new ItemStack(id('titanium_shield')); p.inv[7] = new ItemStack(id('tungsten_bow')); p.inv[8] = new ItemStack(id('titanium_bow')); system.tick(20);
  assert.equal(lv(p.inv[5], 'fire_aspect'), 2); assert.equal(lv(p.inv[6], 'unbreaking'), 3, 'the Titanium shield'); assert.equal(lv(p.inv[7], 'flame'), 1); assert.deepEqual([lv(p.inv[8], 'power'), lv(p.inv[8], 'unbreaking')], [5, 3]);
  const low = new ItemStack(gear('titanium', 'pickaxe')); low.ench.push({ type: new EnchantmentType('efficiency'), level: 2 }); p.inv[4] = low; system.tick(20);
  assert.equal(lv(p.inv[4], 'efficiency'), 5, 'raised to V'); assert.equal(p.inv[4].ench.length, 2, 'once (and Unbreaking III)'); assert.equal(lv(p.inv[4], 'unbreaking'), 3);
});

test('suits: Emerald Luck and Hero of the Village, Platinum Regeneration, Tungsten Fire Resistance, Titanium Speed; taken off with the suit; armor cuts damage by tier', () => {
  const dim = fresh(); const p = new Player(dim, { x: 0, y: 0, z: 0 });
  wearAll(p, 'emerald'); system.tick(20);
  assert.ok(p.getEffect('luck') && p.getEffect('village_hero'));
  assert.ok(Math.abs(hurt(p, 'entityAttack').damage - 10 * 0.92) < 1e-9); assert.equal(hurt(p, 'starve').damage, 10, 'hunger isn\'t armor\'s');
  wearAll(p, 'tungsten'); system.tick(20);
  assert.ok(p.getEffect('fire_resistance')); assert.equal(p.getEffect('luck'), undefined, 'the Emerald suit\'s effects gone');
  wearAll(p, 'titanium'); system.tick(20); assert.ok(p.getEffect('speed')); assert.ok(hurt(p, 'entityAttack').damage < 10 * 0.7);
  wearAll(p, 'platinum'); p.hp = 20; system.tick(20); assert.equal(p.getEffect('regeneration'), undefined, 'Platinum: not at full health');
  p.hp = 10; system.tick(20); assert.ok(p.getEffect('regeneration'), 'at half health');
  p.hp = 18; system.tick(20); assert.equal(p.getEffect('regeneration'), undefined, 'healed: off again');
  p.hp = 6; p.gear.Feet = undefined; system.tick(20); assert.equal(p.getEffect('regeneration'), undefined, 'not a full suit');
});

test('Enderite: the boots give slow falling when falling fast (not sneaking); the armored elytra becomes a real elytra carrying a chestplate\'s armor; the sword can blink its target', () => {
  const dim = fresh('minecraft:air'); const p = new Player(dim, { x: 0, y: 70, z: 0 });
  p.gear.Feet = new ItemStack(gear('enderite', 'boots')); p.isOnGround = false; p.velocity = { x: 0, y: -0.9, z: 0 }; system.tick(2);
  assert.ok(p.getEffect('slow_falling')); p.effects.delete('slow_falling'); p.isSneaking = true; system.tick(2); assert.equal(p.getEffect('slow_falling'), undefined);
  p.inv[0] = new ItemStack(ARMORED_ELYTRA('titanium')); system.tick(20);
  const e = p.inv[0]; assert.equal(e.typeId, 'minecraft:elytra'); assert.match(e.nameTag, /Titanium Armored Elytra/); assert.equal(e.getDynamicProperty(`${NS}:armored`), 'titanium');
  p.gear.Chest = e; p.gear.Feet = undefined; system.tick(20);
  assert.ok(hurt(p, 'entityAttack').damage < 10 * (1 - 0.32) + 1e-9, 'armors like a chestplate');
  // The sword: a hit blinks the target (1 in 4: tried until it does) to clear ground nearby.
  const ground = fresh('minecraft:air'); for (let x = -12; x <= 12; x++) for (let z = -12; z <= 12; z++) ground.setBlock(x, 63, z, 'minecraft:stone');
  const q = new Player(ground, { x: 0.5, y: 64, z: 0.5 }); q.hand = new ItemStack(gear('enderite', 'sword'));
  const mob = new Player(ground, { x: 1.5, y: 64, z: 0.5 }); mob.typeId = 'minecraft:zombie';
  const real = Math.random; let moved = false;
  try { Math.random = () => 0.1; world.afterEvents.entityHitEntity.fire({ damagingEntity: q, hitEntity: mob }); moved = mob.location.x !== 1.5 || mob.location.z !== 0.5; } finally { Math.random = real; }
  assert.ok(moved, 'blinked away'); assert.equal(mob.location.y, 64, 'onto the ground, not into it');
});

test('the Enderite beacon: a pyramid of Enderite blocks doubles the chosen effect (Resistance II → IV)', async () => {
  const dim = fresh('minecraft:air'); const p = new Player(dim, { x: 3, y: 64, z: 3 });
  dim.setBlock(0, 64, 0, 'minecraft:beacon');
  for (let l = 1; l <= 4; l++) for (let x = -l; x <= l; x++) for (let z = -l; z <= l; z++) dim.setBlock(x, 64 - l, z, ENDERITE_BLOCK);
  p.hand = new ItemStack('minecraft:iron_ingot', 3);
  const forms = mc.forms; const before = forms.length;
  world.beforeEvents.playerInteractWithBlock.fire({ player: p, block: dim.getBlock({ x: 0, y: 64, z: 0 }), isFirstEvent: true, cancel: false });
  const primary = forms[before]; assert.equal(primary.layout, 'tiles'); primary.answer = primary.buttons.findIndex((b) => b.startsWith('Resistance'));
  await new Promise((r) => setTimeout(r, 30));
  forms[before + 1].answer = 1; await new Promise((r) => setTimeout(r, 40));
  assert.equal(p.hand.amount, 2, 'paid one ingot'); system.tick(80);
  assert.equal(p.getEffect('resistance').amplifier, 3);
});

test('every ore in the pack has an Ore Finder', async () => {
  const { FINDERS } = await import('../web/apps/minecraft/addons/ore-finder/BP/scripts/data.js');
  for (const b of ORE_BLOCKS) assert.ok(FINDERS.some((f) => f.blocks.includes(b)), b);
});

test('the tiers compared, Diamond up: the card\'s tables, the guide book and the Machines library, all from the pack\'s own numbers', async () => {
  const { tierTables } = await import('../web/apps/minecraft/addons/ore-finder/BP/scripts/metals.js');
  const [armor, tools, ranged, big, feats, depth] = tierTables();
  assert.equal(ranged.rows.length, 11); assert.equal(big.rows.length, 10, 'a hammer and an excavator for each of the five metals'); assert.equal(depth.title, 'Ore depths'); assert.ok(depth.rows.some((r) => r[0] === 'Rutile' && /mostly y 8 to 24/.test(r[2]) && /geodes/.test(r[5])));
  assert.deepEqual(armor.rows.map((r) => r[0]), ['Diamond (vanilla)', 'Netherite (vanilla)', 'Enderite', 'Emerald', 'Platinum', 'Tungsten', 'Titanium']);
  const ti = statsOf(TIERS.find((t) => t.id === 'titanium'));
  assert.deepEqual(tools.rows.at(-1).slice(1, 3), [String(ti.tool.durability), String(ti.tool.speed)]);
  assert.equal(armor.rows.at(-1)[3], ARMOR.map((a) => ti.armor[a].durability).join(' / ')); assert.match(armor.rows.at(-1)[2], /38% less, plus Protection IV/);
  assert.equal(feats.rows.length, TIERS.length); assert.ok(feats.rows.every((r) => r.length === feats.head.length && r.every(Boolean)));
  const { ADDONS } = await import('../web/apps/minecraft/addons.js'); assert.deepEqual(ADDONS.find((a) => a.dir === 'ore-finder').tables, tierTables());
  const guide = readFileSync(join(ROOT, 'BP/scripts/guide.js'), 'utf8'); assert.match(guide, /"title": "Special features"/);
  const lib = readFileSync(resolve(ROOT, '../machines/BP/scripts/library.js'), 'utf8'); assert.match(lib, /"tables":\[\{"title":"Armor"/);
});

// ---------- 5.17 ----------

test('upgrade templates (crafting still works): recipes for the template and its copy; at a smithing table, a Diamond (or Netherite, or Tungsten for Titanium) piece becomes the new metal\'s', () => {
  const { TEMPLATES, templateId, fromPiece } = mcMetals;
  for (const [tier, tp] of Object.entries(TEMPLATES)) {
    const it = read(`BP/items/${templateId(tier).split(':')[1]}.json`)['minecraft:item']; assert.ok(it.components['minecraft:tags'].tags.includes('minecraft:transform_templates'));
    assert.equal(read(`BP/recipes/${tier}_upgrade_duplicate.json`)['minecraft:recipe_shaped'].result.count, 2);
    for (const from of tp.from) for (const piece of [...TOOLS, ...ARMOR]) {
      const r = read(`BP/recipes/smithing_${from}_${piece}_to_${tier}.json`)['minecraft:recipe_smithing_transform'];
      assert.deepEqual([r.template, r.base, r.result, r.tags], [templateId(tier), fromPiece(from, piece), gear(tier, piece), ['smithing_table']]);
    }
    assert.ok(existsSync(join(ROOT, `BP/recipes/${tier}_sword.json`)), 'crafting outright still works');
  }
  assert.ok(read('BP/items/titanium_ingot.json')['minecraft:item'].components['minecraft:tags'].tags.includes('minecraft:transform_materials'));
  assert.ok(read('BP/items/tungsten_chestplate.json')['minecraft:item'].components['minecraft:tags'].tags.includes('minecraft:transformable_items'));
  assert.equal(fromPiece('netherite', 'boots'), 'minecraft:netherite_boots'); assert.equal(fromPiece('tungsten', 'axe'), gear('tungsten', 'axe'));
});

test('raw ore blocks (9 ↔ 1), geode twins in amethyst (each its own finder), bows (shooters) and shields with their stats and art', () => {
  for (const k of LESSER) { assert.ok(read(`BP/recipes/raw_${k}_block.json`)['minecraft:recipe_shaped']); assert.equal(read(`BP/recipes/raw_${k}_from_block.json`)['minecraft:recipe_shapeless'].result.count, 9); }
  for (const o of ORES.filter((x) => x.geode)) {
    assert.equal(read(`BP/blocks/${o.geode.split(':')[1]}.json`)['minecraft:block'].components['minecraft:material_instances']['*'].texture, 'amethyst_block');
    assert.ok(!existsSync(join(ROOT, `BP/features/${o.key}_geode_feature.json`)), 'placed by the script, not world generation');
    assert.deepEqual(oreDrops(o.geode, 'minecraft:diamond_pickaxe', {}, () => 0), [[o.drop, 1]], 'drops as its ore');
  }
  const tex = read('RP/textures/item_texture.json').texture_data;
  for (const r of mcMetals.RANGED) {
    const b = read(`BP/items/${r.id}_bow.json`)['minecraft:item'].components; assert.equal(b['minecraft:durability'].max_durability, r.bow[0]);
    assert.equal(b['minecraft:shooter'].ammunition[0].item, 'minecraft:arrow'); assert.equal(b['minecraft:enchantable'].slot, 'bow'); assert.ok(b['minecraft:use_modifiers'].use_duration > 0);
    const sh = read(`BP/items/${r.id}_shield.json`)['minecraft:item'].components; assert.equal(sh['minecraft:durability'].max_durability, r.shield); assert.equal(sh['minecraft:allow_off_hand'], true);
    for (const c of [b, sh]) assert.ok(existsSync(join(ROOT, `RP/${tex[c['minecraft:icon']].textures}.png`)));
    assert.deepEqual(read(`BP/recipes/${r.id}_bow.json`)['minecraft:recipe_shaped'].key.B.item, 'minecraft:bow');
  }
  const durs = mcMetals.RANGED.map((r) => r.bow[0]); assert.equal(Math.max(...durs), mcMetals.RANGED.find((r) => r.id === 'titanium').bow[0], 'Titanium\'s lasts longest');
  for (const t of mcMetals.BIG_TIERS) for (const k of ['hammer', 'excavator']) assert.ok(read(`BP/items/${t}_${k}.json`)['minecraft:item'].components['minecraft:digger']);
  assert.deepEqual(mcMetals.BIG_TIERS, ['enderite', 'emerald', 'platinum', 'tungsten', 'titanium']);
  assert.equal(read('BP/recipes/emerald_hammer.json')['minecraft:recipe_shaped'].key.B.item, 'minecraft:emerald_block'); assert.equal(read('BP/recipes/platinum_excavator.json')['minecraft:recipe_shaped'].key.B.item, id('platinum_block'));
  assert.deepEqual(mcMetals.autoEnchants('emerald', 'hammer'), [['fortune', 3]]); assert.deepEqual(mcMetals.autoEnchants('titanium', 'excavator'), [['efficiency', 5], ['unbreaking', 3]]);
});

test('switches: sneak and use the Platinum boots (magnet), helmet (light) or Tungsten pickaxe (smelting) to turn it off and on; the magnet pulls items, the helmet lights the way', async () => {
  const dim = fresh('minecraft:air'); const p = new Player(dim, { x: 0.5, y: 64, z: 0.5 });
  p.gear.Feet = new ItemStack(gear('platinum', 'boots')); const drop = dim.spawnItem(new ItemStack('minecraft:cobblestone', 3), { x: 5, y: 64, z: 0 }); system.tick(4);
  assert.deepEqual(drop.location, p.location, 'pulled in');
  p.gear.Head = new ItemStack(gear('platinum', 'helmet')); system.tick(5); assert.equal(dim.typeAt(0, 65, 0), 'minecraft:light_block_15', 'light at your head');
  p.location = { x: 4.5, y: 64, z: 0.5 }; system.tick(5); assert.equal(dim.typeAt(0, 65, 0), 'minecraft:air'); assert.equal(dim.typeAt(4, 65, 0), 'minecraft:light_block_15', 'it follows');
  // Switched off with the helmet in hand (sneaking): not put on.
  p.hand = p.gear.Head; p.isSneaking = true; const ev = { source: p, itemStack: p.hand, cancel: false }; world.beforeEvents.itemUse.fire(ev); system.tick(1);
  assert.equal(ev.cancel, true); assert.match(p.hand.lore[0], /Light: off/);
  p.gear.Head = p.hand; p.hand = undefined; p.isSneaking = false; system.tick(5); assert.equal(dim.typeAt(4, 65, 0), 'minecraft:air', 'switched off');
  const notSneaking = { source: p, itemStack: new ItemStack(gear('platinum', 'boots')), cancel: false }; world.beforeEvents.itemUse.fire(notSneaking); assert.equal(notSneaking.cancel, false, 'not sneaking: used as usual');
});

test('the Tungsten pickaxe smelts what it mines (raw ore, cobblestone…); hammers and excavators take a 3 × 3 (not bedrock; sneak for one), with ore drops', () => {
  const dim = fresh(); const p = new Player(dim, { x: 0, y: 0, z: 0 }); p.view = { x: 1, y: 0, z: 0 };
  const pick = new ItemStack(gear('tungsten', 'pickaxe')); p.hand = pick;
  dim.setBlock(3, 0, 0, 'minecraft:air'); dim.spawnItem(new ItemStack('minecraft:raw_iron', 2), { x: 3.5, y: 0.5, z: 0.5 }); dim.spawnItem(new ItemStack('minecraft:cobblestone', 1), { x: 3.5, y: 0.5, z: 0.5 });
  world.afterEvents.playerBreakBlock.fire({ player: p, block: dim.getBlock({ x: 3, y: 0, z: 0 }), brokenBlockPermutation: { type: { id: 'minecraft:iron_ore' } }, itemStackBeforeBreak: pick }); system.tick(1);
  const left = dim.getEntities({ location: { x: 3.5, y: 0.5, z: 0.5 }, maxDistance: 2, type: 'minecraft:item' }).map((e) => `${e.getComponent('minecraft:item').itemStack.typeId}×${e.getComponent('minecraft:item').itemStack.amount}`).sort();
  assert.deepEqual(left, ['minecraft:iron_ingot×2', 'minecraft:stone×1']);
  // The hammer: a 3 × 3 across the face, the middle one already mined; bedrock and a Rutile ore among it.
  const d2 = fresh(); const q = new Player(d2, { x: 0, y: 0, z: 0 }); q.view = { x: 1, y: 0, z: 0 };
  d2.setBlock(5, 1, 0, 'minecraft:bedrock'); d2.setBlock(5, -1, 1, id('rutile_ore'));
  const hammer = new ItemStack(gear('titanium', 'hammer')); q.hand = hammer;
  d2.setBlock(5, 0, 0, 'minecraft:air'); world.afterEvents.playerBreakBlock.fire({ player: q, block: d2.getBlock({ x: 5, y: 0, z: 0 }), brokenBlockPermutation: { type: { id: 'minecraft:stone' } }, itemStackBeforeBreak: hammer });
  assert.equal(d2.commands.filter((c) => c.endsWith('air destroy')).length, 6, '8 round it, less the bedrock and the ore');
  assert.equal(d2.typeAt(5, 1, 0), 'minecraft:bedrock'); assert.equal(d2.typeAt(5, -1, 1), 'minecraft:air'); assert.ok(d2.items.some((i) => i.item.typeId === id('raw_rutile')), 'the ore\'s drop (a Titanium hammer mines as a Titanium pickaxe)');
  q.isSneaking = true; const before = d2.commands.length; world.afterEvents.playerBreakBlock.fire({ player: q, block: d2.getBlock({ x: 5, y: 0, z: 0 }), brokenBlockPermutation: { type: { id: 'minecraft:stone' } }, itemStackBeforeBreak: hammer });
  assert.equal(d2.commands.length, before, 'sneaking: one block');
});

test('bows: an arrow from a tiered bow flies faster and hits harder (Tungsten\'s sets alight); shields: a metal shield is a real shield whose plating mends it', () => {
  const dim = fresh('minecraft:air'); const p = new Player(dim, { x: 0, y: 64, z: 0 }); p.inv[0] = new ItemStack(id('tungsten_bow')); system.tick(20);
  // (Crafted, it becomes Minecraft's own bow, for the real draw: its tier in its coloured name, Flame, plating.)
  const bow = p.inv[0]; assert.equal(bow.typeId, 'minecraft:bow'); assert.equal(bow.nameTag, '§r§4Tungsten Bow'); assert.equal(lv(bow, 'flame'), 1);
  assert.equal(bow.getDynamicProperty(`${NS}:plating`), 1310 - 384); assert.match(bow.lore[0], /Tungsten tier: arrows ×1\.5 damage/);
  p.hand = bow; p.inv[0] = undefined;
  world.afterEvents.itemReleaseUse.fire({ source: p, itemStack: bow, useDuration: 20 });
  const arrow = new Thing(dim, 'minecraft:arrow', { x: 0, y: 65, z: 0 }); arrow.velocity = { x: 2, y: 0, z: 0 }; arrow.applyImpulse = (v) => { arrow.velocity = { x: arrow.velocity.x + v.x, y: arrow.velocity.y + v.y, z: arrow.velocity.z + v.z }; };
  arrow.getVelocity = () => arrow.velocity; const base = arrow.getComponent.bind(arrow); arrow.getComponent = (n) => (n === 'minecraft:projectile' ? { owner: p } : base(n));
  world.afterEvents.entitySpawn.fire({ entity: arrow });
  assert.equal(arrow.getDynamicProperty(`${NS}:bow`), 'tungsten'); assert.ok(Math.abs(arrow.velocity.x - 2 * 1.2) < 1e-9, 'faster');
  const zombie = new Player(dim, { x: 8, y: 64, z: 0 }); zombie.typeId = 'minecraft:zombie';
  world.afterEvents.projectileHitEntity.fire({ projectile: arrow, source: p, getEntityHit: () => ({ entity: zombie }) });
  assert.equal(zombie.damage, mcMetals.bowBonus(1.5)); assert.equal(zombie.fire, 5);
  bow.dur.damage = 12; system.tick(20); assert.equal(p.hand.dur.damage, 0, 'worn by the game, mended by its plating'); assert.equal(bow.getDynamicProperty(`${NS}:plating`), 1310 - 384 - 12);
  const plain = new ItemStack('minecraft:bow'); world.afterEvents.itemReleaseUse.fire({ source: p, itemStack: plain, useDuration: 20 }); assert.equal(p.id && true, true);
  // A crafted metal shield becomes a real shield (raises and blocks as Minecraft's own), its plating mending it.
  const q = new Player(dim, { x: 0, y: 64, z: 0 }); q.inv[0] = new ItemStack(id('titanium_shield')); system.tick(20);
  const sh = q.inv[0]; assert.equal(sh.typeId, 'minecraft:shield'); assert.match(sh.nameTag, /Titanium Shield/); assert.equal(lv(sh, 'unbreaking'), 3);
  const plating = mcMetals.RANGED.find((r) => r.id === 'titanium').shield - 336; assert.equal(sh.getDynamicProperty(`${NS}:plating`), plating);
  q.gear.Offhand = sh; q.inv[0] = undefined; sh.dur.damage = 30; system.tick(20);
  assert.equal(sh.dur.damage, 0, 'mended'); assert.equal(sh.getDynamicProperty(`${NS}:plating`), plating - 30); assert.match(sh.lore[1], new RegExp(`Plating: ${plating - 30}/${plating}`)); assert.equal(sh.nameTag, '§r§3Titanium Shield', 'its tier in a coloured name');
});

test('geodes: each one near a player is rolled once; one in two gets 3 to 6 of Platinum\'s and Titanium\'s ores in place of its amethyst', async () => {
  const { geodeRoll, knownGeode, GEODE } = mcMetals;
  assert.equal(geodeRoll(() => 0.7), 0, 'the other half: none'); assert.equal(geodeRoll(() => 0.1), GEODE.min + Math.floor(0.1 * 4));
  const counts = new Set(); for (let i = 0; i < 400; i++) { const n = geodeRoll(); counts.add(n); } assert.deepEqual([...counts].sort(), [0, 3, 4, 5, 6]);
  let hits = 0; for (let i = 0; i < 2000; i++) if (geodeRoll()) hits++; assert.ok(hits > 850 && hits < 1150, `about half (${hits} of 2000)`);
  assert.ok(knownGeode([{ x: 0, y: 0, z: 0 }], { x: 6, y: -4, z: 9 })); assert.ok(!knownGeode([{ x: 0, y: 0, z: 0 }], { x: 30, y: 0, z: 0 }));
  // In play: a geode (budding amethyst in a shell of amethyst blocks) near a player.
  const dim = fresh('minecraft:air'); dim.id = 'minecraft:overworld'; world.dims.set(dim.id, dim);
  dim.setBlock(10, 20, 10, 'minecraft:budding_amethyst'); for (let x = 8; x <= 12; x++) for (let z = 8; z <= 12; z++) dim.setBlock(x, 18, z, 'minecraft:amethyst_block');
  const p = new Player(dim, { x: 4, y: 20, z: 4 }); const geodes = ORES.filter((o) => o.geode).map((o) => o.geode);
  const real = Math.random; let placed;
  try { Math.random = () => 0.2; placed = mcMain.seedGeodes(p); } finally { Math.random = real; }
  assert.ok(placed >= 3 && placed <= 6, `3 to 6 (${placed})`);
  let ores = 0; for (let x = 8; x <= 12; x++) for (let z = 8; z <= 12; z++) if (geodes.includes(dim.typeAt(x, 18, z))) ores++; assert.equal(ores, placed, 'in place of amethyst blocks');
  assert.equal(mcMain.seedGeodes(p), 0, 'once: the same geode isn\'t rolled again');
});

test('bow upgrades keep enchantments: the Bow Upgrade at a smithing table (any bow to any metal\'s), or in hand with 4 of the metal in the off hand', () => {
  const { BOW_TEMPLATE, RANGED: RR, bowId: bid } = mcMetals;
  assert.ok(read(`BP/items/${BOW_TEMPLATE.split(':')[1]}.json`)['minecraft:item'].components['minecraft:tags'].tags.includes('minecraft:transform_templates'));
  for (const to of RR) {
    const r = read(`BP/recipes/smithing_bow_to_${to.id}_bow.json`)['minecraft:recipe_smithing_transform'];
    assert.deepEqual([r.template, r.base, r.addition, r.result], [BOW_TEMPLATE, 'minecraft:bow', to.material, bid(to.id)]);
  }
  assert.equal(read('BP/recipes/smithing_iron_bow_to_titanium_bow.json')['minecraft:recipe_smithing_transform'].base, bid('iron'), 'from another metal\'s bow too');
  assert.ok(read('BP/items/iron_bow.json')['minecraft:item'].components['minecraft:tags'].tags.includes('minecraft:transformable_items'));
  // In hand: a plain enchanted bow, 4 diamonds in the off hand, sneak and use.
  const dim = fresh('minecraft:air'); const p = new Player(dim, { x: 0, y: 64, z: 0 });
  const bow = new ItemStack('minecraft:bow'); bow.ench.push({ type: new EnchantmentType('power'), level: 4 }, { type: new EnchantmentType('infinity'), level: 1 }); bow.nameTag = 'Old Faithful'; p.hand = bow;
  p.gear.Offhand = new ItemStack('minecraft:diamond', 6); p.isSneaking = true;
  const ev = { source: p, itemStack: bow, cancel: false }; world.beforeEvents.itemUse.fire(ev); system.tick(1);
  assert.equal(ev.cancel, true, 'not drawn: upgraded'); assert.equal(p.hand.typeId, 'minecraft:bow', 'still Minecraft\'s own bow'); assert.equal(p.hand.getDynamicProperty(`${NS}:bow`), 'diamond'); assert.match(p.hand.nameTag, /§bDiamond Bow/); assert.deepEqual([lv(p.hand, 'power'), lv(p.hand, 'infinity')], [4, 1], 'enchantments kept');
  assert.deepEqual([lv(p.hand, 'power'), lv(p.hand, 'infinity')], [4, 1], 'enchantments kept');  assert.equal(p.gear.Offhand.amount, 2, '4 diamonds used');
  p.gear.Offhand = new ItemStack(id('titanium_ingot'), 2); const short = { source: p, itemStack: p.hand, cancel: false }; world.beforeEvents.itemUse.fire(short); system.tick(1);
  assert.equal(p.hand.getDynamicProperty(`${NS}:bow`), 'diamond', 'not enough metal: unchanged'); assert.match(p.bar.at(-1), /takes 4/);
  p.isSneaking = false; p.gear.Offhand = new ItemStack(id('titanium_ingot'), 8); const draw = { source: p, itemStack: p.hand, cancel: false }; world.beforeEvents.itemUse.fire(draw); assert.equal(draw.cancel, false, 'not sneaking: drawn as usual');
});

test('the guide book: short pages, each within a book page (13 lines of about 19 characters, icons as wide as two), its pictures from the font page', async () => {
  const { bookPages, GLYPH_ICONS } = mcMetals;
  const pages = bookPages(); assert.ok(pages.length >= 10 && pages.length <= 14);
  for (const [i, pg] of pages.entries()) {
    const lines = pg.split('\n'); assert.ok(lines.length <= 13, `page ${i}: ${lines.length} lines`); assert.ok(pg.length <= 240, `page ${i}: ${pg.length} characters`);
    for (const l of lines) { const t = l.replace(/§./g, ''); assert.ok(t.length + (t.match(/[\ue300-\ue3ff]/g) ?? []).length <= 20, `page ${i}: "${l}" too wide`); }
    assert.equal((pg.match(/§l/g) ?? []).length, 1, `page ${i}: one bold title, nothing else styled`); assert.doesNotMatch(pg, /§[0-9a-fkmno]/, 'no colours or other styles');
  }
  assert.ok(pages.join('').match(/[\ue300-\ue3ff]/g).length > 40, 'pictures throughout');
  const png = readFileSync(join(ROOT, 'RP/font/glyph_E3.png')); assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [256, 256]);
  assert.ok(GLYPH_ICONS.length <= 256 && GLYPH_ICONS.every((n) => existsSync(join(ROOT, `RP/textures/items/${n}.png`))), 'every picture an item\'s own icon');
  const guide = readFileSync(join(ROOT, 'BP/scripts/guide.js'), 'utf8'); assert.match(guide, /"book": \[/);
  const { guidePages } = await import(pathToFileURL(join(ROOT, 'BP/scripts/cc-guide.js')).href); assert.deepEqual(guidePages(), pages, 'the book is these pages');
});
