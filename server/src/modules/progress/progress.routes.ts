import { Router } from 'express';
import { progressSchema } from '../../../../shared/validation/index.js';
import {
  analyzeProgressSeries,
  calculateBMI,
  estimateBodyFat,
} from '../../../../shared/utils/calculations.js';
import { ProgressEntry } from '../../models/ProgressEntry.js';
import { User } from '../../models/User.js';
import { requireAuth, validateBody, type AuthenticatedRequest } from '../../middleware/auth.js';

const router = Router();

router.get('/progress', requireAuth, async (req: AuthenticatedRequest, res) => {
  const { from, to } = req.query;
  const filter: Record<string, unknown> = { userId: req.user!.id };
  if (from || to) {
    filter.date = {
      ...(from ? { $gte: String(from) } : {}),
      ...(to ? { $lte: String(to) } : {}),
    };
  }
  const entries = await ProgressEntry.find(filter).sort({ date: -1, createdAt: -1 }).limit(200);
  const analysis = analyzeProgressSeries(
    entries.map((e) => ({ date: e.date, weightKg: e.weightKg }))
  );
  res.json({ entries, analysis });
});

router.post(
  '/progress',
  requireAuth,
  validateBody(progressSchema),
  async (req: AuthenticatedRequest, res) => {
    const user = await User.findById(req.user!.id);
    const heightCm = user?.profile?.heightCm || 170;
    const bmiResult = calculateBMI(req.body.weightKg, heightCm);
    const bfResult = estimateBodyFat({
      sex: user?.profile?.sex || 'male',
      age: user?.profile?.age || 25,
      weightKg: req.body.weightKg,
      heightCm,
      waistCm: req.body.measurements?.waistCm,
      neckCm: req.body.measurements?.neckCm,
      hipCm: req.body.measurements?.hipCm,
    });

    const entry = await ProgressEntry.create({
      ...req.body,
      userId: req.user!.id,
      bmiEstimate: bmiResult.bmi,
      bodyFatEstimate: bfResult.bodyFatPct ?? undefined,
      version: req.body.version || 1,
    });

    if (user) {
      user.profile = { ...(user.profile || {}), weightKg: req.body.weightKg };
      await user.save();
    }

    res.status(201).json({ entry, bmiMeta: bmiResult, bodyFatMeta: bfResult });
  }
);

router.patch(
  '/progress/:id',
  requireAuth,
  validateBody(progressSchema.partial()),
  async (req: AuthenticatedRequest, res) => {
    const entry = await ProgressEntry.findOne({ _id: req.params.id, userId: req.user!.id });
    if (!entry) {
      res.status(404).json({ error: 'Progress entry not found.' });
      return;
    }

    const user = await User.findById(req.user!.id);
    Object.assign(entry, req.body);

    const heightCm = user?.profile?.heightCm || 170;
    entry.bmiEstimate = calculateBMI(entry.weightKg, heightCm).bmi;
    const bf = estimateBodyFat({
      sex: user?.profile?.sex || 'male',
      age: user?.profile?.age || 25,
      weightKg: entry.weightKg,
      heightCm,
      waistCm: entry.measurements?.waistCm,
      neckCm: entry.measurements?.neckCm,
      hipCm: entry.measurements?.hipCm,
    });
    entry.bodyFatEstimate = bf.bodyFatPct ?? undefined;
    entry.version = (entry.version || 1) + 1;

    await entry.save();
    res.json({ entry });
  }
);

router.delete('/progress/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  const deleted = await ProgressEntry.findOneAndDelete({
    _id: req.params.id,
    userId: req.user!.id,
  });
  if (!deleted) {
    res.status(404).json({ error: 'Progress entry not found.' });
    return;
  }
  res.json({ message: 'Progress entry deleted.', deletedId: req.params.id });
});

export default router;
