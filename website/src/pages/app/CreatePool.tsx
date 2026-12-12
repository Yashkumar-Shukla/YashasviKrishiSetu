import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useI18n } from '../../i18n/I18nProvider';
import { useAuth } from '../../auth/AuthProvider';
import { useAsync, useQuery, as } from '../../data/hooks';
import { createPool, placesNear, refs } from '../../data/api';
import type { Produce } from '../../data/types';
import { Alert, Badge, Button, Card, EmptyState, Field, Input, PageHead, Select, Skeleton } from '../../components/ui';
import { useMyLocation } from '../../components/useMyLocation';
import { useToast } from '../../components/Toast';
import { withDistance } from '../../lib/geo';
import { km, qty } from '../../lib/format';
import { errorMessage } from '../../lib/errors';

export default function CreatePool() {
  const { t, crop } = useI18n();
  const { profile } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const loc = useMyLocation();
  const produce = useQuery(refs.myProduce(profile!.uid), as<Produce>, [profile!.uid]);
  const listed = produce.data.filter((p) => p.status === 'listed');
  const [ownId, setOwnId] = useState(params.get('produce') ?? '');
  const own = listed.find((p) => p.id === ownId) ?? null;
  const cropSel = own?.crop ?? params.get('crop') ?? '';
  const gradeSel = own?.grade ?? params.get('grade') ?? '';
  const [selected, setSelected] = useState<string[]>((params.get('places') ?? '').split(',').filter(Boolean));
  const [radius, setRadius] = useState(50);
  const [center, setCenter] = useState('');
  const [region, setRegion] = useState([profile!.district, profile!.state].filter(Boolean).join(', '));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  // Pick a matching produce listing automatically when coming from the Nearby page.
  useEffect(() => {
    if (!ownId && listed.length) {
      const match = listed.find((p) => p.crop === params.get('crop') && p.grade === params.get('grade')) ?? (params.get('crop') ? null : listed[0]);
      if (match) setOwnId(match.id);
    }
  }, [listed, ownId, params]);

  const at = own ? { lat: own.lat, lng: own.lng } : loc.point;
  const farmers = useAsync(() => (cropSel ? placesNear('farmer', at, radius, profile!.uid) : Promise.resolve([])), [cropSel, radius, at.lat, at.lng]);
  const centres = useAsync(() => placesNear('collectionCenter', at, 100), [at.lat, at.lng]);
  const matching = useMemo(() => withDistance((farmers.data ?? []).filter((p) => p.crop === cropSel && p.grade === gradeSel), at, radius), [farmers.data, cropSel, gradeSel, at, radius]);
  const centreList = useMemo(() => withDistance(centres.data ?? [], at).slice(0, 15), [centres.data, at]);
  const chosen = matching.filter((p) => selected.includes(p.id));
  const total = (own?.quantityQtl ?? 0) + chosen.reduce((s, p) => s + (p.quantityQtl ?? 0), 0);

  async function onCreate() {
    if (!own) { setErr(t('pool.needOwn')); return; }
    if (!chosen.length) { setErr(t('pool.needOthers')); return; }
    setBusy(true); setErr('');
    try {
      const r = await createPool({ crop: own.crop, grade: own.grade, variety: own.variety, ownProduceId: own.id, placeIds: chosen.map((p) => p.id), lat: own.lat, lng: own.lng, region, collectionCenter: center || null });
      toast(t('pool.created', { id: r.lotId }), 'success');
      navigate(`/app/lots/${r.lotId}`);
    } catch (e) { setErr(errorMessage(e, t)); setBusy(false); }
  }

  return (
    <div className="stack">
      <PageHead title={t('pool.title')} subtitle={t('pool.sub')} />
      {err && <Alert tone="error">{err}</Alert>}
      <Card>
        <h2 style={{ fontSize: 'var(--fs-lg)' }}>1. {t('pool.step1')}</h2>
        {produce.loading ? <Skeleton /> : listed.length === 0 ? (
          <EmptyState icon="🌾" title={t('pool.noProduce')} action={<Link to="/app/produce?add=1" className="btn btn-primary">{t('dash.addProduce')}</Link>} />
        ) : (
          <Field label={t('pool.yourProduce')}>{(p) => (
            <Select {...p} value={ownId} onChange={(e) => { setOwnId(e.target.value); setSelected([]); }}>
              <option value="">{t('form.select')}</option>
              {listed.map((x) => <option key={x.id} value={x.id}>{crop(x.crop)} · {t('form.grade')} {x.grade} · {qty(x.quantityQtl)}{x.variety ? ` · ${x.variety}` : ''}</option>)}
            </Select>
          )}</Field>
        )}
      </Card>
      {own && (
        <Card>
          <div className="card-header">
            <h2 style={{ fontSize: 'var(--fs-lg)' }}>2. {t('pool.step2', { crop: crop(own.crop), grade: own.grade })}</h2>
            <Field label={t('nearby.radius')}>{(p) => <Select {...p} value={radius} onChange={(e) => setRadius(Number(e.target.value))}>{[10, 25, 50, 100].map((r) => <option key={r} value={r}>{r} km</option>)}</Select>}</Field>
          </div>
          {farmers.loading ? <Skeleton /> : matching.length === 0 ? <EmptyState icon="👨‍🌾" title={t('pool.noMatch')} body={t('pool.noMatchBody')} /> : (
            <div>
              {matching.map((p) => (
                <label key={p.id} className="list-item check" style={{ cursor: 'pointer' }}>
                  <input type="checkbox" checked={selected.includes(p.id)} onChange={() => setSelected((s) => (s.includes(p.id) ? s.filter((x) => x !== p.id) : [...s, p.id]))} />
                  <span className="meta"><span className="title">{p.name}</span> {p.sample && <Badge tone="demo">{t('common.sample')}</Badge>}<div className="xs muted">{p.address} · {qty(p.quantityQtl)}</div></span>
                  <span className="dist">{km(p.distanceKm)}</span>
                </label>
              ))}
            </div>
          )}
        </Card>
      )}
      {own && (
        <Card>
          <h2 style={{ fontSize: 'var(--fs-lg)' }}>3. {t('pool.step3')}</h2>
          <div className="form-grid">
            <Field label={t('pool.collection')} hint={t('pool.collectionHint')}>{(p) => (
              <Select {...p} value={center} onChange={(e) => setCenter(e.target.value)}>
                <option value="">{t('pool.decideLater')}</option>
                {centreList.map((c) => <option key={c.id} value={c.name}>{c.name} · {km(c.distanceKm)}</option>)}
              </Select>
            )}</Field>
            <Field label={t('pool.region')} hint={t('pool.regionHint')}>{(p) => <Input {...p} value={region} onChange={(e) => setRegion(e.target.value)} maxLength={80} />}</Field>
          </div>
          <div className="row-between" style={{ marginTop: 16 }}>
            <div className="small"><strong>{t('pool.summary', { n: chosen.length + 1, qty: qty(total) })}</strong><div className="xs muted">{t('pool.consentNote')}</div></div>
            <Button size="lg" onClick={onCreate} loading={busy} disabled={!chosen.length}>🤝 {t('pool.create')}</Button>
          </div>
        </Card>
      )}
    </div>
  );
}
