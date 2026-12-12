import mongoose, { Schema, type Document } from 'mongoose';

export interface IWaterLog extends Document {
  userId: mongoose.Types.ObjectId;
  clientId?: string;
  date: string;
  timestamp: string;
  amountMl: number;
  notes?: string;
  version: number;
}

const waterLogSchema = new Schema<IWaterLog>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    clientId: String,
    date: { type: String, required: true },
    timestamp: { type: String, required: true },
    amountMl: { type: Number, required: true, min: 25 },
    notes: String,
    version: { type: Number, default: 1 },
  },
  { timestamps: true }
);

waterLogSchema.index({ userId: 1, date: -1 });
waterLogSchema.index({ userId: 1, clientId: 1 }, { sparse: true });

export const WaterLog = mongoose.model<IWaterLog>('WaterLog', waterLogSchema);
