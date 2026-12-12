# YashasviKrishiSetu — Architecture (Stage 2)

## 1. Overview

```
                ┌──────────────────────────────┐
 Browser ──────▶│ Firebase Hosting (CDN, HTTPS)│  static React build (website/dist)
 (web)          └──────────────┬───────────────┘
                               │ Firebase JS SDK
 Android app ──────────────────┤ (Flutter, same SDKs)
                               ▼
        ┌───────────────┬──────────────────────┬─────────────────────────┐
        │ Firebase Auth │ Cloud Firestore      │ Cloud Functions v2      │
        │ phone OTP     │ (asia-south1)        │ (asia-south1, Cloud Run)│
        │               │ security rules = RBAC│ pooling, bids, deals,   │
        │               │                      │ admin ops, enquiries,   │
        │               │                      │ Places proxy, schedulers│
        └───────────────┴──────────────────────┴───────────┬─────────────┘
                                                           │ secrets (Secret Manager)
                                     data.gov.in (Agmarknet), Google Maps Platform, FX rate API
```

**Why this and not Cloud Run + Cloud SQL:** the Firebase project, phone OTP, security rules and Cloud Functions already exist
and the Android app uses them. One shared database means a farmer who registers on the app appears to buyers on the website.
Cloud SQL would add a fixed monthly cost (~₹800–2,500+/month for the smallest instance) and a second source of truth.
Cloud Functions v2 already run on Cloud Run, so we get Cloud Run's scaling without managing containers.
Firestore fits the access pattern (document per lot/produce/user, small fan-out queries, realtime updates).

**Why React + Vite (not Flutter web):** a public website needs fast first load, SEO (prerendered public pages),
accessible HTML forms and responsive layouts. Flutter web renders to canvas, is ~2 MB+ and is poor for SEO.

## 2. Frontend (`website/`)

```
website/
  index.html               SEO meta, OG tags, JSON-LD
  public/                  logo icons, manifest, robots.txt, sitemap.xml, og image
  scripts/                 prerender.mjs (static HTML for public pages), seed-emulator.mjs, e2e.mjs
  src/
    main.tsx, App.tsx      router (public / app / admin route groups)
    lib/                   firebase init, pure logic (geo, stats, pricing, ids, validation, format, errors)
    i18n/                  en + hi dictionaries, provider, language switch
    auth/                  AuthProvider (Firebase user + Firestore profile), route guards
    data/                  Firestore/Functions service modules + hooks (one module per collection)
    components/            design-system UI kit, layout, map, charts, location picker
    pages/public|app|admin page components
    styles/                tokens.css (design tokens), base.css, components.css
```

- **Routing:** React Router 7. Public: `/`, `/mandi-bhav`, `/how-it-works`, `/about`, `/contact`, `/privacy`, `/terms`, `/login`.
  App (signed in): `/app` (role dashboard), `/app/onboarding`, `/app/produce`, `/app/nearby`, `/app/pools/new`, `/app/lots`, `/app/lots/:id`,
  `/app/requirements`, `/app/settlements`, `/app/export`, `/app/notifications`, `/app/profile`. Admin: `/admin/*`.
- **State:** Firebase SDK listeners via small hooks (`useDoc`, `useCollection`); auth/profile in context. No global store needed.
- **Code splitting:** app and admin route groups are lazy-loaded; Leaflet only loads on map pages.
- **Maps:** Leaflet + OpenStreetMap tiles (free, no key). Directions open Google Maps.

## 3. Data model (Cloud Firestore)

| Collection | Doc | Key fields | Written by |
|---|---|---|---|
| `users/{uid}` | profile | role, publicId, name, mobile, state, district, village, landAcres, crops[], orgName, lat, lng, lang | owner (role only on create), admin |
| `users/{uid}/notifications/{id}` | | title, body, link, read, createdAt | Functions; owner marks read |
| `produce/{id}` | listing | farmerUid, crop, variety, quantityQtl, harvestYear, moisturePct, grade, labVerified, expectedPrice, lat, lng, village, status(listed/pooled/sold), lotId | owner; admin/agent verify |
| `places/{id}` | nearby entity | type(farmer/testingCenter/collectionCenter/logistics), name, lat, lng, address, phone, services[], capacity, ratePerKm, rating, active; farmer: ownerUid, produceId, crop, grade, quantityQtl | admin; farmer for own `produce_*` entry |
| `lots/{YKS-LOT-0001}` | pooled lot | crop, grade, variety, region, members[{farmerId, quantityQtl, distanceKm, consent}], memberUids[], totalQtl, bestBid, bidCount, status(forming/open/dealConfirmed/inTransit/settled/cancelled), winnerUid, acceptedBidId, dealPrice, dealQtl, closesAt (no buyer identities) | Functions only |
| `lots/{id}/bids/{bidId}` | one bid | buyerUid, buyerName, pricePerQtl, quantityQtl, validTill, placedAt, accepted | Functions only; read: the bidder, the pool's farmers, admins |
| `settlements/{lotId}` | settlement **statement** (not a payment) | sale, fee, logistics, net, shares[{farmerId, quantityQtl, amount, paymentStatus, paymentRef, paymentMethod, paidAt}], paymentStatus(pending/partial/paid), recordType 'statement' | Functions only; payments recorded by admin with a UTR |
| `lots/{id}/private/names` | | names{farmerId: name} | Functions; readable by members, winner, admin |
| `requirements/{id}` | | buyerUid, buyerName, crop, grade, quantityQtl, deliveryLocation, targetPrice, postedAt | buyer/exporter |
| `settlements/{lotId}` | | sale, fee, logistics, net, shares[{farmerId, quantityQtl, amount, paymentStatus}], status | Functions only |
| `mandi_prices/{crop}` + `/days/{yyyy-mm-dd}` | | markets{name: {modal,min,max,state,district,lat,lng}} | scheduled Function |
| `export_prices/{id}` | | commodity, product, destination, fobUsdPerMt, priceDate, source, note, cost overrides, demo | admin |
| `config/fees` | | transportRsPerQtlPerKm, platformFeePercent, logisticsRsPerQtl | admin |
| `config/fx` | | usdInr, source, updatedAt | scheduled Function / admin |
| `config/mandi_sync` | | lastRunAt, ok, result | Functions |
| `enquiries/{id}` | contact form | name, phone, email, role, message, status, createdAt | Function only (rate limited) |
| `ratelimits/{key}` | | count, windowStart | Functions only |
| `audit_logs/{id}` | admin action trail | action (setRole/updateLot/verifyProduce/recordPayment/undoPayment), by, target ids, amount/method/reference, at | Functions/scripts write; admins read; never edited |
| `counters/lots` | | value | Functions only |

Indexes: `places(type, lat)` (existing), `produce(farmerUid, createdAt)`, `lots(status, createdAt)`, `lots(memberUids array, createdAt)`,
`requirements(buyerUid, postedAt)`, `notifications(read, createdAt)`. See `firestore.indexes.json`.

"Migrations": Firestore is schemaless; schema changes are additive and handled by readers with defaults.
`functions/scripts/` holds one-off scripts (seed partners, make admin). Rules + indexes are deployed with `firebase deploy`.

## 4. Security model

- **AuthN:** Firebase Auth phone OTP (no passwords stored by us). reCAPTCHA (invisible) protects SMS sending on web.
- **AuthZ:** Firestore security rules check `users/{uid}.role` for every read/write (server-side). Money/state-changing actions
  (pool, consent, bid, accept, status, payments, role changes) only run in Cloud Functions, which re-check the role.
- **Privacy:** buyers never read farmer produce or farmer places; farmer names on a lot are only revealed to members, the winning buyer and admins.
- **Validation:** client-side for UX, rules validate types/ranges/sizes, Functions validate all inputs.
- **XSS:** React escapes output; no `dangerouslySetInnerHTML`; strict CSP in `firebase.json` hosting headers.
- **CSRF:** not applicable (no cookies; Firebase uses bearer ID tokens).
- **SQL injection:** no SQL database.
- **Rate limiting:** contact form per-IP limit in Functions; Firebase Auth has SMS abuse limits; App Check (reCAPTCHA Enterprise) recommended before launch to stop scripted Firestore/Functions abuse.
- **Secrets:** data.gov.in key and Google Maps server key live in Secret Manager (`defineSecret`), never in frontend or git. The Firebase web config (apiKey etc.) is public by design and protected by rules + authorized domains + API key restrictions.
- **Files/images:** no user uploads in this version (no requirement agreed); Storage rules are deny-all if Storage is enabled later.

## 5. Cloud Functions

| Function | Type | Purpose |
|---|---|---|
| createPool, giveConsent, placeBid, acceptBid | callable | existing pooling/bidding rules (+ notifications) |
| declineConsent | callable | invited farmer leaves a forming pool |
| adminSetRole, adminUpdateLot, adminMarkPayment, adminVerifyProduce | callable (admin) | role changes, deal status, payment status, lab verification |
| submitEnquiry | callable (public, rate limited) | contact form |
| nearbyGooglePlaces, reverseGeocode | callable (signed in) | Google Maps Platform proxy; returns `configured:false` without a key |
| fetchMandiPrices / fetchMandiPricesNow | scheduled / callable | Agmarknet import (existing) |
| refreshFxRate | scheduled daily | USD→INR for export comparison |

## 6. Deployment architecture (not deployed yet)

- Firebase Hosting serves `website/dist` with long-cache hashed assets, SPA rewrite to `index.html`, prerendered public pages, security headers.
- Functions/rules/indexes deploy via the existing GitHub Action (on push to `main`) or `firebase deploy`.
- Website deploy: manual GitHub Action `Deploy website` (workflow_dispatch only) or `firebase deploy --only hosting`.
- Custom domain + free managed SSL via Firebase Hosting.
- Backups: Firestore scheduled exports / PITR (see `DEPLOYMENT.md`).
