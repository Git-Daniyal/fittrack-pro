import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch } from '../services/api';
import {
  clearUserOfflineData,
  getCachedSessionUser,
  getOutboxForUser,
  getUserSnapshot,
  saveCachedSessionUser,
  type OfflineUserSnapshot,
  type OutboxOperation,
} from '../offline/db';
import { pullServerSnapshot, syncOutboxNow } from '../offline/sync';

export interface AuthUser {
  id: string;
  name: string;
  username: string;
  email: string;
  role: 'user' | 'admin';
  status: 'active' | 'blocked' | 'deactivated';
  profile: {
    age?: number;
    sex?: 'male' | 'female' | 'other';
    heightCm?: number;
    weightKg?: number;
    activityLevel?: string;
    primaryGoal?: string;
    city?: string;
    dailyCalorieTarget?: number;
    dailyWaterTargetMl?: number;
    dailySleepTargetHours?: number;
  };
  preferences: {
    language: 'en' | 'ur';
    units: 'metric' | 'imperial';
    reducedMotion: boolean;
    notificationsEnabled: boolean;
    aiResponseStyle: 'adaptive' | 'concise' | 'detailed';
  };
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  isOnline: boolean;
  snapshot: OfflineUserSnapshot | null;
  outbox: OutboxOperation[];
  syncing: boolean;
  setUser: (u: AuthUser | null) => void;
  login: (identifier: string, password: string) => Promise<AuthUser>;
  register: (payload: {
    name: string;
    username: string;
    email: string;
    password: string;
    consentAccepted: true;
  }) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshSnapshot: () => Promise<void>;
  triggerSync: () => Promise<{ syncedCount: number; conflictCount: number }>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUserState] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [snapshot, setSnapshot] = useState<OfflineUserSnapshot | null>(null);
  const [outbox, setOutbox] = useState<OutboxOperation[]>([]);
  const [syncing, setSyncing] = useState(false);

  const setUser = useCallback((u: AuthUser | null) => {
    setUserState(u);
    if (u?.preferences?.reducedMotion) {
      document.documentElement.classList.add('reduced-motion');
    } else {
      document.documentElement.classList.remove('reduced-motion');
    }
  }, []);

  const reloadLocalState = useCallback(async (userId: string, tryNetworkPull = true) => {
    const localSnap = await getUserSnapshot(userId);
    const ops = await getOutboxForUser(userId);
    setSnapshot(localSnap);
    setOutbox(ops);

    if (tryNetworkPull && navigator.onLine) {
      try {
        const fresh = await pullServerSnapshot(userId);
        const latestOps = await getOutboxForUser(userId);
        setSnapshot(fresh);
        setOutbox(latestOps);
      } catch {
        // Keep local snapshot cleanly
      }
    }
  }, []);

  const refreshSnapshot = useCallback(async () => {
    if (!user) return;
    await reloadLocalState(user.id, true);
  }, [user, reloadLocalState]);

  const triggerSync = useCallback(async () => {
    if (!user) return { syncedCount: 0, conflictCount: 0 };
    if (!navigator.onLine) {
      const ops = await getOutboxForUser(user.id);
      setOutbox(ops);
      return { syncedCount: 0, conflictCount: 0 };
    }
    setSyncing(true);
    try {
      const res = await syncOutboxNow(user.id);
      await reloadLocalState(user.id, false);
      return { syncedCount: res.syncedCount, conflictCount: res.conflictCount };
    } finally {
      setSyncing(false);
    }
  }, [user, reloadLocalState]);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      if (user && user.role === 'user') {
        triggerSync().catch(() => {});
      }
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [user, triggerSync]);

  useEffect(() => {
    let active = true;
    async function bootstrap() {
      try {
        if (navigator.onLine) {
          await apiFetch('/auth/csrf').catch(() => {});
          const res = await apiFetch<{ user: AuthUser }>('/auth/session');
          if (!active) return;
          setUser(res.user);
          if (res.user.role === 'user') {
            await saveCachedSessionUser(res.user);
            await reloadLocalState(res.user.id, true);
          }
        } else {
          // Offline mode: strictly allow previously authenticated user only (never Admin offline)
          const cached = await getCachedSessionUser();
          if (active && cached && cached.role === 'user') {
            setUser(cached);
            await reloadLocalState(cached.id, false);
          }
        }
      } catch {
        if (!navigator.onLine) {
          const cached = await getCachedSessionUser();
          if (active && cached && cached.role === 'user') {
            setUser(cached);
            await reloadLocalState(cached.id, false);
          }
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    bootstrap();
    return () => {
      active = false;
    };
  }, [setUser, reloadLocalState]);

  const login = async (identifier: string, password: string) => {
    const res = await apiFetch<{ user: AuthUser }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    });
    setUser(res.user);
    if (res.user.role === 'user') {
      await saveCachedSessionUser(res.user);
      await reloadLocalState(res.user.id, true);
    } else {
      await saveCachedSessionUser(null);
    }
    return res.user;
  };

  const register = async (payload: {
    name: string;
    username: string;
    email: string;
    password: string;
    consentAccepted: true;
  }) => {
    const res = await apiFetch<{ user: AuthUser }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setUser(res.user);
    await saveCachedSessionUser(res.user);
    await reloadLocalState(res.user.id, true);
    return res.user;
  };

  const logout = async () => {
    const prevId = user?.id;
    try {
      if (navigator.onLine) {
        await apiFetch('/auth/logout', { method: 'POST' });
      }
    } finally {
      setUser(null);
      setSnapshot(null);
      setOutbox([]);
      if (prevId) await clearUserOfflineData(prevId);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isOnline,
        snapshot,
        outbox,
        syncing,
        setUser,
        login,
        register,
        logout,
        refreshSnapshot,
        triggerSync,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
