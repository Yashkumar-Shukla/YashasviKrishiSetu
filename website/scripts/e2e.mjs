// End-to-end browser test of the whole website against the LOCAL Firebase emulators.
// Run from the repo root (starts emulators, then this script starts Vite and drives Chromium):
//
//   npx firebase-tools emulators:exec --project demo-yks --only auth,firestore,functions "node website/scripts/e2e.mjs"
//
// Workflows covered: public pages + SEO, contact enquiry, farmer onboarding, add produce, pooling with
// another farmer, consent, buyer bid, bid acceptance + settlement, notifications, admin panel.
// Screenshots (desktop + mobile) go to website/e2e-results/. Exits non-zero on any failure.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const here = path.dirname(fileURLToPath(import.meta.url));
const webDir = path.join(here, '..');
const out = path.join(webDir, 'e2e-results');
fs.mkdirSync(out, { recursive: true });
process.env.FIRESTORE_EMULATOR_HOST ||= '127.0.0.1:8080';
process.env.FIREBASE_AUTH_EMULATOR_HOST ||= '127.0.0.1:9099';
process.env.GCLOUD_PROJECT ||= 'demo-yks';
const { seed, setRole, profileOf } = await import('./seed-emulator.mjs');
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const PORT = 5173;
const BASE = `http://localhost:${PORT}`;
const KARNAL = { latitude: 29.6857, longitude: 76.9905 };
const results = [];
const problems = [];
const pages = [];
const ok = (name, cond, extra = '') => { results.push([cond ? 'PASS' : 'FAIL', name, extra]); return cond; };

// ---------------------------------------------------------------- dev server
const vite = spawn('npx', ['vite', '--mode', 'emulator', '--port', String(PORT), '--strictPort'], { cwd: webDir, stdio: ['ignore', 'pipe', 'pipe'] });
vite.stderr.on('data', (d) => process.stderr.write(`[vite] ${d}`));
async function waitForServer() {
  for (let i = 0; i < 60; i++) {
    try { const r = await fetch(BASE); if (r.ok) return; } catch { /* not yet */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('Vite dev server did not start');
}

// ---------------------------------------------------------------- helpers
async function otpFor(mobile) {
  for (let i = 0; i < 20; i++) {
    const r = await fetch(`http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/emulator/v1/projects/${process.env.GCLOUD_PROJECT}/verificationCodes`);
    const codes = ((await r.json()).verificationCodes ?? []).filter((c) => c.phoneNumber === `+91${mobile}`);
    if (codes.length) return codes[codes.length - 1].code;
    await new Promise((res) => setTimeout(res, 250));
  }
  throw new Error(`No OTP for ${mobile}`);
}

async function newUser(browser, label, { mobile = false } = {}) {
  const ctx = await browser.newContext({
    locale: 'en-IN', geolocation: KARNAL, permissions: ['geolocation'],
    ...(mobile ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: 1366, height: 860 } }),
  });
  await ctx.addInitScript(() => localStorage.setItem('yks.lang', 'en'));
  const page = await ctx.newPage();
  pages.push([label, page]);
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const text = m.text();
    // Map tiles / fonts come from the internet, which the test sandbox may block: not an app bug.
    if (/Failed to load resource|ERR_|tile\.openstreetmap|net::/i.test(text)) return;
    problems.push(`${label} console: ${text.slice(0, 300)}`);
  });
  page.on('pageerror', (e) => problems.push(`${label} pageerror: ${e.message}`));
  page.on('dialog', (d) => d.accept());
  return page;
}

async function login(page, mobile) {
  await page.goto(`${BASE}/login`);
  await page.getByLabel('Mobile number').fill(mobile);
  await page.getByRole('button', { name: 'Send OTP' }).click();
  await page.getByLabel('6-digit OTP').waitFor();
  await page.getByLabel('6-digit OTP').fill(await otpFor(mobile));
  await page.getByRole('button', { name: 'Verify & continue' }).click();
}

async function onboard(page, { role = 'farmer', name, org = '', crops = ['Wheat'] }) {
  await page.waitForURL('**/app/onboarding');
  const radio = page.locator(`input[name=role][value=${role}]`);
  await page.getByLabel('Full name').waitFor();
  for (let i = 0; i < 5 && !(await radio.isChecked()); i++) {
    await page.locator('label.card', { hasText: role === 'farmer' ? 'Farmer' : role === 'buyer' ? 'Buyer' : 'Exporter' }).first().click();
    await page.waitForTimeout(200);
  }
  if (!(await radio.isChecked())) throw new Error('role not selected');
  await page.getByLabel('Full name').fill(name);
  if (org) await page.getByLabel('Organisation / firm name').fill(org);
  await page.getByLabel('State').selectOption('Haryana');
  await page.getByLabel('District').fill('Karnal');
  await page.getByLabel('Village / town').fill('Gharaunda');
  if (role === 'farmer') {
    await page.getByLabel('Land (acres)').fill('6');
    for (const c of crops) await page.getByRole('button', { name: c, exact: true }).click();
  }
  await page.getByRole('button', { name: /Use my location/i }).click();
  await page.getByText(/Location saved/i).first().waitFor();
  await page.locator('label.check', { hasText: 'I agree to the' }).locator('input').check();
  await page.getByRole('button', { name: 'Create my account' }).click();
  await page.waitForURL((u) => /\/(app|admin)\/?$/.test(u.pathname));
  await page.getByRole('button', { name: 'Logout' }).first().waitFor();
}

async function addProduce(page, qtl) {
  await page.goto(`${BASE}/app/produce?add=1`);
  const dlg = page.getByRole('dialog');
  await dlg.getByLabel('Crop').selectOption('Wheat');
  await dlg.getByLabel('Quantity (quintal)').fill(String(qtl));
  await dlg.getByLabel('Grade').selectOption('A');
  await dlg.getByLabel(/Expected price/).fill('2500');
  await dlg.getByRole('button', { name: 'Save' }).click();
  await page.getByText('Produce added').waitFor();
}

const shot = (page, name) => page.screenshot({ path: path.join(out, `${name}.png`), fullPage: true });
async function step(name, fn) {
  try { await fn(); ok(name, true); }
  catch (e) {
    ok(name, false, e.message.split('\n')[0]);
    for (const [l, p] of pages) await p.screenshot({ path: path.join(out, `FAIL-${l}.png`), fullPage: true }).catch(() => {});
    throw e;
  }
}

// ---------------------------------------------------------------- run
let browser;
try {
  await waitForServer();
  // Start from empty emulators so the run is repeatable (emulator-only endpoints; never production).
  const proj = process.env.GCLOUD_PROJECT;
  await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/${proj}/databases/(default)/documents`, { method: 'DELETE' });
  await fetch(`http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/emulator/v1/projects/${proj}/accounts`, { method: 'DELETE' });
  ok('seed emulator', !!(await seed()));
  browser = await chromium.launch();

  // Public pages (desktop + mobile)
  const pub = await newUser(browser, 'public');
  const pubM = await newUser(browser, 'public-mobile', { mobile: true });
  for (const [route, h1] of [['/', /mandi|farmer|किसान/i], ['/mandi-bhav', /Mandi/i], ['/how-it-works', /How/i], ["/about", /About|YashasviKrishiSetu|bridge/i], ['/contact', /touch|Contact|Talk/i], ['/privacy', /Privacy/i], ['/terms', /Terms/i], ['/no-such-page', /not found|404/i]]) {
    await step(`public page ${route}`, async () => {
      await pub.goto(BASE + route);
      const t = await pub.locator('h1').first().textContent({ timeout: 10000 });
      if (!h1.test(t ?? '')) throw new Error(`unexpected h1: ${t}`);
      const slug = route === '/' ? 'home' : route.slice(1);
      await shot(pub, `desktop-${slug}`);
      await pubM.goto(BASE + route); await pubM.locator('h1').first().waitFor();
      await shot(pubM, `mobile-${slug}`);
    });
  }
  await step('mandi bhav shows demo prices and correlation', async () => {
    await pub.goto(`${BASE}/mandi-bhav`);
    await pub.getByText('Karnal').first().waitFor({ timeout: 15000 });
    await pub.getByText(/Demo data/i).first().waitFor();
    await shot(pub, 'desktop-mandi-bhav-loaded');
  });
  await step('mobile menu opens', async () => {
    await pubM.goto(BASE);
    await pubM.getByRole('button', { name: 'Menu' }).click();
    await pubM.getByRole('link', { name: 'Mandi Bhav' }).first().waitFor();
    await shot(pubM, 'mobile-menu');
  });
  await step('Hindi switch', async () => {
    await pub.goto(BASE);
    await pub.getByRole('button', { name: /हिंदी|Hindi/ }).first().click();
    await pub.getByText('मंडी भाव').first().waitFor();
    await shot(pub, 'desktop-home-hindi');
    await pub.evaluate(() => localStorage.setItem('yks.lang', 'en'));
  });
  await step('contact enquiry submits', async () => {
    await pub.goto(`${BASE}/contact`);
    await pub.getByLabel('Name').fill('E2E Visitor');
    await pub.getByLabel('Mobile number').fill('9811111111');
    await pub.getByLabel('Your message').fill('I would like to know how pooling works for mustard.');
    await pub.getByRole('button', { name: 'Send message' }).click();
    await pub.getByText(/Your message has been received/).waitFor();
  });
  await step('protected page redirects to login', async () => {
    await pub.goto(`${BASE}/app/produce`);
    await pub.waitForURL('**/login**');
  });

  // Farmer A and B
  const fa = await newUser(browser, 'farmerA');
  await step('farmer A: OTP login + onboarding', async () => { await login(fa, '9000000001'); await onboard(fa, { name: 'Ramesh Test' }); await shot(fa, 'desktop-farmer-dashboard'); });
  await step('farmer A: add produce', async () => { await addProduce(fa, 40); await shot(fa, 'desktop-farmer-produce'); });
  const fb = await newUser(browser, 'farmerB', { mobile: true });
  await step('farmer B (mobile): login + onboarding', async () => { await login(fb, '9000000002'); await onboard(fb, { name: 'Suresh Test' }); await shot(fb, 'mobile-farmer-dashboard'); });
  await step('farmer B: add produce', async () => { await addProduce(fb, 30); });

  await step('farmer A: nearby page lists farmers and centres', async () => {
    await fa.goto(`${BASE}/app/nearby`);
    await fa.getByText('Suresh Test').first().waitFor({ timeout: 15000 });
    await shot(fa, 'desktop-nearby');
  });

  let lotUrl = '';
  await step('farmer A: create pool with farmer B', async () => {
    await fa.goto(`${BASE}/app/produce`);
    await fa.getByRole('link', { name: 'Create pool' }).first().click();
    await fa.locator('label.list-item', { hasText: 'Suresh Test' }).locator('input').check();
    await fa.getByRole('button', { name: /Create pool/ }).click();
    await fa.waitForURL('**/app/lots/YKS-LOT-*');
    lotUrl = fa.url();
    await fa.getByText(/Pending/).first().waitFor();
    await shot(fa, 'desktop-lot-forming');
  });

  await step('farmer B: sees notification and agrees to join', async () => {
    await fb.goto(`${BASE}/app/notifications`);
    await fb.getByText('Pool invitation').first().waitFor();
    await fb.goto(lotUrl);
    await fb.getByRole('button', { name: /Agree and join/ }).click();
    await fb.getByText(/Open for bids|open/i).first().waitFor();
    await shot(fb, 'mobile-lot-consented');
  });

  const buyer = await newUser(browser, 'buyer');
  await step('buyer: login + onboarding', async () => { await login(buyer, '9000000003'); await onboard(buyer, { role: 'buyer', name: 'Gupta Traders', org: 'Gupta Agro Pvt Ltd' }); await shot(buyer, 'desktop-buyer-dashboard'); });
  await step('buyer: marketplace shows the open pool and bid is placed', async () => {
    await buyer.goto(`${BASE}/app/lots`);
    await buyer.getByText(/YKS-LOT-/).first().waitFor({ timeout: 15000 });
    await buyer.goto(lotUrl);
    await buyer.getByLabel('Your price (₹ per quintal)').fill('2610');
    await buyer.getByRole('button', { name: 'Submit bid' }).click();
    await buyer.getByText('Bid placed').waitFor();
    await shot(buyer, 'desktop-buyer-bid');
  });
  await step('buyer: invalid bid is rejected on the form', async () => {
    await buyer.getByLabel('Your price (₹ per quintal)').fill('0');
    await buyer.getByRole('button', { name: 'Submit bid' }).click();
    await buyer.locator('.field .error').first().waitFor();
  });

  const buyer2 = await newUser(browser, 'buyer2');
  await step("buyer 2: sees best price but not buyer 1's bid", async () => {
    await login(buyer2, '9000000004');
    await onboard(buyer2, { role: 'buyer', name: 'Second Buyer', org: 'Rival Mills' });
    if (!(await profileOf('9000000004'))) throw new Error('buyer 2 profile was not saved');
    await buyer2.goto(lotUrl);
    await buyer2.getByText(/Other buyers’ bids are private/).waitFor();
    await buyer2.getByText('₹2,610').first().waitFor();
    if (await buyer2.getByText('Gupta Agro Pvt Ltd').count()) throw new Error("buyer 2 can see buyer 1's name");
    await shot(buyer2, 'desktop-buyer2-private-bids');
  });

  await step('farmer A: accepts bid, settlement created', async () => {
    await fa.goto(lotUrl);
    await fa.getByRole('button', { name: 'Accept', exact: true }).click();
    await fa.getByRole('dialog').getByText(/settlement/i).first().waitFor();
    await shot(fa, 'desktop-accept-preview');
    await fa.getByRole('button', { name: 'Yes, accept bid' }).click();
    await fa.getByText('Deal confirmed!').waitFor();
    await fa.goto(`${BASE}/app/settlements`);
    await fa.getByText(/YKS-LOT-/).first().waitFor({ timeout: 15000 });
    await shot(fa, 'desktop-settlements');
  });

  await step('farmer A: other app pages render', async () => {
    for (const r of ['/app', '/app/mandi', '/app/requirements', '/app/notifications', '/app/profile', '/app/lots']) {
      await fa.goto(BASE + r); await fa.locator('h1').first().waitFor();
    }
  });
  await step('buyer: export comparison and requirements', async () => {
    await buyer.goto(`${BASE}/app/export`); await buyer.getByText(/Demo/i).first().waitFor({ timeout: 15000 }); await shot(buyer, 'desktop-export-compare');
    await buyer.goto(`${BASE}/app/requirements`); await buyer.locator('h1').first().waitFor();
  });
  await step('farmer cannot open admin', async () => {
    await fa.goto(`${BASE}/admin/users`);
    await fa.getByRole('alert').getByText('Not available for your account').first().waitFor();
  });

  // Admin
  const ad = await newUser(browser, 'admin');
  await step('admin: login, role granted, panel loads', async () => {
    await login(ad, '9000000009');
    await onboard(ad, { role: 'buyer', name: 'Admin Test', org: 'YashasviKrishiSetu' });
    await setRole('9000000009', 'admin');
    await ad.goto(`${BASE}/admin`);
    await ad.getByText('Platform activity at a glance.').waitFor({ timeout: 15000 });
    await shot(ad, 'desktop-admin-overview');
  });
  await step('admin: all admin pages render', async () => {
    for (const r of ['lots', 'produce', 'partners', 'users', 'fees', 'export-prices', 'mandi', 'enquiries']) {
      await ad.goto(`${BASE}/admin/${r}`); await ad.locator('h1').first().waitFor();
      await shot(ad, `desktop-admin-${r}`);
    }
  });
  await step('admin: sees contact enquiry', async () => {
    await ad.goto(`${BASE}/admin/enquiries`);
    await ad.getByText('E2E Visitor').waitFor({ timeout: 15000 });
  });
  await step('admin: moves deal to in-transit', async () => {
    await ad.goto(`${BASE}/admin/lots`);
    await ad.getByRole('button', { name: 'Mark in transit' }).first().click();
    await ad.getByText('Lot updated').waitFor();
  });
  await step('admin: cannot settle before payments; records payments with UTR; then settles', async () => {
    const settle = ad.getByRole('button', { name: /Mark settled/ }).first();
    await settle.waitFor();
    if (await settle.isEnabled()) throw new Error('settle enabled before payments');
    for (let i = 0; i < 10 && (await ad.getByRole('button', { name: 'Mark paid' }).count()); i++) {
      await ad.getByRole('button', { name: 'Mark paid' }).first().click();
      const dlg = ad.getByRole('dialog');
      await dlg.getByRole('button', { name: 'Record as paid' }).click();
      await dlg.getByText(/payment reference/i).first().waitFor(); // reference is required
      await dlg.getByLabel('UTR / transaction reference').fill(`UTR00${i}123`);
      await dlg.getByRole('button', { name: 'Record as paid' }).click();
      await dlg.waitFor({ state: 'detached' });
    }
    await shot(ad, 'desktop-admin-payments');
    await settle.click();
    await ad.getByText('Lot updated').last().waitFor();
  });
  await step('farmer A: settlement shows statement note and paid share', async () => {
    await fa.goto(lotUrl);
    await fa.getByText(/This is a settlement statement/).first().waitFor();
    await fa.getByText(/Ref: UTR/).first().waitFor();
    await shot(fa, 'desktop-lot-settled');
  });
} catch (e) {
  if (!results.some((r) => r[0] === 'FAIL')) ok('unexpected error', false, e.message);
} finally {
  await browser?.close();
  vite.kill();
}

for (const p of problems) results.push(['FAIL', 'browser error', p]);
for (const [s, n, x] of results) console.log(`${s}  ${n}${x ? `  — ${x}` : ''}`);
const failed = results.filter((r) => r[0] === 'FAIL').length;
console.log(failed ? `\n${failed} FAILED` : `\nALL PASSED (${results.length})`);
process.exit(failed ? 1 : 0);
