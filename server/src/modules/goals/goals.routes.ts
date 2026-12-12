import { Router } from 'express';
import { goalSchema } from '../../../../shared/validation/index.js';
import { analyzeGoal } from '../../../../shared/utils/calculations.js';
import { Goal } from '../../models/Goal.js';
import { requireAuth, validateBody, type AuthenticatedRequest } from '../../middleware/auth.js';

const router = Router();

router.get('/goals', requireAuth, async (req: AuthenticatedRequest, res) => {
  const goals = await Goal.find({ userId: req.user!.id }).sort({ createdAt: -1 });
  const enriched = goals.map((g) => ({
    ...g.toObject(),
    analysis: analyzeGoal({
      type: g.type,
      baseline: g.baseline,
      currentValue: g.currentValue,
      target: g.target,
      deadline: g.deadline,
    }),
  }));
  res.json({ goals: enriched });
});

router.post(
  '/goals',
  requireAuth,
  validateBody(goalSchema),
  async (req: AuthenticatedRequest, res) => {
    const goal = await Goal.create({
      ...req.body,
      userId: req.user!.id,
      version: req.body.version || 1,
    });
    const analysis = analyzeGoal({
      type: goal.type,
      baseline: goal.baseline,
      currentValue: goal.currentValue,
      target: goal.target,
      deadline: goal.deadline,
    });
    res.status(201).json({ goal: { ...goal.toObject(), analysis } });
  }
);

router.patch(
  '/goals/:id',
  requireAuth,
  validateBody(goalSchema.partial()),
  async (req: AuthenticatedRequest, res) => {
    const goal = await Goal.findOne({ _id: req.params.id, userId: req.user!.id });
    if (!goal) {
      res.status(404).json({ error: 'Goal not found.' });
      return;
    }

    Object.assign(goal, req.body);
    goal.version = (goal.version || 1) + 1;
    await goal.save();

    const analysis = analyzeGoal({
      type: goal.type,
      baseline: goal.baseline,
      currentValue: goal.currentValue,
      target: goal.target,
      deadline: goal.deadline,
    });
    res.json({ goal: { ...goal.toObject(), analysis } });
  }
);

router.delete('/goals/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  const deleted = await Goal.findOneAndDelete({ _id: req.params.id, userId: req.user!.id });
  if (!deleted) {
    res.status(404).json({ error: 'Goal not found.' });
    return;
  }
  res.json({ message: 'Goal deleted.', deletedId: req.params.id });
});

export default router;
