import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useI18n } from '../i18n/I18nProvider';
import { appEnv } from '../lib/firebase';

const SITE = (import.meta.env.VITE_SITE_URL as string | undefined) || 'https://yashasvikrishisetu.com';

/** Per-route <title>, description and canonical. Public routes are also prerendered with these values. */
export const SEO_ROUTES: Record<string, { title: string; desc: string }> = {
  '/': { title: 'seo.home.title', desc: 'seo.home.desc' },
  '/mandi-bhav': { title: 'seo.mandi.title', desc: 'seo.mandi.desc' },
  '/how-it-works': { title: 'seo.how.title', desc: 'seo.how.desc' },
  '/about': { title: 'seo.about.title', desc: 'seo.about.desc' },
  '/contact': { title: 'seo.contact.title', desc: 'seo.contact.desc' },
  '/privacy': { title: 'nav.privacy', desc: 'seo.home.desc' },
  '/terms': { title: 'nav.terms', desc: 'seo.home.desc' },
};

export function Seo() {
  const { pathname } = useLocation();
  const { t } = useI18n();
  useEffect(() => {
    const r = SEO_ROUTES[pathname];
    const title = r ? t(r.title) : pathname.startsWith('/app') || pathname.startsWith('/admin') ? t('seo.app') : t('seo.home.title');
    document.title = r && pathname !== '/' ? `${title} | YashasviKrishiSetu` : title;
    document.querySelector('meta[name="description"]')?.setAttribute('content', t(r?.desc ?? 'seo.home.desc'));
    document.querySelector('link[rel="canonical"]')?.setAttribute('href', `${SITE}${pathname}`);
    let robots = document.querySelector('meta[name="robots"]');
    if (!robots) { robots = document.createElement('meta'); robots.setAttribute('name', 'robots'); document.head.appendChild(robots); }
    robots.setAttribute('content', r && appEnv === 'production' ? 'index,follow' : 'noindex');
  }, [pathname, t]);
  if (appEnv !== 'staging') return null;
  return <div className="env-banner" role="note">STAGING — test data only · टेस्ट वर्ज़न, असली सौदे नहीं</div>;
}
