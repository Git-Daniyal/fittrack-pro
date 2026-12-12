import { Router } from 'express';
import { Notification } from '../../models/Notification.js';
import {
  requireAuth,
  validateObjectId,
  type AuthenticatedRequest,
} from '../../middleware/auth.js';

const router = Router();

router.get('/notifications', requireAuth, async (req: AuthenticatedRequest, res) => {
  const notifications = await Notification.find({ userId: req.user!.id })
    .sort({ createdAt: -1 })
    .limit(60);
  const unreadCount = await Notification.countDocuments({
    userId: req.user!.id,
    readAt: { $exists: false },
  });
  res.json({ notifications, unreadCount });
});

router.patch('/notifications/:id/read', requireAuth, validateObjectId('id'), async (req: AuthenticatedRequest, res) => {
  const notif = await Notification.findOneAndUpdate(
    { _id: req.params.id, userId: req.user!.id },
    { readAt: new Date() },
    { new: true }
  );
  if (!notif) {
    res.status(404).json({ error: 'Notification not found.' });
    return;
  }
  res.json({ notification: notif });
});

router.post('/notifications/mark-all-read', requireAuth, async (req: AuthenticatedRequest, res) => {
  await Notification.updateMany(
    { userId: req.user!.id, readAt: { $exists: false } },
    { readAt: new Date() }
  );
  res.json({ message: 'All notifications marked as read.' });
});

export default router;
