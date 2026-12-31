import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, cancelAllApiRequests, loadStoredToken, setApiToken, setUnauthorizedHandler } from './api';
import { getTelegramInitData, getTelegramUserId, initTelegramWebApp, readTelegramCloudToken, writeTelegramCloudToken } from './telegram';
import { useTheme } from './theme';
import type { AuthResponse, MeResponse } from './types';

const DEV_KEY_STORAGE = 'hd2_dev_key';
const CLOUD_CLEANUP_PENDING_KEY = 'hd2_cloud_cleanup_pending';

function cloudCleanupPending(): boolean {
  try {
    return window.localStorage.getItem(CLOUD_CLEANUP_PENDING_KEY) === '1';
  } catch {
    return false;
  }
}

function setCloudCleanupPending(pending: boolean): void {
  try {
    if (pending) window.localStorage.setItem(CLOUD_CLEANUP_PENDING_KEY, '1');
    else window.localStorage.removeItem(CLOUD_CLEANUP_PENDING_KEY);
  } catch {
    // Restricted storage: the server-side session revocation remains the primary guarantee.
  }
}

function getOrCreateDevKey(): string {
  try {
    const existing = window.localStorage.getItem(DEV_KEY_STORAGE);
    if (existing && existing.length >= 12) return existing;
    const generated = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `local-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    window.localStorage.setItem(DEV_KEY_STORAGE, generated);
    return generated;
  } catch {
    return `local-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
}

interface AuthContextValue {
  token: string | null;
  me: MeResponse | undefined;
  isLoading: boolean;
  loginDev: (displayName: string, acceptPrivacy: boolean) => Promise<AuthResponse>;
  loginTelegram: (acceptPrivacy: boolean) => Promise<AuthResponse>;
  logout: () => Promise<{ serverRevoked: boolean }>;
  refreshMe: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setTokenState] = useState<string | null>(() => loadStoredToken());
  const queryClient = useQueryClient();
  const { setTheme } = useTheme();
  const lastThemeUserId = useRef<string | null>(null);
  const skipCloudRestore = useRef(false);
  const cloudWriteQueue = useRef<Promise<unknown>>(Promise.resolve());
  const [, setTelegramIdentityTick] = useState(0);

  useEffect(() => {
    initTelegramWebApp();
    const timer = window.setTimeout(() => setTelegramIdentityTick((value) => value + 1), 300);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (token || skipCloudRestore.current) return;
    // A previous logout could not confirm CloudStorage removal. Do not restore
    // whatever stayed there; the server has already revoked that token.
    if (cloudCleanupPending()) return;
    let cancelled = false;
    const timeout = window.setTimeout(() => {
      void readTelegramCloudToken().then((cloudToken) => {
        if (!cancelled && cloudToken && !skipCloudRestore.current) {
          setApiToken(cloudToken);
          setTokenState(cloudToken);
        }
      });
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
  }, [token]);

  const meQuery = useQuery({
    queryKey: ['me'],
    queryFn: () => api<MeResponse>('/api/me'),
    enabled: Boolean(token),
    retry: false,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });
  const telegramLinkedUserId = meQuery.data?.user.telegramUserId ?? null;
  const currentTelegramUserId = getTelegramUserId();
  const identityMismatch = Boolean(
    token
    && meQuery.data
    && telegramLinkedUserId !== null
    && telegramLinkedUserId !== currentTelegramUserId,
  );

  const enqueueCloudWrite = useCallback((nextToken: string | null) => {
    const operation = cloudWriteQueue.current.catch(() => undefined).then(() => writeTelegramCloudToken(nextToken));
    cloudWriteQueue.current = operation;
    return operation;
  }, []);

  const clearSession = useCallback(async () => {
    skipCloudRestore.current = true;
    cancelAllApiRequests();
    void queryClient.cancelQueries();
    setApiToken(null);
    setTokenState(null);
    lastThemeUserId.current = null;
    setTheme('system');
    queryClient.clear();
    try {
      for (const key of Object.keys(window.localStorage)) {
        if (key.startsWith('hd2_onboarding_draft:')) window.localStorage.removeItem(key);
      }
    } catch {
      // Restricted storage may be unavailable; no draft can be cleared in that case.
    }
    const cloudCleared = await enqueueCloudWrite(null);
    if (!cloudCleared) setCloudCleanupPending(true);
  }, [enqueueCloudWrite, queryClient, setTheme]);

  const activateSession = useCallback(
    (nextToken: string) => {
      skipCloudRestore.current = false;
      setCloudCleanupPending(false);
      cancelAllApiRequests();
      void queryClient.cancelQueries();
      queryClient.clear();
      lastThemeUserId.current = null;
      setApiToken(nextToken);
      setTokenState(nextToken);
      void enqueueCloudWrite(nextToken);
    },
    [enqueueCloudWrite, queryClient],
  );

  useEffect(() => {
    setUnauthorizedHandler(() => {
      void clearSession();
    });
    return () => setUnauthorizedHandler(null);
  }, [clearSession]);

  useEffect(() => {
    if (identityMismatch) void clearSession();
  }, [identityMismatch, clearSession]);

  useEffect(() => {
    if (!meQuery.data) return;
    const userId = meQuery.data.user.id;
    if (lastThemeUserId.current !== userId) {
      lastThemeUserId.current = userId;
      setTheme(meQuery.data.profile.theme);
    }
  }, [meQuery.data, setTheme]);

  const loginDev = useCallback(
    async (displayName: string, acceptPrivacy: boolean): Promise<AuthResponse> => {
      const response = await api<AuthResponse>('/api/auth/dev', {
        method: 'POST',
        body: { devKey: getOrCreateDevKey(), displayName, acceptPrivacy },
      });
      activateSession(response.token);
      return response;
    },
    [activateSession],
  );

  const loginTelegram = useCallback(async (acceptPrivacy: boolean): Promise<AuthResponse> => {
    const initData = getTelegramInitData();
    if (!initData) {
      throw new Error('Приложение открыто не через Telegram. Откройте его из Telegram-бота.');
    }
    const response = await api<AuthResponse>('/api/auth/telegram', {
      method: 'POST',
      body: { initData, acceptPrivacy },
    });
    activateSession(response.token);
    return response;
  }, [activateSession]);

  const logout = useCallback(async (): Promise<{ serverRevoked: boolean }> => {
    let serverRevoked = true;
    if (token) {
      try {
        await api('/api/auth/logout', { method: 'POST', body: {} });
      } catch {
        // Local logout must still complete if the request cannot reach the
        // server. The caller receives serverRevoked=false and must not claim
        // that the server-side session was terminated.
        serverRevoked = false;
      }
    }
    await clearSession();
    return { serverRevoked };
  }, [token, clearSession]);

  const refreshMe = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ['me'] });
  }, [queryClient]);

  const value = useMemo<AuthContextValue>(
    () => ({
      token,
      me: identityMismatch ? undefined : meQuery.data,
      isLoading: Boolean(token) && (meQuery.isLoading || identityMismatch),
      loginDev,
      loginTelegram,
      logout,
      refreshMe,
    }),
    [token, meQuery.data, meQuery.isLoading, identityMismatch, loginDev, loginTelegram, logout, refreshMe],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
