import { connectDB, disconnectDB } from '../../server/src/config/db.js';
import { hashPassword } from '../../server/src/utils/password.js';
import { User } from '../../server/src/models/User.js';
import { FoodItem } from '../../server/src/models/FoodItem.js';
import { FoodSubmission } from '../../server/src/models/FoodSubmission.js';
import { Exercise } from '../../server/src/models/Exercise.js';
import { Workout } from '../../server/src/models/Workout.js';
import { WorkoutTemplate } from '../../server/src/models/WorkoutTemplate.js';
import { DietPlan } from '../../server/src/models/DietPlan.js';
import { MealLog } from '../../server/src/models/MealLog.js';
import { ProgressEntry } from '../../server/src/models/ProgressEntry.js';
import { Goal } from '../../server/src/models/Goal.js';
import { WaterLog } from '../../server/src/models/WaterLog.js';
import { SleepLog } from '../../server/src/models/SleepLog.js';
import { CalendarEvent } from '../../server/src/models/CalendarEvent.js';
import { Challenge } from '../../server/src/models/Challenge.js';
import { Notification } from '../../server/src/models/Notification.js';
import { FeedbackTicket } from '../../server/src/models/FeedbackTicket.js';
import { SiteSetting } from '../../server/src/models/SiteSetting.js';
import { createEncryptedBackup, runRestoreTest } from '../../server/src/modules/backups/backup.service.js';
import { SEED_FOODS } from './foods/foods-data.js';
import { SEED_EXERCISES } from './exercises/exercises-data.js';
import { SEED_DIET_TEMPLATES, SEED_WORKOUT_TEMPLATES } from './templates/templates-data.js';
import { DEFAULT_SITE_SETTINGS } from '../../shared/constants/index.js';
import {
  calculateBMI,
  calculateNutrientsForGrams,
  estimateWorkoutCalories,
} from '../../shared/utils/calculations.js';

function daysAgoIso(offset: number): string {
  const d = new Date();
  d.setDate(d.getDate() - offset);
  return d.toISOString().slice(0, 10);
}

function daysAheadIso(offset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toISOString().slice(0, 10);
}

async function seed() {
  const conn = await connectDB();

  console.log('Resetting FitTrack Pro database for clean seed...');
  await conn.connection.dropDatabase();
  await Promise.all([
    User.syncIndexes(),
    FoodItem.syncIndexes(),
    Exercise.syncIndexes(),
    MealLog.syncIndexes(),
    Workout.syncIndexes(),
    Notification.syncIndexes(),
  ]);

  // 1. Seed Site Settings (Full dynamic landing sections & controls)
  await SiteSetting.create({
    key: 'global',
    ...DEFAULT_SITE_SETTINGS,
  });

  // 2. Seed Admin (admin / admin123) + 5 Random Users (username / user123)
  const adminHash = await hashPassword('admin123', 10);
  const userHash = await hashPassword('user123', 10);

  const adminUser = await User.create({
    name: 'Platform Administrator',
    username: 'admin',
    email: 'admin@fittrack.pro',
    passwordHash: adminHash,
    role: 'admin',
    status: 'active',
    consentAcceptedAt: new Date(),
    profile: {
      age: 29,
      sex: 'male',
      heightCm: 176,
      weightKg: 74,
      city: 'Karachi',
      primaryGoal: 'maintenance',
      dailyCalorieTarget: 2200,
      dailyWaterTargetMl: 2500,
      dailySleepTargetHours: 7.5,
    },
    preferences: {
      language: 'en',
      units: 'metric',
      reducedMotion: false,
      notificationsEnabled: true,
      aiResponseStyle: 'adaptive',
    },
  });

  const sampleUsersData = [
    {
      name: 'Ali Raza',
      username: 'ali',
      email: 'ali@fittrack.pro',
      age: 24,
      sex: 'male' as const,
      heightCm: 175,
      weightKg: 78.5,
      city: 'Karachi',
      primaryGoal: 'fat_loss' as const,
      dailyCalorieTarget: 1950,
    },
    {
      name: 'Sara Khan',
      username: 'sara',
      email: 'sara@fittrack.pro',
      age: 23,
      sex: 'female' as const,
      heightCm: 163,
      weightKg: 59.0,
      city: 'Lahore',
      primaryGoal: 'strength' as const,
      dailyCalorieTarget: 1800,
    },
    {
      name: 'Hamza Malik',
      username: 'hamza',
      email: 'hamza@fittrack.pro',
      age: 26,
      sex: 'male' as const,
      heightCm: 180,
      weightKg: 71.0,
      city: 'Islamabad',
      primaryGoal: 'muscle_gain' as const,
      dailyCalorieTarget: 2600,
    },
    {
      name: 'Ayesha Siddiqui',
      username: 'ayesha',
      email: 'ayesha@fittrack.pro',
      age: 22,
      sex: 'female' as const,
      heightCm: 160,
      weightKg: 56.5,
      city: 'Karachi',
      primaryGoal: 'maintenance' as const,
      dailyCalorieTarget: 1850,
    },
    {
      name: 'Usman Tariq',
      username: 'usman',
      email: 'usman@fittrack.pro',
      age: 27,
      sex: 'male' as const,
      heightCm: 173,
      weightKg: 84.0,
      city: 'Rawalpindi',
      primaryGoal: 'endurance' as const,
      dailyCalorieTarget: 2100,
    },
  ];

  const createdUsers = [];
  for (const u of sampleUsersData) {
    const doc = await User.create({
      name: u.name,
      username: u.username,
      email: u.email,
      passwordHash: userHash,
      role: 'user',
      status: 'active',
      consentAcceptedAt: new Date(),
      profile: {
        age: u.age,
        sex: u.sex,
        heightCm: u.heightCm,
        weightKg: u.weightKg,
        activityLevel: 'moderate',
        primaryGoal: u.primaryGoal,
        city: u.city,
        dailyCalorieTarget: u.dailyCalorieTarget,
        dailyWaterTargetMl: 2500,
        dailySleepTargetHours: 7.5,
      },
      preferences: {
        language: 'en',
        units: 'metric',
        reducedMotion: false,
        notificationsEnabled: true,
        aiResponseStyle: 'adaptive',
      },
    });
    createdUsers.push(doc);
  }

  // 3. Seed Food Catalog & Exercises
  const foods = await FoodItem.insertMany(
    SEED_FOODS.map((f) => ({ ...f, source: 'official', status: 'active', createdBy: adminUser._id }))
  );
  const exercises = await Exercise.insertMany(SEED_EXERCISES);

  const exerciseByName = new Map(exercises.map((e) => [e.name, e]));
  const foodByName = new Map(foods.map((f) => [f.name, f]));

  // 4. Seed Workout & Diet Templates
  await WorkoutTemplate.insertMany(
    SEED_WORKOUT_TEMPLATES.map((t) => ({
      ...t,
      createdBy: adminUser._id,
      exercises: t.exercises.map((e) => ({
        ...e,
        exerciseId: exerciseByName.get(e.name)?._id,
      })),
    }))
  );
  await DietPlan.insertMany(SEED_DIET_TEMPLATES);

  // 5. Seed Challenges (No Social Leaderboard!)
  await Challenge.insertMany([
    {
      title: '14-Day Consistency Streak',
      description: 'Log at least 10 active workouts over a 14-day period at your own pace.',
      rules: [
        'Any workout category >= 20 minutes counts as 1 session',
        'Personal self-paced tracking — no public rankings',
      ],
      startDate: daysAgoIso(5),
      endDate: daysAheadIso(9),
      metric: 'workouts',
      targetValue: 10,
      unit: 'workouts',
      participants: [{ userId: createdUsers[0]._id, currentProgress: 4 }],
      status: 'active',
    },
    {
      title: 'Hydration 2.5L Habit Builder',
      description: 'Reach at least 2,500 ml daily water intake for 7 days.',
      rules: ['Track water intake daily', 'Consistent hydration supports workout recovery'],
      startDate: daysAgoIso(3),
      endDate: daysAheadIso(11),
      metric: 'water_days',
      targetValue: 7,
      unit: 'days',
      participants: [{ userId: createdUsers[0]._id, currentProgress: 3 }],
      status: 'active',
    },
  ]);

  // 6. Seed Rich Fitness Records for each of the 5 demo users
  const today = daysAgoIso(0);
  const biryani = foodByName.get('Chicken Biryani')!;
  const roti = foodByName.get('Whole Wheat Chapati (Roti)')!;
  const egg = foodByName.get('Boiled Egg')!;
  const chai = foodByName.get('Doodh Patti Chai')!;
  const tikka = foodByName.get('Chicken Tikka (Breast/Leg)')!;

  for (let idx = 0; idx < createdUsers.length; idx++) {
    const u = createdUsers[idx];
    const baseWeight = u.profile.weightKg || 72;

    // Workouts across recent days
    const w1 = estimateWorkoutCalories({
      category: 'Hypertrophy',
      durationMinutes: 42,
      intensity: 'moderate',
      weightKg: baseWeight,
    }).calories;
    const w2 = estimateWorkoutCalories({
      category: 'Strength',
      durationMinutes: 50,
      intensity: 'vigorous',
      weightKg: baseWeight,
    }).calories;

    await Workout.insertMany([
      {
        userId: u._id,
        title: 'Upper Body Push & Arms',
        date: today,
        category: 'Hypertrophy',
        durationMinutes: 42,
        intensity: 'moderate',
        tags: ['chest', 'biceps', '3d-guided'],
        notes: 'Controlled tempo on curls and pushups.',
        exercises: [
          {
            exerciseId: exerciseByName.get('Dumbbell Bicep Curl')?._id,
            name: 'Dumbbell Bicep Curl',
            sets: 3,
            reps: 12,
            weightKg: 10,
          },
          {
            exerciseId: exerciseByName.get('Standard Push-Up')?._id,
            name: 'Standard Push-Up',
            sets: 3,
            reps: 15,
            weightKg: 0,
          },
        ],
        estimatedCalories: w1,
      },
      {
        userId: u._id,
        title: 'Lower Body Squat Foundation',
        date: daysAgoIso(2),
        category: 'Strength',
        durationMinutes: 50,
        intensity: 'vigorous',
        tags: ['legs', 'squat'],
        notes: 'Felt strong on warm-up sets.',
        exercises: [
          {
            exerciseId: exerciseByName.get('Barbell Back Squat')?._id,
            name: 'Barbell Back Squat',
            sets: 4,
            reps: 8,
            weightKg: 60,
          },
          {
            exerciseId: exerciseByName.get('Forearm Plank Hold')?._id,
            name: 'Forearm Plank Hold',
            sets: 3,
            reps: 45,
            weightKg: 0,
          },
        ],
        estimatedCalories: w2,
      },
    ]);

    // Meals for today and yesterday
    await MealLog.insertMany([
      {
        userId: u._id,
        date: today,
        mealType: 'breakfast',
        sourceFoodId: egg._id,
        foodSnapshot: {
          name: egg.name,
          variant: egg.variant,
          servingLabel: '2 eggs (100g)',
          basePer100g: egg.nutrientsPer100g,
        },
        quantityGrams: 100,
        servingsCount: 1,
        nutrients: calculateNutrientsForGrams(egg.nutrientsPer100g, 100),
      },
      {
        userId: u._id,
        date: today,
        mealType: 'breakfast',
        sourceFoodId: chai._id,
        foodSnapshot: {
          name: chai.name,
          variant: chai.variant,
          servingLabel: '1 mug (200ml)',
          basePer100g: chai.nutrientsPer100g,
        },
        quantityGrams: 200,
        servingsCount: 1,
        nutrients: calculateNutrientsForGrams(chai.nutrientsPer100g, 200),
      },
      {
        userId: u._id,
        date: today,
        mealType: 'lunch',
        sourceFoodId: biryani._id,
        foodSnapshot: {
          name: biryani.name,
          variant: biryani.variant,
          servingLabel: '1 plate (250g)',
          basePer100g: biryani.nutrientsPer100g,
        },
        quantityGrams: 250,
        servingsCount: 1,
        nutrients: calculateNutrientsForGrams(biryani.nutrientsPer100g, 250),
      },
      {
        userId: u._id,
        date: daysAgoIso(1),
        mealType: 'dinner',
        sourceFoodId: tikka._id,
        foodSnapshot: {
          name: tikka.name,
          variant: tikka.variant,
          servingLabel: '1 quarter piece (180g)',
          basePer100g: tikka.nutrientsPer100g,
        },
        quantityGrams: 180,
        servingsCount: 1,
        nutrients: calculateNutrientsForGrams(tikka.nutrientsPer100g, 180),
      },
      {
        userId: u._id,
        date: daysAgoIso(1),
        mealType: 'dinner',
        sourceFoodId: roti._id,
        foodSnapshot: {
          name: roti.name,
          variant: roti.variant,
          servingLabel: '2 medium rotis (90g)',
          basePer100g: roti.nutrientsPer100g,
        },
        quantityGrams: 90,
        servingsCount: 2,
        nutrients: calculateNutrientsForGrams(roti.nutrientsPer100g, 90),
      },
    ]);

    // Progress entries over 3 weeks
    const heightCm = u.profile.heightCm || 170;
    await ProgressEntry.insertMany([
      {
        userId: u._id,
        date: daysAgoIso(14),
        weightKg: Number((baseWeight + 1.1).toFixed(1)),
        measurements: { waistCm: 86, chestCm: 98, armCm: 34 },
        performanceMetrics: { pushupsMax: 16, plankSeconds: 45 },
        bmiEstimate: calculateBMI(baseWeight + 1.1, heightCm).bmi,
        bodyFatEstimate: 19.8,
        notes: 'Initial baseline measurement',
      },
      {
        userId: u._id,
        date: daysAgoIso(7),
        weightKg: Number((baseWeight + 0.5).toFixed(1)),
        measurements: { waistCm: 85, chestCm: 98, armCm: 34.5 },
        performanceMetrics: { pushupsMax: 18, plankSeconds: 52 },
        bmiEstimate: calculateBMI(baseWeight + 0.5, heightCm).bmi,
        bodyFatEstimate: 19.1,
      },
      {
        userId: u._id,
        date: today,
        weightKg: baseWeight,
        measurements: { waistCm: 84, chestCm: 99, armCm: 35 },
        performanceMetrics: { pushupsMax: 21, plankSeconds: 60 },
        bmiEstimate: calculateBMI(baseWeight, heightCm).bmi,
        bodyFatEstimate: 18.6,
        notes: 'Morning fasted check-in',
      },
    ]);

    // Goals
    await Goal.insertMany([
      {
        userId: u._id,
        type: 'weight',
        title: u.profile.primaryGoal === 'muscle_gain' ? 'Lean Weight Gain Target' : 'Healthy Weight Milestone',
        baseline: baseWeight + (u.profile.primaryGoal === 'muscle_gain' ? -2 : 2),
        currentValue: baseWeight,
        target: baseWeight + (u.profile.primaryGoal === 'muscle_gain' ? 4 : -4),
        unit: 'kg',
        deadline: daysAheadIso(56),
        status: 'active',
      },
      {
        userId: u._id,
        type: 'workout_frequency',
        title: 'Weekly Workouts Target',
        baseline: 1,
        currentValue: 3,
        target: 4,
        unit: 'sessions/week',
        deadline: daysAheadIso(21),
        status: 'active',
      },
    ]);

    // Water & Sleep Logs
    await WaterLog.insertMany([
      { userId: u._id, date: today, timestamp: new Date().toISOString(), amountMl: 500, notes: 'Morning glass' },
      { userId: u._id, date: today, timestamp: new Date().toISOString(), amountMl: 750, notes: 'Pre-workout bottle' },
    ]);

    await SleepLog.insertMany([
      {
        userId: u._id,
        date: daysAgoIso(1),
        startTime: '23:30',
        endTime: '07:00',
        durationHours: 7.5,
        quality: 4,
        notes: 'Good recovery before morning session',
      },
      {
        userId: u._id,
        date: today,
        startTime: '23:45',
        endTime: '06:55',
        durationHours: 7.2,
        quality: 4,
      },
    ]);

    // Calendar Events
    await CalendarEvent.insertMany([
      {
        userId: u._id,
        type: 'workout',
        title: 'Upper Body Hypertrophy Session',
        start: `${today}T18:00`,
        reminderMinutesBefore: 30,
        status: 'scheduled',
      },
      {
        userId: u._id,
        type: 'goal',
        title: 'Weekly Morning Weigh-In',
        start: `${daysAheadIso(2)}T08:00`,
        reminderMinutesBefore: 60,
        status: 'scheduled',
      },
    ]);

    // Welcome Notification
    await Notification.create({
      userId: u._id,
      type: 'announcement',
      title: 'Welcome to FitTrack Pro',
      body: 'Explore the 3D Exercise Library, Pakistani Nutrition Database, AI Fitness Coach, and Offline Sync.',
      isAnnouncement: true,
    });
  }

  // 7. Pending Custom Food Submissions for Admin Review
  await FoodSubmission.insertMany([
    {
      userId: createdUsers[0]._id,
      dishName: 'Mutton Peshawari Charsi Karahi',
      variant: 'Minimal Gravy Desi Ghee',
      category: 'Pakistani Main',
      cuisine: 'Pakistani',
      ingredients: ['Mutton', 'Tomatoes', 'Green Chilies', 'Black Pepper', 'Salt'],
      servingLabel: '1 bowl (200g)',
      servingGrams: 200,
      proposedNutrientsPer100g: {
        calories: 238,
        protein: 16.5,
        carbs: 2.8,
        fat: 18.0,
        fiber: 0.6,
      },
      notes: 'Submitted from Peshawar trip dinner entry',
      reviewStatus: 'pending',
    },
    {
      userId: createdUsers[1]._id,
      dishName: 'Air-Fried Chicken Chapli Kabab',
      variant: 'Lean Homemade',
      category: 'Protein & Meat',
      cuisine: 'Pakistani',
      ingredients: ['Minced Chicken Breast', 'Coriander Seeds', 'Tomato', 'Onion', 'Egg'],
      servingLabel: '1 patty (110g)',
      servingGrams: 110,
      proposedNutrientsPer100g: {
        calories: 164,
        protein: 22.0,
        carbs: 4.5,
        fat: 6.2,
        fiber: 0.9,
      },
      notes: 'Prepared with minimal oil in air fryer',
      reviewStatus: 'pending',
    },
  ]);

  // 8. Sample Feedback Ticket for Admin
  await FeedbackTicket.create({
    userId: createdUsers[2]._id,
    category: 'exercise_3d',
    subject: 'Request for Cable Lat Pulldown 3D Model',
    message: 'Loved the 3D bicep curl and barbell squat models! Please add a Lat Pulldown exercise model when convenient.',
    status: 'open',
  });

  // 9. Create initial verified encrypted backup + restore test so Admin System Health shows real backup proof!
  const backup = await createEncryptedBackup('initial_seed');
  await runRestoreTest(backup.backupId);

  console.log('------------------------------------------------');
  console.log('FitTrack Pro Seed Completed Successfully!');
  console.log(`Seeded Foods: ${foods.length} | Seeded Exercises: ${exercises.length}`);
  console.log('Admin Login -> username: admin  | password: admin123  (or admin@fittrack.pro)');
  console.log('Demo Users  -> ali, sara, hamza, ayesha, usman | password: user123');
  console.log('------------------------------------------------');

  await disconnectDB();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
