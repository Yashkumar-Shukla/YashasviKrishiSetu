import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../../i18n/I18nProvider';
import { useQuery } from '../../data/hooks';
import { adminMarkPayment, adminUpdateLot, refs } from '../../data/api';
import type { Settlement } from '../../data/types';
import { Badge, Button, Card, EmptyState, ErrorState, PageHead, Skeleton, Tabs } from '../../components/ui';
import { StatusBadge, mapLot } from '../../components/LotCard';
import { useToast } from '../../components/Toast';
import { qty, rupees, dateStr } from '../../lib/format';
import { errorMessage } from '../../lib/errors';

export default function AdminLots() {
  const { t, crop, lang } = useI18n();
  const lots = useQuery(refs.allLots(), mapLot, []);
  const setts = useQuery(refs.allSettlements(), (id, d) => ({ lotId: id, ...d }) as Settlement, []);
  const [tab, setTab] = useState<'live' | 'deals' | 'all'>('deals');
  const [busy, setBusy] = useState<string | null>(null);
  const toast = useToast();
  const byLot = useMemo(() => Object.fromEntries(setts.data.map((s) => [s.lotId, s])), [setts.data]);
  const list = lots.data.filter((l) => tab === 'all' || (tab === 'live' ? ['forming', 'open'].includes(l.status) : ['dealConfirmed', 'inTransit'].includes(l.status)));
  async function run(key: string, fn: () => Promise<unknown>, ok: string) {
    setBusy(key);
    try { await fn(); toast(ok, 'success'); } catch (e) { toast(errorMessage(e, t), 'error'); } finally { setBusy(null); }
  }
  return (
    <div className="stack">
      <PageHead title={t('admin.deals')} subtitle={t('admin.dealsSub')} />
      <Tabs label={t('admin.deals')} value={tab} onChange={setTab} tabs={[{ id: 'deals', label: t('admin.tabDeals') }, { id: 'live', label: t('admin.tabLive') }, { id: 'all', label: t('common.all') }]} />
      {lots.loading ? <Card><Skeleton /></Card> : lots.error ? <Card><ErrorState error={lots.error} /></Card> : list.length === 0 ? <Card><EmptyState icon="🤝" title={t('admin.noLots')} /></Card> : (
        <div className="stack">
          {list.map((l) => {
            const s = byLot[l.id];
            return (
              <Card key={l.id} className="card-tight">
                <div className="row-between">
                  <div><Link to={`/app/lots/${l.id}`}><strong>{l.id}</strong></Link> · {crop(l.crop)} {l.grade} · {qty(l.totalQtl)} · {l.region} <span className="xs muted">· {dateStr(l.createdAt, lang)}</span></div>
                  <div className="row"><StatusBadge status={l.status} />
                    {l.status === 'dealConfirmed' && <Button size="sm" loading={busy === `${l.id}-t`} onClick={() => run(`${l.id}-t`, () => adminUpdateLot(l.id, 'inTransit'), t('admin.lotUpdated'))}>🚚 {t('admin.markTransit')}</Button>}
                    {l.status === 'inTransit' && <Button size="sm" loading={busy === `${l.id}-s`} onClick={() => run(`${l.id}-s`, () => adminUpdateLot(l.id, 'settled'), t('admin.lotUpdated'))}>✅ {t('admin.markSettled')}</Button>}
                    {['forming', 'open'].includes(l.status) && <Button size="sm" variant="danger" loading={busy === `${l.id}-c`} onClick={() => window.confirm(t('admin.confirmCancel')) && run(`${l.id}-c`, () => adminUpdateLot(l.id, 'cancelled'), t('admin.lotUpdated'))}>{t('admin.cancelLot')}</Button>}
                  </div>
                </div>
                {s && (
                  <div className="table-wrap" style={{ marginTop: 10 }}><table className="table">
                    <thead><tr><th>{t('lot.farmer')}</th><th className="r">{t('form.quantity')}</th><th className="r">{t('settle.amount')}</th><th>{t('settle.payment')}</th></tr></thead>
                    <tbody>{s.shares.map((sh) => (
                      <tr key={sh.farmerId}><td className="small">{sh.farmerId}</td><td className="r num">{qty(sh.quantityQtl)}</td><td className="r num">{rupees(sh.amount)}</td>
                        <td>{sh.paymentStatus === 'paid' ? <Badge tone="green">{t('settle.paid')}</Badge> : (
                          <Button size="sm" variant="outline" loading={busy === `${l.id}-${sh.farmerId}`} onClick={() => run(`${l.id}-${sh.farmerId}`, () => adminMarkPayment(l.id, sh.farmerId, true), t('admin.paymentMarked'))}>{t('admin.markPaid')}</Button>)}</td></tr>))}
                    </tbody></table></div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
