// Pure business rules, kept separate so they can be unit-tested without Firebase.

const COMMODITIES = {
  // app crop name -> Agmarknet commodity name
  'Wheat': 'Wheat',
  'Paddy (Basmati)': 'Paddy(Dhan)(Basmati)',
  'Paddy (Non-Basmati)': 'Paddy(Dhan)(Common)',
  'Mustard': 'Mustard',
  'Bengal Gram': 'Bengal Gram(Gram)(Whole)',
  'Maize': 'Maize',
  'Soybean': 'Soyabean',
  'Bajra': 'Bajra(Pearl Millet/Cumbu)',
  'Arhar (Tur)': 'Arhar (Tur/Red Gram)(Whole)',
  'Cotton': 'Cotton',
  'Onion': 'Onion',
  'Potato': 'Potato',
};

// Default charges; the live values come from Firestore `config/fees` (Admin can edit in the app).
const DEFAULT_FEES = {
  transportRsPerQtlPerKm: 0.35, // ≈ ₹3.5 per tonne-km truck freight
  platformFeePercent: 1.5, // arhtiya ~2.5%, agri B2B platforms 1–2%
  logisticsRsPerQtl: 20, // loading/unloading, cleaning, weighing, short local transport
};

function distanceKm(lat1, lng1, lat2, lng2) {
  const r = 6371;
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLng = rad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return r * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** Returns an error string, or null if the bid is valid. */
function validateBid(lot, { pricePerQtl, quantityQtl, validDays }, now = new Date()) {
  if (!lot) return 'Lot not found';
  if (lot.status !== 'open') return 'Bidding is closed for this lot';
  const closes = lot.closesAt && lot.closesAt.toDate ? lot.closesAt.toDate() : new Date(lot.closesAt);
  if (closes && closes < now) return 'Bidding time is over';
  if (!(typeof pricePerQtl === 'number' && pricePerQtl > 0 && pricePerQtl < 100000)) return 'Invalid price';
  if (!(typeof quantityQtl === 'number' && quantityQtl > 0)) return 'Invalid quantity';
  if (quantityQtl > lot.totalQtl) return `Quantity cannot exceed ${lot.totalQtl} qtl`;
  if (!(Number.isInteger(validDays) && validDays >= 1 && validDays <= 15)) return 'Validity must be 1–15 days';
  return null;
}

function fees(cfg) {
  const out = { ...DEFAULT_FEES };
  for (const k of Object.keys(DEFAULT_FEES)) if (cfg && typeof cfg[k] === 'number' && cfg[k] >= 0) out[k] = cfg[k];
  return out;
}

function settlement(lot, bid, cfg) {
  const f = fees(cfg);
  const sale = bid.pricePerQtl * bid.quantityQtl;
  const fee = (sale * f.platformFeePercent) / 100;
  const logistics = bid.quantityQtl * f.logisticsRsPerQtl;
  const net = sale - fee - logistics;
  // Each farmer sells the same fraction of their pooled quantity (a bid may be for part of the lot).
  // Amounts are rounded to whole rupees; the last share absorbs rounding so shares add up to the net.
  const members = (lot.members || []).filter((m) => !m.declined && m.quantityQtl > 0);
  const pooled = members.reduce((t, m) => t + m.quantityQtl, 0) || 1;
  const netR = Math.round(net);
  let given = 0;
  const shares = members.map((m, i) => {
    const amount = i === members.length - 1 ? netR - given : Math.round((net * m.quantityQtl) / pooled);
    given += amount;
    return {
      farmerId: m.farmerId,
      pooledQtl: m.quantityQtl,
      quantityQtl: Math.round(((m.quantityQtl * bid.quantityQtl) / pooled) * 100) / 100,
      amount,
      paymentStatus: 'pending',
    };
  });
  return { sale, fee, logistics, net, shares, platformFeePercent: f.platformFeePercent, logisticsRsPerQtl: f.logisticsRsPerQtl };
}

/** "Indore(F&V)", "Karnal APMC" -> "indore", "karnal": Agmarknet adds suffixes to market names. */
function mandiKey(name) {
  return String(name || '').toLowerCase().replace(/\(.*?\)/g, '').replace(/\b(apmc|mandi|grain market)\b/g, '').replace(/[^a-z]/g, '');
}
const _idxCache = new WeakMap();
function mandiIndex(known) {
  if (!known) return new Map();
  if (!_idxCache.has(known)) _idxCache.set(known, new Map(Object.entries(known).map(([k, v]) => [mandiKey(k), v])));
  return _idxCache.get(known);
}

/** Agmarknet rows -> { market: {modal,min,max,state,district,variety,lat,lng} }, highest modal per market. */
function groupAgmarknet(records, knownMandis) {
  const out = {};
  const idx = mandiIndex(knownMandis);
  for (const r of records || []) {
    const modal = Number(r.modal_price);
    if (!r.market || !(modal > 0)) continue;
    const prev = out[r.market];
    if (prev && prev.modal >= modal) continue;
    const k = idx.get(mandiKey(r.market));
    out[r.market] = {
      modal,
      min: Number(r.min_price) || modal,
      max: Number(r.max_price) || modal,
      state: r.state || '',
      district: r.district || '',
      variety: r.variety || '',
      ...(k ? { lat: k.lat, lng: k.lng } : {}),
    };
  }
  return out;
}

/** dd/mm/yyyy -> yyyy-mm-dd */
function isoDate(ddmmyyyy) {
  const p = String(ddmmyyyy || '').split('/');
  if (p.length !== 3) return null;
  return `${p[2]}-${p[1].padStart(2, '0')}-${p[0].padStart(2, '0')}`;
}

module.exports = { DEFAULT_FEES, fees, COMMODITIES, distanceKm, validateBid, settlement, groupAgmarknet, isoDate, mandiKey };
