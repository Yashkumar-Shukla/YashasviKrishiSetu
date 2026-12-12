/**
 * Gives a registered user a role (default: admin).
 *   node scripts/make-admin.js 9876543210            -> admin
 *   node scripts/make-admin.js 9876543210 agent      -> quality agent
 * The user must have logged in with OTP and completed registration once.
 */
const admin = require('firebase-admin');
const path = require('path');
const fs = require('fs');

const keyPath = path.join(__dirname, 'service-account.json');
if (process.env.FIRESTORE_EMULATOR_HOST) admin.initializeApp({ projectId: process.env.GCLOUD_PROJECT || 'demo-yks' });
else if (fs.existsSync(keyPath)) admin.initializeApp({ credential: admin.credential.cert(require(keyPath)) });
else { console.error('Missing scripts/service-account.json'); process.exit(1); }

const [mobile, role = 'admin'] = process.argv.slice(2);
if (!/^[6-9]\d{9}$/.test(mobile || '')) { console.error('Usage: node scripts/make-admin.js <10-digit mobile> [admin|agent|farmer|buyer|exporter]'); process.exit(1); }

(async () => {
  const user = await admin.auth().getUserByPhoneNumber(`+91${mobile}`);
  await admin.firestore().collection('users').doc(user.uid).set({ role }, { merge: true });
  await admin.firestore().collection('audit_logs').add({
    action: 'setRole', by: 'script:make-admin', targetUid: user.uid, to: role, at: admin.firestore.FieldValue.serverTimestamp(),
  });
  console.log(`+91${mobile} is now: ${role}. Ask them to log out and log in again.`);
})().catch((e) => { console.error(e.message); process.exit(1); });
