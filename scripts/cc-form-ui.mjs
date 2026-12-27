// The Command Center packs' menu style, the same file in every pack (so any number of them together still draw one):
// a menu whose title starts with a marker is drawn as tiles (four across: an icon over a short name) or cards (two
// across: an icon beside two lines), on rounded dark-glass panels that light up when pointed at. Every other menu is
// left as the game draws it. It replaces one panel of the game's menu (the buttons' wrapper) rather than adding to it,
// so a second pack doing the same changes nothing.
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { deflateSync, crc32 } from 'node:zlib';

export const TILES = '§g§r§g§r'; export const CARDS = '§c§d§c§d';
const has = (m) => `(not ((#title_text - '${m}') = #title_text))`;
const neither = `(((#title_text - '${TILES}') = #title_text) and ((#title_text - '${CARDS}') = #title_text))`;
const coll = (name, over) => ({ binding_name: name, ...(over ? { binding_name_override: over } : {}), binding_type: 'collection', binding_collection_name: 'form_buttons' });
const icon = (size, at) => ({ type: 'image', size: [size, size], ...at, layer: 3, bindings: [coll('#form_button_texture', '#texture'), coll('#form_button_texture_file_system', '#texture_file_system'), { binding_type: 'view', source_property_name: "(not ((#texture = '') or (#texture = 'loading')))", target_property_name: '#visible' }] });
const label = (at) => ({ type: 'label', layer: 3, color: [1, 1, 1], text: '#form_button_text', bindings: [coll('#form_button_text')], ...at });
const face = (tex, kind) => ({ type: 'panel', size: ['100%', '100%'], controls: [
  { bg: { type: 'image', texture: tex, nineslice_size: 4, size: ['100%', '100%'], layer: 1 } },
  ...(kind === 'tile'
    ? [{ icon: icon(24, { offset: [0, 6], anchor_from: 'top_middle', anchor_to: 'top_middle' }) }, { label: label({ size: ['100% - 4px', 'default'], anchor_from: 'bottom_middle', anchor_to: 'bottom_middle', offset: [0, -3], text_alignment: 'center', font_scale_factor: 0.72 }) }]
    : [{ icon: icon(24, { offset: [6, 0], anchor_from: 'left_middle', anchor_to: 'left_middle' }) }, { label: label({ size: ['100% - 40px', 'default'], anchor_from: 'left_middle', anchor_to: 'left_middle', offset: [34, 0], text_alignment: 'left', font_scale_factor: 0.8 }) }]),
] });
const button = (kind, w, h) => ({ type: 'panel', size: [w + 4, h + 4], controls: [{ 'tile@common.button': {
  size: [w, h], $pressed_button_name: 'button.form_button_click',
  bindings: [{ binding_type: 'collection_details', binding_collection_name: 'form_buttons' }, coll('#form_button_text'), { binding_type: 'view', source_property_name: "(not (#form_button_text = ''))", target_property_name: '#visible' }],
  controls: [{ default: face('textures/ui/cc_tile', kind) }, { hover: face('textures/ui/cc_tile_hover', kind) }, { pressed: face('textures/ui/cc_tile_pressed', kind) }],
} }] });
const grid = (template, marker) => ({ type: 'grid', size: ['100% - 4px', 'default'], offset: [2, 0], anchor_from: 'top_middle', anchor_to: 'top_middle', grid_rescaling_type: 'horizontal', grid_item_template: template, collection_name: 'form_buttons', maximum_grid_items: 96,
  bindings: [{ binding_name: '#form_button_length', binding_name_override: '#maximum_grid_items' }, { binding_name: '#title_text' }, { binding_type: 'view', source_property_name: has(marker), target_property_name: '#visible' }] });
/** The UI file (RP/ui/server_form.json). */
export const formUI = () => ({
  namespace: 'server_form',
  long_form_scrolling_content: { modifications: [{ array_name: 'controls', operation: 'replace', control_name: 'wrapping_panel', value: { wrapping_panel: { type: 'panel', size: ['100%', '100%c'], controls: [
    { cc_list: { type: 'panel', size: ['100%', '100%c'], bindings: [{ binding_name: '#title_text' }, { binding_type: 'view', source_property_name: neither, target_property_name: '#visible' }], controls: [{ 'long_form_dynamic_buttons_panel@server_form.long_form_dynamic_buttons_panel': {} }] } },
    { 'cc_tiles@server_form.cc_tiles': {} }, { 'cc_cards@server_form.cc_cards': {} },
  ] } } }] },
  cc_tiles: grid('server_form.cc_tile', TILES), cc_cards: grid('server_form.cc_card', CARDS),
  cc_tile: button('tile', 50, 56), cc_card: button('card', 104, 34),
});
function png({ w, h, px }) {
  const raw = Buffer.alloc((w * 4 + 1) * h); for (let y = 0; y < h; y++) Buffer.from(px.buffer, y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const k = Buffer.alloc(4); k.writeUInt32BE(crc32(td) >>> 0); return Buffer.concat([l, td, k]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
/** The panels: rounded squares (corners cut), dark glass with a lighter rim and a highlight along the top; brighter pointed at. */
function tile(fill, rim, shine) {
  const w = 16; const h = 16; const px = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const cx = Math.min(x, w - 1 - x); const cy = Math.min(y, h - 1 - y); if (cx + cy < 2) continue;
    const c = cx === 0 || cy === 0 || cx + cy === 2 ? rim : y === 1 ? shine : fill; px.set(c, (y * w + x) * 4);
  }
  return { w, h, px };
}
/** Writes the UI file and its panels into a pack's resource pack. */
export function writeFormUI(RP) {
  const put = (rel, buf) => { const p = join(RP, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, buf); };
  put('ui/server_form.json', `${JSON.stringify(formUI(), null, 2)}\n`);
  put('textures/ui/cc_tile.png', png(tile([34, 37, 44, 225], [96, 104, 120, 255], [58, 62, 72, 235])));
  put('textures/ui/cc_tile_hover.png', png(tile([58, 64, 78, 235], [170, 190, 230, 255], [90, 98, 118, 240])));
  put('textures/ui/cc_tile_pressed.png', png(tile([22, 24, 30, 240], [80, 86, 100, 255], [30, 33, 40, 240])));
}
