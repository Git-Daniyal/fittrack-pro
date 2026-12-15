import React, { useState } from 'react';
import { Plus, Trash2, Edit3, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { useAuth } from '../../stores/AuthContext';
import { Modal } from '../../components/ui/Modal';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { useToast } from '../../components/ui/Toast';
import { performOfflineFirstMutation } from '../../offline/sync';
import { analyzeGoal } from '@shared/utils/calculations';
import { GOAL_TYPES } from '@shared/constants/index';

export const GoalsPage: React.FC = () => {
  const { user, snapshot, refreshSnapshot } = useAuth();
  const { pushToast } = useToast();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [saving, setSaving] = useState(false);

  const [type, setType] = useState<string>('weight');
  const [title, setTitle] = useState('');
  const [baseline, setBaseline] = useState(78);
  const [currentValue, setCurrentValue] = useState(76);
  const [target, setTarget] = useState(72);
  const [unit, setUnit] = useState('kg');
  const [deadline, setDeadline] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 45);
    return d.toISOString().slice(0, 10);
  });

  const goals = snapshot?.goals || [];

  const openAdd = () => {
    setEditing(null);
    setType('weight');
    setTitle('');
    setBaseline(user?.profile?.weightKg || 75);
    setCurrentValue(user?.profile?.weightKg || 75);
    setTarget((user?.profile?.weightKg || 75) - 4);
    setUnit('kg');
    setFormOpen(true);
  };

  const openEdit = (g: any) => {
    setEditing(g);
    setType(g.type);
    setTitle(g.title);
    setBaseline(g.baseline);
    setCurrentValue(g.currentValue);
    setTarget(g.target);
    setUnit(g.unit);
    setDeadline(g.deadline.slice(0, 10));
    setFormOpen(true);
  };

  const livePreview = analyzeGoal({
    type,
    baseline: Number(baseline),
    currentValue: Number(currentValue),
    target: Number(target),
    deadline,
  });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !title.trim()) return;
    setSaving(true);
    try {
      const payload = {
        type,
        title: title.trim(),
        baseline: Number(baseline),
        currentValue: Number(currentValue),
        target: Number(target),
        unit: unit.trim() || 'units',
        deadline,
        status: livePreview.paceStatus === 'achieved' ? 'completed' : 'active',
      };
      const res = await performOfflineFirstMutation({
        userId: user.id,
        entityType: 'goal',
        action: editing ? 'update' : 'create',
        entityId: editing?._id,
        version: editing?.version || 1,
        payload,
      });
      await refreshSnapshot();
      setFormOpen(false);
      pushToast(res.queuedOffline ? 'Goal saved locally (Pending Sync).' : 'Goal saved!');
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
        entityType: 'goal',
        action: 'delete',
        entityId: deleteTarget._id,
        version: deleteTarget.version || 1,
      });
      await refreshSnapshot();
      setDeleteTarget(null);
      pushToast('Goal deleted.', 'info');
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardShell title="Goals & Pace Analyzer">
      <div className="space-y-5">
        <div className="ft-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-[#9BB3A4]">
            Goal Analyzer evaluates baseline, target, deadline, and flags overly aggressive weekly rates.
          </p>
          <button type="button" onClick={openAdd} className="ft-btn-primary shrink-0">
            <Plus className="w-4 h-4" /> New Goal
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {goals.map((g) => {
            const a = analyzeGoal(g);
            return (
              <div key={g._id} className="ft-card p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-base">{g.title}</h3>
                    <p className="text-xs text-[#9BB3A4] capitalize">
                      {g.type.replace('_', ' ')} • Deadline {g.deadline.slice(0, 10)} ({a.daysLeft}d left)
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold capitalize ${
                      a.paceStatus === 'unrealistic' || a.paceStatus === 'overdue'
                        ? 'bg-red-500/20 text-red-200'
                        : a.paceStatus === 'ambitious'
                        ? 'bg-amber-500/20 text-amber-200'
                        : 'bg-[#2E9D63]/20 text-[#34D399]'
                    }`}
                  >
                    {a.paceStatus.replace('_', ' ')}
                  </span>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span>
                      Start {g.baseline} → Now <strong>{g.currentValue}</strong> → Target {g.target}{' '}
                      {g.unit}
                    </span>
                    <span className="font-bold text-[#34D399]">{a.progressPct}%</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-[#0D1712] overflow-hidden">
                    <div
                      className="h-full bg-[#2E9D63]"
                      style={{ width: `${a.progressPct}%` }}
                    />
                  </div>
                </div>

                {a.warning && (
                  <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{a.warning}</span>
                  </div>
                )}

                <div className="pt-2 border-t border-[#233B2E] flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(g)}
                    className="ft-btn-secondary text-xs px-3 min-h-[38px]"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Update
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(g)}
                    className="ft-btn-danger text-xs px-3 min-h-[38px]"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Update Goal' : 'Create Measurable Goal'}
      >
        <form onSubmit={handleSave} className="space-y-3.5">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#9BB3A4] mb-1">Goal Type</label>
              <select value={type} onChange={(e) => setType(e.target.value)} className="ft-input">
                {GOAL_TYPES.map((gt) => (
                  <option key={gt} value={gt}>
                    {gt.replace('_', ' ')}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#9BB3A4] mb-1">Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Healthy Cut to 72 kg"
                className="ft-input"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div>
              <label className="block text-[11px] text-[#9BB3A4] mb-1">Baseline</label>
              <input
                type="number"
                step="0.1"
                value={baseline}
                onChange={(e) => setBaseline(Number(e.target.value))}
                className="ft-input text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#9BB3A4] mb-1">Current</label>
              <input
                type="number"
                step="0.1"
                value={currentValue}
                onChange={(e) => setCurrentValue(Number(e.target.value))}
                className="ft-input text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#9BB3A4] mb-1">Target</label>
              <input
                type="number"
                step="0.1"
                value={target}
                onChange={(e) => setTarget(Number(e.target.value))}
                className="ft-input text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#9BB3A4] mb-1">Unit</label>
              <input
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="ft-input text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#9BB3A4] mb-1">Target Deadline</label>
            <input
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className="ft-input"
              required
            />
          </div>

          {/* Live Pace Analyzer Preview */}
          <div className="p-3 rounded-xl bg-[#0D1712] border border-[#233B2E] text-xs space-y-1">
            <div className="font-semibold text-[#34D399] flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              Goal Analyzer Preview: {livePreview.paceStatus.replace('_', ' ')} (
              {livePreview.weeklyRequiredRate} {unit}/week)
            </div>
            {livePreview.warning && <p className="text-amber-300">{livePreview.warning}</p>}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setFormOpen(false)} className="ft-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="ft-btn-primary">
              {saving ? 'Saving...' : 'Save Goal'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Goal"
        recordName={deleteTarget?.title || ''}
        consequence="Deletes this goal and its pace tracking."
        loading={saving}
      />
    </DashboardShell>
  );
};
