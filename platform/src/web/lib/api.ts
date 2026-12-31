import { getNetworkState, reportNetworkFailure, reportRequestSuccess } from './network';

export const TOKEN_KEY = 'hd2_token';

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(message: string, status: number, code = 'API_ERROR', details?: unknown) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

let token: string | null = null;
let unauthorizedHandler: (() => void) | null = null;
const activeRequests = new Set<AbortController>();

export function cancelAllApiRequests(): void {
  for (const controller of activeRequests) controller.abort();
  activeRequests.clear();
}

export function loadStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    token = window.localStorage.getItem(TOKEN_KEY);
  } catch {
    token = null;
  }
  return token;
}

export function getApiToken(): string | null {
  return token;
}

export function setApiToken(next: string | null): void {
  token = next;
  if (typeof window === 'undefined') return;
  try {
    if (next) window.localStorage.setItem(TOKEN_KEY, next);
    else window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Storage can be unavailable in restricted WebViews; the in-memory token still works for this session.
  }
}

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return 'Не удалось выполнить действие. Попробуйте ещё раз.';
}

export async function api<T>(path: string, options: { method?: string; body?: unknown; signal?: AbortSignal } = {}): Promise<T> {
  const method = (options.method ?? 'GET').toUpperCase();
  if (!getNetworkState().online && method !== 'GET' && method !== 'HEAD') {
    throw new ApiClientError(
      'Нет соединения с сервером. Изменение не отправлено и не сохранено. После восстановления сети повторите действие.',
      0,
      'OFFLINE_WRITE_BLOCKED',
    );
  }
  const headers = new Headers();
  headers.set('accept', 'application/json');
  if (options.body !== undefined) headers.set('content-type', 'application/json');
  if (token) headers.set('authorization', `Bearer ${token}`);
  const controller = new AbortController();
  activeRequests.add(controller);
  const forwardAbort = () => controller.abort();
  if (options.signal) {
    if (options.signal.aborted) controller.abort();
    else options.signal.addEventListener('abort', forwardAbort, { once: true });
  }
  let response: Response;
  try {
    response = await fetch(path, {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: controller.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    reportNetworkFailure(method);
    throw new ApiClientError('Нет соединения с сервером. Проверьте интернет и попробуйте снова.', 0, 'NETWORK_ERROR');
  } finally {
    activeRequests.delete(controller);
    options.signal?.removeEventListener('abort', forwardAbort);
  }
  reportRequestSuccess();
  const text = await response.text();
  let payload: unknown = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }
  if (!response.ok) {
    const envelope = payload as { error?: { code?: string; message?: string; details?: unknown } } | null;
    if (response.status === 401 && token) {
      unauthorizedHandler?.();
    }
    throw new ApiClientError(
      envelope?.error?.message ?? `Ошибка сервера (${response.status})`,
      response.status,
      envelope?.error?.code ?? 'API_ERROR',
      envelope?.error?.details,
    );
  }
  return payload as T;
}
