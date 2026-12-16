// Each app's colours (web/lib/scenes.css, since 4.42): readable everywhere they're used. White text on the accent
// (buttons, the app's bar), the accent as text on a light card, its light shade as text on a dark card: 4.5:1 or better.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../web/lib/scenes.css', import.meta.url), 'utf8');
const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const lum = ([r, g, b]) => { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const ratio = (a, b) => { const [x, y] = [lum(hex(a)), lum(hex(b))].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const palettes = [...css.matchAll(/\[data-scene="([a-z0-9]+)"\] \{ --ac: (#[0-9a-f]{6}); --ac2: (#[0-9a-f]{6}); --ac-hi: (#[0-9a-f]{6});/g)].map((m) => ({ id: m[1], ac: m[2], ac2: m[3], hi: m[4] }));

test('every app with a scene has its own palette', async () => {
  globalThis.document ??= { head: { append() {} }, createElement: () => ({}) };
  const { SCENES } = await import('../web/lib/scenes.js');
  const have = new Set(palettes.map((p) => p.id));
  assert.deepEqual(Object.keys(SCENES).filter((k) => !have.has(k)), []);
});

test('readable: white on the accent, the accent on a white card, the light shade on a dark card (4.5:1)', () => {
  const bad = [];
  for (const p of palettes) {
    if (ratio('#ffffff', p.ac) < 4.5) bad.push(`${p.id}: white on ${p.ac} ${ratio('#ffffff', p.ac).toFixed(2)}`);
    if (ratio(p.hi, '#181b21') < 4.5) bad.push(`${p.id}: ${p.hi} on dark ${ratio(p.hi, '#181b21').toFixed(2)}`);
  }
  assert.deepEqual(bad, []);
});
