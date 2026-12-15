import React, { useMemo, useState } from 'react';
import { jsPDF } from 'jspdf';
import { Download, FileText, WifiOff } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { useAuth } from '../../stores/AuthContext';
import { SimpleBarChart, SimpleLineChart } from '../../components/ui/MiniCharts';
import { useToast } from '../../components/ui/Toast';
import { round1 } from '@shared/utils/calculations';

export const ReportsPage: React.FC = () => {
  const { user, snapshot, isOnline } = useAuth();
  const { pushToast } = useToast();
  const [days, setDays] = useState(14);

  const reportData = useMemo(() => {
    if (!snapshot) return null;
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - (days - 1));
    const cutoffIso = cutoff.toISOString().slice(0, 10);

    const workouts = snapshot.workouts.filter((w) => w.date >= cutoffIso);
    const meals = snapshot.mealLogs.filter((m) => m.date >= cutoffIso);
    const progress = [...snapshot.progressEntries].sort((a, b) => a.date.localeCompare(b.date));

    const totalWorkouts = workouts.length;
    const totalMinutes = workouts.reduce((s, w) => s + (w.durationMinutes || 0), 0);
    const totalBurned = workouts.reduce((s, w) => s + (w.estimatedCalories || 0), 0);
    const totalCalories = meals.reduce((s, m) => s + (m.nutrients?.calories || 0), 0);
    const totalProtein = round1(meals.reduce((s, m) => s + (m.nutrients?.protein || 0), 0));

    const dailyCals = Array.from({ length: Math.min(days, 10) }).map((_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (Math.min(days, 10) - 1 - i));
      const iso = d.toISOString().slice(0, 10);
      const val = meals
        .filter((m) => m.date === iso)
        .reduce((s, m) => s + (m.nutrients?.calories || 0), 0);
      return { label: iso.slice(5), value: val };
    });

    return {
      cutoffIso,
      workouts,
      meals,
      progress,
      totalWorkouts,
      totalMinutes,
      totalBurned,
      totalCalories,
      avgDailyCalories: Math.round(totalCalories / days),
      totalProtein,
      dailyCals,
    };
  }, [snapshot, days]);

  const exportCsv = () => {
    if (!reportData) return;
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = ['Type,Date,Item,Details,Calories,Protein(g),Carbs(g),Fat(g)'];
    for (const w of reportData.workouts) {
      rows.push(
        ['Workout', esc(w.date), esc(w.title), esc(`${w.category} ${w.durationMinutes}m`), w.estimatedCalories, '', '', ''].join(',')
      );
    }
    for (const m of reportData.meals) {
      rows.push(
        [
          'Meal',
          esc(m.date),
          esc(m.foodSnapshot.name),
          esc(`${m.mealType} ${m.quantityGrams}g`),
          m.nutrients.calories,
          m.nutrients.protein,
          m.nutrients.carbs,
          m.nutrients.fat,
        ].join(',')
      );
    }
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fittrack-report-${days}d.csv`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('CSV fitness report exported!');
  };

  const exportPdf = () => {
    if (!reportData || !user) return;
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text('FitTrack Pro — Personal Fitness Report', 14, 20);
    doc.setFontSize(10);
    doc.text(
      `Member: ${user.name} (@${user.username}) | Range: Last ${days} days | Source: ${
        isOnline ? 'Online Synced' : 'Local Offline Snapshot'
      }`,
      14,
      28
    );
    doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 34);

    doc.setFontSize(12);
    doc.text('Summary Metrics', 14, 46);
    doc.setFontSize(10);
    doc.text(`Workouts Completed: ${reportData.totalWorkouts} (${reportData.totalMinutes} min)`, 14, 54);
    doc.text(`Estimated Workout Burn (MET): ~${reportData.totalBurned} kcal`, 14, 60);
    doc.text(
      `Nutrition Logged: ${reportData.totalCalories} kcal total (${reportData.avgDailyCalories} kcal/day avg) | ${reportData.totalProtein}g protein`,
      14,
      66
    );

    doc.setFontSize(12);
    doc.text('Recent Workouts', 14, 78);
    doc.setFontSize(9);
    let y = 85;
    for (const w of reportData.workouts.slice(0, 8)) {
      doc.text(`${w.date} — ${w.title} (${w.category}, ${w.durationMinutes} min, ~${w.estimatedCalories} kcal)`, 14, y);
      y += 6;
    }

    y += 6;
    doc.setFontSize(12);
    doc.text('Recent Meals', 14, y);
    y += 7;
    doc.setFontSize(9);
    for (const m of reportData.meals.slice(0, 10)) {
      doc.text(
        `${m.date} [${m.mealType}] — ${m.foodSnapshot.name} (${m.quantityGrams}g): ${m.nutrients.calories} kcal, P:${m.nutrients.protein}g`,
        14,
        y
      );
      y += 6;
      if (y > 270) break;
    }

    doc.setFontSize(8);
    doc.text('Note: BMI, body-fat, and workout calorie burn are fitness estimates, not medical diagnoses.', 14, 286);
    doc.save(`fittrack-report-${days}d.pdf`);
    pushToast('PDF fitness report downloaded!');
  };

  return (
    <DashboardShell title="Reports & Exports (PDF / CSV)">
      <div className="space-y-5">
        <div className="ft-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span>Range:</span>
            {[7, 14, 30].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDays(d)}
                className={`px-3 py-1.5 rounded-xl border ${
                  days === d
                    ? 'bg-[#2E9D63] border-[#34D399] text-white font-semibold'
                    : 'bg-[#0D1712] border-[#233B2E] text-[#9BB3A4]'
                }`}
              >
                {d} Days
              </button>
            ))}
            {!isOnline && (
              <span className="px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-200 flex items-center gap-1">
                <WifiOff className="w-3.5 h-3.5" /> Local Snapshot
              </span>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={exportCsv} className="ft-btn-secondary text-xs">
              <Download className="w-4 h-4 text-[#34D399]" /> Export CSV
            </button>
            <button type="button" onClick={exportPdf} className="ft-btn-primary text-xs">
              <FileText className="w-4 h-4" /> Export PDF
            </button>
          </div>
        </div>

        {reportData && (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="ft-card p-4">
                <div className="text-xs text-[#9BB3A4]">Workouts ({days}d)</div>
                <div className="text-2xl font-bold mt-1">{reportData.totalWorkouts}</div>
                <div className="text-xs text-[#34D399]">{reportData.totalMinutes} total min</div>
              </div>
              <div className="ft-card p-4">
                <div className="text-xs text-[#9BB3A4]">Est. Burn (MET)</div>
                <div className="text-2xl font-bold mt-1">~{reportData.totalBurned} kcal</div>
              </div>
              <div className="ft-card p-4">
                <div className="text-xs text-[#9BB3A4]">Avg Daily Intake</div>
                <div className="text-2xl font-bold mt-1">{reportData.avgDailyCalories} kcal</div>
              </div>
              <div className="ft-card p-4">
                <div className="text-xs text-[#9BB3A4]">Total Protein</div>
                <div className="text-2xl font-bold mt-1 text-[#34D399]">
                  {reportData.totalProtein} g
                </div>
              </div>
            </div>

            <div className="grid lg:grid-cols-2 gap-5">
              <SimpleBarChart
                title="Daily Calorie Intake (Recent Days)"
                unit="kcal"
                data={reportData.dailyCals}
              />
              <SimpleLineChart
                title="Weight Progression"
                unit="kg"
                data={reportData.progress.map((p) => ({
                  label: p.date.slice(5),
                  value: p.weightKg,
                }))}
              />
            </div>
          </>
        )}
      </div>
    </DashboardShell>
  );
};
