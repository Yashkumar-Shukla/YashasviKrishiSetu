import { Link } from 'react-router-dom';
import { useI18n } from '../../i18n/I18nProvider';
import { useAuth } from '../../auth/AuthProvider';
import { useQuery } from '../../data/hooks';
import { refs } from '../../data/api';
import type { Settlement } from '../../data/types';
import { Alert, Badge, Card, EmptyState, ErrorState, PageHead, Skeleton, Stat } from '../../components/ui';
import { dateStr, qty, rupees } from '../../lib/format';

export default function Settlements() {
  const { t, lang } = useI18n();
  const { profile } = useAuth();
  const uid = profile!.uid;
  const isFarmer = profile!.role === 'farmer';
  const q = profile!.role === 'admin' ? refs.allSettlements() : isFarmer ? refs.mySettlementsFarmer(uid) : refs.mySettlementsBuyer(uid);
  const list = useQuery(q, (id, d) => ({ lotId: id, ...d }) as Settlement, [uid, profile!.role]);
  const sorted = [...list.data].sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
  const mineOf = (x: Settlement) => x.shares.find((sh) => sh.farmerId === uid);
  // Farmers: only shares recorded as paid count as received. Buyers: total value of confirmed purchases.
  const total = sorted.reduce((s, x) => s + (isFarmer ? (mineOf(x)?.paymentStatus === 'paid' ? mineOf(x)?.amount ?? 0 : 0) : x.sale), 0);
  return (
    <div className="stack">
      <PageHead title={isFarmer ? t('nav.settlements') : t('nav.deals')} subtitle={t(isFarmer ? 'settle.subFarmer' : 'settle.subBuyer')} />
      <Alert tone="info">{t('settle.statementNote')}</Alert>
      <div className="grid-3">
        <Card className="card-tight"><Stat label={t('settle.count')} value={list.loading ? '…' : sorted.length} /></Card>
        <Card className="card-tight"><Stat label={isFarmer ? t('dash.earned') : t('settle.purchased')} value={list.loading ? '…' : rupees(total)} /></Card>
        <Card className="card-tight"><Stat label={t('settle.pendingPay')} value={list.loading ? '…' : sorted.filter((s) => s.shares.some((sh) => sh.paymentStatus !== 'paid' && (!isFarmer || sh.farmerId === uid))).length} /></Card>
      </div>
      {list.loading ? <Card><Skeleton /></Card> : list.error ? <Card><ErrorState error={list.error} /></Card> : sorted.length === 0 ? (
        <Card><EmptyState icon="🧾" title={t('settle.empty')} body={t('settle.emptyBody')} /></Card>
      ) : (
        <div className="table-wrap"><table className="table">
          <thead><tr><th>{t('settle.lot')}</th><th>{t('lot.buyer')}</th><th className="r">{t('lot.price')}</th><th className="r">{t('form.quantity')}</th><th className="r">{isFarmer ? t('settle.yourShare') : t('settle.sale')}</th><th>{t('settle.payment')}</th><th>{t('settle.date')}</th></tr></thead>
          <tbody>{sorted.map((s) => {
            const mine = s.shares.find((sh) => sh.farmerId === uid);
            const paid = isFarmer ? mine?.paymentStatus === 'paid' : s.shares.every((sh) => sh.paymentStatus === 'paid');
            return (
              <tr key={s.lotId}>
                <td><Link to={`/app/lots/${s.lotId}`}>{s.lotId}</Link></td><td>{s.buyerName}</td>
                <td className="r num">{rupees(s.pricePerQtl)}</td><td className="r num">{qty(s.quantityQtl)}</td>
                <td className="r num"><strong>{rupees(isFarmer ? mine?.amount : s.sale)}</strong></td>
                <td>{paid ? <Badge tone="green">{t('settle.paid')}</Badge> : <Badge tone="gold">{t('settle.pending')}</Badge>}</td>
                <td className="small nowrap">{dateStr(s.createdAt, lang)}</td>
              </tr>);
          })}</tbody></table></div>
      )}
    </div>
  );
}
