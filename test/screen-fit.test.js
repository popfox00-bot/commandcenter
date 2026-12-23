// lib/screen-fit.js: which screen it is, and how much a big one is scaled up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { zoomFor, deviceOf } from '../web/lib/screen-fit.js';

test('zoom: none on phones, tablets and ordinary computers; quarter steps on big screens; a TV a step more', () => {
  assert.equal(zoomFor(1440, 900), 1);
  assert.equal(zoomFor(1920, 1080), 1);
  assert.equal(zoomFor(2560, 1440), 1.25);
  assert.equal(zoomFor(3840, 2160), 2);
  assert.equal(zoomFor(5120, 2880), 2.5, 'at most 2.5');
  assert.equal(zoomFor(3440, 1440), 1.25, 'an ultrawide: by its height');
  assert.equal(zoomFor(1920, 1080, { tv: true }), 1.25, 'a 1080p TV, seen from the couch');
  assert.equal(zoomFor(3840, 2160, { tv: true }), 2.5);
});

test('device: phone or tablet by touch and size, a TV by its remote, else a computer', () => {
  assert.equal(deviceOf(390, 844, { touch: true, coarse: true }), 'phone');
  assert.equal(deviceOf(844, 390, { touch: true, coarse: true }), 'phone', 'sideways too');
  assert.equal(deviceOf(820, 1180, { touch: true, coarse: true }), 'tablet');
  assert.equal(deviceOf(1366, 1024, { touch: true, coarse: true }), 'tablet');
  assert.equal(deviceOf(1920, 1080, { fine: false, hover: false, touch: false }), 'tv');
  assert.equal(deviceOf(1440, 900, { fine: true, hover: true }), 'desktop');
});
