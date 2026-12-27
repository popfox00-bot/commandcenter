// Superheroes 3.6.0: every hero's controls. Each hero has a thing in hand (their own: Doom's Gauntlet, the Panther
// Claws, the Web Shooters…, or one they already had: Mjölnir, the shield, the Gauntlet…; the Hulk and Venom use their
// bare hands). With the full suit on, four controls each do something of their own:
//   Use · Attack (swing) · Sneak + Use (a menu of more powers) · Sneak + Attack.
// Bedrock can't tell an empty-handed Use in the air, so the Hulk's and Venom's Use is on a block they're facing.
import { UI, iconOf, effectIcon } from './cc-guide.js'; // (the shared menu style)
import { world, system } from '@minecraft/server';
import { ActionFormData } from '@minecraft/server-ui';
import { HERO_HAND, HEROES, LEVELLED_ITEMS } from './data.js';
import { levelScale } from './logic.js';
import { heroKit as H } from './main.js';

const say = (p, t) => { try { p.onScreenDisplay.setActionBar(t); } catch { /* gone */ } };
const fx = (p, e, ticks, amp = 0) => { try { p.addEffect(e, ticks, { amplifier: amp, showParticles: false }); } catch { /* left */ } };
const look = (p) => p.getViewDirection();
const living = (dim, at, r, not) => { try { return dim.getEntities({ location: at, maxDistance: r, excludeTypes: ['minecraft:item', 'minecraft:xp_orb', 'minecraft:armor_stand'], excludeFamilies: ['inanimate', 'npc'] }).filter((e) => e.id !== not.id && e.getComponent?.('minecraft:health')); } catch { return []; } };
const hurt = (e, n, by) => { try { e.applyDamage(n, { cause: 'entityAttack', damagingEntity: by }); } catch { /* gone */ } };
const push = (e, from, h, v) => { const dx = e.location.x - from.x; const dz = e.location.z - from.z; const l = Math.hypot(dx, dz) || 1; try { e.applyKnockback({ x: (dx / l) * h, z: (dz / l) * h }, v); } catch { /* gone */ } };
const puff = (p, id, at = p.location) => { try { p.dimension.spawnParticle(id, { x: at.x, y: at.y + 1, z: at.z }); } catch { /* unloaded */ } };
const ring = (p, id, r) => { for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; puff(p, id, { x: p.location.x + Math.cos(a) * r, y: p.location.y, z: p.location.z + Math.sin(a) * r }); } };
const sound = (p, s, pitch = 1) => { try { p.playSound(s, { pitch }); } catch { /* left */ } };
/** A burst round the player: every creature within r hurt and thrown back (stronger a level). */
function burst(p, r, dmg, knock, { particle = 'minecraft:huge_explosion_emitter', effect, fire = 0 } = {}) {
  const k = levelScale(lvl(p)); for (const e of living(p.dimension, p.location, r, p)) { hurt(e, Math.round(dmg * k), p); push(e, p.location, knock, 0.4); if (effect) { try { e.addEffect(effect[0], effect[1], { amplifier: effect[2] ?? 0 }); } catch { /* gone */ } } if (fire) { try { e.setOnFire(fire, true); } catch { /* gone */ } } }
  puff(p, particle); return true;
}
/** A dash the way you look. */
const dash = (p, h, v = 0.3) => { const d = look(p); const l = Math.hypot(d.x, d.z) || 1; try { p.applyKnockback({ x: (d.x / l) * h, z: (d.z / l) * h }, v); } catch { /* left */ } };
/** The creature you look at (within r), if any. */
const target = (p, r = 20) => { try { return p.getEntitiesFromViewDirection({ maxDistance: r }).map((h) => h.entity).find((e) => e.id !== p.id && e.getComponent?.('minecraft:health')); } catch { return undefined; } };
const lvl = (p) => H.refresh(p).level ?? 1;
const beam = (p, o) => H.beam(p, o); // (stronger a level already)
async function menu(p, title, options) {
  // (Tiles, each with the hero's own thing for its icon.)
  const hand = HERO_HAND[H.refresh(p).hero]; const ic = hand ? iconOf(hand) : 'textures/items/nether_star';
  const f = new ActionFormData().title(`${UI.tiles}${title}`); for (const [name] of options) f.button(name.replace(/ \(/, '\n§8('), ic);
  const r = await f.show(p).catch(() => ({ canceled: true })); if (r.canceled || r.selection == null) return; options[r.selection][1]();
}
const pull = (p, e, h = 1.4) => { const dx = p.location.x - e.location.x; const dz = p.location.z - e.location.z; const l = Math.hypot(dx, dz) || 1; try { e.applyKnockback({ x: (dx / l) * h, z: (dz / l) * h }, 0.35); } catch { /* gone */ } };

/**
 * Each hero's four controls: [name, cooldown in ticks, what it does]. use / attack / sneakUse / sneakAttack.
 * Where a hero's thing already does something on Use (Mjölnir's throw, the shield's throw, the Gauntlet's stones…),
 * that stays, and only its other controls come from here.
 */
export const CONTROLS = {
  doom: {
    use: ['Doom Bolt', 16, (p) => beam(p, { range: 24, damage: 9, fire: 3, particle: 'minecraft:villager_happy', sound: 'mob.evocation_illager.cast_spell' })],
    attack: ['Electric Grip', 12, (p) => { const t = target(p, 4); if (t) { hurt(t, Math.round(6 * levelScale(lvl(p))), p); try { t.addEffect('slowness', 60, { amplifier: 2 }); } catch { /* gone */ } puff(p, 'minecraft:electric_spark_particle', t.location); } }],
    sneakUse: ['Sorcery', 20, (p) => menu(p, "Doom's Sorcery", [['Force Field (8 s, nothing hurts)', () => { fx(p, 'resistance', 160, 4); ring(p, 'minecraft:villager_happy', 1.5); }], ['Doombot (an iron guard for a minute)', () => { try { const g = p.dimension.spawnEntity('minecraft:iron_golem', p.location); g.nameTag = 'Doombot'; system.runTimeout(() => { try { g.remove(); } catch { /* gone */ } }, 1200); } catch { /* unloaded */ } }], ['Teleport behind the one you look at', () => { const t = target(p, 30); if (t) { const v = t.getViewDirection(); try { p.teleport({ x: t.location.x - v.x * 2, y: t.location.y, z: t.location.z - v.z * 2 }); } catch { /* left */ } } }]])],
    sneakAttack: ['Mystic Blast', 60, (p) => burst(p, 6, 8, 1.6, { particle: 'minecraft:villager_happy', effect: ['wither', 60, 0] })],
  },
  vibranium: {
    use: ['Pounce', 20, (p) => dash(p, 2.2, 0.5)],
    attack: ['Claw Slash', 8, (p) => { const t = target(p, 4); if (t) { hurt(t, Math.round(5 * levelScale(lvl(p))), p); try { t.addEffect('slowness', 40, { amplifier: 1 }); } catch { /* gone */ } } }],
    sneakUse: ['Wakandan Tech', 20, (p) => menu(p, 'Kimoyo Beads', [['Kinetic Burst (release the energy stored from hits)', () => { const st = H.refresh(p); const n = Math.min(10, st.charge ?? 3); burst(p, 6, 4 + n, 1.4 + n * 0.1, { particle: 'minecraft:sonic_explosion' }); st.charge = 0; }], ['Heal (Regeneration III, 5 s)', () => fx(p, 'regeneration', 100, 2)], ['Night Vision and Speed for a minute', () => { fx(p, 'night_vision', 1200); fx(p, 'speed', 1200, 2); }]])],
    sneakAttack: ['Stealth', 400, (p) => { fx(p, 'invisibility', 200); fx(p, 'speed', 200, 2); say(p, '§5Unseen in the shadows…'); }],
  },
  adamantium: {
    use: ['Lunge', 16, (p) => { dash(p, 1.8, 0.35); const t = target(p, 5); if (t) hurt(t, Math.round(6 * levelScale(lvl(p))), p); }],
    attack: ['Slash', 6, (p) => { const t = target(p, 4); if (t) hurt(t, Math.round(5 * levelScale(lvl(p))), p); }],
    sneakUse: ['Wolverine', 20, (p) => menu(p, 'Wolverine', [['Berserker Rage (Strength III, Speed II, 12 s)', () => { fx(p, 'strength', 240, 2); fx(p, 'speed', 240, 1); sound(p, 'mob.ravager.roar'); }], ['Heal fully (healing factor)', () => { try { const h = p.getComponent('minecraft:health'); h.setCurrentValue(h.effectiveMax); } catch { /* left */ } }], ['Track the nearest creature (it glows)', () => { const e = living(p.dimension, p.location, 48, p)[0]; if (e) { try { e.addEffect('glowing', 400); } catch { /* gone */ } } }]])],
    sneakAttack: ['Spin Slash', 40, (p) => burst(p, 4, 9, 0.8, { particle: 'minecraft:critical_hit_emitter' })],
  },
  hyperforged: {
    use: ['Repulsor', 10, (p) => beam(p, { range: 26, damage: 9, particle: 'minecraft:electric_spark_particle', sound: 'beacon.power' })],
    attack: ['Armored Punch', 10, (p) => { const t = target(p, 4); if (t) { hurt(t, Math.round(5 * levelScale(lvl(p))), p); push(t, p.location, 1.6, 0.4); } }],
    sneakUse: ['Suit Systems', 20, (p) => menu(p, 'J.A.R.V.I.S.', [['Unibeam (a great chest beam)', () => beam(p, { range: 40, damage: 20, particle: 'minecraft:blue_flame_particle', sound: 'beacon.activate', knock: 2.4 })], ['Micro-missiles (the three nearest)', () => { for (const e of living(p.dimension, p.location, 24, p).slice(0, 3)) { hurt(e, Math.round(7 * levelScale(lvl(p))), p); try { p.dimension.spawnParticle('minecraft:huge_explosion_emitter', e.location); } catch { /* unloaded */ } } }], ['Thrusters (a burst ahead)', () => dash(p, 3, 0.6)], ['Scan (creatures near glow)', () => { for (const e of living(p.dimension, p.location, 32, p)) { try { e.addEffect('glowing', 300); } catch { /* gone */ } } }]])],
    sneakAttack: ['Unibeam', 120, (p) => beam(p, { range: 40, damage: 20, particle: 'minecraft:blue_flame_particle', sound: 'beacon.activate', knock: 2.4 })],
  },
  captain: {
    attack: ['Shield Bash', 10, (p) => { const t = target(p, 4); if (t) { hurt(t, Math.round(5 * levelScale(lvl(p))), p); push(t, p.location, 2, 0.4); } }],
    sneakAttack: ['Avengers, Assemble!', 600, (p) => { for (const q of world.getAllPlayers()) if (q.dimension.id === p.dimension.id && Math.hypot(q.location.x - p.location.x, q.location.z - p.location.z) < 24) { fx(q, 'strength', 600, 1); fx(q, 'resistance', 600, 0); say(q, '§9Avengers, assemble!'); } }],
  },
  uru: {
    attack: ['Thunder Strike', 30, (p) => { const t = target(p, 5); if (t) { try { p.dimension.spawnEntity('minecraft:lightning_bolt', t.location); } catch { /* unloaded */ } } }],
  },
  spider: {
    use: ['Web Swing', 10, (p) => H.swing(p)],
    attack: ['Web Shot', 10, (p) => { const t = H.beam(p, { range: 20, damage: 1, particle: 'minecraft:snowflake_particle', sound: 'mob.spider.say', knock: 0 }); if (t) H.web(t); }],
    sneakUse: ['Web Tricks', 20, (p) => menu(p, 'Web Shooters', [['Web Net (webs round the one you look at)', () => { const t = target(p, 20); if (t) for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { try { const b = t.dimension.getBlock({ x: Math.floor(t.location.x) + dx, y: Math.floor(t.location.y), z: Math.floor(t.location.z) + dz }); if (b?.typeId === 'minecraft:air') b.setType('minecraft:web'); } catch { /* unloaded */ } } }], ['Spider-Sense (danger glows, 30 s)', () => { for (const e of living(p.dimension, p.location, 32, p)) { try { e.addEffect('glowing', 600); } catch { /* gone */ } } }], ['Web Glider (float down)', () => fx(p, 'slow_falling', 400)]])],
    sneakAttack: ['Web Yank', 20, (p) => { const t = target(p, 20); if (t) { pull(p, t, 1.8); puff(p, 'minecraft:snowflake_particle', t.location); } }],
  },
  pym: {
    use: ['Change Size', 10, (p) => { const st = H.refresh(p); H.sizeTo(p, H.nextSize(st.size)); }],
    attack: ['Shrinking Punch', 8, (p) => { const t = target(p, 4); const st = H.refresh(p); if (t) hurt(t, Math.round((st.size === 'giant' ? 10 : st.size === 'small' ? 7 : 4) * levelScale(lvl(p))), p); }],
    sneakUse: ['Pym Tech', 20, (p) => menu(p, 'Pym Regulator', [['Small', () => H.sizeTo(p, 'small')], ['Normal', () => H.sizeTo(p, 'normal')], ['Giant', () => H.sizeTo(p, 'giant')], ['Shrink the one you look at (weak and slow)', () => { const t = target(p, 16); if (t) { try { t.addEffect('weakness', 300, { amplifier: 2 }); t.addEffect('slowness', 300, { amplifier: 2 }); } catch { /* gone */ } } }]])],
    sneakAttack: ['Giant Stomp', 60, (p) => burst(p, 6, 9, 1.4, { particle: 'minecraft:huge_explosion_emitter' })],
  },
  mystic: {
    attack: ['Mystic Bolt', 12, (p) => beam(p, { range: 22, damage: 7, particle: 'minecraft:basic_flame_particle', sound: 'mob.evocation_illager.cast_spell' })],
    sneakAttack: ['Spells', 20, (p) => menu(p, 'Spells of the Sorcerer Supreme', [['Shield of the Seraphim (Resistance III, 10 s)', () => { fx(p, 'resistance', 200, 2); ring(p, 'minecraft:basic_flame_particle', 1.5); }], ['Crimson Bands (bind the one you look at)', () => { const t = target(p, 20); if (t) { try { t.addEffect('slowness', 200, { amplifier: 6 }); t.addEffect('weakness', 200, { amplifier: 2 }); } catch { /* gone */ } } }], ['Mirror Dimension (unseen, 15 s)', () => fx(p, 'invisibility', 300)], ['Astral Sight (see far and in the dark)', () => fx(p, 'night_vision', 1200)]])],
  },
  hellfire: {
    use: ['Chain Lash', 14, (p) => { const t = beam(p, { range: 12, damage: 7, fire: 4, particle: 'minecraft:basic_flame_particle', sound: 'random.anvil_land', knock: -1.4 }); if (t) say(p, '§6Chain lash'); }],
    attack: ['Hellfire Strike', 8, (p) => { const t = target(p, 4); if (t) { hurt(t, Math.round(5 * levelScale(lvl(p))), p); try { t.setOnFire(5, true); } catch { /* gone */ } } }],
    sneakUse: ['Penance Stare', 100, (p) => { const t = beam(p, { range: 16, damage: 6, particle: 'minecraft:soul_particle', sound: 'mob.wither.ambient', knock: 1.2 }); if (t) { try { t.addEffect('weakness', 200, { amplifier: 1 }); t.addEffect('slowness', 200, { amplifier: 2 }); } catch { /* gone */ } } }],
    sneakAttack: ['Ring of Hellfire', 80, (p) => { burst(p, 5, 6, 1, { particle: 'minecraft:mobflame_single', fire: 6 }); ring(p, 'minecraft:basic_flame_particle', 3); }],
  },
  atlantean: {
    use: ['Water Blast', 14, (p) => beam(p, { range: 22, damage: 7, particle: 'minecraft:water_splash_particle', sound: 'bucket.empty_water', knock: 1.8 })],
    attack: ['Trident Strike', 8, (p) => { const t = target(p, 5); if (t) hurt(t, Math.round((p.isInWater ? 9 : 6) * levelScale(lvl(p))), p); }],
    sneakUse: ['King of the Seas', 20, (p) => menu(p, 'King of the Seas', [['Call the sea', () => H.callTheSea(p)], ['Breathe and see underwater (5 min)', () => { fx(p, 'water_breathing', 6000); fx(p, 'night_vision', 6000); fx(p, 'conduit_power', 6000); }], ['Swim like a dolphin (2 min)', () => fx(p, 'dolphins_grace', 2400)]])],
    sneakAttack: ['Tidal Wave', 80, (p) => burst(p, 7, 6, 2.2, { particle: 'minecraft:water_splash_particle_manual' })],
  },
  hulk: {
    attack: ['Hulk Punch', 10, (p) => { const t = target(p, 4); if (t) { hurt(t, Math.round(8 * levelScale(lvl(p))), p); push(t, p.location, 2.6, 0.6); } }],
    use: ['Thunderclap', 60, (p) => burst(p, 8, 5, 2.4, { particle: 'minecraft:sonic_explosion' })],
    sneakUse: ['Gamma Leap', 40, (p) => dash(p, 2.5, 1.2)],
    sneakAttack: ['SMASH', 40, (p) => H.smash(p)],
  },
  titan: {
    attack: ['Titan Punch', 12, (p) => { const t = target(p, 4); if (t) { hurt(t, Math.round(9 * levelScale(lvl(p))), p); push(t, p.location, 2.4, 0.5); } }],
    sneakAttack: ['Power Stone Blast', 100, (p) => burst(p, 7, 10, 2, { particle: 'minecraft:dragon_breath_trail' })],
  },
  loki: {
    attack: ['Scepter Blast', 14, (p) => beam(p, { range: 20, damage: 7, particle: 'minecraft:blue_flame_particle', sound: 'mob.evocation_illager.cast_spell' })],
    sneakAttack: ['Vanish', 200, (p) => H.vanish(p)],
  },
  hydra: {
    attack: ['Cosmic Blast', 16, (p) => beam(p, { range: 24, damage: 8, particle: 'minecraft:blue_flame_particle', sound: 'beacon.power', knock: 1.2 })],
    sneakAttack: ['Hydra Command', 20, (p) => menu(p, 'Hail Hydra', [['Tesseract Shield (Resistance II, 10 s)', () => fx(p, 'resistance', 200, 1)], ['Cosmic Nova (a burst round you)', () => burst(p, 7, 9, 1.8, { particle: 'minecraft:blue_flame_particle' })], ['Strength II (30 s)', () => fx(p, 'strength', 600, 1)]])],
  },
  ultron: {
    attack: ['Eye Beam', 12, (p) => beam(p, { range: 24, damage: 8, particle: 'minecraft:redstone_ore_dust_particle', sound: 'beacon.power' })],
    sneakAttack: ['Systems', 20, (p) => menu(p, 'Ultron', [['Jump-jet (straight up)', () => { try { p.applyKnockback({ x: 0, z: 0 }, 1.4); } catch { /* left */ } fx(p, 'slow_falling', 100); }], ['Overcharge (Strength II, Speed II, 15 s)', () => { fx(p, 'strength', 300, 1); fx(p, 'speed', 300, 1); }], ['Scan (creatures near glow)', () => { for (const e of living(p.dimension, p.location, 32, p)) { try { e.addEffect('glowing', 300); } catch { /* gone */ } } }]])],
  },
  symbiote: {
    attack: ['Bite', 10, (p) => { const t = target(p, 4); if (t) { hurt(t, Math.round(6 * levelScale(lvl(p))), p); try { t.addEffect('slowness', 60, { amplifier: 1 }); } catch { /* gone */ } } }],
    use: ['Tendril Pull', 16, (p) => { const t = target(p, 16); if (t) { pull(p, t, 1.8); puff(p, 'minecraft:sculk_soul_particle', t.location); } }],
    sneakUse: ['Symbiote', 20, (p) => menu(p, 'We are Venom', [['Feed (heal and Saturation)', () => { fx(p, 'regeneration', 100, 2); fx(p, 'saturation', 40, 2); }], ['Camouflage (unseen, 15 s)', () => fx(p, 'invisibility', 300)], ['Tendril Leap', () => dash(p, 2.4, 0.9)]])],
    sneakAttack: ['Tendril Storm', 60, (p) => burst(p, 5, 7, -1.2, { particle: 'minecraft:sculk_soul_particle', effect: ['slowness', 60, 2] })],
  },
};
/** Use controls the heroes' own things already have (left to them): which control names. */
export const OWN_USE = new Set(['captain', 'uru', 'mystic', 'titan', 'loki', 'hydra', 'ultron']);
const cooldowns = new Map();
/** One control, if this player is that hero with that thing in hand (or bare hands for the Hulk and Venom). → done? */
export function control(p, held, which) {
  const st = H.refresh(p); const hero = st.hero; if (!hero) return false;
  const hand = HERO_HAND[hero]; if (hand === undefined || (hand ?? null) !== (held?.typeId ?? null)) return false;
  const c = CONTROLS[hero]?.[which]; if (!c) return false;
  const key = `${p.id}:${which}`; const now = system.currentTick; if ((cooldowns.get(key) ?? 0) > now) return false;
  cooldowns.set(key, now + Math.round(c[1] / Math.max(1, (st.level ?? 1) * 0.25 + 0.75)));
  try { c[2](p); } catch { /* left */ }
  if (c[1] >= 40) say(p, `§6${c[0]}`);
  return true;
}
// Use: with the thing in hand (not where its own Use is kept).
world.afterEvents.itemUse.subscribe(({ source: p, itemStack: it }) => {
  if (p?.typeId !== 'minecraft:player') return; const st = H.refresh(p);
  if (!p.isSneaking && OWN_USE.has(st.hero)) return; if (p.isSneaking && OWN_USE.has(st.hero) && !CONTROLS[st.hero]?.sneakUse) return;
  control(p, it, p.isSneaking ? 'sneakUse' : 'use');
});
// Attack: a swing with the thing in hand (or bare-handed).
world.afterEvents.playerSwingStart.subscribe(({ player: p, heldItemStack: it }) => { control(p, it, p.isSneaking ? 'sneakAttack' : 'attack'); });
// The Hulk's and Venom's Use: bare-handed, on the block they face.
world.beforeEvents.playerInteractWithBlock.subscribe((ev) => {
  if (ev.itemStack || !ev.isFirstEvent) return; const p = ev.player; const hero = H.refresh(p).hero; if (HERO_HAND[hero] !== null) return;
  if (!CONTROLS[hero]?.[p.isSneaking ? 'sneakUse' : 'use']) return; ev.cancel = true; system.run(() => control(p, undefined, p.isSneaking ? 'sneakUse' : 'use'));
});
/** Every hero's controls, written out for the guide. */
export const controlsText = () => Object.entries(CONTROLS).map(([h, c]) => `${HEROES[h]}: ${['use', 'attack', 'sneakUse', 'sneakAttack'].filter((k) => c[k]).map((k) => `${{ use: 'Use', attack: 'Attack', sneakUse: 'Sneak+Use', sneakAttack: 'Sneak+Attack' }[k]}: ${c[k][0]}`).join('; ')}`);
void LEVELLED_ITEMS;
