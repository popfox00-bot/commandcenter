// A stand-in for Minecraft Bedrock's script modules (@minecraft/server, @minecraft/debug-utilities,
// @minecraft/server-ui), just enough to run a pack's script in Node: a world of blocks, players with a held item,
// the events it subscribes to (fired by the test), debug shapes and locator-bar waypoints (recorded).

const signal = () => { const hs = []; return { subscribe: (f) => { hs.push(f); return f; }, unsubscribe: () => {}, fire: (ev) => { for (const h of hs) h(ev); } }; };
export const world = {
  afterEvents: { itemReleaseUse: signal(), itemUse: signal(), playerSwingStart: signal(), entityHitBlock: signal(), entitySpawn: signal(), playerLeave: signal(), playerBreakBlock: signal(), entityHurt: signal(), entityHitEntity: signal(), projectileHitEntity: signal(), playerButtonInput: signal(), entityDie: signal(), playerSpawn: signal(), playerPlaceBlock: signal(), playerInteractWithBlock: signal() },
  beforeEvents: { playerInteractWithBlock: signal(), entityHurt: signal(), playerInteractWithEntity: signal(), playerBreakBlock: signal(), itemUse: signal() },
  time: 0, day: 1, getTimeOfDay() { return this.time; }, getDay() { return this.day; }, setTimeOfDay(t) { this.time = t; }, getMoonPhase() { return this.moon ?? 0; },
  chat: [], sendMessage(m) { this.chat.push(m); },
  scoreboard: { objectives: new Map(), slots: {}, getObjective(id) { return this.objectives.get(id); }, addObjective(id, name) { const o = new FakeObjective(id, name); this.objectives.set(id, o); return o; }, getObjectiveAtDisplaySlot(slot) { return this.slots[slot]; }, setObjectiveAtDisplaySlot(slot, d) { this.slots[slot] = d; }, clearObjectiveAtDisplaySlot(slot) { const o = this.slots[slot]; delete this.slots[slot]; return o?.objective; } },
  dims: new Map(), getDimension(idd) { return this.dims.get(idd) ?? this.dims.get(`minecraft:${idd}`); },
  getDefaultSpawnLocation() { return this.spawn ?? { x: 0, y: 64, z: 0 }; },
  props: new Map(), players: [],
  getDynamicProperty(k) { return this.props.get(k); }, setDynamicProperty(k, v) { this.props.set(k, v); },
  getAllPlayers() { return this.players.filter((p) => p instanceof Player); },
};
export const system = {
  currentTick: 0, intervals: [],
  run(f) { f(); },
  /** A step a tick away runs at once (as the next tick would); a longer delay waits for the ticks. */
  /** Startup: custom block components registered here (blockComponents: name → component). */
  beforeEvents: { startup: { subscribe(f) { f({ blockComponentRegistry: { registerCustomComponent: (n, c) => { system.blockComponents[n] = c; } }, itemComponentRegistry: { registerCustomComponent: () => {} }, customCommandRegistry: { registerEnum: (n, v) => { const ns = String(n).split(':')[0]; if (!n.includes(':')) throw new Error('NamespaceNameError'); if ((system.commandNs ??= ns) !== ns) throw new Error('NamespaceMismatch'); system.enums[n] = v; }, registerCommand: (c, cb) => { if (!String(c.name).includes(':')) throw new Error('NamespaceNameError'); const ns = c.name.split(':')[0]; if ((system.commandNs ??= ns) !== ns) throw new Error(`NamespaceMismatch: ${c.name} after ${system.commandNs}:`); if (system.commands[c.name]) throw new Error('AlreadyRegistered'); for (const pm of [...(c.mandatoryParameters ?? []), ...(c.optionalParameters ?? [])]) if (pm.type === 'Enum' && !system.enums[pm.name]) throw new Error('EnumDependencyMissing'); system.commands[c.name] = { ...c, cb }; } } }); } } }, blockComponents: {}, enums: {}, commands: {},
  /** Script events between packs: delivered to every listener a moment later. */
  sendScriptEvent(id, message) { system.runTimeout(() => system.afterEvents.scriptEventReceive.fire({ id, message }), 1); },
  afterEvents: { scriptEventReceive: signal() },
  timeouts: [], runTimeout(f, t = 1) { if (t <= 1) f(); else this.timeouts.push({ at: this.currentTick + t, f }); },
  runInterval(f, t) { this.intervals.push({ f, t }); return this.intervals.length; },
  clearRun(id) { const iv = this.intervals[id - 1]; if (iv) iv.f = () => {}; },
  /** Advance n ticks, running intervals when due. */
  tick(n = 1) { for (let i = 0; i < n; i++) { this.currentTick++; for (const iv of this.intervals) if (this.currentTick % iv.t === 0) iv.f(); const due = this.timeouts.filter((d) => d.at <= this.currentTick); this.timeouts = this.timeouts.filter((d) => d.at > this.currentTick); for (const d of due) d.f(); } },
};
export const EquipmentSlot = { Mainhand: 'Mainhand', Offhand: 'Offhand', Head: 'Head', Chest: 'Chest', Legs: 'Legs', Feet: 'Feet' };
export class EnchantmentType { constructor(idd) { this.id = idd; } }
export const CommandPermissionLevel = { Any: 0, GameDirectors: 1, Admin: 2 }; export const CustomCommandParamType = { Enum: 'Enum', String: 'String', Integer: 'Integer' }; export const CustomCommandStatus = { Success: 0, Failure: 1 };
export const DisplaySlotId = { Sidebar: 'Sidebar', List: 'List', BelowName: 'BelowName' };
class FakeObjective { constructor(id, name) { this.id = id; this.displayName = name; this.scores = new Map(); } setScore(who, n) { this.scores.set(who?.name ?? who, n); } getScore(who) { return this.scores.get(who?.name ?? who); } }
export const GameMode = { Creative: 'Creative', Survival: 'Survival' };
export const WaypointTexture = { Circle: 'minecraft:circle', SmallStar: 'minecraft:small_star' };

export const StructureSaveMode = { World: 'World', Memory: 'Memory' };
/** Structures: creatures inside a box kept by name, placed back elsewhere (the stand-in's mobs are Players). */
export const StructureRotation = { None: 'None', Rotate90: 'Rotate90', Rotate180: 'Rotate180', Rotate270: 'Rotate270' };
export const StructureAnimationMode = { None: 'None', Layers: 'Layers', Blocks: 'Blocks' };
export const StructureMirrorAxis = { None: 'None', X: 'X', Z: 'Z', XZ: 'XZ' };
/** A block as a structure keeps it: its kind, its states, and the item that makes it. */
const ITEM_OF = { 'minecraft:redstone_wire': 'minecraft:redstone', 'minecraft:wheat': 'minecraft:wheat_seeds' };
const permOf = (type, states = {}) => ({ type: { id: type }, states, getState: (n) => states[n], getItemStack: (n = 1) => (/bedrock|barrier|water|lava/.test(type) ? undefined : new ItemStack(ITEM_OF[type] ?? type, n)) });
/** A permutation whose withState chains, as the game's does. */
const chainPerm = (type, states) => ({ type: { id: type }, states, getState: (n) => states[n], withState: (n, v) => chainPerm(type, { ...states, [n]: v }) });
export class BlockPermutation { static resolve(type, states = {}) { return permOf(type, states); } }
class FakeStructure {
  constructor(size) { this.size = { ...size }; this.blocks = new Map(); this.entities = []; this.isValid = true; }
  getBlockPermutation({ x, y, z }) { const b = this.blocks.get(`${x},${y},${z}`); return b ? permOf(b.type, b.states) : permOf('minecraft:air'); }
  getIsWaterlogged() { return false; }
  setBlockPermutation({ x, y, z }, perm) { this.blocks.set(`${x},${y},${z}`, { type: perm.type.id, states: perm.states ?? {} }); }
}
/** Structures: blocks and creatures inside a box kept by name, placed back elsewhere (the stand-in's mobs are Players). */
world.structureManager = {
  saved: new Map(), placed: [],
  createFromWorld(name, dim, from, to, opts = {}) {
    if (this.saved.has(name)) throw new Error('exists');
    const lo = { x: Math.min(from.x, to.x), y: Math.min(from.y, to.y), z: Math.min(from.z, to.z) }; const hi = { x: Math.max(from.x, to.x), y: Math.max(from.y, to.y), z: Math.max(from.z, to.z) };
    const st = new FakeStructure({ x: hi.x - lo.x + 1, y: hi.y - lo.y + 1, z: hi.z - lo.z + 1 });
    const inBox = (e) => e.dimension === dim && ['x', 'y', 'z'].every((k) => Math.floor(e.location[k]) >= lo[k] && Math.floor(e.location[k]) <= hi[k]);
    if (opts.includeEntities !== false) st.entities = [...world.players, ...(dim.drops ?? [])].filter(inBox).map((e) => ({ e, off: { x: e.location.x - lo.x, y: e.location.y - lo.y, z: e.location.z - lo.z } }));
    if (opts.includeBlocks !== false) for (let x = lo.x; x <= hi.x; x++) for (let y = lo.y; y <= hi.y; y++) for (let z = lo.z; z <= hi.z; z++) {
      const t = dim.typeAt(x, y, z); if (t === 'minecraft:air') (st.air ??= new Set()).add(`${x - lo.x},${y - lo.y},${z - lo.z}`); else st.blocks.set(`${x - lo.x},${y - lo.y},${z - lo.z}`, { type: t, states: dim.states.get(`${x},${y},${z}`) ?? {} });
    }
    this.saved.set(name, st); return st;
  },
  createEmpty(name, size) { if (this.saved.has(name)) throw new Error('exists'); const st = new FakeStructure(size); this.saved.set(name, st); return st; },
  get(name) { return this.saved.get(name); },
  delete(name) { return this.saved.delete(name); },
  place(name, dim, at, opts = {}) {
    const st = this.saved.get(name); if (!st) throw new Error('none');
    this.placed.push({ name, dim, at, opts });
    for (const { e, off } of st.entities) { e.dimension = dim; e.location = { x: at.x + off.x, y: at.y + off.y, z: at.z + off.z }; e.removed = false; if (e.typeId === 'minecraft:item') (dim.drops ??= []).push(e); else if (!world.players.includes(e)) world.players.push(e); }
    // (Air saved from the world is placed too, as in the game: it clears what's there.)
    if (opts.includeBlocks !== false) for (const k of st.air ?? []) { const [x, y, z] = k.split(',').map(Number); dim.setBlock(at.x + x, at.y + y, at.z + z, 'minecraft:air'); }
    if (opts.includeBlocks !== false) for (const [k, b] of st.blocks) { const [x, y, z] = k.split(',').map(Number); dim.setBlock(at.x + x, at.y + y, at.z + z, b.type); if (Object.keys(b.states).length) dim.states.set(`${at.x + x},${at.y + y},${at.z + z}`, b.states); }
  },
};
/** A creature or object that isn't a player (a backpack set down): dynamic properties, an inventory, removable. */
export class Thing {
  constructor(dim, typeId, at) { this.id = `t${Math.random()}`; this.typeId = typeId; this.dimension = dim; this.location = { ...at }; this.dp = new Map(); this.container = new Container(/backpack|double/.test(typeId) ? 54 : 27); }
  getDynamicProperty(k) { return this.dp.get(k); } setDynamicProperty(k, v) { this.dp.set(k, v); }
  getComponent(n) { return n === 'minecraft:inventory' ? { container: this.container } : n === 'minecraft:rideable' && /seat|vehicle/.test(this.typeId) ? this.rideable : undefined; }
  remove() { this.removed = true; const i = world.players.indexOf(this); if (i >= 0) world.players.splice(i, 1); }
  teleport(at) { this.location = { ...at }; }
  /** Events it was sent (a spawn event, a variant). */
  triggerEvent(e) { (this.events ??= []).push(e); }
  /** Riders (a seat): its rideable component. */
  get rideable() { return (this._ride ??= { riders: [], addRider: (r) => { this._ride.riders.push(r); return true; }, getRiders: () => this._ride.riders }); }
  /** Killed: gone, and its `loot` (items) dropped where it was. */
  kill() { this.removed = true; this.dead = true; const i = world.players.indexOf(this); if (i >= 0) world.players.splice(i, 1); for (const it of this.loot ?? []) this.dimension.spawnItem(it, this.location); return true; }
}
/** A container of slots (a chest, a backpack). */
export class Container {
  constructor(size) { this.size = size; this.slots = Array(size).fill(undefined); }
  get emptySlotsCount() { return this.slots.filter((x) => !x).length; }
  getItem(i) { return this.slots[i]; } setItem(i, it) { this.slots[i] = it; }
  addItem(it) { const i = this.slots.findIndex((x) => !x); if (i < 0) return it; this.slots[i] = it; return undefined; }
}
export class BlockVolume { constructor(from, to) { this.from = from; this.to = to; } }
export class ItemStack {
  constructor(typeId, amount = 1) { this.typeId = typeId; this.amount = amount; this.lore = []; this.dp = new Map(); this.ench = []; this.dur = { damage: 0, maxDurability: 500 }; }
  clone() { const c = new ItemStack(this.typeId, this.amount); c.nameTag = this.nameTag; c.lore = [...this.lore]; c.dp = new Map(this.dp); c.ench = [...this.ench]; c.dur = { ...this.dur }; return c; }
  getComponent(name) {
    if (name === 'minecraft:durability') return this.dur;
    if (name === 'minecraft:dyeable') { const it = this; return this.typeId.startsWith('minecraft:leather_') ? { get color() { return it.color; }, set color(c) { it.color = c; } } : undefined; }
    if (name === 'minecraft:enchantable') return { getEnchantment: (t) => this.ench.find((e) => (e.type.id ?? e.type) === (t.id ?? t)), addEnchantments: (l) => this.ench.push(...l), addEnchantment: (e) => this.ench.push(e), getEnchantments: () => [...this.ench], removeEnchantment: (t) => { this.ench = this.ench.filter((e) => (e.type.id ?? e.type) !== (t.id ?? t)); } };
    return undefined;
  }
  setLore(l) { this.lore = l ?? []; } getLore() { return this.lore; }
  getDynamicProperty(k) { return this.dp.get(k); } setDynamicProperty(k, v) { this.dp.set(k, v); }
}

/** A dimension: blocks by "x,y,z" (anything else is stone). */
export class Dimension {
  constructor(id = 'minecraft:overworld', fill = 'minecraft:stone') { this.id = id; this.fill = fill; this.blocks = new Map(); this.heightRange = { min: -64, max: 320 }; this.commands = []; this.items = []; this.states = new Map(); world.dims.set(id, this); }
  setBlock(x, y, z, typeId) { this.blocks.set(`${x},${y},${z}`, typeId); }
  /** A box filled with one block (a BlockVolume's corners). */
  fillBlocks(vol, block) { const a = vol.from; const b = vol.to; const t = typeof block === 'string' ? block : block.type?.id ?? block.typeId; let n = 0; for (let x = Math.min(a.x, b.x); x <= Math.max(a.x, b.x); x++) for (let y = Math.min(a.y, b.y); y <= Math.max(a.y, b.y); y++) for (let z = Math.min(a.z, b.z); z <= Math.max(a.z, b.z); z++) { this.setBlock(x, y, z, t); n++; } return { getCapacity: () => n }; }
  typeAt(x, y, z) { return this.blocks.get(`${x},${y},${z}`) ?? this.fill; }
  getBlock(l) {
    const x = Math.floor(l.x); const y = Math.floor(l.y); const z = Math.floor(l.z); const dim = this; const typeId = this.typeAt(x, y, z);
    const stone = /stone|ore|deepslate|granite|andesite|diorite|obsidian|netherrack/.test(typeId);
    const key = `${x},${y},${z}`; const states = (this.states ??= new Map());
    const shovel = /dirt|grass|sand|gravel|clay|snow|mud/.test(typeId);
    return {
      typeId, location: { x, y, z }, dimension: this, isValid: true, isLiquid: /water|lava/.test(typeId), isAir: typeId === 'minecraft:air',
      hasTag: (t) => (t === 'minecraft:is_pickaxe_item_destructible' && stone) || (t === 'minecraft:is_shovel_item_destructible' && shovel),
      setType: (tt) => { dim.setBlock(x, y, z, tt); states.delete(key); },
      permutation: { type: { id: typeId }, getItemStack: (n = 1) => (/air$/.test(typeId) ? undefined : permOf(typeId).getItemStack(n)), getState: (n) => states.get(key)?.[n], withState: (n, v) => chainPerm(typeId, { ...(states.get(key) ?? {}), [n]: v }) },
      setPermutation: (perm) => { dim.setBlock(x, y, z, perm.type.id); if (perm.states) states.set(key, perm.states); },
      getItemStack: (n = 1) => new ItemStack(typeId, n),
      getComponent: (n) => (n === 'minecraft:inventory' && /chest|barrel|hopper/.test(typeId) ? { container: ((this.containers ??= new Map()).get(key) ?? (this.containers.set(key, new Container(27)), this.containers.get(key))) } : undefined),
    };
  }
  runCommand(c) { this.commands.push(c); const m = c.match(/^setblock (-?\d+) (-?\d+) (-?\d+) (\S+)/); if (m) this.setBlock(+m[1], +m[2], +m[3], m[4].includes(':') ? m[4] : `minecraft:${m[4]}`); return { successCount: 1 }; }
  spawnItem(item, at) {
    this.items.push({ item, at });
    const d = new Thing(this, 'minecraft:item', at); d.getComponent = (n) => (n === 'minecraft:item' ? { itemStack: item } : undefined);
    d.remove = () => { d.removed = true; this.drops = (this.drops ?? []).filter((x) => x !== d); }; (this.drops ??= []).push(d); return d;
  }
  getBiome() { return { id: this.biome ?? 'minecraft:plains' }; }
  /** The highest block that isn't air at x, z (of those set). */
  getTopmostBlock({ x, z }) { let top; for (const [k, t] of this.blocks) { const [bx, by, bz] = k.split(',').map(Number); if (bx === x && bz === z && t !== 'minecraft:air' && (top === undefined || by > top)) top = by; } return top === undefined ? undefined : this.getBlock({ x, y: top, z }); }
  getPlayers({ location, maxDistance = Infinity, closest } = {}) {
    let out = world.players.filter((p) => p instanceof Player && p.dimension === this && (!location || Math.hypot(p.location.x - location.x, p.location.y - location.y, p.location.z - location.z) <= maxDistance));
    if (location) out.sort((a, b) => Math.hypot(a.location.x - location.x, a.location.z - location.z) - Math.hypot(b.location.x - location.x, b.location.z - location.z));
    return closest ? out.slice(0, closest) : out;
  }
  spawnParticle(id, at) { (this.particles ??= []).push({ id, at }); }
  spawnEntity(type, at) { (this.spawned ??= []).push({ type, at }); const t = new Thing(this, type, at); world.players.push(t); return t; }
  playSound(id) { (this.sounds ??= []).push(id); }
  /** Creatures near a point (the stand-in's Players, a mob being one with another typeId). */
  getEntities({ location, maxDistance = Infinity, excludeTypes = [], type } = {}) {
    return [...world.players, ...(this.drops ?? [])].filter((e) => e.dimension === this && !excludeTypes.includes(e.typeId) && (!type || e.typeId === type) && (!location || Math.hypot(e.location.x - location.x, e.location.y - location.y, e.location.z - location.z) <= maxDistance))
      .sort((a, b) => (location ? Math.hypot(a.location.x - location.x, a.location.z - location.z) - Math.hypot(b.location.x - location.x, b.location.z - location.z) : 0));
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

const xpCurve = (L) => (L <= 16 ? L * L + 6 * L : L <= 31 ? Math.round(2.5 * L * L - 40.5 * L + 360) : Math.round(4.5 * L * L - 162.5 * L + 2220));
let playerCount = 0;
export class Player {
  constructor(dimension, location) {
    this.id = `p${Math.random()}`; this.typeId = 'minecraft:player'; this.isValid = true; this.name = `Player${++playerCount}`;
    this.dimension = dimension; this.location = location; this.view = { x: 0, y: 0, z: -1 }; this.mode = 'Survival';
    this.hand = undefined; this.bag = []; this.bar = []; this.sounds = []; this.waypoints = [];
    this.gear = {}; this.effects = new Map(); this.titles = []; this.knock = []; this.velocity = { x: 0, y: 0, z: 0 };
    this.isOnGround = true; this.isJumping = false; this.isSneaking = false; this.isSprinting = false; this.isGliding = false; this.isInWater = false; this.isClimbing = false;
    this.buttons = { Jump: 'Released', Sneak: 'Released' }; this.move = { x: 0, y: 0 };
    this.inputInfo = { getButtonState: (b) => this.buttons[b], getMovementVector: () => this.move };
    this.movement = { defaultValue: 0.1, currentValue: 0.1, setCurrentValue: (v) => { this.movement.currentValue = v; }, resetToDefaultValue: () => { this.movement.currentValue = 0.1; } };
    this.inv = Array(36).fill(undefined);
    this.onScreenDisplay = { setActionBar: (t) => this.bar.push(String(t)), setTitle: (t) => this.titles.push(String(t)), clearTitle: () => this.titles.push(''), updateSubtitle: (t) => { this.subtitle = String(t); } };
    this.locatorBar = { addWaypoint: (w) => this.waypoints.push(w), removeWaypoint: (w) => { this.waypoints = this.waypoints.filter((x) => x !== w); } };
    this.selectedSlotIndex = 0; this.level = 0; this.dp = new Map();
    world.players.push(this);
  }
  getComponent(name) {
    if (name === 'minecraft:equippable') return { getEquipment: (s) => (s === 'Mainhand' ? this.hand : this.gear[s]), setEquipment: (s, it) => { if (s === 'Mainhand') this.hand = it; else this.gear[s] = it; } };
    if (name === 'minecraft:inventory') return { container: { size: 36, addItem: (it) => this.bag.push(it), getItem: (i) => this.inv[i], setItem: (i, it) => { this.inv[i] = it; } } };
    if (name === 'minecraft:movement') return this.movement;
    if (name === 'minecraft:ender_inventory') return { container: (this.ender ??= new Container(27)) };
    if (name === 'minecraft:health') return { currentValue: this.hp ?? 20, effectiveMax: 20, setCurrentValue: (v) => { this.hp = v; } };
    return undefined;
  }
  getGameMode() { return this.mode; } setGameMode(m) { this.mode = m; }
  sendMessage(m) { (this.messages ??= []).push(m); } playMusic(id, o) { this.music = id; } stopMusic() { this.music = undefined; }
  getDynamicProperty(k) { return this.dp.get(k); } setDynamicProperty(k, v) { if (v === undefined) this.dp.delete(k); else this.dp.set(k, v); }
  addLevels(n) { this.level += n; this.xp = undefined; return this.level; }
  // (Experience, on the game's curve.)
  getTotalXp() { return this.xp ?? xpCurve(this.level); }
  resetLevel() { this.level = 0; this.xp = 0; }
  addExperience(n) { this.xp = this.getTotalXp() + n; let L = 0; while (xpCurve(L + 1) <= this.xp) L++; this.level = L; return this.xp; }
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
  /** What's looked at: `lookAt` (a block spot) if a test set one. */
  getBlockFromViewDirection() { return this.lookAt ? { block: this.dimension.getBlock(this.lookAt) } : undefined; }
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
/** A menu's answer: it waits for the test to set `answer` (null = closed), up to 1.5 s (then closed). */
const awaitAnswer = (form, make) => new Promise((r) => { const t0 = Date.now(); const tick = () => { if (form.answer !== undefined) { r(form.answer === null ? { canceled: true } : make(form.answer)); return; } if (Date.now() - t0 > 1500) { r({ canceled: true }); return; } setTimeout(tick, 2); }; setTimeout(tick, 2); });
export class ModalFormData {
  constructor() { forms.push(this); this.answer = undefined; this.fields = []; }
  title(t) { this.t = t; return this; } textField(label, ph, o) { this.fields.push({ kind: 'text', label, o }); return this; }
  label(t) { this.fields.push({ kind: 'label', label: t }); return this; } header(t) { this.fields.push({ kind: 'header', label: t }); return this; } divider() { this.fields.push({ kind: 'divider' }); return this; }
  dropdown(label, items, o) { this.fields.push({ kind: 'dropdown', label, items, o }); return this; } toggle(label, o) { this.fields.push({ kind: 'toggle', label, o }); return this; }
  slider(label, min, max, o) { this.fields.push({ kind: 'slider', label, min, max, o }); return this; } submitButton(t) { this.submit = t; return this; }
  /** Answered with a value for the first input, or (an array) one for each input in turn (labels get undefined, as in the game). */
  show() {
    return awaitAnswer(this, (a) => {
      if (!Array.isArray(a)) return { canceled: false, formValues: [a] };
      const vals = [...a]; return { canceled: false, formValues: this.fields.map((f) => (['label', 'header', 'divider'].includes(f.kind) ? undefined : vals.shift())) };
    });
  }
}
export class ActionFormData {
  constructor() { this.buttons = []; forms.push(this); this.answer = undefined; }
  title(t) { this.raw = String(t); this.t = String(t).replace(/^(§g§r§g§r|§c§d§c§d)/, ''); this.layout = this.raw.startsWith('§g§r§g§r') ? 'tiles' : this.raw.startsWith('§c§d§c§d') ? 'cards' : 'list'; return this; } body(b) { this.b = b; return this; } button(b, icon) { this.buttons.push(b); (this.icons ??= []).push(icon); return this; }
  header(t) { (this.labels ??= []).push(t); return this; } label(t) { (this.labels ??= []).push(t); return this; } divider() { return this; }
  /** Answered a moment later (as a person would): the test sets `answer` first. */
  show() { return awaitAnswer(this, (a) => ({ canceled: false, selection: a })); }
}
