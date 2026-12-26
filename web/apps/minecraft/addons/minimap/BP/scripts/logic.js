// Minimap's reckoning: plain values in and out, so it's tested in Node.
import { G, SIZE, REGION, kindOf } from './data.js';

/** Which of the eight arrows points a way, given a yaw (degrees, Minecraft's: 0 south, 90 west, 180 north, 270 east). */
export function arrowFor(yaw) { const a = ((((yaw + 180) % 360) + 360) % 360); return G.arrows[Math.round(a / 45) % 8]; } // (0 = north, then clockwise)
/** The yaw a direction vector faces. */
export const yawOf = (v) => (Math.atan2(-v.x, v.z) * 180) / Math.PI;
/** The bearing from one spot to another, as a yaw. */
export const yawTo = (from, to) => (Math.atan2(-(to.x - from.x), to.z - from.z) * 180) / Math.PI;
/** The arrow toward a destination, relative to where you face (up = straight ahead). */
export function guideArrow(facingYaw, from, to) { const rel = yawTo(from, to) - facingYaw; return G.arrows[((Math.round((((rel % 360) + 360) % 360) / 45) % 8) + 8) % 8]; }
export const distance = (a, b) => Math.round(Math.hypot(a.x - b.x, a.z - b.z));
/** Compass way from one spot to another (−z north). */
export function compass(from, to) { const deg = (Math.atan2(to.x - from.x, -(to.z - from.z)) * 180) / Math.PI; return ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][((Math.round(deg / 45) % 8) + 8) % 8]; }
/** Overworld ↔ Nether spot (8 to 1). */
export const otherSide = (at, toNether) => ({ x: Math.floor(toNether ? at.x / 8 : at.x * 8), y: at.y, z: Math.floor(toNether ? at.z / 8 : at.z * 8) });
/**
 * The map's rows: `colourAt(dx, dz)` gives each cell's colour code (or '.' unknown), marks are drawn over cells
 * ({ dx, dz, glyph, colour }), the centre is `centre` ({ glyph, colour }). Colour codes only when they change. → string[]
 */
export function drawRows(colourAt, marks = [], centre = null, size = SIZE) {
  const half = Math.floor(size / 2); const over = new Map(marks.map((m) => [`${m.dx},${m.dz}`, m]));
  const rows = [];
  for (let dz = -half; dz <= half; dz++) {
    let row = ''; let last = '';
    for (let dx = -half; dx <= half; dx++) {
      let glyph = G.cell; let c = colourAt(dx, dz);
      const m = dx === 0 && dz === 0 && centre ? centre : over.get(`${dx},${dz}`);
      if (m) { glyph = m.glyph; c = m.colour; } else if (c === '.') { c = '0'; glyph = G.dot; }
      if (c !== last) { row += `§${c}`; last = c; }
      row += glyph;
    }
    rows.push(row);
  }
  return rows;
}
/** Where a chunk's character sits in its region's string. */
export function regionOf(cx, cz) { const rx = Math.floor(cx / REGION); const rz = Math.floor(cz / REGION); return { key: `${rx},${rz}`, i: (cz - rz * REGION) * REGION + (cx - rx * REGION) }; }
export const blankRegion = () => '.'.repeat(REGION * REGION);
export const setChar = (str, i, c) => str.slice(0, i) + c + str.slice(i + 1);
/** Places as marks on a map centred at `at`, each cell `scale` blocks. */
export function marksFor(places, at, scale, size = SIZE) {
  const half = Math.floor(size / 2); const out = [];
  for (const p of places) {
    const dx = Math.round((p.x - at.x) / scale); const dz = Math.round((p.z - at.z) / scale);
    if (Math.abs(dx) > half || Math.abs(dz) > half) continue;
    const [, , glyph, colour] = kindOf(p.type); out.push({ dx, dz, glyph, colour, name: p.name });
  }
  return out;
}
