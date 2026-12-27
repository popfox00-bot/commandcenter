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
import { MAX_LEVEL, HERO_FORGE, levelled, LOKI_SCEPTER, TESSERACT, ULTRON_CORE } from './data.js';
import { suitLevel, levelPowers, levelScale, forgeCost, forgePairs } from './logic.js';
import './lairs.js'; // (3.0.0: the lairs, bosses, goons, the Infinity Gauntlet and Lair Maps)
import './vehicles.js'; // (3.4.0: the Hellcycle and the Quinjet)
import { bifrostMenu } from './asgard.js'; // (3.5.0: the Bifrost and Asgard)
import { NS, TIERS, ARMOR, SLOT_OF, gear, ORES, VIBRANIUM_PICKS, ADAMANTIUM_PICKS, CAP_SHIELD, HEROES, MJOLNIR, GAMMA_TROUSERS, CLOAK, SLING_RING, EYE_OF_AGAMOTTO, ENDERITE_BLOCK, VIBRANIUM_BLOCK, VIBRANIUM_BEACON, ARMORED_ELYTRA, DOOM_BOW, DOOM_CAPE, BEACON_POWERS, UNBREAKABLE, LEAF_HINTS, statsOf } from './data.js';
import { suitOf, damageFactor, fullVibranium, heroOf, alongRay, nextSize, rewindTo, armorBar, square, isLog, treeFrom, fortuneBonus, pyramidLevels, threeByThree, doubled, flightVelocity, easeVelocity, tierIdOf } from './logic.js';
import './cc-guide.js'; // (its guide book on first getting one of its items, and /instructions)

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
  const hero = heroOf(suit, { leather, shield, trousers: worn.leggings === GAMMA_TROUSERS });
  const mjolnir = get(p, EquipmentSlot.Mainhand)?.typeId === MJOLNIR;
  // (The suit's level: its lowest piece's. Hulk: his trousers'; Captain America: his leather and shield.)
  const lv = (it) => itemLevel(it); const pieces = ARMOR.map((piece) => get(p, EquipmentSlot[SLOT_OF[piece]]));
  const level = !hero ? 1 : hero === 'hulk' ? lv(pieces[2]) : suitLevel([...pieces.map(lv), ...(hero === 'captain' ? [[get(p, EquipmentSlot.Mainhand), get(p, EquipmentSlot.Offhand)].find((it) => it?.typeId === CAP_SHIELD)].map(lv) : [])]);
  const st = state.get(p.id) ?? {}; Object.assign(st, { worn, suit, hero, shield, mjolnir, level }); state.set(p.id, st);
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
  // Thor's lightning, Ghost Rider's fire: they don't burn them.
  if ((st.hero === 'uru' && cause === 'lightning') || (st.hero === 'hellfire' && (cause === 'fire' || cause === 'fireTick' || cause === 'lava' || cause === 'magma'))) { ev.cancel = true; return; }
  // Ant-Man small: hard to hit (half from blows and shots).
  if (st.hero === 'pym' && st.size === 'small' && (cause === 'entityAttack' || cause === 'projectile')) ev.damage *= 0.5;
  if (cause === 'fall' && (st.hero === 'spider' || st.hero === 'hulk')) { ev.cancel = true; return; }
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

/** Hovering still: levitation at 255 holds a player exactly where they are (no sinking, no bobbing). */
const HOVER = 255;
function hover(p, on) {
  try { const e = p.getEffect('levitation'); if (on) { if (!e || e.amplifier !== HOVER || e.duration < 20) p.addEffect('levitation', 80, { amplifier: HOVER, showParticles: false }); } else if (e?.amplifier === HOVER) p.removeEffect('levitation'); } catch { /* left */ }
}
const stopFlying = (p, ticks, text) => { flying.set(p.id, { until: system.currentTick + ticks }); hover(p, false); if (text) say(p, text); };
const canFly = (st) => !!st && (st.worn.chestplate === DOOM_CAPE || st.hero === 'hyperforged' || (st.hero === 'uru' && st.mjolnir) || st.worn.chestplate === CLOAK);
const lastJump = new Map();
world.afterEvents.playerButtonInput.subscribe(({ player: p, button, newButtonState }) => {
  if (button !== 'Jump' || newButtonState !== 'Pressed' || !canFly(state.get(p.id))) return;
  const now = system.currentTick; const was = lastJump.get(p.id) ?? -99; lastJump.set(p.id, now);
  if (now - was > 7) return;
  if (flying.has(p.id) && flying.get(p.id).since) { stopFlying(p, 60, '§7Flight off'); } else { flying.set(p.id, { since: now, until: now + 60 }); say(p, '§bFlying: jump to rise, sneak to lower; double-tap jump to land'); }
});
system.runInterval(() => {
  for (const p of world.getAllPlayers()) {
    const f = flying.get(p.id); if (!f?.since) continue;
    const st = state.get(p.id);
    if (!canFly(st)) { stopFlying(p, 60); continue; }
    let up = false; let down = false; let move = { x: 0, y: 0 };
    try { up = p.inputInfo.getButtonState('Jump') === 'Pressed'; down = p.inputInfo.getButtonState('Sneak') === 'Pressed'; move = p.inputInfo.getMovementVector(); } catch { /* left */ }
    if (p.isOnGround && down) { stopFlying(p, 20, '§7Landed'); continue; }
    const want = flightVelocity(move, p.getViewDirection(), up, down, p.isSprinting, 0);
    const v = easeVelocity(f.v, want); f.v = v;
    // (Not rising or sinking: held perfectly still in the air; rising or sinking: let go, and pushed.)
    hover(p, !up && !down);
    const still = Math.hypot(v.x, v.z) < 0.02 && Math.abs(v.y) < 0.02;
    if (!still) { try { p.applyKnockback({ x: v.x, z: v.z }, up || down ? v.y : 0); } catch { /* left */ } }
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
    const mv = p.getComponent('minecraft:movement');
    if (mv) {
      if (worn.leggings === gear('doom', 'leggings')) { const want = mv.defaultValue * 1.5; if (Math.abs(mv.currentValue - want) > 1e-4) mv.setCurrentValue(want); st.fast = true; } else if (st.fast) { mv.resetToDefaultValue(); st.fast = false; }
    }
    heroEffects(p, st);
    // Vibranium held or worn: light as a sea lantern's (15) where you stand.
    const held = [get(p, EquipmentSlot.Mainhand), get(p, EquipmentSlot.Offhand)].some((it) => tierIdOf(it?.typeId) === 'vibranium');
    setLight(p, held || suit.some((s) => s.tier === 'vibranium'));
    // The armor bar in color (a hidden title the HUD layer reads).
    const bar = armorBar(suit, otherPoints(worn)); const show = /[EDVAHUSPMGQ]/.test(bar);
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
  titan: [['strength', 2], ['resistance', 1], ['health_boost', 2]],
  uru: [['strength', 1], ['resistance', 0], ['fire_resistance', 0]],
  spider: [['speed', 0], ['jump_boost', 1]],
  hulk: [['jump_boost', 2], ['resistance', 0]],
  pym: [],
  mystic: [['slow_falling', 0]],
  hellfire: [['fire_resistance', 0], ['strength', 0]],
  atlantean: [['water_breathing', 0], ['conduit_power', 0]],
  loki: [['speed', 1], ['resistance', 0], ['fire_resistance', 0]],
  hydra: [['strength', 1], ['resistance', 1]],
  ultron: [['resistance', 1], ['fire_resistance', 0], ['night_vision', 0], ['water_breathing', 0]],
  symbiote: [['strength', 1], ['speed', 0], ['jump_boost', 1]],
};
const SUITED = {
  doom: 'Doctor Doom: Resistance and Fire Resistance; sneak and swing an empty hand for a Doom Bolt',
  vibranium: 'Black Panther: invincible, Speed, Strength, Jump Boost; hits you shrug off charge your next strike',
  adamantium: 'Wolverine: healing factor, poison-proof; your bare hands strike with adamantium claws',
  hyperforged: 'Iron Man: double-tap jump to fly; swing an empty hand while flying or sneaking to fire a repulsor',
  captain: 'Captain America: Strength and Resistance; use the shield to throw it, sneak with it to block',
  titan: 'Thanos: great Strength, Resistance and extra hearts; set the six stones in the Infinity Gauntlet',
  uru: 'Thor: hold Mjölnir to fly (double-tap jump); sneak and swing it to call lightning; use it to throw it',
  spider: 'Spider-Man: climb walls; swing an empty hand to web-swing, sneak and swing to web a foe; spider-sense',
  hulk: 'Hulk: the angrier (the more hurt) the stronger; sneak and swing an empty hand on the ground to SMASH',
  pym: 'Ant-Man: sneak and swing an empty hand to change size: normal, small (fast, hard to hit), giant (strong)',
  mystic: 'Doctor Strange: the Cloak flies (double-tap jump); Sling Ring portals; the Eye of Agamotto turns back time',
  hellfire: 'Ghost Rider: fireproof; swing an empty hand to lash your chain, sneak and swing for the Penance Stare',
  atlantean: 'Aquaman: breathe and see underwater, swim fast; sneak and swing an empty hand in water to call the sea',
  loki: 'Loki: Speed and Resistance; sneak and swing an empty hand to vanish (invisible, a decoy left behind)',
  hydra: 'Red Skull: Strength and Resistance; the Tesseract blinks you where you look; sneak and swing for a Hydra blast',
  ultron: 'Ultron: Resistance, no need to breathe, sees in the dark; swing an empty hand for an eye beam, sneak and swing to fly up',
  symbiote: 'Venom: Strength, Speed and leaps; hits leave foes slowed; sneak and swing an empty hand to pull a foe in with a tendril',
};
// (Suit effects last 30 seconds and are topped up while 15 or more remain, so they never near their end: the game
// flashes an effect running out, and night vision flickers its last 10 seconds. Taking the suit off takes them away.)
let wanted = null; // effect → amplifier, while a player's suit effects are being worked out
const keep = (p, effect, amplifier) => {
  if (wanted) wanted.set(effect, Math.max(amplifier, wanted.get(effect) ?? -1));
  try { const e = p.getEffect(effect); if (!e || e.duration < 300 || e.amplifier < amplifier) p.addEffect(effect, 600, { amplifier, showParticles: false }); } catch { /* left */ }
};
function heroEffects(p, st) {
  wanted = new Map();
  try { heroEffectsIn(p, st); } finally {
    // (What the suit gave before and doesn't now: taken away, if it's still the suit's.)
    for (const [effect, amp] of st.applied ?? []) if (!wanted.has(effect)) { try { const e = p.getEffect(effect); if (e && e.amplifier === amp && e.duration > 0 && e.duration <= 600) p.removeEffect(effect); } catch { /* left */ } }
    st.applied = wanted; wanted = null;
  }
}
function heroEffectsIn(p, st) {
  for (const [effect, amp] of st.hero ? levelPowers(POWERS[st.hero] ?? [], st.level) : []) keep(p, effect, amp);
  if (st.hero === 'adamantium') {
    // (Wolverine's healing factor: faster the more he's hurt; poison and wither don't hold.)
    let low = false; try { const h = p.getComponent('minecraft:health'); low = h && h.currentValue < h.effectiveMax * 0.5; } catch { /* left */ }
    keep(p, 'regeneration', low ? 2 : 1);
    for (const bad of ['poison', 'wither']) { try { if (p.getEffect(bad)) p.removeEffect(bad); } catch { /* left */ } }
  }
  if (st.hero === 'hulk') {
    // (Rage: Strength II at full health, up to IV near death.)
    let rage = 0; try { const h = p.getComponent('minecraft:health'); rage = Math.min(2, Math.floor((1 - h.currentValue / h.effectiveMax) * 3)); } catch { /* left */ }
    keep(p, 'strength', 1 + rage);
  }
  if (st.hero === 'pym') {
    if (st.size === 'small') { keep(p, 'speed', 1); keep(p, 'jump_boost', 1); }
    if (st.size === 'giant') { keep(p, 'strength', 2); keep(p, 'resistance', 0); keep(p, 'slowness', 0); }
  } else if (st.size && st.size !== 'normal') setSize(p, st, 'normal');
  if (st.hero === 'atlantean' && p.isInWater) { keep(p, 'dolphins_grace', 0); keep(p, 'night_vision', 0); keep(p, 'strength', 1); }
  // Single pieces: Iron Man's and Black Panther's helmets see in the dark; Wolverine's chestplate heals.
  if ([gear('hyperforged', 'helmet'), gear('vibranium', 'helmet'), gear('doom', 'helmet')].includes(st.worn.helmet)) keep(p, 'night_vision', 0);
  if (st.worn.chestplate === gear('adamantium', 'chestplate') && st.hero !== 'adamantium') keep(p, 'regeneration', 0);
  if (st.hero !== st.heroWas || (st.hero && st.level !== st.levelWas)) { st.levelWas = st.level; if (st.hero) { say(p, `§6${st.level > 1 ? `§e★${st.level} ` : ''}${SUITED[st.hero]}`); try { p.playSound('random.levelup', { pitch: 1.4 }); } catch { /* left */ } } st.heroWas = st.hero; }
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
    try { target.applyDamage(Math.round(damage * levelScale(state.get(p.id)?.level)), { cause: 'entityAttack', damagingEntity: p }); } catch { /* gone */ }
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
  } else if (st?.hero === 'spider') {
    cooldown.set(p.id, now + 10);
    if (p.isSneaking) { const t = beam(p, { range: 20, damage: 1, particle: 'minecraft:snowflake_particle', sound: 'mob.spider.say', knock: 0 }); if (t) web(t); }
    else swing(p);
  } else if (st?.hero === 'hulk' && p.isSneaking && p.isOnGround) {
    cooldown.set(p.id, now + 40); smash(p);
  } else if (st?.hero === 'pym' && p.isSneaking) {
    cooldown.set(p.id, now + 10); setSize(p, st, nextSize(st.size));
  } else if (st?.hero === 'hellfire') {
    cooldown.set(p.id, now + 14);
    if (p.isSneaking) { const t = beam(p, { range: 16, damage: 6, particle: 'minecraft:soul_particle', sound: 'mob.wither.ambient', knock: 1.2 }); if (t) { try { t.addEffect('weakness', 200, { amplifier: 1 }); t.addEffect('slowness', 200, { amplifier: 1 }); } catch { /* gone */ } } }
    else { const t = beam(p, { range: 10, damage: 7, fire: 4, particle: 'minecraft:basic_flame_particle', sound: 'random.anvil_land', knock: -1.2 }); if (t) say(p, '§6Chain lash'); }
  } else if (st?.hero === 'loki' && p.isSneaking) {
    cooldown.set(p.id, now + 200); vanish(p);
  } else if (st?.hero === 'hydra' && p.isSneaking) {
    cooldown.set(p.id, now + 20); beam(p, { range: 22, damage: 8, particle: 'minecraft:blue_flame_particle', sound: 'beacon.power', knock: 1 });
  } else if (st?.hero === 'ultron') {
    if (p.isSneaking) { cooldown.set(p.id, now + 30); try { p.applyKnockback({ x: 0, z: 0 }, 1.2); p.addEffect('slow_falling', 80, { showParticles: false }); } catch { /* left */ } }
    else { cooldown.set(p.id, now + 12); beam(p, { range: 24, damage: 8, particle: 'minecraft:redstone_ore_dust_particle', sound: 'beacon.power' }); }
  } else if (st?.hero === 'symbiote' && p.isSneaking) {
    cooldown.set(p.id, now + 16); const t = beam(p, { range: 14, damage: 4, particle: 'minecraft:sculk_soul_particle', sound: 'mob.warden.attack', knock: -1.6 }); if (t) { try { t.addEffect('slowness', 60, { amplifier: 2 }); } catch { /* gone */ } }
  } else if (st?.hero === 'atlantean' && p.isSneaking && p.isInWater) {
    cooldown.set(p.id, now + 600); callTheSea(p);
  }
});
// Thor: Mjölnir swung while sneaking calls lightning down where you look.
world.afterEvents.playerSwingStart.subscribe(({ player: p, heldItemStack }) => {
  if (heldItemStack?.typeId !== MJOLNIR || !p.isSneaking) return;
  const st = state.get(p.id); const now = system.currentTick;
  if (st?.hero !== 'uru' || (cooldown.get(p.id) ?? 0) > now) return; cooldown.set(p.id, now + 30);
  let at = null; try { const hit = p.getBlockFromViewDirection({ maxDistance: 40 }); if (hit?.block) at = { x: hit.block.location.x + 0.5, y: hit.block.location.y + 1, z: hit.block.location.z + 0.5 }; } catch { /* none */ }
  if (!at) { try { const e = p.getEntitiesFromViewDirection({ maxDistance: 40 }).find((h) => h.entity.id !== p.id)?.entity; if (e) at = e.location; } catch { /* none */ } }
  if (!at) return;
  try { p.dimension.spawnEntity('minecraft:lightning_bolt', at); } catch { /* unloaded */ }
});
// Wolverine's claws (a bare hand); Black Panther's stored energy, released on a strike.
world.afterEvents.entityHitEntity.subscribe(({ damagingEntity: p, hitEntity: e }) => {
  if (p?.typeId !== 'minecraft:player') return;
  const st = state.get(p.id); if (!st) return;
  if (st.hero === 'adamantium' && !get(p, EquipmentSlot.Mainhand)) {
    try { e.applyDamage(9, { cause: 'entityAttack', damagingEntity: p }); p.dimension.spawnParticle('minecraft:critical_hit_emitter', e.location); p.playSound('item.trident.hit'); } catch { /* gone */ }
  }
  if (st.hero === 'pym' && (st.size === 'small' || st.size === 'giant')) {
    const big = st.size === 'giant'; const d = { x: e.location.x - p.location.x, z: e.location.z - p.location.z }; const l = Math.hypot(d.x, d.z) || 1;
    try { e.applyDamage(big ? 6 : 4, { cause: 'entityAttack', damagingEntity: p }); e.applyKnockback({ x: (d.x / l) * (big ? 2.5 : 1), z: (d.z / l) * (big ? 2.5 : 1) }, big ? 0.7 : 0.3); } catch { /* gone */ }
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
// Mjölnir thrown (Thor only: "whosoever holds this hammer, if he be worthy"); the Sling Ring; the Eye of Agamotto.
const history = new Map(); // player id → [{ tick, at, dim, hp }] (Doctor Strange's last few seconds)
world.afterEvents.itemUse.subscribe(({ source: p, itemStack }) => {
  if (p?.typeId !== 'minecraft:player') return;
  const type = itemStack?.typeId; if (type !== MJOLNIR && type !== SLING_RING && type !== EYE_OF_AGAMOTTO) return;
  const st = refresh(p); const now = system.currentTick;
  if (type === MJOLNIR) {
    if (st.hero !== 'uru') { say(p, '§7Only the worthy (a full Uru suit) can wield its power'); return; }
    // (A level-5 Mjölnir, used while sneaking: the Bifrost.)
    if (p.isSneaking) { if (itemLevel(itemStack) >= MAX_LEVEL) { bifrostMenu(p).catch(() => {}); } else say(p, `§7The Bifrost answers only a level ${MAX_LEVEL} Mjölnir (this one is level ${itemLevel(itemStack)}: forge it at the Hero Forge)`); return; }
    if ((cooldown.get(p.id) ?? 0) > now) return; cooldown.set(p.id, now + 20);
    beam(p, { range: 24, damage: 12, particle: 'minecraft:electric_spark_particle', sound: 'item.trident.throw', knock: 1.4 });
    try { p.playSound('item.trident.return'); } catch { /* left */ }
    return;
  }
  if (st.hero !== 'mystic') { say(p, '§7Only Doctor Strange (a full Mystic suit) can use it'); return; }
  if (type === SLING_RING) {
    const ring = itemStack;
    if (p.isSneaking) {
      ring.setDynamicProperty(K('portal'), JSON.stringify({ x: p.location.x, y: p.location.y, z: p.location.z, dim: p.dimension.id }));
      put(p, EquipmentSlot.Mainhand, ring); circle(p.dimension, p.location); say(p, '§6Portal point set here: use the Sling Ring to open a way back'); return;
    }
    let to = null; try { to = JSON.parse(ring.getDynamicProperty(K('portal')) ?? 'null'); } catch { to = null; }
    if (!to) { say(p, '§7Sneak and use the Sling Ring to set where its portal opens'); return; }
    const from = { x: p.location.x, y: p.location.y, z: p.location.z, dim: p.dimension.id };
    circle(p.dimension, p.location);
    try { p.teleport({ x: to.x, y: to.y, z: to.z }, { dimension: world.getDimension(to.dim) }); } catch { /* left */ }
    ring.setDynamicProperty(K('portal'), JSON.stringify(from)); put(p, EquipmentSlot.Mainhand, ring); // (and back the other way next time)
    say(p, '§6Through the portal (use again to go back)'); return;
  }
  if ((cooldown.get(`${p.id}:eye`) ?? 0) > now) { say(p, `§7The Eye of Agamotto rests (${Math.ceil(((cooldown.get(`${p.id}:eye`)) - now) / 20)} s)`); return; }
  const back = rewindTo(history.get(p.id) ?? [], now, 100); if (!back) return;
  cooldown.set(`${p.id}:eye`, now + 600);
  try { p.teleport(back.at, { dimension: world.getDimension(back.dim) }); } catch { /* left */ }
  try { p.getComponent('minecraft:health').setCurrentValue(back.hp); } catch { /* left */ }
  try { p.dimension.spawnParticle('minecraft:totem_particle', p.location); } catch { /* left */ }
  say(p, '§aTime turned back five seconds');
});
function circle(dim, at) { for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; try { dim.spawnParticle('minecraft:basic_flame_particle', { x: at.x + Math.cos(a) * 1.2, y: at.y + 1 + Math.sin(a) * 1.2, z: at.z }); } catch { /* unloaded */ } } }

// Spider-Man's webs: a sling toward where you look; a trapped foe slowed in a cobweb.
function swing(p) {
  let hit = null; try { hit = p.getBlockFromViewDirection({ maxDistance: 32 }); } catch { /* none */ }
  if (!hit?.block) { say(p, '§7Nothing to web to'); return; }
  const to = hit.block.location; const d = { x: to.x + 0.5 - p.location.x, y: to.y - p.location.y, z: to.z + 0.5 - p.location.z }; const l = Math.hypot(d.x, d.y, d.z) || 1;
  const pull = Math.min(2.5, 0.6 + l * 0.08);
  for (let k = 1; k < l; k += 1.5) { try { p.dimension.spawnParticle('minecraft:snowflake_particle', { x: p.location.x + (d.x / l) * k, y: p.location.y + 1.5 + (d.y / l) * k, z: p.location.z + (d.z / l) * k }); } catch { /* unloaded */ } }
  try { p.applyKnockback({ x: (d.x / l) * pull, z: (d.z / l) * pull }, Math.max(0.4, (d.y / l) * pull + 0.4)); p.playSound('mob.spider.step'); } catch { /* left */ }
}
function web(t) {
  try { t.addEffect('slowness', 100, { amplifier: 3 }); } catch { /* gone */ }
  try { const b = t.dimension.getBlock({ x: Math.floor(t.location.x), y: Math.floor(t.location.y), z: Math.floor(t.location.z) }); if (b?.typeId === 'minecraft:air') b.setType('minecraft:web'); } catch { /* unloaded */ }
}
// The Hulk's smash: everything within 6 blocks takes a blow and is thrown up and away.
function smash(p) {
  let rage = 0; try { const h = p.getComponent('minecraft:health'); rage = Math.round((1 - h.currentValue / h.effectiveMax) * 8); } catch { /* left */ }
  try { p.dimension.spawnParticle('minecraft:huge_explosion_emitter', p.location); p.dimension.playSound('random.explode', p.location); } catch { /* left */ }
  let near = []; try { near = p.dimension.getEntities({ location: p.location, maxDistance: 6, excludeTypes: ['minecraft:item', 'minecraft:xp_orb'] }); } catch { /* none */ }
  for (const e of near) {
    if (e.id === p.id || !e.getComponent?.('minecraft:health')) continue;
    const d = { x: e.location.x - p.location.x, z: e.location.z - p.location.z }; const l = Math.hypot(d.x, d.z) || 1;
    try { e.applyDamage(10 + rage, { cause: 'entityAttack', damagingEntity: p }); e.applyKnockback({ x: (d.x / l) * 1.6, z: (d.z / l) * 1.6 }, 0.8); } catch { /* gone */ }
  }
  say(p, '§2HULK SMASH!');
}
// Ant-Man's size: how he looks (an animation scales him), and what each size does (above, and in damage and hits).
function setSize(p, st, size) {
  st.size = size;
  try { p.runCommand(`playanimation @s animation.${NS}.size_${size} none 0 "0" ${NS}_size`); } catch { /* left */ }
  try { p.playSound(size === 'small' ? 'random.pop' : size === 'giant' ? 'mob.ravager.roar' : 'random.orb'); } catch { /* left */ }
  if (st.hero === 'pym') say(p, `§cAnt-Man: ${size}`);
  if (size !== 'giant') { for (const e of ['strength', 'slowness']) { try { p.removeEffect(e); } catch { /* left */ } } }
}
// Aquaman calls the sea: dolphins and axolotls (they hunt what swims) come to his side.
function callTheSea(p) {
  for (const [type, n] of [['minecraft:dolphin', 2], ['minecraft:axolotl', 2]]) for (let i = 0; i < n; i++) {
    try { p.dimension.spawnEntity(type, { x: p.location.x + (i ? 1.5 : -1.5), y: p.location.y, z: p.location.z + (type.includes('dolphin') ? 1.5 : -1.5) }); } catch { /* unloaded */ }
  }
  say(p, '§bThe sea answers');
}
// Wall-climbing (Spider-Man), Ghost Rider's fire trail, and Doctor Strange's memory of the last seconds.
system.runInterval(() => {
  for (const p of world.getAllPlayers()) {
    const st = state.get(p.id); if (!st?.hero) continue;
    if (st.hero === 'spider') {
      let move = { x: 0, y: 0 }; try { move = p.inputInfo.getMovementVector(); } catch { /* left */ }
      if (move.y > 0.3) {
        const v = p.getViewDirection(); const h = Math.hypot(v.x, v.z) || 1;
        // (A wall at the feet or the head: climb. Past its top edge, with it just under the feet: a push up and over.)
        const ax = Math.floor(p.location.x + (v.x / h) * 0.8); const az = Math.floor(p.location.z + (v.z / h) * 0.8);
        const solid = (y) => { try { const b = p.dimension.getBlock({ x: ax, y: Math.floor(y), z: az }); return !!b && b.typeId !== 'minecraft:air' && !b.isLiquid && !/light_block/.test(b.typeId); } catch { return false; } };
        const y = p.location.y;
        if (solid(y + 0.1) || solid(y + 1.1)) { try { p.applyKnockback({ x: (v.x / h) * 0.05, z: (v.z / h) * 0.05 }, 0.3); } catch { /* left */ } }
        else if (solid(y - 0.6) && !p.isOnGround) { try { p.applyKnockback({ x: (v.x / h) * 0.3, z: (v.z / h) * 0.3 }, 0.25); } catch { /* left */ } }
      }
    }
    if (st.hero === 'hellfire' && p.isSprinting) {
      try { p.dimension.spawnParticle('minecraft:basic_flame_particle', p.location); } catch { /* unloaded */ }
      let near = []; try { near = p.dimension.getEntities({ location: p.location, maxDistance: 1.8, excludeTypes: ['minecraft:item', 'minecraft:xp_orb'] }); } catch { /* none */ }
      for (const e of near) if (e.id !== p.id) { try { e.setOnFire(3, true); } catch { /* gone */ } }
    }
  }
}, 2);
system.runInterval(() => {
  for (const p of world.getAllPlayers()) {
    const st = state.get(p.id);
    if (st?.hero === 'mystic') {
      let hp = 20; try { hp = p.getComponent('minecraft:health').currentValue; } catch { /* left */ }
      const h = history.get(p.id) ?? []; h.push({ tick: system.currentTick, at: { ...p.location }, dim: p.dimension.id, hp }); if (h.length > 14) h.shift(); history.set(p.id, h);
    }
    if (st?.hero === 'spider') {
      // (Spider-sense: what's hostile close by.)
      let n = 0; try { n = p.dimension.getEntities({ location: p.location, maxDistance: 12, families: ['monster'] }).length; } catch { /* none */ }
      if (n && n !== st.sense) say(p, `§cSpider-sense: ${n} nearby`); st.sense = n;
    }
  }
}, 10);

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

world.afterEvents.playerSpawn.subscribe(({ player: p }) => { hover(p, false); });
world.afterEvents.playerLeave.subscribe(({ playerId }) => { state.delete(playerId); flying.delete(playerId); lastJump.delete(playerId); lights.delete(playerId); });

// ---------- 3.2.0: hero levels and the Hero Forge ----------
const LEVEL = K('level');
/** An item's hero level (1 if it's never been forged). */
export function itemLevel(it) { if (!it) return 1; try { return Number(it.getDynamicProperty(LEVEL) ?? 1) || 1; } catch { return 1; } }
/** Sets an item's level, with a ★ line in its lore (its other lines kept). */
export function setItemLevel(it, n) {
  try { it.setDynamicProperty(LEVEL, n); } catch { /* stackable */ }
  try { const lore = (it.getLore?.() ?? []).filter((l) => !String(l).includes('★ Level')); it.setLore([`§6★ Level ${n}${n >= MAX_LEVEL ? ' (max)' : ''}`, ...lore]); } catch { /* left */ }
  return it;
}
const invOf = (p) => { try { return p.getComponent('minecraft:inventory')?.container; } catch { return undefined; } };
const niceName = (t) => t.split(':')[1].split('_').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
/** The Hero Forge: pick two of the same piece at the same level; for some experience, they become one a level up. */
export async function forgeMenu(p) {
  const c = invOf(p); if (!c) return;
  const items = []; for (let i = 0; i < c.size; i++) { const it = c.getItem(i); items.push(it ? { typeId: it.typeId, level: itemLevel(it) } : null); }
  const pairs = forgePairs(items, levelled, MAX_LEVEL);
  const f = new ActionFormData().title('Hero Forge').body(pairs.length ? `Two of the same piece at the same level make one a level up (to ${MAX_LEVEL}). A suit works at its lowest piece's level: level up all four.\n§7Your experience: ${p.level} levels` : `Carry two of the same suit piece or hero item at the same level (two Thor chestplates at level 1, say) and they forge into one a level up, to ${MAX_LEVEL}.\nA suit works at its lowest piece's level, so level up all four.`);
  for (const pr of pairs) f.button(`${niceName(pr.typeId)}: ★${pr.level} + ★${pr.level} → ★${pr.level + 1}\n§8${forgeCost(pr.level + 1)} levels of experience`);
  const r = await f.show(p).catch(() => ({ canceled: true })); if (r.canceled || r.selection == null || !pairs[r.selection]) return;
  return forge(p, pairs[r.selection]);
}
export function forge(p, pr) {
  const c = invOf(p); const cost = forgeCost(pr.level + 1);
  if ((p.level ?? 0) < cost && !creative(p)) { say(p, `§cThat takes ${cost} levels of experience (you have ${p.level})`); return false; }
  const [a, b] = pr.slots.map((i) => c.getItem(i)); if (!a || !b || a.typeId !== pr.typeId || b.typeId !== pr.typeId || itemLevel(a) !== pr.level || itemLevel(b) !== pr.level) return false;
  const out = setItemLevel(a.clone(), pr.level + 1);
  c.setItem(pr.slots[1], undefined); c.setItem(pr.slots[0], out);
  if (!creative(p)) { try { p.addLevels(-cost); } catch { /* left */ } }
  try { p.playSound('random.anvil_use', { pitch: 0.8 }); p.dimension.spawnParticle('minecraft:totem_particle', p.location); } catch { /* left */ }
  say(p, `§6${niceName(pr.typeId)} forged to ★${pr.level + 1}${pr.level + 1 >= MAX_LEVEL ? ' (max)' : ''}`); return true;
}
const creative = (p) => { try { return String(p.getGameMode()).toLowerCase() === 'creative'; } catch { return false; } };
world.beforeEvents.playerInteractWithBlock.subscribe((ev) => {
  if (ev.block?.typeId !== HERO_FORGE || !ev.isFirstEvent) return; ev.cancel = true; const p = ev.player; system.run(() => forgeMenu(p).catch(() => {}));
});

// ---------- 3.3.0: the villains' powers and things ----------
/** Loki: gone from sight for 6 seconds, a decoy armor stand left where he stood. */
export function vanish(p) {
  try { p.addEffect('invisibility', 120, { showParticles: false }); p.addEffect('speed', 120, { amplifier: 1, showParticles: false }); } catch { /* left */ }
  try { const d = p.dimension.spawnEntity('minecraft:armor_stand', p.location); d.nameTag = p.name; system.runTimeout(() => { try { d.remove(); } catch { /* gone */ } }, 120); } catch { /* unloaded */ }
  try { p.dimension.spawnParticle('minecraft:villager_happy', p.location); } catch { /* unloaded */ } say(p, '§aNow you see me…');
}
/** Venom: a hit leaves the foe slowed. */
world.afterEvents.entityHitEntity.subscribe(({ damagingEntity: p, hitEntity: e }) => {
  if (p?.typeId !== 'minecraft:player' || state.get(p.id)?.hero !== 'symbiote') return; try { e.addEffect('slowness', 40, { amplifier: 1 }); } catch { /* gone */ }
});
const itemCd = new Map();
/**
 * Loki's Scepter: the mob you look at fights for you a while (it's set on the nearest other creature, Weakness on it
 * meanwhile, and glows); the Tesseract: blink to where you look (farther a level); Ultron's Core: a burst that knocks
 * every creature round you away. All stronger a level.
 */
world.afterEvents.itemUse.subscribe(({ source: p, itemStack: it }) => {
  if (p?.typeId !== 'minecraft:player' || ![LOKI_SCEPTER, TESSERACT, ULTRON_CORE].includes(it?.typeId)) return;
  const key = `${p.id}:${it.typeId}`; const now = system.currentTick; if ((itemCd.get(key) ?? 0) > now) { say(p, '§7Not ready yet'); return; }
  const lv = itemLevel(it);
  if (it.typeId === TESSERACT) {
    const reach = 16 + 8 * (lv - 1); let hit; try { hit = p.getBlockFromViewDirection({ maxDistance: reach }); } catch { hit = undefined; }
    const v = p.getViewDirection(); const to = hit?.block ? { x: hit.block.location.x + 0.5, y: hit.block.location.y + 1, z: hit.block.location.z + 0.5 } : { x: p.location.x + v.x * reach, y: p.location.y + Math.max(0, v.y * reach), z: p.location.z + v.z * reach };
    try { p.dimension.spawnParticle('minecraft:portal_reverse_particle', p.location); p.teleport(to); p.dimension.playSound('mob.endermen.portal', to); } catch { /* unloaded */ }
    itemCd.set(key, now + Math.max(20, 80 - 15 * (lv - 1)));
  }
  if (it.typeId === ULTRON_CORE) {
    let near = []; try { near = p.dimension.getEntities({ location: p.location, maxDistance: 6 + lv, excludeTypes: ['minecraft:item', 'minecraft:xp_orb', 'minecraft:player'] }); } catch { near = []; }
    for (const e of near) { const dx = e.location.x - p.location.x; const dz = e.location.z - p.location.z; const l = Math.hypot(dx, dz) || 1; try { e.applyDamage(4 + 2 * lv, { cause: 'entityAttack', damagingEntity: p }); e.applyKnockback({ x: (dx / l) * 2, z: (dz / l) * 2 }, 0.5); } catch { /* gone */ } }
    try { p.dimension.spawnParticle('minecraft:huge_explosion_emitter', p.location); p.dimension.playSound('random.explode', p.location); } catch { /* unloaded */ }
    itemCd.set(key, now + Math.max(40, 160 - 25 * (lv - 1)));
  }
  if (it.typeId === LOKI_SCEPTER && p.isSneaking && lv >= MAX_LEVEL) {
    // (A level-5 Scepter, used while sneaking: Loki steps to any spot he can see, up to 96 blocks.)
    let hit; try { hit = p.getBlockFromViewDirection({ maxDistance: 96 }); } catch { hit = undefined; }
    if (!hit?.block) { say(p, '§7Look at the ground where you want to be'); return; }
    const to = { x: hit.block.location.x + 0.5, y: hit.block.location.y + 1, z: hit.block.location.z + 0.5 };
    try { p.dimension.spawnParticle('minecraft:villager_happy', p.location); p.teleport(to); p.dimension.spawnParticle('minecraft:villager_happy', to); p.dimension.playSound('mob.endermen.portal', to); } catch { /* unloaded */ }
    itemCd.set(key, now + 30); return;
  }
  if (it.typeId === LOKI_SCEPTER) {
    let target; try { target = p.getEntitiesFromViewDirection({ maxDistance: 16 })[0]?.entity; } catch { target = undefined; }
    if (!target || target.typeId === 'minecraft:player') { say(p, '§7Look at a creature to bend its mind'); return; }
    let foe; try { foe = target.dimension.getEntities({ location: target.location, maxDistance: 16, excludeTypes: ['minecraft:item', 'minecraft:xp_orb', 'minecraft:player', 'minecraft:armor_stand'] }).find((e) => e.id !== target.id); } catch { foe = undefined; }
    const secs = 10 + 5 * (lv - 1);
    try { target.addEffect('glowing', secs * 20, { showParticles: false }); target.nameTag = `§a${p.name}'s thrall`; if (foe) target.applyDamage(0, { cause: 'entityAttack', damagingEntity: foe }); if (foe) foe.applyDamage(1, { cause: 'entityAttack', damagingEntity: target }); } catch { /* gone */ }
    say(p, `§aThe Scepter bends its mind for ${secs} seconds`); try { p.dimension.spawnParticle('minecraft:blue_flame_particle', target.location); } catch { /* unloaded */ }
    system.runTimeout(() => { try { target.nameTag = ''; } catch { /* gone */ } }, secs * 20);
    itemCd.set(key, now + 200);
  }
});
