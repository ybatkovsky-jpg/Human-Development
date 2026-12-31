import { afterEach, describe, expect, it, vi } from 'vitest';

interface FakeCloud {
  getItem: (name: string, callback: (error: unknown, value: string | null) => void) => void;
  setItem: (name: string, value: string, callback?: (error: unknown) => void) => void;
  removeItem: (name: string, callback?: (error: unknown) => void) => void;
}

async function loadTelegram(cloud: FakeCloud) {
  vi.stubGlobal('window', {
    setTimeout: globalThis.setTimeout.bind(globalThis),
    clearTimeout: globalThis.clearTimeout.bind(globalThis),
    Telegram: {
      WebApp: {
        initData: 'user=%7B%22id%22%3A990001%7D',
        version: '7.0',
        isVersionAtLeast: () => true,
        ready: () => undefined,
        expand: () => undefined,
        CloudStorage: cloud,
      },
    },
  });
  vi.resetModules();
  return import('../src/web/lib/telegram');
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Telegram CloudStorage delays, errors and timeouts', () => {
  it('reads delayed values and resolves null on storage errors', async () => {
    const delayed = await loadTelegram({
      getItem: (_name, callback) => { globalThis.setTimeout(() => callback(null, 'cloud-token'), 15); },
      setItem: () => undefined,
      removeItem: () => undefined,
    });
    await expect(delayed.readTelegramCloudToken()).resolves.toBe('cloud-token');

    const failing = await loadTelegram({
      getItem: (_name, callback) => callback(new Error('storage unavailable'), null),
      setItem: (_name, _value, callback) => callback?.(new Error('storage unavailable')),
      removeItem: (_name, callback) => callback?.(new Error('storage unavailable')),
    });
    await expect(failing.readTelegramCloudToken()).resolves.toBeNull();
    await expect(failing.writeTelegramCloudToken('token')).resolves.toBe(false);
    await expect(failing.writeTelegramCloudToken(null)).resolves.toBe(false);
  });

  it('waits for delayed write callbacks and does not hang on lost callbacks', async () => {
    let resolved = 0;
    const delayed = await loadTelegram({
      getItem: (_name, callback) => callback(null, null),
      setItem: (_name, _value, callback) => { globalThis.setTimeout(() => { resolved += 1; callback?.(null); }, 15); },
      removeItem: (_name, callback) => { globalThis.setTimeout(() => { resolved += 1; callback?.(null); }, 15); },
    });
    await expect(delayed.writeTelegramCloudToken('token')).resolves.toBe(true);
    await expect(delayed.writeTelegramCloudToken(null)).resolves.toBe(true);
    expect(resolved).toBe(2);

    const hanging = await loadTelegram({
      getItem: () => undefined,
      setItem: () => undefined,
      removeItem: () => undefined,
    });
    const readStart = Date.now();
    await expect(hanging.readTelegramCloudToken()).resolves.toBeNull();
    expect(Date.now() - readStart).toBeGreaterThanOrEqual(1400);
    const writeStart = Date.now();
    await expect(hanging.writeTelegramCloudToken('token')).resolves.toBe(false);
    expect(Date.now() - writeStart).toBeGreaterThanOrEqual(1400);
  });
});
