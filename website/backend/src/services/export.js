// Export price data + farmer-facing margin comparison.
// NOTE: There is no free official real-time API for commodity FOB prices. Rows are maintained via the admin API
// (POST /api/admin/export-prices) from APEDA / DGCIS / exporter quotes / trade publications. Demo rows are flagged.
const config = require('../config');
const db = require('../db');
const { latestPrices } = require('./mandi');

let fx = { rate: config.usdInr, live: false, at: 0 };
async function usdInr() {
  if (Date.now() - fx.at < 6 * 3600e3) return fx;
  fx.at = Date.now();
  try {
    const r = await fetch('https://open.er-api.com/v6/latest/USD', { signal: AbortSignal.timeout(4000) });
    const j = await r.json();
    if (j?.rates?.INR > 50 && j.rates.INR < 200) fx = { rate: +j.rates.INR.toFixed(2), live: true, at: Date.now() };
  } catch { fx = { rate: config.usdInr, live: false, at: Date.now() }; }
  return fx;
}

// Default cost assumptions (₹/quintal). Farmers can edit them in the UI; admins can override per row.
const DEFAULT_COSTS = { processing_cost: 120, port_cost: 180, exporter_margin_pct: 8 };

function seedExportDemo() {
  if (db.prepare('SELECT 1 FROM export_prices LIMIT 1').get()) return;
  const d = new Date().toISOString().slice(0, 10);
  const rows = [
    ['Rice', 'Basmati rice 1121 (steam)', 'Middle East', 1050, 'Indicative demo value'],
    ['Rice', 'Non-basmati white rice', 'Africa', 420, 'Demo. Check DGFT for export policy / MEP / duty'],
    ['Wheat', 'Milling wheat', 'Global', 300, 'Demo. Wheat exports may be restricted: check DGFT notifications'],
    ['Maize', 'Yellow maize (feed grade)', 'South-East Asia', 255, 'Demo value'],
    ['Bajra(Pearl Millet/Cumbu)', 'Pearl millet', 'Global', 330, 'Demo value'],
    ['Gram', 'Chickpea (desi)', 'Global', 720, 'Demo. Check import/export policy'],
    ['Mustard', 'Mustard seed', 'Europe', 640, 'Demo value'],
    ['Soyabean', 'Soybean meal', 'Asia', 440, 'Demo value'],
  ];
  const ins = db.prepare("INSERT OR IGNORE INTO export_prices(commodity,product,destination,fob_usd_mt,price_date,source,note) VALUES(?,?,?,?,?,'demo',?)");
  db.tx(() => rows.forEach(([c, p, dest, fob, note]) => ins.run(c, p, dest, fob, d, note)));
}

async function list() {
  const f = await usdInr();
  const rows = db.prepare('SELECT * FROM export_prices ORDER BY commodity, product').all();
  return { usd_inr: f.rate, usd_inr_live: f.live, default_costs: DEFAULT_COSTS, prices: rows.map((r) => ({ ...r, export_price_inr_qtl: Math.round((r.fob_usd_mt * f.rate) / 10) })) };
}

// Compare export value with what nearby mandis pay for the same commodity.
async function compare({ commodity, lat, lng, radiusKm, transportRate }) {
  const f = await usdInr();
  const ex = db.prepare('SELECT * FROM export_prices WHERE commodity=?').all(commodity);
  let mandis = latestPrices(commodity, { lat, lng, transportRate }).filter((m) => m.distance_km != null);
  const near = mandis.filter((m) => m.distance_km <= radiusKm);
  const used = (near.length ? near : mandis.sort((a, b) => a.distance_km - b.distance_km).slice(0, 5)).slice(0, 10);
  const best = used.reduce((a, b) => (b.net_price > a.net_price ? b : a), used[0]);
  const avg = used.length ? Math.round(used.reduce((s, m) => s + m.modal_price, 0) / used.length) : null;
  return {
    commodity, usd_inr: f.rate, usd_inr_live: f.live, default_costs: DEFAULT_COSTS, within_radius: near.length > 0,
    domestic: { mandis_considered: used.length, avg_modal: avg, best_mandi: best ? { name: best.name, state: best.state, distance_km: best.distance_km, modal_price: best.modal_price, net_price: best.net_price } : null },
    export: ex.map((r) => ({ ...r, export_price_inr_qtl: Math.round((r.fob_usd_mt * f.rate) / 10),
      costs: { processing_cost: r.processing_cost ?? DEFAULT_COSTS.processing_cost, port_cost: r.port_cost ?? DEFAULT_COSTS.port_cost, exporter_margin_pct: r.exporter_margin_pct ?? DEFAULT_COSTS.exporter_margin_pct } })),
  };
}
module.exports = { list, compare, seedExportDemo, usdInr };
