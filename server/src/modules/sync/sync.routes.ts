import { Router } from 'express';
import { z } from 'zod';
import mongoose from 'mongoose';
import { SyncOperation } from '../../models/SyncOperation.js';
import { Workout } from '../../models/Workout.js';
import { MealLog } from '../../models/MealLog.js';
import { ProgressEntry } from '../../models/ProgressEntry.js';
import { Goal } from '../../models/Goal.js';
import { WaterLog } from '../../models/WaterLog.js';
import { SleepLog } from '../../models/SleepLog.js';
import { CalendarEvent } from '../../models/CalendarEvent.js';
import { FoodItem } from '../../models/FoodItem.js';
import { Exercise } from '../../models/Exercise.js';
import { WorkoutTemplate } from '../../models/WorkoutTemplate.js';
import { DietPlan } from '../../models/DietPlan.js';
import { User } from '../../models/User.js';
import {
  calendarSchema,
  goalSchema,
  mealLogSchema,
  progressSchema,
  sleepSchema,
  waterSchema,
  workoutSchema,
} from '../../../../shared/validation/index.js';
import {
  calculateBMI,
  calculateNutrientsForGrams,
  estimateWorkoutCalories,
} from '../../../../shared/utils/calculations.js';
import { requireAuth, validateBody, type AuthenticatedRequest } from '../../middleware/auth.js';

const router = Router();

const syncOpSchema = z.object({
  operationId: z.string().min(4).max(120),
  entityType: z.enum([
    'workout',
    'mealLog',
    'progressEntry',
    'goal',
    'waterLog',
    'sleepLog',
    'calendarEvent',
  ]),
  entityId: z.string().min(1).max(120),
  action: z.enum(['create', 'update', 'delete']),
  version: z.number().int().min(1).default(1),
  forceOverwrite: z.boolean().optional(),
  payload: z.record(z.any()).default({}),
});

const syncPushSchema = z.object({
  operations: z.array(syncOpSchema).max(100),
});

function getSchemaForEntity(entityType: string): z.ZodTypeAny | null {
  switch (entityType) {
    case 'workout':
      return workoutSchema;
    case 'mealLog':
      return mealLogSchema;
    case 'progressEntry':
      return progressSchema;
    case 'goal':
      return goalSchema;
    case 'waterLog':
      return waterSchema;
    case 'sleepLog':
      return sleepSchema;
    case 'calendarEvent':
      return calendarSchema;
    default:
      return null;
  }
}

function getModelForEntity(entityType: string): mongoose.Model<any> | null {
  switch (entityType) {
    case 'workout':
      return Workout;
    case 'mealLog':
      return MealLog;
    case 'progressEntry':
      return ProgressEntry;
    case 'goal':
      return Goal;
    case 'waterLog':
      return WaterLog;
    case 'sleepLog':
      return SleepLog;
    case 'calendarEvent':
      return CalendarEvent;
    default:
      return null;
  }
}

router.post(
  '/sync/push',
  requireAuth,
  validateBody(syncPushSchema),
  async (req: AuthenticatedRequest, res) => {
    const userId = req.user!.id;
    const user = await User.findById(userId).select('profile');
    const results: Array<{
      operationId: string;
      entityType: string;
      localId: string;
      serverId?: string;
      version?: number;
      status: 'Synced' | 'Conflict' | 'Failed';
      serverRecord?: unknown;
      reason?: string;
    }> = [];

    for (const op of req.body.operations) {
      // Idempotency check: never replay an already processed operationId
      const existingOp = await SyncOperation.findOne({ operationId: op.operationId });
      if (existingOp) {
        if (existingOp.userId.toString() !== userId) {
          results.push({
            operationId: op.operationId,
            entityType: op.entityType,
            localId: op.entityId,
            status: 'Failed',
            reason: 'Operation belongs to another user.',
          });
          continue;
        }
        results.push({
          operationId: op.operationId,
          entityType: op.entityType,
          localId: op.entityId,
          serverId: existingOp.entityId,
          version: existingOp.version,
          status: existingOp.status === 'Conflict' ? 'Conflict' : 'Synced',
          reason: 'Idempotent replay skipped duplicate write.',
        });
        continue;
      }

      const Model = getModelForEntity(op.entityType);
      if (!Model) {
        results.push({
          operationId: op.operationId,
          entityType: op.entityType,
          localId: op.entityId,
          status: 'Failed',
          reason: 'Unsupported entity type.',
        });
        continue;
      }

      try {
        if (op.action === 'create') {
          // Check if already created via clientId
          const alreadyCreated = await Model.findOne({ userId, clientId: op.entityId });
          if (alreadyCreated) {
            await SyncOperation.create({
              userId,
              operationId: op.operationId,
              entityType: op.entityType,
              entityId: alreadyCreated._id.toString(),
              action: 'create',
              version: alreadyCreated.version || 1,
              status: 'Synced',
            });
            results.push({
              operationId: op.operationId,
              entityType: op.entityType,
              localId: op.entityId,
              serverId: alreadyCreated._id.toString(),
              version: alreadyCreated.version || 1,
              status: 'Synced',
            });
            continue;
          }

          const cleanPayload: Record<string, unknown> = { ...op.payload };
          delete cleanPayload._id;
          delete cleanPayload.userId;

          const entitySchema = getSchemaForEntity(op.entityType);
          if (entitySchema) {
            const parsed = entitySchema.safeParse(cleanPayload);
            if (!parsed.success) {
              results.push({
                operationId: op.operationId,
                entityType: op.entityType,
                localId: op.entityId,
                status: 'Failed',
                reason: parsed.error.issues[0]?.message || 'Invalid offline payload.',
              });
              continue;
            }
            Object.assign(cleanPayload, parsed.data);
          }

          if (op.entityType === 'mealLog' && cleanPayload.foodSnapshot && cleanPayload.quantityGrams) {
            cleanPayload.nutrients = calculateNutrientsForGrams(
              (cleanPayload.foodSnapshot as any).basePer100g,
              Number(cleanPayload.quantityGrams)
            );
          }
          if (op.entityType === 'workout') {
            cleanPayload.estimatedCalories = estimateWorkoutCalories({
              category: String(cleanPayload.category || 'Strength'),
              durationMinutes: Number(cleanPayload.durationMinutes || 30),
              intensity: (cleanPayload.intensity as any) || 'moderate',
              weightKg: user?.profile?.weightKg || 70,
            }).calories;
          }
          if (op.entityType === 'progressEntry' && cleanPayload.weightKg) {
            cleanPayload.bmiEstimate = calculateBMI(
              Number(cleanPayload.weightKg),
              user?.profile?.heightCm || 170
            ).bmi;
          }

          const doc = await Model.create({
            ...cleanPayload,
            userId,
            clientId: op.entityId,
            version: 1,
          });

          await SyncOperation.create({
            userId,
            operationId: op.operationId,
            entityType: op.entityType,
            entityId: doc._id.toString(),
            action: 'create',
            version: 1,
            status: 'Synced',
          });

          results.push({
            operationId: op.operationId,
            entityType: op.entityType,
            localId: op.entityId,
            serverId: doc._id.toString(),
            version: 1,
            status: 'Synced',
          });
        } else if (op.action === 'update') {
          const isObjectId = mongoose.Types.ObjectId.isValid(op.entityId);
          const existing = await Model.findOne(
            isObjectId
              ? { userId, $or: [{ _id: op.entityId }, { clientId: op.entityId }] }
              : { userId, clientId: op.entityId }
          );

          if (!existing) {
            results.push({
              operationId: op.operationId,
              entityType: op.entityType,
              localId: op.entityId,
              status: 'Failed',
              reason: 'Target record no longer exists on server.',
            });
            continue;
          }

          // Conflict policy: do not blindly overwrite newer server version unless explicitly forced
          if (!op.forceOverwrite && existing.version && existing.version > op.version) {
            await SyncOperation.create({
              userId,
              operationId: op.operationId,
              entityType: op.entityType,
              entityId: existing._id.toString(),
              action: 'update',
              version: existing.version,
              status: 'Conflict',
              details: `Server version ${existing.version} is newer than offline base version ${op.version}`,
            });
            results.push({
              operationId: op.operationId,
              entityType: op.entityType,
              localId: op.entityId,
              serverId: existing._id.toString(),
              version: existing.version,
              status: 'Conflict',
              serverRecord: existing,
              reason: `Conflict detected: server record (v${existing.version}) was modified more recently.`,
            });
            continue;
          }

          const updates: Record<string, unknown> = { ...op.payload };
          delete updates._id;
          delete updates.userId;

          const entitySchema = getSchemaForEntity(op.entityType);
          if (entitySchema && 'partial' in entitySchema && typeof (entitySchema as any).partial === 'function') {
            const parsed = (entitySchema as z.ZodObject<any>).partial().safeParse(updates);
            if (!parsed.success) {
              results.push({
                operationId: op.operationId,
                entityType: op.entityType,
                localId: op.entityId,
                status: 'Failed',
                reason: parsed.error.issues[0]?.message || 'Invalid offline update payload.',
              });
              continue;
            }
            Object.assign(updates, parsed.data);
          }

          Object.assign(existing, updates);
          existing.version = (existing.version || 1) + 1;
          await existing.save();

          await SyncOperation.create({
            userId,
            operationId: op.operationId,
            entityType: op.entityType,
            entityId: existing._id.toString(),
            action: 'update',
            version: existing.version,
            status: 'Synced',
          });

          results.push({
            operationId: op.operationId,
            entityType: op.entityType,
            localId: op.entityId,
            serverId: existing._id.toString(),
            version: existing.version,
            status: 'Synced',
          });
        } else if (op.action === 'delete') {
          const isObjectId = mongoose.Types.ObjectId.isValid(op.entityId);
          await Model.findOneAndDelete(
            isObjectId
              ? { userId, $or: [{ _id: op.entityId }, { clientId: op.entityId }] }
              : { userId, clientId: op.entityId }
          );

          await SyncOperation.create({
            userId,
            operationId: op.operationId,
            entityType: op.entityType,
            entityId: op.entityId,
            action: 'delete',
            version: op.version,
            status: 'Synced',
          });

          results.push({
            operationId: op.operationId,
            entityType: op.entityType,
            localId: op.entityId,
            status: 'Synced',
          });
        }
      } catch (err) {
        results.push({
          operationId: op.operationId,
          entityType: op.entityType,
          localId: op.entityId,
          status: 'Failed',
          reason: err instanceof Error ? err.message : 'Sync write failed',
        });
      }
    }

    res.json({ syncedAt: new Date().toISOString(), results });
  }
);

router.get('/sync/pull', requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const [
    workouts,
    mealLogs,
    progressEntries,
    goals,
    waterLogs,
    sleepLogs,
    calendarEvents,
    foods,
    exercises,
    workoutTemplates,
    dietPlans,
  ] = await Promise.all([
    Workout.find({ userId }).sort({ date: -1 }).limit(120),
    MealLog.find({ userId }).sort({ date: -1 }).limit(200),
    ProgressEntry.find({ userId }).sort({ date: -1 }).limit(100),
    Goal.find({ userId }).sort({ createdAt: -1 }).limit(50),
    WaterLog.find({ userId }).sort({ timestamp: -1 }).limit(150),
    SleepLog.find({ userId }).sort({ date: -1 }).limit(90),
    CalendarEvent.find({ userId }).sort({ start: 1 }).limit(150),
    FoodItem.find({ status: 'active' }).sort({ name: 1 }).limit(250),
    Exercise.find({ status: 'active' }).sort({ name: 1 }).limit(100),
    WorkoutTemplate.find({ status: 'active' }).sort({ title: 1 }).limit(50),
    DietPlan.find({
      status: 'active',
      $or: [{ userId }, { isTemplate: true }],
    }).limit(40),
  ]);

  res.json({
    pulledAt: new Date().toISOString(),
    snapshot: {
      workouts,
      mealLogs,
      progressEntries,
      goals,
      waterLogs,
      sleepLogs,
      calendarEvents,
      foods,
      exercises,
      workoutTemplates,
      dietPlans,
    },
  });
});

export default router;
