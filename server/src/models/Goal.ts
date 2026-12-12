import mongoose, { Schema, type Document } from 'mongoose';

export interface IGoal extends Document {
  userId: mongoose.Types.ObjectId;
  clientId?: string;
  type: string;
  title: string;
  baseline: number;
  target: number;
  currentValue: number;
  unit: string;
  deadline: string;
  status: 'active' | 'completed' | 'paused';
  version: number;
}

const goalSchema = new Schema<IGoal>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    clientId: String,
    type: { type: String, required: true },
    title: { type: String, required: true, trim: true },
    baseline: { type: Number, required: true },
    target: { type: Number, required: true },
    currentValue: { type: Number, required: true },
    unit: { type: String, required: true },
    deadline: { type: String, required: true },
    status: { type: String, enum: ['active', 'completed', 'paused'], default: 'active' },
    version: { type: Number, default: 1 },
  },
  { timestamps: true }
);

goalSchema.index({ userId: 1, status: 1 });
goalSchema.index({ userId: 1, clientId: 1 }, { sparse: true });

export const Goal = mongoose.model<IGoal>('Goal', goalSchema);
