import { Link } from 'react-router-dom';
import { useI18n } from '../../i18n/I18nProvider';
import logo from '../../logo-256.webp';

export default function About() {
  const { t } = useI18n();
  return (
    <div className="section">
      <div className="container grid-2" style={{ alignItems: 'start' }}>
        <div className="prose">
          <span className="eyebrow">{t('nav.about')}</span>
          <h1>{t('about.title')}</h1>
          <p className="lead" style={{ fontSize: 'var(--fs-lg)' }}>{t('about.lead')}</p>
          <h2>{t('about.missionTitle')}</h2>
          <p>{t('about.mission')}</p>
          <h2>{t('about.logoTitle')}</h2>
          <p>{t('about.logo')}</p>
          <h2>{t('about.valuesTitle')}</h2>
          <ul>{[1, 2, 3, 4].map((i) => <li key={i}>{t(`about.value.${i}`)}</li>)}</ul>
          <Link to="/contact" className="btn btn-primary">{t('home.ctaPartner')}</Link>
        </div>
        <img src={logo} alt={t('home.logoAlt')} width={360} height={360} style={{ borderRadius: '50%', margin: '0 auto', boxShadow: 'var(--shadow-lg)' }} />
      </div>
    </div>
  );
}
