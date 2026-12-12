import { useState, type FormEvent } from 'react';
import { useI18n } from '../../i18n/I18nProvider';
import { useQuery, as } from '../../data/hooks';
import { deletePartner, refs, savePartner } from '../../data/api';
import type { Place } from '../../data/types';
import { Alert, Badge, Button, Card, EmptyState, ErrorState, Field, Input, Modal, PageHead, Skeleton, Tabs } from '../../components/ui';
import { useToast } from '../../components/Toast';
import { PARTNER_TYPES, type PlaceType } from '../../lib/constants';
import { inIndia } from '../../lib/geo';
import { name as nameRule, required, validate } from '../../lib/validation';
import { errorMessage } from '../../lib/errors';

export default function AdminPartners() {
  const { t } = useI18n();
  const [type, setType] = useState<PlaceType>('testingCenter');
  const list = useQuery(refs.partners(type), as<Place>, [type]);
  const [editing, setEditing] = useState<Place | 'new' | null>(null);
  const toast = useToast();
  async function onDelete(p: Place) {
    if (!window.confirm(t('admin.confirmDelete', { name: p.name }))) return;
    try { await deletePartner(p.id); toast(t('admin.deleted'), 'success'); } catch (e) { toast(errorMessage(e, t), 'error'); }
  }
  return (
    <div className="stack">
      <PageHead title={t('admin.partners')} subtitle={t('admin.partnersSub')} actions={<Button onClick={() => setEditing('new')}>➕ {t('admin.addPartner')}</Button>} />
      <Tabs label={t('admin.partners')} value={type} onChange={setType} tabs={PARTNER_TYPES.map((p) => ({ id: p, label: t(`place.${p}`) }))} />
      {list.loading ? <Card><Skeleton /></Card> : list.error ? <Card><ErrorState error={list.error} /></Card> : list.data.length === 0 ? <Card><EmptyState icon="📍" title={t('admin.noPartners')} body={t('admin.noPartnersBody')} /></Card> : (
        <div className="table-wrap"><table className="table">
          <thead><tr><th>{t('form.name')}</th><th>{t('admin.address')}</th><th>{t('admin.phone')}</th><th>{t('admin.services')}</th><th>{t('admin.status')}</th><th /></tr></thead>
          <tbody>{list.data.map((p) => (
            <tr key={p.id}>
              <td><strong>{p.name}</strong> {p.sample && <Badge tone="demo">{t('common.sample')}</Badge>}<div className="xs muted">{p.lat?.toFixed(4)}, {p.lng?.toFixed(4)}</div></td>
              <td className="small">{p.address}</td><td className="small nowrap">{p.phone}</td><td className="xs">{(p.services ?? []).join(', ')}{p.capacity ? ` · ${p.capacity}` : ''}{p.ratePerKm ? ` · ₹${p.ratePerKm}/km` : ''}</td>
              <td>{p.active === false ? <Badge tone="red">{t('admin.inactive')}</Badge> : <Badge tone="green">{t('admin.active')}</Badge>}</td>
              <td className="r nowrap"><Button size="sm" variant="outline" onClick={() => setEditing(p)}>{t('common.edit')}</Button> <Button size="sm" variant="danger" onClick={() => onDelete(p)}>{t('common.remove')}</Button></td>
            </tr>))}
          </tbody></table></div>
      )}
      {editing && <PartnerForm type={type} place={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function PartnerForm({ type, place, onClose }: { type: PlaceType; place: Place | null; onClose: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const [v, setV] = useState({
    name: place?.name ?? '', address: place?.address ?? '', phone: place?.phone ?? '', lat: place ? String(place.lat) : '', lng: place ? String(place.lng) : '',
    services: (place?.services ?? []).join(', '), capacity: place?.capacity ?? '', ratePerKm: place?.ratePerKm ? String(place.ratePerKm) : '', active: place?.active !== false,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV({ ...v, [k]: e.target.value });
  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const es = validate(v, { name: [nameRule], address: [required] }) as Record<string, string>;
    if (!inIndia({ lat: Number(v.lat), lng: Number(v.lng) })) es.lat = 'err.latlng';
    setErrors(es);
    if (Object.keys(es).length) return;
    setBusy(true);
    try {
      await savePartner({ type, name: v.name, address: v.address, phone: v.phone, lat: Number(v.lat), lng: Number(v.lng), services: v.services.split(','), capacity: v.capacity, ratePerKm: v.ratePerKm ? Number(v.ratePerKm) : undefined, active: v.active }, place?.id);
      toast(t('admin.saved'), 'success'); onClose();
    } catch (ex) { setErr(errorMessage(ex, t)); setBusy(false); }
  }
  function here() {
    navigator.geolocation?.getCurrentPosition((p) => setV((x) => ({ ...x, lat: p.coords.latitude.toFixed(6), lng: p.coords.longitude.toFixed(6) })));
  }
  return (
    <Modal title={place ? t('common.edit') : t('admin.addPartner')} onClose={onClose}>
      <form onSubmit={onSubmit} noValidate className="stack">
        {err && <Alert tone="error">{err}</Alert>}
        <Field label={t('form.name')} error={errors.name}>{(p) => <Input {...p} value={v.name} onChange={set('name')} maxLength={120} />}</Field>
        <Field label={t('admin.address')} error={errors.address}>{(p) => <Input {...p} value={v.address} onChange={set('address')} maxLength={200} />}</Field>
        <div className="form-grid">
          <Field label={t('admin.phone')}>{(p) => <Input {...p} value={v.phone} onChange={set('phone')} maxLength={20} />}</Field>
          <Field label="Latitude" error={errors.lat}>{(p) => <Input {...p} value={v.lat} onChange={set('lat')} inputMode="decimal" />}</Field>
          <Field label="Longitude">{(p) => <Input {...p} value={v.lng} onChange={set('lng')} inputMode="decimal" />}</Field>
        </div>
        <Button variant="ghost" size="sm" onClick={here}>📍 {t('admin.useHere')}</Button>
        <Field label={t('admin.services')} hint={t('admin.servicesHint')}>{(p) => <Input {...p} value={v.services} onChange={set('services')} />}</Field>
        <div className="form-grid">
          <Field label={t('nearby.capacity')}>{(p) => <Input {...p} value={v.capacity} onChange={set('capacity')} maxLength={60} />}</Field>
          {type === 'logistics' && <Field label="₹ / km">{(p) => <Input {...p} value={v.ratePerKm} onChange={set('ratePerKm')} inputMode="decimal" />}</Field>}
        </div>
        <label className="check"><input type="checkbox" checked={v.active} onChange={(e) => setV({ ...v, active: e.target.checked })} /><span>{t('admin.active')}</span></label>
        <div className="form-actions"><Button variant="ghost" onClick={onClose}>{t('common.cancel')}</Button><Button type="submit" loading={busy}>{t('common.save')}</Button></div>
      </form>
    </Modal>
  );
}
