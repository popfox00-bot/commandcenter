// One pack from several Bedrock add-ons (Minecraft → Behavior Packs): the owner's choice merged at download time into a
// single behavior pack and resource pack. No page code, so it's tested in Node.

const enc = new TextEncoder(); const dec = new TextDecoder();
/** A UUID from text (SHA-256): the same choice of packs always gets the same ids, so a new download updates it. */
async function uuidOf(text) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(text)));
  h[6] = (h[6] & 0x0f) | 0x50; h[8] = (h[8] & 0x3f) | 0x80; // (a name-based UUID)
  const x = [...h.slice(0, 16)].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20, 32)}`;
}
/** Files merged or renamed by the combiner itself, never moved for a clash. */
const OWN = (path) => path.startsWith('BP/scripts/') || /^(BP|RP)\/(manifest\.json|pack_icon\.png)$/.test(path) || ['RP/textures/item_texture.json', 'RP/textures/terrain_texture.json', 'RP/blocks.json', 'RP/texts/en_US.lang', 'RP/texts/languages.json'].includes(path) || (path.startsWith('RP/ui/') && path.endsWith('.json'));
const sameBytes = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
/**
 * The files two packs both have, differently: for every pack after the first with one, where it goes instead (into a
 * folder named after the pack, beside where it was). → Map(dir → Map(old path → new path)).
 */
export function clashMoves(packs) {
  const first = new Map(); const moves = new Map();
  for (const { a, files } of packs) for (const { path, bytes } of files) {
    if (OWN(path)) continue; const had = first.get(path);
    if (!had) { first.set(path, bytes); continue; }
    if (sameBytes(had, bytes)) continue;
    const cut = path.lastIndexOf('/'); const to = `${path.slice(0, cut)}/${a.dir}${path.slice(cut)}`;
    if (!moves.has(a.dir)) moves.set(a.dir, new Map()); moves.get(a.dir).set(path, to);
  }
  return moves;
}
/** A pack's own text with the paths it mentions of its moved files changed (with or without their extension). */
function rewrite(bytes, mv) {
  let t = dec.decode(bytes); let changed = false;
  for (const [from, to] of mv) {
    for (const [f, n] of [[from.slice(3), to.slice(3)], [from.slice(3).replace(/\.[a-z0-9]+$/, ''), to.slice(3).replace(/\.[a-z0-9]+$/, '')]]) {
      const re = new RegExp(`${f.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}(?![\\w.])`, 'g'); if (re.test(t)) { t = t.replace(re, n); changed = true; }
    }
  }
  return changed ? enc.encode(t) : bytes;
}
/** Does this pack need a beta script module (and so the world's Beta APIs experiment)? Such a pack is kept as a pack
 * of its own beside the mix: in the mix, its beta module would make every pack's scripts need the experiment. */
export function needsBeta(pack) {
  const f = pack.files.find((x) => x.path === 'BP/manifest.json'); if (!f) return false;
  try { return (JSON.parse(dec.decode(f.bytes)).dependencies ?? []).some((d) => d.module_name && /beta/.test(String(d.version))); } catch { return false; }
}
const vnum = (v) => String(v).split('.').map(Number);
const later = (a, b) => { for (let i = 0; i < 3; i++) { if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) > (b[i] ?? 0) ? a : b; } return a; };
/**
 * Several add-ons as ONE behavior pack and ONE resource pack: each pack's scripts in a folder of their own (started by
 * one main.js), its other files where they were (no two packs share a name), the texture lists, block sounds and
 * names merged, and new manifests. packs: [{ a, info, files: [{ path, bytes }] }] → zip entries.
 */
export async function mixPacks(packs, folder = 'Command Center Mix') {
  const dirs = packs.map((x) => x.a.dir).sort(); const out = new Map(); const bp = `${folder} BP/`; const rp = `${folder} RP/`;
  const json = { 'RP/textures/item_texture.json': null, 'RP/textures/terrain_texture.json': null, 'RP/blocks.json': null };
  const lang = []; const uiFiles = new Map(); let icons = null; let engine = [0, 0, 0]; const modules = new Map();
  const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
  // (The same file in two packs, byte for byte, is kept once. Two different files of one name: the later pack's is
  // moved into a folder of its own (BP/blocks/tycoon/elevator.json), and its own files' mentions of it follow it.)
  const add = (name, bytes, from) => { if (out.has(name)) { if (same(out.get(name), bytes)) return; throw new Error(`${from}: ${name} is in two packs`); } out.set(name, bytes); };
  const moves = clashMoves(packs);
  for (const { a, files: raw } of packs) {
    const mv = moves.get(a.dir); const files = mv ? raw.map(({ path, bytes }) => ({ path: mv.get(path) ?? path, bytes: /\.(json|js|mcfunction)$/.test(path) ? rewrite(bytes, mv) : bytes })) : raw;
    for (const { path, bytes } of files) {
      if (path === 'BP/manifest.json') {
        const m = JSON.parse(dec.decode(bytes)); engine = later(engine, m.header.min_engine_version);
        for (const d of m.dependencies ?? []) if (d.module_name) modules.set(d.module_name, d.version);
        continue;
      }
      if (path === 'RP/manifest.json' || path === 'RP/texts/languages.json') continue;
      if (path === 'BP/pack_icon.png' || path === 'RP/pack_icon.png') { icons ??= bytes; continue; }
      if (path in json) {
        const j = JSON.parse(dec.decode(bytes));
        if (!json[path]) json[path] = j;
        else if (path === 'RP/blocks.json') Object.assign(json[path], j);
        else Object.assign(json[path].texture_data, j.texture_data);
        continue;
      }
      // (UI changes from two packs, e.g. both changing the HUD: merged, their modifications one after the other.)
      if (path.startsWith('RP/ui/') && path.endsWith('.json') && path !== 'RP/ui/_ui_defs.json') {
        const j = JSON.parse(dec.decode(bytes)); const name = `${rp}${path.slice(3)}`;
        if (!uiFiles.has(name)) { uiFiles.set(name, j); continue; }
        const into = uiFiles.get(name);
        for (const [k, v] of Object.entries(j)) { if (k === 'namespace' || JSON.stringify(into[k]) === JSON.stringify(v)) continue; /* (the same from two packs: once) */ if (into[k]?.modifications && v?.modifications) into[k] = { ...into[k], ...v, modifications: [...into[k].modifications, ...v.modifications] }; else if (into[k] && v?.bindings && into[k].bindings) into[k] = { ...into[k], ...v, bindings: [...into[k].bindings, ...v.bindings] }; else into[k] = v; }
        continue;
      }
      if (path === 'RP/texts/en_US.lang') { lang.push(...dec.decode(bytes).split('\n').filter((l) => l && !l.startsWith('pack.name='))); continue; }
      if (path.startsWith('BP/scripts/')) { add(`${bp}scripts/${a.dir}/${path.slice(11)}`, bytes, a.title); continue; }
      add(`${path.startsWith('BP/') ? bp : rp}${path.slice(3)}`, bytes, a.title);
    }
  }
  // (Its version: the packs' versions added up, so it goes up whenever any of them does.)
  const ver = packs.reduce((v, x) => { const n = vnum(x.info.version); return [v[0], v[1] + (n[0] * 100) + (n[1] ?? 0), v[2] + (n[2] ?? 0)]; }, [1, 0, 0]);
  const what = packs.map((x) => `${x.a.title} ${x.info.version}`).join(', ');
  const key = `cc-mix:${dirs.join('+')}`;
  const id = { bp: await uuidOf(`${key}:bp`), data: await uuidOf(`${key}:data`), script: await uuidOf(`${key}:script`), rp: await uuidOf(`${key}:rp`), res: await uuidOf(`${key}:res`) };
  const name = `${folder} v${ver.join('.')}`;
  const put = (n, o) => out.set(n, enc.encode(`${JSON.stringify(o, null, 2)}\n`));
  put(`${bp}manifest.json`, { format_version: 2,
    header: { name, description: `One pack made in Command Center from: ${what}.`, uuid: id.bp, version: ver, min_engine_version: engine },
    modules: [{ type: 'data', uuid: id.data, version: ver }, { type: 'script', language: 'javascript', uuid: id.script, entry: 'scripts/main.js', version: ver }],
    dependencies: [{ uuid: id.rp, version: ver }, ...[...modules].map(([module_name, version]) => ({ module_name, version }))], metadata: { authors: ['Command Center'] } });
  put(`${rp}manifest.json`, { format_version: 2, header: { name, description: `Art for ${name}: ${what}.`, uuid: id.rp, version: ver, min_engine_version: engine }, modules: [{ type: 'resources', uuid: id.res, version: ver }], dependencies: [{ uuid: id.bp, version: ver }] });
  out.set(`${bp}scripts/main.js`, enc.encode(`// ${name}: each pack's scripts, started in turn.\n${dirs.map((d) => `import './${d}/main.js';`).join('\n')}\n`));
  for (const [path, j] of Object.entries(json)) if (j) put(`${rp}${path.slice(3)}`, j);
  for (const [name, j] of uiFiles) put(name, j);
  out.set(`${rp}texts/en_US.lang`, enc.encode(`pack.name=${folder}\n${lang.join('\n')}\n`)); put(`${rp}texts/languages.json`, ['en_US']);
  if (icons) { out.set(`${bp}pack_icon.png`, icons); out.set(`${rp}pack_icon.png`, icons); }
  return [...out].map(([n, bytes]) => ({ name: n, bytes }));
}
