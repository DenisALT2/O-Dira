import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  Dices,
  Download,
  Play,
  RotateCcw,
  Save,
  Scissors,
  Sparkles,
  Square,
  Upload,
  Wand2,
} from 'lucide-react';
import { AccessibleTooltip, Button, IconButton, RangeSlider } from '../../../../shared/ui';
import type { SfxIconId } from '../../../../core/types/vault';
import { triggerBlobDownload } from '../../../../core/store/blobDb';
import { encodeWav16Bit } from '../../engine/synthEngine';
import { MusicAudioHub } from '../../engine/audioHub';

type SfxPresetId =
  | 'espada'
  | 'magia'
  | 'laser'
  | 'moeda'
  | 'explosao'
  | 'ui_click'
  | 'passo';

interface JsfxrParams {
  presetId: SfxPresetId;
  wave: OscillatorType | 'noise';
  freq: number; // Hz 60..2400
  sweep: number; // -1200..+1200 Hz
  decay: number; // 0.05..2.5s
  modFreq: number; // 0..60 Hz
  modDepth: number; // 0..300 Hz
}

const SFX_PRESETS: Record<
  SfxPresetId,
  { label: string; iconId: SfxIconId; category: string; params: Omit<JsfxrParams, 'presetId'> }
> = {
  espada: {
    label: 'Espada / Impacto',
    iconId: 'sword',
    category: 'Combate',
    params: { wave: 'sawtooth', freq: 520, sweep: -420, decay: 0.24, modFreq: 24, modDepth: 90 },
  },
  magia: {
    label: 'Magia / Portal',
    iconId: 'magic',
    category: 'Magia',
    params: { wave: 'sine', freq: 340, sweep: 580, decay: 0.95, modFreq: 12, modDepth: 140 },
  },
  laser: {
    label: 'Laser / Sci-Fi',
    iconId: 'laser',
    category: 'Sci-Fi',
    params: { wave: 'square', freq: 1400, sweep: -1100, decay: 0.28, modFreq: 32, modDepth: 45 },
  },
  moeda: {
    label: 'Moeda / Coleta',
    iconId: 'spark',
    category: 'Interface',
    params: { wave: 'triangle', freq: 880, sweep: 440, decay: 0.26, modFreq: 0, modDepth: 0 },
  },
  explosao: {
    label: 'Explosão',
    iconId: 'explosion',
    category: 'Impactos',
    params: { wave: 'noise', freq: 240, sweep: -180, decay: 0.85, modFreq: 8, modDepth: 60 },
  },
  ui_click: {
    label: 'UI Click',
    iconId: 'click',
    category: 'Interface',
    params: { wave: 'sine', freq: 1100, sweep: -400, decay: 0.07, modFreq: 0, modDepth: 0 },
  },
  passo: {
    label: 'Passo / Ambiente',
    iconId: 'footstep',
    category: 'Natureza',
    params: { wave: 'noise', freq: 320, sweep: -120, decay: 0.14, modFreq: 4, modDepth: 20 },
  },
};

function synthesizeJsfxrBuffer(params: JsfxrParams, sampleRate = 44100): AudioBuffer {
  const length = Math.max(1024, Math.floor(params.decay * sampleRate));
  const ctx = new OfflineAudioContext(1, length, sampleRate);
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  let phase = 0;

  for (let i = 0; i < length; i += 1) {
    const t = i / sampleRate;
    const progress = i / length;
    const env = Math.pow(1 - progress, 1.8);
    const mod = params.modFreq > 0 ? Math.sin(2 * Math.PI * params.modFreq * t) * params.modDepth : 0;
    const curFreq = Math.max(30, params.freq + params.sweep * progress + mod);
    phase += (2 * Math.PI * curFreq) / sampleRate;

    let sample = 0;
    if (params.wave === 'noise') {
      sample = (Math.random() * 2 - 1) * (1 - progress * 0.4);
    } else if (params.wave === 'square') {
      sample = Math.sin(phase) >= 0 ? 0.8 : -0.8;
    } else if (params.wave === 'sawtooth') {
      sample = ((phase / Math.PI) % 2) - 1;
    } else if (params.wave === 'triangle') {
      sample = (2 / Math.PI) * Math.asin(Math.sin(phase));
    } else {
      sample = Math.sin(phase);
    }
    data[i] = Math.max(-1, Math.min(1, sample * env * 0.85));
  }
  return buffer;
}

export interface SoundCraftViewProps {
  onSaveSfx?: (payload: {
    name: string;
    blob: Blob;
    duration: number;
    category: string;
    iconId: SfxIconId;
  }) => void;
  onNotify?: (msg: string) => void;
}

export function SoundCraftView({ onSaveSfx, onNotify }: SoundCraftViewProps) {
  const [sfxParams, setSfxParams] = useState<JsfxrParams>({
    presetId: 'espada',
    ...SFX_PRESETS.espada.params,
  });
  const [sfxName, setSfxName] = useState('Espada / Impacto');
  const [audioBuffer, setAudioBuffer] = useState<AudioBuffer>(() =>
    synthesizeJsfxrBuffer({ presetId: 'espada', ...SFX_PRESETS.espada.params })
  );
  const [selStart, setSelStart] = useState(0); // 0..1
  const [selEnd, setSelEnd] = useState(1); // 0..1
  const [speedRate, setSpeedRate] = useState(1); // 0.5..2.0
  const [isPlaying, setIsPlaying] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeSrcRef = useRef<AudioBufferSourceNode | null>(null);
  const draggingRef = useRef(false);

  const ensureCtx = useCallback(() => {
    return MusicAudioHub.getContext();
  }, []);

  const stopPlay = useCallback(() => {
    const src = activeSrcRef.current;
    activeSrcRef.current = null;
    if (src) {
      src.onended = null;
      try {
        src.stop();
        src.disconnect();
      } catch {
        // ignore
      }
    }
    setIsPlaying(false);
    if (MusicAudioHub.getActiveOwner() === 'sfx') {
      MusicAudioHub.stopOwner('sfx');
    }
  }, []);

  useEffect(() => {
    const unregister = MusicAudioHub.registerCleanup('sfx', () => {
      const src = activeSrcRef.current;
      activeSrcRef.current = null;
      if (src) {
        src.onended = null;
        try {
          src.stop();
          src.disconnect();
        } catch {
          // ignore
        }
      }
      setIsPlaying(false);
    });
    return () => {
      unregister();
      stopPlay();
    };
  }, [stopPlay]);

  // Draw waveform & selection region
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const g = canvas.getContext('2d');
    if (!g) return;
    const w = canvas.width;
    const h = canvas.height;
    g.fillStyle = '#09090b';
    g.fillRect(0, 0, w, h);

    // Selection highlight
    const x1 = Math.min(selStart, selEnd) * w;
    const x2 = Math.max(selStart, selEnd) * w;
    g.fillStyle = 'rgba(99, 102, 241, 0.22)';
    g.fillRect(x1, 0, Math.max(2, x2 - x1), h);

    // Center line
    g.strokeStyle = '#27272a';
    g.beginPath();
    g.moveTo(0, h / 2);
    g.lineTo(w, h / 2);
    g.stroke();

    // Waveform peaks
    const data = audioBuffer.getChannelData(0);
    const step = Math.max(1, Math.floor(data.length / w));
    g.strokeStyle = '#34d399';
    g.lineWidth = 1.2;
    g.beginPath();
    for (let x = 0; x < w; x += 1) {
      let min = 1;
      let max = -1;
      const start = x * step;
      for (let j = 0; j < step && start + j < data.length; j += 1) {
        const v = data[start + j];
        if (v < min) min = v;
        if (v > max) max = v;
      }
      const yTop = ((1 - max) / 2) * h;
      const yBot = ((1 - min) / 2) * h;
      g.moveTo(x, yTop);
      g.lineTo(x, yBot);
    }
    g.stroke();
  }, [audioBuffer, selStart, selEnd]);

  const playBuffer = useCallback(
    (buf: AudioBuffer = audioBuffer) => {
      stopPlay();
      const ctx = ensureCtx();
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = speedRate;
      src.connect(MusicAudioHub.getMasterInput());
      const startRatio = Math.min(selStart, selEnd);
      const endRatio = Math.max(selStart, selEnd);
      const offset = startRatio * buf.duration;
      const dur = Math.max(0.03, (endRatio - startRatio) * buf.duration);
      src.onended = () => {
        activeSrcRef.current = null;
        setIsPlaying(false);
        if (MusicAudioHub.getActiveOwner() === 'sfx') {
          MusicAudioHub.stopOwner('sfx');
        }
      };
      MusicAudioHub.claimPlayback('sfx', stopPlay);
      src.start(0, offset, dur);
      activeSrcRef.current = src;
      setIsPlaying(true);
    },
    [audioBuffer, speedRate, selStart, selEnd, stopPlay, ensureCtx]
  );

  const cloneBuffer = (src: AudioBuffer, newLength = src.length): AudioBuffer => {
    const ctx = ensureCtx();
    const copy = ctx.createBuffer(src.numberOfChannels, Math.max(1, newLength), src.sampleRate);
    return copy;
  };

  const applyCut = () => {
    const startIdx = Math.floor(Math.min(selStart, selEnd) * audioBuffer.length);
    const endIdx = Math.floor(Math.max(selStart, selEnd) * audioBuffer.length);
    const keepLen = Math.max(256, endIdx - startIdx);
    const next = cloneBuffer(audioBuffer, keepLen);
    for (let ch = 0; ch < audioBuffer.numberOfChannels; ch += 1) {
      next.getChannelData(ch).set(audioBuffer.getChannelData(ch).subarray(startIdx, startIdx + keepLen));
    }
    setAudioBuffer(next);
    setSelStart(0);
    setSelEnd(1);
    onNotify?.('Região recortada.');
  };

  const applyFade = (direction: 'in' | 'out') => {
    const next = cloneBuffer(audioBuffer);
    const startIdx = Math.floor(Math.min(selStart, selEnd) * audioBuffer.length);
    const endIdx = Math.floor(Math.max(selStart, selEnd) * audioBuffer.length);
    const span = Math.max(1, endIdx - startIdx);
    for (let ch = 0; ch < audioBuffer.numberOfChannels; ch += 1) {
      const src = audioBuffer.getChannelData(ch);
      const dst = next.getChannelData(ch);
      dst.set(src);
      for (let i = startIdx; i < endIdx; i += 1) {
        const ratio = (i - startIdx) / span;
        dst[i] *= direction === 'in' ? ratio : 1 - ratio;
      }
    }
    setAudioBuffer(next);
    onNotify?.(direction === 'in' ? 'Fade In aplicado.' : 'Fade Out aplicado.');
  };

  const applyReverse = () => {
    const next = cloneBuffer(audioBuffer);
    for (let ch = 0; ch < audioBuffer.numberOfChannels; ch += 1) {
      const src = audioBuffer.getChannelData(ch);
      const dst = next.getChannelData(ch);
      for (let i = 0; i < src.length; i += 1) {
        dst[i] = src[src.length - 1 - i];
      }
    }
    setAudioBuffer(next);
    onNotify?.('Áudio invertido (Reverse).');
  };

  const applyNormalize = () => {
    const next = cloneBuffer(audioBuffer);
    let peak = 0;
    for (let ch = 0; ch < audioBuffer.numberOfChannels; ch += 1) {
      const src = audioBuffer.getChannelData(ch);
      for (let i = 0; i < src.length; i += 1) {
        const a = Math.abs(src[i]);
        if (a > peak) peak = a;
      }
    }
    const gain = peak > 0.0001 ? 0.96 / peak : 1;
    for (let ch = 0; ch < audioBuffer.numberOfChannels; ch += 1) {
      const src = audioBuffer.getChannelData(ch);
      const dst = next.getChannelData(ch);
      for (let i = 0; i < src.length; i += 1) {
        dst[i] = Math.max(-1, Math.min(1, src[i] * gain));
      }
    }
    setAudioBuffer(next);
    onNotify?.('Áudio normalizado (0 dBFS).');
  };

  const handleUploadAudio = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const ctx = ensureCtx();
      const decoded = await ctx.decodeAudioData(await file.arrayBuffer());
      setAudioBuffer(decoded);
      setSfxName(file.name.replace(/\.[^.]+$/, ''));
      setSelStart(0);
      setSelEnd(1);
      onNotify?.(`"${file.name}" carregado no SoundCraft.`);
    } catch {
      onNotify?.('Falha ao decodificar arquivo de áudio.');
    }
    e.target.value = '';
  };

  const handlePresetSelect = (presetId: SfxPresetId) => {
    const spec = SFX_PRESETS[presetId];
    const next: JsfxrParams = { presetId, ...spec.params };
    setSfxParams(next);
    setSfxName(spec.label);
    const buf = synthesizeJsfxrBuffer(next);
    setAudioBuffer(buf);
    setSelStart(0);
    setSelEnd(1);
    playBuffer(buf);
  };

  const handleRandomize = () => {
    const waves: Array<JsfxrParams['wave']> = ['sine', 'square', 'sawtooth', 'triangle', 'noise'];
    const next: JsfxrParams = {
      presetId: sfxParams.presetId,
      wave: waves[Math.floor(Math.random() * waves.length)],
      freq: Math.round(120 + Math.random() * 1400),
      sweep: Math.round(-900 + Math.random() * 1800),
      decay: Number((0.08 + Math.random() * 1.1).toFixed(2)),
      modFreq: Math.round(Math.random() * 35),
      modDepth: Math.round(Math.random() * 180),
    };
    setSfxParams(next);
    const buf = synthesizeJsfxrBuffer(next);
    setAudioBuffer(buf);
    playBuffer(buf);
  };

  const handleSaveToLibrary = () => {
    const blob = encodeWav16Bit(audioBuffer);
    const spec = SFX_PRESETS[sfxParams.presetId];
    if (onSaveSfx) {
      onSaveSfx({
        name: sfxName.trim() || spec.label,
        blob,
        duration: audioBuffer.duration / speedRate,
        category: spec.category,
        iconId: spec.iconId,
      });
    } else {
      triggerBlobDownload(`${sfxName.trim() || 'sfx'}.wav`, blob);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1.25fr_1fr]">
      {/* Left: Waveform Editor */}
      <div className="flex flex-col gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-[var(--text-primary)]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2">
          <div className="flex items-center gap-2">
            <AccessibleTooltip content={isPlaying ? 'Parar' : 'Tocar seleção'} side="bottom">
              <Button
                size="sm"
                variant={isPlaying ? 'danger' : 'primary'}
                onClick={() => (isPlaying ? stopPlay() : playBuffer())}
              >
                {isPlaying ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {isPlaying ? 'Parar' : 'Tocar'}
              </Button>
            </AccessibleTooltip>
            <input
              type="text"
              value={sfxName}
              onChange={(e) => setSfxName(e.target.value)}
              className="w-40 h-[30px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-2 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
              placeholder="Nome do áudio"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <label className="inline-flex h-[30px] cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-2.5 text-xs text-[var(--text-primary)] hover:border-[var(--accent-primary)]/60 transition-colors">
              <Upload className="h-3.5 w-3.5" />
              Importar
              <input type="file" accept="audio/*" className="hidden" onChange={(e) => void handleUploadAudio(e)} />
            </label>
            <IconButton
              size="sm"
              variant="secondary"
              label="Baixar .WAV"
              tooltipSide="bottom"
              onClick={() => triggerBlobDownload(`${sfxName || 'soundcraft'}.wav`, encodeWav16Bit(audioBuffer))}
            >
              <Download className="h-3.5 w-3.5" />
            </IconButton>
          </div>
        </div>

        {/* Interactive Waveform Canvas */}
        <canvas
          ref={canvasRef}
          width={560}
          height={120}
          onMouseDown={(e) => {
            draggingRef.current = true;
            const rect = e.currentTarget.getBoundingClientRect();
            const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
            setSelStart(ratio);
            setSelEnd(ratio);
          }}
          onMouseMove={(e) => {
            if (!draggingRef.current) return;
            const rect = e.currentTarget.getBoundingClientRect();
            setSelEnd(Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)));
          }}
          onMouseUp={() => {
            draggingRef.current = false;
            if (Math.abs(selEnd - selStart) < 0.01) {
              setSelStart(0);
              setSelEnd(1);
            }
          }}
          className="h-[120px] w-full cursor-crosshair rounded-lg border border-[var(--border-subtle)] bg-zinc-950"
        />

        {/* Waveform Edit Tools */}
        <div className="flex flex-wrap items-center gap-1.5">
          <Button size="xs" variant="secondary" onClick={applyCut}>
            <Scissors className="h-3 w-3 text-amber-400" /> Recortar
          </Button>
          <Button size="xs" variant="secondary" onClick={() => applyFade('in')}>
            Fade In
          </Button>
          <Button size="xs" variant="secondary" onClick={() => applyFade('out')}>
            Fade Out
          </Button>
          <Button size="xs" variant="secondary" onClick={applyReverse}>
            <RotateCcw className="h-3 w-3 text-indigo-400" /> Reverse
          </Button>
          <Button size="xs" variant="secondary" onClick={applyNormalize}>
            <Sparkles className="h-3 w-3 text-emerald-400" /> Normalizar
          </Button>
          <div className="ml-auto flex items-center gap-2 text-[11px] text-[var(--text-secondary)]">
            <span className="tabular-nums">Pitch/Vel {speedRate.toFixed(2)}x</span>
            <RangeSlider
              aria-label="Pitch e velocidade"
              min={0.5}
              max={2}
              step={0.05}
              value={speedRate}
              resetValue={1}
              onReset={(v) => setSpeedRate(v)}
              onChange={(e) => setSpeedRate(Number(e.target.value))}
              className="w-20"
            />
          </div>
        </div>
      </div>

      {/* Right: Procedural SFX Generator (jsfxr-style) */}
      <div className="flex flex-col gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-[var(--text-primary)]">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-amber-400">
            <Wand2 className="h-4 w-4" /> Gerador Procedural de SFX
          </span>
          <div className="flex items-center gap-1.5">
            <AccessibleTooltip content="Gerar SFX aleatório" side="bottom">
              <Button size="xs" variant="secondary" onClick={handleRandomize}>
                <Dices className="h-3.5 w-3.5 text-amber-400" />
                Aleatório
              </Button>
            </AccessibleTooltip>
            <AccessibleTooltip content="Salvar na Biblioteca de SFX" side="bottom">
              <Button size="xs" variant="primary" onClick={handleSaveToLibrary}>
                <Save className="h-3.5 w-3.5" />
                Salvar SFX
              </Button>
            </AccessibleTooltip>
          </div>
        </div>

        {/* Instant Presets */}
        <div className="flex flex-wrap gap-1">
          {(Object.keys(SFX_PRESETS) as SfxPresetId[]).map((id) => (
            <Button
              key={id}
              size="xs"
              variant="secondary"
              active={sfxParams.presetId === id}
              onClick={() => handlePresetSelect(id)}
            >
              {SFX_PRESETS[id].label}
            </Button>
          ))}
        </div>

        {/* Sliders */}
        <div className="grid grid-cols-2 gap-2.5 text-[11px]">
          <label className="flex flex-col gap-1">
            <span className="text-[var(--text-secondary)]">Onda</span>
            <select
              value={sfxParams.wave}
              onChange={(e) => {
                const next = { ...sfxParams, wave: e.target.value as JsfxrParams['wave'] };
                setSfxParams(next);
                setAudioBuffer(synthesizeJsfxrBuffer(next));
              }}
              className="h-[28px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-2 text-[11px] text-[var(--text-primary)]"
            >
              <option value="sine">Sine</option>
              <option value="square">Square</option>
              <option value="sawtooth">Sawtooth</option>
              <option value="triangle">Triangle</option>
              <option value="noise">Ruído (Noise)</option>
            </select>
          </label>
          <RangeSlider
            label="Freq"
            valueLabel={`${sfxParams.freq} Hz`}
            min={60}
            max={2200}
            step={10}
            value={sfxParams.freq}
            onChange={(e) => {
              const next = { ...sfxParams, freq: Number(e.target.value) };
              setSfxParams(next);
              setAudioBuffer(synthesizeJsfxrBuffer(next));
            }}
          />
          <RangeSlider
            label="Sweep"
            valueLabel={`${sfxParams.sweep} Hz`}
            min={-1200}
            max={1200}
            step={20}
            value={sfxParams.sweep}
            onChange={(e) => {
              const next = { ...sfxParams, sweep: Number(e.target.value) };
              setSfxParams(next);
              setAudioBuffer(synthesizeJsfxrBuffer(next));
            }}
          />
          <RangeSlider
            label="Decay"
            valueLabel={`${sfxParams.decay.toFixed(2)}s`}
            min={0.05}
            max={2.0}
            step={0.02}
            value={sfxParams.decay}
            onChange={(e) => {
              const next = { ...sfxParams, decay: Number(e.target.value) };
              setSfxParams(next);
              setAudioBuffer(synthesizeJsfxrBuffer(next));
            }}
          />
          <RangeSlider
            label="Mod Freq"
            valueLabel={`${sfxParams.modFreq} Hz`}
            min={0}
            max={60}
            step={1}
            value={sfxParams.modFreq}
            onChange={(e) => {
              const next = { ...sfxParams, modFreq: Number(e.target.value) };
              setSfxParams(next);
              setAudioBuffer(synthesizeJsfxrBuffer(next));
            }}
          />
          <RangeSlider
            label="Mod Depth"
            valueLabel={`${sfxParams.modDepth} Hz`}
            min={0}
            max={300}
            step={5}
            value={sfxParams.modDepth}
            onChange={(e) => {
              const next = { ...sfxParams, modDepth: Number(e.target.value) };
              setSfxParams(next);
              setAudioBuffer(synthesizeJsfxrBuffer(next));
            }}
          />
        </div>
      </div>
    </div>
  );
}
