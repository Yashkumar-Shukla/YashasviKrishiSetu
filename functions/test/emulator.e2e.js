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
  await check('buyer creates profile', fs.setDoc(fs.doc(b1.db, 'users/b1'), { role: 'buyer', name: 'Buyer One', orgName: 'Mills' }), true);
  await fs.setDoc(fs.doc(b2.db, 'users/b2'), { role: 'buyer', name: 'Buyer Two' });
  await admin.firestore().doc('users/adm').set({ role: 'admin', name: 'Admin' });
  const ad = await client('adm');
  await check('farmer cannot change fees', fs.setDoc(fs.doc(f1.db, 'config/fees'), { platformFeePercent: 0, transportRsPerQtlPerKm: 0, logisticsRsPerQtl: 0 }), false);
  await check('admin sets fees', fs.setDoc(fs.doc(ad.db, 'config/fees'), { platformFeePercent: 2, transportRsPerQtlPerKm: 0.35, logisticsRsPerQtl: 20 }), true);
  await check('buyer reads fees', fs.getDoc(fs.doc(b1.db, 'config/fees')), true);
  const pref = fs.doc(fs.collection(f1.db, 'produce'));
  await check('farmer adds produce', fs.setDoc(pref, { farmerUid: 'f1', crop: 'Wheat', grade: 'A', quantityQtl: 40, status: 'listed', variety: 'HD', labVerified: false }), true);
  await check('farmer publishes place', fs.setDoc(fs.doc(f1.db, 'places/produce_' + pref.id), { type: 'farmer', ownerUid: 'f1', produceId: pref.id, name: 'Yash', lat: 29.7, lng: 76.9, crop: 'Wheat', grade: 'A', quantityQtl: 40 }), true);
  await check('place without own produce rejected', fs.setDoc(fs.doc(f1.db, 'places/fake1'), { type: 'farmer', ownerUid: 'f1', name: 'Yash', lat: 29.7, lng: 76.9, crop: 'Wheat', grade: 'A', quantityQtl: 900 }), false);
  await check('farmer cannot mark own place as sample', fs.setDoc(fs.doc(f1.db, 'places/fake2'), { type: 'farmer', ownerUid: 'f1', produceId: pref.id, sample: true, name: 'Yash', lat: 29.7, lng: 76.9, crop: 'Wheat', grade: 'A', quantityQtl: 40 }), false);
  await check('produce cannot be created lab-verified', fs.setDoc(fs.doc(fs.collection(f1.db, 'produce')), { farmerUid: 'f1', crop: 'Wheat', grade: 'A', quantityQtl: 5, status: 'listed', labVerified: true }), false);
  await check('produce cannot be created already pooled', fs.setDoc(fs.doc(fs.collection(f1.db, 'produce')), { farmerUid: 'f1', crop: 'Wheat', grade: 'A', quantityQtl: 5, status: 'pooled', labVerified: false }), false);
  await check('owner edits listed produce quantity', fs.updateDoc(pref, { quantityQtl: 40 }), true);
  await check('owner cannot change produce status', fs.updateDoc(pref, { status: 'sold' }), false);
  await check('profile cannot carry extra server fields', fs.setDoc(fs.doc((await client('x1')).db, 'users/x1'), { role: 'buyer', name: 'Extra Field', kycVerified: true }), false);
  await check('user cannot add server-only field', fs.setDoc(fs.doc(f1.db, 'users/f1'), { roleChangedBy: 'adm' }, { merge: true }), false);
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
  // place doc claims 300 qtl but the produce listing says 30: the pool must use 30
  await fs.setDoc(fs.doc(f2.db, 'places/produce_' + p2.id), { type: 'farmer', ownerUid: 'f2', produceId: p2.id, name: 'Second', lat: 29.71, lng: 76.9, crop: 'Wheat', grade: 'A', quantityQtl: 300 });
  const r2 = await check('pool with real farmer', f1.call('createPool', { crop: 'Wheat', grade: 'A', placeIds: ['produce_' + p2.id, 'sample_F103'], lat: 29.7, lng: 76.95 }), true);
  const lot2 = r2 && r2.data.lotId;
  const st = async () => (await admin.firestore().doc('lots/' + lot2).get()).data().status;
  results.push([(await st()) === 'forming' ? 'PASS' : 'FAIL', 'lot forming until consent', await st()]);
  const l2m = (await admin.firestore().doc('lots/' + lot2).get()).data().members.find((m) => m.farmerId === 'f2');
  results.push([l2m && l2m.quantityQtl === 30 ? 'PASS' : 'FAIL', 'pool uses produce quantity, not forged place quantity', l2m && l2m.quantityQtl]);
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
  const allBids = (await admin.firestore().collection(`lots/${lotId}/bids`).get()).docs.map((d) => d.data());
  const best = allBids.find((b) => b.pricePerQtl === 2610);
  const b2bid = allBids.find((b) => b.buyerUid === 'b2');

  // ---------------- bid privacy (enforced by rules, not the UI)
  const lotJson = JSON.stringify(lot);
  results.push([!('bids' in lot) && !lotJson.includes('b1') && !lotJson.includes('b2') && !lotJson.includes('Mills') ? 'PASS' : 'FAIL', 'lot document holds no buyer identities', Object.keys(lot).join(',')]);
  results.push([lot.bestBid === 2610 && lot.bidCount === 2 ? 'PASS' : 'FAIL', 'lot shows only best price + bid count', `${lot.bestBid}/${lot.bidCount}`]);
  await check('buyer reads own bid', fs.getDoc(fs.doc(b1.db, `lots/${lotId}/bids/${best.id}`)), true);
  await check("buyer cannot read another buyer's bid", fs.getDoc(fs.doc(b1.db, `lots/${lotId}/bids/${b2bid.id}`)), false);
  await check("buyer cannot list a lot's bids", fs.getDocs(fs.collection(b1.db, `lots/${lotId}/bids`)), false);
  await check("buyer cannot query another buyer's bids", fs.getDocs(fs.query(fs.collection(b1.db, `lots/${lotId}/bids`), fs.where('buyerUid', '==', 'b2'))), false);
  await check('buyer cannot collection-group query all bids', fs.getDocs(fs.collectionGroup(b1.db, 'bids')), false);
  await check("buyer cannot collection-group query another buyer", fs.getDocs(fs.query(fs.collectionGroup(b1.db, 'bids'), fs.where('buyerUid', '==', 'b2'))), false);
  const ownCg = await check('buyer collection-group queries own bids', fs.getDocs(fs.query(fs.collectionGroup(b1.db, 'bids'), fs.where('buyerUid', '==', 'b1'))), true);
  results.push([ownCg && ownCg.size >= 1 && ownCg.docs.every((d) => d.data().buyerUid === 'b1') ? 'PASS' : 'FAIL', 'own-bid query returns only own bids', ownCg && ownCg.size]);
  const ownLot = await check('buyer queries own bids on a lot', fs.getDocs(fs.query(fs.collection(b1.db, `lots/${lotId}/bids`), fs.where('buyerUid', '==', 'b1'))), true);
  results.push([ownLot && ownLot.docs.every((d) => d.data().buyerUid === 'b1') ? 'PASS' : 'FAIL', 'lot own-bid query only own', ownLot && ownLot.size]);
  await check('buyer cannot write a bid directly', fs.setDoc(fs.doc(b1.db, `lots/${lotId}/bids/forged`), { buyerUid: 'b1', pricePerQtl: 9999, quantityQtl: 1 }), false);
  await check('buyer cannot edit own bid directly', fs.updateDoc(fs.doc(b1.db, `lots/${lotId}/bids/${best.id}`), { pricePerQtl: 1 }), false);
  const memberBids = await check('pool farmer lists all bids', fs.getDocs(fs.collection(f1.db, `lots/${lotId}/bids`)), true);
  results.push([memberBids && memberBids.size === 2 ? 'PASS' : 'FAIL', 'pool farmer sees every bid', memberBids && memberBids.size]);
  await check('non-member farmer cannot list bids', fs.getDocs(fs.collection(f2.db, `lots/${lotId}/bids`)), false);
  await check('admin lists all bids', fs.getDocs(fs.collectionGroup(ad.db, 'bids')), true);
  await check('accepting unknown bid fails', f1.call('acceptBid', { lotId, bidId: 'nope' }), false);
  await check('buyer cannot accept', b1.call('acceptBid', { lotId, bidId: best.id }), false);
  await check('member accepts bid', f1.call('acceptBid', { lotId, bidId: best.id }), true);
  await check('winner reads settlement', fs.getDoc(fs.doc(b1.db, 'settlements/' + lotId)), true);
  await check('loser cannot read settlement', fs.getDoc(fs.doc(b2.db, 'settlements/' + lotId)), false);
  await check('winner now reads names', fs.getDoc(fs.doc(b1.db, `lots/${lotId}/private/names`)), true);
  await check('bid after deal rejected', b2.call('placeBid', { lotId, pricePerQtl: 2700, quantityQtl: 10, validDays: 2 }), false);
  const s = (await admin.firestore().doc('settlements/' + lotId).get()).data();
  console.log('settlement', { sale: s.sale, fee: s.fee, net: s.net, shares: s.shares.length });
  results.push([s.platformFeePercent === 2 && Math.abs(s.fee - s.sale * 0.02) < 0.01 ? 'PASS' : 'FAIL', 'settlement uses admin fee', s.platformFeePercent]);

  // ---------------------------------------------------------------- website additions
  const anon = initializeApp({ projectId: PROJECT, apiKey: 'fake', appId: 'x' }, 'anon');
  const anonDb = fs.getFirestore(anon); fs.connectFirestoreEmulator(anonDb, '127.0.0.1', 8080);
  const anonFn = fn.getFunctions(anon, 'asia-south1'); fn.connectFunctionsEmulator(anonFn, '127.0.0.1', 5001);
  await admin.firestore().doc('mandi_prices/Wheat/days/2026-12-01').set({ markets: { Karnal: { modal: 2400, min: 2300, max: 2500, state: 'Haryana', district: 'Karnal' } } });
  await check('public reads mandi prices', fs.getDoc(fs.doc(anonDb, 'mandi_prices/Wheat/days/2026-12-01')), true);
  await check('public reads fees', fs.getDoc(fs.doc(anonDb, 'config/fees')), true);
  await check('public cannot read mandi_sync', fs.getDoc(fs.doc(anonDb, 'config/mandi_sync')), false);
  await check('public cannot write mandi prices', fs.setDoc(fs.doc(anonDb, 'mandi_prices/Wheat/days/2030-01-01'), { markets: {} }), false);
  await check('buyer cannot write export price', fs.setDoc(fs.doc(b1.db, 'export_prices/x'), { product: 'Rice', fobUsdPerMt: 1000 }), false);
  await check('admin writes export price', fs.setDoc(fs.doc(ad.db, 'export_prices/x'), { commodity: 'Wheat', product: 'Milling wheat', fobUsdPerMt: 300 }), true);
  await check('public reads export price', fs.getDoc(fs.doc(anonDb, 'export_prices/x')), true);
  await check('admin sets fx', fs.setDoc(fs.doc(ad.db, 'config/fx'), { usdInr: 86.5, source: 'admin' }), true);
  await check('farmer cannot set fx', fs.setDoc(fs.doc(f1.db, 'config/fx'), { usdInr: 99 }), false);
  await check('profile with 1-letter name rejected', fs.setDoc(fs.doc((await client('bad')).db, 'users/bad'), { role: 'farmer', name: 'X' }), false);
  await check('user cannot change own publicId', fs.setDoc(fs.doc(f1.db, 'users/f1'), { publicId: 'YKS-ADM-1' }, { merge: true }), false);
  await check('user updates own village', fs.setDoc(fs.doc(f1.db, 'users/f1'), { village: 'Gharaunda' }, { merge: true }), true);

  // notifications written by functions
  const notes = await admin.firestore().collection('users/f2/notifications').get();
  results.push([notes.size >= 1 ? 'PASS' : 'FAIL', 'invited farmer got pool notification', notes.size]);
  const n1 = notes.docs[0];
  await check('owner reads own notifications', fs.getDocs(fs.collection(f2.db, 'users/f2/notifications')), true);
  await check('other user cannot read notifications', fs.getDocs(fs.collection(b1.db, 'users/f2/notifications')), false);
  await check('owner marks notification read', fs.updateDoc(fs.doc(f2.db, `users/f2/notifications/${n1.id}`), { read: true }), true);
  await check('owner cannot edit notification text', fs.updateDoc(fs.doc(f2.db, `users/f2/notifications/${n1.id}`), { title: 'hacked' }), false);
  await check('user cannot create notification', fs.addDoc(fs.collection(f2.db, 'users/f2/notifications'), { title: 'x', read: false }), false);
  const buyerNotes = await admin.firestore().collection('users/b1/notifications').get();
  results.push([buyerNotes.docs.some((d) => d.data().type === 'dealBuyer') ? 'PASS' : 'FAIL', 'winning buyer notified', buyerNotes.size]);
  const ownProduce = (await admin.firestore().doc('produce/' + pref.id).get()).data();
  results.push([ownProduce.status === 'sold' ? 'PASS' : 'FAIL', 'pooled produce marked sold after deal', ownProduce.status]);
  const p2data = (await admin.firestore().doc('produce/' + p2.id).get()).data();
  results.push([p2data.status === 'pooled' ? 'PASS' : 'FAIL', 'invited farmer produce pooled after consent', p2data.status]);
  await check('farmer cannot delete pooled produce', fs.deleteDoc(fs.doc(f2.db, 'produce/' + p2.id)), false);

  // declineConsent: a third farmer invited then declines -> pool cancelled (only creator left)
  const f3 = await client('f3');
  await fs.setDoc(fs.doc(f3.db, 'users/f3'), { role: 'farmer', name: 'Third Farmer' });
  const p3 = fs.doc(fs.collection(f3.db, 'produce'));
  await fs.setDoc(p3, { farmerUid: 'f3', crop: 'Mustard', grade: 'B', quantityQtl: 20, status: 'listed', labVerified: false });
  await fs.setDoc(fs.doc(f3.db, 'places/produce_' + p3.id), { type: 'farmer', ownerUid: 'f3', produceId: p3.id, name: 'Third', lat: 29.7, lng: 76.9, crop: 'Mustard', grade: 'B', quantityQtl: 20 });
  const pm = fs.doc(fs.collection(f1.db, 'produce'));
  await fs.setDoc(pm, { farmerUid: 'f1', crop: 'Mustard', grade: 'B', quantityQtl: 15, status: 'listed', labVerified: false });
  const r3 = await check('pool for decline test', f1.call('createPool', { crop: 'Mustard', grade: 'B', ownProduceId: pm.id, placeIds: ['produce_' + p3.id], lat: 29.7, lng: 76.95 }), true);
  const lot3 = r3 && r3.data.lotId;
  await check('creator cannot decline own pool', f1.call('declineConsent', { lotId: lot3 }), false);
  await check('invited farmer declines', f3.call('declineConsent', { lotId: lot3 }), true);
  const l3 = (await admin.firestore().doc('lots/' + lot3).get()).data();
  results.push([l3.status === 'cancelled' && !l3.memberUids.includes('f3') ? 'PASS' : 'FAIL', 'pool cancelled after decline', l3.status]);
  const pmData = (await admin.firestore().doc('produce/' + pm.id).get()).data();
  results.push([pmData.status === 'listed' ? 'PASS' : 'FAIL', 'creator produce back to listed', pmData.status]);

  // admin functions
  await check('farmer cannot call adminUpdateLot', f1.call('adminUpdateLot', { lotId, status: 'inTransit' }), false);
  await check('admin cannot skip to settled', ad.call('adminUpdateLot', { lotId, status: 'settled' }), false);
  await check('admin marks in transit', ad.call('adminUpdateLot', { lotId, status: 'inTransit' }), true);
  // settlement record vs payment
  const s1 = (await admin.firestore().doc('settlements/' + lotId).get()).data();
  results.push([s1.recordType === 'statement' && s1.paymentStatus === 'pending' && s1.shares.every((x) => x.paymentStatus === 'pending') ? 'PASS' : 'FAIL', 'new settlement is a statement, nothing paid', s1.paymentStatus]);
  results.push([s1.shares.reduce((t, x) => t + x.amount, 0) === Math.round(s1.net) ? 'PASS' : 'FAIL', 'farmer shares add up to net', `${s1.shares.reduce((t, x) => t + x.amount, 0)} vs ${s1.net}`]);
  await check('cannot mark settled before farmers are paid', ad.call('adminUpdateLot', { lotId, status: 'settled' }), false);
  await check('payment needs a reference', ad.call('adminMarkPayment', { lotId, farmerId: 'f1', paid: true }), false);
  await check('farmer cannot record payment', f1.call('adminMarkPayment', { lotId, farmerId: 'f1', paid: true, reference: 'UTR12345' }), false);
  await check('admin records payment with UTR', ad.call('adminMarkPayment', { lotId, farmerId: 'f1', paid: true, reference: 'UTR12345', method: 'upi' }), true);
  const sp = (await admin.firestore().doc('settlements/' + lotId).get()).data();
  results.push([sp.paymentStatus === 'partial' && sp.shares.find((x) => x.farmerId === 'f1').paymentRef === 'UTR12345' ? 'PASS' : 'FAIL', 'partial payment recorded with reference', sp.paymentStatus]);
  await check('still cannot settle with unpaid farmers', ad.call('adminUpdateLot', { lotId, status: 'settled' }), false);
  for (const sh of sp.shares.filter((x) => x.paymentStatus !== 'paid')) await ad.call('adminMarkPayment', { lotId, farmerId: sh.farmerId, paid: true, reference: 'UTR-' + sh.farmerId });
  await check('admin marks settled once all paid', ad.call('adminUpdateLot', { lotId, status: 'settled' }), true);
  const s2 = (await admin.firestore().doc('settlements/' + lotId).get()).data();
  results.push([s2.status === 'settled' && s2.paymentStatus === 'paid' ? 'PASS' : 'FAIL', 'settlement status + payment', `${s2.status}/${s2.paymentStatus}`]);
  await check('cannot un-pay a settled deal', ad.call('adminMarkPayment', { lotId, farmerId: 'f1', paid: false }), false);
  await check('admin cannot bypass functions to settle a lot', fs.updateDoc(fs.doc(ad.db, 'lots/' + lot2), { status: 'settled' }), false);
  await check('nobody writes settlements directly', fs.updateDoc(fs.doc(ad.db, 'settlements/' + lotId), { net: 1 }), false);
  await check('buyer cannot transfer a requirement', (async () => {
    const rq = await fs.addDoc(fs.collection(b1.db, 'requirements'), { buyerUid: 'b1', crop: 'Wheat', quantityQtl: 10, deliveryLocation: 'Karnal' });
    await fs.updateDoc(rq, { buyerUid: 'b2' });
  })(), false);
  await check('farmer cannot verify produce', f1.call('adminVerifyProduce', { produceId: p2.id, verified: true }), false);
  await check('admin verifies produce', ad.call('adminVerifyProduce', { produceId: p2.id, verified: true, note: 'Lab report 42' }), true);
  await check('farmer cannot self-verify', fs.updateDoc(fs.doc(f2.db, 'produce/' + p2.id), { labVerified: false }), false);
  await check('farmer cannot change roles', f1.call('adminSetRole', { uid: 'b1', role: 'admin' }), false);
  await check('admin cannot change own role', ad.call('adminSetRole', { uid: 'adm', role: 'farmer' }), false);
  await check('admin makes agent', ad.call('adminSetRole', { uid: 'f3', role: 'agent' }), true);
  const ag = f3; // now an agent
  // audit trail
  await check('admin cannot change a role by direct write', fs.setDoc(fs.doc(ad.db, 'users/b2'), { role: 'admin' }, { merge: true }), false);
  await check('admin edits a profile detail directly', fs.setDoc(fs.doc(ad.db, 'users/b2'), { district: 'Karnal' }, { merge: true }), true);
  const logs = (await admin.firestore().collection('audit_logs').get()).docs.map((d) => d.data());
  results.push([logs.some((l) => l.action === 'setRole' && l.targetUid === 'f3' && l.to === 'agent' && l.by === 'adm') ? 'PASS' : 'FAIL', 'role change written to audit_logs', logs.length]);
  results.push([logs.some((l) => l.action === 'recordPayment' && l.reference === 'UTR12345' && l.by === 'adm' && typeof l.amount === 'number') ? 'PASS' : 'FAIL', 'payment written to audit_logs with UTR', '']);
  results.push([logs.some((l) => l.action === 'updateLot' && l.status === 'settled') ? 'PASS' : 'FAIL', 'lot status change written to audit_logs', '']);
  await check('admin reads audit_logs', fs.getDocs(fs.collection(ad.db, 'audit_logs')), true);
  await check('farmer cannot read audit_logs', fs.getDocs(fs.collection(f1.db, 'audit_logs')), false);
  await check('admin cannot write audit_logs', fs.addDoc(fs.collection(ad.db, 'audit_logs'), { action: 'fake' }), false);
  await check('admin cannot delete audit_logs', fs.deleteDoc(fs.doc(ad.db, 'audit_logs/' + (await admin.firestore().collection('audit_logs').limit(1).get()).docs[0].id)), false);
  await check('agent verifies produce', ag.call('adminVerifyProduce', { produceId: pm.id, verified: true }), true);

  // public contact form
  const enquiry = (d) => fn.httpsCallable(anonFn, 'submitEnquiry')(d);
  await check('enquiry rejects bad phone', enquiry({ name: 'Ram', phone: '123', message: 'Hello there team' }), false);
  await check('enquiry accepted', enquiry({ name: 'Ram Lal', phone: '9876543210', role: 'farmer', message: 'I want to join as a farmer.' }), true);
  await check('public cannot read enquiries', fs.getDocs(fs.collection(anonDb, 'enquiries')), false);
  await check('admin reads enquiries', fs.getDocs(fs.collection(ad.db, 'enquiries')), true);
  for (let i = 0; i < 4; i++) await enquiry({ name: 'Ram Lal', phone: '9876543210', message: 'Repeated message ' + i }).catch(() => {});
  await check('enquiry rate limited after 5/hour', enquiry({ name: 'Ram Lal', phone: '9876543210', message: 'One too many messages' }), false);
  const gp = await check('google places without key says not configured', f1.call('nearbyGooglePlaces', { type: 'logistics', lat: 29.7, lng: 76.9, radiusKm: 20 }), true);
  results.push([gp && gp.data.configured === false ? 'PASS' : 'FAIL', 'places configured=false without key', gp && gp.data.configured]);
  for (const x of results) console.log(x.join(' | '));
  console.log(results.filter((x) => x[0] === 'FAIL').length ? 'SOME FAILED' : 'ALL PASSED');
  process.exit(0);
})().catch((e) => { for (const x of results) console.log(x.join(' | ')); console.error('CRASH', e); process.exit(1); });
