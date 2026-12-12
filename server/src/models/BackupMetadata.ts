import mongoose, { Schema, type Document } from 'mongoose';

export interface IBackupMetadata extends Document {
  backupId: string;
  createdAt: Date;
  location: string;
  checksum: string;
  sizeBytes: number;
  collectionsCount: number;
  encrypted: boolean;
  status: 'success' | 'failed';
  failureReason?: string;
  restoreTestAt?: Date;
  restoreTestStatus?: 'passed' | 'failed' | 'not_run';
  restoreTestDetails?: string;
}

const backupMetadataSchema = new Schema<IBackupMetadata>({
  backupId: { type: String, required: true, unique: true },
  createdAt: { type: Date, default: Date.now },
  location: { type: String, required: true },
  checksum: { type: String, required: true },
  sizeBytes: { type: Number, default: 0 },
  collectionsCount: { type: Number, default: 0 },
  encrypted: { type: Boolean, default: true },
  status: { type: String, enum: ['success', 'failed'], default: 'success' },
  failureReason: String,
  restoreTestAt: Date,
  restoreTestStatus: {
    type: String,
    enum: ['passed', 'failed', 'not_run'],
    default: 'not_run',
  },
  restoreTestDetails: String,
});

export const BackupMetadata = mongoose.model<IBackupMetadata>(
  'BackupMetadata',
  backupMetadataSchema
);
