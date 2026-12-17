// Reverse Fill's clothing pieces (web/tools/editor/clothing.js): the pieces a drawn person wears found and told
// apart, brought to the photo's size a little wider, and a color picked on one kept to it, not to a wall of the
// same color beside them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { piecesOf, toPhoto, keepInside } from '../web/tools/editor/clothing.js';
import { bodyLayout } from '../web/tools/fashion/fashion-core.js';
import { autoTrace, sampleShade } from '../web/tools/editor/cleanup.js';

/** A person 200×360 (as fashion.test.js draws one): face, red shirt to y 200, blue pants to 330, shoes; a red wall to their right. */
function person({ wall = true } = {}) {
  const w = 200; const h = 360; const n = w * h;
  const p = { w, h, face: new Uint8Array(n), hair: new Uint8Array(n), body: new Uint8Array(n), clothes: new Uint8Array(n), others: new Uint8Array(n) };
  const rgba = new Uint8ClampedArray(n * 4).fill(235);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; let c = null;
    if (y >= 20 && y < 70 && Math.abs(x - 100) < 20) { p.face[i] = 255; c = [220, 180, 150]; }
    else if (y >= 10 && y < 20 && Math.abs(x - 100) < 22) { p.hair[i] = 255; c = [60, 40, 20]; }
    else if (y >= 70 && y < 200 && Math.abs(x - 100) < 35) { p.clothes[i] = 255; c = [200, 30, 30]; }
    else if (y >= 200 && y < 330 && Math.abs(x - 100) < 30 && Math.abs(x - 100) > 3) { p.clothes[i] = 255; c = [30, 40, 180]; }
    else if (y >= 330 && y < 345 && Math.abs(x - 100) < 32 && Math.abs(x - 100) > 3) { p.others[i] = 255; c = [20, 20, 20]; }
    else if (wall && x >= 135 && y >= 40 && y < 260) c = [205, 34, 32]; // (a red wall right beside the shirt)
    if (c) rgba.set([...c, 255], i * 4); else rgba[i * 4 + 3] = 255;
  }
  return { p, rgba, w, h };
}

test('the pieces worn: top, pants and shoes found apart (and All clothes), no hat on a bare head', () => {
  const { p, rgba, w, h } = person();
  const L = bodyLayout(p, rgba);
  const pieces = piecesOf(p, L, null, rgba, w, h);
  const ids = pieces.map((o) => o.id);
  assert.ok(ids.includes('top') && ids.includes('bottom') && ids.includes('shoes'), ids.join(','));
  assert.ok(!ids.includes('hat'), 'no hat'); assert.equal(ids.at(-1), 'all');
  const top = pieces.find((o) => o.id === 'top'); const bottom = pieces.find((o) => o.id === 'bottom');
  assert.ok(top.box.y1 <= 215 && bottom.box.y0 >= 190, `apart at the waist (${top.box.y1}, ${bottom.box.y0})`);
  assert.equal(top.mask[150 * w + 160], 0, 'the wall isn\'t the top');
  assert.equal(new Set(pieces.map((o) => o.id)).size, pieces.length, 'each once');
});

test('a piece brought to the photo\'s size: scaled, a few pixels wider all round', () => {
  const sw = 20; const sh = 10; const m = new Uint8Array(sw * sh); for (let y = 3; y < 7; y++) for (let x = 5; x < 15; x++) m[y * sw + x] = 1;
  const { mask, box } = toPhoto(m, sw, sh, 200, 100, 4);
  assert.deepEqual(box, { x0: 46, y0: 26, x1: 154, y1: 74 });
  assert.equal(mask[50 * 200 + 100], 1); assert.equal(mask[50 * 200 + 40], 0);
  assert.equal(toPhoto(new Uint8Array(sw * sh), sw, sh, 200, 100, 4).box, null);
});

test('a color picked on the shirt, the shirt picked first: only the shirt, not the red wall right beside it', () => {
  const { p, rgba, w, h } = person();
  const L = bodyLayout(p, rgba); const top = piecesOf(p, L, null, rgba, w, h).find((o) => o.id === 'top');
  const red = sampleShade(rgba, w, h, 100, 130);
  const free = autoTrace(rgba, w, h, [[100, 130]], [red], 18);
  assert.ok(free.mask[150 * w + 170], 'without a piece the similar wall is taken too (what happened before)');
  const kept = keepInside(free, top.mask, w);
  assert.equal(kept.mask[150 * w + 170], 0, 'with the top picked: the wall stays');
  assert.ok(kept.mask[130 * w + 100] && kept.mask[100 * w + 80], 'the shirt is in');
  assert.ok(kept.box.x1 <= 140, `kept to the shirt (to x ${kept.box.x1})`);
  assert.equal(keepInside({ mask: new Uint8Array(w * h), box: { x0: 0, y0: 0, x1: 10, y1: 10 } }, top.mask, w), null);
});
