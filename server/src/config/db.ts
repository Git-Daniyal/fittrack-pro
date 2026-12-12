import mongoose from 'mongoose';
import { env } from './env.js';
import { safeLog } from '../utils/logger.js';

export async function connectDB(uri = env.mongoUri): Promise<typeof mongoose> {
  mongoose.set('strictQuery', true);
  const conn = await mongoose.connect(uri);
  safeLog('info', 'Connected to MongoDB', { host: conn.connection.host, db: conn.connection.name });
  return conn;
}

export async function disconnectDB(): Promise<void> {
  await mongoose.disconnect();
}
