import mongoose, { Schema, type Document } from 'mongoose';

export interface ISyncOperation extends Document {
  userId: mongoose.Types.ObjectId;
  operationId: string;
  entityType: string;
  entityId: string;
  action: 'create' | 'update' | 'delete';
  version: number;
  status: 'Synced' | 'Conflict' | 'Failed';
  details?: string;
}

const syncOperationSchema = new Schema<ISyncOperation>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    operationId: { type: String, required: true, unique: true },
    entityType: { type: String, required: true },
    entityId: { type: String, required: true },
    action: { type: String, enum: ['create', 'update', 'delete'], required: true },
    version: { type: Number, default: 1 },
    status: { type: String, enum: ['Synced', 'Conflict', 'Failed'], default: 'Synced' },
    details: String,
  },
  { timestamps: true }
);

export const SyncOperation = mongoose.model<ISyncOperation>(
  'SyncOperation',
  syncOperationSchema
);
