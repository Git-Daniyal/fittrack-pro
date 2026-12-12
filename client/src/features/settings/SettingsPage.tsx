import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Save, ShieldAlert } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { useAuth } from '../../stores/AuthContext';
import { useI18n } from '../../stores/I18nContext';
import { apiFetch } from '../../services/api';
import { useToast } from '../../components/ui/Toast';
import { ConfirmModal } from '../../components/ui/ConfirmModal';

export const SettingsPage: React.FC = () => {
  const { user, setUser, logout, isOnline } = useAuth();
  const { setLang } = useI18n();
  const { pushToast } = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState(user?.name || '');
  const [age, setAge] = useState(user?.profile?.age || 25);
  const [sex, setSex] = useState<'male' | 'female' | 'other'>(user?.profile?.sex || 'male');
  const [heightCm, setHeightCm] = useState(user?.profile?.heightCm || 172);
  const [weightKg, setWeightKg] = useState(user?.profile?.weightKg || 72);
  const [city, setCity] = useState(user?.profile?.city || 'Karachi');
  const [calTarget, setCalTarget] = useState(user?.profile?.dailyCalorieTarget || 2100);
  const [waterTarget, setWaterTarget] = useState(user?.profile?.dailyWaterTargetMl || 2500);
  const [sleepTarget, setSleepTarget] = useState(user?.profile?.dailySleepTargetHours || 7.5);
  const [language, setLanguage] = useState<'en' | 'ur'>(user?.preferences?.language || 'en');
  const [units, setUnits] = useState<'metric' | 'imperial'>(user?.preferences?.units || 'metric');
  const [reducedMotion, setReducedMotion] = useState(
    Boolean(user?.preferences?.reducedMotion)
  );
  const [saving, setSaving] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOnline) {
      pushToast('Profile settings save requires internet connection.', 'error');
      return;
    }
    setSaving(true);
    try {
      const res = await apiFetch<{ user: any }>('/users/me', {
        method: 'PATCH',
        body: JSON.stringify({
          name: name.trim(),
          profile: {
            age: Number(age),
            sex,
            heightCm: Number(heightCm),
            weightKg: Number(weightKg),
            city: city.trim(),
            dailyCalorieTarget: Number(calTarget),
            dailyWaterTargetMl: Number(waterTarget),
            dailySleepTargetHours: Number(sleepTarget),
          },
          preferences: {
            language,
            units,
            reducedMotion,
          },
        }),
      });
      setUser({
        ...user!,
        name: res.user.name,
        profile: res.user.profile,
        preferences: res.user.preferences,
      });
      setLang(language);
      pushToast('Profile & preferences updated!');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    await apiFetch('/users/me/account', { method: 'DELETE' });
    await logout();
    navigate('/');
    pushToast('Your account and personal records were permanently deleted.', 'info');
  };

  return (
    <DashboardShell title="Settings & Profile">
      <form onSubmit={handleSave} className="space-y-5 max-w-3xl">
        <div className="ft-card p-5 space-y-4">
          <h2 className="text-base font-bold">Personal Profile &amp; Daily Targets</h2>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#9BB3A4] mb-1">Full Name</label>
              <input value={name} onChange={(e) => setName(e.target.value)} className="ft-input" required />
            </div>
            <div>
              <label className="block text-xs text-[#9BB3A4] mb-1">City</label>
              <input value={city} onChange={(e) => setCity(e.target.value)} className="ft-input" />
            </div>
            <div>
              <label className="block text-xs text-[#9BB3A4] mb-1">Age</label>
              <input type="number" value={age} onChange={(e) => setAge(Number(e.target.value))} className="ft-input" />
            </div>
            <div>
              <label className="block text-xs text-[#9BB3A4] mb-1">Sex (for BMI/BF formula)</label>
              <select value={sex} onChange={(e) => setSex(e.target.value as any)} className="ft-input">
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#9BB3A4] mb-1">Height (cm)</label>
              <input type="number" value={heightCm} onChange={(e) => setHeightCm(Number(e.target.value))} className="ft-input" />
            </div>
            <div>
              <label className="block text-xs text-[#9BB3A4] mb-1">Current Weight (kg)</label>
              <input type="number" step="0.1" value={weightKg} onChange={(e) => setWeightKg(Number(e.target.value))} className="ft-input" />
            </div>
            <div>
              <label className="block text-xs text-[#9BB3A4] mb-1">Daily Calorie Target</label>
              <input type="number" value={calTarget} onChange={(e) => setCalTarget(Number(e.target.value))} className="ft-input" />
            </div>
            <div>
              <label className="block text-xs text-[#9BB3A4] mb-1">Daily Water Target (ml)</label>
              <input type="number" value={waterTarget} onChange={(e) => setWaterTarget(Number(e.target.value))} className="ft-input" />
            </div>
            <div>
              <label className="block text-xs text-[#9BB3A4] mb-1">Daily Sleep Target (hrs)</label>
              <input type="number" step="0.5" value={sleepTarget} onChange={(e) => setSleepTarget(Number(e.target.value))} className="ft-input" />
            </div>
          </div>
        </div>

        <div className="ft-card p-5 space-y-4">
          <h2 className="text-base font-bold">Language, Units &amp; Accessibility</h2>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#9BB3A4] mb-1">Interface Language (English / Urdu)</label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as 'en' | 'ur')}
                className="ft-input"
              >
                <option value="en">English</option>
                <option value="ur">Urdu / اردو Navigation</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#9BB3A4] mb-1">Measurement Units</label>
              <select
                value={units}
                onChange={(e) => setUnits(e.target.value as 'metric' | 'imperial')}
                className="ft-input"
              >
                <option value="metric">Metric (kg / cm / ml)</option>
                <option value="imperial">Imperial (lbs / in)</option>
              </select>
            </div>
          </div>

          <label className="flex items-center gap-3 p-3 rounded-xl bg-[#0D1712] border border-[#233B2E] cursor-pointer text-xs">
            <input
              type="checkbox"
              checked={reducedMotion}
              onChange={(e) => setReducedMotion(e.target.checked)}
              className="w-4 h-4 accent-[#2E9D63]"
            />
            <span>
              Enable Reduced Motion Mode (pauses non-essential UI &amp; 3D auto-motion)
            </span>
          </label>

          <button type="submit" disabled={saving} className="ft-btn-primary">
            <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>

        <div className="ft-card p-5 space-y-3 border-red-500/30">
          <div className="flex items-center gap-2 text-red-300 font-bold text-sm">
            <ShieldAlert className="w-4 h-4" /> Privacy &amp; Data Deletion
          </div>
          <p className="text-xs text-[#9BB3A4]">
            Your workouts, nutrition logs, progress, and chat sessions are strictly private and enforced
            by server-side user ownership checks. Browser offline storage is temporary—always sync online.
          </p>
          {user?.role === 'user' && (
            <button
              type="button"
              onClick={() => setDeleteOpen(true)}
              className="ft-btn-danger text-xs"
            >
              Delete My Account &amp; Data
            </button>
          )}
        </div>
      </form>

      <ConfirmModal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDeleteAccount}
        title="Permanently Delete Account"
        recordName={user?.email || ''}
        consequence="Permanently deletes your account and all workouts, meals, progress, water, and sleep logs."
      />
    </DashboardShell>
  );
};
