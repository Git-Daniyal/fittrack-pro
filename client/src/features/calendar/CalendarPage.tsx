import React, { useState } from 'react';
import { Calendar as CalIcon, Plus, Check, Trash2 } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { useAuth } from '../../stores/AuthContext';
import { Modal } from '../../components/ui/Modal';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { useToast } from '../../components/ui/Toast';
import { performOfflineFirstMutation } from '../../offline/sync';

export const CalendarPage: React.FC = () => {
  const { user, snapshot, refreshSnapshot } = useAuth();
  const { pushToast } = useToast();

  const [formOpen, setFormOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [type, setType] = useState<'workout' | 'meal' | 'reminder' | 'challenge' | 'goal'>('workout');
  const [title, setTitle] = useState('');
  const [start, setStart] = useState(`${new Date().toISOString().slice(0, 10)}T18:00`);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const events = snapshot?.calendarEvents || [];

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !title.trim()) return;
    setSaving(true);
    try {
      const res = await performOfflineFirstMutation({
        userId: user.id,
        entityType: 'calendarEvent',
        action: 'create',
        payload: {
          type,
          title: title.trim(),
          start,
          reminderMinutesBefore: 30,
          status: 'scheduled',
          notes: notes.trim(),
        },
      });
      await refreshSnapshot();
      setFormOpen(false);
      setTitle('');
      setNotes('');
      pushToast(res.queuedOffline ? 'Event saved offline (Pending Sync).' : 'Event scheduled!');
    } finally {
      setSaving(false);
    }
  };

  const markComplete = async (ev: any) => {
    if (!user) return;
    await performOfflineFirstMutation({
      userId: user.id,
      entityType: 'calendarEvent',
      action: 'update',
      entityId: ev._id,
      version: ev.version || 1,
      payload: { status: ev.status === 'completed' ? 'scheduled' : 'completed' },
    });
    await refreshSnapshot();
    pushToast('Calendar agenda updated!');
  };

  const handleDelete = async () => {
    if (!user || !deleteTarget) return;
    setSaving(true);
    try {
      await performOfflineFirstMutation({
        userId: user.id,
        entityType: 'calendarEvent',
        action: 'delete',
        entityId: deleteTarget._id,
        version: deleteTarget.version || 1,
      });
      await refreshSnapshot();
      setDeleteTarget(null);
      pushToast('Event removed.', 'info');
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardShell title="Fitness Calendar & Reminders">
      <div className="space-y-5 max-w-4xl">
        <div className="ft-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-[#9BB3A4] flex items-center gap-2">
            <CalIcon className="w-4 h-4 text-[#34D399]" />
            Schedule workouts, weigh-ins, meals &amp; reminders—works completely offline.
          </div>
          <button type="button" onClick={() => setFormOpen(true)} className="ft-btn-primary">
            <Plus className="w-4 h-4" /> Add Event
          </button>
        </div>

        <div className="space-y-2.5">
          {events.length === 0 ? (
            <div className="ft-card p-8 text-center text-xs text-[#9BB3A4]">
              No scheduled events yet.
            </div>
          ) : (
            events.map((ev) => (
              <div
                key={ev._id}
                className="ft-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-[#1A2C22] text-[10px] uppercase font-bold text-[#34D399]">
                      {ev.type}
                    </span>
                    <span
                      className={`font-bold text-sm ${
                        ev.status === 'completed' ? 'line-through text-[#9BB3A4]' : ''
                      }`}
                    >
                      {ev.title}
                    </span>
                  </div>
                  <div className="text-xs text-[#9BB3A4] mt-1">
                    {ev.start?.replace('T', ' • ')} {ev.notes ? `• ${ev.notes}` : ''}
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => markComplete(ev)}
                    className={`text-xs px-3 min-h-[38px] rounded-xl border flex items-center gap-1 ${
                      ev.status === 'completed'
                        ? 'bg-[#2E9D63]/20 border-[#34D399] text-[#34D399]'
                        : 'bg-[#1A2C22] border-[#233B2E] text-white'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                    {ev.status === 'completed' ? 'Completed' : 'Mark Done'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(ev)}
                    className="ft-btn-danger px-3 min-h-[38px]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title="Schedule Fitness Event">
        <form onSubmit={handleSave} className="space-y-3.5">
          <div>
            <label className="block text-xs text-[#9BB3A4] mb-1">Type</label>
            <select value={type} onChange={(e) => setType(e.target.value as any)} className="ft-input">
              <option value="workout">Workout</option>
              <option value="meal">Meal Prep</option>
              <option value="reminder">Reminder</option>
              <option value="goal">Goal Check-in</option>
              <option value="challenge">Challenge Milestone</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-[#9BB3A4] mb-1">Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Leg Day Barbell Squats"
              className="ft-input"
              required
            />
          </div>
          <div>
            <label className="block text-xs text-[#9BB3A4] mb-1">Date &amp; Time</label>
            <input
              type="datetime-local"
              value={start}
              onChange={(e) => setStart(e.target.value)}
              className="ft-input"
              required
            />
          </div>
          <div>
            <label className="block text-xs text-[#9BB3A4] mb-1">Notes</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="ft-input"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setFormOpen(false)} className="ft-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="ft-btn-primary">
              {saving ? 'Saving...' : 'Schedule'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Calendar Event"
        recordName={deleteTarget?.title || ''}
        consequence="Removes this scheduled item from your fitness calendar."
        loading={saving}
      />
    </DashboardShell>
  );
};
