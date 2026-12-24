// A stand-in for Minecraft Bedrock's script modules (@minecraft/server, @minecraft/debug-utilities,
// @minecraft/server-ui), just enough to run a pack's script in Node: a world of blocks, players with a held item,
// the events it subscribes to (fired by the test), debug shapes and locator-bar waypoints (recorded).

const signal = () => { const hs = []; return { subscribe: (f) => { hs.push(f); return f; }, unsubscribe: () => {}, fire: (ev) => { for (const h of hs) h(ev); } }; };
export const world = {
  afterEvents: { itemUse: signal(), playerSwingStart: signal(), entityHitBlock: signal(), entitySpawn: signal(), playerLeave: signal(), playerBreakBlock: signal(), entityHurt: signal(), entityHitEntity: signal(), projectileHitEntity: signal(), playerButtonInput: signal() },
  beforeEvents: { playerInteractWithBlock: signal(), entityHurt: signal() },
  dims: new Map(), getDimension(idd) { return this.dims.get(idd); },
  props: new Map(), players: [],
  getDynamicProperty(k) { return this.props.get(k); }, setDynamicProperty(k, v) { this.props.set(k, v); },
  getAllPlayers() { return this.players; },
};
export const system = {
  currentTick: 0, intervals: [],
  run(f) { f(); }, runTimeout(f) { f(); },
  runInterval(f, t) { this.intervals.push({ f, t }); return this.intervals.length; },
  /** Advance n ticks, running intervals when due. */
  tick(n = 1) { for (let i = 0; i < n; i++) { this.currentTick++; for (const iv of this.intervals) if (this.currentTick % iv.t === 0) iv.f(); } },
};
export const EquipmentSlot = { Mainhand: 'Mainhand', Offhand: 'Offhand', Head: 'Head', Chest: 'Chest', Legs: 'Legs', Feet: 'Feet' };
export class EnchantmentType { constructor(idd) { this.id = idd; } }
export const GameMode = { Creative: 'Creative', Survival: 'Survival' };
export const WaypointTexture = { Circle: 'minecraft:circle', SmallStar: 'minecraft:small_star' };

export class BlockVolume { constructor(from, to) { this.from = from; this.to = to; } }
export class ItemStack {
  constructor(typeId, amount = 1) { this.typeId = typeId; this.amount = amount; this.lore = []; this.dp = new Map(); this.ench = []; this.dur = { damage: 0, maxDurability: 500 }; }
  getComponent(name) {
    if (name === 'minecraft:durability') return this.dur;
    if (name === 'minecraft:dyeable') return this.typeId.startsWith('minecraft:leather_') ? { color: this.color } : undefined;
    if (name === 'minecraft:enchantable') return { getEnchantment: (t) => this.ench.find((e) => (e.type.id ?? e.type) === (t.id ?? t)), addEnchantments: (l) => this.ench.push(...l), addEnchantment: (e) => this.ench.push(e) };
    return undefined;
  }
  setLore(l) { this.lore = l ?? []; } getLore() { return this.lore; }
  getDynamicProperty(k) { return this.dp.get(k); } setDynamicProperty(k, v) { this.dp.set(k, v); }
}

/** A dimension: blocks by "x,y,z" (anything else is stone). */
export class Dimension {
  constructor(id = 'minecraft:overworld', fill = 'minecraft:stone') { this.id = id; this.fill = fill; this.blocks = new Map(); this.heightRange = { min: -64, max: 320 }; this.commands = []; this.items = []; world.dims.set(id, this); }
  setBlock(x, y, z, typeId) { this.blocks.set(`${x},${y},${z}`, typeId); }
  typeAt(x, y, z) { return this.blocks.get(`${x},${y},${z}`) ?? this.fill; }
  getBlock(l) {
    const x = Math.floor(l.x); const y = Math.floor(l.y); const z = Math.floor(l.z); const dim = this; const typeId = this.typeAt(x, y, z);
    const stone = /stone|ore|deepslate|granite|andesite|diorite|obsidian|netherrack/.test(typeId);
    return { typeId, location: { x, y, z }, dimension: this, isValid: true, isLiquid: /water|lava/.test(typeId), hasTag: (t) => t === 'minecraft:is_pickaxe_item_destructible' && stone, setType: (tt) => dim.setBlock(x, y, z, tt) };
  }
  runCommand(c) { this.commands.push(c); const m = c.match(/^setblock (-?\d+) (-?\d+) (-?\d+) (\S+)/); if (m) this.setBlock(+m[1], +m[2], +m[3], m[4].includes(':') ? m[4] : `minecraft:${m[4]}`); return { successCount: 1 }; }
  spawnItem(item, at) { this.items.push({ item, at }); return {}; }
  getPlayers() { return world.players.filter((p) => p.dimension === this); }
  spawnParticle(id, at) { (this.particles ??= []).push({ id, at }); }
  spawnEntity(type, at) { (this.spawned ??= []).push({ type, at }); return { typeId: type, location: at }; }
  playSound(id) { (this.sounds ??= []).push(id); }
  /** Creatures near a point (the stand-in's Players, a mob being one with another typeId). */
  getEntities({ location, maxDistance = Infinity, excludeTypes = [] } = {}) {
    return world.players.filter((e) => e.dimension === this && !excludeTypes.includes(e.typeId) && Math.hypot(e.location.x - location.x, e.location.y - location.y, e.location.z - location.z) <= maxDistance)
      .sort((a, b) => Math.hypot(a.location.x - location.x, a.location.z - location.z) - Math.hypot(b.location.x - location.x, b.location.z - location.z));
  }
  getBlocks(vol, opts) {
    const inc = new Set(opts.includeTypes ?? []); const out = [];
    for (const [k, t] of this.blocks) {
      if (!inc.has(t)) continue;
      const [x, y, z] = k.split(',').map(Number);
      if (x < vol.from.x || x > vol.to.x || y < vol.from.y || y > vol.to.y || z < vol.from.z || z > vol.to.z) continue;
      out.push({ x, y, z });
    }
    if (opts.location) { const at = opts.location; out.sort((a, b) => (a.x - at.x) ** 2 + (a.y - at.y) ** 2 + (a.z - at.z) ** 2 - ((b.x - at.x) ** 2 + (b.y - at.y) ** 2 + (b.z - at.z) ** 2)); }
    const list = opts.closest ? out.slice(0, opts.closest) : out;
    return { getBlockLocationIterator: () => list[Symbol.iterator]() };
  }
}

export class Player {
  constructor(dimension, location) {
    this.id = `p${Math.random()}`; this.typeId = 'minecraft:player'; this.isValid = true;
    this.dimension = dimension; this.location = location; this.view = { x: 0, y: 0, z: -1 }; this.mode = 'Survival';
    this.hand = undefined; this.bag = []; this.bar = []; this.sounds = []; this.waypoints = [];
    this.gear = {}; this.effects = new Map(); this.titles = []; this.knock = []; this.velocity = { x: 0, y: 0, z: 0 };
    this.isOnGround = true; this.isSneaking = false; this.isSprinting = false; this.isGliding = false; this.isInWater = false; this.isClimbing = false;
    this.buttons = { Jump: 'Released', Sneak: 'Released' }; this.move = { x: 0, y: 0 };
    this.inputInfo = { getButtonState: (b) => this.buttons[b], getMovementVector: () => this.move };
    this.movement = { defaultValue: 0.1, currentValue: 0.1, setCurrentValue: (v) => { this.movement.currentValue = v; }, resetToDefaultValue: () => { this.movement.currentValue = 0.1; } };
    this.inv = Array(36).fill(undefined);
    this.onScreenDisplay = { setActionBar: (t) => this.bar.push(String(t)), setTitle: (t) => this.titles.push(String(t)), clearTitle: () => this.titles.push('') };
    this.locatorBar = { addWaypoint: (w) => this.waypoints.push(w) };
    world.players.push(this);
  }
  getComponent(name) {
    if (name === 'minecraft:equippable') return { getEquipment: (s) => (s === 'Mainhand' ? this.hand : this.gear[s]), setEquipment: (s, it) => { if (s === 'Mainhand') this.hand = it; else this.gear[s] = it; } };
    if (name === 'minecraft:inventory') return { container: { size: 36, addItem: (it) => this.bag.push(it), getItem: (i) => this.inv[i], setItem: (i, it) => { this.inv[i] = it; } } };
    if (name === 'minecraft:movement') return this.movement;
    if (name === 'minecraft:health') return { currentValue: this.hp ?? 20, effectiveMax: 20, setCurrentValue: (v) => { this.hp = v; } };
    return undefined;
  }
  getGameMode() { return this.mode; }
  /** Creatures along the look (within 1 block of the line), nearest first. */
  getEntitiesFromViewDirection({ maxDistance = 64 } = {}) {
    const f = this.getHeadLocation(); const d = this.view; const out = [];
    for (const e of world.players) {
      if (e === this || e.dimension !== this.dimension) continue;
      const c = { x: e.location.x, y: e.location.y + 1, z: e.location.z }; const v = { x: c.x - f.x, y: c.y - f.y, z: c.z - f.z };
      const t = v.x * d.x + v.y * d.y + v.z * d.z; const miss = Math.hypot(v.x - d.x * t, v.y - d.y * t, v.z - d.z * t);
      if (t > 0 && t <= maxDistance && miss < 1.2) out.push({ entity: e, distance: t });
    }
    return out.sort((a, b) => a.distance - b.distance);
  }
  getBlockFromViewDirection() { return undefined; }
  applyDamage(n, o = {}) { this.damage = (this.damage ?? 0) + n; (this.hitBy ??= []).push(o.damagingEntity); return true; }
  removeEffect(t) { this.effects.delete(t); }
  runCommand(c) { (this.commands ??= []).push(c); return { successCount: 1 }; }
  teleport(at, o = {}) { this.location = { ...at }; if (o.dimension) this.dimension = o.dimension; }
  getHeadLocation() { return { x: this.location.x, y: this.location.y + 1.62, z: this.location.z }; }
  getViewDirection() { return this.view; }
  playSound(id) { this.sounds.push(id); }
  addEffect(t, duration, o = {}) { this.effects.set(t, { duration, amplifier: o.amplifier ?? 0 }); }
  getEffect(t) { return this.effects.get(t); }
  getVelocity() { return this.velocity; }
  applyKnockback(h, v) { this.knock.push({ x: h.x, y: v, z: h.z }); }
  setOnFire(s) { this.fire = s; return true; }
}

// ---------- @minecraft/debug-utilities ----------
export const debugDrawer = { shapes: [], addShape(s) { this.shapes.push(s); }, removeShape(s) { s.remove(); }, removeAll() { this.shapes = []; } };
class DebugShape {
  constructor(loc) { this.location = { x: loc.x, y: loc.y, z: loc.z }; this.dimension = loc.dimension; this.visibleTo = []; this.removed = false; }
  remove() { this.removed = true; debugDrawer.shapes = debugDrawer.shapes.filter((s) => s !== this); }
}
export class DebugBox extends DebugShape {}
export class DebugText extends DebugShape { constructor(loc, text) { super(loc); this.text = text; } }
export class DebugArrow extends DebugShape { constructor(loc, end) { super(loc); this.endLocation = end; } }
export class LocationWaypoint {
  constructor(at, texture, color) { this.at = at; this.texture = texture; this.color = color; this.isEnabled = true; }
  setDimensionLocation(at) { this.at = at; }
}

// ---------- @minecraft/server-ui ----------
export const forms = [];
export class ActionFormData {
  constructor() { this.buttons = []; forms.push(this); this.answer = null; }
  title(t) { this.t = t; return this; } body(b) { this.b = b; return this; } button(b) { this.buttons.push(b); return this; }
  /** Answered a moment later (as a person would): the test sets `answer` first. */
  show() { return new Promise((r) => setTimeout(() => r(this.answer == null ? { canceled: true } : { canceled: false, selection: this.answer }), 20)); }
}
