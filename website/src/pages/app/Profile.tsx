import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../../i18n/I18nProvider';
import { useAuth } from '../../auth/AuthProvider';
import { updateProfile } from '../../data/api';
import { Alert, Badge, Button, Card, Chips, Field, Input, PageHead, Select } from '../../components/ui';
import { useToast } from '../../components/Toast';
import { useMyLocation } from '../../components/useMyLocation';
import { CROPS, INDIAN_STATES } from '../../lib/constants';
import { name as nameRule, numberRange, required, validate, clean } from '../../lib/validation';
import { errorMessage } from '../../lib/errors';

export default function Profile() {
  const { t, crop, lang, setLang } = useI18n();
  const { profile } = useAuth();
  const p = profile!;
  const toast = useToast();
  const loc = useMyLocation();
  const [v, setV] = useState({ name: p.name, orgName: p.orgName ?? '', state: p.state, district: p.district, village: p.village, landAcres: String(p.landAcres ?? 0) });
  const [crops, setCrops] = useState<string[]>(p.crops ?? []);
  const [consent, setConsent] = useState(p.consentPooling !== false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV({ ...v, [k]: e.target.value });
  const isTrader = p.role === 'buyer' || p.role === 'exporter';

  async function onSave(e: FormEvent) {
    e.preventDefault();
    const es = validate(v, { name: [nameRule], state: [required], district: [required], landAcres: [numberRange(0, 10000)] }) as Record<string, string>;
    setErrors(es);
    if (Object.keys(es).length) return;
    setBusy(true);
    try {
      await updateProfile(p.uid, {
        name: clean(v.name, 80), orgName: clean(v.orgName, 120), state: v.state, district: clean(v.district, 80), village: clean(v.village, 80),
        landAcres: Number(v.landAcres), crops, consentPooling: p.role === 'farmer' ? consent : false, lang,
      });
      toast(t('profile.saved'), 'success');
    } catch (ex) { toast(errorMessage(ex, t), 'error'); }
    finally { setBusy(false); }
  }

  return (
    <div className="stack">
      <PageHead title={t('nav.profile')} />
      <Card className="card-tight">
        <div className="row" style={{ gap: 24 }}>
          <div><div className="xs muted">{t('profile.id')}</div><strong>{p.publicId}</strong></div>
          <div><div className="xs muted">{t('form.mobile')}</div><strong>+91 {p.mobile}</strong></div>
          <div><div className="xs muted">{t('profile.role')}</div><Badge tone="gold">{t(`role.${p.role}`)}</Badge></div>
          <div><div className="xs muted">{t('profile.language')}</div>
            <Select value={lang} onChange={(e) => setLang(e.target.value as 'en' | 'hi')} aria-label={t('profile.language')} style={{ minHeight: 36, padding: '4px 10px' }}><option value="hi">हिंदी</option><option value="en">English</option></Select></div>
        </div>
      </Card>
      <Card>
        <div className="row-between">
          <div><strong>📍 {t('onb.location')}</strong><div className="small muted">{loc.source === 'default' ? t('profile.noLoc') : `${loc.point.lat.toFixed(3)}, ${loc.point.lng.toFixed(3)}`}</div></div>
          <Button variant="outline" onClick={loc.locate} loading={loc.status === 'locating'}>{t('loc.update')}</Button>
        </div>
        {loc.status === 'denied' && <div style={{ marginTop: 8 }}><Alert tone="warning">{t('loc.denied')}</Alert></div>}
      </Card>
      <Card>
        <form onSubmit={onSave} noValidate className="stack">
          <div className="form-grid">
            <Field label={t('form.fullName')} error={errors.name}>{(pp) => <Input {...pp} value={v.name} onChange={set('name')} maxLength={80} />}</Field>
            {isTrader && <Field label={t('form.orgName')}>{(pp) => <Input {...pp} value={v.orgName} onChange={set('orgName')} maxLength={120} />}</Field>}
            <Field label={t('form.state')} error={errors.state}>{(pp) => <Select {...pp} value={v.state} onChange={set('state')}><option value="">{t('form.select')}</option>{INDIAN_STATES.map((s) => <option key={s}>{s}</option>)}</Select>}</Field>
            <Field label={t('form.district')} error={errors.district}>{(pp) => <Input {...pp} value={v.district} onChange={set('district')} maxLength={80} />}</Field>
            <Field label={t('form.village')}>{(pp) => <Input {...pp} value={v.village} onChange={set('village')} maxLength={80} />}</Field>
            {p.role === 'farmer' && <Field label={t('form.land')} error={errors.landAcres}>{(pp) => <Input {...pp} value={v.landAcres} onChange={set('landAcres')} inputMode="decimal" />}</Field>}
          </div>
          {p.role === 'farmer' && <div className="field"><span className="label">{t('form.crops')}</span><Chips options={CROPS} value={crops as typeof CROPS[number][]} onChange={setCrops} label={t('form.crops')} render={crop} /></div>}
          {p.role === 'farmer' && <label className="check"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /><span className="small">{t('onb.consentPooling')}</span></label>}
          <div className="form-actions"><Button type="submit" loading={busy}>{t('common.save')}</Button></div>
        </form>
      </Card>
      <p className="small muted">{t('profile.deleteInfo')} <Link to="/contact">{t('nav.contact')}</Link></p>
    </div>
  );
}
