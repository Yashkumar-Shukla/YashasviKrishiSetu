# Deploying YashasviKrishiSetu (website + backend) on Google Cloud / Firebase

Nothing here has been deployed. Every step below is for the owner to run when ready.
Test on **staging** first; production gets real farmers, real bids and real settlements.

## What runs where

| Part | Google Cloud service | Cost notes |
|---|---|---|
| Website (static files) | Firebase Hosting (global CDN, free HTTPS) | Free tier: 10 GB storage, 360 MB/day transfer |
| Login | Firebase Authentication — phone OTP | **Each SMS is billed** after the free quota; the main cost risk (see "Cost exposure") |
| Database | Cloud Firestore (asia-south1) | Free tier 50k reads / 20k writes per day |
| Server logic | Cloud Functions v2 (asia-south1) | Needs **Blaze** plan; small traffic usually stays in free tier |
| Schedules | Cloud Scheduler (mandi import 5×/day, FX daily) | 3 jobs free per account, then ~$0.10/job/month |
| Secrets | Secret Manager (`DATA_GOV_IN_API_KEY`, `GOOGLE_MAPS_API_KEY`) | 6 active versions free |

No Docker or Cloud Run setup is needed: Hosting serves the built site and Functions run the backend.

## 1. Two Firebase projects: staging and production

| | Staging | Production |
|---|---|---|
| Firebase project | new, e.g. `yashasvikrishisetu-staging` | `yashasvikrishisetu` (in `firebase.env.json`) |
| Data | test accounts, sample centres, demo farmers | real users only — **never** sample data |
| GitHub environment | `staging` | `production` (add **Required reviewers** = you) |
| Website | red "STAGING — test data only" banner, `noindex`, robots `Disallow: /` | normal |

Staging is a separate project, so test signups, produce, pools, bids and settlements can never reach
production data, and staging keys cannot touch production. The workflows refuse to run if the staging
project id equals the production id, and refuse to load sample data into production.

**Create staging (one time):**
1. Firebase console → **Add project** → `yashasvikrishisetu-staging`. Blaze plan is needed for Cloud Functions
   (same small usage; set its own budget alert, e.g. ₹500/month).
2. Firestore → Create database → `asia-south1`, production mode. Authentication → enable **Phone**.
3. Authentication → Settings → **Phone numbers for testing**: add e.g. `+91 90000 00001` with code `123456`
   (no real SMS, no SMS cost). Use these numbers for all staging tests.
4. Project settings → Your apps → **Add app → Web** → copy `apiKey` and `appId`.
5. Create the two service accounts of section 2 **in the staging project** and download their keys.

## 2. IAM: least privilege (never Owner or Editor for automation)

Two separate service accounts per project, each with only what its workflow needs. Create them in
Google Cloud console → IAM & Admin → Service accounts → Create, then IAM → Grant access.

**a) `github-backend-deploy`** — used by "Deploy Firebase backend" (rules, indexes, functions, secrets, admin scripts)

| Role | Why |
|---|---|
| Cloud Functions Admin (`roles/cloudfunctions.admin`) | create/update the 2nd-gen functions and their invoker policy |
| Cloud Run Admin (`roles/run.admin`) | 2nd-gen functions run on Cloud Run; callable functions need a public invoker policy |
| Service Account User (`roles/iam.serviceAccountUser`) — granted on the *default compute* service account only | deploy functions that run as that account |
| Artifact Registry Administrator (`roles/artifactregistry.admin`) | function images + the CLI's image cleanup policy |
| Cloud Scheduler Admin (`roles/cloudscheduler.admin`) | the scheduled mandi import and FX refresh |
| Secret Manager Admin (`roles/secretmanager.admin`) | `functions:secrets:set` creates secrets and grants the functions access |
| Firebase Rules Admin (`roles/firebaserules.admin`) | deploy `firestore.rules` |
| Cloud Datastore Index Admin (`roles/datastore.indexAdmin`) | deploy `firestore.indexes.json` (incl. TTL) |
| Service Usage Consumer (`roles/serviceusage.serviceUsageConsumer`) + API Keys Viewer (`roles/serviceusage.apiKeysViewer`) | the Firebase CLI checks APIs and keys |
| Cloud Datastore User (`roles/datastore.user`) + Firebase Authentication Viewer (`roles/firebaseauth.viewer`) | only for the optional seed / make-admin steps |

**b) `github-hosting-deploy`** — used by "Deploy website": **Firebase Hosting Admin** (`roles/firebasehosting.admin`)
+ **API Keys Viewer** (`roles/serviceusage.apiKeysViewer`). Nothing else: it cannot read or change data.

**One-time bootstrap, done by you (Owner) from your own account, not by the robot:**
- Enable the APIs once: `gcloud services enable cloudfunctions.googleapis.com run.googleapis.com
  cloudbuild.googleapis.com artifactregistry.googleapis.com eventarc.googleapis.com pubsub.googleapis.com
  cloudscheduler.googleapis.com secretmanager.googleapis.com firebaserules.googleapis.com
  firebasehosting.googleapis.com --project <id>` (or accept the prompts in the Firebase console).
- The very first 2nd-gen functions deploy grants a few roles to Google's own service agents. If the robot's
  first deploy fails with an IAM `setIamPolicy` error, run that first deploy once from your laptop
  (`firebase deploy --only functions --project <id>`) and use the robot afterwards.

**Clean up the current production setup:** the `firebase-adminsdk-…` key now in `FIREBASE_SERVICE_ACCOUNT`
was given *Editor* + *Secret Manager Admin* earlier, and older notes said *Owner*. Replace it with a
`github-backend-deploy` key, then remove those broad roles and delete the old key (IAM → Service accounts → Keys).

*Verification status:* this role list follows Google's documentation for each product but could not be
executed from the build sandbox (no access to your projects). Verify it on **staging** first: run the backend
workflow with `target = staging`. If a step fails with `PERMISSION_DENIED`, the error names the missing
permission; add only that role. Then apply the same list to production.

## 3. GitHub environments, secrets and variables

GitHub → Settings → **Environments** → create `staging` and `production`. For `production`, tick
**Required reviewers** (you) so pushes to `main` and manual production deploys wait for your click.
Put everything **in the environment**, not at repository level (except the production fallback noted).

| Name | Kind | staging | production | Used by |
|---|---|---|---|---|
| `FIREBASE_SERVICE_ACCOUNT` | secret | key of staging `github-backend-deploy` | key of production `github-backend-deploy` (the existing repository-level secret is used as fallback) | backend deploy |
| `FIREBASE_HOSTING_SERVICE_ACCOUNT` | secret | key of staging `github-hosting-deploy` | key of production `github-hosting-deploy` | website deploy |
| `DATA_GOV_IN_API_KEY` | secret | optional | optional (already added at repo level) | mandi import |
| `GOOGLE_MAPS_API_KEY` | secret | optional | optional | Places / geocoding (restrict to Places API (New) + Geocoding API) |
| `FIREBASE_PROJECT_ID` | variable | **required**: staging project id | optional (must equal `yashasvikrishisetu`) | both |
| `VITE_APP_ENV` | variable | **required**: `staging` | **required**: `production` | website |
| `VITE_FIREBASE_API_KEY` | variable | **required** (staging web app) | **required** (production web app) | website |
| `VITE_FIREBASE_APP_ID` | variable | **required** | **required** | website |
| `VITE_SITE_URL` | variable | recommended: `https://<staging-id>.web.app` | recommended: real address (without it SEO links point to `https://yashasvikrishisetu.com`) | website |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | variable | optional | optional (`223251555742`) | website (unused today) |
| `VITE_APPCHECK_SITE_KEY` | variable | optional (section 6) | optional (section 6) | website App Check |

Per environment the website needs **4 variables** (`FIREBASE_PROJECT_ID`, `VITE_APP_ENV`,
`VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_APP_ID`), 1 recommended (`VITE_SITE_URL`) and **1 secret**
(`FIREBASE_HOSTING_SERVICE_ACCOUNT`). The backend needs **1 secret** (`FIREBASE_SERVICE_ACCOUNT`) and, for
staging, the `FIREBASE_PROJECT_ID` variable. Firebase web config values are public by design (access is
controlled by security rules); the service-account keys are the real secrets.

## 4. Preview / test procedure (staging)

1. Sections 1–3 done for staging.
2. Actions → **Deploy Firebase backend** → Run workflow → target `staging`, tick *seed sample places*.
3. Actions → **Deploy website (Firebase Hosting)** → Run workflow → target `staging`, channel `preview`
   (temporary URL, 7 days) or `live` (`https://<staging-id>.web.app`). The URL is printed in the run log.
4. Add that domain to the **staging** project's Authentication → Settings → Authorized domains.
5. Test with the fictional test numbers from section 1, step 3: farmer signup → add produce → pool with a second
   test farmer → consent → buyer bid → a second buyer cannot see it → accept → admin records payments with a
   UTR → settled. Make the first admin with the backend workflow's `make_admin_mobile` (target staging).
6. Only after staging passes: production (section 5).

## 5. Production

- **Backend:** merging to `main` changes in `functions/`, `firestore.rules`, `firestore.indexes.json` or
  `firebase.json` starts "Deploy Firebase backend" for production; with Required reviewers it waits for your
  approval in the Actions tab. It deploys only Firestore + Functions, never the website.
- **Website:** Actions → Deploy website → target `production`, type `DEPLOY`, channel `preview` first, then `live`.
- **Authorized domains:** add `yashasvikrishisetu.web.app`, `yashasvikrishisetu.firebaseapp.com` and your domain.
- **Browser API key restriction:** Credentials → browser key → HTTP referrers = your domains; APIs: Identity
  Toolkit, Cloud Firestore, Cloud Functions, Token Service, Firebase App Check.
- **First admin:** register, then run the backend workflow (target production) with `make_admin_mobile`.
- **Custom domain:** Hosting → Add custom domain → add the DNS records shown; HTTPS is issued automatically (up to 24 h).

## 6. App Check (do not enforce on production until tested)

Current state: the **website** has App Check built in but **off**: it starts only when `VITE_APPCHECK_SITE_KEY`
is set (reCAPTCHA Enterprise provider). The **Android app** does not include App Check yet. Nothing is enforced.

Order — first on staging, then production:
1. **Register providers** (Firebase console → App Check → Apps):
   - Web app → reCAPTCHA Enterprise → create a key for your domains → set it as `VITE_APPCHECK_SITE_KEY`
     in that GitHub environment and redeploy the website.
   - Android app → Play Integrity (needs the app's SHA-256 in Project settings; for production, the app in Play Console).
     In the Flutter app add the `firebase_app_check` package and call
     `FirebaseAppCheck.instance.activate(androidProvider: AndroidProvider.playIntegrity)` right after
     `Firebase.initializeApp` (use `AndroidProvider.debug` + a registered debug token for test builds).
     This small app change is not done yet.
2. **Debug tokens for testing:** App Check → Manage debug tokens. Website test builds may set
   `VITE_APPCHECK_DEBUG_TOKEN`; it is ignored when `VITE_APP_ENV=production`.
3. **Monitor, don't enforce:** App Check → APIs → Cloud Firestore shows verified vs unverified requests.
   Watch at least a week of real use (staging, then production). Old app versions show as unverified.
4. **Enforce Firestore** (console button) only when unverified traffic is about zero and the current Android build has App Check.
5. **Enforce Functions:** add `enforceAppCheck: true` to the callable options in `functions/index.js` and
   `functions/web.js`, deploy to staging, test, then production.
6. **Rollback:** un-enforce in the console (Firestore) or redeploy without `enforceAppCheck` (Functions).

## 7. Launch security checklist

**Data protection**
- Enable **point-in-time recovery** (7 days): `gcloud firestore databases update --database='(default)' --enable-pitr --project yashasvikrishisetu`.
- Add **scheduled backups**: `gcloud firestore backups schedules create --database='(default)' --recurrence=daily --retention=7d --project yashasvikrishisetu`
  (optionally a weekly one with longer retention). Both cost a little storage. Practise one restore into a new
  database on staging (`gcloud firestore databases restore …`) so you know it works.

**SMS / login abuse**
- Authentication → Settings → **SMS region policy** → *Allow* → India only. Stops SMS-pumping fraud to foreign numbers.
- Use test phone numbers on staging (no SMS cost). Watch Authentication → Usage for spikes.

**Admin access and audit**
- Roles change only through Admin → Users (`adminSetRole` function) or the `make-admin` script. Firestore rules
  block role changes from any client, admins included, and users cannot pick admin/agent themselves.
- Every role change, lot status change, produce verification and payment record writes an entry to
  `audit_logs` (who, what, when; for payments the amount, method and UTR). Admins can read it in the Firestore
  console; no app can edit or delete it. Function logs carry the same entries (Cloud Logging, field `audit`).
- Keep the number of admins small; review `audit_logs` and the admin list monthly.

**Cost exposure**
- A budget alert is **not a spending cap**: it only emails you. Set alerts at 50/90/100% on both projects.
- Biggest risks: SMS OTP volume (abuse) → SMS region policy + App Check; runaway functions → all functions have
  `maxInstances: 10`; heavy Firestore reads → every list query is limited (100–300 documents).
- Optional hard stop: a budget Pub/Sub notification that disables billing. It stops the whole project, so use it only on staging.

**Not built in this release (outstanding before a public launch)**
- Payment gateway: settlements are statements; money moves outside the platform and an admin records it with a UTR.
- Produce photo and lab-report uploads.
- Legal review of the Privacy Policy and Terms (current text is a template).
- App Check in the Android app, then enforcement (section 6).

**Go-live checklist**
- [ ] Staging project created; both workflows green on staging; full test flow passed on staging
- [ ] Least-privilege service accounts in both projects; Owner/Editor removed from automation; old keys deleted
- [ ] `production` environment has Required reviewers
- [ ] Budget alerts on both projects
- [ ] PITR + scheduled backups on production; one test restore done on staging
- [ ] SMS region policy = India
- [ ] Web app registered, environment variables set, authorized domains, API key restrictions
- [ ] First admin created; fees checked in Admin → Charges
- [ ] Privacy Policy and Terms reviewed by a lawyer
- [ ] Production website deployed (preview channel first), custom domain + HTTPS
- [ ] App Check monitored, then enforced
