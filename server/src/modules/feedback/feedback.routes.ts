import { Router } from 'express';
import { feedbackSchema } from '../../../../shared/validation/index.js';
import { FeedbackTicket } from '../../models/FeedbackTicket.js';
import { requireAuth, validateBody, type AuthenticatedRequest } from '../../middleware/auth.js';

const router = Router();

router.get('/feedback/mine', requireAuth, async (req: AuthenticatedRequest, res) => {
  const tickets = await FeedbackTicket.find({ userId: req.user!.id }).sort({ createdAt: -1 });
  res.json({ tickets });
});

router.post(
  '/feedback',
  requireAuth,
  validateBody(feedbackSchema),
  async (req: AuthenticatedRequest, res) => {
    const ticket = await FeedbackTicket.create({
      ...req.body,
      userId: req.user!.id,
      status: 'open',
    });
    res.status(201).json({ ticket });
  }
);

export default router;
