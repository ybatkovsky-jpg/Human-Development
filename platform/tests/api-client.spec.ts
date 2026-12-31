import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
}
function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => { resolve = res; });
  return { promise, resolve };
}

let apiModule: typeof import('../src/web/lib/api');
let networkModule: typeof import('../src/web/lib/network');
let fetchMock: ReturnType<typeof vi.fn>;
const storage = new Map<string, string>();

beforeAll(async () => {
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => { storage.set(key, value); },
      removeItem: (key: string) => { storage.delete(key); },
    },
  });
  vi.stubGlobal('navigator', { onLine: true });
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  apiModule = await import('../src/web/lib/api');
  networkModule = await import('../src/web/lib/network');
});

afterAll(() => {
  vi.unstubAllGlobals();
});

beforeEach(() => {
  fetchMock.mockReset();
  apiModule.setApiToken('token-initial');
  apiModule.setUnauthorizedHandler(null);
  networkModule.acknowledgeUnconfirmedWrites();
  networkModule.reportRequestSuccess();
});

function response(payload: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => JSON.stringify(payload),
  } as Response;
}

describe('client API session generation and response body failures', () => {
  it('ignores late responses from a previous session after logout or account switch', async () => {
    let unauthorizedCalls = 0;
    apiModule.setUnauthorizedHandler(() => { unauthorizedCalls += 1; });
    apiModule.setApiToken('token-A');
    const first = deferred<Response>();
    const second = deferred<Response>();
    fetchMock.mockImplementationOnce(() => first.promise).mockImplementationOnce(() => second.promise);
    const pendingFirst = apiModule.api('/api/me');
    const pendingSecond = apiModule.api('/api/goals');
    apiModule.cancelAllApiRequests();
    apiModule.setApiToken('token-B');
    first.resolve(response({ error: { code: 'INVALID_SESSION', message: 'expired' } }, 401));
    second.resolve(response({ goals: [] }, 200));
    await expect(pendingFirst).rejects.toMatchObject({ name: 'AbortError' });
    await expect(pendingSecond).rejects.toMatchObject({ name: 'AbortError' });
    expect(unauthorizedCalls).toBe(0);
    expect(apiModule.getApiToken()).toBe('token-B');
  });

  it('invokes the unauthorized handler for a current-session 401 and binds requests to their token', async () => {
    let unauthorizedCalls = 0;
    apiModule.setUnauthorizedHandler(() => {
      unauthorizedCalls += 1;
      apiModule.setApiToken(null);
    });
    apiModule.setApiToken('token-current');
    fetchMock.mockResolvedValueOnce(response({ error: { code: 'INVALID_SESSION', message: 'expired' } }, 401));
    await expect(apiModule.api('/api/me')).rejects.toMatchObject({ status: 401, code: 'INVALID_SESSION' });
    expect(unauthorizedCalls).toBe(1);
    expect(apiModule.getApiToken()).toBeNull();
  });

  it('treats a failure while reading a successful response body as an unconfirmed write', async () => {
    apiModule.setApiToken('token-current');
    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () => { throw new TypeError('connection interrupted after headers'); },
    } as Response);
    await expect(
      apiModule.api('/api/notifications/read-all', { method: 'POST', body: {} }),
    ).rejects.toMatchObject({ code: 'NETWORK_ERROR', status: 0 });
    expect(networkModule.getNetworkState()).toMatchObject({ online: false, unconfirmedWrites: 1 });
  });
});
