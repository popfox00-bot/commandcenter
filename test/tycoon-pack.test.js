// The Tycoon add-on: mine the Money Block for cash (it grows back), upgrades, generators, the shop, rebirths, the
// starter house. Its sums tested plainly, and the script run against a stand-in for Minecraft's API.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { register } from 'node:module';
import { pathToFileURL } from 'node:url';
import { NS, MONEY_BLOCK, UPGRADE, SHOP, GENERATOR, MINER, STARTER, BILL, UPGRADES } from '../web/apps/minecraft/addons/tycoon/BP/scripts/data.js';
import { priceOf, breakPay, perBreak, autoPerSecond, genPerSecond, generatorPrice, rebirthCost, dailyBonus, speedOf, passed, money } from '../web/apps/minecraft/addons/tycoon/BP/scripts/logic.js';

const ROOT = resolve(import.meta.dirname, '../web/apps/minecraft/addons/tycoon');
const read = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));
const info = read('files.json');

test('the pack: four blocks (the Money Block drops nothing), the Money Miner, the Starter, the bill, the starter house; stable modules; its own ids', () => {
  const bp = read('BP/manifest.json'); assert.match(bp.header.name, /^Tycoon v1\.0\.0$/); assert.deepEqual(bp.dependencies.filter((d) => d.module_name && d.version.includes('beta')), []);
  for (const f of info.files) assert.ok(existsSync(join(ROOT, f)), f);
  assert.deepEqual(info.blocks, [MONEY_BLOCK, UPGRADE, SHOP, GENERATOR]); assert.deepEqual(info.items.sort(), [BILL, MINER, STARTER].sort());
  assert.equal(read('BP/blocks/money_block.json')['minecraft:block'].components['minecraft:loot'], 'loot_tables/empty.json');
  assert.ok(existsSync(join(ROOT, 'BP/structures/tycoon/starter_house.mcstructure')));
  const A = resolve(import.meta.dirname, '../web/apps/minecraft/addons'); const uuids = (a) => ['BP', 'RP'].flatMap((k) => { const m = JSON.parse(readFileSync(join(A, a, k, 'manifest.json'), 'utf8')); return [m.header.uuid, ...m.modules.map((x) => x.uuid)]; });
  const all = ['ore-finder', 'enderite', 'vanilla-plus', 'structures', 'machines', 'tycoon'].flatMap(uuids); assert.equal(new Set(all).size, all.length);
});

test('the sums: prices rising per level (none past the top), pay per break, lucky strikes ten times over, auto and generator income, rebirths multiplying, Efficiency then Haste, milestones, money shown short', () => {
  assert.deepEqual([priceOf('value', 0), priceOf('value', 1), priceOf('speed', 10)], [25, 35, null]);
  assert.equal(perBreak({ value: 4 }, 0), 5); assert.equal(perBreak({ value: 4 }, 2), 15);
  assert.deepEqual(breakPay({ value: 1, luck: 5 }, 0, 0.05), { amount: 20, lucky: true }); assert.deepEqual(breakPay({ value: 1, luck: 5 }, 0, 0.5), { amount: 2, lucky: false });
  assert.equal(autoPerSecond({ auto: 3, value: 1 }, 0), 6); assert.equal(genPerSecond(2, { gen: 2 }, 1), 16);
  assert.deepEqual([generatorPrice(0), generatorPrice(2)], [250, 562]); assert.deepEqual([rebirthCost(0), rebirthCost(3)], [100000, 800000]); assert.equal(dailyBonus(2), 750);
  assert.deepEqual([speedOf(3), speedOf(5), speedOf(7)], [{ efficiency: 3, haste: -1 }, { efficiency: 5, haste: -1 }, { efficiency: 5, haste: 1 }]);
  assert.deepEqual(passed(90, 12000), [100, 1000, 10000]);
  assert.deepEqual([money(950), money(1500), money(2500000), money(7e9)], ['$950', '$1.5K', '$2.5M', '$7B']);
  assert.equal(UPGRADES.length, 5);
});

// ---------- in a stand-in for Minecraft ----------
const fakeUrl = pathToFileURL(resolve(import.meta.dirname, 'helpers/fake-minecraft.js')).href;
register(`data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, n) { if (s.startsWith('@minecraft/')) return { url: ${JSON.stringify(fakeUrl)}, shortCircuit: true }; return n(s, c); }`)}`);
const mc = await import(fakeUrl);
const T = await import(pathToFileURL(join(ROOT, 'BP/scripts/main.js')).href);
const { world, system, Dimension, Player, ItemStack, forms } = mc;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let n = 0; const fresh = () => { world.players.length = 0; world.props.clear(); return new Dimension(`ty-${n++}`, 'minecraft:air'); };
const mine = (p, dim, at) => { dim.setBlock(at.x, at.y, at.z, 'minecraft:air'); world.afterEvents.playerBreakBlock.fire({ player: p, block: dim.getBlock(at), brokenBlockPermutation: { type: { id: MONEY_BLOCK } } }); };

test('the starter: used on the ground it builds the house (and gives a Money Miner, once); the Money Block pays and grows back; upgrades bought; generators and the auto miner earn every second; the shop; bills; daily bonus; rebirth', async () => {
  const dim = fresh(); const p = new Player(dim, { x: 0, y: 64, z: 3 });
  world.structureManager.createEmpty(`${NS}:starter_house`, { x: 15, y: 9, z: 15 });
  const st = new ItemStack(STARTER); p.gear.Mainhand = st; p.hand = st;
  world.beforeEvents.playerInteractWithBlock.fire({ player: p, block: dim.getBlock({ x: 0, y: 63, z: 0 }), itemStack: st, isFirstEvent: true, cancel: false });
  const placed = world.structureManager.placed.at(-1); assert.equal(placed.name, `${NS}:starter_house`); assert.deepEqual(placed.at, { x: -7, y: 63, z: -7 });
  assert.equal(p.bag.find((i) => i.typeId === MINER)?.typeId, MINER); assert.equal(p.hand, undefined, 'used up in Survival');
  // Mining: $1, the block back a tick later.
  mine(p, dim, { x: 0, y: 64, z: 0 }); assert.equal(T.stateOf(p).money, 1); system.tick(1); assert.equal(dim.typeAt(0, 64, 0), MONEY_BLOCK);
  // Rich enough for an upgrade: Cash per Break level 1 ($25), then $2 a break.
  const s = T.stateOf(p); s.money = 1000; T.save(p, s);
  assert.equal(T.buyUpgrade(p, 'value'), true); assert.equal(T.stateOf(p).money, 975); mine(p, dim, { x: 0, y: 64, z: 0 }); assert.equal(T.stateOf(p).money, 977);
  // Speed: the Money Miner gets Efficiency.
  p.inv[0] = new ItemStack(MINER); assert.equal(T.buyUpgrade(p, 'speed'), true); assert.deepEqual(p.inv[0].getLore(), ['§7Speed level 1', '§8Upgrade it at an Upgrade Station']);
  // A generator placed: $2 a second; the auto miner: a break's worth a second.
  dim.setBlock(5, 64, 5, GENERATOR); world.afterEvents.playerPlaceBlock.fire({ player: p, block: dim.getBlock({ x: 5, y: 64, z: 5 }) }); assert.equal(T.gensOwned(p.name), 1);
  let m0 = T.stateOf(p).money; system.tick(20); assert.equal(T.stateOf(p).money - m0, 2);
  assert.equal(T.buyUpgrade(p, 'auto'), true); m0 = T.stateOf(p).money; system.tick(20); assert.equal(T.stateOf(p).money - m0, 2 + 2);
  // The shop: a diamond; a generator's price rises with each owned; too dear says so.
  assert.equal(T.buy(p, 'minecraft:diamond', 500, 1, 'Diamond'), true); assert.equal(p.bag.at(-1).typeId, 'minecraft:diamond');
  assert.equal(T.buy(p, 'minecraft:beacon', 100000, 1, 'Beacon'), false); assert.match(p.bar.at(-1), /You need \$100K/);
  // Through the station's menu: daily bonus once a day.
  dim.setBlock(2, 64, 2, UPGRADE); world.beforeEvents.playerInteractWithBlock.fire({ player: p, block: dim.getBlock({ x: 2, y: 64, z: 2 }), isFirstEvent: true, cancel: false }); await wait(5);
  const menu = forms.at(-1); assert.match(menu.b, /Money: §a\$\d+/); const daily = menu.buttons.findIndex((b) => /Daily bonus/.test(b)); m0 = T.stateOf(p).money; menu.answer = daily; await wait(30);
  assert.equal(T.stateOf(p).money - m0, 250); assert.equal(T.claimDaily(p), false, 'once a day');
  // Bills: withdrawn from the shop, used to put back.
  const bill = new ItemStack(BILL, 3); p.gear.Mainhand = bill; p.hand = bill; m0 = T.stateOf(p).money; world.afterEvents.itemUse.fire({ source: p, itemStack: bill }); assert.equal(T.stateOf(p).money - m0, 300);
  // Rebirth: too poor, then rich; money and upgrades reset, ×2 after.
  assert.equal(T.rebirth(p), false); const r = T.stateOf(p); r.money = 150000; T.save(p, r); assert.equal(T.rebirth(p), true);
  const after = T.stateOf(p); assert.deepEqual([after.money, after.rebirths, after.levels], [0, 1, {}]); mine(p, dim, { x: 0, y: 64, z: 0 }); assert.equal(T.stateOf(p).money, 2);
  // Milestones: passing $100 in all is announced.
  assert.ok(T.stateOf(p).total >= 100);
});
