export interface LatLng { lat: number; lng: number }

const R = 6371;
const rad = (d: number) => (d * Math.PI) / 180;

/** Great-circle distance in km (same formula as functions/logic.js distanceKm). */
export function distanceKm(a: LatLng, b: LatLng): number {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

/** Rural road distance is typically ~1.3× the straight-line distance. */
export const ROAD_FACTOR = 1.3;
export const roadKm = (km: number) => km * ROAD_FACTOR;

/** Latitude band for a Firestore range query (longitude is filtered on the client). */
export function latBand(lat: number, radiusKm: number) {
  const d = radiusKm / 111.0;
  return { min: lat - d, max: lat + d };
}

export function inIndia(p: Partial<LatLng> | null | undefined): p is LatLng {
  return !!p && typeof p.lat === 'number' && typeof p.lng === 'number' && p.lat >= 6 && p.lat <= 38 && p.lng >= 68 && p.lng <= 98;
}

export function directionsUrl(p: LatLng): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${p.lat.toFixed(6)},${p.lng.toFixed(6)}`;
}

/** Rounds to ~1 km so a farmer's exact home is never shown to others. */
export function approximate(p: LatLng): LatLng {
  return { lat: Math.round(p.lat * 100) / 100, lng: Math.round(p.lng * 100) / 100 };
}

export function withDistance<T extends LatLng>(items: T[], from: LatLng, radiusKm = Infinity): (T & { distanceKm: number })[] {
  return items
    .map((it) => ({ ...it, distanceKm: distanceKm(from, it) }))
    .filter((it) => it.distanceKm <= radiusKm)
    .sort((a, b) => a.distanceKm - b.distanceKm);
}
