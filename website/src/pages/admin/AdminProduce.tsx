import { useMemo, useState } from 'react';
import { useI18n } from '../../i18n/I18nProvider';
import { useQuery, as } from '../../data/hooks';
import { adminVerifyProduce, refs } from '../../data/api';
import type { Produce } from '../../data/types';
import { Badge, Button, Card, EmptyState, ErrorState, PageHead, Skeleton, Tabs } from '../../components/ui';
import { useToast } from '../../components/Toast';
import { qty, dateStr } from '../../lib/format';
import { errorMessage } from '../../lib/errors';

export default function AdminProduce() {
  const { t, crop, lang } = useI18n();
  const list = useQuery(refs.allProduce(), as<Produce>, []);
  const [tab, setTab] = useState<'pending' | 'verified'>('pending');
  const [busy, setBusy] = useState<string | null>(null);
  const toast = useToast();
  const rows = useMemo(() => list.data.filter((p) => (tab === 'pending' ? !p.labVerified : p.labVerified)), [list.data, tab]);
  async function verify(p: Produce, ok: boolean) {
    const note = window.prompt(t('admin.verifyNote'), ok ? `Lab verified grade ${p.grade}` : '') ?? '';
    setBusy(p.id);
    try { await adminVerifyProduce(p.id, ok, note); toast(t('admin.verified'), 'success'); } catch (e) { toast(errorMessage(e, t), 'error'); } finally { setBusy(null); }
  }
  return (
    <div className="stack">
      <PageHead title={t('admin.produce')} subtitle={t('admin.produceSub')} />
      <Tabs label={t('admin.produce')} value={tab} onChange={setTab} tabs={[{ id: 'pending', label: t('admin.pendingVerify'), count: list.data.filter((p) => !p.labVerified).length }, { id: 'verified', label: t('produce.labVerified') }]} />
      {list.loading ? <Card><Skeleton /></Card> : list.error ? <Card><ErrorState error={list.error} /></Card> : rows.length === 0 ? <Card><EmptyState icon="🔬" title={t('admin.nothingHere')} /></Card> : (
        <div className="table-wrap"><table className="table">
          <thead><tr><th>{t('lot.farmer')}</th><th>{t('form.crop')}</th><th>{t('form.grade')}</th><th className="r">{t('form.quantity')}</th><th>{t('form.moisture')}</th><th>{t('produce.status')}</th><th>{t('produce.added')}</th><th /></tr></thead>
          <tbody>{rows.map((p) => (
            <tr key={p.id}>
              <td><strong>{p.farmerName}</strong><div className="xs muted">{p.farmerId} · {p.village}</div></td>
              <td>{crop(p.crop)}<div className="xs muted">{p.variety}</div></td><td>{p.grade}</td><td className="r num">{qty(p.quantityQtl)}</td>
              <td>{p.moisturePct}%</td><td><Badge>{t(`produce.st.${p.status}`)}</Badge></td><td className="small">{dateStr(p.createdAt, lang)}</td>
              <td className="r nowrap">{p.labVerified
                ? <Button size="sm" variant="ghost" loading={busy === p.id} onClick={() => verify(p, false)}>{t('admin.unverify')}</Button>
                : <Button size="sm" loading={busy === p.id} onClick={() => verify(p, true)}>✓ {t('admin.verify')}</Button>}</td>
            </tr>))}
          </tbody></table></div>
      )}
    </div>
  );
}
