import { Router } from 'express';
import { calendarSchema } from '../../../../shared/validation/index.js';
import { CalendarEvent } from '../../models/CalendarEvent.js';
import { requireAuth, validateBody, type AuthenticatedRequest } from '../../middleware/auth.js';

const router = Router();

router.get('/calendar-events', requireAuth, async (req: AuthenticatedRequest, res) => {
  const events = await CalendarEvent.find({ userId: req.user!.id }).sort({ start: 1 }).limit(300);
  res.json({ events });
});

router.post(
  '/calendar-events',
  requireAuth,
  validateBody(calendarSchema),
  async (req: AuthenticatedRequest, res) => {
    const event = await CalendarEvent.create({
      ...req.body,
      userId: req.user!.id,
      version: req.body.version || 1,
    });
    res.status(201).json({ event });
  }
);

router.patch(
  '/calendar-events/:id',
  requireAuth,
  validateBody(calendarSchema.partial()),
  async (req: AuthenticatedRequest, res) => {
    const event = await CalendarEvent.findOne({ _id: req.params.id, userId: req.user!.id });
    if (!event) {
      res.status(404).json({ error: 'Calendar event not found.' });
      return;
    }
    Object.assign(event, req.body);
    event.version = (event.version || 1) + 1;
    await event.save();
    res.json({ event });
  }
);

router.delete('/calendar-events/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  const deleted = await CalendarEvent.findOneAndDelete({
    _id: req.params.id,
    userId: req.user!.id,
  });
  if (!deleted) {
    res.status(404).json({ error: 'Calendar event not found.' });
    return;
  }
  res.json({ message: 'Calendar event deleted.', deletedId: req.params.id });
});

export default router;
