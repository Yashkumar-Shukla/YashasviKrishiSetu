import { Link } from 'react-router-dom';
import { useI18n } from '../../i18n/I18nProvider';
import { useDoc, useQuery, as } from '../../data/hooks';
import { refs } from '../../data/api';
import type { Enquiry, Produce, UserProfile } from '../../data/types';
import { Card, PageHead, Stat } from '../../components/ui';
import { mapLot } from '../../components/LotCard';
import { useFees } from '../../data/useFees';
import { qty, rupees, dateTimeStr } from '../../lib/format';

export default function Overview() {
  const { t, lang } = useI18n();
  const users = useQuery(refs.users(), (id, d) => ({ uid: id, ...d }) as UserProfile, []);
  const lots = useQuery(refs.allLots(), mapLot, []);
  const produce = useQuery(refs.allProduce(), as<Produce>, []);
  const enq = useQuery(refs.enquiries(), as<Enquiry>, []);
  const sync = useDoc(refs.mandiSync(), (_, d) => d as { lastRunAt?: { toDate(): Date }; ok?: boolean; source?: string }, []);
  const { fees } = useFees();
  const byRole = (r: string) => users.data.filter((u) => u.role === r).length;
  const deals = lots.data.filter((l) => ['dealConfirmed', 'inTransit', 'settled'].includes(l.status));
  const gmv = deals.reduce((s, l) => s + (l.bids.find((b) => b.accepted)?.pricePerQtl ?? 0) * (l.bids.find((b) => b.accepted)?.quantityQtl ?? 0), 0);
  return (
    <div className="stack">
      <PageHead title={t('admin.overview')} subtitle={t('admin.overviewSub')} />
      <div className="grid-4">
        <Card className="card-tight"><Stat label={t('admin.farmers')} value={byRole('farmer')} hint={`${t('role.buyer')}: ${byRole('buyer')} · ${t('role.exporter')}: ${byRole('exporter')}`} /></Card>
        <Card className="card-tight"><Stat label={t('admin.listedProduce')} value={qty(produce.data.filter((p) => p.status === 'listed').reduce((s, p) => s + p.quantityQtl, 0))} hint={t('admin.unverified', { n: produce.data.filter((p) => !p.labVerified).length })} /></Card>
        <Card className="card-tight"><Stat label={t('admin.liveLots')} value={lots.data.filter((l) => ['forming', 'open'].includes(l.status)).length} hint={t('admin.dealsCount', { n: deals.length })} /></Card>
        <Card className="card-tight"><Stat label={t('admin.gmv')} value={rupees(gmv)} hint={t('admin.feeIncome', { v: rupees((gmv * fees.platformFeePercent) / 100) })} /></Card>
      </div>
      <div className="grid-3">
        <Link to="/admin/enquiries" className="card card-link"><h3>✉️ {t('admin.enquiries')}</h3><p className="muted">{t('admin.newEnquiries', { n: enq.data.filter((e) => e.status === 'new').length })}</p></Link>
        <Link to="/admin/mandi" className="card card-link"><h3>📈 {t('admin.mandi')}</h3><p className="muted">{sync.data?.lastRunAt ? `${dateTimeStr(sync.data.lastRunAt, lang)} · ${sync.data.ok ? '✅' : '⚠️'}` : t('admin.neverRun')}</p></Link>
        <Link to="/admin/fees" className="card card-link"><h3>💰 {t('admin.fees')}</h3><p className="muted">{fees.platformFeePercent}% · ₹{fees.logisticsRsPerQtl}/qtl · ₹{fees.transportRsPerQtlPerKm}/qtl/km</p></Link>
      </div>
    </div>
  );
}
