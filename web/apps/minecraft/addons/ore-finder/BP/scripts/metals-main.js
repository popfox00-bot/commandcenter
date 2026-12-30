// Mining Plus: the metals in the game (Minecraft Bedrock, Script API).
//
// Ores give their drops by script (the right pickaxe or better, Fortune, Silk Touch), also when another pack's vein
// miner or hammer breaks them (it sends 'cc:mined'). Emerald and Titanium gear get their enchantments by themselves.
// Full suits keep their effects up (Emerald: Luck and Hero of the Village; Platinum: Regeneration; Tungsten: Fire
// Resistance; Titanium: Speed). Enderite boots: slow falling; the Enderite sword can blink what it hits away. An
// armored elytra (Enderite, Titanium) is a real elytra that also carries its chestplate's armor. Every Mining Plus
// armor piece cuts damage by its tier's share (custom armor has no toughness, so this stands in for it, and makes
// Tungsten and Titanium the strongest). A beacon on a pyramid of Enderite blocks doubles its effect.
// 5.17: Platinum regenerates only at or below half health; Platinum boots pull dropped items to you and the helmet lights
// the way, the Tungsten pickaxe smelts what it mines (each switched by sneaking and using it while held); Tungsten and
// Titanium hammers and excavators take a 3 × 3; tiered bows add arrow damage and speed; tiered shields are real shields
// whose metal plating mends them as they wear (5.19).
import { world, system, ItemStack, EquipmentSlot, EnchantmentType, BlockVolume } from '@minecraft/server';
import { ActionFormData } from '@minecraft/server-ui';
import { UI, effectIcon } from './cc-guide.js';
import { NS, id, gear, ARMOR, SLOT_OF, TIERS, POWERS, ORE_BLOCKS, ARMORED_ELYTRA, ELYTRA_TIERS, BEACON_POWERS, ENDERITE_BLOCK, statsOf, tierIdOf, suitOf, fullSet, damageFactor, oreDrops, autoEnchants, pyramidLevels, doubled, blinkSpots, rangedOf, smeltOf, square, UNBREAKABLE, SWITCHES, bowBonus, TIER_COLOR, VANILLA_BOW, RANGED, ORES, GEODE, geodeRoll, knownGeode, bowMetalOf, isBow, bowId } from './metals.js';

const K = (s) => `${NS}:${s}`;
const ARMORED = K('armored'); // (an elytra's dynamic property: the tier whose chestplate it carries)
const ARMOR_CAUSES = new Set(['entityAttack', 'projectile', 'entityExplosion', 'blockExplosion', 'contact', 'fireworks', 'thorns', 'maceSmash', 'fallingBlock', 'anvil', 'lightning', 'ramAttack', 'sonicBoom']);
const eq = (p) => p.getComponent('minecraft:equippable');
const get = (p, slot) => { try { return eq(p)?.getEquipment(slot); } catch { return undefined; } };
const put = (p, slot, item) => { try { eq(p)?.setEquipment(slot, item); } catch { /* gone */ } };
const say = (p, text) => { try { p.onScreenDisplay.setActionBar(text); } catch { /* gone */ } };
const level = (item, ench) => { try { return item?.getComponent('minecraft:enchantable')?.getEnchantment(ench)?.level ?? 0; } catch { return 0; } };

// ---------- ores ----------

function dropAt(dim, loc, drops) { for (const [what, n] of drops) { try { dim.spawnItem(new ItemStack(what, n), { x: loc.x + 0.5, y: loc.y + 0.5, z: loc.z + 0.5 }); } catch { /* unloaded */ } } }
const tooWeak = new Map(); // (one warning a while)
/** A hammer mines as its tier's pickaxe, an excavator as its shovel (for ore drops). */
const asTool = (typeId) => (typeId?.endsWith('_hammer') ? typeId.replace(/_hammer$/, '_pickaxe') : typeId);
const off = (it) => { try { return !!it?.getDynamicProperty(K('off')); } catch { return false; } };
/** The held item's wear: `n` uses, Unbreaking spared; broken when used up. → the item, or undefined if it broke. */
function wearItem(p, slot, n) {
  const it = get(p, slot); const d = it?.getComponent('minecraft:durability'); if (!d || n <= 0) return it;
  const ub = level(it, 'unbreaking'); let take = 0; for (let i = 0; i < n; i++) if (Math.random() < 1 / (ub + 1)) take++;
  if (d.damage + take >= d.maxDurability) { put(p, slot, undefined); try { p.playSound('random.break'); } catch { /* gone */ } return undefined; }
  d.damage += take; put(p, slot, it); return it;
}
world.afterEvents.playerBreakBlock.subscribe(({ player: p, block, brokenBlockPermutation, itemStackBeforeBreak: tool }) => {
  const type = brokenBlockPermutation.type.id; if (!ORE_BLOCKS.includes(type)) return;
  const drops = oreDrops(type, asTool(tool?.typeId), { fortune: level(tool, 'fortune'), silk: level(tool, 'silk_touch') > 0 });
  if (drops?.length) dropAt(block.dimension, block.location, drops);
  else if (drops && (tooWeak.get(p.id) ?? -999) < system.currentTick - 100) { tooWeak.set(p.id, system.currentTick); say(p, '§7That ore needs a stronger pickaxe'); }
});
// (Another pack broke one: Vanilla Plus's vein miner or hammer. message: { dim, x, y, z, type, tool, fortune, silk })
system.afterEvents.scriptEventReceive.subscribe(({ id: ev, message }) => {
  if (ev !== 'cc:mined') return;
  let m; try { m = JSON.parse(message); } catch { return; }
  if (!ORE_BLOCKS.includes(m.type)) return;
  const drops = oreDrops(m.type, m.tool, { fortune: m.fortune ?? 0, silk: !!m.silk });
  if (drops?.length) { try { dropAt(world.getDimension(m.dim), m, drops); } catch { /* gone */ } }
});

// ---------- gear: auto-enchantments, crafted elytras made real ----------

const kindOf = (typeId) => { const t = tierIdOf(typeId); if (!t) return null; return typeId.slice(`${NS}:${t}_`.length); };
/** Its tier's enchantments put on (or raised to) the level they should be. → changed? */
function enchantUp(it) {
  const t = tierIdOf(it?.typeId); if (!t) return false; const want = autoEnchants(t, kindOf(it.typeId)); if (!want.length) return false;
  const en = it.getComponent('minecraft:enchantable'); if (!en) return false; let changed = false;
  for (const [name, lv] of want) {
    try { if ((en.getEnchantment(name)?.level ?? 0) >= lv) continue; en.removeEnchantment(name); } catch { /* not there */ }
    try { en.addEnchantment({ type: new EnchantmentType(name), level: lv }); changed = true; } catch { /* a clashing one (Silk Touch, Fire Protection…): left as it is */ }
  }
  return changed;
}
function elytraLore(it, tier) { const s = statsOf(TIERS.find((t) => t.id === tier)); it.setLore([`§7${TIERS.find((t) => t.id === tier).name} chestplate armor: ${s.armor.chestplate.protection} protection`, '§7Glides as an elytra']); }
/**
 * Crafted metal bows and shields become Minecraft's own bow and shield (so they draw and block with the real
 * animations), named in their metal's colour, carrying the metal's extra durability as plating that mends them as
 * they wear; a bow's tier (its arrows' extra damage and speed) goes with it. Enchantments come along.
 */
const VANILLA_SHIELD = 336;
const BASE = { bow: VANILLA_BOW, shield: VANILLA_SHIELD };
const TIER_KEY = { bow: K('bow'), shield: K('shield') };
const rangedR = (tier) => RANGED.find((r) => r.id === tier);
function realRanged(kind, r, from) {
  const it = new ItemStack(`minecraft:${kind}`, 1); it.nameTag = `§r${TIER_COLOR[r.id] ?? ''}${r.name} ${kind === 'bow' ? 'Bow' : 'Shield'}`;
  it.setDynamicProperty(TIER_KEY[kind], r.id); it.setDynamicProperty(K('plating'), Math.max(0, (kind === 'bow' ? r.bow[0] : r.shield) - BASE[kind]));
  const en = it.getComponent('minecraft:enchantable');
  try { for (const e of from?.getComponent('minecraft:enchantable')?.getEnchantments?.() ?? []) { try { en?.addEnchantment(e); } catch { /* not for this */ } } } catch { /* none */ }
  if (tierIdOf(gear(r.id, 'sword'))) for (const [name, lv] of autoEnchants(r.id, kind)) { try { if ((en?.getEnchantment(name)?.level ?? 0) < lv) { try { en.removeEnchantment(name); } catch { /* none */ } en.addEnchantment({ type: new EnchantmentType(name), level: lv }); } } catch { /* clashes */ } }
  rangedLore(it, kind, r); return it;
}
const realBow = (r, from) => realRanged('bow', r, from);
function rangedLore(it, kind, r) {
  const full = Math.max(0, (kind === 'bow' ? r.bow[0] : r.shield) - BASE[kind]);
  try { it.setLore([`${TIER_COLOR[r.id] ?? '§7'}${r.name} tier${kind === 'bow' ? `: arrows ×${r.bow[1]} damage, ×${r.bow[2]} speed` : ''}`, `§7Plating: ${it.getDynamicProperty(K('plating')) ?? 0}/${full} (mends it as it wears)`]); } catch { /* left */ }
}
/** A metal bow or shield held, worn down: its plating mends it. */
function rangedPlating(p) {
  for (const slot of [EquipmentSlot.Offhand, EquipmentSlot.Mainhand]) {
    const it = get(p, slot); const kind = it?.typeId === 'minecraft:shield' ? 'shield' : it?.typeId === 'minecraft:bow' ? 'bow' : null; if (!kind) continue;
    const r = rangedR(it.getDynamicProperty(TIER_KEY[kind])); if (!r) continue;
    const d = it.getComponent('minecraft:durability'); const left = Number(it.getDynamicProperty(K('plating')) ?? 0);
    if (!d || d.damage <= 0 || left <= 0) continue;
    const take = Math.min(d.damage, left); d.damage -= take; it.setDynamicProperty(K('plating'), left - take); rangedLore(it, kind, r); put(p, slot, it);
  }
}
function tidyInventory(p) {
  const inv = p.getComponent('minecraft:inventory')?.container; if (!inv) return;
  for (let i = 0; i < inv.size; i++) {
    const it = inv.getItem(i); if (!it) continue;
    const tier = ELYTRA_TIERS.find((t) => it.typeId === ARMORED_ELYTRA(t));
    if (tier) {
      const e = new ItemStack('minecraft:elytra', 1); e.nameTag = `§d${TIERS.find((t) => t.id === tier).name} Armored Elytra`;
      e.setDynamicProperty(ARMORED, tier); elytraLore(e, tier);
      try { e.getComponent('minecraft:enchantable')?.addEnchantment({ type: new EnchantmentType('unbreaking'), level: tier === 'titanium' ? 3 : 2 }); } catch { /* left */ }
      inv.setItem(i, e); continue;
    }
    const sh = rangedOf(it.typeId);
    if (sh) { inv.setItem(i, realRanged(sh.kind, sh.r, it)); continue; } // (crafted, smithed or upgraded: made real)
    if (enchantUp(it)) inv.setItem(i, it);
  }
  for (const piece of ARMOR) { const slot = EquipmentSlot[SLOT_OF[piece]]; const it = get(p, slot); if (it && enchantUp(it)) put(p, slot, it); }
  const off = get(p, EquipmentSlot.Offhand); if (off && enchantUp(off)) put(p, EquipmentSlot.Offhand, off);
}

// ---------- what's worn: damage, effects, boots ----------

function wornOf(p) {
  const worn = {};
  for (const piece of ARMOR) {
    const it = get(p, EquipmentSlot[SLOT_OF[piece]]); if (!it) continue;
    const tier = piece === 'chestplate' && it.typeId === 'minecraft:elytra' ? it.getDynamicProperty(ARMORED) : null;
    worn[piece] = tier ? `elytra:${tier}` : it.typeId;
  }
  return worn;
}
const state = new Map(); // player id → { suit, set, effects: [names we keep up] }
world.beforeEvents.entityHurt.subscribe((ev) => {
  const p = ev.hurtEntity; if (p.typeId !== 'minecraft:player') return;
  const st = state.get(p.id); if (!st?.suit.length || !ARMOR_CAUSES.has(ev.damageSource.cause)) return;
  ev.damage *= damageFactor(st.suit);
});
// (A hit with an Enderite sword: 1 in 4, the one hit blinks a few blocks away, as an enderman does.)
world.afterEvents.entityHitEntity.subscribe(({ damagingEntity: p, hitEntity: e }) => {
  if (p?.typeId !== 'minecraft:player' || !e?.isValid || e.typeId === 'minecraft:player' || Math.random() >= 0.25) return;
  if (get(p, EquipmentSlot.Mainhand)?.typeId !== gear('enderite', 'sword')) return;
  try { e.dimension.spawnParticle('minecraft:portal_reverse_particle', e.location); } catch { /* left */ }
  blink(e);
});
system.runInterval(() => {
  for (const p of world.getAllPlayers()) {
    tidyInventory(p); rangedPlating(p);
    const suit = suitOf(wornOf(p)); const set = fullSet(suit); const st = state.get(p.id) ?? { effects: [] };
    // (Platinum: Regeneration only at or below half health.)
    let low = false; try { const h = p.getComponent('minecraft:health'); low = h.currentValue <= h.effectiveMax / 2; } catch { /* left */ }
    const want = set ? [...(POWERS[set].suit ?? []), ...(low ? POWERS[set].lowHealth ?? [] : [])] : [];
    // (Effects the suit gave and no longer does: taken off.)
    for (const e of st.effects) if (!want.some(([w]) => w === e)) { try { p.removeEffect(e); } catch { /* gone */ } }
    for (const [e, amp] of want) { try { const has = p.getEffect(e); if (!has || has.duration < 300) p.addEffect(e, 600, { amplifier: amp, showParticles: false }); } catch { /* left */ } }
    Object.assign(st, { suit, set, effects: want.map(([e]) => e) }); state.set(p.id, st);
  }
}, 20);
system.runInterval(() => {
  for (const p of world.getAllPlayers()) {
    if (get(p, EquipmentSlot.Feet)?.typeId !== gear('enderite', 'boots') || p.isSneaking || p.isGliding) continue;
    try { if (!p.isOnGround && p.getVelocity().y < -0.5) p.addEffect('slow_falling', 10, { showParticles: false }); } catch { /* left */ }
  }
}, 2);

// ---------- the Enderite beacon: a pyramid of Enderite blocks doubles its effect ----------

const BEACONS = K('beacons');
const beacons = () => { try { return JSON.parse(String(world.getDynamicProperty(BEACONS) ?? '[]')); } catch { return []; } };
const saveBeacons = (list) => { try { world.setDynamicProperty(BEACONS, JSON.stringify(list.slice(-64))); } catch { /* full */ } };
const PAYMENT = ['minecraft:iron_ingot', 'minecraft:gold_ingot', 'minecraft:diamond', 'minecraft:emerald', 'minecraft:netherite_ingot', id('enderite_ingot')];
const typeIn = (dim) => (a, b, c) => { try { return dim.getBlock({ x: a, y: b, z: c })?.typeId; } catch { return undefined; } };
world.beforeEvents.playerInteractWithBlock.subscribe((ev) => {
  if (!ev.isFirstEvent || ev.block.typeId !== 'minecraft:beacon') return;
  const { player: p, block } = ev; const { x, y, z } = block.location;
  if (block.dimension.getBlock({ x, y: y - 1, z })?.typeId !== ENDERITE_BLOCK) return;
  ev.cancel = true; system.run(() => chooseBeacon(p, block.dimension, x, y, z));
});
function chooseBeacon(p, dim, x, y, z) {
  const levels = pyramidLevels(x, y, z, typeIn(dim), ENDERITE_BLOCK);
  if (!levels) { say(p, '§7An Enderite beacon needs a full layer of Enderite blocks under it'); return; }
  if (!PAYMENT.includes(get(p, EquipmentSlot.Mainhand)?.typeId)) { say(p, '§7Hold an iron or gold ingot, a diamond, emerald, Netherite or Enderite ingot to set the beacon'); return; }
  const choices = BEACON_POWERS.filter((b) => b.level <= levels);
  const form = new ActionFormData().title(`${UI.tiles}Enderite Beacon`).body(`${levels} level${levels === 1 ? '' : 's'} of Enderite: every effect doubled.`);
  for (const c of choices) form.button(`${c.name}\n§8doubled`, effectIcon(c.effect));
  form.show(p).then((r) => {
    if (r.canceled || r.selection == null) return;
    const primary = choices[r.selection].effect;
    const finish = (secondary) => {
      const it = get(p, EquipmentSlot.Mainhand); if (!PAYMENT.includes(it?.typeId)) return;
      if (it.amount > 1) { it.amount -= 1; put(p, EquipmentSlot.Mainhand, it); } else put(p, EquipmentSlot.Mainhand, undefined);
      saveBeacons([...beacons().filter((b) => !(b.d === dim.id && b.x === x && b.y === y && b.z === z)), { d: dim.id, x, y, z, primary, secondary }]);
      try { p.playSound('beacon.power'); } catch { /* gone */ } say(p, `§dEnderite beacon: ${choices[r.selection].name} doubled${secondary ? ` + ${secondary === 'regeneration' ? 'Regeneration' : 'a stronger primary'}` : ''}`);
    };
    if (levels < 4) { finish(null); return; }
    new ActionFormData().title(`${UI.cards}Enderite Beacon`).body('Secondary power').button('Regeneration\n§8doubled', effectIcon('regeneration')).button(`${choices[r.selection].name} +1\n§8one level stronger, doubled`, effectIcon(primary))
      .show(p).then((s) => finish(s.canceled ? null : s.selection === 0 ? 'regeneration' : primary)).catch(() => {});
  }).catch(() => {});
}
system.runInterval(() => {
  for (const b of beacons()) {
    let dim; try { dim = world.getDimension(b.d); if (dim.getBlock(b)?.typeId !== 'minecraft:beacon') continue; } catch { continue; }
    const levels = pyramidLevels(b.x, b.y, b.z, typeIn(dim), ENDERITE_BLOCK); if (!levels) continue;
    const range = 10 + levels * 10; const ticks = (9 + levels * 2) * 20;
    for (const p of dim.getPlayers()) {
      const l = p.location; if (Math.abs(l.x - b.x) > range || Math.abs(l.z - b.z) > range || l.y < b.y - range) continue;
      try { p.addEffect(b.primary, ticks, { amplifier: doubled(b.secondary === b.primary ? 1 : 0), showParticles: true }); if (b.secondary === 'regeneration') p.addEffect('regeneration', ticks, { amplifier: doubled(0), showParticles: true }); } catch { /* left */ }
    }
  }
}, 80);

// ---------- switches: sneak and use the Platinum boots or helmet, or the Tungsten pickaxe, to turn its power on or off ----------

world.beforeEvents.itemUse.subscribe((ev) => {
  const p = ev.source; const label = SWITCHES[ev.itemStack?.typeId]; if (!label || !p?.isSneaking) return;
  ev.cancel = true; // (not put on, not used: switched)
  system.run(() => {
    const it = get(p, EquipmentSlot.Mainhand); if (it?.typeId !== ev.itemStack.typeId) return;
    const nowOff = !off(it); it.setDynamicProperty(K('off'), nowOff || undefined);
    try { it.setLore([nowOff ? `§7${label}: off` : `§a${label}: on`, '§8Sneak and use to switch']); } catch { /* left */ }
    put(p, EquipmentSlot.Mainhand, it); say(p, nowOff ? `§7${label} off` : `§e${label} on`); try { p.playSound(nowOff ? 'random.click' : 'random.orb'); } catch { /* gone */ }
  });
});

// ---------- Platinum boots: a magnet; Platinum helmet: light where you stand ----------

const MAGNET_RANGE = 8;
system.runInterval(() => {
  for (const p of world.getAllPlayers()) {
    const boots = get(p, EquipmentSlot.Feet); if (boots?.typeId !== gear('platinum', 'boots') || off(boots) || p.isSneaking) continue;
    for (const type of ['minecraft:item', 'minecraft:xp_orb']) {
      let near = []; try { near = p.dimension.getEntities({ location: p.location, maxDistance: MAGNET_RANGE, type }); } catch { /* none */ }
      for (const e of near) { try { e.teleport(p.location); } catch { /* gone */ } }
    }
  }
}, 4);
const lights = new Map(); // player id → where their light is
function setLight(p, on) {
  const was = lights.get(p.id); let at;
  try { const head = p.getHeadLocation(); at = { x: Math.floor(head.x), y: Math.floor(head.y), z: Math.floor(head.z) }; } catch { return; }
  if (was && (!on || was.x !== at.x || was.y !== at.y || was.z !== at.z || was.dim !== p.dimension.id)) {
    try { const b = world.getDimension(was.dim).getBlock(was); if (b?.typeId === 'minecraft:light_block_15') b.setType('minecraft:air'); } catch { /* unloaded */ }
    lights.delete(p.id);
  }
  if (!on || lights.has(p.id)) return;
  try { const b = p.dimension.getBlock(at); if (b?.typeId === 'minecraft:air') { b.setType('minecraft:light_block_15'); lights.set(p.id, { dim: p.dimension.id, ...at }); } } catch { /* unloaded */ }
}
system.runInterval(() => {
  for (const p of world.getAllPlayers()) { const h = get(p, EquipmentSlot.Head); setLight(p, h?.typeId === gear('platinum', 'helmet') && !off(h)); }
}, 5);
world.afterEvents.playerLeave?.subscribe?.(({ playerId }) => { const was = lights.get(playerId); if (!was) return; try { const b = world.getDimension(was.dim).getBlock(was); if (b?.typeId === 'minecraft:light_block_15') b.setType('minecraft:air'); } catch { /* unloaded */ } lights.delete(playerId); });

// ---------- the Tungsten pickaxe smelts what it mines; hammers and excavators take a 3 × 3 ----------

/** Drops that just fell round a block, smelted (as a furnace would). */
function smeltDrops(dim, at) {
  let near = []; try { near = dim.getEntities({ location: { x: at.x + 0.5, y: at.y + 0.5, z: at.z + 0.5 }, maxDistance: 1.6, type: 'minecraft:item' }); } catch { return; }
  for (const e of near) {
    let stack; try { stack = e.getComponent('minecraft:item')?.itemStack; } catch { continue; }
    const to = smeltOf(stack?.typeId); if (!to) continue;
    try { dim.spawnItem(new ItemStack(to, stack.amount), e.location); e.remove(); } catch { /* gone */ }
  }
}
const DIGS = { hammer: 'minecraft:is_pickaxe_item_destructible', excavator: 'minecraft:is_shovel_item_destructible' };
world.afterEvents.playerBreakBlock.subscribe(({ player: p, block, brokenBlockPermutation, itemStackBeforeBreak: tool }) => {
  const dim = block.dimension; const at = { x: block.location.x, y: block.location.y, z: block.location.z };
  if (tool?.typeId === gear('tungsten', 'pickaxe') && !off(tool)) system.run(() => smeltDrops(dim, at));
  const kind = /_(hammer|excavator)$/.exec(tool?.typeId ?? '')?.[1]; if (!kind || !tierIdOf(tool.typeId) || p.isSneaking) return;
  let n = 0;
  for (const q of square(at, p.getViewDirection())) {
    let b; try { b = dim.getBlock(q); } catch { continue; }
    if (!b || b.isAir || b.isLiquid || UNBREAKABLE.includes(b.typeId) || !b.hasTag?.(DIGS[kind])) continue;
    if (ORE_BLOCKS.includes(b.typeId)) { const d = oreDrops(b.typeId, asTool(tool.typeId), { fortune: level(tool, 'fortune'), silk: level(tool, 'silk_touch') > 0 }); if (d?.length) dropAt(dim, q, d); try { b.setType('minecraft:air'); } catch { continue; } }
    else { try { dim.runCommand(`setblock ${q.x} ${q.y} ${q.z} air destroy`); } catch { continue; } }
    n++;
  }
  wearItem(p, EquipmentSlot.Mainhand, n);
  void brokenBlockPermutation;
});

// ---------- tiered bows (Minecraft's own bow, its tier in its name): their arrows hit harder and fly faster ----------

const shots = new Map(); // player id → { bow, tick }
world.afterEvents.itemReleaseUse?.subscribe?.(({ source: p, itemStack: before }) => {
  if (before?.typeId !== 'minecraft:bow' || p?.typeId !== 'minecraft:player') return;
  let r; try { r = rangedR(before.getDynamicProperty(K('bow'))); } catch { return; } if (!r) return; // (a metal bow: the game wears it; its plating mends it)
  shots.set(p.id, { r, tick: system.currentTick });
});
world.afterEvents.entitySpawn.subscribe(({ entity: e }) => {
  if (e?.typeId !== 'minecraft:arrow') return;
  let owner; try { owner = e.getComponent('minecraft:projectile')?.owner; } catch { return; }
  const s = owner && shots.get(owner.id); if (!s || system.currentTick - s.tick > 2) return;
  try { e.setDynamicProperty(K('bow'), s.r.id); const v = e.getVelocity(); const k = s.r.bow[2] - 1; if (k > 0) e.applyImpulse({ x: v.x * k, y: v.y * k, z: v.z * k }); } catch { /* gone */ }
});
world.afterEvents.projectileHitEntity.subscribe((ev) => {
  let bow; try { bow = ev.projectile?.getDynamicProperty(K('bow')); } catch { return; } if (!bow) return;
  const r = rangedOf(id(`${bow}_bow`))?.r; let hit; try { hit = ev.getEntityHit()?.entity; } catch { return; } if (!r || !hit?.isValid) return;
  try { hit.applyDamage(bowBonus(r.bow[1]), { cause: 'projectile', damagingEntity: ev.source }); } catch { /* gone */ }
  if (r.id === 'tungsten') { try { hit.setOnFire(5, true); } catch { /* left */ } }
  if (r.id === 'enderite' && Math.random() < 0.25) blink(hit);
});
/** An Enderite blink: the entity to clear ground a few blocks off. */
function blink(e) {
  const dim = e.dimension; const air = (x, y, z) => { try { const b = dim.getBlock({ x, y, z }); return !!b && b.isAir; } catch { return false; } };
  for (const s of blinkSpots(e.location)) for (const dy of [0, 1, -1, 2]) {
    const y = s.y + dy; if (!air(s.x, y, s.z) || !air(s.x, y + 1, s.z) || air(s.x, y - 1, s.z)) continue;
    try { e.teleport({ x: s.x, y, z: s.z }); dim.playSound('mob.endermen.portal', { x: s.x, y, z: s.z }); } catch { /* left */ }
    return true;
  }
  return false;
}
// (Shields and bows: crafted ones become Minecraft's own with plating (realRanged), for the real animations.)


// ---------- geodes: each one a player comes near is rolled once; one in two gets 3 to 6 of Platinum's and Titanium's ores ----------

const GEODES = K('geodes'); // (where rolled geodes are, kept with the world)
const GEODE_ORES = ORES.filter((o) => o.geode).map((o) => o.geode);
const rolled = () => { try { return JSON.parse(String(world.getDynamicProperty(GEODES) ?? '[]')); } catch { return []; } };
/** Geodes round a player found (by their budding amethyst), each new one rolled. → how many ore blocks were placed */
export function seedGeodes(p) {
  if (p.dimension.id !== 'minecraft:overworld') return 0;
  const dim = p.dimension; const at = p.location; const { min, max } = dim.heightRange; const r = GEODE.near;
  let found; try { found = dim.getBlocks(new BlockVolume({ x: Math.floor(at.x) - r, y: Math.max(min, Math.floor(at.y) - r), z: Math.floor(at.z) - r }, { x: Math.floor(at.x) + r, y: Math.min(max - 1, Math.floor(at.y) + r), z: Math.floor(at.z) + r }), { includeTypes: ['minecraft:budding_amethyst'] }, true); } catch { return 0; }
  const centers = rolled(); let placed = 0; let changed = false;
  for (const l of found.getBlockLocationIterator()) {
    if (knownGeode(centers, l)) continue;
    centers.push({ x: l.x, y: l.y, z: l.z }); changed = true;
    const n = geodeRoll(); if (!n) continue;
    // (n of the geode's amethyst blocks, round its budding amethyst, become the ores.)
    let shell = []; try { shell = [...dim.getBlocks(new BlockVolume({ x: l.x - 6, y: l.y - 6, z: l.z - 6 }, { x: l.x + 6, y: l.y + 6, z: l.z + 6 }), { includeTypes: ['minecraft:amethyst_block'] }, true).getBlockLocationIterator()]; } catch { continue; }
    for (let i = 0; i < n && shell.length; i++) { const k = Math.floor(Math.random() * shell.length); const q = shell.splice(k, 1)[0]; try { dim.getBlock(q)?.setType(GEODE_ORES[Math.floor(Math.random() * GEODE_ORES.length)]); placed++; } catch { /* unloaded */ } }
  }
  if (changed) { try { world.setDynamicProperty(GEODES, JSON.stringify(centers.slice(-3000))); } catch { /* full */ } }
  return placed;
}
system.runInterval(() => { for (const p of world.getAllPlayers()) seedGeodes(p); }, 200);

// ---------- bows upgraded in hand (as at a smithing table, enchantments kept): a bow held, 4 of a metal in the off hand, sneak and use ----------

world.beforeEvents.itemUse.subscribe((ev) => {
  const p = ev.source; if (!p?.isSneaking || !isBow(ev.itemStack?.typeId)) return;
  const metal = get(p, EquipmentSlot.Offhand); const to = bowMetalOf(metal?.typeId); if (!to) return;
  let now; try { now = ev.itemStack.getDynamicProperty(K('bow')); } catch { now = undefined; } if (now === to.id) return;
  ev.cancel = true; // (not drawn: upgraded)
  system.run(() => {
    const bow = get(p, EquipmentSlot.Mainhand); const m = get(p, EquipmentSlot.Offhand); if (!isBow(bow?.typeId) || m?.typeId !== to.material) return;
    if (m.amount < 4) { say(p, `§7Upgrading a bow takes 4 of the metal in your off hand (you have ${m.amount})`); return; }
    put(p, EquipmentSlot.Mainhand, realBow(to, bow)); // (its enchantments kept)
    if (m.amount > 4) { m.amount -= 4; put(p, EquipmentSlot.Offhand, m); } else put(p, EquipmentSlot.Offhand, undefined);
    try { p.playSound('smithing_table.use'); } catch { /* gone */ } say(p, `§aUpgraded to a ${to.name} Bow (enchantments kept)`);
  });
});
