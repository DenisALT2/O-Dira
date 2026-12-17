/**
 * O-DIRÃ — Micro-Sons Táteis de Interface (Web Audio API Procedural)
 * Sintetizador leve de feedback tátil para interações de UI.
 * Sem mídia gerada por IA e sem sons ambientes contínuos.
 */

export type UiSoundKind =
  | 'click'
  | 'switch'
  | 'palette'
  | 'dice'
  | 'crit'
  | 'fumble'
  | 'success'
  | 'ping'
  | 'toggle';

const STORAGE_KEY = 'odira_ui_sound_enabled';
const VOLUME_STORAGE_KEY = 'odira_ui_sound_volume';
const listeners = new Set<(enabled: boolean) => void>();

let audioCtx: AudioContext | null = null;
let enabledCache: boolean | null = null;
let uiVolumeCache: number | null = null;
let globalMasterMultiplier = 1;

function readInitialVolume(): number {
  if (uiVolumeCache !== null) return uiVolumeCache;
  try {
    const raw = window.localStorage.getItem(VOLUME_STORAGE_KEY);
    const parsed = raw !== null ? Number(raw) : 0.7;
    uiVolumeCache = Number.isFinite(parsed) ? Math.max(0, Math.min(1, parsed)) : 0.7;
  } catch {
    uiVolumeCache = 0.7;
  }
  return uiVolumeCache;
}

export function getUiSoundVolume(): number {
  return readInitialVolume();
}

export function setUiSoundVolume(volume: number): void {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : 0.7));
  uiVolumeCache = clamped;
  try {
    window.localStorage.setItem(VOLUME_STORAGE_KEY, String(clamped));
  } catch {
    // ignore storage errors
  }
}

export function setGlobalUiAudioMultiplier(masterVolume: number, muted: boolean): void {
  globalMasterMultiplier = muted ? 0 : Math.max(0, Math.min(1, masterVolume));
}

function readInitialEnabled(): boolean {
  if (enabledCache !== null) return enabledCache;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    enabledCache = raw === null ? true : raw === '1';
  } catch {
    enabledCache = true;
  }
  return enabledCache;
}

export function isUiSoundEnabled(): boolean {
  return readInitialEnabled();
}

export function setUiSoundEnabled(enabled: boolean): void {
  enabledCache = enabled;
  try {
    window.localStorage.setItem(STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // ignore storage errors
  }
  listeners.forEach((fn) => fn(enabled));
}

export function toggleUiSound(): boolean {
  const next = !isUiSoundEnabled();
  setUiSoundEnabled(next);
  if (next) {
    playUiSound('toggle');
  }
  return next;
}

export function subscribeUiSound(listener: (enabled: boolean) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    try {
      audioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => undefined);
  }
  return audioCtx;
}

function playTone(
  ctx: AudioContext,
  freqStart: number,
  freqEnd: number,
  durationSec: number,
  gainPeak: number,
  type: OscillatorType = 'sine',
  delaySec = 0
): void {
  const scaledPeak = gainPeak * readInitialVolume() * globalMasterMultiplier;
  if (scaledPeak <= 0.0001) return;
  const now = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, now);
  if (freqEnd !== freqStart) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + durationSec);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(scaledPeak, now + Math.min(0.008, durationSec * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durationSec + 0.01);
}

export function playUiSound(kind: UiSoundKind = 'click'): void {
  if (!readInitialEnabled() || globalMasterMultiplier <= 0 || readInitialVolume() <= 0) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    switch (kind) {
      case 'click':
        playTone(ctx, 560, 380, 0.032, 0.035, 'triangle');
        break;
      case 'toggle':
        playTone(ctx, 440, 620, 0.045, 0.035, 'sine');
        break;
      case 'switch':
        playTone(ctx, 360, 520, 0.055, 0.032, 'sine');
        playTone(ctx, 520, 680, 0.045, 0.02, 'triangle', 0.025);
        break;
      case 'palette':
        playTone(ctx, 480, 740, 0.06, 0.03, 'sine');
        playTone(ctx, 740, 960, 0.05, 0.018, 'sine', 0.03);
        break;
      case 'dice': {
        // Short multi-tap wooden rattle
        const freqs = [310, 420, 280, 510, 390];
        freqs.forEach((f, idx) => {
          playTone(ctx, f, f * 0.72, 0.028, 0.038, 'triangle', idx * 0.032);
        });
        break;
      }
      case 'crit':
        playTone(ctx, 523.25, 523.25, 0.09, 0.045, 'triangle', 0);
        playTone(ctx, 659.25, 659.25, 0.09, 0.045, 'triangle', 0.06);
        playTone(ctx, 783.99, 1046.5, 0.16, 0.05, 'sine', 0.12);
        break;
      case 'fumble':
        playTone(ctx, 260, 190, 0.12, 0.045, 'sawtooth', 0);
        playTone(ctx, 185, 110, 0.16, 0.04, 'triangle', 0.09);
        break;
      case 'success':
        playTone(ctx, 520, 660, 0.06, 0.035, 'sine', 0);
        playTone(ctx, 660, 880, 0.09, 0.035, 'sine', 0.05);
        break;
      case 'ping':
        playTone(ctx, 880, 1320, 0.09, 0.035, 'sine', 0);
        playTone(ctx, 1320, 880, 0.12, 0.02, 'sine', 0.07);
        break;
    }
  } catch {
    // ignore Web Audio errors on locked contexts
  }
}
