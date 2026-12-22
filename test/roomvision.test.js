import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseLength, formatLength, formatSize, scaleFrom, corners, overlap, clashes, snapAngle, snapTo, place, freeSpot, typeOf, CATALOG, floorUsed } from '../web/apps/roomvision/roomvision-core.js';
import { shapeSVG } from '../web/apps/roomvision/roomvision-draw.js';

test('lengths: feet and inches in all the usual ways, metres, a bare number in the plan\'s unit; written back', () => {
  for (const [t, v] of [["12' 6\"", 150], ["12'6", 150], ['12 ft 6 in', 150], ['150"', 150], ['150 in', 150], ["12'", 144], ['12', 144], ['3.5 m', 137.795], ['350 cm', 137.795], ['3500mm', 137.795], ['12,5', 150]]) {
    assert.ok(Math.abs(parseLength(t) - v) < 0.01, `${t} → ${parseLength(t)}`);
  }
  assert.ok(Math.abs(parseLength('3', 'm') - 118.11) < 0.01, 'bare metres');
  assert.equal(parseLength('wall'), null); assert.equal(parseLength(''), null);
  assert.equal(formatLength(150), '12\' 6"'); assert.equal(formatLength(144), '12\''); assert.equal(formatLength(8.25), '8.5"'); assert.equal(formatLength(150, 'm'), '3.81 m'); assert.equal(formatLength(30, 'm'), '76 cm');
  assert.equal(formatSize(60, 80), '5\' × 6\' 8"');
});

test('the scale from a line drawn along a known length; corners turned; overlaps (touching isn\'t one)', () => {
  assert.equal(scaleFrom({ x: 0, y: 0 }, { x: 600, y: 0 }, 360), 600 / 360);
  assert.equal(scaleFrom({ x: 0, y: 0 }, { x: 0, y: 0 }, 10), null);
  const a = { x: 100, y: 100, w: 40, d: 20, rot: 0 };
  assert.deepEqual(corners(a, 1).map((p) => [Math.round(p.x), Math.round(p.y)]), [[80, 90], [120, 90], [120, 110], [80, 110]]);
  assert.deepEqual(corners({ ...a, rot: 90 }, 1).map((p) => [Math.round(p.x), Math.round(p.y)]), [[110, 80], [110, 120], [90, 120], [90, 80]]);
  assert.equal(overlap(corners(a, 1), corners({ ...a, x: 140 }, 1)), false, 'side by side, touching');
  assert.equal(overlap(corners(a, 1), corners({ ...a, x: 130 }, 1)), true);
  assert.equal(overlap(corners(a, 1), corners({ ...a, x: 135, y: 125, rot: 45 }, 1)), false, 'a turned piece clear of the corner');
});

test('pieces in each other\'s way found (rugs and doors don\'t count); angles snapped; edges lined up; a free spot for a new piece', () => {
  const items = [{ id: 'a', type: 'sofa', x: 100, y: 100, w: 84, d: 38, rot: 0 }, { id: 'b', type: 'coffee', x: 110, y: 110, w: 48, d: 24, rot: 0 }, { id: 'c', type: 'rug58', x: 100, y: 100, w: 60, d: 96, rot: 0 }, { id: 'd', type: 'bed-queen', x: 400, y: 400, w: 60, d: 80, rot: 0 }];
  assert.deepEqual([...clashes(items, 1)].sort(), ['a', 'b']);
  assert.equal(snapAngle(88), 90); assert.equal(snapAngle(82), 82, 'not near a 15° step: left'); assert.equal(snapAngle(-3), 0); assert.equal(snapAngle(359), 0);
  const moved = snapTo({ id: 'x', x: 400 + 30 + 20 + 3, y: 300, w: 40, d: 20, rot: 0 }, items, 1, 8);
  assert.equal(moved.x, 450, 'its left edge on the bed\'s right edge'); assert.deepEqual(moved.guides, [{ x: 430 }], 'a guide where they meet');
  const fresh = { ...place('dresser', 110, 110, items), x: 110, y: 110 };
  const spot = freeSpot(fresh, items, 1, 1000, 1000);
  assert.ok(![...clashes([...items, { ...fresh, ...spot }], 1)].includes(fresh.id), 'clear of the others');
  assert.ok(Math.hypot(spot.x - 110, spot.y - 110) < 150, 'near where it was asked for');
  assert.ok(Math.abs(floorUsed(items) - (84 * 38 + 48 * 24 + 60 * 80) / 144) < 1e-9, 'rugs aside');
});

test('the catalog: standard sizes, every piece drawn', () => {
  assert.deepEqual([typeOf('bed-queen').w, typeOf('bed-queen').d], [60, 80]);
  assert.deepEqual([typeOf('bed-king').w, typeOf('bed-king').d], [76, 80]);
  assert.equal(typeOf('counter').d, 25);
  for (const [, , , items] of CATALOG) for (const [type, , w, d, shape] of items) {
    const svg = shapeSVG(shape, w, d, 1);
    assert.ok(svg.length > 20 && !/NaN|undefined/.test(svg), `${type} drawn`);
  }
  assert.match(shapeSVG('dining', 72, 36, 1), /rv-ghost/, 'a dining table shows its chairs');
});
