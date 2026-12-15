import React, { useEffect, useState } from 'react';
import {
  Plus,
  Send,
  ShieldCheck,
  Database,
  HardDriveDownload,
  RotateCcw,
  Settings,
  Trophy,
  MessageSquare,
} from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { apiFetch } from '../../services/api';
import { useToast } from '../../components/ui/Toast';
import { Modal } from '../../components/ui/Modal';

export const AdminTemplatesPage: React.FC = () => {
  const { pushToast } = useToast();
  const [workoutTemplates, setWorkoutTemplates] = useState<any[]>([]);
  const [dietTemplates, setDietTemplates] = useState<any[]>([]);
  const [open, setOpen] = useState<'workout' | 'diet' | null>(null);
  const [title, setTitle] = useState('');
  const [goal, setGoal] = useState('');
  const [level, setLevel] = useState('beginner');
  const [durationMinutes, setDurationMinutes] = useState(40);
  const [calories, setCalories] = useState(2000);

  const load = async () => {
    const res = await apiFetch<{ workoutTemplates: any[]; dietTemplates: any[] }>('/admin/templates');
    setWorkoutTemplates(res.workoutTemplates || []);
    setDietTemplates(res.dietTemplates || []);
  };

  useEffect(() => {
    load();
  }, []);

  const saveWorkoutTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/admin/templates/workout', {
      method: 'POST',
      body: JSON.stringify({
        title,
        goal,
        level,
        category: 'Full Body',
        durationMinutes: Number(durationMinutes),
        exercises: [{ name: 'Standard Push-Up', sets: 3, reps: 12, weightKg: 0 }],
      }),
    });
    setOpen(null);
    setTitle('');
    setGoal('');
    pushToast('Workout template created!');
    load();
  };

  const saveDietTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/admin/templates/diet', {
      method: 'POST',
      body: JSON.stringify({
        title,
        goal,
        targets: { calories: Number(calories), protein: 130, carbs: 210, fat: 65 },
        meals: [
          {
            mealType: 'breakfast',
            name: 'Boiled Eggs + Whole Wheat Roti',
            servingLabel: '2 eggs + 1 roti',
            quantityGrams: 145,
            calories: 265,
            protein: 16.3,
            carbs: 23.1,
            fat: 11.3,
          },
        ],
      }),
    });
    setOpen(null);
    setTitle('');
    setGoal('');
    pushToast('Diet plan template created!');
    load();
  };

  return (
    <DashboardShell title="Workout & Diet Templates (Admin)" isAdmin>
      <div className="space-y-6">
        <div className="flex flex-wrap gap-2.5">
          <button type="button" onClick={() => setOpen('workout')} className="ft-btn-primary text-xs">
            <Plus className="w-4 h-4" /> Create Workout Template
          </button>
          <button type="button" onClick={() => setOpen('diet')} className="ft-btn-secondary text-xs">
            <Plus className="w-4 h-4 text-[#34D399]" /> Create Diet Template
          </button>
        </div>

        <div className="grid lg:grid-cols-2 gap-5">
          <div className="ft-card p-5 space-y-3">
            <h2 className="font-bold text-sm text-[#34D399]">Workout Templates ({workoutTemplates.length})</h2>
            {workoutTemplates.map((w) => (
              <div key={w._id} className="p-3 rounded-xl bg-[#0D1712] border border-[#233B2E] text-xs">
                <div className="font-bold">{w.title}</div>
                <div className="text-[#9BB3A4]">{w.goal} • {w.level} • {w.durationMinutes} min</div>
              </div>
            ))}
          </div>

          <div className="ft-card p-5 space-y-3">
            <h2 className="font-bold text-sm text-[#34D399]">Diet Plan Templates ({dietTemplates.length})</h2>
            {dietTemplates.map((d) => (
              <div key={d._id} className="p-3 rounded-xl bg-[#0D1712] border border-[#233B2E] text-xs">
                <div className="font-bold">{d.title}</div>
                <div className="text-[#9BB3A4]">{d.goal} • {d.targets?.calories} kcal target</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <Modal
        open={Boolean(open)}
        onClose={() => setOpen(null)}
        title={open === 'workout' ? 'New Workout Template' : 'New Diet Template'}
      >
        <form onSubmit={open === 'workout' ? saveWorkoutTemplate : saveDietTemplate} className="space-y-3">
          <div>
            <label className="block text-xs text-[#9BB3A4] mb-1">Title</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} className="ft-input" required />
          </div>
          <div>
            <label className="block text-xs text-[#9BB3A4] mb-1">Goal Summary</label>
            <input value={goal} onChange={(e) => setGoal(e.target.value)} className="ft-input" required />
          </div>
          {open === 'workout' ? (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#9BB3A4] mb-1">Level</label>
                <select value={level} onChange={(e) => setLevel(e.target.value)} className="ft-input">
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#9BB3A4] mb-1">Duration (min)</label>
                <input type="number" value={durationMinutes} onChange={(e) => setDurationMinutes(Number(e.target.value))} className="ft-input" />
              </div>
            </div>
          ) : (
            <div>
              <label className="block text-xs text-[#9BB3A4] mb-1">Daily Calorie Target</label>
              <input type="number" value={calories} onChange={(e) => setCalories(Number(e.target.value))} className="ft-input" />
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOpen(null)} className="ft-btn-secondary">Cancel</button>
            <button type="submit" className="ft-btn-primary">Create Template</button>
          </div>
        </form>
      </Modal>
    </DashboardShell>
  );
};

export const AdminChallengesPage: React.FC = () => {
  const { pushToast } = useToast();
  const [challenges, setChallenges] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [targetValue, setTargetValue] = useState(10);
  const [unit, setUnit] = useState('workouts');

  const load = async () => {
    const res = await apiFetch<{ challenges: any[] }>('/admin/challenges');
    setChallenges(res.challenges || []);
  };

  useEffect(() => {
    load();
  }, []);

  const createChallenge = async (e: React.FormEvent) => {
    e.preventDefault();
    const start = new Date().toISOString().slice(0, 10);
    const endD = new Date();
    endD.setDate(endD.getDate() + 14);
    await apiFetch('/admin/challenges', {
      method: 'POST',
      body: JSON.stringify({
        title,
        description,
        rules: ['Individual progress tracking only (no social leaderboard)'],
        startDate: start,
        endDate: endD.toISOString().slice(0, 10),
        metric: 'workouts',
        targetValue: Number(targetValue),
        unit,
        status: 'active',
      }),
    });
    setOpen(false);
    setTitle('');
    setDescription('');
    pushToast('Personal challenge created!');
    load();
  };

  return (
    <DashboardShell title="Challenges (No Social Feed)" isAdmin>
      <div className="space-y-4">
        <div className="ft-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-[#9BB3A4] flex items-center gap-2">
            <Trophy className="w-4 h-4 text-[#34D399]" /> Manage private goal challenges without social rankings.
          </p>
          <button type="button" onClick={() => setOpen(true)} className="ft-btn-primary text-xs">
            <Plus className="w-4 h-4" /> New Challenge
          </button>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          {challenges.map((c) => (
            <div key={c._id} className="ft-card p-5 space-y-2 text-xs">
              <div className="font-bold text-base">{c.title}</div>
              <p className="text-[#9BB3A4]">{c.description}</p>
              <div className="text-[#34D399]">
                Target: {c.targetValue} {c.unit} • {c.startDate} to {c.endDate} •{' '}
                {c.participants?.length || 0} participant(s)
              </div>
            </div>
          ))}
        </div>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Create Personal Challenge">
        <form onSubmit={createChallenge} className="space-y-3">
          <div>
            <label className="block text-xs text-[#9BB3A4] mb-1">Title</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} className="ft-input" required />
          </div>
          <div>
            <label className="block text-xs text-[#9BB3A4] mb-1">Description</label>
            <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className="ft-input" required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#9BB3A4] mb-1">Target Value</label>
              <input type="number" value={targetValue} onChange={(e) => setTargetValue(Number(e.target.value))} className="ft-input" />
            </div>
            <div>
              <label className="block text-xs text-[#9BB3A4] mb-1">Unit</label>
              <input value={unit} onChange={(e) => setUnit(e.target.value)} className="ft-input" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOpen(false)} className="ft-btn-secondary">Cancel</button>
            <button type="submit" className="ft-btn-primary">Create</button>
          </div>
        </form>
      </Modal>
    </DashboardShell>
  );
};

export const AdminNotificationsPage: React.FC = () => {
  const { pushToast } = useToast();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);

  const sendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      const res = await apiFetch<{ sentCount: number }>('/admin/notifications/broadcast', {
        method: 'POST',
        body: JSON.stringify({ title, body }),
      });
      setTitle('');
      setBody('');
      pushToast(`Announcement broadcast to ${res.sentCount} active user(s)!`);
    } finally {
      setSending(false);
    }
  };

  return (
    <DashboardShell title="Announcements & Reminders (Admin)" isAdmin>
      <form onSubmit={sendBroadcast} className="ft-card p-6 space-y-4 max-w-xl">
        <h2 className="text-base font-bold">Broadcast Platform Announcement (Audited)</h2>
        <div>
          <label className="block text-xs text-[#9BB3A4] mb-1">Announcement Title</label>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. New Pakistani Dishes Added" className="ft-input" required />
        </div>
        <div>
          <label className="block text-xs text-[#9BB3A4] mb-1">Message Body</label>
          <textarea rows={4} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write message to all active users..." className="ft-input" required />
        </div>
        <button type="submit" disabled={sending} className="ft-btn-primary">
          <Send className="w-4 h-4" /> {sending ? 'Sending...' : 'Broadcast to All Users'}
        </button>
      </form>
    </DashboardShell>
  );
};

export const AdminReportsFeedbackPage: React.FC = () => {
  const { pushToast } = useToast();
  const [data, setData] = useState<any>(null);
  const [replyTarget, setReplyTarget] = useState<any | null>(null);
  const [replyText, setReplyText] = useState('');
  const [status, setStatus] = useState('resolved');

  const load = () => {
    apiFetch('/admin/reports').then(setData).catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const submitReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyTarget) return;
    await apiFetch(`/admin/feedback/${replyTarget._id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, adminReply: replyText }),
    });
    setReplyTarget(null);
    setReplyText('');
    pushToast('Support reply sent and user notified!');
    load();
  };

  return (
    <DashboardShell title="Platform Analytics & Support Tickets" isAdmin>
      <div className="space-y-6">
        {data && (
          <div className="grid md:grid-cols-3 gap-4">
            <div className="ft-card p-4 space-y-2">
              <h3 className="text-xs font-bold text-[#34D399] uppercase">Workouts by Category</h3>
              {(data.workoutCategories || []).map((c: any) => (
                <div key={c._id} className="flex justify-between text-xs">
                  <span>{c._id}</span>
                  <span>{c.count} ({c.totalMinutes} min)</span>
                </div>
              ))}
            </div>
            <div className="ft-card p-4 space-y-2">
              <h3 className="text-xs font-bold text-[#34D399] uppercase">Foods by Cuisine</h3>
              {(data.foodCuisines || []).map((c: any) => (
                <div key={c._id} className="flex justify-between text-xs">
                  <span>{c._id}</span>
                  <span>{c.count} dishes</span>
                </div>
              ))}
            </div>
            <div className="ft-card p-4 space-y-2">
              <h3 className="text-xs font-bold text-[#34D399] uppercase">Users by Primary Goal</h3>
              {(data.usersByGoal || []).map((g: any) => (
                <div key={g._id || 'none'} className="flex justify-between text-xs capitalize">
                  <span>{(g._id || 'unset').replace('_', ' ')}</span>
                  <span>{g.count}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="ft-card p-5 space-y-3">
          <h2 className="text-sm font-bold flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-[#34D399]" /> User Feedback &amp; Support Tickets
          </h2>
          {(data?.tickets || []).map((t: any) => (
            <div key={t._id} className="p-4 rounded-xl bg-[#0D1712] border border-[#233B2E] space-y-2 text-xs">
              <div className="flex justify-between items-start gap-2">
                <div>
                  <span className="font-bold text-sm">{t.subject}</span>
                  <div className="text-[#9BB3A4]">
                    From @{t.userId?.username || 'user'} • {t.category}
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded bg-[#1A2C22] text-[#34D399] capitalize">
                  {t.status}
                </span>
              </div>
              <p className="text-[#F4F7F5]">{t.message}</p>
              {t.adminReply && (
                <div className="p-2.5 rounded-lg bg-[#14231B] border border-[#2E9D63]/30">
                  <strong className="text-[#34D399]">Your Reply:</strong> {t.adminReply}
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  setReplyTarget(t);
                  setReplyText(t.adminReply || '');
                  setStatus('resolved');
                }}
                className="ft-btn-secondary text-xs px-3 min-h-[36px]"
              >
                Reply / Update Status
              </button>
            </div>
          ))}
        </div>
      </div>

      <Modal open={Boolean(replyTarget)} onClose={() => setReplyTarget(null)} title="Reply to Support Ticket">
        <form onSubmit={submitReply} className="space-y-3">
          <div>
            <label className="block text-xs text-[#9BB3A4] mb-1">Status</label>
            <select value={status} onChange={(e) => setStatus(e.target.value)} className="ft-input">
              <option value="in_review">In Review</option>
              <option value="resolved">Resolved</option>
              <option value="open">Open</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-[#9BB3A4] mb-1">Admin Reply</label>
            <textarea rows={3} value={replyText} onChange={(e) => setReplyText(e.target.value)} className="ft-input" required />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setReplyTarget(null)} className="ft-btn-secondary">Cancel</button>
            <button type="submit" className="ft-btn-primary">Send Reply</button>
          </div>
        </form>
      </Modal>
    </DashboardShell>
  );
};

export const AdminSiteControlPage: React.FC = () => {
  const { pushToast } = useToast();
  const [settings, setSettings] = useState<any>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiFetch<{ settings: any }>('/admin/site-settings')
      .then((res) => setSettings(res.settings))
      .catch(() => {});
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch<{ settings: any }>('/admin/site-settings', {
        method: 'PATCH',
        body: JSON.stringify(settings),
      });
      setSettings(res.settings);
      pushToast('Website controls saved! Public landing page updated.');
    } finally {
      setSaving(false);
    }
  };

  if (!settings) {
    return (
      <DashboardShell title="Website Control Settings" isAdmin>
        <div className="ft-card p-6 text-sm text-[#9BB3A4]">Loading website controls...</div>
      </DashboardShell>
    );
  }

  return (
    <DashboardShell title="Website Control Settings (Admin)" isAdmin>
      <form onSubmit={handleSave} className="ft-card p-6 space-y-4 max-w-2xl">
        <div className="flex items-center gap-2 font-bold text-base">
          <Settings className="w-5 h-5 text-[#34D399]" /> Public Landing &amp; Access Controls
        </div>
        <div>
          <label className="block text-xs text-[#9BB3A4] mb-1">Landing Hero Headline</label>
          <input
            value={settings.heroHeadline || ''}
            onChange={(e) => setSettings({ ...settings, heroHeadline: e.target.value })}
            className="ft-input"
          />
        </div>
        <div>
          <label className="block text-xs text-[#9BB3A4] mb-1">Landing Hero Subtitle</label>
          <textarea
            rows={2}
            value={settings.heroSubheadline || ''}
            onChange={(e) => setSettings({ ...settings, heroSubheadline: e.target.value })}
            className="ft-input"
          />
        </div>
        <div>
          <label className="block text-xs text-[#9BB3A4] mb-1">Top Announcement Banner Text</label>
          <input
            value={settings.announcementBanner || ''}
            onChange={(e) => setSettings({ ...settings, announcementBanner: e.target.value })}
            className="ft-input"
          />
        </div>

        <div className="space-y-2.5 text-xs">
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(settings.announcementEnabled)}
              onChange={(e) => setSettings({ ...settings, announcementEnabled: e.target.checked })}
              className="w-4 h-4 accent-[#2E9D63]"
            />
            Show announcement banner on public website
          </label>
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(settings.allowNewRegistrations)}
              onChange={(e) => setSettings({ ...settings, allowNewRegistrations: e.target.checked })}
              className="w-4 h-4 accent-[#2E9D63]"
            />
            Allow new user registrations
          </label>
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(settings.maintenanceMode)}
              onChange={(e) => setSettings({ ...settings, maintenanceMode: e.target.checked })}
              className="w-4 h-4 accent-[#2E9D63]"
            />
            Show maintenance notice banner
          </label>
        </div>

        {settings.maintenanceMode && (
          <div>
            <label className="block text-xs text-[#9BB3A4] mb-1">Maintenance Banner Message</label>
            <input
              value={settings.maintenanceBanner || ''}
              onChange={(e) => setSettings({ ...settings, maintenanceBanner: e.target.value })}
              placeholder="Scheduled maintenance window..."
              className="ft-input"
            />
          </div>
        )}

        <button type="submit" disabled={saving} className="ft-btn-primary">
          <ShieldCheck className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Website Controls'}
        </button>
      </form>
    </DashboardShell>
  );
};

export const AdminSystemHealthPage: React.FC = () => {
  const { pushToast } = useToast();
  const [health, setHealth] = useState<any>(null);
  const [runningBackup, setRunningBackup] = useState(false);
  const [testingRestore, setTestingRestore] = useState(false);

  const load = () => {
    apiFetch('/admin/system-health').then(setHealth).catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const runBackup = async () => {
    setRunningBackup(true);
    try {
      await apiFetch('/admin/backups/run', { method: 'POST' });
      pushToast('Encrypted AES-256-GCM backup archive created!');
      load();
    } finally {
      setRunningBackup(false);
    }
  };

  const runRestoreTest = async () => {
    setTestingRestore(true);
    try {
      const res = await apiFetch<{ backup: any }>('/admin/backups/restore-test', {
        method: 'POST',
      });
      pushToast(`Restore Test: ${res.backup.restoreTestStatus.toUpperCase()}`);
      load();
    } finally {
      setTestingRestore(false);
    }
  };

  return (
    <DashboardShell title="System Health, Backups & Audit Logs" isAdmin>
      <div className="space-y-6">
        <div className="grid sm:grid-cols-3 gap-4">
          <div className="ft-card p-5">
            <div className="text-xs text-[#9BB3A4]">API &amp; MongoDB</div>
            <div className="text-xl font-bold text-[#34D399] mt-1">
              {health?.dbConnected ? 'Connected & Healthy' : 'Checking...'}
            </div>
            <div className="text-xs text-[#9BB3A4] mt-1">DB: {health?.dbName || 'fittrack_pro'}</div>
          </div>
          <div className="ft-card p-5">
            <div className="text-xs text-[#9BB3A4]">Sync Operations Recorded</div>
            <div className="text-xl font-bold mt-1">{health?.syncSummary?.totalOperations ?? 0}</div>
            <div className="text-xs text-[#9BB3A4] mt-1">
              Recent conflicts/issues: {health?.syncSummary?.recentIssues?.length ?? 0}
            </div>
          </div>
          <div className="ft-card p-5 flex flex-col justify-between gap-2">
            <div className="text-xs text-[#9BB3A4]">Encrypted Backup Controls</div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={runBackup} disabled={runningBackup} className="ft-btn-primary text-xs px-3">
                <HardDriveDownload className="w-3.5 h-3.5" />
                {runningBackup ? 'Backing up...' : 'Run Backup'}
              </button>
              <button type="button" onClick={runRestoreTest} disabled={testingRestore} className="ft-btn-secondary text-xs px-3">
                <RotateCcw className="w-3.5 h-3.5 text-[#34D399]" />
                {testingRestore ? 'Testing...' : 'Restore Test'}
              </button>
            </div>
          </div>
        </div>

        {/* Backup History */}
        <div className="ft-card p-5 space-y-3">
          <h2 className="text-sm font-bold flex items-center gap-2">
            <Database className="w-4 h-4 text-[#34D399]" /> Encrypted Backup &amp; Restore Verification History
          </h2>
          {(health?.backups || []).map((b: any) => (
            <div key={b._id} className="p-3.5 rounded-xl bg-[#0D1712] border border-[#233B2E] text-xs space-y-1">
              <div className="flex flex-wrap justify-between gap-2">
                <span className="font-bold">{b.backupId}</span>
                <span className="text-[#34D399]">
                  Backup: {b.status} • Restore Test: {b.restoreTestStatus || 'not_run'}
                </span>
              </div>
              <div className="text-[#9BB3A4]">
                File: {b.location} • {(b.sizeBytes / 1024).toFixed(1)} KB • Collections: {b.collectionsCount} • Checksum: {b.checksum?.slice(0, 16)}…
              </div>
              {b.restoreTestDetails && (
                <div className="text-[#F4F7F5]">{b.restoreTestDetails}</div>
              )}
            </div>
          ))}
        </div>

        {/* Security Audit Log */}
        <div className="ft-card p-5 space-y-2.5">
          <h2 className="text-sm font-bold">Security &amp; Admin Audit Log (No Passwords/Tokens)</h2>
          <div className="max-h-72 overflow-y-auto space-y-1.5">
            {(health?.audits || []).map((a: any) => (
              <div key={a._id} className="p-2.5 rounded-lg bg-[#0D1712] border border-[#233B2E] flex flex-col sm:flex-row sm:justify-between gap-1 sm:gap-2 text-xs">
                <div>
                  <span className="text-[#34D399] font-semibold">{a.action}</span> → {a.target}
                </div>
                <span className="text-[#9BB3A4] shrink-0">
                  {a.actorId?.username || a.actorRole} • {new Date(a.timestamp).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </DashboardShell>
  );
};
