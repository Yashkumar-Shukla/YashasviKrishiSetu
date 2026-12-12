import { useState, type FormEvent } from 'react';
import { useI18n } from '../../i18n/I18nProvider';
import { useQuery, as } from '../../data/hooks';
import { deleteExportPrice, refs, saveExportPrice } from '../../data/api';
import type { ExportPrice } from '../../data/types';
import { Alert, Button, Card, DemoBadge, EmptyState, ErrorState, Field, Input, Modal, PageHead, Select, Skeleton } from '../../components/ui';
import { useToast } from '../../components/Toast';
import { CROPS } from '../../lib/constants';
import { numberRange, required, validate } from '../../lib/validation';
import { errorMessage } from '../../lib/errors';

export default function AdminExportPrices() {
  const { t, crop } = useI18n();
  const list = useQuery(refs.exportPrices(), as<ExportPrice>, []);
  const [editing, setEditing] = useState<ExportPrice | 'new' | null>(null);
  const toast = useToast();
  return (
    <div className="stack">
      <PageHead title={t('admin.exportPrices')} subtitle={t('admin.exportSub')} actions={<Button onClick={() => setEditing('new')}>➕ {t('admin.addPrice')}</Button>} />
      <Alert tone="info">{t('admin.exportInfo')}</Alert>
      {list.loading ? <Card><Skeleton /></Card> : list.error ? <Card><ErrorState error={list.error} /></Card> : list.data.length === 0 ? <Card><EmptyState icon="🚢" title={t('export.noPrices')} /></Card> : (
        <div className="table-wrap"><table className="table">
          <thead><tr><th>{t('form.crop')}</th><th>{t('admin.product')}</th><th>{t('admin.destination')}</th><th className="r">FOB $/MT</th><th>{t('settle.date')}</th><th>{t('admin.source')}</th><th /></tr></thead>
          <tbody>{list.data.map((p) => (
            <tr key={p.id}>
              <td>{crop(p.commodity)}</td><td><strong>{p.product}</strong>{p.note && <div className="xs muted">{p.note}</div>}</td><td>{p.destination}</td>
              <td className="r num">{p.fobUsdPerMt}</td><td className="small">{p.priceDate}</td><td>{p.demo ? <DemoBadge /> : p.source}</td>
              <td className="r nowrap"><Button size="sm" variant="outline" onClick={() => setEditing(p)}>{t('common.edit')}</Button> <Button size="sm" variant="danger" onClick={async () => { if (window.confirm(t('admin.confirmDelete', { name: p.product }))) { try { await deleteExportPrice(p.id); toast(t('admin.deleted'), 'success'); } catch (e) { toast(errorMessage(e, t), 'error'); } } }}>{t('common.remove')}</Button></td>
            </tr>))}
          </tbody></table></div>
      )}
      {editing && <PriceForm price={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function PriceForm({ price, onClose }: { price: ExportPrice | null; onClose: () => void }) {
  const { t, crop } = useI18n();
  const toast = useToast();
  const [v, setV] = useState({ commodity: price?.commodity ?? 'Paddy (Basmati)', product: price?.product ?? '', destination: price?.destination ?? '', fobUsdPerMt: price ? String(price.fobUsdPerMt) : '', priceDate: price?.priceDate ?? new Date().toISOString().slice(0, 10), source: price?.source ?? '', note: price?.note ?? '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV({ ...v, [k]: e.target.value });
  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const es = validate(v, { product: [required], destination: [required], fobUsdPerMt: [numberRange(1, 20000)], source: [required], priceDate: [required] }) as Record<string, string>;
    setErrors(es);
    if (Object.keys(es).length) return;
    setBusy(true);
    try { await saveExportPrice({ ...v, fobUsdPerMt: Number(v.fobUsdPerMt) }, price?.id); toast(t('admin.saved'), 'success'); onClose(); }
    catch (ex) { setErr(errorMessage(ex, t)); setBusy(false); }
  }
  return (
    <Modal title={price ? t('common.edit') : t('admin.addPrice')} onClose={onClose}>
      <form onSubmit={onSubmit} noValidate className="stack">
        {err && <Alert tone="error">{err}</Alert>}
        <Field label={t('form.crop')}>{(p) => <Select {...p} value={v.commodity} onChange={set('commodity')}>{CROPS.map((c) => <option key={c} value={c}>{crop(c)}</option>)}</Select>}</Field>
        <Field label={t('admin.product')} error={errors.product}>{(p) => <Input {...p} value={v.product} onChange={set('product')} placeholder="Basmati rice 1121 (steam)" />}</Field>
        <div className="form-grid">
          <Field label={t('admin.destination')} error={errors.destination}>{(p) => <Input {...p} value={v.destination} onChange={set('destination')} />}</Field>
          <Field label="FOB US$ / MT" error={errors.fobUsdPerMt}>{(p) => <Input {...p} value={v.fobUsdPerMt} onChange={set('fobUsdPerMt')} inputMode="decimal" />}</Field>
          <Field label={t('settle.date')} error={errors.priceDate}>{(p) => <Input {...p} type="date" value={v.priceDate} onChange={set('priceDate')} />}</Field>
          <Field label={t('admin.source')} error={errors.source} hint="APEDA, DGCIS, exporter quote">{(p) => <Input {...p} value={v.source} onChange={set('source')} />}</Field>
        </div>
        <Field label={t('admin.note')}>{(p) => <Input {...p} value={v.note} onChange={set('note')} maxLength={300} />}</Field>
        <div className="form-actions"><Button variant="ghost" onClick={onClose}>{t('common.cancel')}</Button><Button type="submit" loading={busy}>{t('common.save')}</Button></div>
      </form>
    </Modal>
  );
}
