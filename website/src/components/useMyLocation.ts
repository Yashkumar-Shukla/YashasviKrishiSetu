import { useCallback, useState } from 'react';
import { DEFAULT_LOCATION } from '../lib/constants';
import { inIndia, type LatLng } from '../lib/geo';
import { useAuth } from '../auth/AuthProvider';
import { saveLocation } from '../data/api';

export type LocSource = 'profile' | 'gps' | 'default' | 'manual';

/**
 * The user's location: saved profile location → browser GPS (on request) → default (Karnal).
 * GPS fixes are saved on the profile so nearby search and net mandi prices work on the next visit.
 */
export function useMyLocation() {
  const { profile, user } = useAuth();
  const fromProfile = profile && inIndia({ lat: profile.lat, lng: profile.lng }) ? { lat: profile.lat!, lng: profile.lng! } : null;
  const [override, setOverride] = useState<{ p: LatLng; source: LocSource } | null>(null);
  const [status, setStatus] = useState<'idle' | 'locating' | 'denied' | 'unavailable' | 'outside'>('idle');

  const locate = useCallback(() => {
    if (!('geolocation' in navigator)) { setStatus('unavailable'); return; }
    setStatus('locating');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        if (!inIndia(p)) { setStatus('outside'); return; }
        setOverride({ p, source: 'gps' });
        setStatus('idle');
        if (user && profile) saveLocation(user.uid, p).catch(() => {});
      },
      (err) => setStatus(err.code === err.PERMISSION_DENIED ? 'denied' : 'unavailable'),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 5 * 60 * 1000 },
    );
  }, [user, profile]);

  const setManual = useCallback((p: LatLng) => setOverride({ p, source: 'manual' }), []);

  const point = override?.p ?? fromProfile ?? { lat: DEFAULT_LOCATION.lat, lng: DEFAULT_LOCATION.lng };
  const source: LocSource = override?.source ?? (fromProfile ? 'profile' : 'default');
  return { point, source, status, locate, setManual };
}
