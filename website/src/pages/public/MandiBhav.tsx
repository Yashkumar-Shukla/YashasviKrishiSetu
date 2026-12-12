import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useI18n } from '../../i18n/I18nProvider';
import { CROPS } from '../../lib/constants';
import { mandiHistory } from '../../data/api';
import { useAsync } from '../../data/hooks';
import { useFees } from '../../data/useFees';
import { useMyLocation } from '../../components/useMyLocation';
import { correlationMatrix, correlationVsBase, dailyAverage, latestByMarket, mostReported, sortRows } from '../../lib/mandi';
import { correlationLabel } from '../../lib/stats';
import { km, pct, rupees } from '../../lib/format';
import { Alert, Badge, Button, Card, DemoBadge, EmptyState, ErrorState, Field, Input, PageHead, Select, Skeleton, Tabs } from '../../components/ui';
import { Heatmap, LineChart } from '../../components/charts';
import { isConfigured } from '../../lib/firebase';

type Sort = 'net' | 'modal' | 'distance' | 'name';

export default function MandiBhav({ embedded = false }: { embedded?: boolean }) {
  const { t, crop: cropName } = useI18n();
  const [params, setParams] = useSearchParams();
  const crop = (CROPS as readonly string[]).includes(params.get('crop') ?? '') ? params.get('crop')! : 'Wheat';
  const [sort, setSort] = useState<Sort>('net');
  const [search, setSearch] = useState('');
  const [radius, setRadius] = useState(0);
  const [tab, setTab] = useState<'prices' | 'trend' | 'correlation'>('prices');
  const [base, setBase] = useState('');
  const { fees } = useFees();
  const loc = useMyLocation();
  const hist = useAsync(() => (isConfigured ? mandiHistory(crop, 30) : Promise.resolve([])), [crop]);
  const days = useMemo(() => hist.data ?? [], [hist.data]);
  const demo = days.some((d) => d.demo);

  const rows = useMemo(() => {
    let r = latestByMarket(days, loc.point, fees);
    if (radius > 0) r = r.filter((x) => x.distanceKm != null && x.distanceKm <= radius);
    const q = search.trim().toLowerCase();
    if (q) r = r.filter((x) => `${x.market} ${x.state} ${x.district}`.toLowerCase().includes(q));
    return sortRows(r, sort);
  }, [days, loc.point, fees, radius, search, sort]);

  const best = useMemo(() => rows.filter((r) => r.net != null).reduce<typeof rows[0] | null>((a, b) => (!a || (b.net ?? 0) > (a.net ?? 0) ? b : a), null), [rows]);
  const nearest = useMemo(() => sortRows(latestByMarket(days, loc.point, fees), 'distance')[0], [days, loc.point, fees]);
  const trend = useMemo(() => dailyAverage(days), [days]);
  const baseMarket = base || nearest?.market || '';
  const corr = useMemo(() => (baseMarket ? correlationVsBase(days, baseMarket) : []), [days, baseMarket]);
  const top = useMemo(() => mostReported(days, 8), [days]);
  const matrix = useMemo(() => correlationMatrix(days, top), [days, top]);
  const lastDate = days[days.length - 1]?.date;

  const content = (
    <>
      {!embedded && (
        <div className="section-head">
          <span className="eyebrow">📈 {t('nav.mandi')}</span>
          <h1>{t('mandi.title')}</h1>
          <p>{t('mandi.lead')}</p>
        </div>
      )}
      {embedded && <PageHead title={t('mandi.title')} subtitle={t('mandi.lead')} />}

      <Card className="card-tight">
        <div className="form-grid">
          <Field label={t('form.crop')}>{(p) => (
            <Select {...p} value={crop} onChange={(e) => { setParams({ crop: e.target.value }); setBase(''); }}>
              {CROPS.map((c) => <option key={c} value={c}>{cropName(c)}</option>)}
            </Select>
          )}</Field>
          <Field label={t('mandi.within')}>{(p) => (
            <Select {...p} value={radius} onChange={(e) => setRadius(Number(e.target.value))}>
              <option value={0}>{t('mandi.allIndia')}</option>
              {[50, 100, 200, 400].map((r) => <option key={r} value={r}>{r} km</option>)}
            </Select>
          )}</Field>
          <Field label={t('mandi.sortBy')}>{(p) => (
            <Select {...p} value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
              <option value="net">{t('mandi.sort.net')}</option><option value="modal">{t('mandi.sort.modal')}</option>
              <option value="distance">{t('mandi.sort.distance')}</option><option value="name">{t('mandi.sort.name')}</option>
            </Select>
          )}</Field>
          <Field label={t('mandi.search')}>{(p) => <Input {...p} type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Karnal, Punjab…" />}</Field>
        </div>
        <div className="row-between" style={{ marginTop: 12 }}>
          <span className="small muted">
            📍 {loc.source === 'gps' ? t('loc.gps') : loc.source === 'profile' ? t('loc.profile') : t('loc.default')}
            {' · '}{t('mandi.transportAt', { rate: fees.transportRsPerQtlPerKm })}
          </span>
          <Button variant="outline" size="sm" onClick={loc.locate} loading={loc.status === 'locating'}>{t('loc.useMy')}</Button>
        </div>
        {loc.status === 'denied' && <div style={{ marginTop: 8 }}><Alert tone="warning">{t('loc.denied')}</Alert></div>}
        {loc.status === 'outside' && <div style={{ marginTop: 8 }}><Alert tone="warning">{t('loc.outside')}</Alert></div>}
      </Card>

      <div style={{ marginTop: 20 }}>
        {hist.loading ? <Card><Skeleton lines={6} /></Card>
          : hist.error ? <Card><ErrorState error={hist.error} onRetry={hist.reload} /></Card>
          : !days.length ? <Card><EmptyState icon="📭" title={t('mandi.noDataTitle')} body={isConfigured ? t('mandi.noDataBody') : t('common.notConfigured')} /></Card>
          : (
            <>
              <div className="row" style={{ marginBottom: 12 }}>
                <Badge tone="green">{t('mandi.source')}</Badge>
                {lastDate && <span className="small muted">{t('mandi.asOf', { date: lastDate })} · {t('mandi.daysOfData', { n: days.length })}</span>}
                {demo && <DemoBadge />}
              </div>
              {best && (
                <div className="grid-3" style={{ marginBottom: 16 }}>
                  <Card className="card-tight"><div className="stat"><span className="stat-label">{t('mandi.bestNet')}</span><span className="stat-value">{rupees(best.net)}</span><span className="stat-hint">{best.market}, {best.state} · {km(best.distanceKm)}</span></div></Card>
                  {nearest && <Card className="card-tight"><div className="stat"><span className="stat-label">{t('mandi.nearest')}</span><span className="stat-value">{rupees(nearest.modal)}</span><span className="stat-hint">{nearest.market} · {km(nearest.distanceKm)}</span></div></Card>}
                  {trend.length > 0 && <Card className="card-tight"><div className="stat"><span className="stat-label">{t('mandi.nationalAvg')}</span><span className="stat-value">{rupees(trend[trend.length - 1].value)}</span><span className="stat-hint">{t('mandi.avgOf', { n: Object.keys(days[days.length - 1].markets).length })}</span></div></Card>}
                </div>
              )}
              <Tabs label={t('mandi.views')} value={tab} onChange={setTab} tabs={[
                { id: 'prices', label: t('mandi.tab.prices'), count: rows.length },
                { id: 'trend', label: t('mandi.tab.trend') },
                { id: 'correlation', label: t('mandi.tab.correlation') },
              ]} />
              {tab === 'prices' && (rows.length ? (
                <div className="table-wrap">
                  <table className="table">
                    <caption className="sr-only">{t('mandi.title')} — {cropName(crop)}</caption>
                    <thead><tr>
                      <th scope="col">{t('mandi.col.mandi')}</th><th scope="col">{t('mandi.col.date')}</th>
                      <th scope="col" className="r">{t('mandi.col.modal')}</th><th scope="col" className="r">{t('mandi.col.range')}</th>
                      <th scope="col" className="r">{t('mandi.col.distance')}</th><th scope="col" className="r">{t('mandi.col.transport')}</th>
                      <th scope="col" className="r">{t('mandi.col.net')}</th><th scope="col" className="r">{t('mandi.col.change')}</th>
                    </tr></thead>
                    <tbody>
                      {rows.slice(0, 200).map((r) => (
                        <tr key={r.market} className={best && r.market === best.market ? 'best' : ''}>
                          <td><strong>{r.market}</strong><div className="xs muted">{[r.district, r.state].filter(Boolean).join(', ')}</div></td>
                          <td className="nowrap small">{r.date}</td>
                          <td className="r num"><strong>{rupees(r.modal)}</strong></td>
                          <td className="r num small muted nowrap">{rupees(r.min)}–{rupees(r.max)}</td>
                          <td className="r num">{km(r.distanceKm)}</td>
                          <td className="r num small">{r.transport == null ? '—' : `−${rupees(r.transport)}`}</td>
                          <td className="r num"><strong style={{ color: 'var(--green-800)' }}>{rupees(r.net)}</strong></td>
                          <td className="r num small" style={{ color: r.change == null ? undefined : r.change >= 0 ? 'var(--success-600)' : 'var(--danger-600)' }}>
                            {r.change == null ? '—' : `${r.change >= 0 ? '▲' : '▼'} ${pct(Math.abs(r.change))}`}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : <EmptyState icon="🔎" title={t('mandi.noMatch')} body={t('mandi.noMatchBody')} />)}
              {tab === 'prices' && <p className="xs muted" style={{ marginTop: 8 }}>{t('mandi.netNote', { rate: fees.transportRsPerQtlPerKm })}</p>}
              {tab === 'trend' && (
                <Card>
                  <h3>{t('mandi.trendTitle', { crop: cropName(crop) })}</h3>
                  {trend.length >= 2 ? <LineChart points={trend} label={t('mandi.trendTitle', { crop: cropName(crop) })} /> : <p className="muted">{t('mandi.needMoreDays')}</p>}
                </Card>
              )}
              {tab === 'correlation' && (
                <div className="stack">
                  <Card>
                    <div className="card-header">
                      <div><h3>{t('mandi.corrTitle')}</h3><p className="small muted" style={{ margin: 0 }}>{t('mandi.corrHelp')}</p></div>
                      <Field label={t('mandi.baseMandi')}>{(p) => (
                        <Select {...p} value={baseMarket} onChange={(e) => setBase(e.target.value)} style={{ minWidth: 220 }}>
                          {sortRows(latestByMarket(days, loc.point, fees), 'name').map((r) => <option key={r.market} value={r.market}>{r.market} ({r.state})</option>)}
                        </Select>
                      )}</Field>
                    </div>
                    {corr.filter((c) => c.r !== null).length ? (
                      <div className="table-wrap"><table className="table">
                        <thead><tr><th>{t('mandi.col.mandi')}</th><th className="r">{t('mandi.col.corr')}</th><th>{t('mandi.col.strength')}</th><th className="r">{t('mandi.col.spread')}</th><th className="r">{t('mandi.col.days')}</th></tr></thead>
                        <tbody>{corr.filter((c) => c.r !== null).slice(0, 25).map((c) => (
                          <tr key={c.market}>
                            <td>{c.market}</td><td className="r num"><strong>{c.r!.toFixed(2)}</strong></td>
                            <td><Badge tone={correlationLabel(c.r) === 'strong' ? 'green' : correlationLabel(c.r) === 'moderate' ? 'gold' : undefined}>{t(`corr.${correlationLabel(c.r)}`)}</Badge></td>
                            <td className="r num small">{c.spread == null ? '—' : `${c.spread >= 0 ? '+' : ''}${rupees(c.spread)}`}</td>
                            <td className="r num small">{c.common}</td>
                          </tr>))}
                        </tbody></table></div>
                    ) : <p className="muted">{t('mandi.needMoreDays')}</p>}
                  </Card>
                  {top.length >= 3 && (
                    <Card>
                      <h3>{t('mandi.heatTitle')}</h3>
                      <div className="legend" style={{ marginBottom: 8 }}>
                        <span style={{ ['--c' as string]: 'rgba(47,90,42,.85)' }}>{t('mandi.heat.together')}</span>
                        <span style={{ ['--c' as string]: '#F5ECD9' }}>{t('mandi.heat.none')}</span>
                        <span style={{ ['--c' as string]: 'rgba(200,80,42,.85)' }}>{t('mandi.heat.opposite')}</span>
                      </div>
                      <Heatmap labels={top} matrix={matrix} caption={t('mandi.heatTitle')} />
                    </Card>
                  )}
                </div>
              )}
            </>
          )}
      </div>
    </>
  );
  return embedded ? content : <div className="section"><div className="container">{content}</div></div>;
}
