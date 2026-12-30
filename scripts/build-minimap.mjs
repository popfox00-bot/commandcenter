// Build the Minimap add-on (web/apps/minecraft/addons/minimap): its font page of map glyphs (font/glyph_E1.png),
// the HUD panel that shows the map in the upper left (ui/hud_screen.json: the subtitle line, when it carries the map's
// marker, drawn as the map instead), manifests and files.json. Run: node scripts/build-minimap.mjs
import { writeFormUI } from './cc-form-ui.mjs';
import { writeFileSync, mkdirSync, readdirSync, statSync, rmSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';
import { deflateSync, crc32 } from 'node:zlib';
import * as ART from './enderite-art.mjs';

const ROOT = new URL('../web/apps/minecraft/addons/minimap/', import.meta.url).pathname;
const BP = join(ROOT, 'BP'); const RP = join(ROOT, 'RP');
for (const d of ['font', 'ui', 'texts', 'textures']) rmSync(join(RP, d), { recursive: true, force: true });
const VERSION = [1, 1, 5]; const MIN_ENGINE = [1, 26, 50];
const HISTORY = [['1.1.5', "a pack can give its own guide book (the shared guide runtime)"], ['1.1.4', "guide books past 50 pages come as volumes"], ['1.1.3', "guide books can carry comparison tables (the shared guide runtime)"], ['1.1.2', "/instructions MiningPlus (the Ore Finder pack is Mining Plus now)"], ['1.1.1', '/minimap now really registers (cc:minimap)'], ['1.1.0', 'menus redesigned in the shared Command Center style: tiles (four across, an icon over a name) or cards (two across, an icon beside two lines) on rounded dark panels, instead of the plain list'], ['1.0.1', '/instructions (and /tycoon, /minimap) work in worlds without cheats'], ['1.0.0', 'first release: a minimap in the upper left, the full map, places (an atlas), navigation, and the other packs\' places']];
const V = `v${VERSION.join('.')}`; const historyText = `${V} (Command Center). Changes: ${HISTORY.map(([v, w]) => `${v}: ${w}`).join('; ')}.`;
const UUID = { bp: '1b7e4d2a-9c3f-4e58-a6d1-8f2b5c7e3a91', bpData: '5d3a8f1c-2e7b-4c96-b4a8-3f6d9e1b7c52', bpScript: 'c8f2a6d4-7b1e-4a3c-9e5f-1d4b8a2c6e73', rp: '9a4c1e7f-3d8b-4f26-a5c9-6e2b4d8f1a34', rpRes: 'e3b7d5a9-1f4c-4e82-b6d3-9a5c2f7e4b15' };
const json = (p, o) => { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, `${JSON.stringify(o, null, 2)}\n`); };
json(join(BP, 'manifest.json'), { format_version: 2,
  header: { name: `Minimap ${V}`, description: `A minimap in the upper left, the full map, places and navigation; shows the other Command Center packs' places. ${historyText}`, uuid: UUID.bp, version: VERSION, min_engine_version: MIN_ENGINE },
  modules: [{ type: 'data', uuid: UUID.bpData, version: VERSION }, { type: 'script', language: 'javascript', uuid: UUID.bpScript, entry: 'scripts/main.js', version: VERSION }],
  dependencies: [{ uuid: UUID.rp, version: VERSION }, { module_name: '@minecraft/server', version: '2.10.0' }, { module_name: '@minecraft/server-ui', version: '2.0.0' }], metadata: { authors: ['Command Center'] } });
json(join(RP, 'manifest.json'), { format_version: 2, header: { name: `Minimap ${V}`, description: `The Minimap's font and HUD. ${historyText}`, uuid: UUID.rp, version: VERSION, min_engine_version: MIN_ENGINE }, modules: [{ type: 'resources', uuid: UUID.rpRes, version: VERSION }], dependencies: [{ uuid: UUID.bp, version: VERSION }] });
function png(c) {
  const { w, h, px } = c; const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) Buffer.from(px.buffer, px.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const k = Buffer.alloc(4); k.writeUInt32BE(crc32(td) >>> 0); return Buffer.concat([l, td, k]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const write = (rel, c) => { const p = join(RP, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, png(c)); };
export { mapGlyphs };
/**
 * The map's glyphs (white, tinted by colour codes), each 16 × 16 at its code point's cell; every one reaches both side
 * edges (a near-clear pixel if need be) so the game gives them all one width and the map's columns line up.
 */
function mapGlyphs() {
  const page = ART.canvas(256, 256); const W = [255, 255, 255, 255];
  const glyph = (i, rows) => { const ox = (i % 16) * 16; const oy = Math.floor(i / 16) * 16; rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch === '#') page.set(ox + x, oy + y, W); })); if (!rows.some((r) => r[0] === '#')) page.set(ox, oy + 15, [255, 255, 255, 6]); if (!rows.some((r) => r[15] === '#')) page.set(ox + 15, oy + 15, [255, 255, 255, 6]); };
  const full = Array.from({ length: 16 }, (_, y) => (y < 15 ? '#'.repeat(15) + '.' : '.'.repeat(16)));
  glyph(0x00, full);
  // Arrows: up, then clockwise (up-right, right, down-right, down, down-left, left, up-left).
  const draw = (fn) => Array.from({ length: 16 }, (_, y) => Array.from({ length: 16 }, (_, x) => (fn(x - 7.5, y - 7.5) ? '#' : '.')).join(''));
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4; const c = Math.cos(a); const s = Math.sin(a);
    // (In the arrow's own frame v runs tip to tail: a head over v −7…−1, a shaft to v 6.)
    glyph(0x01 + k, draw((x, y) => { const u = x * c + y * s; const v = -x * s + y * c; return (v >= -7 && v <= -1 && Math.abs(u) <= (v + 7) * 0.9) || (v > -1 && v <= 6 && Math.abs(u) <= 1.6); }));
  }
  glyph(0x09, draw((x, y) => Math.abs(x) < 2.5 && Math.abs(y) < 2.5));
  glyph(0x10, draw((x, y) => { const r = Math.hypot(x, y); const t = Math.atan2(y, x); return r < 3.5 + 3.5 * Math.abs(Math.cos(2.5 * t)); })); // star
  glyph(0x11, draw((x, y) => (Math.hypot(x, y + 1) < 6 && !(Math.hypot(x - 2.5, y) < 1.6 || Math.hypot(x + 2.5, y) < 1.6)) || (y > 4 && y < 7 && Math.abs(x) < 4 && Math.round(x) % 2 === 0))); // skull
  glyph(0x12, draw((x, y) => (Math.abs(x) < 4.5 && y > -4 && y < 7 && !(Math.abs(x) < 3 && y > -2 && y < 5 && !(Math.abs(x) < 1 || Math.abs(y - 0.5) < 1))) || (Math.hypot(x, y + 4) < 4.5 && y < -4))); // grave
  glyph(0x13, draw((x, y) => (y > -1 && y < 7 && Math.abs(x) < 6) || (y <= -1 && y > -8 && Math.abs(x) < 7 + y))); // house
  glyph(0x14, draw((x, y) => { const r = Math.hypot(x * 0.8, y); return r < 7 && r > 3.5; })); // portal
  glyph(0x15, draw((x, y) => (x > -6 && x < -4 && y > -7 && y < 7) || (x >= -4 && x < 6 && y > -7 && y < 0 && x < 6 - (y + 7) * 0.2))); // flag
  glyph(0x16, draw((x, y) => Math.abs(x) + Math.abs(y * 0.8) < 6.5)); // gem
  glyph(0x17, draw((x, y) => (Math.abs(x) < 7 && y > -4 && y < 6 && !(Math.hypot(x, y - 1) < 3 && Math.hypot(x, y - 1) > 1.5)) || (Math.abs(x + 2) < 2 && y > -6 && y <= -4))); // camera
  glyph(0x18, draw((x, y) => Math.abs(Math.abs(x) - Math.abs(y)) < 1.6 && Math.abs(x) < 6.5)); // cross
  glyph(0x19, draw((x, y) => Math.hypot(x, y) < 6.5 && !(Math.hypot(x, y) < 4.5 && Math.hypot(x, y) > 3))); // coin
  glyph(0x1a, draw((x, y) => (Math.abs(x) < 4 && y > -4 && y < 8) || (y <= -4 && y > -7 && Math.abs(x) < 5.5 && Math.round(x + 5) % 3 !== 1))); // tower
  return page;
}
write('font/glyph_E1.png', mapGlyphs());
// The HUD: the subtitle line, when it starts with the map's marker, shown as the map (small or large) in the upper
// left instead of as a subtitle.
const MARK = '§m§a§p§r';
const label = (flag, scale) => ({ type: 'label', anchor_from: 'top_left', anchor_to: 'top_left', size: ['default', 'default'], offset: [3, 3], color: [1, 1, 1], shadow: false, font_scale_factor: scale, localize: false, layer: 32, text: '#map_text_shown',
  bindings: [{ binding_type: 'view', source_control_name: 'cc_minimap', source_property_name: `(#map_text - '${MARK}${flag}')`, target_property_name: '#map_text_shown' }, { binding_type: 'view', source_control_name: 'cc_minimap', source_property_name: `(('%.9s' * #map_text) = '${MARK}${flag}')`, target_property_name: '#visible' }] });
json(join(RP, 'ui', 'hud_screen.json'), {
  namespace: 'hud',
  cc_minimap: { type: 'panel', size: ['100%c + 6px', '100%c + 6px'], anchor_from: 'top_left', anchor_to: 'top_left', offset: [2, 14], layer: 30,
    bindings: [{ binding_name: '#hud_subtitle_text_string', binding_name_override: '#map_text', binding_type: 'global' }, { binding_type: 'view', source_property_name: `(('%.8s' * #map_text) = '${MARK}')`, target_property_name: '#visible' }],
    controls: [{ bg: { type: 'image', texture: 'textures/ui/hud_tip_text_background', size: ['100%', '100%'], alpha: 0.75, layer: 31 } }, { small: label('S', 0.5) }, { large: label('L', 0.75) }] },
  root_panel: { modifications: [{ array_name: 'controls', operation: 'insert_back', value: [{ 'cc_minimap@hud.cc_minimap': {} }] }] },
  // (The game's own subtitle, hidden while it carries the map.)
  hud_title_text: { modifications: [{ array_name: 'controls', operation: 'replace', control_name: 'subtitle_frame', value: { subtitle_frame: {
    type: 'panel', size: ['100%', '100%cm'],
    bindings: [{ binding_name: '#hud_subtitle_text_string', binding_type: 'global' }, { binding_type: 'view', source_property_name: `(not (('%.8s' * #hud_subtitle_text_string) = '${MARK}'))`, target_property_name: '#visible' }],
    controls: [
      { subtitle_background: { type: 'image', size: ['100%sm + 20px', '100%sm + 5px'], offset: [0, 16], texture: 'textures/ui/hud_tip_text_background', variables: [{ requires: '$subtitle_initially_visible', $subtitle_bg: '@hud.anim_title_background_alpha_in' }, { requires: '(not $subtitle_initially_visible)', $subtitle_bg: '@hud.anim_subtitle_background_alpha_in' }], alpha: '$subtitle_bg' } },
      { subtitle: { type: 'label', anchor_from: 'top_middle', anchor_to: 'top_middle', color: '$title_command_text_color', enable_profanity_filter: true, text: '#text', layer: 31, localize: false, font_size: 'large',
        variables: [{ requires: '$subtitle_initially_visible', $anim_type: 1.0 }, { requires: '(not $subtitle_initially_visible)', $anim_type: '@hud.anim_subtitle_text_alpha_in' }, { requires: '(not $title_shadow)', $show_shadow: false }, { requires: '$title_shadow', $show_shadow: true }],
        shadow: '$show_shadow', alpha: '$anim_type', text_alignment: 'center', offset: [1, 19], bindings: [{ binding_name: '#hud_subtitle_text_string', binding_name_override: '#text', binding_type: 'global' }] } },
    ],
  } } }] },
});
mkdirSync(join(RP, 'texts'), { recursive: true }); writeFileSync(join(RP, 'texts', 'languages.json'), '["en_US"]\n'); writeFileSync(join(RP, 'texts', 'en_US.lang'), 'pack.name=Minimap\n');
// The pack icon: a little map of land and sea with a red arrow.
for (const dir of [BP, RP]) { const icon = ART.canvas(64); for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const land = Math.sin(x / 9) + Math.cos(y / 7) + Math.sin((x + y) / 13) > 0.2; icon.set(x, y, Math.abs(x - 32) + Math.abs(y - 30) < 6 && y < 36 ? [230, 50, 50, 255] : land ? [96, 168, 72, 255] : [64, 110, 200, 255]); } writeFileSync(join(dir, 'pack_icon.png'), png(icon)); }
// The menus: the shared Command Center style (tiles and cards; scripts/cc-form-ui.mjs), the same in every pack.
writeFormUI(RP);
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const files = [...walk(BP), ...walk(RP)].map((p) => relative(ROOT, p)).sort();
json(join(ROOT, 'files.json'), { name: 'Minimap', file: 'Minimap.mcaddon', version: VERSION.join('.'), minGame: MIN_ENGINE.join('.'), items: [], names: {}, blocks: [], recipes: [], files });
console.log(`minimap: ${files.length} files`);
