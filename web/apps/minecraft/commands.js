// ⌨️ Minecraft → Commands: commands built by tapping, for Java (1.21.11+, 1.21.5–1.21.10, 1.20.5–1.21.4) or Bedrock,
// to copy into the chat or a command block. 🎁 Give (any item: a colored name, lore, enchantments that fit it, at their
// highest with one tap, unbreakable; Bedrock: keep on death, locked), 🐾 Summon (a mob: named, no AI, invulnerable,
// baby…), 🧪 Effect, 🧭 Teleport (to the Nether or the End too), ⚙️ Game rules (each one's name in your version), and
// ⭐ Saved commands. The game's own items, enchantments, effects and mobs (mc-game-data.js). commands-core.js: the rules.

import { css, el } from '../../lib/dom.js';
import { VERSIONS, versionOf, TEXT_COLORS, COLOR_HEX, give, summon, effect, teleport, GAMERULES, gamerule, enchantCategoriesOf, clashes, roman } from './commands-core.js';
import { ITEMS, ENCHANTMENTS, EFFECTS, MOBS } from './mc-game-data.js';

css(new URL('./commands.css', import.meta.url));

const KEEP = 'cc.mccmd';
const TABS = [['give', '🎁 Give'], ['summon', '🐾 Summon'], ['effect', '🧪 Effect'], ['tp', '🧭 Teleport'], ['rules', '⚙️ Game rules'], ['saved', '⭐ Saved']];
const TARGETS = [['@p', 'Nearest player'], ['@s', 'Me'], ['@a', 'Everyone'], ['@r', 'Someone random']];
const nameOfItem = new Map(ITEMS.map(([id, n]) => [id, n]));
const itemByName = new Map(ITEMS.map(([id, n]) => [n.toLowerCase(), id]));
const QUICK_ITEMS = ['netherite_sword', 'netherite_pickaxe', 'netherite_axe', 'mace', 'bow', 'trident', 'netherite_helmet', 'netherite_chestplate', 'netherite_leggings', 'netherite_boots', 'elytra', 'fishing_rod'];

function load() {
  const d = { version: 'java', tab: 'give', saved: [],
    give: { target: '@p', item: 'netherite_sword', count: 1, name: '', color: 'gold', bold: false, italic: false, lore: '', enchantments: {}, unbreakable: false, keepOnDeath: false, lock: '', beyond: false },
    summon: { mob: 'zombie', name: '', color: '', showName: true, noAI: false, invulnerable: false, persistent: false, silent: false, glowing: false, baby: false, at: '~ ~ ~', times: 1 },
    effect: { target: '@p', effect: 'night_vision', level: 1, seconds: 300, infinite: false, hideParticles: true },
    tp: { target: '@p', x: '', y: '', z: '', dimension: '', to: '' },
    rules: {} };
  try { const s = JSON.parse(localStorage.getItem(KEEP) ?? 'null'); if (s) for (const k of Object.keys(d)) if (s[k] != null) d[k] = typeof d[k] === 'object' && !Array.isArray(d[k]) ? { ...d[k], ...s[k] } : s[k]; } catch { /* private mode */ }
  return d;
}

export function mount(host) {
  const st = load();
  const save = () => { try { localStorage.setItem(KEEP, JSON.stringify(st)); } catch { /* private mode */ } };
  const root = el('div', { class: 'cmd' }); host.append(root);
  const body = el('div', { class: 'cmd-body' });
  const out = el('section', { class: 'cmd-out', 'aria-live': 'polite', 'aria-label': 'Your command' });
  const v = () => versionOf(st.version);

  // ---------- small parts ----------
  const field = (label, input, hint) => el('label', { class: 'cmd-field' }, el('span', { class: 'small muted', text: label }), input, hint ? el('span', { class: 'small muted', text: hint }) : null);
  const check = (obj, key, label, redraw = refresh) => el('label', { class: `cmd-check${obj[key] ? ' on' : ''}` }, el('input', { type: 'checkbox', checked: !!obj[key], onchange: (e) => { obj[key] = e.target.checked; save(); redraw(); } }), el('span', { text: label }));
  const text = (obj, key, attrs = {}) => el('input', { class: 'cmd-input', value: obj[key] ?? '', ...attrs, oninput: (e) => { obj[key] = e.target.value; save(); refresh(); } });
  const select = (obj, key, options, label, redraw = refresh) => el('select', { class: 'cmd-input', 'aria-label': label, onchange: (e) => { obj[key] = e.target.value; save(); redraw(); } },
    ...options.map(([val, name]) => el('option', { value: val, selected: String(obj[key]) === String(val), text: name })));
  const targetPick = (obj) => el('div', { class: 'cmd-targets' },
    el('div', { class: 'segmented', role: 'group', 'aria-label': 'Who' }, ...TARGETS.map(([t, n]) => el('button', { type: 'button', class: `seg${obj.target === t ? ' active' : ''}`, 'aria-pressed': String(obj.target === t), title: n, text: `${n}`, onclick: () => { obj.target = t; save(); draw(); } }))),
    el('input', { class: 'cmd-input cmd-player', placeholder: 'or a player\'s name', 'aria-label': 'A player\'s name', value: TARGETS.some(([t]) => t === obj.target) ? '' : obj.target, oninput: (e) => { obj.target = e.target.value.trim() || '@p'; save(); refresh(); } }));

  /** The command(s), to copy (and save). */
  function showResult(r, label) {
    if (!r.lines.length) { out.replaceChildren(el('p', { class: 'small muted', text: r.notes.join(' ') })); return; }
    const all = r.lines.join('\n');
    const copyBtn = el('button', { type: 'button', class: 'btn primary', text: '📋 Copy', onclick: async () => { try { await navigator.clipboard.writeText(r.lines.length > 1 && new Set(r.lines).size === 1 ? r.lines[0] : all); copyBtn.textContent = '✓ Copied'; setTimeout(() => { copyBtn.textContent = '📋 Copy'; }, 1500); } catch { copyBtn.textContent = 'Select it above'; } } });
    const shown = new Set(r.lines).size === 1 ? [r.lines[0]] : r.lines;
    out.replaceChildren(
      el('div', { class: 'cmd-out-head' }, el('strong', { text: `Your command · ${v().name}` }), el('span', { class: 'small muted', text: `${shown.join('').length} characters${shown.join('').length > 256 ? ' · too long for chat (256): use a command block' : ''}` })),
      ...shown.map((line) => el('code', { class: 'cmd-code', text: line })),
      ...r.notes.map((n) => el('p', { class: 'small cmd-note', text: `ℹ ${n}` })),
      el('div', { class: 'row' }, copyBtn,
        el('button', { type: 'button', class: 'btn', text: '⭐ Save', onclick: () => { const name = window.prompt('Name it', label) ?? ''; if (!name.trim()) return; st.saved.unshift({ name: name.trim().slice(0, 60), version: st.version, lines: shown, at: Date.now() }); save(); flash('Saved: ⭐ Saved has it.'); } })));
  }
  const flash = (t) => { const n = el('p', { class: 'small cmd-flash', text: t }); out.append(n); setTimeout(() => n.remove(), 2500); };

  // ---------- 🎁 Give ----------
  function giveTab() {
    const g = st.give; const cats = enchantCategoriesOf(g.item);
    const fits = cats === 'all' ? ENCHANTMENTS : cats ? ENCHANTMENTS.filter((e) => cats.includes(e[3])) : [];
    for (const k of Object.keys(g.enchantments)) if (!fits.some((e) => e[0] === k)) delete g.enchantments[k];
    const itemInput = el('input', { class: 'cmd-input', list: 'cmd-items', value: nameOfItem.get(g.item) ?? g.item, 'aria-label': 'Item', placeholder: 'Search items',
      onchange: (e) => { const t = e.target.value.trim(); const id = itemByName.get(t.toLowerCase()) ?? (nameOfItem.has(t.toLowerCase().replace(/\s+/g, '_')) ? t.toLowerCase().replace(/\s+/g, '_') : null); if (id) { g.item = id; save(); draw(); } else e.target.setCustomValidity('Not an item: pick one from the list'); } });
    const list = el('datalist', { id: 'cmd-items' }, ...ITEMS.map(([, n]) => el('option', { value: n })));
    const java = v().edition === 'java';
    const enchRows = fits.map((e) => {
      const [id, name, max, , treasure, curse] = e; const lvl = g.enchantments[id] ?? 0; const top = g.beyond && java ? 255 : max;
      const set = (n) => { g.enchantments[id] = Math.max(0, Math.min(top, n)); if (!g.enchantments[id]) delete g.enchantments[id]; save(); draw(); };
      return el('div', { class: `cmd-ench${lvl ? ' on' : ''}${curse ? ' curse' : ''}` },
        el('button', { type: 'button', class: 'cmd-ench-name', 'aria-pressed': String(!!lvl), 'aria-label': `${name}${lvl ? ` ${roman(lvl)}` : ''}`, onclick: () => set(lvl ? 0 : max) },
          el('span', { text: name }), el('span', { class: 'small muted', text: `${treasure ? 'treasure · ' : ''}${curse ? 'curse · ' : ''}max ${roman(max)}` })),
        el('div', { class: 'cmd-step' }, el('button', { type: 'button', class: 'icon-btn', 'aria-label': `Lower ${name}`, text: '−', disabled: !lvl, onclick: () => set(lvl - 1) }),
          el('span', { class: 'cmd-lvl', text: lvl ? roman(lvl) : '–' }),
          el('button', { type: 'button', class: 'icon-btn', 'aria-label': `Raise ${name}`, text: '+', disabled: lvl >= top, onclick: () => set(lvl + 1) })));
    });
    const bad = clashes(g.enchantments, ENCHANTMENTS);
    const maxAll = () => {
      g.enchantments = {};
      const first = ['sharpness', 'protection', 'fortune', 'density', 'loyalty', 'channeling', 'depth_strider', 'mending', 'multishot'];
      const ordered = [...fits].sort((a, b) => (first.includes(b[0]) ? 1 : 0) - (first.includes(a[0]) ? 1 : 0));
      for (const e of ordered) { if (e[5]) continue; if (clashes({ ...g.enchantments, [e[0]]: 1 }, ENCHANTMENTS).length) continue; g.enchantments[e[0]] = e[2]; }
      save(); draw();
    };
    return [
      el('div', { class: 'cmd-quick chips', role: 'group', 'aria-label': 'Quick items' }, ...QUICK_ITEMS.map((id) => el('button', { type: 'button', class: `chip${g.item === id ? ' active' : ''}`, text: nameOfItem.get(id) ?? id, onclick: () => { g.item = id; save(); draw(); } }))),
      el('div', { class: 'cmd-grid2' }, field('Item', itemInput), field('How many', el('input', { class: 'cmd-input', type: 'number', min: '1', max: '6400', value: g.count, inputmode: 'numeric', oninput: (e) => { g.count = e.target.value; save(); refresh(); } }))), list,
      field('Give to', targetPick(g)),
      java ? el('div', { class: 'cmd-name' },
        field('Name (optional)', text(g, 'name', { placeholder: 'e.g. Dragonslayer', maxlength: '50' })),
        el('div', { class: 'cmd-colors', role: 'radiogroup', 'aria-label': 'Name color' }, ...TEXT_COLORS.map((c) => el('button', { type: 'button', role: 'radio', 'aria-checked': String(g.color === c), 'aria-label': c.replace(/_/g, ' '), class: `cmd-color${g.color === c ? ' on' : ''}`, style: { background: COLOR_HEX[c] }, onclick: () => { g.color = c; save(); draw(); } }))),
        el('div', { class: 'cmd-checks' }, check(g, 'bold', 'Bold'), check(g, 'italic', 'Italic')),
        g.name ? el('div', { class: 'cmd-preview mc', style: { color: COLOR_HEX[g.color] }, text: g.name }) : null,
        field('Lore (one line each, optional)', el('textarea', { class: 'cmd-input', rows: '2', value: g.lore, placeholder: 'Forged in the Nether', oninput: (e) => { g.lore = e.target.value; save(); refresh(); } }))) : null,
      fits.length ? el('section', { class: 'cmd-enchs' },
        el('div', { class: 'cmd-enchs-head' }, el('strong', { text: `✨ Enchantments for ${nameOfItem.get(g.item) ?? g.item}` }),
          el('div', { class: 'row' }, el('button', { type: 'button', class: 'chip', text: '⬆ All at max', onclick: maxAll }), Object.keys(g.enchantments).length ? el('button', { type: 'button', class: 'chip', text: 'None', onclick: () => { g.enchantments = {}; save(); draw(); } }) : null)),
        java ? check(g, 'beyond', 'Beyond the normal highest levels (up to 255)', draw) : null,
        bad.length ? el('p', { class: 'small cmd-warn', text: `⚠ Don't normally go together: ${bad.map(([a, b]) => `${ENCHANTMENTS.find((e) => e[0] === a)[1]} + ${ENCHANTMENTS.find((e) => e[0] === b)[1]}`).join('; ')}. ${java ? '/give puts them on anyway.' : 'Bedrock\'s /enchant will refuse the second.'}` }) : null,
        el('div', { class: 'cmd-ench-list' }, ...enchRows)) : el('p', { class: 'small muted', text: 'This item isn\'t enchanted. (A book takes any enchantment.)' }),
      el('div', { class: 'cmd-checks' }, java ? check(g, 'unbreakable', '🛡️ Unbreakable') : null,
        !java ? check(g, 'keepOnDeath', 'Keep it when you die') : null,
        !java ? select(g, 'lock', [['', 'Not locked'], ['inventory', 'Locked in the inventory'], ['slot', 'Locked in its slot']], 'Lock') : null),
    ];
  }
  const giveCmd = () => give({ ...st.give, version: st.version, lore: String(st.give.lore || '').split('\n') });

  // ---------- 🐾 Summon ----------
  function summonTab() {
    const s = st.summon; const java = v().edition === 'java';
    const groups = [['friendly', 'Friendly'], ['hostile', 'Hostile']];
    return [
      field('Mob', el('select', { class: 'cmd-input', 'aria-label': 'Mob', onchange: (e) => { s.mob = e.target.value; save(); refresh(); } },
        ...groups.map(([k, n]) => el('optgroup', { label: n }, ...MOBS.filter((m) => m[2] === k).sort((a, b) => a[1].localeCompare(b[1])).map(([id, name]) => el('option', { value: id, selected: s.mob === id, text: name })))))),
      el('div', { class: 'cmd-grid2' }, field('Name (optional)', text(s, 'name', { placeholder: 'e.g. Bob', maxlength: '50' })), field('Where', text(s, 'at', { placeholder: '~ ~ ~ (here)', spellcheck: 'false' }), '~ ~ ~ is where you stand; or x y z.')),
      java && s.name ? el('div', { class: 'cmd-colors', role: 'radiogroup', 'aria-label': 'Name color' }, el('button', { type: 'button', role: 'radio', 'aria-checked': String(!s.color), class: `cmd-color none${!s.color ? ' on' : ''}`, 'aria-label': 'white (plain)', onclick: () => { s.color = ''; save(); draw(); } }), ...TEXT_COLORS.map((c) => el('button', { type: 'button', role: 'radio', 'aria-checked': String(s.color === c), 'aria-label': c.replace(/_/g, ' '), class: `cmd-color${s.color === c ? ' on' : ''}`, style: { background: COLOR_HEX[c] }, onclick: () => { s.color = c; save(); draw(); } }))) : null,
      el('div', { class: 'cmd-checks' },
        s.name ? check(s, 'showName', 'Name always shows') : null, check(s, 'baby', 'Baby'),
        check(s, 'noAI', 'No AI (stands still)'), check(s, 'invulnerable', 'Invulnerable'), check(s, 'persistent', 'Never despawns'), check(s, 'silent', 'Silent'), check(s, 'glowing', 'Glowing (seen through walls)')),
      field('How many', el('input', { class: 'cmd-input cmd-short', type: 'number', min: '1', max: '50', value: s.times, oninput: (e) => { s.times = e.target.value; save(); refresh(); } })),
    ];
  }

  // ---------- 🧪 Effect ----------
  function effectTab() {
    const f = st.effect; const java = v().edition === 'java';
    const list = EFFECTS.filter((e) => java || !['luck', 'unluck', 'glowing', 'dolphins_grace'].includes(e[0]));
    return [
      field('Effect', el('select', { class: 'cmd-input', 'aria-label': 'Effect', onchange: (e) => { f.effect = e.target.value; save(); refresh(); } },
        el('optgroup', { label: 'Good' }, ...list.filter((e) => e[2]).map(([id, n]) => el('option', { value: id, selected: f.effect === id, text: n }))),
        el('optgroup', { label: 'Bad' }, ...list.filter((e) => !e[2]).map(([id, n]) => el('option', { value: id, selected: f.effect === id, text: n }))))),
      field('Give to', targetPick(f)),
      el('div', { class: 'cmd-grid2' },
        field('Level', el('input', { class: 'cmd-input', type: 'number', min: '1', max: '255', value: f.level, oninput: (e) => { f.level = e.target.value; save(); refresh(); } })),
        field('Seconds', el('input', { class: 'cmd-input', type: 'number', min: '1', value: f.seconds, disabled: f.infinite, oninput: (e) => { f.seconds = e.target.value; save(); refresh(); } }))),
      el('div', { class: 'cmd-checks' }, check(f, 'infinite', '♾️ Forever (until cleared or milk)', draw), check(f, 'hideParticles', 'Hide the particles')),
      el('button', { type: 'button', class: 'chip', text: '🥛 Clear all effects instead', onclick: () => showResult(effect({ ...f, version: st.version, clear: 'all' }), 'Clear effects') }),
    ];
  }

  // ---------- 🧭 Teleport ----------
  function tpTab() {
    const t = st.tp;
    return [
      field('Who goes', targetPick(t)),
      el('div', { class: 'cmd-grid3' }, ...['x', 'y', 'z'].map((k) => field(k.toUpperCase(), text(t, k, { inputmode: 'decimal', placeholder: '~', 'aria-label': k.toUpperCase() })))),
      field('To', select(t, 'dimension', [['', 'This dimension'], ['overworld', '🌍 The Overworld'], ['the_nether', '🔥 The Nether'], ['the_end', '🌌 The End']], 'Dimension')),
      field('Or to a player', text(t, 'to', { placeholder: 'their name', spellcheck: 'false' })),
      el('p', { class: 'small muted', text: '~ means "where they are now"; ~10 is 10 blocks on. WorldAtlas has your saved places\' coordinates, and converts Overworld ↔ Nether.' }),
    ];
  }

  // ---------- ⚙️ Game rules ----------
  function rulesTab() {
    const rows = GAMERULES.map((row, i) => {
      const [what, , , , type, def, note] = row; const val = st.rules[i] ?? def;
      const r = gamerule(row, val, st.version); const line = r.lines[0];
      const copy = el('button', { type: 'button', class: 'btn small-btn', text: '📋', 'aria-label': `Copy: ${what}`, disabled: !line, onclick: async () => { try { await navigator.clipboard.writeText(line); copy.textContent = '✓'; setTimeout(() => { copy.textContent = '📋'; }, 1200); } catch { /* select it */ } } });
      return el('div', { class: `cmd-rule${line ? '' : ' off'}` },
        el('div', { class: 'cmd-rule-top' }, el('strong', { text: what }),
          type === 'bool'
            ? el('label', { class: 'cmd-switch' }, el('input', { type: 'checkbox', role: 'switch', checked: !!val, 'aria-label': what, onchange: (e) => { st.rules[i] = e.target.checked; save(); draw(); } }), el('span', { class: 'small', text: val ? 'On' : 'Off' }))
            : el('input', { class: 'cmd-input cmd-short', type: 'number', min: '0', value: val, 'aria-label': what, onchange: (e) => { st.rules[i] = Number(e.target.value); save(); draw(); } })),
        line ? el('div', { class: 'cmd-rule-line' }, el('code', { class: 'cmd-code', text: line }), copy) : null,
        (() => { const n = [...r.notes, line ? note : ''].filter(Boolean); return n.length ? el('p', { class: 'small muted', text: n.join(' ') }) : null; })());
    });
    return [el('p', { class: 'small muted', text: 'Set each as you want it, then copy its command. Java 1.21.11 renamed every game rule (keepInventory is now keep_inventory): choose your version above.' }), ...rows];
  }

  // ---------- ⭐ Saved ----------
  function savedTab() {
    if (!st.saved.length) return [el('p', { class: 'muted', text: 'No saved commands yet. Build one, then ⭐ Save it to keep it here.' })];
    return st.saved.map((c, i) => el('div', { class: 'cmd-saved' },
      el('div', { class: 'cmd-rule-top' }, el('strong', { text: c.name }), el('span', { class: 'small muted', text: versionOf(c.version).name })),
      ...c.lines.map((line) => el('code', { class: 'cmd-code', text: line })),
      el('div', { class: 'row' },
        el('button', { type: 'button', class: 'btn small-btn', text: '📋 Copy', onclick: async (e) => { try { await navigator.clipboard.writeText(c.lines.join('\n')); e.target.textContent = '✓ Copied'; } catch { /* select it */ } } }),
        el('button', { type: 'button', class: 'btn ghost small-btn', text: '🗑 Delete', 'aria-label': `Delete ${c.name}`, onclick: () => { if (!window.confirm(`Delete "${c.name}"?`)) return; st.saved.splice(i, 1); save(); draw(); } }))));
  }

  // ---------- drawing ----------
  const BUILD = { give: [giveTab, giveCmd, 'Give'], summon: [summonTab, () => summon({ ...st.summon, version: st.version }), 'Summon'], effect: [effectTab, () => effect({ ...st.effect, version: st.version }), 'Effect'], tp: [tpTab, () => teleport({ ...st.tp, version: st.version }), 'Teleport'], rules: [rulesTab, null], saved: [savedTab, null] };
  function refresh() { const b = BUILD[st.tab]; if (b?.[1]) showResult(b[1](), `${b[2]} ${nameOfItem.get(st.give.item) ?? ''}`.trim()); else out.replaceChildren(); out.hidden = !b?.[1]; }
  function draw() {
    const b = BUILD[st.tab] ?? BUILD.give;
    root.replaceChildren(
      el('div', { class: 'cmd-top' },
        el('label', { class: 'cmd-version' }, el('span', { class: 'small muted', text: 'For' }), select(st, 'version', VERSIONS.map((x) => [x.id, x.name]), 'Edition and version', draw))),
      el('nav', { class: 'chips cmd-tabs', role: 'tablist', 'aria-label': 'Commands' }, ...TABS.map(([id, n]) => el('button', { type: 'button', role: 'tab', 'aria-selected': String(st.tab === id), class: `chip${st.tab === id ? ' active' : ''}`, text: n, onclick: () => { st.tab = id; save(); draw(); } }))),
      out, body);
    body.replaceChildren(...b[0]().filter(Boolean));
    refresh();
  }
  draw();
}
