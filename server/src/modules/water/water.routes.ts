import { Router } from 'express';
import { waterSchema } from '../../../../shared/validation/index.js';
import { WaterLog } from '../../models/WaterLog.js';
import { requireAuth, validateBody, type AuthenticatedRequest } from '../../middleware/auth.js';

const router = Router();

router.get('/water-logs', requireAuth, async (req: AuthenticatedRequest, res) => {
  const { date, from, to } = req.query;
  const filter: Record<string, unknown> = { userId: req.user!.id };
  if (date && typeof date === 'string') {
    filter.date = date;
  } else if (from || to) {
    filter.date = {
      ...(from ? { $gte: String(from) } : {}),
      ...(to ? { $lte: String(to) } : {}),
    };
  }
  const logs = await WaterLog.find(filter).sort({ timestamp: -1, createdAt: -1 }).limit(200);
  res.json({ logs });
});

router.post(
  '/water-logs',
  requireAuth,
  validateBody(waterSchema),
  async (req: AuthenticatedRequest, res) => {
    const log = await WaterLog.create({
      ...req.body,
      timestamp: req.body.timestamp || new Date().toISOString(),
      userId: req.user!.id,
      version: req.body.version || 1,
    });
    res.status(201).json({ log });
  }
);

router.patch(
  '/water-logs/:id',
  requireAuth,
  validateBody(waterSchema.partial()),
  async (req: AuthenticatedRequest, res) => {
    const log = await WaterLog.findOne({ _id: req.params.id, userId: req.user!.id });
    if (!log) {
      res.status(404).json({ error: 'Water log not found.' });
      return;
    }
    Object.assign(log, req.body);
    log.version = (log.version || 1) + 1;
    await log.save();
    res.json({ log });
  }
);

router.delete('/water-logs/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  const deleted = await WaterLog.findOneAndDelete({ _id: req.params.id, userId: req.user!.id });
  if (!deleted) {
    res.status(404).json({ error: 'Water log not found.' });
    return;
  }
  res.json({ message: 'Water log deleted.', deletedId: req.params.id });
});

export default router;
