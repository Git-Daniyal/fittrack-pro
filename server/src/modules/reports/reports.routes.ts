import { Router } from 'express';
import { Workout } from '../../models/Workout.js';
import { MealLog } from '../../models/MealLog.js';
import { ProgressEntry } from '../../models/ProgressEntry.js';
import { WaterLog } from '../../models/WaterLog.js';
import { SleepLog } from '../../models/SleepLog.js';
import { Goal } from '../../models/Goal.js';
import { User } from '../../models/User.js';
import { calculateBMI, round1 } from '../../../../shared/utils/calculations.js';
import { requireAuth, type AuthenticatedRequest } from '../../middleware/auth.js';

const router = Router();

function getRangeBounds(days = 14) {
  const end = new Date();
  const start = new Date();
  start.setDate(end.getDate() - (days - 1));
  return {
    from: start.toISOString().slice(0, 10),
    to: end.toISOString().slice(0, 10),
  };
}

router.get('/reports/summary', requireAuth, async (req: AuthenticatedRequest, res) => {
  const days = Math.min(90, Math.max(7, Number(req.query.days) || 14));
  const { from, to } = getRangeBounds(days);
  const userId = req.user!.id;

  const [user, workouts, meals, progress, water, sleep, goals] = await Promise.all([
    User.findById(userId),
    Workout.find({ userId, date: { $gte: from, $lte: to } }).sort({ date: 1 }),
    MealLog.find({ userId, date: { $gte: from, $lte: to } }).sort({ date: 1 }),
    ProgressEntry.find({ userId }).sort({ date: 1 }).limit(60),
    WaterLog.find({ userId, date: { $gte: from, $lte: to } }),
    SleepLog.find({ userId, date: { $gte: from, $lte: to } }),
    Goal.find({ userId }),
  ]);

  const totalWorkouts = workouts.length;
  const totalWorkoutMinutes = workouts.reduce((s, w) => s + (w.durationMinutes || 0), 0);
  const totalBurnedCalories = workouts.reduce((s, w) => s + (w.estimatedCalories || 0), 0);

  const totalCaloriesConsumed = meals.reduce((s, m) => s + (m.nutrients?.calories || 0), 0);
  const totalProtein = round1(meals.reduce((s, m) => s + (m.nutrients?.protein || 0), 0));
  const totalCarbs = round1(meals.reduce((s, m) => s + (m.nutrients?.carbs || 0), 0));
  const totalFat = round1(meals.reduce((s, m) => s + (m.nutrients?.fat || 0), 0));

  const avgWaterMl = water.length
    ? Math.round(water.reduce((s, w) => s + w.amountMl, 0) / days)
    : 0;
  const avgSleepHours = sleep.length
    ? round1(sleep.reduce((s, l) => s + l.durationHours, 0) / sleep.length)
    : 0;

  const latestWeight = progress.length
    ? progress[progress.length - 1].weightKg
    : user?.profile?.weightKg || 70;
  const bmi = calculateBMI(latestWeight, user?.profile?.heightCm || 170);

  res.json({
    range: { from, to, days },
    totals: {
      totalWorkouts,
      totalWorkoutMinutes,
      totalBurnedCalories,
      totalCaloriesConsumed,
      avgDailyCalories: Math.round(totalCaloriesConsumed / days),
      totalProtein,
      totalCarbs,
      totalFat,
      avgWaterMl,
      avgSleepHours,
      activeGoals: goals.filter((g) => g.status === 'active').length,
      latestWeightKg: latestWeight,
      bmiEstimate: bmi.bmi,
    },
    workouts,
    meals,
    progress,
  });
});

router.get('/reports/workouts', requireAuth, async (req: AuthenticatedRequest, res) => {
  const workouts = await Workout.find({ userId: req.user!.id }).sort({ date: -1 }).limit(100);
  res.json({ workouts });
});

router.get('/reports/nutrition', requireAuth, async (req: AuthenticatedRequest, res) => {
  const meals = await MealLog.find({ userId: req.user!.id }).sort({ date: -1 }).limit(150);
  res.json({ meals });
});

router.get('/reports/export', requireAuth, async (req: AuthenticatedRequest, res) => {
  const format = String(req.query.format || 'csv').toLowerCase();
  const userId = req.user!.id;

  const [workouts, meals, progress] = await Promise.all([
    Workout.find({ userId }).sort({ date: -1 }).limit(200),
    MealLog.find({ userId }).sort({ date: -1 }).limit(200),
    ProgressEntry.find({ userId }).sort({ date: -1 }).limit(100),
  ]);

  if (format === 'json') {
    res.setHeader('Content-Disposition', 'attachment; filename="fittrack-report.json"');
    res.json({ generatedAt: new Date().toISOString(), workouts, meals, progress });
    return;
  }

  const lines: string[] = [
    'Type,Date,Title/Item,Details,Calories,Protein(g),Carbs(g),Fat(g)',
  ];

  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;

  for (const w of workouts) {
    lines.push(
      [
        'Workout',
        esc(w.date),
        esc(w.title),
        esc(`${w.category} • ${w.durationMinutes} min • ${w.exercises.length} exercises`),
        w.estimatedCalories,
        '',
        '',
        '',
      ].join(',')
    );
  }
  for (const m of meals) {
    lines.push(
      [
        'Meal',
        esc(m.date),
        esc(`${m.foodSnapshot.name} (${m.foodSnapshot.variant})`),
        esc(`${m.mealType} • ${m.quantityGrams}g`),
        m.nutrients.calories,
        m.nutrients.protein,
        m.nutrients.carbs,
        m.nutrients.fat,
      ].join(',')
    );
  }
  for (const p of progress) {
    lines.push(
      [
        'Progress',
        esc(p.date),
        esc(`Weight ${p.weightKg} kg`),
        esc(`BMI est: ${p.bmiEstimate ?? '-'} • BodyFat est: ${p.bodyFatEstimate ?? '-'}%`),
        '',
        '',
        '',
        '',
      ].join(',')
    );
  }

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="fittrack-report.csv"');
  res.send(lines.join('\n'));
});

export default router;
