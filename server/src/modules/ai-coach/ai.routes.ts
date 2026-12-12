import { Router } from 'express';
import { z } from 'zod';
import { ChatSession } from '../../models/ChatSession.js';
import { User } from '../../models/User.js';
import {
  aiRateLimiter,
  requireAuth,
  validateBody,
  type AuthenticatedRequest,
} from '../../middleware/auth.js';
import { runAICoachPipeline } from './ai.service.js';

const router = Router();

const aiChatSchema = z.object({
  message: z.string().trim().min(1, 'Please enter a message').max(800),
  style: z.enum(['adaptive', 'concise', 'detailed']).optional(),
});

router.get('/ai/history', requireAuth, async (req: AuthenticatedRequest, res) => {
  const session = await ChatSession.findOne({ userId: req.user!.id }).sort({ updatedAt: -1 });
  res.json({ messages: session?.messages?.slice(-40) || [] });
});

router.delete('/ai/history', requireAuth, async (req: AuthenticatedRequest, res) => {
  await ChatSession.deleteMany({ userId: req.user!.id });
  res.json({ message: 'Chat history cleared.' });
});

router.post(
  '/ai/chat',
  requireAuth,
  aiRateLimiter,
  validateBody(aiChatSchema),
  async (req: AuthenticatedRequest, res) => {
    const user = await User.findById(req.user!.id).select('preferences.aiResponseStyle');
    const style = req.body.style || user?.preferences?.aiResponseStyle || 'adaptive';

    const reply = await runAICoachPipeline({
      userId: req.user!.id,
      message: req.body.message,
      style,
    });

    let session = await ChatSession.findOne({ userId: req.user!.id });
    if (!session) {
      session = new ChatSession({ userId: req.user!.id, messages: [], minimalContextRefs: [] });
    }

    session.messages.push(
      {
        role: 'user',
        text: req.body.message,
        mode: reply.mode,
        intent: reply.intent,
        createdAt: new Date(),
      },
      {
        role: 'assistant',
        text: reply.text,
        mode: reply.mode,
        intent: reply.intent,
        dataCard: reply.dataCard,
        proposedMeal: reply.proposedMeal,
        createdAt: new Date(),
      }
    );

    if (session.messages.length > 60) {
      session.messages = session.messages.slice(-60);
    }
    session.minimalContextRefs = [reply.intent];
    await session.save();

    res.json({ reply });
  }
);

export default router;
