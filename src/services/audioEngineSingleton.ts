/**
 * Unified Web Audio API Singleton for O-DIRÃ.
 *
 * - Maintains a single shared AudioContext across all modules.
 * - Automatically calls `suspend()` after idle timeout to save CPU/battery.
 * - Resumes cleanly on user gesture (`resumeAudioContext()`).
 * - Disconnects oscillators and AudioBufferSourceNodes strictly in `onended`.
 * - Provides an LRU cache for decoded AudioBuffers.
 */

const IDLE_SUSPEND_MS = 30_000;
const MAX_BUFFER_CACHE_ENTRIES = 48;

let sharedCtx: AudioContext | null = null;
let idleTimer: ReturnType<typeof setTimeout> | null = null;
const decodedBufferCache = new Map<string, AudioBuffer>();

function getAudioContextConstructor(): (new () => AudioContext) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    AudioContext?: new () => AudioContext;
    webkitAudioContext?: new () => AudioContext;
  };
  return w.AudioContext || w.webkitAudioContext || null;
}

function scheduleIdleSuspend(): void {
  if (idleTimer !== null) clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    idleTimer = null;
    if (sharedCtx && sharedCtx.state === 'running') {
      void sharedCtx.suspend().catch(() => undefined);
    }
  }, IDLE_SUSPEND_MS);
}

export function getSharedAudioContext(): AudioContext | null {
  if (!sharedCtx) {
    const Ctor = getAudioContextConstructor();
    if (!Ctor) return null;
    sharedCtx = new Ctor();
  }
  scheduleIdleSuspend();
  return sharedCtx;
}

export async function resumeSharedAudioContext(): Promise<AudioContext | null> {
  const ctx = getSharedAudioContext();
  if (!ctx) return null;
  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      // Ignore autoplay restriction until next user gesture
    }
  }
  scheduleIdleSuspend();
  return ctx;
}

/**
 * Connects and starts an OscillatorNode or AudioBufferSourceNode, ensuring
 * disconnection happens strictly inside `onended` to prevent audio graph leaks.
 */
export function playAndAutoDisconnect(
  source: OscillatorNode | AudioBufferSourceNode,
  destination: AudioNode,
  extraNodesToDisconnect: AudioNode[] = [],
  startTime = 0,
  stopTime?: number
): void {
  source.connect(destination);
  source.onended = () => {
    try {
      source.disconnect();
    } catch {
      // Ignore
    }
    for (const node of extraNodesToDisconnect) {
      try {
        node.disconnect();
      } catch {
        // Ignore
      }
    }
    scheduleIdleSuspend();
  };
  source.start(startTime);
  if (typeof stopTime === 'number') {
    source.stop(stopTime);
  }
}

/**
 * Decodes an ArrayBuffer into an AudioBuffer with an LRU cache keyed by `cacheKey`.
 */
export async function decodeAudioBufferCached(
  cacheKey: string,
  arrayBuffer: ArrayBuffer
): Promise<AudioBuffer | null> {
  const existing = decodedBufferCache.get(cacheKey);
  if (existing) {
    // Refresh LRU order
    decodedBufferCache.delete(cacheKey);
    decodedBufferCache.set(cacheKey, existing);
    return existing;
  }

  const ctx = getSharedAudioContext();
  if (!ctx) return null;

  const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
  decodedBufferCache.set(cacheKey, decoded);

  if (decodedBufferCache.size > MAX_BUFFER_CACHE_ENTRIES) {
    const oldestKey = decodedBufferCache.keys().next().value;
    if (oldestKey !== undefined) {
      decodedBufferCache.delete(oldestKey);
    }
  }
  return decoded;
}

export function clearAudioBufferCache(): void {
  decodedBufferCache.clear();
}

export function getAudioBufferCacheSize(): number {
  return decodedBufferCache.size;
}
