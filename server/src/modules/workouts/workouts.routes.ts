import { Router } from 'express';
import { useTemplateSchema, workoutSchema } from '../../../../shared/validation/index.js';
import { estimateWorkoutCalories } from '../../../../shared/utils/calculations.js';
import { Workout } from '../../models/Workout.js';
import { WorkoutTemplate } from '../../models/WorkoutTemplate.js';
import { User } from '../../models/User.js';
import {
  requireAuth,
  validateBody,
  validateObjectId,
  type AuthenticatedRequest,
} from '../../middleware/auth.js';

const router = Router();

router.get('/workouts', requireAuth, async (req: AuthenticatedRequest, res) => {
  const { category, tag, from, to, search } = req.query;
  const filter: Record<string, unknown> = { userId: req.user!.id };

  if (category && typeof category === 'string' && category !== 'all') {
    filter.category = category;
  }
  if (tag && typeof tag === 'string') {
    filter.tags = tag;
  }
  if (from || to) {
    filter.date = {
      ...(from ? { $gte: String(from) } : {}),
      ...(to ? { $lte: String(to) } : {}),
    };
  }
  if (search && typeof search === 'string' && search.trim()) {
    filter.$or = [
      { title: { $regex: search.trim(), $options: 'i' } },
      { notes: { $regex: search.trim(), $options: 'i' } },
    ];
  }

  const workouts = await Workout.find(filter).sort({ date: -1, createdAt: -1 }).limit(200);
  res.json({ workouts });
});

router.get('/workouts/:id', requireAuth, validateObjectId('id'), async (req: AuthenticatedRequest, res) => {
  const workout = await Workout.findOne({ _id: req.params.id, userId: req.user!.id });
  if (!workout) {
    res.status(404).json({ error: 'Workout not found.' });
    return;
  }
  res.json({ workout });
});

router.post(
  '/workouts',
  requireAuth,
  validateBody(workoutSchema),
  async (req: AuthenticatedRequest, res) => {
    const user = await User.findById(req.user!.id).select('profile.weightKg');
    const calorieResult = estimateWorkoutCalories({
      category: req.body.category,
      durationMinutes: req.body.durationMinutes,
      intensity: req.body.intensity,
      weightKg: user?.profile?.weightKg || 70,
    });

    const workout = await Workout.create({
      ...req.body,
      userId: req.user!.id,
      estimatedCalories: calorieResult.calories,
      version: req.body.version || 1,
    });

    res.status(201).json({ workout, calorieMeta: calorieResult });
  }
);

router.patch(
  '/workouts/:id',
  requireAuth,
  validateObjectId('id'),
  validateBody(workoutSchema.partial()),
  async (req: AuthenticatedRequest, res) => {
    const existing = await Workout.findOne({ _id: req.params.id, userId: req.user!.id });
    if (!existing) {
      res.status(404).json({ error: 'Workout not found.' });
      return;
    }

    const user = await User.findById(req.user!.id).select('profile.weightKg');
    Object.assign(existing, req.body);
    existing.estimatedCalories = estimateWorkoutCalories({
      category: existing.category,
      durationMinutes: existing.durationMinutes,
      intensity: existing.intensity,
      weightKg: user?.profile?.weightKg || 70,
    }).calories;
    existing.version = (existing.version || 1) + 1;

    await existing.save();
    res.json({ workout: existing });
  }
);

router.delete('/workouts/:id', requireAuth, validateObjectId('id'), async (req: AuthenticatedRequest, res) => {
  const deleted = await Workout.findOneAndDelete({
    _id: req.params.id,
    userId: req.user!.id,
  });
  if (!deleted) {
    res.status(404).json({ error: 'Workout not found.' });
    return;
  }
  res.json({ message: 'Workout deleted.', deletedId: req.params.id });
});

router.get('/workout-templates', requireAuth, async (_req, res) => {
  const templates = await WorkoutTemplate.find({ status: 'active' }).sort({ title: 1 });
  res.json({ templates });
});

router.post(
  '/workout-templates/:id/use',
  requireAuth,
  validateObjectId('id'),
  validateBody(useTemplateSchema),
  async (req: AuthenticatedRequest, res) => {
    const template = await WorkoutTemplate.findOne({
      _id: req.params.id,
      status: 'active',
    });
    if (!template) {
      res.status(404).json({ error: 'Workout template not found.' });
      return;
    }

    const user = await User.findById(req.user!.id).select('profile.weightKg');
    const date = req.body?.date || new Date().toISOString().slice(0, 10);
    const estimatedCalories = estimateWorkoutCalories({
      category: template.category,
      durationMinutes: template.durationMinutes,
      intensity: 'moderate',
      weightKg: user?.profile?.weightKg || 70,
    }).calories;

    const workout = await Workout.create({
      userId: req.user!.id,
      title: template.title,
      date,
      category: template.category,
      durationMinutes: template.durationMinutes,
      intensity: 'moderate',
      tags: ['from-template', template.level],
      notes: `Created from template (${template.goal})`,
      exercises: template.exercises.map((e) => ({
        exerciseId: e.exerciseId,
        name: e.name,
        sets: e.sets,
        reps: e.reps,
        weightKg: e.weightKg || 0,
      })),
      estimatedCalories,
    });

    res.status(201).json({ workout });
  }
);

export default router;
