import { Link } from 'react-router-dom';
import { useI18n } from '../i18n/I18nProvider';
import type { Lot } from '../data/types';
import { Badge } from './ui';
import { qty, rupees, toDate } from '../lib/format';

export function StatusBadge({ status }: { status: Lot['status'] }) {
  const { t } = useI18n();
  const tone = ({ forming: 'gold', open: 'green', dealConfirmed: 'blue', inTransit: 'saffron', settled: undefined, cancelled: 'red' } as const)[status];
  return <Badge tone={tone}>{t(`lot.status.${status}`)}</Badge>;
}

export function LotCard({ lot, highlight }: { lot: Lot; highlight?: string }) {
  const { t, crop } = useI18n();
  const closes = toDate(lot.closesAt);
  const hoursLeft = closes ? Math.max(0, Math.round((closes.getTime() - Date.now()) / 3600e3)) : null;
  return (
    <Link to={`/app/lots/${lot.id}`} className="card card-link card-tight">
      <div className="row-between">
        <span className="xs muted">{lot.id}</span>
        <StatusBadge status={lot.status} />
      </div>
      <h3 style={{ margin: '6px 0 2px' }}>{crop(lot.crop)} · {t('form.grade')} {lot.grade}</h3>
      <div className="small muted">{lot.variety || '—'} · {lot.region || '—'}</div>
      <div className="row-between" style={{ marginTop: 12 }}>
        <div className="stat"><span className="stat-label">{t('lot.total')}</span><strong className="num">{qty(lot.totalQtl)}</strong></div>
        <div className="stat"><span className="stat-label">{t('lot.farmers')}</span><strong className="num">{lot.members?.length ?? 0}</strong></div>
        <div className="stat" style={{ textAlign: 'right' }}><span className="stat-label">{t('lot.bestBid')}</span><strong className="num">{lot.bestBid ? rupees(lot.bestBid) : '—'}</strong></div>
      </div>
      {lot.status === 'open' && hoursLeft != null && <div className="xs muted" style={{ marginTop: 8 }}>⏱ {hoursLeft > 0 ? t('lot.closesIn', { h: hoursLeft }) : t('lot.closed')} · {t('lot.bids', { n: lot.bidCount ?? lot.bids?.length ?? 0 })}</div>}
      {highlight && <div style={{ marginTop: 8 }}><Badge tone="saffron">{highlight}</Badge></div>}
    </Link>
  );
}

export const mapLot = (id: string, d: Record<string, unknown>) => ({ id, members: [], memberUids: [], bids: [], ...d }) as unknown as Lot;
