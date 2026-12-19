// Firebase initialisation. Uses the same project as the Android app (see /firebase.env.json).
// With `VITE_USE_EMULATORS=true` (npm run dev:emu / e2e) everything talks to the local emulators.
import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, type Auth } from 'firebase/auth';
import { initializeFirestore, connectFirestoreEmulator, persistentLocalCache, persistentMultipleTabManager, memoryLocalCache, type Firestore } from 'firebase/firestore';
import { getFunctions, connectFunctionsEmulator, type Functions } from 'firebase/functions';

const env = import.meta.env;

export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined,
  appId: (env.VITE_FIREBASE_APP_ID as string | undefined) || undefined,
};

export const useEmulators = env.VITE_USE_EMULATORS === 'true';
/** 'production' | 'staging' | 'development'. Staging builds show a banner and are never indexed. */
export const appEnv = (env.VITE_APP_ENV as string | undefined) || (env.PROD ? 'production' : 'development');
export const isConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);
export const functionsRegion = (env.VITE_FUNCTIONS_REGION as string | undefined) || 'asia-south1';

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
let fns: Functions | null = null;

function init() {
  if (app || !isConfigured) return;
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  auth.useDeviceLanguage();
  const canPersist = typeof indexedDB !== 'undefined' && !useEmulators;
  db = initializeFirestore(app, {
    localCache: canPersist ? persistentLocalCache({ tabManager: persistentMultipleTabManager() }) : memoryLocalCache(),
    ignoreUndefinedProperties: true,
  });
  fns = getFunctions(app, functionsRegion);
  // Optional App Check (reCAPTCHA Enterprise): blocks scripted abuse of Firestore/Functions from outside the site.
  // Set VITE_APPCHECK_SITE_KEY, register the key in Firebase console → App Check, then turn on enforcement there.
  const appCheckKey = env.VITE_APPCHECK_SITE_KEY as string | undefined;
  if (appCheckKey && !useEmulators && typeof window !== 'undefined') {
    const a = app;
    // Testing only (never production): lets automated tests and developers pass App Check with a debug
    // token registered in Firebase console → App Check → Apps → Manage debug tokens.
    const debug = env.VITE_APPCHECK_DEBUG_TOKEN as string | undefined;
    if (debug && appEnv !== 'production') (self as unknown as { FIREBASE_APPCHECK_DEBUG_TOKEN?: string | boolean }).FIREBASE_APPCHECK_DEBUG_TOKEN = debug === 'true' ? true : debug;
    import('firebase/app-check').then(({ initializeAppCheck, ReCaptchaEnterpriseProvider }) => {
      initializeAppCheck(a, { provider: new ReCaptchaEnterpriseProvider(appCheckKey), isTokenAutoRefreshEnabled: true });
    }).catch(() => { /* site keeps working without App Check */ });
  }
  if (useEmulators) {
    const host = env.VITE_EMULATOR_HOST || '127.0.0.1';
    connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
    connectFirestoreEmulator(db, host, 8080);
    connectFunctionsEmulator(fns, host, 5001);
  }
}

export function firebaseAuth(): Auth { init(); if (!auth) throw new Error('Firebase is not configured'); return auth; }
export function firestore(): Firestore { init(); if (!db) throw new Error('Firebase is not configured'); return db; }
export function functions(): Functions { init(); if (!fns) throw new Error('Firebase is not configured'); return fns; }
