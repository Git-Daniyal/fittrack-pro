import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import path from 'path';
import { fileURLToPath } from 'url';
import { env } from './config/env.js';
import { csrfProtection, errorHandler, sanitizeInput } from './middleware/auth.js';
import { UPLOADS_ROOT } from './utils/upload.js';
import authRoutes from './modules/auth/auth.routes.js';
import usersRoutes from './modules/users/users.routes.js';
import workoutsRoutes from './modules/workouts/workouts.routes.js';
import exercisesRoutes from './modules/exercises/exercises.routes.js';
import foodsRoutes from './modules/foods/foods.routes.js';
import nutritionRoutes from './modules/nutrition/nutrition.routes.js';
import progressRoutes from './modules/progress/progress.routes.js';
import goalsRoutes from './modules/goals/goals.routes.js';
import waterRoutes from './modules/water/water.routes.js';
import sleepRoutes from './modules/sleep/sleep.routes.js';
import calendarRoutes from './modules/calendar/calendar.routes.js';
import challengesRoutes from './modules/challenges/challenges.routes.js';
import notificationsRoutes from './modules/notifications/notifications.routes.js';
import feedbackRoutes from './modules/feedback/feedback.routes.js';
import reportsRoutes from './modules/reports/reports.routes.js';
import aiRoutes from './modules/ai-coach/ai.routes.js';
import syncRoutes from './modules/sync/sync.routes.js';
import adminRoutes from './modules/admin/admin.routes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'", 'blob:'],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
          imgSrc: ["'self'", 'data:', 'blob:'],
          connectSrc: ["'self'", env.clientOrigin, 'blob:', 'data:'],
          workerSrc: ["'self'", 'blob:'],
        },
      },
    })
  );

  app.use(
    cors({
      origin: [env.clientOrigin, 'http://localhost:5173', 'http://127.0.0.1:5173'],
      credentials: true,
    })
  );

  app.use(cookieParser());
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));
  app.use(sanitizeInput);

  // Serve admin-uploaded 3D .glb/.gltf models safely with static headers
  app.use(
    '/uploads/models',
    express.static(UPLOADS_ROOT, {
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('.glb')) {
          res.setHeader('Content-Type', 'model/gltf-binary');
        } else if (filePath.endsWith('.gltf')) {
          res.setHeader('Content-Type', 'model/gltf+json');
        }
        res.setHeader('X-Content-Type-Options', 'nosniff');
      },
    })
  );

  app.use(csrfProtection);

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'fittrack-pro-api', time: new Date().toISOString() });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api', usersRoutes);
  app.use('/api', workoutsRoutes);
  app.use('/api', exercisesRoutes);
  app.use('/api', foodsRoutes);
  app.use('/api', nutritionRoutes);
  app.use('/api', progressRoutes);
  app.use('/api', goalsRoutes);
  app.use('/api', waterRoutes);
  app.use('/api', sleepRoutes);
  app.use('/api', calendarRoutes);
  app.use('/api', challengesRoutes);
  app.use('/api', notificationsRoutes);
  app.use('/api', feedbackRoutes);
  app.use('/api', reportsRoutes);
  app.use('/api', aiRoutes);
  app.use('/api', syncRoutes);
  app.use('/api/admin', adminRoutes);

  // Serve built client in production if present
  const clientDist = path.resolve(__dirname, '../../../client/dist');
  app.use(express.static(clientDist));

  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  app.use(errorHandler);
  return app;
}
