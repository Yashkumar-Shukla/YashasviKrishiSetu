import { useMemo, useState } from 'react';
import { useI18n } from '../../i18n/I18nProvider';
import { useAuth } from '../../auth/AuthProvider';
import { useQuery } from '../../data/hooks';
import { adminSetRole, refs } from '../../data/api';
import type { UserProfile } from '../../data/types';
import { Badge, Card, ErrorState, Field, Input, PageHead, Select, Skeleton } from '../../components/ui';
import { useToast } from '../../components/Toast';
import type { Role } from '../../lib/constants';
import { dateStr } from '../../lib/format';
import { errorMessage } from '../../lib/errors';

const ROLES: Role[] = ['farmer', 'buyer', 'exporter', 'agent', 'admin'];

export default function AdminUsers() {
  const { t, lang } = useI18n();
  const { profile } = useAuth();
  const users = useQuery(refs.users(), (id, d) => ({ uid: id, ...d }) as UserProfile, []);
  const [q, setQ] = useState('');
  const [roleF, setRoleF] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const toast = useToast();
  const list = useMemo(() => users.data.filter((u) => (!roleF || u.role === roleF) && (!q || `${u.name} ${u.mobile} ${u.publicId} ${u.district} ${u.orgName}`.toLowerCase().includes(q.toLowerCase()))), [users.data, q, roleF]);
  async function change(u: UserProfile, role: Role) {
    if (role === u.role || !window.confirm(t('admin.confirmRole', { name: u.name, role: t(`role.${role}`) }))) return;
    setBusy(u.uid);
    try { await adminSetRole(u.uid, role); toast(t('admin.roleChanged'), 'success'); } catch (e) { toast(errorMessage(e, t), 'error'); } finally { setBusy(null); }
  }
  return (
    <div className="stack">
      <PageHead title={t('admin.users')} subtitle={t('admin.usersCount', { n: users.data.length })} />
      <div className="form-grid">
        <Field label={t('mandi.search')}>{(p) => <Input {...p} type="search" value={q} onChange={(e) => setQ(e.target.value)} />}</Field>
        <Field label={t('profile.role')}>{(p) => <Select {...p} value={roleF} onChange={(e) => setRoleF(e.target.value)}><option value="">{t('common.all')}</option>{ROLES.map((r) => <option key={r} value={r}>{t(`role.${r}`)}</option>)}</Select>}</Field>
      </div>
      {users.loading ? <Card><Skeleton /></Card> : users.error ? <Card><ErrorState error={users.error} /></Card> : (
        <div className="table-wrap"><table className="table">
          <thead><tr><th>{t('form.name')}</th><th>{t('profile.id')}</th><th>{t('form.mobile')}</th><th>{t('admin.place')}</th><th>{t('profile.role')}</th><th>{t('admin.joined')}</th></tr></thead>
          <tbody>{list.map((u) => (
            <tr key={u.uid}>
              <td><strong>{u.name}</strong>{u.orgName && <div className="xs muted">{u.orgName}</div>}</td>
              <td className="small">{u.publicId}</td><td className="small nowrap">+91 {u.mobile}</td>
              <td className="small">{[u.village, u.district, u.state].filter(Boolean).join(', ')}</td>
              <td>{u.uid === profile!.uid ? <Badge tone="gold">{t(`role.${u.role}`)}</Badge> : (
                <Select aria-label={t('profile.role')} value={u.role} disabled={busy === u.uid} onChange={(e) => change(u, e.target.value as Role)} style={{ minHeight: 36, padding: '4px 10px' }}>
                  {ROLES.map((r) => <option key={r} value={r}>{t(`role.${r}`)}</option>)}
                </Select>)}</td>
              <td className="small nowrap">{dateStr(u.createdAt, lang)}</td>
            </tr>))}
          </tbody></table></div>
      )}
    </div>
  );
}
