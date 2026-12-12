import { Router } from 'express';
import { dietPlanSchema, mealLogSchema } from '../../../../shared/validation/index.js';
import { calculateNutrientsForGrams } from '../../../../shared/utils/calculations.js';
import { MealLog } from '../../models/MealLog.js';
import { DietPlan } from '../../models/DietPlan.js';
import {
  requireAuth,
  validateBody,
  validateObjectId,
  type AuthenticatedRequest,
} from '../../middleware/auth.js';

const router = Router();

router.get('/meal-logs', requireAuth, async (req: AuthenticatedRequest, res) => {
  const { date, from, to, mealType } = req.query;
  const filter: Record<string, unknown> = { userId: req.user!.id };

  if (date && typeof date === 'string') {
    filter.date = date;
  } else if (from || to) {
    filter.date = {
      ...(from ? { $gte: String(from) } : {}),
      ...(to ? { $lte: String(to) } : {}),
    };
  }
  if (mealType && typeof mealType === 'string' && mealType !== 'all') {
    filter.mealType = mealType;
  }

  const meals = await MealLog.find(filter).sort({ date: -1, createdAt: -1 }).limit(300);
  res.json({ meals });
});

router.post(
  '/meal-logs',
  requireAuth,
  validateBody(mealLogSchema),
  async (req: AuthenticatedRequest, res) => {
    const nutrients = calculateNutrientsForGrams(
      req.body.foodSnapshot.basePer100g,
      req.body.quantityGrams
    );

    const meal = await MealLog.create({
      ...req.body,
      userId: req.user!.id,
      nutrients,
      version: req.body.version || 1,
    });

    res.status(201).json({ meal });
  }
);

router.patch(
  '/meal-logs/:id',
  requireAuth,
  validateObjectId('id'),
  validateBody(mealLogSchema.partial()),
  async (req: AuthenticatedRequest, res) => {
    const meal = await MealLog.findOne({ _id: req.params.id, userId: req.user!.id });
    if (!meal) {
      res.status(404).json({ error: 'Meal log not found.' });
      return;
    }

    Object.assign(meal, req.body);
    meal.nutrients = calculateNutrientsForGrams(
      meal.foodSnapshot.basePer100g,
      meal.quantityGrams
    );
    meal.version = (meal.version || 1) + 1;

    await meal.save();
    res.json({ meal });
  }
);

router.delete('/meal-logs/:id', requireAuth, validateObjectId('id'), async (req: AuthenticatedRequest, res) => {
  const deleted = await MealLog.findOneAndDelete({ _id: req.params.id, userId: req.user!.id });
  if (!deleted) {
    res.status(404).json({ error: 'Meal log not found.' });
    return;
  }
  res.json({ message: 'Meal log deleted.', deletedId: req.params.id });
});

router.get('/diet-plans', requireAuth, async (req: AuthenticatedRequest, res) => {
  const [personalPlans, templates] = await Promise.all([
    DietPlan.find({ userId: req.user!.id, isTemplate: false, status: 'active' }).sort({
      createdAt: -1,
    }),
    DietPlan.find({ isTemplate: true, status: 'active' }).sort({ title: 1 }),
  ]);
  res.json({ personalPlans, templates });
});

router.post('/diet-plans/:id/adopt', requireAuth, validateObjectId('id'), async (req: AuthenticatedRequest, res) => {
  const template = await DietPlan.findOne({ _id: req.params.id, status: 'active' });
  if (!template) {
    res.status(404).json({ error: 'Diet plan template not found.' });
    return;
  }

  const adopted = await DietPlan.create({
    userId: req.user!.id,
    isTemplate: false,
    title: template.title,
    goal: template.goal,
    targets: template.targets,
    meals: template.meals,
    status: 'active',
  });

  res.status(201).json({ plan: adopted });
});

router.post('/diet-plans', requireAuth, validateBody(dietPlanSchema), async (req: AuthenticatedRequest, res) => {
  const plan = await DietPlan.create({
    ...req.body,
    userId: req.user!.id,
    isTemplate: false,
    status: 'active',
  });
  res.status(201).json({ plan });
});

export default router;
