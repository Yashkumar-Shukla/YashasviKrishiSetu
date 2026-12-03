const test = require('node:test');
const assert = require('node:assert');
const { mandiKey, groupAgmarknet } = require('../logic');
const { importMandiPrices, backfillMandiPrices, lowerKeys } = require('../mandi-sync');

// Minimal in-memory Firestore stand-in.
function fakeDb() {
  const docs = new Map();
  const ref = (path) => ({
    path,
    collection: (c) => ({ doc: (id) => ref(`${path}/${c}/${id}`) }),
    async set(data, opts) {
      const prev = (opts && opts.merge && docs.get(path)) || {};
      const merged = { ...prev, ...data };
      if (prev.markets && data.markets) merged.markets = { ...prev.markets, ...data.markets };
      docs.set(path, merged);
    },
    async get() { return { data: () => docs.get(path) }; },
  });
  return { docs, collection: (c) => ({ doc: (id) => ref(`${c}/${id}`) }) };
}
const FieldValue = { serverTimestamp: () => 'TS' };
const json = (records) => ({ ok: true, status: 200, json: async () => ({ records }) });

test('mandi names match despite Agmarknet suffixes', () => {
  assert.strictEqual(mandiKey('Indore(F&V)'), 'indore');
  assert.strictEqual(mandiKey('Karnal APMC'), 'karnal');
  const g = groupAgmarknet([{ market: 'Khanna(Grain)', modal_price: '2500' }], { Khanna: { lat: 1, lng: 2 } });
  assert.strictEqual(g['Khanna(Grain)'].lat, 1);
});

test('field names are case-normalised', () => {
  assert.deepStrictEqual(lowerKeys({ Market: 'X', Modal_Price: '1' }), { market: 'X', modal_price: '1' });
});

test('import writes day docs, crop meta and run status; paginates', async () => {
  const db = fakeDb();
  const calls = [];
  const page = Array.from({ length: 1000 }, (_, i) => ({ market: `M${i}`, modal_price: '2500', arrival_date: '02/12/2026' }));
  const fetchImpl = async (url) => {
    calls.push(String(url));
    const u = new URL(url);
    if (u.searchParams.get('filters[commodity]') !== 'Wheat') return json([]);
    return json(u.searchParams.get('offset') === '0' ? page : [{ market: 'Karnal', modal_price: '2600', arrival_date: '02/12/2026', state: 'Haryana' }]);
  };
  const res = await importMandiPrices({ db, FieldValue, apiKey: 'k', fetchImpl });
  assert.strictEqual(res.Wheat.rows, 1001);
  const day = db.docs.get('mandi_prices/Wheat/days/2026-12-02');
  assert.strictEqual(Object.keys(day.markets).length, 1001);
  assert.strictEqual(day.markets.Karnal.lat, 29.6857);
  assert.strictEqual(db.docs.get('mandi_prices/Wheat').lastDate, '2026-12-02');
  assert.strictEqual(db.docs.get('config/mandi_sync').ok, true);
  assert.ok(calls.some((c) => c.includes('offset=1000')));
});

test('import skips without key and records per-crop errors', async () => {
  assert.ok((await importMandiPrices({ db: fakeDb(), FieldValue, apiKey: 'not-set' })).skipped);
  const db = fakeDb();
  const res = await importMandiPrices({ db, FieldValue, apiKey: 'k', fetchImpl: async () => ({ ok: false, status: 403 }) });
  assert.match(res.Wheat.error, /403/);
  assert.strictEqual(db.docs.get('config/mandi_sync').ok, false);
});

test('backfill reads the historical dataset with capitalised fields', async () => {
  const db = fakeDb();
  const fetchImpl = async (url) => {
    const u = new URL(url);
    if (u.searchParams.get('filters[Commodity]') !== 'Wheat') return json([]);
    return json([{ Market: 'Kaithal', Modal_Price: '2450', Arrival_Date: u.searchParams.get('filters[Arrival_Date]') }]);
  };
  await backfillMandiPrices({ db, FieldValue, apiKey: 'k', days: 3, fetchImpl, log: () => {} });
  const dayDocs = [...db.docs.keys()].filter((k) => k.startsWith('mandi_prices/Wheat/days/'));
  assert.strictEqual(dayDocs.length, 3);
});
