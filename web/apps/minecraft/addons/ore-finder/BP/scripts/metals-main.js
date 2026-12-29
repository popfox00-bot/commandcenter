// Mining Plus: the metals in the game (Minecraft Bedrock, Script API).
//
// Ores give their drops by script (the right pickaxe or better, Fortune, Silk Touch), also when another pack's vein
// miner or hammer breaks them (it sends 'cc:mined'). Emerald and Titanium gear get their enchantments by themselves.
// Full suits keep their effects up (Emerald: Luck and Hero of the Village; Platinum: Regeneration; Tungsten: Fire
// Resistance; Titanium: Speed). Enderite boots: slow falling; the Enderite sword can blink what it hits away. An
// armored elytra (Enderite, Titanium) is a real elytra that also carries its chestplate's armor. Every Mining Plus
// armor piece cuts damage by its tier's share (custom armor has no toughness, so this stands in for it, and makes
// Tungsten and Titanium the strongest). A beacon on a pyramid of Enderite blocks doubles its effect.
import { world, system, ItemStack, EquipmentSlot, EnchantmentType } from '@minecraft/server';
import { ActionFormData } from '@minecraft/server-ui';
import { UI, effectIcon } from './cc-guide.js';
import { NS, id, gear, ARMOR, SLOT_OF, TIERS, POWERS, ORE_BLOCKS, ARMORED_ELYTRA, ELYTRA_TIERS, BEACON_POWERS, ENDERITE_BLOCK, statsOf, tierIdOf, suitOf, fullSet, damageFactor, oreDrops, autoEnchants, pyramidLevels, doubled, blinkSpots } from './metals.js';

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
world.afterEvents.playerBreakBlock.subscribe(({ player: p, block, brokenBlockPermutation, itemStackBeforeBreak: tool }) => {
  const type = brokenBlockPermutation.type.id; if (!ORE_BLOCKS.includes(type)) return;
  const drops = oreDrops(type, tool?.typeId, { fortune: level(tool, 'fortune'), silk: level(tool, 'silk_touch') > 0 });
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
  const dim = e.dimension; const air = (x, y, z) => { try { const b = dim.getBlock({ x, y, z }); return !!b && b.isAir; } catch { return false; } };
  for (const s of blinkSpots(e.location)) {
    for (const dy of [0, 1, -1, 2]) {
      const y = s.y + dy; if (!air(s.x, y, s.z) || !air(s.x, y + 1, s.z) || air(s.x, y - 1, s.z)) continue;
      try { dim.spawnParticle('minecraft:portal_reverse_particle', e.location); e.teleport({ x: s.x, y, z: s.z }); dim.playSound('mob.endermen.portal', { x: s.x, y, z: s.z }); } catch { /* left */ }
      return;
    }
  }
});
system.runInterval(() => {
  for (const p of world.getAllPlayers()) {
    tidyInventory(p);
    const suit = suitOf(wornOf(p)); const set = fullSet(suit); const st = state.get(p.id) ?? { effects: [] };
    const want = set ? (POWERS[set].suit ?? []) : [];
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
