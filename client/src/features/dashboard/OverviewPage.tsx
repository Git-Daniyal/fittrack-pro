import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Dumbbell,
  Flame,
  Droplets,
  Moon,
  Scale,
  Target,
  Sparkles,
  Plus,
  Clock,
} from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { useAuth } from '../../stores/AuthContext';
import { SkeletonCards } from '../../components/ui/Skeleton';
import { SimpleBarChart } from '../../components/ui/MiniCharts';
import { generateLocalSmartRecommendations, performOfflineFirstMutation } from '../../offline/sync';
import { analyzeGoal } from '@shared/utils/calculations';
import { useToast } from '../../components/ui/Toast';

export const OverviewPage: React.FC = () => {
  const { user, snapshot, isOnline, refreshSnapshot } = useAuth();
  const { pushToast } = useToast();
  const today = new Date().toISOString().slice(0, 10);

  const summary = useMemo(() => {
    if (!snapshot || !user) return null;
    const todayMeals = snapshot.mealLogs.filter((m) => m.date === today);
    const caloriesIn = todayMeals.reduce((s, m) => s + (m.nutrients?.calories || 0), 0);
    const proteinIn = Math.round(todayMeals.reduce((s, m) => s + (m.nutrients?.protein || 0), 0));
    const todayWater = snapshot.waterLogs
      .filter((w) => w.date === today)
      .reduce((s, w) => s + (w.amountMl || 0), 0);
    const latestSleep = snapshot.sleepLogs[0];
    const latestWeight = snapshot.progressEntries[0]?.weightKg ?? user.profile?.weightKg ?? 70;
    const activeGoals = snapshot.goals.filter((g) => g.status === 'active');

    const recs = generateLocalSmartRecommendations(snapshot, {
      calories: user.profile?.dailyCalorieTarget || 2100,
      waterMl: user.profile?.dailyWaterTargetMl || 2500,
      sleepHours: user.profile?.dailySleepTargetHours || 7.5,
    });

    const last7Days = Array.from({ length: 7 }).map((_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (6 - i));
      const iso = d.toISOString().slice(0, 10);
      const mins = snapshot.workouts
        .filter((w) => w.date === iso)
        .reduce((s, w) => s + (w.durationMinutes || 0), 0);
      return { label: iso.slice(5), value: mins };
    });

    return {
      caloriesIn,
      proteinIn,
      todayWater,
      latestSleep,
      latestWeight,
      activeGoals,
      recs,
      last7Days,
      recentWorkouts: snapshot.workouts.slice(0, 4),
    };
  }, [snapshot, user, today]);

  const quickWater = async (amountMl: number) => {
    if (!user) return;
    const res = await performOfflineFirstMutation({
      userId: user.id,
      entityType: 'waterLog',
      action: 'create',
      payload: { date: today, timestamp: new Date().toISOString(), amountMl },
    });
    await refreshSnapshot();
    pushToast(
      res.queuedOffline
        ? `+${amountMl} ml saved offline (Pending Sync).`
        : `+${amountMl} ml water logged!`
    );
  };

  if (!summary) {
    return (
      <DashboardShell title="Dashboard Overview">
        <SkeletonCards />
      </DashboardShell>
    );
  }

  const calTarget = user?.profile?.dailyCalorieTarget || 2100;
  const waterTarget = user?.profile?.dailyWaterTargetMl || 2500;

  return (
    <DashboardShell title="Dashboard Overview">
      <div className="space-y-6">
        {/* Welcome & Freshness Header */}
        <div className="ft-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs text-[#34D399] font-semibold uppercase tracking-wide">
              {today} • {isOnline ? 'Live Cloud Synced' : 'Offline Workspace Active'}
            </p>
            <h2 className="text-xl sm:text-2xl font-display font-bold mt-0.5">
              Welcome back, {user?.name}
            </h2>
            <p className="text-xs text-[#9BB3A4] mt-1">
              Last synced snapshot:{' '}
              {snapshot?.lastSyncedAt
                ? new Date(snapshot.lastSyncedAt).toLocaleString()
                : 'Local session'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to="/app/workouts" className="ft-btn-primary text-xs">
              <Plus className="w-4 h-4" /> Log Workout
            </Link>
            <Link to="/app/nutrition" className="ft-btn-secondary text-xs">
              <Plus className="w-4 h-4" /> Log Meal
            </Link>
            <button
              type="button"
              onClick={() => quickWater(250)}
              className="ft-btn-secondary text-xs"
            >
              <Droplets className="w-4 h-4 text-[#34D399]" /> +250 ml
            </button>
          </div>
        </div>

        {/* 4 Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="ft-card p-5 space-y-2">
            <div className="flex items-center justify-between text-xs text-[#9BB3A4]">
              <span>Today&apos;s Calories</span>
              <Flame className="w-4 h-4 text-[#34D399]" />
            </div>
            <div className="text-2xl font-bold">
              {summary.caloriesIn}{' '}
              <span className="text-sm font-normal text-[#9BB3A4]">/ {calTarget} kcal</span>
            </div>
            <div className="h-2 rounded-full bg-[#0D1712] overflow-hidden">
              <div
                className="h-full bg-[#2E9D63]"
                style={{ width: `${Math.min(100, Math.round((summary.caloriesIn / calTarget) * 100))}%` }}
              />
            </div>
            <p className="text-[11px] text-[#9BB3A4]">Protein today: {summary.proteinIn}g</p>
          </div>

          <div className="ft-card p-5 space-y-2">
            <div className="flex items-center justify-between text-xs text-[#9BB3A4]">
              <span>Hydration Today</span>
              <Droplets className="w-4 h-4 text-[#34D399]" />
            </div>
            <div className="text-2xl font-bold">
              {summary.todayWater}{' '}
              <span className="text-sm font-normal text-[#9BB3A4]">/ {waterTarget} ml</span>
            </div>
            <div className="h-2 rounded-full bg-[#0D1712] overflow-hidden">
              <div
                className="h-full bg-[#34D399]"
                style={{
                  width: `${Math.min(100, Math.round((summary.todayWater / waterTarget) * 100))}%`,
                }}
              />
            </div>
            <p className="text-[11px] text-[#9BB3A4]">Tap +250 ml above for quick logging</p>
          </div>

          <div className="ft-card p-5 space-y-2">
            <div className="flex items-center justify-between text-xs text-[#9BB3A4]">
              <span>Latest Weight &amp; Sleep</span>
              <Scale className="w-4 h-4 text-[#34D399]" />
            </div>
            <div className="text-2xl font-bold">{summary.latestWeight} kg</div>
            <div className="text-xs text-[#9BB3A4] flex items-center gap-1.5">
              <Moon className="w-3.5 h-3.5 text-[#34D399]" />
              Sleep:{' '}
              {summary.latestSleep
                ? `${summary.latestSleep.durationHours} hrs (${summary.latestSleep.quality}/5)`
                : 'No sleep logged'}
            </div>
          </div>

          <div className="ft-card p-5 space-y-2">
            <div className="flex items-center justify-between text-xs text-[#9BB3A4]">
              <span>Active Goals &amp; Workouts</span>
              <Target className="w-4 h-4 text-[#34D399]" />
            </div>
            <div className="text-2xl font-bold">{summary.activeGoals.length} Goals</div>
            <p className="text-xs text-[#9BB3A4] flex items-center gap-1.5">
              <Dumbbell className="w-3.5 h-3.5 text-[#34D399]" />
              {snapshot?.workouts.length || 0} total workouts cached
            </p>
          </div>
        </div>

        {/* Chart + Daily Smart Suggestions */}
        <div className="grid lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7">
            <SimpleBarChart
              title="7-Day Workout Minutes"
              unit="min"
              data={summary.last7Days}
            />
          </div>

          <div className="lg:col-span-5 ft-card p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold">
              <Sparkles className="w-4 h-4 text-[#34D399]" />
              Smart Recommendations (Works Offline)
            </div>
            <div className="space-y-2.5">
              {summary.recs.map((r, i) => (
                <div key={i} className="p-3 rounded-xl bg-[#0D1712] border border-[#233B2E]">
                  <div className="text-xs font-semibold text-[#34D399]">{r.title}</div>
                  <p className="text-xs text-[#9BB3A4] mt-0.5">{r.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Goal Progress & Recent Activity */}
        <div className="grid lg:grid-cols-2 gap-5">
          <div className="ft-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">Active Goal Progress</h3>
              <Link to="/app/goals" className="text-xs text-[#34D399] hover:underline">
                Manage Goals
              </Link>
            </div>
            {summary.activeGoals.length === 0 ? (
              <p className="text-xs text-[#9BB3A4]">No active goals yet. Create one in Goals.</p>
            ) : (
              summary.activeGoals.slice(0, 3).map((g) => {
                const a = analyzeGoal(g);
                return (
                  <div key={g._id} className="p-3 rounded-xl bg-[#0D1712] border border-[#233B2E] space-y-1.5">
                    <div className="flex justify-between text-xs font-semibold">
                      <span>{g.title}</span>
                      <span className="text-[#34D399]">{a.progressPct}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#1A2C22] overflow-hidden">
                      <div className="h-full bg-[#2E9D63]" style={{ width: `${a.progressPct}%` }} />
                    </div>
                    <div className="flex justify-between text-[11px] text-[#9BB3A4]">
                      <span>
                        {g.currentValue} / {g.target} {g.unit}
                      </span>
                      <span>{a.daysLeft}d left</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="ft-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">Recent Workouts</h3>
              <Link to="/app/workouts" className="text-xs text-[#34D399] hover:underline">
                View All
              </Link>
            </div>
            {summary.recentWorkouts.length === 0 ? (
              <p className="text-xs text-[#9BB3A4]">No workouts logged yet.</p>
            ) : (
              summary.recentWorkouts.map((w) => (
                <div
                  key={w._id}
                  className="p-3 rounded-xl bg-[#0D1712] border border-[#233B2E] flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="text-xs font-semibold">{w.title}</div>
                    <div className="text-[11px] text-[#9BB3A4] flex items-center gap-2 mt-0.5">
                      <span>{w.date}</span>
                      <span>• {w.category}</span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" /> {w.durationMinutes}m
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-bold text-[#34D399]">~{w.estimatedCalories} kcal</div>
                    {w.syncStatus === 'Pending' && (
                      <span className="text-[10px] text-amber-300">Pending Sync</span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </DashboardShell>
  );
};
