import { Router } from 'express';
import { DEFAULT_SITE_SETTINGS } from '../../../../shared/constants/index.js';
import { profileUpdateSchema } from '../../../../shared/validation/index.js';
import { User } from '../../models/User.js';
import { SiteSetting } from '../../models/SiteSetting.js';
import { Workout } from '../../models/Workout.js';
import { MealLog } from '../../models/MealLog.js';
import { ProgressEntry } from '../../models/ProgressEntry.js';
import { Goal } from '../../models/Goal.js';
import { WaterLog } from '../../models/WaterLog.js';
import { SleepLog } from '../../models/SleepLog.js';
import { CalendarEvent } from '../../models/CalendarEvent.js';
import { requireAuth, validateBody, type AuthenticatedRequest } from '../../middleware/auth.js';
import { recordAudit } from '../../utils/audit.js';
import { clearAuthCookies } from '../../utils/tokens.js';

const router = Router();

router.get('/public/site-settings', async (_req, res) => {
  const settings = await SiteSetting.findOne({ key: 'global' }).lean();
  const merged = settings
    ? {
        ...DEFAULT_SITE_SETTINGS,
        ...settings,
        landingContent: {
          ...DEFAULT_SITE_SETTINGS.landingContent,
          ...(settings.landingContent || {}),
        },
      }
    : DEFAULT_SITE_SETTINGS;
  res.json({ settings: merged });
});

router.get('/users/me', requireAuth, async (req: AuthenticatedRequest, res) => {
  const user = await User.findById(req.user!.id);
  if (!user) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }
  res.json({ user });
});

router.patch(
  '/users/me',
  requireAuth,
  validateBody(profileUpdateSchema),
  async (req: AuthenticatedRequest, res) => {
    const user = await User.findById(req.user!.id);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }

    if (req.body.name) user.name = req.body.name;
    if (req.body.profile) {
      user.profile = { ...(user.profile || {}), ...req.body.profile };
    }
    if (req.body.preferences) {
      user.preferences = { ...(user.preferences || {}), ...req.body.preferences };
    }

    await user.save();
    await recordAudit({
      actorId: user._id,
      actorRole: user.role,
      action: 'profile_updated',
      target: `user:${user.username}`,
    });

    res.json({ user });
  }
);

router.delete('/users/me/account', requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const user = await User.findById(userId);
  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  if (user.role === 'admin') {
    res.status(400).json({ error: 'Admin account cannot self-delete via user portal.' });
    return;
  }

  await Promise.all([
    Workout.deleteMany({ userId }),
    MealLog.deleteMany({ userId }),
    ProgressEntry.deleteMany({ userId }),
    Goal.deleteMany({ userId }),
    WaterLog.deleteMany({ userId }),
    SleepLog.deleteMany({ userId }),
    CalendarEvent.deleteMany({ userId }),
    User.findByIdAndDelete(userId),
  ]);

  await recordAudit({
    actorId: userId,
    actorRole: 'user',
    action: 'user_self_deleted',
    target: `user:${user.username}`,
  });

  clearAuthCookies(res);
  res.json({ message: 'Your account and personal fitness data have been deleted.' });
});

export default router;
