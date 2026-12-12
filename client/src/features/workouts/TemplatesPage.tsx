import React, { useState } from 'react';
import { ClipboardList, Play, Clock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { useAuth } from '../../stores/AuthContext';
import { useToast } from '../../components/ui/Toast';
import { apiFetch } from '../../services/api';
import { performOfflineFirstMutation } from '../../offline/sync';

export const TemplatesPage: React.FC = () => {
  const { user, snapshot, isOnline, refreshSnapshot } = useAuth();
  const { pushToast } = useToast();
  const navigate = useNavigate();
  const [usingId, setUsingId] = useState<string | null>(null);

  const templates = snapshot?.workoutTemplates || [];

  const handleUseTemplate = async (tpl: any) => {
    if (!user) return;
    setUsingId(tpl._id);
    try {
      const today = new Date().toISOString().slice(0, 10);
      if (isOnline) {
        await apiFetch(`/workout-templates/${tpl._id}/use`, {
          method: 'POST',
          body: JSON.stringify({ date: today }),
        });
      } else {
        await performOfflineFirstMutation({
          userId: user.id,
          entityType: 'workout',
          action: 'create',
          payload: {
            title: tpl.title,
            date: today,
            category: tpl.category,
            durationMinutes: tpl.durationMinutes,
            intensity: 'moderate',
            tags: ['from-template', tpl.level],
            notes: `Created offline from template (${tpl.goal})`,
            exercises: tpl.exercises,
          },
          userWeightKg: user.profile?.weightKg,
        });
      }
      await refreshSnapshot();
      pushToast(`Workout "${tpl.title}" logged from template!`);
      navigate('/app/workouts');
    } finally {
      setUsingId(null);
    }
  };

  return (
    <DashboardShell title="Workout Templates">
      <div className="space-y-4">
        <div className="ft-card p-4 text-xs text-[#9BB3A4] flex items-center gap-2">
          <ClipboardList className="w-4 h-4 text-[#34D399]" />
          Saved templates are cached offline so you can start a workout without internet.
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {templates.map((tpl) => (
            <div key={tpl._id} className="ft-card p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="px-2.5 py-0.5 rounded-full bg-[#1A2C22] text-[#34D399] capitalize font-semibold">
                    {tpl.level}
                  </span>
                  <span className="text-[#9BB3A4] flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" /> {tpl.durationMinutes} min
                  </span>
                </div>
                <h3 className="font-bold text-base">{tpl.title}</h3>
                <p className="text-xs text-[#9BB3A4]">{tpl.goal}</p>
                <div className="pt-2 space-y-1">
                  {(tpl.exercises || []).map((ex: any, i: number) => (
                    <div key={i} className="text-xs text-[#F4F7F5] flex justify-between">
                      <span>• {ex.name}</span>
                      <span className="text-[#9BB3A4]">
                        {ex.sets}×{ex.reps}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              <button
                type="button"
                disabled={usingId === tpl._id}
                onClick={() => handleUseTemplate(tpl)}
                className="ft-btn-primary w-full text-xs"
              >
                <Play className="w-4 h-4" />
                {usingId === tpl._id ? 'Starting...' : 'Use Template to Log Workout'}
              </button>
            </div>
          ))}
        </div>
      </div>
    </DashboardShell>
  );
};
