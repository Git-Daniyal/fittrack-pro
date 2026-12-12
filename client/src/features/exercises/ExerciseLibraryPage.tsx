import React, { useMemo, useState } from 'react';
import { Search, ShieldAlert, Download, RotateCcw, Crosshair } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { useAuth } from '../../stores/AuthContext';
import { Exercise3DViewer } from '../../components/3d/Exercise3DViewer';
import { AnatomyMuscleSelector3D, INTERACTIVE_MUSCLES } from '../../components/3d/AnatomyMuscleSelector3D';
import { useToast } from '../../components/ui/Toast';
import { DIFFICULTY_LEVELS, EQUIPMENT_TYPES, MUSCLE_GROUPS } from '@shared/constants/index';

export const ExerciseLibraryPage: React.FC = () => {
  const { snapshot } = useAuth();
  const { pushToast } = useToast();

  const exercises = snapshot?.exercises || [];
  const [search, setSearch] = useState('');
  const [muscle, setMuscle] = useState('all');
  const [equipment, setEquipment] = useState('all');
  const [difficulty, setDifficulty] = useState('all');
  const [selectedId, setSelectedId] = useState<string>('');
  const [caching, setCaching] = useState(false);
  const [showBodySelector, setShowBodySelector] = useState(true);

  const exerciseCountsByMuscle = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const m of INTERACTIVE_MUSCLES) {
      counts[m] = exercises.filter(
        (ex) => (ex.muscleGroups || []).includes(m) || (ex.secondaryMuscles || []).includes(m)
      ).length;
    }
    return counts;
  }, [exercises]);

  const filtered = useMemo(() => {
    const matches = exercises.filter((ex) => {
      if (muscle !== 'all') {
        const inPrimary = (ex.muscleGroups || []).includes(muscle);
        const inSecondary = (ex.secondaryMuscles || []).includes(muscle);
        if (!inPrimary && !inSecondary) return false;
      }
      if (equipment !== 'all' && ex.equipment !== equipment) return false;
      if (difficulty !== 'all' && ex.difficulty !== difficulty) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        if (
          !ex.name.toLowerCase().includes(q) &&
          !(ex.muscleGroups || []).some((m: string) => m.toLowerCase().includes(q)) &&
          !(ex.secondaryMuscles || []).some((m: string) => m.toLowerCase().includes(q)) &&
          !ex.equipment?.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });

    if (muscle !== 'all') {
      return [...matches].sort((a, b) => {
        const aPrimary = (a.muscleGroups || []).includes(muscle) ? 0 : 1;
        const bPrimary = (b.muscleGroups || []).includes(muscle) ? 0 : 1;
        return aPrimary - bPrimary;
      });
    }
    return matches;
  }, [exercises, search, muscle, equipment, difficulty]);

  const activeExercise = useMemo(() => {
    if (filtered.length === 0) return null;
    return filtered.find((e) => e._id === selectedId) || filtered[0];
  }, [filtered, selectedId]);

  const handleMuscleSelect = (nextMuscle: string) => {
    setMuscle(nextMuscle);
    setSelectedId('');
  };

  const resetFilters = () => {
    setSearch('');
    setMuscle('all');
    setEquipment('all');
    setDifficulty('all');
    setSelectedId('');
  };

  const cacheModelOffline = async (assetUrl: string) => {
    setCaching(true);
    try {
      if ('caches' in window) {
        const cache = await caches.open('fittrack-pro-models-v2');
        await cache.add(assetUrl);
        pushToast('3D model cached in browser for offline viewing!');
      } else {
        pushToast('Cache API not supported on this browser.', 'info');
      }
    } catch {
      pushToast('Unable to cache 3D asset right now.', 'error');
    } finally {
      setCaching(false);
    }
  };

  return (
    <DashboardShell title="3D Exercise Library">
      <div className="space-y-5">
        {/* Search, Dropdown Filters & 3D Body Map Toggle */}
        <div className="ft-card p-4 space-y-3 border border-[#233B2E]">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[#9BB3A4] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search exercise or muscle..."
                className="ft-input pl-10"
              />
            </div>
            <select
              value={muscle}
              onChange={(e) => handleMuscleSelect(e.target.value)}
              className="ft-input"
            >
              <option value="all">All Target Muscles</option>
              {MUSCLE_GROUPS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
            <select value={equipment} onChange={(e) => setEquipment(e.target.value)} className="ft-input">
              <option value="all">All Equipment</option>
              {EQUIPMENT_TYPES.map((eq) => (
                <option key={eq} value={eq}>
                  {eq}
                </option>
              ))}
            </select>
            <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)} className="ft-input">
              <option value="all">All Difficulties</option>
              {DIFFICULTY_LEVELS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#233B2E]/60">
            <div className="flex items-center gap-2 text-xs text-[#9BB3A4]">
              <span>
                Showing <strong className="text-[#F4F7F5]">{filtered.length}</strong> exercise
                {filtered.length === 1 ? '' : 's'}
                {muscle !== 'all' && (
                  <>
                    {' '}
                    for <strong className="text-[#ff7a45]">{muscle}</strong>
                  </>
                )}
              </span>
              {(muscle !== 'all' || equipment !== 'all' || difficulty !== 'all' || search) && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="px-2 py-0.5 rounded bg-[#1A2C22] hover:bg-[#233B2E] text-[11px] text-[#34D399] flex items-center gap-1 transition"
                >
                  <RotateCcw className="w-3 h-3" /> Reset
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => setShowBodySelector((v) => !v)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-1.5 transition ${
                showBodySelector
                  ? 'bg-[#f05824]/20 border-[#f05824]/50 text-[#ff8e63]'
                  : 'bg-[#14231B] border-[#233B2E] text-[#9BB3A4] hover:text-white'
              }`}
            >
              <Crosshair className="w-3.5 h-3.5" />
              {showBodySelector ? 'Hide 3D Muscle Selector' : 'Show 3D Muscle Selector'}
            </button>
          </div>
        </div>

        <div className="grid lg:grid-cols-12 gap-5 items-start">
          {/* Left Column: Clickable 3D Anatomical Muscle Selector + Exercise List */}
          <div className="lg:col-span-5 space-y-4">
            {showBodySelector && (
              <AnatomyMuscleSelector3D
                selectedMuscle={muscle}
                onSelectMuscle={handleMuscleSelect}
                exerciseCounts={exerciseCountsByMuscle}
                compact
              />
            )}

            <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
              {filtered.length === 0 ? (
                <div className="ft-card p-6 text-center space-y-3.5 border-dashed border-[#2E9D63]/40 bg-[#101F17]/80">
                  <div className="w-12 h-12 mx-auto rounded-2xl bg-[#2E9D63]/20 border border-[#34D399]/40 flex items-center justify-center">
                    <Search className="w-6 h-6 text-[#34D399]" />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm text-[#F4F7F5]">Koi Exercise Nahi Mili</h3>
                    <p className="text-xs text-[#9BB3A4] mt-1 max-w-xs mx-auto leading-relaxed">
                      Is search ya filter ke mutabiq koi exercise available nahi hai. Right side par athlete neutral straight posture mein khara hai.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="ft-btn-primary text-xs px-3.5 py-2 mx-auto"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Filters Reset Karein (Show All)
                  </button>
                </div>
              ) : (
                filtered.map((ex) => {
                  const isSecondaryOnly =
                    muscle !== 'all' &&
                    !(ex.muscleGroups || []).includes(muscle) &&
                    (ex.secondaryMuscles || []).includes(muscle);
                  return (
                    <button
                      key={ex._id}
                      type="button"
                      onClick={() => setSelectedId(ex._id)}
                      className={`w-full text-left p-4 rounded-[16px] border transition ${
                        activeExercise?._id === ex._id
                          ? 'bg-[#1A2C22] border-[#34D399] shadow-[0_0_15px_rgba(52,211,153,0.15)]'
                          : 'bg-[#14231B] border-[#233B2E] hover:bg-[#1A2C22]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-sm">{ex.name}</span>
                        <div className="flex items-center gap-1.5">
                          {isSecondaryOnly && (
                            <span className="px-2 py-0.5 rounded bg-[#f05824]/15 text-[10px] text-[#ff8e63] font-medium">
                              Secondary
                            </span>
                          )}
                          <span className="px-2 py-0.5 rounded bg-[#0D1712] text-[11px] text-[#34D399] capitalize">
                            {ex.difficulty}
                          </span>
                        </div>
                      </div>
                      <div className="text-xs text-[#9BB3A4] mt-1">
                        {(ex.muscleGroups || []).join(', ')} • {ex.equipment} • {ex.metValue} MET
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Column: 3D Exercise Viewer & Biomechanics Panel */}
          <div className="lg:col-span-7 space-y-4">
            {activeExercise ? (
              <>
                <Exercise3DViewer
                  assetUrl={activeExercise.assetUrl}
                  animationKey={activeExercise.animationKey}
                  exerciseName={activeExercise.name}
                  equipment={activeExercise.equipment}
                  posterLabel={activeExercise.posterLabel}
                />

                <div className="ft-card p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-display font-bold">{activeExercise.name}</h2>
                      <p className="text-xs text-[#9BB3A4]">
                        Primary:{' '}
                        <span className="text-[#ff8e63] font-semibold">
                          {(activeExercise.muscleGroups || []).join(', ')}
                        </span>
                        {(activeExercise.secondaryMuscles || []).length > 0 && (
                          <> • Secondary: {(activeExercise.secondaryMuscles || []).join(', ')}</>
                        )}{' '}
                        • Equipment: {activeExercise.equipment}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={caching}
                      onClick={() => cacheModelOffline(activeExercise.assetUrl)}
                      className="ft-btn-secondary text-xs"
                    >
                      <Download className="w-3.5 h-3.5 text-[#34D399]" />
                      {caching ? 'Caching...' : 'Cache 3D Offline'}
                    </button>
                  </div>

                  <div>
                    <h3 className="text-xs font-bold uppercase text-[#34D399] mb-2">
                      Setup &amp; Movement Cues
                    </h3>
                    <ol className="space-y-1.5 text-xs text-[#F4F7F5] list-decimal list-inside">
                      {(activeExercise.instructions || []).map((step: string, i: number) => (
                        <li key={i}>{step}</li>
                      ))}
                    </ol>
                  </div>

                  <div>
                    <h3 className="text-xs font-bold uppercase text-amber-400 mb-2 flex items-center gap-1.5">
                      <ShieldAlert className="w-4 h-4" /> Safety Cues &amp; Common Mistakes
                    </h3>
                    <ul className="space-y-1.5 text-xs text-[#C6D6CC] list-disc list-inside">
                      {(activeExercise.safetyCues || []).map((cue: string, i: number) => (
                        <li key={i}>{cue}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </>
            ) : (
              <>
                <Exercise3DViewer
                  assetUrl="/models/standing-idle.glb"
                  animationKey="standing_idle"
                  exerciseName="Neutral Straight Stance"
                  equipment="None (Straight Upright Posture)"
                  posterLabel="Athlete in neutral straight position (no exercise selected)."
                  isIdle={true}
                />

                <div className="ft-card p-5 space-y-3 border border-amber-500/30 bg-[#162019]/80">
                  <div className="flex items-center gap-2 text-amber-300 font-semibold text-sm">
                    <ShieldAlert className="w-4 h-4 text-amber-400" />
                    <h4>Neutral Straight Stance (Koi Exercise Match Nahi Hui)</h4>
                  </div>
                  <p className="text-xs text-[#C6D6CC] leading-relaxed">
                    Aapke current search query ya selected filters ke mutabiq koi exercise mojood nahi hai. Is liye 3D athlete bilkul seedha aur neutral stance mein khara hai (koi ajeeb ya incorrect movement nahi hogi).
                  </p>
                  <p className="text-xs text-[#9BB3A4]">
                    Kisi exercise ki full 3D demonstration dekhne ke liye filters reset karein ya doosra search term enter karein.
                  </p>
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="ft-btn-primary text-xs"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Filters Reset Karein
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </DashboardShell>
  );
};
