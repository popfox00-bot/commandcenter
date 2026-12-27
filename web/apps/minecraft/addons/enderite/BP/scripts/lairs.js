// Superheroes 3.0.0 in the game: the lairs' cores wake each hero as a boss (once) with their goons; the bosses'
// powers; a beaten boss's whole suit; Thanos's Infinity Gauntlet (its six stones socketed: 30 seconds of Creative once a
// Minecraft day, teleporting where you look, rewinding 10 seconds); Lair Maps, sold by Cartographers (sneak and use
// one), which lead to a hero's lair built for you far off.
import { UI, iconOf, effectIcon } from './cc-guide.js'; // (the shared menu style)
import { world, system, ItemStack, EquipmentSlot, GameMode, LocationWaypoint, WaypointTexture, CommandPermissionLevel, CustomCommandParamType, CustomCommandStatus } from '@minecraft/server';
import { ActionFormData } from '@minecraft/server-ui';
import { NS, LAIRS, BOSS, GOON, GAUNTLET, LAIR_MAP, STONES, stoneId, lairBlock, suitDrop, LAIR_RARITY } from './data.js';
import { rewindTo, lairFor, NATURAL } from './logic.js';
import { CORES, SIZES } from './lair-cores.js'; // (made by the builder: each lair's core in its building)
export const CORES_FOR_TEST = CORES;

const K = (s) => `${NS}:${s}`;
const say = (p, t) => { try { p.onScreenDisplay.setActionBar(t); } catch { /* gone */ } };
const sound = (where, s, pitch = 1) => { try { where.playSound(s, { pitch }); } catch { /* gone */ } };
const inv = (p) => { try { return p.getComponent('minecraft:inventory')?.container; } catch { return undefined; } };
const held = (p) => { try { return p.getComponent('minecraft:equippable')?.getEquipment(EquipmentSlot.Mainhand); } catch { return undefined; } };
const setHeld = (p, it) => { try { p.getComponent('minecraft:equippable')?.setEquipment(EquipmentSlot.Mainhand, it); } catch { /* gone */ } };
const lairOf = (hero) => LAIRS.find((l) => l.hero === hero);
const near = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
// ---------- places, for the Minimap pack (if it's there): lairs found and lairs mapped ----------
const ccPlace = (place) => { try { system.sendScriptEvent('cc:place', JSON.stringify({ source: 'Superheroes', ...place })); } catch { /* none */ } };
const found = () => { try { return JSON.parse(world.getDynamicProperty(K('lairs_found')) ?? '[]'); } catch { return []; } };
function noteLair(hero, dim, at) {
  const L = lairOf(hero); const place = { hero, id: `lair:${dim.id}:${at.x},${at.y},${at.z}`, type: 'lair', name: `${L.name} (${L.boss})`, x: at.x, y: at.y, z: at.z, dim: dim.id };
  const all = found().filter((p) => p.id !== place.id); all.push(place); try { world.setDynamicProperty(K('lairs_found'), JSON.stringify(all.slice(-200))); } catch { /* full */ }
  ccPlace(place);
}
system.afterEvents.scriptEventReceive.subscribe(({ id }) => {
  if (id !== 'cc:places_request') return;
  for (const p of found()) ccPlace(p);
  for (const e of (() => { try { return JSON.parse(world.getDynamicProperty(K('pending_lairs')) ?? '[]'); } catch { return []; } })()) { const L = lairOf(e.hero); if (L) ccPlace({ id: `lairmap:${e.hero}:${e.x},${e.z}`, type: 'lair_map', name: `${L.name} (map)`, x: e.x, y: 64, z: e.z, dim: 'minecraft:overworld' }); }
});

// ---------- the lair core: a player near wakes the boss and goons; then it's a lamp ----------
/** The boss and goons of a lair, at its core. → the boss. */
export function wakeLair(dim, at, hero) {
  const L = lairOf(hero); if (!L) return undefined;
  const spot = { x: at.x + 0.5, y: at.y + 1, z: at.z + 0.5 };
  let boss; try { boss = dim.spawnEntity(BOSS, spot); boss.triggerEvent(K(`as_${hero}`)); boss.nameTag = L.boss; boss.setDynamicProperty(K('hero'), hero); } catch { return undefined; }
  const n = L.goons ?? (L.thanos ? 6 : 4);
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2; const g = { x: spot.x + Math.cos(a) * 3, y: spot.y, z: spot.z + Math.sin(a) * 3 };
    try { const e = dim.spawnEntity(GOON, g); e.triggerEvent(K(`as_${hero}`)); e.nameTag = L.goon; e.setDynamicProperty(K('hero'), hero); } catch { /* unloaded */ }
  }
  try { dim.getBlock(at)?.setType(lairBlock(hero, 'lamp')); } catch { /* left */ }
  noteLair(hero, dim, at);
  try { dim.playSound(L.thanos ? 'mob.wither.spawn' : 'mob.evocation_illager.prepare_summon', spot); } catch { /* left */ }
  for (const p of dim.getPlayers({ location: spot, maxDistance: 40 })) { say(p, `§c${L.boss} awakens in the ${L.name}!`); try { p.sendMessage(`§c${L.boss}§r and their ${L.goon}s guard the ${L.name}.`); } catch { /* gone */ } }
  return boss;
}
const coreHero = (typeId) => { const m = /^superhero:(.+)_lair_core$/.exec(typeId ?? ''); return m ? m[1] : null; };
export function onCoreTick({ block, dimension }) {
  const hero = coreHero(block?.typeId); if (!hero) return;
  const at = { x: block.location.x, y: block.location.y, z: block.location.z };
  let players = []; try { players = dimension.getPlayers({ location: { x: at.x + 0.5, y: at.y + 1, z: at.z + 0.5 }, maxDistance: 20 }); } catch { return; }
  if (players.some((p) => { try { return String(p.getGameMode()).toLowerCase() !== 'spectator'; } catch { return true; } })) wakeLair(dimension, at, hero);
}
// (3.x woke lairs from a ticking block component on the core; that made the game show the core as unknown, so the
// script wakes them itself now: wakeNear.)

// ---------- the bosses' powers (every 2 seconds, at the nearest player within 16) ----------
const POWERS = {
  fireball: (b, p) => shoot(b, p, 'minecraft:small_fireball', 1.2),
  repulsor: (b, p) => { shoot(b, p, 'minecraft:small_fireball', 1.5); try { b.addEffect('levitation', 20, { amplifier: 0, showParticles: false }); } catch { /* gone */ } },
  pounce: (b, p) => { const d = dirTo(b, p); try { b.applyImpulse({ x: d.x * 1.4, y: 0.4, z: d.z * 1.4 }); } catch { /* gone */ } },
  regenerate: (b) => { try { const h = b.getComponent('minecraft:health'); h.setCurrentValue(Math.min(h.effectiveMax, h.currentValue + 6)); b.dimension.spawnParticle('minecraft:heart_particle', { ...b.location, y: b.location.y + 2 }); } catch { /* gone */ } },
  shield: (b, p) => { if (near(b.location, p.location) < 12) hurt(p, b, 5, 1.2); },
  lightning: (b, p) => { try { b.dimension.spawnEntity('minecraft:lightning_bolt', p.location); } catch { /* unloaded */ } },
  web: (b, p) => { const f = { x: Math.floor(p.location.x), y: Math.floor(p.location.y), z: Math.floor(p.location.z) }; try { const bl = p.dimension.getBlock(f); if (bl?.typeId === 'minecraft:air') { bl.setType('minecraft:web'); system.runTimeout(() => { try { if (p.dimension.getBlock(f)?.typeId === 'minecraft:web') p.dimension.getBlock(f).setType('minecraft:air'); } catch { /* left */ } }, 80); } } catch { /* left */ } },
  swarm: (b) => { let n = 0; try { n = b.dimension.getEntities({ location: b.location, maxDistance: 12, type: 'minecraft:silverfish' }).length; } catch { /* none */ } if (n < 4) { try { b.dimension.spawnEntity('minecraft:silverfish', b.location); } catch { /* left */ } } },
  blink: (b, p) => { const v = p.getViewDirection(); try { b.teleport({ x: p.location.x - v.x * 2, y: p.location.y, z: p.location.z - v.z * 2 }); p.addEffect('blindness', 40, { showParticles: false }); } catch { /* left */ } },
  hellfire: (b, p) => { try { p.setOnFire(4, true); b.dimension.spawnParticle('minecraft:mobflame_single', p.location); } catch { /* gone */ } },
  tide: (b, p) => { const d = dirTo(p, b); try { p.applyKnockback({ x: d.x * 0.8, z: d.z * 0.8 }, 0.2); p.addEffect('slowness', 60, { amplifier: 1 }); } catch { /* gone */ } },
  smash: (b, p) => { if (near(b.location, p.location) < 6) { hurt(p, b, 6, 1.6); try { b.dimension.spawnParticle('minecraft:huge_explosion_emitter', b.location); } catch { /* left */ } } },
  snap: (b, p) => { try { p.addEffect('wither', 80, { amplifier: 1 }); b.dimension.spawnEntity('minecraft:lightning_bolt', p.location); } catch { /* left */ } POWERS.swarmOutriders(b); },
  // (3.3.0, the villains.) Loki: a decoy of himself and a blink behind you; Red Skull: the Tesseract throws you;
  // Ultron: calls sentries and fires a beam; Venom: tendrils pull you in and bite.
  illusion: (b, p) => { POWERS.blink(b, p); try { const d = b.dimension.spawnEntity('minecraft:armor_stand', b.location); d.nameTag = '§aLoki?'; system.runTimeout(() => { try { d.remove(); } catch { /* gone */ } }, 60); } catch { /* unloaded */ } },
  tesseract: (b, p) => { try { p.teleport({ x: p.location.x + (Math.random() - 0.5) * 12, y: p.location.y + 3, z: p.location.z + (Math.random() - 0.5) * 12 }); b.dimension.spawnParticle('minecraft:portal_reverse_particle', p.location); p.addEffect('nausea', 80, { showParticles: false }); } catch { /* left */ } },
  drones: (b, p) => { shoot(b, p, 'minecraft:small_fireball', 1.6); let n = 0; try { n = b.dimension.getEntities({ location: b.location, maxDistance: 16, type: GOON }).length; } catch { /* none */ } if (n < 5) { try { const e = b.dimension.spawnEntity(GOON, b.location); e.triggerEvent(K('as_ultron')); } catch { /* unloaded */ } } },
  tendrils: (b, p) => { const d = dirTo(p, b); try { p.applyKnockback({ x: d.x * 1.2, z: d.z * 1.2 }, 0.3); if (near(b.location, p.location) < 4) hurt(p, b, 6, 0.4); p.addEffect('slowness', 40, { amplifier: 1 }); } catch { /* gone */ } },
  swarmOutriders: (b) => { let n = 0; try { n = b.dimension.getEntities({ location: b.location, maxDistance: 16, type: GOON }).length; } catch { /* none */ } if (n < 6) { try { const e = b.dimension.spawnEntity(GOON, b.location); e.triggerEvent(K('as_titan')); e.nameTag = 'Outrider'; e.setDynamicProperty(K('hero'), 'titan'); } catch { /* left */ } } },
};
function dirTo(a, b) { const dx = b.location.x - a.location.x; const dz = b.location.z - a.location.z; const l = Math.hypot(dx, dz) || 1; return { x: dx / l, z: dz / l }; }
function hurt(p, b, n, push) { try { p.applyDamage(n, { cause: 'entityAttack', damagingEntity: b }); const d = dirTo(b, p); p.applyKnockback({ x: d.x * push, z: d.z * push }, 0.35); } catch { /* gone */ } }
function shoot(b, p, type, speed) {
  const from = { x: b.location.x, y: b.location.y + 1.6, z: b.location.z }; const to = { x: p.location.x, y: p.location.y + 1, z: p.location.z };
  const d = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z }; const l = Math.hypot(d.x, d.y, d.z) || 1;
  try { const e = b.dimension.spawnEntity(type, { x: from.x + d.x / l, y: from.y + d.y / l, z: from.z + d.z / l }); e.getComponent('minecraft:projectile')?.shoot({ x: (d.x / l) * speed, y: (d.y / l) * speed, z: (d.z / l) * speed }); } catch { /* left */ }
}
system.runInterval(() => {
  for (const id of ['minecraft:overworld', 'minecraft:nether', 'minecraft:the_end']) {
    let bosses = []; try { bosses = world.getDimension(id)?.getEntities({ type: BOSS }) ?? []; } catch { continue; }
    for (const b of bosses) {
      const L = lairOf(b.getDynamicProperty(K('hero'))); if (!L) continue;
      let p; try { p = b.dimension.getPlayers({ location: b.location, maxDistance: 16, closest: 1 })[0]; } catch { p = undefined; }
      if (p) POWERS[L.ability]?.(b, p);
    }
  }
}, 40);

// ---------- a beaten boss: their whole suit; goons now and then their hero's material ----------
export function dropSuit(dim, at, hero) {
  const d = suitDrop(hero); const out = [];
  for (const t of d.items) { try { out.push(dim.spawnItem(new ItemStack(t), at)); } catch { /* unloaded */ } }
  (d.leather ?? []).forEach(([red, green, blue], k) => {
    const it = new ItemStack(['minecraft:leather_helmet', 'minecraft:leather_chestplate', 'minecraft:leather_leggings', 'minecraft:leather_boots'][k]);
    try { it.getComponent('minecraft:dyeable').color = { red, green, blue }; } catch { /* undyed */ }
    try { out.push(dim.spawnItem(it, at)); } catch { /* unloaded */ }
  });
  return out;
}
world.afterEvents.entityDie.subscribe(({ deadEntity: e }) => {
  if (e?.typeId !== BOSS && e?.typeId !== GOON) return;
  let hero; let at; let dim; try { hero = e.getDynamicProperty(K('hero')); at = { ...e.location }; dim = e.dimension; } catch { return; }
  const L = lairOf(hero); if (!L) return;
  if (e.typeId === BOSS) {
    dropSuit(dim, at, hero);
    for (const p of dim.getPlayers({ location: at, maxDistance: 48 })) { say(p, `§6${L.boss} is beaten: their suit is yours`); sound(p, 'random.totem'); }
  } else if (Math.random() < 0.3 && L.material !== 'gamma_trousers') { try { dim.spawnItem(new ItemStack(`${NS}:${L.material}`), at); } catch { /* unloaded */ } }
});

// ---------- the Infinity Gauntlet ----------
export const STONE_KEYS = STONES.map(([k]) => k);
export const stonesIn = (it) => { try { return JSON.parse(it?.getDynamicProperty(K('stones')) ?? '[]'); } catch { return []; } };
function setStones(p, it, list) {
  it.setDynamicProperty(K('stones'), JSON.stringify(list));
  it.setLore([`§7Stones: ${list.length}/6`, ...STONES.map(([k, name]) => (list.includes(k) ? `§a◆ ${name}` : `§8◇ ${name}`)), list.length === 6 ? '§6Use: teleport where you look · sneak and use: its powers' : '§8Use it with stones in your inventory to set them']);
  setHeld(p, it);
}
const history = new Map(); // player id → [{ tick, dim, x, y, z, hp }]
const lastBlink = new Map();
system.runInterval(() => {
  for (const p of world.getAllPlayers()) {
    const h = history.get(p.id) ?? []; let hp = 20; try { hp = p.getComponent('minecraft:health')?.currentValue ?? 20; } catch { /* none */ }
    h.push({ tick: system.currentTick, dim: p.dimension.id, x: p.location.x, y: p.location.y, z: p.location.z, hp }); while (h.length > 40) h.shift(); history.set(p.id, h);
    // (Creative from the gauntlet: back to how you were when the 30 seconds are up.)
    const until = Number(p.getDynamicProperty(K('creative_until')) ?? 0);
    if (until) { const left = until - system.currentTick; if (left <= 0 || left > 700) endCreative(p); else if (left % 100 < 10) say(p, `§6Creative: ${Math.ceil(left / 20)} s left`); }
  }
}, 10);
function endCreative(p) {
  const was = String(p.getDynamicProperty(K('creative_was')) ?? 'Survival');
  try { p.setGameMode(GameMode[was] ?? was.toLowerCase()); } catch { /* left */ }
  p.setDynamicProperty(K('creative_until'), undefined); p.setDynamicProperty(K('creative_was'), undefined); say(p, '§7The Gauntlet\'s Creative has ended');
}
world.afterEvents.playerSpawn.subscribe(({ player: p }) => { if (p.getDynamicProperty(K('creative_until'))) endCreative(p); });
/** The gauntlet used: stones set; whole, a teleport where you look (or, sneaking, its powers). */
export function useGauntlet(p, it) {
  let list = stonesIn(it);
  if (list.length < 6) {
    const c = inv(p); const found = [];
    for (let i = 0; c && i < c.size; i++) { const s = c.getItem(i); const k = STONE_KEYS.find((x) => stoneId(x) === s?.typeId); if (k && !list.includes(k) && !found.includes(k)) { found.push(k); if (s.amount > 1) { s.amount -= 1; c.setItem(i, s); } else c.setItem(i, undefined); } }
    if (!found.length) { say(p, `§7Stones: ${list.length}/6. Missing: ${STONES.filter(([k]) => !list.includes(k)).map(([, n]) => n).join(', ')}`); return; }
    list = [...list, ...found]; setStones(p, it, list); sound(p, 'random.anvil_use', 1.4);
    say(p, list.length === 6 ? '§6All six stones: the Gauntlet is whole' : `§dSet ${found.length} stone${found.length === 1 ? '' : 's'} (${list.length}/6)`); return;
  }
  if (p.isSneaking) { powersMenu(p); return; }
  const now = system.currentTick; if ((lastBlink.get(p.id) ?? -99) > now - 30) { say(p, '§7The Space Stone is recharging…'); return; }
  let hit; try { hit = p.getBlockFromViewDirection({ maxDistance: 96 }); } catch { hit = undefined; }
  if (!hit?.block) { say(p, '§7Nothing in sight to go to'); return; }
  const b = hit.block.location; try { p.dimension.spawnParticle('minecraft:portal_reverse_particle', p.location); p.teleport({ x: b.x + 0.5, y: b.y + 1, z: b.z + 0.5 }); } catch { return; }
  lastBlink.set(p.id, now); sound(p, 'mob.endermen.portal', 1.3);
}
// ---------- each Infinity Stone's own power (used on its own, or from a whole Gauntlet) ----------
const stoneCool = new Map(); // `${player}:${stone}` → tick ready
const mobsNear = (p, r) => { try { return p.dimension.getEntities({ location: p.location, maxDistance: r, excludeTypes: ['minecraft:player', 'minecraft:item', 'minecraft:xp_orb'] }); } catch { return []; } };
const hostile = (e) => { try { return !!e.getComponent('minecraft:type_family')?.hasTypeFamily('monster'); } catch { return false; } };
export const STONE_POWERS = {
  space: { cool: 60, what: 'Teleport up to 48 blocks where you look', run: (p) => { let hit; try { hit = p.getBlockFromViewDirection({ maxDistance: 48 }); } catch { hit = undefined; } if (!hit?.block) { say(p, '§7Nothing in sight'); return false; } const b = hit.block.location; try { p.teleport({ x: b.x + 0.5, y: b.y + 1, z: b.z + 0.5 }); } catch { return false; } sound(p, 'mob.endermen.portal', 1.4); return true; } },
  mind: { cool: 300, what: 'Daze the mobs within 16 blocks (they can barely move or hurt you for 15 seconds)', run: (p) => { const m = mobsNear(p, 16); for (const e of m) { try { e.addEffect('slowness', 300, { amplifier: 4 }); e.addEffect('weakness', 300, { amplifier: 3 }); } catch { /* left */ } } say(p, `§eDazed ${m.length}`); return true; } },
  reality: { cool: 400, what: 'Turn the monsters within 10 blocks into chickens (not bosses)', run: (p) => { let n = 0; for (const e of mobsNear(p, 10)) { if (!hostile(e) || e.typeId === BOSS) continue; const at = { ...e.location }; try { e.remove(); p.dimension.spawnEntity('minecraft:chicken', at); p.dimension.spawnParticle('minecraft:crop_growth_emitter', at); n++; } catch { /* left */ } } say(p, `§cReality rewritten: ${n} chicken${n === 1 ? '' : 's'}`); return true; } },
  power: { cool: 200, what: 'A blast round you that hurts mobs (not you, not blocks)', run: (p) => { try { p.dimension.createExplosion(p.location, 5, { breaksBlocks: false, causesFire: false, source: p }); } catch { /* left */ } for (const e of mobsNear(p, 7)) { try { e.applyDamage(10, { cause: 'entityExplosion', damagingEntity: p }); } catch { /* left */ } } try { p.addEffect('resistance', 20, { amplifier: 4, showParticles: false }); } catch { /* left */ } return true; } },
  time: { cool: 600, what: 'Ripen the crops within 8 blocks and move the day on an hour', run: (p) => { let n = 0; const l = p.location; for (let dx = -8; dx <= 8; dx++) for (let dy = -2; dy <= 2; dy++) for (let dz = -8; dz <= 8; dz++) { let b; try { b = p.dimension.getBlock({ x: Math.floor(l.x) + dx, y: Math.floor(l.y) + dy, z: Math.floor(l.z) + dz }); } catch { continue; } for (const [st, max] of [['growth', 7], ['age', 3]]) { try { const v = b?.permutation?.getState(st); if (v !== undefined && v < max) { b.setPermutation(b.permutation.withState(st, max)); n++; } } catch { /* none */ } } } try { world.setTimeOfDay((world.getTimeOfDay() + 1000) % 24000); } catch { /* left */ } say(p, `§2Time flows: ${n} crop${n === 1 ? '' : 's'} ripened`); return true; } },
  soul: { cool: 400, what: 'Draw life from the mobs within 8 blocks into you', run: (p) => { let got = 0; for (const e of mobsNear(p, 8)) { try { e.applyDamage(4, { cause: 'magic', damagingEntity: p }); got += 4; } catch { /* left */ } } try { const h = p.getComponent('minecraft:health'); h.setCurrentValue(Math.min(h.effectiveMax, h.currentValue + Math.max(4, got))); p.addEffect('regeneration', 100, { amplifier: 1 }); } catch { /* left */ } say(p, `§6Soul drawn: +${Math.max(4, got)} health`); return true; } },
};
/** A stone's power: once its cooldown is over. → whether it ran. */
export function useStone(p, k) {
  const pw = STONE_POWERS[k]; if (!pw) return false; const key = `${p.id}:${k}`; const now = system.currentTick;
  if ((stoneCool.get(key) ?? 0) > now) { say(p, `§7The ${STONES.find(([x]) => x === k)[1]} is recharging (${Math.ceil(((stoneCool.get(key)) - now) / 20)} s)`); return false; }
  const ok = pw.run(p); if (ok) { stoneCool.set(key, now + pw.cool); try { p.dimension.spawnParticle('minecraft:totem_particle', { ...p.location, y: p.location.y + 1 }); } catch { /* left */ } } return ok;
}
function powersMenu(p) {
  const day = world.getDay(); const used = Number(p.getDynamicProperty(K('creative_day')) ?? -1) === day;
  const f = new ActionFormData().title(`${UI.tiles}§6Infinity Gauntlet`).body('All six stones are set.\n\n§7Use it (not sneaking) to teleport where you look.').button(used ? '§8Creative: used today (once a Minecraft day)' : '§6Creative for 30 seconds').button('§2Rewind 10 seconds');
  for (const [k, name] of STONES) f.button(`${name}\n§8${STONE_POWERS[k].what}`, iconOf(stoneId(k)));
  f.show(p).then((r) => {
    if (r.canceled || r.selection == null) return;
    if (r.selection === 0) { if (used) { say(p, '§7Once a Minecraft day: try again tomorrow'); return; } startCreative(p); }
    if (r.selection === 1) rewind(p);
    if (r.selection >= 2) useStone(p, STONES[r.selection - 2][0]);
  }).catch(() => {});
}
export function startCreative(p) {
  let was = 'Survival'; try { const m = String(p.getGameMode()); was = m[0].toUpperCase() + m.slice(1).toLowerCase(); } catch { /* none */ }
  if (was === 'Creative') { say(p, '§7You\'re in Creative already'); return false; }
  p.setDynamicProperty(K('creative_was'), was); p.setDynamicProperty(K('creative_until'), system.currentTick + 600); p.setDynamicProperty(K('creative_day'), world.getDay());
  try { p.setGameMode(GameMode.Creative); } catch { return false; }
  say(p, '§6Reality bends: 30 seconds of Creative'); sound(p, 'random.levelup', 0.8); return true;
}
export function rewind(p) {
  const back = rewindTo(history.get(p.id) ?? [], system.currentTick, 200); if (!back) { say(p, '§7Nothing to rewind to yet'); return false; }
  try { p.teleport({ x: back.x, y: back.y, z: back.z }, { dimension: world.getDimension(back.dim) }); p.getComponent('minecraft:health')?.setCurrentValue(Math.max(1, back.hp)); } catch { return false; }
  sound(p, 'block.end_portal.spawn', 1.6); say(p, '§2Time turns back 10 seconds'); return true;
}

// ---------- Lair Maps: bought from a Cartographer; used, they lead to a lair built for you far away ----------
export const MAP_PRICE = { emeralds: 12, compass: 1 };
/** Where a map sends you: 600 to 1,200 blocks off, in a direction of its own. */
export const mapTarget = (from, rand = Math.random) => { const a = rand() * Math.PI * 2; const d = 600 + rand() * 600; return { x: Math.floor(from.x + Math.cos(a) * d), z: Math.floor(from.z + Math.sin(a) * d) }; };
export function makeMap(hero) {
  const L = lairOf(hero); const it = new ItemStack(LAIR_MAP); it.setDynamicProperty(K('hero'), hero);
  it.setLore([`§7To the ${L.name}`, `§8${L.boss}'s lair · use it to set its course`]); return it;
}
function useMap(p, it) {
  const hero = it.getDynamicProperty(K('hero')); const L = lairOf(hero); if (!L) { say(p, '§7A blank map'); return; }
  let tx = it.getDynamicProperty(K('tx')); let tz = it.getDynamicProperty(K('tz'));
  if (tx === undefined) {
    ({ x: tx, z: tz } = mapTarget(p.location)); it.setDynamicProperty(K('tx'), tx); it.setDynamicProperty(K('tz'), tz);
    it.setLore([`§7To the ${L.name}`, `§8${tx}, ${tz} (Overworld)`]); setHeld(p, it);
    const pend = pending(); pend.push({ hero, x: tx, z: tz }); setPending(pend);
    ccPlace({ id: `lairmap:${hero}:${tx},${tz}`, type: 'lair_map', name: `${L.name} (map)`, x: tx, y: 64, z: tz, dim: 'minecraft:overworld' });
  }
  const dx = tx - p.location.x; const dz = tz - p.location.z; const dist = Math.round(Math.hypot(dx, dz));
  const dir = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][((Math.round(((Math.atan2(dx, -dz) * 180) / Math.PI) / 45) % 8) + 8) % 8];
  say(p, `§d${L.name}: ${dist} blocks ${dir} (${tx}, ${tz})`);
  try { p.locatorBar.addWaypoint(new LocationWaypoint({ dimension: world.getDimension('minecraft:overworld'), x: tx + 0.5, y: 80, z: tz + 0.5 }, { textureBoundsList: [{ lowerBound: 0, texture: WaypointTexture.SmallStar }] }, { red: 0.8, green: 0.3, blue: 1 })); } catch { /* locator bar off */ }
}
const pending = () => { try { return JSON.parse(world.getDynamicProperty(K('pending_lairs')) ?? '[]'); } catch { return []; } };
const setPending = (v) => { try { world.setDynamicProperty(K('pending_lairs'), JSON.stringify(v)); } catch { /* full */ } };
/** A mapped lair built once a player is near enough for the ground there to be loaded. → whether it was. */
export function buildPending(p, entry) { const ok = placeLair(p.dimension, entry); if (ok) say(p, `§d${lairOf(entry.hero).name} lies ahead`); return !!ok; }
/** A lair built at (x, z) on the ground there (or the sea floor), if it's loaded. → whether it was. */
export function placeLair(dim, entry) {
  let top; try { top = dim.getTopmostBlock({ x: entry.x, z: entry.z }); } catch { top = undefined; } if (!top) return false;
  let y = top.location.y; // (underwater lairs go on the sea floor)
  if (lairOf(entry.hero)?.underwater) { try { while (y > -60 && /water|kelp|seagrass/.test(dim.getBlock({ x: entry.x, y, z: entry.z })?.typeId ?? '')) y--; } catch { /* left */ } }
  const size = SIZES[entry.hero]; const half = size ? Math.floor(size.x / 2) : 6; const halfZ = size ? Math.floor(size.z / 2) : half;
  const origin = { x: entry.x - half, y: y - 4, z: entry.z - halfZ };
  try { world.structureManager.place(`${NS}:lair_${entry.hero}`, dim, origin); } catch { return false; }
  // (Its core remembered, for waking the lair when someone comes near.)
  const c = CORES[entry.hero]; if (c) { const list = placedLairs(); list.push({ hero: entry.hero, dim: dim.id, core: { x: origin.x + c.x, y: origin.y + c.y, z: origin.z + c.z } }); setPlacedLairs(list.slice(-400)); }
  return { origin };
}
const placedLairs = () => { try { return JSON.parse(world.getDynamicProperty(K('placed_lairs')) ?? '[]'); } catch { return []; } };
const setPlacedLairs = (v) => { try { world.setDynamicProperty(K('placed_lairs'), JSON.stringify(v)); } catch { /* full */ } };
/** Lairs not woken yet with a player (not a spectator) within 20 blocks of their core: woken, boss and goons. → how many */
export function wakeNear() {
  const list = placedLairs(); let n = 0; let changed = false;
  for (const l of list) {
    if (l.woken) continue; let dim; try { dim = world.getDimension(l.dim); } catch { continue; }
    let players = []; try { players = dim.getPlayers({ location: { x: l.core.x + 0.5, y: l.core.y + 1, z: l.core.z + 0.5 }, maxDistance: 20 }); } catch { continue; }
    if (!players.some((p) => { try { return String(p.getGameMode()).toLowerCase() !== 'spectator'; } catch { return true; } })) continue;
    if (wakeLair(dim, l.core, l.hero)) { l.woken = true; changed = true; n++; }
  }
  if (changed) setPlacedLairs(list); return n;
}
/** Lairs placed before cores were remembered (only their middle known): their core found by looking down its column when someone's near. */
export function findOldCores() {
  const old = natural().filter((l) => !l.core); if (!old.length) return 0; let found = 0; const placed = placedLairs();
  for (const l of old) {
    const p = world.getAllPlayers().find((q) => q.dimension.id === 'minecraft:overworld' && Math.hypot(q.location.x - l.x, q.location.z - l.z) < 48); if (!p) continue;
    const size = SIZES[l.hero]; const c = CORES[l.hero]; if (!size || !c) continue;
    const x = l.x - Math.floor(size.x / 2) + c.x; const z = l.z - Math.floor(size.z / 2) + c.z; const type = lairBlock(l.hero, 'core');
    for (let y = Math.floor(p.location.y) - 40; y <= Math.floor(p.location.y) + 40; y++) { let t; try { t = p.dimension.getBlock({ x, y, z })?.typeId; } catch { t = undefined; } if (t === type || (t === 'minecraft:unknown' && false)) { placed.push({ hero: l.hero, dim: 'minecraft:overworld', core: { x, y, z } }); l.core = { x, y, z }; found++; break; } }
    l.core ??= { searched: true };
  }
  if (found || old.length) { setPlacedLairs(placed.slice(-400)); try { world.setDynamicProperty(K('natural_lairs'), JSON.stringify(natural().map((n) => old.find((o) => o.x === n.x && o.z === n.z) ?? n))); } catch { /* full */ } }
  return found;
}
system.runInterval(() => { findOldCores(); wakeNear(); }, 40);
system.runInterval(() => {
  const list = pending(); if (!list.length) return; let changed = false;
  for (const p of world.getAllPlayers()) {
    if (p.dimension.id !== 'minecraft:overworld') continue;
    for (let i = list.length - 1; i >= 0; i--) { const e = list[i]; if (Math.hypot(e.x - p.location.x, e.z - p.location.z) < 80 && buildPending(p, e)) { list.splice(i, 1); changed = true; } }
  }
  if (changed) setPending(list);
}, 40);
// A Cartographer, sneaked at: Lair Maps for emeralds and a compass.
world.beforeEvents.playerInteractWithEntity.subscribe((ev) => {
  const t = ev.target; if (t?.typeId !== 'minecraft:villager_v2' || !ev.player.isSneaking) return;
  let v = -1; try { v = t.getComponent('minecraft:variant')?.value ?? -1; } catch { return; } if (v !== 6) return;
  ev.cancel = true; const p = ev.player; system.run(() => mapShop(p));
});
function mapShop(p) {
  const f = new ActionFormData().title(`${UI.cards}Hero Lair Maps`).body(`A map to a hero's lair: §a${MAP_PRICE.emeralds} emeralds and a compass§r each.\n§7Use it to set its course; the lair is found where it leads.`);
  for (const L of LAIRS) f.button(`${L.name}\n§8${L.boss}`, L.hero === 'captain' ? iconOf('superhero:captain_shield') : L.hero === 'hulk' ? iconOf('superhero:gamma_trousers') : `textures/items/${L.hero}_helmet`);
  f.show(p).then((r) => { if (!r.canceled && r.selection != null) buyMap(p, LAIRS[r.selection].hero); }).catch(() => {});
}
export function buyMap(p, hero) {
  const c = inv(p); if (!c) return false; const count = (t) => { let n = 0; for (let i = 0; i < c.size; i++) if (c.getItem(i)?.typeId === t) n += c.getItem(i).amount; return n; };
  if (count('minecraft:emerald') < MAP_PRICE.emeralds || count('minecraft:compass') < MAP_PRICE.compass) { say(p, `§cA Lair Map costs ${MAP_PRICE.emeralds} emeralds and a compass`); return false; }
  const take = (t, n) => { for (let i = 0; i < c.size && n > 0; i++) { const it = c.getItem(i); if (it?.typeId !== t) continue; const k = Math.min(n, it.amount); n -= k; if (k === it.amount) c.setItem(i, undefined); else { it.amount -= k; c.setItem(i, it); } } };
  take('minecraft:emerald', MAP_PRICE.emeralds); take('minecraft:compass', MAP_PRICE.compass);
  const left = c.addItem(makeMap(hero)); if (left) p.dimension.spawnItem(left, p.location);
  say(p, `§aBought: a map to the ${lairOf(hero).name}`); sound(p, 'random.orb'); return true;
}

world.afterEvents.itemUse.subscribe(({ source: p, itemStack: it }) => {
  if (p?.typeId !== 'minecraft:player') return;
  if (it?.typeId === GAUNTLET) useGauntlet(p, held(p) ?? it);
  else if (it?.typeId === LAIR_MAP) useMap(p, held(p) ?? it);
  else { const k = STONE_KEYS.find((x) => stoneId(x) === it?.typeId); if (k) useStone(p, k); }
});

// ---------- lairs found in the world (3.6.0): placed by the script as you explore, as Lair Maps' are ----------
// (Placed by world generation, the game showed the lairs' own blocks as unknown "?" blocks, and their cores never woke
// their bosses; placed like this, they're whole.) A chunk's lair, if it has one, goes down when it's first met at
// least 4 chunks away (out of sight), on natural ground, 300 blocks or more from another lair.
const SEEN = (rx, rz) => K(`seen:${rx},${rz}`);
const seenCache = new Map();
const seenStr = (rx, rz) => { const k = `${rx},${rz}`; if (!seenCache.has(k)) seenCache.set(k, String(world.getDynamicProperty(SEEN(rx, rz)) ?? '0'.repeat(1024))); return seenCache.get(k); };
export const wasSeen = (cx, cz) => { const rx = Math.floor(cx / 32); const rz = Math.floor(cz / 32); return seenStr(rx, rz)[(cz - rz * 32) * 32 + (cx - rx * 32)] === '1'; };
function markSeen(cx, cz) {
  const rx = Math.floor(cx / 32); const rz = Math.floor(cz / 32); const i = (cz - rz * 32) * 32 + (cx - rx * 32); const s0 = seenStr(rx, rz); if (s0[i] === '1') return;
  const s1 = s0.slice(0, i) + '1' + s0.slice(i + 1); seenCache.set(`${rx},${rz}`, s1); try { world.setDynamicProperty(SEEN(rx, rz), s1); } catch { /* full */ }
}
const natural = () => { try { return JSON.parse(world.getDynamicProperty(K('natural_lairs')) ?? '[]'); } catch { return []; } };
const salt = () => { let v = world.getDynamicProperty(K('lair_salt')); if (v === undefined) { v = Math.floor(Math.random() * 100000); try { world.setDynamicProperty(K('lair_salt'), v); } catch { /* left */ } } return Number(v) || 0; };
/** One look round a player: the near chunks seen; a farther, unseen chunk with a lair gets it. → hero placed, or null. */
export function exploreFor(p) {
  if (p.dimension.id !== 'minecraft:overworld') return null; const dim = p.dimension;
  const pcx = Math.floor(p.location.x / 16); const pcz = Math.floor(p.location.z / 16); let placed = null;
  for (let r = 4; r <= 6 && !placed; r++) for (let a = -r; a <= r && !placed; a++) for (let b = -r; b <= r && !placed; b++) {
    if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; const cx = pcx + a; const cz = pcz + b; if (wasSeen(cx, cz)) continue;
    const x = cx * 16 + 8; const z = cz * 16 + 8; let top; try { top = dim.getTopmostBlock({ x, z }); } catch { top = undefined; } if (!top) continue; // (not loaded yet: later)
    markSeen(cx, cz);
    let biome; try { biome = dim.getBiome(top.location)?.id; } catch { biome = undefined; } if (!biome) continue;
    const hero = lairFor(cx, cz, biome, LAIRS, LAIR_RARITY, salt()); if (!hero) continue;
    const all = [...natural(), ...found()]; if (all.some((l) => Math.hypot(l.x - x, l.z - z) < 300)) continue;
    // (Natural ground under it: its middle and four corners.)
    const ok = [[0, 0], [-7, -7], [7, -7], [-7, 7], [7, 7]].every(([dx, dz]) => { try { return NATURAL.test(dim.getTopmostBlock({ x: x + dx, z: z + dz })?.typeId ?? ''); } catch { return false; } });
    if (!ok) continue;
    if (placeLair(dim, { hero, x, z })) { const list = natural(); list.push({ hero, x, z }); try { world.setDynamicProperty(K('natural_lairs'), JSON.stringify(list.slice(-300))); } catch { /* full */ } placed = hero; }
  }
  for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) markSeen(pcx + a, pcz + b);
  return placed;
}
system.runInterval(() => { for (const p of world.getAllPlayers()) exploreFor(p); }, 40);

// ---------- /lair: where the lairs are (the game's /locate can't find an add-on's structures without an experiment) ----------
/** Names to type for each lair (/lair doom, /lair ironman…). */
export const LAIR_NAMES = { doom: 'doom', panther: 'vibranium', wolverine: 'adamantium', ironman: 'hyperforged', cap: 'captain', thor: 'uru', spiderman: 'spider', antman: 'pym', strange: 'mystic', ghostrider: 'hellfire', aquaman: 'atlantean', hulk: 'hulk', thanos: 'titan', loki: 'loki', redskull: 'hydra', ultron: 'ultron', venom: 'symbiote' };
const compassDir = (dx, dz) => ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][((Math.round(((Math.atan2(dx, -dz) * 180) / Math.PI) / 45) % 8) + 8) % 8];
/** Every lair the world knows of: found (woken), placed as explored, and mapped (not built yet). */
export function knownLairs() {
  const out = [];
  for (const l of found()) { const hero = l.hero ?? LAIRS.find((L) => l.name?.startsWith(L.name))?.hero; out.push({ hero, x: l.x, z: l.z, how: 'found' }); }
  for (const l of natural()) out.push({ hero: l.hero, x: l.x, z: l.z, how: 'out there' });
  for (const l of pending()) out.push({ hero: l.hero, x: l.x, z: l.z, how: 'mapped' });
  return out.filter((l) => l.hero);
}
/** The answer to /lair (hero: a lair's hero id, or none for every known lair). */
export function lairCommand(p, hero) {
  const here = p.location; const near = (l) => Math.hypot(l.x - here.x, l.z - here.z);
  if (!hero) {
    const list = knownLairs().sort((a, b) => near(a) - near(b)).slice(0, 8);
    if (!list.length) { say(p, '§7No lairs known yet: type /lair and a hero (e.g. /lair doom) to find one'); return null; }
    try { p.sendMessage(['§d[Lairs] nearest first:', ...list.map((l) => `§7${lairOf(l.hero).name} (${lairOf(l.hero).boss}): §f${Math.round(near(l))} blocks ${compassDir(l.x - here.x, l.z - here.z)}, ${l.x}, ${l.z} §8(${l.how})`)].join('\n')); } catch { /* gone */ }
    return list;
  }
  const L = lairOf(hero); if (!L) return null;
  let t = knownLairs().filter((l) => l.hero === hero).sort((a, b) => near(a) - near(b))[0];
  if (!t) { // (None known: one marked out there for you, built as you come near, as a Lair Map's is.)
    const at = mapTarget(here); const pend = pending(); pend.push({ hero, x: at.x, z: at.z }); setPending(pend); t = { hero, x: at.x, z: at.z, how: 'new' };
    ccPlace({ id: `lairmap:${hero}:${at.x},${at.z}`, type: 'lair_map', name: `${L.name} (map)`, x: at.x, y: 64, z: at.z, dim: 'minecraft:overworld' });
  }
  const d = Math.round(near(t)); const msg = `§d${L.name} (${L.boss}): ${d} blocks ${compassDir(t.x - here.x, t.z - here.z)}, at ${t.x}, ${t.z}${t.how === 'new' ? ' §7(a new one: it\'s built as you come near)' : ''}`;
  say(p, msg); try { p.sendMessage(msg); } catch { /* gone */ }
  try { p.locatorBar.addWaypoint(new LocationWaypoint({ dimension: world.getDimension('minecraft:overworld'), x: t.x + 0.5, y: 80, z: t.z + 0.5 }, { textureBoundsList: [{ lowerBound: 0, texture: WaypointTexture.SmallStar }] }, { red: 0.8, green: 0.3, blue: 1 })); } catch { /* locator bar off */ }
  return t;
}
system.beforeEvents?.startup?.subscribe?.(({ customCommandRegistry: r }) => {
  try {
    r.registerEnum('cc:lair_hero', Object.keys(LAIR_NAMES));
    r.registerCommand({ name: 'cc:lair', cheatsRequired: false, description: 'Where the hero lairs are: /lair for those known, /lair doom (ironman, thor…) for the nearest of one', permissionLevel: CommandPermissionLevel.Any, optionalParameters: [{ name: 'cc:lair_hero', type: CustomCommandParamType.Enum }] }, (origin, name) => {
      const p = origin.sourceEntity ?? origin.initiator; if (p?.typeId !== 'minecraft:player') return { status: CustomCommandStatus.Failure };
      system.run(() => lairCommand(p, name ? LAIR_NAMES[name] : null)); return { status: CustomCommandStatus.Success };
    });
  } catch { /* registered */ }
});
// (By a vanilla command too: /scriptevent superhero:lair doom.)
system.afterEvents.scriptEventReceive.subscribe(({ id, message, sourceEntity: p }) => {
  if (id !== 'superhero:lair' || p?.typeId !== 'minecraft:player') return; const k = String(message ?? '').trim().toLowerCase(); lairCommand(p, k ? LAIR_NAMES[k] ?? null : null);
});
