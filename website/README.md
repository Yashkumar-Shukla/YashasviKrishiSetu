# YashasvikrishiSetu — Website + Backend (yashasvikrishisetu.com)

Ek hi Node.js server API **aur** website dono serve karta hai. Koi build step nahi, sirf 1 dependency (express). SQLite database (Node 22.5+ ke andar built-in).

```
backend/   Express API, SQLite, mandi price + correlation engine, pooling, nearby search
frontend/  Hindi/English website (index.html, css, js)
```

## Local run
**Zaroori: Node.js 22.13 ya naya** (`node -v` se check karein; https://nodejs.org se LTS install karein). Purane Node par chalega nahi.

```bash
cd backend && npm install && npm start      # http://localhost:8080
```
Dev mode me OTP screen par dikhta hai aur demo data (farmers, labs, mandis) seed hota hai.

## Features (jo aapne manga)
| Feature | Kaise kaam karta hai |
|---|---|
| Farmer ki Google/GPS location | Browser Geolocation → `PUT /api/me/location`. Google key ho to reverse-geocode se village/district/state auto-fill. Exact location dusron ko nahi dikhti (sirf ~1 km approx). |
| Nearest farmers for pooling | `GET /api/nearby/farmers` — same crop/grade, radius ke andar, distance se sorted. Pool banao/join karo (consent zaroori). |
| Testing centres / collection centres / logistics | `GET /api/nearby/{testing,collection,logistics}` — apne registered partners + (Google key ho to) Google Places ke real results, "Directions" link Google Maps me khulta hai. Logistics me ₹/qtl freight estimate. |
| Mandi price correlation | Agmarknet (data.gov.in) se live rates sync → `GET /api/prices/correlation`: base mandi ke saath har mandi ka daily-change correlation, level correlation, average spread, distance. `GET /api/prices/latest`: farmer ki location se distance, freight kaat kar **net price**. |

## Production setup (domain: yashasvikrishisetu.com)
1. Server: koi bhi VPS/Render/Railway/Fly (Node 22.5+). Persistent disk par `backend/data/` rakhein (SQLite file wahin hai).
2. `backend/.env.example` ko `.env` banao aur bharo:
   - `TOKEN_SECRET` (32+ random chars), `ADMIN_KEY`, `SEED_DEMO=false`
   - **OTP**: `OTP_PROVIDER=msg91` + MSG91 key/template (DLT registered SMS template chahiye)
   - **Live mandi prices**: https://data.gov.in par free account → API key → `DATA_GOV_IN_API_KEY`. Server har 6 ghante me sync karta hai; turant sync: `POST /api/admin/mandi-sync` (header `x-admin-key`).
   - **Google Maps**: Google Cloud me Geocoding API + Places API (New) enable karo → `GOOGLE_MAPS_API_KEY` (server key, IP restricted).
3. `npm install --omit=dev && npm start` (pm2/systemd se chalayein).
4. Domain: DNS me A record `@` aur `www` → server IP (ya hosting provider ka CNAME). HTTPS ke liye Caddy/nginx + Let's Encrypt reverse proxy → `localhost:8080`. Browser location sirf HTTPS par chalti hai.

Caddy example: `yashasvikrishisetu.com, www.yashasvikrishisetu.com { reverse_proxy localhost:8080 }`

## Dhyan dene wali baatein
- **Demo data**: bina `DATA_GOV_IN_API_KEY` ke mandi prices *synthetic demo* hain (UI par warning dikhti hai). Demo correlations real nahi hain.
- Maps abhi Leaflet + OpenStreetMap tiles use karte hain (free). Heavy traffic par apna tile provider ya Google Maps JS API lagayein.
- Rate limiter in-memory hai (single server). Multi-server me Redis lagana hoga.
- Abhi included nahi: bidding, buyer requirements, settlement, payments, admin panel UI, photo upload. Guide ke hisaab se ye next phases hain.
- Aadhaar/KYC aur personal data par DPDP Act 2023 ke rules lagte hain — privacy policy aur consent flow launch se pehle zaroor banayein.

## Naye pages
- `#/mandi` — farmer ki location ke dayre me mandiyan + sabhi fasalon ke rate (`GET /api/prices/nearby`).
- `#/export` — export (FOB) bhav vs paas ki mandi ka net bhav, kharche aur kisan ke hisse ke saath (`GET /api/export/compare`).

### Asli export bhav kaise dalein
Export FOB bhav ka koi free official live API nahi hai. APEDA / DGCIS / exporter quotes se dekh kar admin API se daalein (demo rows apne aap replace ho jaati hain):
```bash
curl -X POST https://yashasvikrishisetu.com/api/admin/export-prices \
  -H "x-admin-key: <ADMIN_KEY>" -H "content-type: application/json" \
  -d '{"commodity":"Rice","product":"Basmati rice 1121 (steam)","destination":"Middle East","fob_usd_mt":1050,"source":"apeda","note":"MEP check"}'
```
`commodity` ka naam mandi wale naam se match hona chahiye (Wheat, Rice, Maize, Gram...). Dollar rate live fetch hota hai; na mile to `USD_INR` env use hota hai.
