import { lazy, Suspense, useCallback, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useI18n } from '../../i18n/I18nProvider';
import { useAuth } from '../../auth/AuthProvider';
import { useAsync } from '../../data/hooks';
import { googlePlaces, placesNear } from '../../data/api';
import { useFees } from '../../data/useFees';
import type { Place } from '../../data/types';
import { Alert, Badge, Button, Card, EmptyState, ErrorState, Field, PageHead, Select, Skeleton, Tabs } from '../../components/ui';
import { useMyLocation } from '../../components/useMyLocation';
import { CROPS, GRADES, type PlaceType } from '../../lib/constants';
import { directionsUrl, withDistance } from '../../lib/geo';
import { transportPerQtl } from '../../lib/pricing';
import { km, qty, rupees } from '../../lib/format';
import { errorMessage } from '../../lib/errors';

const MapView = lazy(() => import('../../components/MapView'));
const COLORS: Record<PlaceType, string> = { farmer: '#2F5A2A', testingCenter: '#175CD3', collectionCenter: '#B98A2E', logistics: '#C8502A' };
const ICONS: Record<PlaceType, string> = { farmer: '👨‍🌾', testingCenter: '🔬', collectionCenter: '🏬', logistics: '🚚' };

export default function Nearby() {
  const { t, crop } = useI18n();
  const { profile } = useAuth();
  const navigate = useNavigate();
  const isFarmer = profile?.role === 'farmer' || profile?.role === 'admin';
  const types: PlaceType[] = isFarmer ? ['farmer', 'testingCenter', 'collectionCenter', 'logistics'] : ['testingCenter', 'collectionCenter', 'logistics'];
  const [type, setType] = useState<PlaceType>(types[0]);
  const [radius, setRadius] = useState(50);
  const [cropF, setCropF] = useState(profile?.crops?.[0] ?? '');
  const [gradeF, setGradeF] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [google, setGoogle] = useState<{ loading: boolean; places: Place[]; note: string }>({ loading: false, places: [], note: '' });
  const loc = useMyLocation();
  const { fees } = useFees();

  const res = useAsync(() => placesNear(type, loc.point, radius, profile?.uid), [type, radius, loc.point.lat, loc.point.lng]);
  const items = useMemo(() => {
    let xs = withDistance([...(res.data ?? []), ...(type === 'farmer' ? [] : google.places)], loc.point, radius);
    if (type === 'farmer') {
      if (cropF) xs = xs.filter((p) => p.crop === cropF);
      if (gradeF) xs = xs.filter((p) => p.grade === gradeF);
    }
    return xs;
  }, [res.data, google.places, loc.point, radius, type, cropF, gradeF]);
  const markers = useMemo(() => items.map((p) => ({ id: p.id, lat: p.lat, lng: p.lng, label: `${p.name} · ${km(p.distanceKm)}`, color: COLORS[p.type] })), [items]);
  const onSelect = useCallback((id: string) => document.getElementById(`place-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), []);

  async function loadGoogle() {
    setGoogle({ loading: true, places: [], note: '' });
    try {
      const r = await googlePlaces(type, loc.point, radius);
      setGoogle({ loading: false, places: r.places.map((p) => ({ ...p, source: 'google' as const })), note: r.configured ? (r.places.length ? '' : t('nearby.googleNone')) : t('nearby.googleOff') });
    } catch (e) { setGoogle({ loading: false, places: [], note: errorMessage(e, t) }); }
  }

  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const selectedItems = items.filter((p) => selected.includes(p.id));
  const canPool = type === 'farmer' && selectedItems.length > 0 && cropF && new Set(selectedItems.map((p) => p.grade)).size === 1;

  return (
    <div className="stack">
      <PageHead title={t('nearby.title')} subtitle={t('nearby.sub')} />
      <Card className="card-tight">
        <div className="row-between">
          <span className="small">📍 <strong>{loc.source === 'gps' ? t('loc.gps') : loc.source === 'profile' ? t('loc.profile') : t('loc.default')}</strong> <span className="muted">({loc.point.lat.toFixed(3)}, {loc.point.lng.toFixed(3)})</span></span>
          <Button variant="outline" size="sm" onClick={loc.locate} loading={loc.status === 'locating'}>{t('loc.useMy')}</Button>
        </div>
        {loc.status === 'denied' && <div style={{ marginTop: 8 }}><Alert tone="warning">{t('loc.denied')}</Alert></div>}
        {loc.source === 'default' && loc.status === 'idle' && <div style={{ marginTop: 8 }}><Alert tone="info">{t('nearby.defaultLoc')}</Alert></div>}
      </Card>
      <Tabs label={t('nearby.title')} value={type} onChange={(v) => { setType(v); setSelected([]); setGoogle({ loading: false, places: [], note: '' }); }}
        tabs={types.map((ty) => ({ id: ty, label: `${ICONS[ty]} ${t(`place.${ty}`)}` }))} />
      <div className="form-grid">
        <Field label={t('nearby.radius')}>{(p) => <Select {...p} value={radius} onChange={(e) => setRadius(Number(e.target.value))}>{[10, 25, 50, 100, 200].map((r) => <option key={r} value={r}>{r} km</option>)}</Select>}</Field>
        {type === 'farmer' && <>
          <Field label={t('form.crop')}>{(p) => <Select {...p} value={cropF} onChange={(e) => { setCropF(e.target.value); setSelected([]); }}><option value="">{t('common.all')}</option>{CROPS.map((c) => <option key={c} value={c}>{crop(c)}</option>)}</Select>}</Field>
          <Field label={t('form.grade')}>{(p) => <Select {...p} value={gradeF} onChange={(e) => { setGradeF(e.target.value); setSelected([]); }}><option value="">{t('common.all')}</option>{GRADES.map((g) => <option key={g}>{g}</option>)}</Select>}</Field>
        </>}
      </div>
      <div className="grid-2" style={{ alignItems: 'start' }}>
        <Suspense fallback={<div className="map skeleton" />}>
          <MapView center={loc.point} markers={markers} radiusKm={radius} onSelect={onSelect} ariaLabel={t('nearby.map')} />
        </Suspense>
        <Card className="card-tight">
          <div className="row-between" style={{ marginBottom: 8 }}>
            <strong>{t('nearby.found', { n: items.length })}</strong>
            {type !== 'farmer' && <Button variant="ghost" size="sm" onClick={loadGoogle} loading={google.loading}>🔎 {t('nearby.google')}</Button>}
          </div>
          {google.note && <div style={{ marginBottom: 8 }}><Alert tone="info">{google.note}</Alert></div>}
          {res.loading ? <Skeleton lines={5} /> : res.error ? <ErrorState error={res.error} onRetry={res.reload} /> : items.length === 0 ? (
            <EmptyState icon={ICONS[type]} title={t('nearby.none')} body={t(type === 'farmer' ? 'nearby.noneFarmer' : 'nearby.nonePartner')} />
          ) : (
            <div style={{ maxHeight: 520, overflowY: 'auto' }}>
              {items.map((p) => (
                <div key={p.id} id={`place-${p.id}`} className="list-item">
                  {type === 'farmer' && <input type="checkbox" aria-label={t('nearby.select', { name: p.name })} checked={selected.includes(p.id)} onChange={() => toggle(p.id)} style={{ width: 20, height: 20, marginTop: 4, accentColor: 'var(--green-700)' }} />}
                  <div className="meta">
                    <div className="title">{p.name} {p.sample && <Badge tone="demo">{t('common.sample')}</Badge>} {p.source === 'google' && <Badge tone="blue">Google</Badge>}</div>
                    <div className="xs muted">{p.address}</div>
                    {type === 'farmer' && <div className="small">{crop(p.crop ?? '')} · {t('form.grade')} {p.grade} · {qty(p.quantityQtl)}</div>}
                    {!!p.services?.length && <div className="xs" style={{ marginTop: 4 }}>{p.services.join(' · ')}</div>}
                    {p.capacity && <div className="xs muted">{t('nearby.capacity')}: {p.capacity}</div>}
                    {type === 'logistics' && <div className="xs">{p.ratePerKm ? `₹${p.ratePerKm}/km · ` : ''}{t('nearby.estTransport')}: <strong>{rupees(transportPerQtl(p.distanceKm, fees))}</strong>/qtl</div>}
                    <div className="row" style={{ marginTop: 6, gap: 6 }}>
                      {p.phone && <a className="btn btn-outline btn-sm" href={`tel:${p.phone}`}>📞 {t('nearby.call')}</a>}
                      <a className="btn btn-ghost btn-sm" href={p.mapsUrl ?? directionsUrl(p)} target="_blank" rel="noopener noreferrer">🧭 {t('nearby.directions')}</a>
                    </div>
                  </div>
                  <span className="dist">{km(p.distanceKm)}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
      {type === 'farmer' && selected.length > 0 && (
        <Card className="card-tight" style={{ position: 'sticky', bottom: 72, zIndex: 5, borderColor: 'var(--green-600)' }}>
          <div className="row-between">
            <span><strong>{t('nearby.selected', { n: selectedItems.length })}</strong> · {qty(selectedItems.reduce((s, p) => s + (p.quantityQtl ?? 0), 0))}
              {!canPool && <span className="small" style={{ color: 'var(--warning-600)' }}> · {t('nearby.sameCropGrade')}</span>}</span>
            <Button disabled={!canPool} onClick={() => navigate(`/app/pools/new?crop=${encodeURIComponent(cropF)}&grade=${selectedItems[0]?.grade ?? ''}&places=${selected.join(',')}`)}>🤝 {t('dash.createPool')}</Button>
          </div>
        </Card>
      )}
    </div>
  );
}
