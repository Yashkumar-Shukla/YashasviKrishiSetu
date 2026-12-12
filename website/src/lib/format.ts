const inr0 = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const inr2 = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });
const num = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 });

export const rupees = (v: number | null | undefined, decimals = false) =>
  v == null || Number.isNaN(v) ? '—' : (decimals ? inr2 : inr0).format(v);
export const qty = (v: number | null | undefined) => (v == null || Number.isNaN(v) ? '—' : `${num.format(v)} qtl`);
export const km = (v: number | null | undefined) => (v == null || Number.isNaN(v) ? '—' : v < 10 ? `${v.toFixed(1)} km` : `${Math.round(v)} km`);
export const pct = (v: number | null | undefined, digits = 1) => (v == null || Number.isNaN(v) ? '—' : `${v.toFixed(digits)}%`);
export const number = (v: number | null | undefined) => (v == null || Number.isNaN(v) ? '—' : num.format(v));

type TsLike = { toDate: () => Date } | Date | string | number | null | undefined;
export function toDate(v: TsLike): Date | null {
  if (!v) return null;
  if (v instanceof Date) return v;
  if (typeof v === 'object' && 'toDate' in v) return v.toDate();
  const d = new Date(v as string | number);
  return Number.isNaN(d.getTime()) ? null : d;
}
export function dateStr(v: TsLike, lang = 'en') {
  const d = toDate(v);
  return d ? d.toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
}
export function dateTimeStr(v: TsLike, lang = 'en') {
  const d = toDate(v);
  return d ? d.toLocaleString(lang === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';
}
export function relativeTime(v: TsLike, now = Date.now()) {
  const d = toDate(v);
  if (!d) return '';
  const s = Math.round((now - d.getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}
