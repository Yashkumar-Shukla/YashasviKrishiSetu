# YashasviKrishiSetu website

Responsive web platform for farmers, buyers, exporters, quality agents and admins. It uses the **same
Firebase project** as the Android app (phone-OTP login, Firestore, Cloud Functions in `asia-south1`), so a
farmer can register on the app and continue on the website, and the other way round.

- Stack: React 19 + TypeScript + Vite, React Router, Firebase JS SDK, Leaflet + OpenStreetMap, Vitest.
- Public pages are pre-rendered to static HTML at build time (fast first load, good SEO).
- Hindi and English everywhere (`src/i18n/en.ts`, `src/i18n/hi.ts`; a test checks both are complete).
- Architecture and data model: [../docs/ARCHITECTURE.md](../docs/ARCHITECTURE.md). Deployment: [../docs/DEPLOYMENT.md](../docs/DEPLOYMENT.md).

## Folder structure

```
website/
  index.html               SEO meta, Open Graph, JSON-LD
  public/                  favicon, icons, manifest, robots.txt, sitemap.xml, fonts
  scripts/
    prerender.mjs          builds static HTML for public routes + app-shell.html
    seed-emulator.mjs      demo data for LOCAL emulators only (refuses to run otherwise)
    e2e.mjs                browser walkthrough of all workflows (Playwright + emulators)
  src/
    main.tsx, App.tsx      routes and guards (public / app / admin)
    entry-server.tsx       server render used by prerender
    auth/                  phone OTP + live profile, route guards
    data/                  Firestore/Functions API, hooks, types
    lib/                   pricing, geo, mandi statistics (correlation), validation, formatting
    components/            UI kit, layouts, map, charts, toast
    pages/public|app|admin screens
    i18n/                  English + Hindi strings
    styles/                design tokens, base, components
```

## Run locally

Needs Node 22.

```bash
cd website
npm install
cp .env.example .env      # fill VITE_FIREBASE_API_KEY and VITE_FIREBASE_APP_ID (public web config)
npm run dev               # http://localhost:5173 — talks to the real Firebase project
```

### Run fully offline against emulators (recommended for development)

```bash
# terminal 1, from the repo root
npx firebase-tools emulators:start --project demo-yks --only auth,firestore,functions
# terminal 2
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 node website/scripts/seed-emulator.mjs
cd website && npm run dev:emu
```

Log in with any test number (e.g. 9000000001). The OTP appears in the emulator terminal and in the
Emulator UI (http://127.0.0.1:4000 → Authentication). To make someone admin locally:
`cd functions && FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 node scripts/make-admin.js 9000000009`.

Demo data from the seed script is labelled **Sample / Demo data** in the UI.

## Tests

```bash
npm run typecheck
npm test                  # unit + component tests (Vitest)
# full browser walkthrough (from repo root; starts emulators, Vite and Chromium):
npx firebase-tools emulators:exec --project demo-yks --only auth,firestore,functions "node website/scripts/e2e.mjs"
# backend rules + functions integration test:
npx firebase-tools emulators:exec --project demo-yks --only auth,firestore,functions "node functions/test/emulator.e2e.js"
```

The browser walkthrough covers: every public page (desktop + mobile), Hindi switch, contact form, login
redirect, farmer OTP signup + onboarding, add produce, nearby, create pool, second farmer's notification
and consent, buyer signup, marketplace, bid (and invalid bid), bid acceptance with settlement preview,
settlements, export comparison, role protection, admin panel pages, enquiries and moving a deal to
in-transit. Screenshots are saved in `website/e2e-results/` (git-ignored).

## Environment variables

All `VITE_*` values end up in the browser, so **only public config goes here** (Firebase web config is
designed to be public; access is controlled by security rules). Real secrets (data.gov.in key, Google Maps
key, service account) live in Google Secret Manager / GitHub secrets and are used only by Cloud Functions.

| Variable | Required | What |
|---|---|---|
| `VITE_FIREBASE_API_KEY` | yes | Web API key (Firebase console → Project settings → Your apps → Web app) |
| `VITE_FIREBASE_APP_ID` | yes | Web app id from the same place |
| `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID` | yes | prefilled in `.env.example` |
| `VITE_FUNCTIONS_REGION` | no | default `asia-south1` |
| `VITE_SITE_URL` | no | canonical URL for SEO |
| `VITE_APPCHECK_SITE_KEY` | no | reCAPTCHA Enterprise key to turn on App Check |
| `VITE_APP_ENV` | yes for deploys | `staging` or `production`; staging shows a banner and is never indexed |
| `VITE_APPCHECK_DEBUG_TOKEN` | no | App Check debug token for test builds (ignored in production) |

Deploys use GitHub environments `staging` and `production` with separate Firebase projects: see [../docs/DEPLOYMENT.md](../docs/DEPLOYMENT.md).
