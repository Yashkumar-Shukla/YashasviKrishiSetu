import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useI18n, LangSwitch } from '../../i18n/I18nProvider';
import { useAuth } from '../../auth/AuthProvider';
import { Alert, Button, Chips, Field, Input, Select } from '../../components/ui';
import { CROPS, INDIAN_STATES, SELF_ROLES, type Role } from '../../lib/constants';
import { createProfile, reverseGeocode } from '../../data/api';
import { publicId } from '../../lib/ids';
import { name as nameRule, numberRange, required, validate } from '../../lib/validation';
import { errorMessage } from '../../lib/errors';
import { inIndia } from '../../lib/geo';
import logo from '../../logo-256.webp';

export default function Onboarding() {
  const { t, crop } = useI18n();
  const { user, profile, lang } = { ...useAuth(), lang: useI18n().lang };
  const navigate = useNavigate();
  const pre = sessionStorage.getItem('yks.role');
  const [role, setRole] = useState<Role>(SELF_ROLES.includes(pre as Role) ? (pre as Role) : 'farmer');
  const [v, setV] = useState({ name: '', orgName: '', state: '', district: '', village: '', landAcres: '' });
  const [crops, setCrops] = useState<string[]>([]);
  const [loc, setLoc] = useState<{ lat: number; lng: number } | null>(null);
  const [locMsg, setLocMsg] = useState('');
  const [consentPooling, setConsentPooling] = useState(true);
  const [agree, setAgree] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  if (profile) return <Navigate to="/app" replace />;
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV({ ...v, [k]: e.target.value });
  const isTrader = role === 'buyer' || role === 'exporter';

  function locate() {
    if (!('geolocation' in navigator)) { setLocMsg(t('loc.unavailable')); return; }
    setLocMsg(t('loc.locating'));
    navigator.geolocation.getCurrentPosition(async (pos) => {
      const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      if (!inIndia(p)) { setLocMsg(t('loc.outside')); return; }
      setLoc(p); setLocMsg(t('loc.saved'));
      try {
        const g = await reverseGeocode(p);
        if (g.configured) setV((x) => ({ ...x, state: x.state || g.state || '', district: x.district || g.district || '', village: x.village || g.village || '' }));
      } catch { /* optional: Google key not configured */ }
    }, (e) => setLocMsg(e.code === e.PERMISSION_DENIED ? t('loc.denied') : t('loc.unavailable')), { enableHighAccuracy: true, timeout: 15000 });
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const rules: Record<string, ((x: never) => string | null)[]> = { name: [nameRule], state: [required], district: [required] };
    if (isTrader) rules.orgName = [required];
    if (role === 'farmer') rules.landAcres = [numberRange(0, 10000)];
    const es = validate(v, rules) as Record<string, string>;
    if (role === 'farmer' && !crops.length) es.crops = 'err.crops';
    if (!agree) es.agree = 'err.agree';
    setErrors(es);
    if (Object.keys(es).length || !user) return;
    setBusy(true); setErr('');
    try {
      await createProfile(user.uid, {
        role, publicId: publicId(role), name: v.name, mobile: (user.phoneNumber ?? '').replace(/^\+91/, ''),
        state: v.state, district: v.district.trim(), village: v.village.trim(), landAcres: role === 'farmer' ? Number(v.landAcres) : 0,
        crops: role === 'farmer' ? crops : [], orgName: isTrader ? v.orgName : '', lang,
        consentPooling: role === 'farmer' ? consentPooling : false,
        ...(loc ? { lat: loc.lat, lng: loc.lng } : {}),
      });
      sessionStorage.removeItem('yks.role');
      navigate('/app', { replace: true });
    } catch (ex) { setErr(errorMessage(ex, t)); setBusy(false); }
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--cream-50)' }}>
      <div className="container" style={{ maxWidth: 720, padding: '32px 16px' }}>
        <div className="row-between" style={{ marginBottom: 16 }}>
          <Link to="/" className="brand"><img src={logo} alt="" width={42} height={42} /><span className="name">YashasviKrishiSetu<small>यशस्वी कृषिसेतु</small></span></Link>
          <LangSwitch />
        </div>
        <form className="card stack fade-up" onSubmit={onSubmit} noValidate>
          <div><h1 style={{ fontSize: 'var(--fs-2xl)' }}>{t('onb.title')}</h1><p className="muted">{t('onb.sub')}</p></div>
          {err && <Alert tone="error">{err}</Alert>}
          <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
            <legend className="label" style={{ fontWeight: 600, marginBottom: 8 }}>{t('onb.iam')}</legend>
            <div className="grid-3">
              {SELF_ROLES.map((r) => (
                <label key={r} className={`card card-tight card-link`} style={{ cursor: 'pointer', borderColor: role === r ? 'var(--green-600)' : undefined, boxShadow: role === r ? '0 0 0 2px var(--green-600)' : undefined }}>
                  <input type="radio" name="role" value={r} checked={role === r} onChange={() => setRole(r)} className="sr-only" />
                  <div style={{ fontSize: 28 }} aria-hidden>{r === 'farmer' ? '👨‍🌾' : r === 'buyer' ? '🏭' : '🚢'}</div>
                  <strong>{t(`role.${r}`)}</strong>
                  <div className="xs muted">{t(`onb.roleHint.${r}`)}</div>
                </label>
              ))}
            </div>
            <p className="xs muted" style={{ marginTop: 6 }}>{t('onb.roleOnce')}</p>
          </fieldset>
          <div className="form-grid">
            <Field label={t('form.fullName')} error={errors.name}>{(p) => <Input {...p} value={v.name} onChange={set('name')} autoComplete="name" maxLength={80} />}</Field>
            {isTrader && <Field label={t('form.orgName')} error={errors.orgName}>{(p) => <Input {...p} value={v.orgName} onChange={set('orgName')} autoComplete="organization" maxLength={120} />}</Field>}
          </div>
          <div className="row-between card card-tight" style={{ background: 'var(--green-50)' }}>
            <div><strong>📍 {t('onb.location')}</strong><div className="small muted">{loc ? `${loc.lat.toFixed(3)}, ${loc.lng.toFixed(3)} — ${t('loc.saved')}` : t('onb.locationHelp')}</div>{locMsg && !loc && <div className="small" role="status">{locMsg}</div>}</div>
            <Button variant="outline" onClick={locate}>{loc ? t('loc.update') : t('loc.useMy')}</Button>
          </div>
          <div className="form-grid">
            <Field label={t('form.state')} error={errors.state}>{(p) => (
              <Select {...p} value={v.state} onChange={set('state')}><option value="">{t('form.select')}</option>{INDIAN_STATES.map((s) => <option key={s}>{s}</option>)}</Select>
            )}</Field>
            <Field label={t('form.district')} error={errors.district}>{(p) => <Input {...p} value={v.district} onChange={set('district')} maxLength={80} />}</Field>
            <Field label={t('form.village')}>{(p) => <Input {...p} value={v.village} onChange={set('village')} maxLength={80} />}</Field>
            {role === 'farmer' && <Field label={t('form.land')} error={errors.landAcres}>{(p) => <Input {...p} value={v.landAcres} onChange={set('landAcres')} inputMode="decimal" />}</Field>}
          </div>
          {role === 'farmer' && (
            <div className="field">
              <span className="label">{t('form.crops')}</span>
              <Chips options={CROPS} value={crops as typeof CROPS[number][]} onChange={setCrops} label={t('form.crops')} render={crop} />
              {errors.crops && <span className="error">{t(errors.crops)}</span>}
            </div>
          )}
          {role === 'farmer' && (
            <label className="check"><input type="checkbox" checked={consentPooling} onChange={(e) => setConsentPooling(e.target.checked)} /><span className="small">{t('onb.consentPooling')}</span></label>
          )}
          <label className="check"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} aria-invalid={!!errors.agree} />
            <span className="small">{t('onb.agree')} <Link to="/terms" target="_blank">{t('nav.terms')}</Link> · <Link to="/privacy" target="_blank">{t('nav.privacy')}</Link></span></label>
          {errors.agree && <span className="error small">{t(errors.agree)}</span>}
          <Button type="submit" size="lg" block loading={busy}>{t('onb.submit')}</Button>
        </form>
      </div>
    </div>
  );
}
