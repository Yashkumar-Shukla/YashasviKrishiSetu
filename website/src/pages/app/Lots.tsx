import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../../i18n/I18nProvider';
import { useAuth } from '../../auth/AuthProvider';
import { useQuery, as } from '../../data/hooks';
import type { Bid } from '../../data/types';
import { refs } from '../../data/api';
import { Card, EmptyState, ErrorState, Field, PageHead, Select, Skeleton, Tabs } from '../../components/ui';
import { LotCard, mapLot } from '../../components/LotCard';
import { CROPS, GRADES } from '../../lib/constants';

export default function Lots() {
  const { profile } = useAuth();
  return profile?.role === 'farmer' ? <MyPools /> : <Marketplace />;
}

function MyPools() {
  const { t } = useI18n();
  const { profile } = useAuth();
  const lots = useQuery(refs.myLots(profile!.uid), mapLot, [profile!.uid]);
  const [tab, setTab] = useState<'active' | 'done'>('active');
  const active = lots.data.filter((l) => ['forming', 'open'].includes(l.status));
  const done = lots.data.filter((l) => !['forming', 'open'].includes(l.status));
  const list = tab === 'active' ? active : done;
  return (
    <div className="stack">
      <PageHead title={t('nav.myPools')} subtitle={t('lots.poolsSub')} actions={<Link to="/app/pools/new" className="btn btn-primary">🤝 {t('dash.createPool')}</Link>} />
      <Tabs label={t('nav.myPools')} value={tab} onChange={setTab} tabs={[{ id: 'active', label: t('lots.active'), count: active.length }, { id: 'done', label: t('lots.completed'), count: done.length }]} />
      {lots.loading ? <Card><Skeleton /></Card> : lots.error ? <Card><ErrorState error={lots.error} /></Card> : list.length === 0
        ? <Card><EmptyState icon="🤝" title={t('lots.noPools')} body={t('lots.noPoolsBody')} action={<Link to="/app/nearby" className="btn btn-primary">{t('dash.findNearby')}</Link>} /></Card>
        : <div className="grid-3">{list.map((l) => <LotCard key={l.id} lot={l} />)}</div>}
    </div>
  );
}

function Marketplace() {
  const { t, crop } = useI18n();
  const { profile } = useAuth();
  const uid = profile!.uid;
  const open = useQuery(refs.openLots(), mapLot, []);
  const won = useQuery(refs.wonLots(uid), mapLot, [uid]);
  const [tab, setTab] = useState<'open' | 'mine' | 'won'>('open');
  const [cropF, setCropF] = useState('');
  const [gradeF, setGradeF] = useState('');
  const [sort, setSort] = useState<'new' | 'qty' | 'closing'>('new');
  const myBids = useQuery(refs.myBids(uid), as<Bid>, [uid]);
  const mine = useMemo(() => { const ids = new Set(myBids.data.map((b) => b.lotId)); return open.data.filter((l) => ids.has(l.id)); }, [open.data, myBids.data]);
  const list = useMemo(() => {
    let xs = tab === 'open' ? open.data : tab === 'mine' ? mine : won.data;
    if (cropF) xs = xs.filter((l) => l.crop === cropF);
    if (gradeF) xs = xs.filter((l) => l.grade === gradeF);
    if (sort === 'qty') xs = [...xs].sort((a, b) => b.totalQtl - a.totalQtl);
    if (sort === 'closing') xs = [...xs].sort((a, b) => (a.closesAt?.toMillis() ?? 0) - (b.closesAt?.toMillis() ?? 0));
    return xs;
  }, [tab, open.data, mine, won.data, cropF, gradeF, sort]);
  const loading = tab === 'won' ? won.loading : open.loading;
  const error = tab === 'won' ? won.error : open.error;
  return (
    <div className="stack">
      <PageHead title={t('nav.marketplace')} subtitle={t('lots.marketSub')} />
      <Tabs label={t('nav.marketplace')} value={tab} onChange={setTab} tabs={[
        { id: 'open', label: t('lots.openLots'), count: open.data.length }, { id: 'mine', label: t('lots.myBids'), count: mine.length }, { id: 'won', label: t('lots.won'), count: won.data.length },
      ]} />
      <div className="form-grid">
        <Field label={t('form.crop')}>{(p) => <Select {...p} value={cropF} onChange={(e) => setCropF(e.target.value)}><option value="">{t('common.all')}</option>{CROPS.map((c) => <option key={c} value={c}>{crop(c)}</option>)}</Select>}</Field>
        <Field label={t('form.grade')}>{(p) => <Select {...p} value={gradeF} onChange={(e) => setGradeF(e.target.value)}><option value="">{t('common.all')}</option>{GRADES.map((g) => <option key={g}>{g}</option>)}</Select>}</Field>
        <Field label={t('mandi.sortBy')}>{(p) => <Select {...p} value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}><option value="new">{t('lots.sort.new')}</option><option value="qty">{t('lots.sort.qty')}</option><option value="closing">{t('lots.sort.closing')}</option></Select>}</Field>
      </div>
      {loading ? <Card><Skeleton /></Card> : error ? <Card><ErrorState error={error} /></Card> : list.length === 0
        ? <Card><EmptyState icon="🛒" title={t('lots.emptyOpen')} body={t('lots.emptyOpenBody')} action={<Link to="/app/requirements" className="btn btn-primary">{t('req.post')}</Link>} /></Card>
        : <div className="grid-3">{list.map((l) => <LotCard key={l.id} lot={l} />)}</div>}
    </div>
  );
}
