import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, Utensils, Dumbbell, ShieldCheck, AlertCircle, Database } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { apiFetch } from '../../services/api';
import { SkeletonCards } from '../../components/ui/Skeleton';

export const AdminOverviewPage: React.FC = () => {
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    apiFetch('/admin/overview')
      .then(setData)
      .catch(() => {});
  }, []);

  if (!data) {
    return (
      <DashboardShell title="Admin Overview" isAdmin>
        <SkeletonCards />
      </DashboardShell>
    );
  }

  const m = data.metrics;

  return (
    <DashboardShell title="Admin Control Overview" isAdmin>
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="ft-card p-5 space-y-1">
            <div className="flex justify-between text-xs text-[#9BB3A4]">
              <span>Users (Active / Total)</span>
              <Users className="w-4 h-4 text-[#34D399]" />
            </div>
            <div className="text-2xl font-bold">
              {m.activeUsers} / {m.totalUsers}
            </div>
            <p className="text-xs text-[#9BB3A4]">
              +{m.newUsers7d} new in 7d • {m.blockedUsers} blocked
            </p>
          </div>

          <div className="ft-card p-5 space-y-1">
            <div className="flex justify-between text-xs text-[#9BB3A4]">
              <span>Food DB &amp; Pending Review</span>
              <Utensils className="w-4 h-4 text-[#34D399]" />
            </div>
            <div className="text-2xl font-bold">{m.totalFoods} Dishes</div>
            <Link to="/admin/food-review" className="text-xs text-amber-300 hover:underline block">
              {m.pendingSubmissions} custom submission(s) waiting →
            </Link>
          </div>

          <div className="ft-card p-5 space-y-1">
            <div className="flex justify-between text-xs text-[#9BB3A4]">
              <span>3D Exercises &amp; Logs</span>
              <Dumbbell className="w-4 h-4 text-[#34D399]" />
            </div>
            <div className="text-2xl font-bold">{m.totalExercises} Exercises</div>
            <p className="text-xs text-[#9BB3A4]">
              {m.totalWorkouts} workouts • {m.totalMeals} meal logs
            </p>
          </div>

          <div className="ft-card p-5 space-y-1">
            <div className="flex justify-between text-xs text-[#9BB3A4]">
              <span>System &amp; Backup Health</span>
              <Database className="w-4 h-4 text-[#34D399]" />
            </div>
            <div className="text-2xl font-bold capitalize text-[#34D399]">{data.systemStatus}</div>
            <p className="text-xs text-[#9BB3A4]">
              Restore test: {data.latestBackup?.restoreTestStatus || 'not run'} • {m.openTickets}{' '}
              open ticket(s)
            </p>
          </div>
        </div>

        {/* Quick Action Links */}
        <div className="ft-card p-5 space-y-3">
          <h2 className="text-sm font-bold flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#34D399]" /> Quick Admin Controls
          </h2>
          <div className="flex flex-wrap gap-2.5">
            <Link to="/admin/foods" className="ft-btn-primary text-xs">
              + Add / Manage Dishes
            </Link>
            <Link to="/admin/food-review" className="ft-btn-secondary text-xs">
              Approve User Dishes ({m.pendingSubmissions})
            </Link>
            <Link to="/admin/exercises" className="ft-btn-secondary text-xs">
              Swap / Upload 3D Exercise Models
            </Link>
            <Link to="/admin/site-control" className="ft-btn-secondary text-xs">
              Website Control &amp; Banners
            </Link>
            <Link to="/admin/system-health" className="ft-btn-secondary text-xs">
              Backups &amp; Audit Logs
            </Link>
          </div>
        </div>

        {/* Recent Admin & Security Audits */}
        <div className="ft-card p-5 space-y-3">
          <h2 className="text-sm font-bold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-[#34D399]" /> Recent Security &amp; Admin Audit Trail
          </h2>
          <div className="space-y-2">
            {(data.recentAudits || []).map((a: any) => (
              <div
                key={a._id}
                className="p-3 rounded-xl bg-[#0D1712] border border-[#233B2E] flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs"
              >
                <div>
                  <span className="font-semibold text-[#34D399]">{a.action}</span>{' '}
                  <span className="text-[#9BB3A4]">→ {a.target}</span>
                </div>
                <div className="text-[#9BB3A4]">
                  {a.actorId?.username || a.actorRole} • {new Date(a.timestamp).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </DashboardShell>
  );
};
