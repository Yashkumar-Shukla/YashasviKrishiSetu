# YashasviKrishiSetu (यशस्वी कृषिसेतु)

**Farm to export.**

Farmer–buyer agricultural marketplace app (Flutter, Android-first), built from the
*Krishi Setu AI App Development Guide*, branded as **YashasviKrishiSetu**.

> किसान से बाज़ार तक, सीधा और पारदर्शी। — From farmer to market, direct and transparent.

## Website — **see [website/README.md](website/README.md)** and [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)

Responsive React website (`website/`) for farmers, buyers, exporters and admins, on the **same Firebase
backend** as the app (same accounts, lots, bids and prices). Public pages (home, live mandi bhav, how it
works, contact) plus the full logged-in platform and admin panel, in Hindi and English. Hosted on
Firebase Hosting; deploys only when run by hand (Actions → "Deploy website"), to a separate **staging** project first.

## Backend (Firebase) — **see [BACKEND_SETUP.md](BACKEND_SETUP.md)** for setup and access (Hinglish)

Without Firebase settings the app runs in **demo mode** (sample data, OTP 123456).
With Firebase: real phone OTP login, Firestore database, Cloud Functions for pooling / bidding /
deal + settlement, daily Agmarknet mandi-price import, and security rules that hide farmer data from buyers.

## What works in this version (v1.1)

| Area | Status |
|---|---|
| Splash (logo + tagline), Hindi/English language choice and switch | ✅ |
| Login with mobile + OTP, roles: Farmer, Buyer, Exporter, Quality agent, Admin | ✅ Firebase phone OTP (demo OTP `123456` without Firebase) |
| Farmer registration, system-generated Farmer ID, consent | ✅ |
| Farmer dashboard (produce, pooled lots, bidding, transactions, notifications) | ✅ |
| Add produce (crop, variety, qtl, harvest year, moisture, grade, expected price, GPS) | ✅ photos = Phase 3 |
| **Farmer location (GPS / Google location services)** | ✅ `geolocator`, asked on login |
| **Nearby: farmers for pooling, testing centres, collection centres, logistics** | ✅ sorted by distance, radius slider, Call + Google Maps directions, "Invite to pool" |
| Farmer pooling (same crop + grade, nearby, consent) → lot ID | ✅ |
| Marketplace + lot detail + quality report | ✅ farmer names hidden from buyers until deal |
| Bidding (price/qtl, partial qty, validity) and accept bid → deal | ✅ (needs server-side validation in production) |
| Settlement (sale value, platform fee, logistics, farmer-wise share) | ✅ no real payments yet (as guide recommends) |
| **Mandi Bhav: prices across Indian mandis** | ✅ live Agmarknet (data.gov.in) with API key, else sample data |
| **Cross-mandi correlation** | ✅ Pearson correlation of daily price changes, heat-map, 30-day trend, spread, best mandi by *net price after transport* from your location |
| Buyer dashboard, buyer requirements | ✅ |
| Admin overview | ✅ basic; management actions = placeholders |

## Assumptions (please confirm / change)

* Sample data: farmers, labs, collection centres, logistics companies and phone numbers are **fictional**,
  around Karnal/Kaithal (Haryana). If your GPS is far away the app generates labelled "demo" entries near you.
* Charges (Admin can change them any time: app → Admin panel → Charges, stored in Firestore `config/fees`):
  transport **₹0.35 per quintal per km** (≈ ₹3.5/tonne-km truck freight), platform fee **1.5%**
  (arhtiya commission is ~2.5%; agri B2B platforms charge 1–2%), handling + local logistics **₹20/qtl**.
  Defaults live in `lib/utils/constants.dart` and `functions/logic.js`.
* Sample mandi prices are indicative, not real. Use a data.gov.in key for real prices.

## Setup (Windows)

1. Install VS Code, Android Studio (SDK + emulator) and Flutter SDK (3.50+). Run `flutter doctor`.
2. Open this folder in VS Code, then:
   ```
   flutter pub get
   flutter run
   ```
3. **Live mandi prices**: create a free key at https://data.gov.in (My Account → API key), then
   ```
   flutter run --dart-define=DATA_GOV_IN_API_KEY=your_key
   ```
   Real price history for correlation builds up on the phone day by day; until 7 days exist the
   correlation section uses sample history (the screen says so).
4. Release build for Play Store: `flutter build appbundle --release --dart-define=DATA_GOV_IN_API_KEY=...`
   (create a signing key first: https://docs.flutter.dev/deployment/android).

Tests: `flutter test` · Lint: `flutter analyze`

## Project structure

```
lib/
  main.dart, app.dart          entry + splash→language→login→registration→home routing
  screens/                     splash, language, login, registration, home_shell, farmer_dashboard,
                               buyer_dashboard, add_produce, pooling, nearby, mandi_prices,
                               marketplace, lot_detail (bidding), settlement, notifications,
                               profile, admin
  widgets/                     common UI, charts (line chart + correlation heat-map), lot card
  models/                      user, produce, pool lot / bid, place, mandi price, requirement
  services/                    app_state, backend (Firebase), location_service, places_service, mandi_service
  database/mock_data.dart      sample places, mandis (with coordinates), sample price history
  localization/strings.dart    Hindi / English strings
  utils/                       brand constants, theme (logo colours), geo distance, statistics
assets/images/                 logo.png (round seal), app_icon.png
assets/fonts/                  Noto Sans Devanagari (OFL)
functions/                     Cloud Functions (createPool, placeBid, acceptBid, daily mandi prices), seed + admin scripts, tests
firestore.rules                database security rules
```

## Next phases

* Photos + quality reports upload (Firebase Storage), lab verification by quality agents.
* Pool consent requests to real farmers by SMS / push (FCM) and withdrawal rules (today: farmers with an account are added as "consent pending").
* Auto-close auctions on `closesAt`, agreements, logistics tracking, payments.
