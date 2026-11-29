// Pure business rules, kept separate so they can be unit-tested without Firebase.

const COMMODITIES = {
  // app crop name -> Agmarknet commodity name
  'Wheat': 'Wheat',
  'Paddy (Basmati)': 'Paddy(Dhan)(Basmati)',
  'Paddy (Non-Basmati)': 'Paddy(Dhan)(Common)',
  'Mustard': 'Mustard',
  'Bengal Gram': 'Bengal Gram(Gram)(Whole)',
  'Maize': 'Maize',
};

const PLATFORM_FEE_PERCENT = 1; // ASSUMPTION — change as per business
const LOGISTICS_RS_PER_QTL = 15; // ASSUMPTION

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

function settlement(lot, bid) {
  const sale = bid.pricePerQtl * bid.quantityQtl;
  const fee = (sale * PLATFORM_FEE_PERCENT) / 100;
  const logistics = bid.quantityQtl * LOGISTICS_RS_PER_QTL;
  const net = sale - fee - logistics;
  const shares = lot.members.map((m) => ({
    farmerId: m.farmerId,
    quantityQtl: m.quantityQtl,
    amount: Math.round((net * m.quantityQtl) / lot.totalQtl),
    paymentStatus: 'pending',
  }));
  return { sale, fee, logistics, net, shares, platformFeePercent: PLATFORM_FEE_PERCENT };
}

/** Agmarknet rows -> { market: {modal,min,max,state,district,variety,lat,lng} }, highest modal per market. */
function groupAgmarknet(records, knownMandis) {
  const out = {};
  for (const r of records || []) {
    const modal = Number(r.modal_price);
    if (!r.market || !(modal > 0)) continue;
    const prev = out[r.market];
    if (prev && prev.modal >= modal) continue;
    const k = knownMandis[r.market];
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

module.exports = { COMMODITIES, distanceKm, validateBid, settlement, groupAgmarknet, isoDate };
