// Your layout on all your devices: the home screen (order, categories, hidden apps), the Dock, Map Art Builder's
// and Design's options and your WorldAtlas worlds (their names and seeds; each world's markers are backed up
// apart, from WorldAtlas's Settings), kept as one small file in Saved Files (Command Center/Layout.json, plain
// text: it's only settings). On opening and as you change them: changed here, it's sent; changed on another
// device and not here, it's taken (the newest wins); a device syncing for the first time takes what's there. Nothing happens without Saved Files.

import { store } from './dom.js';
import { connected, filesIn } from './saved-files.js';
import { mergeWorld } from '../apps/world/world-photos.js';
import { mergeStudy, STUDY_KEY } from '../apps/lawschool/study/study-core.js';

export const FOLDER = 'Command Center';
export const FILE = 'Layout.json';
export const KEYS = ['cc.home.order', 'cc.home.hidden', 'cc.home.cats', 'cc.home.folders', 'cc.home.badges.off', 'cc.dock', 'cc.dock.mode', 'cc.mapart.options', 'cc.mcdesign.options', 'cc.worldatlas.worlds', 'cc.garage', 'cc.lawschool', 'cc.lawschool.study', 'cc.world', 'cc.world.scores', 'cc.recipes', 'cc.budget', 'cc.workouts', 'cc.plants', 'cc.checklists', 'cc.language', 'cc.bills', 'cc.inventory', 'cc.events', 'cc.meals', 'cc.prices', 'cc.home.widgets', 'cc.ui.emoji', 'cc.playlist', 'cc.funfacts', 'cc.flashcards', 'cc.sell'];
const STATE = 'cc.layout.sync'; // { hash, at (ms, of what was last sent or taken), checked (ms) }
const WORLDS = 'cc.worldatlas.worlds';
const WORLD = 'cc.world';
const parse = (t) => { try { return JSON.parse(t); } catch { return null; } };

/** The layout kept on this device: { key: text } (only those set). */
export function gather() { const out = {}; for (const k of KEYS) { const v = store.get(k); if (v != null) out[k] = v; } return out; }
/** A short fingerprint of a layout (to see whether it changed). */
export function hashOf(data) { let h = 2166136261; const s = JSON.stringify(KEYS.map((k) => [k, data?.[k] ?? null])); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }
export const state = () => ({ hash: '', at: 0, checked: 0, ...(store.json(STATE, {}) ?? {}) });
const keepState = (s) => store.set(STATE, JSON.stringify(s));

/** Another device's layout put in place here. WorldAtlas worlds are added to (a world only here stays). */
export function apply(data) {
  for (const k of KEYS) {
    if (!(k in (data ?? {}))) continue;
    let v = data[k];
    // (World's pins: those from both devices, less any removed on either.)
    if (k === WORLD) { const m = mergeWorld(parse(store.get(WORLD)), parse(v)); if (m) v = JSON.stringify(m); }
    // (1L Study progress: both devices' kept, not the newest copy alone.)
    if (k === STUDY_KEY && store.get(STUDY_KEY) != null) v = JSON.stringify(mergeStudy(parse(store.get(STUDY_KEY)), parse(v)));
    if (k === WORLDS) {
      try { const mine = JSON.parse(store.get(WORLDS) ?? '[]'); const theirs = JSON.parse(v); if (Array.isArray(mine) && Array.isArray(theirs)) v = JSON.stringify([...theirs, ...mine.filter((w) => !theirs.some((t) => t.id === w.id))]); } catch { /* theirs as they are */ }
    }
    store.set(k, v);
  }
}

const findFile = async (api) => (await filesIn(api, FOLDER)).find((f) => f.name === FILE) ?? null;
/**
 * One round with Saved Files (`api`: a client). → 'sent' | 'taken' | 'same'. Throws when it can't (offline…).
 * `now`: the time to stamp what's sent with.
 */
export async function syncLayout(api, now = Date.now()) {
  const st = state(); const mine = gather(); const changedHere = hashOf(mine) !== st.hash;
  const f = await findFile(api); let theirs = null;
  if (f) { try { theirs = JSON.parse(await (await api.download(f.id)).text()); } catch { theirs = null; } }
  // (A device's first time: it takes what's there, rather than sending its untouched defaults over your layout.)
  const first = !st.hash && !st.at;
  if (theirs?.data && (first || (theirs.at > st.at && !changedHere))) {
    apply(theirs.data); keepState({ hash: hashOf(gather()), at: theirs.at, checked: now });
    if (typeof window !== 'undefined') { window.dispatchEvent(new Event('cc-layout')); window.dispatchEvent(new Event('cc-dock')); }
    return 'taken';
  }
  if (changedHere || !theirs?.data) {
    // (World's pins added on the other device meanwhile: kept, not overwritten by this one's.)
    if (theirs?.data?.[WORLD] && mine[WORLD]) { const m = mergeWorld(parse(mine[WORLD]), parse(theirs.data[WORLD])); if (m) { store.set(WORLD, JSON.stringify(m)); mine[WORLD] = store.get(WORLD); } }
    if (theirs?.data?.[STUDY_KEY] && mine[STUDY_KEY]) { store.set(STUDY_KEY, JSON.stringify(mergeStudy(parse(mine[STUDY_KEY]), parse(theirs.data[STUDY_KEY])))); mine[STUDY_KEY] = store.get(STUDY_KEY); }
    const at = Math.max(now, (theirs?.at ?? 0) + 1);
    await api.upload(new File([JSON.stringify({ format: 'command-center-layout', version: 1, at, data: mine }, null, 1)], FILE, { type: 'application/json' }), 'Settings', FOLDER);
    keepState({ hash: hashOf(mine), at, checked: now }); return 'sent';
  }
  keepState({ ...st, checked: now }); return 'same';
}

let timer = 0; let running = null;
/** A round soon (changes come in bursts); quietly, if Saved Files is set up. → its promise when it runs now (`delay` 0). */
export function scheduleLayoutSync(delay = 2000) {
  const api = connected(); if (!api) return Promise.resolve(null);
  clearTimeout(timer);
  const go = () => { if (running) return running; running = syncLayout(api).catch(() => null).finally(() => { running = null; }); return running; };
  if (!delay) return go();
  timer = setTimeout(go, delay); return Promise.resolve(null);
}
