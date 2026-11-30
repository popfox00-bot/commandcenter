// Minecraft → Map Art Builder (mapart-core.js): Design's 3D model and block maps made into a Bedrock add-on.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseInput, buildAddon, planSize } from '../web/apps/minecraft/mapart-core.js';
import { readZip } from '../web/lib/zip.js';
import { modelFrom, modelJSON } from '../web/apps/minecraft/design-3d.js';

const files = async (zip) => Object.fromEntries((await readZip(new Blob([zip]))).map((f) => [f.name, f.bytes]));
const text = (b) => new TextDecoder().decode(b);

test('Design\'s .mapart3d.json is read as a 3D model and made into an add-on: manifest, a structure, the build and done functions', async () => {
  const vox = []; for (let x = 0; x < 2; x++) for (let y = 0; y < 2; y++) for (let z = 0; z < 2; z++) vox.push([x, y, z, y ? 'minecraft:white_concrete' : 'minecraft:hardened_clay']);
  const src = parseInput(modelJSON(modelFrom(vox)));
  assert.equal(src.kind, '3d'); assert.deepEqual([src.model.w, src.model.hgt, src.model.d, src.model.count], [2, 2, 2, 8]);
  const r = buildAddon(src, { name: 'Tiny Cube', scale: 1, anchor: { x: 10, y: 64, z: -5 } });
  assert.equal(r.name, 'tiny_cube'); assert.equal(r.parts, 1); assert.equal(r.tiles, 1); assert.deepEqual(r.cmds, ['/function mapart/tiny_cube', '/function mapart/tiny_cube/done']);
  const f = await files(r.zip);
  assert.deepEqual(Object.keys(f).sort(), ['MapArt_tiny_cube/functions/mapart/tiny_cube.mcfunction', 'MapArt_tiny_cube/functions/mapart/tiny_cube/done.mcfunction', 'MapArt_tiny_cube/manifest.json', 'MapArt_tiny_cube/structures/mapart_tiny_cube_0_0.mcstructure']);
  const man = JSON.parse(text(f['MapArt_tiny_cube/manifest.json'])); assert.equal(man.format_version, 2); assert.equal(man.modules[0].type, 'data'); assert.match(man.header.description, /3D build 2×2×2/);
  assert.match(text(f['MapArt_tiny_cube/functions/mapart/tiny_cube.mcfunction']), /structure load mystructure:mapart_tiny_cube_0_0 10 64 -5/);
  // (The structure: little-endian NBT, a compound with size 2 × 2 × 2 and both blocks in its palette.)
  const nbt = f['MapArt_tiny_cube/structures/mapart_tiny_cube_0_0.mcstructure']; const s = text(nbt);
  assert.equal(nbt[0], 10); assert.ok(s.includes('minecraft:hardened_clay') && s.includes('minecraft:white_concrete') && s.includes('block_indices'));
  const dv = new DataView(nbt.buffer, nbt.byteOffset); const at = s.indexOf('size') + 4; assert.deepEqual([nbt[at], dv.getInt32(at + 1, true), dv.getInt32(at + 5, true), dv.getInt32(at + 9, true), dv.getInt32(at + 13, true)], [3, 3, 2, 2, 2]);
});

test('a block map: flat with a stone layer, or a wall; big art in parts of 4 sections; the limits', () => {
  const grid = JSON.stringify(Array.from({ length: 300 }, () => Array.from({ length: 300 }, () => 'white_concrete')));
  const src = parseInput(grid); assert.equal(src.kind, '2d');
  const flat = planSize(src, 1, 'flat', true); assert.deepEqual([flat.w, flat.d, flat.hgt, flat.blocks, flat.parts], [300, 300, 2, 180000, 3]);
  const wall = planSize(src, 2, 'wall', false); assert.deepEqual([wall.w, wall.hgt], [600, 600]); assert.match(wall.errs[0], /384 tall/);
  const r = buildAddon(src, { name: 'big', scale: 1, orient: 'flat', support: true, anchor: { x: 0, y: 70, z: 0 } });
  assert.equal(r.parts, 3); assert.equal(r.tiles, 25); assert.deepEqual(r.cmds.slice(-2), ['/function mapart/big/part3', '/function mapart/big/done']);
});
