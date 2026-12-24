// Superheroes, built on Enderite, Doom & Vibranium (Minecraft Bedrock, Script API): what the items' own components
// can't do. A full suit makes a hero: Doctor Doom (Doom: resistance, Doom Bolts), Black Panther (Vibranium: invincible,
// speed, strength, kinetic energy released on a strike), Wolverine (Adamantium: healing factor, claws), Iron Man
// (Hyperforged Steel: flight, repulsor blasts), Captain America (a red, white and blue leather suit with his shield:
// strength, resistance, a thrown shield that ricochets). Single pieces have their own effects too.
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
import { NS, TIERS, ARMOR, SLOT_OF, gear, ORES, VIBRANIUM_PICKS, ADAMANTIUM_PICKS, CAP_SHIELD, HEROES, ENDERITE_BLOCK, VIBRANIUM_BLOCK, VIBRANIUM_BEACON, ARMORED_ELYTRA, DOOM_BOW, DOOM_CAPE, BEACON_POWERS, UNBREAKABLE, LEAF_HINTS, statsOf } from './data.js';
import { suitOf, damageFactor, fullVibranium, heroOf, alongRay, armorBar, square, isLog, treeFrom, fortuneBonus, pyramidLevels, threeByThree, doubled, flightVelocity, tierIdOf } from './logic.js';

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
  // (Captain America: the four leather pieces' dye colors, and his shield in either hand.)
  const leather = ARMOR.map((piece) => { const it = get(p, EquipmentSlot[SLOT_OF[piece]]); if (!it?.typeId?.startsWith('minecraft:leather_')) return null; try { return it.getComponent('minecraft:dyeable')?.color ?? null; } catch { return null; } });
  const shield = [get(p, EquipmentSlot.Mainhand), get(p, EquipmentSlot.Offhand)].some((it) => it?.typeId === CAP_SHIELD);
  const hero = heroOf(suit, { leather, shield });
  const st = state.get(p.id) ?? {}; Object.assign(st, { worn, suit, hero, shield }); state.set(p.id, st);
  return st;
}

// ---------- ores ----------

function oreDrops(type, tool) {
  const silk = level(tool, 'silk_touch') > 0;
  if (type === ORES.enderite.block) return tool?.typeId?.includes('pickaxe') ? (silk ? [[ORES.enderite.block, 1]] : [[ORES.enderite.drop, 1 + fortuneBonus(level(tool, 'fortune'))]]) : [];
  if (type === ORES.vibranium.block) return VIBRANIUM_PICKS.includes(tool?.typeId) ? (silk ? [[ORES.vibranium.block, 1]] : [[ORES.vibranium.drop, 1 + fortuneBonus(level(tool, 'fortune'))]]) : [];
  if (type === ORES.adamantium.block) return ADAMANTIUM_PICKS.includes(tool?.typeId) ? (silk ? [[ORES.adamantium.block, 1]] : [[ORES.adamantium.drop, 1]]) : [];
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
  if (fullVibranium(st.suit) && cause !== 'void' && cause !== 'selfDestruct' && cause !== 'override') {
    // (Black Panther: the suit absorbs the hit and stores its energy, released on the next strike.)
    ev.cancel = true; if (cause !== 'fall') st.kinetic = Math.min(40, (st.kinetic ?? 0) + ev.damage); return;
  }
  // Captain America's Shield, held while sneaking: blocks a blow or a shot from in front.
  if (st.shield && p.isSneaking && (cause === 'entityAttack' || cause === 'projectile') && facing(p, ev.damageSource.damagingEntity)) { ev.cancel = true; system.run(() => { try { p.playSound('item.shield.block'); } catch { /* gone */ } }); return; }
  if (cause === 'fall' && (st.worn.boots === gear('doom', 'boots') || st.worn.boots === gear('vibranium', 'boots') || (flying.get(p.id)?.until ?? 0) > system.currentTick)) { ev.cancel = true; return; }
  if (ARMOR_CAUSES.has(cause) && st.suit.length) ev.damage *= damageFactor(st.suit);
});
/** Whether `who` is in front of the player (within about 80° of where they look). */
function facing(p, who) {
  if (!who?.location) return false;
  const v = p.getViewDirection(); const d = { x: who.location.x - p.location.x, z: who.location.z - p.location.z }; const l = Math.hypot(d.x, d.z) || 1;
  return (v.x * d.x + v.z * d.z) / (Math.hypot(v.x, v.z) || 1) / l > 0.2;
}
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

// ---------- flight: Doom's Cape, Iron Man's suit (double-tap jump; jump rises, sneak lowers) ----------

const canFly = (st) => !!st && (st.worn.chestplate === DOOM_CAPE || st.hero === 'hyperforged');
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
    heroEffects(p, st);
    // Vibranium held or worn: light as a sea lantern's (15) where you stand.
    const held = [get(p, EquipmentSlot.Mainhand), get(p, EquipmentSlot.Offhand)].some((it) => tierIdOf(it?.typeId) === 'vibranium');
    setLight(p, held || suit.some((s) => s.tier === 'vibranium'));
    // The armor bar in color (a hidden title the HUD layer reads).
    const bar = armorBar(suit, otherPoints(worn)); const show = /[EDVAH]/.test(bar);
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

// ---------- the heroes ----------

/** Each full suit's lasting powers (kept up every half second), and what single pieces give. */
const POWERS = {
  doom: [['resistance', 0], ['fire_resistance', 0]],
  vibranium: [['speed', 1], ['strength', 1], ['jump_boost', 1], ['night_vision', 0]],
  adamantium: [['resistance', 0]],
  hyperforged: [['fire_resistance', 0], ['night_vision', 0]],
  captain: [['strength', 1], ['resistance', 1], ['speed', 0]],
};
const SUITED = {
  doom: 'Doctor Doom: Resistance and Fire Resistance; sneak and swing an empty hand for a Doom Bolt',
  vibranium: 'Black Panther: invincible, Speed, Strength, Jump Boost; hits you shrug off charge your next strike',
  adamantium: 'Wolverine: healing factor, poison-proof; your bare hands strike with adamantium claws',
  hyperforged: 'Iron Man: double-tap jump to fly; swing an empty hand while flying or sneaking to fire a repulsor',
  captain: 'Captain America: Strength and Resistance; use the shield to throw it, sneak with it to block',
};
const keep = (p, effect, amplifier) => { try { if ((p.getEffect(effect)?.duration ?? 0) < (effect === 'night_vision' ? 260 : 40)) p.addEffect(effect, effect === 'night_vision' ? 400 : 80, { amplifier, showParticles: false }); } catch { /* left */ } };
function heroEffects(p, st) {
  for (const [effect, amp] of POWERS[st.hero] ?? []) keep(p, effect, amp);
  if (st.hero === 'adamantium') {
    // (Wolverine's healing factor: faster the more he's hurt; poison and wither don't hold.)
    let low = false; try { const h = p.getComponent('minecraft:health'); low = h && h.currentValue < h.effectiveMax * 0.5; } catch { /* left */ }
    keep(p, 'regeneration', low ? 2 : 1);
    for (const bad of ['poison', 'wither']) { try { if (p.getEffect(bad)) p.removeEffect(bad); } catch { /* left */ } }
  }
  // Single pieces: Iron Man's and Black Panther's helmets see in the dark; Wolverine's chestplate heals.
  if (st.worn.helmet === gear('hyperforged', 'helmet') || st.worn.helmet === gear('vibranium', 'helmet')) keep(p, 'night_vision', 0);
  if (st.worn.chestplate === gear('adamantium', 'chestplate') && st.hero !== 'adamantium') keep(p, 'regeneration', 0);
  if (st.hero !== st.heroWas) { if (st.hero) { say(p, `§6${SUITED[st.hero]}`); try { p.playSound('random.levelup', { pitch: 1.4 }); } catch { /* left */ } } st.heroWas = st.hero; }
}

/** A beam from the eyes: the first creature along it (before a wall) takes the blow; particles trace it. */
const cooldown = new Map();
function beam(p, { range, damage, particle, sound, fire = 0, knock = 0.6 }) {
  const dim = p.dimension; const from = p.getHeadLocation(); const dir = p.getViewDirection();
  let wall = range; try { const hit = p.getBlockFromViewDirection({ maxDistance: range }); if (hit?.block) wall = Math.max(1, alongRay(from, dir, { x: hit.block.location.x + 0.5, y: hit.block.location.y + 0.5, z: hit.block.location.z + 0.5 }).t); } catch { /* none */ }
  let target = null; let reach = wall;
  try {
    for (const { entity, distance } of p.getEntitiesFromViewDirection({ maxDistance: range })) {
      if (entity.id === p.id || distance > wall || !entity.getComponent?.('minecraft:health')) continue;
      target = entity; reach = distance; break;
    }
  } catch { /* none */ }
  for (let d = 1; d <= reach; d += 0.75) { try { dim.spawnParticle(particle, { x: from.x + dir.x * d, y: from.y + dir.y * d - 0.2, z: from.z + dir.z * d }); } catch { /* unloaded */ } }
  try { dim.playSound(sound, from); } catch { /* left */ }
  if (target) {
    try { target.applyDamage(damage, { cause: 'entityAttack', damagingEntity: p }); } catch { /* gone */ }
    try { if (fire) target.setOnFire(fire, true); target.applyKnockback({ x: dir.x * knock, z: dir.z * knock }, 0.25); } catch { /* gone */ }
  }
  return target;
}
world.afterEvents.playerSwingStart.subscribe(({ player: p, heldItemStack }) => {
  if (heldItemStack) return; // (an empty hand)
  const st = state.get(p.id); const now = system.currentTick;
  if ((cooldown.get(p.id) ?? 0) > now) return;
  if (st?.hero === 'hyperforged' && (p.isSneaking || flying.get(p.id)?.since)) {
    cooldown.set(p.id, now + 12); beam(p, { range: 24, damage: 9, particle: 'minecraft:electric_spark_particle', sound: 'beacon.power' });
  } else if (st?.hero === 'doom' && p.isSneaking) {
    cooldown.set(p.id, now + 20); beam(p, { range: 20, damage: 8, fire: 3, particle: 'minecraft:villager_happy', sound: 'mob.evocation_illager.cast_spell' });
  }
});
// Wolverine's claws (a bare hand); Black Panther's stored energy, released on a strike.
world.afterEvents.entityHitEntity.subscribe(({ damagingEntity: p, hitEntity: e }) => {
  if (p?.typeId !== 'minecraft:player') return;
  const st = state.get(p.id); if (!st) return;
  if (st.hero === 'adamantium' && !get(p, EquipmentSlot.Mainhand)) {
    try { e.applyDamage(9, { cause: 'entityAttack', damagingEntity: p }); p.dimension.spawnParticle('minecraft:critical_hit_emitter', e.location); p.playSound('item.trident.hit'); } catch { /* gone */ }
  }
  if (st.hero === 'vibranium' && (st.kinetic ?? 0) >= 8) {
    const burst = Math.round(st.kinetic * 0.6); st.kinetic = 0;
    try {
      e.applyDamage(burst, { cause: 'entityAttack', damagingEntity: p });
      const d = { x: e.location.x - p.location.x, z: e.location.z - p.location.z }; const l = Math.hypot(d.x, d.z) || 1;
      e.applyKnockback({ x: (d.x / l) * 2, z: (d.z / l) * 2 }, 0.5);
      p.dimension.spawnParticle('minecraft:dragon_breath_trail', e.location); p.playSound('mob.warden.sonic_boom', { volume: 0.5 });
    } catch { /* gone */ }
    say(p, `§5Kinetic burst: ${burst}`);
  }
});
// Captain America's Shield: used, it's thrown along your look and ricochets to two more foes nearby.
world.afterEvents.itemUse.subscribe(({ source: p, itemStack }) => {
  if (itemStack?.typeId !== CAP_SHIELD || p?.typeId !== 'minecraft:player') return;
  const st = refresh(p); const now = system.currentTick;
  if (st.hero !== 'captain') { say(p, '§7Only a full red, white and blue leather suit can throw it (sneak with it to block)'); return; }
  if ((cooldown.get(p.id) ?? 0) > now) return; cooldown.set(p.id, now + 30);
  let last = beam(p, { range: 20, damage: 8, particle: 'minecraft:critical_hit_emitter', sound: 'item.trident.throw', knock: 1 });
  const hit = new Set(last ? [last.id] : []);
  for (let i = 0; i < 2 && last; i++) {
    let next = null; try { next = p.dimension.getEntities({ location: last.location, maxDistance: 8, excludeTypes: ['minecraft:player', 'minecraft:item', 'minecraft:xp_orb', 'minecraft:arrow'] }).find((e) => !hit.has(e.id) && e.getComponent?.('minecraft:health')); } catch { /* none */ }
    if (!next) break;
    for (let k = 1; k < 8; k++) { const f = k / 8; try { p.dimension.spawnParticle('minecraft:critical_hit_emitter', { x: last.location.x + (next.location.x - last.location.x) * f, y: last.location.y + 1, z: last.location.z + (next.location.z - last.location.z) * f }); } catch { /* unloaded */ } }
    try { next.applyDamage(8, { cause: 'entityAttack', damagingEntity: p }); } catch { /* gone */ }
    hit.add(next.id); last = next;
  }
  try { p.playSound('item.trident.return'); } catch { /* left */ }
});

world.afterEvents.playerLeave.subscribe(({ playerId }) => { state.delete(playerId); flying.delete(playerId); lastJump.delete(playerId); lights.delete(playerId); });
