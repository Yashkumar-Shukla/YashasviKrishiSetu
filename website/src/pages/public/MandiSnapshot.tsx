import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../../i18n/I18nProvider';
import { mandiHistory } from '../../data/api';
import { isConfigured } from '../../lib/firebase';
import { rupees } from '../../lib/format';
import { DemoBadge, Skeleton } from '../../components/ui';

const SNAPSHOT_CROPS = ['Wheat', 'Mustard', 'Paddy (Basmati)', 'Maize'];

interface Row { crop: string; avg: number; high: { market: string; modal: number }; date: string; markets: number; demo: boolean }

/** Live average and best mandi per crop. Renders only in the browser (skeleton when prerendered). */
export default function MandiSnapshot() {
  const { t, crop } = useI18n();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!isConfigured) { setFailed(true); return; }
    let alive = true;
    Promise.all(SNAPSHOT_CROPS.map(async (c) => {
      const days = await mandiHistory(c, 1);
      const day = days[days.length - 1];
      if (!day) return null;
      const entries = Object.entries(day.markets);
      const avg = entries.reduce((s, [, p]) => s + p.modal, 0) / entries.length;
      const [m, p] = entries.reduce((a, b) => (b[1].modal > a[1].modal ? b : a));
      return { crop: c, avg, high: { market: m, modal: p.modal }, date: day.date, markets: entries.length, demo: !!day.demo } as Row;
    })).then((r) => alive && setRows(r.filter(Boolean) as Row[]), () => alive && setFailed(true));
    return () => { alive = false; };
  }, []);

  if (failed) return <p className="muted">{t('mandi.unavailable')}</p>;
  if (!rows) return <div className="grid-4">{SNAPSHOT_CROPS.map((c) => <div key={c} className="card"><Skeleton lines={3} /></div>)}</div>;
  if (!rows.length) return <p className="muted">{t('mandi.noDataYet')}</p>;
  return (
    <div className="grid-4">
      {rows.map((r) => (
        <Link key={r.crop} to={`/mandi-bhav?crop=${encodeURIComponent(r.crop)}`} className="card card-link">
          <div className="row-between"><strong>{crop(r.crop)}</strong>{r.demo && <DemoBadge />}</div>
          <div className="stat-value" style={{ marginTop: 8 }}>{rupees(r.avg)}<span className="small muted"> /qtl</span></div>
          <div className="small muted">{t('mandi.avgOf', { n: r.markets })}</div>
          <div className="small" style={{ marginTop: 8 }}>{t('mandi.highest')}: <strong>{r.high.market}</strong> {rupees(r.high.modal)}</div>
          <div className="xs muted">{t('mandi.asOf', { date: r.date })}</div>
        </Link>
      ))}
    </div>
  );
}
