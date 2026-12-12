import { Link } from 'react-router-dom';
import { useI18n } from '../../i18n/I18nProvider';

export default function HowItWorks() {
  const { t } = useI18n();
  const flows: { k: string; ico: string; steps: number }[] = [
    { k: 'farmer', ico: '👨‍🌾', steps: 6 }, { k: 'buyer', ico: '🏭', steps: 5 }, { k: 'exporter', ico: '🚢', steps: 4 },
  ];
  return (
    <div className="section">
      <div className="container">
        <div className="section-head"><span className="eyebrow">{t('nav.how')}</span><h1>{t('how.title')}</h1><p>{t('how.lead')}</p></div>
        <div className="stack">
          {flows.map((f) => (
            <section key={f.k} className="card" aria-labelledby={`how-${f.k}`}>
              <h2 id={`how-${f.k}`}><span aria-hidden>{f.ico}</span> {t(`how.${f.k}.title`)}</h2>
              <div className="steps" style={{ marginTop: 16 }}>
                {Array.from({ length: f.steps }, (_, i) => (
                  <div className="step" key={i}><div><h4 style={{ margin: '6px 0 4px' }}>{t(`how.${f.k}.${i + 1}.t`)}</h4><p className="muted small">{t(`how.${f.k}.${i + 1}.d`)}</p></div></div>
                ))}
              </div>
            </section>
          ))}
          <section className="card">
            <h2>{t('how.trustTitle')}</h2>
            <ul>{[1, 2, 3, 4].map((i) => <li key={i}>{t(`how.trust.${i}`)}</li>)}</ul>
          </section>
          <div className="row"><Link to="/login" className="btn btn-primary btn-lg">{t('home.ctaJoin')}</Link><Link to="/mandi-bhav" className="btn btn-outline btn-lg">{t('nav.mandi')}</Link></div>
        </div>
      </div>
    </div>
  );
}
