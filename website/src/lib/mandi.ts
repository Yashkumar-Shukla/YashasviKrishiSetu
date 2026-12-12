// Pure mandi-price analytics (unit tested in mandi.test.ts).
import type { MandiDay } from '../data/types';
import { distanceKm, type LatLng } from './geo';
import { netMandiPrice, transportPerQtl } from './pricing';
import { seriesCorrelation, type Series } from './stats';
import type { Fees } from './constants';

export interface MarketRow {
  market: string;
  state: string;
  district: string;
  modal: number;
  min: number;
  max: number;
  date: string;
  distanceKm: number | null;
  transport: number | null;
  net: number | null;
  change: number | null; // % vs previous report of the same market
}

/** Latest report of each market across the window, with distance and net price from `from`. */
export function latestByMarket(days: MandiDay[], from: LatLng | null, fees: Fees): MarketRow[] {
  const latest = new Map<string, MarketRow>();
  const prev = new Map<string, number>();
  for (const day of days) {
    for (const [market, p] of Object.entries(day.markets)) {
      const old = latest.get(market);
      if (old) prev.set(market, old.modal);
      const d = from && typeof p.lat === 'number' && typeof p.lng === 'number' ? distanceKm(from, { lat: p.lat, lng: p.lng }) : null;
      latest.set(market, {
        market, state: p.state, district: p.district, modal: p.modal, min: p.min, max: p.max, date: day.date,
        distanceKm: d, transport: d == null ? null : transportPerQtl(d, fees), net: d == null ? null : netMandiPrice(p.modal, d, fees), change: null,
      });
    }
  }
  return [...latest.values()].map((r) => {
    const p = prev.get(r.market);
    return { ...r, change: p ? ((r.modal - p) / p) * 100 : null };
  });
}

export function sortRows(rows: MarketRow[], by: 'net' | 'modal' | 'distance' | 'name'): MarketRow[] {
  const s = [...rows];
  if (by === 'net') s.sort((a, b) => (b.net ?? -Infinity) - (a.net ?? -Infinity) || b.modal - a.modal);
  if (by === 'modal') s.sort((a, b) => b.modal - a.modal);
  if (by === 'distance') s.sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity));
  if (by === 'name') s.sort((a, b) => a.market.localeCompare(b.market));
  return s;
}

export function seriesByMarket(days: MandiDay[]): Record<string, Series> {
  const out: Record<string, Series> = {};
  for (const day of days) for (const [m, p] of Object.entries(day.markets)) (out[m] ??= {})[day.date] = p.modal;
  return out;
}

/** National average modal price per day (for the trend line). */
export function dailyAverage(days: MandiDay[]): { date: string; value: number }[] {
  return days.map((d) => {
    const v = Object.values(d.markets).map((p) => p.modal).filter((x) => x > 0);
    return { date: d.date, value: v.length ? v.reduce((a, b) => a + b, 0) / v.length : NaN };
  }).filter((x) => !Number.isNaN(x.value));
}

/** Markets with the most reporting days (correlation needs history). */
export function mostReported(days: MandiDay[], n: number): string[] {
  const s = seriesByMarket(days);
  return Object.entries(s).sort((a, b) => Object.keys(b[1]).length - Object.keys(a[1]).length).slice(0, n).map(([m]) => m);
}

export function correlationVsBase(days: MandiDay[], base: string) {
  const s = seriesByMarket(days);
  const b = s[base];
  if (!b) return [];
  return Object.entries(s).filter(([m]) => m !== base).map(([market, ser]) => {
    const { r, days: common } = seriesCorrelation(b, ser);
    const dates = Object.keys(b).filter((d) => d in ser);
    const spread = dates.length ? dates.reduce((t, d) => t + (ser[d] - b[d]), 0) / dates.length : null;
    return { market, r, common, spread };
  }).sort((x, y) => (y.r ?? -2) - (x.r ?? -2));
}

export function correlationMatrix(days: MandiDay[], markets: string[]): (number | null)[][] {
  const s = seriesByMarket(days);
  return markets.map((a) => markets.map((b) => (a === b ? 1 : seriesCorrelation(s[a] ?? {}, s[b] ?? {}).r)));
}
