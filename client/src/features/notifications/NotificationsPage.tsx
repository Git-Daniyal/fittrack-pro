import React, { useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { apiFetch } from '../../services/api';
import { useAuth } from '../../stores/AuthContext';
import { useToast } from '../../components/ui/Toast';

export const NotificationsPage: React.FC = () => {
  const { isOnline } = useAuth();
  const { pushToast } = useToast();
  const [items, setItems] = useState<any[]>([]);

  const load = () => {
    if (!isOnline) return;
    apiFetch<{ notifications: any[] }>('/notifications')
      .then((res) => setItems(res.notifications || []))
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, [isOnline]);

  const markRead = async (id: string) => {
    await apiFetch(`/notifications/${id}/read`, { method: 'PATCH' });
    load();
  };

  const markAll = async () => {
    await apiFetch('/notifications/mark-all-read', { method: 'POST' });
    pushToast('All notifications marked as read.');
    load();
  };

  return (
    <DashboardShell title="Notifications & Announcements">
      <div className="space-y-4 max-w-3xl">
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2">
          <p className="text-xs text-[#9BB3A4]">
            Food approval notices, admin announcements, and reminders
          </p>
          {isOnline && items.length > 0 && (
            <button type="button" onClick={markAll} className="ft-btn-secondary text-xs">
              <CheckCheck className="w-4 h-4 text-[#34D399]" /> Mark All Read
            </button>
          )}
        </div>

        {!isOnline ? (
          <div className="ft-card p-6 text-sm text-[#9BB3A4]">
            Reconnect to sync your latest server notifications.
          </div>
        ) : items.length === 0 ? (
          <div className="ft-card p-8 text-center text-sm text-[#9BB3A4]">
            No notifications yet.
          </div>
        ) : (
          <div className="space-y-2.5">
            {items.map((n) => (
              <div
                key={n._id}
                className={`ft-card p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 ${
                  !n.readAt ? 'border-[#34D399]/60' : 'opacity-80'
                }`}
              >
                <div className="flex items-start gap-3">
                  <Bell className="w-4 h-4 text-[#34D399] mt-1 shrink-0" />
                  <div>
                    <div className="text-sm font-bold">{n.title}</div>
                    <p className="text-xs text-[#9BB3A4] mt-0.5">{n.body}</p>
                    <p className="text-[10px] text-[#9BB3A4] mt-1">
                      {new Date(n.createdAt).toLocaleString()}
                    </p>
                  </div>
                </div>
                {!n.readAt && (
                  <button
                    type="button"
                    onClick={() => markRead(n._id)}
                    className="ft-btn-secondary text-[11px] px-2.5 min-h-[34px] shrink-0"
                  >
                    Mark Read
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </DashboardShell>
  );
};
