# YashasviKrishiSetu — Backend setup aur access guide (Hinglish)

App do mode mein chalta hai:

| Mode | Kab | Data |
|---|---|---|
| **Demo** | Firebase settings nahi di | Sample data, OTP `123456`, phone mein hi rehta hai |
| **Live (Firebase)** | `firebase.env.json` ya `flutterfire configure` ke saath | Asli SMS OTP, cloud database, sab users ka data ek jagah |

Backend = **Firebase** (Google): Login (Phone OTP) + Firestore database + Cloud Functions (server pe bidding / pooling ke rules) + mandi bhav din me 5 baar apne aap update (neeche "Live mandi bhav" dekho).

---

## Sabse aasaan tareeka: GitHub se (kuch install nahi karna)

Repo mein 2 automatic workflows hain (GitHub → **Actions** tab):

| Workflow | Kya karta hai |
|---|---|
| **Build Android APK** | Har update pe APK banata hai. Run kholo → neeche **Artifacts → YashasviKrishiSetu-apk** download karo → phone pe install karo |
| **Deploy Firebase backend** | Database rules + Cloud Functions Firebase pe daal deta hai. *Run workflow* se sample centres load karna aur kisi number ko Admin banana bhi ho jata hai |

Iske liye ek baar ye karna hai:
1. Neeche Step 1–2 (Firebase project + Android app) aur `firebase.env.json` repo mein (main ye kar deta hoon, bas `google-services.json` bhejo).
2. **Deploy key banao (kam se kam permission ke saath, Owner/Editor kabhi nahi):**
   https://console.cloud.google.com/iam-admin/serviceaccounts?project=yashasvikrishisetu →
   **Create service account** → naam `github-backend-deploy` → sirf wo roles do jo
   [docs/DEPLOYMENT.md → "A2" aur "Least-privilege roles"](docs/DEPLOYMENT.md) (step 2) mein likhe hain → Done →
   us account pe click → **Keys → Add key → Create new key → JSON** → file download hogi.
   Website ke liye alag account `github-hosting-deploy` banta hai (sirf Firebase Hosting Admin + API Keys Viewer).
   Testing ke liye alag **staging** Firebase project rakho — wahi doc, section 1.
3. GitHub repo → **Settings → Secrets and variables → Actions → New repository secret**:
   - Name `FIREBASE_SERVICE_ACCOUNT`, value = us JSON file ka poora text.
   - (Optional) Name `DATA_GOV_IN_API_KEY`, value = data.gov.in ki key (mandi bhav ke liye).
4. GitHub → Actions → **Deploy Firebase backend → Run workflow** (pehli baar *seed sample places* tick karo).
5. App install karke apne number se register karo, phir dobara **Run workflow** mein
   *make_admin_mobile* mein apna number daalo → aap Admin.

Deploy key ko sirf GitHub secret mein rakho, kisi ko mat bhejo. Purani key (jisko pehle Owner/Editor diya tha) ko delete kar do.
APK ke SHA-1 / SHA-256 "Build Android APK" run ke log mein dikhte hain; unhe Firebase → Project settings →
Android app → *Add fingerprint* mein daal do (OTP smoothly chalega).

---

## Manual tareeka (apne computer se)

## Step 1 — Firebase project banao (10 min)

1. https://console.firebase.google.com → **Add project** → naam `yashasvi-krishisetu`.
2. Left menu **Build → Authentication → Get started → Sign-in method → Phone → Enable**.
   - Testing ke liye: *Phone numbers for testing* mein apna number + code (jaise `123456`) daal sakte ho, SMS nahi jayega.
3. **Build → Firestore Database → Create database** → location **asia-south1 (Mumbai)** → *production mode*.
4. **Upgrade to Blaze plan** (Settings → Usage and billing). Cloud Functions aur SMS ke liye zaroori hai.
   Chhote level pe free quota mein hi chalta hai; ek **budget alert** (jaise ₹500) zaroor laga do.

## Step 2 — Android app jodo

1. Project overview → **Add app → Android**.
   - Package name: `com.YashasviKrishiSetu`
   - **SHA-1 aur SHA-256** daalna zaroori hai (Phone OTP ke liye). Windows pe:
     ```
     cd android
     gradlew signingReport
     ```
     `debug` variant ke SHA1 / SHA-256 copy karke Firebase mein daalo. Play Store release ke baad
     Play Console → App integrity se wale SHA bhi daalna.
2. `firebase.env.example.json` ko copy karke `firebase.env.json` banao, aur values bharo.
   Firebase console → Project settings → Your apps → Android app → **google-services.json** download karo, usme se:
   `api_key.current_key` → FIREBASE_API_KEY, `mobilesdk_app_id` → FIREBASE_APP_ID,
   `project_number` → FIREBASE_MESSAGING_SENDER_ID, `project_id` → FIREBASE_PROJECT_ID,
   `storage_bucket` → FIREBASE_STORAGE_BUCKET.
   Ye file GitHub pe **mat daalna** (.gitignore mein already hai). (`flutterfire configure` use mat karna —
   wo `lib/firebase_options.dart` ko overwrite kar dega.)

## Step 3 — Database rules + Cloud Functions deploy

Node.js 22 install karo (https://nodejs.org), phir project folder mein:

```
npm install -g firebase-tools
firebase login
firebase use --add            (apna project chuno)
cd functions && npm install && cd ..
firebase deploy --only firestore:rules,firestore:indexes
firebase functions:secrets:set DATA_GOV_IN_API_KEY     (data.gov.in ki API key paste karo)
firebase deploy --only functions
```

data.gov.in key: https://data.gov.in → Sign up → My Account → **Generate API key** (free).

## Live mandi bhav — apne aap update (cron)

Mandi bhav **Agmarknet (data.gov.in)** se aate hain aur Firestore me save hote hain. App wahi se padhta hai, isliye API key app me nahi jaati.

**Kab update hota hai:** roz 10 AM, 1 PM, 4 PM, 7 PM aur 10 PM (IST). Mandiyan din bhar data daalti hain, isliye 5 baar.

**Kaun chalata hai:** Cloud Function `fetchMandiPrices` (Mumbai region). Iske liye Firebase **Blaze plan** chahiye — itne kaam ka bill free limit ke andar rehta hai (≈ ₹0), bas card jodna padta hai.

> GitHub Actions wala workflow "Update mandi prices" sirf haath se chalane ke liye hai: data.gov.in GitHub ke (videshi) servers ka connection rok deta hai, isliye wahan se cron kaam nahi karta.

**Ek baar ka setup:**
1. Firebase console → **Build → Firestore Database → Create database** (location `asia-south1 (Mumbai)`, production mode). Bina database ke kuch save nahi hoga.
2. Firebase console → ⚙️ → Usage and billing → **Blaze plan** chuno (budget alert ₹100 laga do).
3. https://data.gov.in → Login → My Account → **Generate API key** → GitHub repo → Settings → Secrets → Actions → `DATA_GOV_IN_API_KEY`.
4. Deploy service account ko [docs/DEPLOYMENT.md → "A2" aur "Least-privilege roles"](docs/DEPLOYMENT.md) wale least-privilege roles do (Secret Manager Admin usme shamil hai). **Editor / Owner mat do.**
5. GitHub → Actions → **Deploy Firebase backend** → Run workflow. Isse key Secret Manager me jaati hai aur function deploy hota hai.
6. Uske baad kuch nahi karna — function roz 10 AM, 1, 4, 7, 10 PM apne aap chalega. Admin app se turant chalane ke liye `fetchMandiPricesNow` bhi hai.

**Check kaise karein:** Firestore → `config/mandi_sync` me `lastRunAt` aur `ok` dikhega; `mandi_prices/Wheat` me `lastDate`. App me Mandi Bhav screen par "Live Agmarknet data · <date>" dikhega.

Fasal: Wheat, Paddy (Basmati / Non-Basmati), Mustard, Bengal Gram, Maize, Soybean, Bajra, Arhar (Tur), Cotton, Onion, Potato. Nayi fasal jodni ho to `functions/logic.js` (COMMODITIES) aur `lib/services/mandi_service.dart` (agmarkName) dono me naam daalo. Mandi ki location (distance ke liye) `functions/mandis.js` me jodo.

Note: GitHub 60 din tak repo me koi activity na ho to scheduled workflows band kar deta hai — Actions tab me "Enable workflow" dabana padega.

## Step 4 — Sample centres load karo + apne aap ko Admin banao

1. Firebase console → Project settings → **Service accounts → Generate new private key** →
   file ko `functions/scripts/service-account.json` naam se save karo (GitHub pe mat daalna).
2. ```
   cd functions
   npm run seed
   ```
   Isse sample testing centres, collection centres, logistics aur sample farmers `places` mein aa jayenge.
   Baad mein asli partners Firebase console → Firestore → `places` mein add/edit kar sakte ho
   (fields: `type` = testingCenter / collectionCenter / logistics / farmer, `name`, `lat`, `lng`, `address`, `phone`, `services`, `capacity`, `ratePerKm`).
3. App mein apne number se ek baar login + registration karo (farmer ya buyer chuno), phir:
   ```
   node scripts/make-admin.js 98XXXXXXXX
   ```
   App se logout/login karo → ab Home pe **Admin panel** dikhega. Quality agent banane ke liye:
   `node scripts/make-admin.js 98XXXXXXXX agent`

## Step 5 — App chalao

```
flutter pub get
flutter run --dart-define-from-file=firebase.env.json
```
Play Store ke liye:
```
flutter build appbundle --release --dart-define-from-file=firebase.env.json
```

---

## Charges (transport, platform fee, logistics) kaise badlein

Default values (andaaze, Indian agri market ke hisaab se):

| Charge | Default | Kis basis pe |
|---|---|---|
| Transport rate | ₹0.35 / quintal / km | truck bhaada lagbhag ₹2.5–5 per tonne-km |
| Platform fee | 1.5% | mandi arhtiya ~2.5% leta hai; agri B2B platforms 1–2% |
| Handling + local logistics | ₹20 / quintal | palledari (load/unload), safai, tolai, gaon se collection point |

Badalne ke 2 tareeke:
1. **App se:** Admin login → Home (Admin panel) → **Charges → Badlein** → Save. Turant sab users ke liye lagu.
2. **Firebase console se:** Firestore → `config` → `fees` document → `transportRsPerQtlPerKm`, `platformFeePercent`, `logisticsRsPerQtl` edit karo.

Naye deal ka settlement naye charges se banega; purane settlements nahi badlte.

## Access — kaun kya dekh sakta hai

| Kaun | Kahan se | Kya kar sakta hai |
|---|---|---|
| **Aap (owner)** | https://console.firebase.google.com | Saara data dekhna/edit karna (Firestore), users (Authentication), logs (Functions), billing |
| **Admin** (app mein) | App → login | Saare lots, bids, requirements; deal accept kar sakta hai; farmer names dekh sakta hai |
| **Farmer** | App | Apni produce, aas-paas ke farmers/centres, pool banana, apne lot pe bid accept karna |
| **Buyer / Exporter** | App | Lots dekhna (farmer ka naam/phone **chhupa** rehta hai), bid lagana, requirement post karna |
| **Team member ko console access** | Firebase console → Project settings → **Users and permissions → Add member** | Role "Viewer" (sirf dekhna); kaam ke hisaab se sirf us product ka role (jaise Firebase Authentication Admin). Editor/Owner sirf aap. |

Security rules (`firestore.rules`) ye sab server pe enforce karte hain — app ko tod ke bhi koi buyer farmer ka data nahi padh sakta, aur bids/deals sirf Cloud Functions likhte hain.

## Database structure (Firestore)

| Collection | Kya hai |
|---|---|
| `users/{uid}` | profile, role, location |
| `produce/{id}` | farmer ki fasal listing |
| `places/{id}` | farmers (pooling ke liye), testing / collection centres, logistics |
| `lots/{lotId}` | pooled lot, sirf best price + bid count (sirf server likhta hai) |
| `lots/{lotId}/bids` | bids: sirf bid lagane wala buyer, pool ke kisan aur admin padh sakte hain |
| `lots/{lotId}/private/names` | farmer names — sirf members, admin, jeeta hua buyer |
| `requirements/{id}` | buyer ki requirements |
| `settlements/{lotId}` | deal ke baad hisaab (fee, logistics, farmer-wise share) |
| `mandi_prices/{fasal}` | latest date (`lastDate`) |
| `mandi_prices/{fasal}/days/{date}` | us din ke mandi bhav (Agmarknet) |
| `config/mandi_sync` | aakhri update kab hua, kamyaab raha ya nahi |

## Test kaise karein

* App: `flutter test`
* Functions logic: `cd functions && npm test`
* Rules + functions end-to-end (emulator, Java chahiye): `cd functions && npm run test:e2e`

## Kharcha (andaaza)

Shuru mein (kuch sau users) Firebase ka free quota kaafi hai. Phone OTP SMS ka charge India mein lagta hai
(Firebase pricing page dekho). Isliye budget alert zaroor lagao.
