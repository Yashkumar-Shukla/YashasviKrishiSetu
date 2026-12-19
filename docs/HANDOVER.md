# Handover: YashasviKrishiSetu website (Dec 2026)

Setup: [website/README.md](../website/README.md) · Deploy, IAM, staging, App Check, launch checklist:
[DEPLOYMENT.md](DEPLOYMENT.md) · Design: [ARCHITECTURE.md](ARCHITECTURE.md) · Scope: [PROJECT_SPEC.md](PROJECT_SPEC.md)

## Completed
- Public site: home, live mandi snapshot, Mandi Bhav (prices, net price after transport, 30-day trend,
  correlation between mandis), how it works, about, contact form, privacy, terms, 404. Pre-rendered for SEO.
- Phone OTP login (same accounts as the Android app), registration for farmer / buyer / exporter with GPS location.
- Farmer: dashboard, produce listing, nearby farmers / testing / collection / logistics on a map,
  create pool, consent or decline, accept bid with settlement preview, settlements, notifications, profile.
- Buyer / exporter: marketplace, bidding, buyer requirements, export price vs mandi comparison, settlements.
- Admin: overview, users and roles, quality verification, pools and deals (transit, payments, settled, cancel),
  partners (testing / collection / logistics), charges + USD rate, export prices, mandi import, enquiries.
- Hindi + English, mobile-first layout, keyboard and screen-reader friendly.

## Security model (current implementation)
- **Bids are private.** Stored in `lots/{id}/bids`; a buyer can read only their own bids, the pool's farmers
  and admins can read all bids of that pool. The lot document shows only the best price and number of bids.
  Enforced by Firestore rules and tested.
- Lots, bids, settlements and audit logs are written only by Cloud Functions (admins included).
- Pool quantities come from farmers' produce listings; produce cannot be self-verified or edited once pooled.
- Users can write only an allowlist of profile fields; nobody can pick admin/agent themselves; roles change only
  through `adminSetRole` or the `make-admin` script.
- **Settlement ≠ payment.** A settlement is a statement of who is owed what. An admin records each farmer payment
  made outside the platform with a UTR reference; a deal can be marked "settled" only when every share is paid.
- `audit_logs`: every role change, lot status change, produce verification and payment record (admin-readable, immutable from apps).
- Staging and production are separate Firebase projects with separate GitHub environments and keys (DEPLOYMENT.md Part A).

## Tests (run on the final commit of this PR)
| Suite | Command (from repo root unless noted) | Result |
|---|---|---|
| Website type check | `cd website && npm run typecheck` | passes |
| Website unit/component tests | `cd website && npm test` | **32 / 32** passed |
| Website production build + prerender | `cd website && npm run build` | 7 pages prerendered |
| Website dependency audit | `cd website && npm audit --omit=dev` | 0 vulnerabilities |
| Functions unit tests | `cd functions && npm test` | **10 / 10** passed |
| Backend rules + functions on emulators | `npx firebase-tools@14 emulators:exec --project demo-yks --only auth,firestore,functions "node functions/test/emulator.e2e.js"` | **132 / 132** checks passed |
| Browser walkthrough on emulators | `npx firebase-tools@14 emulators:exec --project demo-yks --only auth,firestore,functions "node website/scripts/e2e.mjs"` | **35 / 35** steps passed |
| Android static analysis | `flutter analyze` (Flutter 3.50.1) | no issues |
| Android tests | `flutter test` | **7 / 7** passed |

The backend suite covers bid privacy (17 checks), payment/settlement rules, audit logs, role escalation,
forged quantities and self-verification. Android tests run the app in demo mode; Firebase-backed Android
flows were checked by `flutter analyze` and code review, not on a device.

## Needs your setup or a decision
| Item | What's needed |
|---|---|
| Staging project | Create it and the two least-privilege service accounts (DEPLOYMENT.md A1–A2) |
| Production IAM clean-up | Replace the current broad deploy key; remove Owner/Editor from automation (DEPLOYMENT.md A3) |
| Going live | Environment variables + secrets (DEPLOYMENT.md A4), then the run order in Part B (staging first, then production) |
| Live mandi prices | Wired; needs the backend deployed so the scheduled import runs |
| Google Places "nearby" + address auto-fill | Optional `GOOGLE_MAPS_API_KEY`; without it the site uses its own partner list |
| Export prices | Entered by admin (no free official live FOB feed); demo figures are labelled |

## Not built (outstanding before a public launch)
- **Payment gateway** (Razorpay / bank escrow; needs a business account). Today money moves outside the platform.
- **Produce photo and lab-report uploads** (needs Cloud Storage rules and moderation).
- **Legal review** of the Privacy Policy and Terms (current text is a template).
- **App Check in the Android app**, then enforcement for Firestore and Functions (DEPLOYMENT.md Part C, App Check).

## Known limitations
- App Check is available on the website but off until configured; nothing is enforced yet.
- The mobile number stored on a profile is not cross-checked against the login phone number.
- Payment records rely on admins entering the UTR correctly (audited in `audit_logs`, not verified with the bank).
- Seeded demo farmers (staging only) count as consented in pools; the workflows block seeding production.
- Transport cost uses straight-line distance × 1.3, not road routing.
- Map tiles come from OpenStreetMap's public servers; for heavy traffic switch to a paid tile provider.
- Firebase JS SDK is the largest download (~200 kB gzip, cached separately); public pages show pre-rendered HTML while it loads.
- Merging to `main` starts the production backend deploy (waits for approval if the `production` environment has Required reviewers).
