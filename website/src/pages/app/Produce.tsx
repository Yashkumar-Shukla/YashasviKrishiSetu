import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useI18n } from '../../i18n/I18nProvider';
import { useAuth } from '../../auth/AuthProvider';
import { useQuery, as } from '../../data/hooks';
import { addProduce, refs, removeProduce } from '../../data/api';
import type { Produce } from '../../data/types';
import { Alert, Badge, Button, Card, EmptyState, ErrorState, Field, Input, Modal, PageHead, Select, Skeleton } from '../../components/ui';
import { useToast } from '../../components/Toast';
import { useMyLocation } from '../../components/useMyLocation';
import { CROPS, GRADES, type Grade } from '../../lib/constants';
import { dateStr, qty, rupees } from '../../lib/format';
import { numberRange, required, validate } from '../../lib/validation';
import { errorMessage } from '../../lib/errors';

export default function ProducePage() {
  const { t, crop, lang } = useI18n();
  const { profile } = useAuth();
  const [params, setParams] = useSearchParams();
  const list = useQuery(refs.myProduce(profile!.uid), as<Produce>, [profile!.uid]);
  const toast = useToast();
  const [removing, setRemoving] = useState<string | null>(null);
  const adding = params.get('add') === '1';

  async function onRemove(p: Produce) {
    if (!window.confirm(t('produce.confirmRemove'))) return;
    setRemoving(p.id);
    try { await removeProduce(p.id); toast(t('produce.removed'), 'success'); }
    catch (e) { toast(errorMessage(e, t), 'error'); }
    finally { setRemoving(null); }
  }

  return (
    <div className="stack">
      <PageHead title={t('nav.produce')} subtitle={t('produce.sub')} actions={<Button onClick={() => setParams({ add: '1' })}>➕ {t('dash.addProduce')}</Button>} />
      {list.loading ? <Card><Skeleton lines={5} /></Card> : list.error ? <Card><ErrorState error={list.error} /></Card>
        : list.data.length === 0 ? (
          <Card><EmptyState icon="🌾" title={t('produce.empty')} body={t('produce.emptyBody')} action={<Button onClick={() => setParams({ add: '1' })}>{t('dash.addProduce')}</Button>} /></Card>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>{t('form.crop')}</th><th>{t('form.grade')}</th><th className="r">{t('form.quantity')}</th><th className="r">{t('form.expectedPrice')}</th><th>{t('produce.status')}</th><th>{t('produce.added')}</th><th><span className="sr-only">{t('common.actions')}</span></th></tr></thead>
              <tbody>
                {list.data.map((p) => (
                  <tr key={p.id}>
                    <td><strong>{crop(p.crop)}</strong><div className="xs muted">{p.variety || '—'} · {p.harvestYear} · {p.moisturePct}% {t('form.moistureShort')}</div></td>
                    <td>{p.grade} {p.labVerified ? <Badge tone="green">✓ {t('produce.labVerified')}</Badge> : <Badge>{t('produce.selfDeclared')}</Badge>}</td>
                    <td className="r num">{qty(p.quantityQtl)}</td>
                    <td className="r num">{p.expectedPrice ? rupees(p.expectedPrice) : '—'}</td>
                    <td><Badge tone={p.status === 'listed' ? 'green' : p.status === 'pooled' ? 'gold' : 'blue'}>{t(`produce.st.${p.status}`)}</Badge>{p.lotId && <div className="xs"><Link to={`/app/lots/${p.lotId}`}>{p.lotId}</Link></div>}</td>
                    <td className="small nowrap">{dateStr(p.createdAt, lang)}</td>
                    <td className="r nowrap">
                      {p.status === 'listed' && <>
                        <Link to={`/app/pools/new?produce=${p.id}`} className="btn btn-outline btn-sm">{t('dash.createPool')}</Link>{' '}
                        <Button variant="danger" size="sm" loading={removing === p.id} onClick={() => onRemove(p)}>{t('common.remove')}</Button>
                      </>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      {adding && <AddProduceModal onClose={() => setParams({})} />}
    </div>
  );
}

function AddProduceModal({ onClose }: { onClose: () => void }) {
  const { t, crop } = useI18n();
  const { profile } = useAuth();
  const toast = useToast();
  const loc = useMyLocation();
  const year = new Date().getFullYear();
  const [v, setV] = useState({
    crop: profile!.crops[0] ?? 'Wheat', variety: '', quantityQtl: '', harvestYear: String(year), moisturePct: '12', grade: 'A' as Grade, expectedPrice: '', village: profile!.village,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV({ ...v, [k]: e.target.value });

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const es = validate(v, {
      crop: [required], quantityQtl: [numberRange(0.5, 100000)], harvestYear: [numberRange(year - 3, year + 1)],
      moisturePct: [numberRange(0, 60)], expectedPrice: [(x: string) => (x.trim() === '' ? null : numberRange(1, 99999)(x))],
    }) as Record<string, string>;
    setErrors(es);
    if (Object.keys(es).length) return;
    setBusy(true); setErr('');
    try {
      await addProduce(profile!, {
        crop: v.crop, variety: v.variety, quantityQtl: Number(v.quantityQtl), harvestYear: Number(v.harvestYear),
        moisturePct: Number(v.moisturePct), grade: v.grade, expectedPrice: v.expectedPrice ? Number(v.expectedPrice) : null,
        lat: loc.point.lat, lng: loc.point.lng, village: v.village,
      });
      toast(t('produce.added_ok'), 'success');
      onClose();
    } catch (ex) { setErr(errorMessage(ex, t)); setBusy(false); }
  }

  return (
    <Modal title={t('dash.addProduce')} onClose={onClose}>
      <form onSubmit={onSubmit} noValidate className="stack">
        {err && <Alert tone="error">{err}</Alert>}
        <div className="form-grid">
          <Field label={t('form.crop')} error={errors.crop}>{(p) => <Select {...p} value={v.crop} onChange={set('crop')}>{CROPS.map((c) => <option key={c} value={c}>{crop(c)}</option>)}</Select>}</Field>
          <Field label={t('form.variety')}>{(p) => <Input {...p} value={v.variety} onChange={set('variety')} placeholder="HD-2967, 1121…" maxLength={60} />}</Field>
          <Field label={t('form.quantityQtl')} error={errors.quantityQtl}>{(p) => <Input {...p} value={v.quantityQtl} onChange={set('quantityQtl')} inputMode="decimal" />}</Field>
          <Field label={t('form.grade')} hint={t('produce.gradeHint')}>{(p) => <Select {...p} value={v.grade} onChange={set('grade')}>{GRADES.map((g) => <option key={g}>{g}</option>)}</Select>}</Field>
          <Field label={t('form.harvestYear')} error={errors.harvestYear}>{(p) => <Input {...p} value={v.harvestYear} onChange={set('harvestYear')} inputMode="numeric" />}</Field>
          <Field label={t('form.moisture')} error={errors.moisturePct}>{(p) => <Input {...p} value={v.moisturePct} onChange={set('moisturePct')} inputMode="decimal" />}</Field>
          <Field label={`${t('form.expectedPrice')} (${t('common.optional')})`} error={errors.expectedPrice}>{(p) => <Input {...p} value={v.expectedPrice} onChange={set('expectedPrice')} inputMode="numeric" />}</Field>
          <Field label={t('form.village')}>{(p) => <Input {...p} value={v.village} onChange={set('village')} maxLength={80} />}</Field>
        </div>
        <div className="row-between small">
          <span className="muted">📍 {loc.source === 'default' ? t('loc.default') : t(loc.source === 'gps' ? 'loc.gps' : 'loc.profile')}</span>
          <Button variant="outline" size="sm" onClick={loc.locate} loading={loc.status === 'locating'}>{t('loc.useMy')}</Button>
        </div>
        {loc.source === 'default' && <Alert tone="warning">{t('produce.locWarn')}</Alert>}
        {profile!.consentPooling !== false && <p className="xs muted">{t('produce.visibility')}</p>}
        <div className="form-actions"><Button variant="ghost" onClick={onClose}>{t('common.cancel')}</Button><Button type="submit" loading={busy}>{t('common.save')}</Button></div>
      </form>
    </Modal>
  );
}
