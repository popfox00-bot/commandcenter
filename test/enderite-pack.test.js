// The Enderite, Doom & Vibranium add-on (web/apps/minecraft/addons/enderite): its files are a valid pack (blocks, ore
// generation, items, recipes, armor, the HUD layer), its numbers and reckoning are right, and its script, run against a
// stand-in for Minecraft's script API (test/helpers/fake-minecraft.js), does what each item promises.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { register } from 'node:module';
import { pathToFileURL } from 'node:url';
import { NS, TIERS, TOOLS, ARMOR, NETHERITE, statsOf, gear, id, ORES, ARMORED_ELYTRA, DOOM_BOW, DOOM_CAPE, ENDERITE_BLOCK, VIBRANIUM_BLOCK } from '../web/apps/minecraft/addons/enderite/BP/scripts/data.js';
import { suitOf, damageFactor, fullVibranium, armorBar, square, treeFrom, fortuneBonus, pyramidLevels, threeByThree, doubled, flightVelocity, isLog } from '../web/apps/minecraft/addons/enderite/BP/scripts/logic.js';

const ROOT = resolve(import.meta.dirname, '../web/apps/minecraft/addons/enderite');
const read = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));
const info = read('files.json');
const full = (tier) => ARMOR.map((piece) => ({ piece, tier }));

// ---------- the pack's files ----------

test('manifests: data and a script (stable modules only, no experiment), and the resource pack, each needing the other', () => {
  const bp = read('BP/manifest.json'); const rp = read('RP/manifest.json');
  assert.deepEqual(bp.dependencies.filter((d) => d.module_name).map((d) => d.version).filter((v) => v.includes('beta')), [], 'no beta modules');
  assert.ok(bp.dependencies.some((d) => d.uuid === rp.header.uuid) && rp.dependencies.some((d) => d.uuid === bp.header.uuid));
  const imports = new Set([...readFileSync(join(ROOT, 'BP/scripts/main.js'), 'utf8').matchAll(/from '(@minecraft\/[a-z-]+)'/g)].map((m) => m[1]));
  assert.deepEqual([...imports].sort(), bp.dependencies.filter((d) => d.module_name).map((d) => d.module_name).sort());
  for (const f of info.files) assert.ok(existsSync(join(ROOT, f)), f);
  // (Its version in its name, and what changed in each version in its details, so copies can be told apart.)
  assert.match(bp.header.name, /^Superheroes v4\.1\.2$/); assert.match(bp.header.description, /Changes: 4\.1\.2: .*4\.1\.1: .*4\.1\.0: .*4\.0\.0: .*3\.8\.0: .*3\.7\.1: .*3\.7\.0: .*3\.6\.1: .*3\.6\.0: .*3\.5\.1: .*3\.5\.0: .*3\.4\.0: .*3\.3\.0: .*3\.2\.0: .*3\.1\.3: .*3\.1\.2: .*3\.1\.1: .*3\.1\.0: .*3\.0\.0: .*2\.1\.1: .*2\.1\.0: .*2\.0\.0: .*1\.0\.0: first release/);
});

test('every tier: all five tools and four armor pieces, each with an icon, and armor with how it looks worn; the app\'s card shows real icons', async () => {
  const { ADDONS } = await import('../web/apps/minecraft/addons.js');
  for (const [file] of ADDONS.find((a) => a.dir === 'enderite').icons) assert.ok(info.files.includes(`RP/textures/items/${file}.png`), file);
  const tex = read('RP/textures/item_texture.json').texture_data;
  for (const t of TIERS) {
    for (const piece of [...TOOLS, ...ARMOR]) {
      const it = read(`BP/items/${t.id}_${piece}.json`)['minecraft:item'];
      assert.ok(tex[it.components['minecraft:icon']], `${t.id} ${piece}: icon`);
    }
    for (const piece of ARMOR) {
      const a = read(`RP/attachables/${t.id}_${piece}.json`)['minecraft:attachable'].description;
      assert.equal(a.identifier, gear(t.id, piece));
      // (Its own textures, in vanilla's armor shape: the tint tried before was ignored by the game's armor material.)
      assert.equal(a.textures.default, `textures/models/armor/${t.id}_${piece === 'leggings' ? 2 : 1}`);
      assert.ok(info.files.includes(`RP/${a.textures.default}.png`), a.textures.default);
    }
  }
  for (const extra of [DOOM_CAPE, ARMORED_ELYTRA, DOOM_BOW, id('enderite_nugget'), id('latverian_ingot'), id('raw_vibranium')]) assert.ok(info.items.includes(extra), extra);
});

test('stats: each tier above the last in durability, mining speed, damage and enchantability; Enderite about 15% over Netherite', () => {
  let prev = { tool: NETHERITE.tool, damage: NETHERITE.damage, armor: NETHERITE.armor };
  for (const t of TIERS) {
    const s = statsOf(t);
    assert.ok(s.tool.durability > prev.tool.durability && s.tool.speed > prev.tool.speed && s.tool.enchant > prev.tool.enchant, `${t.id} tools`);
    for (const tool of TOOLS) assert.ok(s.damage[tool] > prev.damage[tool], `${t.id} ${tool} damage`);
    for (const piece of ARMOR) assert.ok(s.armor[piece].durability > prev.armor[piece].durability, `${t.id} ${piece}`);
    prev = s;
  }
  const e = statsOf(TIERS[0]); assert.equal(e.tool.durability, Math.round(2031 * 1.15));
  const pick = read('BP/items/vibranium_pickaxe.json')['minecraft:item'].components;
  assert.equal(pick['minecraft:durability'].max_durability, statsOf(TIERS[2]).tool.durability);
});

test('recipes: 9 nuggets an ingot; Doom tools with blaze rods; the Doom Bow with Latverian ingots for sticks; Latverian from Enderite + Netherite + a template; raw vibranium only in a blast furnace', () => {
  assert.deepEqual(read('BP/recipes/enderite_ingot_from_nuggets.json')['minecraft:recipe_shaped'].pattern, ['NNN', 'NNN', 'NNN']);
  const dp = read('BP/recipes/doom_pickaxe.json')['minecraft:recipe_shaped'];
  assert.deepEqual([dp.key.I.item, dp.key.R.item], [id('latverian_ingot'), 'minecraft:blaze_rod']);
  assert.equal(read('BP/recipes/enderite_pickaxe.json')['minecraft:recipe_shaped'].key.R.item, 'minecraft:stick');
  const bow = read('BP/recipes/doom_bow.json')['minecraft:recipe_shaped'];
  assert.deepEqual([bow.key.L.item, bow.key.S.item, bow.result.item], [id('latverian_ingot'), 'minecraft:string', DOOM_BOW]);
  assert.deepEqual(read('BP/recipes/latverian_ingot.json')['minecraft:recipe_shapeless'].ingredients.map((i) => i.item).sort(), [id('enderite_ingot'), 'minecraft:netherite_ingot', 'minecraft:netherite_upgrade_smithing_template'].sort());
  assert.deepEqual(read('BP/recipes/raw_vibranium_blasting.json')['minecraft:recipe_furnace'].tags, ['blast_furnace']);
  assert.deepEqual(read('BP/recipes/enderite_armored_elytra.json')['minecraft:recipe_shapeless'].ingredients.map((i) => i.item).sort(), [gear('enderite', 'chestplate'), 'minecraft:elytra'].sort());
  assert.deepEqual(read('BP/recipes/doom_cape.json')['minecraft:recipe_shapeless'].ingredients.map((i) => i.item).sort(), [gear('doom', 'chestplate'), 'minecraft:elytra'].sort());
});

test('ores: Enderite in the End\'s stone (coal\'s frequency, iron\'s vein size); Vibranium only in place of amethyst blocks, after geodes are placed', () => {
  const ef = read('BP/features/enderite_ore_feature.json')['minecraft:ore_feature']; const er = read('BP/feature_rules/enderite_ore_rule.json')['minecraft:feature_rules'];
  // (Mojang's layout: a replace_rules list of { places_block, may_replace: [block names] }; the older top-level
  // places_block / may_replace makes the game drop the feature, and with it the rule.)
  for (const f of [ef, read('BP/features/vibranium_ore_feature.json')['minecraft:ore_feature']]) assert.deepEqual(Object.keys(f).sort(), ['count', 'description', 'replace_rules']);
  assert.equal(ef.replace_rules[0].places_block, ORES.enderite.block);
  assert.deepEqual([ef.count, ef.replace_rules[0].may_replace[0], er.distribution.iterations, er.conditions['minecraft:biome_filter'][0].value], [9, 'minecraft:end_stone', 60, 'the_end']);
  const vf = read('BP/features/vibranium_ore_feature.json')['minecraft:ore_feature']; const vr = read('BP/feature_rules/vibranium_ore_rule.json')['minecraft:feature_rules'];
  assert.deepEqual([vf.replace_rules[0].may_replace, vr.conditions.placement_pass], [['minecraft:amethyst_block'], 'final_pass']);
  assert.equal(read('BP/blocks/vibranium_ore.json')['minecraft:block'].components['minecraft:light_emission'] > 0, true, 'it glows');
  // (The ores show the game's own stone under their flecks, so they blend in as coal does in stone.)
  for (const [ore, stone] of [['enderite_ore', 'end_stone'], ['vibranium_ore', 'amethyst_block']]) {
    const c = read(`BP/blocks/${ore}.json`)['minecraft:block'].components;
    assert.equal(c['minecraft:material_instances']['*'].texture, stone); assert.equal(c['minecraft:material_instances'].flecks.render_method, 'alpha_test');
    assert.equal(c['minecraft:geometry'], 'geometry.superhero.ore');
  }
  const geo = read('RP/models/blocks/enderite_ore.geo.json')['minecraft:geometry'][0];
  assert.equal(geo.description.identifier, 'geometry.superhero.ore'); assert.equal(geo.bones[0].cubes[1].uv.up.material_instance, 'flecks');
  // (Every block as Mojang writes its own, with nothing that needs an experiment: item_specific_speeds does, and the
  // game then drops the block and the ore features placing it.)
  for (const f of info.files.filter((x) => x.startsWith('BP/blocks/'))) {
    const blk = read(f)['minecraft:block'];
    assert.equal(blk.components['minecraft:destructible_by_mining'].item_specific_speeds, undefined, f);
    assert.deepEqual(blk.components['minecraft:tags'], ['minecraft:is_pickaxe_item_destructible'], f);
  }
});

test('the colored armor bar: a HUD layer reading the hidden title, the game\'s own icons tinted per tier, beside its armor row', () => {
  const hud = read('RP/ui/hud_screen.json');
  assert.equal(hud.namespace, 'hud');
  // (The whole row drawn while this armor is worn: per icon the game's empty one, and its two half-points each filled
  // from the game's full icon, tinted per tier or white for other armor.)
  const bar = hud.superhero_armor_bar; assert.equal(bar.controls.length, 10 * (1 + 2 * 12));
  const ctl = bar.controls.map((c) => Object.values(c)[0]);
  assert.deepEqual([...new Set(ctl.map((c) => c.texture))].sort(), ['textures/ui/armor_empty', 'textures/ui/armor_full']);
  assert.equal(new Set(ctl.filter((c) => c.color).map((c) => JSON.stringify(c.color))).size, 12, 'eleven tiers and white');
  const halves = ctl.filter((c) => c.uv); assert.deepEqual([...new Set(halves.map((c) => `${c.uv[0]}:${c.uv_size[0]}`))].sort(), ['0:4', '4:5'], 'columns 0–3 and 4–8, as the game halves it');
  // (The first letter taken alone: '%.0s' isn't empty, which left the first icon out.)
  const first = halves.find((c) => c.offset[0] === 0).bindings[0].source_property_name; assert.match(first, /^\(\('%\.1s' \*/);
  // (The game's own row hidden meanwhile, back otherwise.)
  assert.match(hud.armor_renderer.bindings.at(-1).source_property_name, /#is_armor_visible and \(not/);
  // (Beside the game's own armor row, at its offset, in each HUD layout.)
  assert.deepEqual([bar.anchor_from, bar.offset], ['bottom_left', [-1, -40]]);
  for (const k of ['centered_gui_elements_at_bottom_middle', 'centered_gui_elements_at_bottom_middle_touch', 'not_centered_gui_elements']) assert.ok(hud[k].modifications, k);
  assert.ok(JSON.stringify(hud.hud_title_text).includes('ENDARMOR:'), 'the carrying title is hidden');
});

// ---------- the reckoning ----------

test('resistance: a full set takes 1/1.15 (Enderite), 1/1.4375 (Doom), 1/2.156 (Vibranium) of Netherite\'s damage; a mixed set in between; the armored elytra adds a chestplate\'s protection', () => {
  assert.ok(Math.abs(damageFactor(full('enderite')) - 1 / 1.15) < 1e-9);
  assert.ok(Math.abs(damageFactor(full('doom')) - 1 / 1.4375) < 1e-9);
  const mixed = damageFactor([{ piece: 'chestplate', tier: 'doom' }, { piece: 'helmet', tier: 'enderite' }]);
  assert.ok(mixed < 1 && mixed > damageFactor(full('doom')));
  assert.ok(damageFactor(suitOf({ chestplate: 'armored_elytra' })) < damageFactor([{ piece: 'chestplate', tier: 'enderite' }]), 'the elytra brings the plate\'s own protection too');
  assert.ok(fullVibranium(full('vibranium')) && !fullVibranium(full('vibranium').slice(1)));
  assert.equal(suitOf({ chestplate: DOOM_CAPE })[0].tier, 'doom');
});

test('the armor bar\'s half-icons: each tier\'s points in its letter, others n, empty 0', () => {
  assert.equal(armorBar(full('enderite')), 'E'.repeat(20));
  assert.equal(armorBar([{ piece: 'chestplate', tier: 'doom' }], { helmet: 2, boots: 1 }), 'nnDDDDDDDDn000000000');
  assert.equal(armorBar([{ piece: 'helmet', tier: 'vibranium' }, { piece: 'boots', tier: 'enderite' }]), 'VVVEEE00000000000000');
});

test('the Doom Pickaxe\'s 3 × 3 faces the way you look; the Doom Axe fells a tree, not a log cabin', () => {
  const at = { x: 5, y: 10, z: 5 };
  assert.ok(square(at, { x: 0, y: -1, z: 0 }).every((q) => q.y === 10), 'looking down: a flat square');
  assert.ok(square(at, { x: 1, y: 0, z: 0 }).every((q) => q.x === 5), 'looking east: upright, across x');
  assert.ok(square(at, { x: 0, y: 0, z: 1 }).every((q) => q.z === 5));
  const tree = new Map(); for (let y = 0; y < 6; y++) tree.set(`0,${y},0`, 'minecraft:oak_log'); for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) tree.set(`${x},5,${z}`, 'minecraft:oak_leaves');
  const typeAt = (x, y, z) => tree.get(`${x},${y},${z}`) ?? 'minecraft:air';
  assert.equal(treeFrom({ x: 0, y: 0, z: 0 }, 'minecraft:oak_log', typeAt, (t) => t.includes('leaves')).length, 6);
  const cabin = (x, y, z) => (y < 3 && (x === 0 || x === 4) && z >= 0 && z <= 4 ? 'minecraft:oak_log' : 'minecraft:air');
  assert.deepEqual(treeFrom({ x: 0, y: 0, z: 0 }, 'minecraft:oak_log', cabin, (t) => t.includes('leaves')), []);
  assert.ok(isLog('minecraft:crimson_stem') && !isLog('minecraft:stripped_oak_log'));
});

test('Fortune (as for diamonds), beacons (pyramid levels, a Vibranium 3 × 3, doubled amplifiers), flight steering', () => {
  assert.equal(fortuneBonus(0), 0);
  assert.equal(fortuneBonus(3, () => 0.99), 3); assert.equal(fortuneBonus(3, () => 0.1), 0);
  const base = (lv) => (x, y, z) => (y < 10 && 10 - y <= lv && Math.abs(x) <= 10 - y && Math.abs(z) <= 10 - y ? ENDERITE_BLOCK : 'minecraft:air');
  assert.equal(pyramidLevels(0, 10, 0, base(4), ENDERITE_BLOCK), 4); assert.equal(pyramidLevels(0, 10, 0, base(2), ENDERITE_BLOCK), 2);
  assert.equal(threeByThree(0, 10, 0, (x, y) => (y === 9 ? VIBRANIUM_BLOCK : 'minecraft:air'), VIBRANIUM_BLOCK), true);
  assert.equal(threeByThree(0, 10, 0, (x, y) => (y === 9 && x < 1 ? VIBRANIUM_BLOCK : 'minecraft:air'), VIBRANIUM_BLOCK), false);
  assert.deepEqual([doubled(0), doubled(1)], [1, 3], 'I → II, II → IV');
  const north = { x: 0, y: 0, z: -1 };
  const ahead = flightVelocity({ x: 0, y: 1 }, north, false, false, false); assert.ok(ahead.z < 0 && Math.abs(ahead.x) < 1e-9);
  const right = flightVelocity({ x: -1, y: 0 }, north, false, false, false); assert.ok(right.x > 0, 'facing north, right (Bedrock\'s input: -x) is east');
  assert.ok(flightVelocity({ x: 1, y: 0 }, north, false, false, false).x < 0, 'and left west');
  assert.ok(flightVelocity({ x: 0, y: 0 }, north, true, false, false).y > 0 && flightVelocity({ x: 0, y: 0 }, north, false, true, false).y < 0);
  // Hovering stays put: no push at the held height, back down if drifted above it, up if below.
  assert.equal(flightVelocity({ x: 0, y: 0 }, north, false, false, false, 0).y, 0);
  assert.ok(flightVelocity({ x: 0, y: 0 }, north, false, false, false, -0.4).y < 0 && flightVelocity({ x: 0, y: 0 }, north, false, false, false, 0.4).y > 0);
  assert.ok(flightVelocity({ x: 0, y: 0 }, north, false, false, false, 0.1).y > 0, 'even a small drift pulled back (no slow sinking)'); assert.equal(flightVelocity({ x: 0, y: 0 }, north, false, false, false, 0.01).y, 0, 'there: still');
});

// ---------- the script, in a stand-in for Minecraft ----------

const fakeUrl = pathToFileURL(resolve(import.meta.dirname, 'helpers/fake-minecraft.js')).href;
register(`data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, n) { if (s.startsWith('@minecraft/')) return { url: ${JSON.stringify(fakeUrl)}, shortCircuit: true }; return n(s, c); }`)}`);
const mc = await import(fakeUrl);
await import(pathToFileURL(join(ROOT, 'BP/scripts/main.js')).href);
const { world, system, Dimension, Player, ItemStack, EnchantmentType } = mc;
let n = 0;
const fresh = (fill = 'minecraft:stone') => { world.players.length = 0; const d = new Dimension(`test-${n++}`, fill); return d; };
const breakIt = (p, dim, at, tool, type) => { dim.setBlock(at.x, at.y, at.z, 'minecraft:air'); world.afterEvents.playerBreakBlock.fire({ player: p, block: dim.getBlock(at), brokenBlockPermutation: { type: { id: type } }, itemStackBeforeBreak: tool }); };
const fortune = (lv) => { const it = new ItemStack(gear('enderite', 'pickaxe')); it.ench.push({ type: new EnchantmentType('fortune'), level: lv }); return it; };
const hurt = (p, cause, damage = 10) => { const ev = { hurtEntity: p, damageSource: { cause }, damage, cancel: false }; world.beforeEvents.entityHurt.fire(ev); return ev; };
const wearAll = (p, tier) => { p.gear.Head = new ItemStack(gear(tier, 'helmet')); p.gear.Chest = new ItemStack(gear(tier, 'chestplate')); p.gear.Legs = new ItemStack(gear(tier, 'leggings')); p.gear.Feet = new ItemStack(gear(tier, 'boots')); };

test('ores drop: Enderite ore a nugget for a pickaxe (nothing by hand), more with Fortune; Vibranium ore only for an Enderite-or-better pickaxe, more with Fortune', () => {
  const dim = fresh(); const p = new Player(dim, { x: 0, y: 0, z: 0 });
  breakIt(p, dim, { x: 1, y: 0, z: 0 }, new ItemStack('minecraft:iron_pickaxe'), ORES.enderite.block);
  breakIt(p, dim, { x: 2, y: 0, z: 0 }, undefined, ORES.enderite.block);
  assert.deepEqual(dim.items.map((d) => d.item.typeId), [id('enderite_nugget')]);
  let mostE = 0; for (let i = 0; i < 60; i++) { dim.items.length = 0; breakIt(p, dim, { x: 6, y: 0, z: 0 }, fortune(3), ORES.enderite.block); mostE = Math.max(mostE, dim.items[0].item.amount); }
  assert.ok(mostE > 1 && mostE <= 4, `Enderite with Fortune III: up to 4 nuggets (${mostE})`);
  dim.items.length = 0;
  breakIt(p, dim, { x: 3, y: 0, z: 0 }, new ItemStack('minecraft:netherite_pickaxe'), ORES.vibranium.block);
  assert.equal(dim.items.length, 0, 'a Netherite pickaxe gets nothing');
  breakIt(p, dim, { x: 4, y: 0, z: 0 }, new ItemStack(gear('enderite', 'pickaxe')), ORES.vibranium.block);
  assert.deepEqual(dim.items.map((d) => [d.item.typeId, d.item.amount]), [[id('raw_vibranium'), 1]]);
  let most = 0; for (let i = 0; i < 60; i++) { dim.items.length = 0; breakIt(p, dim, { x: 5, y: 0, z: 0 }, fortune(3), ORES.vibranium.block); most = Math.max(most, dim.items[0].item.amount); }
  assert.ok(most > 1 && most <= 4, `Fortune III: up to 4 (${most})`);
});

test('Doom Pickaxe: the 8 around the block mined too (stone, not bedrock); Doom Axe: the whole tree', () => {
  const dim = fresh(); const p = new Player(dim, { x: 0, y: 0, z: 0 }); p.view = { x: 1, y: 0, z: 0 };
  dim.setBlock(5, 1, 0, 'minecraft:bedrock');
  breakIt(p, dim, { x: 5, y: 0, z: 0 }, new ItemStack(gear('doom', 'pickaxe')), 'minecraft:stone');
  assert.equal(dim.commands.filter((c) => c.endsWith('air destroy')).length, 7, '8 around, less the bedrock');
  assert.equal(dim.typeAt(5, 1, 0), 'minecraft:bedrock');
  const forest = fresh('minecraft:air'); const q = new Player(forest, { x: 3, y: 0, z: 0 });
  for (let y = 0; y < 5; y++) forest.setBlock(0, y, 0, 'minecraft:birch_log');
  for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) forest.setBlock(x, 4, z, 'minecraft:birch_leaves');
  breakIt(q, forest, { x: 0, y: 0, z: 0 }, new ItemStack(gear('doom', 'axe')), 'minecraft:birch_log');
  assert.deepEqual([0, 1, 2, 3, 4].map((y) => forest.typeAt(0, y, 0)), Array(5).fill('minecraft:air'), 'felled');
  assert.equal(forest.typeAt(1, 4, 0), 'minecraft:birch_leaves', 'the leaves left to fall');
});

test('Doom Sword: Poison I for 10 s on a hit, Poison II on a critical (falling) one, and it sets them alight', () => {
  const dim = fresh(); const p = new Player(dim, { x: 0, y: 0, z: 0 }); p.hand = new ItemStack(gear('doom', 'sword'));
  const zombie = new Player(dim, { x: 1, y: 0, z: 0 });
  world.afterEvents.entityHitEntity.fire({ damagingEntity: p, hitEntity: zombie });
  assert.deepEqual(zombie.getEffect('poison'), { duration: 200, amplifier: 0 }); assert.equal(zombie.fire, 4);
  p.isOnGround = false; p.velocity = { x: 0, y: -0.4, z: 0 };
  world.afterEvents.entityHitEntity.fire({ damagingEntity: p, hitEntity: zombie });
  assert.equal(zombie.getEffect('poison').amplifier, 1);
});

test('damage: Enderite resists 15% more than Netherite would; Doom Boots stop fall damage; a full Vibranium suit is invincible', () => {
  const dim = fresh(); const p = new Player(dim, { x: 0, y: 0, z: 0 });
  wearAll(p, 'enderite'); system.tick(10);
  assert.ok(Math.abs(hurt(p, 'entityAttack').damage - 10 / 1.15) < 1e-9);
  assert.equal(hurt(p, 'starve').damage, 10, 'hunger isn\'t armor\'s');
  assert.equal(hurt(p, 'fall').cancel, false);
  p.gear.Feet = new ItemStack(gear('doom', 'boots')); system.tick(10);
  assert.equal(hurt(p, 'fall').cancel, true);
  wearAll(p, 'vibranium'); system.tick(10);
  assert.equal(hurt(p, 'entityExplosion').cancel, true); assert.equal(hurt(p, 'lava').cancel, true);
  assert.equal(hurt(p, 'void').cancel, false, 'the void still takes you');
});

test('Doom helmet: night vision; Doom leggings: +50% speed (back to normal off); Vibranium: a sea-lantern light where you stand', () => {
  const dim = fresh('minecraft:air'); const p = new Player(dim, { x: 0.5, y: 64, z: 0.5 });
  p.gear.Head = new ItemStack(gear('doom', 'helmet')); p.gear.Legs = new ItemStack(gear('doom', 'leggings')); system.tick(10);
  assert.ok(p.getEffect('night_vision')); assert.ok(Math.abs(p.movement.currentValue - 0.15) < 1e-9);
  p.gear.Legs = undefined; system.tick(10); assert.ok(Math.abs(p.movement.currentValue - 0.1) < 1e-9);
  p.hand = new ItemStack(gear('vibranium', 'sword')); system.tick(10);
  assert.equal(dim.typeAt(0, 65, 0), 'minecraft:light_block_15');
  p.location = { x: 5.5, y: 64, z: 0.5 }; system.tick(10);
  assert.equal(dim.typeAt(0, 65, 0), 'minecraft:air', 'the old light taken away'); assert.equal(dim.typeAt(5, 65, 0), 'minecraft:light_block_15');
  p.hand = undefined; system.tick(10); assert.equal(dim.typeAt(5, 65, 0), 'minecraft:air');
});

test('crafted: the Enderite Armored Elytra becomes a real elytra with a chestplate\'s plating (which tops up its durability); the Doom Bow a real bow with Infinity and Flame', () => {
  const dim = fresh(); const p = new Player(dim, { x: 0, y: 0, z: 0 });
  p.inv[0] = new ItemStack(ARMORED_ELYTRA); p.inv[1] = new ItemStack(DOOM_BOW); system.tick(10);
  const e = p.inv[0]; assert.equal(e.typeId, 'minecraft:elytra'); assert.match(e.nameTag, /Enderite Armored Elytra/);
  const plating = statsOf(TIERS[0]).armor.chestplate.durability; assert.equal(e.getDynamicProperty(`${NS}:plating`), plating);
  const b = p.inv[1]; assert.equal(b.typeId, 'minecraft:bow'); assert.deepEqual(b.ench.map((x) => x.type.id).sort(), ['flame', 'infinity']);
  // Worn and worn down while gliding: the plating mends it.
  p.gear.Chest = e; e.dur.damage = 40; system.tick(10);
  assert.equal(e.dur.damage, 0); assert.equal(e.getDynamicProperty(`${NS}:plating`), plating - 40);
  assert.ok(hurt(p, 'entityAttack').damage < 10 * (1 - 0.3), 'and it armors like a chestplate');
  // The Doom Bow's arrows poison.
  p.hand = b; const mob = new Player(dim, { x: 9, y: 0, z: 0 });
  world.afterEvents.projectileHitEntity.fire({ source: p, getEntityHit: () => ({ entity: mob }) });
  assert.deepEqual(mob.getEffect('poison'), { duration: 100, amplifier: 0 });
});

test('flight: with Doom\'s Cape, a double-tapped jump takes off; the stick steers, jump rises; sneaking on the ground lands; no fall damage meanwhile', () => {
  const dim = fresh('minecraft:air'); const p = new Player(dim, { x: 0, y: 70, z: 0 });
  p.gear.Chest = new ItemStack(DOOM_CAPE); system.tick(10);
  world.afterEvents.playerButtonInput.fire({ player: p, button: 'Jump', newButtonState: 'Pressed' }); system.tick(3);
  world.afterEvents.playerButtonInput.fire({ player: p, button: 'Jump', newButtonState: 'Pressed' });
  p.isOnGround = false; p.view = { x: 0, y: 0, z: -1 }; p.move = { x: 0, y: 1 }; p.buttons.Jump = 'Pressed'; system.tick(1);
  const v = p.knock.at(-1); assert.ok(v.z < 0 && v.y > 0, `forward and up: ${JSON.stringify(v)}`);
  assert.equal(hurt(p, 'fall').cancel, true);
  // Let go: held at the height you stopped at (drifted up, pulled back down; there, quite still), no levitation or slow falling.
  p.buttons.Jump = 'Released'; p.move = { x: 0, y: 0 }; for (let i = 0; i < 12; i++) system.tick(1);
  const k = p.knock.at(-1); assert.ok(Math.abs(k.x) < 0.01 && Math.abs(k.z) < 0.01 && Math.abs(k.y) < 0.05, `still: ${JSON.stringify(k)}`);
  assert.equal(p.effects.get('levitation'), undefined); assert.equal(p.effects.get('slow_falling'), undefined);
  p.location = { ...p.location, y: p.location.y + 0.6 }; for (let i = 0; i < 4; i++) system.tick(1); assert.ok(p.knock.at(-1).y < 0, 'drifted up: pulled back');
  p.addEffect('levitation', 80, { amplifier: 255 }); system.tick(1); assert.equal(p.effects.get('levitation'), undefined, 'an old hover effect taken off');
  p.buttons.Jump = 'Released'; p.buttons.Sneak = 'Pressed'; p.isOnGround = true; system.tick(1);
  const after = p.knock.length; system.tick(5); assert.equal(p.knock.length, after, 'landed: no more steering');
  assert.equal(p.effects.get('levitation'), undefined, 'landed: let go');
});

test('beacons: an Enderite pyramid doubles the chosen effect (Resistance II → IV); a 3 × 3 of Vibranium gives every top effect at 50 blocks', async () => {
  const dim = fresh('minecraft:air'); const p = new Player(dim, { x: 3, y: 64, z: 3 });
  dim.setBlock(0, 64, 0, 'minecraft:beacon');
  for (let l = 1; l <= 4; l++) for (let x = -l; x <= l; x++) for (let z = -l; z <= l; z++) dim.setBlock(x, 64 - l, z, ENDERITE_BLOCK);
  p.hand = new ItemStack('minecraft:iron_ingot', 3);
  const forms = mc.forms; const before = forms.length;
  world.beforeEvents.playerInteractWithBlock.fire({ player: p, block: dim.getBlock({ x: 0, y: 64, z: 0 }), isFirstEvent: true, cancel: false });
  const primary = forms[before]; primary.answer = primary.buttons.findIndex((b) => b.startsWith('Resistance'));
  await new Promise((r) => setTimeout(r, 30)); // (the first menu answered: the second asked)
  const secondary = forms[before + 1]; secondary.answer = 1; // a stronger primary
  await new Promise((r) => setTimeout(r, 40));
  assert.equal(p.hand.amount, 2, 'paid one ingot');
  system.tick(80);
  assert.equal(p.getEffect('resistance').amplifier, 3, 'Resistance II doubled: IV');
  // A Vibranium beacon: 3 × 3 of its blocks.
  const v = fresh('minecraft:air'); const q = new Player(v, { x: 40, y: 70, z: 0 });
  v.setBlock(0, 70, 0, 'minecraft:beacon'); for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) v.setBlock(x, 69, z, VIBRANIUM_BLOCK);
  system.tick(80);
  for (const [eff, amp] of [['haste', 1], ['strength', 1], ['resistance', 1], ['jump_boost', 1], ['regeneration', 0], ['speed', 1]]) assert.equal(q.getEffect(eff)?.amplifier, amp, eff);
});

test('the armor bar: a hidden title carrying each half-icon\'s tier, sent when it changes', () => {
  const dim = fresh(); const p = new Player(dim, { x: 0, y: 0, z: 0 });
  p.gear.Chest = new ItemStack(gear('doom', 'chestplate')); p.gear.Head = new ItemStack('minecraft:iron_helmet'); system.tick(10);
  assert.equal(p.titles.at(-1), `ENDARMOR:nnDDDDDDDD0000000000`);
  p.gear.Chest = undefined; p.gear.Head = undefined; system.tick(10);
  assert.equal(p.titles.at(-1), '', 'cleared: the game\'s own row back');
});
