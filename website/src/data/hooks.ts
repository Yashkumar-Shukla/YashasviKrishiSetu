import { useEffect, useState } from 'react';
import { onSnapshot, type DocumentReference, type Query } from 'firebase/firestore';

export interface Live<T> { data: T; loading: boolean; error: unknown }

/** Realtime document. Pass null to skip (e.g. until signed in). */
export function useDoc<T>(ref: DocumentReference | null, map: (id: string, d: Record<string, unknown>) => T, deps: unknown[] = []): Live<T | null> {
  const [state, set] = useState<Live<T | null>>({ data: null, loading: !!ref, error: null });
  useEffect(() => {
    if (!ref) { set({ data: null, loading: false, error: null }); return; }
    set((s) => ({ ...s, loading: true }));
    return onSnapshot(ref,
      (snap) => set({ data: snap.exists() ? map(snap.id, snap.data()) : null, loading: false, error: null }),
      (error) => set({ data: null, loading: false, error }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref?.path, ...deps]);
  return state;
}

/** Realtime query. Pass null to skip. */
export function useQuery<T>(q: Query | null, map: (id: string, d: Record<string, unknown>) => T, deps: unknown[]): Live<T[]> {
  const [state, set] = useState<Live<T[]>>({ data: [], loading: !!q, error: null });
  useEffect(() => {
    if (!q) { set({ data: [], loading: false, error: null }); return; }
    set((s) => ({ ...s, loading: true }));
    return onSnapshot(q,
      (snap) => set({ data: snap.docs.map((d) => map(d.id, d.data())), loading: false, error: null }),
      (error) => set({ data: [], loading: false, error }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return state;
}

/** One-shot async loader with loading/error state and a reload function. */
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[]): Live<T | null> & { reload: () => void } {
  const [tick, setTick] = useState(0);
  const [state, set] = useState<Live<T | null>>({ data: null, loading: true, error: null });
  useEffect(() => {
    let alive = true;
    set((s) => ({ ...s, loading: true, error: null }));
    fn().then((data) => alive && set({ data, loading: false, error: null }), (error) => alive && set({ data: null, loading: false, error }));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  return { ...state, reload: () => setTick((x) => x + 1) };
}

export const as = <T,>(id: string, d: Record<string, unknown>) => ({ id, ...d }) as unknown as T;
