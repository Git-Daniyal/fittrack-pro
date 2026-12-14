import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import mongoose from 'mongoose';
import { fileURLToPath } from 'url';
import { env } from '../../config/env.js';
import { BackupMetadata } from '../../models/BackupMetadata.js';
import { User } from '../../models/User.js';
import { FoodItem } from '../../models/FoodItem.js';
import { FoodSubmission } from '../../models/FoodSubmission.js';
import { MealLog } from '../../models/MealLog.js';
import { Exercise } from '../../models/Exercise.js';
import { Workout } from '../../models/Workout.js';
import { WorkoutTemplate } from '../../models/WorkoutTemplate.js';
import { DietPlan } from '../../models/DietPlan.js';
import { ProgressEntry } from '../../models/ProgressEntry.js';
import { Goal } from '../../models/Goal.js';
import { WaterLog } from '../../models/WaterLog.js';
import { SleepLog } from '../../models/SleepLog.js';
import { CalendarEvent } from '../../models/CalendarEvent.js';
import { Challenge } from '../../models/Challenge.js';
import { Notification } from '../../models/Notification.js';
import { FeedbackTicket } from '../../models/FeedbackTicket.js';
import { SiteSetting } from '../../models/SiteSetting.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const BACKUPS_DIR = path.resolve(__dirname, '../../../../backups');

const BACKUP_MODELS: Array<{ name: string; model: mongoose.Model<any> }> = [
  { name: 'users', model: User },
  { name: 'fooditems', model: FoodItem },
  { name: 'foodsubmissions', model: FoodSubmission },
  { name: 'meallogs', model: MealLog },
  { name: 'exercises', model: Exercise },
  { name: 'workouts', model: Workout },
  { name: 'workouttemplates', model: WorkoutTemplate },
  { name: 'dietplans', model: DietPlan },
  { name: 'progressentries', model: ProgressEntry },
  { name: 'goals', model: Goal },
  { name: 'waterlogs', model: WaterLog },
  { name: 'sleeplogs', model: SleepLog },
  { name: 'calendarevents', model: CalendarEvent },
  { name: 'challenges', model: Challenge },
  { name: 'notifications', model: Notification },
  { name: 'feedbacktickets', model: FeedbackTicket },
  { name: 'sitesettings', model: SiteSetting },
];

function deriveKey(): Buffer {
  return crypto.createHash('sha256').update(env.backupEncryptionKey).digest();
}

function encryptPayload(plainJson: string): { iv: string; authTag: string; ciphertext: string } {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', deriveKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plainJson, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return {
    iv: iv.toString('hex'),
    authTag: authTag.toString('hex'),
    ciphertext: encrypted.toString('base64'),
  };
}

function decryptPayload(enc: { iv: string; authTag: string; ciphertext: string }): string {
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    deriveKey(),
    Buffer.from(enc.iv, 'hex')
  );
  decipher.setAuthTag(Buffer.from(enc.authTag, 'hex'));
  const plain = Buffer.concat([
    decipher.update(Buffer.from(enc.ciphertext, 'base64')),
    decipher.final(),
  ]);
  return plain.toString('utf8');
}

function enforceRetention(maxKeep = 10): void {
  if (!fs.existsSync(BACKUPS_DIR)) return;
  const files = fs
    .readdirSync(BACKUPS_DIR)
    .filter((f) => f.endsWith('.enc.json'))
    .map((f) => ({
      name: f,
      fullPath: path.join(BACKUPS_DIR, f),
      mtime: fs.statSync(path.join(BACKUPS_DIR, f)).mtimeMs,
    }))
    .sort((a, b) => b.mtime - a.mtime);

  for (const old of files.slice(maxKeep)) {
    fs.unlinkSync(old.fullPath);
  }
}

export async function createEncryptedBackup(label = 'manual'): Promise<any> {
  fs.mkdirSync(BACKUPS_DIR, { recursive: true });
  const backupId = `bkp_${Date.now()}_${label}`;
  const fileName = `${backupId}.enc.json`;
  const filePath = path.join(BACKUPS_DIR, fileName);

  try {
    const collections: Record<string, unknown[]> = {};
    for (const item of BACKUP_MODELS) {
      // Include select('+passwordHash') when backing up users so restore preserves accounts
      if (item.name === 'users') {
        collections[item.name] = await item.model.find({}).select('+passwordHash').lean();
      } else {
        collections[item.name] = await item.model.find({}).lean();
      }
    }

    const plainPayload = JSON.stringify({
      backupId,
      createdAt: new Date().toISOString(),
      collections,
    });
    const checksum = crypto.createHash('sha256').update(plainPayload).digest('hex');
    const encrypted = encryptPayload(plainPayload);

    const archive = JSON.stringify(
      {
        version: 1,
        algorithm: 'aes-256-gcm',
        backupId,
        checksum,
        collectionsCount: Object.keys(collections).length,
        encrypted,
      },
      null,
      2
    );

    fs.writeFileSync(filePath, archive, 'utf8');
    const sizeBytes = fs.statSync(filePath).size;
    enforceRetention(10);

    const meta = await BackupMetadata.create({
      backupId,
      createdAt: new Date(),
      location: `backups/${fileName}`,
      checksum,
      sizeBytes,
      collectionsCount: Object.keys(collections).length,
      encrypted: true,
      status: 'success',
      restoreTestStatus: 'not_run',
    });

    return meta;
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'Backup failed';
    await BackupMetadata.create({
      backupId,
      createdAt: new Date(),
      location: `backups/${fileName}`,
      checksum: 'none',
      sizeBytes: 0,
      collectionsCount: 0,
      encrypted: true,
      status: 'failed',
      failureReason: reason,
    });
    throw err;
  }
}

export async function runRestoreTest(backupId?: string): Promise<any> {
  const targetMeta = backupId
    ? await BackupMetadata.findOne({ backupId })
    : await BackupMetadata.findOne({ status: 'success' }).sort({ createdAt: -1 });

  if (!targetMeta) {
    throw new Error('No successful backup archive found to test restore.');
  }

  const absPath = path.resolve(BACKUPS_DIR, '..', targetMeta.location);
  if (!fs.existsSync(absPath)) {
    targetMeta.restoreTestAt = new Date();
    targetMeta.restoreTestStatus = 'failed';
    targetMeta.restoreTestDetails = 'Backup archive file missing on disk.';
    await targetMeta.save();
    return targetMeta;
  }

  let testConn: mongoose.Connection | null = null;
  try {
    const rawArchive = JSON.parse(fs.readFileSync(absPath, 'utf8'));
    const plain = decryptPayload(rawArchive.encrypted);
    const verifiedChecksum = crypto.createHash('sha256').update(plain).digest('hex');
    if (verifiedChecksum !== rawArchive.checksum) {
      throw new Error('Checksum mismatch during decryption.');
    }

    const parsed = JSON.parse(plain) as { collections: Record<string, any[]> };
    testConn = await mongoose.createConnection(env.mongoRestoreTestUri).asPromise();
    await testConn.dropDatabase();

    let totalRestoredDocs = 0;
    const restoredCollections: string[] = [];

    for (const [colName, docs] of Object.entries(parsed.collections)) {
      const col = testConn.collection(colName);
      if (docs.length > 0) {
        const cleanDocs = docs.map((d) => ({
          ...d,
          _id: d._id ? new mongoose.Types.ObjectId(String(d._id)) : undefined,
        }));
        await col.insertMany(cleanDocs);
        totalRestoredDocs += cleanDocs.length;
      }
      restoredCollections.push(colName);
    }

    // Verify counts on test database
    const usersCount = await testConn.collection('users').countDocuments();
    const foodsCount = await testConn.collection('fooditems').countDocuments();
    const exercisesCount = await testConn.collection('exercises').countDocuments();

    targetMeta.restoreTestAt = new Date();
    targetMeta.restoreTestStatus = 'passed';
    targetMeta.restoreTestDetails = `Restored ${totalRestoredDocs} docs across ${restoredCollections.length} collections into test DB (users: ${usersCount}, foods: ${foodsCount}, exercises: ${exercisesCount}). Checksum verified.`;
    await targetMeta.save();
    return targetMeta;
  } catch (err) {
    targetMeta.restoreTestAt = new Date();
    targetMeta.restoreTestStatus = 'failed';
    targetMeta.restoreTestDetails =
      err instanceof Error ? err.message : 'Restore verification failed.';
    await targetMeta.save();
    return targetMeta;
  } finally {
    if (testConn) {
      await testConn.close();
    }
  }
}
