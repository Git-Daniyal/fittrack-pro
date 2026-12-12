import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 5000),
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/fittrack_pro',
  mongoRestoreTestUri:
    process.env.MONGODB_RESTORE_TEST_URI || 'mongodb://127.0.0.1:27017/fittrack_pro_restore_test',
  jwtAccessSecret:
    process.env.JWT_ACCESS_SECRET || 'dev_fittrack_access_secret_replace_in_prod_2026',
  jwtRefreshSecret:
    process.env.JWT_REFRESH_SECRET || 'dev_fittrack_refresh_secret_replace_in_prod_2026',
  jwtAccessExpires: process.env.JWT_ACCESS_EXPIRES || '15m',
  jwtRefreshExpires: process.env.JWT_REFRESH_EXPIRES || '7d',
  cookieSecure: process.env.COOKIE_SECURE === 'true',
  backupEncryptionKey:
    process.env.BACKUP_ENCRYPTION_KEY || 'fittrack_pro_local_backup_aes256_secret_key_2026',
  aiProvider: process.env.AI_PROVIDER || 'local',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  groqApiKey: process.env.GROQ_API_KEY || '',
};
