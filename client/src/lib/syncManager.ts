import { getAuthToken } from './api';
import {
  getAllSyncQueueItems,
  removeFromSyncQueue,
  SyncQueueItem,
  updateSyncQueueItem,
} from './offlineDb';

export async function processSyncItem(item: SyncQueueItem): Promise<'SYNCED' | 'CONFLICT' | 'FAILED'> {
  const token = getAuthToken();
  const headers = new Headers();
  if (token && item.type !== 'PUBLIC_REPORT') {
    headers.set('Authorization', `Bearer ${token}`);
  }

  await updateSyncQueueItem({ ...item, status: 'SYNCING', errorMessage: undefined });

  try {
    let body: BodyInit;
    if (item.isFormData) {
      const fd = new FormData();
      for (const [k, v] of Object.entries(item.fields)) {
        fd.append(k, v);
      }
      fd.append('clientMutationId', item.id);
      if (item.expectedUpdatedAt) {
        fd.append('expectedUpdatedAt', item.expectedUpdatedAt);
      }
      if (item.forceOverwrite) {
        fd.append('forceOverwrite', 'true');
      }
      for (const f of item.files) {
        fd.append(f.fieldName, f.blob, f.name);
      }
      body = fd;
    } else {
      headers.set('Content-Type', 'application/json');
      body = JSON.stringify({
        ...item.fields,
        clientMutationId: item.id,
        ...(item.expectedUpdatedAt ? { expectedUpdatedAt: item.expectedUpdatedAt } : {}),
        ...(item.forceOverwrite ? { forceOverwrite: true } : {}),
      });
    }

    const res = await fetch(item.endpoint, {
      method: item.method,
      headers,
      body,
    });

    if (res.status === 409) {
      const conflictPayload = await res.json().catch(() => ({}));
      await updateSyncQueueItem({
        ...item,
        status: 'CONFLICT',
        errorMessage: conflictPayload.error || 'Server conflict detected',
        conflictDetails: {
          serverUpdatedAt: conflictPayload.serverUpdatedAt || '',
          serverStatus: conflictPayload.serverStatus || '',
        },
      });
      return 'CONFLICT';
    }

    if (!res.ok) {
      const errPayload = await res.json().catch(() => ({}));
      await updateSyncQueueItem({
        ...item,
        status: 'FAILED',
        errorMessage: errPayload.error || `HTTP ${res.status}`,
      });
      return 'FAILED';
    }

    await removeFromSyncQueue(item.id);
    return 'SYNCED';
  } catch (err) {
    await updateSyncQueueItem({
      ...item,
      status: 'FAILED',
      errorMessage: err instanceof Error ? err.message : 'Network error',
    });
    return 'FAILED';
  }
}

export async function runSyncQueue(): Promise<{
  synced: number;
  conflicts: number;
  failed: number;
}> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { synced: 0, conflicts: 0, failed: 0 };
  }

  const items = await getAllSyncQueueItems();
  let synced = 0;
  let conflicts = 0;
  let failed = 0;

  for (const item of items) {
    if (item.status === 'CONFLICT') {
      conflicts++;
      continue;
    }
    const outcome = await processSyncItem(item);
    if (outcome === 'SYNCED') synced++;
    else if (outcome === 'CONFLICT') conflicts++;
    else failed++;
  }

  return { synced, conflicts, failed };
}
