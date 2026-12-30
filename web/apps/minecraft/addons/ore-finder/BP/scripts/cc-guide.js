// Every Command Center add-on's guide (this file is copied into each pack by scripts/build-guides.mjs; guide.js beside
// it holds that pack's text, written from its card on Behavior Packs). The first time one of the pack's items comes
// into a player's inventory they're given a book of its guide; /instructions <pack> gives one any time (the first pack
// to start registers the command; each answers for itself, so it works with any mix of packs, or one combined pack).
import { world, system, ItemStack, CommandPermissionLevel, CustomCommandParamType, CustomCommandStatus } from '@minecraft/server';
import { GUIDE } from './guide.js';

export const PACKS = ['MiningPlus', 'Superheroes', 'VanillaPlus', 'Structures', 'Machines', 'Tycoon', 'Minimap'];
const GIVEN = `${GUIDE.ns}:guide_given`;
const PAGE = 240;
/** A long text cut into book pages at word breaks. */
export function paginate(text, size = PAGE) {
  const out = []; let page = '';
  for (const word of String(text).split(/(\s+)/)) { if ((page + word).length > size && page.trim()) { out.push(page.trim()); page = word.trimStart(); } else page += word; }
  if (page.trim()) out.push(page.trim()); return out;
}
/** The guide's pages: a title page, how to use it, recipes, setting it up. */
export function guidePages(g = GUIDE) {
  if (g.book?.length) return [...g.book]; // (a pack's own book, set page by page: Mining Plus's, with pictures)
  const pages = [`§l${g.title}§r\n\n${g.blurb}\n\n§8A Command Center add-on. Type /instructions ${g.key} for this book again.`];
  const section = (head, lines) => { if (!lines.length) return; let cur = `§l${head}§r\n`; for (const l of lines) { for (const piece of paginate(l, PAGE - 20)) { if ((cur + piece).length > PAGE) { pages.push(cur.trim()); cur = ''; } cur += `${piece}\n\n`; } } if (cur.trim()) pages.push(cur.trim()); };
  section('How to use', g.howTo.map((t) => `• ${t}`)); section('Recipes', g.recipes.map(([w, h]) => `${w}: ${h}`)); section('Setting it up', g.install.map((t, i) => `${i + 1}. ${t}`));
  // (Comparison tables: a row a paragraph, each value named by its column.)
  for (const t of g.tables ?? []) section(t.title, t.rows.map((r) => `${r[0]}: ${r.slice(1).map((v, i) => `${t.head[i + 1]} ${v}`).join('; ')}`));
  // (Any page still too long, cut again at word breaks.)
  return pages.flatMap((pg) => (pg.length > PAGE ? paginate(pg) : [pg]));
}
/** A book holds 50 pages: a longer guide comes as volumes (Guide, Guide II…). → [[pages], …] */
export const volumes = (pages, per = 50) => Array.from({ length: Math.ceil(pages.length / per) }, (_, i) => pages.slice(i * per, (i + 1) * per));
export function guideBooks(g = GUIDE) {
  const vols = volumes(guidePages(g)); const roman = ['', ' II', ' III', ' IV', ' V'];
  return vols.map((pages, i) => {
    const b = new ItemStack('minecraft:writable_book'); b.nameTag = `§r§6${g.title} Guide${roman[i] ?? ` ${i + 1}`}`;
    try { b.setLore([`§7How to use ${g.title}${vols.length > 1 ? ` (${i + 1} of ${vols.length})` : ''}`]); b.getComponent('minecraft:book')?.setContents(pages); } catch { /* no book component */ }
    return b;
  });
}
export const guideBook = (g = GUIDE) => guideBooks(g)[0];
const give = (p, it) => { try { const left = p.getComponent('minecraft:inventory')?.container?.addItem(it); if (left) p.dimension.spawnItem(left, p.location); } catch { /* gone */ } };
export function giveGuide(p, g = GUIDE) { const books = guideBooks(g); for (const b of books) give(p, b); try { p.sendMessage(`§6[${g.title}]§r Here's its guide${books.length > 1 ? ` (${books.length} books)` : ' book'}. /instructions ${g.key} gives it again.`); } catch { /* gone */ } }

system.beforeEvents?.startup?.subscribe?.(({ customCommandRegistry: r }) => {
  try {
    r.registerEnum('cc:pack', PACKS);
    r.registerCommand({ name: 'cc:instructions', cheatsRequired: false, description: 'A book explaining a Command Center add-on, e.g. /instructions Superheroes', permissionLevel: CommandPermissionLevel.Any, optionalParameters: [{ name: 'cc:pack', type: CustomCommandParamType.Enum }] }, (origin, pack) => {
      const p = origin.sourceEntity ?? origin.initiator; if (!p) return { status: CustomCommandStatus.Failure, message: 'Only a player can be given a book' };
      system.run(() => system.sendScriptEvent('cc:instructions', JSON.stringify({ player: p.id, pack: pack ?? '' })));
      return { status: CustomCommandStatus.Success };
    });
  } catch { /* another pack registered it: it'll send the event to us all the same */ }
});
system.afterEvents.scriptEventReceive.subscribe(({ id, message }) => {
  if (id !== 'cc:instructions') return;
  let m; try { m = JSON.parse(message); } catch { return; }
  const p = world.getAllPlayers().find((x) => x.id === m.player); if (!p) return;
  if (!m.pack) { try { p.sendMessage(`§6${GUIDE.title}§r: /instructions ${GUIDE.key}`); } catch { /* gone */ } return; }
  if (String(m.pack).toLowerCase() === GUIDE.key.toLowerCase()) giveGuide(p);
});
// A pack with no items of its own: its guide book the first time a player joins.
world.afterEvents.playerSpawn.subscribe(({ player: p, initialSpawn }) => { if (!initialSpawn || !GUIDE.onJoin) return; try { if (p.getDynamicProperty(GIVEN)) return; p.setDynamicProperty(GIVEN, true); } catch { return; } giveGuide(p); });
// The first of the pack's items in a player's inventory: its guide book, once.
system.runInterval(() => {
  for (const p of world.getAllPlayers()) {
    try { if (p.getDynamicProperty(GIVEN)) continue; } catch { continue; }
    const c = p.getComponent('minecraft:inventory')?.container; if (!c) continue;
    for (let i = 0; i < c.size; i++) { const t = c.getItem(i)?.typeId; if (t && t.startsWith(`${GUIDE.ns}:`)) { p.setDynamicProperty(GIVEN, true); giveGuide(p); break; } }
  }
}, 40);

/** The shared menu style's markers: a menu title starting with one is drawn as tiles (four across) or cards (two across). */
export const UI = { tiles: '§g§r§g§r', cards: '§c§d§c§d' };
/** An item's icon for a menu tile: Minecraft's own texture (by its file's name where that differs from the id), or a pack's own item art. */
const ICON_FILE = { 'minecraft:golden_apple': 'items/apple_golden', 'minecraft:enchanted_golden_apple': 'items/apple_golden', 'minecraft:totem_of_undying': 'items/totem', 'minecraft:experience_bottle': 'items/experience_bottle', 'minecraft:filled_map': 'items/map_filled', 'minecraft:compass': 'items/compass_item', 'minecraft:clock': 'items/clock_item', 'minecraft:redstone': 'items/redstone_dust', 'minecraft:writable_book': 'items/book_writable', 'minecraft:chest': 'blocks/chest_front', 'minecraft:water_bucket': 'items/bucket_water', 'minecraft:quartz_block': 'blocks/quartz_block_side', 'minecraft:barrier': 'blocks/barrier', 'minecraft:grass_block': 'blocks/grass_side_carried' };
export function iconOf(typeId) {
  if (!typeId) return undefined; if (ICON_FILE[typeId]) return `textures/${ICON_FILE[typeId]}`;
  const [ns, name] = typeId.split(':'); if (ns !== 'minecraft') return `textures/items/${name}`;
  return /(_block|_ore|^dragon_egg|^beacon|^glass|^tnt|^obsidian|^bookshelf|^stone|^dirt|^sand)$|_block$|^dragon_egg$|^beacon$/.test(name) ? `textures/blocks/${name}` : `textures/items/${name}`;
}
/** Effect icons (the game's own). */
export const effectIcon = (e) => `textures/ui/${e}_effect`;
