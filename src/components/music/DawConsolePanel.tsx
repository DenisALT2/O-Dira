import { useEffect, useRef, useState } from 'react';
import {
  Disc3,
  Download,
  Pause,
  Play,
  Plus,
  Sliders,
  Trash2,
  Volume2,
} from 'lucide-react';
import { generateId } from '../../utils/vaultLogic';
import { triggerBlobDownload } from '../../store/blobDb';

type AutomationMode = 'Read' | 'Write' | 'Touch' | 'Latch';
type SynthPatch = 'piano' | 'lead' | 'bass' | 'pad' | 'pluck';

interface MidiNote {
  id: string;
  pitchIdx: number; // 0 (C5) .. 11 (C#4)
  step: number; // 0..15
  velocity: number; // 0.2..1
}

interface DawTrack {
  id: string;
  name: string;
  kind: 'midi' | 'audio' | 'bus';
  color: string;
  patch: SynthPatch;
  volume: number; // 0..1.2
  pan: number; // -1..1
  mute: boolean;
  solo: boolean;
  fxEq: boolean;
  fxComp: boolean;
  fxReverb: boolean;
  automationMode: AutomationMode;
  automationPoints: number[]; // 8 points 0..1
  notes: MidiNote[];
}

interface DawConsolePanelProps {
  active?: boolean;
  bpm: number;
  onChangeBpm: (bpm: number) => void;
  onExportWavToAlbum?: (wavBlob: Blob, title: string) => void;
  onNotify: (msg: string) => void;
}

const PITCH_NAMES = ['C5', 'B4', 'A#4', 'A4', 'G#4', 'G4', 'F#4', 'F4', 'E4', 'D#4', 'D4', 'C4'];
const PITCH_FREQS = [523.25, 493.88, 466.16, 440.0, 415.3, 392.0, 369.99, 349.23, 329.63, 311.13, 293.66, 261.63];

function createInitialTracks(): DawTrack[] {
  return [
    {
      id: 'trk_lead',
      name: 'Synth Lead',
      kind: 'midi',
      color: '#EC4899',
      patch: 'lead',
      volume: 0.85,
      pan: 0,
      mute: false,
      solo: false,
      fxEq: true,
      fxComp: false,
      fxReverb: true,
      automationMode: 'Read',
      automationPoints: [0.7, 0.8, 0.85, 0.9, 0.85, 0.75, 0.9, 1.0],
      notes: [
        { id: 'n1', pitchIdx: 0, step: 0, velocity: 0.9 },
        { id: 'n2', pitchIdx: 5, step: 2, velocity: 0.8 },
        { id: 'n3', pitchIdx: 3, step: 4, velocity: 0.85 },
        { id: 'n4', pitchIdx: 5, step: 6, velocity: 0.75 },
        { id: 'n5', pitchIdx: 0, step: 8, velocity: 0.95 },
        { id: 'n6', pitchIdx: 7, step: 10, velocity: 0.8 },
        { id: 'n7', pitchIdx: 8, step: 12, velocity: 0.85 },
        { id: 'n8', pitchIdx: 5, step: 14, velocity: 0.75 },
      ],
    },
    {
      id: 'trk_bass',
      name: 'Sub Bass',
      kind: 'midi',
      color: '#3B82F6',
      patch: 'bass',
      volume: 0.9,
      pan: 0,
      mute: false,
      solo: false,
      fxEq: true,
      fxComp: true,
      fxReverb: false,
      automationMode: 'Read',
      automationPoints: [0.9, 0.9, 0.85, 0.9, 0.95, 0.9, 0.85, 0.9],
      notes: [
        { id: 'b1', pitchIdx: 11, step: 0, velocity: 0.95 },
        { id: 'b2', pitchIdx: 11, step: 4, velocity: 0.85 },
        { id: 'b3', pitchIdx: 7, step: 8, velocity: 0.95 },
        { id: 'b4', pitchIdx: 5, step: 12, velocity: 0.9 },
      ],
    },
    {
      id: 'trk_pad',
      name: 'Pad Atmosférico',
      kind: 'midi',
      color: '#8B5CF6',
      patch: 'pad',
      volume: 0.65,
      pan: 0.25,
      mute: false,
      solo: false,
      fxEq: false,
      fxComp: false,
      fxReverb: true,
      automationMode: 'Touch',
      automationPoints: [0.4, 0.55, 0.7, 0.8, 0.75, 0.6, 0.7, 0.85],
      notes: [
        { id: 'p1', pitchIdx: 8, step: 0, velocity: 0.7 },
        { id: 'p2', pitchIdx: 5, step: 0, velocity: 0.65 },
        { id: 'p3', pitchIdx: 3, step: 8, velocity: 0.7 },
        { id: 'p4', pitchIdx: 0, step: 8, velocity: 0.65 },
      ],
    },
    {
      id: 'trk_bus',
      name: 'Master Bus / VCA',
      kind: 'bus',
      color: '#10B981',
      patch: 'piano',
      volume: 1.0,
      pan: 0,
      mute: false,
      solo: false,
      fxEq: true,
      fxComp: true,
      fxReverb: false,
      automationMode: 'Read',
      automationPoints: [1, 1, 1, 1, 1, 1, 1, 1],
      notes: [],
    },
  ];
}

function encodeWavFromFloat32(samples: Float32Array, sampleRate: number): Blob {
  const buf = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buf);
  const writeStr = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, samples.length * 2, true);
  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }
  return new Blob([buf], { type: 'audio/wav' });
}

function synthesizeMixWav(tracks: DawTrack[], bpm: number): Blob {
  const sampleRate = 22050;
  const stepSec = 60 / Math.max(40, bpm) / 4;
  const totalSec = stepSec * 16 + 0.6;
  const len = Math.ceil(totalSec * sampleRate);
  const out = new Float32Array(len);

  const anySolo = tracks.some((t) => t.solo && t.kind !== 'bus');
  const busTrack = tracks.find((t) => t.kind === 'bus');
  const masterGain = busTrack && !busTrack.mute ? busTrack.volume : 0;

  for (const trk of tracks) {
    if (trk.kind === 'bus' || trk.mute || (anySolo && !trk.solo)) continue;
    for (const note of trk.notes) {
      const freq = (PITCH_FREQS[note.pitchIdx] || 440) * (trk.patch === 'bass' ? 0.5 : 1);
      const startSample = Math.floor(note.step * stepSec * sampleRate);
      const durSec = trk.patch === 'pad' ? stepSec * 4 : trk.patch === 'pluck' ? stepSec * 1.1 : stepSec * 1.8;
      const durSamples = Math.floor(durSec * sampleRate);
      const autoIdx = Math.min(trk.automationPoints.length - 1, Math.floor(note.step / 2));
      const autoGain = trk.automationPoints[autoIdx] ?? 1;
      const amp = 0.22 * trk.volume * note.velocity * autoGain * masterGain;
      for (let i = 0; i < durSamples && startSample + i < len; i++) {
        const t = i / sampleRate;
        const env = Math.min(1, i / (sampleRate * 0.01)) * Math.exp(-t * (trk.patch === 'pad' ? 1.5 : 4.5));
        const phase = 2 * Math.PI * freq * t;
        const wave =
          trk.patch === 'bass'
            ? Math.sin(phase) * 0.8 + Math.sin(phase * 2) * 0.2
            : trk.patch === 'lead'
            ? (2 / Math.PI) * Math.atan(Math.sin(phase) * 3)
            : trk.patch === 'pluck'
            ? Math.sin(phase) * Math.exp(-t * 8)
            : Math.sin(phase) * 0.65 + Math.sin(phase * 1.5) * 0.2;
        out[startSample + i] += wave * env * amp;
      }
    }
  }
  return encodeWavFromFloat32(out, sampleRate);
}

export function DawConsolePanel({
  active = true,
  bpm,
  onChangeBpm,
  onExportWavToAlbum,
  onNotify,
}: DawConsolePanelProps) {
  const [tracks, setTracks] = useState<DawTrack[]>(createInitialTracks);
  const [selectedTrackId, setSelectedTrackId] = useState<string>('trk_lead');
  const [subView, setSubView] = useState<'pianoroll' | 'mixer' | 'automacao'>('pianoroll');
  const [quantize, setQuantize] = useState<'1/4' | '1/8' | '1/16'>('1/16');
  const [playing, setPlaying] = useState(false);
  const [playStep, setPlayStep] = useState(0);
  const [bpmDraft, setBpmDraft] = useState(String(bpm));

  const audioCtxRef = useRef<AudioContext | null>(null);
  const tracksRef = useRef(tracks);
  tracksRef.current = tracks;
  const playStepRef = useRef(0);

  useEffect(() => {
    setBpmDraft(String(bpm));
  }, [bpm]);

  useEffect(() => {
    if (!active && playing) {
      setPlaying(false);
    }
  }, [active, playing]);

  useEffect(() => {
    return () => {
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, []);

  const selectedTrack = tracks.find((t) => t.id === selectedTrackId) || tracks[0];

  const ensureCtx = () => {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!audioCtxRef.current) audioCtxRef.current = new AudioCtx();
    if (audioCtxRef.current.state === 'suspended') {
      void audioCtxRef.current.resume().catch(() => {});
    }
    return audioCtxRef.current;
  };

  const auditionNote = (patch: SynthPatch, pitchIdx: number) => {
    const ctx = ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type =
      patch === 'lead' ? 'sawtooth' : patch === 'bass' ? 'triangle' : patch === 'pluck' ? 'square' : 'sine';
    const baseFreq = PITCH_FREQS[pitchIdx] || 440;
    osc.frequency.setValueAtTime(patch === 'bass' ? baseFreq / 2 : baseFreq, now);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  };

  const triggerStepAudio = (step: number) => {
    const ctx = ensureCtx();
    if (!ctx) return;

    const curTracks = tracksRef.current;
    const anySolo = curTracks.some((t) => t.solo && t.kind !== 'bus');
    const busTrack = curTracks.find((t) => t.kind === 'bus');
    const masterGain = busTrack && !busTrack.mute ? busTrack.volume : 0;
    if (masterGain <= 0) return;

    const now = ctx.currentTime;
    for (const trk of curTracks) {
      if (trk.kind === 'bus' || trk.mute || (anySolo && !trk.solo)) continue;
      const stepNotes = trk.notes.filter((n) => n.step === step);
      for (const note of stepNotes) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
        osc.type =
          trk.patch === 'lead'
            ? 'sawtooth'
            : trk.patch === 'bass'
            ? 'triangle'
            : trk.patch === 'pluck'
            ? 'square'
            : 'sine';
        const baseFreq = PITCH_FREQS[note.pitchIdx] || 440;
        osc.frequency.setValueAtTime(trk.patch === 'bass' ? baseFreq / 2 : baseFreq, now);
        const autoIdx = Math.min(trk.automationPoints.length - 1, Math.floor(step / 2));
        const vol = Math.max(0.001, 0.18 * trk.volume * note.velocity * (trk.automationPoints[autoIdx] ?? 1) * masterGain);
        gain.gain.setValueAtTime(vol, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + (trk.patch === 'pad' ? 0.55 : 0.22));
        osc.connect(gain);
        if (panner) {
          panner.pan.setValueAtTime(trk.pan, now);
          gain.connect(panner);
          panner.connect(ctx.destination);
        } else {
          gain.connect(ctx.destination);
        }
        osc.start(now);
        osc.stop(now + (trk.patch === 'pad' ? 0.6 : 0.25));
      }
    }
  };

  // Trigger audio outside React state updater so StrictMode never double-fires notes
  useEffect(() => {
    if (!playing) return;
    const stepMs = Math.round((60 / Math.max(60, Math.min(200, bpm)) / 4) * 1000);
    const id = window.setInterval(() => {
      const next = (playStepRef.current + 1) % 16;
      playStepRef.current = next;
      triggerStepAudio(next);
      setPlayStep(next);
    }, stepMs);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, bpm]);

  const updateTrack = (id: string, patch: Partial<DawTrack>) => {
    setTracks((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  };

  const toggleMidiNote = (pitchIdx: number, step: number) => {
    if (!selectedTrack || selectedTrack.kind === 'bus') return;
    const snap = quantize === '1/4' ? 4 : quantize === '1/8' ? 2 : 1;
    const qStep = Math.floor(step / snap) * snap;
    const exists = selectedTrack.notes.find((n) => n.pitchIdx === pitchIdx && n.step === qStep);
    if (!exists) {
      auditionNote(selectedTrack.patch, pitchIdx);
    }
    const nextNotes = exists
      ? selectedTrack.notes.filter((n) => n.id !== exists.id)
      : [...selectedTrack.notes, { id: generateId('mn'), pitchIdx, step: qStep, velocity: 0.85 }];
    updateTrack(selectedTrack.id, { notes: nextNotes });
  };

  const addTrack = () => {
    const colors = ['#06B6D4', '#F59E0B', '#A855F7', '#22C55E', '#EF4444'];
    const nt: DawTrack = {
      id: generateId('trk'),
      name: `Pista ${tracks.length + 1}`,
      kind: 'midi',
      color: colors[tracks.length % colors.length],
      patch: 'piano',
      volume: 0.8,
      pan: 0,
      mute: false,
      solo: false,
      fxEq: false,
      fxComp: false,
      fxReverb: false,
      automationMode: 'Read',
      automationPoints: [0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8],
      notes: [],
    };
    setTracks((prev) => [...prev.slice(0, -1), nt, prev[prev.length - 1]]);
    setSelectedTrackId(nt.id);
  };

  const handleRenderWav = (toAlbum: boolean) => {
    const wav = synthesizeMixWav(tracks, bpm);
    if (toAlbum && onExportWavToAlbum) {
      onExportWavToAlbum(wav, `Mix DAW (${bpm} BPM)`);
    } else {
      triggerBlobDownload(`odira-daw-mix-${bpm}bpm.wav`, wav);
      onNotify('Mixagem multipista exportada em WAV.');
    }
  };

  return (
    <div className="flex flex-col h-full bg-[var(--cg-bg)] text-xs">
      {/* Transport & Sub-View Toolbar */}
      <div className="px-4 py-2.5 border-b border-[var(--cg-border)] bg-[var(--cg-surface)] flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (!playing) {
                playStepRef.current = 0;
                setPlayStep(0);
                triggerStepAudio(0);
              }
              setPlaying((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--cg-accent)] text-white font-medium cursor-pointer"
          >
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{playing ? 'Parar' : 'Tocar DAW'}</span>
          </button>

          <label className="inline-flex items-center gap-1.5 text-[var(--cg-ink-muted)]">
            <span>BPM</span>
            <input
              type="number"
              min={60}
              max={200}
              value={bpmDraft}
              onChange={(e) => {
                const raw = e.target.value;
                setBpmDraft(raw);
                const n = Number(raw);
                if (Number.isFinite(n) && n >= 60 && n <= 200) {
                  onChangeBpm(Math.round(n));
                }
              }}
              onBlur={() => {
                const clamped = Math.max(60, Math.min(200, Math.round(Number(bpmDraft) || bpm)));
                onChangeBpm(clamped);
                setBpmDraft(String(clamped));
              }}
              className="w-16 px-2 py-1 rounded bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[var(--cg-ink)] font-mono tabular-nums"
            />
          </label>

          <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[var(--cg-surface-soft)] border border-[var(--cg-border)]">
            {(
              [
                ['pianoroll', 'Piano-Roll MIDI'],
                ['mixer', 'Console / Mixer'],
                ['automacao', 'Automação'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setSubView(id)}
                className={`px-2.5 py-1 rounded-md font-medium ${
                  subView === id
                    ? 'bg-[var(--cg-accent)] text-white'
                    : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={addTrack}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)]"
          >
            <Plus className="w-3.5 h-3.5" /> Nova Pista
          </button>
          <button
            type="button"
            onClick={() => handleRenderWav(false)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--cg-border)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)]"
          >
            <Download className="w-3.5 h-3.5" /> Render WAV
          </button>
          {onExportWavToAlbum && (
            <button
              type="button"
              onClick={() => handleRenderWav(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#EC4899] text-white font-medium hover:bg-[#DB2777]"
            >
              <Disc3 className="w-3.5 h-3.5" /> Salvar no Vinil
            </button>
          )}
        </div>
      </div>

      {/* Main Split: Track List + Active View */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left Track Header Column */}
        <aside className="w-60 shrink-0 border-r border-[var(--cg-border)] bg-[var(--cg-surface)] overflow-y-auto p-2.5 space-y-2">
          <div className="text-[11px] font-semibold text-[var(--cg-ink-muted)] px-1">
            Pistas Multipista ({tracks.length})
          </div>
          {tracks.map((trk) => {
            const active = trk.id === selectedTrack?.id;
            return (
              <div
                key={trk.id}
                onClick={() => setSelectedTrackId(trk.id)}
                className={`p-2 rounded-lg border cursor-pointer space-y-1.5 transition-colors ${
                  active
                    ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)]'
                    : 'border-[var(--cg-border)] bg-[var(--cg-surface-soft)]'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: trk.color }} />
                    <span className="truncate font-medium text-[var(--cg-ink)]">{trk.name}</span>
                  </div>
                  {trk.kind !== 'bus' && tracks.length > 2 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setTracks((prev) => {
                          const next = prev.filter((t) => t.id !== trk.id);
                          if (selectedTrackId === trk.id && next[0]) {
                            setSelectedTrackId(next[0].id);
                          }
                          return next;
                        });
                      }}
                      className="text-[var(--cg-ink-muted)] hover:text-[#FCA5A5]"
                      aria-label={`Remover ${trk.name}`}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
                <div className="flex items-center justify-between gap-1">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        updateTrack(trk.id, { mute: !trk.mute });
                      }}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${
                        trk.mute ? 'bg-amber-500/25 text-amber-300' : 'bg-[var(--cg-bg)] text-[var(--cg-ink-muted)]'
                      }`}
                    >
                      M
                    </button>
                    {trk.kind !== 'bus' && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          updateTrack(trk.id, { solo: !trk.solo });
                        }}
                        className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${
                          trk.solo ? 'bg-blue-500/25 text-blue-300' : 'bg-[var(--cg-bg)] text-[var(--cg-ink-muted)]'
                        }`}
                      >
                        S
                      </button>
                    )}
                  </div>
                  <select
                    value={trk.automationMode}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => updateTrack(trk.id, { automationMode: e.target.value as AutomationMode })}
                    aria-label="Modo de automação"
                    className="px-1 py-0.5 rounded bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[10px] text-[var(--cg-ink-muted)]"
                  >
                    <option value="Read">Read</option>
                    <option value="Write">Write</option>
                    <option value="Touch">Touch</option>
                    <option value="Latch">Latch</option>
                  </select>
                </div>
              </div>
            );
          })}
        </aside>

        {/* Center Workspace */}
        <div className="flex-1 overflow-auto p-4">
          {subView === 'pianoroll' && selectedTrack && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-[var(--cg-ink)]">
                    Piano-Roll · {selectedTrack.name}
                  </span>
                  {selectedTrack.kind !== 'bus' && (
                    <select
                      value={selectedTrack.patch}
                      onChange={(e) => updateTrack(selectedTrack.id, { patch: e.target.value as SynthPatch })}
                      aria-label="Timbre do sintetizador"
                      className="px-2 py-1 rounded bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
                    >
                      <option value="piano">Piano</option>
                      <option value="lead">Synth Lead</option>
                      <option value="bass">Sub Bass</option>
                      <option value="pad">Pad</option>
                      <option value="pluck">Pluck</option>
                    </select>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[var(--cg-ink-muted)]">Quantização:</span>
                  {(['1/4', '1/8', '1/16'] as const).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => setQuantize(q)}
                      className={`px-2 py-0.5 rounded border font-mono ${
                        quantize === q
                          ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                          : 'border-[var(--cg-border)] text-[var(--cg-ink-muted)]'
                      }`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              {selectedTrack.kind === 'bus' ? (
                <div className="p-8 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] text-center text-[var(--cg-ink-muted)]">
                  Selecione uma pista MIDI à esquerda para editar notas no Piano-Roll. O Master Bus controla o volume global no Mixer.
                </div>
              ) : (
                <div className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] overflow-x-auto p-2 space-y-1">
                  {PITCH_NAMES.map((pitch, pIdx) => {
                    const isSharp = pitch.includes('#');
                    return (
                      <div key={pitch} className="flex items-center gap-1 min-w-[600px]">
                        <span
                          className={`w-9 text-[10px] font-mono px-1.5 py-1 rounded text-right shrink-0 ${
                            isSharp ? 'bg-[#0B0F17] text-[var(--cg-ink-muted)]' : 'bg-[var(--cg-surface-soft)] text-[var(--cg-ink)]'
                          }`}
                        >
                          {pitch}
                        </span>
                        <div className="grid grid-cols-16 gap-1 flex-1">
                          {Array.from({ length: 16 }).map((_, step) => {
                            const activeNote = selectedTrack.notes.find(
                              (n) => n.pitchIdx === pIdx && n.step === step
                            );
                            const isPlayhead = playing && playStep === step;
                            return (
                              <button
                                key={step}
                                type="button"
                                onClick={() => toggleMidiNote(pIdx, step)}
                                aria-label={`${pitch} passo ${step + 1}`}
                                className={`h-5 rounded-sm border transition-colors ${
                                  activeNote
                                    ? 'border-white/40'
                                    : isPlayhead
                                    ? 'bg-white/10 border-white/25'
                                    : step % 4 === 0
                                    ? 'bg-[#161C27] border-[#263042]'
                                    : 'bg-[#0F131B] border-[#1D2432]'
                                }`}
                                style={activeNote ? { backgroundColor: selectedTrack.color } : undefined}
                              />
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {subView === 'mixer' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {tracks.map((trk) => (
                <div
                  key={trk.id}
                  className="p-3 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] space-y-3"
                >
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: trk.color }} />
                    <span className="font-semibold text-[var(--cg-ink)] truncate">{trk.name}</span>
                  </div>
                  <label className="block space-y-1 text-[var(--cg-ink-muted)]">
                    <div className="flex justify-between">
                      <span className="inline-flex items-center gap-1"><Volume2 className="w-3 h-3" /> Ganho</span>
                      <span className="font-mono tabular-nums">{Math.round(trk.volume * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1.2}
                      step={0.02}
                      value={trk.volume}
                      onChange={(e) => updateTrack(trk.id, { volume: Number(e.target.value) })}
                      className="w-full accent-[var(--cg-accent)]"
                    />
                  </label>
                  <label className="block space-y-1 text-[var(--cg-ink-muted)]">
                    <div className="flex justify-between">
                      <span>Pan L/R</span>
                      <span className="font-mono tabular-nums">
                        {trk.pan === 0 ? 'C' : trk.pan < 0 ? `L${Math.round(-trk.pan * 100)}` : `R${Math.round(trk.pan * 100)}`}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-1}
                      max={1}
                      step={0.05}
                      value={trk.pan}
                      onChange={(e) => updateTrack(trk.id, { pan: Number(e.target.value) })}
                      className="w-full accent-[var(--cg-accent)]"
                    />
                  </label>
                  <div className="space-y-1 pt-2 border-t border-[var(--cg-border)]">
                    <div className="text-[10px] text-[var(--cg-ink-muted)] flex items-center gap-1">
                      <Sliders className="w-3 h-3" /> Inserts / Sends
                    </div>
                    <div className="flex gap-1">
                      {(
                        [
                          ['fxEq', 'EQ'],
                          ['fxComp', 'Comp'],
                          ['fxReverb', 'Rev'],
                        ] as const
                      ).map(([key, lbl]) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => updateTrack(trk.id, { [key]: !trk[key] })}
                          className={`flex-1 py-1 rounded text-[10px] border ${
                            trk[key]
                              ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)] font-medium'
                              : 'border-[var(--cg-border)] text-[var(--cg-ink-muted)]'
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {subView === 'automacao' && selectedTrack && (
            <div className="p-4 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-semibold text-[var(--cg-ink)]">
                    Curva de Automação de Volume · {selectedTrack.name}
                  </div>
                  <div className="text-[11px] text-[var(--cg-ink-muted)]">
                    Modo ativo: {selectedTrack.automationMode} — ajuste os 8 breakpoints ao longo do compasso.
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-4 sm:grid-cols-8 gap-3">
                {selectedTrack.automationPoints.map((val, idx) => (
                  <div
                    key={idx}
                    className="flex flex-col items-center gap-2 p-2 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)]"
                  >
                    <span className="font-mono text-[10px] text-[var(--cg-ink)] tabular-nums">
                      {Math.round(val * 100)}%
                    </span>
                    <div
                      role="slider"
                      tabIndex={0}
                      aria-label={`Automação tempo T${idx + 1}`}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.round(val * 100)}
                      onClick={(e) => {
                        const rect = e.currentTarget.getBoundingClientRect();
                        const ratio = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));
                        const snapped = Math.round(ratio * 20) / 20;
                        const next = [...selectedTrack.automationPoints];
                        next[idx] = snapped;
                        updateTrack(selectedTrack.id, { automationPoints: next });
                      }}
                      className="relative w-8 h-24 rounded-md bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] overflow-hidden cursor-ns-resize flex items-end"
                    >
                      <div
                        className="w-full transition-all"
                        style={{
                          height: `${Math.round(val * 100)}%`,
                          backgroundColor: selectedTrack.color,
                        }}
                      />
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={val}
                      onChange={(e) => {
                        const next = [...selectedTrack.automationPoints];
                        next[idx] = Number(e.target.value);
                        updateTrack(selectedTrack.id, { automationPoints: next });
                      }}
                      className="w-full accent-[var(--cg-accent)]"
                    />
                    <span className="text-[10px] font-mono text-[var(--cg-ink-muted)]">T{idx + 1}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
