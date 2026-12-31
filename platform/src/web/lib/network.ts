import { useSyncExternalStore } from 'react';

export interface NetworkState {
  online: boolean;
  reason: 'browser' | 'server' | null;
  checking: boolean;
  lastSyncAt: string | null;
  unconfirmedWrites: number;
}

let state: NetworkState = {
  online: typeof navigator === 'undefined' ? true : navigator.onLine,
  reason: null,
  checking: false,
  lastSyncAt: null,
  unconfirmedWrites: 0,
};
let initialized = false;
let checkSequence = 0;
const listeners = new Set<() => void>();

function update(patch: Partial<NetworkState>): void {
  const next = { ...state, ...patch };
  if (
    next.online === state.online
    && next.reason === state.reason
    && next.checking === state.checking
    && next.lastSyncAt === state.lastSyncAt
    && next.unconfirmedWrites === state.unconfirmedWrites
  ) return;
  state = next;
  for (const listener of listeners) listener();
}

export async function checkConnectivity(): Promise<boolean> {
  if (typeof window === 'undefined') return true;
  const sequence = ++checkSequence;
  update({ checking: true });
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 4000);
  try {
    const response = await fetch('/api/health', { cache: 'no-store', signal: controller.signal });
    if (sequence !== checkSequence) return state.online;
    if (response.ok) update({ online: true, reason: null, checking: false, lastSyncAt: new Date().toISOString() });
    else update({ online: false, reason: 'server', checking: false });
    return response.ok;
  } catch {
    if (sequence !== checkSequence) return state.online;
    update({ online: false, reason: navigator.onLine ? 'server' : 'browser', checking: false });
    return false;
  } finally {
    window.clearTimeout(timer);
  }
}

function initialize(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;
  window.addEventListener('offline', () => {
    update({ online: false, reason: 'browser', checking: false });
  });
  window.addEventListener('online', () => {
    update({ online: false, reason: 'browser', checking: true });
    void checkConnectivity();
  });
  if (state.online) void checkConnectivity();
}

function subscribe(listener: () => void): () => void {
  initialize();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useNetworkState(): NetworkState {
  return useSyncExternalStore(subscribe, () => state, () => state);
}

export function getNetworkState(): NetworkState {
  return state;
}

export function reportRequestSuccess(): void {
  if (typeof window === 'undefined') return;
  if (!state.online || state.reason === 'server') {
    update({ online: true, reason: null, checking: false, lastSyncAt: new Date().toISOString() });
  }
}

export function reportNetworkFailure(method: string): void {
  if (typeof window === 'undefined') return;
  const write = method.toUpperCase() !== 'GET' && method.toUpperCase() !== 'HEAD';
  update({
    online: false,
    reason: navigator.onLine ? 'server' : 'browser',
    checking: false,
    ...(write ? { unconfirmedWrites: state.unconfirmedWrites + 1 } : {}),
  });
}

export function acknowledgeUnconfirmedWrites(): void {
  update({ unconfirmedWrites: 0 });
}
