// Small, dependency-free validators shared by forms. Each returns an i18n error key or null.
export type Check = string | null;

export const mobile10 = (v: string): Check => (/^[6-9]\d{9}$/.test(v.trim()) ? null : 'err.mobile');
export const otp6 = (v: string): Check => (/^\d{6}$/.test(v.trim()) ? null : 'err.otp');
export const required = (v: unknown): Check =>
  v === undefined || v === null || (typeof v === 'string' && v.trim() === '') ? 'err.required' : null;
export const maxLen = (n: number) => (v: string): Check => (v.length <= n ? null : 'err.tooLong');
export const name = (v: string): Check => required(v) ?? (v.trim().length >= 2 && v.length <= 80 ? null : 'err.name');
export const email = (v: string): Check => (!v || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? null : 'err.email');
export const numberRange = (min: number, max: number) => (v: string | number): Check => {
  const n = typeof v === 'number' ? v : Number(String(v).trim());
  if (String(v).trim() === '' || Number.isNaN(n)) return 'err.number';
  return n >= min && n <= max ? null : 'err.range';
};

export function validate<T extends Record<string, unknown>>(values: T, rules: Partial<Record<keyof T, ((v: never) => Check)[]>>) {
  const errors: Partial<Record<keyof T, string>> = {};
  for (const key of Object.keys(rules) as (keyof T)[]) {
    for (const rule of rules[key] ?? []) {
      const e = (rule as (v: unknown) => Check)(values[key]);
      if (e) { errors[key] = e; break; }
    }
  }
  return errors;
}

/** Strips control characters and trims; React escapes output so this is about clean data, not XSS. */
export const clean = (s: string, max = 500) => s.replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, max);
