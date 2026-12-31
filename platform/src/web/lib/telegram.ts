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
    try {
      cloud.getItem('hd2_token', (error, value) => resolve(!error && value ? value : null));
    } catch {
      resolve(null);
    }
  });
}

export function writeTelegramCloudToken(token: string | null): void {
  if (!getTelegramInitData()) return;
  const tg = getTelegramWebApp();
  if (!cloudStorageAvailable(tg)) return;
  const cloud = tg.CloudStorage;
  try {
    if (token) cloud.setItem('hd2_token', token, () => undefined);
    else cloud.removeItem('hd2_token', () => undefined);
  } catch {
    // Session still remains in localStorage.
  }
}
