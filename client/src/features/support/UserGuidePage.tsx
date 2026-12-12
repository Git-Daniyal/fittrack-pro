import React from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  Bot,
  Box,
  Database,
  Dumbbell,
  FileBarChart,
  ShieldCheck,
  Utensils,
  WifiOff,
} from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { useAuth } from '../../stores/AuthContext';

export const UserGuidePage: React.FC = () => {
  const { user } = useAuth();

  const sections = [
    {
      icon: Dumbbell,
      title: '1. Workouts, Templates & 3D Exercise Library',
      body: 'Log workouts with exercises, sets, reps, weight (kg), duration, tags and notes. Browse the Exercise Library to inspect target muscles, safety cues, and interactive 3D GLB/GLTF demonstrations (rotate, zoom, slow-motion, reset camera). Use Workout Templates to start a session in one tap — even offline.',
    },
    {
      icon: Utensils,
      title: '2. Pakistani + International Food Auto-Fill & Custom Foods',
      body: 'Search the internal MongoDB/IndexedDB food catalog (e.g., Chicken Biryani, Chapati, Daal, Oats, Eggs). Pick a variant and serving or enter grams — nutrients scale deterministically from stored per-100g values and snapshot into your meal log so future catalog edits never rewrite your history. Submit custom foods for Admin review.',
    },
    {
      icon: WifiOff,
      title: '3. Offline-First & Multi-Device Sync',
      body: 'Previously authenticated users can view the Dashboard, Goals, Water, Sleep, Exercise Library, Food Database, Workout Templates, Diet Plans, Reports, Smart Recommendations, and Fitness Calendar offline, and create/edit workouts, meals, and progress records. Changes queue in IndexedDB with idempotency keys and sync automatically when reconnected. Browser storage is not a backup — reconnect regularly.',
    },
    {
      icon: Bot,
      title: '4. AI Fitness Coach (Free & Offline-Capable)',
      body: 'Tap the floating AI Coach button anywhere in the dashboard. It answers from your real logged data and deterministic formulas (BMI, MET workout calories, macro totals) offline, and optionally uses a free-tier online adapter if configured. It can also parse natural-language meals like "2 eggs and 1 roti" into a confirmation preview before saving.',
    },
    {
      icon: FileBarChart,
      title: '5. Progress, Goals, Water, Sleep & Reports',
      body: 'Track weight, body measurements, BMI/body-fat estimates, water intake, sleep duration/quality, and goal pace analysis. Export clean PDF and CSV reports directly from the Reports page (works offline from device-cached data with clear snapshot labels).',
    },
    {
      icon: ShieldCheck,
      title: '6. Privacy, Security & Admin Governance',
      body: 'Only two roles exist: User and Admin. Every private API enforces server-side user ownership. Admins manage users, food/exercise catalogs, custom food approvals, templates, challenges, announcements, and monitor encrypted backup & restore tests.',
    },
  ];

  const content = (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="ft-card p-6 border-[#2E9D63]/40">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-xl bg-[#2E9D63]/20 border border-[#34D399]/40 flex items-center justify-center">
            <Activity className="w-5 h-5 text-[#34D399]" />
          </div>
          <div>
            <h1 className="text-xl font-bold font-display">FitTrack Pro — Complete User Guide</h1>
            <p className="text-xs text-[#9BB3A4]">
              Offline-first, 3D-animated MERN fitness, nutrition & progress platform
            </p>
          </div>
        </div>
        <p className="text-sm text-[#C6D6CC] mt-3 leading-relaxed">
          Welcome to FitTrack Pro. This quick reference explains every core workflow, how calculations and AI
          estimates work, and how offline synchronization protects your logs without internet.
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {sections.map((s) => (
          <div key={s.title} className="ft-card p-5 space-y-2">
            <div className="flex items-center gap-2 text-[#34D399] font-semibold text-sm">
              <s.icon className="w-4 h-4 shrink-0" />
              <h2>{s.title}</h2>
            </div>
            <p className="text-xs text-[#C6D6CC] leading-relaxed">{s.body}</p>
          </div>
        ))}
      </div>

      <div className="ft-card p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-[#9BB3A4]">
          <Database className="w-4 h-4 text-[#34D399]" />
          <span>All BMI, body-fat and workout calorie figures are screening estimates, not medical diagnoses.</span>
        </div>
        <Link
          to={user ? (user.role === 'admin' ? '/admin' : '/app') : '/'}
          className="ft-btn-primary text-xs"
        >
          <Box className="w-4 h-4" /> {user ? 'Back to Dashboard' : 'Back to Home'}
        </Link>
      </div>
    </div>
  );

  if (user) {
    return (
      <DashboardShell title="User Guide" isAdmin={user.role === 'admin'}>
        {content}
      </DashboardShell>
    );
  }

  return <div className="min-h-screen bg-[#0D1712] text-[#F4F7F5] p-4 sm:p-8">{content}</div>;
};
