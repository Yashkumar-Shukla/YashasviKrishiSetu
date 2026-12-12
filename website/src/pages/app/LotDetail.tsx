import { useMemo, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useI18n } from '../../i18n/I18nProvider';
import { useAuth } from '../../auth/AuthProvider';
import { useDoc, useQuery, as } from '../../data/hooks';
import { acceptBid, declineConsent, giveConsent, placeBid, refs } from '../../data/api';
import { useFees } from '../../data/useFees';
import type { Bid, Lot, Settlement } from '../../data/types';
import { Alert, Badge, Button, Card, EmptyState, ErrorState, Field, Input, Modal, PageHead, Select, Skeleton, Stat } from '../../components/ui';
import { StatusBadge, mapLot } from '../../components/LotCard';
import { useToast } from '../../components/Toast';
import { LOT_FLOW } from '../../lib/constants';
import { dateTimeStr, km, qty, rupees, toDate } from '../../lib/format';
import { settlementPreview } from '../../lib/pricing';
import { numberRange, validate } from '../../lib/validation';
import { errorMessage } from '../../lib/errors';

export default function LotDetail() {
  const { id = '' } = useParams();
  const { t, crop, lang } = useI18n();
  const { profile } = useAuth();
  const uid = profile!.uid;
  const lot = useDoc(refs.lot(id), mapLot, [id]);
  const l = lot.data;
  const isMember = !!l?.memberUids?.includes(uid);
  const isWinner = !!l && l.winnerUid === uid;
  const isAdmin = profile!.role === 'admin';
  const canSeeNames = isMember || isWinner || isAdmin;
  const names = useDoc(l && canSeeNames ? refs.lotNames(id) : null, (_, d) => (d.names ?? {}) as Record<string, string>, [canSeeNames]);
  // Pool farmers and admins see every bid; a buyer only ever receives their own bids from Firestore.
  const seesAllBids = isMember || isAdmin;
  const bidList = useQuery(l ? (seesAllBids ? refs.lotBids(id) : refs.myLotBids(id, uid)) : null, as<Bid>, [id, seesAllBids, !!l]);
  const settlement = useDoc(l && ['dealConfirmed', 'inTransit', 'settled'].includes(l.status) && (isMember || isWinner || isAdmin) ? refs.settlement(id) : null, (lotId, d) => ({ lotId, ...d }) as Settlement, [l?.status]);

  if (lot.loading) return <Card><Skeleton lines={8} /></Card>;
  if (lot.error) return <Card><ErrorState error={lot.error} /></Card>;
  if (!l) return <Card><EmptyState icon="🔎" title={t('lot.notFound')} action={<Link to="/app/lots" className="btn btn-primary">{t('common.back')}</Link>} /></Card>;

  const me = l.members.find((m) => m.farmerId === uid);
  const bids = [...bidList.data].sort((a, b) => b.pricePerQtl - a.pricePerQtl);
  const isTrader = profile!.role === 'buyer' || profile!.role === 'exporter';
  const stepIdx = LOT_FLOW.indexOf(l.status);

  return (
    <div className="stack">
      <PageHead title={`${crop(l.crop)} · ${t('form.grade')} ${l.grade}`} subtitle={[l.id, l.variety, l.region].filter(Boolean).join(' · ')} actions={<StatusBadge status={l.status} />} />
      <Card className="card-tight">
        <div className="timeline" aria-label={t('lot.progress')}>
          {LOT_FLOW.map((s, i) => <div key={s} className={`t ${i <= stepIdx ? 'done' : ''}`}>{t(`lot.status.${s}`)}</div>)}
        </div>
      </Card>
      <div className="grid-4">
        <Card className="card-tight"><Stat label={t('lot.total')} value={qty(l.totalQtl)} /></Card>
        <Card className="card-tight"><Stat label={t('lot.farmers')} value={l.members.length} hint={t('lot.consented', { n: l.members.filter((m) => m.consent).length })} /></Card>
        <Card className="card-tight"><Stat label={t('lot.bestBid')} value={l.bestBid ? rupees(l.bestBid) : '—'} hint={t('lot.bids', { n: l.bidCount ?? 0 })} /></Card>
        <Card className="card-tight"><Stat label={t('lot.closes')} value={<span style={{ fontSize: 'var(--fs-lg)' }}>{dateTimeStr(l.closesAt, lang)}</span>} /></Card>
      </div>

      {me && l.status === 'forming' && !me.consent && !me.declined && <ConsentCard lot={l} />}
      {l.status === 'forming' && !me && <Alert tone="info">{t('lot.formingInfo')}</Alert>}
      {isTrader && l.status === 'open' && <BidForm lot={l} />}

      <div className="grid-2" style={{ alignItems: 'start' }}>
        <Card>
          <h2 style={{ fontSize: 'var(--fs-lg)' }}>{t('lot.quality')}</h2>
          <p className="small">{l.qualityNote}</p>
          {l.collectionCenter && <p className="small">🏬 {t('pool.collection')}: <strong>{l.collectionCenter}</strong></p>}
          <h3 style={{ fontSize: 'var(--fs-md)', marginTop: 16 }}>{t('lot.members')}</h3>
          {!canSeeNames && <p className="xs muted">🔒 {t('lot.namesHidden')}</p>}
          <div className="table-wrap"><table className="table">
            <thead><tr><th>{t('lot.farmer')}</th><th className="r">{t('form.quantity')}</th><th className="r">{t('mandi.col.distance')}</th><th>{t('lot.consent')}</th></tr></thead>
            <tbody>{l.members.map((m, i) => (
              <tr key={m.farmerId}>
                <td>{canSeeNames ? (names.data?.[m.farmerId] || `${t('lot.farmer')} ${i + 1}`) : `${t('lot.farmer')} ${i + 1}`}{m.farmerId === uid && <> <Badge tone="green">{t('lot.you')}</Badge></>}</td>
                <td className="r num">{qty(m.quantityQtl)}</td><td className="r num">{km(m.distanceKm)}</td>
                <td>{m.declined ? <Badge tone="red">{t('lot.declined')}</Badge> : m.consent ? <Badge tone="green">✓</Badge> : <Badge tone="gold">{t('lot.pending')}</Badge>}</td>
              </tr>))}
            </tbody></table></div>
        </Card>
        <Card>
          <h2 style={{ fontSize: 'var(--fs-lg)' }}>{seesAllBids ? t('lot.bidsTitle') : t('lot.yourBids')}</h2>
          {!seesAllBids && <p className="xs muted">🔒 {t('lot.othersPrivate')}</p>}
          {bids.length === 0 ? <EmptyState icon="💬" title={seesAllBids ? t('lot.noBids') : t('lot.noOwnBids')} body={l.status === 'open' && seesAllBids ? t('lot.noBidsBody') : undefined} /> : (
            <div className="table-wrap"><table className="table">
              <thead><tr><th>{t('lot.buyer')}</th><th className="r">{t('lot.price')}</th><th className="r">{t('form.quantity')}</th><th>{t('lot.validTill')}</th><th><span className="sr-only">{t('common.actions')}</span></th></tr></thead>
              <tbody>{bids.map((b) => (
                <tr key={b.id} className={b.accepted ? 'best' : ''}>
                  <td>{isTrader && b.buyerUid !== uid ? t('lot.otherBuyer') : b.buyerName}{b.buyerUid === uid && <> <Badge tone="green">{t('lot.you')}</Badge></>}{b.accepted && <> <Badge tone="blue">{t('lot.accepted')}</Badge></>}</td>
                  <td className="r num"><strong>{rupees(b.pricePerQtl)}</strong></td>
                  <td className="r num">{qty(b.quantityQtl)}</td>
                  <td className="small nowrap">{dateTimeStr(b.validTill, lang)}{(toDate(b.validTill)?.getTime() ?? 0) < Date.now() && <> <Badge tone="red">{t('lot.expired')}</Badge></>}</td>
                  <td className="r">{(isMember || isAdmin) && l.status === 'open' && (toDate(b.validTill)?.getTime() ?? 0) > Date.now() && <AcceptButton lot={l} bid={b} />}</td>
                </tr>))}
              </tbody></table></div>
          )}
        </Card>
      </div>
      {settlement.data && <SettlementCard s={settlement.data} names={names.data ?? {}} uid={uid} />}
    </div>
  );
}

function ConsentCard({ lot }: { lot: Lot }) {
  const { t, crop } = useI18n();
  const toast = useToast();
  const [busy, setBusy] = useState<'yes' | 'no' | null>(null);
  async function act(yes: boolean) {
    setBusy(yes ? 'yes' : 'no');
    try { await (yes ? giveConsent(lot.id) : declineConsent(lot.id)); toast(t(yes ? 'lot.consentGiven' : 'lot.consentDeclined'), 'success'); }
    catch (e) { toast(errorMessage(e, t), 'error'); }
    finally { setBusy(null); }
  }
  return (
    <Card style={{ borderColor: 'var(--saffron-500)', background: 'var(--saffron-100)' }}>
      <h2 style={{ fontSize: 'var(--fs-lg)' }}>🤝 {t('lot.inviteTitle')}</h2>
      <p>{t('lot.inviteBody', { crop: crop(lot.crop), grade: lot.grade, qty: qty(lot.totalQtl) })}</p>
      <div className="row"><Button onClick={() => act(true)} loading={busy === 'yes'} disabled={!!busy}>✓ {t('lot.agree')}</Button><Button variant="danger" onClick={() => act(false)} loading={busy === 'no'} disabled={!!busy}>{t('lot.decline')}</Button></div>
    </Card>
  );
}

function BidForm({ lot }: { lot: Lot }) {
  const { t } = useI18n();
  const toast = useToast();
  const [v, setV] = useState({ price: lot.bestBid ? String(lot.bestBid + 10) : '', quantity: String(lot.totalQtl), days: '3' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const value = Number(v.price) * Number(v.quantity);
  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const es = validate(v, { price: [numberRange(1, 99999)], quantity: [numberRange(0.1, lot.totalQtl)] }) as Record<string, string>;
    setErrors(es);
    if (Object.keys(es).length) return;
    setBusy(true);
    try { await placeBid(lot.id, Number(v.price), Number(v.quantity), Number(v.days)); toast(t('bid.placed'), 'success'); }
    catch (ex) { toast(errorMessage(ex, t), 'error'); }
    finally { setBusy(false); }
  }
  return (
    <Card>
      <h2 style={{ fontSize: 'var(--fs-lg)' }}>💰 {t('bid.title')}</h2>
      <form onSubmit={onSubmit} noValidate>
        <div className="form-grid">
          <Field label={t('bid.price')} error={errors.price} hint={lot.bestBid ? t('bid.currentBest', { p: rupees(lot.bestBid) }) : undefined}>{(p) => <Input {...p} value={v.price} onChange={(e) => setV({ ...v, price: e.target.value })} inputMode="numeric" />}</Field>
          <Field label={t('bid.quantity')} error={errors.quantity} hint={t('bid.max', { q: qty(lot.totalQtl) })}>{(p) => <Input {...p} value={v.quantity} onChange={(e) => setV({ ...v, quantity: e.target.value })} inputMode="decimal" />}</Field>
          <Field label={t('bid.validity')}>{(p) => <Select {...p} value={v.days} onChange={(e) => setV({ ...v, days: e.target.value })}>{[1, 2, 3, 5, 7, 10, 15].map((d) => <option key={d} value={d}>{t('bid.days', { n: d })}</option>)}</Select>}</Field>
        </div>
        <div className="row-between" style={{ marginTop: 12 }}>
          <span className="small">{t('bid.value')}: <strong>{Number.isFinite(value) && value > 0 ? rupees(value) : '—'}</strong></span>
          <Button type="submit" loading={busy}>{t('bid.submit')}</Button>
        </div>
      </form>
    </Card>
  );
}

function AcceptButton({ lot, bid }: { lot: Lot; bid: Bid }) {
  const { t } = useI18n();
  const toast = useToast();
  const { fees } = useFees();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const prev = useMemo(() => settlementPreview(bid.pricePerQtl, bid.quantityQtl, fees), [bid, fees]);
  async function confirm() {
    setBusy(true);
    try { await acceptBid(lot.id, bid.id); toast(t('bid.acceptedToast'), 'success'); setOpen(false); }
    catch (e) { toast(errorMessage(e, t), 'error'); setBusy(false); }
  }
  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}>{t('bid.accept')}</Button>
      {open && (
        <Modal title={t('bid.confirmTitle')} onClose={() => setOpen(false)}>
          <p className="small">{t('bid.confirmBody', { buyer: bid.buyerName, price: rupees(bid.pricePerQtl), qty: qty(bid.quantityQtl) })}</p>
          <table className="table"><tbody>
            <tr><td>{t('settle.sale')}</td><td className="r num">{rupees(prev.sale)}</td></tr>
            <tr><td>{t('fees.platform')} ({fees.platformFeePercent}%)</td><td className="r num">−{rupees(prev.fee)}</td></tr>
            <tr><td>{t('fees.logistics')} (₹{fees.logisticsRsPerQtl}/qtl)</td><td className="r num">−{rupees(prev.logistics)}</td></tr>
            <tr><td><strong>{t('settle.net')}</strong></td><td className="r num"><strong>{rupees(prev.net)}</strong></td></tr>
          </tbody></table>
          <p className="xs muted" style={{ marginTop: 8 }}>{t('bid.confirmNote')}</p>
          <div className="form-actions"><Button variant="ghost" onClick={() => setOpen(false)}>{t('common.cancel')}</Button><Button onClick={confirm} loading={busy}>{t('bid.confirm')}</Button></div>
        </Modal>
      )}
    </>
  );
}

export function SettlementCard({ s, names, uid }: { s: Settlement; names: Record<string, string>; uid: string }) {
  const { t } = useI18n();
  return (
    <Card>
      <div className="card-header"><h2 style={{ fontSize: 'var(--fs-lg)' }}>🧾 {t('settle.title')}</h2><span className="small muted">{s.buyerName} · {rupees(s.pricePerQtl)}/qtl × {qty(s.quantityQtl)}</span></div>
      <Alert tone="info">{t('settle.statementNote')}</Alert>
      <div className="grid-4" style={{ margin: '12px 0' }}>
        <Stat label={t('settle.sale')} value={rupees(s.sale)} />
        <Stat label={`${t('fees.platform')} (${s.platformFeePercent}%)`} value={rupees(s.fee)} />
        <Stat label={t('fees.logistics')} value={rupees(s.logistics)} />
        <Stat label={t('settle.net')} value={rupees(s.net)} />
      </div>
      <div className="table-wrap"><table className="table">
        <thead><tr><th>{t('lot.farmer')}</th><th className="r">{t('form.quantity')}</th><th className="r">{t('settle.amount')}</th><th>{t('settle.payment')}</th></tr></thead>
        <tbody>{s.shares.map((sh, i) => (
          <tr key={sh.farmerId} className={sh.farmerId === uid ? 'best' : ''}>
            <td>{names[sh.farmerId] || `${t('lot.farmer')} ${i + 1}`}{sh.farmerId === uid && <> <Badge tone="green">{t('lot.you')}</Badge></>}</td>
            <td className="r num">{qty(sh.quantityQtl)}</td><td className="r num"><strong>{rupees(sh.amount)}</strong></td>
            <td>{sh.paymentStatus === 'paid'
              ? <><Badge tone="green">{t('settle.paid')}</Badge>{sh.paymentRef && <div className="xs muted">{t('settle.ref')}: {sh.paymentRef}</div>}</>
              : <Badge tone="gold">{t('settle.pending')}</Badge>}</td>
          </tr>))}
        </tbody></table></div>
    </Card>
  );
}
