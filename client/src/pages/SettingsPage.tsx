import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Database, RefreshCw, Shield, Trash2 } from 'lucide-react';
import { apiRequest, downloadAuthenticatedFile } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { useOffline } from '../contexts/OfflineContext';
import { setAppLanguage, SupportedLang } from '../i18n';
import { Button, Card, LanguageSwitcher } from '../components/ui/Primitives';

interface SessionRow {
  id: string;
  userAgent?: string | null;
  ipAddress?: string | null;
  createdAt: string;
  isCurrent: boolean;
}

interface AuditLogRow {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  createdAt: string;
  user?: { fullName: string; email: string } | null;
}

export const SettingsPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { user, refreshMe, hasRole } = useAuth();
  const { prefetchFieldData } = useOffline();

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [profileNotice, setProfileNotice] = useState<string | null>(null);

  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRow[]>([]);
  const [cacheRefreshed, setCacheRefreshed] = useState(false);

  const loadSessions = () => {
    apiRequest<{ sessions: SessionRow[] }>('/api/auth/sessions')
      .then((res) => setSessions(res.sessions))
      .catch(() => {});
  };

  useEffect(() => {
    loadSessions();
    if (hasRole('SUPER_ADMIN', 'ORG_ADMIN')) {
      apiRequest<{ logs: AuditLogRow[] }>('/api/admin/audit-logs')
        .then((res) => setAuditLogs(res.logs.slice(0, 20)))
        .catch(() => {});
    }
  }, [hasRole]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileNotice(null);
    try {
      const lang = (i18n.language || 'en').slice(0, 2) as SupportedLang;
      await apiRequest('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          fullName,
          phone: phone || null,
          preferredLanguage: lang,
          ...(newPassword ? { currentPassword, newPassword } : {}),
        }),
      });
      setAppLanguage(lang);
      await refreshMe();
      setCurrentPassword('');
      setNewPassword('');
      setProfileNotice('Profile & settings saved.');
    } catch (err) {
      setProfileNotice(err instanceof Error ? err.message : 'Update failed');
    }
  };

  const revokeSession = async (id: string) => {
    await apiRequest(`/api/auth/sessions/${id}`, { method: 'DELETE' });
    loadSessions();
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold text-slate-900 dark:text-neutral-100">
        {t('settings.title')}
      </h1>

      <div className="grid lg:grid-cols-2 gap-5">
        <Card className="p-5 space-y-4">
          <h2 className="font-bold text-base">{t('settings.profileSection')}</h2>
          <form onSubmit={handleSaveProfile} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold mb-1">
                {t('users.fullName')}
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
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

            <div>
              <label className="block text-xs font-semibold mb-1">{t('app.language')}</label>
              <LanguageSwitcher />
            </div>

            <div className="border-t border-slate-200 dark:border-neutral-700 pt-3 space-y-2">
              <p className="text-xs font-bold text-slate-600 dark:text-neutral-200">
                {t('settings.passwordSection')} ({t('app.optional')})
              </p>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder={t('settings.currentPassword')}
                className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
              />
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder={t('auth.newPassword')}
                className="w-full rounded-lg border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm"
              />
            </div>

            {profileNotice && (
              <p className="text-xs font-semibold text-water-700">{profileNotice}</p>
            )}

            <Button type="submit">{t('app.save')}</Button>
          </form>
        </Card>

        <div className="space-y-5">
          <Card className="p-5 space-y-3">
            <h2 className="font-bold text-base">{t('settings.backupSection')}</h2>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={async () => {
                  await prefetchFieldData();
                  setCacheRefreshed(true);
                }}
              >
                <RefreshCw className="h-4 w-4" />
                {t('settings.refreshOfflineCache')}
              </Button>
              {hasRole('SUPER_ADMIN', 'ORG_ADMIN') && (
                <Button
                  size="sm"
                  onClick={() =>
                    downloadAuthenticatedFile(
                      '/api/admin/backup',
                      `waterwatch-backup-${new Date().toISOString().slice(0, 10)}.json`
                    )
                  }
                >
                  <Database className="h-4 w-4" />
                  {t('settings.downloadBackup')}
                </Button>
              )}
            </div>
            {cacheRefreshed && (
              <p className="text-xs text-emerald-600 font-semibold">
                Offline field cache updated.
              </p>
            )}
          </Card>

          <Card className="p-5 space-y-3">
            <h2 className="font-bold text-base">{t('settings.sessionsSection')}</h2>
            <div className="space-y-2">
              {sessions.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-neutral-700 p-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold truncate">
                      {s.userAgent || 'Browser Session'}
                      {s.isCurrent && (
                        <span className="ml-2 rounded bg-emerald-100 text-emerald-800 px-2 py-0.5 text-[10px]">
                          {t('settings.currentSession')}
                        </span>
                      )}
                    </p>
                    <p className="text-slate-400">
                      {new Date(s.createdAt).toLocaleString()}
                    </p>
                  </div>
                  {!s.isCurrent && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => revokeSession(s.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      {auditLogs.length > 0 && (
        <Card className="p-5 space-y-3">
          <h2 className="font-bold text-base flex items-center gap-2">
            <Shield className="h-5 w-5 text-water-700" />
            {t('settings.auditSection')}
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 dark:border-neutral-700 text-slate-500">
                <tr>
                  <th className="py-2">Time</th>
                  <th className="py-2">User</th>
                  <th className="py-2">Action</th>
                  <th className="py-2">Entity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-neutral-700">
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2 text-slate-500">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="py-2 font-medium">
                      {log.user?.fullName || 'System'}
                    </td>
                    <td className="py-2 font-mono">{log.action}</td>
                    <td className="py-2">
                      {log.entityType} ({log.entityId.slice(0, 8)})
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
};
