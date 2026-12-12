import mongoose, { Schema, type Document } from 'mongoose';

export interface IProgressEntry extends Document {
  userId: mongoose.Types.ObjectId;
  clientId?: string;
  date: string;
  weightKg: number;
  measurements?: {
    waistCm?: number;
    neckCm?: number;
    hipCm?: number;
    chestCm?: number;
    armCm?: number;
    thighCm?: number;
  };
  performanceMetrics?: {
    restingHeartRate?: number;
    pushupsMax?: number;
    plankSeconds?: number;
    runKm?: number;
  };
  bmiEstimate?: number;
  bodyFatEstimate?: number;
  notes?: string;
  version: number;
}

const progressEntrySchema = new Schema<IProgressEntry>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    clientId: String,
    date: { type: String, required: true },
    weightKg: { type: Number, required: true, min: 25, max: 350 },
    measurements: {
      waistCm: Number,
      neckCm: Number,
      hipCm: Number,
      chestCm: Number,
      armCm: Number,
      thighCm: Number,
    },
    performanceMetrics: {
      restingHeartRate: Number,
      pushupsMax: Number,
      plankSeconds: Number,
      runKm: Number,
    },
    bmiEstimate: Number,
    bodyFatEstimate: Number,
    notes: String,
    version: { type: Number, default: 1 },
  },
  { timestamps: true }
);

progressEntrySchema.index({ userId: 1, date: -1 });
progressEntrySchema.index({ userId: 1, clientId: 1 }, { sparse: true });

export const ProgressEntry = mongoose.model<IProgressEntry>(
  'ProgressEntry',
  progressEntrySchema
);
