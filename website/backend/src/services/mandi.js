// Mandi price ingestion (Agmarknet via data.gov.in) + cross-mandi correlation analytics
const config = require('../config');
const db = require('../db');
const { haversineKm, roadKm, geocode } = require('./geo');
const { mean, median, stdev, pearson, pctChanges } = require('./stats');

const COMMODITIES = ['Wheat', 'Rice', 'Paddy(Dhan)(Common)', 'Maize', 'Bajra(Pearl Millet/Cumbu)', 'Jowar(Sorghum)', 'Gram', 'Arhar (Tur/Red Gram)(Whole)', 'Mustard', 'Soyabean'];

// Known major mandis with coordinates so live Agmarknet rows can be placed on the map even without Google keys.
const KNOWN_MANDIS = [
  ['Khanna', 'Ludhiana', 'Punjab', 30.70, 76.22], ['Ludhiana', 'Ludhiana', 'Punjab', 30.90, 75.85],
  ['Amritsar', 'Amritsar', 'Punjab', 31.63, 74.87], ['Karnal', 'Karnal', 'Haryana', 29.69, 76.99],
  ['Kaithal', 'Kaithal', 'Haryana', 29.80, 76.40], ['Hisar', 'Hisar', 'Haryana', 29.15, 75.72],
  ['Sirsa', 'Sirsa', 'Haryana', 29.53, 75.03], ['Azadpur', 'Delhi', 'Delhi', 28.71, 77.17],
  ['Meerut', 'Meerut', 'Uttar Pradesh', 28.98, 77.71], ['Agra', 'Agra', 'Uttar Pradesh', 27.18, 78.01],
  ['Lucknow', 'Lucknow', 'Uttar Pradesh', 26.85, 80.95], ['Bareilly', 'Bareilly', 'Uttar Pradesh', 28.37, 79.43],
  ['Kanpur', 'Kanpur Nagar', 'Uttar Pradesh', 26.45, 80.33], ['Patna', 'Patna', 'Bihar', 25.60, 85.14],
  ['Muzaffarpur', 'Muzaffarpur', 'Bihar', 26.12, 85.39], ['Jaipur', 'Jaipur', 'Rajasthan', 26.91, 75.79],
  ['Kota', 'Kota', 'Rajasthan', 25.18, 75.84], ['Indore', 'Indore', 'Madhya Pradesh', 22.72, 75.86],
  ['Bhopal', 'Bhopal', 'Madhya Pradesh', 23.26, 77.41], ['Ujjain', 'Ujjain', 'Madhya Pradesh', 23.18, 75.78],
  ['Ahmedabad', 'Ahmedabad', 'Gujarat', 23.02, 72.57], ['Rajkot', 'Rajkot', 'Gujarat', 22.30, 70.80],
  ['Pune', 'Pune', 'Maharashtra', 18.52, 73.86], ['Nagpur', 'Nagpur', 'Maharashtra', 21.15, 79.09],
  ['Hyderabad', 'Hyderabad', 'Telangana', 17.38, 78.48], ['Nizamabad', 'Nizamabad', 'Telangana', 18.67, 78.09],
  ['Guntur', 'Guntur', 'Andhra Pradesh', 16.31, 80.44], ['Raichur', 'Raichur', 'Karnataka', 16.21, 77.36],
  ['Thanjavur', 'Thanjavur', 'Tamil Nadu', 10.79, 79.14], ['Kolkata', 'Kolkata', 'West Bengal', 22.57, 88.36],
  ['Raipur', 'Raipur', 'Chattisgarh', 21.25, 81.63], ['Cuttack', 'Cuttack', 'Odisha', 20.46, 85.88],
];
const norm = (s) => (s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const knownIndex = new Map(KNOWN_MANDIS.map((m) => [norm(m[0]) + '|' + norm(m[2]), m]));

function upsertMandi(name, district, state, lat = null, lng = null, geo_source = null) {
  const row = db.prepare(`SELECT id, lat FROM mandis WHERE name=? AND IFNULL(district,'')=? AND state=?`).get(name, district || '', state);
  if (row) return row.id;
  const k = knownIndex.get(norm(name) + '|' + norm(state));
  if (k && lat == null) { lat = k[3]; lng = k[4]; geo_source = 'builtin'; }
  return Number(db.prepare('INSERT INTO mandis(name,district,state,lat,lng,geo_source) VALUES(?,?,?,?,?,?)')
    .run(name, district || '', state, lat, lng, geo_source).lastInsertRowid);
}

const parseDate = (s) => { const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s || ''); return m ? `${m[3]}-${m[2]}-${m[1]}` : null; };

// Pull latest records from data.gov.in "Current daily price of various commodities from various markets (Mandi)"
async function syncLive({ commodities = COMMODITIES, pages = 5 } = {}) {
  if (!config.dataGovKey) return { skipped: 'DATA_GOV_IN_API_KEY not set' };
  const up = db.prepare(`INSERT INTO mandi_prices(mandi_id,commodity,variety,arrival_date,min_price,max_price,modal_price,source)
    VALUES(?,?,?,?,?,?,?, 'agmarknet') ON CONFLICT(mandi_id,commodity,variety,arrival_date) DO UPDATE SET
    min_price=excluded.min_price,max_price=excluded.max_price,modal_price=excluded.modal_price,source='agmarknet'`);
  let n = 0;
  for (const c of commodities) {
    for (let p = 0; p < pages; p++) {
      const u = new URL(`https://api.data.gov.in/resource/${config.mandiResourceId}`);
      u.search = new URLSearchParams({ 'api-key': config.dataGovKey, format: 'json', limit: '500', offset: String(p * 500), 'filters[commodity]': c }).toString();
      let j;
      try { const r = await fetch(u); if (!r.ok) throw new Error('HTTP ' + r.status); j = await r.json(); }
      catch (e) { console.warn('[mandi sync]', c, e.message); break; }
      const recs = j.records || [];
      db.tx(() => {
        for (const r of recs) {
          const date = parseDate(r.arrival_date), modal = Number(r.modal_price);
          if (!date || !(modal > 0)) continue;
          const mid = upsertMandi(r.market, r.district, r.state);
          up.run(mid, r.commodity, r.variety || '', date, Number(r.min_price) || null, Number(r.max_price) || null, modal);
          n++;
        }
      });
      if (recs.length < 500) break;
    }
  }
  // Locate any mandi still without coordinates using Google Geocoding (if configured)
  if (config.googleMapsKey) {
    for (const m of db.prepare('SELECT * FROM mandis WHERE lat IS NULL LIMIT 60').all()) {
      const g = await geocode(`${m.name} mandi, ${m.district}, ${m.state}, India`).catch(() => null);
      if (g) db.prepare('UPDATE mandis SET lat=?,lng=?,geo_source=? WHERE id=?').run(g.lat, g.lng, 'google', m.id);
    }
  }
  db.setMeta('mandi_last_sync', new Date().toISOString());
  return { upserted: n };
}

// ---- Demo data: clearly flagged source='demo'. Shared national trend + regional offset + mandi noise. ----
function seedDemoPrices() {
  if (db.prepare("SELECT 1 FROM mandi_prices LIMIT 1").get()) return;
  const base = { Wheat: 2425, Rice: 3300, Maize: 2250, 'Bajra(Pearl Millet/Cumbu)': 2600, 'Jowar(Sorghum)': 3300, Gram: 5500, Mustard: 5800, Soyabean: 4600, 'Arhar (Tur/Red Gram)(Whole)': 7500, 'Paddy(Dhan)(Common)': 2300 };               // ₹/qtl approx. MSP-level baselines
  const regional = { Punjab: -40, Haryana: -30, 'Uttar Pradesh': 0, Rajasthan: 20, 'Madhya Pradesh': -20, Bihar: 80, Gujarat: 50, Maharashtra: 90, Telangana: 70, 'West Bengal': 110, Delhi: 60, 'Andhra Pradesh': 60, Karnataka: 80, 'Tamil Nadu': 120, Chattisgarh: 10, Odisha: 40 };
  let seed = 42; const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296 - 0.5; };
  const days = 60, today = new Date();
  const ins = db.prepare(`INSERT OR IGNORE INTO mandi_prices(mandi_id,commodity,variety,arrival_date,min_price,max_price,modal_price,source) VALUES(?,?,?,?,?,?,?,'demo')`);
  db.tx(() => {
    for (const k of KNOWN_MANDIS) {
      const mid = upsertMandi(k[0], k[1], k[2]);
      for (const [crop, b] of Object.entries(base)) {
        let trend = 0; let local = 0;
        const shared = []; // identical national shocks for all mandis (seeded separately per crop)
        let s2 = crop.length * 7919; const r2 = () => { s2 = (s2 * 1103515245 + 12345) % 2147483648; return s2 / 2147483648 - 0.5; };
        for (let i = 0; i < days; i++) shared.push(r2() * 28);
        for (let i = days - 1; i >= 0; i--) {
          const d = new Date(today - i * 864e5).toISOString().slice(0, 10);
          trend += shared[days - 1 - i]; local = local * 0.6 + rnd() * 14;
          const modal = Math.round(b + (regional[k[2]] || 0) + trend + local);
          ins.run(mid, crop, '', d, modal - 70, modal + 90, modal);
        }
      }
    }
  });
  console.log('[mandi] seeded DEMO price history (flagged source=demo)');
}

function latestPrices(commodity, { state, lat, lng, transportRate = config.defaultTransportRate } = {}) {
  const rows = db.prepare(`
    SELECT m.id mandi_id, m.name, m.district, m.state, m.lat, m.lng, p.arrival_date, p.min_price, p.max_price, p.modal_price, p.source
    FROM mandi_prices p JOIN mandis m ON m.id=p.mandi_id
    WHERE p.commodity=? AND p.arrival_date = (SELECT MAX(arrival_date) FROM mandi_prices p2 WHERE p2.mandi_id=p.mandi_id AND p2.commodity=p.commodity)
    ${state ? 'AND m.state=?' : ''} GROUP BY m.id ORDER BY m.state, m.name`).all(...[commodity, ...(state ? [state] : [])]);
  const out = rows.map((r) => {
    const o = { ...r };
    if (lat != null && r.lat != null) {
      o.distance_km = +haversineKm(lat, lng, r.lat, r.lng).toFixed(1);
      o.est_transport_per_qtl = Math.round(roadKm(o.distance_km) * transportRate);
      o.net_price = Math.round(r.modal_price - o.est_transport_per_qtl);   // what the farmer keeps per quintal before fees
    }
    return o;
  });
  if (lat != null) out.sort((a, b) => (b.net_price ?? -1) - (a.net_price ?? -1));
  return out;
}

// Correlation of a reference mandi's price series against every other mandi (same commodity).
function correlation(commodity, baseMandiId, days = 60) {
  const since = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10);
  const rows = db.prepare(`SELECT mandi_id, arrival_date, AVG(modal_price) p FROM mandi_prices
    WHERE commodity=? AND arrival_date>=? GROUP BY mandi_id, arrival_date ORDER BY arrival_date`).all(commodity, since);
  const series = new Map();
  for (const r of rows) { if (!series.has(r.mandi_id)) series.set(r.mandi_id, new Map()); series.get(r.mandi_id).set(r.arrival_date, r.p); }
  const base = series.get(baseMandiId);
  if (!base) return null;
  const bm = db.prepare('SELECT * FROM mandis WHERE id=?').get(baseMandiId);
  const out = [];
  for (const [mid, s] of series) {
    if (mid === baseMandiId) continue;
    const dates = [...base.keys()].filter((d) => s.has(d)).sort();
    if (dates.length < 8) continue;
    const a = dates.map((d) => base.get(d)), b = dates.map((d) => s.get(d));
    const m = db.prepare('SELECT * FROM mandis WHERE id=?').get(mid);
    out.push({
      mandi_id: mid, name: m.name, district: m.district, state: m.state,
      overlap_days: dates.length,
      level_correlation: +(pearson(a, b) ?? 0).toFixed(3),
      change_correlation: (() => { const r = pearson(pctChanges(a), pctChanges(b)); return r == null ? null : +r.toFixed(3); })(),
      avg_spread: Math.round(mean(b) - mean(a)),                      // this mandi minus the base mandi, ₹/qtl
      distance_km: bm.lat != null && m.lat != null ? +haversineKm(bm.lat, bm.lng, m.lat, m.lng).toFixed(0) : null,
    });
  }
  out.sort((x, y) => (y.change_correlation ?? -2) - (x.change_correlation ?? -2));
  return { base: { id: bm.id, name: bm.name, state: bm.state }, commodity, days, results: out };
}

// All mandis within radius, each with latest modal price of every commodity (optionally filtered)
function nearbyMandis(lat, lng, radiusKm, commodity) {
  const b = require('./geo').bbox(lat, lng, radiusKm);
  const ms = db.prepare('SELECT * FROM mandis WHERE lat BETWEEN ? AND ? AND lng BETWEEN ? AND ?').all(b.minLat, b.maxLat, b.minLng, b.maxLng)
    .map((m) => ({ ...m, distance_km: +haversineKm(lat, lng, m.lat, m.lng).toFixed(1) })).filter((m) => m.distance_km <= radiusKm).sort((a, b) => a.distance_km - b.distance_km);
  const q = db.prepare(`SELECT commodity, variety, arrival_date, min_price, max_price, modal_price, source FROM mandi_prices p
    WHERE mandi_id=? ${commodity ? 'AND commodity=?' : ''} AND arrival_date=(SELECT MAX(arrival_date) FROM mandi_prices p2 WHERE p2.mandi_id=p.mandi_id AND p2.commodity=p.commodity AND p2.variety=p.variety) ORDER BY commodity`);
  return ms.map((m) => ({ id: m.id, name: m.name, district: m.district, state: m.state, lat: m.lat, lng: m.lng, distance_km: m.distance_km,
    prices: q.all(...(commodity ? [m.id, commodity] : [m.id])) })).filter((m) => m.prices.length);
}

function history(commodity, mandiIds, days = 60) {
  const since = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10);
  return mandiIds.map((id) => {
    const m = db.prepare('SELECT id,name,state FROM mandis WHERE id=?').get(id);
    if (!m) return null;
    const pts = db.prepare('SELECT arrival_date d, AVG(modal_price) p FROM mandi_prices WHERE mandi_id=? AND commodity=? AND arrival_date>=? GROUP BY arrival_date ORDER BY arrival_date').all(id, commodity, since);
    return { ...m, points: pts };
  }).filter(Boolean);
}

function marketSummary(commodity) {
  const latest = latestPrices(commodity);
  const p = latest.map((r) => r.modal_price);
  if (!p.length) return null;
  const hi = latest.reduce((a, b) => (b.modal_price > a.modal_price ? b : a));
  const lo = latest.reduce((a, b) => (b.modal_price < a.modal_price ? b : a));
  return { commodity, mandis: p.length, avg: Math.round(mean(p)), median: Math.round(median(p)), stdev: Math.round(stdev(p) || 0), highest: hi, lowest: lo, spread: hi.modal_price - lo.modal_price };
}

module.exports = { nearbyMandis, syncLive, seedDemoPrices, latestPrices, correlation, history, marketSummary, COMMODITIES };
