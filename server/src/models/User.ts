import mongoose, { Schema, type Document } from 'mongoose';

export interface IUser extends Document {
  name: string;
  username: string;
  email: string;
  passwordHash: string;
  role: 'user' | 'admin';
  status: 'active' | 'blocked' | 'deactivated';
  profile: {
    age?: number;
    sex?: 'male' | 'female' | 'other';
    heightCm?: number;
    weightKg?: number;
    activityLevel?: 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';
    primaryGoal?: 'fat_loss' | 'muscle_gain' | 'strength' | 'endurance' | 'maintenance';
    city?: string;
    dailyCalorieTarget?: number;
    dailyWaterTargetMl?: number;
    dailySleepTargetHours?: number;
  };
  preferences: {
    language: 'en' | 'ur';
    units: 'metric' | 'imperial';
    reducedMotion: boolean;
    notificationsEnabled: boolean;
    aiResponseStyle: 'adaptive' | 'concise' | 'detailed';
  };
  consentAcceptedAt?: Date;
  refreshTokenHash?: string;
  lastLoginAt?: Date;
  failedLoginAttempts: number;
  lockUntil?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    username: { type: String, required: true, unique: true, lowercase: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['user', 'admin'], default: 'user', required: true },
    status: {
      type: String,
      enum: ['active', 'blocked', 'deactivated'],
      default: 'active',
      required: true,
    },
    profile: {
      age: Number,
      sex: { type: String, enum: ['male', 'female', 'other'], default: 'male' },
      heightCm: Number,
      weightKg: Number,
      activityLevel: {
        type: String,
        enum: ['sedentary', 'light', 'moderate', 'active', 'very_active'],
        default: 'moderate',
      },
      primaryGoal: {
        type: String,
        enum: ['fat_loss', 'muscle_gain', 'strength', 'endurance', 'maintenance'],
        default: 'maintenance',
      },
      city: String,
      dailyCalorieTarget: { type: Number, default: 2100 },
      dailyWaterTargetMl: { type: Number, default: 2500 },
      dailySleepTargetHours: { type: Number, default: 7.5 },
    },
    preferences: {
      language: { type: String, enum: ['en', 'ur'], default: 'en' },
      units: { type: String, enum: ['metric', 'imperial'], default: 'metric' },
      reducedMotion: { type: Boolean, default: false },
      notificationsEnabled: { type: Boolean, default: true },
      aiResponseStyle: {
        type: String,
        enum: ['adaptive', 'concise', 'detailed'],
        default: 'adaptive',
      },
    },
    consentAcceptedAt: Date,
    refreshTokenHash: { type: String, select: false },
    lastLoginAt: Date,
    failedLoginAttempts: { type: Number, default: 0 },
    lockUntil: Date,
  },
  { timestamps: true }
);

userSchema.index({ role: 1, status: 1 });

export const User = mongoose.model<IUser>('User', userSchema);
