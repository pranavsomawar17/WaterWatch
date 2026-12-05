import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyRound, Plus, UserCheck, UserX } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { Organization, RoleName } from '../types';
import { Button, Card, LoadingState, Modal } from '../components/ui/Primitives';

interface UserRow {
  id: string;
  email: string;
  fullName: string;
  phone?: string | null;
  preferredLanguage: 'en' | 'hi' | 'mr';
  role: RoleName;
  organizationId: string | null;
  isActive: boolean;
  lastLoginAt?: string | null;
  organization?: { id: string; name: string; code: string } | null;
}

const ROLES: RoleName[] = [
  'SUPER_ADMIN',
  'ORG_ADMIN',
  'COMMITTEE_MEMBER',
  'INSPECTOR',
  'REPAIR_WORKER',
];

export const UsersPage: React.FC = () => {
  const { t } = useTranslation();
  const { user: currentUser } = useAuth();

  const [users, setUsers] = useState<UserRow[]>([]);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<RoleName>('INSPECTOR');
  const [preferredLanguage, setPreferredLanguage] = useState<'en' | 'hi' | 'mr'>('en');
  const [organizationId, setOrganizationId] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const [resetTarget, setResetTarget] = useState<UserRow | null>(null);
  const [resetNewPass, setResetNewPass] = useState('');

  const loadUsers = useCallback(() => {
    setLoading(true);
    apiRequest<{ users: UserRow[] }>('/api/users')
      .then((res) => setUsers(res.users))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadUsers();
    apiRequest<{ organizations: Organization[] }>('/api/organizations')
      .then((res) => {
        setOrganizations(res.organizations);
        if (res.organizations[0]) {
          setOrganizationId(currentUser?.organizationId || res.organizations[0].id);
        }
      })
      .catch(() => {});
  }, [loadUsers, currentUser?.organizationId]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    try {
      await apiRequest('/api/users', {
        method: 'POST',
        body: JSON.stringify({
          email,
          password,
          fullName,
          phone: phone || null,
          preferredLanguage,
          role,
          organizationId: organizationId || null,
        }),
      });
      setCreateOpen(false);
      setEmail('');
      setPassword('');
      setFullName('');
      setPhone('');
      loadUsers();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to create user');
    }
  };

  const toggleActive = async (u: UserRow) => {
    await apiRequest(`/api/users/${u.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: !u.isActive }),
    });
    loadUsers();
  };

  const handleAdminPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    await apiRequest(`/api/users/${resetTarget.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ newPassword: resetNewPass }),
    });
    setResetTarget(null);
    setResetNewPass('');
  };

  const allowedRoles =
    currentUser?.role === 'SUPER_ADMIN'
      ? ROLES
      : ROLES.filter((r) => r !== 'SUPER_ADMIN');

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-neutral-100">
            {t('users.title')}
          </h1>
          <p className="text-sm text-slate-500">{t('users.subtitle')}</p>
        </div>
        <Button size="sm" onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          {t('users.addUser')}
        </Button>
      </div>

      {loading ? (
        <LoadingState />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 dark:border-neutral-700 bg-slate-50 dark:bg-neutral-800 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">{t('users.fullName')}</th>
                <th className="px-4 py-3">{t('users.role')}</th>
                <th className="px-4 py-3">{t('sources.organization')}</th>
                <th className="px-4 py-3">{t('users.status')}</th>
                <th className="px-4 py-3">{t('app.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-neutral-700">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3">
                    <p className="font-bold text-slate-900 dark:text-neutral-100">
                      {u.fullName}
                    </p>
                    <p className="text-xs text-slate-500">
                      {u.email} {u.phone ? `• ${u.phone}` : ''}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold">
                    {t(`roles.${u.role}`)}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {u.organization?.name || 'Platform Global'}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        u.isActive
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {u.isActive ? t('users.active') : t('users.inactive')}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1.5">
                      {u.id !== currentUser?.id && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => toggleActive(u)}
                        >
                          {u.isActive ? (
                            <>
                              <UserX className="h-3.5 w-3.5 text-rose-600" />
                              {t('users.deactivate')}
                            </>
                          ) : (
                            <>
                              <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
                              {t('users.activate')}
                            </>
                          )}
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setResetTarget(u);
                          setResetNewPass('');
                        }}
                        title={t('users.resetPassword')}
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {/* Create User Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={t('users.addUser')}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleCreate} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold mb-1">{t('users.fullName')} *</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">{t('auth.email')} *</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">{t('auth.password')} *</label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">{t('users.phone')}</label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">{t('users.role')}</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as RoleName)}
                className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
              >
                {allowedRoles.map((r) => (
                  <option key={r} value={r}>
                    {t(`roles.${r}`)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                {t('users.preferredLanguage')}
              </label>
              <select
                value={preferredLanguage}
                onChange={(e) =>
                  setPreferredLanguage(e.target.value as 'en' | 'hi' | 'mr')
                }
                className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
              >
                <option value="en">English</option>
                <option value="hi">हिन्दी</option>
                <option value="mr">मराठी</option>
              </select>
            </div>
          </div>
          {currentUser?.role === 'SUPER_ADMIN' && (
            <div>
              <label className="block text-xs font-semibold mb-1">
                {t('sources.organization')}
              </label>
              <select
                value={organizationId}
                onChange={(e) => setOrganizationId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
              >
                {organizations.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {formError && (
            <div className="rounded-lg bg-rose-50 border border-rose-200 p-2.5 text-xs text-rose-700">
              {formError}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              {t('app.cancel')}
            </Button>
            <Button type="submit">{t('app.save')}</Button>
          </div>
        </form>
      </Modal>

      {/* Admin Reset Password Modal */}
      <Modal
        open={Boolean(resetTarget)}
        onClose={() => setResetTarget(null)}
        title={`${t('users.resetPassword')} — ${resetTarget?.fullName || ''}`}
        maxWidth="max-w-sm"
      >
        <form onSubmit={handleAdminPasswordReset} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1">
              {t('auth.newPassword')} *
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={resetNewPass}
              onChange={(e) => setResetNewPass(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setResetTarget(null)}>
              {t('app.cancel')}
            </Button>
            <Button type="submit">{t('app.save')}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
