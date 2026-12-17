/**
 * Central Web Audio Hub for the Músico module.
 * Lazily manages a single AudioContext, master GainNode, DynamicsCompressorNode,
 * and AnalyserNode (fftSize = 1024), plus coherent playback ownership across tabs.
 */

export type MusicAudioOwner =
  | 'vinyl'
  | 'daw'
  | 'pianoroll'
  | 'sequencer'
  | 'soundcraft'
  | 'sfx'
  | 'voice'
  | 'midi';

export const AUDIO_OWNER_LABELS: Record<MusicAudioOwner, string> = {
  vinyl: 'Vitrola',
  daw: 'DAW Multipista',
  pianoroll: 'Piano-Roll',
  sequencer: 'Sequenciador',
  soundcraft: 'Áudio & EQ',
  sfx: 'Banco SFX',
  voice: 'Voz FX',
  midi: 'Controlador MIDI',
};

class MusicAudioHubImpl {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private analyser: AnalyserNode | null = null;
  private masterVolume = 0.85;

  private activeOwner: MusicAudioOwner | null = null;
  private activeStopFn: (() => void) | null = null;
  private cleanups = new Map<MusicAudioOwner, Set<() => void>>();
  private listeners = new Set<() => void>();
  private meterBuffer: Uint8Array<ArrayBuffer> | null = null;

  private notify(): void {
    for (const listener of this.listeners) {
      try {
        listener();
      } catch {
        // ignore subscriber errors
      }
    }
  }

  /**
   * Lazily creates or resumes the shared AudioContext and master DSP chain:
   * masterGain -> DynamicsCompressorNode -> AnalyserNode (1024) -> destination.
   */
  public getContext(): AudioContext {
    if (!this.ctx || this.ctx.state === 'closed') {
      const win = window as unknown as {
        __odiraSharedAudioCtx?: AudioContext;
        webkitAudioContext?: typeof AudioContext;
      };
      if (!win.__odiraSharedAudioCtx || win.__odiraSharedAudioCtx.state === 'closed') {
        const AudioCtx = window.AudioContext || win.webkitAudioContext!;
        win.__odiraSharedAudioCtx = new AudioCtx();
      }
      this.ctx = win.__odiraSharedAudioCtx;

      const gain = this.ctx.createGain();
      gain.gain.value = this.masterVolume;

      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -12;
      comp.knee.value = 18;
      comp.ratio.value = 4;
      comp.attack.value = 0.004;
      comp.release.value = 0.18;

      const analyser = this.ctx.createAnalyser();
      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0.82;

      gain.connect(comp);
      comp.connect(analyser);
      analyser.connect(this.ctx.destination);

      this.masterGain = gain;
      this.compressor = comp;
      this.analyser = analyser;
      this.meterBuffer = new Uint8Array(new ArrayBuffer(analyser.fftSize));
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }

    return this.ctx;
  }

  /**
   * Returns the master input GainNode routed through compressor + analyser.
   */
  public getMasterInput(): GainNode {
    this.getContext();
    return this.masterGain!;
  }

  /**
   * Claims active playback for `owner`. Stops any previous different owner cleanly.
   */
  public claimPlayback(owner: MusicAudioOwner, stopFn: () => void): void {
    if (this.activeOwner && this.activeOwner !== owner) {
      const prevStop = this.activeStopFn;
      this.activeOwner = null;
      this.activeStopFn = null;
      if (prevStop) {
        try {
          prevStop();
        } catch {
          // ignore cleanup error from previous owner
        }
      }
    }
    this.activeOwner = owner;
    this.activeStopFn = stopFn;
    this.notify();
  }

  /**
   * Stops playback if `owner` is currently active, and runs registered cleanups for `owner`.
   */
  public stopOwner(owner: MusicAudioOwner): void {
    let changed = false;
    if (this.activeOwner === owner) {
      const stopFn = this.activeStopFn;
      this.activeOwner = null;
      this.activeStopFn = null;
      changed = true;
      if (stopFn) {
        try {
          stopFn();
        } catch {
          // ignore
        }
      }
    }
    const ownerCleanups = this.cleanups.get(owner);
    if (ownerCleanups) {
      for (const fn of ownerCleanups) {
        try {
          fn();
        } catch {
          // ignore
        }
      }
    }
    if (changed) {
      this.notify();
    }
  }

  /**
   * Panic-stops all active playback and invokes every registered cleanup callback.
   */
  public stopAll(): void {
    const prevStop = this.activeStopFn;
    const hadActive = this.activeOwner !== null || prevStop !== null;
    this.activeOwner = null;
    this.activeStopFn = null;

    if (prevStop) {
      try {
        prevStop();
      } catch {
        // ignore
      }
    }

    for (const set of this.cleanups.values()) {
      for (const fn of set) {
        try {
          fn();
        } catch {
          // ignore
        }
      }
    }

    if (hadActive) {
      this.notify();
    }
  }

  /**
   * Registers an idempotent stop/cleanup callback for an owner.
   * Returns an unregister function for useEffect teardown.
   */
  public registerCleanup(owner: MusicAudioOwner, fn: () => void): () => void {
    let set = this.cleanups.get(owner);
    if (!set) {
      set = new Set();
      this.cleanups.set(owner, set);
    }
    set.add(fn);
    return () => {
      const current = this.cleanups.get(owner);
      if (!current) return;
      current.delete(fn);
      if (current.size === 0) {
        this.cleanups.delete(owner);
      }
    };
  }

  public setMasterVolume(v: number): void {
    const clamped = Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0.85));
    this.masterVolume = clamped;
    if (this.masterGain && this.ctx && this.ctx.state !== 'closed') {
      try {
        this.masterGain.gain.setTargetAtTime(clamped, this.ctx.currentTime, 0.015);
      } catch {
        this.masterGain.gain.value = clamped;
      }
    }
    this.notify();
  }

  public getMasterVolume(): number {
    return this.masterVolume;
  }

  public getActiveOwner(): MusicAudioOwner | null {
    return this.activeOwner;
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /**
   * Populates `out` with time-domain waveform bytes (0..255, 128 = silence).
   * Returns true if live audio context is active.
   */
  public getWaveform(out: Uint8Array<ArrayBuffer>): boolean {
    if (!this.analyser || !this.ctx || this.ctx.state !== 'running') {
      out.fill(128);
      return false;
    }
    this.analyser.getByteTimeDomainData(out);
    return true;
  }

  /**
   * Returns normalized peak/RMS level in [0, 1] from the master AnalyserNode.
   */
  public getPeakLevel(): number {
    if (!this.analyser || !this.ctx || this.ctx.state !== 'running') {
      return 0;
    }
    if (!this.meterBuffer || this.meterBuffer.length !== this.analyser.fftSize) {
      this.meterBuffer = new Uint8Array(new ArrayBuffer(this.analyser.fftSize));
    }
    this.analyser.getByteTimeDomainData(this.meterBuffer);
    let peak = 0;
    for (let i = 0; i < this.meterBuffer.length; i += 1) {
      const amp = Math.abs(this.meterBuffer[i] - 128) / 128;
      if (amp > peak) peak = amp;
    }
    return Math.min(1, peak);
  }
}

export const MusicAudioHub = new MusicAudioHubImpl();
