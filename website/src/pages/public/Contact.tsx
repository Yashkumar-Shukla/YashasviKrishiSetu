import { useState, type FormEvent } from 'react';
import { useI18n } from '../../i18n/I18nProvider';
import { Alert, Button, Field, Input, Select, Textarea } from '../../components/ui';
import { submitEnquiry } from '../../data/api';
import { email, mobile10, name, required, validate } from '../../lib/validation';
import { errorMessage } from '../../lib/errors';
import { isConfigured } from '../../lib/firebase';

export default function Contact() {
  const { t } = useI18n();
  const [v, setV] = useState({ name: '', phone: '', email: '', role: 'farmer', message: '', website: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [err, setErr] = useState('');
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV({ ...v, [k]: e.target.value });

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const es = validate(v, { name: [name], phone: [mobile10], email: [email], message: [required, (m: string) => (m.trim().length >= 10 ? null : 'err.shortMessage')] });
    setErrors(es as Record<string, string>);
    if (Object.keys(es).length) return;
    setState('sending');
    try {
      await submitEnquiry(v);
      setState('sent');
    } catch (ex) {
      setErr(errorMessage(ex, t));
      setState('error');
    }
  }

  return (
    <div className="section">
      <div className="container grid-2" style={{ alignItems: 'start' }}>
        <div>
          <span className="eyebrow">{t('nav.contact')}</span>
          <h1>{t('contact.title')}</h1>
          <p className="muted" style={{ fontSize: 'var(--fs-lg)' }}>{t('contact.lead')}</p>
          <ul className="muted">{[1, 2, 3].map((i) => <li key={i}>{t(`contact.why.${i}`)}</li>)}</ul>
        </div>
        <div className="card">
          {state === 'sent' ? (
            <Alert tone="success"><strong>{t('contact.thanks')}</strong><br />{t('contact.thanksBody')}</Alert>
          ) : (
            <form onSubmit={onSubmit} noValidate className="stack">
              {!isConfigured && <Alert tone="warning">{t('common.notConfigured')}</Alert>}
              {state === 'error' && <Alert tone="error">{err}</Alert>}
              <Field label={t('form.name')} error={errors.name}>{(p) => <Input {...p} value={v.name} onChange={set('name')} autoComplete="name" maxLength={80} />}</Field>
              <div className="form-grid">
                <Field label={t('form.mobile')} error={errors.phone}>{(p) => <div className="input-group"><span className="prefix">+91</span><Input {...p} value={v.phone} onChange={set('phone')} inputMode="numeric" autoComplete="tel-national" maxLength={10} /></div>}</Field>
                <Field label={`${t('form.email')} (${t('common.optional')})`} error={errors.email}>{(p) => <Input {...p} type="email" value={v.email} onChange={set('email')} autoComplete="email" maxLength={120} />}</Field>
              </div>
              <Field label={t('contact.iam')}>{(p) => (
                <Select {...p} value={v.role} onChange={set('role')}>
                  {['farmer', 'buyer', 'exporter', 'partner', 'investor', 'other'].map((r) => <option key={r} value={r}>{t(`contact.role.${r}`)}</option>)}
                </Select>
              )}</Field>
              <Field label={t('contact.message')} error={errors.message}>{(p) => <Textarea {...p} value={v.message} onChange={set('message')} maxLength={2000} />}</Field>
              {/* honeypot for bots: hidden from people and screen readers */}
              <input type="text" name="website" value={v.website} onChange={set('website')} tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: 'absolute', left: '-9999px' }} />
              <p className="xs muted">{t('contact.privacy')}</p>
              <Button type="submit" loading={state === 'sending'} block disabled={!isConfigured}>{t('contact.send')}</Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
