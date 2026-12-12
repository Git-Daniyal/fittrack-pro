import mongoose, { Schema, type Document } from 'mongoose';

export interface IWorkout extends Document {
  userId: mongoose.Types.ObjectId;
  clientId?: string;
  title: string;
  date: string;
  category: string;
  durationMinutes: number;
  intensity: 'low' | 'moderate' | 'vigorous';
  tags: string[];
  notes?: string;
  exercises: Array<{
    exerciseId?: mongoose.Types.ObjectId;
    name: string;
    sets: number;
    reps: number;
    weightKg: number;
    notes?: string;
  }>;
  estimatedCalories: number;
  version: number;
}

const workoutSchema = new Schema<IWorkout>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    clientId: String,
    title: { type: String, required: true, trim: true },
    date: { type: String, required: true },
    category: { type: String, default: 'Strength' },
    durationMinutes: { type: Number, required: true, min: 1 },
    intensity: { type: String, enum: ['low', 'moderate', 'vigorous'], default: 'moderate' },
    tags: { type: [String], default: [] },
    notes: String,
    exercises: [
      {
        exerciseId: { type: Schema.Types.ObjectId, ref: 'Exercise' },
        name: { type: String, required: true },
        sets: { type: Number, required: true, min: 1 },
        reps: { type: Number, required: true, min: 1 },
        weightKg: { type: Number, default: 0, min: 0 },
        notes: String,
      },
    ],
    estimatedCalories: { type: Number, default: 0 },
    version: { type: Number, default: 1 },
  },
  { timestamps: true }
);

workoutSchema.index({ userId: 1, date: -1 });
workoutSchema.index({ userId: 1, clientId: 1 }, { sparse: true });

export const Workout = mongoose.model<IWorkout>('Workout', workoutSchema);
