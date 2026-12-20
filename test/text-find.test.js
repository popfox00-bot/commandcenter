import { test } from 'node:test';
import assert from 'node:assert/strict';
import { glyphs, groupLines, lineFromWords, lineMask, textUnder } from '../web/tools/editor/text-find.js';
import { goodWord } from '../web/tools/editor/text-ocr.js';

// A light, grainy surface with a word in dark letters on it: each letter an outline shape (a box with a hole, an
// L, an I), x 40–160, y 50–74, the gaps between them the surface.
const W = 200; const H = 120;
function photo() {
  let s = 3; const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  const px = new Uint8ClampedArray(W * H * 4);
  for (let i = 0; i < W * H; i++) { const g = (rnd() - 0.5) * 10; px[i * 4] = 200 + g; px[i * 4 + 1] = 190 + g; px[i * 4 + 2] = 170 + g; px[i * 4 + 3] = 255; }
  const ink = (x0, y0, x1, y1) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * W + x) * 4; px[i] = 30; px[i + 1] = 28; px[i + 2] = 35; } };
  const O = (x) => { ink(x, 50, x + 16, 54); ink(x, 70, x + 16, 74); ink(x, 50, x + 4, 74); ink(x + 12, 50, x + 16, 74); };
  const L = (x) => { ink(x, 50, x + 4, 74); ink(x, 70, x + 14, 74); };
  const I = (x) => { ink(x, 50, x + 4, 74); };
  O(40); L(66); I(88); O(100); L(124); O(144);
  return px;
}
const isInk = (px, x, y) => px[(y * W + x) * 4] < 60;

test('letters: the shapes of the word found (and not the grain of the surface), one line', () => {
  const px = photo(); const L = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) L[i] = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2];
  const g = glyphs(L, W, H, { win: 31, minH: 5 });
  const word = g.filter((q) => q.y0 >= 48 && q.y1 <= 76);
  assert.ok(word.length >= 5, `the letters (${word.length})`);
  assert.equal(g.filter((q) => q.y1 < 48 || q.y0 > 76).length, 0, 'nothing off the word (the grain isn\'t letters)');
  const lines = groupLines(g);
  assert.equal(lines.filter((l) => l.length >= 3).length, 1, 'one line');
});

test('a word read: just its letters\' pixels are the mask, not its box (the gaps and the holes in the letters stay)', () => {
  const px = photo();
  const ln = lineFromWords(px, W, H, [{ text: 'OLIOLO', conf: 95, box: { x0: 39, y0: 49, x1: 161, y1: 75 } }], { text: 'OLIOLO' });
  assert.ok(ln.seed, 'letters found');
  const m = lineMask(px, W, H, ln);
  let inkIn = 0; let inkAll = 0;
  for (let y = 45; y < 80; y++) for (let x = 35; x < 165; x++) if (isInk(px, x, y)) { inkAll++; if (m.mask[y * W + x]) inkIn++; }
  assert.equal(inkIn, inkAll, 'every pixel of the letters');
  // The hole of the first O (x 44–52, y 54–70) and the gap between O and L (x 56–66) stay, away from the rim.
  assert.equal(m.mask[62 * W + 48], 0, 'the hole in the O');
  assert.equal(m.mask[60 * W + 61], 0, 'between two letters');
  assert.equal(m.mask[62 * W + 96], 0, 'between the I and the O');
});

test('drawn by hand: the letters a line touches are found whole (past the line), not the area drawn over', () => {
  const px = photo();
  // A thin line across the middle of the word (y 61–63), x 42–150.
  const stroke = new Uint8Array(W * H); for (let y = 61; y < 64; y++) for (let x = 42; x < 150; x++) stroke[y * W + x] = 1;
  const ln = textUnder(px, W, H, stroke, { x0: 42, y0: 61, x1: 150, y1: 64 }, 2);
  assert.ok(ln, 'letters found');
  const m = lineMask(px, W, H, ln);
  for (const [x, y] of [[41, 51], [74, 72], [89, 52], [104, 72]]) assert.equal(m.mask[y * W + x], 1, `the letter at ${x},${y} (off the line)`);
  // On the line but between letters, and off the word: kept.
  assert.equal(m.mask[62 * W + 61], 0, 'between letters, on the line');
  assert.equal(m.mask[30 * W + 90], 0, 'off the word');
  // Over plain surface: no letters.
  const plain = new Uint8Array(W * H); for (let y = 100; y < 103; y++) for (let x = 20; x < 120; x++) plain[y * W + x] = 1;
  assert.equal(textUnder(px, W, H, plain, { x0: 20, y0: 100, x1: 120, y1: 103 }, 2), null);
});

test('words read: words, not noise read off a texture', () => {
  assert.equal(goodWord('SALE', 96), true);
  assert.equal(goodWord('12', 94), true);
  assert.equal(goodWord('12', 60), false);
  assert.equal(goodWord('|:;', 90), false);
  assert.equal(goodWord('x', 70), false);
  assert.equal(goodWord('A', 95), true);
  assert.equal(goodWord('a~!', 90), false);
});
