// End-to-end check of security rules + Cloud Functions on the Firebase emulator.
// Run from project root:  npx firebase-tools emulators:exec --project demo-yks --only auth,firestore,functions "node functions/test/emulator.e2e.js"
// (needs: cd functions && npm install)
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';
process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
const F = '';
const admin = require(F + 'firebase-admin');
const { initializeApp } = require('firebase/app');
const { getAuth, connectAuthEmulator, signInWithCustomToken } = require('firebase/auth');
const fs = require('firebase/firestore');
const fn = require('firebase/functions');
const PROJECT = 'demo-yks';
admin.initializeApp({ projectId: PROJECT });
const results = [];
const check = async (name, p, expectOk) => {
  try { const v = await p; results.push([expectOk ? 'PASS' : 'FAIL', name, expectOk ? '' : 'expected denial']); return v; }
  catch (e) { results.push([expectOk ? 'FAIL' : 'PASS', name, e.code || e.message]); }
};
async function client(uid) {
  const app = initializeApp({ projectId: PROJECT, apiKey: 'fake', appId: 'x' }, uid);
  const auth = getAuth(app); connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  const db = fs.getFirestore(app); fs.connectFirestoreEmulator(db, '127.0.0.1', 8080);
  const f = fn.getFunctions(app, 'asia-south1'); fn.connectFunctionsEmulator(f, '127.0.0.1', 5001);
  await signInWithCustomToken(auth, await admin.auth().createCustomToken(uid));
  return { db, call: (n, d) => fn.httpsCallable(f, n)(d) };
}
(async () => {
  const places = require('../scripts/sample-places.json');
  for (const { id, ...d } of places) await admin.firestore().collection('places').doc('sample_' + id).set(d);
  const f1 = await client('f1'), b1 = await client('b1'), b2 = await client('b2');
  await check('farmer cannot self-assign admin', fs.setDoc(fs.doc(f1.db, 'users/f1'), { role: 'admin', name: 'x' }), false);
  await check('farmer creates profile', fs.setDoc(fs.doc(f1.db, 'users/f1'), { role: 'farmer', name: 'Yash', publicId: 'YKS-F-1', mobile: '9876543210' }), true);
  await check('farmer cannot change role later', fs.setDoc(fs.doc(f1.db, 'users/f1'), { role: 'admin' }, { merge: true }), false);
  await check('buyer creates profile', fs.setDoc(fs.doc(b1.db, 'users/b1'), { role: 'buyer', name: 'B', orgName: 'Mills' }), true);
  await fs.setDoc(fs.doc(b2.db, 'users/b2'), { role: 'buyer', name: 'B2' });
  await admin.firestore().doc('users/adm').set({ role: 'admin', name: 'Admin' });
  const ad = await client('adm');
  await check('farmer cannot change fees', fs.setDoc(fs.doc(f1.db, 'config/fees'), { platformFeePercent: 0, transportRsPerQtlPerKm: 0, logisticsRsPerQtl: 0 }), false);
  await check('admin sets fees', fs.setDoc(fs.doc(ad.db, 'config/fees'), { platformFeePercent: 2, transportRsPerQtlPerKm: 0.35, logisticsRsPerQtl: 20 }), true);
  await check('buyer reads fees', fs.getDoc(fs.doc(b1.db, 'config/fees')), true);
  const pref = fs.doc(fs.collection(f1.db, 'produce'));
  await check('farmer adds produce', fs.setDoc(pref, { farmerUid: 'f1', crop: 'Wheat', grade: 'A', quantityQtl: 40, status: 'listed', variety: 'HD', labVerified: false }), true);
  await check('farmer publishes place', fs.setDoc(fs.doc(f1.db, 'places/produce_' + pref.id), { type: 'farmer', ownerUid: 'f1', name: 'Yash', lat: 29.7, lng: 76.9, crop: 'Wheat', grade: 'A', quantityQtl: 40 }), true);
  await check('buyer cannot read farmer place', fs.getDoc(fs.doc(b1.db, 'places/sample_F101')), false);
  await check('buyer reads testing centre', fs.getDoc(fs.doc(b1.db, 'places/sample_T201')), true);
  const qq = (db, t) => fs.getDocs(fs.query(fs.collection(db, 'places'), fs.where('type', '==', t), fs.where('lat', '>=', 28), fs.where('lat', '<=', 31)));
  const bq = await check('buyer queries logistics near', qq(b1.db, 'logistics'), true);
  console.log('logistics found', bq && bq.size);
  await check('buyer cannot query farmers', qq(b1.db, 'farmer'), false);
  const fq = await check('farmer queries farmers near', qq(f1.db, 'farmer'), true);
  console.log('farmers found', fq && fq.size);
  await check('buyer cannot read produce', fs.getDoc(fs.doc(b1.db, 'produce/' + pref.id)), false);
  const r = await check('farmer createPool', f1.call('createPool', { crop: 'Wheat', grade: 'A', variety: 'HD', ownProduceId: pref.id, placeIds: ['sample_F101', 'sample_F102', 'sample_F107'], lat: 29.7, lng: 76.95, region: 'Karnal, Haryana' }), true);
  const lotId = r && r.data.lotId;
  // a second real farmer gets invited, lot stays 'forming' until they consent
  const f2 = await client('f2');
  await fs.setDoc(fs.doc(f2.db, 'users/f2'), { role: 'farmer', name: 'Second' });
  const p2 = fs.doc(fs.collection(f2.db, 'produce'));
  await fs.setDoc(p2, { farmerUid: 'f2', crop: 'Wheat', grade: 'A', quantityQtl: 30, status: 'listed', labVerified: false });
  await fs.setDoc(fs.doc(f2.db, 'places/produce_' + p2.id), { type: 'farmer', ownerUid: 'f2', name: 'Second', lat: 29.71, lng: 76.9, crop: 'Wheat', grade: 'A', quantityQtl: 30 });
  const r2 = await check('pool with real farmer', f1.call('createPool', { crop: 'Wheat', grade: 'A', placeIds: ['produce_' + p2.id, 'sample_F103'], lat: 29.7, lng: 76.95 }), true);
  const lot2 = r2 && r2.data.lotId;
  const st = async () => (await admin.firestore().doc('lots/' + lot2).get()).data().status;
  results.push([(await st()) === 'forming' ? 'PASS' : 'FAIL', 'lot forming until consent', await st()]);
  await check('buyer cannot bid on forming lot', b1.call('placeBid', { lotId: lot2, pricePerQtl: 2600, quantityQtl: 10, validDays: 2 }), false);
  await check('non-member cannot consent', b1.call('giveConsent', { lotId: lot2 }), false);
  await check('invited farmer consents', f2.call('giveConsent', { lotId: lot2 }), true);
  results.push([(await st()) === 'open' ? 'PASS' : 'FAIL', 'lot opens after consent', await st()]);
  console.log('lot', r && r.data);
  await check('buyer reads lot', fs.getDoc(fs.doc(b1.db, 'lots/' + lotId)), true);
  await check('buyer cannot read farmer names', fs.getDoc(fs.doc(b1.db, `lots/${lotId}/private/names`)), false);
  await check('member reads names', fs.getDoc(fs.doc(f1.db, `lots/${lotId}/private/names`)), true);
  await check('buyer cannot write lot directly', fs.updateDoc(fs.doc(b1.db, 'lots/' + lotId), { status: 'open' }), false);
  await check('farmer cannot bid', f1.call('placeBid', { lotId, pricePerQtl: 2600, quantityQtl: 10, validDays: 2 }), false);
  await check('over-quantity bid rejected', b1.call('placeBid', { lotId, pricePerQtl: 2600, quantityQtl: 9999, validDays: 2 }), false);
  await check('buyer bids', b1.call('placeBid', { lotId, pricePerQtl: 2610, quantityQtl: 125, validDays: 2 }), true);
  await check('buyer2 bids', b2.call('placeBid', { lotId, pricePerQtl: 2590, quantityQtl: 125, validDays: 2 }), true);
  const lot = (await admin.firestore().doc('lots/' + lotId).get()).data();
  const best = lot.bids.find((b) => b.pricePerQtl === 2610);
  await check('buyer cannot accept', b1.call('acceptBid', { lotId, bidId: best.id }), false);
  await check('member accepts bid', f1.call('acceptBid', { lotId, bidId: best.id }), true);
  await check('winner reads settlement', fs.getDoc(fs.doc(b1.db, 'settlements/' + lotId)), true);
  await check('loser cannot read settlement', fs.getDoc(fs.doc(b2.db, 'settlements/' + lotId)), false);
  await check('winner now reads names', fs.getDoc(fs.doc(b1.db, `lots/${lotId}/private/names`)), true);
  await check('bid after deal rejected', b2.call('placeBid', { lotId, pricePerQtl: 2700, quantityQtl: 10, validDays: 2 }), false);
  const s = (await admin.firestore().doc('settlements/' + lotId).get()).data();
  console.log('settlement', { sale: s.sale, fee: s.fee, net: s.net, shares: s.shares.length });
  results.push([s.platformFeePercent === 2 && Math.abs(s.fee - s.sale * 0.02) < 0.01 ? 'PASS' : 'FAIL', 'settlement uses admin fee', s.platformFeePercent]);
  for (const x of results) console.log(x.join(' | '));
  console.log(results.filter((x) => x[0] === 'FAIL').length ? 'SOME FAILED' : 'ALL PASSED');
  process.exit(0);
})().catch((e) => { console.error('CRASH', e); process.exit(1); });
