import { latestByMarket, sortRows, correlationVsBase, dailyAverage, mostReported, correlationMatrix } from './mandi';
import { DEFAULT_FEES } from './constants';
import type { MandiDay } from '../data/types';

const mk = (modal: number, lat?: number, lng?: number) => ({ modal, min: modal - 50, max: modal + 50, state: 'Haryana', district: 'X', lat, lng });
const days: MandiDay[] = [
  { date: '2026-12-01', markets: { Karnal: mk(2400, 29.6857, 76.9905), Hisar: mk(2350, 29.1492, 75.7217), Remote: mk(2600) } },
  { date: '2026-12-02', markets: { Karnal: mk(2420, 29.6857, 76.9905), Hisar: mk(2370, 29.1492, 75.7217) } },
  { date: '2026-12-03', markets: { Karnal: mk(2410, 29.6857, 76.9905), Hisar: mk(2360, 29.1492, 75.7217) } },
  { date: '2026-12-04', markets: { Karnal: mk(2450, 29.6857, 76.9905), Hisar: mk(2400, 29.1492, 75.7217) } },
  { date: '2026-12-05', markets: { Karnal: mk(2440, 29.6857, 76.9905), Hisar: mk(2390, 29.1492, 75.7217) } },
];
const me = { lat: 29.69, lng: 76.99 };

describe('mandi analytics', () => {
  it('takes the latest report per market with change, distance and net price', () => {
    const rows = latestByMarket(days, me, DEFAULT_FEES);
    const karnal = rows.find((r) => r.market === 'Karnal')!;
    expect(karnal.modal).toBe(2440);
    expect(karnal.date).toBe('2026-12-05');
    expect(karnal.change).toBeCloseTo(((2440 - 2450) / 2450) * 100);
    expect(karnal.distanceKm!).toBeLessThan(1);
    const remote = rows.find((r) => r.market === 'Remote')!;
    expect(remote.distanceKm).toBeNull();
    expect(remote.net).toBeNull();
  });
  it('sorts by net price, putting unknown distances last', () => {
    const rows = sortRows(latestByMarket(days, me, DEFAULT_FEES), 'net');
    expect(rows[0].market).toBe('Karnal');
    expect(rows[rows.length - 1].market).toBe('Remote');
  });
  it('correlates markets that move together', () => {
    const c = correlationVsBase(days, 'Karnal');
    const hisar = c.find((x) => x.market === 'Hisar')!;
    expect(hisar.r!).toBeGreaterThan(0.9);
    expect(hisar.spread).toBeCloseTo(-50);
  });
  it('daily average, most reported and matrix', () => {
    expect(dailyAverage(days)[0].value).toBeCloseTo((2400 + 2350 + 2600) / 3);
    expect(mostReported(days, 2).sort()).toEqual(['Hisar', 'Karnal']);
    const m = correlationMatrix(days, ['Karnal', 'Hisar']);
    expect(m[0][0]).toBe(1);
    expect(m[0][1]!).toBeGreaterThan(0.9);
  });
});
