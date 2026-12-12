import { Link, Navigate } from 'react-router-dom';
import { useI18n } from '../../i18n/I18nProvider';
import { useAuth } from '../../auth/AuthProvider';
import { useQuery, as } from '../../data/hooks';
import { refs } from '../../data/api';
import type { Bid, Produce, Requirement, Settlement, Lot } from '../../data/types';
import { Alert, Card, EmptyState, ErrorState, PageHead, Skeleton, Stat } from '../../components/ui';
import { LotCard, mapLot } from '../../components/LotCard';
import { qty, rupees } from '../../lib/format';
import { inIndia } from '../../lib/geo';

export default function Dashboard() {
  const { profile } = useAuth();
  if (!profile) return null;
  if (profile.role === 'admin') return <Navigate to="/admin" replace />;
  if (profile.role === 'farmer') return <FarmerDashboard />;
  if (profile.role === 'agent') return <AgentDashboard />;
  return <TraderDashboard />;
}

function Greeting() {
  const { t } = useI18n();
  const { profile } = useAuth();
  const h = new Date().getHours();
  return <PageHead title={`${t(h < 12 ? 'dash.morning' : h < 17 ? 'dash.afternoon' : 'dash.evening')}, ${profile!.name.split(' ')[0]} 🙏`} subtitle={t(`dash.sub.${profile!.role}`)} />;
}

function FarmerDashboard() {
  const { t } = useI18n();
  const { profile } = useAuth();
  const uid = profile!.uid;
  const produce = useQuery(refs.myProduce(uid), as<Produce>, [uid]);
  const lots = useQuery(refs.myLots(uid), mapLot, [uid]);
  const setts = useQuery(refs.mySettlementsFarmer(uid), (id, d) => ({ lotId: id, ...d }) as Settlement, [uid]);
  const listedQty = produce.data.filter((p) => p.status === 'listed').reduce((s, p) => s + p.quantityQtl, 0);
  const pendingConsent = lots.data.filter((l) => l.status === 'forming' && l.members.some((m) => m.farmerId === uid && !m.consent && !m.declined));
  const withBids = lots.data.filter((l) => l.status === 'open' && (l.bidCount ?? 0) > 0);
  // Only shares an admin has recorded as actually paid count as earned; the rest is still due.
  const myShares = setts.data.flatMap((x) => (x.shares ?? []).filter((sh) => sh.farmerId === uid));
  const earned = myShares.filter((sh) => sh.paymentStatus === 'paid').reduce((s, sh) => s + sh.amount, 0);
  const due = myShares.filter((sh) => sh.paymentStatus !== 'paid').reduce((s, sh) => s + sh.amount, 0);
  const noLocation = !inIndia({ lat: profile!.lat, lng: profile!.lng });
  return (
    <div className="stack">
      <Greeting />
      {noLocation && <Alert tone="warning">{t('dash.noLocation')} <Link to="/app/nearby">{t('loc.useMy')}</Link></Alert>}
      <div className="grid-4">
        <Card className="card-tight"><Stat label={t('dash.listed')} value={produce.loading ? '…' : qty(listedQty)} hint={t('dash.listings', { n: produce.data.length })} /></Card>
        <Card className="card-tight"><Stat label={t('dash.activePools')} value={lots.loading ? '…' : lots.data.filter((l) => ['forming', 'open'].includes(l.status)).length} /></Card>
        <Card className="card-tight"><Stat label={t('dash.awaiting')} value={lots.loading ? '…' : pendingConsent.length + withBids.length} hint={t('dash.awaitingHint')} /></Card>
        <Card className="card-tight"><Stat label={t('dash.earned')} value={setts.loading ? '…' : rupees(earned)} hint={t('dash.earnedHint', { due: rupees(due) })} /></Card>
      </div>
      <div className="grid-4">
        {[
          { to: '/app/produce?add=1', ico: '➕', k: 'addProduce' }, { to: '/app/nearby', ico: '📍', k: 'findNearby' },
          { to: '/app/pools/new', ico: '🤝', k: 'createPool' }, { to: '/app/mandi', ico: '📈', k: 'checkPrices' },
        ].map((a) => <Link key={a.k} to={a.to} className="card card-link card-tight"><span style={{ fontSize: 26 }} aria-hidden>{a.ico}</span><strong style={{ display: 'block', marginTop: 6 }}>{t(`dash.${a.k}`)}</strong><span className="xs muted">{t(`dash.${a.k}Hint`)}</span></Link>)}
      </div>
      <Card>
        <div className="card-header"><h2>{t('dash.actionNeeded')}</h2></div>
        {lots.loading ? <Skeleton /> : lots.error ? <ErrorState error={lots.error} /> : pendingConsent.length + withBids.length === 0
          ? <EmptyState icon="✅" title={t('dash.allClear')} body={t('dash.allClearBody')} />
          : <div className="grid-3">
              {pendingConsent.map((l) => <LotCard key={l.id} lot={l} highlight={t('dash.consentNeeded')} />)}
              {withBids.map((l) => <LotCard key={l.id} lot={l} highlight={t('dash.reviewBids')} />)}
            </div>}
      </Card>
    </div>
  );
}

function TraderDashboard() {
  const { t } = useI18n();
  const { profile } = useAuth();
  const uid = profile!.uid;
  const open = useQuery(refs.openLots(), mapLot, []);
  const won = useQuery(refs.wonLots(uid), mapLot, [uid]);
  const reqs = useQuery(refs.requirements(), as<Requirement>, []);
  const bids = useQuery(refs.myBids(uid), as<Bid>, [uid]);
  const myBids = bids.data.flatMap((b) => { const lot = open.data.find((l) => l.id === b.lotId); return lot ? [{ lot, bid: b }] : []; });
  const leading = myBids.filter(({ lot, bid }) => bid.pricePerQtl >= (lot.bestBid ?? 0)).length;
  return (
    <div className="stack">
      <Greeting />
      <div className="grid-4">
        <Card className="card-tight"><Stat label={t('dash.openLots')} value={open.loading ? '…' : open.data.length} hint={qty(open.data.reduce((s, l) => s + l.totalQtl, 0))} /></Card>
        <Card className="card-tight"><Stat label={t('dash.myBids')} value={open.loading ? '…' : myBids.length} hint={t('dash.leading', { n: leading })} /></Card>
        <Card className="card-tight"><Stat label={t('dash.dealsWon')} value={won.loading ? '…' : won.data.length} /></Card>
        <Card className="card-tight"><Stat label={t('dash.myRequirements')} value={reqs.loading ? '…' : reqs.data.filter((r) => r.buyerUid === uid).length} /></Card>
      </div>
      <Card>
        <div className="card-header"><h2>{t('dash.latestLots')}</h2><Link to="/app/lots" className="btn btn-outline btn-sm">{t('common.viewAll')}</Link></div>
        {open.loading ? <Skeleton /> : open.error ? <ErrorState error={open.error} /> : open.data.length === 0
          ? <EmptyState icon="🛒" title={t('lots.emptyOpen')} body={t('lots.emptyOpenBody')} action={<Link to="/app/requirements" className="btn btn-primary">{t('req.post')}</Link>} />
          : <div className="grid-3">{open.data.slice(0, 6).map((l) => <LotCard key={l.id} lot={l} />)}</div>}
      </Card>
      {won.data.length > 0 && (
        <Card>
          <div className="card-header"><h2>{t('dash.recentDeals')}</h2><Link to="/app/settlements" className="btn btn-outline btn-sm">{t('common.viewAll')}</Link></div>
          <div className="grid-3">{won.data.slice(0, 3).map((l: Lot) => <LotCard key={l.id} lot={l} />)}</div>
        </Card>
      )}
    </div>
  );
}

function AgentDashboard() {
  const { t } = useI18n();
  return (
    <div className="stack">
      <Greeting />
      <div className="grid-3">
        <Link to="/admin/produce" className="card card-link"><span style={{ fontSize: 28 }} aria-hidden>🔬</span><h3>{t('admin.produce')}</h3><p className="muted small">{t('agent.verifyHint')}</p></Link>
        <Link to="/app/mandi" className="card card-link"><span style={{ fontSize: 28 }} aria-hidden>📈</span><h3>{t('nav.mandi')}</h3></Link>
      </div>
    </div>
  );
}
