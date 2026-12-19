import { distanceKm, latBand, inIndia, approximate, withDistance, directionsUrl } from './geo';
import { pearson, pctChanges, seriesCorrelation, correlationLabel } from './stats';
import { normaliseFees, netMandiPrice, settlementPreview, shares, exportFarmGate, transportPerQtl } from './pricing';
import { mobile10, otp6, name, email, numberRange, validate, clean } from './validation';
import { publicId } from './ids';
import { DEFAULT_FEES } from './constants';

describe('geo', () => {
  it('computes Karnal → Panipat distance (~33 km)', () => {
    const d = distanceKm({ lat: 29.6857, lng: 76.9905 }, { lat: 29.3909, lng: 76.9635 });
    expect(d).toBeGreaterThan(31); expect(d).toBeLessThan(35);
  });
  it('builds a latitude band', () => {
    const b = latBand(29, 111);
    expect(b.min).toBeCloseTo(28); expect(b.max).toBeCloseTo(30);
  });
  it('checks India bounds', () => {
    expect(inIndia({ lat: 29, lng: 77 })).toBe(true);
    expect(inIndia({ lat: 51.5, lng: -0.1 })).toBe(false);
    expect(inIndia(null)).toBe(false);
  });
  it('approximates to ~1 km and sorts by distance with radius', () => {
    expect(approximate({ lat: 29.68571, lng: 76.99049 })).toEqual({ lat: 29.69, lng: 76.99 });
    const items = [{ id: 'far', lat: 31, lng: 77 }, { id: 'near', lat: 29.7, lng: 77 }];
    const r = withDistance(items, { lat: 29.68, lng: 76.99 }, 50);
    expect(r.map((x) => x.id)).toEqual(['near']);
  });
  it('makes a Google Maps directions link', () => {
    expect(directionsUrl({ lat: 29.1, lng: 76.2 })).toContain('destination=29.100000,76.200000');
  });
});

describe('stats', () => {
  it('pearson of identical and opposite series', () => {
    expect(pearson([1, 2, 3, 4], [2, 4, 6, 8])).toBeCloseTo(1);
    expect(pearson([1, 2, 3, 4], [8, 6, 4, 2])).toBeCloseTo(-1);
    expect(pearson([1, 1, 1], [1, 2, 3])).toBeNull();
    expect(pearson([1, 2], [1, 2])).toBeNull();
  });
  it('pct changes', () => {
    expect(pctChanges([100, 110, 99])).toEqual([0.1, -0.1]);
  });
  it('series correlation needs ≥4 common dates', () => {
    const a = { '2026-01-01': 100, '2026-01-02': 102, '2026-01-03': 101, '2026-01-04': 105 };
    const b = { '2026-01-01': 200, '2026-01-02': 204, '2026-01-03': 202, '2026-01-04': 210 };
    expect(seriesCorrelation(a, b).r).toBeCloseTo(1);
    expect(seriesCorrelation(a, { '2026-01-01': 1 }).r).toBeNull();
    expect(correlationLabel(0.8)).toBe('strong');
    expect(correlationLabel(-0.5)).toBe('moderate');
    expect(correlationLabel(null)).toBe('na');
  });
});

describe('pricing', () => {
  it('falls back to defaults for missing/invalid fees', () => {
    expect(normaliseFees(null)).toEqual(DEFAULT_FEES);
    expect(normaliseFees({ platformFeePercent: 2, logisticsRsPerQtl: -1 } as never)).toEqual({ ...DEFAULT_FEES, platformFeePercent: 2 });
  });
  it('net mandi price subtracts road transport', () => {
    // 100 km straight → 130 road km × 0.35 = 45.5
    expect(transportPerQtl(100, DEFAULT_FEES)).toBeCloseTo(45.5);
    expect(netMandiPrice(2500, 100, DEFAULT_FEES)).toBeCloseTo(2454.5);
  });
  it('settlement preview matches the Cloud Function formula', () => {
    const s = settlementPreview(2610, 125, DEFAULT_FEES);
    expect(s.sale).toBe(326250);
    expect(s.fee).toBeCloseTo(4893.75);
    expect(s.logistics).toBe(2500);
    expect(s.net).toBeCloseTo(318856.25);
  });
  it('splits shares by quantity', () => {
    const r = shares(1000, [{ farmerId: 'a', quantityQtl: 30 }, { farmerId: 'b', quantityQtl: 70 }]);
    expect(r.map((x) => x.amount)).toEqual([300, 700]);
  });
  it('export farm-gate value', () => {
    const r = exportFarmGate(1000, 85, { processingCostPerQtl: 100, portCostPerQtl: 100, exporterMarginPct: 10 }, DEFAULT_FEES);
    expect(r.fobInrPerQtl).toBe(8500);
    expect(r.farmGate).toBe(8500 - 850 - 100 - 100 - 20);
  });
});

describe('validation', () => {
  it('mobile numbers', () => {
    expect(mobile10('9876543210')).toBeNull();
    expect(mobile10('1234567890')).toBe('err.mobile');
    expect(mobile10('98765')).toBe('err.mobile');
  });
  it('otp, name, email, ranges', () => {
    expect(otp6('123456')).toBeNull(); expect(otp6('12345')).toBe('err.otp');
    expect(name('R')).toBe('err.name'); expect(name('')).toBe('err.required'); expect(name('Ramesh')).toBeNull();
    expect(email('')).toBeNull(); expect(email('a@b.in')).toBeNull(); expect(email('nope')).toBe('err.email');
    expect(numberRange(1, 10)('5')).toBeNull(); expect(numberRange(1, 10)('50')).toBe('err.range'); expect(numberRange(1, 10)('x')).toBe('err.number');
  });
  it('validate collects first error per field', () => {
    expect(validate({ a: '', b: '9876543210' }, { a: [name], b: [mobile10] })).toEqual({ a: 'err.required' });
  });
  it('clean strips control characters and trims', () => {
    expect(clean('  hi\u0000there  ')).toBe('hi there');
    expect(clean('abcdef', 3)).toBe('abc');
  });
});

describe('ids', () => {
  it('formats public IDs like the Android app', () => {
    expect(publicId('farmer', () => 0)).toBe('YKS-F-100000');
    expect(publicId('buyer', () => 0.5)).toMatch(/^YKS-B-\d{6}$/);
  });
});
