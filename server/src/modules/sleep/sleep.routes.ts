import { Router } from 'express';
import { sleepSchema } from '../../../../shared/validation/index.js';
import { SleepLog } from '../../models/SleepLog.js';
import { requireAuth, validateBody, type AuthenticatedRequest } from '../../middleware/auth.js';

const router = Router();

router.get('/sleep-logs', requireAuth, async (req: AuthenticatedRequest, res) => {
  const { from, to } = req.query;
  const filter: Record<string, unknown> = { userId: req.user!.id };
  if (from || to) {
    filter.date = {
      ...(from ? { $gte: String(from) } : {}),
      ...(to ? { $lte: String(to) } : {}),
    };
  }
  const logs = await SleepLog.find(filter).sort({ date: -1, createdAt: -1 }).limit(120);
  res.json({ logs });
});

router.post(
  '/sleep-logs',
  requireAuth,
  validateBody(sleepSchema),
  async (req: AuthenticatedRequest, res) => {
    const log = await SleepLog.create({
      ...req.body,
      userId: req.user!.id,
      version: req.body.version || 1,
    });
    res.status(201).json({ log });
  }
);

router.patch(
  '/sleep-logs/:id',
  requireAuth,
  validateBody(sleepSchema.partial()),
  async (req: AuthenticatedRequest, res) => {
    const log = await SleepLog.findOne({ _id: req.params.id, userId: req.user!.id });
    if (!log) {
      res.status(404).json({ error: 'Sleep log not found.' });
      return;
    }
    Object.assign(log, req.body);
    log.version = (log.version || 1) + 1;
    await log.save();
    res.json({ log });
  }
);

router.delete('/sleep-logs/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  const deleted = await SleepLog.findOneAndDelete({ _id: req.params.id, userId: req.user!.id });
  if (!deleted) {
    res.status(404).json({ error: 'Sleep log not found.' });
    return;
  }
  res.json({ message: 'Sleep log deleted.', deletedId: req.params.id });
});

export default router;
