// Mandi price import from Agmarknet (data.gov.in) into Firestore.
//
// Used by the scheduled Cloud Function (index.js) AND by the GitHub Actions cron
// (scripts/sync-mandi.js), so prices keep updating even on the free Spark plan.
//
// Firestore layout (what the app reads):
//   mandi_prices/{crop}                 { lastDate, markets, updatedAt }
//   mandi_prices/{crop}/days/{yyyy-mm-dd}  { markets: { <market>: {modal,min,max,state,district,variety,lat,lng} }, updatedAt }
//   config/mandi_sync                   { lastRunAt, ok, result, source }
const { COMMODITIES, groupAgmarknet, isoDate } = require('./logic');
const MANDIS = require('./mandis');

// "Current daily price of various commodities from various markets (Mandi)": latest day only.
const CURRENT_RESOURCE = '9ef84268-d588-465a-a308-a864a43d0070';
// "Variety-wise Daily Market Prices Data of Commodity": historical rows, used only for backfill.
const HISTORY_RESOURCE = '35985678-0d79-46b4-9ed6-6f13308a1d24';
const PAGE = 1000;
const MAX_PAGES = 10;
const TIMEOUT_MS = 45000; // data.gov.in can hang; never wait forever

/** data.gov.in field names differ in case between datasets (market vs Market): normalise to lower case. */
function lowerKeys(r) {
  const o = {};
  for (const [k, v] of Object.entries(r || {})) o[k.toLowerCase()] = v;
  return o;
}

async function fetchAll(apiKey, resource, filters, fetchImpl = fetch) {
  const rows = [];
  for (let p = 0; p < MAX_PAGES; p++) {
    const url = new URL(`https://api.data.gov.in/resource/${resource}`);
    url.search = new URLSearchParams({
      'api-key': apiKey, format: 'json', limit: String(PAGE), offset: String(p * PAGE),
      ...Object.fromEntries(Object.entries(filters).map(([k, v]) => [`filters[${k}]`, v])),
    }).toString();
    let res;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        res = await fetchImpl(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
      } catch (e) {
        res = { ok: false, status: e.name === 'TimeoutError' ? 'timeout' : [e.message, e.cause && (e.cause.code || e.cause.message)].filter(Boolean).join(': ') };
      }
      if (res.ok || (typeof res.status === 'number' && res.status < 500)) break;
      await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const body = await res.json();
    const recs = (body.records || []).map(lowerKeys);
    rows.push(...recs);
    if (recs.length < PAGE) break;
  }
  return rows;
}

/** Writes rows (already for one crop) to Firestore, one doc per arrival date. Returns the dates written. */
async function writeDays(db, FieldValue, crop, rows) {
  const byDate = {};
  for (const r of rows) {
    const d = isoDate(r.arrival_date);
    if (d) (byDate[d] = byDate[d] || []).push(r);
  }
  const dates = Object.keys(byDate).sort();
  for (const date of dates) {
    await db.collection('mandi_prices').doc(crop).collection('days').doc(date)
      .set({ markets: groupAgmarknet(byDate[date], MANDIS), updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  }
  if (dates.length) {
    const last = dates[dates.length - 1];
    const metaRef = db.collection('mandi_prices').doc(crop);
    const prev = (await metaRef.get()).data() || {};
    if (!prev.lastDate || prev.lastDate <= last) {
      await metaRef.set({
        lastDate: last,
        markets: Object.keys(groupAgmarknet(byDate[last], MANDIS)).length,
        updatedAt: FieldValue.serverTimestamp(),
      }, { merge: true });
    }
  }
  return dates;
}

/** Latest prices for every crop. */
async function importMandiPrices({ db, FieldValue, apiKey, source = 'unknown', fetchImpl = fetch }) {
  if (!apiKey || apiKey === 'not-set') return { skipped: 'DATA_GOV_IN_API_KEY not set' };
  const result = {};
  let ok = true;
  for (const [crop, agName] of Object.entries(COMMODITIES)) {
    try {
      const rows = await fetchAll(apiKey, CURRENT_RESOURCE, { commodity: agName }, fetchImpl);
      const dates = await writeDays(db, FieldValue, crop, rows);
      result[crop] = { rows: rows.length, dates };
    } catch (e) {
      ok = false;
      result[crop] = { error: String(e.message || e) };
    }
  }
  try {
    await db.collection('config').doc('mandi_sync')
      .set({ lastRunAt: FieldValue.serverTimestamp(), ok, result: JSON.stringify(result), source }, { merge: true });
  } catch (e) {
    result._status = { error: String(e.message || e) };
  }
  return result;
}

/**
 * Fills past days from the historical dataset so the correlation screen has real
 * history from day one. Best effort: if that dataset is unavailable, history
 * still builds up day by day from the regular import.
 */
async function backfillMandiPrices({ db, FieldValue, apiKey, days = 30, fetchImpl = fetch, log = console.log }) {
  if (!apiKey || apiKey === 'not-set') return { skipped: 'DATA_GOV_IN_API_KEY not set' };
  const result = {};
  const today = new Date(Date.now() + 5.5 * 3600e3); // IST
  let emptyDays = 0;
  for (let i = 1; i <= days; i++) {
    const d = new Date(today.getTime() - i * 864e5);
    const ddmmyyyy = `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}`;
    let dayRows = 0;
    await Promise.all(Object.entries(COMMODITIES).map(async ([crop, agName]) => {
      const r = (result[crop] = result[crop] || { rows: 0 });
      try {
        const rows = await fetchAll(apiKey, HISTORY_RESOURCE, { Commodity: agName, Arrival_Date: ddmmyyyy }, fetchImpl);
        await writeDays(db, FieldValue, crop, rows);
        r.rows += rows.length;
        dayRows += rows.length;
      } catch (e) {
        r.error = String(e.message || e);
      }
    }));
    log(`backfill ${ddmmyyyy}: ${dayRows} rows`);
    // The historical dataset is not always available; don't spend the whole run on it.
    emptyDays = dayRows ? 0 : emptyDays + 1;
    if (emptyDays >= 4) { log('backfill: no rows for 4 days in a row, stopping'); break; }
  }
  return result;
}

module.exports = { importMandiPrices, backfillMandiPrices, fetchAll, writeDays, lowerKeys, CURRENT_RESOURCE, HISTORY_RESOURCE };
