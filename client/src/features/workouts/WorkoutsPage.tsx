import React, { useMemo, useState } from 'react';
import { Plus, Search, Trash2, Edit3, Eye, Clock, Flame, Dumbbell } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { useAuth } from '../../stores/AuthContext';
import { Modal } from '../../components/ui/Modal';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { useToast } from '../../components/ui/Toast';
import { performOfflineFirstMutation } from '../../offline/sync';
import { WORKOUT_CATEGORIES } from '@shared/constants/index';

export const WorkoutsPage: React.FC = () => {
  const { user, snapshot, refreshSnapshot } = useAuth();
  const { pushToast } = useToast();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [detailItem, setDetailItem] = useState<any | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [saving, setSaving] = useState(false);

  // Form State
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [category, setCategory] = useState<string>('Strength');
  const [durationMinutes, setDurationMinutes] = useState(40);
  const [intensity, setIntensity] = useState<'low' | 'moderate' | 'vigorous'>('moderate');
  const [tagsText, setTagsText] = useState('');
  const [notes, setNotes] = useState('');
  const [exercises, setExercises] = useState([
    { name: 'Dumbbell Bicep Curl', sets: 3, reps: 12, weightKg: 10 },
  ]);

  const filtered = useMemo(() => {
    const list = snapshot?.workouts || [];
    return list.filter((w) => {
      if (categoryFilter !== 'all' && w.category !== categoryFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hit =
          w.title?.toLowerCase().includes(q) ||
          w.notes?.toLowerCase().includes(q) ||
          (w.tags || []).some((t: string) => t.toLowerCase().includes(q));
        if (!hit) return false;
      }
      return true;
    });
  }, [snapshot, categoryFilter, search]);

  const openCreate = () => {
    setEditing(null);
    setTitle('');
    setDate(new Date().toISOString().slice(0, 10));
    setCategory('Strength');
    setDurationMinutes(40);
    setIntensity('moderate');
    setTagsText('');
    setNotes('');
    setExercises([{ name: 'Dumbbell Bicep Curl', sets: 3, reps: 12, weightKg: 10 }]);
    setFormOpen(true);
  };

  const openEdit = (w: any) => {
    setEditing(w);
    setTitle(w.title || '');
    setDate(w.date || new Date().toISOString().slice(0, 10));
    setCategory(w.category || 'Strength');
    setDurationMinutes(w.durationMinutes || 30);
    setIntensity(w.intensity || 'moderate');
    setTagsText((w.tags || []).join(', '));
    setNotes(w.notes || '');
    setExercises(
      w.exercises?.length ? w.exercises : [{ name: 'Push-Up', sets: 3, reps: 10, weightKg: 0 }]
    );
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !title.trim() || exercises.length === 0) return;
    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        date,
        category,
        durationMinutes: Number(durationMinutes),
        intensity,
        tags: tagsText
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        notes: notes.trim(),
        exercises: exercises.map((ex) => ({
          name: ex.name.trim() || 'Exercise',
          sets: Number(ex.sets) || 1,
          reps: Number(ex.reps) || 1,
          weightKg: Number(ex.weightKg) || 0,
        })),
      };

      const res = await performOfflineFirstMutation({
        userId: user.id,
        entityType: 'workout',
        action: editing ? 'update' : 'create',
        entityId: editing?._id,
        version: editing?.version || 1,
        payload,
        userWeightKg: user.profile?.weightKg,
      });
      await refreshSnapshot();
      setFormOpen(false);
      pushToast(
        res.queuedOffline
          ? 'Workout saved locally (Pending Sync).'
          : editing
          ? 'Workout updated!'
          : 'Workout logged!'
      );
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
        entityType: 'workout',
        action: 'delete',
        entityId: deleteTarget._id,
        version: deleteTarget.version || 1,
      });
      await refreshSnapshot();
      setDeleteTarget(null);
      pushToast('Workout deleted.', 'info');
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardShell title="Workout Management">
      <div className="space-y-5">
        {/* Filter Bar */}
        <div className="ft-card p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          <div className="flex flex-col sm:flex-row gap-2.5 flex-1">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#9BB3A4] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search workouts, tags, notes..."
                className="ft-input pl-10"
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="ft-input sm:w-48"
            >
              <option value="all">All Categories</option>
              {WORKOUT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <button type="button" onClick={openCreate} className="ft-btn-primary">
            <Plus className="w-4 h-4" /> Log Workout
          </button>
        </div>

        {/* Workout List */}
        {filtered.length === 0 ? (
          <div className="ft-card p-8 text-center space-y-3">
            <Dumbbell className="w-10 h-10 text-[#34D399] mx-auto" />
            <h3 className="font-bold">No workouts found</h3>
            <p className="text-xs text-[#9BB3A4]">
              Log your first workout session or use a saved template from Workout Templates.
            </p>
            <button type="button" onClick={openCreate} className="ft-btn-primary text-xs">
              Log Workout Now
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filtered.map((w) => (
              <div key={w._id} className="ft-card p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-bold text-base">{w.title}</h3>
                      {w.syncStatus === 'Pending' && (
                        <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 text-[10px] font-semibold">
                          Pending Sync
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#9BB3A4] mt-0.5">
                      {w.date} • {w.category} • {w.intensity} intensity
                    </p>
                  </div>
                  <div className="text-right text-xs">
                    <div className="font-bold text-[#34D399] flex items-center gap-1 justify-end">
                      <Flame className="w-3.5 h-3.5" /> ~{w.estimatedCalories} kcal
                    </div>
                    <div className="text-[#9BB3A4] flex items-center gap-1 justify-end">
                      <Clock className="w-3 h-3" /> {w.durationMinutes} min
                    </div>
                  </div>
                </div>

                <div className="space-y-1">
                  {(w.exercises || []).slice(0, 3).map((ex: any, i: number) => (
                    <div key={i} className="text-xs text-[#9BB3A4] flex justify-between">
                      <span>• {ex.name}</span>
                      <span className="text-white">
                        {ex.sets}×{ex.reps} {ex.weightKg ? `@ ${ex.weightKg}kg` : '(BW)'}
                      </span>
                    </div>
                  ))}
                  {(w.exercises?.length || 0) > 3 && (
                    <div className="text-[11px] text-[#34D399]">
                      +{w.exercises.length - 3} more exercise(s)
                    </div>
                  )}
                </div>

                {w.tags?.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {w.tags.map((tag: string, i: number) => (
                      <span
                        key={i}
                        className="px-2 py-0.5 rounded-md bg-[#0D1712] border border-[#233B2E] text-[10px] text-[#9BB3A4]"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}

                <div className="pt-2 border-t border-[#233B2E] flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setDetailItem(w)}
                    className="ft-btn-secondary text-xs px-3 min-h-[38px]"
                  >
                    <Eye className="w-3.5 h-3.5" /> Detail
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(w)}
                    className="ft-btn-secondary text-xs px-3 min-h-[38px]"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(w)}
                    className="ft-btn-danger text-xs px-3 min-h-[38px]"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add / Edit Workout Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Workout' : 'Log New Workout'}
        subtitle="Calorie burn is estimated via MET formula based on your weight, duration & intensity"
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#9BB3A4] mb-1">Workout Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Upper Body Push"
                className="ft-input"
                required
              />
            </div>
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
              <label className="block text-xs text-[#9BB3A4] mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="ft-input"
              >
                {WORKOUT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs text-[#9BB3A4] mb-1">Duration (min)</label>
                <input
                  type="number"
                  min={1}
                  max={600}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  className="ft-input"
                  required
                />
              </div>
              <div>
                <label className="block text-xs text-[#9BB3A4] mb-1">Intensity</label>
                <select
                  value={intensity}
                  onChange={(e) => setIntensity(e.target.value as any)}
                  className="ft-input"
                >
                  <option value="low">Low</option>
                  <option value="moderate">Moderate</option>
                  <option value="vigorous">Vigorous</option>
                </select>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-[#34D399]">Exercises</label>
              <button
                type="button"
                onClick={() =>
                  setExercises((prev) => [...prev, { name: '', sets: 3, reps: 10, weightKg: 0 }])
                }
                className="text-xs text-[#34D399] hover:underline"
              >
                + Add Exercise Row
              </button>
            </div>
            {exercises.map((ex, idx) => (
              <div
                key={idx}
                className="p-3 rounded-xl bg-[#0D1712] border border-[#233B2E] grid grid-cols-12 gap-2 items-end"
              >
                <div className="col-span-12 sm:col-span-5">
                  <label className="block text-[10px] text-[#9BB3A4] mb-1">Exercise Name</label>
                  <input
                    type="text"
                    list="catalog-exercises"
                    value={ex.name}
                    onChange={(e) => {
                      const copy = [...exercises];
                      copy[idx] = { ...copy[idx], name: e.target.value };
                      setExercises(copy);
                    }}
                    placeholder="Select or type exercise"
                    className="ft-input text-xs"
                    required
                  />
                </div>
                <div className="col-span-4 sm:col-span-2">
                  <label className="block text-[10px] text-[#9BB3A4] mb-1">Sets</label>
                  <input
                    type="number"
                    min={1}
                    value={ex.sets}
                    onChange={(e) => {
                      const copy = [...exercises];
                      copy[idx] = { ...copy[idx], sets: Number(e.target.value) };
                      setExercises(copy);
                    }}
                    className="ft-input text-xs"
                  />
                </div>
                <div className="col-span-4 sm:col-span-2">
                  <label className="block text-[10px] text-[#9BB3A4] mb-1">Reps</label>
                  <input
                    type="number"
                    min={1}
                    value={ex.reps}
                    onChange={(e) => {
                      const copy = [...exercises];
                      copy[idx] = { ...copy[idx], reps: Number(e.target.value) };
                      setExercises(copy);
                    }}
                    className="ft-input text-xs"
                  />
                </div>
                <div className="col-span-4 sm:col-span-2">
                  <label className="block text-[10px] text-[#9BB3A4] mb-1">Wt (kg)</label>
                  <input
                    type="number"
                    min={0}
                    step={0.5}
                    value={ex.weightKg}
                    onChange={(e) => {
                      const copy = [...exercises];
                      copy[idx] = { ...copy[idx], weightKg: Number(e.target.value) };
                      setExercises(copy);
                    }}
                    className="ft-input text-xs"
                  />
                </div>
                {exercises.length > 1 && (
                  <div className="col-span-12 sm:col-span-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => setExercises((prev) => prev.filter((_, i) => i !== idx))}
                      className="min-h-[38px] px-2 text-red-400 hover:text-red-300 text-xs"
                    >
                      ×
                    </button>
                  </div>
                )}
              </div>
            ))}
            <datalist id="catalog-exercises">
              {(snapshot?.exercises || []).map((ce) => (
                <option key={ce._id} value={ce.name} />
              ))}
            </datalist>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#9BB3A4] mb-1">Tags (comma separated)</label>
              <input
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="push, hypertrophy, home"
                className="ft-input"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9BB3A4] mb-1">Notes</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="How did the session feel?"
                className="ft-input"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setFormOpen(false)} className="ft-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="ft-btn-primary">
              {saving ? 'Saving...' : editing ? 'Update Workout' : 'Save Workout'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Detail Modal */}
      <Modal
        open={Boolean(detailItem)}
        onClose={() => setDetailItem(null)}
        title={detailItem?.title || 'Workout Details'}
        subtitle={detailItem ? `${detailItem.date} • ${detailItem.category}` : ''}
      >
        {detailItem && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-3 rounded-xl bg-[#0D1712] border border-[#233B2E]">
                <div className="text-xs text-[#9BB3A4]">Duration</div>
                <div className="font-bold">{detailItem.durationMinutes} min</div>
              </div>
              <div className="p-3 rounded-xl bg-[#0D1712] border border-[#233B2E]">
                <div className="text-xs text-[#9BB3A4]">Est. Burn (MET)</div>
                <div className="font-bold text-[#34D399]">~{detailItem.estimatedCalories} kcal</div>
              </div>
              <div className="p-3 rounded-xl bg-[#0D1712] border border-[#233B2E]">
                <div className="text-xs text-[#9BB3A4]">Intensity</div>
                <div className="font-bold capitalize">{detailItem.intensity}</div>
              </div>
            </div>
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase text-[#9BB3A4]">Exercises Logged</h4>
              {(detailItem.exercises || []).map((ex: any, idx: number) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl bg-[#0D1712] border border-[#233B2E] flex flex-wrap justify-between gap-1.5"
                >
                  <span className="font-medium">{ex.name}</span>
                  <span className="text-[#34D399]">
                    {ex.sets} sets × {ex.reps} reps @ {ex.weightKg} kg
                  </span>
                </div>
              ))}
            </div>
            {detailItem.notes && (
              <div className="p-3 rounded-xl bg-[#0D1712] border border-[#233B2E] text-xs text-[#9BB3A4]">
                Notes: {detailItem.notes}
              </div>
            )}
          </div>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Workout"
        recordName={deleteTarget?.title || ''}
        consequence="This removes the workout session and its estimated calorie burn from your reports."
        loading={saving}
      />
    </DashboardShell>
  );
};
