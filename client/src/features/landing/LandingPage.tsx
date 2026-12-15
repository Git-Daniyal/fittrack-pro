import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  Dumbbell,
  Utensils,
  Target,
  TrendingUp,
  Droplets,
  Moon,
  FileBarChart,
  WifiOff,
  Bot,
  BookOpen,
  Menu,
  X,
  ArrowRight,
  CheckCircle2,
  Shield,
  ChevronDown,
  Crosshair,
} from 'lucide-react';
import { Ambient3DBackground } from '../../components/3d/Ambient3DBackground';
import { LandingHero3D } from '../../components/3d/LandingHero3D';
import { Exercise3DViewer } from '../../components/3d/Exercise3DViewer';
import { AnatomyMuscleSelector3D } from '../../components/3d/AnatomyMuscleSelector3D';
import {
  NutritionMacro3DOrb,
  Scroll3DSection,
  Tilt3DCard,
} from '../../components/3d/Section3DElements';
import { SimpleLineChart } from '../../components/ui/MiniCharts';
import { AuthModals } from './AuthModals';
import { apiFetch } from '../../services/api';
import { useAuth } from '../../stores/AuthContext';
import { calculateNutrientsForGrams } from '@shared/utils/calculations';

const LANDING_DEMO_FOODS = [
  {
    name: 'Chicken Biryani (Karachi Style)',
    basePer100g: { calories: 180, protein: 8.5, carbs: 21.0, fat: 6.8, fiber: 1.2 },
    defaultGrams: 250,
  },
  {
    name: 'Whole Wheat Chapati (Roti)',
    basePer100g: { calories: 245, protein: 8.2, carbs: 49.0, fat: 1.6, fiber: 6.5 },
    defaultGrams: 90,
  },
  {
    name: 'Chicken Tikka (Charcoal Grilled)',
    basePer100g: { calories: 162, protein: 24.5, carbs: 2.4, fat: 5.8, fiber: 0.4 },
    defaultGrams: 180,
  },
];

const LANDING_3D_PREVIEWS = [
  {
    name: 'Dumbbell Bicep Curl',
    muscle: 'Biceps',
    equipment: 'Dumbbells',
    assetUrl: '/models/dumbbell-bicep-curl.glb',
    animationKey: 'bicep_curl',
    cue: 'Pin elbows gently at your sides; curl smoothly without swinging your lower back.',
  },
  {
    name: 'Dumbbell Shoulder Press',
    muscle: 'Shoulders',
    equipment: 'Dumbbells',
    assetUrl: '/models/shoulder-press.glb',
    animationKey: 'shoulder_press',
    cue: 'Brace core and press dumbbells overhead smoothly without shrugging traps.',
  },
  {
    name: 'Barbell Bench Press',
    muscle: 'Chest',
    equipment: 'Barbell',
    assetUrl: '/models/bench-press.glb',
    animationKey: 'bench_press',
    cue: 'Tuck elbows roughly 45 degrees and press smoothly from mid-chest to lockout.',
  },
  {
    name: 'Dumbbell Bent-Over Row',
    muscle: 'Back',
    equipment: 'Dumbbells',
    assetUrl: '/models/bent-over-row.glb',
    animationKey: 'bent_over_row',
    cue: 'Hinge with a flat back and drive elbows toward your hips to engage lats.',
  },
  {
    name: 'Barbell Back Squat',
    muscle: 'Quads',
    equipment: 'Barbell',
    assetUrl: '/models/barbell-squat.glb',
    animationKey: 'barbell_squat',
    cue: 'Keep knees tracking over toes and brace your core before descending.',
  },
  {
    name: 'Standard Push-Up',
    muscle: 'Triceps',
    equipment: 'Bodyweight + Mat',
    assetUrl: '/models/pushup.glb',
    animationKey: 'pushup',
    cue: 'Maintain a straight plank line from heels to head; tuck elbows at ~45 degrees.',
  },
  {
    name: 'Forearm Plank Hold',
    muscle: 'Core',
    equipment: 'Mat',
    assetUrl: '/models/plank.glb',
    animationKey: 'plank',
    cue: 'Brace abs and glutes steadily without letting your hips drop or pike.',
  },
  {
    name: 'Barbell Romanian Deadlift',
    muscle: 'Hamstrings',
    equipment: 'Barbell',
    assetUrl: '/models/deadlift.glb',
    animationKey: 'deadlift',
    cue: 'Push hips straight back while gliding the barbell down your thighs and shins.',
  },
  {
    name: 'Alternating Forward Lunge',
    muscle: 'Glutes',
    equipment: 'Bodyweight',
    assetUrl: '/models/lunge.glb',
    animationKey: 'lunge',
    cue: 'Keep torso tall and lower both knees toward 90-degree angles.',
  },
  {
    name: 'Standing Dumbbell Calf Raise',
    muscle: 'Calves',
    equipment: 'Dumbbells',
    assetUrl: '/models/calf-raise.glb',
    animationKey: 'calf_raise',
    cue: 'Pause at peak heel elevation for 1–2 seconds before lowering slowly.',
  },
];

export const LandingPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [authModal, setAuthModal] = useState<'login' | 'register' | null>(null);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [selectedDemoExIdx, setSelectedDemoExIdx] = useState(0);
  const [viewerMode, setViewerMode] = useState<'exercise' | 'anatomy'>('exercise');
  const [landingMuscle, setLandingMuscle] = useState('all');
  const [selectedFoodIdx, setSelectedFoodIdx] = useState(0);
  const [grams, setGrams] = useState(150);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [siteSettings, setSiteSettings] = useState<any>(null);

  useEffect(() => {
    apiFetch('/public/site-settings')
      .then((res) => setSiteSettings(res.settings))
      .catch(() => {});
  }, []);

  const demoFood = LANDING_DEMO_FOODS[selectedFoodIdx];
  const calculated = calculateNutrientsForGrams(demoFood.basePer100g, grams);
  const demoEx = LANDING_3D_PREVIEWS[selectedDemoExIdx];

  const handleLandingAnatomySelect = (nextMuscle: string) => {
    setLandingMuscle(nextMuscle);
    if (nextMuscle !== 'all') {
      const idx = LANDING_3D_PREVIEWS.findIndex((p) => p.muscle === nextMuscle);
      if (idx >= 0) {
        setSelectedDemoExIdx(idx);
        setViewerMode('exercise');
      }
    }
  };

  return (
    <div className="relative min-h-screen overflow-x-clip text-[#F4F7F5]">
      {/* Full-Page Scroll-Reactive 3D Background */}
      <Ambient3DBackground density={115} />

      <div className="relative z-10">
        {/* Announcement Banner controlled by Admin Site Settings */}
        {siteSettings?.announcementEnabled && siteSettings?.announcementBanner && (
          <div className="bg-[#14231B]/90 backdrop-blur border-b border-[#2E9D63]/30 px-4 py-2 text-center text-xs text-[#9BB3A4]">
            <span className="text-[#34D399] font-semibold mr-2">LIVE:</span>
            {siteSettings.announcementBanner}
          </div>
        )}

        {siteSettings?.maintenanceMode && siteSettings?.maintenanceBanner && (
          <div className="bg-amber-500/15 border-b border-amber-500/40 px-4 py-2 text-center text-xs text-amber-200">
            {siteSettings.maintenanceBanner}
          </div>
        )}

        {/* 1. Sticky Header */}
        <header className="sticky top-0 z-40 bg-[#0D1712]/80 backdrop-blur-xl border-b border-[#233B2E]/80">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
            <a href="#home" className="flex items-center gap-2.5 font-display font-bold text-lg">
              <div className="w-9 h-9 rounded-xl bg-[#2E9D63]/20 border border-[#34D399]/40 flex items-center justify-center">
                <Activity className="w-5 h-5 text-[#34D399]" />
              </div>
              <span>FitTrack Pro</span>
            </a>

            <nav className="hidden md:flex items-center gap-6 text-sm text-[#9BB3A4]">
              <a href="#home" className="hover:text-white transition">Home</a>
              <a href="#features" className="hover:text-white transition">Features</a>
              <a href="#anatomy-3d" className="hover:text-white transition">3D Anatomy</a>
              <a href="#how-it-works" className="hover:text-white transition">How it works</a>
              <Link to="/guide" className="text-[#34D399] hover:underline font-medium flex items-center gap-1">
                <BookOpen className="w-4 h-4" /> User Guide
              </Link>
              <a href="#faq" className="hover:text-white transition">Contact</a>
            </nav>

            <div className="hidden md:flex items-center gap-2.5">
              {user ? (
                <button
                  type="button"
                  onClick={() => navigate(user.role === 'admin' ? '/admin' : '/app')}
                  className="ft-btn-primary text-sm"
                >
                  Open {user.role === 'admin' ? 'Admin' : 'Dashboard'} <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setAuthModal('login')}
                    className="ft-btn-secondary text-sm"
                  >
                    Login
                  </button>
                  <button
                    type="button"
                    onClick={() => setAuthModal('register')}
                    className="ft-btn-primary text-sm"
                  >
                    Get Started
                  </button>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setMobileMenu(true)}
              className="md:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-[#14231B] border border-[#233B2E]"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Mobile Drawer */}
        {mobileMenu && (
          <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm md:hidden">
            <div className="w-72 h-full bg-[#14231B] border-r border-[#233B2E] p-5 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-display font-bold text-lg">FitTrack Pro</span>
                  <button
                    type="button"
                    onClick={() => setMobileMenu(false)}
                    className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-[#1A2C22]"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="flex flex-col gap-2 text-sm">
                  <a href="#home" onClick={() => setMobileMenu(false)} className="py-2.5 px-3 rounded-xl hover:bg-[#1A2C22]">Home</a>
                  <a href="#features" onClick={() => setMobileMenu(false)} className="py-2.5 px-3 rounded-xl hover:bg-[#1A2C22]">Features</a>
                  <a href="#anatomy-3d" onClick={() => setMobileMenu(false)} className="py-2.5 px-3 rounded-xl hover:bg-[#1A2C22]">3D Anatomy</a>
                  <a href="#how-it-works" onClick={() => setMobileMenu(false)} className="py-2.5 px-3 rounded-xl hover:bg-[#1A2C22]">How it works</a>
                  <Link to="/guide" onClick={() => setMobileMenu(false)} className="py-2.5 px-3 rounded-xl bg-[#1A2C22] text-[#34D399] font-semibold">
                    User Guide (Page-by-Page)
                  </Link>
                  <a href="#faq" onClick={() => setMobileMenu(false)} className="py-2.5 px-3 rounded-xl hover:bg-[#1A2C22]">Contact / FAQ</a>
                </div>
              </div>
              <div className="space-y-2">
                {user ? (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenu(false);
                      navigate(user.role === 'admin' ? '/admin' : '/app');
                    }}
                    className="ft-btn-primary w-full"
                  >
                    Go to Dashboard
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenu(false);
                        setAuthModal('login');
                      }}
                      className="ft-btn-secondary w-full"
                    >
                      Login
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenu(false);
                        setAuthModal('register');
                      }}
                      className="ft-btn-primary w-full"
                    >
                      Get Started
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        <main>
          {/* 2. Hero Section */}
          <Scroll3DSection id="home" className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 grid lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6 space-y-5">
              <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#14231B]/85 backdrop-blur border border-[#2E9D63]/40 text-xs font-medium text-[#34D399]">
                <Shield className="w-3.5 h-3.5" /> Offline-First • Anatomical 3D Rigs • Hardened Security
              </span>
              <h1 className="text-3xl sm:text-5xl font-display font-extrabold leading-tight tracking-tight">
                {siteSettings?.heroHeadline ||
                  'Train with 3D precision. Track every Pakistani meal. Sync offline.'}
              </h1>
              <p className="text-base text-[#9BB3A4] leading-relaxed max-w-xl">
                {siteSettings?.heroSubheadline ||
                  'A responsive MERN fitness tracking platform combining realistic anatomical 3D exercise demonstrations, verified Pakistani & international nutrition math, offline IndexedDB sync, and an intelligent AI Fitness Coach.'}
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    user
                      ? navigate(user.role === 'admin' ? '/admin' : '/app')
                      : setAuthModal('register')
                  }
                  className="ft-btn-primary px-6"
                >
                  {user ? 'Launch Dashboard' : 'Start Free Workspace'}
                  <ArrowRight className="w-4 h-4" />
                </button>
                <a href="#anatomy-3d" className="ft-btn-secondary px-5">
                  Try 3D Anatomy
                </a>
                <Link to="/guide" className="ft-btn-secondary px-5">
                  <BookOpen className="w-4 h-4 text-[#34D399]" />
                  Read User Guide
                </Link>
              </div>
            </div>
            <div className="lg:col-span-6">
              <Tilt3DCard intensity={5} className="rounded-[18px]">
                <LandingHero3D />
              </Tilt3DCard>
            </div>
          </Scroll3DSection>

          {/* 3. Problem / Solution with 3D Card Depth */}
          <Scroll3DSection id="about" className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
            <Tilt3DCard intensity={4} className="ft-card p-6 sm:p-8 grid md:grid-cols-2 gap-6 items-center">
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-amber-300">The Problem</p>
                <h2 className="text-2xl font-display font-bold">Fragmented fitness apps fail offline &amp; ignore local meals</h2>
                <p className="text-sm text-[#9BB3A4]">
                  Most trackers force you online, invent dubious AI calories for dishes like Chicken Biryani or Nihari,
                  or show flat cartoon exercise illustrations.
                </p>
              </div>
              <div className="space-y-2 p-5 rounded-2xl bg-[#1A2C22]/90 border border-[#2E9D63]/30">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#34D399]">The FitTrack Pro Solution</p>
                <h3 className="text-xl font-bold">One private workspace built for real consistency</h3>
                <ul className="space-y-1.5 text-sm text-[#9BB3A4]">
                  <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-[#34D399]" /> Realistic anatomical 3D models with target muscle highlights</li>
                  <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-[#34D399]" /> Exact database-driven per-100g &amp; serving multiplier math</li>
                  <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-[#34D399]" /> IndexedDB outbox syncs safely when internet returns</li>
                </ul>
              </div>
            </Tilt3DCard>
          </Scroll3DSection>

          {/* 4. Feature Overview with Interactive 3D Hover Cards */}
          <Scroll3DSection id="features" className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-6">
            <div className="max-w-2xl">
              <h2 className="text-2xl sm:text-3xl font-display font-bold">Complete Personal Fitness Toolkit</h2>
              <p className="text-sm text-[#9BB3A4] mt-1">
                Everything required to train safely, track local &amp; international food, monitor recovery, and export reports.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { icon: Dumbbell, title: '3D Anatomical Demos', desc: 'Inspect sculpted muscle groups, hex dumbbells, barbells, and slow-mo form.' },
                { icon: Utensils, title: 'Pakistani Nutrition DB', desc: 'Biryani, Nihari, Karahi, Roti, Eggs & variants with auto multiplier math.' },
                { icon: Target, title: 'Goal Pace Analyzer', desc: 'Checks baseline, target, deadline, and flags unrealistic weekly weight rates.' },
                { icon: TrendingUp, title: 'Progress & Estimates', desc: 'Weight, waist/neck tape measurements, BMI & body-fat trend charts.' },
                { icon: Droplets, title: 'Hydration Tracker', desc: 'One-tap +250 ml / +500 ml water logging with daily target ring.' },
                { icon: Moon, title: 'Sleep & Recovery', desc: 'Track sleep start/end, duration, self-rated quality, and trends.' },
                { icon: FileBarChart, title: 'PDF & CSV Reports', desc: 'Download workout, nutrition, and progress summaries online or offline.' },
                { icon: WifiOff, title: 'Offline-First Sync', desc: 'Log workouts, meals, goals, water & sleep offline; auto-syncs safely later.' },
              ].map((f, idx) => (
                <Tilt3DCard key={idx} intensity={9} className="ft-card p-5 space-y-2.5 hover:border-[#2E9D63]/60 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#1A2C22] border border-[#233B2E] flex items-center justify-center">
                    <f.icon className="w-5 h-5 text-[#34D399]" />
                  </div>
                  <h3 className="font-bold text-base">{f.title}</h3>
                  <p className="text-xs text-[#9BB3A4] leading-relaxed">{f.desc}</p>
                </Tilt3DCard>
              ))}
            </div>
          </Scroll3DSection>

          {/* 5. Interactive 3D Anatomy & Exercise Showcase */}
          <Scroll3DSection id="anatomy-3d" className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 space-y-4">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#34D399]">
                Interactive 3D Biomechanics
              </span>
              <h2 className="text-2xl sm:text-3xl font-display font-bold">
                Realistic Muscle Anatomy &amp; Click-to-Filter Exercises
              </h2>
              <p className="text-sm text-[#9BB3A4]">
                Click any muscle directly on the 3D anatomical figure—such as Shoulders, Biceps, Chest, or Back—or pick a demo below to inspect realistic form with highlighted active muscles.
              </p>

              {/* Toggle between Animated Exercise Demo and Clickable Muscle Map */}
              <div className="flex gap-2 p-1 rounded-xl bg-[#0E1B14] border border-[#233B2E]">
                <button
                  type="button"
                  onClick={() => setViewerMode('exercise')}
                  className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                    viewerMode === 'exercise'
                      ? 'bg-[#2E9D63] text-white'
                      : 'text-[#9BB3A4] hover:text-white'
                  }`}
                >
                  <Dumbbell className="w-3.5 h-3.5" /> 3D Exercise Form
                </button>
                <button
                  type="button"
                  onClick={() => setViewerMode('anatomy')}
                  className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                    viewerMode === 'anatomy'
                      ? 'bg-[#f05824] text-white'
                      : 'text-[#9BB3A4] hover:text-white'
                  }`}
                >
                  <Crosshair className="w-3.5 h-3.5" /> Click Muscle Map
                </button>
              </div>

              <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                {LANDING_3D_PREVIEWS.slice(0, 6).map((ex, idx) => (
                  <button
                    key={ex.name}
                    type="button"
                    onClick={() => {
                      setSelectedDemoExIdx(idx);
                      setLandingMuscle(ex.muscle);
                      setViewerMode('exercise');
                    }}
                    className={`w-full text-left p-3.5 rounded-xl border transition ${
                      selectedDemoExIdx === idx && viewerMode === 'exercise'
                        ? 'bg-[#1A2C22] border-[#34D399]/60 shadow-[0_0_14px_rgba(52,211,153,0.12)]'
                        : 'bg-[#14231B]/90 border-[#233B2E] hover:bg-[#1A2C22]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm">{ex.name}</span>
                      <span className="text-[11px] px-2 py-0.5 rounded bg-[#f05824]/20 text-[#ff8e63] font-semibold">
                        {ex.muscle}
                      </span>
                    </div>
                    <p className="text-xs text-[#9BB3A4] mt-1">{ex.cue}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7">
              {viewerMode === 'anatomy' ? (
                <AnatomyMuscleSelector3D
                  selectedMuscle={landingMuscle}
                  onSelectMuscle={handleLandingAnatomySelect}
                  exerciseCounts={Object.fromEntries(
                    LANDING_3D_PREVIEWS.map((p) => [p.muscle, 1])
                  )}
                />
              ) : (
                <Exercise3DViewer
                  assetUrl={demoEx.assetUrl}
                  animationKey={demoEx.animationKey}
                  exerciseName={demoEx.name}
                  equipment={demoEx.equipment}
                />
              )}
            </div>
          </Scroll3DSection>

          {/* 6. Nutrition Auto-Fill Showcase with Live 3D Macro Orbit */}
          <Scroll3DSection className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
            <Tilt3DCard intensity={4} className="ft-card p-6 sm:p-8 grid lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-5 space-y-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#34D399]">Verified Food Math</span>
                <h2 className="text-2xl font-display font-bold">Database-Driven Nutrition Multiplier</h2>
                <p className="text-sm text-[#9BB3A4]">
                  Calories and macros are never guessed by AI. Select a catalog variant, adjust grams, and watch the 3D macro balance react deterministically from per-100g values.
                </p>
                <div className="flex flex-wrap gap-2 pt-2">
                  {LANDING_DEMO_FOODS.map((food, idx) => (
                    <button
                      key={food.name}
                      type="button"
                      onClick={() => {
                        setSelectedFoodIdx(idx);
                        setGrams(idx === 0 ? 150 : food.defaultGrams);
                      }}
                      className={`px-3 py-2 rounded-xl text-xs font-medium border transition ${
                        selectedFoodIdx === idx
                          ? 'bg-[#2E9D63] border-[#34D399] text-white'
                          : 'bg-[#0D1712] border-[#233B2E] text-[#9BB3A4]'
                      }`}
                    >
                      {food.name}
                    </button>
                  ))}
                </div>
              </div>
              <div className="lg:col-span-7 grid sm:grid-cols-12 gap-4 items-center p-5 rounded-2xl bg-[#0D1712]/90 border border-[#233B2E]">
                <div className="sm:col-span-7 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold">{demoFood.name}</span>
                    <span className="text-xs text-[#34D399]">Base: {demoFood.basePer100g.calories} kcal / 100g</span>
                  </div>
                  <div>
                    <div className="flex justify-between text-xs text-[#9BB3A4] mb-1.5">
                      <label htmlFor="demo-grams">Portion Weight</label>
                      <span className="font-bold text-white">{grams} g ({(grams / 100).toFixed(2)}×)</span>
                    </div>
                    <input
                      id="demo-grams"
                      type="range"
                      min={40}
                      max={400}
                      step={10}
                      value={grams}
                      onChange={(e) => setGrams(Number(e.target.value))}
                      className="w-full accent-[#2E9D63]"
                    />
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                    <div className="p-2.5 rounded-xl bg-[#14231B] border border-[#233B2E]">
                      <div className="text-base font-bold text-[#34D399]">{calculated.calories}</div>
                      <div className="text-[11px] text-[#9BB3A4]">kcal</div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#14231B] border border-[#233B2E]">
                      <div className="text-base font-bold">{calculated.protein}g</div>
                      <div className="text-[11px] text-[#9BB3A4]">Protein</div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#14231B] border border-[#233B2E]">
                      <div className="text-base font-bold">{calculated.carbs}g</div>
                      <div className="text-[11px] text-[#9BB3A4]">Carbs</div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#14231B] border border-[#233B2E]">
                      <div className="text-base font-bold">{calculated.fat}g</div>
                      <div className="text-[11px] text-[#9BB3A4]">Fat</div>
                    </div>
                  </div>
                </div>
                <div className="sm:col-span-5">
                  <NutritionMacro3DOrb
                    protein={calculated.protein}
                    carbs={calculated.carbs}
                    fat={calculated.fat}
                  />
                </div>
              </div>
            </Tilt3DCard>
          </Scroll3DSection>

          {/* 7 & 8. AI Coach + Progress Showcase */}
          <Scroll3DSection className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid lg:grid-cols-2 gap-6">
            <Tilt3DCard intensity={6} className="ft-card p-6 space-y-4">
              <div className="flex items-center gap-2 text-[#34D399] text-xs font-semibold uppercase">
                <Bot className="w-4 h-4" /> AI Fitness Coach
              </div>
              <h2 className="text-xl font-display font-bold">Data-Grounded &amp; Honest Offline Coach</h2>
              <p className="text-sm text-[#9BB3A4]">
                Ask about calories left today, log natural phrases like &ldquo;2 boiled eggs and 1 roti&rdquo; with
                a confirmation preview card, or get safe goal checks—works locally even without a paid AI key.
              </p>
              <div className="space-y-2.5 p-4 rounded-xl bg-[#0D1712] border border-[#233B2E] text-xs">
                <div className="ml-auto max-w-[80%] p-2.5 rounded-xl bg-[#2E9D63] text-white">
                  Log 2 boiled eggs and 1 roti
                </div>
                <div className="max-w-[90%] p-3 rounded-xl bg-[#14231B] border border-[#233B2E] space-y-1.5">
                  <p className="font-semibold text-[#34D399]">Database Match Ready (265 kcal total)</p>
                  <p className="text-[#9BB3A4]">
                    • Boiled Egg (100g): 155 kcal, 12.6g protein<br />
                    • Whole Wheat Roti (45g): 110 kcal, 3.7g protein
                  </p>
                  <span className="inline-block px-2 py-0.5 rounded bg-[#2E9D63]/20 text-[#34D399]">
                    Confirm before saving • Screening estimate only
                  </span>
                </div>
              </div>
            </Tilt3DCard>

            <div className="space-y-4">
              <Tilt3DCard intensity={6}>
                <SimpleLineChart
                  title="Sample Weight & Trend Visualization (kg)"
                  unit="kg"
                  data={[
                    { label: 'Wk 1', value: 80.2 },
                    { label: 'Wk 2', value: 79.4 },
                    { label: 'Wk 3', value: 78.9 },
                    { label: 'Wk 4', value: 78.3 },
                  ]}
                />
              </Tilt3DCard>
              <Tilt3DCard intensity={6} className="ft-card p-5 flex items-start gap-3">
                <WifiOff className="w-5 h-5 text-[#34D399] shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-bold text-sm">Offline-First IndexedDB &amp; Safe Sync</h3>
                  <p className="text-xs text-[#9BB3A4] mt-1">
                    Offline edits queue with unique idempotency IDs and version numbers. On reconnect, Pending
                    operations push cleanly without duplicates and flag conflicts rather than overwriting newer data.
                  </p>
                </div>
              </Tilt3DCard>
            </div>
          </Scroll3DSection>

          {/* 10. How It Works */}
          <Scroll3DSection id="how-it-works" className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-6">
            <h2 className="text-2xl sm:text-3xl font-display font-bold text-center">How FitTrack Pro Works</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {[
                { step: '01', title: 'Register / Sign In', desc: 'Secure account with HttpOnly cookies & CSRF protection.' },
                { step: '02', title: 'Set Profile & Goals', desc: 'Height, weight, calorie/water targets & realistic deadlines.' },
                { step: '03', title: 'Track Daily', desc: 'Log 3D-guided workouts, Pakistani dishes, water & sleep—even offline.' },
                { step: '04', title: 'Review Insights', desc: 'Analyze trends, BMI screening & deterministic AI Coach feedback.' },
                { step: '05', title: 'Improve Safely', desc: 'Export PDF/CSV reports and adjust sustainably over time.' },
              ].map((item) => (
                <Tilt3DCard key={item.step} intensity={9} className="ft-card p-5 space-y-2 min-w-0">
                  <span className="text-xs font-bold text-[#34D399]">STEP {item.step}</span>
                  <h3 className="font-bold text-base">{item.title}</h3>
                  <p className="text-xs text-[#9BB3A4]">{item.desc}</p>
                </Tilt3DCard>
              ))}
            </div>
          </Scroll3DSection>

          {/* 11. FAQ / Support */}
          <Scroll3DSection id="faq" className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-4">
            <h2 className="text-2xl font-display font-bold text-center">Frequently Asked Questions &amp; Support</h2>
            {[
              {
                q: 'How does Offline Mode work if internet disconnects?',
                a: 'Your previously signed-in workspace caches foods, exercises, templates, and personal logs in IndexedDB. New workouts, meals, goals, water, sleep, and calendar events queue locally as Pending and sync automatically once online. Local browser storage is not a permanent backup—always reconnect to sync.',
              },
              {
                q: 'Can the Admin change 3D exercise models or add Pakistani dishes later?',
                a: 'Yes! Admin has full control to add/edit/archive dishes, approve or reject user-submitted dishes, and upload new .glb/.gltf 3D models or remap animation clips for any exercise in the Admin Dashboard.',
              },
              {
                q: 'Are BMI, body fat, and workout calories medical diagnoses?',
                a: 'No. BMI, US Navy/Deurenberg body-fat percentages, and MET calorie expenditure are screening and fitness estimates only.',
              },
            ].map((faq, idx) => (
              <div key={idx} className="ft-card overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                  className="w-full px-5 py-4 flex items-center justify-between text-left font-semibold text-sm"
                >
                  <span>{faq.q}</span>
                  <ChevronDown className={`w-4 h-4 text-[#34D399] transition ${openFaq === idx ? 'rotate-180' : ''}`} />
                </button>
                {openFaq === idx && (
                  <div className="px-5 pb-4 text-xs text-[#9BB3A4] leading-relaxed border-t border-[#233B2E] pt-3">
                    {faq.a}
                  </div>
                )}
              </div>
            ))}
          </Scroll3DSection>

          {/* 12. CTA + Footer */}
          <Scroll3DSection className="max-w-7xl mx-auto px-4 sm:px-6 pb-12">
            <Tilt3DCard intensity={4} className="ft-card-elevated p-8 text-center space-y-4">
              <h2 className="text-2xl sm:text-3xl font-display font-bold">Ready to start tracking smarter?</h2>
              <p className="text-sm text-[#9BB3A4] max-w-xl mx-auto">
                Create your account or test immediately with our seeded demo accounts (`admin / admin123` or `ali / user123`).
              </p>
              <div className="flex flex-wrap justify-center gap-3">
                <button type="button" onClick={() => setAuthModal('register')} className="ft-btn-primary px-6">
                  Get Started Free
                </button>
                <button type="button" onClick={() => setAuthModal('login')} className="ft-btn-secondary px-6">
                  Login with Demo Account
                </button>
              </div>
            </Tilt3DCard>
          </Scroll3DSection>
        </main>

        <footer className="border-t border-[#233B2E] bg-[#0A130E]/90 backdrop-blur py-8 px-4 sm:px-6 text-xs text-[#9BB3A4]">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2 font-semibold text-white">
              <Activity className="w-4 h-4 text-[#34D399]" /> FitTrack Pro — Aptech Semester Project
            </div>
            <div className="flex flex-wrap items-center gap-5">
              <a href="#features" className="hover:text-white">Features</a>
              <Link to="/guide" className="text-[#34D399] hover:underline">User Guide</Link>
              <a href="#faq" className="hover:text-white">Privacy &amp; Estimates</a>
              <a href="#faq" className="hover:text-white">Support</a>
            </div>
            <div>© {new Date().getFullYear()} FitTrack Pro</div>
          </div>
        </footer>
      </div>

      <AuthModals
        mode={authModal}
        onClose={() => setAuthModal(null)}
        onSwitchMode={(next) => setAuthModal(next)}
      />
    </div>
  );
};
