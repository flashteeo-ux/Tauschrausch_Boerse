import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { compileFunction } from 'node:vm';

// Dieselben klassischen Browserfunktionen wie in index.html, ohne DOM oder Server.
const file = new URL('../trade.js', import.meta.url);
const source = await readFile(file, 'utf8');
const loadTrade = compileFunction(source + '\nreturn { moreOffers, tradeChoices, tradeDraft };', [], { filename: file.href });
const { moreOffers, tradeChoices, tradeDraft } = loadTrade();

const bag = { id: '0', owner: 'a', author: 'Elena', title: 'Rucksack', gift: false };
const game = { id: '1', owner: 'b', title: 'Brettspiel', gift: false };
const free = { id: '2', owner: 'b', title: 'Buch', gift: true };
const other = { id: '3', owner: 'c', author: 'Elena', title: 'Lampe', gift: false };
const offers = [bag, game, free, other];

test('Weitere Inserate gehören zum selben Konto und schliessen das geöffnete aus', () => {
  assert.deepEqual(moreOffers(offers, bag), []);
  assert.deepEqual(moreOffers(offers, game), [free]);
});

test('Beide Seiten wählen ausschliesslich Tauschangebote des Interessenten', () => {
  for (const viewer of ['a', 'b']) {
    assert.deepEqual(tradeChoices(offers, bag, 'b', viewer), [game]);
  }
  assert.deepEqual(tradeChoices(offers, bag, 'b', 'c'), []);
  assert.deepEqual(tradeChoices(offers, bag, 'a', 'a'), []);
  assert.deepEqual(tradeChoices(offers, free, 'a', 'a'), []);
  assert.deepEqual(tradeChoices([bag, free], bag, 'b', 'b'), []);
  assert.deepEqual(tradeChoices(offers, undefined, 'b', 'a'), []);
});

test('Der Entwurf erhält bestehenden Text und formuliert aus Sicht des Absenders', () => {
  const draft = tradeDraft('Hoi!', bag, game, 'b', 1500);
  assert.equal(draft, 'Hoi! Würdest du «Rucksack» gegen mein Angebot «Brettspiel» tauschen?');
  assert.equal(tradeDraft(draft, bag, game, 'b', 1500), draft);
  assert.equal(tradeDraft('', bag, game, 'a', 1500),
    'Würdest du «Brettspiel» gegen mein Angebot «Rucksack» tauschen?');
});

test('Bei einem zu langen Entwurf wird kein Text abgeschnitten', () => {
  assert.throws(() => tradeDraft('x'.repeat(1499), bag, game, 'b', 1500), /Kürze/);
});
