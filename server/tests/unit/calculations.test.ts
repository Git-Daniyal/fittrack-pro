import { describe, expect, it } from 'vitest';
import {
  calculateBMI,
  calculateNutrientsForGrams,
  estimateBodyFat,
  estimateWorkoutCalories,
  analyzeGoal,
  analyzeProgressSeries,
  round1,
  round2,
} from '../../../shared/utils/calculations.js';

describe('Calculations Unit Tests', () => {
  it('calculates exact nutrients multiplier for 150g serving', () => {
    const per100g = {
      calories: 180,
      protein: 14.5,
      carbs: 22.0,
      fat: 6.0,
      fiber: 2.0,
      sodiumMg: 350,
    };
    const result = calculateNutrientsForGrams(per100g, 150);
    expect(result.calories).toBe(270);
    expect(result.protein).toBe(21.8);
    expect(result.carbs).toBe(33);
    expect(result.fat).toBe(9);
    expect(result.fiber).toBe(3);
    expect(result.sodiumMg).toBe(525);
  });

  it('calculates BMI and categorizes correctly', () => {
    const res = calculateBMI(70, 175);
    expect(res.bmi).toBe(22.9);
    expect(res.category).toBe('Normal');
    expect(res.disclaimer).toContain('Screening estimate only');

    const obeseRes = calculateBMI(110, 170);
    expect(obeseRes.bmi).toBe(38.1);
    expect(obeseRes.category).toBe('Obese');
  });

  it('estimates body fat percentage with limitations label', () => {
    const navyRes = estimateBodyFat({
      sex: 'male',
      weightKg: 75,
      heightCm: 178,
      waistCm: 85,
      neckCm: 38,
    });
    expect(navyRes.method).toBe('US Navy Circumference Estimate');
    expect(navyRes.bodyFatPct).toBeGreaterThan(10);
    expect(navyRes.bodyFatPct).toBeLessThan(25);

    const bmiRes = estimateBodyFat({
      sex: 'female',
      age: 30,
      weightKg: 60,
      heightCm: 165,
    });
    expect(bmiRes.method).toBe('Deurenberg BMI Estimate');
    expect(bmiRes.bodyFatPct).toBeGreaterThan(15);
  });

  it('estimates MET-based workout calories', () => {
    const res = estimateWorkoutCalories({
      category: 'Strength',
      durationMinutes: 45,
      weightKg: 70,
      intensity: 'moderate',
    });
    expect(res.calories).toBeGreaterThan(100);
    expect(res.metUsed).toBe(5);
    expect(res.note).toContain('MET');
  });

  it('analyzes goal pace and warns on unrealistic rate', () => {
    const safeGoal = analyzeGoal({
      type: 'weight',
      baseline: 80,
      currentValue: 78,
      target: 74,
      deadline: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString(),
    });
    expect(safeGoal.paceStatus).toBe('on_track');

    const unrealisticGoal = analyzeGoal({
      type: 'weight',
      baseline: 90,
      currentValue: 90,
      target: 70,
      deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    });
    expect(unrealisticGoal.paceStatus).toBe('unrealistic');
    expect(unrealisticGoal.warning).toContain('exceeds a safe sustainable pace');
  });

  it('analyzes progress series and missing days', () => {
    const series = analyzeProgressSeries([
      { date: '2026-12-01', weightKg: 80 },
      { date: '2026-12-10', weightKg: 78.5 },
    ]);
    expect(series.latestWeight).toBe(78.5);
    expect(series.changeKg).toBe(-1.5);
    expect(series.weeklySlopeKg).toBeLessThan(0);
  });
});
