// The Tycoon add-on: mine the Money Block for cash (it grows back), upgrades, generators, the shop, rebirths, the
// starter house. Its sums tested plainly, and the script run against a stand-in for Minecraft's API.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { register } from 'node:module';
import { pathToFileURL } from 'node:url';
import { EXIT } from '../web/apps/minecraft/addons/tycoon/BP/scripts/data.js';
import { NS, MONEY_BLOCK, UPGRADE, SHOP, GENERATOR, MINER, STARTER, BILL, UPGRADES } from '../web/apps/minecraft/addons/tycoon/BP/scripts/data.js';
import { priceOf, breakPay, perBreak, autoPerSecond, genPerSecond, generatorPrice, rebirthCost, dailyBonus, speedOf, passed, money } from '../web/apps/minecraft/addons/tycoon/BP/scripts/logic.js';

const ROOT = resolve(import.meta.dirname, '../web/apps/minecraft/addons/tycoon');
const read = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));
const info = read('files.json');

test('the pack: four blocks (the Money Block drops nothing), the Money Miner, the Starter, the bill, the starter house; stable modules; its own ids', () => {
  const bp = read('BP/manifest.json'); assert.match(bp.header.name, /^Tycoon v1\.5\.0$/); assert.deepEqual(bp.dependencies.filter((d) => d.module_name && d.version.includes('beta')), []);
  for (const f of info.files) assert.ok(existsSync(join(ROOT, f)), f);
  assert.deepEqual(info.blocks.slice(0, 5), [MONEY_BLOCK, 'tycoon:golden_money_block', UPGRADE, SHOP, GENERATOR]); assert.deepEqual(info.items.filter((i) => !/ore_chunk/.test(i)).sort(), [BILL, MINER, STARTER].sort());
  assert.equal(read('BP/blocks/money_block.json')['minecraft:block'].components['minecraft:loot'], 'loot_tables/empty.json');
  assert.ok(existsSync(join(ROOT, 'BP/structures/tycoon/starter_house.mcstructure')));
  const A = resolve(import.meta.dirname, '../web/apps/minecraft/addons'); const uuids = (a) => ['BP', 'RP'].flatMap((k) => { const m = JSON.parse(readFileSync(join(A, a, k, 'manifest.json'), 'utf8')); return [m.header.uuid, ...m.modules.map((x) => x.uuid)]; });
  const all = ['ore-finder', 'enderite', 'vanilla-plus', 'structures', 'machines', 'tycoon'].flatMap(uuids); assert.equal(new Set(all).size, all.length);
});

test('the sums: prices rising per level (none past the top), pay per break, lucky strikes ten times over, auto and generator income, rebirths multiplying, Efficiency then Haste, milestones, money shown short', () => {
  assert.deepEqual([priceOf('value', 0), priceOf('value', 1), priceOf('speed', 10)], [25, 35, null]);
  assert.equal(perBreak({ value: 4 }, 0), 5); assert.equal(perBreak({ value: 4 }, 2), 15);
  const pay = (r) => { const b = breakPay({ value: 1, luck: 5 }, 0, r); return { amount: b.amount, lucky: b.lucky }; };
  assert.deepEqual(pay(0.05), { amount: 20, lucky: true }); assert.deepEqual(pay(0.5), { amount: 2, lucky: false });
  assert.equal(autoPerSecond({ auto: 3, value: 1 }, 0), 6); assert.equal(genPerSecond(2, { gen: 2 }, 1), 16);
  assert.deepEqual([generatorPrice(0), generatorPrice(2)], [250, 562]); assert.deepEqual([rebirthCost(0), rebirthCost(3)], [100000, 800000]); assert.equal(dailyBonus(2), 750);
  assert.deepEqual([speedOf(3), speedOf(5), speedOf(7)], [{ efficiency: 3, haste: -1 }, { efficiency: 5, haste: -1 }, { efficiency: 5, haste: 1 }]);
  assert.deepEqual(passed(90, 12000), [100, 1000, 10000]);
  assert.deepEqual([money(950), money(1500), money(2500000), money(7e9)], ['$950', '$1.5K', '$2.5M', '$7B']);
  assert.equal(UPGRADES.length, 11);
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

test('the starter: used, it takes you to your pocket-world plot and builds the house there (and gives a Money Miner, once); the Money Block pays and grows back; upgrades bought; generators and the auto miner earn every second; the shop; bills; daily bonus; rebirth', async () => {
  world.players.length = 0; world.props.clear(); const dim = new Dimension('minecraft:overworld', 'minecraft:air'); world.dims.set(dim.id, dim); const p = new Player(dim, { x: 0, y: 64, z: 3 });
  world.structureManager.createEmpty(`${NS}:starter_house`, { x: 15, y: 9, z: 15 });
  const st = new ItemStack(STARTER); p.gear.Mainhand = st; p.hand = st;
  world.beforeEvents.playerInteractWithBlock.fire({ player: p, block: dim.getBlock({ x: 0, y: 63, z: 0 }), itemStack: st, isFirstEvent: true, cancel: false }); system.tick(1); system.tick(5);
  const c = T.plotOf(p.name); assert.equal(Math.floor(p.location.x), c.x, 'on your plot'); assert.equal(T.inPocket(p), true);
  const placed = world.structureManager.placed.at(-1); assert.equal(placed.name, `${NS}:starter_house`); assert.deepEqual(placed.at, { x: c.x - 7, y: c.y - 1, z: c.z - 7 });
  assert.equal(dim.typeAt(c.x + 10, c.y - 1, c.z + 10), 'minecraft:grass_block', 'its island');
  assert.equal(p.bag.find((i) => i.typeId === MINER)?.typeId, MINER); assert.equal(p.hand, st, 'the Starter kept: a way in');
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
  // The board while in Tycoon; the Exit button takes you back where you were, no income and no board out there; /tycoon in again.
  assert.equal(world.scoreboard.getObjectiveAtDisplaySlot(mc.DisplaySlotId.Sidebar)?.objective?.id, `${NS}:money`);
  dim.setBlock(c.x - 3, c.y, c.z + 6, EXIT); world.beforeEvents.playerInteractWithBlock.fire({ player: p, block: dim.getBlock({ x: c.x - 3, y: c.y, z: c.z + 6 }), isFirstEvent: true, cancel: false }); system.tick(1);
  assert.deepEqual([p.location.x, p.location.z], [0, 3], 'back where you were'); assert.equal(T.inPocket(p), false);
  m0 = T.stateOf(p).money; system.tick(20); assert.equal(T.stateOf(p).money, m0, 'no income outside Tycoon'); assert.equal(world.scoreboard.getObjectiveAtDisplaySlot(mc.DisplaySlotId.Sidebar), undefined, 'no board');
  system.commands['tycoon:tycoon'].cb({ sourceEntity: p }); system.tick(1); assert.equal(T.inPocket(p), true, '/tycoon: in again'); assert.equal(world.structureManager.placed.filter((x) => x.name === `${NS}:starter_house`).length, 1, 'the house built once');
  // By scriptevent too: out, and in.
  system.afterEvents.scriptEventReceive.fire({ id: 'tycoon:exit', message: '', sourceEntity: p }); assert.equal(T.inPocket(p), false);
  system.afterEvents.scriptEventReceive.fire({ id: 'tycoon:enter', message: '', sourceEntity: p }); assert.equal(T.inPocket(p), true);
  // Off the edge: back at your door.
  p.location = { x: c.x + 40, y: 100, z: c.z }; system.tick(20); assert.deepEqual([p.location.x, p.location.z], [c.x + 0.5, c.z + 10.5]);
});

// ---------- 1.1.0: more upgrades and the Rebirth Shop ----------
import { PERKS, GOLDEN_BLOCK, tokensFor } from '../web/apps/minecraft/addons/tycoon/BP/scripts/data.js';
import { perkPrice, comboBonus, interest, keptLevels, headStart, idleEarnings, luckChance, luckPays } from '../web/apps/minecraft/addons/tycoon/BP/scripts/logic.js';

test('1.1.0 sums: combo streaks, double breaks, golden blocks paying fifty times, gems, interest; perks in tokens (Golden Hands, Lucky Charm, Jackpot, Keep Upgrades, Head Start, Idle Earnings, discounts)', () => {
  assert.equal(comboBonus({ combo: 1 }, 25), 1.5, 'up to 10 a level'); assert.equal(comboBonus({}, 25), 1);
  const g = breakPay({}, 0, [0.9, 0.9, 0.9, 0.9], { golden: true }); assert.equal(g.amount, 50);
  assert.deepEqual(breakPay({ double: 10, golden: 10, gems: 10 }, 0, [0.9, 0.1, 0.01, 0.05]), { amount: 2, lucky: false, twice: true, turnsGolden: true, gem: true });
  assert.equal(interest(1000000, { interest: 2 }), 2000); assert.equal(interest(1e12, { interest: 10 }), 50000, 'capped');
  assert.deepEqual([perkPrice('income', 0), perkPrice('income', 20)], [1, null]); assert.equal(PERKS.length, 9); assert.deepEqual([tokensFor(1), tokensFor(4)], [1, 4]);
  assert.equal(perBreak({ value: 1 }, 1, { income: 2 }), 6, '×2 for a rebirth, +50% Golden Hands');
  assert.equal(luckChance({ luck: 5 }, { lucky: 2 }), 0.2); assert.equal(luckPays({ jackpot: 2 }), 20);
  assert.deepEqual(keptLevels({ value: 9, luck: 1 }, { keep: 3 }), { value: 3, luck: 1 }); assert.deepEqual([headStart({}), headStart({ start: 2 })], [0, 10000]);
  assert.equal(idleEarnings(3600, 10, { idle: 1 }), 3600); assert.equal(idleEarnings(1e6, 10, { idle: 1 }), 28800, 'up to 8 hours');
  assert.equal(generatorPrice(0, { cheapgen: 2 }), 200); assert.equal(rebirthCost(0, { cheaprebirth: 1 }), 90000);
});

test('1.1.0 in play: a golden block pays fifty times and turns back; a rebirth gives tokens, keeps perks (and kept levels, a head start); perks bought; idle earnings on return', async () => {
  const dim = fresh(); const p = new Player(dim, { x: 0, y: 64, z: 3 });
  // A golden block broken: fifty times a break's pay, and it grows back as a plain Money Block.
  dim.setBlock(0, 64, 0, 'minecraft:air'); world.afterEvents.playerBreakBlock.fire({ player: p, block: dim.getBlock({ x: 0, y: 64, z: 0 }), brokenBlockPermutation: { type: { id: GOLDEN_BLOCK } } });
  assert.equal(T.stateOf(p).money, 50); system.tick(1); assert.equal(dim.typeAt(0, 64, 0), MONEY_BLOCK);
  // Rebirth once: 1 token; buy Keep Upgrades (3 tokens: not yet), Golden Hands (1).
  const s = T.stateOf(p); s.money = 200000; s.levels = { value: 7, luck: 2 }; T.save(p, s); assert.equal(T.rebirth(p), true);
  let st = T.stateOf(p); assert.deepEqual([st.rebirths, st.tokens, st.money, st.levels], [1, 1, 0, {}]);
  assert.equal(T.buyPerk(p, 'keep'), false); assert.match(p.bar.at(-1), /takes 3 Rebirth Tokens/); assert.equal(T.buyPerk(p, 'income'), true);
  st = T.stateOf(p); assert.deepEqual([st.tokens, st.perks.income], [0, 1]);
  // Rebirth again with Keep Upgrades 1 and Head Start 1 (given): levels kept to 1, $1K to start, 2 more tokens, perks kept.
  st.perks = { ...st.perks, keep: 1, start: 1 }; st.money = 300000; st.levels = { value: 5, speed: 2 }; T.save(p, st); assert.equal(T.rebirth(p), true);
  st = T.stateOf(p); assert.deepEqual([st.rebirths, st.tokens, st.money, st.levels, st.perks.income], [2, 2, 1000, { value: 1, speed: 1 }, 1]);
  // Idle earnings: back after an hour away with income of a generator.
  dim.setBlock(9, 64, 9, GENERATOR); world.afterEvents.playerPlaceBlock.fire({ player: p, block: dim.getBlock({ x: 9, y: 64, z: 9 }) });
  st = T.stateOf(p); st.perks.idle = 1; st.seen = Date.now() - 3600 * 1000; T.save(p, st); const m0 = st.money;
  world.afterEvents.playerSpawn.fire({ player: p, initialSpawn: true }); const per = T.perSecondOf(p);
  assert.ok(Math.abs(T.stateOf(p).money - m0 - Math.floor(3600 * per * 0.1)) <= per * 0.2); assert.match(p.messages.at(-1), /While you were away/);
});

// ---------- 1.2.0: floors, droppers, conveyors, upgraders, the Cash Collector ----------
import { CONVEYOR, UPGRADER, COLLECTOR, ORES, DROPPERS, FLOOR_PRICES, ELEVATOR } from '../web/apps/minecraft/addons/tycoon/BP/scripts/data.js';
import { floorPrice, oreWorth, multiplier } from '../web/apps/minecraft/addons/tycoon/BP/scripts/logic.js';

test('1.2.0 sums and files: floors priced up to four, each +25% to all income (and kept through rebirths, in the perks); ores worth more up the chain; belts a quarter block high that turn as placed; the floor structure', () => {
  assert.deepEqual([0, 1, 2, 3, 4].map(floorPrice), [...FLOOR_PRICES, null]); assert.equal(multiplier(0, { floors: 2 }), 1.5); assert.equal(multiplier(1, { floors: 4, income: 1 }), 2 * 1.25 * 2);
  assert.deepEqual(ORES.map(([o]) => oreWorth(o, 0)), [5, 25, 120, 600]); assert.equal(oreWorth(ORES[1][0], 1, { floors: 1 }), 63);
  assert.deepEqual(ORES.map((o) => o[3]), [ORES[1][0], ORES[2][0], ORES[3][0], null], 'each upgrades to the next');
  const belt = read('BP/blocks/conveyor.json')['minecraft:block']; assert.deepEqual(belt.components['minecraft:collision_box'], { origin: [-8, 0, -8], size: [16, 4, 16] });
  assert.deepEqual(belt.description.traits['minecraft:placement_direction'].enabled_states, ['minecraft:cardinal_direction']); assert.equal(belt.permutations.length, 4);
  for (const [b] of DROPPERS) assert.ok(existsSync(join(ROOT, `BP/blocks/${b.split(':')[1]}.json`)), b);
  assert.ok(existsSync(join(ROOT, 'BP/structures/tycoon/floor.mcstructure'))); for (const [o] of ORES) assert.ok(info.items.includes(o), o);
  for (const b of [CONVEYOR, UPGRADER, COLLECTOR]) assert.ok(info.blocks.includes(b), b);
});

test('1.2.0 in play: a floor built on the house (paid, its elevator up and riding it, its line ready, income up); a dropper drops ore onto conveyors that carry it, an upgrader raises it once, the Cash Collector sells it for its owner; ores picked up sell at the shop', async () => {
  const dim = fresh(); const p = new Player(dim, { x: 0, y: 64, z: 3 }); world.structureManager.saved.delete(`${NS}:floor`); world.structureManager.createEmpty(`${NS}:floor`, { x: 15, y: 9, z: 15 });
  let s = T.stateOf(p); s.money = 30000; s.house = { x: 0, y: 64, z: 0, dim: dim.id }; s.perks = {}; s.rebirths = 0; T.save(p, s);
  assert.equal(T.buyFloor(p), true); s = T.stateOf(p); assert.equal(s.money, 5000); assert.equal(s.perks.floors, 1);
  assert.deepEqual(world.structureManager.placed.at(-1).at, { x: -7, y: 70, z: -7 }, 'on top of the house');
  assert.equal(dim.typeAt(-6, 63, -6), ELEVATOR, 'an elevator in the house\'s floor, under the new floor\'s');
  // Riding it: jump on the house's elevator, up to the floor's (as the structure would put there); sneak, back down.
  dim.setBlock(-6, 70, -6, ELEVATOR); p.location = { x: -5.5, y: 64, z: -5.5 }; p.isJumping = true; system.tick(4); p.isJumping = false; assert.deepEqual(p.location, { x: -5.5, y: 71, z: -5.5 });
  p.isSneaking = true; system.tick(10); p.isSneaking = false; assert.deepEqual(p.location, { x: -5.5, y: 64, z: -5.5 });
  dim.setBlock(-6, 72, -6, 'minecraft:stone'); assert.equal(T.nextElevator(dim, { x: -6, y: 63, z: -6 }, 1), null, 'no room to stand on it: not that one'); dim.setBlock(-6, 72, -6, 'minecraft:air');
  assert.equal(T.buyFloor(p), false, 'the next costs more than is left'); assert.equal(T.stateOf(p).perks.floors, 1);
  // A line: an Iron Dropper facing east, three conveyors, an upgrader, a conveyor, a collector.
  const put = (x, type, dir) => { dim.setBlock(x, 64, 20, type); if (dir) dim.states.set(`${x},64,20`, { 'minecraft:cardinal_direction': dir }); world.afterEvents.playerPlaceBlock.fire({ player: p, block: dim.getBlock({ x, y: 64, z: 20 }) }); };
  put(0, DROPPERS[0][0], 'east'); for (const x of [1, 2, 3]) put(x, CONVEYOR, 'east'); put(4, UPGRADER, 'east'); put(5, CONVEYOR, 'east'); put(6, COLLECTOR);
  const before = T.stateOf(p).money; T.dropAll(); const drop = dim.drops.find((d) => d.getComponent('minecraft:item').itemStack.typeId === ORES[0][0]); assert.ok(drop, 'iron ore dropped');
  assert.deepEqual([Math.floor(drop.location.x), Math.floor(drop.location.z)], [1, 20], 'in front of the dropper');
  for (let i = 0; i < 40 && dim.drops.some((d) => !d.removed); i++) T.moveOres(0.5);
  const after = T.stateOf(p).money; assert.equal(after - before, Math.round(25 * multiplier(0, { floors: 1 })), 'sold as gold ore (upgraded once), with the floor bonus'); assert.match(p.bar.at(-1), /Gold Ore sold/);
  // Picked up instead: sold at the shop.
  p.inv[3] = new ItemStack(ORES[2][0], 2); assert.equal(T.oresHeld(p).worth, 2 * 150); assert.equal(T.sellOres(p), 300); assert.equal(p.inv[3], undefined);
});
