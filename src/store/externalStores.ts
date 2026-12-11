import { useSyncExternalStore } from 'react';

type Listener = () => void;

export interface ExternalStore<T> {
  getSnapshot: () => T;
  subscribe: (listener: Listener) => () => void;
  setState: (updater: T | ((prev: T) => T)) => void;
}

export function createExternalStore<T>(initialState: T): ExternalStore<T> {
  let state: T = Object.freeze(
    typeof initialState === 'object' && initialState !== null
      ? { ...initialState }
      : initialState
  ) as T;
  const listeners = new Set<Listener>();

  const getSnapshot = () => state;

  const subscribe = (listener: Listener) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };

  const setState = (updater: T | ((prev: T) => T)) => {
    const next = typeof updater === 'function' ? (updater as (p: T) => T)(state) : updater;
    if (Object.is(next, state)) return;
    state = Object.freeze(
      typeof next === 'object' && next !== null ? { ...next } : next
    ) as T;
    listeners.forEach((l) => l());
  };

  return { getSnapshot, subscribe, setState };
}

export function useExternalStore<T>(store: ExternalStore<T>): T {
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
}

/* ============================================================================
 * HIGH-FREQUENCY SLICES (Audio Clock, VTT/MoodBoard Drag, Mastery Counters)
 * ============================================================================ */

export interface AudioClockSnapshot {
  currentTimeSec: number;
  durationSec: number;
  playing: boolean;
}

export const audioClockStore = createExternalStore<AudioClockSnapshot>({
  currentTimeSec: 0,
  durationSec: 0,
  playing: false,
});

export interface CanvasDragSnapshot {
  activeId: string | null;
  x: number;
  y: number;
  surface: 'vtt' | 'moodboard' | null;
}

export const canvasDragStore = createExternalStore<CanvasDragSnapshot>({
  activeId: null,
  x: 0,
  y: 0,
  surface: null,
});

export interface MasteryCountersSnapshot {
  totalXp: number;
  completedModules: number;
  streakDays: number;
}

export const masteryCounterStore = createExternalStore<MasteryCountersSnapshot>({
  totalXp: 0,
  completedModules: 0,
  streakDays: 0,
});

/**
 * Throttles high-frequency P2P drag broadcasts to 15–20 Hz (default 55 ms ≈ 18 Hz).
 */
export function createP2pDragThrottle<T>(
  sendFn: (payload: T) => void,
  intervalMs = 55
): (payload: T) => void {
  let lastSentAt = 0;
  return (payload: T) => {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - lastSentAt >= intervalMs) {
      lastSentAt = now;
      sendFn(payload);
    }
  };
}
