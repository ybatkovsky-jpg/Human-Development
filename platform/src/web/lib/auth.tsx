import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, loadStoredToken, setApiToken, setUnauthorizedHandler } from './api';
import { initTelegramWebApp, readTelegramCloudToken, writeTelegramCloudToken, getTelegramInitData } from './telegram';
import { useTheme } from './theme';
import type { AuthResponse, MeResponse } from './types';

const DEV_KEY_STORAGE = 'hd2_dev_key';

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
  logout: () => void;
  refreshMe: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setTokenState] = useState<string | null>(() => loadStoredToken());
  const queryClient = useQueryClient();
  const { setTheme } = useTheme();
  const lastThemeUserId = useRef<string | null>(null);

  useEffect(() => {
    initTelegramWebApp();
    if (token) return;
    let cancelled = false;
    const timeout = window.setTimeout(() => {
      void readTelegramCloudToken().then((cloudToken) => {
        if (!cancelled && cloudToken) {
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

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setApiToken(null);
      setTokenState(null);
      queryClient.removeQueries({ queryKey: ['me'] });
    });
    return () => setUnauthorizedHandler(null);
  }, [queryClient]);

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
      setApiToken(response.token);
      writeTelegramCloudToken(response.token);
      setTokenState(response.token);
      return response;
    },
    [],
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
    setApiToken(response.token);
    writeTelegramCloudToken(response.token);
    setTokenState(response.token);
    return response;
  }, []);

  const logout = useCallback(() => {
    setApiToken(null);
    writeTelegramCloudToken(null);
    setTokenState(null);
    lastThemeUserId.current = null;
    queryClient.clear();
  }, [queryClient]);

  const refreshMe = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ['me'] });
  }, [queryClient]);

  const value = useMemo<AuthContextValue>(
    () => ({
      token,
      me: meQuery.data,
      isLoading: Boolean(token) && meQuery.isLoading,
      loginDev,
      loginTelegram,
      logout,
      refreshMe,
    }),
    [token, meQuery.data, meQuery.isLoading, loginDev, loginTelegram, logout, refreshMe],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
