import type { Role } from './constants';

const PREFIX: Record<Role, string> = { farmer: 'F', buyer: 'B', exporter: 'E', agent: 'A', admin: 'ADM' };

/** Public ID shown to users, same format as the Android app: YKS-F-123456. */
export function publicId(role: Role, rnd: () => number = Math.random): string {
  return `YKS-${PREFIX[role]}-${100000 + Math.floor(rnd() * 899999)}`;
}
