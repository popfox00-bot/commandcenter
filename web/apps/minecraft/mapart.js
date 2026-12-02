// Minecraft → Map Art Builder: a block map, a 3D model or a photo made into a Minecraft Bedrock add-on (.mcaddon).
// Install it once and one command (/function mapart/<name>) builds the art block by block in the world. The work is
// mapart-core.js (from the Bedrock Map Art Builder page); Design sends its designs and 3D models here (⛏️). All on
// this device, offline.
import { el, fill, store } from '../../lib/dom.js';
import { downloadBlob, shareFiles, canShareFiles } from '../../lib/files.js';
import { parseInput, buildAddon, planSize, gridFromPixels, PALETTE, COLOR_OF, baseName, slug } from './mapart-core.js';
import { GROUPS } from './design-core.js';
import { bedrockId } from './design-3d.js';
import { takeHandOff } from './mapart-handoff.js';

const KEY = 'cc.mapart.options';
const DEFAULTS = { name: 'sunset', orient: 'flat', scale: 1, support: true, ax: '', ay: '', az: '', width: 128, fam: 'concrete,wool,terracotta' };
// (Preview colours: the Builder's own, Design's blocks, a few more; anything else a colour from its name.)
const KNOWN = { 'minecraft:stone': [125, 125, 125], 'minecraft:glass': [200, 225, 230], 'minecraft:dirt': [134, 96, 67], 'minecraft:grass_block': [110, 150, 70], 'minecraft:oak_log': [110, 85, 50], 'minecraft:oak_planks': [162, 130, 78], 'minecraft:oak_leaves': [60, 110, 40], 'minecraft:gold_block': [246, 208, 61], 'minecraft:cobblestone': [120, 120, 120], 'minecraft:sand': [219, 207, 163], 'minecraft:snow': [240, 250, 250], 'minecraft:water': [50, 90, 200], 'minecraft:deepslate': [80, 80, 83] };
for (const g of GROUPS) for (const [id, , hex] of g.blocks) { const n = bedrockId(id); if (!COLOR_OF[n] && !KNOWN[n]) KNOWN[n] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)); }
const hashColor = (n) => { let h = 0; for (const c of n) h = (h * 31 + c.charCodeAt(0)) | 0; return [h & 255, (h >> 8) & 255, (h >> 16) & 255]; };
const colorOf = (key) => { const n = baseName(key); return COLOR_OF[n] || KNOWN[n] || hashColor(n); };
const known = (key) => { const n = baseName(key); return !!(COLOR_OF[n] || KNOWN[n]); };

/** The sample: a little sunset, 32 × 32 (the Builder's own). */
function sample2d() {
  const S = 32; const g = [];
  for (let y = 0; y < S; y++) {
    const r = [];
    for (let x = 0; x < S; x++) {
      let b; const dx = x - 16; const dy = y - 19; const sun = dx * dx + dy * dy < 49;
      if (y >= 22) { b = (x + y) % 5 === 0 && y < 26 ? 'light_blue_concrete' : (y < 27 ? 'cyan_concrete' : 'blue_concrete'); if (Math.abs(dx) < 6 - (y - 22) && y < 27 && (x % 2 === 0)) b = 'yellow_concrete'; } else if (sun) b = dy < -3 ? 'yellow_concrete' : 'orange_concrete';
      else b = y < 5 ? 'purple_concrete' : y < 10 ? 'magenta_wool' : y < 15 ? 'pink_concrete' : y < 19 ? 'orange_wool' : 'red_terracotta';
      if ((y === 6 && x > 3 && x < 11) || (y === 7 && x > 5 && x < 13) || (y === 11 && x > 19 && x < 29)) b = 'white_wool';
      r.push(b);
    }
    g.push(r);
  }
  return JSON.stringify(g);
}
/** The 3D sample: a small oak tree on a grass pad. */
function sample3d() {
  const pal = ['minecraft:grass_block', 'minecraft:oak_log', 'minecraft:oak_leaves', 'minecraft:dirt']; const blocks = [];
  for (let x = 0; x < 9; x++) for (let z = 0; z < 9; z++) { blocks.push([x, 0, z, 3]); blocks.push([x, 1, z, 0]); }
  for (let y = 2; y < 8; y++) blocks.push([4, y, 4, 1]);
  for (let x = 1; x < 8; x++) for (let y = 5; y < 11; y++) for (let z = 1; z < 8; z++) { const d = (x - 4) ** 2 + ((y - 8) * 1.3) ** 2 + (z - 4) ** 2; if (d < 10.5 && !(x === 4 && z === 4 && y < 8)) blocks.push([x, y, z, 2]); }
  return JSON.stringify({ format: 'mapart-3d', version: 1, size: [9, 11, 9], palette: pal, blocks });
}

export function mount(host) {
  const o = { ...DEFAULTS, ...store.json(KEY, {}) }; const save = () => store.set(KEY, JSON.stringify(o));
  let src = null; let label = 'Sample art'; let view = 'top'; let mode = 'map'; let lastImg = null; let counts = new Map();
  const cv = el('canvas', { class: 'mab-cv', width: 32, height: 32, 'aria-label': 'Block preview of the map art' }); const ctx = cv.getContext('2d');
  const msg = el('p', { class: 'small', role: 'status', id: 'mab-msg' });
  const setMsg = (t, kind = '') => { msg.textContent = t; msg.className = `small${kind === 'err' ? ' mab-err' : kind === 'ok' ? ' mab-ok' : ''}`; };
  const txt = el('textarea', { class: 'mab-txt', spellcheck: 'false', 'aria-label': 'Block map or 3D model', placeholder: '[["white_concrete","red_wool"], …] or a .mapart3d.json' });
  const fileMap = el('input', { type: 'file', accept: '.json,.csv,.tsv,.txt,application/json,text/*', class: 'visually-hidden', id: 'mab-file' });
  const fileImg = el('input', { type: 'file', accept: 'image/*', class: 'visually-hidden', id: 'mab-photo' });
  const side = el('div', { class: 'mab-side' }); const controls = el('div', { class: 'mab-controls' });
  host.append(el('div', { class: 'mab' }, side, controls, el('div', { class: 'mab-help' }), fileMap, fileImg));
  drawHelp();

  // ---- input ----
  function fromText(t, lbl) {
    try {
      src = parseInput(t); label = lbl || (src.kind === '3d' ? 'Your 3D model' : 'Your block map');
      setMsg(src.kind === '3d' ? `Loaded 3D model: ${src.model.w}×${src.model.hgt}×${src.model.d}, ${src.model.count.toLocaleString()} blocks.` : `Loaded ${src.grid[0].length}×${src.grid.length}.`, 'ok');
    } catch (e) { setMsg(e.message, 'err'); }
    render();
  }
  function fromImage() {
    if (!lastImg) return;
    const W = Math.max(8, Math.min(1024, Math.round(o.width) || 128)); const H = Math.max(1, Math.round((lastImg.height * W) / lastImg.width));
    if (H > 2048) { setMsg(`That photo would be ${H} blocks tall. Lower the width.`, 'err'); return; }
    const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(lastImg, 0, 0, W, H);
    const fams = o.fam.split(','); const pal = PALETTE.filter((p) => fams.includes(p.family));
    src = { kind: '2d', grid: gridFromPixels(x.getImageData(0, 0, W, H).data, W, H, pal) }; label = 'From your photo';
    setMsg(`Matched to ${pal.length} block colours at ${W}×${H}.`, 'ok'); render();
  }
  fileMap.addEventListener('change', () => { const f = fileMap.files[0]; fileMap.value = ''; if (!f) return; if (/^image\//.test(f.type)) { mode = 'img'; loadImg(f); return; } f.text().then((t) => { mode = 'map'; txt.value = t.length > 200000 ? '' : t; fromText(t, f.name); }); });
  fileImg.addEventListener('change', () => { const f = fileImg.files[0]; fileImg.value = ''; if (f) loadImg(f); });
  function loadImg(f) {
    createImageBitmap(f).then((bmp) => { lastImg = bmp; mode = 'img'; fromImage(); }).catch(() => setMsg('Could not read that image.', 'err'));
  }
  let tm; txt.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(() => fromText(txt.value), 350); });

  // ---- the preview: a block map as it is; a 3D model from the top, front (from the south) or side (from the east) ----
  function draw2d(g) {
    const h = g.length; const w = g[0].length; cv.width = w; cv.height = h; const im = ctx.createImageData(w, h); counts = new Map();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const b = g[y][x]; if (!b) continue; counts.set(b, (counts.get(b) || 0) + 1); const [r, gg, bl] = colorOf(b); const i = (y * w + x) * 4; im.data[i] = r; im.data[i + 1] = gg; im.data[i + 2] = bl; im.data[i + 3] = 255; }
    ctx.putImageData(im, 0, 0); return [w, h];
  }
  function draw3d(m) {
    let W; let H; let cell; let depth;
    if (view === 'top') { W = m.w; H = m.d; cell = (i) => m.zs[i] * W + m.xs[i]; depth = (i) => m.ys[i]; } else if (view === 'front') { W = m.w; H = m.hgt; cell = (i) => (H - 1 - m.ys[i]) * W + m.xs[i]; depth = (i) => m.zs[i]; } else { W = m.d; H = m.hgt; cell = (i) => (H - 1 - m.ys[i]) * W + (W - 1 - m.zs[i]); depth = (i) => m.xs[i]; }
    const zb = new Int32Array(W * H).fill(-1); const who = new Int32Array(W * H); const pc = new Map();
    for (let i = 0; i < m.count; i++) { const c = cell(i); const dp = depth(i); if (dp > zb[c]) { zb[c] = dp; who[c] = m.ps[i]; } const key = m.palette[m.ps[i]]; pc.set(key, (pc.get(key) || 0) + 1); }
    counts = pc; const range = view === 'top' ? m.hgt : view === 'front' ? m.d : m.w;
    cv.width = W; cv.height = H; const im = ctx.createImageData(W, H); const cols = m.palette.map(colorOf);
    for (let c = 0; c < W * H; c++) { if (zb[c] < 0) continue; const f = range > 1 ? 0.5 + (0.5 * zb[c]) / (range - 1) : 1; const [r, g, b] = cols[who[c]]; const i = c * 4; im.data[i] = r * f; im.data[i + 1] = g * f; im.data[i + 2] = b * f; im.data[i + 3] = 255; }
    ctx.putImageData(im, 0, 0); return [W, H];
  }
  const anchor = () => { const v = [o.ax, o.ay, o.az].map((x) => String(x ?? '').trim()); if (v.every((x) => x === '')) return null; if (v.some((x) => x === '' || !Number.isFinite(+x))) return 'partial'; return { x: Math.round(+v[0]), y: Math.round(+v[1]), z: Math.round(+v[2]) }; };

  function render() {
    const is3d = src?.kind === '3d'; const flat = !is3d && o.orient === 'flat'; const sup = flat && o.support; const name = slug(o.name);
    let stats = null; let pl = null; let cmds = [`/function mapart/${name}`];
    if (src) {
      const [w, h] = is3d ? draw3d(src.model) : draw2d(src.grid);
      const k = Math.max(1, Math.floor(512 / Math.max(w, h))); cv.style.width = `${w * k}px`;
      pl = planSize(src, o.scale, o.orient, sup);
      cmds = pl.parts === 1 ? [`/function mapart/${name}`] : Array.from({ length: pl.parts }, (_, i) => `/function mapart/${name}/part${i + 1}`); cmds.push(`/function mapart/${name}/done`);
      stats = el('div', { class: 'mcd-stats', role: 'group', 'aria-label': 'The add-on' },
        el('div', {}, el('strong', { text: is3d ? `${pl.w}×${pl.hgt}×${pl.d}` : flat ? `${pl.w}×${pl.d}` : `${pl.w}×${pl.hgt}` }), el('span', { text: is3d ? 'wide × tall × deep' : flat ? 'blocks wide × long' : 'blocks wide × tall' })),
        el('div', {}, el('strong', { text: pl.blocks.toLocaleString() }), el('span', { text: 'blocks placed' })),
        el('div', {}, el('strong', { text: String(pl.parts) }), el('span', { text: pl.parts === 1 ? 'build command' : 'parts to run' })));
    }
    // (What would stop it, or is worth knowing.)
    const a = anchor(); let warn = ''; let block = !src;
    if (pl?.errs.length) { warn = pl.errs[0]; block = true; } else if (a === 'partial') { warn = 'Fill in all three anchor coordinates, or leave all three blank.'; block = true; } else if (a && pl) { const yl = a.y - (sup ? 1 : 0); const yh = yl + pl.hgt - 1; if (yl < -64 || yh > 319) { warn = `With anchor Y ${a.y} the build would reach Y ${yl} to ${yh}. The world runs from -64 to 319.`; block = true; } } else if (pl && pl.parts > 1) warn = `This builds in ${pl.parts} parts. Fill in the anchor coordinates so every part lands in the right place.`;
    const grav = [...counts.keys()].some((b) => /(concrete_powder|:sand$|:red_sand$|:gravel$|anvil)/.test(baseName(b)));
    if (!warn && grav && src && (is3d || o.orient === 'wall')) warn = 'Heads up: this uses falling blocks (sand, gravel or concrete powder). Any without a block underneath will drop.';
    if (warn) setMsg(warn, 'err'); else if (msg.classList.contains('mab-err')) setMsg('');
    let unk = false;
    const chips = [...counts.entries()].sort((p, q) => q[1] - p[1]).slice(0, 200).map(([b, c]) => { const k = known(b); if (!k) unk = true; return el('span', { class: `mab-chip${k ? '' : ' unk'}` }, el('span', { class: 'mab-sw', style: { background: `rgb(${colorOf(b).join(',')})` } }), `${b.replace(/^minecraft:/, '')} · ${c.toLocaleString()}`); });
    fill(side,
      is3d ? el('div', { class: 'segmented', role: 'group', 'aria-label': '3D view' }, [['top', 'Top'], ['front', 'Front (from south)'], ['side', 'Side (from east)']].map(([v, t]) => el('button', { type: 'button', class: `seg${view === v ? ' active' : ''}`, 'aria-pressed': String(view === v), text: t, onclick: () => { view = v; render(); } }))) : null,
      el('div', { class: 'mab-view' }, el('span', { class: 'mab-tag', text: label }), cv),
      stats,
      counts.size ? el('div', {}, el('strong', { text: 'Blocks used ' }), el('span', { class: 'small muted', text: `· ${counts.size} types` }), el('div', { class: 'mab-blocks' }, chips), unk ? el('p', { class: 'small muted', text: 'Dashed: names this page has no colour for. They still go into the add-on as written; check the spelling matches Bedrock (e.g. minecraft:white_concrete).' }) : null) : null);
    drawControls({ is3d, flat, block, cmds, pl });
  }

  function drawControls({ is3d, flat, block, cmds, pl }) {
    const sel = (lbl, key, choices, num = false, after = render) => { const s = el('select', { 'aria-label': lbl }, choices.map(([v, t]) => el('option', { value: String(v), text: t, selected: String(o[key]) === String(v) }))); s.addEventListener('change', () => { o[key] = num ? Number(s.value) : s.value; save(); after(); }); return el('label', { class: 'field' }, el('span', { text: lbl }), s); };
    const inp = (lbl, key, attrs = {}) => { const i = el('input', { value: String(o[key] ?? ''), 'aria-label': lbl, ...attrs }); i.addEventListener('change', () => { o[key] = i.value; save(); render(); }); return i; };
    const name = slug(o.name);
    fill(controls,
      el('div', { class: 'segmented', role: 'group', 'aria-label': 'Input type' }, [['map', 'Block map or 3D'], ['img', 'Photo']].map(([v, t]) => el('button', { type: 'button', class: `seg${mode === v ? ' active' : ''}`, 'aria-pressed': String(mode === v), text: t, onclick: () => { mode = v; render(); } }))),
      mode === 'map' ? el('div', { class: 'mab-pane' },
        el('label', { class: 'field' }, el('span', { text: 'Paste a block map or 3D model' }), txt),
        el('p', { class: 'small muted', text: 'JSON (a 2D grid of names, a list of {x, y, block}, or a palette + index grid), CSV, or a 3D model (Design\'s .mapart3d.json, or any x, y, z list; y is height). Empty cells or air stay empty.' }),
        el('div', { class: 'row wrap' },
          el('label', { class: 'btn', for: 'mab-file', text: '📂 Open a file' }),
          el('button', { type: 'button', class: 'btn ghost', text: '2D sample', onclick: () => { txt.value = sample2d(); o.name = 'sunset'; save(); fromText(txt.value, 'Sample art'); } }),
          el('button', { type: 'button', class: 'btn ghost', text: '3D sample', onclick: () => { txt.value = sample3d(); o.name = 'tree'; save(); fromText(txt.value, '3D sample'); } })))
        : el('div', { class: 'mab-pane' },
          el('label', { class: 'btn primary block', for: 'mab-photo', text: lastImg ? '🖼 Choose another photo' : '🖼 Choose a photo' }),
          el('div', { class: 'mcd-row' },
            sel('Width in blocks', 'width', [32, 64, 96, 128, 192, 256, 384, 512].map((n) => [n, `${n}${n === 128 ? ' (one map)' : ''}`]), true, fromImage),
            sel('Block set', 'fam', [['concrete,wool,terracotta', 'Concrete + wool + terracotta'], ['concrete', 'Concrete only'], ['wool', 'Wool only'], ['concrete,terracotta', 'Concrete + terracotta']], false, fromImage)),
          el('p', { class: 'small muted', text: '128 wide fills exactly one Minecraft map. Each pixel becomes one block; use Scale to make every pixel bigger. For more block kinds, height and a materials list, use 🎨 Design and send it here.' })),
      el('div', { class: 'mcd-row' },
        el('label', { class: 'field' }, el('span', { text: 'Art name' }), inp('Art name', 'name', { type: 'text', maxlength: '32', autocomplete: 'off' })),
        is3d ? null : sel('Placement', 'orient', [['flat', 'Flat on the ground'], ['wall', 'Standing wall']]),
        sel('Scale (blocks per pixel)', 'scale', [1, 2, 3, 4, 5, 6, 8].map((n) => [n, `${n}×`]), true)),
      el('fieldset', { class: 'mab-xyz' }, el('legend', { text: 'Anchor coordinates (recommended for big art)' }),
        el('div', { class: 'mab-xyz-row' }, ['ax', 'ay', 'az'].map((k) => inp(`Anchor ${k[1].toUpperCase()}`, k, { type: 'number', inputmode: 'numeric', placeholder: k[1].toUpperCase() }))),
        el('p', { class: 'small muted', text: is3d ? 'Blank: the model builds centred on you, its lowest layer at your feet. With X Y Z filled in, its bottom north-west corner goes exactly there, wherever you run each part from. Settings → Show Coordinates shows yours.' : 'Blank: the art builds around wherever you stand. With X Y Z, it builds at that exact spot (its north-west corner; a wall: its west-bottom corner), the same whatever spot you run each part from. Settings → Show Coordinates shows yours.' })),
      is3d ? el('p', { class: 'small muted', text: '3D model: builds exactly as shaped, y is height. Placement and the stone layer don\'t apply.' })
        : flat ? (() => { const c = el('input', { type: 'checkbox', checked: o.support }); c.addEventListener('change', () => { o.support = c.checked; save(); render(); }); return el('label', { class: 'check' }, c, el('span', { text: 'Add a stone layer underneath' })); })() : null,
      msg,
      el('div', { class: 'row wrap' },
        el('button', { type: 'button', class: 'btn primary', text: '⬇️ Make the add-on', disabled: block, onclick: make }),
        el('button', { type: 'button', class: 'btn ghost', text: '📋 Copy first command', onclick: () => navigator.clipboard?.writeText(cmds[0]).then(() => setMsg(`Copied ${cmds[0]}`, 'ok'), () => setMsg(`The command is: ${cmds[0]}`)) })),
      el('div', {}, el('strong', { text: 'Commands to run, in order' }), el('pre', { class: 'mab-cmds', 'aria-label': 'Commands to run' }, cmds.join('\n'))),
      el('p', { class: 'small muted', text: `Saves MapArt_${name}.mcaddon. Open it with Minecraft (iPhone: Share → Minecraft) and it's imported. In the game, /manual gives a book with every command.` }));
  }

  async function iconBytes() {
    const s = 128; const c = document.createElement('canvas'); c.width = s; c.height = s; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    const k = Math.min(s / cv.width, s / cv.height); x.drawImage(cv, (s - cv.width * k) / 2, (s - cv.height * k) / 2, cv.width * k, cv.height * k);
    const b = await new Promise((r) => c.toBlob(r, 'image/png')); return b ? new Uint8Array(await b.arrayBuffer()) : null;
  }
  async function make() {
    if (!src) { setMsg('Load a block map, 3D model or photo first.', 'err'); return; }
    setMsg('Building the add-on…'); await new Promise((r) => setTimeout(r, 30));
    let r;
    try { const a = anchor(); r = buildAddon(src, { name: o.name.trim() || 'art', orient: o.orient, support: o.support && o.orient === 'flat', scale: o.scale, anchor: a && a !== 'partial' ? a : null, icon: await iconBytes() }); } catch (e) { setMsg(`Couldn't build it: ${e.message}`, 'err'); return; }
    const filename = `MapArt_${r.name}.mcaddon`; const f = new File([r.zip], filename, { type: 'application/octet-stream' });
    const done = () => setMsg(`Saved ${filename} (${(r.zip.length / 1048576).toFixed(1)} MB, ${r.tiles} tile${r.tiles === 1 ? '' : 's'}, ${r.parts} part${r.parts === 1 ? '' : 's'}). Open it with Minecraft; if it ends in .zip, rename it to .mcaddon first.`, 'ok');
    if (canShareFiles([f])) shareFiles([f], filename).then(done, () => { downloadBlob(f, filename); done(); }); else { downloadBlob(f, filename); done(); }
  }

  function drawHelp() {
    const steps = [
      ['Make the add-on', 'Load your block map, 3D model or photo (or send one from 🎨 Design), check the preview, then ⬇️ Make the add-on. On iPhone, pick Save to Files or Minecraft.'],
      ['Open it in Minecraft', 'Tap the .mcaddon file (iPhone: Share → Minecraft). Minecraft says "Successfully imported". If the file ends in .zip, rename it to end in .mcaddon first. Consoles can\'t import add-ons.'],
      ['Turn it on for your world', 'Edit the world → Behavior Packs → Available → the "Map Art" pack → Activate. Under Game settings, turn on Cheats (this turns off achievements for that world).'],
      ['Build it', 'Type the command. Big art comes in parts (…/part1, …/part2, …): run each, then …/done to clear the temporary ticking areas. Without anchor coordinates, flat art is centred on you; a wall goes 4 blocks north (face north to see it the right way round).'],
      ['Forgot a command?', 'Type /manual (or /function manual) and a Map Art Manual book drops at your feet, with every command. Every add-on has it, whatever the art.'],
    ];
    fill(host.querySelector('.mab-help'),
      el('h3', { text: 'Get it into your world' }),
      el('ol', { class: 'mab-steps' }, steps.map(([b, p]) => el('li', {}, el('strong', { text: b }), el('p', { class: 'small muted', text: p })))),
      el('details', {}, el('summary', { text: 'Troubleshooting' }), el('ul', { class: 'small' },
        el('li', { text: '"Unknown function": the pack isn\'t active on this world, or the world was open while you imported it. Exit to the menu and open the world again.' }),
        el('li', { text: 'Parts missing: each part loads its chunks with ticking areas first, which can take a few seconds the first time. Wait 5 seconds and run the same part again; it\'s harmless.' }),
        el('li', { text: '"Too many ticking areas": Bedrock allows 10 per world. Each part uses up to 4 and removes this art\'s others first. Run /tickingarea list and remove spares of your own.' }),
        el('li', { text: 'Without anchor coordinates, stay put: the build is measured from where you stand, so don\'t move between parts.' }),
        el('li', { text: 'Holes or wrong blocks: a block name Bedrock doesn\'t know (dashed in Blocks used).' }),
        el('li', { text: 'Gaps in a wall: sand, gravel and concrete powder fall with nothing under them. Use flat placement or solid blocks.' }),
        el('li', { text: 'By hand: each 64 × 64 tile can be placed with /structure load mystructure:mapart_NAME_ROW_COL ~ ~ ~ (64 × 384 × 64 is Bedrock\'s largest structure, so bigger art is split into tiles).' }))),
      el('details', {}, el('summary', { text: '3D input format' }),
        el('pre', { class: 'mab-cmds', text: '{\n  "format": "mapart-3d",\n  "version": 1,\n  "size": [W, H, D],\n  "palette": [ "minecraft:white_concrete",\n    {"name": "minecraft:oak_stairs", "states": {"weirdo_direction": 2}} ],\n  "blocks": [[x, y, z, paletteIndex], …]\n}' }),
        el('p', { class: 'small muted', text: 'x = east, y = up, z = south; whole numbers (the lowest corner is moved to 0, 0, 0); air left out. Bedrock ids and state names (axis becomes pillar_axis; leaves are made persistent). Also: lists of {x, y, z, block, states}, [x, y, z, "block"], {palette, layers[y][z][x]}, "x,y,z": "block" keys, and CSV with x, y, z, block columns. Limits: 2048 × 2048 across, 384 high, 9,000,000 blocks after scaling.' })));
  }

  // (From Design, or the sample.)
  const sent = takeHandOff();
  if (sent) { o.name = sent.name || o.name; save(); txt.value = sent.text.length > 200000 ? '' : sent.text; fromText(sent.text, sent.label); } else { txt.value = sample2d(); fromText(txt.value, 'Sample art'); setMsg('Sample loaded. Paste your own, open a file, choose a photo, or send a design from 🎨 Design.'); }
  return () => {};
}
