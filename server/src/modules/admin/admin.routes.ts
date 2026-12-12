import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { Router } from 'express';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import {
  adminUserUpdateSchema,
  broadcastSchema,
  bulkFoodImportSchema,
  challengeSchema,
  dietPlanSchema,
  exerciseSchema,
  feedbackReplySchema,
  foodItemSchema,
  restoreTestSchema,
  siteSettingsSchema,
  workoutTemplateSchema,
} from '../../../../shared/validation/index.js';
import { User } from '../../models/User.js';
import { FoodItem } from '../../models/FoodItem.js';
import { FoodSubmission } from '../../models/FoodSubmission.js';
import { Exercise } from '../../models/Exercise.js';
import { Workout } from '../../models/Workout.js';
import { MealLog } from '../../models/MealLog.js';
import { WorkoutTemplate } from '../../models/WorkoutTemplate.js';
import { DietPlan } from '../../models/DietPlan.js';
import { Challenge } from '../../models/Challenge.js';
import { Notification } from '../../models/Notification.js';
import { FeedbackTicket } from '../../models/FeedbackTicket.js';
import { AuditLog } from '../../models/AuditLog.js';
import { SyncOperation } from '../../models/SyncOperation.js';
import { BackupMetadata } from '../../models/BackupMetadata.js';
import { SiteSetting } from '../../models/SiteSetting.js';
import {
  requireAuth,
  requireRole,
  validateBody,
  validateObjectId,
  type AuthenticatedRequest,
} from '../../middleware/auth.js';
import { recordAudit } from '../../utils/audit.js';
import { modelUpload, UPLOADS_ROOT, validateUploaded3DFile } from '../../utils/upload.js';
import { createEncryptedBackup, runRestoreTest } from '../backups/backup.service.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BUILTIN_MODELS_DIR = path.resolve(__dirname, '../../../../client/public/models');

const router = Router();
router.use(requireAuth, requireRole('admin'));

// 1. Admin Overview
router.get('/overview', async (_req, res) => {
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const [
    totalUsers,
    activeUsers,
    newUsers7d,
    blockedUsers,
    totalWorkouts,
    totalMeals,
    totalFoods,
    totalExercises,
    pendingSubmissions,
    openTickets,
    latestBackup,
    recentAudits,
  ] = await Promise.all([
    User.countDocuments({ role: 'user' }),
    User.countDocuments({ role: 'user', status: 'active' }),
    User.countDocuments({ role: 'user', createdAt: { $gte: sevenDaysAgo } }),
    User.countDocuments({ role: 'user', status: 'blocked' }),
    Workout.countDocuments({}),
    MealLog.countDocuments({}),
    FoodItem.countDocuments({ status: 'active' }),
    Exercise.countDocuments({ status: 'active' }),
    FoodSubmission.countDocuments({ reviewStatus: 'pending' }),
    FeedbackTicket.countDocuments({ status: { $ne: 'resolved' } }),
    BackupMetadata.findOne({}).sort({ createdAt: -1 }),
    AuditLog.find({}).sort({ timestamp: -1 }).limit(12).populate('actorId', 'name username role'),
  ]);

  res.json({
    metrics: {
      totalUsers,
      activeUsers,
      newUsers7d,
      blockedUsers,
      totalWorkouts,
      totalMeals,
      totalFoods,
      totalExercises,
      pendingSubmissions,
      openTickets,
    },
    latestBackup,
    recentAudits,
    systemStatus: mongoose.connection.readyState === 1 ? 'healthy' : 'degraded',
  });
});

// 2. User Management
router.get('/users', async (req, res) => {
  const { search, status, role } = req.query;
  const filter: Record<string, unknown> = {};
  if (status && status !== 'all') filter.status = status;
  if (role && role !== 'all') filter.role = role;
  if (search && typeof search === 'string' && search.trim()) {
    const q = search.trim();
    filter.$or = [
      { name: { $regex: q, $options: 'i' } },
      { username: { $regex: q, $options: 'i' } },
      { email: { $regex: q, $options: 'i' } },
    ];
  }

  const users = await User.find(filter).sort({ createdAt: -1 }).limit(200);
  res.json({ users });
});

router.patch(
  '/users/:id',
  validateObjectId('id'),
  validateBody(adminUserUpdateSchema),
  async (req: AuthenticatedRequest, res) => {
  const target = await User.findById(req.params.id);
  if (!target) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  if (target._id.toString() === req.user!.id && req.body.status && req.body.status !== 'active') {
    res.status(400).json({ error: 'You cannot block or deactivate your own admin account.' });
    return;
  }

  const allowedUpdates: Record<string, unknown> = {};
  if (req.body.name) allowedUpdates.name = String(req.body.name).trim();
  if (['active', 'blocked', 'deactivated'].includes(req.body.status)) {
    allowedUpdates.status = req.body.status;
  }
  if (req.body.profile?.dailyCalorieTarget) {
    target.profile.dailyCalorieTarget = Number(req.body.profile.dailyCalorieTarget);
  }
  if (req.body.profile?.city !== undefined) {
    target.profile.city = String(req.body.profile.city);
  }

  Object.assign(target, allowedUpdates);
  await target.save();

  await recordAudit({
    actorId: req.user!.id,
    actorRole: 'admin',
    action: `admin_user_update_${target.status}`,
    target: `user:${target.username}`,
    safeMetadata: allowedUpdates,
  });

  res.json({ user: target });
});

router.delete('/users/:id', validateObjectId('id'), async (req: AuthenticatedRequest, res) => {
  const target = await User.findById(req.params.id);
  if (!target) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  if (target.role === 'admin') {
    res.status(400).json({ error: 'Admin accounts cannot be deleted here.' });
    return;
  }

  await Promise.all([
    Workout.deleteMany({ userId: target._id }),
    MealLog.deleteMany({ userId: target._id }),
    User.findByIdAndDelete(target._id),
  ]);

  await recordAudit({
    actorId: req.user!.id,
    actorRole: 'admin',
    action: 'admin_user_deleted',
    target: `user:${target.username}`,
  });

  res.json({ message: 'User deleted successfully.' });
});

// 3. Food Database (Add/Edit/Archive/Bulk Import with Duplicate Detection)
router.get('/foods', async (req, res) => {
  const { search, status, cuisine } = req.query;
  const filter: Record<string, unknown> = {};
  if (status && status !== 'all') filter.status = status;
  if (cuisine && cuisine !== 'all') filter.cuisine = cuisine;
  if (search && typeof search === 'string' && search.trim()) {
    const q = search.trim();
    filter.$or = [
      { name: { $regex: q, $options: 'i' } },
      { aliases: { $regex: q, $options: 'i' } },
      { variant: { $regex: q, $options: 'i' } },
    ];
  }

  const foods = await FoodItem.find(filter).sort({ updatedAt: -1 }).limit(300);
  res.json({ foods });
});

router.post('/foods', validateBody(foodItemSchema), async (req: AuthenticatedRequest, res) => {
  const duplicate = await FoodItem.findOne({
    name: { $regex: `^${req.body.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
    variant: { $regex: `^${req.body.variant.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
  });
  if (duplicate) {
    res.status(409).json({
      error: `Duplicate detected: "${duplicate.name} (${duplicate.variant})" already exists in the Food Database.`,
    });
    return;
  }

  const food = await FoodItem.create({
    ...req.body,
    source: 'official',
    createdBy: req.user!.id,
  });

  await recordAudit({
    actorId: req.user!.id,
    actorRole: 'admin',
    action: 'admin_food_created',
    target: `food:${food.name} (${food.variant})`,
  });

  res.status(201).json({ food });
});

router.patch('/foods/:id', validateObjectId('id'), validateBody(foodItemSchema.partial()), async (req: AuthenticatedRequest, res) => {
  const food = await FoodItem.findByIdAndUpdate(req.params.id, req.body, { new: true });
  if (!food) {
    res.status(404).json({ error: 'Dish not found.' });
    return;
  }
  await recordAudit({
    actorId: req.user!.id,
    actorRole: 'admin',
    action: 'admin_food_updated',
    target: `food:${food.name} (${food.variant})`,
  });
  res.json({ food });
});

router.delete('/foods/:id', validateObjectId('id'), async (req: AuthenticatedRequest, res) => {
  const food = await FoodItem.findByIdAndUpdate(
    req.params.id,
    { status: 'archived' },
    { new: true }
  );
  if (!food) {
    res.status(404).json({ error: 'Dish not found.' });
    return;
  }
  await recordAudit({
    actorId: req.user!.id,
    actorRole: 'admin',
    action: 'admin_food_archived',
    target: `food:${food.name}`,
  });
  res.json({ food, message: 'Dish archived.' });
});

router.post('/foods/import', validateBody(bulkFoodImportSchema), async (req: AuthenticatedRequest, res) => {
  const items = Array.isArray(req.body.items) ? req.body.items : [];
  let inserted = 0;
  let skippedDuplicates = 0;
  const errors: string[] = [];

  for (const raw of items.slice(0, 100)) {
    const parsed = foodItemSchema.safeParse(raw);
    if (!parsed.success) {
      errors.push(`Invalid row "${raw?.name || 'unknown'}": ${parsed.error.issues[0]?.message}`);
      continue;
    }
    const exists = await FoodItem.findOne({
      name: { $regex: `^${parsed.data.name}$`, $options: 'i' },
      variant: { $regex: `^${parsed.data.variant}$`, $options: 'i' },
    });
    if (exists) {
      skippedDuplicates++;
      continue;
    }
    await FoodItem.create({ ...parsed.data, source: 'imported', createdBy: req.user!.id });
    inserted++;
  }

  await recordAudit({
    actorId: req.user!.id,
    actorRole: 'admin',
    action: 'admin_foods_imported',
    target: 'foodItems',
    safeMetadata: { inserted, skippedDuplicates },
  });

  res.json({ inserted, skippedDuplicates, errors });
});

// 4. Custom Food Submissions Review
router.get('/food-submissions', async (req, res) => {
  const status = req.query.status ? String(req.query.status) : 'all';
  const filter = status !== 'all' ? { reviewStatus: status } : {};
  const submissions = await FoodSubmission.find(filter)
    .populate('userId', 'name username email')
    .sort({ createdAt: -1 });
  res.json({ submissions });
});

const reviewSubmissionSchema = z.object({
  decision: z.enum(['approved', 'rejected']),
  reason: z.string().trim().min(2).max(400),
});

router.post(
  '/food-submissions/:id/review',
  validateObjectId('id'),
  validateBody(reviewSubmissionSchema),
  async (req: AuthenticatedRequest, res) => {
    const submission = await FoodSubmission.findById(req.params.id);
    if (!submission) {
      res.status(404).json({ error: 'Submission not found.' });
      return;
    }

    const { decision, reason } = req.body;
    let approvedFoodId: mongoose.Types.ObjectId | undefined;

    if (decision === 'approved') {
      const existingFood = await FoodItem.findOne({
        name: { $regex: `^${submission.dishName}$`, $options: 'i' },
        variant: { $regex: `^${submission.variant}$`, $options: 'i' },
      });

      if (existingFood) {
        approvedFoodId = existingFood._id as mongoose.Types.ObjectId;
      } else {
        const createdFood = await FoodItem.create({
          name: submission.dishName,
          aliases: [submission.dishName.toLowerCase()],
          category: submission.category,
          cuisine: submission.cuisine,
          variant: submission.variant,
          nutrientsPer100g: submission.proposedNutrientsPer100g,
          servings: [
            { label: submission.servingLabel, grams: submission.servingGrams },
            { label: '100g', grams: 100 },
          ],
          source: 'custom_approved',
          status: 'active',
          createdBy: req.user!.id,
        });
        approvedFoodId = createdFood._id as mongoose.Types.ObjectId;
      }
    }

    submission.reviewStatus = decision;
    submission.adminReview = {
      reviewedBy: req.user!.id as any,
      reviewedAt: new Date(),
      reason,
      approvedFoodId,
    };
    await submission.save();

    await Notification.create({
      userId: submission.userId,
      type: 'food_review',
      title: `Custom Dish ${decision === 'approved' ? 'Approved' : 'Rejected'}: ${submission.dishName}`,
      body:
        decision === 'approved'
          ? `Your submitted dish "${submission.dishName}" has been verified and added to the Food Database. Note: ${reason}`
          : `Your submitted dish "${submission.dishName}" was not approved. Reason: ${reason}`,
    });

    await recordAudit({
      actorId: req.user!.id,
      actorRole: 'admin',
      action: `admin_food_submission_${decision}`,
      target: `submission:${submission.dishName}`,
      safeMetadata: { reason },
    });

    res.json({ submission });
  }
);

// 5. Exercise Library + 3D Model Upload & Mapping
router.get('/exercises/available-models', async (_req, res) => {
  const builtin = fs.existsSync(BUILTIN_MODELS_DIR)
    ? fs
        .readdirSync(BUILTIN_MODELS_DIR)
        .filter((f) => f.endsWith('.glb') || f.endsWith('.gltf'))
        .map((f) => ({ label: `Built-in: ${f}`, assetUrl: `/models/${f}`, source: 'builtin' }))
    : [];

  const uploaded = fs.existsSync(UPLOADS_ROOT)
    ? fs
        .readdirSync(UPLOADS_ROOT)
        .filter((f) => f.endsWith('.glb') || f.endsWith('.gltf'))
        .map((f) => ({
          label: `Admin Uploaded: ${f}`,
          assetUrl: `/uploads/models/${f}`,
          source: 'uploaded',
        }))
    : [];

  res.json({ models: [...builtin, ...uploaded] });
});

router.post('/exercises/upload-model', modelUpload.single('modelFile'), async (req: AuthenticatedRequest, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'Please select a .glb or .gltf 3D model file to upload.' });
    return;
  }

  const validation = validateUploaded3DFile(req.file.path);
  if (!validation.valid) {
    fs.unlinkSync(req.file.path);
    res.status(400).json({ error: validation.reason || 'Invalid 3D model binary.' });
    return;
  }

  const assetUrl = `/uploads/models/${req.file.filename}`;
  await recordAudit({
    actorId: req.user!.id,
    actorRole: 'admin',
    action: 'admin_3d_model_uploaded',
    target: assetUrl,
    safeMetadata: { originalName: req.file.originalname, sizeBytes: req.file.size },
  });

  res.status(201).json({
    assetUrl,
    fileName: req.file.originalname,
    storedName: req.file.filename,
    sizeBytes: req.file.size,
  });
});

router.get('/exercises', async (_req, res) => {
  const exercises = await Exercise.find({}).sort({ name: 1 });
  res.json({ exercises });
});

router.post('/exercises', validateBody(exerciseSchema), async (req: AuthenticatedRequest, res) => {
  const exercise = await Exercise.create(req.body);
  await recordAudit({
    actorId: req.user!.id,
    actorRole: 'admin',
    action: 'admin_exercise_created',
    target: `exercise:${exercise.name}`,
    safeMetadata: { assetUrl: exercise.assetUrl, animationKey: exercise.animationKey },
  });
  res.status(201).json({ exercise });
});

router.patch(
  '/exercises/:id',
  validateObjectId('id'),
  validateBody(exerciseSchema.partial()),
  async (req: AuthenticatedRequest, res) => {
    const exercise = await Exercise.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!exercise) {
      res.status(404).json({ error: 'Exercise not found.' });
      return;
    }
    await recordAudit({
      actorId: req.user!.id,
      actorRole: 'admin',
      action: 'admin_exercise_updated',
      target: `exercise:${exercise.name}`,
      safeMetadata: { assetUrl: exercise.assetUrl, animationKey: exercise.animationKey },
    });
    res.json({ exercise });
  }
);

router.delete('/exercises/:id', validateObjectId('id'), async (req: AuthenticatedRequest, res) => {
  const exercise = await Exercise.findByIdAndUpdate(
    req.params.id,
    { status: 'archived' },
    { new: true }
  );
  if (!exercise) {
    res.status(404).json({ error: 'Exercise not found.' });
    return;
  }
  await recordAudit({
    actorId: req.user!.id,
    actorRole: 'admin',
    action: 'admin_exercise_archived',
    target: `exercise:${exercise.name}`,
  });
  res.json({ exercise });
});

// 6. Templates (Workout & Diet)
router.get('/templates', async (_req, res) => {
  const [workoutTemplates, dietTemplates] = await Promise.all([
    WorkoutTemplate.find({}).sort({ updatedAt: -1 }),
    DietPlan.find({ isTemplate: true }).sort({ updatedAt: -1 }),
  ]);
  res.json({ workoutTemplates, dietTemplates });
});

router.post(
  '/templates/workout',
  validateBody(workoutTemplateSchema),
  async (req: AuthenticatedRequest, res) => {
    const tpl = await WorkoutTemplate.create({ ...req.body, createdBy: req.user!.id });
    await recordAudit({
      actorId: req.user!.id,
      actorRole: 'admin',
      action: 'admin_workout_template_created',
      target: `template:${tpl.title}`,
    });
    res.status(201).json({ template: tpl });
  }
);

router.patch(
  '/templates/workout/:id',
  validateObjectId('id'),
  validateBody(workoutTemplateSchema.partial()),
  async (req: AuthenticatedRequest, res) => {
    const tpl = await WorkoutTemplate.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!tpl) {
      res.status(404).json({ error: 'Workout template not found.' });
      return;
    }
    res.json({ template: tpl });
  }
);

router.post(
  '/templates/diet',
  validateBody(dietPlanSchema),
  async (req: AuthenticatedRequest, res) => {
    const tpl = await DietPlan.create({ ...req.body, isTemplate: true, userId: undefined });
    await recordAudit({
      actorId: req.user!.id,
      actorRole: 'admin',
      action: 'admin_diet_template_created',
      target: `dietTemplate:${tpl.title}`,
    });
    res.status(201).json({ template: tpl });
  }
);

router.patch(
  '/templates/diet/:id',
  validateObjectId('id'),
  validateBody(dietPlanSchema.partial()),
  async (req: AuthenticatedRequest, res) => {
    const tpl = await DietPlan.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!tpl) {
      res.status(404).json({ error: 'Diet template not found.' });
      return;
    }
    res.json({ template: tpl });
  }
);

// 7. Challenges (Individual Progress Only, No Social Feed)
router.get('/challenges', async (_req, res) => {
  const challenges = await Challenge.find({}).sort({ createdAt: -1 });
  res.json({ challenges });
});

router.post('/challenges', validateBody(challengeSchema), async (req: AuthenticatedRequest, res) => {
  const challenge = await Challenge.create(req.body);
  await recordAudit({
    actorId: req.user!.id,
    actorRole: 'admin',
    action: 'admin_challenge_created',
    target: `challenge:${challenge.title}`,
  });
  res.status(201).json({ challenge });
});

router.patch(
  '/challenges/:id',
  validateObjectId('id'),
  validateBody(challengeSchema.partial()),
  async (req: AuthenticatedRequest, res) => {
    const challenge = await Challenge.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!challenge) {
      res.status(404).json({ error: 'Challenge not found.' });
      return;
    }
    res.json({ challenge });
  }
);

// 8. Announcements & Notifications
router.get('/notifications', async (_req, res) => {
  const announcements = await Notification.find({ isAnnouncement: true })
    .sort({ createdAt: -1 })
    .limit(50);
  res.json({ announcements });
});

router.post(
  '/notifications/broadcast',
  validateBody(broadcastSchema),
  async (req: AuthenticatedRequest, res) => {
    const { title, body } = req.body;

  const activeUsers = await User.find({ role: 'user', status: 'active' }).select('_id');
  if (activeUsers.length > 0) {
    await Notification.insertMany(
      activeUsers.map((u) => ({
        userId: u._id,
        type: 'announcement',
        title,
        body,
        isAnnouncement: true,
      }))
    );
  }

  await recordAudit({
    actorId: req.user!.id,
    actorRole: 'admin',
    action: 'admin_announcement_broadcast',
    target: `users:${activeUsers.length}`,
    safeMetadata: { title },
  });

  res.status(201).json({ sentCount: activeUsers.length, title });
});

// 9. Aggregate Reports & Feedback Tickets
router.get('/reports', async (_req, res) => {
  const [workoutCategories, foodCuisines, usersByGoal, tickets] = await Promise.all([
    Workout.aggregate([
      { $group: { _id: '$category', count: { $sum: 1 }, totalMinutes: { $sum: '$durationMinutes' } } },
    ]),
    FoodItem.aggregate([{ $group: { _id: '$cuisine', count: { $sum: 1 } } }]),
    User.aggregate([
      { $match: { role: 'user' } },
      { $group: { _id: '$profile.primaryGoal', count: { $sum: 1 } } },
    ]),
    FeedbackTicket.find({})
      .populate('userId', 'name username email')
      .sort({ createdAt: -1 }),
  ]);

  res.json({ workoutCategories, foodCuisines, usersByGoal, tickets });
});

router.patch(
  '/feedback/:id',
  validateObjectId('id'),
  validateBody(feedbackReplySchema),
  async (req: AuthenticatedRequest, res) => {
  const ticket = await FeedbackTicket.findById(req.params.id);
  if (!ticket) {
    res.status(404).json({ error: 'Ticket not found.' });
    return;
  }

  if (req.body.status) ticket.status = req.body.status;
  if (req.body.adminReply) {
    ticket.adminReply = String(req.body.adminReply).trim();
    ticket.repliedBy = req.user!.id as any;
    ticket.repliedAt = new Date();
  }
  await ticket.save();

  await Notification.create({
    userId: ticket.userId,
    type: 'system',
    title: `Support Reply: ${ticket.subject}`,
    body: ticket.adminReply || `Your ticket status was updated to ${ticket.status}.`,
  });

  await recordAudit({
    actorId: req.user!.id,
    actorRole: 'admin',
    action: 'admin_feedback_replied',
    target: `ticket:${ticket._id.toString()}`,
    safeMetadata: { status: ticket.status },
  });

  res.json({ ticket });
});

// 10. Website Control Settings
router.get('/site-settings', async (_req, res) => {
  let settings = await SiteSetting.findOne({ key: 'global' });
  if (!settings) {
    settings = await SiteSetting.create({ key: 'global' });
  }
  res.json({ settings });
});

router.patch(
  '/site-settings',
  validateBody(siteSettingsSchema),
  async (req: AuthenticatedRequest, res) => {
    const existing = await SiteSetting.findOne({ key: 'global' }).lean();
    const mergedLanding = req.body.landingContent
      ? { ...(existing?.landingContent || {}), ...req.body.landingContent }
      : existing?.landingContent;

    const settings = await SiteSetting.findOneAndUpdate(
      { key: 'global' },
      {
        ...req.body,
        ...(mergedLanding ? { landingContent: mergedLanding } : {}),
        key: 'global',
        updatedBy: req.user!.id,
      },
      { upsert: true, new: true }
    );

  await recordAudit({
    actorId: req.user!.id,
    actorRole: 'admin',
    action: 'admin_site_settings_updated',
    target: 'siteSettings:global',
  });

  res.json({ settings });
});

// 11. System Health, Audit Logs, Sync Health, Backups & Restore Testing
router.get('/system-health', async (_req, res) => {
  const [backups, syncConflicts, syncTotal, audits, dbStats] = await Promise.all([
    BackupMetadata.find({}).sort({ createdAt: -1 }).limit(15),
    SyncOperation.find({ status: { $in: ['Conflict', 'Failed'] } })
      .sort({ createdAt: -1 })
      .limit(20),
    SyncOperation.countDocuments({}),
    AuditLog.find({}).sort({ timestamp: -1 }).limit(50).populate('actorId', 'username role'),
    mongoose.connection.db?.stats().catch(() => null),
  ]);

  res.json({
    apiStatus: 'online',
    dbConnected: mongoose.connection.readyState === 1,
    dbName: mongoose.connection.name,
    dbStats,
    syncSummary: { totalOperations: syncTotal, recentIssues: syncConflicts },
    backups,
    audits,
  });
});

router.post('/backups/run', async (req: AuthenticatedRequest, res) => {
  const backup = await createEncryptedBackup('admin');
  await recordAudit({
    actorId: req.user!.id,
    actorRole: 'admin',
    action: 'admin_backup_triggered',
    target: `backup:${backup.backupId}`,
  });
  res.status(201).json({ backup });
});

router.post(
  '/backups/restore-test',
  validateBody(restoreTestSchema),
  async (req: AuthenticatedRequest, res) => {
  const backup = await runRestoreTest(req.body?.backupId);
  await recordAudit({
    actorId: req.user!.id,
    actorRole: 'admin',
    action: 'admin_backup_restore_test',
    target: `backup:${backup.backupId}`,
    safeMetadata: { status: backup.restoreTestStatus },
  });
  res.json({ backup });
});

export default router;
