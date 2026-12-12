import { createApp } from './app.js';
import { connectDB } from './config/db.js';
import { env } from './config/env.js';
import { safeLog } from './utils/logger.js';

async function bootstrap() {
  await connectDB();
  const app = createApp();

  app.listen(env.port, () => {
    safeLog('info', `FitTrack Pro API listening on http://localhost:${env.port}`);
  });
}

bootstrap().catch((err) => {
  safeLog('error', 'Failed to start FitTrack Pro server', {
    error: err instanceof Error ? err.message : 'unknown',
  });
  process.exit(1);
});
