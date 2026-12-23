// lib/spatial-nav.js: which button an arrow key moves to.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextStop } from '../web/lib/spatial-nav.js';

const R = (left, top, w = 80, h = 80) => ({ rect: { left, top, right: left + w, bottom: top + h, width: w, height: h } });
// A 3 × 2 grid of tiles, 100 px apart.
const grid = [R(0, 0), R(100, 0), R(200, 0), R(0, 100), R(100, 100), R(200, 100)];
/** From tile i going dir among the other tiles (and `extra`): the index in `grid` (or grid.length + k for extra[k]), or -1. */
const go = (i, dir, extra = []) => {
  const list = [...grid, ...extra]; const rest = list.filter((_, k) => k !== i);
  const j = nextStop(grid[i].rect, dir, rest); return j < 0 ? -1 : list.indexOf(rest[j]);
};

test('arrows follow the grid: across a row, down a column; nothing past the edge', () => {
  assert.equal(go(0, [1, 0]), 1);
  assert.equal(go(1, [1, 0]), 2);
  assert.equal(go(2, [1, 0]), -1, 'nothing to the right of the last');
  assert.equal(go(1, [0, 1]), 4, 'straight down');
  assert.equal(go(4, [0, -1]), 1, 'straight up');
  assert.equal(go(3, [-1, 0]), -1);
});

test('a row is followed before a jump: right from a tile goes to the one beside it, not a nearer one a row down', () => {
  // (The second is in line; the third closer in a straight line but a row lower.)
  assert.equal(nextStop(R(0, 0).rect, [1, 0], [R(140, 0), R(90, 90)]), 0);
});

test('a wide bar below (the Dock) is reached from any tile above it', () => {
  const dock = R(0, 300, 300, 60);
  for (const i of [3, 4, 5]) assert.equal(go(i, [0, 1], [dock]), 6);
});
