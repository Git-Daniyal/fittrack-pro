import {
  enqueueOutboxOp,
  getOutboxForUser,
  getUserSnapshot,
  removeOutboxOp,
  saveUserSnapshot,
  type OfflineUserSnapshot,
  type OutboxOperation,
} from './db';
import { apiFetch } from '../services/api';
import {
  analyzeGoal,
  calculateNutrientsForGrams,
  estimateWorkoutCalories,
} from '@shared/utils/calculations';

type EntityType = OutboxOperation['entityType'];

const ENTITY_TO_SNAPSHOT_KEY: Record<EntityType, keyof OfflineUserSnapshot> = {
  workout: 'workouts',
  mealLog: 'mealLogs',
  progressEntry: 'progressEntries',
  goal: 'goals',
  waterLog: 'waterLogs',
  sleepLog: 'sleepLogs',
  calendarEvent: 'calendarEvents',
};

function makeLocalId(prefix: string): string {
  return `local_${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function makeOpId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `op_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export async function pullServerSnapshot(userId: string): Promise<OfflineUserSnapshot> {
  const res = await apiFetch<{ pulledAt: string; snapshot: Omit<OfflineUserSnapshot, 'userId' | 'lastSyncedAt'> }>(
    '/sync/pull'
  );
  const current = await getUserSnapshot(userId);
  const outbox = await getOutboxForUser(userId);

  // Merge server snapshot while preserving any unsynced local pending items
  const next: OfflineUserSnapshot = {
    userId,
    lastSyncedAt: res.pulledAt,
    workouts: res.snapshot.workouts || [],
    mealLogs: res.snapshot.mealLogs || [],
    progressEntries: res.snapshot.progressEntries || [],
    goals: res.snapshot.goals || [],
    waterLogs: res.snapshot.waterLogs || [],
    sleepLogs: res.snapshot.sleepLogs || [],
    calendarEvents: res.snapshot.calendarEvents || [],
    foods: res.snapshot.foods || current.foods || [],
    exercises: res.snapshot.exercises || current.exercises || [],
    workoutTemplates: res.snapshot.workoutTemplates || current.workoutTemplates || [],
    dietPlans: res.snapshot.dietPlans || current.dietPlans || [],
  };

  for (const op of outbox) {
    if (op.action === 'create' && op.status !== 'Synced') {
      const key = ENTITY_TO_SNAPSHOT_KEY[op.entityType];
      const list = next[key] as any[];
      if (!list.some((item) => item._id === op.entityId || item.clientId === op.entityId)) {
        list.unshift({ ...op.payload, _id: op.entityId, clientId: op.entityId, syncStatus: op.status });
      }
    }
  }

  await saveUserSnapshot(next);
  return next;
}

export async function performOfflineFirstMutation(params: {
  userId: string;
  entityType: EntityType;
  action: 'create' | 'update' | 'delete';
  entityId?: string;
  payload?: Record<string, any>;
  version?: number;
  userWeightKg?: number;
}): Promise<{ record: any; queuedOffline: boolean }> {
  const { userId, entityType, action, payload = {}, version = 1 } = params;
  const snapshot = await getUserSnapshot(userId);
  const snapKey = ENTITY_TO_SNAPSHOT_KEY[entityType];
  const list = [...(snapshot[snapKey] as any[])];

  const targetId = params.entityId || makeLocalId(entityType);
  const enrichedPayload = { ...payload };

  if (entityType === 'mealLog' && enrichedPayload.foodSnapshot && enrichedPayload.quantityGrams) {
    enrichedPayload.nutrients = calculateNutrientsForGrams(
      enrichedPayload.foodSnapshot.basePer100g,
      Number(enrichedPayload.quantityGrams)
    );
  }
  if (entityType === 'workout' && action !== 'delete') {
    enrichedPayload.estimatedCalories = estimateWorkoutCalories({
      category: String(enrichedPayload.category || 'Strength'),
      durationMinutes: Number(enrichedPayload.durationMinutes || 30),
      intensity: enrichedPayload.intensity || 'moderate',
      weightKg: params.userWeightKg || 70,
    }).calories;
  }

  let localRecord: any = {
    ...enrichedPayload,
    _id: targetId,
    clientId: targetId.startsWith('local_') ? targetId : enrichedPayload.clientId,
    userId,
    version,
    syncStatus: 'Pending',
    updatedAt: new Date().toISOString(),
  };

  if (action === 'create') {
    list.unshift(localRecord);
  } else if (action === 'update') {
    const idx = list.findIndex((i) => i._id === targetId || i.clientId === targetId);
    if (idx >= 0) {
      localRecord = { ...list[idx], ...localRecord, version: list[idx].version || version };
      list[idx] = localRecord;
    }
  } else if (action === 'delete') {
    const filtered = list.filter((i) => i._id !== targetId && i.clientId !== targetId);
    (snapshot[snapKey] as any[]) = filtered;
    await saveUserSnapshot(snapshot);
  }

  if (action !== 'delete') {
    (snapshot[snapKey] as any[]) = list;
    await saveUserSnapshot(snapshot);
  }

  const op: OutboxOperation = {
    operationId: makeOpId(),
    userId,
    entityType,
    entityId: targetId,
    action,
    version,
    payload: enrichedPayload,
    timestamp: new Date().toISOString(),
    status: 'Pending',
  };
  await enqueueOutboxOp(op);

  // If online, try immediate sync!
  if (typeof navigator !== 'undefined' && navigator.onLine) {
    try {
      await syncOutboxNow(userId);
      const refreshed = await getUserSnapshot(userId);
      const updated = (refreshed[snapKey] as any[]).find(
        (i) => i._id === targetId || i.clientId === targetId
      );
      return { record: updated || localRecord, queuedOffline: false };
    } catch {
      return { record: localRecord, queuedOffline: true };
    }
  }

  return { record: localRecord, queuedOffline: true };
}

export async function syncOutboxNow(userId: string): Promise<{
  syncedCount: number;
  conflictCount: number;
  failedCount: number;
}> {
  const pending = await getOutboxForUser(userId);
  const toPush = pending.filter((op) => op.status === 'Pending' || op.status === 'Syncing');

  if (toPush.length === 0) {
    await pullServerSnapshot(userId);
    return { syncedCount: 0, conflictCount: 0, failedCount: 0 };
  }

  for (const op of toPush) {
    await enqueueOutboxOp({ ...op, status: 'Syncing' });
  }

  try {
    const res = await apiFetch<{
      results: Array<{
        operationId: string;
        status: 'Synced' | 'Conflict' | 'Failed';
        serverId?: string;
        version?: number;
        serverRecord?: any;
        reason?: string;
      }>;
    }>('/sync/push', {
      method: 'POST',
      body: JSON.stringify({
        operations: toPush.map((op) => ({
          operationId: op.operationId,
          entityType: op.entityType,
          entityId: op.entityId,
          action: op.action,
          version: op.version,
          forceOverwrite: op.forceOverwrite,
          payload: op.payload,
        })),
      }),
    });

    let syncedCount = 0;
    let conflictCount = 0;
    let failedCount = 0;

    for (const r of res.results) {
      const orig = toPush.find((o) => o.operationId === r.operationId);
      if (!orig) continue;
      if (r.status === 'Synced') {
        syncedCount++;
        await removeOutboxOp(r.operationId);
      } else if (r.status === 'Conflict') {
        conflictCount++;
        await enqueueOutboxOp({
          ...orig,
          status: 'Conflict',
          reason: r.reason,
          serverRecord: r.serverRecord,
        });
      } else {
        failedCount++;
        await enqueueOutboxOp({ ...orig, status: 'Pending', reason: r.reason });
      }
    }

    await pullServerSnapshot(userId);
    return { syncedCount, conflictCount, failedCount };
  } catch (err) {
    for (const op of toPush) {
      await enqueueOutboxOp({ ...op, status: 'Pending' });
    }
    throw err;
  }
}

export async function resolveConflictOp(
  userId: string,
  operationId: string,
  resolution: 'keep_mine' | 'use_server'
): Promise<void> {
  const ops = await getOutboxForUser(userId);
  const target = ops.find((o) => o.operationId === operationId);
  if (!target) return;

  if (resolution === 'use_server') {
    await removeOutboxOp(operationId);
    await pullServerSnapshot(userId);
    return;
  }

  await enqueueOutboxOp({
    ...target,
    operationId: makeOpId(),
    status: 'Pending',
    forceOverwrite: true,
  });
  await removeOutboxOp(operationId);
  await syncOutboxNow(userId);
}

/**
 * Approved Offline Feature #10: Local Rule-Based Smart Recommendations
 */
export function generateLocalSmartRecommendations(
  snapshot: OfflineUserSnapshot,
  targets: { calories: number; waterMl: number; sleepHours: number }
): Array<{ title: string; detail: string; category: 'nutrition' | 'hydration' | 'workout' | 'goal' }> {
  const today = new Date().toISOString().slice(0, 10);
  const recs: Array<{ title: string; detail: string; category: 'nutrition' | 'hydration' | 'workout' | 'goal' }> = [];

  const todayMeals = snapshot.mealLogs.filter((m) => m.date === today);
  const todayCals = todayMeals.reduce((s, m) => s + (m.nutrients?.calories || 0), 0);
  const todayProtein = todayMeals.reduce((s, m) => s + (m.nutrients?.protein || 0), 0);
  const todayWater = snapshot.waterLogs
    .filter((w) => w.date === today)
    .reduce((s, w) => s + (w.amountMl || 0), 0);

  if (todayCals === 0) {
    recs.push({
      title: 'Log Your First Meal Today',
      detail: 'Search our Pakistani & international dish catalog to start tracking calories and macros.',
      category: 'nutrition',
    });
  } else if (todayProtein < 70 && todayCals > 500) {
    recs.push({
      title: 'Boost Daily Protein Intake',
      detail: `You have ${Math.round(todayProtein)}g protein logged today. Consider Chicken Tikka, Boiled Eggs, or Dahi to support muscle recovery.`,
      category: 'nutrition',
    });
  }

  if (todayWater < targets.waterMl * 0.6) {
    recs.push({
      title: 'Hydration Reminder',
      detail: `You are at ${todayWater} ml of your ${targets.waterMl} ml target. Add a 250 ml or 500 ml bottle in Water Tracker.`,
      category: 'hydration',
    });
  }

  const latestSleep = snapshot.sleepLogs[0];
  if (latestSleep && latestSleep.durationHours < 6.5) {
    recs.push({
      title: 'Prioritize Recovery Tonight',
      detail: `Your last logged sleep was ${latestSleep.durationHours} hrs. Aim for 7–8 hours to aid hormonal & muscular recovery.`,
      category: 'workout',
    });
  }

  const recentWorkouts = snapshot.workouts.filter((w) => {
    const diffDays = (Date.now() - new Date(w.date).getTime()) / (1000 * 60 * 60 * 24);
    return diffDays <= 7;
  });

  if (recentWorkouts.length === 0) {
    recs.push({
      title: 'Start a 3D-Guided Workout',
      detail: 'No workouts logged this week yet. Try the Beginner Full-Body Starter template with 3D form demonstrations.',
      category: 'workout',
    });
  }

  const activeGoal = snapshot.goals.find((g) => g.status === 'active');
  if (activeGoal) {
    const analysis = analyzeGoal({
      type: activeGoal.type,
      baseline: activeGoal.baseline,
      currentValue: activeGoal.currentValue,
      target: activeGoal.target,
      deadline: activeGoal.deadline,
    });
    if (analysis.warning) {
      recs.push({
        title: `Goal Check: ${activeGoal.title}`,
        detail: analysis.warning,
        category: 'goal',
      });
    }
  }

  if (recs.length === 0) {
    recs.push({
      title: 'Balanced Momentum',
      detail: 'Your hydration, workouts, and nutrition logs are on track today. Keep logging consistently!',
      category: 'goal',
    });
  }

  return recs;
}
