import { Link } from 'react-router-dom';
import { useI18n } from '../../i18n/I18nProvider';
export default function NotFound() {
  const { t } = useI18n();
  return (
    <div className="container section">
      <div className="center-state">
        <div className="icon" aria-hidden>🧭</div>
        <h1>{t('nf.title')}</h1>
        <p>{t('nf.body')}</p>
        <Link to="/" className="btn btn-primary">{t('nf.home')}</Link>
      </div>
    </div>
  );
}
