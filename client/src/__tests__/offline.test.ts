import { describe, expect, it } from 'vitest';
import { calculateBMI, calculateNutrientsForGrams } from '../../../shared/utils/calculations.js';

describe('Client Calculations & Offline Utils', () => {
  it('computes nutrients correctly in client environment', () => {
    const res = calculateNutrientsForGrams(
      { calories: 200, protein: 10, carbs: 30, fat: 5, fiber: 2 },
      200
    );
    expect(res.calories).toBe(400);
    expect(res.protein).toBe(20);
  });

  it('calculates BMI correctly for user profile update', () => {
    const bmiRes = calculateBMI(75, 180);
    expect(bmiRes.bmi).toBe(23.1);
    expect(bmiRes.category).toBe('Normal');
  });
});
