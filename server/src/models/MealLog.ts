import mongoose, { Schema, type Document } from 'mongoose';

export interface IMealLog extends Document {
  userId: mongoose.Types.ObjectId;
  clientId?: string;
  date: string;
  mealType: 'breakfast' | 'lunch' | 'dinner' | 'snacks';
  sourceFoodId?: mongoose.Types.ObjectId;
  foodSnapshot: {
    name: string;
    variant: string;
    servingLabel: string;
    basePer100g: {
      calories: number;
      protein: number;
      carbs: number;
      fat: number;
      fiber: number;
    };
  };
  quantityGrams: number;
  servingsCount: number;
  nutrients: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    fiber: number;
  };
  notes?: string;
  version: number;
}

const mealLogSchema = new Schema<IMealLog>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    clientId: String,
    date: { type: String, required: true },
    mealType: {
      type: String,
      enum: ['breakfast', 'lunch', 'dinner', 'snacks'],
      required: true,
    },
    sourceFoodId: { type: Schema.Types.ObjectId, ref: 'FoodItem' },
    foodSnapshot: {
      name: { type: String, required: true },
      variant: { type: String, default: 'Standard' },
      servingLabel: { type: String, default: '100g' },
      basePer100g: {
        calories: { type: Number, required: true },
        protein: { type: Number, required: true },
        carbs: { type: Number, required: true },
        fat: { type: Number, required: true },
        fiber: { type: Number, default: 0 },
      },
    },
    quantityGrams: { type: Number, required: true, min: 1 },
    servingsCount: { type: Number, default: 1, min: 0.1 },
    nutrients: {
      calories: { type: Number, required: true },
      protein: { type: Number, required: true },
      carbs: { type: Number, required: true },
      fat: { type: Number, required: true },
      fiber: { type: Number, default: 0 },
    },
    notes: String,
    version: { type: Number, default: 1 },
  },
  { timestamps: true }
);

mealLogSchema.index({ userId: 1, date: -1 });
mealLogSchema.index({ userId: 1, clientId: 1 }, { sparse: true });

export const MealLog = mongoose.model<IMealLog>('MealLog', mealLogSchema);
