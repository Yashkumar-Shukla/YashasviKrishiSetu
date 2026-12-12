const test = require('node:test');
const assert = require('node:assert');
const { validateBid, settlement, groupAgmarknet, isoDate } = require('../logic');

const lot = { status: 'open', totalQtl: 210, closesAt: new Date(Date.now() + 86400000),
  members: [{ farmerId: 'a', quantityQtl: 50 }, { farmerId: 'b', quantityQtl: 160 }] };

test('valid bid passes', () => {
  assert.strictEqual(validateBid(lot, { pricePerQtl: 2600, quantityQtl: 100, validDays: 2 }), null);
});
test('rejects bad bids', () => {
  assert.match(validateBid(lot, { pricePerQtl: 2600, quantityQtl: 500, validDays: 2 }), /exceed/);
  assert.match(validateBid(lot, { pricePerQtl: -1, quantityQtl: 10, validDays: 2 }), /price/);
  assert.match(validateBid({ ...lot, status: 'dealConfirmed' }, { pricePerQtl: 1, quantityQtl: 1, validDays: 1 }), /closed/);
  assert.match(validateBid({ ...lot, closesAt: new Date(0) }, { pricePerQtl: 1, quantityQtl: 1, validDays: 1 }), /over/);
});
test('settlement shares add up', () => {
  const s = settlement(lot, { pricePerQtl: 2600, quantityQtl: 210 });
  assert.strictEqual(s.sale, 546000);
  assert.strictEqual(s.fee, 8190); // default 1.5%
  assert.strictEqual(settlement(lot, { pricePerQtl: 2600, quantityQtl: 210 }, { platformFeePercent: 1 }).fee, 5460);
  const sum = s.shares.reduce((t, x) => t + x.amount, 0);
  assert.ok(Math.abs(sum - s.net) <= 2);
});
test('agmarknet grouping keeps highest modal per market', () => {
  const g = groupAgmarknet([
    { market: 'Karnal', modal_price: '2500', min_price: '2400', max_price: '2600', state: 'Haryana' },
    { market: 'Karnal', modal_price: '2550' },
    { market: 'X', modal_price: '0' },
  ], { Karnal: { lat: 1, lng: 2 } });
  assert.strictEqual(g.Karnal.modal, 2550);
  assert.strictEqual(g.Karnal.lat, 1);
  assert.ok(!g.X);
  assert.strictEqual(isoDate('5/11/2026'), '2026-11-05');
});

test('settlement for a partial bid: each farmer sells the same fraction, shares sum exactly to net', () => {
  const lot3 = { totalQtl: 100, members: [{ farmerId: 'a', quantityQtl: 33 }, { farmerId: 'b', quantityQtl: 33 }, { farmerId: 'c', quantityQtl: 34 }] };
  const s = settlement(lot3, { pricePerQtl: 2333.33, quantityQtl: 50 });
  assert.strictEqual(s.shares.reduce((t, x) => t + x.amount, 0), Math.round(s.net));
  assert.deepStrictEqual(s.shares.map((x) => x.quantityQtl), [16.5, 16.5, 17]);
  assert.ok(s.shares.every((x) => x.paymentStatus === 'pending'));
});
