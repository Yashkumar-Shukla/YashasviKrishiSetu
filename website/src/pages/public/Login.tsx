import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import type { ConfirmationResult } from 'firebase/auth';
import { useI18n } from '../../i18n/I18nProvider';
import { sendOtp, resetRecaptcha, useAuth } from '../../auth/AuthProvider';
import { Alert, Button, Field, Input } from '../../components/ui';
import { mobile10, otp6 } from '../../lib/validation';
import { errorMessage } from '../../lib/errors';
import { useEmulators } from '../../lib/firebase';
import logo from '../../logo-256.webp';

const RESEND_SECONDS = 30;

export default function Login() {
  const { t } = useI18n();
  const { user, profile, loading, configured } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [mobile, setMobile] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErr, setFieldErr] = useState<string | null>(null);
  const [wait, setWait] = useState(0);
  const confirmation = useRef<ConfirmationResult | null>(null);

  const role = params.get('role');
  useEffect(() => { if (role) sessionStorage.setItem('yks.role', role); }, [role]);
  useEffect(() => () => resetRecaptcha(), []);
  useEffect(() => {
    if (wait <= 0) return;
    const id = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  // Already signed in: continue to where they were going.
  useEffect(() => {
    if (loading || !user) return;
    const next = params.get('next');
    const safeNext = next && next.startsWith('/') && !next.startsWith('//') ? next : null;
    if (!profile) navigate('/app/onboarding', { replace: true });
    else navigate(safeNext ?? (profile.role === 'admin' ? '/admin' : '/app'), { replace: true });
  }, [user, profile, loading, navigate, params]);

  async function onSend(e?: FormEvent) {
    e?.preventDefault();
    const m = mobile.replace(/\D/g, '');
    const v = mobile10(m);
    setFieldErr(v);
    if (v) return;
    setBusy(true); setError(null);
    try {
      confirmation.current = await sendOtp(m, 'recaptcha-container');
      setStep('otp'); setWait(RESEND_SECONDS); setCode('');
    } catch (ex) {
      setError(errorMessage(ex, t));
    } finally { setBusy(false); }
  }

  async function onVerify(e: FormEvent) {
    e.preventDefault();
    const v = otp6(code);
    setFieldErr(v);
    if (v || !confirmation.current) return;
    setBusy(true); setError(null);
    try {
      await confirmation.current.confirm(code.trim());
      // navigation happens in the effect above once the profile has loaded
    } catch (ex) {
      setError(errorMessage(ex, t));
      setBusy(false);
    }
  }

  return (
    <div className="section">
      <div className="container" style={{ maxWidth: 460 }}>
        <div className="card fade-up">
          <div style={{ textAlign: 'center', marginBottom: 16 }}>
            <img src={logo} alt="" width={84} height={84} style={{ borderRadius: '50%', margin: '0 auto 12px' }} />
            <h1 style={{ fontSize: 'var(--fs-2xl)' }}>{t('login.title')}</h1>
            <p className="muted">{step === 'phone' ? t('login.sub') : t('login.otpSent', { mobile: `+91 ${mobile}` })}</p>
          </div>
          {!configured && <Alert tone="warning">{t('common.notConfigured')}</Alert>}
          {useEmulators && <Alert tone="info">{t('login.emulator')}</Alert>}
          {error && <Alert tone="error">{error}</Alert>}
          {step === 'phone' ? (
            <form onSubmit={onSend} noValidate className="stack" style={{ marginTop: 12 }}>
              <Field label={t('form.mobile')} error={fieldErr} hint={t('login.hint')}>
                {(p) => (
                  <div className="input-group"><span className="prefix">+91</span>
                    <Input {...p} value={mobile} onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                      inputMode="numeric" autoComplete="tel-national" placeholder="98765 43210" autoFocus />
                  </div>
                )}
              </Field>
              <Button type="submit" size="lg" block loading={busy} disabled={!configured}>{t('login.send')}</Button>
            </form>
          ) : (
            <form onSubmit={onVerify} noValidate className="stack" style={{ marginTop: 12 }}>
              <Field label={t('login.otp')} error={fieldErr}>
                {(p) => <Input {...p} className="otp-input" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  inputMode="numeric" autoComplete="one-time-code" placeholder="••••••" autoFocus />}
              </Field>
              <Button type="submit" size="lg" block loading={busy}>{t('login.verify')}</Button>
              <div className="row-between small">
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setStep('phone'); setError(null); }}>← {t('login.change')}</button>
                <button type="button" className="btn btn-ghost btn-sm" disabled={wait > 0 || busy} onClick={() => onSend()}>
                  {wait > 0 ? t('login.resendIn', { s: wait }) : t('login.resend')}
                </button>
              </div>
            </form>
          )}
          <div id="recaptcha-container" />
          <p className="xs muted" style={{ marginTop: 16, textAlign: 'center' }}>
            {t('login.agree')} <Link to="/terms">{t('nav.terms')}</Link> · <Link to="/privacy">{t('nav.privacy')}</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
