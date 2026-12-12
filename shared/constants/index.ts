export const ROLES = {
  USER: 'user',
  ADMIN: 'admin',
} as const;

export type Role = (typeof ROLES)[keyof typeof ROLES];

export const ACCOUNT_STATUS = {
  ACTIVE: 'active',
  BLOCKED: 'blocked',
  DEACTIVATED: 'deactivated',
} as const;

export const MEAL_TYPES = ['breakfast', 'lunch', 'dinner', 'snacks'] as const;
export type MealType = (typeof MEAL_TYPES)[number];

export const WORKOUT_CATEGORIES = [
  'Strength',
  'Hypertrophy',
  'Cardio',
  'HIIT',
  'Mobility',
  'Full Body',
  'Core',
] as const;

export const MUSCLE_GROUPS = [
  'Chest',
  'Back',
  'Shoulders',
  'Biceps',
  'Triceps',
  'Quads',
  'Hamstrings',
  'Glutes',
  'Calves',
  'Core',
  'Full Body',
] as const;

export const EQUIPMENT_TYPES = [
  'Bodyweight',
  'Dumbbells',
  'Barbell',
  'Mat',
  'Bench',
  'Kettlebell',
  'Resistance Band',
  'Cable',
] as const;

export const DIFFICULTY_LEVELS = ['beginner', 'intermediate', 'advanced'] as const;

export const FOOD_CATEGORIES = [
  'Pakistani Main',
  'Biryani & Rice',
  'Bread & Roti',
  'Breakfast',
  'Protein & Meat',
  'Daal & Legumes',
  'Vegetables',
  'Dairy & Beverages',
  'Fruits & Nuts',
  'Snacks & Street Food',
  'Supplements',
] as const;

export const GOAL_TYPES = [
  'weight',
  'workout_frequency',
  'calorie_target',
  'protein_target',
  'water_target',
  'sleep_target',
  'strength',
] as const;

export const REVIEW_STATUS = ['pending', 'approved', 'rejected'] as const;
export const SYNC_STATUS = ['Pending', 'Syncing', 'Synced', 'Conflict'] as const;

export const MET_BY_CATEGORY: Record<string, { low: number; moderate: number; vigorous: number }> = {
  Strength: { low: 3.5, moderate: 5.0, vigorous: 6.5 },
  Hypertrophy: { low: 3.8, moderate: 5.2, vigorous: 6.8 },
  Cardio: { low: 5.0, moderate: 7.5, vigorous: 10.0 },
  HIIT: { low: 6.5, moderate: 8.5, vigorous: 11.0 },
  Mobility: { low: 2.3, moderate: 3.0, vigorous: 3.8 },
  'Full Body': { low: 4.5, moderate: 6.5, vigorous: 8.5 },
  Core: { low: 3.0, moderate: 4.2, vigorous: 5.5 },
};

export const BUILTIN_ANIMATION_KEYS = [
  'bicep_curl',
  'barbell_squat',
  'bench_press',
  'pushup',
  'plank',
  'shoulder_press',
  'deadlift',
  'lunge',
  'bent_over_row',
  'tricep_extension',
  'calf_raise',
  'hero_idle',
  'custom_glb_clip',
] as const;

export const THEME_TOKENS = {
  background: '#0D1712',
  surface: '#14231B',
  surfaceElevated: '#1A2C22',
  primary: '#2E9D63',
  primaryBright: '#34D399',
  textPrimary: '#F4F7F5',
  textSecondary: '#9BB3A4',
  border: '#233B2E',
} as const;

export interface LandingFeatureItem {
  icon: 'Dumbbell' | 'Utensils' | 'Target' | 'WifiOff' | 'TrendingUp' | 'Bot' | 'Shield' | 'FileBarChart';
  title: string;
  desc: string;
}

export interface LandingStepItem {
  step: string;
  title: string;
  desc: string;
}

export interface LandingFaqItem {
  q: string;
  a: string;
}

export interface LandingContent {
  heroBadge: string;
  heroPrimaryCta: string;
  heroSecondaryCta: string;
  heroHighlights: string[];
  section1Tag: string;
  section1Title: string;
  section1Subtitle: string;
  section1Items: LandingFeatureItem[];
  section2Tag: string;
  section2Title: string;
  section2Subtitle: string;
  section2Bullets: string[];
  section3Tag: string;
  section3Title: string;
  section3Subtitle: string;
  section3CoachPrompt: string;
  section3CoachTitle: string;
  section3CoachBody: string;
  section4Tag: string;
  section4Title: string;
  section4Subtitle: string;
  section4Steps: LandingStepItem[];
  section4Faqs: LandingFaqItem[];
  ctaTitle: string;
  ctaSubtitle: string;
  footerTagline: string;
  footerDisclaimer: string;
  developerCredit: string;
}

export const DEFAULT_LANDING_CONTENT: LandingContent = {
  heroBadge: 'Offline-First MERN • 3D Human Biomechanics • Hardened Security',
  heroPrimaryCta: 'Start Free Workspace',
  heroSecondaryCta: 'Explore Features',
  heroHighlights: [
    'Realistic 3D Human Rigs',
    'Pakistani & Global Food DB',
    'AES-256 Encrypted Backups',
  ],
  section1Tag: '01 • COMPLETE PLATFORM',
  section1Title: 'Everything built into your FitTrack Pro workspace',
  section1Subtitle:
    'Designed around real workouts, local cuisine, personal recovery metrics, and strict privacy with zero social distractions.',
  section1Items: [
    {
      icon: 'Dumbbell',
      title: 'Workouts & MET Calories',
      desc: 'Log sets, reps, weights, and reusable templates with weight-adjusted MET calorie estimation.',
    },
    {
      icon: 'Utensils',
      title: 'Pakistani & Global Nutrition',
      desc: 'Biryani, Nihari, Karahi, Chapati, Eggs & custom admin-reviewed dishes with deterministic per-100g math.',
    },
    {
      icon: 'Target',
      title: 'Goals, Water & Sleep',
      desc: 'Track body measurements, US Navy/Deurenberg body-fat estimates, hydration rings, sleep quality, and goal pace alerts.',
    },
    {
      icon: 'WifiOff',
      title: 'Offline-First Sync & Reports',
      desc: 'Continue logging in IndexedDB offline with conflict detection and export instant PDF/CSV reports anytime.',
    },
  ],
  section2Tag: '02 • 3D BIOMECHANICS',
  section2Title: 'Realistic 3D human form with natural equipment motion',
  section2Subtitle:
    'Inspect anatomical form from any angle with orbit controls, slow-motion playback (0.25x–1.5x), and synchronized dumbbells, barbells, and mats.',
  section2Bullets: [
    'Smooth skinned human anatomy with realistic proportions and natural joint bending',
    'Equipment stays locked in-hand through squats, presses, curls, and deadlifts',
    'Admin can upload custom .glb/.gltf models and remap animation clips live',
  ],
  section3Tag: '03 • NUTRITION & AI COACH',
  section3Title: 'Zero-guesswork nutrition math & data-grounded coaching',
  section3Subtitle:
    'Select any catalog dish, slide portion grams to preview exact macros, and ask the AI Fitness Coach using your real logged history.',
  section3CoachPrompt: 'Log 2 boiled eggs and 1 roti',
  section3CoachTitle: 'Database Match Ready (265 kcal total)',
  section3CoachBody:
    'Boiled Egg (100g): 155 kcal, 12.6g protein • Whole Wheat Roti (45g): 110 kcal, 3.7g protein',
  section4Tag: '04 • WORKFLOW & SUPPORT',
  section4Title: 'From sign-up to measurable fitness consistency',
  section4Subtitle:
    'Built with HttpOnly JWT cookies, CSRF protection, Zod server validation, and role-isolated User & Admin portals.',
  section4Steps: [
    {
      step: '01',
      title: 'Secure Sign In',
      desc: 'Register or test with seeded demo accounts protected by CSRF & rate limits.',
    },
    {
      step: '02',
      title: 'Set Targets & Goals',
      desc: 'Configure calorie, water, sleep targets and safe weekly weight pace.',
    },
    {
      step: '03',
      title: 'Log Online or Offline',
      desc: 'Record 3D-guided workouts, Pakistani meals, water & sleep anywhere.',
    },
    {
      step: '04',
      title: 'Analyze & Export',
      desc: 'Review progress slopes, AI Coach insights, and download PDF/CSV reports.',
    },
  ],
  section4Faqs: [
    {
      q: 'How does Offline Mode work when internet disconnects?',
      a: 'Your signed-in workspace caches foods, exercises, templates, and personal logs in IndexedDB. New edits queue safely with idempotency keys and sync automatically on reconnect.',
    },
    {
      q: 'Can the Admin control landing page content, foods, and 3D models?',
      a: 'Yes. The Admin portal manages all landing sections, food database items, custom dish approvals, 3D .glb/.gltf uploads, and encrypted backups.',
    },
    {
      q: 'Are BMI, body-fat, and MET calories medical diagnoses?',
      a: 'No. All body composition and calorie burn figures are fitness screening estimates calculated from transparent formulas.',
    },
  ],
  ctaTitle: 'Ready to train smarter with FitTrack Pro?',
  ctaSubtitle:
    'Launch your private fitness tracker or explore the Admin control panel right away.',
  footerTagline: 'Offline-first 3D-animated MERN fitness, nutrition & recovery platform.',
  footerDisclaimer:
    'BMI, body-fat, and MET calorie outputs are fitness screening estimates, not medical advice.',
  developerCredit: 'Developed by Daniyal Ahmed',
};

export const DEFAULT_SITE_SETTINGS = {
  siteName: 'FitTrack Pro',
  heroHeadline: 'Train with 3D human precision. Track every Pakistani meal. Sync offline.',
  heroSubheadline:
    'A unified, security-hardened MERN fitness tracker featuring realistic 3D human exercise demos, verified Pakistani & international nutrition math, offline IndexedDB sync, and an intelligent AI Fitness Coach.',
  announcementBanner:
    'FitTrack Pro v1.0 Ready — Realistic 3D Human Form, Desi Meal Tracking & Offline Sync!',
  announcementEnabled: true,
  maintenanceBanner: '',
  maintenanceMode: false,
  allowNewRegistrations: true,
  defaultAiMode: 'offline_rules' as const,
  landingContent: DEFAULT_LANDING_CONTENT,
};
