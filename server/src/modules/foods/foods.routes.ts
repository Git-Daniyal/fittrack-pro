import { Router } from 'express';
import { foodSubmissionSchema } from '../../../../shared/validation/index.js';
import { FoodItem } from '../../models/FoodItem.js';
import { FoodSubmission } from '../../models/FoodSubmission.js';
import {
  foodSubmissionLimiter,
  requireAuth,
  validateBody,
  validateObjectId,
  type AuthenticatedRequest,
} from '../../middleware/auth.js';

const router = Router();

router.get('/foods', async (req, res) => {
  const { search, category, cuisine, limit } = req.query;
  const filter: Record<string, unknown> = { status: 'active' };

  if (category && typeof category === 'string' && category !== 'all') {
    filter.category = category;
  }
  if (cuisine && typeof cuisine === 'string' && cuisine !== 'all') {
    filter.cuisine = cuisine;
  }
  if (search && typeof search === 'string' && search.trim()) {
    const q = search.trim();
    filter.$or = [
      { name: { $regex: q, $options: 'i' } },
      { aliases: { $regex: q, $options: 'i' } },
      { variant: { $regex: q, $options: 'i' } },
      { category: { $regex: q, $options: 'i' } },
    ];
  }

  const maxLimit = Math.min(200, Number(limit) || 100);
  const foods = await FoodItem.find(filter).sort({ cuisine: 1, name: 1 }).limit(maxLimit);
  res.json({ foods });
});

router.get('/foods/:id', validateObjectId('id'), async (req, res) => {
  const food = await FoodItem.findOne({ _id: req.params.id, status: 'active' });
  if (!food) {
    res.status(404).json({ error: 'Food item not found.' });
    return;
  }
  res.json({ food });
});

router.post(
  '/food-submissions',
  requireAuth,
  foodSubmissionLimiter,
  validateBody(foodSubmissionSchema),
  async (req: AuthenticatedRequest, res) => {
    const submission = await FoodSubmission.create({
      ...req.body,
      userId: req.user!.id,
      reviewStatus: 'pending',
    });
    res.status(201).json({
      submission,
      message: 'Custom dish submitted for Admin review. You will be notified once reviewed.',
    });
  }
);

router.get('/food-submissions/mine', requireAuth, async (req: AuthenticatedRequest, res) => {
  const submissions = await FoodSubmission.find({ userId: req.user!.id }).sort({ createdAt: -1 });
  res.json({ submissions });
});

export default router;
