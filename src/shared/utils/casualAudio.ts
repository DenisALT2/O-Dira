// Procedural Web Audio synthesizer for Casual Games (zero external asset dependencies)

let sharedCtx: AudioContext | null = null;
let globalMuted = false;
let casualVolume = 0.8;
let globalMasterVolume = 1;
let globalMasterMuted = false;

function getEffectiveCasualVolume(): number {
  if (globalMuted || globalMasterMuted) return 0;
  return Math.max(0, Math.min(1, casualVolume * globalMasterVolume));
}

function getCtx(): AudioContext | null {
  if (getEffectiveCasualVolume() <= 0 || typeof window === 'undefined') return null;
  try {
    if (!sharedCtx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      sharedCtx = new AC();
    }
    if (sharedCtx.state === 'suspended') {
      void sharedCtx.resume().catch(() => {});
    }
    return sharedCtx;
  } catch {
    return null;
  }
}

export function setCasualAudioMuted(muted: boolean) {
  globalMuted = muted;
}

export function isCasualAudioMuted(): boolean {
  return globalMuted;
}

export function setCasualAudioVolume(volume: number) {
  casualVolume = Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : 0.8));
}

export function getCasualAudioVolume(): number {
  return casualVolume;
}

export function setCasualGlobalMultiplier(masterVolume: number, masterMuted: boolean) {
  globalMasterVolume = Math.max(0, Math.min(1, Number.isFinite(masterVolume) ? masterVolume : 1));
  globalMasterMuted = masterMuted;
}

function jitter(base: number, pct = 0.06): number {
  return base * (1 + (Math.random() * 2 - 1) * pct);
}

function playTone(
  freqStart: number,
  freqEnd: number,
  duration: number,
  type: OscillatorType = 'triangle',
  gainPeak = 0.12,
  delay = 0
) {
  const ctx = getCtx();
  const vol = getEffectiveCasualVolume();
  if (!ctx || vol <= 0) return;
  const scaledPeak = gainPeak * vol;
  try {
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, freqStart), now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(scaledPeak, now + Math.min(0.015, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  } catch {
    // ignore headless/autoplay errors
  }
}

function playNoise(duration: number, gainPeak = 0.09, filterHz = 900) {
  const ctx = getCtx();
  const vol = getEffectiveCasualVolume();
  if (!ctx || vol <= 0) return;
  const scaledPeak = gainPeak * vol;
  try {
    const sampleRate = ctx.sampleRate;
    const len = Math.max(1, Math.floor(sampleRate * duration));
    const buffer = ctx.createBuffer(1, len, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterHz;
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(scaledPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  } catch {
    // ignore
  }
}

export const casualSfx = {
  click: () => playTone(jitter(520), 380, 0.05, 'triangle', 0.07),
  move: () => playTone(jitter(260), 190, 0.06, 'sine', 0.09),
  capture: () => {
    playNoise(0.08, 0.12, 1200);
    playTone(jitter(320), 140, 0.11, 'triangle', 0.13);
  },
  check: () => {
    playTone(620, 620, 0.08, 'sawtooth', 0.09, 0);
    playTone(880, 880, 0.14, 'sawtooth', 0.1, 0.08);
  },
  jump: () => playTone(jitter(260), jitter(560), 0.12, 'sine', 0.1),
  land: () => playTone(jitter(140), 75, 0.06, 'triangle', 0.07),
  eat: () => {
    playTone(jitter(520), jitter(780), 0.09, 'sine', 0.11, 0);
    playTone(jitter(780), jitter(1040), 0.09, 'triangle', 0.09, 0.05);
  },
  gem: () => {
    playTone(jitter(740), 1100, 0.09, 'sine', 0.1, 0);
    playTone(jitter(1100), 1480, 0.14, 'triangle', 0.1, 0.06);
  },
  switch: () => playTone(jitter(420), 680, 0.08, 'square', 0.06),
  flip: () => playTone(jitter(440), 620, 0.06, 'sine', 0.07),
  match: () => {
    playTone(523, 523, 0.08, 'triangle', 0.1, 0);
    playTone(659, 659, 0.08, 'triangle', 0.1, 0.07);
    playTone(784, 784, 0.15, 'triangle', 0.11, 0.14);
  },
  shoot: () => playTone(jitter(640), 220, 0.07, 'square', 0.05),
  zap: () => playTone(jitter(980), 340, 0.09, 'sawtooth', 0.06),
  explosion: () => {
    playNoise(0.22, 0.14, 520);
    playTone(120, 42, 0.22, 'sawtooth', 0.12);
  },
  blockBreak: () => {
    playNoise(0.09, 0.14, 1400);
    playTone(jitter(180), 95, 0.08, 'square', 0.08);
  },
  blockPlace: () => {
    playTone(jitter(240), 340, 0.065, 'triangle', 0.11);
  },
  victory: () => {
    [523, 659, 784, 1046].forEach((hz, i) => {
      playTone(hz, hz, 0.16, 'triangle', 0.11, i * 0.09);
    });
  },
  fuse: () => {
    playNoise(0.28, 0.08, 2800);
    playTone(jitter(820), 1240, 0.24, 'sawtooth', 0.045);
  },
  jumpscare: () => {
    playNoise(0.65, 0.24, 2400);
    playTone(195, 760, 0.42, 'sawtooth', 0.16, 0);
    playTone(230, 910, 0.45, 'square', 0.12, 0.02);
    playTone(92, 58, 0.55, 'sawtooth', 0.15, 0.04);
  },
  defeat: () => {
    [340, 290, 220, 150].forEach((hz, i) => {
      playTone(hz, hz * 0.92, 0.16, 'sawtooth', 0.08, i * 0.1);
    });
  },
};
