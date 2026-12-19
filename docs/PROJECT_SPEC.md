# YashasviKrishiSetu — Project Specification (Stage 1)

_Compiled 12 Dec 2026 from the full project history: the "Krishi Setu AI App Development Guide" PDF, the Flutter app (v1/v1.1),
the Firebase backend, the live-mandi-prices work, the investor demo and the profitability analysis._

## 1. Vision and problem

YashasviKrishiSetu ("bridge for farmers") connects small and marginal farmers directly with bulk buyers and exporters.

| Problem today | How the platform solves it |
|---|---|
| A single small farmer has too little produce to interest a bulk buyer or exporter | **Pooling**: nearby farmers with the same crop and grade combine into one lot |
| Farmers sell through arhtiyas (~2.5% commission plus opaque deductions) | Buyers **bid** on pooled lots; transparent **1.5% platform fee** (admin-editable) |
| Farmers don't know which mandi pays best after transport | **Mandi Bhav**: live Agmarknet prices, **net price after transport** from the farmer's GPS location, 30-day trend, cross-mandi correlation |
| Quality disputes | Nearby **testing centres**; lots carry a quality note; produce can be **lab verified** by admin/agent |
| Finding collection points and trucks | Nearby **collection centres** and **logistics providers** with distance, phone and Google Maps directions |
| Exporters can't see what farmers earn vs export value | **Export vs mandi** comparison (FOB price → farmer share) |

## 2. User roles

| Role | Who | Can do |
|---|---|---|
| Farmer (kisan) | Individual grower | Register, list produce, find nearby farmers/centres/logistics, create pools, give consent, see bids, accept a bid, view settlement |
| Buyer | Mill, trader, processor | Browse open lots (farmer identity hidden), bid, post requirements, see settlements of won deals |
| Exporter | Export house | Everything a buyer can, plus export vs mandi comparison |
| Agent | Quality/field agent (set by admin) | Read produce for verification, mark lab verified |
| Admin | YashasviKrishiSetu staff | Edit charges, manage centres/logistics partners, users and roles, verify produce, move deals through transit/settlement, export prices, mandi import, enquiries |

Roles are self-chosen once at registration (farmer/buyer/exporter). Agent/admin are only assigned by an admin.

## 3. Confirmed features

1. Phone number + SMS OTP login (Firebase Auth). Hindi/English UI.
2. Registration with a system-generated ID (`YKS-F-xxxxxx`, `YKS-B-…`, `YKS-E-…`), village/district/state, land, crops; buyers/exporters give organisation name.
3. Farmer's Google/GPS location (browser geolocation, saved on profile; only approximate location is shown to others).
4. Nearby: farmers for pooling (same crop/grade), testing centres, collection centres, logistics providers — sorted by distance, with call + Google Maps directions; optional live Google Places results when a Maps key is configured.
5. Produce listing (crop, variety, quantity, harvest year, moisture, grade A/B/C, expected price).
6. Pooling: create a lot from own produce + selected nearby farmers; every real farmer must consent; lot opens when all consent; closes in 3 days.
7. Marketplace + bidding: buyers/exporters see lots by crop/grade/region only; server-validated bids (price, quantity ≤ lot, validity 1–15 days).
8. Deal: a pool member accepts a bid → settlement statement (sale, platform fee, logistics, net, per-farmer shares by quantity). Buyer sees farmer names only after the deal.
9. Settlement tracking: dealConfirmed → inTransit → settled, payment status per farmer (admin).
10. Buyer requirements board.
11. Mandi prices: 12 crops from Agmarknet (data.gov.in) imported 5×/day by a Cloud Function; net price after transport from user location; 30-day trend; correlation (Pearson on daily % changes) between mandis.
12. Charges admin-editable in Firestore `config/fees`: transport ₹0.35/qtl/km, platform fee 1.5%, logistics ₹20/qtl.
13. Export vs mandi comparison (from the website PR #5), export FOB prices maintained by admin.
14. In-app notifications (pool invitation, new bid, deal confirmed, status changes).
15. Branding: name exactly "YashasviKrishiSetu", round seal logo, palette green / saffron / cream / gold / navy.

## 4. Key workflows

- **Farmer**: Login → register → allow location → add produce → Nearby → pick farmers with same crop/grade → Create pool → (others consent) → lot open → bids arrive → accept best → settlement.
- **Buyer/Exporter**: Login → register (org) → Marketplace → lot detail → bid → (accepted) → settlement with farmer names → track delivery.
- **Admin**: set charges → add testing/collection/logistics partners → verify produce → move deals to in-transit/settled and mark payments → manage export prices → watch mandi import.
- **Public visitor/investor**: home page, how it works, live mandi prices, about, contact form.

## 5. Technology stack (decided)

Existing and kept: **Firebase project `yashasvikrishisetu`** — Firebase Auth (phone OTP), Cloud Firestore, Cloud Functions v2 (asia-south1), used by the Android app.
New: **React + TypeScript (Vite) website** on **Firebase Hosting**, using the same Auth/Firestore/Functions. See `ARCHITECTURE.md`.

The earlier separate Express + SQLite website (PR #5) is retired: its features (nearby with Google Places, export vs mandi, mandi near me) move onto Firebase so the app and the website share one database.

## 6. Unresolved / assumptions (non-blocking, documented)

| Item | Assumption made |
|---|---|
| Backend for website | One Firebase backend (decision card sent to the owner) |
| Fee values | Estimates set on owner's request; admin-editable |
| Export FOB prices | No free official live API; admin enters them (demo rows are flagged) |
| Payments | Not integrated (no payment gateway agreed); settlement records payment status manually |
| SMS OTP cost | Firebase phone auth is billed per SMS on Blaze; acceptable for launch |
| Domain | yashasvikrishisetu.com mentioned earlier; not confirmed as purchased |
| Privacy/DPDP | Template privacy policy and terms included; needs legal review before launch |
