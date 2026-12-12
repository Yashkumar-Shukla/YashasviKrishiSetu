import { useMemo, useState, type FormEvent } from 'react';
import { useI18n } from '../../i18n/I18nProvider';
import { useAuth } from '../../auth/AuthProvider';
import { useQuery, as } from '../../data/hooks';
import { addRequirement, deleteRequirement, refs } from '../../data/api';
import type { Requirement } from '../../data/types';
import { Alert, Badge, Button, Card, EmptyState, ErrorState, Field, Input, Modal, PageHead, Select, Skeleton } from '../../components/ui';
import { useToast } from '../../components/Toast';
import { CROPS, GRADES, type Grade } from '../../lib/constants';
import { dateStr, qty, rupees } from '../../lib/format';
import { numberRange, required, validate } from '../../lib/validation';
import { errorMessage } from '../../lib/errors';

export default function Requirements() {
  const { t, crop, lang } = useI18n();
  const { profile } = useAuth();
  const isTrader = profile!.role === 'buyer' || profile!.role === 'exporter';
  const reqs = useQuery(refs.requirements(), as<Requirement>, []);
  const [cropF, setCropF] = useState(profile!.role === 'farmer' ? '' : '');
  const [adding, setAdding] = useState(false);
  const toast = useToast();
  const list = useMemo(() => reqs.data.filter((r) => !cropF || r.crop === cropF), [reqs.data, cropF]);
  async function onDelete(id: string) {
    if (!window.confirm(t('req.confirmDelete'))) return;
    try { await deleteRequirement(id); toast(t('req.deleted'), 'success'); } catch (e) { toast(errorMessage(e, t), 'error'); }
  }
  return (
    <div className="stack">
      <PageHead title={t('nav.requirements')} subtitle={t(isTrader ? 'req.subTrader' : 'req.subFarmer')} actions={isTrader && <Button onClick={() => setAdding(true)}>➕ {t('req.post')}</Button>} />
      <Field label={t('form.crop')}>{(p) => <Select {...p} value={cropF} onChange={(e) => setCropF(e.target.value)} style={{ maxWidth: 280 }}><option value="">{t('common.all')}</option>{CROPS.map((c) => <option key={c} value={c}>{crop(c)}</option>)}</Select>}</Field>
      {reqs.loading ? <Card><Skeleton /></Card> : reqs.error ? <Card><ErrorState error={reqs.error} /></Card> : list.length === 0 ? (
        <Card><EmptyState icon="📋" title={t('req.empty')} body={isTrader ? t('req.emptyTrader') : t('req.emptyFarmer')} /></Card>
      ) : (
        <div className="grid-3">
          {list.map((r) => (
            <Card key={r.id} className="card-tight">
              <div className="row-between"><strong>{crop(r.crop)} · {t('form.grade')} {r.grade}</strong>{r.buyerUid === profile!.uid && <Badge tone="green">{t('req.yours')}</Badge>}</div>
              <div className="stat-value" style={{ fontSize: 'var(--fs-xl)', marginTop: 6 }}>{qty(r.quantityQtl)}</div>
              <div className="small">{r.buyerName}</div>
              <div className="small muted">📍 {r.deliveryLocation}</div>
              <div className="small">{t('req.target')}: <strong>{r.targetPrice ? rupees(r.targetPrice) : t('req.negotiable')}</strong></div>
              <div className="row-between" style={{ marginTop: 8 }}>
                <span className="xs muted">{dateStr(r.postedAt, lang)}</span>
                {(r.buyerUid === profile!.uid || profile!.role === 'admin') && <Button variant="danger" size="sm" onClick={() => onDelete(r.id)}>{t('common.remove')}</Button>}
              </div>
            </Card>
          ))}
        </div>
      )}
      {adding && <AddRequirement onClose={() => setAdding(false)} />}
    </div>
  );
}

function AddRequirement({ onClose }: { onClose: () => void }) {
  const { t, crop } = useI18n();
  const { profile } = useAuth();
  const toast = useToast();
  const [v, setV] = useState({ crop: 'Wheat', grade: 'A' as Grade, quantityQtl: '', deliveryLocation: [profile!.district, profile!.state].filter(Boolean).join(', '), targetPrice: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV({ ...v, [k]: e.target.value });
  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const es = validate(v, { quantityQtl: [numberRange(1, 1000000)], deliveryLocation: [required], targetPrice: [(x: string) => (x.trim() ? numberRange(1, 99999)(x) : null)] }) as Record<string, string>;
    setErrors(es);
    if (Object.keys(es).length) return;
    setBusy(true);
    try {
      await addRequirement(profile!, { crop: v.crop, grade: v.grade, quantityQtl: Number(v.quantityQtl), deliveryLocation: v.deliveryLocation, targetPrice: v.targetPrice ? Number(v.targetPrice) : null });
      toast(t('req.posted'), 'success'); onClose();
    } catch (ex) { setErr(errorMessage(ex, t)); setBusy(false); }
  }
  return (
    <Modal title={t('req.post')} onClose={onClose}>
      <form onSubmit={onSubmit} noValidate className="stack">
        {err && <Alert tone="error">{err}</Alert>}
        <div className="form-grid">
          <Field label={t('form.crop')}>{(p) => <Select {...p} value={v.crop} onChange={set('crop')}>{CROPS.map((c) => <option key={c} value={c}>{crop(c)}</option>)}</Select>}</Field>
          <Field label={t('form.grade')}>{(p) => <Select {...p} value={v.grade} onChange={set('grade')}>{GRADES.map((g) => <option key={g}>{g}</option>)}</Select>}</Field>
          <Field label={t('form.quantityQtl')} error={errors.quantityQtl}>{(p) => <Input {...p} value={v.quantityQtl} onChange={set('quantityQtl')} inputMode="decimal" />}</Field>
          <Field label={`${t('req.target')} (${t('common.optional')})`} error={errors.targetPrice}>{(p) => <Input {...p} value={v.targetPrice} onChange={set('targetPrice')} inputMode="numeric" />}</Field>
        </div>
        <Field label={t('req.delivery')} error={errors.deliveryLocation}>{(p) => <Input {...p} value={v.deliveryLocation} onChange={set('deliveryLocation')} maxLength={120} />}</Field>
        <div className="form-actions"><Button variant="ghost" onClick={onClose}>{t('common.cancel')}</Button><Button type="submit" loading={busy}>{t('req.post')}</Button></div>
      </form>
    </Modal>
  );
}
