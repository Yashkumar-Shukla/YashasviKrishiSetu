export const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);

export function pearson(xs: number[], ys: number[]): number | null {
  const n = Math.min(xs.length, ys.length);
  if (n < 3) return null;
  const mx = mean(xs.slice(0, n));
  const my = mean(ys.slice(0, n));
  let num = 0, dx = 0, dy = 0;
  for (let i = 0; i < n; i++) {
    const a = xs[i] - mx, b = ys[i] - my;
    num += a * b; dx += a * a; dy += b * b;
  }
  if (dx === 0 || dy === 0) return null;
  return num / Math.sqrt(dx * dy);
}

/** Day-to-day % changes; correlating these (not raw levels) avoids spurious correlation from shared trends. */
export function pctChanges(xs: number[]): number[] {
  const out: number[] = [];
  for (let i = 1; i < xs.length; i++) if (xs[i - 1] > 0) out.push((xs[i] - xs[i - 1]) / xs[i - 1]);
  return out;
}

export type Series = Record<string, number>; // date -> price

/**
 * Correlation of two price series on the dates both reported.
 * Uses daily % changes when there are ≥ 4 common dates, otherwise null.
 */
export function seriesCorrelation(a: Series, b: Series): { r: number | null; days: number } {
  const dates = Object.keys(a).filter((d) => d in b).sort();
  if (dates.length < 4) return { r: null, days: dates.length };
  const r = pearson(pctChanges(dates.map((d) => a[d])), pctChanges(dates.map((d) => b[d])));
  return { r, days: dates.length };
}

export function correlationLabel(r: number | null): 'strong' | 'moderate' | 'weak' | 'none' | 'na' {
  if (r === null || Number.isNaN(r)) return 'na';
  const x = Math.abs(r);
  if (x >= 0.7) return 'strong';
  if (x >= 0.4) return 'moderate';
  if (x >= 0.2) return 'weak';
  return 'none';
}
