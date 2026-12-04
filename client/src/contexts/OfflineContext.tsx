import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  addToSyncQueue,
  getAllSyncQueueItems,
  removeFromSyncQueue,
  SyncQueueItem,
  updateSyncQueueItem,
} from '../lib/offlineDb';
import { processSyncItem, runSyncQueue } from '../lib/syncManager';
import { apiRequest } from '../lib/api';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface OfflineContextValue {
  isOnline: boolean;
  isSyncing: boolean;
  queueItems: SyncQueueItem[];
  pendingCount: number;
  conflictCount: number;
  canInstallApp: boolean;
  promptInstall: () => Promise<void>;
  enqueueMutation: (
    item: Omit<SyncQueueItem, 'id' | 'status' | 'createdAt'>
  ) => Promise<string>;
  syncNow: () => Promise<{ synced: number; conflicts: number; failed: number }>;
  resolveConflictOverwrite: (id: string) => Promise<void>;
  discardQueueItem: (id: string) => Promise<void>;
  refreshQueue: () => Promise<void>;
  prefetchFieldData: () => Promise<void>;
}

const OfflineContext = createContext<OfflineContextValue | null>(null);

export const OfflineProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [isSyncing, setIsSyncing] = useState(false);
  const [queueItems, setQueueItems] = useState<SyncQueueItem[]>([]);
  const [installPromptEvt, setInstallPromptEvt] =
    useState<BeforeInstallPromptEvent | null>(null);

  const refreshQueue = useCallback(async () => {
    const items = await getAllSyncQueueItems();
    setQueueItems(items);
  }, []);

  const syncNow = useCallback(async () => {
    setIsSyncing(true);
    try {
      const result = await runSyncQueue();
      await refreshQueue();
      window.dispatchEvent(new CustomEvent('waterwatch:synced', { detail: result }));
      return result;
    } finally {
      setIsSyncing(false);
    }
  }, [refreshQueue]);

  useEffect(() => {
    refreshQueue();

    const handleOnline = () => {
      setIsOnline(true);
      syncNow();
    };
    const handleOffline = () => setIsOnline(false);

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPromptEvt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
    };
  }, [refreshQueue, syncNow]);

  const enqueueMutation = async (
    item: Omit<SyncQueueItem, 'id' | 'status' | 'createdAt'>
  ): Promise<string> => {
    const id = crypto.randomUUID();
    await addToSyncQueue({
      ...item,
      id,
      status: 'PENDING',
      createdAt: new Date().toISOString(),
    });
    await refreshQueue();
    return id;
  };

  const resolveConflictOverwrite = async (id: string) => {
    const item = queueItems.find((q) => q.id === id);
    if (!item) return;
    setIsSyncing(true);
    try {
      const updated = { ...item, forceOverwrite: true, status: 'PENDING' as const };
      await updateSyncQueueItem(updated);
      await processSyncItem(updated);
      await refreshQueue();
      window.dispatchEvent(new CustomEvent('waterwatch:synced'));
    } finally {
      setIsSyncing(false);
    }
  };

  const discardQueueItem = async (id: string) => {
    await removeFromSyncQueue(id);
    await refreshQueue();
  };

  const promptInstall = async () => {
    if (!installPromptEvt) return;
    await installPromptEvt.prompt();
    await installPromptEvt.userChoice;
    setInstallPromptEvt(null);
  };

  const prefetchFieldData = async () => {
    await Promise.allSettled([
      apiRequest('/api/sources?all=true', { cacheKey: 'sources_all' }),
      apiRequest('/api/organizations/communities/list', { cacheKey: 'communities' }),
      apiRequest('/api/repairs', { cacheKey: 'repairs_list' }),
      apiRequest('/api/inspections', { cacheKey: 'inspections_list' }),
      apiRequest('/api/issues?pageSize=50', { cacheKey: 'issues_list' }),
      apiRequest('/api/analytics/dashboard', { cacheKey: 'dashboard' }),
    ]);
  };

  const pendingCount = queueItems.filter((q) => q.status !== 'CONFLICT').length;
  const conflictCount = queueItems.filter((q) => q.status === 'CONFLICT').length;

  return (
    <OfflineContext.Provider
      value={{
        isOnline,
        isSyncing,
        queueItems,
        pendingCount,
        conflictCount,
        canInstallApp: Boolean(installPromptEvt),
        promptInstall,
        enqueueMutation,
        syncNow,
        resolveConflictOverwrite,
        discardQueueItem,
        refreshQueue,
        prefetchFieldData,
      }}
    >
      {children}
    </OfflineContext.Provider>
  );
};

export function useOffline() {
  const ctx = useContext(OfflineContext);
  if (!ctx) throw new Error('useOffline must be used inside OfflineProvider');
  return ctx;
}
