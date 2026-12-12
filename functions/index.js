/**
 * YashasviKrishiSetu Cloud Functions (region asia-south1 / Mumbai).
 *
 *  createPool        callable  farmer creates a pooled lot from own produce + nearby farmers
 *  giveConsent       callable  an invited farmer agrees to join the pool (lot opens when all agree)
 *  placeBid          callable  buyer/exporter bids (validated on the server)
 *  acceptBid         callable  lot member/admin accepts a bid -> deal + settlement statement
 *  fetchMandiPrices  scheduled 10 AM, 1, 4, 7, 10 PM IST: Agmarknet prices -> mandi_prices/{crop}/days/{date}
 *                    (the same import also runs from GitHub Actions: .github/workflows/mandi-prices.yml)
 *  fetchMandiPricesNow  callable (admin) to run the price import on demand
 *
 *  Website extras (web.js): declineConsent, adminSetRole, adminVerifyProduce, adminUpdateLot,
 *  adminMarkPayment, submitEnquiry (rate-limited contact form), nearbyGooglePlaces + reverseGeocode
 *  (optional secret GOOGLE_MAPS_API_KEY), refreshFxRate (daily USD→INR for export comparison).
 *  Bilingual in-app notifications are written by notify.js to users/{uid}/notifications.
 */
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { onSchedule } = require('firebase-functions/v2/scheduler');
const { defineSecret } = require('firebase-functions/params');
const { setGlobalOptions } = require('firebase-functions/v2');
const admin = require('firebase-admin');
const { COMMODITIES, distanceKm, validateBid, settlement } = require('./logic');
const { importMandiPrices, backfillMandiPrices } = require('./mandi-sync');
const { notify } = require('./notify');

admin.initializeApp();
const db = admin.firestore();
const { FieldValue, Timestamp } = require('firebase-admin/firestore');
setGlobalOptions({ region: 'asia-south1', maxInstances: 10 });

const DATA_GOV_IN_API_KEY = defineSecret('DATA_GOV_IN_API_KEY');

async function profileOf(uid) {
  if (!uid) throw new HttpsError('unauthenticated', 'Please log in');
  const snap = await db.collection('users').doc(uid).get();
  if (!snap.exists) throw new HttpsError('failed-precondition', 'Complete registration first');
  return snap.data();
}

// ------------------------------------------------------------------ createPool
exports.createPool = onCall(async (req) => {
  const uid = req.auth && req.auth.uid;
  const me = await profileOf(uid);
  if (me.role !== 'farmer' && me.role !== 'admin') throw new HttpsError('permission-denied', 'Only farmers can create pools');
  const { crop, grade, variety = '', ownProduceId, placeIds = [], lat, lng, region = '', collectionCenter = null } = req.data || {};
  if (!COMMODITIES[crop]) throw new HttpsError('invalid-argument', 'Unknown crop');
  if (!['A', 'B', 'C'].includes(grade)) throw new HttpsError('invalid-argument', 'Invalid grade');
  if (!Array.isArray(placeIds) || placeIds.length > 50) throw new HttpsError('invalid-argument', 'Too many farmers');

  const members = [];
  const names = {};
  const memberUids = [];
  const pooledProduce = [];

  if (ownProduceId) {
    const p = await db.collection('produce').doc(ownProduceId).get();
    if (!p.exists || p.data().farmerUid !== uid) throw new HttpsError('permission-denied', 'Not your produce');
    const d = p.data();
    if (d.status !== 'listed' || d.crop !== crop || d.grade !== grade) throw new HttpsError('failed-precondition', 'Produce does not match pool');
    members.push({ farmerId: uid, quantityQtl: d.quantityQtl, distanceKm: 0, consent: true, produceId: ownProduceId });
    names[uid] = me.name || '';
    memberUids.push(uid);
    pooledProduce.push(p.ref);
  }

  for (const id of placeIds) {
    const s = await db.collection('places').doc(id).get();
    if (!s.exists) continue;
    const d = s.data();
    if (d.type !== 'farmer' || d.crop !== crop || d.grade !== grade || d.active === false) continue;
    const farmerId = d.ownerUid || id; // seeded sample farmers have no account
    if (memberUids.includes(farmerId)) continue;
    members.push({
      farmerId,
      quantityQtl: d.quantityQtl || 0,
      distanceKm: typeof lat === 'number' ? Math.round(distanceKm(lat, lng, d.lat, d.lng) * 10) / 10 : 0,
      // Real farmers must confirm; sample farmers (no account) are treated as consented for demos.
      consent: !d.ownerUid,
      produceId: d.produceId || null,
    });
    names[farmerId] = d.name || '';
    if (d.ownerUid) memberUids.push(d.ownerUid);
  }
  if (members.length < 2) throw new HttpsError('failed-precondition', 'A pool needs at least 2 farmers');

  const totalQtl = members.reduce((t, m) => t + m.quantityQtl, 0);
  const lotId = await db.runTransaction(async (tx) => {
    const cRef = db.collection('counters').doc('lots');
    const c = await tx.get(cRef);
    const n = (c.exists ? c.data().value : 0) + 1;
    const id = `YKS-LOT-${String(n).padStart(4, '0')}`;
    tx.set(cRef, { value: n });
    const lotRef = db.collection('lots').doc(id);
    tx.set(lotRef, {
      crop, grade, variety, region, collectionCenter,
      lat: typeof lat === 'number' ? lat : null,
      lng: typeof lng === 'number' ? lng : null,
      members, memberUids, totalQtl,
      bids: [],
      status: members.every((m) => m.consent) ? 'open' : 'forming',
      qualityNote: `Self-declared grade ${grade}. Lab verification pending.`,
      createdBy: uid,
      createdAt: FieldValue.serverTimestamp(),
      closesAt: Timestamp.fromMillis(Date.now() + 3 * 24 * 3600 * 1000),
    });
    tx.set(lotRef.collection('private').doc('names'), { names });
    for (const ref of pooledProduce) tx.update(ref, { status: 'pooled', lotId: id });
    return id;
  });
  const invited = members.filter((m) => !m.consent && memberUids.includes(m.farmerId)).map((m) => m.farmerId);
  await notify(db, FieldValue, invited, 'poolInvite', { crop, grade, lotId }, `/app/lots/${lotId}`);
  return { lotId, totalQtl };
});

// ------------------------------------------------------------------ giveConsent
exports.giveConsent = onCall(async (req) => {
  const uid = req.auth && req.auth.uid;
  await profileOf(uid);
  const { lotId } = req.data || {};
  const ref = db.collection('lots').doc(String(lotId));
  let opened = null;
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new HttpsError('not-found', 'Lot not found');
    const lot = snap.data();
    if (!(lot.memberUids || []).includes(uid)) throw new HttpsError('permission-denied', 'Not a member of this pool');
    if (lot.status !== 'forming') throw new HttpsError('failed-precondition', 'This pool is no longer waiting for consent');
    const mine = lot.members.find((m) => m.farmerId === uid);
    // Firestore transactions: all reads before writes.
    const pSnap = mine && mine.produceId ? await tx.get(db.collection('produce').doc(mine.produceId)) : null;
    const members = lot.members.map((m) => (m.farmerId === uid ? { ...m, consent: true } : m));
    const update = { members };
    if (members.every((m) => m.consent || m.declined)) update.status = 'open';
    tx.update(ref, update);
    if (pSnap && pSnap.exists && pSnap.data().farmerUid === uid && pSnap.data().status === 'listed') tx.update(pSnap.ref, { status: 'pooled', lotId: ref.id });
    opened = update.status === 'open' ? lot.memberUids || [] : null;
  });
  if (opened) await notify(db, FieldValue, opened, 'lotOpen', { lotId }, `/app/lots/${lotId}`);
  return { ok: true };
});

// ------------------------------------------------------------------ placeBid
exports.placeBid = onCall(async (req) => {
  const uid = req.auth && req.auth.uid;
  const me = await profileOf(uid);
  if (!['buyer', 'exporter'].includes(me.role)) throw new HttpsError('permission-denied', 'Only buyers/exporters can bid');
  const { lotId, pricePerQtl, quantityQtl, validDays } = req.data || {};
  if (typeof lotId !== 'string') throw new HttpsError('invalid-argument', 'lotId required');
  const ref = db.collection('lots').doc(lotId);
  let members = [];
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const lot = snap.exists ? snap.data() : null;
    const err = validateBid(lot, { pricePerQtl, quantityQtl, validDays });
    if (err) throw new HttpsError('failed-precondition', err);
    const bid = {
      id: db.collection('_').doc().id,
      buyerUid: uid,
      buyerName: me.orgName || me.name || 'Buyer',
      pricePerQtl, quantityQtl,
      validTill: Timestamp.fromMillis(Date.now() + validDays * 24 * 3600 * 1000),
      placedAt: Timestamp.now(),
      accepted: false,
    };
    const best = Math.max(pricePerQtl, ...(lot.bids || []).map((b) => b.pricePerQtl));
    tx.update(ref, { bids: FieldValue.arrayUnion(bid), bestBid: best, bidCount: (lot.bids || []).length + 1 });
    members = lot.memberUids || [];
  });
  await notify(db, FieldValue, members, 'newBid', { lotId, price: pricePerQtl, qty: quantityQtl }, `/app/lots/${lotId}`);
  return { ok: true };
});

// ------------------------------------------------------------------ acceptBid
exports.acceptBid = onCall(async (req) => {
  const uid = req.auth && req.auth.uid;
  const me = await profileOf(uid);
  const { lotId, bidId } = req.data || {};
  if (typeof lotId !== 'string' || typeof bidId !== 'string') throw new HttpsError('invalid-argument', 'lotId and bidId required');
  const ref = db.collection('lots').doc(lotId);
  let deal = null;
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const feeCfg = (await tx.get(db.collection('config').doc('fees'))).data();
    if (!snap.exists) throw new HttpsError('not-found', 'Lot not found');
    const lot = snap.data();
    if (me.role !== 'admin' && !(lot.memberUids || []).includes(uid)) throw new HttpsError('permission-denied', 'Only pool members can accept');
    if (lot.status !== 'open') throw new HttpsError('failed-precondition', 'Lot is not open');
    const bid = (lot.bids || []).find((b) => b.id === bidId);
    if (!bid) throw new HttpsError('not-found', 'Bid not found');
    if (bid.validTill.toDate() < new Date()) throw new HttpsError('failed-precondition', 'This bid has expired');
    const produceRefs = (lot.members || []).filter((m) => m.produceId).map((m) => db.collection('produce').doc(m.produceId));
    const produceSnaps = await Promise.all(produceRefs.map((r) => tx.get(r)));
    const bids = lot.bids.map((b) => ({ ...b, accepted: b.id === bidId }));
    tx.update(ref, { bids, status: 'dealConfirmed', winnerUid: bid.buyerUid, dealAt: FieldValue.serverTimestamp() });
    tx.set(db.collection('settlements').doc(lotId), {
      lotId, buyerUid: bid.buyerUid, buyerName: bid.buyerName,
      pricePerQtl: bid.pricePerQtl, quantityQtl: bid.quantityQtl,
      memberUids: lot.memberUids || [],
      ...settlement(lot, bid, feeCfg),
      status: 'dealConfirmed',
      createdAt: FieldValue.serverTimestamp(),
    });
    produceSnaps.forEach((p) => { if (p.exists) tx.update(p.ref, { status: 'sold', lotId }); });
    deal = { members: lot.memberUids || [], buyer: bid.buyerUid, price: bid.pricePerQtl, qty: bid.quantityQtl };
  });
  if (deal) {
    await notify(db, FieldValue, deal.members, 'dealFarmer', { lotId, price: deal.price }, `/app/lots/${lotId}`);
    await notify(db, FieldValue, [deal.buyer], 'dealBuyer', { lotId, price: deal.price, qty: deal.qty }, `/app/lots/${lotId}`);
  }
  return { ok: true };
});

// ------------------------------------------------------------------ mandi prices
// Agmarknet updates through the day as mandis report, so import several times a day.
const runImport = async () => {
  const apiKey = DATA_GOV_IN_API_KEY.value();
  const result = await importMandiPrices({ db, FieldValue, apiKey, source: 'cloud-function' });
  // First successful run: also fill the last 30 days so mandi correlation uses real history right away.
  const statusRef = db.collection('config').doc('mandi_sync');
  const ok = Object.values(result).some((r) => r && r.rows > 0);
  if (ok && !((await statusRef.get()).data() || {}).backfilledAt) {
    await backfillMandiPrices({ db, FieldValue, apiKey, days: 30 });
    await statusRef.set({ backfilledAt: FieldValue.serverTimestamp() }, { merge: true });
  }
  return result;
};

exports.fetchMandiPrices = onSchedule(
  { schedule: '0 10,13,16,19,22 * * *', timeZone: 'Asia/Kolkata', secrets: [DATA_GOV_IN_API_KEY], timeoutSeconds: 540 },
  async () => { await runImport(); },
);

exports.fetchMandiPricesNow = onCall({ secrets: [DATA_GOV_IN_API_KEY], timeoutSeconds: 540 }, async (req) => {
  const me = await profileOf(req.auth && req.auth.uid);
  if (me.role !== 'admin') throw new HttpsError('permission-denied', 'Admins only');
  return runImport();
});

// ------------------------------------------------------------------ website / admin functions (see web.js)
const { _internal, ...webFunctions } = require('./web'); // eslint-disable-line no-unused-vars
Object.assign(exports, webFunctions);
