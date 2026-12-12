import { MET_BY_CATEGORY } from '../constants/index.js';
import type { Nutrients } from '../types/index.js';

export function round1(n: number): number {
  return Math.round((Number.isFinite(n) ? n : 0) * 10) / 10;
}

export function round2(n: number): number {
  return Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;
}

/**
 * Deterministic nutrition multiplier based strictly on stored per-100g food values.
 * Example: 180 kcal/100g * (150g / 100) = 270 kcal.
 */
export function calculateNutrientsForGrams(per100g: Nutrients, grams: number): Nutrients {
  const safeGrams = Math.max(0, Number.isFinite(grams) ? grams : 0);
  const multiplier = safeGrams / 100;
  return {
    calories: Math.round(per100g.calories * multiplier),
    protein: round1(per100g.protein * multiplier),
    carbs: round1(per100g.carbs * multiplier),
    fat: round1(per100g.fat * multiplier),
    fiber: round1((per100g.fiber || 0) * multiplier),
    sugar: per100g.sugar !== undefined ? round1(per100g.sugar * multiplier) : undefined,
    sodiumMg: per100g.sodiumMg !== undefined ? Math.round(per100g.sodiumMg * multiplier) : undefined,
  };
}

/**
 * Screening BMI = weight(kg) / height(m)^2. Not a medical diagnosis.
 */
export function calculateBMI(weightKg: number, heightCm: number): {
  bmi: number;
  category: 'Underweight' | 'Normal' | 'Overweight' | 'Obese';
  disclaimer: string;
} {
  if (!weightKg || !heightCm || heightCm <= 0) {
    return {
      bmi: 0,
      category: 'Normal',
      disclaimer: 'Weight and height are required for a screening BMI estimate.',
    };
  }
  const heightM = heightCm / 100;
  const bmi = round1(weightKg / (heightM * heightM));
  let category: 'Underweight' | 'Normal' | 'Overweight' | 'Obese' = 'Normal';
  if (bmi < 18.5) category = 'Underweight';
  else if (bmi < 25) category = 'Normal';
  else if (bmi < 30) category = 'Overweight';
  else category = 'Obese';

  return {
    bmi,
    category,
    disclaimer: 'Screening estimate only; BMI does not distinguish lean muscle from body fat and is not a medical diagnosis.',
  };
}

/**
 * Body-fat percentage estimate using US Navy circumference method when waist/neck/hip exist,
 * otherwise Deurenberg BMI+age+sex formula. Always labeled as an estimate with limitations.
 */
export function estimateBodyFat(params: {
  sex?: 'male' | 'female' | 'other';
  age?: number;
  weightKg: number;
  heightCm: number;
  waistCm?: number;
  neckCm?: number;
  hipCm?: number;
}): {
  bodyFatPct: number | null;
  method: 'US Navy Circumference Estimate' | 'Deurenberg BMI Estimate' | 'Unavailable';
  limitation: string;
} {
  const { sex = 'male', age = 25, weightKg, heightCm, waistCm, neckCm, hipCm } = params;
  if (!heightCm || heightCm <= 0 || !weightKg || weightKg <= 0) {
    return {
      bodyFatPct: null,
      method: 'Unavailable',
      limitation: 'Height and weight are required to estimate body fat percentage.',
    };
  }

  if (sex !== 'female' && waistCm && neckCm && waistCm > neckCm) {
    const bf =
      495 /
        (1.0324 - 0.19077 * Math.log10(waistCm - neckCm) + 0.15456 * Math.log10(heightCm)) -
      450;
    const clamped = round1(Math.max(3, Math.min(60, bf)));
    return {
      bodyFatPct: clamped,
      method: 'US Navy Circumference Estimate',
      limitation: 'Tape measurement estimate; sensitive to posture, hydration, and tape placement.',
    };
  }

  if (sex === 'female' && waistCm && hipCm && neckCm && waistCm + hipCm > neckCm) {
    const bf =
      495 /
        (1.29579 -
          0.35004 * Math.log10(waistCm + hipCm - neckCm) +
          0.221 * Math.log10(heightCm)) -
      450;
    const clamped = round1(Math.max(8, Math.min(65, bf)));
    return {
      bodyFatPct: clamped,
      method: 'US Navy Circumference Estimate',
      limitation: 'Tape measurement estimate; sensitive to posture, hydration, and tape placement.',
    };
  }

  const { bmi } = calculateBMI(weightKg, heightCm);
  const sexFactor = sex === 'female' ? 0 : 1;
  const deurenberg = 1.2 * bmi + 0.23 * age - 10.8 * sexFactor - 5.4;
  return {
    bodyFatPct: round1(Math.max(4, Math.min(60, deurenberg))),
    method: 'Deurenberg BMI Estimate',
    limitation: 'Formula based on BMI, age, and sex; less accurate for muscular athletes. Add waist/neck measurements for circumference estimate.',
  };
}

/**
 * MET-based workout calorie expenditure estimate:
 * kcal = MET * weight(kg) * (durationMinutes / 60)
 */
export function estimateWorkoutCalories(params: {
  category: string;
  durationMinutes: number;
  weightKg?: number;
  intensity?: 'low' | 'moderate' | 'vigorous';
  customMet?: number;
}): { calories: number; metUsed: number; note: string } {
  const safeDuration = Math.max(0, params.durationMinutes || 0);
  const safeWeight = Math.max(30, Math.min(250, params.weightKg || 70));
  const intensity = params.intensity || 'moderate';
  const metTable = MET_BY_CATEGORY[params.category] || MET_BY_CATEGORY['Full Body'];
  const metUsed = params.customMet && params.customMet > 1 ? params.customMet : metTable[intensity];
  const calories = Math.round(metUsed * safeWeight * (safeDuration / 60));

  return {
    calories,
    metUsed: round1(metUsed),
    note: `Estimated using ${round1(metUsed)} MET × ${safeWeight} kg × ${safeDuration} min. Actual expenditure varies by rest intervals and body composition.`,
  };
}

/**
 * Goal Analyzer checks baseline, current, target, deadline, and weekly rate safety.
 */
export function analyzeGoal(params: {
  type: string;
  baseline: number;
  currentValue: number;
  target: number;
  deadline: string | Date;
  now?: Date;
}): {
  progressPct: number;
  remaining: number;
  daysLeft: number;
  weeklyRequiredRate: number;
  paceStatus: 'on_track' | 'ambitious' | 'unrealistic' | 'achieved' | 'overdue';
  warning?: string;
} {
  const now = params.now || new Date();
  const deadlineDate = new Date(params.deadline);
  const msLeft = deadlineDate.getTime() - now.getTime();
  const daysLeft = Math.ceil(msLeft / (1000 * 60 * 60 * 24));
  const totalDelta = params.target - params.baseline;
  const currentDelta = params.currentValue - params.baseline;

  let progressPct = 0;
  if (Math.abs(totalDelta) < 0.0001) {
    progressPct = params.currentValue === params.target ? 100 : 0;
  } else {
    progressPct = Math.max(0, Math.min(100, Math.round((currentDelta / totalDelta) * 100)));
  }

  const remaining = round2(params.target - params.currentValue);
  const weeksLeft = Math.max(0.14, daysLeft / 7);
  const weeklyRequiredRate = round2(Math.abs(remaining) / weeksLeft);

  const isAchieved =
    totalDelta >= 0 ? params.currentValue >= params.target : params.currentValue <= params.target;

  if (isAchieved) {
    return { progressPct: 100, remaining: 0, daysLeft, weeklyRequiredRate: 0, paceStatus: 'achieved' };
  }

  if (daysLeft <= 0) {
    return {
      progressPct,
      remaining,
      daysLeft,
      weeklyRequiredRate,
      paceStatus: 'overdue',
      warning: 'Deadline has passed. Consider extending your target date for a sustainable plan.',
    };
  }

  if (params.type === 'weight') {
    if (weeklyRequiredRate > 1.2) {
      return {
        progressPct,
        remaining,
        daysLeft,
        weeklyRequiredRate,
        paceStatus: 'unrealistic',
        warning: `Required change (~${weeklyRequiredRate} kg/week) exceeds a safe sustainable pace (0.25–1.0 kg/week).`,
      };
    }
    if (weeklyRequiredRate > 0.85) {
      return {
        progressPct,
        remaining,
        daysLeft,
        weeklyRequiredRate,
        paceStatus: 'ambitious',
        warning: `Pace of ~${weeklyRequiredRate} kg/week is aggressive; monitor energy and recovery.`,
      };
    }
  }

  return { progressPct, remaining, daysLeft, weeklyRequiredRate, paceStatus: 'on_track' };
}

/**
 * Simple linear weight trend projection & gap detection for Progress Analyzer.
 */
export function analyzeProgressSeries(entries: Array<{ date: string; weightKg: number }>): {
  latestWeight: number | null;
  changeKg: number | null;
  weeklySlopeKg: number | null;
  missingDaysCount: number;
  note: string;
} {
  if (!entries.length) {
    return {
      latestWeight: null,
      changeKg: null,
      weeklySlopeKg: null,
      missingDaysCount: 0,
      note: 'Log at least two weigh-ins across different dates to analyze your trend.',
    };
  }
  const sorted = [...entries].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  const changeKg = round1(last.weightKg - first.weightKg);

  const spanDays = Math.max(
    1,
    Math.round((new Date(last.date).getTime() - new Date(first.date).getTime()) / (1000 * 60 * 60 * 24))
  );
  const weeklySlopeKg = sorted.length >= 2 ? round2((changeKg / spanDays) * 7) : null;

  let missingDaysCount = 0;
  for (let i = 1; i < sorted.length; i++) {
    const gap = Math.round(
      (new Date(sorted[i].date).getTime() - new Date(sorted[i - 1].date).getTime()) /
        (1000 * 60 * 60 * 24)
    );
    if (gap > 7) missingDaysCount += gap - 7;
  }

  return {
    latestWeight: last.weightKg,
    changeKg,
    weeklySlopeKg,
    missingDaysCount,
    note:
      sorted.length < 2
        ? 'Only 1 entry recorded; add another entry to calculate weekly trend.'
        : `Tracked ${sorted.length} entries over ${spanDays} day(s). Trend is an estimate affected by hydration and meal timing.`,
  };
}
