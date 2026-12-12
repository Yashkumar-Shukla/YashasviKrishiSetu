# Handover: YashasviKrishiSetu website (Dec 2026)

Setup: [website/README.md](../website/README.md) · Deploy: [DEPLOYMENT.md](DEPLOYMENT.md) ·
Design: [ARCHITECTURE.md](ARCHITECTURE.md) · Scope: [PROJECT_SPEC.md](PROJECT_SPEC.md)

## Completed and tested
- Public site: home, live mandi snapshot, Mandi Bhav (prices, net price after transport, 30-day trend,
  correlation between mandis), how it works, about, contact form, privacy, terms, 404. Pre-rendered for SEO.
- Phone OTP login (same accounts as the app), registration for farmer / buyer / exporter with GPS location.
- Farmer: dashboard, produce listing, nearby farmers / testing / collection / logistics on a map,
  create pool, consent or decline, accept bid with settlement preview, settlements, notifications, profile.
- Buyer / exporter: marketplace, bidding, buyer requirements, export price vs mandi comparison, settlements.
- Admin: overview, users and roles, quality verification, pools and deals (transit, settled, cancel,
  payments), partners (testing / collection / logistics), charges + USD rate, export prices, mandi import, enquiries.
- Hindi + English, mobile-first layout, keyboard and screen-reader friendly.
- Tests: 32 unit/component tests, 84 backend rule/function checks, 32-step browser walkthrough — all passing.

## Needs credentials or a decision from you
| Item | What's needed |
|---|---|
| Going live | Web app registration + GitHub variables, then run "Deploy website" (see DEPLOYMENT.md) |
| Live mandi prices | Already wired; needs the backend deployed (Blaze + IAM) so the scheduled import runs |
| Google Places "nearby" + address auto-fill | Optional `GOOGLE_MAPS_API_KEY` secret; without it the site uses its own partner list |
| Export prices | Entered by admin (no free official live FOB feed); demo figures are labelled |
| Payments | Not built. A settlement is a statement of who is owed what; the platform moves no money. An admin records each farmer payment made outside the platform (bank/UPI) with a UTR reference, and a deal can be marked "settled" only after every farmer share is recorded as paid. A gateway (Razorpay / bank escrow) needs a business account |
| Produce photos / lab report uploads | Not built (needs Cloud Storage rules + moderation) |
| Legal pages | Template text; have a lawyer review |

## Known limitations
- Transport cost uses straight-line distance × 1.3, not actual road routing.
- Firebase JS SDK is the largest download (~200 kB gzip, cached as a separate file). Public pages show pre-rendered HTML while it loads.
- Map tiles come from OpenStreetMap's public servers; for heavy traffic switch to a paid tile provider.
- Merging this PR auto-deploys backend changes (functions, rules, indexes) once the deploy secrets work.
