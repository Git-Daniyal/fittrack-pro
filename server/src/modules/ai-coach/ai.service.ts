import { FoodItem } from '../../models/FoodItem.js';
import { MealLog } from '../../models/MealLog.js';
import { Workout } from '../../models/Workout.js';
import { ProgressEntry } from '../../models/ProgressEntry.js';
import { Goal } from '../../models/Goal.js';
import { WaterLog } from '../../models/WaterLog.js';
import { SleepLog } from '../../models/SleepLog.js';
import { User } from '../../models/User.js';
import { Exercise } from '../../models/Exercise.js';
import { env } from '../../config/env.js';
import {
  analyzeGoal,
  calculateBMI,
  calculateNutrientsForGrams,
  estimateBodyFat,
  round1,
} from '../../../../shared/utils/calculations.js';

export type AIIntent =
  | 'natural_food_log'
  | 'food_lookup'
  | 'calories_summary'
  | 'workout_plan'
  | 'progress_bmi'
  | 'goals_check'
  | 'hydration_sleep'
  | 'general_fitness';

export interface ProposedMealItem {
  foodId: string;
  name: string;
  variant: string;
  servingLabel: string;
  quantityGrams: number;
  servingsCount: number;
  basePer100g: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    fiber: number;
  };
  computedNutrients: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    fiber: number;
  };
  confidence: 'exact' | 'approximate';
}

export interface AICoachResponse {
  intent: AIIntent;
  mode: 'offline_rules' | 'online_adapter';
  text: string;
  dataCard?: {
    title: string;
    metrics: Array<{ label: string; value: string }>;
    disclaimer?: string;
  };
  proposedMeal?: {
    mealType: 'breakfast' | 'lunch' | 'dinner' | 'snacks';
    items: ProposedMealItem[];
    totalCalories: number;
    note: string;
  };
  nextStep: string;
}

function classifyIntent(message: string): AIIntent {
  const m = message.toLowerCase();
  if (
    /\b(\d+|one|two|three|half|ek|do|teen)\b.*\b(egg|eggs|anda|roti|chapati|paratha|naan|biryani|rice|chawal|chai|banana|kela|apple|chicken|dal|daal|plate|cup|bowl|g|gram)\b/.test(
      m
    ) ||
    /\b(log|ate|had|khaya|khayi)\b/.test(m)
  ) {
    return 'natural_food_log';
  }
  if (/\b(calorie|calories|macro|macros|protein|carb|carbs|fat|meal|lunch|dinner|breakfast|biryani|nihari|roti|food)\b/.test(m)) {
    if (/\b(today|summary|left|remaining|intake|status|kitni|kitne)\b/.test(m)) {
      return 'calories_summary';
    }
    return 'food_lookup';
  }
  if (/\b(bmi|weight|fat|body fat|progress|measurement|waist|trend)\b/.test(m)) {
    return 'progress_bmi';
  }
  if (/\b(goal|target|deadline|pace|realistic)\b/.test(m)) {
    return 'goals_check';
  }
  if (/\b(water|hydration|drink|sleep|rest|paani|neend)\b/.test(m)) {
    return 'hydration_sleep';
  }
  if (/\b(workout|exercise|gym|muscle|bicep|squat|bench|pushup|cardio|plan|routine)\b/.test(m)) {
    return 'workout_plan';
  }
  return 'general_fitness';
}

function parseMealParts(message: string): Array<{ qty: number; query: string }> {
  const wordNumbers: Record<string, number> = {
    half: 0.5,
    aadha: 0.5,
    one: 1,
    ek: 1,
    a: 1,
    two: 2,
    do: 2,
    three: 3,
    teen: 3,
    four: 4,
    chaar: 4,
  };

  const normalized = message
    .toLowerCase()
    .replace(/\b(i ate|i had|log|please|for breakfast|for lunch|for dinner|maine|khaya|khayi)\b/g, ' ')
    .trim();

  const segments = normalized
    .split(/\s*(?:,|and|aur|\+|with)\s*/i)
    .map((s) => s.trim())
    .filter(Boolean);

  const results: Array<{ qty: number; query: string }> = [];
  for (const seg of segments) {
    const gramMatch = seg.match(/(\d+(?:\.\d+)?)\s*(?:g|gram|grams)\s+(.+)/i);
    if (gramMatch) {
      results.push({ qty: Number(gramMatch[1]) / 100, query: gramMatch[2].trim() });
      continue;
    }

    const numMatch = seg.match(/^(\d+(?:\.\d+)?)\s+(.+)$/);
    if (numMatch) {
      results.push({ qty: Number(numMatch[1]), query: numMatch[2].trim() });
      continue;
    }

    const tokens = seg.split(/\s+/);
    if (tokens.length >= 2 && wordNumbers[tokens[0]] !== undefined) {
      results.push({ qty: wordNumbers[tokens[0]], query: tokens.slice(1).join(' ') });
      continue;
    }

    if (seg.length >= 2) {
      results.push({ qty: 1, query: seg });
    }
  }
  return results.slice(0, 6);
}

async function optionalOnlineEnhancement(
  promptContext: string,
  fallbackText: string
): Promise<{ text: string; mode: 'offline_rules' | 'online_adapter' }> {
  if (env.aiProvider === 'gemini' && env.geminiApiKey) {
    try {
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(
          env.geminiApiKey
        )}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: promptContext }] }],
          }),
          signal: AbortSignal.timeout(4500),
        }
      );
      if (resp.ok) {
        const data = (await resp.json()) as any;
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (typeof text === 'string' && text.trim().length > 10) {
          return { text: text.trim(), mode: 'online_adapter' };
        }
      }
    } catch {
      // Fall back transparently to deterministic offline rules
    }
  }
  return { text: fallbackText, mode: 'offline_rules' };
}

export async function runAICoachPipeline(params: {
  userId: string;
  message: string;
  style?: 'adaptive' | 'concise' | 'detailed';
}): Promise<AICoachResponse> {
  // 1. Receive & 2. Understand
  const cleanMsg = params.message.trim().slice(0, 800);
  const intent = classifyIntent(cleanMsg);
  const today = new Date().toISOString().slice(0, 10);

  // 3. Retrieve minimum relevant user-owned records
  const [user, todayMeals, recentWorkouts, latestProgress, goals, todayWater, recentSleep] =
    await Promise.all([
      User.findById(params.userId),
      MealLog.find({ userId: params.userId, date: today }),
      Workout.find({ userId: params.userId }).sort({ date: -1 }).limit(7),
      ProgressEntry.findOne({ userId: params.userId }).sort({ date: -1 }),
      Goal.find({ userId: params.userId, status: 'active' }).limit(5),
      WaterLog.find({ userId: params.userId, date: today }),
      SleepLog.find({ userId: params.userId }).sort({ date: -1 }).limit(3),
    ]);

  const calorieTarget = user?.profile?.dailyCalorieTarget || 2100;
  const waterTarget = user?.profile?.dailyWaterTargetMl || 2500;
  const weightKg = latestProgress?.weightKg || user?.profile?.weightKg || 70;
  const heightCm = user?.profile?.heightCm || 170;

  const todayCalories = todayMeals.reduce((s, m) => s + (m.nutrients?.calories || 0), 0);
  const todayProtein = round1(todayMeals.reduce((s, m) => s + (m.nutrients?.protein || 0), 0));
  const todayCarbs = round1(todayMeals.reduce((s, m) => s + (m.nutrients?.carbs || 0), 0));
  const todayFat = round1(todayMeals.reduce((s, m) => s + (m.nutrients?.fat || 0), 0));
  const todayWaterMl = todayWater.reduce((s, w) => s + w.amountMl, 0);

  const isConcise = params.style === 'concise';
  let draftText = '';
  let dataCard: AICoachResponse['dataCard'];
  let proposedMeal: AICoachResponse['proposedMeal'];
  let nextStep = 'Review your Dashboard Overview or log today’s workout.';

  // 4. Compute + 5. Explain per intent
  if (intent === 'natural_food_log' || intent === 'food_lookup') {
    const parts = parseMealParts(cleanMsg);
    const matchedItems: ProposedMealItem[] = [];

    for (const part of parts) {
      const cleanTerm = part.query
        .replace(/\b(of|boiled|fried|plate|plates|piece|pieces|cup|cups|bowl)\b/g, ' ')
        .trim();
      const termRegex = new RegExp(cleanTerm.split(/\s+/).slice(0, 2).join('|'), 'i');
      const candidates = await FoodItem.find({
        status: 'active',
        $or: [{ name: termRegex }, { aliases: termRegex }, { variant: termRegex }],
      }).limit(3);

      if (candidates.length > 0) {
        const best = candidates[0];
        const serving = best.servings?.[0] || { label: '100g serving', grams: 100 };
        const grams = Math.round(part.qty * serving.grams);
        const computedNutrients = calculateNutrientsForGrams(best.nutrientsPer100g, grams);
        matchedItems.push({
          foodId: best._id.toString(),
          name: best.name,
          variant: best.variant,
          servingLabel: serving.label,
          quantityGrams: grams,
          servingsCount: part.qty,
          basePer100g: {
            calories: best.nutrientsPer100g.calories,
            protein: best.nutrientsPer100g.protein,
            carbs: best.nutrientsPer100g.carbs,
            fat: best.nutrientsPer100g.fat,
            fiber: best.nutrientsPer100g.fiber || 0,
          },
          computedNutrients,
          confidence:
            best.name.toLowerCase().includes(cleanTerm.toLowerCase()) ? 'exact' : 'approximate',
        });
      }
    }

    if (matchedItems.length > 0) {
      const totalCalories = matchedItems.reduce((s, i) => s + i.computedNutrients.calories, 0);
      const totalProtein = round1(matchedItems.reduce((s, i) => s + i.computedNutrients.protein, 0));
      const hour = new Date().getHours();
      const mealType =
        hour < 11 ? 'breakfast' : hour < 16 ? 'lunch' : hour < 19 ? 'snacks' : 'dinner';

      proposedMeal = {
        mealType,
        items: matchedItems,
        totalCalories,
        note: 'Calculated directly from verified FitTrack Food Database per-100g values. Confirm below before saving.',
      };

      draftText = isConcise
        ? `Found ${matchedItems.length} catalog match(es) totaling ~${totalCalories} kcal (${totalProtein}g protein). Confirm the preview card to log.`
        : `I matched your input against our internal food database (never invented nutrients):\n${matchedItems
            .map(
              (m) =>
                `• ${m.name} (${m.variant}) — ${m.servingsCount} × ${m.servingLabel} (${m.quantityGrams}g): ${m.computedNutrients.calories} kcal, ${m.computedNutrients.protein}g P, ${m.computedNutrients.carbs}g C, ${m.computedNutrients.fat}g F`
            )
            .join('\n')}\nPlease review and confirm before saving to your ${mealType} log.`;

      dataCard = {
        title: 'Database Nutrition Match',
        metrics: [
          { label: 'Matched Items', value: String(matchedItems.length) },
          { label: 'Estimated Total', value: `${totalCalories} kcal` },
          { label: 'Protein', value: `${totalProtein} g` },
          { label: 'Today After Adding', value: `${todayCalories + totalCalories} / ${calorieTarget} kcal` },
        ],
        disclaimer: 'Values depend on recipe variant and actual portion weight.',
      };
      nextStep = 'Tap "Confirm & Log Meal" on the preview card or adjust portion size in Nutrition.';
    } else {
      draftText =
        'I could not find a reliable match in the FitTrack Food Database for that exact dish. To avoid fabricating nutrients, please search the Food Database directly or submit it as a Custom Food for Admin review.';
      nextStep = 'Open Food Database to search variants or submit a custom dish.';
    }
  } else if (intent === 'calories_summary') {
    const remaining = calorieTarget - todayCalories;
    draftText = isConcise
      ? `Today: ${todayCalories} / ${calorieTarget} kcal (${remaining >= 0 ? `${remaining} left` : `${Math.abs(remaining)} over`}). Protein: ${todayProtein}g.`
      : `Based on your saved meal logs for ${today}, you have consumed ${todayCalories} kcal out of your ${calorieTarget} kcal daily target (${
          remaining >= 0
            ? `${remaining} kcal remaining`
            : `${Math.abs(remaining)} kcal above target`
        }). Macro breakdown so far: ${todayProtein}g protein, ${todayCarbs}g carbs, ${todayFat}g fat.`;

    dataCard = {
      title: `Today's Nutrition (${today})`,
      metrics: [
        { label: 'Calories Logged', value: `${todayCalories} kcal` },
        { label: 'Daily Target', value: `${calorieTarget} kcal` },
        { label: 'Macros (P/C/F)', value: `${todayProtein}g / ${todayCarbs}g / ${todayFat}g` },
        { label: 'Meals Logged', value: String(todayMeals.length) },
      ],
    };
    nextStep = remaining > 250 ? 'Consider a protein-rich snack or balanced meal from your Diet Plan.' : 'Stay hydrated and review your weekly report trend.';
  } else if (intent === 'progress_bmi') {
    const bmi = calculateBMI(weightKg, heightCm);
    const bf = estimateBodyFat({
      sex: user?.profile?.sex || 'male',
      age: user?.profile?.age || 25,
      weightKg,
      heightCm,
      waistCm: latestProgress?.measurements?.waistCm,
      neckCm: latestProgress?.measurements?.neckCm,
      hipCm: latestProgress?.measurements?.hipCm,
    });

    draftText = isConcise
      ? `Weight: ${weightKg} kg • BMI estimate: ${bmi.bmi} (${bmi.category})${bf.bodyFatPct ? ` • Est. Body Fat: ${bf.bodyFatPct}%` : ''}.`
      : `Using your latest weight (${weightKg} kg) and height (${heightCm} cm), your screening BMI is ${bmi.bmi} (${bmi.category}). ${
          bf.bodyFatPct !== null
            ? `Your ${bf.method} is ${bf.bodyFatPct}%. `
            : ''
        }Note: ${bmi.disclaimer} ${bf.limitation}`;

    dataCard = {
      title: 'Body Metrics (Screening Estimates)',
      metrics: [
        { label: 'Latest Weight', value: `${weightKg} kg` },
        { label: 'BMI Estimate', value: `${bmi.bmi} (${bmi.category})` },
        {
          label: 'Body Fat Estimate',
          value: bf.bodyFatPct !== null ? `${bf.bodyFatPct}%` : 'Add waist/neck cm',
        },
      ],
      disclaimer: 'Estimates only — not a medical diagnosis.',
    };
    nextStep = 'Log weekly morning weigh-ins under Progress for an accurate multi-week trend.';
  } else if (intent === 'goals_check') {
    if (goals.length === 0) {
      draftText = 'You do not have any active goals saved yet. Setting a specific target and deadline lets the Goal Analyzer verify whether your pace is sustainable.';
      nextStep = 'Open Goals and create your first measurable target.';
    } else {
      const analyses = goals.map((g) => ({
        title: g.title,
        unit: g.unit,
        ...analyzeGoal({
          type: g.type,
          baseline: g.baseline,
          currentValue: g.currentValue,
          target: g.target,
          deadline: g.deadline,
        }),
      }));
      const top = analyses[0];
      draftText = `You have ${goals.length} active goal(s). Primary goal "${top.title}": ${top.progressPct}% complete, ${Math.abs(top.remaining)} ${top.unit} remaining over ${top.daysLeft} day(s) (status: ${top.paceStatus.replace('_', ' ')}).${top.warning ? ` Note: ${top.warning}` : ''}`;
      dataCard = {
        title: 'Goal Pace Analysis',
        metrics: analyses.slice(0, 3).map((a) => ({
          label: a.title,
          value: `${a.progressPct}% • ${a.paceStatus.replace('_', ' ')}`,
        })),
      };
      nextStep = top.warning ? 'Adjust your goal deadline slightly in Goals for sustainable progress.' : 'Keep logging consistently to stay on pace.';
    }
  } else if (intent === 'hydration_sleep') {
    const avgSleep = recentSleep.length
      ? round1(recentSleep.reduce((s, l) => s + l.durationHours, 0) / recentSleep.length)
      : null;
    const pct = Math.min(100, Math.round((todayWaterMl / waterTarget) * 100));
    draftText = `Hydration today: ${todayWaterMl} ml / ${waterTarget} ml (${pct}%). ${
      avgSleep !== null
        ? `Recent average sleep: ${avgSleep} hrs/night (target ${user?.profile?.dailySleepTargetHours || 7.5} hrs).`
        : 'No recent sleep logs found yet.'
    } Proper hydration and 7–9 hours of sleep directly support workout recovery and appetite regulation.`;
    dataCard = {
      title: 'Recovery Snapshot',
      metrics: [
        { label: 'Water Today', value: `${todayWaterMl} / ${waterTarget} ml` },
        { label: 'Recent Sleep Avg', value: avgSleep !== null ? `${avgSleep} hrs` : 'No logs' },
      ],
    };
    nextStep = todayWaterMl < waterTarget ? 'Use +250 ml quick add on the Water tracker.' : 'Log tonight’s sleep schedule under Sleep.';
  } else if (intent === 'workout_plan') {
    const exercises = await Exercise.find({ status: 'active' }).limit(4);
    const totalMins = recentWorkouts.reduce((s, w) => s + w.durationMinutes, 0);
    const totalBurn = recentWorkouts.reduce((s, w) => s + w.estimatedCalories, 0);
    const goalLabel = user?.profile?.primaryGoal?.replace('_', ' ') || 'general fitness';

    draftText = isConcise
      ? `Last 7 logs: ${recentWorkouts.length} workouts (${totalMins} min, ~${totalBurn} kcal est. burn). Try: ${exercises.map((e) => e.name).join(', ')}.`
      : `For your ${goalLabel} focus, you have logged ${recentWorkouts.length} recent workout(s) totaling ${totalMins} minutes (~${totalBurn} kcal estimated burn via MET formulas). Recommended exercises with 3D form guides in your library: ${exercises
          .map((e) => `${e.name} (${e.equipment})`)
          .join(', ')}.`;

    dataCard = {
      title: 'Workout Summary & Suggestions',
      metrics: [
        { label: 'Recent Workouts', value: String(recentWorkouts.length) },
        { label: 'Total Minutes', value: `${totalMins} min` },
        { label: 'Est. Burn (MET)', value: `~${totalBurn} kcal` },
      ],
      disclaimer: 'Calorie burn is a MET-based estimate, not an exact lab measurement.',
    };
    nextStep = 'Inspect 3D form in Exercise Library or launch a Workout Template.';
  } else {
    draftText = `Here is your live snapshot: ${todayCalories}/${calorieTarget} kcal eaten today, ${todayWaterMl}/${waterTarget} ml water logged, and ${recentWorkouts.length} recent workout(s). Ask me about Pakistani dish calories, natural food logging (e.g. "2 boiled eggs and 1 roti"), BMI/body-fat estimates, workout ideas, or goal pacing!`;
    dataCard = {
      title: 'Your FitTrack Snapshot',
      metrics: [
        { label: 'Calories Today', value: `${todayCalories} / ${calorieTarget}` },
        { label: 'Water Today', value: `${todayWaterMl} ml` },
        { label: 'Active Goals', value: String(goals.length) },
        { label: 'Latest Weight', value: `${weightKg} kg` },
      ],
      disclaimer: 'FitTrack AI provides fitness tracking insights and estimates, not medical diagnosis.',
    };
    nextStep = 'Try asking: "Log 2 boiled eggs and 1 chapati" or "How is my calorie progress today?"';
  }

  // 6. Validate & 5b Optional free adapter enhancement (never required)
  const safePrompt = `You are FitTrack AI Coach. Rewrite the following factual fitness summary concisely and helpfully WITHOUT changing any numbers, WITHOUT diagnosing any medical condition, and keeping estimate disclaimers intact:\n\nFacts:\n${draftText}`;
  const explained = await optionalOnlineEnhancement(safePrompt, draftText);

  return {
    intent,
    mode: explained.mode,
    text: explained.text,
    dataCard,
    proposedMeal,
    nextStep,
  };
}
