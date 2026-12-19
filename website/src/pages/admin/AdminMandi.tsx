import { useState } from 'react';
import { useI18n } from '../../i18n/I18nProvider';
import { useDoc } from '../../data/hooks';
import { adminRunMandiImport, refs } from '../../data/api';
import { Alert, Button, Card, PageHead } from '../../components/ui';
import { useToast } from '../../components/Toast';
import { dateTimeStr } from '../../lib/format';
import { errorMessage } from '../../lib/errors';

export default function AdminMandi() {
  const { t, lang } = useI18n();
  const sync = useDoc(refs.mandiSync(), (_, d) => d as { lastRunAt?: { toDate(): Date }; ok?: boolean; source?: string; result?: string }, []);
  const [busy, setBusy] = useState(false);
  const [out, setOut] = useState<string>('');
  const toast = useToast();
  let parsed: Record<string, { rows?: number; error?: string }> = {};
  try { parsed = sync.data?.result ? JSON.parse(sync.data.result) : {}; } catch { /* ignore */ }
  async function run() {
    setBusy(true); setOut('');
    try { const r = await adminRunMandiImport(); setOut(JSON.stringify(r, null, 2)); toast(t('admin.importDone'), 'success'); }
    catch (e) { toast(errorMessage(e, t), 'error'); }
    finally { setBusy(false); }
  }
  return (
    <div className="stack">
      <PageHead title={t('admin.mandi')} subtitle={t('admin.mandiSub')} actions={<Button onClick={run} loading={busy}>▶ {t('admin.runNow')}</Button>} />
      <Card>
        <p><strong>{t('admin.lastRun')}:</strong> {sync.data?.lastRunAt ? `${dateTimeStr(sync.data.lastRunAt, lang)} (${sync.data.source})` : t('admin.neverRun')} {sync.data && (sync.data.ok ? '✅' : '⚠️')}</p>
        {Object.keys(parsed).length > 0 && (
          <div className="table-wrap"><table className="table"><thead><tr><th>{t('form.crop')}</th><th className="r">{t('admin.rows')}</th><th>{t('admin.error')}</th></tr></thead>
            <tbody>{Object.entries(parsed).map(([c, r]) => <tr key={c}><td>{c}</td><td className="r num">{r.rows ?? '—'}</td><td className="small" style={{ color: 'var(--danger-600)' }}>{r.error ?? ''}</td></tr>)}</tbody></table></div>
        )}
      </Card>
      <Alert tone="info">{t('admin.mandiInfo')}</Alert>
      {out && <pre className="card small" style={{ overflowX: 'auto' }}>{out}</pre>}
    </div>
  );
}
