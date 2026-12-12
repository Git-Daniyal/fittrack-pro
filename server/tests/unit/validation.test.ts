import { describe, expect, it } from 'vitest';
import {
  registerSchema,
  foodSubmissionSchema,
  workoutSchema,
} from '../../../shared/validation/index.js';

describe('Validation Schemas Unit Tests', () => {
  it('validates registration input correctly', () => {
    const valid = registerSchema.safeParse({
      name: 'Ahmed Khan',
      username: 'ahmed_k',
      email: 'ahmed@example.com',
      password: 'Password123!',
      consentAccepted: true,
    });
    expect(valid.success).toBe(true);

    const invalid = registerSchema.safeParse({
      name: 'A',
      username: 'INVALID USERNAME',
      email: 'not-an-email',
      password: 'short',
      consentAccepted: false,
    });
    expect(invalid.success).toBe(false);
  });

  it('validates custom food submission schema', () => {
    const valid = foodSubmissionSchema.safeParse({
      dishName: 'Chicken Karahi',
      variant: 'Homemade Special',
      category: 'Pakistani Main',
      cuisine: 'Pakistani',
      ingredients: ['Chicken', 'Tomatoes', 'Ginger', 'Ghee'],
      servingLabel: '1 plate (250g)',
      servingGrams: 250,
      proposedNutrientsPer100g: {
        calories: 165,
        protein: 18.5,
        carbs: 2.1,
        fat: 9.2,
        fiber: 0.5,
      },
    });
    expect(valid.success).toBe(true);
  });

  it('validates workout entry schema', () => {
    const valid = workoutSchema.safeParse({
      title: 'Morning Push Workout',
      date: '2026-12-11',
      category: 'Strength',
      durationMinutes: 45,
      intensity: 'moderate',
      tags: ['Chest', 'Triceps'],
      exercises: [
        {
          name: 'Barbell Bench Press',
          sets: 4,
          reps: 10,
          weightKg: 60,
        },
      ],
    });
    expect(valid.success).toBe(true);
  });
});
