// Every add-on's item art, as vanilla's: 16 × 16, outlines a deep shade of the colour they outline (never pure
// black), lit from the top left. Reads the PNGs the builders write (filter 0 rows, as they write them).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { inflateSync } from 'node:zlib';

const A = resolve(import.meta.dirname, '../web/apps/minecraft/addons');
function readPng(path) {
  const b = readFileSync(path); let o = 8; const idat = []; let w = 0; let h = 0;
  while (o < b.length) { const n = b.readUInt32BE(o); const t = b.toString('ascii', o + 4, o + 8); const d = b.subarray(o + 8, o + 8 + n); if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); } if (t === 'IDAT') idat.push(d); o += 12 + n; }
  const raw = inflateSync(Buffer.concat(idat)); const px = (x, y) => { const i = y * (w * 4 + 1) + 1 + x * 4; return [raw[i], raw[i + 1], raw[i + 2], raw[i + 3]]; };
  for (let y = 0; y < h; y++) assert.equal(raw[y * (w * 4 + 1)], 0, `${path}: filter 0`);
  return { w, h, px };
}
const sat = ([r, g, b]) => (Math.max(r, g, b) - Math.min(r, g, b)) / 255;

test('every add-on item icon: 16 × 16, no pure black, outlines carrying their item\'s hue (vanilla\'s way)', () => {
  let n = 0; let tinted = 0; let edges = 0;
  for (const pack of ['ore-finder', 'enderite', 'vanilla-plus', 'structures', 'machines', 'tycoon']) {
    const dir = join(A, pack, 'RP/textures/items');
    for (const f of readdirSync(dir).filter((x) => x.endsWith('.png'))) {
      const { w, h, px } = readPng(join(dir, f)); assert.deepEqual([w, h], [16, 16], `${pack}/${f}`); n++;
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const p = px(x, y); if (!p[3]) continue;
        assert.ok(Math.max(p[0], p[1], p[2]) >= 10, `${pack}/${f} (${x}, ${y}) is pure black`);
        const open = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const X = x + dx; const Y = y + dy; return X < 0 || Y < 0 || X > 15 || Y > 15 || !px(X, Y)[3]; });
        if (open) { edges++; if (sat(p) > 0.02) tinted++; }
      }
    }
  }
  assert.ok(n >= 140, `${n} icons`); assert.ok(tinted / edges > 0.85, `outlines tinted: ${tinted}/${edges}`);
});
