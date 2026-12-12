import mongoose, { Schema, type Document } from 'mongoose';

const nutrientsSubSchema = new Schema(
  {
    calories: { type: Number, required: true, min: 0 },
    protein: { type: Number, required: true, min: 0 },
    carbs: { type: Number, required: true, min: 0 },
    fat: { type: Number, required: true, min: 0 },
    fiber: { type: Number, default: 0, min: 0 },
    sugar: { type: Number, min: 0 },
    sodiumMg: { type: Number, min: 0 },
  },
  { _id: false }
);

export interface IFoodItem extends Document {
  name: string;
  aliases: string[];
  category: string;
  cuisine: 'Pakistani' | 'International' | 'Fusion';
  variant: string;
  nutrientsPer100g: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    fiber: number;
    sugar?: number;
    sodiumMg?: number;
  };
  servings: Array<{ label: string; grams: number }>;
  source: 'official' | 'custom_approved' | 'imported';
  status: 'active' | 'archived';
  createdBy?: mongoose.Types.ObjectId;
}

const foodItemSchema = new Schema<IFoodItem>(
  {
    name: { type: String, required: true, trim: true },
    aliases: { type: [String], default: [] },
    category: { type: String, required: true, trim: true },
    cuisine: {
      type: String,
      enum: ['Pakistani', 'International', 'Fusion'],
      default: 'Pakistani',
    },
    variant: { type: String, default: 'Standard', trim: true },
    nutrientsPer100g: { type: nutrientsSubSchema, required: true },
    servings: {
      type: [
        {
          label: { type: String, required: true },
          grams: { type: Number, required: true, min: 1 },
        },
      ],
      default: [{ label: '100g serving', grams: 100 }],
    },
    source: {
      type: String,
      enum: ['official', 'custom_approved', 'imported'],
      default: 'official',
    },
    status: { type: String, enum: ['active', 'archived'], default: 'active' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

foodItemSchema.index({ name: 1, variant: 1 }, { unique: true });
foodItemSchema.index({ name: 'text', aliases: 'text', category: 'text' });

export const FoodItem = mongoose.model<IFoodItem>('FoodItem', foodItemSchema);
