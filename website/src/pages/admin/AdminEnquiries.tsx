import { useI18n } from '../../i18n/I18nProvider';
import { useQuery, as } from '../../data/hooks';
import { adminSetEnquiryStatus, refs } from '../../data/api';
import type { Enquiry } from '../../data/types';
import { Card, EmptyState, ErrorState, PageHead, Select, Skeleton } from '../../components/ui';
import { dateTimeStr } from '../../lib/format';

export default function AdminEnquiries() {
  const { t, lang } = useI18n();
  const list = useQuery(refs.enquiries(), as<Enquiry>, []);
  return (
    <div className="stack">
      <PageHead title={t('admin.enquiries')} />
      {list.loading ? <Card><Skeleton /></Card> : list.error ? <Card><ErrorState error={list.error} /></Card> : list.data.length === 0 ? <Card><EmptyState icon="✉️" title={t('admin.noEnquiries')} /></Card> : (
        <div className="stack">{list.data.map((e) => (
          <Card key={e.id} className="card-tight">
            <div className="row-between">
              <div><strong>{e.name}</strong> · <a href={`tel:+91${e.phone}`}>+91 {e.phone}</a>{e.email && <> · <a href={`mailto:${e.email}`}>{e.email}</a></>} · <span className="badge">{t(`contact.role.${e.role}`)}</span></div>
              <div className="row"><span className="xs muted">{dateTimeStr(e.createdAt, lang)}</span>
                <Select aria-label={t('admin.status')} value={e.status} onChange={(ev) => adminSetEnquiryStatus(e.id, ev.target.value)} style={{ minHeight: 34, padding: '2px 8px' }}>
                  {['new', 'contacted', 'closed'].map((s) => <option key={s} value={s}>{t(`enq.${s}`)}</option>)}
                </Select></div>
            </div>
            <p className="small" style={{ marginTop: 8, whiteSpace: 'pre-wrap' }}>{e.message}</p>
          </Card>))}
        </div>
      )}
    </div>
  );
}
