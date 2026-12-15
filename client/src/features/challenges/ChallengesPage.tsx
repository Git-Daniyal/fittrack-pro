import React, { useEffect, useState } from 'react';
import { Trophy, CheckCircle2 } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { apiFetch } from '../../services/api';
import { useAuth } from '../../stores/AuthContext';
import { useToast } from '../../components/ui/Toast';

export const ChallengesPage: React.FC = () => {
  const { isOnline } = useAuth();
  const { pushToast } = useToast();
  const [challenges, setChallenges] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    if (!isOnline) {
      setLoading(false);
      return;
    }
    try {
      const res = await apiFetch<{ challenges: any[] }>('/challenges');
      setChallenges(res.challenges || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [isOnline]);

  const joinChallenge = async (id: string) => {
    await apiFetch(`/challenges/${id}/join`, { method: 'POST' });
    pushToast('Joined personal challenge!');
    load();
  };

  const updateProgress = async (id: string, val: number) => {
    await apiFetch(`/challenges/${id}/progress`, {
      method: 'PATCH',
      body: JSON.stringify({ currentProgress: val }),
    });
    pushToast('Challenge progress updated!');
    load();
  };

  return (
    <DashboardShell title="Personal Challenges">
      <div className="space-y-4">
        <div className="ft-card p-4 text-xs text-[#9BB3A4]">
          Self-paced fitness challenges only—no social leaderboards, public feeds, or rankings.
        </div>

        {!isOnline ? (
          <div className="ft-card p-6 text-sm text-[#9BB3A4]">
            Reconnect to join or update platform challenges.
          </div>
        ) : loading ? (
          <div className="ft-card p-6 text-sm text-[#9BB3A4]">Loading challenges...</div>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {challenges.map((ch) => {
              const pct = Math.min(100, Math.round((ch.myProgress / ch.targetValue) * 100));
              return (
                <div key={ch._id} className="ft-card p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-base flex items-center gap-2">
                        <Trophy className="w-4 h-4 text-[#34D399]" /> {ch.title}
                      </h3>
                      <p className="text-xs text-[#9BB3A4] mt-1">{ch.description}</p>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-[#1A2C22] text-[11px] text-[#34D399]">
                      {ch.startDate} → {ch.endDate}
                    </span>
                  </div>

                  <ul className="text-xs text-[#9BB3A4] space-y-1">
                    {(ch.rules || []).map((r: string, i: number) => (
                      <li key={i}>• {r}</li>
                    ))}
                  </ul>

                  {ch.joined ? (
                    <div className="space-y-2 pt-2 border-t border-[#233B2E]">
                      <div className="flex justify-between text-xs">
                        <span>
                          My Progress: <strong>{ch.myProgress}</strong> / {ch.targetValue} {ch.unit}
                        </span>
                        <span className="text-[#34D399] font-bold">{pct}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-[#0D1712] overflow-hidden">
                        <div className="h-full bg-[#2E9D63]" style={{ width: `${pct}%` }} />
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => updateProgress(ch._id, ch.myProgress + 1)}
                          className="ft-btn-secondary text-xs px-3 min-h-[38px]"
                        >
                          +1 {ch.unit}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => joinChallenge(ch._id)}
                      className="ft-btn-primary w-full text-xs"
                    >
                      <CheckCircle2 className="w-4 h-4" /> Join Personal Challenge
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </DashboardShell>
  );
};
