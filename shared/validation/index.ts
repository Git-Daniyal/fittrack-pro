import { z } from 'zod';
import {
  DIFFICULTY_LEVELS,
  FOOD_CATEGORIES,
  GOAL_TYPES,
  MEAL_TYPES,
  WORKOUT_CATEGORIES,
} from '../constants/index.js';

const NO_CONTROL_CHARS = /^[^\x00-\x08\x0B\x0C\x0E-\x1F\x7F]*$/;
const NO_HTML_ANGLE = /^[^<>]*$/;
const SAFE_ASSET_URL = /^(?:\/models\/|\/uploads\/models\/|https:\/\/)[A-Za-z0-9._\-\/]+$/;
const ISO_DATE_PREFIX = /^\d{4}-\d{2}-\d{2}/;

export function safePlainText(min: number, max: number, label: string) {
  return z
    .string()
    .trim()
    .min(min, `${label} must be at least ${min} character(s)`)
    .max(max, `${label} cannot exceed ${max} characters`)
    .regex(NO_CONTROL_CHARS, `${label} contains invalid control characters`)
    .regex(NO_HTML_ANGLE, `${label} cannot contain HTML tags (< or >)`);
}

export const loginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(2, 'Email or username is required')
    .max(120, 'Identifier is too long')
    .regex(NO_CONTROL_CHARS, 'Identifier contains invalid characters'),
  password: z
    .string()
    .min(4, 'Password must be at least 4 characters')
    .max(128, 'Password cannot exceed 128 characters'),
});

export const registerSchema = z.object({
  name: safePlainText(2, 80, 'Full name').regex(
    /^[A-Za-z0-9 .'\-]+$/,
    'Full name can only contain letters, spaces, dots, hyphens, or apostrophes'
  ),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_]{3,24}$/, 'Username must be 3-24 lowercase letters, numbers, or underscores'),
  email: z.string().trim().toLowerCase().email('Please enter a valid email address').max(120),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password cannot exceed 128 characters')
    .regex(/[A-Za-z]/, 'Password must include at least one letter')
    .regex(/[0-9]/, 'Password must include at least one number'),
  consentAccepted: z.literal(true, {
    errorMap: () => ({ message: 'Please accept the privacy notice and fitness disclaimer' }),
  }),
});

export const profileUpdateSchema = z.object({
  name: safePlainText(2, 80, 'Full name').optional(),
  profile: z
    .object({
      age: z.number().int().min(13).max(110).optional(),
      sex: z.enum(['male', 'female', 'other']).optional(),
      heightCm: z.number().min(90).max(250).optional(),
      weightKg: z.number().min(25).max(350).optional(),
      activityLevel: z
        .enum(['sedentary', 'light', 'moderate', 'active', 'very_active'])
        .optional(),
      primaryGoal: z
        .enum(['fat_loss', 'muscle_gain', 'strength', 'endurance', 'maintenance'])
        .optional(),
      city: safePlainText(0, 60, 'City').optional(),
      dailyCalorieTarget: z.number().min(900).max(6000).optional(),
      dailyWaterTargetMl: z.number().min(500).max(8000).optional(),
      dailySleepTargetHours: z.number().min(4).max(14).optional(),
    })
    .optional(),
  preferences: z
    .object({
      language: z.enum(['en', 'ur']).optional(),
      units: z.enum(['metric', 'imperial']).optional(),
      reducedMotion: z.boolean().optional(),
      notificationsEnabled: z.boolean().optional(),
      aiResponseStyle: z.enum(['adaptive', 'concise', 'detailed']).optional(),
    })
    .optional(),
});

export const adminUserUpdateSchema = z.object({
  name: safePlainText(2, 80, 'Full name').optional(),
  status: z.enum(['active', 'blocked', 'deactivated']).optional(),
  profile: z
    .object({
      dailyCalorieTarget: z.number().min(900).max(6000).optional(),
      city: safePlainText(0, 60, 'City').optional(),
    })
    .optional(),
});

export const nutrientsSchema = z.object({
  calories: z.number().min(0).max(5000),
  protein: z.number().min(0).max(500),
  carbs: z.number().min(0).max(500),
  fat: z.number().min(0).max(500),
  fiber: z.number().min(0).max(200).default(0),
  sugar: z.number().min(0).max(500).optional(),
  sodiumMg: z.number().min(0).max(15000).optional(),
});

export const foodItemSchema = z.object({
  name: safePlainText(2, 120, 'Dish name'),
  aliases: z.array(safePlainText(1, 80, 'Alias')).max(20).default([]),
  category: z.enum(FOOD_CATEGORIES),
  cuisine: z.enum(['Pakistani', 'International', 'Fusion']).default('Pakistani'),
  variant: safePlainText(1, 80, 'Variant').default('Standard'),
  nutrientsPer100g: nutrientsSchema,
  servings: z
    .array(
      z.object({
        label: safePlainText(1, 60, 'Serving label'),
        grams: z.number().min(1).max(2500),
      })
    )
    .min(1, 'At least one serving option is required')
    .max(15),
  status: z.enum(['active', 'archived']).default('active'),
});

export const bulkFoodImportSchema = z.object({
  items: z.array(z.record(z.any())).min(1, 'Provide at least one dish item').max(100),
});

export const foodSubmissionSchema = z.object({
  dishName: safePlainText(2, 120, 'Dish name'),
  variant: safePlainText(1, 80, 'Variant').default('Homemade'),
  category: z.enum(FOOD_CATEGORIES).default('Pakistani Main'),
  cuisine: z.enum(['Pakistani', 'International', 'Fusion']).default('Pakistani'),
  ingredients: z.array(safePlainText(1, 100, 'Ingredient')).min(1, 'Add at least one ingredient').max(30),
  servingLabel: safePlainText(1, 60, 'Serving label').default('1 serving (100g)'),
  servingGrams: z.number().min(5).max(2000).default(100),
  proposedNutrientsPer100g: nutrientsSchema,
  notes: safePlainText(0, 400, 'Notes').optional(),
});

export const workoutSchema = z.object({
  clientId: z.string().max(100).optional(),
  title: safePlainText(2, 120, 'Workout title'),
  date: z.string().regex(ISO_DATE_PREFIX, 'Please select a valid date'),
  category: z.enum(WORKOUT_CATEGORIES).default('Strength'),
  durationMinutes: z.number().min(1, 'Duration must be at least 1 minute').max(600),
  intensity: z.enum(['low', 'moderate', 'vigorous']).default('moderate'),
  tags: z.array(safePlainText(1, 40, 'Tag')).max(10).default([]),
  notes: safePlainText(0, 1000, 'Notes').optional(),
  exercises: z
    .array(
      z.object({
        exerciseId: z.string().optional(),
        name: safePlainText(1, 120, 'Exercise name'),
        sets: z.number().int().min(1).max(50),
        reps: z.number().int().min(1).max(500),
        weightKg: z.number().min(0).max(1000).default(0),
        notes: safePlainText(0, 300, 'Exercise notes').optional(),
      })
    )
    .min(1, 'Include at least one exercise')
    .max(30),
  version: z.number().int().min(1).optional(),
});

export const mealLogSchema = z.object({
  clientId: z.string().max(100).optional(),
  date: z.string().regex(ISO_DATE_PREFIX, 'Please select a valid date'),
  mealType: z.enum(MEAL_TYPES),
  sourceFoodId: z.string().optional(),
  foodSnapshot: z.object({
    name: safePlainText(1, 120, 'Food name'),
    variant: safePlainText(0, 80, 'Variant').default('Standard'),
    servingLabel: safePlainText(1, 80, 'Serving label').default('100g'),
    basePer100g: nutrientsSchema,
  }),
  quantityGrams: z.number().min(1, 'Quantity must be at least 1g').max(5000),
  servingsCount: z.number().min(0.1).max(50).default(1),
  notes: safePlainText(0, 400, 'Notes').optional(),
  version: z.number().int().min(1).optional(),
});

export const exerciseSchema = z.object({
  name: safePlainText(2, 120, 'Exercise name'),
  category: safePlainText(2, 60, 'Category'),
  muscleGroups: z.array(safePlainText(1, 50, 'Muscle group')).min(1).max(10),
  secondaryMuscles: z.array(safePlainText(1, 50, 'Secondary muscle')).max(10).default([]),
  equipment: safePlainText(1, 60, 'Equipment'),
  difficulty: z.enum(DIFFICULTY_LEVELS).default('beginner'),
  instructions: z.array(safePlainText(2, 400, 'Instruction step')).min(1, 'Add at least one instruction').max(20),
  safetyCues: z.array(safePlainText(2, 300, 'Safety cue')).max(15).default([]),
  commonMistakes: z.array(safePlainText(2, 300, 'Common mistake')).max(15).default([]),
  metValue: z.number().min(1.2).max(18).default(5.0),
  assetUrl: z
    .string()
    .trim()
    .min(1, '3D asset URL is required')
    .max(500)
    .regex(SAFE_ASSET_URL, 'Asset URL must be a valid /models/, /uploads/models/, or https:// path'),
  animationKey: safePlainText(1, 120, 'Animation clip key'),
  customModelFileName: safePlainText(0, 200, 'Model filename').optional(),
  posterLabel: safePlainText(0, 120, 'Poster label').optional(),
  status: z.enum(['active', 'archived']).default('active'),
});

export const goalSchema = z.object({
  clientId: z.string().max(100).optional(),
  type: z.enum(GOAL_TYPES),
  title: safePlainText(2, 120, 'Goal title'),
  baseline: z.number().min(0).max(100000),
  target: z.number().min(0).max(100000),
  currentValue: z.number().min(0).max(100000),
  unit: safePlainText(1, 30, 'Unit'),
  deadline: z.string().regex(ISO_DATE_PREFIX, 'Please select a valid deadline date'),
  status: z.enum(['active', 'completed', 'paused']).default('active'),
  version: z.number().int().min(1).optional(),
});

export const progressSchema = z.object({
  clientId: z.string().max(100).optional(),
  date: z.string().regex(ISO_DATE_PREFIX, 'Please select a valid date'),
  weightKg: z.number().min(25, 'Weight must be at least 25 kg').max(350),
  measurements: z
    .object({
      waistCm: z.number().min(30).max(250).optional(),
      neckCm: z.number().min(20).max(80).optional(),
      hipCm: z.number().min(40).max(250).optional(),
      chestCm: z.number().min(40).max(250).optional(),
      armCm: z.number().min(15).max(90).optional(),
      thighCm: z.number().min(25).max(140).optional(),
    })
    .optional(),
  performanceMetrics: z
    .object({
      restingHeartRate: z.number().min(30).max(220).optional(),
      pushupsMax: z.number().int().min(0).max(500).optional(),
      plankSeconds: z.number().int().min(0).max(3600).optional(),
      runKm: z.number().min(0).max(200).optional(),
    })
    .optional(),
  notes: safePlainText(0, 500, 'Notes').optional(),
  version: z.number().int().min(1).optional(),
});

export const waterSchema = z.object({
  clientId: z.string().max(100).optional(),
  date: z.string().regex(ISO_DATE_PREFIX, 'Please select a valid date'),
  timestamp: z.string().optional(),
  amountMl: z.number().min(25, 'Minimum water entry is 25 ml').max(5000),
  notes: safePlainText(0, 200, 'Notes').optional(),
  version: z.number().int().min(1).optional(),
});

export const sleepSchema = z.object({
  clientId: z.string().max(100).optional(),
  date: z.string().regex(ISO_DATE_PREFIX, 'Please select a valid date'),
  startTime: z.string().min(4, 'Bedtime is required').max(20),
  endTime: z.string().min(4, 'Wake time is required').max(20),
  durationHours: z.number().min(0.25).max(24),
  quality: z.number().int().min(1).max(5),
  notes: safePlainText(0, 400, 'Notes').optional(),
  version: z.number().int().min(1).optional(),
});

export const calendarSchema = z.object({
  clientId: z.string().max(100).optional(),
  type: z.enum(['workout', 'meal', 'reminder', 'challenge', 'goal']),
  title: safePlainText(2, 120, 'Event title'),
  start: z.string().min(4, 'Start date/time is required').max(40),
  end: z.string().max(40).optional(),
  reminderMinutesBefore: z.number().int().min(0).max(10080).default(30),
  status: z.enum(['scheduled', 'completed', 'missed']).default('scheduled'),
  notes: safePlainText(0, 400, 'Notes').optional(),
  version: z.number().int().min(1).optional(),
});

export const feedbackSchema = z.object({
  category: z.enum(['bug', 'feature', 'food_request', 'exercise_3d', 'support', 'other']),
  subject: safePlainText(3, 140, 'Subject'),
  message: safePlainText(5, 2000, 'Message'),
});

export const feedbackReplySchema = z.object({
  status: z.enum(['open', 'in_review', 'resolved']).optional(),
  adminReply: safePlainText(2, 2000, 'Admin reply').optional(),
});

export const workoutTemplateSchema = z.object({
  title: safePlainText(2, 120, 'Template title'),
  goal: safePlainText(2, 200, 'Goal summary'),
  level: z.enum(DIFFICULTY_LEVELS).default('beginner'),
  category: z.enum(WORKOUT_CATEGORIES).default('Full Body'),
  durationMinutes: z.number().int().min(5).max(300),
  exercises: z
    .array(
      z.object({
        exerciseId: z.string().optional(),
        name: safePlainText(1, 120, 'Exercise name'),
        sets: z.number().int().min(1).max(50),
        reps: z.number().int().min(1).max(500),
        weightKg: z.number().min(0).max(1000).default(0),
      })
    )
    .min(1)
    .max(30),
  status: z.enum(['active', 'archived']).default('active'),
});

export const dietPlanSchema = z.object({
  title: safePlainText(2, 120, 'Diet plan title'),
  goal: safePlainText(2, 200, 'Goal summary'),
  targets: z.object({
    calories: z.number().min(800).max(6500),
    protein: z.number().min(20).max(500),
    carbs: z.number().min(20).max(800),
    fat: z.number().min(10).max(300),
  }),
  meals: z
    .array(
      z.object({
        mealType: z.enum(MEAL_TYPES),
        name: safePlainText(1, 120, 'Meal name'),
        servingLabel: safePlainText(1, 80, 'Serving label'),
        quantityGrams: z.number().min(1).max(3000),
        calories: z.number().min(0).max(5000),
        protein: z.number().min(0).max(400),
        carbs: z.number().min(0).max(500),
        fat: z.number().min(0).max(300),
      })
    )
    .max(20)
    .default([]),
  status: z.enum(['active', 'archived']).default('active'),
});

export const challengeSchema = z.object({
  title: safePlainText(2, 120, 'Challenge title'),
  description: safePlainText(5, 500, 'Challenge description'),
  rules: z.array(safePlainText(2, 200, 'Rule')).max(10).default([]),
  startDate: z.string().regex(ISO_DATE_PREFIX, 'Valid start date required'),
  endDate: z.string().regex(ISO_DATE_PREFIX, 'Valid end date required'),
  metric: safePlainText(1, 40, 'Metric').default('workouts'),
  targetValue: z.number().min(1).max(100000),
  unit: safePlainText(1, 30, 'Unit'),
  status: z.enum(['active', 'archived']).default('active'),
});

export const challengeProgressSchema = z.object({
  currentProgress: z.number().min(0, 'Progress value must be zero or positive').max(1000000),
});

export const broadcastSchema = z.object({
  title: safePlainText(2, 140, 'Announcement title'),
  body: safePlainText(5, 2000, 'Announcement message'),
});

export const useTemplateSchema = z.object({
  date: z.string().regex(ISO_DATE_PREFIX, 'Valid date required').optional(),
});

export const restoreTestSchema = z.object({
  backupId: safePlainText(0, 120, 'Backup ID').optional(),
});

export const landingContentSchema = z.object({
  heroBadge: safePlainText(2, 140, 'Hero badge'),
  heroPrimaryCta: safePlainText(2, 60, 'Hero primary button'),
  heroSecondaryCta: safePlainText(2, 60, 'Hero secondary button'),
  heroHighlights: z.array(safePlainText(2, 80, 'Highlight')).min(1).max(6),
  section1Tag: safePlainText(2, 60, 'Section 1 tag'),
  section1Title: safePlainText(2, 160, 'Section 1 title'),
  section1Subtitle: safePlainText(2, 400, 'Section 1 subtitle'),
  section1Items: z
    .array(
      z.object({
        icon: z.enum(['Dumbbell', 'Utensils', 'Target', 'WifiOff', 'TrendingUp', 'Bot', 'Shield', 'FileBarChart']),
        title: safePlainText(2, 80, 'Feature title'),
        desc: safePlainText(5, 300, 'Feature description'),
      })
    )
    .min(1)
    .max(6),
  section2Tag: safePlainText(2, 60, 'Section 2 tag'),
  section2Title: safePlainText(2, 160, 'Section 2 title'),
  section2Subtitle: safePlainText(2, 400, 'Section 2 subtitle'),
  section2Bullets: z.array(safePlainText(2, 180, 'Bullet')).min(1).max(6),
  section3Tag: safePlainText(2, 60, 'Section 3 tag'),
  section3Title: safePlainText(2, 160, 'Section 3 title'),
  section3Subtitle: safePlainText(2, 400, 'Section 3 subtitle'),
  section3CoachPrompt: safePlainText(2, 200, 'Coach sample prompt'),
  section3CoachTitle: safePlainText(2, 140, 'Coach sample title'),
  section3CoachBody: safePlainText(2, 400, 'Coach sample body'),
  section4Tag: safePlainText(2, 60, 'Section 4 tag'),
  section4Title: safePlainText(2, 160, 'Section 4 title'),
  section4Subtitle: safePlainText(2, 400, 'Section 4 subtitle'),
  section4Steps: z
    .array(
      z.object({
        step: safePlainText(1, 10, 'Step number'),
        title: safePlainText(2, 80, 'Step title'),
        desc: safePlainText(5, 240, 'Step description'),
      })
    )
    .min(1)
    .max(6),
  section4Faqs: z
    .array(
      z.object({
        q: safePlainText(3, 200, 'FAQ question'),
        a: safePlainText(5, 600, 'FAQ answer'),
      })
    )
    .min(1)
    .max(8),
  ctaTitle: safePlainText(2, 160, 'CTA title'),
  ctaSubtitle: safePlainText(2, 300, 'CTA subtitle'),
  footerTagline: safePlainText(2, 200, 'Footer tagline'),
  footerDisclaimer: safePlainText(2, 300, 'Footer disclaimer'),
  developerCredit: safePlainText(2, 120, 'Developer credit'),
});

export const siteSettingsSchema = z.object({
  siteName: safePlainText(2, 80, 'Site name').optional(),
  heroHeadline: safePlainText(5, 200, 'Hero headline').optional(),
  heroSubheadline: safePlainText(5, 500, 'Hero subheadline').optional(),
  announcementBanner: safePlainText(0, 240, 'Announcement banner').optional(),
  announcementEnabled: z.boolean().optional(),
  maintenanceBanner: safePlainText(0, 240, 'Maintenance banner').optional(),
  maintenanceMode: z.boolean().optional(),
  allowNewRegistrations: z.boolean().optional(),
  defaultAiMode: z.enum(['offline_rules', 'online_adapter']).optional(),
  landingContent: landingContentSchema.optional(),
});
