import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Bell, Check, CheckCheck } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { NotificationItem } from '../types';
import { Button, Card, EmptyState, LoadingState } from '../components/ui/Primitives';

export const NotificationsPage: React.FC = () => {
  const { t } = useTranslation();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadNotifications = useCallback(() => {
    setLoading(true);
    apiRequest<{ notifications: NotificationItem[] }>(
      `/api/notifications?unreadOnly=${unreadOnly}`
    )
      .then((res) => setNotifications(res.notifications))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [unreadOnly]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const markRead = async (id: string) => {
    await apiRequest(`/api/notifications/${id}/read`, { method: 'PATCH' });
    loadNotifications();
    window.dispatchEvent(new CustomEvent('waterwatch:notifications-changed'));
  };

  const markAllRead = async () => {
    await apiRequest('/api/notifications/read-all', { method: 'POST' });
    loadNotifications();
    window.dispatchEvent(new CustomEvent('waterwatch:notifications-changed'));
  };

  const renderTitle = (n: NotificationItem) => {
    if (n.titleKey) {
      return t(n.titleKey, n.metadata || {});
    }
    return n.title;
  };

  const renderMessage = (n: NotificationItem) => {
    if (n.messageKey) {
      return t(n.messageKey, n.metadata || {});
    }
    return n.message;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-neutral-100">
            {t('notifications.title')}
          </h1>
          <p className="text-sm text-slate-500">{t('notifications.subtitle')}</p>
        </div>

        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={unreadOnly}
              onChange={(e) => setUnreadOnly(e.target.checked)}
              className="rounded border-slate-300"
            />
            <span>{t('notifications.unreadOnly')}</span>
          </label>
          <Button variant="outline" size="sm" onClick={markAllRead}>
            <CheckCheck className="h-4 w-4" />
            {t('notifications.markAllRead')}
          </Button>
        </div>
      </div>

      {loading ? (
        <LoadingState />
      ) : notifications.length === 0 ? (
        <EmptyState title={t('notifications.empty')} />
      ) : (
        <div className="space-y-2.5">
          {notifications.map((n) => (
            <Card
              key={n.id}
              className={`p-4 flex items-start justify-between gap-3 ${
                !n.isRead
                  ? 'border-water-300 bg-water-50/40 dark:bg-water-950/20'
                  : 'opacity-80'
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`rounded-xl p-2 ${
                    n.type.includes('CRITICAL') || n.type.includes('OVERDUE')
                      ? 'bg-rose-100 text-rose-700'
                      : 'bg-water-100 text-water-700'
                  }`}
                >
                  <Bell className="h-4 w-4" />
                </div>
                <div>
                  <p className="font-bold text-sm text-slate-900 dark:text-neutral-100">
                    {renderTitle(n)}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-neutral-200 mt-0.5">
                    {renderMessage(n)}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    {new Date(n.createdAt).toLocaleString()}
                  </p>
                </div>
              </div>
              {!n.isRead && (
                <Button variant="ghost" size="sm" onClick={() => markRead(n.id)}>
                  <Check className="h-4 w-4" />
                </Button>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
