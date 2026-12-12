import mongoose, { Schema, type Document } from 'mongoose';

export interface IFoodSubmission extends Document {
  userId: mongoose.Types.ObjectId;
  dishName: string;
  variant: string;
  category: string;
  cuisine: 'Pakistani' | 'International' | 'Fusion';
  ingredients: string[];
  servingLabel: string;
  servingGrams: number;
  proposedNutrientsPer100g: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    fiber: number;
    sugar?: number;
    sodiumMg?: number;
  };
  notes?: string;
  reviewStatus: 'pending' | 'approved' | 'rejected';
  adminReview?: {
    reviewedBy?: mongoose.Types.ObjectId;
    reviewedAt?: Date;
    reason?: string;
    approvedFoodId?: mongoose.Types.ObjectId;
  };
}

const foodSubmissionSchema = new Schema<IFoodSubmission>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    dishName: { type: String, required: true, trim: true },
    variant: { type: String, default: 'Homemade', trim: true },
    category: { type: String, default: 'Pakistani Main' },
    cuisine: {
      type: String,
      enum: ['Pakistani', 'International', 'Fusion'],
      default: 'Pakistani',
    },
    ingredients: { type: [String], required: true },
    servingLabel: { type: String, default: '1 serving (100g)' },
    servingGrams: { type: Number, default: 100, min: 5 },
    proposedNutrientsPer100g: {
      calories: { type: Number, required: true, min: 0 },
      protein: { type: Number, required: true, min: 0 },
      carbs: { type: Number, required: true, min: 0 },
      fat: { type: Number, required: true, min: 0 },
      fiber: { type: Number, default: 0, min: 0 },
      sugar: Number,
      sodiumMg: Number,
    },
    notes: String,
    reviewStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
      index: true,
    },
    adminReview: {
      reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
      reviewedAt: Date,
      reason: String,
      approvedFoodId: { type: Schema.Types.ObjectId, ref: 'FoodItem' },
    },
  },
  { timestamps: true }
);

export const FoodSubmission = mongoose.model<IFoodSubmission>(
  'FoodSubmission',
  foodSubmissionSchema
);
