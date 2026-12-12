import { openDB, type IDBPDatabase } from 'idb';

export interface OutboxOperation {
  operationId: string;
  userId: string;
  entityType:
    | 'workout'
    | 'mealLog'
    | 'progressEntry'
    | 'goal'
    | 'waterLog'
    | 'sleepLog'
    | 'calendarEvent';
  entityId: string;
  action: 'create' | 'update' | 'delete';
  version: number;
  forceOverwrite?: boolean;
  payload: Record<string, any>;
  timestamp: string;
  status: 'Pending' | 'Syncing' | 'Synced' | 'Conflict';
  reason?: string;
  serverRecord?: any;
}

export interface OfflineUserSnapshot {
  userId: string;
  lastSyncedAt: string;
  workouts: any[];
  mealLogs: any[];
  progressEntries: any[];
  goals: any[];
  waterLogs: any[];
  sleepLogs: any[];
  calendarEvents: any[];
  foods: any[];
  exercises: any[];
  workoutTemplates: any[];
  dietPlans: any[];
}

const DB_NAME = 'fittrack-pro-offline-v1';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase> | null = null;

function getDb(): Promise<IDBPDatabase> {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('snapshots')) {
          db.createObjectStore('snapshots', { keyPath: 'userId' });
        }
        if (!db.objectStoreNames.contains('outbox')) {
          const store = db.createObjectStore('outbox', { keyPath: 'operationId' });
          store.createIndex('byUser', 'userId');
        }
        if (!db.objectStoreNames.contains('authSession')) {
          db.createObjectStore('authSession', { keyPath: 'key' });
        }
      },
    });
  }
  return dbPromise;
}

export async function saveCachedSessionUser(user: any | null): Promise<void> {
  const db = await getDb();
  if (!user) {
    await db.delete('authSession', 'current');
    return;
  }
  await db.put('authSession', { key: 'current', user, cachedAt: new Date().toISOString() });
}

export async function getCachedSessionUser(): Promise<any | null> {
  const db = await getDb();
  const entry = await db.get('authSession', 'current');
  return entry?.user || null;
}

export async function getUserSnapshot(userId: string): Promise<OfflineUserSnapshot> {
  const db = await getDb();
  const existing = await db.get('snapshots', userId);
  if (existing) return existing;
  return {
    userId,
    lastSyncedAt: '',
    workouts: [],
    mealLogs: [],
    progressEntries: [],
    goals: [],
    waterLogs: [],
    sleepLogs: [],
    calendarEvents: [],
    foods: [],
    exercises: [],
    workoutTemplates: [],
    dietPlans: [],
  };
}

export async function saveUserSnapshot(snapshot: OfflineUserSnapshot): Promise<void> {
  const db = await getDb();
  await db.put('snapshots', snapshot);
}

export async function clearUserOfflineData(userId: string): Promise<void> {
  const db = await getDb();
  await db.delete('snapshots', userId);
  await db.delete('authSession', 'current');
  const allOps: OutboxOperation[] = await db.getAllFromIndex('outbox', 'byUser', userId);
  const tx = db.transaction('outbox', 'readwrite');
  for (const op of allOps) {
    await tx.store.delete(op.operationId);
  }
  await tx.done;
}

export async function getOutboxForUser(userId: string): Promise<OutboxOperation[]> {
  const db = await getDb();
  const ops: OutboxOperation[] = await db.getAllFromIndex('outbox', 'byUser', userId);
  return ops.sort((a, b) => a.timestamp.localeCompare(b.timestamp));
}

export async function enqueueOutboxOp(op: OutboxOperation): Promise<void> {
  const db = await getDb();
  await db.put('outbox', op);
}

export async function removeOutboxOp(operationId: string): Promise<void> {
  const db = await getDb();
  await db.delete('outbox', operationId);
}
