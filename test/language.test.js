// Language (web/apps/language/): translation routes, sentence splitting, answer checking, spaced review, the course.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LANGS, MODELS, route, sentences, accepted, check, review, dueCards, learned, streak, choicesFor, BOX_DAYS } from '../web/apps/language/language-core.js';
import { TOPICS, CARDS, NOTES, show } from '../web/apps/language/language-course.js';

test('routes: direct models, and Spanish ↔ Romanian through English', () => {
  assert.deepEqual(route('en', 'es'), [['en', 'es', 'Xenova/opus-mt-en-es']]);
  assert.deepEqual(route('ro', 'en'), [['ro', 'en', 'Xenova/opus-mt-ROMANCE-en']]);
  assert.deepEqual(route('es', 'ro').map((s) => s[2]), [MODELS['es-en'], MODELS['en-ro']]);
  assert.deepEqual(route('ro', 'es').map((s) => s[2]), [MODELS['ro-en'], MODELS['en-es']]);
  assert.deepEqual(route('en', 'en'), []);
  for (const [a] of LANGS) for (const [b] of LANGS) for (const s of route(a, b)) assert.ok(s[2], `${a}→${b}`);
});

test('sentences: split per paragraph (each model translates one sentence), blank lines kept', () => {
  assert.deepEqual(sentences('Where is the station? I would like two tickets.\n\nThanks!'), [['Where is the station?', 'I would like two tickets.'], [], ['Thanks!']]);
  assert.deepEqual(sentences('¿Dónde está? Gracias.', 'es'), [['¿Dónde está?', 'Gracias.']]);
});

test('answers: case, punctuation, articles and alternatives forgiven; accents are right but noted', () => {
  assert.ok(accepted('la casa / el hogar').includes('hogar'));
  assert.equal(check('Casa', 'la casa'), 'right');
  assert.equal(check('¿cómo estás?', 'cómo estás'), 'right');
  assert.equal(check('el hogar', 'la casa / el hogar'), 'right');
  assert.equal(check('como estas', '¿Cómo estás?'), 'accent');
  assert.equal(check('multumesc', 'mulțumesc'), 'accent');
  assert.equal(check('perro', 'el gato'), 'wrong');
  assert.equal(check('', 'el gato'), 'wrong');
});

test('spaced review: right moves a box up and further off; wrong goes back to box 1, due now', () => {
  const now = 1e12; const DAY = 86400000;
  let c = review(undefined, true, now); assert.equal(c.box, 1); assert.equal(c.due, now + BOX_DAYS[1] * DAY);
  c = review(c, true, now); c = review(c, true, now); assert.equal(c.box, 3); assert.ok(learned(c));
  c = review(c, false, now); assert.deepEqual([c.box, c.due, c.seen, c.right, c.wrong], [1, now, 4, 3, 1]); assert.ok(!learned(c));
  for (let i = 0; i < 9; i++) c = review(c, true, now); assert.equal(c.box, 5);
  assert.deepEqual(dueCards({ a: { due: now - 5 }, b: { due: now + 5 }, c: { due: now - 9 } }, now), ['c', 'a']);
});

test('streak: days in a row up to today, or up to yesterday before today\'s practice', () => {
  const now = new Date(2026, 11, 7, 15).getTime(); const d = (n) => new Date(2026, 11, 7 - n, 12).toLocaleDateString('en-CA');
  assert.equal(streak([d(0), d(1), d(2), d(4)], now), 3);
  assert.equal(streak([d(1), d(2)], now), 2);
  assert.equal(streak([d(3)], now), 0);
});

test('choices: the right one plus distinct others, shuffled', () => {
  const c = choicesFor('dog', ['cat', 'dog', 'cat', 'bird', 'fish', 'cow'], 4, () => 0.3);
  assert.equal(c.length, 4); assert.ok(c.includes('dog')); assert.equal(new Set(c).size, 4);
});

test('the course: every word in all three languages, unique, with notes for each', () => {
  assert.ok(TOPICS.length >= 10 && CARDS.length >= 150);
  assert.equal(new Set(CARDS.map((c) => c.key)).size, CARDS.length);
  for (const c of CARDS) for (const l of ['en', 'es', 'ro']) assert.ok(show(c, l).trim(), `${c.key} ${l}`);
  for (const t of TOPICS) { const words = CARDS.filter((c) => c.topic === t.id); assert.ok(words.length >= 8, t.id); for (const l of ['en', 'es', 'ro']) assert.ok(new Set(words.map((c) => show(c, l))).size >= 4, `${t.id} ${l} has choices`); }
  for (const l of ['en', 'es', 'ro']) assert.ok(NOTES[l]?.length >= 3, l);
  assert.ok(CARDS.some((c) => /[ăâîșț]/.test(c.ro)) && CARDS.some((c) => /[áéíóúñ]/.test(c.es)));
  assert.ok(!CARDS.some((c) => /[şţ]/.test(c.ro)), 'Romanian uses comma-below ș ț');
});
