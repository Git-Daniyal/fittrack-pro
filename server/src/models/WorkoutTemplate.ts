import mongoose, { Schema, type Document } from 'mongoose';

export interface IWorkoutTemplate extends Document {
  title: string;
  goal: string;
  level: 'beginner' | 'intermediate' | 'advanced';
  category: string;
  durationMinutes: number;
  exercises: Array<{
    exerciseId?: mongoose.Types.ObjectId;
    name: string;
    sets: number;
    reps: number;
    weightKg: number;
    restSeconds?: number;
  }>;
  status: 'active' | 'archived';
  createdBy?: mongoose.Types.ObjectId;
}

const workoutTemplateSchema = new Schema<IWorkoutTemplate>(
  {
    title: { type: String, required: true, trim: true },
    goal: { type: String, required: true, trim: true },
    level: { type: String, enum: ['beginner', 'intermediate', 'advanced'], default: 'beginner' },
    category: { type: String, default: 'Strength' },
    durationMinutes: { type: Number, default: 40 },
    exercises: [
      {
        exerciseId: { type: Schema.Types.ObjectId, ref: 'Exercise' },
        name: { type: String, required: true },
        sets: { type: Number, default: 3 },
        reps: { type: Number, default: 10 },
        weightKg: { type: Number, default: 0 },
        restSeconds: { type: Number, default: 60 },
      },
    ],
    status: { type: String, enum: ['active', 'archived'], default: 'active' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export const WorkoutTemplate = mongoose.model<IWorkoutTemplate>(
  'WorkoutTemplate',
  workoutTemplateSchema
);
