/**
 * Cloud Functions added for the YashasviKrishiSetu website (also usable by the app).
 *
 *  declineConsent       callable  invited farmer leaves a pool that is still forming
 *  adminSetRole         callable  admin changes a user's role (farmer/buyer/exporter/agent/admin)
 *  adminVerifyProduce   callable  admin/agent marks produce lab-verified (or removes it)
 *  adminUpdateLot       callable  admin moves a deal dealConfirmed → inTransit → settled, or cancels a forming/open lot
 *  adminMarkPayment     callable  admin marks a farmer's settlement share as paid
 *  submitEnquiry        callable  public contact form (validated, honeypot, rate limited per IP)
 *  nearbyGooglePlaces   callable  Google Places (New) text search proxy; key stays on the server
 *  reverseGeocode       callable  Google Geocoding proxy for state/district/village autofill
 *  refreshFxRate        scheduled daily USD→INR for the export comparison (config/fx)
 */
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { onSchedule } = require('firebase-functions/v2/scheduler');
const { defineSecret } = require('firebase-functions/params');
const admin = require('firebase-admin');
const crypto = require('crypto');
const { FieldValue } = require('firebase-admin/firestore');
const { notify } = require('./notify');
const { distanceKm } = require('./logic');
const v = require('./validate');

const GOOGLE_MAPS_API_KEY = defineSecret('GOOGLE_MAPS_API_KEY');
const db = () => admin.firestore();

/** Append-only audit trail for admin actions (admins can read it; nobody can edit or delete it from a client). */
async function audit(action, by, details) {
  const entry = { action, by, ...details, at: FieldValue.serverTimestamp() };
  console.log(JSON.stringify({ audit: action, by, ...details }));
  await db().collection('audit_logs').add(entry);
}

async function roleOf(uid) {
  if (!uid) throw new HttpsError('unauthenticated', 'Please log in');
  const s = await db().collection('users').doc(uid).get();
  if (!s.exists) throw new HttpsError('failed-precondition', 'Complete registration first');
  return s.data().role;
}
async function requireAdmin(req, alsoAgent = false) {
  const role = await roleOf(req.auth && req.auth.uid);
  if (role === 'admin' || (alsoAgent && role === 'agent')) return role;
  throw new HttpsError('permission-denied', 'Admins only');
}

/** Fixed-window rate limit stored in Firestore (works across instances). Throws resource-exhausted when over. */
async function rateLimit(key, max, windowSec) {
  const id = crypto.createHash('sha256').update(key).digest('hex').slice(0, 40);
  const ref = db().collection('ratelimits').doc(id);
  await db().runTransaction(async (tx) => {
    const s = await tx.get(ref);
    const now = Date.now();
    const d = s.exists ? s.data() : null;
    if (!d || now - d.windowStart > windowSec * 1000) { tx.set(ref, { count: 1, windowStart: now, expireAt: new Date(now + windowSec * 2000) }); return; }
    if (d.count >= max) throw new HttpsError('resource-exhausted', 'Too many requests. Please try again later.');
    tx.update(ref, { count: d.count + 1 });
  });
}
const clientIp = (req) => String((req.rawRequest && (req.rawRequest.headers['x-forwarded-for'] || req.rawRequest.ip)) || 'unknown').split(',')[0].trim();

// ------------------------------------------------------------------ declineConsent
exports.declineConsent = onCall(async (req) => {
  const uid = req.auth && req.auth.uid;
  await roleOf(uid);
  const lotId = v.str(req.data && req.data.lotId, 40);
  if (!lotId) throw new HttpsError('invalid-argument', 'lotId required');
  const ref = db().collection('lots').doc(lotId);
  let result = null;
  await db().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new HttpsError('not-found', 'Lot not found');
    const lot = snap.data();
    if (!(lot.memberUids || []).includes(uid)) throw new HttpsError('permission-denied', 'Not a member of this pool');
    if (lot.status !== 'forming') throw new HttpsError('failed-precondition', 'This pool is no longer waiting for consent');
    if (lot.createdBy === uid) throw new HttpsError('failed-precondition', 'The farmer who created the pool cannot decline it');
    const creatorProduce = (lot.members || []).find((m) => m.farmerId === lot.createdBy && m.produceId);
    const pSnap = creatorProduce ? await tx.get(db().collection('produce').doc(creatorProduce.produceId)) : null;
    const members = (lot.members || []).filter((m) => m.farmerId !== uid);
    const memberUids = (lot.memberUids || []).filter((u) => u !== uid);
    const totalQtl = members.reduce((t, m) => t + (m.quantityQtl || 0), 0);
    let status = lot.status;
    if (members.length < 2) status = 'cancelled';
    else if (members.every((m) => m.consent)) status = 'open';
    tx.update(ref, { members, memberUids, totalQtl, status, declinedUids: FieldValue.arrayUnion(uid) });
    // A cancelled pool gives the creator's produce back to "listed".
    if (status === 'cancelled' && pSnap && pSnap.exists && pSnap.data().status === 'pooled') tx.update(pSnap.ref, { status: 'listed', lotId: FieldValue.delete() });
    result = { status, memberUids };
  });
  if (result.status === 'open') await notify(db(), FieldValue, result.memberUids, 'lotOpen', { lotId }, `/app/lots/${lotId}`);
  if (result.status === 'cancelled') await notify(db(), FieldValue, result.memberUids, 'lotStatus', { lotId, status: 'cancelled' }, `/app/lots/${lotId}`);
  return { ok: true, status: result.status };
});

// ------------------------------------------------------------------ adminSetRole
const ROLES = ['farmer', 'buyer', 'exporter', 'agent', 'admin'];
exports.adminSetRole = onCall(async (req) => {
  await requireAdmin(req);
  const uid = v.str(req.data && req.data.uid, 128);
  const role = req.data && req.data.role;
  if (!uid || !ROLES.includes(role)) throw new HttpsError('invalid-argument', 'uid and a valid role are required');
  if (uid === req.auth.uid) throw new HttpsError('failed-precondition', 'You cannot change your own role');
  const ref = db().collection('users').doc(uid);
  const s = await ref.get();
  if (!s.exists) throw new HttpsError('not-found', 'User not found');
  await ref.update({ role, roleChangedBy: req.auth.uid, roleChangedAt: FieldValue.serverTimestamp() });
  await admin.auth().setCustomUserClaims(uid, { role }).catch(() => {});
  await audit('setRole', req.auth.uid, { targetUid: uid, from: s.data().role || null, to: role });
  return { ok: true };
});

// ------------------------------------------------------------------ adminVerifyProduce
exports.adminVerifyProduce = onCall(async (req) => {
  await requireAdmin(req, true);
  const produceId = v.str(req.data && req.data.produceId, 60);
  const verified = req.data && req.data.verified === true;
  const note = v.str(req.data && req.data.note, 300) || '';
  if (!produceId) throw new HttpsError('invalid-argument', 'produceId required');
  const ref = db().collection('produce').doc(produceId);
  const s = await ref.get();
  if (!s.exists) throw new HttpsError('not-found', 'Produce not found');
  await ref.update({ labVerified: verified, verificationNote: note, verifiedBy: req.auth.uid, verifiedAt: FieldValue.serverTimestamp() });
  const p = s.data();
  await audit('verifyProduce', req.auth.uid, { produceId, verified, note });
  await notify(db(), FieldValue, [p.farmerUid], 'verified', { verified, crop: p.crop, qty: p.quantityQtl, note }, '/app/produce');
  return { ok: true };
});

// ------------------------------------------------------------------ adminUpdateLot
const NEXT = { dealConfirmed: ['inTransit'], inTransit: ['settled'], forming: ['cancelled'], open: ['cancelled'] };
exports.adminUpdateLot = onCall(async (req) => {
  await requireAdmin(req);
  const lotId = v.str(req.data && req.data.lotId, 40);
  const status = req.data && req.data.status;
  if (!lotId || typeof status !== 'string') throw new HttpsError('invalid-argument', 'lotId and status required');
  const ref = db().collection('lots').doc(lotId);
  let notifyUids = [];
  await db().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new HttpsError('not-found', 'Lot not found');
    const lot = snap.data();
    if (!(NEXT[lot.status] || []).includes(status)) throw new HttpsError('failed-precondition', `Cannot move a ${lot.status} lot to ${status}`);
    const sRef = db().collection('settlements').doc(lotId);
    const sSnap = await tx.get(sRef);
    // "Settled" means every farmer has actually been paid, so it needs all shares marked paid first.
    if (status === 'settled') {
      const shares = sSnap.exists ? sSnap.data().shares || [] : [];
      if (!shares.length || shares.some((x) => x.paymentStatus !== 'paid')) throw new HttpsError('failed-precondition', 'Record every farmer payment before marking the deal settled');
    }
    const pooled = status === 'cancelled' ? await Promise.all((lot.members || []).filter((m) => m.produceId).map((m) => tx.get(db().collection('produce').doc(m.produceId)))) : [];
    tx.update(ref, { status, [`${status}At`]: FieldValue.serverTimestamp() });
    if (sSnap.exists) tx.update(sRef, { status });
    pooled.forEach((p) => { if (p.exists && p.data().status === 'pooled') tx.update(p.ref, { status: 'listed', lotId: FieldValue.delete() }); });
    notifyUids = [...(lot.memberUids || []), lot.winnerUid].filter(Boolean);
  });
  await audit('updateLot', req.auth.uid, { lotId, status });
  await notify(db(), FieldValue, notifyUids, 'lotStatus', { lotId, status }, `/app/lots/${lotId}`);
  return { ok: true };
});

// ------------------------------------------------------------------ adminMarkPayment
// Records that a farmer's share WAS PAID outside the platform (bank transfer / UPI). The platform does not
// move money. A payment reference (UTR / transaction id) is required so every "paid" can be traced.
const PAYABLE = ['dealConfirmed', 'inTransit', 'settled'];
const PAY_METHODS = ['bank', 'upi', 'cheque', 'cash', 'other'];
function paymentSummary(shares) {
  const paid = shares.filter((x) => x.paymentStatus === 'paid').length;
  return paid === 0 ? 'pending' : paid === shares.length ? 'paid' : 'partial';
}
exports.adminMarkPayment = onCall(async (req) => {
  await requireAdmin(req);
  const lotId = v.str(req.data && req.data.lotId, 40);
  const farmerId = v.str(req.data && req.data.farmerId, 128);
  const paid = req.data && req.data.paid !== false;
  const reference = v.str(req.data && req.data.reference, 80) || '';
  const method = PAY_METHODS.includes(req.data && req.data.method) ? req.data.method : 'bank';
  if (!lotId || !farmerId) throw new HttpsError('invalid-argument', 'lotId and farmerId required');
  if (paid && reference.length < 4) throw new HttpsError('invalid-argument', 'Enter the payment reference (UTR / transaction id)');
  const ref = db().collection('settlements').doc(lotId);
  let amount = 0;
  await db().runTransaction(async (tx) => {
    const s = await tx.get(ref);
    if (!s.exists) throw new HttpsError('not-found', 'Settlement not found');
    const st = s.data();
    if (!PAYABLE.includes(st.status)) throw new HttpsError('failed-precondition', `Payments cannot be recorded for a ${st.status} deal`);
    if (!paid && st.status === 'settled') throw new HttpsError('failed-precondition', 'This deal is already settled');
    const shares = st.shares || [];
    const share = shares.find((x) => x.farmerId === farmerId);
    if (!share) throw new HttpsError('not-found', 'Farmer not in this settlement');
    amount = share.amount;
    const next = shares.map((x) => (x.farmerId !== farmerId ? x : paid
      ? { ...x, paymentStatus: 'paid', paidAt: new Date(), paidBy: req.auth.uid, paymentRef: reference, paymentMethod: method }
      : { ...x, paymentStatus: 'pending', paidAt: null, paidBy: null, paymentRef: null, paymentMethod: null }));
    tx.update(ref, { shares: next, paymentStatus: paymentSummary(next), updatedAt: FieldValue.serverTimestamp() });
  });
  await audit(paid ? 'recordPayment' : 'undoPayment', req.auth.uid, { lotId, farmerId, amount, method, reference: paid ? reference : null });
  if (paid) await notify(db(), FieldValue, [farmerId], 'paid', { lotId, amount }, `/app/lots/${lotId}`);
  return { ok: true };
});

// ------------------------------------------------------------------ submitEnquiry (public)
const ENQ_ROLES = ['farmer', 'buyer', 'exporter', 'partner', 'investor', 'other'];
exports.submitEnquiry = onCall(async (req) => {
  const d = req.data || {};
  if (d.website) return { ok: true }; // honeypot: silently drop bots
  const name = v.str(d.name, 80);
  const phone = v.str(d.phone, 10);
  const email = v.str(d.email, 120) || '';
  const message = v.str(d.message, 2000);
  const role = ENQ_ROLES.includes(d.role) ? d.role : 'other';
  if (!name || name.length < 2) throw new HttpsError('invalid-argument', 'Please enter your name');
  if (!/^[6-9]\d{9}$/.test(phone || '')) throw new HttpsError('invalid-argument', 'Please enter a valid 10-digit mobile number');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new HttpsError('invalid-argument', 'Please enter a valid email');
  if (!message || message.length < 10) throw new HttpsError('invalid-argument', 'Please write a short message (at least 10 characters)');
  await rateLimit(`enquiry:${clientIp(req)}`, 5, 3600);
  await db().collection('enquiries').add({ name, phone, email, role, message, status: 'new', uid: (req.auth && req.auth.uid) || null, createdAt: FieldValue.serverTimestamp() });
  return { ok: true };
});

// ------------------------------------------------------------------ Google Maps Platform proxies
const PLACE_QUERIES = {
  testingCenter: 'grain quality testing laboratory',
  collectionCenter: 'grain warehouse procurement centre',
  logistics: 'truck transport goods carrier',
};
const mapsKey = () => {
  const k = GOOGLE_MAPS_API_KEY.value();
  return k && k !== 'not-set' ? k : null;
};

exports.nearbyGooglePlaces = onCall({ secrets: [GOOGLE_MAPS_API_KEY] }, async (req) => {
  const uid = req.auth && req.auth.uid;
  await roleOf(uid);
  const { type } = req.data || {};
  const lat = v.num(req.data && req.data.lat), lng = v.num(req.data && req.data.lng);
  const radiusKm = Math.min(Math.max(v.num(req.data && req.data.radiusKm) || 25, 1), 50);
  if (!PLACE_QUERIES[type] || !v.inIndia(lat, lng)) throw new HttpsError('invalid-argument', 'Invalid type or location');
  const key = mapsKey();
  if (!key) return { configured: false, places: [] };
  await rateLimit(`places:${uid}`, 30, 3600); // protects the Maps bill
  const r = await fetch('https://places.googleapis.com/v1/places:searchText', {
    method: 'POST',
    signal: AbortSignal.timeout(10000),
    headers: {
      'Content-Type': 'application/json', 'X-Goog-Api-Key': key,
      'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress,places.location,places.nationalPhoneNumber,places.rating,places.googleMapsUri',
    },
    body: JSON.stringify({ textQuery: PLACE_QUERIES[type], languageCode: 'en', regionCode: 'IN', maxResultCount: 15, locationBias: { circle: { center: { latitude: lat, longitude: lng }, radius: radiusKm * 1000 } } }),
  });
  if (!r.ok) { console.warn('places error', r.status, (await r.text()).slice(0, 300)); throw new HttpsError('unavailable', 'Google Places is not available right now'); }
  const j = await r.json();
  const places = (j.places || []).map((p) => ({
    id: `g_${p.id}`, type, name: (p.displayName && p.displayName.text) || 'Unnamed', address: p.formattedAddress || '',
    lat: p.location.latitude, lng: p.location.longitude, phone: p.nationalPhoneNumber || '', rating: p.rating || null, mapsUrl: p.googleMapsUri || null,
  })).filter((p) => distanceKm(lat, lng, p.lat, p.lng) <= radiusKm * 1.5);
  return { configured: true, places };
});

exports.reverseGeocode = onCall({ secrets: [GOOGLE_MAPS_API_KEY] }, async (req) => {
  const uid = req.auth && req.auth.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Please log in');
  const lat = v.num(req.data && req.data.lat), lng = v.num(req.data && req.data.lng);
  if (!v.inIndia(lat, lng)) throw new HttpsError('invalid-argument', 'Location must be in India');
  const key = mapsKey();
  if (!key) return { configured: false };
  await rateLimit(`geocode:${uid}`, 20, 3600);
  const r = await fetch(`https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&language=en&key=${key}`, { signal: AbortSignal.timeout(8000) });
  const j = await r.json();
  if (j.status !== 'OK' || !(j.results || []).length) return { configured: true };
  const comps = j.results[0].address_components;
  const pick = (t) => (comps.find((c) => c.types.includes(t)) || {}).long_name;
  return {
    configured: true, address: j.results[0].formatted_address,
    state: pick('administrative_area_level_1'), district: pick('administrative_area_level_3') || pick('administrative_area_level_2'),
    village: pick('locality') || pick('sublocality') || pick('administrative_area_level_4'),
  };
});

// ------------------------------------------------------------------ refreshFxRate (daily 9 AM IST)
async function refreshFx(fetchImpl = fetch) {
  const ref = db().collection('config').doc('fx');
  const cur = (await ref.get()).data();
  if (cur && cur.source === 'admin') return { skipped: 'admin override' };
  const r = await fetchImpl('https://open.er-api.com/v6/latest/USD', { signal: AbortSignal.timeout(8000) });
  const j = await r.json();
  const inr = j && j.rates && j.rates.INR;
  if (!(inr > 50 && inr < 200)) throw new Error('Unexpected FX response');
  await ref.set({ usdInr: Math.round(inr * 100) / 100, source: 'open.er-api.com', updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  return { usdInr: inr };
}
exports.refreshFxRate = onSchedule({ schedule: '0 9 * * *', timeZone: 'Asia/Kolkata' }, async () => { await refreshFx(); });
module.exports._internal = { paymentSummary, rateLimit, refreshFx };
