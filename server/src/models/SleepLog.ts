import mongoose, { Schema, type Document } from 'mongoose';

export interface ISleepLog extends Document {
  userId: mongoose.Types.ObjectId;
  clientId?: string;
  date: string;
  startTime: string;
  endTime: string;
  durationHours: number;
  quality: number;
  notes?: string;
  version: number;
}

const sleepLogSchema = new Schema<ISleepLog>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    clientId: String,
    date: { type: String, required: true },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    durationHours: { type: Number, required: true, min: 0.25 },
    quality: { type: Number, required: true, min: 1, max: 5 },
    notes: String,
    version: { type: Number, default: 1 },
  },
  { timestamps: true }
);

sleepLogSchema.index({ userId: 1, date: -1 });
sleepLogSchema.index({ userId: 1, clientId: 1 }, { sparse: true });

export const SleepLog = mongoose.model<ISleepLog>('SleepLog', sleepLogSchema);
