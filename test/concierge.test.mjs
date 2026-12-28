import test from 'node:test';
import assert from 'node:assert/strict';
import { createConcierge, parseBudget } from '../src/concierge.js';
import { PRODUCTS } from '../src/products.js';

function ask(question) {
  const moves = [];
  const concierge = createConcierge({
    onGuideZone: (zone) => moves.push(zone),
    onShowcasePiece() {}, onOpenFullPanel() {}, onAddToBag() {},
  });
  const reply = concierge.answerQuery(question);
  return { reply, moves };
}

test('asking for earrings goes to earrings, not rings', () => {
  assert.deepEqual(ask('show me earrings').moves, ['earrings']);
  assert.deepEqual(ask('bangles dikhao').moves, ['bangles']);
  assert.deepEqual(ask('bridal collection').moves, ['bridal']);
  assert.deepEqual(ask('show me rings').moves, ['rings']);
});

test('words inside other words do not navigate', () => {
  assert.deepEqual(ask('I am interested in something').moves, []);
});

test('rupee budgets are understood', () => {
  assert.equal(parseBudget('under ₹1,00,000'), 100000);
  assert.equal(parseBudget('1.5 lakh se kam'), 150000);
  assert.equal(parseBudget('80k tak'), 80000);
  assert.equal(parseBudget('18k gold'), 18000);
  const { reply } = ask('under 90000');
  const cheap = PRODUCTS.filter((p) => p.price <= 90000).length;
  assert.equal(reply.chips.length, Math.min(5, cheap));
});

test('trust questions are answered before the metal search', () => {
  assert.match(ask('is it real gold?').reply.text, /certified/);
});

test('every product has the fields the shop needs', () => {
  assert.equal(new Set(PRODUCTS.map((p) => p.id)).size, PRODUCTS.length);
  for (const p of PRODUCTS) {
    for (const key of ['name', 'cat', 'sku', 'metal', 'gem', 'setting', 'desc']) assert.ok(p[key], `${p.id}.${key}`);
    assert.ok(p.price > 0);
  }
});

test('the new pieces can be asked for by their Indian names', () => {
  assert.deepEqual(ask('jhumka dikhao').moves, ['earrings']);
  assert.deepEqual(ask('show me a mangalsutra').moves, ['necklaces']);
});
