import { useEffect, useState } from 'react';
import { onSnapshot } from 'firebase/firestore';
import { refs } from './api';
import { normaliseFees } from '../lib/pricing';
import { DEFAULT_FEES, type Fees } from '../lib/constants';
import { isConfigured } from '../lib/firebase';

/** Live charges from Firestore config/fees (public read), falling back to the agreed defaults. */
export function useFees(): { fees: Fees; live: boolean } {
  const [state, set] = useState<{ fees: Fees; live: boolean }>({ fees: DEFAULT_FEES, live: false });
  useEffect(() => {
    if (!isConfigured) return;
    return onSnapshot(refs.fees(), (s) => set({ fees: normaliseFees(s.data() as Partial<Fees>), live: s.exists() }), () => {});
  }, []);
  return state;
}
