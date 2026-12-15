import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Activity,
  Bell,
  BookOpen,
  Calendar,
  Droplets,
  Dumbbell,
  FileBarChart,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  RefreshCw,
  Settings,
  Shield,
  Target,
  TrendingUp,
  Trophy,
  Utensils,
  Wifi,
  WifiOff,
  X,
  ClipboardList,
  Database,
  FileSpreadsheet,
  AlertTriangle,
} from 'lucide-react';
import { useAuth } from '../../stores/AuthContext';
import { useI18n } from '../../stores/I18nContext';
import { useToast } from '../ui/Toast';
import { Modal } from '../ui/Modal';
import { resolveConflictOp } from '../../offline/sync';

interface NavItem {
  to: string;
  label: string;
  icon: React.FC<{ className?: string }>;
  end?: boolean;
}

export const DashboardShell: React.FC<{
  title: string;
  children: React.ReactNode;
  isAdmin?: boolean;
}> = ({ title, children, isAdmin = false }) => {
  const { user, isOnline, outbox, syncing, triggerSync, logout, refreshSnapshot } = useAuth();
  const { t } = useI18n();
  const { pushToast, showSuccess } = useToast();
  const navigate = useNavigate();

  const [moreOpen, setMoreOpen] = useState(false);
  const [conflictsOpen, setConflictsOpen] = useState(false);
  const [signOutConfirmOpen, setSignOutConfirmOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const pendingCount = outbox.filter((o) => o.status === 'Pending' || o.status === 'Syncing').length;
  const conflicts = outbox.filter((o) => o.status === 'Conflict');

  const userNav: NavItem[] = [
    { to: '/app', label: t('overview'), icon: LayoutDashboard, end: true },
    { to: '/app/workouts', label: t('workouts'), icon: Dumbbell },
    { to: '/app/exercises', label: t('exercises'), icon: Activity },
    { to: '/app/templates', label: t('templates'), icon: ClipboardList },
    { to: '/app/nutrition', label: t('nutrition'), icon: Utensils },
    { to: '/app/foods', label: t('foods'), icon: Database },
    { to: '/app/diet-plans', label: t('dietPlans'), icon: FileSpreadsheet },
    { to: '/app/progress', label: t('progress'), icon: TrendingUp },
    { to: '/app/goals', label: t('goals'), icon: Target },
    { to: '/app/water', label: t('water'), icon: Droplets },
    { to: '/app/sleep', label: t('sleep'), icon: Moon },
    { to: '/app/calendar', label: t('calendar'), icon: Calendar },
    { to: '/app/challenges', label: t('challenges'), icon: Trophy },
    { to: '/app/reports', label: t('reports'), icon: FileBarChart },
    { to: '/app/notifications', label: t('notifications'), icon: Bell },
    { to: '/app/settings', label: t('settings'), icon: Settings },
    { to: '/app/support', label: t('support'), icon: HelpCircle },
    { to: '/guide', label: t('userGuide'), icon: BookOpen },
  ];

  const adminNav: NavItem[] = [
    { to: '/admin', label: 'Admin Overview', icon: LayoutDashboard, end: true },
    { to: '/admin/users', label: 'User Management', icon: Shield },
    { to: '/admin/foods', label: 'Food Database (Dishes)', icon: Utensils },
    { to: '/admin/food-review', label: 'Custom Food Review', icon: ClipboardList },
    { to: '/admin/exercises', label: 'Exercises & 3D Models', icon: Dumbbell },
    { to: '/admin/templates', label: 'Templates', icon: FileSpreadsheet },
    { to: '/admin/challenges', label: 'Challenges', icon: Trophy },
    { to: '/admin/notifications', label: 'Announcements', icon: Bell },
    { to: '/admin/reports', label: 'Reports & Feedback', icon: FileBarChart },
    { to: '/admin/site-control', label: 'Website Control', icon: Settings },
    { to: '/admin/system-health', label: 'System Health & Backups', icon: Database },
    { to: '/guide', label: 'User Guide', icon: BookOpen },
  ];

  const navItems = isAdmin ? adminNav : userNav;

  const handleSyncClick = async () => {
    try {
      const res = await triggerSync();
      if (res.conflictCount > 0) {
        pushToast(`${res.conflictCount} sync conflict(s) detected. Review to resolve.`, 'error');
        setConflictsOpen(true);
      } else {
        pushToast(
          res.syncedCount > 0
            ? `Synced ${res.syncedCount} offline record(s) to server!`
            : 'All records are up to date.'
        );
      }
    } catch {
      pushToast('Sync unavailable while offline; changes stay safely queued.', 'info');
    }
  };

  const confirmLogout = async () => {
    setSigningOut(true);
    try {
      await logout();
      setSignOutConfirmOpen(false);
      setMoreOpen(false);
      navigate('/');
      showSuccess('Signed Out Safely', 'Your session has been closed securely. See you next workout!');
    } finally {
      setSigningOut(false);
    }
  };

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition min-h-[42px] ${
      isActive
        ? 'bg-[#2E9D63] text-white shadow'
        : 'text-[#9BB3A4] hover:bg-[#1A2C22] hover:text-white'
    }`;

  return (
    <div className="min-h-screen overflow-x-clip bg-[#0D1712] text-[#F4F7F5] flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col bg-[#111E17] border-r border-[#233B2E] h-screen sticky top-0">
        <div className="p-4 border-b border-[#233B2E] flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5 font-display font-bold text-base">
            <div className="w-8 h-8 rounded-xl bg-[#2E9D63]/20 border border-[#34D399]/40 flex items-center justify-center">
              <Activity className="w-4 h-4 text-[#34D399]" />
            </div>
            <span>FitTrack Pro</span>
          </Link>
          <span className="px-2 py-0.5 rounded-md bg-[#1A2C22] border border-[#233B2E] text-[10px] uppercase font-bold text-[#34D399]">
            {isAdmin ? 'Admin' : 'User'}
          </span>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {navItems.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className={navClass}>
              <item.icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-t border-[#233B2E] space-y-2">
          <div className="px-3 py-2 rounded-xl bg-[#14231B] border border-[#233B2E] text-xs">
            <div className="font-semibold text-white truncate">{user?.name}</div>
            <div className="text-[#9BB3A4] truncate">@{user?.username}</div>
          </div>
          <button
            type="button"
            onClick={() => setSignOutConfirmOpen(true)}
            className="w-full ft-btn-secondary text-xs justify-start"
          >
            <LogOut className="w-4 h-4 text-red-300" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 lg:pb-0">
        {/* Topbar */}
        <header className="sticky top-0 z-30 h-16 bg-[#0D1712]/90 backdrop-blur border-b border-[#233B2E] px-3.5 sm:px-6 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <h1 className="text-base sm:text-lg font-display font-bold truncate">{title}</h1>
          </div>

          <div className="flex items-center gap-2">
            {/* Online / Offline & Sync Status */}
            {!isAdmin && (
              <div className="flex items-center gap-1.5">
                {conflicts.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setConflictsOpen(true)}
                    className="px-2.5 py-1.5 rounded-xl bg-red-500/20 border border-red-500/40 text-xs text-red-200 flex items-center gap-1"
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    {conflicts.length} Conflict
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSyncClick}
                  disabled={syncing}
                  className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-medium flex items-center gap-1.5 transition ${
                    isOnline
                      ? 'bg-[#14231B] border-[#2E9D63]/40 text-[#34D399]'
                      : 'bg-amber-500/15 border-amber-500/40 text-amber-200'
                  }`}
                  title="Local browser storage is not a permanent backup — sync when online"
                >
                  {syncing ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : isOnline ? (
                    <Wifi className="w-3.5 h-3.5" />
                  ) : (
                    <WifiOff className="w-3.5 h-3.5" />
                  )}
                  <span className="hidden sm:inline">
                    {syncing
                      ? 'Syncing...'
                      : !isOnline
                      ? `${t('offlineMode')}${pendingCount ? ` (${pendingCount} Pending)` : ''}`
                      : pendingCount > 0
                      ? `${pendingCount} Pending • Sync`
                      : t('onlineMode')}
                  </span>
                  {pendingCount > 0 && <span className="sm:hidden">{pendingCount}</span>}
                </button>
              </div>
            )}

            <Link
              to="/guide"
              className="hidden sm:inline-flex min-h-[38px] px-3 rounded-xl bg-[#14231B] border border-[#233B2E] hover:border-[#2E9D63] text-xs font-medium items-center gap-1.5 text-[#9BB3A4] hover:text-white"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#34D399]" /> Guide
            </Link>

            {!isAdmin && (
              <Link
                to="/app/notifications"
                className="min-w-[40px] min-h-[40px] rounded-xl bg-[#14231B] border border-[#233B2E] flex items-center justify-center text-[#9BB3A4] hover:text-white"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
              </Link>
            )}
          </div>
        </header>

        {/* Main Content Canvas */}
        <main className="flex-1 min-w-0 overflow-x-clip p-3.5 sm:p-6 max-w-7xl w-full mx-auto">{children}</main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-[#111E17]/95 backdrop-blur border-t border-[#233B2E] flex items-center justify-around px-1">
        {(isAdmin ? adminNav.slice(0, 4) : [userNav[0], userNav[1], userNav[4], userNav[7]]).map(
          (item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 min-w-[56px] min-h-[48px] px-2 rounded-xl text-[10px] font-medium ${
                  isActive ? 'text-[#34D399]' : 'text-[#9BB3A4]'
                }`
              }
            >
              <item.icon className="w-5 h-5" />
              <span className="truncate max-w-[64px]">{item.label.split(' ')[0]}</span>
            </NavLink>
          )
        )}
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          className="flex flex-col items-center justify-center gap-0.5 min-w-[56px] min-h-[48px] px-2 rounded-xl text-[10px] font-medium text-[#9BB3A4]"
        >
          <Menu className="w-5 h-5" />
          <span>More</span>
        </button>
      </nav>

      {/* Mobile More Drawer */}
      {moreOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm lg:hidden">
          <div className="ml-auto w-80 max-w-full h-full bg-[#14231B] border-l border-[#233B2E] flex flex-col">
            <div className="p-4 border-b border-[#233B2E] flex items-center justify-between">
              <div>
                <div className="font-bold text-sm">{user?.name}</div>
                <div className="text-xs text-[#9BB3A4]">@{user?.username} • {user?.role}</div>
              </div>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-[#1A2C22]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-1">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMoreOpen(false)}
                  className={navClass}
                >
                  <item.icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </div>
            <div className="p-3 border-t border-[#233B2E]">
              <button
                type="button"
                onClick={() => setSignOutConfirmOpen(true)}
                className="ft-btn-danger w-full text-xs"
              >
                <LogOut className="w-4 h-4" /> Sign Out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Conflict Resolution Modal */}
      <Modal
        open={conflictsOpen}
        onClose={() => setConflictsOpen(false)}
        title="Sync Conflicts Detected"
        subtitle="Server records were edited elsewhere. Choose how to resolve safely."
      >
        <div className="space-y-3">
          {conflicts.length === 0 ? (
            <p className="text-sm text-[#9BB3A4]">No pending conflicts remaining.</p>
          ) : (
            conflicts.map((c) => (
              <div key={c.operationId} className="p-4 rounded-xl bg-[#0D1712] border border-red-500/40 space-y-2">
                <div className="text-sm font-semibold text-red-200">
                  {c.entityType} ({c.action})
                </div>
                <p className="text-xs text-[#9BB3A4]">{c.reason}</p>
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={async () => {
                      if (!user) return;
                      await resolveConflictOp(user.id, c.operationId, 'keep_mine');
                      await refreshSnapshot();
                      pushToast('Kept local changes and synced.');
                    }}
                    className="ft-btn-primary text-xs px-3 py-1.5"
                  >
                    Keep My Offline Edit
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!user) return;
                      await resolveConflictOp(user.id, c.operationId, 'use_server');
                      await refreshSnapshot();
                      pushToast('Used server version.');
                    }}
                    className="ft-btn-secondary text-xs px-3 py-1.5"
                  >
                    Use Server Version
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </Modal>
      {/* Sign Out Confirmation Modal */}
      <Modal
        open={signOutConfirmOpen}
        onClose={() => !signingOut && setSignOutConfirmOpen(false)}
        title="Confirm Sign Out"
        subtitle="Are you sure you want to end your current session?"
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/35 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs text-[#D6E4DC] space-y-1.5 leading-relaxed">
              <p>
                Signing out clears your active session from this browser.
                {pendingCount > 0 && (
                  <span className="block text-amber-300 font-semibold mt-1">
                    Warning: You have {pendingCount} pending offline record(s) not synced yet. Sync online before signing out to keep them.
                  </span>
                )}
              </p>
            </div>
          </div>
          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setSignOutConfirmOpen(false)}
              disabled={signingOut}
              className="ft-btn-secondary text-xs"
            >
              No, Stay Signed In
            </button>
            <button
              type="button"
              onClick={confirmLogout}
              disabled={signingOut}
              className="ft-btn-danger text-xs"
            >
              <LogOut className="w-4 h-4" />
              {signingOut ? 'Signing Out...' : 'Yes, Sign Out'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
