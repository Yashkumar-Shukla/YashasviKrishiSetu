// Seeds the LOCAL Firebase emulators with clearly-labelled demo data so every screen can be tried.
// It refuses to run unless FIRESTORE_EMULATOR_HOST is set, so it can never touch production.
//
//   firebase emulators:start --project demo-yks      (from the repo root)
//   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 node website/scripts/seed-emulator.mjs
//
// Everything written here carries sample:true / demo:true and the UI shows a "Sample" / "Demo data" badge.
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(path.join(here, '../../functions/package.json'));
const admin = require('firebase-admin');

if (!process.env.FIRESTORE_EMULATOR_HOST) {
  console.error('Refusing to seed: FIRESTORE_EMULATOR_HOST is not set (this script is for local emulators only).');
  process.exit(1);
}
const projectId = process.env.GCLOUD_PROJECT || 'demo-yks';
if (!admin.apps.length) admin.initializeApp({ projectId });
const db = admin.firestore();

const MARKETS = {
  Karnal: { lat: 29.6857, lng: 76.9905, district: 'Karnal' },
  Kaithal: { lat: 29.8015, lng: 76.3998, district: 'Kaithal' },
  Thanesar: { lat: 29.9695, lng: 76.8783, district: 'Kurukshetra' },
  Panipat: { lat: 29.3909, lng: 76.9635, district: 'Panipat' },
  Sirsa: { lat: 29.5349, lng: 75.028, district: 'Sirsa' },
};
const BASE = { Wheat: 2450, 'Paddy (Basmati)': 3900, Mustard: 5600 };

// Deterministic pseudo-random walk so screenshots are stable between runs.
function rng(seed) { let s = seed; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; }
const iso = (d) => d.toISOString().slice(0, 10);

export async function seed({ days = 30 } = {}) {
  const places = require(path.join(here, '../../functions/scripts/sample-places.json'));
  let batch = db.batch();
  for (const { id, ...p } of places) batch.set(db.collection('places').doc(`sample_${id}`), { ...p, sample: true });
  await batch.commit();

  const today = new Date();
  for (const [crop, base] of Object.entries(BASE)) {
    const r = rng(base);
    const level = Object.fromEntries(Object.keys(MARKETS).map((m) => [m, base * (0.96 + r() * 0.08)]));
    batch = db.batch();
    let last = '';
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(today); d.setDate(d.getDate() - i);
      const date = iso(d);
      const common = (r() - 0.5) * 0.02;
      const markets = {};
      for (const [m, info] of Object.entries(MARKETS)) {
        level[m] *= 1 + common + (r() - 0.5) * 0.012;
        const modal = Math.round(level[m]);
        markets[m] = { modal, min: Math.round(modal * 0.95), max: Math.round(modal * 1.04), state: 'Haryana', district: info.district, lat: info.lat, lng: info.lng };
      }
      batch.set(db.collection('mandi_prices').doc(crop).collection('days').doc(date), { markets, demo: true });
      last = date;
    }
    batch.set(db.collection('mandi_prices').doc(crop), { lastDate: last, markets: Object.keys(MARKETS).length, demo: true });
    await batch.commit();
  }

  const priceDate = iso(today);
  const exports = [
    { id: 'demo_basmati_uae', commodity: 'Paddy (Basmati)', product: '1121 Basmati rice (sella)', destination: 'UAE (Jebel Ali)', fobUsdPerMt: 1050 },
    { id: 'demo_wheat_bd', commodity: 'Wheat', product: 'Milling wheat', destination: 'Bangladesh', fobUsdPerMt: 300 },
    { id: 'demo_mustard_np', commodity: 'Mustard', product: 'Mustard seed', destination: 'Nepal', fobUsdPerMt: 720 },
  ];
  batch = db.batch();
  for (const { id, ...e } of exports) batch.set(db.collection('export_prices').doc(id), { ...e, priceDate, source: 'Demo figure — replace with a real quote', demo: true });
  batch.set(db.collection('config').doc('fx'), { usdInr: 85, source: 'demo', updatedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
  await batch.commit();
  return { places: places.length, crops: Object.keys(BASE).length, exports: exports.length };
}

/** Gives the user with this mobile a role (emulator only). */
export async function setRole(mobile, role) {
  const u = await admin.auth().getUserByPhoneNumber(`+91${mobile}`);
  await db.collection('users').doc(u.uid).set({ role }, { merge: true });
  return u.uid;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  seed().then((r) => { console.log('Seeded emulator:', r); process.exit(0); }).catch((e) => { console.error(e); process.exit(1); });
}

/** Test helper: the profile document of the user with this mobile, or null. */
export async function profileOf(mobile) {
  const u = await admin.auth().getUserByPhoneNumber(`+91${mobile}`);
  const s = await db.collection('users').doc(u.uid).get();
  return s.exists ? s.data() : null;
}
