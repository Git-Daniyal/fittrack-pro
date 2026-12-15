import React, { useMemo, useState } from 'react';
import { Plus, Trash2, Edit3, AlertCircle } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { useAuth } from '../../stores/AuthContext';
import { SimpleLineChart } from '../../components/ui/MiniCharts';
import { Modal } from '../../components/ui/Modal';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { useToast } from '../../components/ui/Toast';
import { performOfflineFirstMutation } from '../../offline/sync';
import {
  analyzeProgressSeries,
  calculateBMI,
  estimateBodyFat,
} from '@shared/utils/calculations';

export const ProgressPage: React.FC = () => {
  const { user, snapshot, refreshSnapshot } = useAuth();
  const { pushToast } = useToast();

  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [saving, setSaving] = useState(false);

  // Form fields
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [weightKg, setWeightKg] = useState(user?.profile?.weightKg || 72);
  const [waistCm, setWaistCm] = useState<string>('84');
  const [neckCm, setNeckCm] = useState<string>('38');
  const [chestCm, setChestCm] = useState<string>('');
  const [armCm, setArmCm] = useState<string>('');
  const [pushupsMax, setPushupsMax] = useState<string>('');
  const [plankSeconds, setPlankSeconds] = useState<string>('');
  const [notes, setNotes] = useState('');

  const entries = useMemo(() => {
    return (snapshot?.progressEntries || []).filter((e) => {
      if (fromDate && e.date < fromDate) return false;
      if (toDate && e.date > toDate) return false;
      return true;
    });
  }, [snapshot, fromDate, toDate]);

  const sortedAsc = useMemo(
    () => [...entries].sort((a, b) => a.date.localeCompare(b.date)),
    [entries]
  );

  const analysis = useMemo(
    () => analyzeProgressSeries(sortedAsc.map((e) => ({ date: e.date, weightKg: e.weightKg }))),
    [sortedAsc]
  );

  const latest = entries[0];
  const heightCm = user?.profile?.heightCm || 170;
  const bmi = calculateBMI(latest?.weightKg || user?.profile?.weightKg || 70, heightCm);
  const bf = estimateBodyFat({
    sex: user?.profile?.sex || 'male',
    age: user?.profile?.age || 25,
    weightKg: latest?.weightKg || user?.profile?.weightKg || 70,
    heightCm,
    waistCm: latest?.measurements?.waistCm,
    neckCm: latest?.measurements?.neckCm,
    hipCm: latest?.measurements?.hipCm,
  });

  const openAdd = () => {
    setEditing(null);
    setDate(new Date().toISOString().slice(0, 10));
    setWeightKg(latest?.weightKg || user?.profile?.weightKg || 72);
    setWaistCm(latest?.measurements?.waistCm ? String(latest.measurements.waistCm) : '');
    setNeckCm(latest?.measurements?.neckCm ? String(latest.measurements.neckCm) : '');
    setChestCm('');
    setArmCm('');
    setPushupsMax('');
    setPlankSeconds('');
    setNotes('');
    setFormOpen(true);
  };

  const openEdit = (e: any) => {
    setEditing(e);
    setDate(e.date);
    setWeightKg(e.weightKg);
    setWaistCm(e.measurements?.waistCm ? String(e.measurements.waistCm) : '');
    setNeckCm(e.measurements?.neckCm ? String(e.measurements.neckCm) : '');
    setChestCm(e.measurements?.chestCm ? String(e.measurements.chestCm) : '');
    setArmCm(e.measurements?.armCm ? String(e.measurements.armCm) : '');
    setPushupsMax(e.performanceMetrics?.pushupsMax ? String(e.performanceMetrics.pushupsMax) : '');
    setPlankSeconds(
      e.performanceMetrics?.plankSeconds ? String(e.performanceMetrics.plankSeconds) : ''
    );
    setNotes(e.notes || '');
    setFormOpen(true);
  };

  const handleSave = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      const wNum = Number(weightKg);
      const waistNum = waistCm ? Number(waistCm) : undefined;
      const neckNum = neckCm ? Number(neckCm) : undefined;
      const bmiCalc = calculateBMI(wNum, heightCm).bmi;
      const bfCalc = estimateBodyFat({
        sex: user.profile?.sex || 'male',
        age: user.profile?.age || 25,
        weightKg: wNum,
        heightCm,
        waistCm: waistNum,
        neckCm: neckNum,
      }).bodyFatPct;

      const payload = {
        date,
        weightKg: wNum,
        measurements: {
          waistCm: waistNum,
          neckCm: neckNum,
          chestCm: chestCm ? Number(chestCm) : undefined,
          armCm: armCm ? Number(armCm) : undefined,
        },
        performanceMetrics: {
          pushupsMax: pushupsMax ? Number(pushupsMax) : undefined,
          plankSeconds: plankSeconds ? Number(plankSeconds) : undefined,
        },
        bmiEstimate: bmiCalc,
        bodyFatEstimate: bfCalc ?? undefined,
        notes: notes.trim(),
      };

      const res = await performOfflineFirstMutation({
        userId: user.id,
        entityType: 'progressEntry',
        action: editing ? 'update' : 'create',
        entityId: editing?._id,
        version: editing?.version || 1,
        payload,
      });
      await refreshSnapshot();
      setFormOpen(false);
      pushToast(res.queuedOffline ? 'Progress saved offline (Pending Sync).' : 'Progress saved!');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!user || !deleteTarget) return;
    setSaving(true);
    try {
      await performOfflineFirstMutation({
        userId: user.id,
        entityType: 'progressEntry',
        action: 'delete',
        entityId: deleteTarget._id,
        version: deleteTarget.version || 1,
      });
      await refreshSnapshot();
      setDeleteTarget(null);
      pushToast('Progress entry deleted.', 'info');
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardShell title="Progress & Body Estimates">
      <div className="space-y-5">
        {/* Top Metrics */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="ft-card p-5 space-y-1.5">
            <div className="text-xs text-[#9BB3A4]">Screening BMI Estimate</div>
            <div className="text-2xl font-bold text-[#34D399]">
              {bmi.bmi} <span className="text-sm font-normal text-white">({bmi.category})</span>
            </div>
            <p className="text-[11px] text-[#9BB3A4]">{bmi.disclaimer}</p>
          </div>

          <div className="ft-card p-5 space-y-1.5">
            <div className="text-xs text-[#9BB3A4]">{bf.method}</div>
            <div className="text-2xl font-bold">
              {bf.bodyFatPct !== null ? `${bf.bodyFatPct}%` : '—'}
            </div>
            <p className="text-[11px] text-[#9BB3A4]">{bf.limitation}</p>
          </div>

          <div className="ft-card p-5 space-y-1.5">
            <div className="text-xs text-[#9BB3A4]">Progress Analyzer Trend</div>
            <div className="text-2xl font-bold">
              {analysis.weeklySlopeKg !== null
                ? `${analysis.weeklySlopeKg > 0 ? '+' : ''}${analysis.weeklySlopeKg} kg/wk`
                : 'Need 2+ Logs'}
            </div>
            <p className="text-[11px] text-[#9BB3A4]">{analysis.note}</p>
          </div>
        </div>

        {/* Date Filter + Add */}
        <div className="ft-card p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="flex flex-wrap gap-2 items-center text-xs">
            <span>From:</span>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="ft-input w-full sm:w-40"
            />
            <span>To:</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="ft-input w-full sm:w-40"
            />
          </div>
          <button type="button" onClick={openAdd} className="ft-btn-primary">
            <Plus className="w-4 h-4" /> Log Weight &amp; Measurements
          </button>
        </div>

        {/* Chart */}
        <SimpleLineChart
          title="Weight Trend (kg)"
          unit="kg"
          data={sortedAsc.map((e) => ({ label: e.date.slice(5), value: e.weightKg }))}
        />

        {/* Disclaimer */}
        <div className="p-3.5 rounded-xl bg-[#14231B] border border-[#233B2E] text-xs text-[#9BB3A4] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-[#34D399] shrink-0" />
          BMI and body-fat values are screening estimates for fitness tracking only—not medical diagnoses.
        </div>

        {/* Entries List */}
        <div className="space-y-2.5">
          {entries.map((e) => (
            <div
              key={e._id}
              className="ft-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-sm">{e.date}</span>
                  <span className="text-[#34D399] font-bold">{e.weightKg} kg</span>
                  {e.bmiEstimate && (
                    <span className="text-xs text-[#9BB3A4]">• BMI est: {e.bmiEstimate}</span>
                  )}
                  {e.bodyFatEstimate && (
                    <span className="text-xs text-[#9BB3A4]">• BF est: {e.bodyFatEstimate}%</span>
                  )}
                </div>
                <div className="text-xs text-[#9BB3A4]">
                  {e.measurements?.waistCm ? `Waist ${e.measurements.waistCm}cm • ` : ''}
                  {e.measurements?.chestCm ? `Chest ${e.measurements.chestCm}cm • ` : ''}
                  {e.performanceMetrics?.pushupsMax
                    ? `Max Pushups ${e.performanceMetrics.pushupsMax} • `
                    : ''}
                  {e.notes}
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => openEdit(e)}
                  className="ft-btn-secondary text-xs px-3 min-h-[38px]"
                >
                  <Edit3 className="w-3.5 h-3.5" /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(e)}
                  className="ft-btn-danger text-xs px-3 min-h-[38px]"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Progress Entry' : 'Log Progress Check-In'}
      >
        <form onSubmit={handleSave} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#9BB3A4] mb-1">Date</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="ft-input"
                required
              />
            </div>
            <div>
              <label className="block text-xs text-[#9BB3A4] mb-1">Weight (kg)</label>
              <input
                type="number"
                step="0.1"
                min={25}
                max={350}
                value={weightKg}
                onChange={(e) => setWeightKg(Number(e.target.value))}
                className="ft-input"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div>
              <label className="block text-[11px] text-[#9BB3A4] mb-1">Waist (cm)</label>
              <input
                type="number"
                step="0.5"
                value={waistCm}
                onChange={(e) => setWaistCm(e.target.value)}
                className="ft-input text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#9BB3A4] mb-1">Neck (cm)</label>
              <input
                type="number"
                step="0.5"
                value={neckCm}
                onChange={(e) => setNeckCm(e.target.value)}
                className="ft-input text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#9BB3A4] mb-1">Chest (cm)</label>
              <input
                type="number"
                step="0.5"
                value={chestCm}
                onChange={(e) => setChestCm(e.target.value)}
                className="ft-input text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#9BB3A4] mb-1">Arm (cm)</label>
              <input
                type="number"
                step="0.5"
                value={armCm}
                onChange={(e) => setArmCm(e.target.value)}
                className="ft-input text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#9BB3A4] mb-1">Max Pushups (reps)</label>
              <input
                type="number"
                value={pushupsMax}
                onChange={(e) => setPushupsMax(e.target.value)}
                className="ft-input"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9BB3A4] mb-1">Plank Hold (sec)</label>
              <input
                type="number"
                value={plankSeconds}
                onChange={(e) => setPlankSeconds(e.target.value)}
                className="ft-input"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#9BB3A4] mb-1">Notes</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Morning fasted weigh-in"
              className="ft-input"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setFormOpen(false)} className="ft-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="ft-btn-primary">
              {saving ? 'Saving...' : 'Save Entry'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Progress Entry"
        recordName={`${deleteTarget?.date} (${deleteTarget?.weightKg} kg)`}
        consequence="Removes this weight and measurement log from your progress chart."
        loading={saving}
      />
    </DashboardShell>
  );
};
