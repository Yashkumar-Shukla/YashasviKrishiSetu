import { Link } from 'react-router-dom';
import { useI18n } from '../../i18n/I18nProvider';
import { useAuth } from '../../auth/AuthProvider';
import { useQuery, as } from '../../data/hooks';
import { markAllRead, markRead, refs } from '../../data/api';
import type { AppNotification } from '../../data/types';
import { Button, Card, EmptyState, ErrorState, PageHead, Skeleton } from '../../components/ui';
import { dateTimeStr } from '../../lib/format';

export default function Notifications() {
  const { t, lang } = useI18n();
  const { profile } = useAuth();
  const uid = profile!.uid;
  const list = useQuery(refs.notifications(uid), as<AppNotification>, [uid]);
  const unread = list.data.filter((n) => !n.read);
  return (
    <div className="stack">
      <PageHead title={t('nav.notifications')} actions={unread.length > 0 && <Button variant="outline" size="sm" onClick={() => markAllRead(uid, unread.map((n) => n.id))}>{t('notif.markAll')}</Button>} />
      <Card>
        {list.loading ? <Skeleton /> : list.error ? <ErrorState error={list.error} /> : list.data.length === 0 ? <EmptyState icon="🔔" title={t('notif.empty')} body={t('notif.emptyBody')} /> : (
          <div>{list.data.map((n) => (
            <div key={n.id} className="list-item" style={{ background: n.read ? undefined : 'var(--green-50)', borderRadius: 8, padding: 12 }}>
              <span aria-hidden style={{ fontSize: 20 }}>{n.read ? '🔕' : '🔔'}</span>
              <div className="meta">
                <div className="title">{lang === 'hi' && n.titleHi ? n.titleHi : n.title}</div><div className="small">{lang === 'hi' && n.bodyHi ? n.bodyHi : n.body}</div>
                <div className="xs muted">{dateTimeStr(n.createdAt, lang)}</div>
              </div>
              <div className="row list-actions" style={{ gap: 6 }}>
                {n.link && <Link to={n.link} className="btn btn-outline btn-sm" onClick={() => !n.read && markRead(uid, n.id)}>{t('common.open')}</Link>}
                {!n.read && <Button variant="ghost" size="sm" onClick={() => markRead(uid, n.id)}>{t('notif.markRead')}</Button>}
              </div>
            </div>))}
          </div>
        )}
      </Card>
    </div>
  );
}
