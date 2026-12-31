export interface TelegramWebAppLike {
  initData?: string;
  version?: string;
  isVersionAtLeast?: (version: string) => boolean;
  initDataUnsafe?: { start_param?: string; user?: { id: number; first_name?: string; username?: string } };
  ready?: () => void;
  expand?: () => void;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
  openLink?: (url: string) => void;
  CloudStorage?: {
    getItem: (key: string, callback: (error: unknown, value: string | null) => void) => void;
    setItem: (key: string, value: string, callback?: (error: unknown) => void) => void;
    removeItem: (key: string, callback?: (error: unknown) => void) => void;
  };
}

function cloudStorageAvailable(tg: TelegramWebAppLike | null): tg is TelegramWebAppLike & { CloudStorage: NonNullable<TelegramWebAppLike['CloudStorage']> } {
  if (!tg?.CloudStorage) return false;
  if (typeof tg.isVersionAtLeast === 'function') return tg.isVersionAtLeast('6.0');
  if (typeof tg.version === 'string') {
    const [major, minor] = tg.version.split('.').map(Number);
    return major > 6 || (major === 6 && (minor ?? 0) >= 0);
  }
  return false;
}

export function getTelegramWebApp(): TelegramWebAppLike | null {
  if (typeof window === 'undefined') return null;
  return ((window as unknown as { Telegram?: { WebApp?: TelegramWebAppLike } }).Telegram?.WebApp ?? null) as TelegramWebAppLike | null;
}

export function initTelegramWebApp(): void {
  const tg = getTelegramWebApp();
  if (!tg) return;
  try {
    tg.ready?.();
    tg.expand?.();
    tg.setHeaderColor?.('#111715');
    tg.setBackgroundColor?.('#111715');
  } catch {
    // Telegram SDK availability varies between clients; failures must not break the app.
  }
}

export function getTelegramInitData(): string | null {
  const tg = getTelegramWebApp();
  return tg?.initData || null;
}

export function getTelegramUserId(): number | null {
  const tg = getTelegramWebApp();
  const unsafeId = tg?.initDataUnsafe?.user?.id;
  if (typeof unsafeId === 'number' && Number.isFinite(unsafeId)) return unsafeId;
  const initData = getTelegramInitData();
  if (!initData) return null;
  try {
    const rawUser = new URLSearchParams(initData).get('user');
    if (!rawUser) return null;
    const user = JSON.parse(rawUser) as { id?: unknown };
    return typeof user.id === 'number' && Number.isFinite(user.id) ? user.id : null;
  } catch {
    return null;
  }
}

export function getTelegramStartParam(): string | null {
  const tg = getTelegramWebApp();
  const value = tg?.initDataUnsafe?.start_param;
  if (value) return value;
  if (typeof window !== 'undefined') {
    const url = new URL(window.location.href);
    return url.searchParams.get('startapp');
  }
  return null;
}

export function readTelegramCloudToken(): Promise<string | null> {
  return new Promise((resolve) => {
    if (!getTelegramInitData()) return resolve(null);
    const tg = getTelegramWebApp();
    if (!cloudStorageAvailable(tg)) return resolve(null);
    const cloud = tg.CloudStorage;
    let settled = false;
    const finish = (value: string | null) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };
    const timer = window.setTimeout(() => finish(null), 1500);
    try {
      cloud.getItem('hd2_token', (error, value) => {
        window.clearTimeout(timer);
        finish(!error && value ? value : null);
      });
    } catch {
      window.clearTimeout(timer);
      finish(null);
    }
  });
}

export function writeTelegramCloudToken(token: string | null): Promise<boolean> {
  // No Telegram context or no CloudStorage means there is no persisted token
  // that could restore a revoked session, so cleanup is trivially confirmed.
  if (!getTelegramInitData()) return Promise.resolve(true);
  const tg = getTelegramWebApp();
  if (!cloudStorageAvailable(tg)) return Promise.resolve(true);
  const cloud = tg.CloudStorage;
  return new Promise((resolve) => {
    let settled = false;
    const finish = (confirmed: boolean) => {
      if (settled) return;
      settled = true;
      resolve(confirmed);
    };
    const timer = window.setTimeout(() => finish(false), 1500);
    const callback = (error?: unknown) => {
      window.clearTimeout(timer);
      finish(!error);
    };
    try {
      if (token) cloud.setItem('hd2_token', token, callback);
      else cloud.removeItem('hd2_token', callback);
    } catch {
      window.clearTimeout(timer);
      finish(false);
    }
  });
}
