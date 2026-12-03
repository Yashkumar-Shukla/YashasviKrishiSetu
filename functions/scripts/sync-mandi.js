/**
 * Imports the latest Agmarknet mandi prices into Firestore (same code as the
 * scheduled Cloud Function). Runs from GitHub Actions on a cron, so prices keep
 * updating even without the Blaze plan.
 *
 *   DATA_GOV_IN_API_KEY=... GOOGLE_APPLICATION_CREDENTIALS=sa.json node scripts/sync-mandi.js
 *   ... node scripts/sync-mandi.js --backfill 30     # also fill the last 30 days of history
 */
const admin = require('firebase-admin');
const path = require('path');
const fs = require('fs');
const { importMandiPrices, backfillMandiPrices } = require('../mandi-sync');

const keyPath = path.join(__dirname, 'service-account.json');
if (process.env.FIRESTORE_EMULATOR_HOST) {
  admin.initializeApp({ projectId: process.env.GCLOUD_PROJECT || 'demo-yks' });
} else if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  admin.initializeApp({ credential: admin.credential.applicationDefault() });
} else if (fs.existsSync(keyPath)) {
  admin.initializeApp({ credential: admin.credential.cert(require(keyPath)) });
} else {
  console.error('Set GOOGLE_APPLICATION_CREDENTIALS or save scripts/service-account.json (see BACKEND_SETUP.md).');
  process.exit(1);
}
const db = admin.firestore();
const { FieldValue } = require('firebase-admin/firestore');

(async () => {
  const apiKey = process.env.DATA_GOV_IN_API_KEY;
  if (!apiKey) {
    console.error('DATA_GOV_IN_API_KEY is not set. Get a free key at https://data.gov.in (My Account → API key).');
    process.exit(1);
  }
  // Latest prices first, so a slow backfill never holds them up.
  const res = await importMandiPrices({ db, FieldValue, apiKey, source: process.env.GITHUB_ACTIONS ? 'github-actions' : 'script' });
  console.log(JSON.stringify(res, null, 1));
  const i = process.argv.indexOf('--backfill');
  const days = i > 0 ? Math.min(Number(process.argv[i + 1]) || 0, 90) : 0;
  const allFailed = Object.entries(res).filter(([k]) => !k.startsWith('_')).every(([, v]) => v.error);
  if (days > 0 && !allFailed) {
    console.log(`Backfilling ${days} days of history…`);
    console.log(JSON.stringify(await backfillMandiPrices({ db, FieldValue, apiKey, days }), null, 1));
  }
  if (/NOT_FOUND/.test(JSON.stringify(res))) {
    console.error('::error::Firestore database not found. Firebase console → Build → Firestore Database → Create database.');
  }
  const crops = Object.entries(res).filter(([k]) => !k.startsWith('_')).map(([, v]) => v);
  const failed = crops.filter((r) => r.error).length;
  const rows = crops.reduce((t, r) => t + (r.rows || 0), 0);
  console.log(`Imported ${rows} rows for ${crops.length - failed}/${crops.length} crops.`);
  if (failed === crops.length) process.exit(1); // API key wrong or data.gov.in down
})().catch((e) => { console.error(e); process.exit(1); });
