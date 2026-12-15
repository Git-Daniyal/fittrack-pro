import React, { useMemo, useState } from 'react';
import { Moon, Plus, Trash2, Star } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { useAuth } from '../../stores/AuthContext';
import { Modal } from '../../components/ui/Modal';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { SimpleBarChart } from '../../components/ui/MiniCharts';
import { useToast } from '../../components/ui/Toast';
import { performOfflineFirstMutation } from '../../offline/sync';

function computeHours(start: string, end: string): number {
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  if (Number.isNaN(sh) || Number.isNaN(eh)) return 7.5;
  let mins = eh * 60 + em - (sh * 60 + sm);
  if (mins <= 0) mins += 24 * 60;
  return Math.round((mins / 60) * 10) / 10;
}

export const SleepPage: React.FC = () => {
  const { user, snapshot, refreshSnapshot } = useAuth();
  const { pushToast } = useToast();

  const [formOpen, setFormOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [startTime, setStartTime] = useState('23:30');
  const [endTime, setEndTime] = useState('07:00');
  const [quality, setQuality] = useState(4);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const logs = snapshot?.sleepLogs || [];
  const durationPreview = computeHours(startTime, endTime);

  const avgHours = useMemo(() => {
    if (!logs.length) return 0;
    return Math.round((logs.reduce((s, l) => s + l.durationHours, 0) / logs.length) * 10) / 10;
  }, [logs]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      const res = await performOfflineFirstMutation({
        userId: user.id,
        entityType: 'sleepLog',
        action: 'create',
        payload: {
          date,
          startTime,
          endTime,
          durationHours: durationPreview,
          quality: Number(quality),
          notes: notes.trim(),
        },
      });
      await refreshSnapshot();
      setFormOpen(false);
      pushToast(res.queuedOffline ? 'Sleep saved offline (Pending Sync).' : 'Sleep logged!');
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
        entityType: 'sleepLog',
        action: 'delete',
        entityId: deleteTarget._id,
        version: deleteTarget.version || 1,
      });
      await refreshSnapshot();
      setDeleteTarget(null);
      pushToast('Sleep entry deleted.', 'info');
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardShell title="Sleep & Recovery Tracker">
      <div className="space-y-5">
        <div className="ft-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs text-[#9BB3A4]">Average Logged Sleep</p>
            <div className="text-2xl font-bold text-[#34D399] flex items-center gap-2 mt-0.5">
              <Moon className="w-5 h-5" /> {avgHours} hrs / night
              <span className="text-xs text-[#9BB3A4] font-normal">
                (Target: {user?.profile?.dailySleepTargetHours || 7.5} hrs)
              </span>
            </div>
          </div>
          <button type="button" onClick={() => setFormOpen(true)} className="ft-btn-primary">
            <Plus className="w-4 h-4" /> Log Sleep
          </button>
        </div>

        <SimpleBarChart
          title="Recent Sleep Duration (Hours)"
          unit="hrs"
          data={[...logs]
            .slice(0, 7)
            .reverse()
            .map((l) => ({ label: l.date.slice(5), value: l.durationHours }))}
        />

        <div className="space-y-2.5">
          {logs.map((l) => (
            <div
              key={l._id}
              className="ft-card p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
            >
              <div>
                <div className="font-bold text-sm">
                  {l.date} • <span className="text-[#34D399]">{l.durationHours} hrs</span>
                </div>
                <div className="text-[#9BB3A4] mt-0.5">
                  {l.startTime} → {l.endTime} • Quality {l.quality}/5
                  {l.notes ? ` • ${l.notes}` : ''}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDeleteTarget(l)}
                className="ft-btn-danger px-3 min-h-[38px]"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title="Log Sleep Session">
        <form onSubmit={handleSave} className="space-y-3.5">
          <div>
            <label className="block text-xs text-[#9BB3A4] mb-1">Wake-up Date</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="ft-input"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#9BB3A4] mb-1">Bedtime</label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="ft-input"
                required
              />
            </div>
            <div>
              <label className="block text-xs text-[#9BB3A4] mb-1">Wake Time</label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="ft-input"
                required
              />
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#0D1712] border border-[#233B2E] text-xs text-[#34D399] font-semibold">
            Calculated Duration: {durationPreview} hours
          </div>
          <div>
            <label className="block text-xs text-[#9BB3A4] mb-1">Self-Rated Quality (1–5)</label>
            <div className="flex flex-wrap gap-2">
              {[1, 2, 3, 4, 5].map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setQuality(q)}
                  className={`flex-1 py-2 rounded-xl border text-xs flex items-center justify-center gap-1 ${
                    quality === q
                      ? 'bg-[#2E9D63] border-[#34D399] text-white'
                      : 'bg-[#0D1712] border-[#233B2E] text-[#9BB3A4]'
                  }`}
                >
                  <Star className="w-3.5 h-3.5" fill={quality >= q ? 'currentColor' : 'none'} />
                  {q}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-xs text-[#9BB3A4] mb-1">Notes</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Sleep quality notes..."
              className="ft-input"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setFormOpen(false)} className="ft-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="ft-btn-primary">
              {saving ? 'Saving...' : 'Save Sleep'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Sleep Log"
        recordName={`${deleteTarget?.date} (${deleteTarget?.durationHours} hrs)`}
        consequence="Removes this sleep log from your recovery analytics."
        loading={saving}
      />
    </DashboardShell>
  );
};
