import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COLORS, colorsFor, formatsFor, hexOf, shadowOf, splitName, spread, toCodes, giveCommand, tellraw, motd, anvilLength } from '../web/apps/minecraft/wiki-format.js';

test('the codes: 16 colors in both editions, Bedrock\'s own material colors and lighter gray; underline and strikethrough Java only', () => {
  assert.equal(colorsFor('java').length, 16);
  assert.equal(colorsFor('bedrock').length, COLORS.length);
  assert.ok(colorsFor('bedrock').some((c) => c[0] === 'g' && c[3] === '#DDD605'));
  assert.equal(hexOf('7', 'java'), '#AAAAAA'); assert.equal(hexOf('7', 'bedrock'), '#C6C6C6');
  assert.deepEqual(formatsFor('bedrock').map((f) => f[0]), ['l', 'o', 'k']);
  assert.deepEqual(formatsFor('java').map((f) => f[0]), ['l', 'o', 'n', 'm', 'k']);
  assert.equal(shadowOf('#FF5555'), '#3f1515');
});

test('a name styled: color first, then formatting (Java gives formatting again after a color), §r when formatting ends', () => {
  assert.equal(toCodes([{ text: 'Minecraft', color: 'c', bold: true }]), '§c§lMinecraft');
  const parts = [{ text: 'Fire ', color: 'c', bold: true }, { text: 'Sword', color: '6', bold: true }];
  assert.equal(toCodes(parts, { edition: 'java' }), '§c§lFire §6§lSword');
  assert.equal(toCodes(parts, { edition: 'bedrock' }), '§c§lFire §6Sword');
  assert.equal(toCodes([{ text: 'A', color: 'a', bold: true }, { text: 'B', color: 'a' }]), '§a§lA§r§aB');
  assert.equal(toCodes([{ text: 'plain' }]), 'plain');
  // (Underline isn't in Bedrock: left out there.)
  assert.equal(toCodes([{ text: 'x', color: 'e', underlined: true }], { edition: 'bedrock' }), '§ex');
  assert.equal(toCodes([{ text: 'x', color: 'e' }], { mark: '&' }), '&ex');
});

test('split by word or letter; a rainbow over the letters, spaces skipped', () => {
  assert.deepEqual(splitName('Iron Man', 'words').map((p) => p.text), ['Iron ', 'Man']);
  assert.equal(splitName('Hi!', 'letters').length, 3);
  const r = spread(splitName('a b', 'letters'), ['c', '6']);
  assert.deepEqual(r.map((p) => p.color), ['c', undefined, '6']);
  assert.equal(toCodes(r, { edition: 'bedrock' }), '§ca §6b');
});

test('Java: a /give with a custom name (italics off), current and 1.20.5–1.21.4 forms; /tellraw; MOTD', () => {
  const parts = [{ text: 'Fire ', color: 'c', bold: true }, { text: 'Sword', color: '6' }];
  assert.equal(giveCommand(parts), '/give @p diamond_sword[custom_name=[{text:"",italic:false},{text:"Fire ",color:"red",bold:true},{text:"Sword",color:"gold"}]]');
  assert.equal(giveCommand(parts, { item: 'Netherite Axe', version: '1.20.5' }), `/give @p netherite_axe[custom_name='[{"text":"","italic":false},{"text":"Fire ","color":"red","bold":true},{"text":"Sword","color":"gold"}]']`);
  assert.equal(tellraw(parts), '/tellraw @a ["",{"text":"Fire ","color":"red","bold":true},{"text":"Sword","color":"gold"}]');
  assert.equal(tellraw(parts, { edition: 'bedrock' }), '/tellraw @a {"rawtext":[{"text":"§c§lFire §r§6Sword"}]}');
  assert.equal(motd([{ text: 'Hi', color: 'a' }]), 'motd=\\u00A7aHi');
  assert.equal(anvilLength('§c§lHi'), 6);
});

import { PAGES, GROUPS, search } from '../web/apps/minecraft/wiki-pages.js';

test('the wiki: every page in a group, linked to its wiki page, its sections with ids; Formatting codes first', () => {
  assert.equal(PAGES[0].id, 'formatting');
  assert.ok(PAGES.length >= 15);
  const groups = new Set(GROUPS.map((g) => g[0]));
  for (const p of PAGES) {
    assert.ok(groups.has(p.group), `${p.id} in a group`);
    assert.match(p.wiki, /^[\w/()%-]+$/, `${p.id} links to the wiki`);
    assert.ok(p.sections.length && p.sections.every((s) => s.id && s.blocks.length), `${p.id} sections`);
    for (const s of p.sections) for (const b of s.blocks) if (b.table) assert.ok(b.table.rows.every((r) => r.length === b.table.head.length), `${p.id}/${s.id}: rows as wide as the header`);
  }
  assert.equal(new Set(PAGES.map((p) => p.id)).size, PAGES.length);
});

test('the wiki\'s search: by words in any order, a table row shown; titles first', () => {
  const r = search('diamond y');
  assert.equal(r[0].page, 'ores', JSON.stringify(r[0]));
  assert.match(r[0].snippet, /Diamond/);
  assert.equal(search('keepinventory')[0].page, 'gamerules');
  assert.equal(search('mending')[0].page, 'enchantments');
  assert.equal(search('§l bold')[0].page, 'formatting');
  assert.deepEqual(search('zzzz'), []);
});
