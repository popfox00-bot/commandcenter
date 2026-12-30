// The Computer (Machines): a desktop of apps in the game's own menus, powered like the other machines (a Generator with
// a charged Battery, against it or along Power Cables). Everything is in the world, nothing online: a Wiki of every
// add-on and of Minecraft, a Recipe Book, eight games, Mail between players, Notes, a To-Do list, a Calculator,
// Waypoints with a guide trail, the Machine Manager, Music, a Clock, World Info, a Timer, a Terminal and Settings.
// The Phone carries most of them, on a battery of its own (charged at a Battery), with a Camera, Photos and teleporting
// to waypoints and photos. Photos, notes, waypoints, mail and scores are the player's own: the same on both.
import { UI, iconOf } from './cc-guide.js'; // (the shared menu style)
import { world, system, EquipmentSlot } from '@minecraft/server';
import { ActionFormData, ModalFormData } from '@minecraft/server-ui';
import { GUIDES, PAGES, RECIPES, NAMES } from './library.js';
import * as G from './games.js';

const NS = 'machines';
const K = (s) => `${NS}:${s}`;
const say = (p, t) => { try { p.onScreenDisplay.setActionBar(t); } catch { /* gone */ } };
const sound = (p, s, pitch = 1) => { try { p.playSound(s, { pitch }); } catch { /* gone */ } };
const fmt = (n) => Math.floor(n).toLocaleString('en-US');
const pj = (p, key, d) => { try { return JSON.parse(p.getDynamicProperty(K(key)) ?? 'null') ?? d; } catch { return d; } };
const setPj = (p, key, v) => { try { p.setDynamicProperty(K(key), JSON.stringify(v)); } catch { /* full */ } if (key === 'pc_wps' || key === 'pc_photos') tellPlaces(p); };
// (Places for the Minimap pack, if it's there: a player's waypoints and photos, all told again whenever they change.)
const told = new Map(); // player name → Set of ids
export function tellPlaces(p) {
  const now = new Map(); const id = (kind, v) => `${kind}:${p.name}:${v.x},${v.y},${v.z}:${v.name ?? v.caption ?? ''}`;
  for (const w of pj(p, 'pc_wps', [])) now.set(id('wp', w), { type: 'waypoint', name: w.name, x: w.x, y: w.y, z: w.z, dim: w.dim });
  for (const ph of pj(p, 'pc_photos', [])) now.set(id('photo', ph), { type: 'photo', name: ph.caption ?? 'Photo', x: ph.x, y: ph.y, z: ph.z, dim: ph.dim });
  for (const [k, pl] of now) { try { system.sendScriptEvent('cc:place', JSON.stringify({ id: k, source: 'Machines', owner: p.name, ...pl })); } catch { /* none */ } }
  const before = told.get(p.name) ?? new Set(); for (const k of before) if (!now.has(k)) { try { system.sendScriptEvent('cc:place_remove', JSON.stringify({ id: k })); } catch { /* none */ } }
  told.set(p.name, new Set(now.keys()));
}
system.afterEvents.scriptEventReceive.subscribe(({ id }) => { if (id === 'cc:places_request') for (const p of world.getAllPlayers()) tellPlaces(p); });
const wj = (key, d) => { try { return JSON.parse(world.getDynamicProperty(K(key)) ?? 'null') ?? d; } catch { return d; } };
const setWj = (key, v) => { try { world.setDynamicProperty(K(key), JSON.stringify(v)); } catch { /* full */ } };
const show = (form, p) => form.show(p).catch(() => ({ canceled: true }));
const ICON = (id) => `textures/machines/apps/${id}`;
const nice = (id) => NAMES[id] ?? id.replace(/^minecraft:/, '').split('_').map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w)).join(' ');
const THEMES = [['Blue', '§9'], ['Green', '§2'], ['Purple', '§5'], ['Red', '§c'], ['Gold', '§6'], ['Aqua', '§3'], ['Grey', '§8']];
const when = (ms) => { const d = new Date(ms); return `${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

export const APPS = [
  ['wiki', 'Wiki'], ['recipes', 'Recipe Book'], ['games', 'Games'], ['mail', 'Mail'], ['network', 'Network Storage'], ['photos', 'Photos'], ['notes', 'Notes'], ['todo', 'To-Do'],
  ['calc', 'Calculator'], ['waypoints', 'Waypoints'], ['machines', 'Machine Manager'], ['music', 'Music'], ['clock', 'Clock & World'],
  ['timer', 'Timer'], ['terminal', 'Terminal'], ['settings', 'Settings'],
];
export const PHONE_APPS = [
  ['camera', 'Camera'], ['photos', 'Photos'], ['waypoints', 'Waypoints & Teleport'], ['mail', 'Mail'], ['notes', 'Notes'], ['todo', 'To-Do'],
  ['calc', 'Calculator'], ['clock', 'Clock & World'], ['music', 'Music'], ['games', 'Games'], ['wiki', 'Wiki'], ['recipes', 'Recipe Book'],
  ['machines', 'Machine Manager'], ['network', 'Network Storage'], ['timer', 'Timer'], ['phoneSettings', 'Settings'],
];
export const PHONE_MAX = 1000;
/** Teleporting's cost in phone charge: by distance in the same dimension (20 to 200), 250 to another. */
export const teleportCost = (from, to, sameDim) => (sameDim ? Math.min(200, 20 + Math.floor(Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z) / 10)) : 250);

/** Using a computer: power, the lock, then the desktop. api: { siteOf, saveSite, powerAt, usePower } */
export async function openComputer(p, dim, at, api) {
  const site = api.siteOf(dim, at);
  if (!site.owner) { site.owner = p.name; site.name ??= `${p.name}'s Computer`; api.saveSite(dim, at, site); }
  const pw = api.powerAt(dim, at);
  if (!pw.gens.length) { say(p, '§cThe screen is dark: no power. Join it to a Generator with Power Cables (or put one against it)'); return; }
  if (!pw.keys.length || pw.have < 1) { say(p, '§cThe screen is dark: the Generator needs a charged Battery'); return; }
  if (site.pin && site.owner !== p.name) {
    const r = await show(new ModalFormData().title(`${site.name}: locked`).textField('PIN', 'The owner\'s PIN', { defaultValue: '' }).submitButton('Unlock'), p);
    if (r.canceled) return; if (String(r.formValues[0]).trim() !== site.pin) { say(p, '§cWrong PIN'); sound(p, 'note.bass', 0.6); return; }
  }
  // (Known players, for Mail.)
  const known = wj('pc_names', []); if (!known.includes(p.name)) { known.push(p.name); setWj('pc_names', known.slice(-200)); }
  sound(p, 'random.orb', 1.4);
  const ctx = {
    p, dim, at, api, device: 'computer', apps: APPS,
    title: () => { const st = api.siteOf(dim, at); return `${st.theme ?? '§9'}■ §r${st.name}`; },
    status: () => { const have = api.powerAt(dim, at).have; return `Power: ${have > 0 ? '§a' : '§c'}${fmt(have)}`; },
    spend: (n) => api.usePower(dim, at, n, p),
  };
  return desktop(ctx);
}
// ---------- the phone: its charge is on the item (a dynamic property), shown in its description ----------
const phoneOf = (p) => { try { const it = p.getComponent('minecraft:equippable')?.getEquipment(EquipmentSlot.Mainhand); return it?.typeId === `${NS}:phone` ? it : undefined; } catch { return undefined; } };
export const phoneCharge = (it) => Number(it?.getDynamicProperty(K('charge')) ?? 0);
/** Sets the held phone's charge (and its description). → false if it isn't held. */
export function setPhoneCharge(p, n, it = phoneOf(p)) {
  if (!it) return false; const v = Math.max(0, Math.min(PHONE_MAX, Math.round(n)));
  it.setDynamicProperty(K('charge'), v); it.setLore([`§7Battery: ${v >= 300 ? '§a' : v >= 100 ? '§e' : '§c'}${Math.round((v / PHONE_MAX) * 100)}%§r`, '§8Use it to open; use it on a Battery to charge']);
  try { p.getComponent('minecraft:equippable').setEquipment(EquipmentSlot.Mainhand, it); } catch { return false; }
  return true;
}
/** Using a phone: its home screen, if it has charge. */
export async function openPhone(p, api) {
  const it = phoneOf(p); if (!it) return undefined;
  if (phoneCharge(it) < 1) { say(p, '§cThe phone is flat: use it on a charged Battery (Machines) to charge it'); return undefined; }
  const known = wj('pc_names', []); if (!known.includes(p.name)) { known.push(p.name); setWj('pc_names', known.slice(-200)); }
  sound(p, 'random.orb', 1.8);
  const ctx = {
    p, dim: p.dimension, at: null, api, device: 'phone', apps: PHONE_APPS,
    title: () => `${pj(p, 'phone', {}).theme ?? '§8'}▮ §r${pj(p, 'phone', {}).name ?? `${p.name}'s Phone`}`,
    status: () => { const c = phoneCharge(phoneOf(p)); return `Battery: ${c >= 300 ? '§a' : c >= 100 ? '§e' : '§c'}${Math.round((c / PHONE_MAX) * 100)}%`; },
    spend: (n) => { const ph = phoneOf(p); const c = phoneCharge(ph); if (!ph) { say(p, '§cHold the phone'); return false; } if (c < n) { say(p, `§cNot enough battery (${n} needed): charge it at a Battery`); return false; } return setPhoneCharge(p, c - n, ph); },
  };
  return desktop(ctx);
}

function desktop(ctx) {
  const { p } = ctx; const c = G.clockTime(world.getTimeOfDay()); const unread = (wj('mail', {})[p.name] ?? []).filter((m) => !m.read).length;
  // (The desktop: its apps as tiles, like a real one; the time and status above them.)
  const form = new ActionFormData().title(`${UI.tiles}${ctx.title()}`)
    .body(`§l${c.text}§r · Day ${world.getDay()} · ${c.part}\n§7${ctx.status()}§7 · Signed in: §f${p.name}${unread ? ` §7· §e${unread} new mail` : ''}`);
  for (const [id, label] of ctx.apps) form.button(id === 'mail' && unread ? `${label} §e(${unread})` : label, ICON(id === 'phoneSettings' ? 'settings' : id));
  return show(form, p).then((r) => {
    if (r.canceled || r.selection == null) { sound(p, 'random.click', 0.7); return undefined; }
    const app = ctx.apps[r.selection][0];
    // (Online apps need WiFi: a powered Modem within 100 blocks.)
    if (ONLINE.includes(app) && ctx.api.wifiAt && !ctx.api.wifiAt(p.dimension, p.location)) { say(p, '§cNo WiFi: put a Modem with power within 100 blocks'); sound(p, 'note.bass', 0.6); return desktop(ctx); }
    if (!ctx.spend(1)) return undefined; // (each app opened takes a little power)
    sound(p, 'random.click', 1.5);
    return APP[ctx.apps[r.selection][0]](ctx);
  });
}
const back = (ctx) => desktop(ctx);
/** Teleporting (the phone): to a spot, for charge; a moment's cooldown. */
const lastJump = new Map();
export function teleport(ctx, to, cost) {
  const { p } = ctx; const now = system.currentTick;
  if ((lastJump.get(p.id) ?? -999) > now - 100) { say(p, '§7The phone is cooling down: a few seconds between teleports'); return false; }
  if (!ctx.spend(cost)) return false;
  const dim = world.getDimension(to.dim) ?? p.dimension;
  try { p.dimension.spawnParticle('minecraft:huge_explosion_emitter', p.location); } catch { /* unloaded */ }
  try { p.teleport({ x: to.x + 0.5, y: to.y, z: to.z + 0.5 }, { dimension: dim }); } catch { say(p, '§cCouldn\'t teleport there'); return false; }
  lastJump.set(p.id, now); sound(p, 'mob.endermen.portal', 1.2); say(p, `§5Teleported to ${to.name ?? `${to.x}, ${to.y}, ${to.z}`}`);
  return true;
}
/** A page of text with Back (and other buttons): → the chosen index (Back is -1). */
async function page(p, title, body, buttons = []) {
  const f = new ActionFormData().title(`${UI.cards}${title}`).body(body); for (const [b, ic] of buttons.map((x) => (Array.isArray(x) ? x : [x]))) f.button(b, ic); f.button('§7← Back\n§8to the desktop', iconOf('minecraft:barrier'));
  const r = await show(f, p); if (r.canceled || r.selection == null) return null; return r.selection === buttons.length ? -1 : r.selection;
}
/** A list to choose from: → index, -1 for Back, null if closed. */
const choose = (p, title, items, body = '') => page(p, title, body, items);

const ONLINE = ['mail', 'machines', 'network'];
const APP = {
  // ---------- Network Storage: IT Chests found by serial number, kept, their contents seen from anywhere with WiFi ----------
  async network(ctx) {
    const { p, api } = ctx;
    for (;;) {
      const mine = pj(p, 'pc_network', []); const reg = api.itChests?.() ?? {};
      const i = await choose(p, 'Network Storage', [['Add an IT Chest by serial', ICON('search')], ['Find an item in them all', ICON('search')], ...mine.map((sn) => [`${sn}${reg[sn] ? `\n§8${reg[sn].x}, ${reg[sn].y}, ${reg[sn].z}` : '\n§coffline'}`, ICON('network')])], mine.length ? `${mine.length} IT Chest${mine.length === 1 ? '' : 's'} on your network.` : 'Give an IT Chest a serial number (sneak and use it), then add it here.');
      if (i === null) return; if (i === -1) return back(ctx);
      if (i === 0) {
        const r = await show(new ModalFormData().title('Add an IT Chest').textField('Serial number', 'e.g. MINE-01', { defaultValue: '' }).submitButton('Search'), p); if (r.canceled) continue;
        const sn = String(r.formValues[0]).trim().toUpperCase(); if (!reg[sn]) { say(p, `§cNo IT Chest has serial ${sn}`); continue; }
        if (!mine.includes(sn)) { mine.push(sn); setPj(p, 'pc_network', mine); } say(p, `§aIT Chest ${sn} is on your network`); continue;
      }
      if (i === 1) {
        const r = await show(new ModalFormData().title('Find an item').textField('Item', 'e.g. diamond', { defaultValue: '' }).submitButton('Find'), p); if (r.canceled) continue;
        const q = String(r.formValues[0]).trim().toLowerCase(); const hits = [];
        for (const sn of mine) for (const it of api.itContents?.(sn) ?? []) if (nice(it.typeId).toLowerCase().includes(q) || it.typeId.includes(q.replace(/ /g, '_'))) hits.push(`${nice(it.typeId)} ×${it.amount} §8in ${sn}`);
        if ((await page(p, `"${q}"`, hits.length ? hits.join('\n') : '§7Not in any of your IT Chests (or they aren\'t loaded).')) === null) return; continue;
      }
      const sn = mine[i - 2]; const items = api.itContents?.(sn);
      const a = await page(p, `IT Chest ${sn}`, items === null ? '§7Out of reach: its chest isn\'t loaded, or it\'s gone.' : items.length ? items.map((it) => `${nice(it.typeId)} ×${it.amount}`).join('\n') : '§7Empty.', ['§cRemove from the network']);
      if (a === null) return; if (a === 0) setPj(p, 'pc_network', mine.filter((x) => x !== sn));
    }
  },
  // ---------- the Camera (phone): a photo of where you are and what you see ----------
  async camera(ctx) { return takePhoto(ctx); },
  // ---------- Photos: the same on the phone and the computer ----------
  async photos(ctx) { return photosApp(ctx); },
  // ---------- the phone's own settings ----------
  async phoneSettings(ctx) {
    const { p } = ctx; const cur = pj(p, 'phone', {});
    const r = await show(new ModalFormData().title('Phone settings').label(`${ctx.status()}\n§7Charge it by using it on a Battery (Machines). Each app opened takes 1; teleporting 20 to 250.`).textField('Phone name', 'A name', { defaultValue: cur.name ?? `${p.name}'s Phone` }).dropdown('Colour', THEMES.map(([n]) => n), { defaultValueIndex: Math.max(0, THEMES.findIndex(([, c]) => c === (cur.theme ?? '§8'))) }).submitButton('Save'), p);
    if (r.canceled) return back(ctx); const [name, theme] = r.formValues.filter((v) => v !== undefined);
    setPj(p, 'phone', { name: String(name).trim().slice(0, 32) || cur.name, theme: THEMES[Number(theme)]?.[1] }); say(p, '§7Saved'); return back(ctx);
  },
  // ---------- the Wiki: every add-on's guide, the Minecraft Wiki pages, and search ----------
  async wiki(ctx) {
    const { p } = ctx;
    for (;;) {
      const i = await choose(p, 'Wiki', [['Mod packs (Command Center add-ons)', ICON('wiki')], ['Minecraft', ICON('grass')], ['Search', ICON('search')]], 'Guides to every Command Center add-on, and the Minecraft Wiki\'s pages in short.');
      if (i === null) return; if (i === -1) return back(ctx);
      if (i === 0) { if ((await packGuides(p)) === null) return; }
      if (i === 1) { if ((await mcPages(p)) === null) return; }
      if (i === 2) { if ((await wikiSearch(p)) === null) return; }
    }
  },
  // ---------- the Recipe Book ----------
  async recipes(ctx) {
    const { p } = ctx;
    for (;;) {
      const i = await choose(p, 'Recipe Book', ['Find a crafting recipe', 'Mod pack recipes'], `${Object.keys(RECIPES).length} crafting-table recipes from the game, and every add-on's own.`);
      if (i === null) return; if (i === -1) return back(ctx);
      if (i === 0) {
        const r = await show(new ModalFormData().title('Find a recipe').textField('Item', 'e.g. piston, bed, beacon', { defaultValue: '' }).submitButton('Find'), p);
        if (r.canceled) continue; const q = String(r.formValues[0]).trim().toLowerCase(); if (!q) continue;
        const hits = Object.keys(RECIPES).filter((id) => id.replace(/_/g, ' ').includes(q) || nice(id).toLowerCase().includes(q)).slice(0, 40);
        if (!hits.length) { await page(p, 'Recipe Book', `§7Nothing found for "${q}".`); continue; }
        const k = await choose(p, `"${q}"`, hits.map((id) => nice(id)), `${hits.length}${hits.length === 40 ? '+' : ''} found`);
        if (k === null) return; if (k >= 0) { if ((await page(p, nice(hits[k]), recipeText(hits[k]))) === null) return; }
      } else {
        const g = await choose(p, 'Mod pack recipes', GUIDES.map((x) => x.title)); if (g === null) return; if (g < 0) continue;
        if ((await page(p, GUIDES[g].title, GUIDES[g].recipes.map(([w, h]) => `§l${w}§r\n${h}`).join('\n\n'))) === null) return;
      }
    }
  },
  // ---------- Games ----------
  async games(ctx) {
    const { p } = ctx;
    const list = [['2048', game2048], ['Tic-Tac-Toe', gameTTT], ['Minesweeper', gameMines], ['Blackjack', gameBlackjack], ['Hangman', gameHangman], ['Minecraft Trivia', gameTrivia], ['Higher or Lower', gameHigher], ['Rock, Paper, Scissors', gameRPS]];
    for (;;) {
      const s = pj(p, 'pc_scores', {});
      const body = `§lYour scores§r\n2048 best: ${s.best2048 ?? 0} · Tic-Tac-Toe: ${s.tttW ?? 0} won, ${s.tttL ?? 0} lost, ${s.tttD ?? 0} drawn\nMinesweeper wins: ${s.mines ?? 0} · Blackjack chips: ${s.chips ?? 100}\nHangman: ${s.hang ?? 0} words · Trivia best: ${s.trivia ?? 0}/10 · Higher or Lower streak: ${s.higher ?? 0} · RPS: ${s.rpsW ?? 0}–${s.rpsL ?? 0}`;
      const i = await choose(p, 'Games', list.map(([n]) => [n, ICON('games')]), body);
      if (i === null) return; if (i === -1) return back(ctx);
      if ((await list[i][1](p)) === null) return;
    }
  },
  // ---------- Mail: messages between the players of this world ----------
  async mail(ctx) {
    const { p } = ctx;
    for (;;) {
      const box = (wj('mail', {})[p.name] ?? []);
      const i = await choose(p, 'Mail', ['Write a message', ...box.slice().reverse().map((m) => `${m.read ? '§7' : '§e● §r'}${m.from}: ${m.text.slice(0, 28)}${m.text.length > 28 ? '…' : ''}\n§8${when(m.at)}`)], box.length ? `${box.length} message${box.length === 1 ? '' : 's'}` : 'No messages yet.');
      if (i === null) return; if (i === -1) return back(ctx);
      if (i === 0) { await compose(p); continue; }
      const idx = box.length - i; const m = box[idx];
      const all = wj('mail', {}); if (all[p.name]?.[idx]) { all[p.name][idx].read = true; setWj('mail', all); }
      const a = await page(p, `From ${m.from}`, `§8${when(m.at)}§r\n\n${m.text}${m.photo ? `\n\n§lA photo: ${m.photo.caption}§r\n${photoText(m.photo)}` : ''}`, ['Reply', '§cDelete', ...(m.photo ? ['Save the photo to my Photos'] : [])]);
      if (a === null) return; if (a === 0) await compose(p, m.from);
      if (a === 1) { const w = wj('mail', {}); w[p.name] = (w[p.name] ?? []).filter((_, k) => k !== idx); setWj('mail', w); }
      if (a === 2) { const ph = pj(p, 'pc_photos', []); ph.unshift({ ...m.photo, from: m.from }); setPj(p, 'pc_photos', ph.slice(0, 60)); say(p, '§7Saved to your Photos'); }
    }
  },
  // ---------- Notes ----------
  async notes(ctx) {
    const { p } = ctx;
    for (;;) {
      const notes = pj(p, 'pc_notes', []);
      const i = await choose(p, 'Notes', ['New note', ...notes.map((n) => `${n.title || 'Untitled'}\n§8${when(n.at)}`)], notes.length ? '' : 'Nothing written yet.');
      if (i === null) return; if (i === -1) return back(ctx);
      const n = i === 0 ? { title: '', text: '', at: Date.now() } : notes[i - 1];
      if (i > 0) { const a = await page(p, n.title || 'Untitled', n.text || '§7(empty)', ['Edit', '§cDelete']); if (a === null) return; if (a === -1) continue; if (a === 1) { setPj(p, 'pc_notes', notes.filter((_, k) => k !== i - 1)); continue; } }
      const r = await show(new ModalFormData().title(i === 0 ? 'New note' : 'Edit note').textField('Title', 'A title', { defaultValue: n.title }).textField('Note', 'Write here…', { defaultValue: n.text }).submitButton('Save'), p);
      if (r.canceled) continue; const [title, text] = r.formValues.map(String);
      const list = pj(p, 'pc_notes', []); const entry = { title: title.slice(0, 60), text: text.slice(0, 2000), at: Date.now() };
      if (i === 0) list.unshift(entry); else list[i - 1] = entry; setPj(p, 'pc_notes', list.slice(0, 50)); say(p, '§7Note saved');
    }
  },
  // ---------- To-Do ----------
  async todo(ctx) {
    const { p } = ctx;
    for (;;) {
      const t = pj(p, 'pc_todo', []); const left = t.filter((x) => !x.done).length;
      const i = await choose(p, 'To-Do', ['Add a task', 'Clear finished', ...t.map((x) => `${x.done ? '§a✔ §7' : '§f☐ '}${x.text}`)], t.length ? `${left} to do, ${t.length - left} done. Tap one to tick it.` : 'Nothing to do yet.');
      if (i === null) return; if (i === -1) return back(ctx);
      if (i === 0) { const r = await show(new ModalFormData().title('Add a task').textField('Task', 'e.g. Find diamonds', { defaultValue: '' }).submitButton('Add'), p); if (!r.canceled && String(r.formValues[0]).trim()) { t.push({ text: String(r.formValues[0]).trim().slice(0, 80), done: false }); setPj(p, 'pc_todo', t.slice(-60)); } continue; }
      if (i === 1) { setPj(p, 'pc_todo', t.filter((x) => !x.done)); continue; }
      t[i - 2].done = !t[i - 2].done; setPj(p, 'pc_todo', t); if (t[i - 2].done) sound(p, 'random.orb');
    }
  },
  // ---------- Calculator ----------
  async calc(ctx) {
    const { p } = ctx; const hist = pj(p, 'pc_calc', []);
    for (;;) {
      const r = await show(new ModalFormData().title('Calculator').label(hist.length ? `§7${hist.slice(-6).join('\n')}` : '§7+  −  *  /  ^ (power)  % (remainder), brackets, sqrt( ), abs( ), round( ), sin( ) cos( ) tan( ) in degrees, log( ), ln( ), pi').textField('Sum', 'e.g. 64*27 or sqrt(2)', { defaultValue: '' }).submitButton('='), p);
      if (r.canceled) return back(ctx);
      const q = String(r.formValues.find((v) => typeof v === 'string') ?? '').trim(); if (!q) return back(ctx);
      let line; try { line = `${q} = §f${G.calculate(q)}`; } catch (e) { line = `${q}: §c${e.message}`; }
      hist.push(line); setPj(p, 'pc_calc', hist.slice(-20));
    }
  },
  // ---------- Waypoints ----------
  async waypoints(ctx) {
    const { p } = ctx;
    for (;;) {
      const wps = pj(p, 'pc_wps', []); const here = p.location; const dimId = p.dimension.id;
      const i = await choose(p, 'Waypoints', ['Save where I am', ...wps.map((w) => { const b = G.bearing(here, w); return `${w.name}\n§8${w.dim === dimId ? `${fmt(b.dist)} blocks ${b.dir}` : w.dim.replace('minecraft:', '')}`; })], `You: ${Math.floor(here.x)}, ${Math.floor(here.y)}, ${Math.floor(here.z)} (${dimId.replace('minecraft:', '')})`);
      if (i === null) return; if (i === -1) return back(ctx);
      if (i === 0) {
        const r = await show(new ModalFormData().title('Save where I am').textField('Name', 'e.g. Home, Mine, Village', { defaultValue: '' }).submitButton('Save'), p);
        if (!r.canceled) { wps.push({ name: String(r.formValues[0]).trim().slice(0, 30) || `Spot ${wps.length + 1}`, x: Math.floor(here.x), y: Math.floor(here.y), z: Math.floor(here.z), dim: dimId }); setPj(p, 'pc_wps', wps.slice(-40)); say(p, '§7Waypoint saved'); }
        continue;
      }
      const w = wps[i - 1]; const b = G.bearing(here, w); const n = G.netherSpot(w, w.dim !== 'minecraft:nether');
      const phone = ctx.device === 'phone'; const cost = teleportCost(here, w, w.dim === dimId);
      const a = await page(p, w.name, `${w.x}, ${w.y}, ${w.z} (${w.dim.replace('minecraft:', '')})\n${w.dim === dimId ? `${fmt(b.dist)} blocks ${b.dir} of you` : 'In another dimension'}\n\n§7The same spot in the ${w.dim === 'minecraft:nether' ? 'Overworld' : 'Nether'}: ${n.x}, ${n.y}, ${n.z}`, ['Show me the way (a trail for 20 seconds)', '§cDelete', ...(phone ? [`§5Teleport there (${cost} battery)`] : [])]);
      if (a === null) return;
      if (a === 0) { if (w.dim !== dimId) say(p, '§7That waypoint is in another dimension'); else { trail(p, w); return; } }
      if (a === 1) setPj(p, 'pc_wps', wps.filter((_, k) => k !== i - 1));
      if (a === 2) { teleport(ctx, w, cost); return; }
    }
  },
  // ---------- the Machine Manager ----------
  async machines(ctx) {
    const { p, api } = ctx;
    for (;;) {
      const all = api.allSites(); const c = api.charges(); const mineDim = p.dimension.id;
      const list = Object.entries(all).filter(([k]) => k.startsWith(`${mineDim}:`));
      const kinds = (kind) => list.filter(([, v]) => v.kind === kind);
      const bats = Object.entries(c).filter(([k]) => k.startsWith(`${mineDim}:`)); const total = bats.reduce((a, [, v]) => a + v, 0);
      const items = []; const acts = [];
      for (const [k, v] of kinds('machines:quarry')) { items.push(`Quarry at ${k.split(':').pop()}\n§8${v.on ? '§adigging' : v.finished ? 'finished' : 'stopped'}§8 · ${fmt(v.mined ?? 0)} mined`); acts.push(() => { api.patchSite(k, (s) => { s.on = !s.on; }); say(p, `§7Quarry ${api.allSites()[k]?.on ? 'started' : 'stopped'}`); }); }
      for (const [k, v] of kinds('machines:auto_smelter')) { items.push(`Auto-Smelter at ${k.split(':').pop()}\n§8${v.input ? `${v.input.n} ${nice(v.input.type)} to go` : 'idle'}${v.output?.n ? ` · ${v.output.n} ready` : ''}`); acts.push(null); }
      for (const [k, v] of kinds('machines:mob_collector')) { items.push(`Mob Farm Collector at ${k.split(':').pop()}\n§8${v.xp ?? 0} experience kept · ${v.animals ? 'monsters and animals' : 'monsters only'}`); acts.push(null); }
      const body = `§lPower in this dimension§r\n${bats.length} batter${bats.length === 1 ? 'y' : 'ies'}: ${fmt(total)} power\n${bats.map(([k, v]) => `• ${k.split(':').pop()}: ${fmt(v)}`).slice(0, 12).join('\n')}\n\n§7Tap a quarry to start or stop it from here.`;
      const i = await choose(p, 'Machine Manager', items, body);
      if (i === null) return; if (i === -1) return back(ctx);
      acts[i]?.();
    }
  },
  // ---------- Music ----------
  async music(ctx) {
    const { p } = ctx;
    const discs = ['13', 'cat', 'blocks', 'chirp', 'far', 'mall', 'mellohi', 'stal', 'strad', 'ward', '11', 'wait', 'otherside', 'pigstep', '5', 'relic', 'creator', 'creator_music_box', 'precipice', 'tears', 'lava_chicken'];
    const tracks = [['The game\'s music (Overworld)', 'music.overworld'], ['Creative', 'music.game.creative'], ['Nether', 'music.game.nether'], ['The End', 'music.game.end'], ['Menu', 'music.menu'], ['Underwater', 'music.game.water']];
    for (;;) {
      const i = await choose(p, 'Music', ['§c■ Stop', ...tracks.map(([n]) => n), ...discs.map((d) => `Disc: ${d}`)], 'Plays for you only.');
      if (i === null) return; if (i === -1) return back(ctx);
      try {
        if (i === 0) { p.stopMusic(); say(p, '§7Music stopped'); }
        else if (i <= tracks.length) { p.playMusic(tracks[i - 1][1], { fade: 1, loop: true }); say(p, `§7Playing: ${tracks[i - 1][0]}`); }
        else { const d = discs[i - 1 - tracks.length]; p.playMusic(`record.${d}`, { fade: 0.5 }); say(p, `§7Playing: ${d}`); }
      } catch { say(p, '§cCouldn\'t play that'); }
    }
  },
  // ---------- Clock & World ----------
  async clock(ctx) {
    const { p } = ctx; const t = world.getTimeOfDay(); const c = G.clockTime(t); let moon = 0; try { moon = world.getMoonPhase(); } catch { /* none */ }
    const hp = p.getComponent('minecraft:health'); const l = p.location; const n = G.netherSpot(l, p.dimension.id !== 'minecraft:nether');
    const others = world.getAllPlayers().filter((o) => o.name !== p.name);
    const body = [
      `§l${c.text}§r · ${c.part} · Day ${world.getDay()}`, `Moon: ${G.MOON[moon] ?? '?'} · ${c.canSleep ? '§aYou can sleep now' : '§7Too early to sleep'}`,
      '', `§lYou§r`, `Position: ${Math.floor(l.x)}, ${Math.floor(l.y)}, ${Math.floor(l.z)} (${p.dimension.id.replace('minecraft:', '')})`,
      `${p.dimension.id === 'minecraft:nether' ? 'Overworld' : 'Nether'} equivalent: ${n.x}, ${n.y}, ${n.z}`,
      `Health: ${hp ? `${Math.ceil(hp.currentValue)}/${hp.effectiveMax}` : '?'} · Level ${p.level ?? 0}`,
      '', `§lPlayers in this world (${others.length + 1})§r`, ...[p, ...others].map((o) => `• ${o.name}${o === p ? ' (you)' : ''}`),
    ].join('\n');
    const a = await page(p, 'Clock & World', body, ['Refresh']); if (a === 0) return APP.clock(ctx); if (a === -1) return back(ctx); return undefined;
  },
  // ---------- Timer ----------
  async timer(ctx) {
    const { p } = ctx;
    const r = await show(new ModalFormData().title('Timer').slider('Minutes', 1, 60, { valueStep: 1, defaultValue: 5 }).textField('Remind me to…', 'e.g. check the furnace', { defaultValue: '' }).submitButton('Start'), p);
    if (r.canceled) return back(ctx);
    const [mins, what] = r.formValues; const label = String(what).trim() || 'Time\'s up';
    system.runTimeout(() => { if (!p.isValid) return; say(p, `§e⏰ ${label}`); try { p.sendMessage(`§e[Computer] ⏰ ${label}`); } catch { /* gone */ } sound(p, 'note.pling', 1.2); system.runTimeout(() => sound(p, 'note.pling', 1.5), 6); }, Number(mins) * 1200);
    say(p, `§7Timer set: ${mins} minute${mins === 1 ? '' : 's'}`); return back(ctx);
  },
  // ---------- Terminal ----------
  async terminal(ctx) {
    const { p } = ctx; const out = ['§aCommand Center OS', '§7Type help for commands.'];
    for (;;) {
      const r = await show(new ModalFormData().title('Terminal').label(out.slice(-14).join('\n')).textField('>', 'help', { defaultValue: '' }).submitButton('Run'), p);
      if (r.canceled) return back(ctx);
      const line = String(r.formValues.find((v) => typeof v === 'string') ?? '').trim(); if (!line) continue;
      out.push(`§7> ${line}`); if (line === 'exit') return back(ctx); if (line === 'clear') { out.length = 0; continue; }
      out.push(...terminal(p, line).map((x) => `§f${x}`));
    }
  },
  // ---------- Settings ----------
  async settings(ctx) {
    const { p, dim, at, api } = ctx; const site = api.siteOf(dim, at); const mine = site.owner === p.name;
    const r = await show(new ModalFormData().title('Settings')
      .label(`Owner: ${site.owner}${mine ? ' (you)' : ''}\n§7Each app opened takes 1 power.`)
      .textField('Computer name', 'A name', { defaultValue: site.name })
      .dropdown('Colour', THEMES.map(([n]) => n), { defaultValueIndex: Math.max(0, THEMES.findIndex(([, c]) => c === (site.theme ?? '§9'))) })
      .textField(mine ? 'PIN lock (blank for none: only you skip it)' : 'PIN lock (only the owner can change it)', '4 digits', { defaultValue: mine ? site.pin ?? '' : '' })
      .submitButton('Save'), p);
    if (r.canceled) return back(ctx);
    const [name, theme, pin] = r.formValues.filter((v) => v !== undefined);
    const s = api.siteOf(dim, at); s.name = String(name).trim().slice(0, 32) || s.name; s.theme = THEMES[Number(theme)]?.[1] ?? s.theme;
    if (mine) { const pn = String(pin).trim(); s.pin = pn ? pn.slice(0, 8) : undefined; }
    api.saveSite(dim, at, s); say(p, '§7Settings saved'); return back(ctx);
  },
};

// ---------- the Wiki's pages ----------
async function packGuides(p) {
  for (;;) {
    const g = await choose(p, 'Mod packs', GUIDES.map((x) => [x.title, ICON('wiki')]), 'Every Command Center add-on: what it does, its recipes, how to use it.'); if (g === null) return null; if (g < 0) return -1;
    const x = GUIDES[g];
    for (;;) {
      const parts = ['How to use', 'Recipes', 'Install', ...(x.tables ? [x.tablesTitle ?? 'Tiers and stats'] : [])];
      const s = await choose(p, x.title, parts, x.blurb); if (s === null) return null; if (s < 0) break;
      const text = s === 0 ? x.howTo.map((t) => `• ${t}`).join('\n\n') : s === 1 ? x.recipes.map(([w, h]) => `§l${w}§r\n${h}`).join('\n\n') : s === 2 ? x.install.map((t, k) => `${k + 1}. ${t}`).join('\n')
        : x.tables.map((t) => `§l${t.title}§r\n${t.rows.map((r) => `§6${r[0]}§r\n${r.slice(1).map((v, i) => `${t.head[i + 1]}: ${v}`).join('\n')}`).join('\n\n')}`).join('\n\n');
      if ((await page(p, `${x.title}: ${parts[s]}`, text)) === null) return null;
    }
  }
}
async function mcPages(p) {
  const groups = [...new Set(PAGES.map((x) => x.group))];
  for (;;) {
    const g = await choose(p, 'Minecraft', groups, 'The Minecraft Wiki, in short.'); if (g === null) return null; if (g < 0) return -1;
    const pages = PAGES.filter((x) => x.group === groups[g]);
    for (;;) {
      const k = await choose(p, groups[g], pages.map((x) => x.title)); if (k === null) return null; if (k < 0) break;
      const pg = pages[k];
      const r = await page(p, pg.title, `${pg.blurb}\n\n${pg.sections.map((s) => `§l${s.title}§r\n${s.text}`).join('\n\n')}`); if (r === null) return null;
    }
  }
}
async function wikiSearch(p) {
  const r = await show(new ModalFormData().title('Search the Wiki').textField('Search for', 'e.g. quarry, brewing, backpack', { defaultValue: '' }).submitButton('Search'), p);
  if (r.canceled) return -1; const q = String(r.formValues[0]).trim().toLowerCase(); if (!q) return -1;
  const hits = [];
  for (const x of GUIDES) for (const t of [...x.howTo, ...x.recipes.map(([w, h]) => `${w}: ${h}`)]) if (t.toLowerCase().includes(q)) hits.push([`${x.title}`, t]);
  for (const pg of PAGES) for (const s of pg.sections) if (`${pg.title} ${s.title} ${s.text}`.toLowerCase().includes(q)) hits.push([`${pg.title}: ${s.title}`, s.text]);
  if (!hits.length) return page(p, 'Search', `§7Nothing found for "${q}".`);
  for (;;) {
    const k = await choose(p, `"${q}"`, hits.slice(0, 40).map(([t, x]) => `${t}\n§8${x.slice(0, 40)}…`), `${hits.length} found`); if (k === null) return null; if (k < 0) return -1;
    if ((await page(p, hits[k][0], hits[k][1])) === null) return null;
  }
}
function recipeText(id) {
  const [count, grid, loose] = RECIPES[id];
  if (grid) {
    const names = [...new Set(grid.flat().filter(Boolean))]; const key = Object.fromEntries(names.map((n, i) => [n, String.fromCharCode(65 + i)]));
    const rows = grid.map((row) => `  ${[0, 1, 2].map((c) => (row[c] ? `§e${key[row[c]]}§r` : '§8·§r')).join('  ')}`).join('\n');
    return `Makes ${count}\n\n${rows}\n\n${names.map((n) => `§e${key[n]}§r = ${nice(n)}`).join('\n')}`;
  }
  return `Makes ${count}\n\nAnywhere in the grid:\n${(loose ?? []).map((n) => `• ${nice(n)}`).join('\n')}`;
}
async function compose(p, to, photo) {
  const names = wj('pc_names', []).filter((n) => n !== p.name); for (const o of world.getAllPlayers()) if (o.name !== p.name && !names.includes(o.name)) names.push(o.name);
  if (!names.length) { say(p, '§7No one else has used a computer in this world yet'); return; }
  const r = await show(new ModalFormData().title('Write a message').dropdown('To', names, { defaultValueIndex: Math.max(0, names.indexOf(to)) }).textField('Message', 'Write here…', { defaultValue: '' }).submitButton('Send'), p);
  if (r.canceled) return; const [who, text] = r.formValues; const msg = String(text).trim(); if (!msg) return;
  const all = wj('mail', {}); const name = names[Number(who)]; (all[name] ??= []).push({ from: p.name, text: msg.slice(0, 500), at: Date.now(), read: false, ...(photo ? { photo } : {}) }); all[name] = all[name].slice(-50); setWj('mail', all);
  say(p, `§7Sent to ${name}`); const o = world.getAllPlayers().find((x) => x.name === name); if (o) { say(o, `§e✉ New mail from ${p.name} (read it on a computer)`); sound(o, 'note.pling', 1.6); }
}
function trail(p, w) {
  let n = 0;
  const id = system.runInterval(() => {
    if (!p.isValid || ++n > 40) { system.clearRun(id); return; }
    const l = p.location; const dx = w.x + 0.5 - l.x; const dz = w.z + 0.5 - l.z; const d = Math.hypot(dx, dz) || 1;
    for (let k = 1; k <= Math.min(12, d); k++) { try { p.dimension.spawnParticle('minecraft:villager_happy', { x: l.x + (dx / d) * k, y: l.y + 0.3, z: l.z + (dz / d) * k }); } catch { /* unloaded */ } }
    say(p, `§a${w.name}: ${fmt(G.bearing(l, w).dist)} blocks ${G.bearing(l, w).dir}`);
  }, 10);
  say(p, `§aFollow the sparkles to ${w.name}`);
}
/** The Terminal's commands: → lines of output. */
export function terminal(p, line) {
  const [cmd, ...args] = line.split(/\s+/); const creative = (() => { try { return String(p.getGameMode()).toLowerCase() === 'creative'; } catch { return false; } })();
  const c = G.clockTime(world.getTimeOfDay());
  switch (cmd.toLowerCase()) {
    case 'help': return ['help, time, day, pos, players, whoami, roll [sides], calc <sum>, echo <text>, say <text>, clear, exit', creative ? 'Creative: time set day|noon|night|midnight, weather clear|rain|thunder' : '§7(Creative players also get time set and weather)'];
    case 'time': if (args[0] === 'set') { if (!creative) return ['§cOnly in Creative']; const v = { day: 1000, noon: 6000, night: 13000, midnight: 18000 }[args[1]]; if (v == null) return ['time set day|noon|night|midnight']; try { world.setTimeOfDay(v); } catch { return ['§cCouldn\'t']; } return [`Time set to ${args[1]}`]; } return [`${c.text} (${c.part}), tick ${world.getTimeOfDay()}`];
    case 'weather': { if (!creative) return ['§cOnly in Creative']; const w = { clear: 'clear', rain: 'rain', thunder: 'thunder' }[args[0]]; if (!w) return ['weather clear|rain|thunder']; try { p.dimension.runCommand(`weather ${w}`); } catch { return ['§cCouldn\'t']; } return [`Weather: ${w}`]; }
    case 'day': return [`Day ${world.getDay()}`];
    case 'pos': { const l = p.location; return [`${Math.floor(l.x)} ${Math.floor(l.y)} ${Math.floor(l.z)} in ${p.dimension.id.replace('minecraft:', '')}`]; }
    case 'players': return world.getAllPlayers().map((o) => `${o.name}`);
    case 'whoami': return [p.name];
    case 'roll': { const n = Math.max(2, Math.min(1000, Number(args[0]) || 6)); return [`🎲 ${1 + Math.floor(Math.random() * n)} (d${n})`]; }
    case 'calc': try { return [`= ${G.calculate(args.join(' '))}`]; } catch (e) { return [`§c${e.message}`]; }
    case 'echo': return [args.join(' ')];
    case 'say': { const t = args.join(' ').slice(0, 200); if (!t) return ['say <text>']; try { world.sendMessage(`§b[${p.name}'s computer]§r ${t}`); } catch { /* none */ } return ['Sent to chat']; }
    default: return [`§cUnknown command: ${cmd}§r (type help)`];
  }
}

// ---------- the games ----------
const score = (p, f) => { const s = pj(p, 'pc_scores', {}); f(s); setPj(p, 'pc_scores', s); return s; };
async function game2048(p) {
  let b = G.newBoard2048(); let pts = 0;
  for (;;) {
    const over = !G.canMove2048(b); const best = pj(p, 'pc_scores', {}).best2048 ?? 0;
    const i = await page(p, '2048', `Score: §e${pts}§r · Best: ${best}\n\n${G.render2048(b)}\n\n${over ? '§cNo moves left!' : b.includes(2048) ? '§a2048! Keep going…' : '§7Join tiles to reach 2048.'}`, over ? ['Play again'] : ['↑ Up', '↓ Down', '← Left', '→ Right', 'New game']);
    if (i === null) return null; if (i === -1) return -1;
    if (over || i === 4) { b = G.newBoard2048(); pts = 0; continue; }
    const m = G.move2048(b, ['up', 'down', 'left', 'right'][i]);
    if (m.moved) { b = G.addTile(m.board); pts += m.gained; if (m.gained) sound(p, 'random.orb', 1 + Math.min(1, m.gained / 512)); if (pts > best) score(p, (s) => { s.best2048 = pts; }); }
  }
}
async function gameTTT(p) {
  const lv = await choose(p, 'Tic-Tac-Toe', ['Easy', 'Hard (it never loses)'], 'You are X.'); if (lv === null) return null; if (lv < 0) return -1;
  let b = Array(9).fill(null);
  for (;;) {
    const w = G.tttWinner(b);
    const cells = b.map((v, i) => (v === 'X' ? '§9X' : v === 'O' ? '§cO' : `§8${i + 1}`));
    const grid = [0, 3, 6].map((r) => cells.slice(r, r + 3).join(' §7| ')).join('\n§7—+—+—\n');
    if (w) {
      score(p, (s) => { if (w === 'X') s.tttW = (s.tttW ?? 0) + 1; else if (w === 'O') s.tttL = (s.tttL ?? 0) + 1; else s.tttD = (s.tttD ?? 0) + 1; });
      const a = await page(p, 'Tic-Tac-Toe', `${grid}\n\n${w === 'X' ? '§aYou win!' : w === 'O' ? '§cThe computer wins.' : '§eA draw.'}`, ['Play again']); if (a === null) return null; if (a === 0) { b = Array(9).fill(null); continue; } return -1;
    }
    const free = b.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
    const i = await page(p, 'Tic-Tac-Toe', grid, free.map((k) => `Square ${k + 1}`)); if (i === null) return null; if (i === -1) return -1;
    b[free[i]] = 'X'; if (!G.tttWinner(b)) { const o = G.tttMove(b, lv === 0 ? 'easy' : 'hard'); if (o >= 0) b[o] = 'O'; }
  }
}
async function gameMines(p) {
  const lv = await choose(p, 'Minesweeper', ['Small (6 × 6, 5 mines)', 'Big (8 × 8, 10 mines)']); if (lv === null) return null; if (lv < 0) return -1;
  const [w, h, n] = lv === 0 ? [6, 6, 5] : [8, 8, 10]; let f = null;
  for (;;) {
    const view = f ? G.renderField(f) : G.renderField(G.newField(w, h, 0, 0, () => 0));
    if (f?.over) {
      if (f.won) score(p, (s) => { s.mines = (s.mines ?? 0) + 1; });
      const a = await page(p, 'Minesweeper', `${view}\n\n${f.won ? '§aCleared! Well done.' : '§cBoom!'}`, ['Play again']); if (a === null) return null; if (a === 0) { f = null; continue; } return -1;
    }
    const cols = [...Array(w).keys()].map((x) => String.fromCharCode(65 + x)); const rows = [...Array(h).keys()].map((y) => String(y + 1));
    const r = await show(new ModalFormData().title('Minesweeper').label(`${view}\n§7${f ? f.mines : n} mines. Pick a square.`).dropdown('Column', cols).dropdown('Row', rows).toggle('Flag it instead (or unflag)', { defaultValue: false }).submitButton('Go'), p);
    if (r.canceled) return -1;
    const vals = r.formValues.filter((v) => v !== undefined); const i = Number(vals[1]) * w + Number(vals[0]);
    if (!f) f = G.newField(w, h, n, i);
    if (vals[2]) { const c = f.cells[i]; if (!c.open) c.flag = !c.flag; } else { G.openCell(f, i); sound(p, f.over && !f.won ? 'random.explode' : 'random.click', 1.2); }
  }
}
async function gameBlackjack(p) {
  for (;;) {
    let chips = pj(p, 'pc_scores', {}).chips ?? 100;
    if (chips < 10) { chips = 100; score(p, (s) => { s.chips = 100; }); say(p, '§7Out of chips: here are 100 more'); }
    const bets = [10, 25, 50, 100].filter((x) => x <= chips);
    const bi = await choose(p, 'Blackjack', bets.map((x) => `Bet ${x}`), `Chips: §e${chips}§r\nGet closer to 21 than the dealer without going over. The dealer draws to 17. Blackjack pays 3 to 2.`); if (bi === null) return null; if (bi < 0) return -1;
    let stake = bets[bi]; const deck = G.newDeck(); const you = [deck.pop(), deck.pop()]; let dealer = [deck.pop(), deck.pop()];
    for (;;) {
      const v = G.handValue(you); if (v >= 21) break;
      const canDouble = you.length === 2 && stake * 2 <= chips;
      const a = await page(p, `Blackjack: bet ${stake}`, `Dealer: ${G.showHand(dealer, true)}\nYou: ${G.showHand(you)} (§e${v}§r)`, ['Hit', 'Stand', ...(canDouble ? ['Double down'] : [])]);
      if (a === null) return null; if (a === -1) return -1;
      if (a === 0) you.push(deck.pop()); else if (a === 1) break; else { stake *= 2; you.push(deck.pop()); break; }
    }
    if (G.handValue(you) <= 21) dealer = G.dealerPlays(dealer, deck);
    const res = G.blackjackResult(you, dealer); const won = res === 'blackjack' ? Math.floor(stake * 1.5) : res === 'win' ? stake : res === 'lose' ? -stake : 0;
    const s = score(p, (x) => { x.chips = (x.chips ?? 100) + won; });
    sound(p, won > 0 ? 'random.levelup' : won < 0 ? 'note.bass' : 'random.click');
    const a = await page(p, 'Blackjack', `Dealer: ${G.showHand(dealer)} (${G.handValue(dealer)})\nYou: ${G.showHand(you)} (${G.handValue(you)})\n\n${{ blackjack: '§aBlackjack!', win: '§aYou win', lose: '§cYou lose', push: '§eA push (bet back)' }[res]} ${won ? `(${won > 0 ? '+' : ''}${won})` : ''}\nChips: §e${s.chips}`, ['Deal again']);
    if (a === null) return null; if (a === -1) return -1;
  }
}
async function gameHangman(p) {
  const word = G.HANGMAN_WORDS[Math.floor(Math.random() * G.HANGMAN_WORDS.length)]; const guessed = [];
  for (;;) {
    const wrong = guessed.filter((g) => !word.includes(g)); const won = G.hangmanWon(word, guessed); const lost = G.hangmanLost(word, guessed);
    const body = `${G.GALLOWS[wrong.length]}\n\n§l${G.hangmanMask(word, won || lost ? [...word] : guessed)}§r\n\nWrong: ${wrong.join(' ').toUpperCase() || '—'} (${7 - wrong.length} left)`;
    if (won || lost) { if (won) score(p, (s) => { s.hang = (s.hang ?? 0) + 1; }); const a = await page(p, 'Hangman', `${body}\n\n${won ? '§aYou got it!' : `§cIt was ${word.toUpperCase()}.`}`, ['Another word']); if (a === null) return null; return a === 0 ? gameHangman(p) : -1; }
    const r = await show(new ModalFormData().title('Hangman').label(`${body}\n§7Minecraft words.`).textField('A letter (or the whole word)', 'a–z', { defaultValue: '' }).submitButton('Guess'), p);
    if (r.canceled) return -1; const g = String(r.formValues.find((v) => typeof v === 'string') ?? '').trim().toLowerCase(); if (!g) continue;
    if (g.length > 1) { if (g === word) guessed.push(...word); else guessed.push(...'!@#$%^&'.slice(0, 1)); } else if (/[a-z]/.test(g) && !guessed.includes(g)) guessed.push(g);
  }
}
async function gameTrivia(p) {
  const round = G.triviaRound(10); let right = 0;
  for (let k = 0; k < round.length; k++) {
    const q = round[k]; const i = await page(p, `Trivia ${k + 1}/10`, `${q.q}\n\n§7Score: ${right}`, q.answers); if (i === null) return null; if (i === -1) return -1;
    if (i === q.right) { right++; sound(p, 'random.orb', 1.3); say(p, '§aRight!'); } else { sound(p, 'note.bass', 0.7); say(p, `§cIt was: ${q.answers[q.right]}`); }
  }
  const s = score(p, (x) => { x.trivia = Math.max(x.trivia ?? 0, right); });
  const a = await page(p, 'Trivia', `You got §e${right}/10§r.\nBest: ${s.trivia}/10`, ['Play again']); if (a === null) return null; return a === 0 ? gameTrivia(p) : -1;
}
async function gameHigher(p) {
  let n = 1 + Math.floor(Math.random() * 100); let streak = 0;
  for (;;) {
    const i = await page(p, 'Higher or Lower', `The number is §e${n}§r (1–100).\nWill the next be higher or lower?\n\nStreak: ${streak} · Best: ${pj(p, 'pc_scores', {}).higher ?? 0}`, ['Higher', 'Lower']); if (i === null) return null; if (i === -1) return -1;
    const next = 1 + Math.floor(Math.random() * 100);
    if (G.higherRight(n, next, i === 0 ? 'higher' : 'lower')) { streak++; sound(p, 'random.orb', 1 + streak / 20); say(p, `§a${next}: right!`); score(p, (s) => { s.higher = Math.max(s.higher ?? 0, streak); }); } else { say(p, `§c${next}: wrong. Streak ${streak}`); sound(p, 'note.bass'); streak = 0; }
    n = next;
  }
}
async function gameRPS(p) {
  for (;;) {
    const s0 = pj(p, 'pc_scores', {});
    const i = await page(p, 'Rock, Paper, Scissors', `You ${s0.rpsW ?? 0} – ${s0.rpsL ?? 0} Computer`, G.RPS); if (i === null) return null; if (i === -1) return -1;
    const it = Math.floor(Math.random() * 3); const res = G.rpsResult(i, it);
    score(p, (s) => { if (res === 'win') s.rpsW = (s.rpsW ?? 0) + 1; if (res === 'lose') s.rpsL = (s.rpsL ?? 0) + 1; });
    say(p, `${G.RPS[i]} vs ${G.RPS[it]}: ${res === 'win' ? '§ayou win' : res === 'lose' ? '§cyou lose' : '§ea draw'}`);
  }
}

// ---------- photos ----------
const FACING = (v) => { const a = (Math.atan2(v.x, -v.z) * 180) / Math.PI; return ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][((Math.round(a / 45) % 8) + 8) % 8]; };
export function photoText(ph) {
  return [`${ph.x}, ${ph.y}, ${ph.z} · ${ph.dim.replace('minecraft:', '')}${ph.biome ? ` · ${nice(ph.biome)}` : ''}`, `Facing ${ph.facing}${ph.pitch ? `, looking ${ph.pitch}` : ''}`,
    ph.block ? `In view: ${nice(ph.block)}${ph.blockAt ? ` (${ph.blockAt})` : ''}` : 'In view: open sky', ...(ph.mobs?.length ? [`Also in it: ${ph.mobs.map(nice).join(', ')}`] : []),
    `Taken ${when(ph.at)} · ${ph.time} on day ${ph.day}${ph.from ? ` · sent by ${ph.from}` : ''}`].join('\n');
}
async function takePhoto(ctx) {
  const { p } = ctx; const l = p.location; const v = p.getViewDirection(); const dim = p.dimension;
  let block; try { block = p.getBlockFromViewDirection({ maxDistance: 96 })?.block; } catch { block = undefined; }
  let mobs = []; try { mobs = p.getEntitiesFromViewDirection({ maxDistance: 48 }).map((h) => h.entity?.typeId).filter(Boolean); } catch { mobs = []; }
  let biome; try { biome = dim.getBiome(l)?.id; } catch { biome = undefined; }
  sound(p, 'camera.take_picture'); try { dim.spawnParticle('minecraft:white_smoke_particle', { x: l.x + v.x, y: l.y + 1.6 + v.y, z: l.z + v.z }); } catch { /* unloaded */ }
  const ph = { x: Math.floor(l.x), y: Math.floor(l.y), z: Math.floor(l.z), dim: dim.id, facing: FACING(v), pitch: v.y > 0.5 ? 'up' : v.y < -0.5 ? 'down' : '', biome,
    block: block?.typeId, blockAt: block ? `${block.location.x}, ${block.location.y}, ${block.location.z}` : '', mobs: [...new Set(mobs)].slice(0, 5), at: Date.now(), time: G.clockTime(world.getTimeOfDay()).text, day: world.getDay() };
  const r = await show(new ModalFormData().title('Photo taken').label(photoText(ph)).textField('Caption', 'e.g. Village by the river', { defaultValue: '' }).submitButton('Save'), p);
  ph.caption = (!r.canceled && String(r.formValues.find((x) => typeof x === 'string') ?? '').trim()) || `Photo ${pj(p, 'pc_photos', []).length + 1}`;
  const all = pj(p, 'pc_photos', []); all.unshift(ph); setPj(p, 'pc_photos', all.slice(0, 60)); say(p, `§7Saved: ${ph.caption} (on your phone and computers)`);
  return back(ctx);
}
async function photosApp(ctx) {
  const { p } = ctx; const phone = ctx.device === 'phone';
  for (;;) {
    const all = pj(p, 'pc_photos', []);
    const i = await choose(p, 'Photos', all.map((ph) => [`${ph.caption}\n§8${ph.x}, ${ph.y}, ${ph.z} · ${when(ph.at)}`, ICON('photos')]), all.length ? `${all.length} photo${all.length === 1 ? '' : 's'} (the same on your phone and every computer)` : phone ? 'No photos yet: open the Camera to take one.' : 'No photos yet: take them with a Phone, and they show here too.');
    if (i === null) return; if (i === -1) return back(ctx);
    const ph = all[i]; const here = p.location; const same = ph.dim === p.dimension.id; const b = G.bearing(here, ph); const cost = teleportCost(here, ph, same);
    const a = await page(p, ph.caption, `${photoText(ph)}\n\n${same ? `${fmt(b.dist)} blocks ${b.dir} of you` : 'In another dimension'}`, ['Make it a waypoint', 'Send it by mail', 'Rename', '§cDelete', ...(phone ? [`§5Teleport there (${cost} battery)`] : [])]);
    if (a === null) return; if (a === -1) continue;
    if (a === 0) { const w = pj(p, 'pc_wps', []); w.push({ name: ph.caption, x: ph.x, y: ph.y, z: ph.z, dim: ph.dim }); setPj(p, 'pc_wps', w.slice(-40)); say(p, '§7Added to your waypoints'); }
    if (a === 1) await compose(p, undefined, ph);
    if (a === 2) { const r = await show(new ModalFormData().title('Rename').textField('Caption', '', { defaultValue: ph.caption }).submitButton('Save'), p); if (!r.canceled) { const x = pj(p, 'pc_photos', []); if (x[i]) { x[i].caption = String(r.formValues[0]).trim().slice(0, 40) || x[i].caption; setPj(p, 'pc_photos', x); } } }
    if (a === 3) setPj(p, 'pc_photos', all.filter((_, k) => k !== i));
    if (a === 4) { teleport(ctx, { ...ph, name: ph.caption }, cost); return; }
  }
}
