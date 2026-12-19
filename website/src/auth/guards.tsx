import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './AuthProvider';
import { PageLoader } from '../components/ui';
import type { Role } from '../lib/constants';
import { useI18n } from '../i18n/I18nProvider';

/** Signed in + registered. Sends to /login or onboarding otherwise. */
export function RequireUser({ children, allowUnregistered = false }: { children: ReactNode; allowUnregistered?: boolean }) {
  const { user, profile, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <PageLoader />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  if (!profile && !allowUnregistered) return <Navigate to="/app/onboarding" replace />;
  return <>{children}</>;
}

export function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { profile } = useAuth();
  const { t } = useI18n();
  if (!profile || !roles.includes(profile.role)) {
    return (
      <div className="center-state" role="alert">
        <div className="icon" aria-hidden>🔒</div>
        <h3>{t('guard.title')}</h3>
        <p>{t('guard.body')}</p>
      </div>
    );
  }
  return <>{children}</>;
}
