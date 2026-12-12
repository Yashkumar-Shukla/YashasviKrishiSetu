import { useMemo, useState } from 'react';
import { useI18n } from '../../i18n/I18nProvider';
import { useAsync, useDoc } from '../../data/hooks';
import { exportPricesFor, mandiHistory, refs } from '../../data/api';
import { useFees } from '../../data/useFees';
import { Alert, Badge, Button, Card, DemoBadge, EmptyState, ErrorState, Field, Input, PageHead, Select, Skeleton, Stat } from '../../components/ui';
import { useMyLocation } from '../../components/useMyLocation';
import { CROPS } from '../../lib/constants';
import { latestByMarket, sortRows } from '../../lib/mandi';
import { EXPORT_DEFAULT_COSTS, exportFarmGate } from '../../lib/pricing';
import { km, rupees } from '../../lib/format';

export default function ExportCompare() {
  const { t, crop } = useI18n();
  const [commodity, setCommodity] = useState('Paddy (Basmati)');
  const [radius, setRadius] = useState(150);
  const [costs, setCosts] = useState(EXPORT_DEFAULT_COSTS);
  const { fees } = useFees();
  const loc = useMyLocation();
  const fx = useDoc(refs.fx(), (_, d) => d as { usdInr?: number; source?: string; updatedAt?: { toDate(): Date } }, []);
  const usdInr = fx.data?.usdInr && fx.data.usdInr > 50 ? fx.data.usdInr : 85;
  const ex = useAsync(() => exportPricesFor(commodity), [commodity]);
  const mandi = useAsync(() => mandiHistory(commodity, 10), [commodity]);
  const domestic = useMemo(() => {
    const rows = latestByMarket(mandi.data ?? [], loc.point, fees);
    const near = rows.filter((r) => r.distanceKm != null && r.distanceKm <= radius);
    return sortRows(near.length ? near : sortRows(rows, 'distance').slice(0, 5), 'net');
  }, [mandi.data, loc.point, fees, radius]);
  const best = domestic[0];

  return (
    <div className="stack">
      <PageHead title={t('export.title')} subtitle={t('export.sub')} />
      <Card className="card-tight">
        <div className="form-grid">
          <Field label={t('form.crop')}>{(p) => <Select {...p} value={commodity} onChange={(e) => setCommodity(e.target.value)}>{CROPS.map((c) => <option key={c} value={c}>{crop(c)}</option>)}</Select>}</Field>
          <Field label={t('mandi.within')}>{(p) => <Select {...p} value={radius} onChange={(e) => setRadius(Number(e.target.value))}>{[50, 100, 150, 300, 600].map((r) => <option key={r} value={r}>{r} km</option>)}</Select>}</Field>
          <Field label={t('export.processing')}>{(p) => <Input {...p} value={costs.processingCostPerQtl} onChange={(e) => setCosts({ ...costs, processingCostPerQtl: Number(e.target.value) || 0 })} inputMode="numeric" />}</Field>
          <Field label={t('export.port')}>{(p) => <Input {...p} value={costs.portCostPerQtl} onChange={(e) => setCosts({ ...costs, portCostPerQtl: Number(e.target.value) || 0 })} inputMode="numeric" />}</Field>
          <Field label={t('export.margin')}>{(p) => <Input {...p} value={costs.exporterMarginPct} onChange={(e) => setCosts({ ...costs, exporterMarginPct: Number(e.target.value) || 0 })} inputMode="decimal" />}</Field>
        </div>
        <div className="row-between small" style={{ marginTop: 10 }}>
          <span className="muted">💱 1 USD = ₹{usdInr.toFixed(2)} {fx.data?.source ? `(${fx.data.source})` : `(${t('export.fxFallback')})`}</span>
          <Button variant="outline" size="sm" onClick={loc.locate} loading={loc.status === 'locating'}>{t('loc.useMy')}</Button>
        </div>
      </Card>
      <div className="grid-2" style={{ alignItems: 'start' }}>
        <Card>
          <h2 style={{ fontSize: 'var(--fs-lg)' }}>🏪 {t('export.domestic')}</h2>
          {mandi.loading ? <Skeleton /> : mandi.error ? <ErrorState error={mandi.error} /> : !best ? <EmptyState icon="📭" title={t('mandi.noDataTitle')} body={t('mandi.noDataBody')} /> : (
            <>
              <Stat label={t('export.bestNet')} value={rupees(best.net)} hint={`${best.market}, ${best.state} · ${km(best.distanceKm)} · ${t('mandi.col.modal')} ${rupees(best.modal)}`} />
              <ul className="small" style={{ paddingLeft: 18, marginTop: 12 }}>{domestic.slice(1, 5).map((r) => <li key={r.market}>{r.market}: {rupees(r.net)} ({km(r.distanceKm)})</li>)}</ul>
            </>
          )}
        </Card>
        <Card>
          <h2 style={{ fontSize: 'var(--fs-lg)' }}>🚢 {t('export.exportSide')}</h2>
          {ex.loading ? <Skeleton /> : ex.error ? <ErrorState error={ex.error} /> : !ex.data?.length ? <EmptyState icon="🚢" title={t('export.noPrices')} body={t('export.noPricesBody')} /> : (
            <div className="stack-sm">
              {ex.data.map((p) => {
                const c = { processingCostPerQtl: p.processingCostPerQtl ?? costs.processingCostPerQtl, portCostPerQtl: p.portCostPerQtl ?? costs.portCostPerQtl, exporterMarginPct: p.exporterMarginPct ?? costs.exporterMarginPct };
                const r = exportFarmGate(p.fobUsdPerMt, usdInr, c, fees);
                const diff = best?.net != null ? r.farmGate - best.net : null;
                return (
                  <div key={p.id} className="card card-tight" style={{ background: 'var(--cream-50)' }}>
                    <div className="row-between"><strong>{p.product}</strong>{p.demo ? <DemoBadge /> : <Badge>{p.source}</Badge>}</div>
                    <div className="xs muted">{p.destination} · FOB ${p.fobUsdPerMt}/MT · {p.priceDate}</div>
                    <table className="table" style={{ marginTop: 8 }}><tbody>
                      <tr><td>{t('export.fobQtl')}</td><td className="r num">{rupees(r.fobInrPerQtl)}</td></tr>
                      <tr><td>− {t('export.margin')}</td><td className="r num">{rupees(r.margin)}</td></tr>
                      <tr><td>− {t('export.processing')} + {t('export.port')} + {t('fees.logistics')}</td><td className="r num">{rupees(c.processingCostPerQtl + c.portCostPerQtl + fees.logisticsRsPerQtl)}</td></tr>
                      <tr><td><strong>{t('export.farmGate')}</strong></td><td className="r num"><strong>{rupees(r.farmGate)}</strong></td></tr>
                    </tbody></table>
                    {diff != null && <div className="small" style={{ marginTop: 6, color: diff >= 0 ? 'var(--success-600)' : 'var(--danger-600)' }}>{diff >= 0 ? '▲' : '▼'} {rupees(Math.abs(diff))}/qtl {t(diff >= 0 ? 'export.moreThan' : 'export.lessThan')}</div>}
                    {p.note && <div className="xs muted" style={{ marginTop: 4 }}>{p.note}</div>}
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>
      <Alert tone="info">{t('export.disclaimer')}</Alert>
    </div>
  );
}
