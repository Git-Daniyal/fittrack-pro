import React, { useState } from 'react';
import { Droplets, Plus, Trash2 } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { useAuth } from '../../stores/AuthContext';
import { useToast } from '../../components/ui/Toast';
import { performOfflineFirstMutation } from '../../offline/sync';
import { ConfirmModal } from '../../components/ui/ConfirmModal';

export const WaterPage: React.FC = () => {
  const { user, snapshot, refreshSnapshot } = useAuth();
  const { pushToast } = useToast();

  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().slice(0, 10));
  const [customMl, setCustomMl] = useState(350);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [busy, setBusy] = useState(false);

  const logs = (snapshot?.waterLogs || []).filter((w) => w.date === selectedDate);
  const totalMl = logs.reduce((s, w) => s + (w.amountMl || 0), 0);
  const targetMl = user?.profile?.dailyWaterTargetMl || 2500;
  const pct = Math.min(100, Math.round((totalMl / targetMl) * 100));

  const addWater = async (amountMl: number) => {
    if (!user || amountMl < 25) return;
    const res = await performOfflineFirstMutation({
      userId: user.id,
      entityType: 'waterLog',
      action: 'create',
      payload: {
        date: selectedDate,
        timestamp: new Date().toISOString(),
        amountMl: Number(amountMl),
      },
    });
    await refreshSnapshot();
    pushToast(
      res.queuedOffline
        ? `+${amountMl} ml logged offline (Pending Sync).`
        : `+${amountMl} ml water added!`
    );
  };

  const confirmDelete = async () => {
    if (!user || !deleteTarget) return;
    setBusy(true);
    try {
      await performOfflineFirstMutation({
        userId: user.id,
        entityType: 'waterLog',
        action: 'delete',
        entityId: deleteTarget._id,
        version: deleteTarget.version || 1,
      });
      await refreshSnapshot();
      setDeleteTarget(null);
      pushToast('Water entry removed.', 'info');
    } finally {
      setBusy(false);
    }
  };

  return (
    <DashboardShell title="Water & Hydration Tracker">
      <div className="space-y-5 max-w-4xl">
        <div className="ft-card p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs text-[#9BB3A4]">Daily Hydration Progress</p>
              <div className="text-3xl font-bold text-[#34D399] mt-1">
                {totalMl} <span className="text-base text-white">/ {targetMl} ml ({pct}%)</span>
              </div>
            </div>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="ft-input w-full sm:w-44"
            />
          </div>

          <div className="h-3 rounded-full bg-[#0D1712] overflow-hidden">
            <div className="h-full bg-[#34D399] transition-all" style={{ width: `${pct}%` }} />
          </div>

          <div className="flex flex-wrap gap-2.5 pt-2">
            {[250, 500, 750, 1000].map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => addWater(amt)}
                className="ft-btn-secondary text-xs"
              >
                <Droplets className="w-4 h-4 text-[#34D399]" /> +{amt} ml
              </button>
            ))}
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <input
                type="number"
                min={25}
                max={3000}
                value={customMl}
                onChange={(e) => setCustomMl(Number(e.target.value))}
                className="ft-input w-24 sm:w-28 text-xs"
              />
              <button
                type="button"
                onClick={() => addWater(customMl)}
                className="ft-btn-primary text-xs"
              >
                <Plus className="w-4 h-4" /> Custom ml
              </button>
            </div>
          </div>
        </div>

        <div className="ft-card p-5 space-y-3">
          <h3 className="text-sm font-bold">Intake History ({selectedDate})</h3>
          {logs.length === 0 ? (
            <p className="text-xs text-[#9BB3A4]">No water intake logged for this date.</p>
          ) : (
            <div className="space-y-2">
              {logs.map((w) => (
                <div
                  key={w._id}
                  className="p-3 rounded-xl bg-[#0D1712] border border-[#233B2E] flex items-center justify-between text-xs"
                >
                  <div>
                    <span className="font-bold text-[#34D399]">{w.amountMl} ml</span>
                    <span className="text-[#9BB3A4] ml-2">
                      {new Date(w.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                    {w.syncStatus === 'Pending' && (
                      <span className="ml-2 text-amber-300">(Pending Sync)</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(w)}
                    className="text-red-400 hover:text-red-300 p-2"
                    aria-label="Delete water entry"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title="Delete Water Entry"
        recordName={`${deleteTarget?.amountMl || 0} ml`}
        consequence="Removes this hydration log from your daily total."
        loading={busy}
      />
    </DashboardShell>
  );
};
