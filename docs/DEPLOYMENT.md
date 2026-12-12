# Deploying YashasviKrishiSetu (website + backend) on Google Cloud / Firebase

Nothing here has been deployed. Every step below is for the owner to run when ready.

## What runs where

| Part | Google Cloud service | Cost notes |
|---|---|---|
| Website (static files) | Firebase Hosting (global CDN, free HTTPS) | Free tier: 10 GB storage, 360 MB/day transfer |
| Login | Firebase Authentication — phone OTP | SMS is billed per message after the free quota; set a budget |
| Database | Cloud Firestore (asia-south1) | Free tier 50k reads / 20k writes per day |
| Server logic | Cloud Functions v2 (asia-south1) | Needs **Blaze** plan; small traffic usually stays in free tier |
| Schedules | Cloud Scheduler (mandi import 5×/day, FX daily) | 3 jobs free per account, then ~$0.10/job/month |
| Secrets | Secret Manager (`DATA_GOV_IN_API_KEY`, `GOOGLE_MAPS_API_KEY`) | 6 active versions free |

No Docker or Cloud Run is needed: Hosting serves the built site and Functions run the backend.
**Set a budget alert first:** Google Cloud console → Billing → Budgets & alerts (e.g. ₹1,000/month).

## One-time setup

1. **Blaze plan + IAM** (already started, see BACKEND_SETUP.md): the `firebase-adminsdk` service account
   needs roles *Editor* and *Secret Manager Admin*, plus *Firebase Hosting Admin* for the website.
2. **Firestore database** exists in `asia-south1` (Firebase console → Firestore → Create database, production mode).
3. **Register a Web app**: Firebase console → Project settings → General → Your apps → Add app → Web.
   Copy `apiKey` and `appId`.
4. **Authorized domains** for phone login: Authentication → Settings → Authorized domains → add
   `yashasvikrishisetu.web.app`, `yashasvikrishisetu.firebaseapp.com` and your custom domain.
5. **Restrict the browser API key**: Google Cloud console → APIs & Services → Credentials → the "Browser key"
   → Application restrictions: HTTP referrers = your domains; API restrictions: Identity Toolkit, Firestore,
   Cloud Functions, Token Service, Firebase App Check.
6. **GitHub repository settings** → Secrets and variables → Actions:
   - Secret `FIREBASE_SERVICE_ACCOUNT` (already used by the backend deploy)
   - Secret `DATA_GOV_IN_API_KEY` (already added) and optional `GOOGLE_MAPS_API_KEY`
     (Google Cloud → Credentials → API key restricted to *Places API (New)* and *Geocoding API*)
   - Variables: `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_APP_ID`, `VITE_SITE_URL`
     (and optionally `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_APPCHECK_SITE_KEY`)

## Deploying

### Backend (rules, indexes, functions)
Merging to `main` changes in `functions/`, `firestore.rules`, `firestore.indexes.json` or `firebase.json`
**auto-runs** "Deploy Firebase backend". It deploys only Firestore + Functions (not the website).
Manual: Actions → Deploy Firebase backend → Run workflow (options: seed sample places, make admin).

### Website
Actions → **Deploy website (Firebase Hosting)** → Run workflow → type `DEPLOY`:
- `preview` (default): temporary URL valid 7 days, for checking.
- `live`: publishes to `https://yashasvikrishisetu.web.app`.

From a laptop instead:
```bash
npm i -g firebase-tools && firebase login
cd website && npm ci && npm run build && cd ..
firebase hosting:channel:deploy preview --project yashasvikrishisetu   # preview
firebase deploy --only hosting --project yashasvikrishisetu            # live
```

### First admin
Register on the website/app with your mobile, then run the backend workflow with
`make_admin_mobile = <your 10-digit number>`. After that, admins can change roles in Admin → Users.

## Custom domain + HTTPS
Firebase console → Hosting → Add custom domain → enter `yashasvikrishisetu.com` (and `www`) → add the
TXT/A records it shows at your domain registrar. HTTPS certificates are issued automatically (can take
up to 24 h). Then add the domain to Authorized domains (step 4) and set `VITE_SITE_URL`, and update
`website/public/sitemap.xml` / `robots.txt` if the domain differs.

## Security already in place
- Firestore rules: users edit only their own safe fields; role, publicId and money fields are server-only;
  farmer names stored separately and shown to buyers only after a deal; admin-only collections.
- All money-moving actions (pool, consent, bid, accept, payments) run in Cloud Functions with validation.
- Contact form is rate-limited (5/hour per IP) with a honeypot.
- Hosting headers: HSTS, CSP, X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy.
- No secrets in frontend code or the repository (checked before the PR).

Recommended after launch: turn on **App Check** (reCAPTCHA Enterprise) and enforce it for Firestore and
Functions; enable Firestore **point-in-time recovery** and a daily export to Cloud Storage
(`gcloud firestore export gs://<bucket>`); set Authentication → SMS region policy to allow India only.

## Launch checklist
- [ ] Budget alert set
- [ ] Blaze + IAM roles done, backend deploy green
- [ ] Web app registered, GitHub variables added
- [ ] Authorized domains + API key restrictions
- [ ] Preview deploy checked on phone and desktop (login, add produce, pool, bid)
- [ ] First admin created; fees checked in Admin → Charges
- [ ] Privacy policy and Terms reviewed by a lawyer (current text is a template)
- [ ] Live deploy, custom domain connected, HTTPS active
- [ ] App Check + Firestore backups turned on
