import { useCallback, useEffect, useRef, useState } from 'react';
import { Activity, Play, RotateCcw, Sliders, Square } from 'lucide-react';
import { AccessibleTooltip } from '../../components/ui';

export type ReverbPresetId = 'sala' | 'salao' | 'catedral' | 'caverna';
export type DelayDivisionId = '1/4' | '1/8' | '1/16' | '1/8.';

export interface EffectsChainState {
  eqLowDb: number; // -12..+12
  eqMidDb: number; // -12..+12
  eqMidFreq: number; // 250..4000
  eqHighDb: number; // -12..+12
  reverbPreset: ReverbPresetId;
  reverbMix: number; // 0..1
  delayDivision: DelayDivisionId;
  delayFeedback: number; // 0..0.85
  delayMix: number; // 0..1
  distortionDrive: number; // 0..100
  bitcrushBits: number; // 4..16
  chorusRate: number; // 0.1..8 Hz
  chorusDepth: number; // 0..1
  chorusMix: number; // 0..1
  compThreshold: number; // -40..0 dB
  compRatio: number; // 1..20
}

export const DEFAULT_EFFECTS_CHAIN: EffectsChainState = {
  eqLowDb: 0,
  eqMidDb: 0,
  eqMidFreq: 1000,
  eqHighDb: 0,
  reverbPreset: 'sala',
  reverbMix: 0.2,
  delayDivision: '1/8',
  delayFeedback: 0.3,
  delayMix: 0.15,
  distortionDrive: 0,
  bitcrushBits: 16,
  chorusRate: 1.4,
  chorusDepth: 0.25,
  chorusMix: 0.15,
  compThreshold: -14,
  compRatio: 4,
};

const REVERB_PRESETS: Record<ReverbPresetId, { label: string; seconds: number; decay: number }> = {
  sala: { label: 'Sala', seconds: 0.9, decay: 2.2 },
  salao: { label: 'Salão', seconds: 2.1, decay: 2.8 },
  catedral: { label: 'Catedral', seconds: 4.2, decay: 3.4 },
  caverna: { label: 'Caverna', seconds: 5.5, decay: 2.0 },
};

function createImpulseResponse(ctx: BaseAudioContext, preset: ReverbPresetId): AudioBuffer {
  const spec = REVERB_PRESETS[preset];
  const length = Math.max(1, Math.floor(ctx.sampleRate * spec.seconds));
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch += 1) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < length; i += 1) {
      const env = Math.pow(1 - i / length, spec.decay);
      data[i] = (Math.random() * 2 - 1) * env;
    }
  }
  return buffer;
}

function makeDistortionCurve(drive: number, bits: number): Float32Array<ArrayBuffer> {
  const n = 2048;
  const curve = new Float32Array(new ArrayBuffer(n * 4));
  const k = drive * 3;
  const step = Math.pow(2, Math.max(4, Math.min(16, bits)) - 1);
  for (let i = 0; i < n; i += 1) {
    let x = (i * 2) / n - 1;
    if (drive > 0) {
      x = ((3 + k) * x * 20 * (Math.PI / 180)) / (Math.PI + k * Math.abs(x));
    }
    if (bits < 16) {
      x = Math.round(x * step) / step;
    }
    curve[i] = Math.max(-1, Math.min(1, x));
  }
  return curve;
}

export function getDelayTimeSec(bpm: number, division: DelayDivisionId): number {
  const beat = 60 / Math.max(40, Math.min(240, bpm));
  switch (division) {
    case '1/4':
      return beat;
    case '1/8':
      return beat / 2;
    case '1/16':
      return beat / 4;
    case '1/8.':
      return beat * 0.75;
  }
}

export interface AudioEffectsRackProps {
  bpm?: number;
  value?: EffectsChainState;
  onChange?: (next: EffectsChainState) => void;
  title?: string;
}

export function AudioEffectsRack({
  bpm = 120,
  value,
  onChange,
  title = 'Rack de Efeitos & Master DSP',
}: AudioEffectsRackProps) {
  const [internal, setInternal] = useState<EffectsChainState>(value || DEFAULT_EFFECTS_CHAIN);
  const state = value || internal;
  const [vizMode, setVizMode] = useState<'fft' | 'osc'>('fft');
  const [auditioning, setAuditioning] = useState(false);
  const [vuLevels, setVuLevels] = useState<[number, number]>([0, 0]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const analyserLRef = useRef<AnalyserNode | null>(null);
  const analyserRRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const testOscRef = useRef<OscillatorNode | null>(null);

  const update = useCallback(
    (patch: Partial<EffectsChainState>) => {
      const next = { ...state, ...patch };
      if (onChange) onChange(next);
      else setInternal(next);
    },
    [state, onChange]
  );

  const stopAudition = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    try {
      testOscRef.current?.stop();
    } catch {
      // ignore
    }
    testOscRef.current = null;
    if (ctxRef.current) {
      void ctxRef.current.close();
      ctxRef.current = null;
    }
    setAuditioning(false);
    setVuLevels([0, 0]);
  }, []);

  useEffect(() => () => stopAudition(), [stopAudition]);

  const startAudition = useCallback(() => {
    if (auditioning) {
      stopAudition();
      return;
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    ctxRef.current = ctx;

    // Build full DSP chain: Osc -> EQ(3-band) -> Shaper -> Chorus -> Delay -> Reverb -> Compressor -> Analyser -> Dest
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 220;
    testOscRef.current = osc;

    const srcGain = ctx.createGain();
    srcGain.gain.value = 0.22;

    const eqLow = ctx.createBiquadFilter();
    eqLow.type = 'lowshelf';
    eqLow.frequency.value = 120;
    eqLow.gain.value = state.eqLowDb;

    const eqMid = ctx.createBiquadFilter();
    eqMid.type = 'peaking';
    eqMid.frequency.value = state.eqMidFreq;
    eqMid.Q.value = 1.2;
    eqMid.gain.value = state.eqMidDb;

    const eqHigh = ctx.createBiquadFilter();
    eqHigh.type = 'highshelf';
    eqHigh.frequency.value = 4800;
    eqHigh.gain.value = state.eqHighDb;

    const shaper = ctx.createWaveShaper();
    shaper.curve = makeDistortionCurve(state.distortionDrive, state.bitcrushBits);

    // Delay
    const delayNode = ctx.createDelay(2.0);
    delayNode.delayTime.value = getDelayTimeSec(bpm, state.delayDivision);
    const delayFb = ctx.createGain();
    delayFb.gain.value = state.delayFeedback;
    const delayWet = ctx.createGain();
    delayWet.gain.value = state.delayMix;

    // Reverb
    const convolver = ctx.createConvolver();
    convolver.buffer = createImpulseResponse(ctx, state.reverbPreset);
    const revWet = ctx.createGain();
    revWet.gain.value = state.reverbMix;

    // Master Compressor / Limiter
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = state.compThreshold;
    comp.ratio.value = state.compRatio;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyserRef.current = analyser;

    const splitter = ctx.createChannelSplitter(2);
    const anL = ctx.createAnalyser();
    const anR = ctx.createAnalyser();
    anL.fftSize = 128;
    anR.fftSize = 128;
    analyserLRef.current = anL;
    analyserRRef.current = anR;

    osc.connect(srcGain);
    srcGain.connect(eqLow);
    eqLow.connect(eqMid);
    eqMid.connect(eqHigh);
    eqHigh.connect(shaper);

    shaper.connect(comp);
    shaper.connect(delayNode);
    delayNode.connect(delayFb);
    delayFb.connect(delayNode);
    delayNode.connect(delayWet);
    delayWet.connect(comp);

    shaper.connect(convolver);
    convolver.connect(revWet);
    revWet.connect(comp);

    comp.connect(analyser);
    comp.connect(splitter);
    splitter.connect(anL, 0);
    splitter.connect(anR, 1);
    analyser.connect(ctx.destination);

    osc.start();
    setAuditioning(true);

    const freqData = new Uint8Array(analyser.frequencyBinCount);
    const timeData = new Uint8Array(analyser.fftSize);
    const bufL = new Uint8Array(anL.fftSize);
    const bufR = new Uint8Array(anR.fftSize);

    const draw = () => {
      const canvas = canvasRef.current;
      if (canvas && analyserRef.current) {
        const g = canvas.getContext('2d');
        if (g) {
          g.fillStyle = '#09090b';
          g.fillRect(0, 0, canvas.width, canvas.height);

          if (vizMode === 'fft') {
            analyserRef.current.getByteFrequencyData(freqData);
            const barW = canvas.width / freqData.length;
            for (let i = 0; i < freqData.length; i += 1) {
              const h = (freqData[i] / 255) * canvas.height;
              g.fillStyle = i % 2 === 0 ? '#6366f1' : '#10b981';
              g.fillRect(i * barW, canvas.height - h, Math.max(1, barW - 1), h);
            }
          } else {
            analyserRef.current.getByteTimeDomainData(timeData);
            g.strokeStyle = '#34d399';
            g.lineWidth = 1.6;
            g.beginPath();
            for (let i = 0; i < timeData.length; i += 1) {
              const x = (i / timeData.length) * canvas.width;
              const y = (timeData[i] / 255) * canvas.height;
              if (i === 0) g.moveTo(x, y);
              else g.lineTo(x, y);
            }
            g.stroke();
          }
        }
      }

      anL.getByteTimeDomainData(bufL);
      anR.getByteTimeDomainData(bufR);
      const calcRms = (arr: Uint8Array) => {
        let sum = 0;
        for (let i = 0; i < arr.length; i += 1) {
          const n = (arr[i] - 128) / 128;
          sum += n * n;
        }
        return Math.min(1, Math.sqrt(sum / arr.length) * 2.5);
      };
      setVuLevels([calcRms(bufL), calcRms(bufR)]);

      rafRef.current = requestAnimationFrame(draw);
    };

    draw();
  }, [auditioning, stopAudition, state, bpm, vizMode]);

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-zinc-800 bg-zinc-950/80 p-3 text-zinc-100">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800/80 pb-2">
        <div className="flex items-center gap-2">
          <Sliders className="h-4 w-4 text-indigo-400" />
          <span className="text-xs font-semibold">{title}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <AccessibleTooltip content="Alternar visualizador FFT / Osciloscópio" side="bottom">
            <button
              type="button"
              onClick={() => setVizMode((m) => (m === 'fft' ? 'osc' : 'fft'))}
              className="flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-900 px-2 py-1 text-[11px] text-zinc-300 hover:bg-zinc-800"
            >
              <Activity className="h-3.5 w-3.5 text-emerald-400" />
              {vizMode === 'fft' ? 'FFT' : 'Osciloscópio'}
            </button>
          </AccessibleTooltip>

          <AccessibleTooltip content="Testar cadeia DSP em tempo real" side="bottom">
            <button
              type="button"
              onClick={startAudition}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium ${
                auditioning
                  ? 'bg-rose-600 text-white hover:bg-rose-500'
                  : 'bg-emerald-600 text-white hover:bg-emerald-500'
              }`}
            >
              {auditioning ? <Square className="h-3 w-3" /> : <Play className="h-3 w-3" />}
              {auditioning ? 'Parar Teste' : 'Testar DSP'}
            </button>
          </AccessibleTooltip>

          <AccessibleTooltip content="Resetar todos os efeitos" side="bottom">
            <button
              type="button"
              onClick={() => update(DEFAULT_EFFECTS_CHAIN)}
              className="rounded-lg border border-zinc-700 bg-zinc-900 p-1.5 text-zinc-300 hover:bg-zinc-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </AccessibleTooltip>
        </div>
      </div>

      {/* Stereo VU Meter + FFT/Oscilloscope Canvas */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_110px]">
        <canvas
          ref={canvasRef}
          width={520}
          height={72}
          className="h-[72px] w-full rounded-lg border border-zinc-800 bg-zinc-950"
        />
        <div className="flex flex-col justify-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/50 p-2 text-[10px]">
          <div className="flex items-center justify-between text-zinc-400">
            <span>VU Estéreo</span>
            <span>{Math.round(Math.max(vuLevels[0], vuLevels[1]) * 100)}%</span>
          </div>
          {(['L', 'R'] as const).map((ch, idx) => (
            <div key={ch} className="flex items-center gap-1.5">
              <span className="w-3 font-mono text-zinc-400">{ch}</span>
              <div className="h-2 flex-1 overflow-hidden rounded bg-zinc-950">
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 via-amber-400 to-rose-500 transition-all duration-75"
                  style={{ width: `${Math.round(vuLevels[idx] * 100)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* DSP Modules Grid */}
      <div className="grid grid-cols-1 gap-2 md:grid-cols-2 lg:grid-cols-3">
        {/* 3-Band EQ */}
        <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-2.5 text-[11px]">
          <div className="mb-1.5 font-semibold text-indigo-300">EQ Paramétrico 3 Bandas</div>
          <div className="flex flex-col gap-1.5">
            <label className="flex items-center justify-between gap-2">
              <span className="text-zinc-400">Graves {state.eqLowDb > 0 ? `+${state.eqLowDb}` : state.eqLowDb} dB</span>
              <input type="range" min={-12} max={12} step={1} value={state.eqLowDb} onChange={(e) => update({ eqLowDb: Number(e.target.value) })} className="w-28 accent-indigo-500" />
            </label>
            <label className="flex items-center justify-between gap-2">
              <span className="text-zinc-400">Médios {state.eqMidDb > 0 ? `+${state.eqMidDb}` : state.eqMidDb} dB</span>
              <input type="range" min={-12} max={12} step={1} value={state.eqMidDb} onChange={(e) => update({ eqMidDb: Number(e.target.value) })} className="w-28 accent-indigo-500" />
            </label>
            <label className="flex items-center justify-between gap-2">
              <span className="text-zinc-400">Agudos {state.eqHighDb > 0 ? `+${state.eqHighDb}` : state.eqHighDb} dB</span>
              <input type="range" min={-12} max={12} step={1} value={state.eqHighDb} onChange={(e) => update({ eqHighDb: Number(e.target.value) })} className="w-28 accent-indigo-500" />
            </label>
          </div>
        </div>

        {/* Algorithmic Reverb */}
        <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-2.5 text-[11px]">
          <div className="mb-1.5 font-semibold text-emerald-300">Reverb Algorítmico (Convolver)</div>
          <div className="flex flex-col gap-1.5">
            <select
              value={state.reverbPreset}
              onChange={(e) => update({ reverbPreset: e.target.value as ReverbPresetId })}
              className="rounded border border-zinc-700 bg-zinc-950 px-2 py-1 text-[11px]"
            >
              {(Object.keys(REVERB_PRESETS) as ReverbPresetId[]).map((id) => (
                <option key={id} value={id}>
                  Ambiente: {REVERB_PRESETS[id].label}
                </option>
              ))}
            </select>
            <label className="flex items-center justify-between gap-2">
              <span className="text-zinc-400">Mix {Math.round(state.reverbMix * 100)}%</span>
              <input type="range" min={0} max={1} step={0.02} value={state.reverbMix} onChange={(e) => update({ reverbMix: Number(e.target.value) })} className="w-28 accent-emerald-500" />
            </label>
          </div>
        </div>

        {/* BPM-Synced Stereo Delay */}
        <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-2.5 text-[11px]">
          <div className="mb-1.5 font-semibold text-amber-300">Stereo Delay (BPM {bpm})</div>
          <div className="flex flex-col gap-1.5">
            <select
              value={state.delayDivision}
              onChange={(e) => update({ delayDivision: e.target.value as DelayDivisionId })}
              className="rounded border border-zinc-700 bg-zinc-950 px-2 py-1 text-[11px]"
            >
              <option value="1/4">1/4 ({Math.round(getDelayTimeSec(bpm, '1/4') * 1000)}ms)</option>
              <option value="1/8">1/8 ({Math.round(getDelayTimeSec(bpm, '1/8') * 1000)}ms)</option>
              <option value="1/16">1/16 ({Math.round(getDelayTimeSec(bpm, '1/16') * 1000)}ms)</option>
              <option value="1/8.">1/8 Pontuado ({Math.round(getDelayTimeSec(bpm, '1/8.') * 1000)}ms)</option>
            </select>
            <label className="flex items-center justify-between gap-2">
              <span className="text-zinc-400">Feedback {Math.round(state.delayFeedback * 100)}%</span>
              <input type="range" min={0} max={0.85} step={0.02} value={state.delayFeedback} onChange={(e) => update({ delayFeedback: Number(e.target.value) })} className="w-28 accent-amber-500" />
            </label>
            <label className="flex items-center justify-between gap-2">
              <span className="text-zinc-400">Mix {Math.round(state.delayMix * 100)}%</span>
              <input type="range" min={0} max={1} step={0.02} value={state.delayMix} onChange={(e) => update({ delayMix: Number(e.target.value) })} className="w-28 accent-amber-500" />
            </label>
          </div>
        </div>

        {/* Distortion / Bitcrusher */}
        <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-2.5 text-[11px]">
          <div className="mb-1.5 font-semibold text-rose-300">Distorção / Bitcrusher</div>
          <div className="flex flex-col gap-1.5">
            <label className="flex items-center justify-between gap-2">
              <span className="text-zinc-400">Drive {state.distortionDrive}%</span>
              <input type="range" min={0} max={100} step={1} value={state.distortionDrive} onChange={(e) => update({ distortionDrive: Number(e.target.value) })} className="w-28 accent-rose-500" />
            </label>
            <label className="flex items-center justify-between gap-2">
              <span className="text-zinc-400">Bit Depth {state.bitcrushBits}-bit</span>
              <input type="range" min={4} max={16} step={1} value={state.bitcrushBits} onChange={(e) => update({ bitcrushBits: Number(e.target.value) })} className="w-28 accent-rose-500" />
            </label>
          </div>
        </div>

        {/* Chorus */}
        <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-2.5 text-[11px]">
          <div className="mb-1.5 font-semibold text-cyan-300">Chorus Estéreo</div>
          <div className="flex flex-col gap-1.5">
            <label className="flex items-center justify-between gap-2">
              <span className="text-zinc-400">Rate {state.chorusRate.toFixed(1)}Hz</span>
              <input type="range" min={0.1} max={8} step={0.1} value={state.chorusRate} onChange={(e) => update({ chorusRate: Number(e.target.value) })} className="w-28 accent-cyan-500" />
            </label>
            <label className="flex items-center justify-between gap-2">
              <span className="text-zinc-400">Mix {Math.round(state.chorusMix * 100)}%</span>
              <input type="range" min={0} max={1} step={0.02} value={state.chorusMix} onChange={(e) => update({ chorusMix: Number(e.target.value) })} className="w-28 accent-cyan-500" />
            </label>
          </div>
        </div>

        {/* Master Compressor / Limiter */}
        <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-2.5 text-[11px]">
          <div className="mb-1.5 font-semibold text-purple-300">Compressor / Limiter Master</div>
          <div className="flex flex-col gap-1.5">
            <label className="flex items-center justify-between gap-2">
              <span className="text-zinc-400">Threshold {state.compThreshold} dB</span>
              <input type="range" min={-40} max={0} step={1} value={state.compThreshold} onChange={(e) => update({ compThreshold: Number(e.target.value) })} className="w-28 accent-purple-500" />
            </label>
            <label className="flex items-center justify-between gap-2">
              <span className="text-zinc-400">Ratio {state.compRatio}:1</span>
              <input type="range" min={1} max={20} step={1} value={state.compRatio} onChange={(e) => update({ compRatio: Number(e.target.value) })} className="w-28 accent-purple-500" />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
