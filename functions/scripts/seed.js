/**
 * Loads sample testing centres, collection centres, logistics providers and
 * sample farmers into Firestore `places`.
 *
 *   1. Firebase console → Project settings → Service accounts → Generate new private key
 *      Save it as functions/scripts/service-account.json  (never commit it!)
 *   2. cd functions && npm install && npm run seed
 *
 * Replace these with your real partners later (Firebase console → Firestore → places).
 */
const admin = require('firebase-admin');
const path = require('path');
const fs = require('fs');

const keyPath = path.join(__dirname, 'service-account.json');
if (process.env.FIRESTORE_EMULATOR_HOST) {
  admin.initializeApp({ projectId: process.env.GCLOUD_PROJECT || 'demo-yks' });
} else if (fs.existsSync(keyPath)) {
  admin.initializeApp({ credential: admin.credential.cert(require(keyPath)) });
} else {
  console.error('Missing scripts/service-account.json — see comment at top of this file.');
  process.exit(1);
}

(async () => {
  const db = admin.firestore();
  const places = require('./sample-places.json');
  const batch = db.batch();
  for (const p of places) {
    const { id, ...data } = p;
    batch.set(db.collection('places').doc(`sample_${id}`), data);
  }
  await batch.commit();
  console.log(`Seeded ${places.length} places.`);
})().catch((e) => { console.error(e); process.exit(1); });
