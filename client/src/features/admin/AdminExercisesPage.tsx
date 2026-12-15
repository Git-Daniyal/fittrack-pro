import React, { useEffect, useState } from 'react';
import { Plus, Upload, Edit3, Archive, Box, Sparkles } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { apiFetch } from '../../services/api';
import { Modal } from '../../components/ui/Modal';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { Exercise3DViewer } from '../../components/3d/Exercise3DViewer';
import { useToast } from '../../components/ui/Toast';
import {
  BUILTIN_ANIMATION_KEYS,
  DIFFICULTY_LEVELS,
  EQUIPMENT_TYPES,
  MUSCLE_GROUPS,
  WORKOUT_CATEGORIES,
} from '@shared/constants/index';

export const AdminExercisesPage: React.FC = () => {
  const { pushToast } = useToast();
  const [exercises, setExercises] = useState<any[]>([]);
  const [availableModels, setAvailableModels] = useState<Array<{ label: string; assetUrl: string }>>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<any | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [discoveredClips, setDiscoveredClips] = useState<string[]>([]);

  // Form fields
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Strength');
  const [muscleGroups, setMuscleGroups] = useState<string[]>(['Biceps']);
  const [equipment, setEquipment] = useState('Dumbbells');
  const [difficulty, setDifficulty] = useState<'beginner' | 'intermediate' | 'advanced'>('beginner');
  const [metValue, setMetValue] = useState(5.0);
  const [assetUrl, setAssetUrl] = useState('/models/dumbbell-bicep-curl.glb');
  const [animationKey, setAnimationKey] = useState('bicep_curl');
  const [instructionsText, setInstructionsText] = useState('');
  const [safetyText, setSafetyText] = useState('');
  const [mistakesText, setMistakesText] = useState('');

  const load = async () => {
    const [exRes, modRes] = await Promise.all([
      apiFetch<{ exercises: any[] }>('/admin/exercises'),
      apiFetch<{ models: any[] }>('/admin/exercises/available-models'),
    ]);
    setExercises(exRes.exercises || []);
    setAvailableModels(modRes.models || []);
  };

  useEffect(() => {
    load();
  }, []);

  const openAdd = () => {
    setEditing(null);
    setName('');
    setCategory('Strength');
    setMuscleGroups(['Chest']);
    setEquipment('Dumbbells');
    setDifficulty('beginner');
    setMetValue(5.0);
    setAssetUrl(availableModels[0]?.assetUrl || '/models/dumbbell-bicep-curl.glb');
    setAnimationKey('bicep_curl');
    setInstructionsText('Set your stance firmly.\nPerform smooth controlled reps.');
    setSafetyText('Maintain neutral spine and controlled breathing.');
    setMistakesText('Using momentum instead of muscle tension.');
    setDiscoveredClips([]);
    setFormOpen(true);
  };

  const openEdit = (ex: any) => {
    setEditing(ex);
    setName(ex.name);
    setCategory(ex.category);
    setMuscleGroups(ex.muscleGroups || ['Chest']);
    setEquipment(ex.equipment);
    setDifficulty(ex.difficulty);
    setMetValue(ex.metValue || 5.0);
    setAssetUrl(ex.assetUrl);
    setAnimationKey(ex.animationKey);
    setInstructionsText((ex.instructions || []).join('\n'));
    setSafetyText((ex.safetyCues || []).join('\n'));
    setMistakesText((ex.commonMistakes || []).join('\n'));
    setDiscoveredClips([]);
    setFormOpen(true);
  };

  const handleUpload3DModel = async (file: File | null) => {
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('modelFile', file);
      const res = await apiFetch<{ assetUrl: string; fileName: string }>(
        '/admin/exercises/upload-model',
        { method: 'POST', body: fd }
      );
      setAssetUrl(res.assetUrl);
      pushToast(`Uploaded 3D model "${res.fileName}"! Live preview updated.`);
      const modRes = await apiFetch<{ models: any[] }>('/admin/exercises/available-models');
      setAvailableModels(modRes.models || []);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : '3D model upload failed.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        category,
        muscleGroups: muscleGroups.length ? muscleGroups : ['Full Body'],
        equipment,
        difficulty,
        metValue: Number(metValue),
        assetUrl: assetUrl.trim(),
        animationKey: animationKey.trim(),
        instructions: instructionsText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        safetyCues: safetyText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        commonMistakes: mistakesText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        status: 'active',
      };

      if (editing) {
        await apiFetch(`/admin/exercises/${editing._id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        pushToast(`Updated exercise & 3D mapping for "${name}"!`);
      } else {
        await apiFetch('/admin/exercises', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        pushToast(`Added exercise "${name}" with 3D model!`);
      }
      setFormOpen(false);
      load();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Failed to save exercise.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = async () => {
    if (!archiveTarget) return;
    await apiFetch(`/admin/exercises/${archiveTarget._id}`, { method: 'DELETE' });
    setArchiveTarget(null);
    pushToast('Exercise archived.', 'info');
    load();
  };

  return (
    <DashboardShell title="Exercise Library & 3D Model Manager" isAdmin>
      <div className="space-y-5">
        <div className="ft-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-[#9BB3A4] flex items-center gap-2">
            <Box className="w-4 h-4 text-[#34D399]" />
            Swap any exercise&apos;s `.glb`/`.gltf` 3D model file or animation clip anytime in the future!
          </div>
          <button type="button" onClick={openAdd} className="ft-btn-primary text-xs shrink-0">
            <Plus className="w-4 h-4" /> Add Exercise / Upload 3D Model
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {exercises.map((ex) => (
            <div key={ex._id} className="ft-card p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-bold text-base">{ex.name}</h3>
                  <p className="text-xs text-[#9BB3A4]">
                    {(ex.muscleGroups || []).join(', ')} • {ex.equipment} • {ex.difficulty}
                  </p>
                </div>
                <span className="px-2 py-0.5 rounded bg-[#1A2C22] text-[10px] font-semibold text-[#34D399]">
                  {ex.status}
                </span>
              </div>

              <div className="p-3 rounded-xl bg-[#0D1712] border border-[#233B2E] text-xs space-y-1">
                <div>
                  <span className="text-[#9BB3A4]">3D Asset URL:</span>{' '}
                  <code className="text-[#34D399] break-all">{ex.assetUrl}</code>
                </div>
                <div>
                  <span className="text-[#9BB3A4]">Animation Key:</span>{' '}
                  <code className="text-white">{ex.animationKey}</code>
                </div>
              </div>

              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={() => openEdit(ex)}
                  className="ft-btn-primary text-xs px-3 min-h-[38px]"
                >
                  <Edit3 className="w-3.5 h-3.5" /> Edit / Change 3D Model
                </button>
                {ex.status === 'active' && (
                  <button
                    type="button"
                    onClick={() => setArchiveTarget(ex)}
                    className="ft-btn-danger text-xs px-3 min-h-[38px]"
                  >
                    <Archive className="w-3.5 h-3.5" /> Archive
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Add / Edit + Live 3D Swap Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit & Swap 3D Model: ${editing.name}` : 'Create Exercise with 3D Model'}
        subtitle="Upload custom .glb/.gltf files or pick from existing rigged models and preview live"
        maxWidthClass="max-w-4xl"
      >
        <form onSubmit={handleSave} className="grid lg:grid-cols-12 gap-5">
          <div className="lg:col-span-6 space-y-3">
            <div>
              <label className="block text-xs text-[#9BB3A4] mb-1">Exercise Name</label>
              <input value={name} onChange={(e) => setName(e.target.value)} className="ft-input" required />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs text-[#9BB3A4] mb-1">Category</label>
                <select value={category} onChange={(e) => setCategory(e.target.value)} className="ft-input">
                  {WORKOUT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#9BB3A4] mb-1">Equipment</label>
                <select value={equipment} onChange={(e) => setEquipment(e.target.value)} className="ft-input">
                  {EQUIPMENT_TYPES.map((eq) => (
                    <option key={eq} value={eq}>
                      {eq}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#9BB3A4] mb-1">Difficulty</label>
                <select value={difficulty} onChange={(e) => setDifficulty(e.target.value as any)} className="ft-input">
                  {DIFFICULTY_LEVELS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#9BB3A4] mb-1">MET Value</label>
                <input
                  type="number"
                  step="0.1"
                  value={metValue}
                  onChange={(e) => setMetValue(Number(e.target.value))}
                  className="ft-input"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#9BB3A4] mb-1">Target Muscle Group</label>
              <select
                value={muscleGroups[0] || 'Chest'}
                onChange={(e) => setMuscleGroups([e.target.value])}
                className="ft-input"
              >
                {MUSCLE_GROUPS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs text-[#9BB3A4] mb-1">Step-by-step Instructions (one per line)</label>
              <textarea
                rows={3}
                value={instructionsText}
                onChange={(e) => setInstructionsText(e.target.value)}
                className="ft-input text-xs"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs text-[#9BB3A4] mb-1">Safety Cues</label>
                <textarea
                  rows={2}
                  value={safetyText}
                  onChange={(e) => setSafetyText(e.target.value)}
                  className="ft-input text-xs"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9BB3A4] mb-1">Common Mistakes</label>
                <textarea
                  rows={2}
                  value={mistakesText}
                  onChange={(e) => setMistakesText(e.target.value)}
                  className="ft-input text-xs"
                />
              </div>
            </div>
          </div>

          {/* Right Column: 3D Upload, Model Picker, Animation Clip Mapper & Live Preview */}
          <div className="lg:col-span-6 space-y-3">
            <div className="p-3.5 rounded-xl bg-[#0D1712] border border-[#2E9D63]/40 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#34D399] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" /> 3D Model Swap &amp; Upload
                </span>
                <label className="ft-btn-secondary text-xs px-3 min-h-[36px] cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-[#34D399]" />
                  {uploading ? 'Uploading...' : 'Upload .glb / .gltf'}
                  <input
                    type="file"
                    accept=".glb,.gltf"
                    className="hidden"
                    onChange={(e) => handleUpload3DModel(e.target.files?.[0] || null)}
                  />
                </label>
              </div>

              <div>
                <label className="block text-[11px] text-[#9BB3A4] mb-1">Select Available Model</label>
                <select
                  value={availableModels.some((m) => m.assetUrl === assetUrl) ? assetUrl : 'custom'}
                  onChange={(e) => {
                    if (e.target.value !== 'custom') setAssetUrl(e.target.value);
                  }}
                  className="ft-input text-xs"
                >
                  {availableModels.map((m) => (
                    <option key={m.assetUrl} value={m.assetUrl}>
                      {m.label}
                    </option>
                  ))}
                  <option value="custom">Custom Asset URL</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-[#9BB3A4] mb-1">3D Asset URL</label>
                <input
                  value={assetUrl}
                  onChange={(e) => setAssetUrl(e.target.value)}
                  className="ft-input text-xs font-mono"
                  required
                />
              </div>

              <div>
                <label className="block text-[11px] text-[#9BB3A4] mb-1">
                  Animation Clip Key
                </label>
                <input
                  value={animationKey}
                  onChange={(e) => setAnimationKey(e.target.value)}
                  list="builtin-anim-keys"
                  className="ft-input text-xs font-mono"
                  required
                />
                <datalist id="builtin-anim-keys">
                  {BUILTIN_ANIMATION_KEYS.map((k) => (
                    <option key={k} value={k} />
                  ))}
                </datalist>
                {discoveredClips.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    <span className="text-[10px] text-[#9BB3A4]">Detected in GLB:</span>
                    {discoveredClips.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setAnimationKey(c)}
                        className="px-2 py-0.5 rounded bg-[#1A2C22] border border-[#2E9D63]/40 text-[10px] text-[#34D399]"
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <Exercise3DViewer
              assetUrl={assetUrl}
              animationKey={animationKey}
              exerciseName={name || '3D Preview'}
              equipment={equipment}
              compact
              onClipsDiscovered={setDiscoveredClips}
            />

            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setFormOpen(false)} className="ft-btn-secondary">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="ft-btn-primary">
                {saving ? 'Saving...' : editing ? 'Save Exercise & 3D Map' : 'Create Exercise'}
              </button>
            </div>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        onConfirm={handleArchive}
        title="Archive Exercise"
        recordName={archiveTarget?.name || ''}
        consequence="Hides this exercise from user browsing while keeping existing workout history intact."
        confirmLabel="Archive Exercise"
      />
    </DashboardShell>
  );
};
