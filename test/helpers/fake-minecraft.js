// A stand-in for Minecraft Bedrock's script modules (@minecraft/server, @minecraft/debug-utilities,
// @minecraft/server-ui), just enough to run a pack's script in Node: a world of blocks, players with a held item,
// the events it subscribes to (fired by the test), debug shapes and locator-bar waypoints (recorded).

const signal = () => { const hs = []; return { subscribe: (f) => { hs.push(f); return f; }, unsubscribe: () => {}, fire: (ev) => { for (const h of hs) h(ev); } }; };
export const world = {
  afterEvents: { itemUse: signal(), playerSwingStart: signal(), entityHitBlock: signal(), entitySpawn: signal(), playerLeave: signal() },
  beforeEvents: { playerInteractWithBlock: signal() },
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
export const EquipmentSlot = { Mainhand: 'Mainhand' };
export const GameMode = { Creative: 'Creative', Survival: 'Survival' };
export const WaypointTexture = { Circle: 'minecraft:circle', SmallStar: 'minecraft:small_star' };

export class BlockVolume { constructor(from, to) { this.from = from; this.to = to; } }
export class ItemStack {
  constructor(typeId, amount = 1) { this.typeId = typeId; this.amount = amount; this.lore = []; this.dp = new Map(); }
  setLore(l) { this.lore = l ?? []; } getLore() { return this.lore; }
  getDynamicProperty(k) { return this.dp.get(k); } setDynamicProperty(k, v) { this.dp.set(k, v); }
}

/** A dimension: blocks by "x,y,z" (anything else is stone). */
export class Dimension {
  constructor(id = 'minecraft:overworld') { this.id = id; this.blocks = new Map(); this.heightRange = { min: -64, max: 320 }; }
  setBlock(x, y, z, typeId) { this.blocks.set(`${x},${y},${z}`, typeId); }
  getBlock(l) { const x = Math.floor(l.x); const y = Math.floor(l.y); const z = Math.floor(l.z); return { typeId: this.blocks.get(`${x},${y},${z}`) ?? 'minecraft:stone', location: { x, y, z }, dimension: this, isValid: true }; }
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
    this.onScreenDisplay = { setActionBar: (t) => this.bar.push(String(t)) };
    this.locatorBar = { addWaypoint: (w) => this.waypoints.push(w) };
    world.players.push(this);
  }
  getComponent(name) {
    if (name === 'minecraft:equippable') return { getEquipment: () => this.hand, setEquipment: (_s, it) => { this.hand = it; } };
    if (name === 'minecraft:inventory') return { container: { addItem: (it) => this.bag.push(it) } };
    return undefined;
  }
  getGameMode() { return this.mode; }
  getHeadLocation() { return { x: this.location.x, y: this.location.y + 1.62, z: this.location.z }; }
  getViewDirection() { return this.view; }
  playSound(id) { this.sounds.push(id); }
}

// ---------- @minecraft/debug-utilities ----------
export const debugDrawer = { shapes: [], addShape(s) { this.shapes.push(s); }, removeShape(s) { s.remove(); }, removeAll() { this.shapes = []; } };
class DebugShape {
  constructor(loc) { this.location = { x: loc.x, y: loc.y, z: loc.z }; this.dimension = loc.dimension; this.visibleTo = []; this.removed = false; }
  remove() { this.removed = true; debugDrawer.shapes = debugDrawer.shapes.filter((s) => s !== this); }
}
export class DebugBox extends DebugShape {}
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
  show() { return Promise.resolve(this.answer == null ? { canceled: true } : { canceled: false, selection: this.answer }); }
}
