import React from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  CheckCircle2,
  CloudOff,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { useOffline } from '../../contexts/OfflineContext';
import { Button, Modal } from '../ui/Primitives';

export const SyncDrawer: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  const { t } = useTranslation();
  const {
    isOnline,
    isSyncing,
    queueItems,
    syncNow,
    resolveConflictOverwrite,
    discardQueueItem,
  } = useOffline();

  return (
    <Modal open={open} onClose={onClose} title={t('offline.queueTitle')} maxWidth="max-w-xl">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 dark:bg-neutral-800 p-3.5 border border-slate-200 dark:border-neutral-700">
          <div className="flex items-center gap-2.5 text-sm">
            {isOnline ? (
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            ) : (
              <CloudOff className="h-5 w-5 text-amber-600" />
            )}
            <div>
              <p className="font-semibold">
                {isOnline ? t('offline.online') : t('offline.offline')}
              </p>
              <p className="text-xs text-slate-500 dark:text-neutral-300">
                {t('offline.queueSubtitle')}
              </p>
            </div>
          </div>
          <Button
            size="sm"
            disabled={!isOnline || isSyncing || queueItems.length === 0}
            onClick={() => syncNow()}
          >
            <RefreshCw className={`h-4 w-4 ${isSyncing ? 'animate-spin' : ''}`} />
            {isSyncing ? t('offline.syncing') : t('offline.syncNow')}
          </Button>
        </div>

        {queueItems.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-neutral-700 p-8 text-center text-sm text-slate-500">
            {t('offline.emptyQueue')}
          </div>
        ) : (
          <div className="space-y-3">
            {queueItems.map((item) => (
              <div
                key={item.id}
                className={`rounded-xl border p-4 ${
                  item.status === 'CONFLICT'
                    ? 'border-rose-300 bg-rose-50/70 dark:border-rose-800 dark:bg-rose-950/30'
                    : 'border-slate-200 dark:border-neutral-700 bg-white dark:bg-neutral-900'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-sm text-slate-900 dark:text-neutral-100">
                      {item.label}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {item.type} • {new Date(item.createdAt).toLocaleString()}
                    </p>
                    <span
                      className={`mt-2 inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        item.status === 'CONFLICT'
                          ? 'bg-rose-600 text-white'
                          : item.status === 'FAILED'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-sky-100 text-sky-800'
                      }`}
                    >
                      {item.status === 'CONFLICT'
                        ? t('offline.statusConflict')
                        : item.status === 'FAILED'
                          ? t('offline.statusFailed')
                          : item.status === 'SYNCING'
                            ? t('offline.statusSyncing')
                            : t('offline.statusPending')}
                    </span>
                  </div>
                  {item.status !== 'CONFLICT' && (
                    <button
                      type="button"
                      onClick={() => discardQueueItem(item.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-rose-600"
                      title={t('offline.discardMine')}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>

                {item.errorMessage && (
                  <p className="mt-2 text-xs text-rose-700 dark:text-rose-300">
                    {item.errorMessage}
                  </p>
                )}

                {item.status === 'CONFLICT' && (
                  <div className="mt-3 rounded-lg border border-rose-200 dark:border-rose-800 bg-white dark:bg-neutral-900 p-3 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      <span>{t('offline.conflictAlert')}</span>
                    </div>
                    {item.conflictDetails?.serverStatus && (
                      <p className="text-xs text-slate-600 dark:text-neutral-300">
                        Server status: <strong>{item.conflictDetails.serverStatus}</strong> (
                        {new Date(item.conflictDetails.serverUpdatedAt).toLocaleString()})
                      </p>
                    )}
                    <div className="flex flex-wrap gap-2 pt-1">
                      <Button
                        size="sm"
                        variant="primary"
                        disabled={!isOnline || isSyncing}
                        onClick={() => resolveConflictOverwrite(item.id)}
                      >
                        {t('offline.overwriteWithMine')}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => discardQueueItem(item.id)}
                      >
                        {t('offline.discardMine')}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
};
