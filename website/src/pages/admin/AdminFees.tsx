import { useEffect, useState, type FormEvent } from 'react';
import { useI18n } from '../../i18n/I18nProvider';
import { useAuth } from '../../auth/AuthProvider';
import { useFees } from '../../data/useFees';
import { useDoc } from '../../data/hooks';
import { refs, saveFees, saveFx } from '../../data/api';
import { Alert, Button, Card, Field, Input, PageHead } from '../../components/ui';
import { useToast } from '../../components/Toast';
import { numberRange, validate } from '../../lib/validation';
import { errorMessage } from '../../lib/errors';
import { settlementPreview } from '../../lib/pricing';
import { rupees } from '../../lib/format';

export default function AdminFees() {
  const { t } = useI18n();
  const { profile } = useAuth();
  const { fees, live } = useFees();
  const toast = useToast();
  const fx = useDoc(refs.fx(), (_, d) => d as { usdInr?: number; source?: string }, []);
  const [v, setV] = useState({ platformFeePercent: '', logisticsRsPerQtl: '', transportRsPerQtlPerKm: '' });
  const [rate, setRate] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  useEffect(() => setV({ platformFeePercent: String(fees.platformFeePercent), logisticsRsPerQtl: String(fees.logisticsRsPerQtl), transportRsPerQtlPerKm: String(fees.transportRsPerQtlPerKm) }), [fees]);
  useEffect(() => { if (fx.data?.usdInr) setRate(String(fx.data.usdInr)); }, [fx.data]);
  const preview = settlementPreview(2500, 100, { platformFeePercent: Number(v.platformFeePercent) || 0, logisticsRsPerQtl: Number(v.logisticsRsPerQtl) || 0, transportRsPerQtlPerKm: Number(v.transportRsPerQtlPerKm) || 0 });

  async function onSave(e: FormEvent) {
    e.preventDefault();
    const es = validate(v, { platformFeePercent: [numberRange(0, 20)], logisticsRsPerQtl: [numberRange(0, 1000)], transportRsPerQtlPerKm: [numberRange(0, 20)] }) as Record<string, string>;
    setErrors(es);
    if (Object.keys(es).length) return;
    setBusy(true);
    try {
      await saveFees({ platformFeePercent: Number(v.platformFeePercent), logisticsRsPerQtl: Number(v.logisticsRsPerQtl), transportRsPerQtlPerKm: Number(v.transportRsPerQtlPerKm) }, profile!.uid);
      toast(t('admin.feesSaved'), 'success');
    } catch (ex) { toast(errorMessage(ex, t), 'error'); }
    finally { setBusy(false); }
  }
  async function onSaveFx(e: FormEvent) {
    e.preventDefault();
    const n = Number(rate);
    if (!(n > 50 && n < 200)) { toast(t('err.range'), 'error'); return; }
    try { await saveFx(n, profile!.uid); toast(t('admin.fxSaved'), 'success'); } catch (ex) { toast(errorMessage(ex, t), 'error'); }
  }
  return (
    <div className="stack">
      <PageHead title={t('admin.fees')} subtitle={t('admin.feesSub')} />
      {!live && <Alert tone="info">{t('admin.feesDefault')}</Alert>}
      <div className="grid-2" style={{ alignItems: 'start' }}>
        <Card>
          <form onSubmit={onSave} noValidate className="stack">
            <Field label={t('admin.platformPct')} error={errors.platformFeePercent} hint={t('admin.platformHint')}>{(p) => <Input {...p} value={v.platformFeePercent} onChange={(e) => setV({ ...v, platformFeePercent: e.target.value })} inputMode="decimal" />}</Field>
            <Field label={t('admin.logisticsQtl')} error={errors.logisticsRsPerQtl} hint={t('admin.logisticsHint')}>{(p) => <Input {...p} value={v.logisticsRsPerQtl} onChange={(e) => setV({ ...v, logisticsRsPerQtl: e.target.value })} inputMode="decimal" />}</Field>
            <Field label={t('admin.transportKm')} error={errors.transportRsPerQtlPerKm} hint={t('admin.transportHint')}>{(p) => <Input {...p} value={v.transportRsPerQtlPerKm} onChange={(e) => setV({ ...v, transportRsPerQtlPerKm: e.target.value })} inputMode="decimal" />}</Field>
            <div className="form-actions"><Button type="submit" loading={busy}>{t('common.save')}</Button></div>
          </form>
        </Card>
        <div className="stack">
          <Card>
            <h3>{t('admin.feesPreview')}</h3>
            <p className="small muted">{t('admin.feesPreviewBody')}</p>
            <table className="table"><tbody>
              <tr><td>{t('settle.sale')}</td><td className="r num">{rupees(preview.sale)}</td></tr>
              <tr><td>{t('fees.platform')}</td><td className="r num">−{rupees(preview.fee)}</td></tr>
              <tr><td>{t('fees.logistics')}</td><td className="r num">−{rupees(preview.logistics)}</td></tr>
              <tr><td><strong>{t('settle.net')}</strong></td><td className="r num"><strong>{rupees(preview.net)}</strong></td></tr>
            </tbody></table>
          </Card>
          <Card>
            <form onSubmit={onSaveFx} className="stack">
              <Field label={t('admin.fx')} hint={fx.data?.source ? `${t('admin.fxSource')}: ${fx.data.source}` : t('admin.fxHint')}>{(p) => <Input {...p} value={rate} onChange={(e) => setRate(e.target.value)} inputMode="decimal" />}</Field>
              <div className="form-actions"><Button type="submit" variant="outline">{t('common.save')}</Button></div>
            </form>
          </Card>
        </div>
      </div>
    </div>
  );
}
