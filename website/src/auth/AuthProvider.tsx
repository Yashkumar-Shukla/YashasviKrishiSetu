import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { onAuthStateChanged, signOut as fbSignOut, RecaptchaVerifier, signInWithPhoneNumber, type ConfirmationResult, type User } from 'firebase/auth';
import { onSnapshot } from 'firebase/firestore';
import { firebaseAuth, isConfigured } from '../lib/firebase';
import { refs } from '../data/api';
import type { UserProfile } from '../data/types';

interface AuthState {
  configured: boolean;
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;          // auth or profile still resolving
  profileError: unknown;
  signOut: () => Promise<void>;
}

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(!isConfigured);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  // uid whose profile snapshot has arrived. Comparing with user.uid (instead of a boolean set in an
  // effect) avoids one render where the user is known but the profile looks "missing", which would
  // wrongly bounce a registered user to onboarding on page reload.
  const [profileFor, setProfileFor] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<unknown>(null);

  useEffect(() => {
    if (!isConfigured) return;
    return onAuthStateChanged(firebaseAuth(), (u) => { setUser(u); setAuthReady(true); });
  }, []);

  useEffect(() => {
    if (!user) { setProfile(null); setProfileFor(null); return; }
    return onSnapshot(refs.user(user.uid),
      (s) => { setProfile(s.exists() ? ({ uid: user.uid, ...s.data() } as UserProfile) : null); setProfileFor(user.uid); setProfileError(null); },
      (e) => { setProfileError(e); setProfileFor(user.uid); });
  }, [user]);

  const value = useMemo<AuthState>(() => ({
    configured: isConfigured,
    user, profile: user && profileFor === user.uid ? profile : null, profileError,
    loading: !authReady || (!!user && profileFor !== user.uid),
    signOut: async () => { await fbSignOut(firebaseAuth()); },
  }), [user, profile, authReady, profileFor, profileError]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth outside AuthProvider');
  return v;
}

// ------------------------------------------------------------------ phone OTP
let verifier: RecaptchaVerifier | null = null;

/** Sends an SMS OTP to +91 number. `containerId` must be an element on the page (invisible reCAPTCHA). */
export async function sendOtp(mobile10: string, containerId: string): Promise<ConfirmationResult> {
  const auth = firebaseAuth();
  if (!verifier) verifier = new RecaptchaVerifier(auth, containerId, { size: 'invisible' });
  try {
    return await signInWithPhoneNumber(auth, `+91${mobile10}`, verifier);
  } catch (e) {
    verifier.clear();
    verifier = null;
    throw e;
  }
}

export function resetRecaptcha() { verifier?.clear(); verifier = null; }
