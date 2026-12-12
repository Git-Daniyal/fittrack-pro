import React, { useEffect, useState } from 'react';
import { Search, ShieldBan, ShieldCheck, Trash2, Edit3 } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { apiFetch } from '../../services/api';
import { Modal } from '../../components/ui/Modal';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { useToast } from '../../components/ui/Toast';

export const AdminUsersPage: React.FC = () => {
  const { pushToast } = useToast();
  const [users, setUsers] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [editing, setEditing] = useState<any | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<{
    user: any;
    mode: 'block' | 'unblock' | 'delete';
  } | null>(null);
  const [editName, setEditName] = useState('');
  const [editCalTarget, setEditCalTarget] = useState(2100);
  const [editCity, setEditCity] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (statusFilter !== 'all') params.set('status', statusFilter);
    const res = await apiFetch<{ users: any[] }>(`/admin/users?${params.toString()}`);
    setUsers(res.users || []);
  };

  useEffect(() => {
    load();
  }, [statusFilter]);

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setBusy(true);
    try {
      await apiFetch(`/admin/users/${editing._id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: editName,
          profile: { dailyCalorieTarget: Number(editCalTarget), city: editCity },
        }),
      });
      setEditing(null);
      pushToast('User profile updated (audited).');
      load();
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmAction = async () => {
    if (!confirmTarget) return;
    setBusy(true);
    try {
      if (confirmTarget.mode === 'delete') {
        await apiFetch(`/admin/users/${confirmTarget.user._id}`, { method: 'DELETE' });
        pushToast(`Deleted user @${confirmTarget.user.username}.`, 'info');
      } else {
        const nextStatus = confirmTarget.mode === 'block' ? 'blocked' : 'active';
        await apiFetch(`/admin/users/${confirmTarget.user._id}`, {
          method: 'PATCH',
          body: JSON.stringify({ status: nextStatus }),
        });
        pushToast(`User @${confirmTarget.user.username} is now ${nextStatus}.`);
      }
      setConfirmTarget(null);
      load();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Action failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <DashboardShell title="User Management (Admin)" isAdmin>
      <div className="space-y-5">
        <div className="ft-card p-4 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#9BB3A4] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && load()}
              placeholder="Search name, username, email..."
              className="ft-input pl-10"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="ft-input sm:w-44"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="blocked">Blocked</option>
            <option value="deactivated">Deactivated</option>
          </select>
          <button type="button" onClick={load} className="ft-btn-secondary">
            Search
          </button>
        </div>

        {/* Responsive Cards & Table */}
        <div className="space-y-2.5">
          {users.map((u) => (
            <div
              key={u._id}
              className="ft-card p-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
            >
              <div className="space-y-0.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-sm">{u.name}</span>
                  <span className="text-xs text-[#9BB3A4]">@{u.username}</span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] uppercase font-bold ${
                      u.role === 'admin'
                        ? 'bg-purple-500/20 text-purple-200'
                        : 'bg-[#1A2C22] text-[#34D399]'
                    }`}
                  >
                    {u.role}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] uppercase font-bold ${
                      u.status === 'active'
                        ? 'bg-[#2E9D63]/20 text-[#34D399]'
                        : 'bg-red-500/20 text-red-200'
                    }`}
                  >
                    {u.status}
                  </span>
                </div>
                <div className="text-xs text-[#9BB3A4]">
                  {u.email} • City: {u.profile?.city || '—'} • Target:{' '}
                  {u.profile?.dailyCalorieTarget || 2100} kcal
                </div>
              </div>

              {u.role !== 'admin' && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(u);
                      setEditName(u.name);
                      setEditCalTarget(u.profile?.dailyCalorieTarget || 2100);
                      setEditCity(u.profile?.city || '');
                    }}
                    className="ft-btn-secondary text-xs px-3 min-h-[38px]"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmTarget({
                        user: u,
                        mode: u.status === 'blocked' ? 'unblock' : 'block',
                      })
                    }
                    className="ft-btn-secondary text-xs px-3 min-h-[38px]"
                  >
                    {u.status === 'blocked' ? (
                      <>
                        <ShieldCheck className="w-3.5 h-3.5 text-[#34D399]" /> Unblock
                      </>
                    ) : (
                      <>
                        <ShieldBan className="w-3.5 h-3.5 text-amber-300" /> Block
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmTarget({ user: u, mode: 'delete' })}
                    className="ft-btn-danger text-xs px-3 min-h-[38px]"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title="Edit Permitted User Fields">
        <form onSubmit={handleSaveEdit} className="space-y-3.5">
          <div>
            <label className="block text-xs text-[#9BB3A4] mb-1">Full Name</label>
            <input value={editName} onChange={(e) => setEditName(e.target.value)} className="ft-input" required />
          </div>
          <div>
            <label className="block text-xs text-[#9BB3A4] mb-1">City</label>
            <input value={editCity} onChange={(e) => setEditCity(e.target.value)} className="ft-input" />
          </div>
          <div>
            <label className="block text-xs text-[#9BB3A4] mb-1">Daily Calorie Target</label>
            <input
              type="number"
              value={editCalTarget}
              onChange={(e) => setEditCalTarget(Number(e.target.value))}
              className="ft-input"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setEditing(null)} className="ft-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={busy} className="ft-btn-primary">
              Save Changes
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(confirmTarget)}
        onClose={() => setConfirmTarget(null)}
        onConfirm={handleConfirmAction}
        title={
          confirmTarget?.mode === 'delete'
            ? 'Delete User Account'
            : confirmTarget?.mode === 'block'
            ? 'Block User Access'
            : 'Unblock User Account'
        }
        recordName={confirmTarget ? `${confirmTarget.user.name} (@${confirmTarget.user.username})` : ''}
        consequence={
          confirmTarget?.mode === 'delete'
            ? 'Permanently deletes this user and their workouts/meal records. Action is audited.'
            : confirmTarget?.mode === 'block'
            ? 'Immediately blocks login and API access for this user.'
            : 'Restores active login access for this user.'
        }
        confirmLabel={
          confirmTarget?.mode === 'delete'
            ? 'Delete Permanently'
            : confirmTarget?.mode === 'block'
            ? 'Block User'
            : 'Unblock User'
        }
        danger={confirmTarget?.mode !== 'unblock'}
        loading={busy}
      />
    </DashboardShell>
  );
};
