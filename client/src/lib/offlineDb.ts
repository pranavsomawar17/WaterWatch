import { openDB, DBSchema, IDBPDatabase } from 'idb';

export type SyncQueueItemType =
  | 'PUBLIC_REPORT'
  | 'INSPECTION_COMPLETE'
  | 'INSPECTION_ADHOC'
  | 'REPAIR_START'
  | 'REPAIR_COMPLETE'
  | 'SOURCE_CREATE';

export type SyncItemStatus = 'PENDING' | 'SYNCING' | 'CONFLICT' | 'FAILED';

export interface SerializedFile {
  fieldName: string;
  name: string;
  type: string;
  blob: Blob;
}

export interface SyncQueueItem {
  id: string; // clientMutationId UUID
  type: SyncQueueItemType;
  label: string;
  endpoint: string;
  method: 'POST' | 'PATCH';
  isFormData: boolean;
  fields: Record<string, string>;
  files: SerializedFile[];
  expectedUpdatedAt?: string;
  forceOverwrite?: boolean;
  status: SyncItemStatus;
  errorMessage?: string;
  conflictDetails?: {
    serverUpdatedAt: string;
    serverStatus: string;
  };
  createdAt: string;
}

interface WaterWatchOfflineSchema extends DBSchema {
  cache: {
    key: string;
    value: {
      key: string;
      data: unknown;
      updatedAt: string;
    };
  };
  syncQueue: {
    key: string;
    value: SyncQueueItem;
    indexes: { 'by-status': SyncItemStatus };
  };
}

let dbPromise: Promise<IDBPDatabase<WaterWatchOfflineSchema>> | null = null;

function getDb() {
  if (!dbPromise) {
    dbPromise = openDB<WaterWatchOfflineSchema>('waterwatch-offline-v1', 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('cache')) {
          db.createObjectStore('cache', { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains('syncQueue')) {
          const store = db.createObjectStore('syncQueue', { keyPath: 'id' });
          store.createIndex('by-status', 'status');
        }
      },
    });
  }
  return dbPromise;
}

export async function setOfflineCache<T>(key: string, data: T): Promise<void> {
  try {
    const db = await getDb();
    await db.put('cache', {
      key,
      data,
      updatedAt: new Date().toISOString(),
    });
  } catch {
    // ignore storage quota failures gracefully
  }
}

export async function getOfflineCache<T>(key: string): Promise<T | null> {
  try {
    const db = await getDb();
    const record = await db.get('cache', key);
    return (record?.data as T) ?? null;
  } catch {
    return null;
  }
}

export async function addToSyncQueue(item: SyncQueueItem): Promise<void> {
  const db = await getDb();
  await db.put('syncQueue', item);
}

export async function updateSyncQueueItem(item: SyncQueueItem): Promise<void> {
  const db = await getDb();
  await db.put('syncQueue', item);
}

export async function removeFromSyncQueue(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('syncQueue', id);
}

export async function getAllSyncQueueItems(): Promise<SyncQueueItem[]> {
  const db = await getDb();
  const items = await db.getAll('syncQueue');
  return items.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}
