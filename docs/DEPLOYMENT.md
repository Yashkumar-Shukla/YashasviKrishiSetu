# Launching the YashasviKrishiSetu website (Firebase Hosting)

This guide matches the workflows in `.github/workflows/deploy-website.yml` and
`.github/workflows/deploy-firebase.yml` exactly. Nothing has been deployed yet.

**How it works in one minute**
- There are **two Firebase projects**:
  - **staging** (new, for testing). Test logins, produce, pools and bids stay here.
  - **production** `yashasvikrishisetu` (the real one, already exists and is shared with the Android app).
- GitHub keeps the settings for each project in a separate **environment** called `staging` or `production`.
- The website needs its backend (database rules + Cloud Functions) in the **same** project. So for each project
  you run **"Deploy Firebase backend" first**, then **"Deploy website"**.
- You always deploy to staging first, check it, then production.

Steps marked 🧑 are things **you do by hand** in Firebase Console, Google Cloud Console or GitHub.
Everything else is already done in the repository.

---

## Part A — One-time setup

### A1. 🧑 Create the staging Firebase project

1. Open https://console.firebase.google.com and click **Create a project** (or **Add project**).
2. Name it `yashasvikrishisetu-staging`. Note the **Project ID** shown under the name (usually the same text).
   You will need it as `FIREBASE_PROJECT_ID` later.
3. Google Analytics: turn it **off** (not needed). Click **Create project**, then **Continue**.
4. Upgrade to **Blaze** (needed for Cloud Functions): click **Spark** at the bottom-left → **Upgrade** → choose your
   billing account. Then set a budget alert, e.g. ₹500/month (a budget alert only emails you; it does not stop spending).
5. **Firestore**: left menu **Build → Firestore Database → Create database** → location **asia-south1 (Mumbai)** →
   **Start in production mode** → **Create**.
6. **Phone login**: **Build → Authentication → Get started** → tab **Sign-in method** → **Phone** → **Enable** → **Save**.
7. **Test phone numbers** (no real SMS, no cost): Authentication → **Settings** (or Sign-in method → Phone →
   *Phone numbers for testing*) → add for example:
   - `+91 9000000001` with code `123456` (farmer 1)
   - `+91 9000000002` with code `123456` (farmer 2)
   - `+91 9000000003` with code `123456` (buyer 1)
   - `+91 9000000004` with code `123456` (buyer 2)
   - `+91 9000000009` with code `123456` (admin)
8. **Web app**: click the ⚙️ gear → **Project settings** → **General** → *Your apps* → click the **Web** icon `</>` →
   nickname `website-staging` → leave "Also set up Firebase Hosting" unticked → **Register app**.
   From the code shown, copy **`apiKey`** and **`appId`** (`appId` looks like `1:123456789:web:abc…`). Click **Continue to console**.
9. **Hosting**: left menu **Build → Hosting → Get started**, click through the steps (no need to run the commands).
   This creates the site `https://<staging-project-id>.web.app`.
10. **Turn on the APIs** the backend needs. Open https://console.cloud.google.com, pick the staging project at the top,
    go to **APIs & Services → Library**, and enable each of these (search the name, click **Enable**):
    Cloud Functions API, Cloud Run Admin API, Cloud Build API, Artifact Registry API, Eventarc API, Cloud Pub/Sub API,
    Cloud Scheduler API, Secret Manager API, Firebase Rules API, Firebase Hosting API.

### A2. 🧑 Create two deploy accounts in the staging project (least privilege)

In https://console.cloud.google.com (staging project selected) → **IAM & Admin → Service accounts**:

1. **Create service account** → name `github-hosting-deploy` → **Create and continue** → add roles
   **Firebase Hosting Admin** and **API Keys Viewer** → **Done**.
2. **Create service account** → name `github-backend-deploy` → add these roles:
   Cloud Functions Admin · Cloud Run Admin · Artifact Registry Administrator · Cloud Scheduler Admin ·
   Secret Manager Admin · Firebase Rules Admin · Cloud Datastore Index Admin · Service Usage Consumer ·
   API Keys Viewer · Cloud Datastore User · Firebase Authentication Viewer → **Done**.
3. Let the backend account deploy functions that run as the default account: in the list, click the account named
   **Compute Engine default service account** (`…-compute@developer.gserviceaccount.com`) → tab **Permissions** (or
   **Principals with access**) → **Grant access** → principal `github-backend-deploy@…` → role **Service Account User** → **Save**.
4. For **each** of the two new accounts: click it → **Keys → Add key → Create new key → JSON**. A file downloads.
   Keep these files private; you paste them into GitHub in A4, then delete them from your computer.

Never give these accounts **Owner** or **Editor**.

### A3. 🧑 Prepare the production project (`yashasvikrishisetu`)

1. **Web app**: Project settings → General → *Your apps* → **Web** `</>` → nickname `website` → **Register app** →
   copy `apiKey` and `appId` (its `appId` contains `223251555742`).
2. Phone sign-in is already used by the Android app; check **Authentication → Sign-in method → Phone** is *Enabled*.
3. **Hosting**: Build → Hosting → Get started (click through) if it is not set up yet.
4. Create the same two service accounts as in A2 (and the Service Account User grant), **in the production project**,
   and download their JSON keys.
5. **Old key clean-up**: the key currently stored in GitHub as `FIREBASE_SERVICE_ACCOUNT` belongs to the
   `firebase-adminsdk-…` account, which was given broad roles earlier. After you have put the new
   `github-backend-deploy` key into GitHub (A4), go to IAM and remove *Editor*/*Owner*/*Secret Manager Admin* from
   `firebase-adminsdk-…`, then delete its old key (Service accounts → that account → Keys).
6. **SMS region policy**: Authentication → Settings → **SMS region policy** → **Allow** → **India**.

### A4. 🧑 Create the GitHub environments, secrets and variables

GitHub → your repository → **Settings → Environments → New environment**.

**Environment `staging`** → *Add environment secret* / *Add environment variable*:

| Type | Name | Value |
|---|---|---|
| Secret | `FIREBASE_HOSTING_SERVICE_ACCOUNT` | full text of the staging **github-hosting-deploy** JSON key |
| Secret | `FIREBASE_SERVICE_ACCOUNT` | full text of the staging **github-backend-deploy** JSON key |
| Variable | `FIREBASE_PROJECT_ID` | the staging project ID (from A1 step 2) |
| Variable | `VITE_APP_ENV` | `staging` |
| Variable | `VITE_FIREBASE_API_KEY` | staging `apiKey` (A1 step 8) |
| Variable | `VITE_FIREBASE_APP_ID` | staging `appId` (A1 step 8) |
| Variable (recommended) | `VITE_SITE_URL` | `https://<staging-project-id>.web.app` |

**Environment `production`** → first tick **Required reviewers**, add yourself, **Save protection rules**. Then:

| Type | Name | Value |
|---|---|---|
| Secret | `FIREBASE_HOSTING_SERVICE_ACCOUNT` | full text of the production **github-hosting-deploy** JSON key |
| Secret | `FIREBASE_SERVICE_ACCOUNT` | full text of the production **github-backend-deploy** JSON key |
| Variable | `FIREBASE_PROJECT_ID` | `yashasvikrishisetu` |
| Variable | `VITE_APP_ENV` | `production` |
| Variable | `VITE_FIREBASE_API_KEY` | production web `apiKey` (A3 step 1) |
| Variable | `VITE_FIREBASE_APP_ID` | production web `appId` (A3 step 1) |
| Variable (recommended) | `VITE_SITE_URL` | `https://yashasvikrishisetu.web.app` (or your own domain later) |

**Optional, either environment:** secret `DATA_GOV_IN_API_KEY` (mandi prices; already exists at repository level, which
both environments can use), secret `GOOGLE_MAPS_API_KEY` (Google Places search), variable `VITE_APPCHECK_SITE_KEY`
(App Check, see Part C), variable `VITE_FIREBASE_MESSAGING_SENDER_ID` (not used by any feature).

Tips:
- Do **not** add `VITE_…` or `FIREBASE_PROJECT_ID` variables at *repository* level; keep them in the environments.
- The existing repository secret `FIREBASE_SERVICE_ACCOUNT` is used only if an environment has none. Once both
  environments have their own, you can delete the repository-level one.

### What protects production from staging mistakes (already in the workflows)

The website workflow stops with an error if, for `staging`:
- `FIREBASE_PROJECT_ID` is `yashasvikrishisetu`, or is missing;
- `VITE_APP_ENV` is not `staging`;
- `VITE_FIREBASE_APP_ID` is the production web app (contains `223251555742`);
- `VITE_FIREBASE_API_KEY` belongs to production (checked online; if the check cannot run it shows a warning);
- the hosting key file belongs to a different project than `FIREBASE_PROJECT_ID`.

For `production` it needs you to type `DEPLOY`, the production project ID and the production `appId`.
The backend workflow stops if staging points at the production project, if the key belongs to another project,
and it never loads sample data into production. Staging websites show a red **STAGING** banner and are hidden from Google.

---

## Part B — Deploy, in this order

> The "Run workflow" button only appears for workflows that are on the `main` branch, so these workflows can be
> run after PR #10 is merged. Do A4 (especially **Required reviewers** on `production`) **before** merging: merging
> automatically starts "Deploy Firebase backend" for production, and the reviewer rule makes it wait for you.

1. 🧑 **Merge PR #10** (your decision). GitHub starts *Deploy Firebase backend* for production and it waits
   ("Waiting for review"). Leave it waiting for now, or click **Reject** — you will run it in step 6.
2. 🧑 **Staging backend**: GitHub → **Actions → Deploy Firebase backend → Run workflow** →
   target **staging**, tick **seed sample places** → **Run workflow**. Wait for the green tick (about 5–10 min).
   - If it fails with `PERMISSION_DENIED`, the log names the missing permission: add that role to
     `github-backend-deploy` and run again. If the first functions deploy fails with a `setIamPolicy` error, run it once
     from your own computer as project owner: `npx firebase-tools deploy --only firestore,functions --project <staging-id>`.
3. 🧑 **Staging website, preview**: Actions → **Deploy website (Firebase Hosting) → Run workflow** →
   target **staging**, channel **preview**, leave *confirm* empty → **Run workflow**. When it finishes, open the run,
   step **Deploy**: it prints a URL like `https://<staging-id>--preview-xxxx.web.app`.
4. 🧑 In the **staging** Firebase project → Authentication → Settings → **Authorized domains** → **Add domain** →
   paste that preview domain (without `https://`). Now open the preview and test with the test numbers from A1:
   farmer 1 signs up and adds produce → farmer 2 does the same → farmer 1 creates a pool with farmer 2 → farmer 2
   agrees → buyer 1 bids → buyer 2 checks they cannot see buyer 1's bid → farmer 1 accepts.
   For admin pages: Actions → Deploy Firebase backend → Run workflow → target **staging**,
   *make_admin_mobile* `9000000009`, then log in as 9000000009 → record payments with a UTR → mark settled.
5. *(Optional)* Staging website on its own permanent URL: run Deploy website again with target **staging**,
   channel **live** → `https://<staging-id>.web.app`.
6. 🧑 **Production backend**: approve the waiting run from step 1 (open it → **Review deployments** → tick
   production → **Approve and deploy**), or run *Deploy Firebase backend* with target **production** and approve it.
   Do **not** tick *seed sample places* (the workflow refuses anyway).
7. 🧑 **Production website, preview**: Deploy website → target **production**, channel **preview**, *confirm*
   `DEPLOY` → approve the run → open the preview URL from the log. Add the preview domain to the **production**
   project's Authorized domains, check the public pages and log in with your own number.
8. 🧑 **Go live**: Deploy website → target **production**, channel **live**, *confirm* `DEPLOY` → approve.
   The site is now at **https://yashasvikrishisetu.web.app** (and `.firebaseapp.com`).
9. 🧑 **First admin in production**: log in on the website with your number, then Deploy Firebase backend →
   target **production**, *make_admin_mobile* = your number → approve.
10. 🧑 *(Later)* Own domain: Firebase Console → Hosting → **Add custom domain** → add the DNS records it shows at your
    domain registrar (HTTPS is automatic, can take up to 24 h). Add the domain to Authorized domains and change
    `VITE_SITE_URL` in the `production` environment, then run step 8 again.

To update the website later, repeat steps 3–4 (staging) and 7–8 (production).

---

## Part C — Reference

### Least-privilege roles (why each is needed)

| Account | Role | Why |
|---|---|---|
| github-hosting-deploy | Firebase Hosting Admin | upload the website |
| github-hosting-deploy | API Keys Viewer | the Firebase CLI reads the project's API keys during deploy |
| github-backend-deploy | Cloud Functions Admin, Cloud Run Admin | create/update 2nd-gen functions and make callable functions reachable |
| github-backend-deploy | Service Account User (on the default compute account only) | functions run as that account |
| github-backend-deploy | Artifact Registry Administrator | function images and their cleanup policy |
| github-backend-deploy | Cloud Scheduler Admin | scheduled mandi import and USD rate refresh |
| github-backend-deploy | Secret Manager Admin | store `DATA_GOV_IN_API_KEY` / `GOOGLE_MAPS_API_KEY` and give functions access |
| github-backend-deploy | Firebase Rules Admin, Cloud Datastore Index Admin | deploy `firestore.rules` and `firestore.indexes.json` |
| github-backend-deploy | Service Usage Consumer, API Keys Viewer | Firebase CLI checks |
| github-backend-deploy | Cloud Datastore User, Firebase Authentication Viewer | only for *seed sample places* and *make_admin_mobile* |

This list follows Google's documentation but could not be tested from the build sandbox (no access to your
projects). Staging step B2 is where it gets verified; add only the role a `PERMISSION_DENIED` error names.

### App Check (later, before opening widely)
The website has App Check built in but **off** until `VITE_APPCHECK_SITE_KEY` is set; the Android app does not have it
yet; nothing is enforced. Order, staging first: (1) App Check → register the web app with reCAPTCHA Enterprise and put
the site key in `VITE_APPCHECK_SITE_KEY`; register the Android app with Play Integrity and add the `firebase_app_check`
package to the app; (2) use debug tokens for testing (`VITE_APPCHECK_DEBUG_TOKEN`, ignored in production);
(3) watch verified vs unverified requests for at least a week; (4) enforce Firestore in the console;
(5) add `enforceAppCheck: true` to the callable functions and deploy. Undo by un-enforcing / redeploying.

### Before real users (security checklist)
- Backups: `gcloud firestore databases update --database='(default)' --enable-pitr --project yashasvikrishisetu`
  and `gcloud firestore backups schedules create --database='(default)' --recurrence=daily --retention=7d --project yashasvikrishisetu`.
- SMS region policy = India (A3 step 6). Budget alerts on both projects (alerts are not spending caps).
- Admin roles change only through Admin → Users or *make_admin_mobile*; role changes, lot status changes, produce
  verification and payment records are written to `audit_logs` (admins can read, nobody can edit).
- Restrict the production browser API key: Google Cloud → APIs & Services → Credentials → the browser key →
  *Website restrictions* = your domains.
- Not built yet: payment gateway (settlements are statements; payments happen outside the platform and an admin records
  the UTR), produce photo / lab-report uploads, legal review of Privacy Policy and Terms, App Check in the Android app.

---

## Part D — Quick manual Hosting preview from your own computer (no service accounts)

Use this when you only want the website pages online quickly. It uses the Firebase CLI with **your own Google login**,
needs no GitHub secrets, does not need PR #10 to be merged, and deploys **only Hosting** (no rules, no functions).

What works with Hosting only: Home, How it works, About, Privacy, Terms, the Mandi Bhav page (shows "no data" until
prices are imported). Login, onboarding, produce, pools, bids, the contact form and admin pages need the backend
(Firestore rules + Cloud Functions) deployed, which is a separate step that needs your approval.

1. 🧑 Install Node.js 20 or newer (LTS) from https://nodejs.org and Git from https://git-scm.com.
2. 🧑 Firebase Console → project `yashasvikrishisetu` → **Build → Hosting → Get started** (click through).
3. 🧑 Project settings → General → Your apps → **Web** `</>` → nickname `website` → Register → copy `apiKey` and `appId`.
4. 🧑 In a terminal:
   ```
   git clone https://github.com/Yashkumar-Shukla/YashasviKrishiSetu.git
   cd YashasviKrishiSetu
   git checkout claude/project-thread-lsib94
   cd website
   npm ci
   ```
5. 🧑 Create `website/.env.production.local` (this file is ignored by git) with:
   ```
   VITE_FIREBASE_API_KEY=<apiKey from step 3>
   VITE_FIREBASE_APP_ID=<appId from step 3>
   VITE_FIREBASE_AUTH_DOMAIN=yashasvikrishisetu.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=yashasvikrishisetu
   VITE_FIREBASE_STORAGE_BUCKET=yashasvikrishisetu.firebasestorage.app
   VITE_FIREBASE_MESSAGING_SENDER_ID=223251555742
   VITE_FUNCTIONS_REGION=asia-south1
   VITE_SITE_URL=https://yashasvikrishisetu.web.app
   VITE_APP_ENV=production
   ```
6. 🧑 `npm run build`
7. 🧑 `cd ..` then `npx firebase-tools@14 login` (a browser opens; sign in with the Google account that owns the project).
8. 🧑 Preview only (the live site is not touched):
   `npx firebase-tools@14 hosting:channel:deploy preview --project yashasvikrishisetu --expires 7d`
   It prints a URL like `https://yashasvikrishisetu--preview-xxxx.web.app`. It also adds that domain to Authentication → Authorized domains so phone login can be tried there.
9. 🧑 Later, to publish to https://yashasvikrishisetu.web.app: `npx firebase-tools@14 deploy --only hosting --project yashasvikrishisetu`.
   Always keep `--only hosting`; a plain `firebase deploy` would also deploy rules and functions.
