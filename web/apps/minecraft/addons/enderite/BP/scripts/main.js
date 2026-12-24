// Enderite, Doom & Vibranium (Minecraft Bedrock, Script API): what the items' own components can't do.
//
// Ores drop by hand here (a nugget for Enderite ore; raw vibranium only for an Enderite-or-better pickaxe, with
// Fortune). Armor resists more than Netherite (each tier's buff, on top of Netherite-strength armor), and the armor
// bar shows it in color. Enderite boots: slow falling. The Enderite Armored Elytra (a real elytra: it glides) carries
// a chestplate's protection and its durability. Doom: the helmet gives night vision, the leggings +50% speed, the
// boots no fall damage, Doom's Cape flight; the pickaxe mines 3 × 3, the axe fells the whole tree, the sword poisons
// and burns, the bow's arrows poison. Vibranium: a full suit is invincible and flies; held or worn it lights the way.
// An Enderite block pyramid under a beacon doubles its effects; a 3 × 3 of Vibranium blocks gives every top effect.
import { world, system, ItemStack, EquipmentSlot, EnchantmentType, BlockVolume } from '@minecraft/server';
import { ActionFormData } from '@minecraft/server-ui';
import { NS, TIERS, ARMOR, SLOT_OF, gear, ORES, VIBRANIUM_PICKS, ENDERITE_BLOCK, VIBRANIUM_BLOCK, VIBRANIUM_BEACON, ARMORED_ELYTRA, DOOM_BOW, DOOM_CAPE, BEACON_POWERS, UNBREAKABLE, LEAF_HINTS, statsOf } from './data.js';
import { suitOf, damageFactor, fullVibranium, armorBar, square, isLog, treeFrom, fortuneBonus, pyramidLevels, threeByThree, doubled, flightVelocity, tierIdOf } from './logic.js';

const K = (s) => `${NS}:${s}`;
const ARMORED = K('armored'); const PLATING = K('plating'); const IS_DOOM_BOW = K('doom_bow');
const CHEST_PLATING = statsOf(TIERS[0]).armor.chestplate.durability;
const ARMOR_CAUSES = new Set(['entityAttack', 'projectile', 'entityExplosion', 'blockExplosion', 'contact', 'fireworks', 'thorns', 'maceSmash', 'fallingBlock', 'anvil', 'lightning', 'ramAttack', 'sonicBoom']);
/** Vanilla armor's points, for the armor bar's other pieces (by material, any slot's order: helmet, chest, legs, boots). */
const VANILLA_POINTS = { leather: [1, 3, 2, 1], chainmail: [2, 5, 4, 1], iron: [2, 6, 5, 2], golden: [2, 5, 3, 1], copper: [2, 4, 3, 1], diamond: [3, 8, 6, 3], netherite: [3, 8, 6, 3], turtle: [2, 0, 0, 0] };
const BAR = 'ENDARMOR:';

const eq = (p) => p.getComponent('minecraft:equippable');
const get = (p, slot) => { try { return eq(p)?.getEquipment(slot); } catch { return undefined; } };
const put = (p, slot, item) => { try { eq(p)?.setEquipment(slot, item); } catch { /* gone */ } };
const say = (p, text) => { try { p.onScreenDisplay.setActionBar(text); } catch { /* gone */ } };
const level = (item, ench) => { try { return item?.getComponent('minecraft:enchantable')?.getEnchantment(ench)?.level ?? 0; } catch { return 0; } };

// ---------- what each player has on (refreshed often; read by the damage handler) ----------

/** player id → { suit, worn, tierArmor } */
const state = new Map();
function wornOf(p) {
  const worn = {};
  for (const piece of ARMOR) {
    const it = get(p, EquipmentSlot[SLOT_OF[piece]]);
    if (!it) continue;
    worn[piece] = piece === 'chestplate' && it.typeId === 'minecraft:elytra' && it.getDynamicProperty(ARMORED) ? 'armored_elytra' : it.typeId;
  }
  return worn;
}
function refresh(p) {
  const worn = wornOf(p); const suit = suitOf(worn);
  const st = state.get(p.id) ?? {}; Object.assign(st, { worn, suit }); state.set(p.id, st);
  return st;
}

// ---------- ores ----------

function oreDrops(type, tool) {
  const silk = level(tool, 'silk_touch') > 0;
  if (type === ORES.enderite.block) return tool?.typeId?.includes('pickaxe') ? (silk ? [[ORES.enderite.block, 1]] : [[ORES.enderite.drop, 1 + fortuneBonus(level(tool, 'fortune'))]]) : [];
  if (type === ORES.vibranium.block) return VIBRANIUM_PICKS.includes(tool?.typeId) ? (silk ? [[ORES.vibranium.block, 1]] : [[ORES.vibranium.drop, 1 + fortuneBonus(level(tool, 'fortune'))]]) : [];
  return null;
}
function dropAt(dim, loc, drops) { for (const [idd, n] of drops) dim.spawnItem(new ItemStack(idd, n), { x: loc.x + 0.5, y: loc.y + 0.5, z: loc.z + 0.5 }); }

/** Break a block as if mined (its drops), for the Doom Pickaxe's 3 × 3 and the Doom Axe. */
function breakBlock(dim, loc, tool) {
  const b = dim.getBlock(loc); if (!b) return false;
  const drops = oreDrops(b.typeId, tool);
  if (drops) { dropAt(dim, loc, drops); b.setType('minecraft:air'); return true; }
  dim.runCommand(`setblock ${loc.x} ${loc.y} ${loc.z} air destroy`);
  return true;
}
/** The held tool takes `n` more wear (breaking when it's used up). */
function wear(p, n) {
  const it = get(p, EquipmentSlot.Mainhand); const d = it?.getComponent('minecraft:durability'); if (!d || n <= 0) return;
  const ub = level(it, 'unbreaking'); let take = 0;
  for (let i = 0; i < n; i++) if (Math.random() < 1 / (ub + 1)) take++;
  if (d.damage + take >= d.maxDurability) { put(p, EquipmentSlot.Mainhand, undefined); p.playSound('random.break'); return; }
  d.damage += take; put(p, EquipmentSlot.Mainhand, it);
}

world.afterEvents.playerBreakBlock.subscribe(({ player: p, block, brokenBlockPermutation, itemStackBeforeBreak: tool }) => {
  const type = brokenBlockPermutation.type.id; const dim = block.dimension; const at = block.location;
  const drops = oreDrops(type, tool);
  if (drops) dropAt(dim, at, drops);
  if (tool?.typeId === gear('doom', 'pickaxe') && !p.isSneaking) {
    let n = 0;
    for (const q of square(at, p.getViewDirection())) {
      const b = dim.getBlock(q);
      if (!b || UNBREAKABLE.includes(b.typeId) || b.isLiquid || !(b.hasTag('minecraft:is_pickaxe_item_destructible') || b.typeId === ORES.enderite.block || b.typeId === ORES.vibranium.block)) continue;
      if (breakBlock(dim, q, tool)) n++;
    }
    wear(p, n);
  }
  if (tool?.typeId === gear('doom', 'axe') && isLog(type) && !p.isSneaking) {
    const typeAt = (x, y, z) => { try { return dim.getBlock({ x, y, z })?.typeId; } catch { return undefined; } };
    const logs = treeFrom(at, type, typeAt, (t) => !!t && LEAF_HINTS.some((h) => t.includes(h)));
    let n = 0;
    for (const l of logs.slice(1)) { if (typeAt(l.x, l.y, l.z) === type) { breakBlock(dim, l, tool); n++; } }
    wear(p, n);
  }
});

// ---------- damage: resistance, no fall damage, invincibility ----------

const flying = new Map(); // player id → { since, until }
world.beforeEvents.entityHurt.subscribe((ev) => {
  const p = ev.hurtEntity; if (p.typeId !== 'minecraft:player') return;
  const st = state.get(p.id); if (!st) return;
  const cause = ev.damageSource.cause;
  if (fullVibranium(st.suit) && cause !== 'void' && cause !== 'selfDestruct' && cause !== 'override') { ev.cancel = true; return; }
  if (cause === 'fall' && (st.worn.boots === gear('doom', 'boots') || (flying.get(p.id)?.until ?? 0) > system.currentTick)) { ev.cancel = true; return; }
  if (ARMOR_CAUSES.has(cause) && st.suit.length) ev.damage *= damageFactor(st.suit);
});
// (A hit wears the armored elytra's plating, as it would a chestplate.)
world.afterEvents.entityHurt.subscribe(({ hurtEntity: p, damageSource }) => {
  if (p.typeId !== 'minecraft:player' || !ARMOR_CAUSES.has(damageSource.cause)) return;
  const it = get(p, EquipmentSlot.Chest);
  if (it?.typeId === 'minecraft:elytra' && it.getDynamicProperty(ARMORED)) { it.setDynamicProperty(PLATING, Math.max(0, Number(it.getDynamicProperty(PLATING) ?? 0) - 1)); platingLore(it); put(p, EquipmentSlot.Chest, it); }
});

// ---------- crafted tokens become the real thing: an armored elytra, the Doom Bow ----------

function platingLore(it) { it.setLore([`§7Enderite chestplate armor: ${statsOf(TIERS[0]).armor.chestplate.protection} protection, Enderite resistance`, `§5Armor plating: ${it.getDynamicProperty(PLATING) ?? 0}/${CHEST_PLATING}`]); }
function convertTokens(p) {
  const inv = p.getComponent('minecraft:inventory')?.container; if (!inv) return;
  for (let i = 0; i < inv.size; i++) {
    const it = inv.getItem(i); if (!it) continue;
    if (it.typeId === ARMORED_ELYTRA) {
      const e = new ItemStack('minecraft:elytra', 1); e.nameTag = '§dEnderite Armored Elytra';
      e.setDynamicProperty(ARMORED, true); e.setDynamicProperty(PLATING, CHEST_PLATING); platingLore(e); inv.setItem(i, e);
    } else if (it.typeId === DOOM_BOW) {
      const b = new ItemStack('minecraft:bow', 1); b.nameTag = '§2Doom Bow';
      const en = b.getComponent('minecraft:enchantable');
      try { en?.addEnchantments([{ type: new EnchantmentType('infinity'), level: 1 }, { type: new EnchantmentType('flame'), level: 1 }]); } catch { /* left */ }
      b.setDynamicProperty(IS_DOOM_BOW, true); b.setLore(['§7Infinity and Flame; its arrows poison (5 s)']); inv.setItem(i, b);
    }
  }
}
/** The armored elytra's plating tops up the elytra's own durability (so it lasts as long as both together). */
function platingTopUp(p) {
  const it = get(p, EquipmentSlot.Chest); if (it?.typeId !== 'minecraft:elytra' || !it.getDynamicProperty(ARMORED)) return;
  const d = it.getComponent('minecraft:durability'); const left = Number(it.getDynamicProperty(PLATING) ?? 0);
  if (!d || d.damage <= 0 || left <= 0) return;
  const take = Math.min(d.damage, left); d.damage -= take; it.setDynamicProperty(PLATING, left - take); platingLore(it); put(p, EquipmentSlot.Chest, it);
}

// ---------- Doom Sword, Doom Bow ----------

world.afterEvents.entityHitEntity.subscribe(({ damagingEntity: p, hitEntity: e }) => {
  if (p?.typeId !== 'minecraft:player' || get(p, EquipmentSlot.Mainhand)?.typeId !== gear('doom', 'sword')) return;
  let crit = false; try { crit = !p.isOnGround && p.getVelocity().y < 0 && !p.isInWater && !p.isClimbing; } catch { /* left */ }
  try { e.addEffect('poison', 200, { amplifier: crit ? 1 : 0 }); e.setOnFire(4, true); } catch { /* gone */ }
});
world.afterEvents.projectileHitEntity.subscribe((ev) => {
  const p = ev.source; if (p?.typeId !== 'minecraft:player') return;
  const bow = get(p, EquipmentSlot.Mainhand); if (bow?.typeId !== 'minecraft:bow' || !bow.getDynamicProperty(IS_DOOM_BOW)) return;
  try { ev.getEntityHit()?.entity?.addEffect('poison', 100, { amplifier: 0 }); } catch { /* gone */ }
});

// ---------- flight: Doom's Cape, a full Vibranium suit (double-tap jump; jump rises, sneak lowers) ----------

const canFly = (st) => !!st && (st.worn.chestplate === DOOM_CAPE || fullVibranium(st.suit));
const lastJump = new Map();
world.afterEvents.playerButtonInput.subscribe(({ player: p, button, newButtonState }) => {
  if (button !== 'Jump' || newButtonState !== 'Pressed' || !canFly(state.get(p.id))) return;
  const now = system.currentTick; const was = lastJump.get(p.id) ?? -99; lastJump.set(p.id, now);
  if (now - was > 7) return;
  if (flying.has(p.id) && flying.get(p.id).since) { flying.set(p.id, { until: now + 60 }); say(p, '§7Flight off'); } else { flying.set(p.id, { since: now, until: now + 60 }); say(p, '§bFlying: jump to rise, sneak to lower; double-tap jump to land'); }
});
system.runInterval(() => {
  for (const p of world.getAllPlayers()) {
    const f = flying.get(p.id); if (!f?.since) continue;
    const st = state.get(p.id);
    if (!canFly(st)) { flying.set(p.id, { until: system.currentTick + 60 }); continue; }
    let up = false; let down = false; let move = { x: 0, y: 0 };
    try { up = p.inputInfo.getButtonState('Jump') === 'Pressed'; down = p.inputInfo.getButtonState('Sneak') === 'Pressed'; move = p.inputInfo.getMovementVector(); } catch { /* left */ }
    if (p.isOnGround && down) { flying.set(p.id, { until: system.currentTick + 20 }); say(p, '§7Landed'); continue; }
    // (The height to hold: wherever you were last rising or sinking, or took off.)
    if (up || down || f.holdY == null) f.holdY = p.location.y;
    const v = flightVelocity(move, p.getViewDirection(), up, down, p.isSprinting, f.holdY - p.location.y);
    try { p.applyKnockback({ x: v.x, z: v.z }, v.y); } catch { /* left */ }
    f.until = system.currentTick + 60;
  }
}, 1);

// ---------- worn effects, light, the armor bar, tokens (twice a second) ----------

const lights = new Map(); // player id → { dim, x, y, z }
function setLight(p, on) {
  const was = lights.get(p.id);
  const head = p.getHeadLocation(); const at = { x: Math.floor(head.x), y: Math.floor(head.y), z: Math.floor(head.z) };
  if (was && (!on || was.x !== at.x || was.y !== at.y || was.z !== at.z || was.dim !== p.dimension.id)) {
    try { const b = world.getDimension(was.dim).getBlock(was); if (b?.typeId === 'minecraft:light_block_15') b.setType('minecraft:air'); } catch { /* unloaded */ }
    lights.delete(p.id);
  }
  if (!on) return;
  try { const b = p.dimension.getBlock(at); if (b?.typeId === 'minecraft:air') { b.setType('minecraft:light_block_15'); lights.set(p.id, { dim: p.dimension.id, ...at }); } } catch { /* unloaded */ }
}
function otherPoints(worn) {
  const out = {};
  ARMOR.forEach((piece, i) => { const t = worn[piece]; if (!t?.startsWith('minecraft:')) return; const mat = Object.keys(VANILLA_POINTS).find((m) => t.includes(m)); if (mat) out[piece] = VANILLA_POINTS[mat][i]; });
  return out;
}

system.runInterval(() => {
  for (const p of world.getAllPlayers()) {
    const st = refresh(p); const { worn, suit } = st;
    convertTokens(p); platingTopUp(p);
    // Doom helmet: night vision. Doom leggings: +50% speed. Enderite boots: slow falling (sneak to drop fast).
    if (worn.helmet === gear('doom', 'helmet') && (p.getEffect('night_vision')?.duration ?? 0) < 260) p.addEffect('night_vision', 400, { showParticles: false });
    const mv = p.getComponent('minecraft:movement');
    if (mv) {
      if (worn.leggings === gear('doom', 'leggings')) { const want = mv.defaultValue * 1.5; if (Math.abs(mv.currentValue - want) > 1e-4) mv.setCurrentValue(want); st.fast = true; } else if (st.fast) { mv.resetToDefaultValue(); st.fast = false; }
    }
    // Vibranium held or worn: light as a sea lantern's (15) where you stand.
    const held = [get(p, EquipmentSlot.Mainhand), get(p, EquipmentSlot.Offhand)].some((it) => tierIdOf(it?.typeId) === 'vibranium');
    setLight(p, held || suit.some((s) => s.tier === 'vibranium'));
    // The armor bar in color (a hidden title the HUD layer reads).
    const bar = armorBar(suit, otherPoints(worn)); const show = /[EDV]/.test(bar);
    if (show || st.bar) {
      // (None of this armor now: the title cleared, and the game's own armor row is back.)
      if (!show) { try { p.onScreenDisplay.clearTitle(); } catch { /* left */ } }
      else if (bar !== st.bar || system.currentTick - (st.barAt ?? 0) > 40) { try { p.onScreenDisplay.setTitle(BAR + bar, { fadeInDuration: 0, stayDuration: 100, fadeOutDuration: 0 }); } catch { /* left */ } st.barAt = system.currentTick; }
      st.bar = show ? bar : undefined;
    }
  }
}, 10);
system.runInterval(() => {
  for (const p of world.getAllPlayers()) {
    const st = state.get(p.id);
    if (st?.worn.boots !== gear('enderite', 'boots') || p.isSneaking || p.isGliding || flying.get(p.id)?.since) continue;
    try { if (!p.isOnGround && p.getVelocity().y < -0.5) p.addEffect('slow_falling', 10, { showParticles: false }); } catch { /* left */ }
  }
}, 2);

// ---------- beacons: an Enderite pyramid doubles the effect; a 3 × 3 of Vibranium gives every top effect ----------

const BEACONS = K('beacons');
const beacons = () => { try { return JSON.parse(String(world.getDynamicProperty(BEACONS) ?? '[]')); } catch { return []; } };
const saveBeacons = (list) => world.setDynamicProperty(BEACONS, JSON.stringify(list.slice(-64)));
const PAYMENT = ['minecraft:iron_ingot', 'minecraft:gold_ingot', 'minecraft:diamond', 'minecraft:emerald', 'minecraft:netherite_ingot', K('enderite_ingot')];
const typeIn = (dim) => (a, b, c) => { try { return dim.getBlock({ x: a, y: b, z: c })?.typeId; } catch { return undefined; } };
const levelsAt = (dim, x, y, z) => pyramidLevels(x, y, z, typeIn(dim), ENDERITE_BLOCK);
const vibraniumAt = (dim, x, y, z) => threeByThree(x, y, z, typeIn(dim), VIBRANIUM_BLOCK);
/** Beacons near players found and kept: a Vibranium one works by itself (no payment, nothing to choose). */
function findBeacons(p) {
  const dim = p.dimension; const at = p.location; const { min, max } = dim.heightRange;
  let found;
  try { found = dim.getBlocks(new BlockVolume({ x: Math.floor(at.x) - 48, y: Math.max(min, Math.floor(at.y) - 48), z: Math.floor(at.z) - 48 }, { x: Math.floor(at.x) + 48, y: Math.min(max - 1, Math.floor(at.y) + 48), z: Math.floor(at.z) + 48 }), { includeTypes: ['minecraft:beacon'], location: at, closest: 8 }, true); } catch { return; }
  const list = beacons(); let changed = false;
  for (const l of found.getBlockLocationIterator()) {
    if (!vibraniumAt(dim, l.x, l.y, l.z) || list.some((b) => b.d === dim.id && b.x === l.x && b.y === l.y && b.z === l.z && b.vibranium)) continue;
    list.push({ d: dim.id, x: l.x, y: l.y, z: l.z, vibranium: true }); changed = true;
    say(p, '§fA Vibranium beacon: every top effect, 50 blocks around');
  }
  if (changed) saveBeacons(list);
}

world.beforeEvents.playerInteractWithBlock.subscribe((ev) => {
  if (!ev.isFirstEvent || ev.block.typeId !== 'minecraft:beacon') return;
  const { player: p, block } = ev; const { x, y, z } = block.location;
  const below = block.dimension.getBlock({ x, y: y - 1, z });
  if (below?.typeId === VIBRANIUM_BLOCK) { ev.cancel = true; system.run(() => { if (p.isValid) { findBeacons(p); say(p, vibraniumAt(block.dimension, x, y, z) ? '§fVibranium beacon: Haste II, Strength II, Resistance II, Jump Boost II, Regeneration, Speed II, 50 blocks around' : '§7A Vibranium beacon needs a 3 × 3 of Vibranium blocks under it'); } }); return; }
  if (below?.typeId !== ENDERITE_BLOCK) return;
  ev.cancel = true;
  system.run(() => chooseBeacon(p, block.dimension, x, y, z));
});
function chooseBeacon(p, dim, x, y, z) {
  const levels = levelsAt(dim, x, y, z);
  if (!levels) { say(p, '§7An Enderite beacon needs a full layer of Enderite blocks under it'); return; }
  const pay = get(p, EquipmentSlot.Mainhand);
  if (!PAYMENT.includes(pay?.typeId)) { say(p, '§7Hold an iron or gold ingot, a diamond, emerald, Netherite or Enderite ingot to set the beacon'); return; }
  const choices = BEACON_POWERS.filter((b) => b.level <= levels);
  const form = new ActionFormData().title('Enderite Beacon').body(`${levels} level${levels === 1 ? '' : 's'} of Enderite: every effect doubled.`);
  for (const c of choices) form.button(`${c.name} (doubled)`);
  form.show(p).then((r) => {
    if (r.canceled || r.selection == null) return;
    const primary = choices[r.selection].effect;
    const finish = (secondary) => {
      const it = get(p, EquipmentSlot.Mainhand); if (!PAYMENT.includes(it?.typeId)) return;
      if (it.amount > 1) { it.amount -= 1; put(p, EquipmentSlot.Mainhand, it); } else put(p, EquipmentSlot.Mainhand, undefined);
      const list = beacons().filter((b) => !(b.d === dim.id && b.x === x && b.y === y && b.z === z));
      saveBeacons([...list, { d: dim.id, x, y, z, primary, secondary }]);
      p.playSound('beacon.power'); say(p, `§dEnderite beacon: ${choices[r.selection].name} doubled${secondary ? ` + ${secondary === 'regeneration' ? 'Regeneration' : 'a stronger primary'}` : ''}`);
    };
    if (levels < 4) { finish(null); return; }
    new ActionFormData().title('Enderite Beacon').body('Secondary power').button('Regeneration (doubled)').button(`${choices[r.selection].name} one level stronger (doubled)`).show(p).then((s) => finish(s.canceled ? null : s.selection === 0 ? 'regeneration' : primary)).catch(() => {});
  }).catch(() => {});
}
system.runInterval(() => {
  for (const p of world.getAllPlayers()) findBeacons(p); // (every 4 s: beacons near players noticed)
  const list = beacons(); if (!list.length) return;
  for (const b of list) {
    let dim; try { dim = world.getDimension(b.d); if (dim.getBlock(b)?.typeId !== 'minecraft:beacon') continue; } catch { continue; }
    if (b.vibranium) {
      if (!vibraniumAt(dim, b.x, b.y, b.z)) continue;
      const r = VIBRANIUM_BEACON.range;
      for (const p of dim.getPlayers()) {
        const l = p.location; if (Math.abs(l.x - b.x) > r || Math.abs(l.z - b.z) > r || l.y < b.y - r) continue;
        for (const [eff, amp] of VIBRANIUM_BEACON.effects) p.addEffect(eff, 340, { amplifier: amp, showParticles: true });
      }
      continue;
    }
    if (vibraniumAt(dim, b.x, b.y, b.z)) continue; // (a Vibranium base outranks)
    const levels = levelsAt(dim, b.x, b.y, b.z); if (!levels) continue;
    const range = 10 + levels * 10; const ticks = (9 + levels * 2) * 20;
    for (const p of dim.getPlayers()) {
      const l = p.location;
      if (Math.abs(l.x - b.x) > range || Math.abs(l.z - b.z) > range || l.y < b.y - range) continue;
      const primaryAmp = doubled(b.secondary === b.primary ? 1 : 0);
      p.addEffect(b.primary, ticks, { amplifier: primaryAmp, showParticles: true });
      if (b.secondary === 'regeneration') p.addEffect('regeneration', ticks, { amplifier: doubled(0), showParticles: true });
    }
  }
}, 80);

world.afterEvents.playerLeave.subscribe(({ playerId }) => { state.delete(playerId); flying.delete(playerId); lastJump.delete(playerId); lights.delete(playerId); });
