// Turns Firebase errors into short, human messages (i18n keys where possible).
export function errorKey(e: unknown): string {
  const code = (e as { code?: string })?.code ?? '';
  const map: Record<string, string> = {
    'auth/invalid-phone-number': 'err.mobile',
    'auth/invalid-verification-code': 'err.otpWrong',
    'auth/code-expired': 'err.otpExpired',
    'auth/too-many-requests': 'err.tooMany',
    'auth/quota-exceeded': 'err.tooMany',
    'auth/network-request-failed': 'err.network',
    'auth/captcha-check-failed': 'err.captcha',
    'permission-denied': 'err.permission',
    'functions/permission-denied': 'err.permission',
    'functions/unauthenticated': 'err.login',
    'unavailable': 'err.network',
    'functions/unavailable': 'err.network',
    'functions/resource-exhausted': 'err.tooMany',
  };
  return map[code] ?? '';
}

/** Message for display: server-provided validation messages are safe, short and useful (e.g. "Quantity cannot exceed 120 qtl"). */
export function errorMessage(e: unknown, t: (k: string) => string): string {
  const key = errorKey(e);
  if (key) return t(key);
  const code = (e as { code?: string })?.code ?? '';
  const msg = (e as { message?: string })?.message ?? '';
  if (code.startsWith('functions/') && msg && !/internal/i.test(msg)) return msg;
  if (import.meta.env.DEV) console.error(e);
  return t('err.generic');
}
