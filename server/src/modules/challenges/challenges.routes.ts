import { Router } from 'express';
import { challengeProgressSchema } from '../../../../shared/validation/index.js';
import { Challenge } from '../../models/Challenge.js';
import {
  requireAuth,
  validateBody,
  validateObjectId,
  type AuthenticatedRequest,
} from '../../middleware/auth.js';

const router = Router();

// Individual personal challenge progress only (no public leaderboard or social feed)
router.get('/challenges', requireAuth, async (req: AuthenticatedRequest, res) => {
  const challenges = await Challenge.find({ status: { $ne: 'archived' } }).sort({ startDate: 1 });
  const userId = req.user!.id;

  const formatted = challenges.map((ch) => {
    const mine = ch.participants.find((p) => p.userId.toString() === userId);
    return {
      _id: ch._id,
      title: ch.title,
      description: ch.description,
      rules: ch.rules,
      startDate: ch.startDate,
      endDate: ch.endDate,
      metric: ch.metric,
      targetValue: ch.targetValue,
      unit: ch.unit,
      status: ch.status,
      joined: Boolean(mine),
      myProgress: mine ? mine.currentProgress : 0,
    };
  });

  res.json({ challenges: formatted });
});

router.post('/challenges/:id/join', requireAuth, validateObjectId('id'), async (req: AuthenticatedRequest, res) => {
  const challenge = await Challenge.findOne({ _id: req.params.id, status: { $ne: 'archived' } });
  if (!challenge) {
    res.status(404).json({ error: 'Challenge not found.' });
    return;
  }

  const already = challenge.participants.some((p) => p.userId.toString() === req.user!.id);
  if (!already) {
    challenge.participants.push({
      userId: req.user!.id as any,
      joinedAt: new Date(),
      currentProgress: 0,
    });
    await challenge.save();
  }

  res.json({ message: 'Joined personal challenge.', challengeId: challenge._id });
});

router.patch(
  '/challenges/:id/progress',
  requireAuth,
  validateObjectId('id'),
  validateBody(challengeProgressSchema),
  async (req: AuthenticatedRequest, res) => {
    const challenge = await Challenge.findById(req.params.id);
    if (!challenge) {
      res.status(404).json({ error: 'Challenge not found.' });
      return;
    }

    const entry = challenge.participants.find((p) => p.userId.toString() === req.user!.id);
    if (!entry) {
      res.status(400).json({ error: 'Join this challenge first.' });
      return;
    }

    entry.currentProgress = req.body.currentProgress;
    await challenge.save();
    res.json({ myProgress: entry.currentProgress });
  }
);

export default router;
