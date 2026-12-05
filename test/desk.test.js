// The desk's window and alarm (desk-sky.js, desk.js): the sun's height for a time and place, the sky's colours by it,
// the weather words read, and when the alarm rings.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sunElevation, skyColors, weatherOf } from '../web/lib/desk-sky.js';

test('the sun: high at noon in June, below the horizon at midnight; the sky by its height', () => {
  const noon = sunElevation(new Date('2026-06-21T19:00:00Z'), 39.74, -105.06); // (1 pm in Denver, daylight time)
  assert.ok(noon > 70 && noon < 75, `${noon}`);
  assert.ok(sunElevation(new Date('2026-06-21T07:00:00Z'), 39.74, -105.06) < -20); // (1 am)
  assert.ok(Math.abs(sunElevation(new Date('2026-12-21T19:00:00Z'), 39.74, -105.06) - 26.8) < 1.5); // (winter's noon)
  const [dayTop] = skyColors(40); const [nightTop] = skyColors(-30); const [greyTop] = skyColors(40, 1);
  const lum = (c) => c.match(/\d+/g).map(Number).reduce((a, b) => a + b, 0);
  assert.ok(lum(dayTop) > lum(nightTop)); const [r, g, b] = greyTop.match(/\d+/g).map(Number); assert.ok(Math.abs(r - b) < Math.abs(Number(dayTop.match(/\d+/g)[0]) - Number(dayTop.match(/\d+/g)[2])), 'cloud greys it');
});

test('weather words read for the window', () => {
  assert.deepEqual(weatherOf('Sunny'), { cloud: 0, rain: false, snow: false, storm: false, fog: false });
  assert.equal(weatherOf('Partly Cloudy').cloud, 0.45); assert.equal(weatherOf('Mostly Cloudy').cloud, 0.7);
  assert.ok(weatherOf('Rain Showers Likely').rain); assert.ok(weatherOf('Light Snow').snow); assert.ok(weatherOf('Chance Thunderstorms').storm); assert.ok(weatherOf('Patchy Fog').fog);
});

test('the alarm rings at its minute once a day, or when a snooze is over', async () => {
  globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  const { alarmDue } = await import('../web/lib/desk.js');
  const at = new Date(2026, 11, 3, 7, 0, 20);
  assert.equal(alarmDue({ on: true, time: '07:00' }, at), true);
  assert.equal(alarmDue({ on: true, time: '07:00', rung: '2026-12-03' }, at), false, 'rung today already');
  assert.equal(alarmDue({ on: false, time: '07:00' }, at), false);
  assert.equal(alarmDue({ on: true, time: '07:01' }, at), false);
  assert.equal(alarmDue({ on: true, time: '07:00', rung: '2026-12-03', snooze: at.getTime() - 1 }, at), true, 'snooze over');
});

test('opening an app on the desk: the view that fits best (1, 2, 3 monitors or full screen), and which monitors join', async () => {
  const { fitFor, spanFor, NEED } = await import('../web/lib/desk.js');
  assert.equal(fitFor(360, 390), 1); assert.equal(fitFor(NEED.gta, 390), 2); assert.equal(fitFor(NEED.tradedesk, 390), 3); assert.equal(fitFor(2000, 390), 'full');
  assert.equal(spanFor(0, 1), null); assert.deepEqual(spanFor(0, 2), [0, 1]); assert.deepEqual(spanFor(2, 2), [1, 2]); assert.deepEqual(spanFor(1, 3), [0, 2]);
  // (The middle one joins the side that's free.)
  assert.deepEqual(spanFor(1, 2, (j) => j === 2), [1, 2]); assert.deepEqual(spanFor(1, 2, (j) => j === 0), [0, 1]);
});
