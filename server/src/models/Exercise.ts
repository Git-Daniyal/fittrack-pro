import mongoose, { Schema, type Document } from 'mongoose';

export interface IExercise extends Document {
  name: string;
  category: string;
  muscleGroups: string[];
  secondaryMuscles: string[];
  equipment: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  instructions: string[];
  safetyCues: string[];
  commonMistakes: string[];
  metValue: number;
  assetUrl: string;
  animationKey: string;
  customModelFileName?: string;
  posterLabel?: string;
  status: 'active' | 'archived';
}

const exerciseSchema = new Schema<IExercise>(
  {
    name: { type: String, required: true, unique: true, trim: true },
    category: { type: String, required: true, trim: true },
    muscleGroups: { type: [String], required: true },
    secondaryMuscles: { type: [String], default: [] },
    equipment: { type: String, required: true, trim: true },
    difficulty: {
      type: String,
      enum: ['beginner', 'intermediate', 'advanced'],
      default: 'beginner',
    },
    instructions: { type: [String], required: true },
    safetyCues: { type: [String], default: [] },
    commonMistakes: { type: [String], default: [] },
    metValue: { type: Number, default: 5.0 },
    assetUrl: { type: String, required: true },
    animationKey: { type: String, required: true },
    customModelFileName: String,
    posterLabel: String,
    status: { type: String, enum: ['active', 'archived'], default: 'active' },
  },
  { timestamps: true }
);

exerciseSchema.index({ name: 1, category: 1 });

export const Exercise = mongoose.model<IExercise>('Exercise', exerciseSchema);
