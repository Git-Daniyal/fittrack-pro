export interface Nutrients {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugar?: number;
  sodiumMg?: number;
}

export interface ServingOption {
  label: string;
  grams: number;
}

export interface FoodItemDTO {
  _id: string;
  name: string;
  aliases: string[];
  category: string;
  cuisine: 'Pakistani' | 'International' | 'Fusion';
  variant: string;
  nutrientsPer100g: Nutrients;
  servings: ServingOption[];
  source: 'official' | 'custom_approved' | 'imported';
  status: 'active' | 'archived';
  updatedAt?: string;
}

export interface ExerciseDTO {
  _id: string;
  name: string;
  category: string;
  muscleGroups: string[];
  secondaryMuscles?: string[];
  equipment: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  instructions: string[];
  safetyCues: string[];
  commonMistakes: string[];
  metValue: number;
  assetUrl: string;
  animationKey: string;
  customModelFileName?: string;
  posterLabel?: string;
  status: 'active' | 'archived';
  updatedAt?: string;
}

export interface WorkoutExerciseEntry {
  exerciseId?: string;
  name: string;
  sets: number;
  reps: number;
  weightKg: number;
  notes?: string;
}

export interface WorkoutDTO {
  _id: string;
  clientId?: string;
  userId: string;
  title: string;
  date: string;
  category: string;
  durationMinutes: number;
  intensity: 'low' | 'moderate' | 'vigorous';
  tags: string[];
  notes?: string;
  exercises: WorkoutExerciseEntry[];
  estimatedCalories: number;
  version: number;
  syncStatus?: 'Pending' | 'Syncing' | 'Synced' | 'Conflict';
  updatedAt?: string;
}

export interface MealLogDTO {
  _id: string;
  clientId?: string;
  userId: string;
  date: string;
  mealType: 'breakfast' | 'lunch' | 'dinner' | 'snacks';
  sourceFoodId?: string;
  foodSnapshot: {
    name: string;
    variant: string;
    servingLabel: string;
    basePer100g: Nutrients;
  };
  quantityGrams: number;
  servingsCount: number;
  nutrients: Nutrients;
  notes?: string;
  version: number;
  syncStatus?: 'Pending' | 'Syncing' | 'Synced' | 'Conflict';
  updatedAt?: string;
}

export interface ProgressEntryDTO {
  _id: string;
  clientId?: string;
  userId: string;
  date: string;
  weightKg: number;
  measurements?: {
    waistCm?: number;
    neckCm?: number;
    hipCm?: number;
    chestCm?: number;
    armCm?: number;
    thighCm?: number;
  };
  performanceMetrics?: {
    restingHeartRate?: number;
    pushupsMax?: number;
    plankSeconds?: number;
    runKm?: number;
  };
  bmiEstimate?: number;
  bodyFatEstimate?: number;
  notes?: string;
  version: number;
  syncStatus?: 'Pending' | 'Syncing' | 'Synced' | 'Conflict';
  updatedAt?: string;
}

export interface GoalDTO {
  _id: string;
  clientId?: string;
  userId: string;
  type: string;
  title: string;
  baseline: number;
  target: number;
  currentValue: number;
  unit: string;
  deadline: string;
  status: 'active' | 'completed' | 'paused';
  version: number;
  syncStatus?: 'Pending' | 'Syncing' | 'Synced' | 'Conflict';
  updatedAt?: string;
}

export interface WaterLogDTO {
  _id: string;
  clientId?: string;
  userId: string;
  date: string;
  timestamp: string;
  amountMl: number;
  notes?: string;
  version: number;
  syncStatus?: 'Pending' | 'Syncing' | 'Synced' | 'Conflict';
}

export interface SleepLogDTO {
  _id: string;
  clientId?: string;
  userId: string;
  date: string;
  startTime: string;
  endTime: string;
  durationHours: number;
  quality: number;
  notes?: string;
  version: number;
  syncStatus?: 'Pending' | 'Syncing' | 'Synced' | 'Conflict';
}

export interface CalendarEventDTO {
  _id: string;
  clientId?: string;
  userId: string;
  type: 'workout' | 'meal' | 'reminder' | 'challenge' | 'goal';
  title: string;
  start: string;
  end?: string;
  reminderMinutesBefore?: number;
  status: 'scheduled' | 'completed' | 'missed';
  notes?: string;
  version: number;
  syncStatus?: 'Pending' | 'Syncing' | 'Synced' | 'Conflict';
}
