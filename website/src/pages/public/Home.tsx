import { Link } from 'react-router-dom';
import { useI18n } from '../../i18n/I18nProvider';
import logo from '../../logo-256.webp';
import MandiSnapshot from './MandiSnapshot';
import { useFees } from '../../data/useFees';

export default function Home() {
  const { t } = useI18n();
  const { fees } = useFees();
  const features = [
    { ico: '🤝', k: 'pool' }, { ico: '📈', k: 'mandi' }, { ico: '📍', k: 'nearby' },
    { ico: '🔬', k: 'quality' }, { ico: '💰', k: 'fair' }, { ico: '🚢', k: 'export' },
  ];
  const audiences = [
    { ico: '👨‍🌾', k: 'farmer', to: '/login?role=farmer' },
    { ico: '🏭', k: 'buyer', to: '/login?role=buyer' },
    { ico: '🚢', k: 'exporter', to: '/login?role=exporter' },
  ];
  return (
    <>
      <section className="hero">
        <div className="container hero-grid">
          <div className="fade-up">
            <span className="eyebrow">🌾 {t('home.eyebrow')}</span>
            <h1>{t('home.title')}</h1>
            <p className="lead">{t('home.lead')}</p>
            <div className="row" style={{ marginTop: 24 }}>
              <Link to="/login?role=farmer" className="btn btn-primary btn-lg">{t('home.ctaFarmer')}</Link>
              <Link to="/login?role=buyer" className="btn btn-outline btn-lg">{t('home.ctaBuyer')}</Link>
            </div>
            <div className="trust-row">
              <span>✅ {t('home.trust1')}</span><span>🔒 {t('home.trust2')}</span><span>🇮🇳 {t('home.trust3')}</span>
            </div>
          </div>
          <img className="hero-seal" src={logo} alt={t('home.logoAlt')} width={400} height={400} />
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head"><span className="eyebrow">{t('home.problemEyebrow')}</span><h2>{t('home.problemTitle')}</h2><p>{t('home.problemBody')}</p></div>
          <div className="grid-3">
            {features.map((f) => (
              <article key={f.k} className="card feature">
                <div className="ico" aria-hidden>{f.ico}</div>
                <h3>{t(`home.f.${f.k}.t`)}</h3>
                <p className="muted">{t(`home.f.${f.k}.d`)}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section section-alt">
        <div className="container">
          <div className="section-head"><span className="eyebrow">{t('home.liveEyebrow')}</span><h2>{t('home.liveTitle')}</h2><p>{t('home.liveBody')}</p></div>
          <MandiSnapshot />
          <p style={{ marginTop: 16 }}><Link to="/mandi-bhav" className="btn btn-outline">{t('home.allPrices')} →</Link></p>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head"><span className="eyebrow">{t('home.whoEyebrow')}</span><h2>{t('home.whoTitle')}</h2></div>
          <div className="grid-3">
            {audiences.map((a) => (
              <Link key={a.k} to={a.to} className="card card-link">
                <div style={{ fontSize: 36 }} aria-hidden>{a.ico}</div>
                <h3>{t(`home.who.${a.k}.t`)}</h3>
                <ul className="muted small" style={{ paddingLeft: 18 }}>
                  {[1, 2, 3].map((i) => <li key={i}>{t(`home.who.${a.k}.${i}`)}</li>)}
                </ul>
                <span className="btn btn-ghost btn-sm">{t('home.getStarted')} →</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="section section-alt">
        <div className="container grid-2" style={{ alignItems: 'center' }}>
          <div>
            <span className="eyebrow">{t('home.howEyebrow')}</span>
            <h2>{t('home.howTitle')}</h2>
            <div className="steps" style={{ marginTop: 20 }}>
              {[1, 2, 3, 4].map((i) => (
                <div className="step" key={i}><div><h4 style={{ margin: '6px 0 4px' }}>{t(`home.step${i}.t`)}</h4><p className="muted small">{t(`home.step${i}.d`)}</p></div></div>
              ))}
            </div>
            <Link to="/how-it-works" className="btn btn-outline" style={{ marginTop: 12 }}>{t('home.learnMore')}</Link>
          </div>
          <div className="card">
            <h3>{t('home.feesTitle')}</h3>
            <p className="muted small">{t('home.feesBody')}</p>
            <table className="table">
              <tbody>
                <tr><td>{t('fees.platform')}</td><td className="r"><strong>{fees.platformFeePercent}%</strong></td></tr>
                <tr><td>{t('fees.logistics')}</td><td className="r"><strong>₹{fees.logisticsRsPerQtl} / qtl</strong></td></tr>
                <tr><td>{t('fees.transport')}</td><td className="r"><strong>₹{fees.transportRsPerQtlPerKm} / qtl / km</strong></td></tr>
              </tbody>
            </table>
            <p className="xs muted" style={{ marginTop: 8 }}>{t('home.feesNote')}</p>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="cta-band">
            <div><h2>{t('home.ctaTitle')}</h2><p style={{ margin: 0, opacity: 0.9 }}>{t('home.ctaBody')}</p></div>
            <div className="row">
              <Link to="/login" className="btn btn-accent btn-lg">{t('home.ctaJoin')}</Link>
              <Link to="/contact" className="btn btn-outline btn-lg">{t('home.ctaPartner')}</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
