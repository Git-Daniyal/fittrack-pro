import mongoose, { Schema, type Document } from 'mongoose';

export interface IDietPlan extends Document {
  userId?: mongoose.Types.ObjectId;
  isTemplate: boolean;
  title: string;
  goal: string;
  targets: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
  };
  meals: Array<{
    mealType: 'breakfast' | 'lunch' | 'dinner' | 'snacks';
    foodId?: mongoose.Types.ObjectId;
    name: string;
    servingLabel: string;
    quantityGrams: number;
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
  }>;
  status: 'active' | 'archived';
}

const dietPlanSchema = new Schema<IDietPlan>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    isTemplate: { type: Boolean, default: false },
    title: { type: String, required: true, trim: true },
    goal: { type: String, required: true, trim: true },
    targets: {
      calories: { type: Number, required: true },
      protein: { type: Number, required: true },
      carbs: { type: Number, required: true },
      fat: { type: Number, required: true },
    },
    meals: [
      {
        mealType: {
          type: String,
          enum: ['breakfast', 'lunch', 'dinner', 'snacks'],
          required: true,
        },
        foodId: { type: Schema.Types.ObjectId, ref: 'FoodItem' },
        name: { type: String, required: true },
        servingLabel: { type: String, default: '1 serving' },
        quantityGrams: { type: Number, required: true },
        calories: { type: Number, required: true },
        protein: { type: Number, required: true },
        carbs: { type: Number, required: true },
        fat: { type: Number, required: true },
      },
    ],
    status: { type: String, enum: ['active', 'archived'], default: 'active' },
  },
  { timestamps: true }
);

export const DietPlan = mongoose.model<IDietPlan>('DietPlan', dietPlanSchema);
