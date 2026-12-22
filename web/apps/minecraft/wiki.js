// 📖 Minecraft → Wiki: the Minecraft Wiki's most useful pages, in short (wiki-pages.js), searchable, each linked to
// its page on the wiki for the rest; and first of all Formatting codes, with a maker: type a name, tap colors and
// formatting (for the whole name, each word or each letter), see it as the game shows it, and copy what the game takes
// (an anvil in Bedrock; a /give command in Java, whose anvil doesn't take §; /tellraw; & codes; a server's MOTD).
// #/mcwiki, #/mcwiki/<page>, #/mcwiki/<page>/<section>.

import { css, el } from '../../lib/dom.js';
import { PAGES, GROUPS, search } from './wiki-pages.js';
import { COLORS, colorsFor, formatsFor, hexOf, shadowOf, splitName, spread, toCodes, giveCommand, tellraw, motd, anvilLength, ANVIL_LIMIT } from './wiki-format.js';

css(new URL('./wiki.css', import.meta.url));

const WIKI = 'https://minecraft.fandom.com/wiki/';
const KEEP = 'cc.mcwiki.maker';
const LOOKS = [['🌈 Rainbow', ['c', '6', 'e', 'a', 'b', '9', 'd']], ['🔥 Fire', ['4', 'c', '6', 'e']], ['🌊 Ocean', ['1', '9', '3', 'b']], ['🌿 Nature', ['2', 'a']], ['✨ Gold', ['6', 'e']], ['💎 Ice', ['b', 'f', '3']], ['👑 Royal', ['5', 'd', '6']], ['🖤 Shadow', ['8', '7', 'f']]];

const route = () => { const p = (location.hash || '').split('/').slice(2); return { page: p[0] || '', section: p[1] || '' }; };

export function mount(host) {
  const root = el('div', { class: 'wk' }); host.append(root);
  let timer = 0; let alive = true;
  const stopObf = []; // (the obfuscated letters' animations)

  function go(page, section = '') { const h = `#/mcwiki${page ? `/${page}` : ''}${section ? `/${section}` : ''}`; if (location.hash !== h) location.hash = h; else draw(); }

  // ---------- search ----------
  function searchBox() {
    const results = el('div', { class: 'wk-results', role: 'listbox', 'aria-label': 'Search results' });
    const input = el('input', { type: 'search', class: 'wk-search', placeholder: 'Search the wiki (e.g. diamond Y, mending, keepInventory)', 'aria-label': 'Search the Minecraft wiki', autocomplete: 'off' });
    input.addEventListener('input', () => {
      const r = search(input.value);
      results.replaceChildren(...r.map((x) => el('button', { type: 'button', class: 'wk-result', role: 'option', onclick: () => { input.value = ''; results.replaceChildren(); go(x.page, x.section); } },
        el('strong', { text: x.title }), el('span', { class: 'small muted', text: x.snippet }))));
      if (input.value.trim() && !r.length) results.append(el('p', { class: 'small muted', text: 'Nothing found. Try fewer or other words.' }));
    });
    return el('div', { class: 'wk-searchbox' }, input, results);
  }

  // ---------- home ----------
  function home() {
    const fmt = PAGES.find((p) => p.id === 'formatting');
    return [
      searchBox(),
      el('button', { type: 'button', class: 'wk-hero', onclick: () => go('formatting') },
        el('span', { class: 'wk-hero-icon', 'aria-hidden': 'true', text: fmt.icon }),
        el('span', { class: 'wk-hero-text' }, el('strong', { text: 'Formatting codes: name maker' }), el('span', { text: 'Type a name, tap colors and styles, copy it into an anvil (Bedrock) or a /give (Java).' }))),
      ...GROUPS.map(([g, label]) => el('section', { class: 'wk-group' }, el('h3', { text: label }),
        el('div', { class: 'wk-tiles' }, ...PAGES.filter((p) => p.group === g).map((p) => el('a', { class: 'wk-tile', href: `#/mcwiki/${p.id}` },
          el('span', { class: 'wk-tile-icon', 'aria-hidden': 'true', text: p.icon }), el('span', { class: 'wk-tile-text' }, el('strong', { text: p.title }), el('span', { class: 'small muted', text: p.blurb }))))))),
      el('p', { class: 'small muted wk-credit' }, 'Facts from the ', el('a', { href: `${WIKI}Minecraft_Wiki`, target: '_blank', rel: 'noopener noreferrer', text: 'Minecraft Wiki' }), ' (CC BY-NC-SA), written short for this app; the pictures are drawn here, not the game\'s. Each page links to the wiki for more.'),
    ];
  }

  // ---------- a page ----------
  function page(pg, at) {
    const out = [
      el('div', { class: 'wk-top' }, el('a', { class: 'btn ghost small-btn', href: '#/mcwiki', text: '‹ All pages' }), el('a', { class: 'btn ghost small-btn', href: WIKI + pg.wiki, target: '_blank', rel: 'noopener noreferrer', text: 'On the wiki ↗' })),
      searchBox(),
      el('h2', { class: 'wk-title' }, el('span', { 'aria-hidden': 'true', text: `${pg.icon} ` }), pg.title),
      el('p', { class: 'muted wk-blurb', text: pg.blurb }),
      pg.sections.length > 1 ? el('nav', { class: 'chips wk-toc', 'aria-label': 'Sections' }, ...pg.sections.map((s) => el('button', { type: 'button', class: `chip${s.id === at ? ' active' : ''}`, text: s.title, onclick: () => go(pg.id, s.id) }))) : null,
      ...pg.sections.map((s) => el('section', { class: `wk-section${s.id === at ? ' wk-here' : ''}`, id: `wk-${s.id}` }, el('h3', { text: s.title }), ...s.blocks.map(block))),
    ];
    return out.filter(Boolean);
  }

  /** `code` in backticks as code. */
  const rich = (t) => String(t).split(/(`[^`]+`)/).map((x) => (x.startsWith('`') ? el('code', { text: x.slice(1, -1) }) : x));
  function block(b) {
    if (b.p) return el('p', {}, ...rich(b.p));
    if (b.note) return el('p', { class: 'wk-note' }, ...rich(b.note));
    if (b.list) return el('ul', {}, ...b.list.map((x) => el('li', {}, ...rich(x))));
    if (b.table) return el('div', { class: 'wk-table' }, el('table', {}, el('thead', {}, el('tr', {}, ...b.table.head.map((h) => el('th', { text: h })))), el('tbody', {}, ...b.table.rows.map((r) => el('tr', {}, ...r.map((c, i) => el(i ? 'td' : 'th', { scope: i ? null : 'row' }, ...rich(c))))))));
    if (b.tool === 'formatting') return maker();
    if (b.chart) return chart(b.chart);
    return null;
  }

  // ---------- drawn charts ----------
  function chart(kind) {
    if (kind === 'colors') {
      return el('div', { class: 'wk-colors' }, ...COLORS.map(([code, , name, hex, java, bedrock]) => el('div', { class: 'wk-color' },
        el('span', { class: 'wk-chip mc', style: { background: hex, color: shadowOf(hex) === '#000000' ? '#fff' : '#000' }, text: `§${code}` }),
        el('span', { class: 'wk-color-text' }, el('strong', { text: name }), el('span', { class: 'small muted', text: `${code === '7' ? '#AAAAAA (Bedrock #C6C6C6)' : hex} · ${java && bedrock ? 'both' : 'Bedrock only'}` })))));
    }
    if (kind === 'ores') {
      // (Y −64 to 320 across; each ore's range a bar, its best height a mark.)
      const ores = [['Coal', '#2b2b2b', 0, 320, 96], ['Copper', '#c8704a', -16, 112, 48], ['Iron', '#d8af93', -64, 320, 16], ['Lapis', '#1d4ed8', -64, 64, 0], ['Gold', '#f5c518', -64, 32, -16], ['Redstone', '#dc2626', -64, 15, -59], ['Diamond', '#4fd1c5', -64, 16, -59], ['Emerald', '#16a34a', -16, 320, 232]];
      const W = 360; const rowH = 24; const H = ores.length * rowH + 30; const x = (y) => 70 + ((y + 64) / 384) * (W - 80);
      const svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Where each ore is found, by height"><g font-size="10" fill="currentColor">${[-64, 0, 64, 128, 192, 256, 320].map((y) => `<line x1="${x(y)}" x2="${x(y)}" y1="0" y2="${H - 20}" stroke="currentColor" stroke-opacity=".15"/><text x="${x(y)}" y="${H - 6}" text-anchor="middle">${y}</text>`).join('')}${ores.map(([n, c, a, b, best], i) => `<text x="0" y="${i * rowH + 15}">${n}</text><rect x="${x(a)}" y="${i * rowH + 5}" width="${x(b) - x(a)}" height="13" rx="4" fill="${c}" opacity=".75"/><path d="M${x(best)} ${i * rowH + 2}l5 -0l-5 7l-5 -7z" fill="currentColor"/>`).join('')}</g></svg>`;
      const box = el('figure', { class: 'wk-chart' }); box.innerHTML = `${svg}<figcaption class="small muted">Y level across; ▼ marks where there\'s most.</figcaption>`; return box;
    }
    if (kind === 'brewing') {
      const step = (t, c) => el('span', { class: 'wk-step', style: { background: c }, text: t });
      return el('div', { class: 'wk-flow' }, step('💧 Water bottle', '#3b82f6'), '→', step('🍄 + Nether Wart', '#9f1239'), '→', step('Awkward Potion', '#64748b'), '→', step('+ ingredient', '#7c3aed'), '→', step('🧪 Potion', '#db2777'),
        el('div', { class: 'wk-flow-mods' }, step('+ Redstone: longer', '#b91c1c'), step('+ Glowstone: stronger', '#ca8a04'), step('+ Gunpowder: splash', '#374151'), step('+ Dragon\'s Breath: lingering', '#a21caf'), step('+ Fermented Spider Eye: turned bad', '#4d7c0f')));
    }
    if (kind === 'armor') {
      const sets = [['Leather', 7, '#8b5a2b'], ['Gold', 11, '#f5c518'], ['Chainmail', 12, '#9ca3af'], ['Iron', 15, '#e5e7eb'], ['Diamond', 20, '#4fd1c5'], ['Netherite', 20, '#4a3f3f']];
      return el('div', { class: 'wk-bars', role: 'img', 'aria-label': 'Armor points for a full set' }, ...sets.map(([n, v, c]) => el('div', { class: 'wk-bar' }, el('span', { class: 'small', text: n }), el('span', { class: 'wk-bar-fill', style: { width: `${(v / 20) * 100}%`, background: c } }), el('span', { class: 'small', text: `${v} 🛡` }))));
    }
    return null;
  }

  // ---------- the name maker ----------
  /** @type {{ edition: string, text: string, by: string, parts: any[], sel: number[], item: string, ver: string }} */
  let m; try { m = JSON.parse(localStorage.getItem(KEEP) ?? 'null'); } catch { m = null; }
  m = { edition: 'bedrock', text: 'Minecraft', by: 'whole', parts: [{ text: 'Minecraft', color: 'c', bold: true }], sel: [0], item: 'diamond_sword', ver: '1.21.5', ...(m ?? {}) };
  const keep = () => { try { localStorage.setItem(KEEP, JSON.stringify(m)); } catch { /* private window */ } };
  let makerBox = null;

  /** The name split again (its styles kept where the letters stay the same). */
  function resplit() {
    const old = m.parts; const fresh = splitName(m.text, m.by);
    // (Each new part takes the style of the old part its first letter was in.)
    const styleAt = (i) => { let n = 0; for (const p of old) { if (i < n + p.text.length) return p; n += p.text.length; } return old.at(-1) ?? {}; };
    let at = 0; m.parts = fresh.map((p) => { const s = styleAt(at); at += p.text.length; const { text, ...style } = s; return { ...style, text: p.text }; });
    m.sel = m.parts.map((_, i) => i);
  }
  const selected = () => m.sel.filter((i) => m.parts[i]).map((i) => m.parts[i]);
  const applyAll = (f) => { for (const p of selected()) f(p); keep(); drawMaker(); };

  function preview(parts, edition) {
    const out = el('div', { class: 'wk-preview mc', 'aria-label': `Preview: ${parts.map((p) => p.text).join('')}` });
    for (const p of parts) {
      const hex = p.color ? hexOf(p.color, edition) : '#FFFFFF';
      const span = el('span', { class: ['wk-pp', p.bold && 'b', p.italic && 'i', p.underlined && edition === 'java' && 'u', p.strikethrough && edition === 'java' && 's'].filter(Boolean).join(' '), style: { color: hex, textShadow: `0.12em 0.12em 0 ${shadowOf(hex)}` }, text: p.text });
      if (p.obfuscated) {
        const real = p.text; const pool = 'ABCDEFGHJKLMNOPQRSTUVWXYZabcdefghkmnopqrstuvwxyz0123456789#$%&@';
        const t = setInterval(() => { if (!span.isConnected) { clearInterval(t); return; } span.textContent = [...real].map((ch) => (ch === ' ' ? ' ' : pool[(Math.random() * pool.length) | 0])).join(''); }, 70);
        stopObf.push(() => clearInterval(t));
      }
      out.append(span);
    }
    if (!parts.length) out.append(el('span', { class: 'wk-pp', style: { color: '#777' }, text: 'Your name' }));
    return out;
  }

  function maker() { makerBox = el('div', { class: 'wk-maker' }); drawMaker(); return makerBox; }

  function drawMaker() {
    if (!makerBox) return;
    for (const f of stopObf.splice(0)) f();
    const ed = m.edition; const sel = new Set(m.sel); const sp = selected();
    const same = (k) => sp.length && sp.every((p) => p[k] === sp[0][k]) ? sp[0][k] : undefined;
    const nameIn = el('input', { class: 'wk-name mc', value: m.text, maxlength: '50', placeholder: 'Your name', 'aria-label': 'Name to style', autocomplete: 'off', spellcheck: 'false' });
    nameIn.addEventListener('input', () => { m.text = nameIn.value; resplit(); keep(); clearTimeout(timer); timer = setTimeout(() => { const pos = nameIn.selectionStart; drawMaker(); const n = makerBox.querySelector('.wk-name'); n.focus(); n.setSelectionRange(pos, pos); }, 150); });
    const seg = (label, opts, cur, set) => el('div', { class: 'segmented', role: 'tablist', 'aria-label': label }, ...opts.map(([id, t]) => el('button', { type: 'button', role: 'tab', class: `seg${cur === id ? ' active' : ''}`, 'aria-selected': String(cur === id), text: t, onclick: () => { set(id); keep(); drawMaker(); } })));
    const codes = toCodes(m.parts, { edition: ed });
    const len = anvilLength(codes); const limit = ANVIL_LIMIT[ed];
    const out = (label, text, extra = null, warn = '') => el('div', { class: 'wk-out' },
      el('div', { class: 'wk-out-head' }, el('strong', { text: label }), extra),
      el('code', { class: 'wk-code', text }),
      el('div', { class: 'wk-out-foot' }, warn ? el('span', { class: `small ${warn.startsWith('!') ? 'wk-warn' : 'muted'}`, text: warn.replace(/^!/, '') }) : el('span'),
        el('button', { type: 'button', class: 'btn primary small-btn', text: '📋 Copy', 'aria-label': `Copy ${label}`, onclick: async (e) => { try { await navigator.clipboard.writeText(text); e.target.textContent = '✓ Copied'; setTimeout(() => { e.target.textContent = '📋 Copy'; }, 1500); } catch { e.target.textContent = 'Select and copy it above'; } } })));
    const itemIn = el('input', { class: 'wk-item', value: m.item, 'aria-label': 'Item to give', placeholder: 'diamond_sword', onchange: () => { m.item = itemIn.value; keep(); drawMaker(); } });
    makerBox.replaceChildren(
      el('div', { class: 'wk-row' }, el('span', { class: 'small muted', text: 'Edition' }), seg('Edition', [['bedrock', '🪨 Bedrock'], ['java', '☕ Java']], ed, (v) => { m.edition = v; })),
      nameIn,
      preview(m.parts, ed),
      el('div', { class: 'wk-row' }, el('span', { class: 'small muted', text: 'Style' }), seg('Style each', [['whole', 'Whole name'], ['words', 'Each word'], ['letters', 'Each letter']], m.by, (v) => { m.by = v; resplit(); })),
      m.by !== 'whole' && m.parts.length ? el('div', { class: 'wk-parts', role: 'group', 'aria-label': 'Parts to style (tap to pick)' },
        ...m.parts.map((p, i) => el('button', { type: 'button', class: `wk-part mc${sel.has(i) ? ' on' : ''}`, 'aria-pressed': String(sel.has(i)), style: { color: p.color ? hexOf(p.color, ed) : '#fff' }, text: p.text.trim() || '␣', onclick: () => { if (sel.has(i)) m.sel = m.sel.filter((x) => x !== i); else m.sel = [...m.sel, i]; keep(); drawMaker(); } })),
        el('button', { type: 'button', class: 'chip', text: 'All', onclick: () => { m.sel = m.parts.map((_, i) => i); keep(); drawMaker(); } }),
        el('button', { type: 'button', class: 'chip', text: 'None', onclick: () => { m.sel = []; keep(); drawMaker(); } })) : null,
      el('div', { class: 'wk-label small muted', text: m.by === 'whole' ? 'Color' : `Color for the ${sp.length} picked` }),
      el('div', { class: 'wk-palette', role: 'group', 'aria-label': 'Colors' },
        ...colorsFor(ed).map(([code, , name]) => el('button', { type: 'button', class: `wk-swatch${same('color') === code ? ' on' : ''}`, 'aria-pressed': String(same('color') === code), title: `${name} (§${code})`, 'aria-label': `${name} §${code}`, style: { background: hexOf(code, ed) }, onclick: () => applyAll((p) => { p.color = code; }) }, el('span', { text: code }))),
        el('button', { type: 'button', class: `wk-swatch none${same('color') === null || same('color') === undefined && sp.every((p) => !p.color) ? ' on' : ''}`, 'aria-label': 'No color (white)', title: 'No color', onclick: () => applyAll((p) => { p.color = null; }) }, el('span', { text: '∅' }))),
      el('div', { class: 'wk-formats', role: 'group', 'aria-label': 'Formatting' }, ...formatsFor(ed).map(([code, key, name]) => {
        const on = sp.length > 0 && sp.every((p) => p[key]);
        return el('button', { type: 'button', class: `chip wk-fmt ${key}${on ? ' active' : ''}`, 'aria-pressed': String(on), text: `${name} §${code}`, onclick: () => applyAll((p) => { p[key] = !on; }) });
      }), el('button', { type: 'button', class: 'chip', text: '↺ Plain', onclick: () => applyAll((p) => { for (const k of ['color', 'bold', 'italic', 'underlined', 'strikethrough', 'obfuscated']) p[k] = k === 'color' ? null : false; }) })),
      el('div', { class: 'wk-label small muted', text: 'Quick looks (letter by letter)' }),
      el('div', { class: 'chips wk-looks' }, ...LOOKS.map(([label, cs]) => el('button', { type: 'button', class: 'chip', text: label, onclick: () => { const bold = m.parts.some((p) => p.bold); m.by = 'letters'; resplit(); m.parts = spread(m.parts, cs).map((p) => ({ ...p, bold })); keep(); drawMaker(); } }))),
      ed === 'bedrock'
        ? out('Paste into an anvil, sign or book', codes, el('span', { class: `small ${len > limit ? 'wk-warn' : 'muted'}`, text: `${len}/${limit} characters` }), len > limit ? `!Too long for an anvil: codes count too. Shorten the name, or style it whole instead of letter by letter.` : 'In an anvil: paste it in the name box (the codes are hidden in the game once it\'s named).')
        : el('div', { class: 'wk-outs' },
          el('p', { class: 'small wk-note', text: 'Java\'s anvil won\'t take §: give yourself the item named with a command instead (cheats on, or a server where you\'re op). Then put it in an anvil to enchant or repair it: the name stays.' }),
          el('div', { class: 'wk-row' }, el('span', { class: 'small muted', text: 'Item' }), itemIn, seg('Version', [['1.21.5', '1.21.5+'], ['1.20.5', '1.20.5–1.21.4']], m.ver, (v) => { m.ver = v; })),
          out('/give command', giveCommand(m.parts, { item: m.item, version: m.ver })),
          out('/tellraw (say it in chat)', tellraw(m.parts, { edition: 'java' })),
          out('§ codes (signs via commands, books, packs)', toCodes(m.parts, { edition: 'java' })),
          out('Server MOTD (server.properties)', motd(m.parts))),
      ed === 'bedrock' ? out('/tellraw (say it in chat)', tellraw(m.parts, { edition: 'bedrock' })) : null,
      out('& codes (server plugins)', toCodes(m.parts, { edition: ed, mark: '&' })),
    );
  }

  // ---------- drawing ----------
  function draw() {
    if (!alive) return;
    for (const f of stopObf.splice(0)) f();
    makerBox = null;
    const { page: id, section } = route(); const pg = PAGES.find((p) => p.id === id);
    root.replaceChildren(...(pg ? page(pg, section) : home()));
    if (pg && section) requestAnimationFrame(() => root.querySelector(`#wk-${CSS.escape(section)}`)?.scrollIntoView({ block: 'start' }));
    else window.scrollTo(0, 0);
  }
  const onHash = () => { if ((location.hash || '').startsWith('#/mcwiki')) draw(); };
  window.addEventListener('hashchange', onHash);
  draw();
  return () => { alive = false; window.removeEventListener('hashchange', onHash); for (const f of stopObf.splice(0)) f(); };
}
