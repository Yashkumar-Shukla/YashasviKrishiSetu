import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { LangSwitch, useI18n } from '../i18n/I18nProvider';
import { useAuth } from '../auth/AuthProvider';
import { useQuery } from '../data/hooks';
import { refs } from '../data/api';
import logo from '../logo-256.webp';

function Brand() {
  return (
    <Link to="/" className="brand" aria-label="YashasviKrishiSetu home">
      <img src={logo} alt="" width={42} height={42} />
      <span className="name">YashasviKrishiSetu<small>यशस्वी कृषिसेतु</small></span>
    </Link>
  );
}

export function SiteHeader() {
  const { t } = useI18n();
  const { user, profile } = useAuth();
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => setOpen(false), [loc.pathname]);
  const links = [
    { to: '/mandi-bhav', label: t('nav.mandi') },
    { to: '/how-it-works', label: t('nav.how') },
    { to: '/about', label: t('nav.about') },
    { to: '/contact', label: t('nav.contact') },
  ];
  return (
    <header className="site-header">
      <a href="#main" className="skip-link">{t('a11y.skip')}</a>
      <div className="container inner">
        <Brand />
        <button type="button" className="btn btn-ghost btn-sm menu-btn" aria-expanded={open} aria-controls="main-nav" onClick={() => setOpen((o) => !o)}>
          ☰ <span className="sr-only">{t('nav.menu')}</span>
        </button>
        <nav id="main-nav" className={`nav ${open ? 'open' : ''}`} aria-label={t('nav.main')}>
          {links.map((l) => <NavLink key={l.to} to={l.to} className={({ isActive }) => `navlink ${isActive ? 'active' : ''}`}>{l.label}</NavLink>)}
          <LangSwitch />
          {user ? (
            <Link to={profile?.role === 'admin' ? '/admin' : '/app'} className="btn btn-primary btn-sm">{t('nav.dashboard')}</Link>
          ) : (
            <Link to="/login" className="btn btn-primary btn-sm">{t('nav.login')}</Link>
          )}
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  const { t } = useI18n();
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <div className="row" style={{ marginBottom: 12 }}>
              <img src={logo} alt="" width={48} height={48} style={{ borderRadius: '50%' }} />
              <strong style={{ color: '#fff', fontSize: '1.1rem' }}>YashasviKrishiSetu</strong>
            </div>
            <p style={{ maxWidth: 380 }}>{t('footer.tagline')}</p>
          </div>
          <div><h4>{t('footer.platform')}</h4><ul>
            <li><Link to="/mandi-bhav">{t('nav.mandi')}</Link></li>
            <li><Link to="/how-it-works">{t('nav.how')}</Link></li>
            <li><Link to="/login">{t('nav.login')}</Link></li>
          </ul></div>
          <div><h4>{t('footer.company')}</h4><ul>
            <li><Link to="/about">{t('nav.about')}</Link></li>
            <li><Link to="/contact">{t('nav.contact')}</Link></li>
          </ul></div>
          <div><h4>{t('footer.legal')}</h4><ul>
            <li><Link to="/privacy">{t('nav.privacy')}</Link></li>
            <li><Link to="/terms">{t('nav.terms')}</Link></li>
          </ul></div>
        </div>
        <p className="xs" style={{ marginTop: 32, opacity: 0.8 }}>© {new Date().getFullYear()} YashasviKrishiSetu. {t('footer.data')}</p>
      </div>
    </footer>
  );
}

export function PublicLayout() {
  const loc = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [loc.pathname]);
  return (
    <>
      <SiteHeader />
      <main id="main"><Outlet /></main>
      <SiteFooter />
    </>
  );
}

interface NavItem { to: string; label: string; icon: string; end?: boolean; count?: number; mobile?: boolean }

function useNavItems(): { sections: { title: string; items: NavItem[] }[]; mobile: NavItem[] } {
  const { t } = useI18n();
  const { profile, user } = useAuth();
  const unread = useQuery(user ? refs.unread(user.uid) : null, (id) => id, [user?.uid]);
  const role = profile?.role;
  const common: NavItem[] = [
    { to: '/app/notifications', label: t('nav.notifications'), icon: '🔔', count: unread.data.length || undefined },
    { to: '/app/profile', label: t('nav.profile'), icon: '👤' },
  ];
  const farmer: NavItem[] = [
    { to: '/app', label: t('nav.home'), icon: '🏠', end: true, mobile: true },
    { to: '/app/produce', label: t('nav.produce'), icon: '🌾', mobile: true },
    { to: '/app/nearby', label: t('nav.nearby'), icon: '📍', mobile: true },
    { to: '/app/lots', label: t('nav.myPools'), icon: '🤝', mobile: true },
    { to: '/app/mandi', label: t('nav.mandi'), icon: '📈', mobile: true },
    { to: '/app/settlements', label: t('nav.settlements'), icon: '🧾' },
    { to: '/app/requirements', label: t('nav.requirements'), icon: '📋' },
  ];
  const buyer: NavItem[] = [
    { to: '/app', label: t('nav.home'), icon: '🏠', end: true, mobile: true },
    { to: '/app/lots', label: t('nav.marketplace'), icon: '🛒', mobile: true },
    { to: '/app/requirements', label: t('nav.requirements'), icon: '📋', mobile: true },
    { to: '/app/mandi', label: t('nav.mandi'), icon: '📈', mobile: true },
    { to: '/app/settlements', label: t('nav.deals'), icon: '🧾' },
    { to: '/app/nearby', label: t('nav.partners'), icon: '📍' },
  ];
  if (role === 'exporter') buyer.splice(4, 0, { to: '/app/export', label: t('nav.export'), icon: '🚢', mobile: true });
  else buyer.push({ to: '/app/export', label: t('nav.export'), icon: '🚢' });
  const admin: NavItem[] = [
    { to: '/admin', label: t('admin.overview'), icon: '📊', end: true, mobile: true },
    { to: '/admin/lots', label: t('admin.deals'), icon: '🤝', mobile: true },
    { to: '/admin/produce', label: t('admin.produce'), icon: '🔬' },
    { to: '/admin/partners', label: t('admin.partners'), icon: '📍', mobile: true },
    { to: '/admin/users', label: t('admin.users'), icon: '👥', mobile: true },
    { to: '/admin/fees', label: t('admin.fees'), icon: '💰' },
    { to: '/admin/export-prices', label: t('admin.exportPrices'), icon: '🚢' },
    { to: '/admin/mandi', label: t('admin.mandi'), icon: '📈' },
    { to: '/admin/enquiries', label: t('admin.enquiries'), icon: '✉️' },
  ];
  let sections: { title: string; items: NavItem[] }[];
  if (role === 'admin') sections = [{ title: t('nav.admin'), items: admin }, { title: t('nav.platform'), items: [{ to: '/app/lots', label: t('nav.marketplace'), icon: '🛒' }, { to: '/app/mandi', label: t('nav.mandi'), icon: '📈' }, { to: '/app/nearby', label: t('nav.nearby'), icon: '📍' }] }, { title: t('nav.account'), items: common }];
  else if (role === 'farmer') sections = [{ title: t('nav.farming'), items: farmer }, { title: t('nav.account'), items: common }];
  else if (role === 'agent') sections = [{ title: t('nav.agent'), items: [{ to: '/app', label: t('nav.home'), icon: '🏠', end: true, mobile: true }, { to: '/admin/produce', label: t('admin.produce'), icon: '🔬', mobile: true }, { to: '/app/mandi', label: t('nav.mandi'), icon: '📈', mobile: true }] }, { title: t('nav.account'), items: common }];
  else sections = [{ title: t('nav.trading'), items: buyer }, { title: t('nav.account'), items: common }];
  const all = sections.flatMap((s) => s.items);
  const mobile = all.filter((i) => i.mobile).slice(0, 4).concat(common[0]);
  return { sections, mobile };
}

export function AppLayout({ children }: { children?: ReactNode }) {
  const { t } = useI18n();
  const { profile, signOut } = useAuth();
  const nav = useNavItems();
  const navigate = useNavigate();
  const loc = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [loc.pathname]);
  return (
    <>
      <header className="site-header">
        <a href="#main" className="skip-link">{t('a11y.skip')}</a>
        <div className="container inner" style={{ maxWidth: 'none' }}>
          <Brand />
          <div className="row" style={{ marginLeft: 'auto', gap: 8 }}>
            {profile && <span className="badge badge-gold hide-sm" title={profile.publicId}>{t(`role.${profile.role}`)} · {profile.publicId}</span>}
            <LangSwitch />
            <Button onClick={async () => { await signOut(); navigate('/'); }}>{t('nav.logout')}</Button>
          </div>
        </div>
      </header>
      <div className="app-shell">
        <aside className="sidebar" aria-label={t('nav.app')}>
          <nav>
            {nav.sections.map((s) => (
              <div key={s.title}>
                <div className="section">{s.title}</div>
                {s.items.map((i) => (
                  <NavLink key={i.to} to={i.to} end={i.end} className={({ isActive }) => (isActive ? 'active' : '')}>
                    <span aria-hidden>{i.icon}</span>{i.label}{i.count ? <span className="count" aria-label={`${i.count} unread`}>{i.count}</span> : null}
                  </NavLink>
                ))}
              </div>
            ))}
          </nav>
        </aside>
        <main id="main" className="app-main">{children ?? <Outlet />}</main>
      </div>
      <nav className="bottom-nav" aria-label={t('nav.app')}>
        {nav.mobile.map((i) => (
          <NavLink key={i.to} to={i.to} end={i.end} className={({ isActive }) => (isActive ? 'active' : '')}>
            <span className="ico" aria-hidden>{i.icon}</span>{i.label}{i.count ? ` (${i.count})` : ''}
          </NavLink>
        ))}
      </nav>
    </>
  );
}

function Button({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return <button type="button" className="btn btn-ghost btn-sm" onClick={onClick}>{children}</button>;
}
