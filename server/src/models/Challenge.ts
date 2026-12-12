import mongoose, { Schema, type Document } from 'mongoose';

export interface IChallenge extends Document {
  title: string;
  description: string;
  rules: string[];
  startDate: string;
  endDate: string;
  metric: 'workouts' | 'water_days' | 'sleep_days' | 'calories_logged' | 'active_minutes';
  targetValue: number;
  unit: string;
  participants: Array<{
    userId: mongoose.Types.ObjectId;
    joinedAt: Date;
    currentProgress: number;
  }>;
  status: 'active' | 'upcoming' | 'archived';
}

const challengeSchema = new Schema<IChallenge>(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    rules: { type: [String], default: [] },
    startDate: { type: String, required: true },
    endDate: { type: String, required: true },
    metric: {
      type: String,
      enum: ['workouts', 'water_days', 'sleep_days', 'calories_logged', 'active_minutes'],
      default: 'workouts',
    },
    targetValue: { type: Number, required: true, min: 1 },
    unit: { type: String, default: 'sessions' },
    participants: [
      {
        userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        joinedAt: { type: Date, default: Date.now },
        currentProgress: { type: Number, default: 0 },
      },
    ],
    status: { type: String, enum: ['active', 'upcoming', 'archived'], default: 'active' },
  },
  { timestamps: true }
);

export const Challenge = mongoose.model<IChallenge>('Challenge', challengeSchema);
