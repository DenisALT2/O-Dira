import { useCallback, useEffect, useRef, useState, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from 'react';
import {
  Activity,
  Copy,
  Disc3,
  Download,
  Eraser,
  Headphones,
  Layers,
  Pause,
  Play,
  Plus,
  Sliders,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { generateId } from '../../utils/vaultLogic';
import { triggerBlobDownload } from '../../store/blobDb';
import { useContextMenu, type ContextMenuEntry } from '../ContextMenu';

type AutomationMode = 'Read' | 'Write' | 'Touch' | 'Latch';
type SynthPatch = 'piano' | 'lead' | 'bass' | 'pad' | 'pluck';
type SnapGridMode = '1/4' | '1/2' | '1bar';
type EnvelopePointKey = 'start' | 'mid' | 'end';

interface VolumeEnvelope {
  start: number; // 0..1.2
  mid: number; // 0..1.2
  end: number; // 0..1.2
}

interface MidiNote {
  id: string;
  pitchIdx: number; // 0 (C5) .. 11 (C4)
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
  clipStart: number; // 0..12 (beats along 4-bar / 16-beat timeline)
  clipLength: number; // 4..16
  showAutomation: boolean;
  volumeEnvelope: VolumeEnvelope;
  notes: MidiNote[];
}

export interface DawTrackImportPayload {
  id: string;
  name: string;
  kind: 'midi' | 'audio';
  patch?: SynthPatch;
  color?: string;
  notes?: Array<{ pitchIdx: number; step: number; velocity: number }>;
  bpm?: number;
}

interface DawConsolePanelProps {
  active?: boolean;
  bpm: number;
  onChangeBpm: (bpm: number) => void;
  onExportWavToAlbum?: (wavBlob: Blob, title: string) => void;
  onNotify: (msg: string) => void;
  pendingImport?: DawTrackImportPayload | null;
  onConsumePendingImport?: () => void;
}

const TOTAL_BEATS = 16; // 4 compassos x 4 tempos
const BARS = [1, 2, 3, 4] as const;

const PITCH_NAMES = ['C5', 'B4', 'A#4', 'A4', 'G#4', 'G4', 'F#4', 'F4', 'E4', 'D#4', 'D4', 'C4'];
const PITCH_FREQS = [523.25, 493.88, 466.16, 440.0, 415.3, 392.0, 369.99, 349.23, 329.63, 311.13, 293.66, 261.63];

function evaluateVolumeEnvelope(env: VolumeEnvelope, normPos: number): number {
  const p = Math.max(0, Math.min(1, normPos));
  if (p <= 0.5) {
    const t = p / 0.5;
    return env.start + (env.mid - env.start) * t;
  }
  const t = (p - 0.5) / 0.5;
  return env.mid + (env.end - env.mid) * t;
}

function getSnapStepBeats(mode: SnapGridMode): number {
  if (mode === '1bar') return 4;
  if (mode === '1/2') return 2;
  return 1; // 1/4 compasso = 1 beat
}

function formatBarBeat(beatPos: number): string {
  const safe = Math.max(0, beatPos);
  const bar = Math.floor(safe / 4) + 1;
  const beat = (safe % 4) + 1;
  return `${bar}.${Number.isInteger(beat) ? beat : beat.toFixed(1)}`;
}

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
      clipStart: 0,
      clipLength: 16,
      showAutomation: true,
      volumeEnvelope: { start: 0.75, mid: 1.0, end: 0.85 },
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
      clipStart: 0,
      clipLength: 16,
      showAutomation: false,
      volumeEnvelope: { start: 0.95, mid: 0.95, end: 0.9 },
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
      clipStart: 4,
      clipLength: 12,
      showAutomation: true,
      volumeEnvelope: { start: 0.45, mid: 0.95, end: 0.7 },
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
      clipStart: 0,
      clipLength: 16,
      showAutomation: false,
      volumeEnvelope: { start: 1.0, mid: 1.0, end: 1.0 },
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
  const totalSec = stepSec * TOTAL_BEATS + 0.6;
  const len = Math.ceil(totalSec * sampleRate);
  const out = new Float32Array(len);

  const anySolo = tracks.some((t) => t.solo && t.kind !== 'bus');
  const busTrack = tracks.find((t) => t.kind === 'bus');
  const masterBaseGain = busTrack && !busTrack.mute ? busTrack.volume : 0;

  for (const trk of tracks) {
    if (trk.kind === 'bus' || trk.mute || (anySolo && !trk.solo)) continue;
    for (const note of trk.notes) {
      const timelineStep = trk.clipStart + note.step;
      if (timelineStep < trk.clipStart || timelineStep >= trk.clipStart + trk.clipLength || timelineStep >= TOTAL_BEATS) {
        continue;
      }
      const freq = (PITCH_FREQS[note.pitchIdx] || 440) * (trk.patch === 'bass' ? 0.5 : 1);
      const startSample = Math.floor(timelineStep * stepSec * sampleRate);
      const durSec = trk.patch === 'pad' ? stepSec * 4 : trk.patch === 'pluck' ? stepSec * 1.1 : stepSec * 1.8;
      const durSamples = Math.floor(durSec * sampleRate);
      const autoIdx = Math.min(trk.automationPoints.length - 1, Math.floor(timelineStep / 2));
      const autoGain = trk.automationPoints[autoIdx] ?? 1;
      const envStart = evaluateVolumeEnvelope(trk.volumeEnvelope, timelineStep / TOTAL_BEATS);
      const envEnd = evaluateVolumeEnvelope(trk.volumeEnvelope, Math.min(1, (timelineStep + 1) / TOTAL_BEATS));
      const busEnv = busTrack
        ? evaluateVolumeEnvelope(busTrack.volumeEnvelope, timelineStep / TOTAL_BEATS)
        : 1;
      const baseAmp = 0.22 * trk.volume * note.velocity * autoGain * masterBaseGain * busEnv;
      for (let i = 0; i < durSamples && startSample + i < len; i++) {
        const t = i / sampleRate;
        const frac = durSamples > 1 ? i / (durSamples - 1) : 0;
        const envVol = envStart + (envEnd - envStart) * frac;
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
        out[startSample + i] += wave * env * baseAmp * envVol;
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
  pendingImport,
  onConsumePendingImport,
}: DawConsolePanelProps) {
  const { openMenu } = useContextMenu();
  const [tracks, setTracks] = useState<DawTrack[]>(createInitialTracks);
  const [selectedTrackId, setSelectedTrackId] = useState<string>('trk_lead');
  const [subView, setSubView] = useState<'timeline' | 'pianoroll' | 'mixer' | 'automacao'>('timeline');
  const [quantize, setQuantize] = useState<'1/4' | '1/8' | '1/16'>('1/16');
  const [snapEnabled, setSnapEnabled] = useState<boolean>(true);
  const [snapGrid, setSnapGrid] = useState<SnapGridMode>('1/4');
  const [playing, setPlaying] = useState(false);
  const [playStep, setPlayStep] = useState(0);
  const [bpmDraft, setBpmDraft] = useState(String(bpm));
  const lastConsumedImportIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!pendingImport || lastConsumedImportIdRef.current === pendingImport.id) return;
    lastConsumedImportIdRef.current = pendingImport.id;
    const palette = ['#06B6D4', '#F59E0B', '#A855F7', '#22C55E', '#EC4899'];
    const notes: MidiNote[] =
      pendingImport.notes && pendingImport.notes.length > 0
        ? pendingImport.notes.map((n) => ({
            id: generateId('mn'),
            pitchIdx: Math.max(0, Math.min(PITCH_NAMES.length - 1, n.pitchIdx)),
            step: Math.max(0, Math.min(TOTAL_BEATS - 1, n.step)),
            velocity: Math.max(0.2, Math.min(1, n.velocity)),
          }))
        : [
            { id: generateId('mn'), pitchIdx: 0, step: 0, velocity: 0.85 },
            { id: generateId('mn'), pitchIdx: 5, step: 4, velocity: 0.8 },
            { id: generateId('mn'), pitchIdx: 7, step: 8, velocity: 0.85 },
            { id: generateId('mn'), pitchIdx: 3, step: 12, velocity: 0.8 },
          ];
    const createdId = generateId('trk');
    setTracks((prev) => {
      const created: DawTrack = {
        id: createdId,
        name: pendingImport.name,
        kind: pendingImport.kind,
        color: pendingImport.color || palette[prev.length % palette.length],
        patch: pendingImport.patch || (pendingImport.kind === 'audio' ? 'pad' : 'lead'),
        volume: 0.85,
        pan: 0,
        mute: false,
        solo: false,
        fxEq: true,
        fxComp: false,
        fxReverb: false,
        automationMode: 'Read',
        automationPoints: [0.85, 0.85, 0.85, 0.85, 0.85, 0.85, 0.85, 0.85],
        clipStart: 0,
        clipLength: 16,
        showAutomation: false,
        volumeEnvelope: { start: 0.9, mid: 0.95, end: 0.9 },
        notes,
      };
      const busIdx = prev.findIndex((t) => t.kind === 'bus');
      if (busIdx === -1) return [...prev, created];
      return [...prev.slice(0, busIdx), created, ...prev.slice(busIdx)];
    });
    setSelectedTrackId(createdId);
    if (pendingImport.bpm && Number.isFinite(pendingImport.bpm)) {
      onChangeBpm(Math.max(60, Math.min(200, Math.round(pendingImport.bpm))));
    }
    onConsumePendingImport?.();
  }, [pendingImport, onChangeBpm, onConsumePendingImport]);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const activeOscsRef = useRef<Set<OscillatorNode>>(new Set());
  const intervalRef = useRef<number | null>(null);
  const tracksRef = useRef(tracks);
  tracksRef.current = tracks;
  const playStepRef = useRef(0);
  const bpmRef = useRef(bpm);
  bpmRef.current = bpm;

  // Clip drag state
  const clipDragRef = useRef<{
    trackId: string;
    startClientX: number;
    laneWidth: number;
    origStart: number;
    clipLength: number;
  } | null>(null);

  // Envelope point drag state
  const envDragRef = useRef<{
    trackId: string;
    point: EnvelopePointKey;
    rectTop: number;
    rectHeight: number;
  } | null>(null);

  useEffect(() => {
    setBpmDraft(String(bpm));
  }, [bpm]);

  const stopAllOscillators = useCallback(() => {
    for (const osc of activeOscsRef.current) {
      try {
        osc.onended = null;
        osc.stop();
        osc.disconnect();
      } catch {
        // ignore already stopped
      }
    }
    activeOscsRef.current.clear();
  }, []);

  // Stop playback & silence AudioContext whenever panel becomes inactive (switching spaces/tabs)
  useEffect(() => {
    if (!active) {
      if (intervalRef.current !== null) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      setPlaying(false);
      stopAllOscillators();
      if (audioCtxRef.current && audioCtxRef.current.state === 'running') {
        void audioCtxRef.current.suspend().catch(() => {});
      }
    }
  }, [active, stopAllOscillators]);

  // Strict cleanup on unmount
  useEffect(() => {
    return () => {
      if (intervalRef.current !== null) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      stopAllOscillators();
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, [stopAllOscillators]);

  const selectedTrack = tracks.find((t) => t.id === selectedTrackId) || tracks[0];
  const anySoloActive = tracks.some((t) => t.solo && t.kind !== 'bus');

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
    activeOscsRef.current.add(osc);
    osc.onended = () => {
      activeOscsRef.current.delete(osc);
      try {
        osc.disconnect();
        gain.disconnect();
      } catch {
        // ignore
      }
    };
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

    const stepDurSec = 60 / Math.max(60, Math.min(200, bpmRef.current)) / 4;
    const busEnvStart = busTrack
      ? evaluateVolumeEnvelope(busTrack.volumeEnvelope, step / TOTAL_BEATS)
      : 1;
    const busEnvEnd = busTrack
      ? evaluateVolumeEnvelope(busTrack.volumeEnvelope, Math.min(1, (step + 1) / TOTAL_BEATS))
      : 1;

    const now = ctx.currentTime;
    for (const trk of curTracks) {
      if (trk.kind === 'bus' || trk.mute || (anySolo && !trk.solo)) continue;
      if (step < Math.floor(trk.clipStart) || step >= Math.ceil(trk.clipStart + trk.clipLength)) {
        continue;
      }
      const localStep = ((step - Math.round(trk.clipStart)) % TOTAL_BEATS + TOTAL_BEATS) % TOTAL_BEATS;
      const stepNotes = trk.notes.filter((n) => n.step === localStep);
      if (stepNotes.length === 0) continue;

      const envStart = evaluateVolumeEnvelope(trk.volumeEnvelope, step / TOTAL_BEATS);
      const envEnd = evaluateVolumeEnvelope(trk.volumeEnvelope, Math.min(1, (step + 1) / TOTAL_BEATS));
      const autoIdx = Math.min(trk.automationPoints.length - 1, Math.floor(step / 2));
      const autoPoint = trk.automationPoints[autoIdx] ?? 1;

      for (const note of stepNotes) {
        const osc = ctx.createOscillator();
        const noteGain = ctx.createGain();
        const autoGain = ctx.createGain();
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

        const noteDur = trk.patch === 'pad' ? Math.max(0.45, stepDurSec * 2) : Math.max(0.18, stepDurSec * 1.1);
        const startAutoVal = Math.max(0.0001, trk.volume * envStart * masterGain * busEnvStart);
        const endAutoVal = Math.max(0.0001, trk.volume * envEnd * masterGain * busEnvEnd);

        // Apply per-track Start/Mid/End volume automation envelope via linearRampToValueAtTime
        autoGain.gain.setValueAtTime(startAutoVal, now);
        autoGain.gain.linearRampToValueAtTime(endAutoVal, now + noteDur);

        const noteVol = Math.max(0.001, 0.18 * note.velocity * autoPoint);
        noteGain.gain.setValueAtTime(noteVol, now);
        noteGain.gain.exponentialRampToValueAtTime(0.001, now + noteDur);

        osc.connect(noteGain);
        noteGain.connect(autoGain);
        if (panner) {
          panner.pan.setValueAtTime(trk.pan, now);
          autoGain.connect(panner);
          panner.connect(ctx.destination);
        } else {
          autoGain.connect(ctx.destination);
        }

        activeOscsRef.current.add(osc);
        osc.onended = () => {
          activeOscsRef.current.delete(osc);
          try {
            osc.disconnect();
            noteGain.disconnect();
            autoGain.disconnect();
            panner?.disconnect();
          } catch {
            // ignore
          }
        };

        osc.start(now);
        osc.stop(now + noteDur + 0.04);
      }
    }
  };

  // Trigger audio outside React state updater so StrictMode never double-fires notes
  useEffect(() => {
    if (!playing || !active) {
      if (intervalRef.current !== null) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      return;
    }
    const stepMs = Math.round((60 / Math.max(60, Math.min(200, bpm)) / 4) * 1000);
    intervalRef.current = window.setInterval(() => {
      const next = (playStepRef.current + 1) % TOTAL_BEATS;
      playStepRef.current = next;
      triggerStepAudio(next);
      setPlayStep(next);
    }, stepMs);
    return () => {
      if (intervalRef.current !== null) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, bpm, active]);

  const updateTrack = (id: string, patch: Partial<DawTrack>) => {
    setTracks((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  };

  const updateTrackEnvelope = (id: string, point: EnvelopePointKey, value: number) => {
    const clamped = Math.max(0, Math.min(1.2, Number(value.toFixed(2))));
    setTracks((prev) =>
      prev.map((t) =>
        t.id === id
          ? {
              ...t,
              volumeEnvelope: {
                ...t.volumeEnvelope,
                [point]: clamped,
              },
            }
          : t
      )
    );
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
      clipStart: 0,
      clipLength: 12,
      showAutomation: false,
      volumeEnvelope: { start: 0.85, mid: 0.9, end: 0.85 },
      notes: [
        { id: generateId('mn'), pitchIdx: 0, step: 0, velocity: 0.85 },
        { id: generateId('mn'), pitchIdx: 5, step: 4, velocity: 0.8 },
        { id: generateId('mn'), pitchIdx: 8, step: 8, velocity: 0.85 },
      ],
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

  const handleClipPointerDown = (
    e: ReactPointerEvent<HTMLDivElement>,
    trk: DawTrack
  ) => {
    e.stopPropagation();
    const laneEl = e.currentTarget.parentElement;
    if (!laneEl) return;
    const laneRect = laneEl.getBoundingClientRect();
    setSelectedTrackId(trk.id);
    clipDragRef.current = {
      trackId: trk.id,
      startClientX: e.clientX,
      laneWidth: Math.max(1, laneRect.width),
      origStart: trk.clipStart,
      clipLength: trk.clipLength,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleClipPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = clipDragRef.current;
    if (!drag) return;
    const deltaPx = e.clientX - drag.startClientX;
    const deltaBeats = (deltaPx / drag.laneWidth) * TOTAL_BEATS;
    const rawStart = drag.origStart + deltaBeats;
    const maxStart = Math.max(0, TOTAL_BEATS - drag.clipLength);
    let nextStart: number;
    if (snapEnabled) {
      const step = getSnapStepBeats(snapGrid);
      nextStart = Math.round(rawStart / step) * step;
    } else {
      nextStart = Math.round(rawStart * 4) / 4;
    }
    nextStart = Math.max(0, Math.min(maxStart, nextStart));
    updateTrack(drag.trackId, { clipStart: nextStart });
  };

  const handleClipPointerUp = () => {
    clipDragRef.current = null;
  };

  const handleEnvPointPointerDown = (
    e: ReactPointerEvent<SVGCircleElement>,
    trackId: string,
    point: EnvelopePointKey
  ) => {
    e.stopPropagation();
    const svg = e.currentTarget.ownerSVGElement;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    envDragRef.current = {
      trackId,
      point,
      rectTop: rect.top,
      rectHeight: Math.max(1, rect.height),
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleEnvPointPointerMove = (e: ReactPointerEvent<SVGCircleElement>) => {
    const drag = envDragRef.current;
    if (!drag) return;
    const ratio = 1 - (e.clientY - drag.rectTop) / drag.rectHeight;
    const val = Math.max(0, Math.min(1.2, Math.round(ratio * 1.2 * 20) / 20));
    updateTrackEnvelope(drag.trackId, drag.point, val);
  };

  const handleEnvPointPointerUp = () => {
    envDragRef.current = null;
  };

  const openTrackContextMenu = (e: ReactMouseEvent, trk: DawTrack) => {
    setSelectedTrackId(trk.id);
    const entries: ContextMenuEntry[] = [
      {
        id: 'daw-mute',
        label: trk.mute ? 'Desativar Mute (M)' : 'Silenciar Pista — Mute (M)',
        icon: <VolumeX className="w-3.5 h-3.5" />,
        active: trk.mute,
        onSelect: () => updateTrack(trk.id, { mute: !trk.mute }),
      },
    ];
    if (trk.kind !== 'bus') {
      entries.push(
        {
          id: 'daw-solo',
          label: trk.solo ? 'Desativar Solo (S)' : 'Isolar Pista — Solo (S)',
          icon: <Headphones className="w-3.5 h-3.5" />,
          active: trk.solo,
          onSelect: () => updateTrack(trk.id, { solo: !trk.solo }),
        },
        {
          id: 'daw-pianoroll',
          label: 'Editar no Piano-Roll',
          icon: <Sliders className="w-3.5 h-3.5" />,
          onSelect: () => {
            setSelectedTrackId(trk.id);
            setSubView('pianoroll');
          },
        }
      );
    }
    entries.push({
      id: 'daw-auto',
      label: trk.showAutomation ? 'Ocultar Automação de Volume' : 'Mostrar Automação de Volume',
      icon: <Activity className="w-3.5 h-3.5" />,
      active: trk.showAutomation,
      onSelect: () => updateTrack(trk.id, { showAutomation: !trk.showAutomation }),
    });

    if (trk.kind !== 'bus') {
      entries.push(
        { type: 'divider', id: 'daw-div-edit' },
        {
          id: 'daw-duplicate',
          label: 'Duplicar Pista',
          icon: <Copy className="w-3.5 h-3.5" />,
          onSelect: () => {
            const copyId = generateId('trk');
            const cloned: DawTrack = {
              ...trk,
              id: copyId,
              name: `${trk.name} (Cópia)`,
              notes: trk.notes.map((n) => ({ ...n, id: generateId('mn') })),
              automationPoints: [...trk.automationPoints],
              volumeEnvelope: { ...trk.volumeEnvelope },
            };
            setTracks((prev) => {
              const idx = prev.findIndex((t) => t.id === trk.id);
              if (idx === -1) return [...prev, cloned];
              return [...prev.slice(0, idx + 1), cloned, ...prev.slice(idx + 1)];
            });
            setSelectedTrackId(copyId);
            onNotify(`Pista "${trk.name}" duplicada.`);
          },
        },
        {
          id: 'daw-clear-notes',
          label: 'Limpar Notas da Pista',
          icon: <Eraser className="w-3.5 h-3.5" />,
          onSelect: () => {
            updateTrack(trk.id, { notes: [] });
            onNotify(`Notas de "${trk.name}" limpas.`);
          },
        }
      );
      if (tracks.length > 2) {
        entries.push({
          id: 'daw-remove',
          label: 'Remover Pista',
          icon: <Trash2 className="w-3.5 h-3.5" />,
          danger: true,
          onSelect: () => {
            setTracks((prev) => {
              const next = prev.filter((t) => t.id !== trk.id);
              if (selectedTrackId === trk.id && next[0]) {
                setSelectedTrackId(next[0].id);
              }
              return next;
            });
            onNotify(`Pista "${trk.name}" removida.`);
          },
        });
      }
    }

    entries.push(
      { type: 'divider', id: 'daw-div-export' },
      {
        id: 'daw-render-wav',
        label: 'Renderizar Mix WAV',
        icon: <Download className="w-3.5 h-3.5" />,
        onSelect: () => handleRenderWav(false),
      }
    );
    if (onExportWavToAlbum) {
      entries.push({
        id: 'daw-save-vinyl',
        label: 'Salvar Mix em Álbum Vinil',
        icon: <Disc3 className="w-3.5 h-3.5" />,
        onSelect: () => handleRenderWav(true),
      });
    }

    openMenu(e, entries, trk.name);
  };

  return (
    <div className="flex flex-col h-full bg-transparent text-xs">
      {/* Transport & Sub-View Toolbar */}
      <div className="px-4 py-2 border-b border-[var(--cg-border)] bg-[var(--cg-surface)] flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (!playing) {
                playStepRef.current = 0;
                setPlayStep(0);
                triggerStepAudio(0);
                setPlaying(true);
              } else {
                setPlaying(false);
                stopAllOscillators();
              }
            }}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[var(--cg-accent)] text-white font-medium cursor-pointer shrink-0"
          >
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{playing ? 'Parar' : 'Tocar DAW'}</span>
          </button>

          <label className="inline-flex items-center gap-1.5 h-8 px-2 rounded-lg bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[var(--cg-ink-muted)]">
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
              className="w-12 bg-transparent text-[var(--cg-ink)] font-mono tabular-nums text-right focus:outline-none"
            />
          </label>

          <div className="flex items-center gap-1 p-0.5 h-8 rounded-lg bg-[var(--cg-surface-soft)] border border-[var(--cg-border)]">
            {(
              [
                ['timeline', 'Timeline / Arranjo'],
                ['pianoroll', 'Piano-Roll MIDI'],
                ['mixer', 'Console / Mixer'],
                ['automacao', 'Automação'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setSubView(id)}
                className={`h-7 px-2.5 rounded-md font-medium cursor-pointer transition-colors ${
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

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={addTrack}
            className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Nova Pista
          </button>
          <button
            type="button"
            onClick={() => handleRenderWav(false)}
            className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Render WAV
          </button>
          {onExportWavToAlbum && (
            <button
              type="button"
              onClick={() => handleRenderWav(true)}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#EC4899] text-white font-medium hover:bg-[#DB2777] cursor-pointer"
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
          <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--cg-ink-muted)] px-1">
            <span>Pistas Multipista ({tracks.length})</span>
            {anySoloActive && (
              <span className="text-[10px] font-mono text-blue-300 bg-blue-500/20 px-1.5 py-0.5 rounded">
                SOLO
              </span>
            )}
          </div>
          {tracks.map((trk) => {
            const isSelected = trk.id === selectedTrack?.id;
            const silencedBySolo = trk.kind !== 'bus' && anySoloActive && !trk.solo;
            return (
              <div
                key={trk.id}
                onClick={() => setSelectedTrackId(trk.id)}
                onContextMenu={(e) => openTrackContextMenu(e, trk)}
                className={`p-2 rounded-lg border cursor-pointer space-y-1.5 transition-colors ${
                  isSelected
                    ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)]'
                    : 'border-[var(--cg-border)] bg-[var(--cg-surface-soft)]'
                } ${trk.mute || silencedBySolo ? 'opacity-65' : ''}`}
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
                      aria-label={`Mute ${trk.name}`}
                      aria-pressed={trk.mute}
                      onClick={(e) => {
                        e.stopPropagation();
                        updateTrack(trk.id, { mute: !trk.mute });
                      }}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold cursor-pointer ${
                        trk.mute
                          ? 'bg-amber-500/30 text-amber-300 ring-1 ring-amber-400/50'
                          : 'bg-[var(--cg-bg)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                      }`}
                    >
                      M
                    </button>
                    {trk.kind !== 'bus' && (
                      <button
                        type="button"
                        aria-label={`Solo ${trk.name}`}
                        aria-pressed={trk.solo}
                        onClick={(e) => {
                          e.stopPropagation();
                          updateTrack(trk.id, { solo: !trk.solo });
                        }}
                        className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold cursor-pointer ${
                          trk.solo
                            ? 'bg-blue-500/30 text-blue-300 ring-1 ring-blue-400/50'
                            : 'bg-[var(--cg-bg)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                        }`}
                      >
                        S
                      </button>
                    )}
                    <button
                      type="button"
                      title="Mostrar/ocultar envelope de automação de volume na timeline"
                      aria-label={`Automação de volume ${trk.name}`}
                      aria-pressed={trk.showAutomation}
                      onClick={(e) => {
                        e.stopPropagation();
                        updateTrack(trk.id, { showAutomation: !trk.showAutomation });
                      }}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono cursor-pointer ${
                        trk.showAutomation
                          ? 'bg-emerald-500/25 text-emerald-300 ring-1 ring-emerald-400/40'
                          : 'bg-[var(--cg-bg)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                      }`}
                    >
                      Vol
                    </button>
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
          {subView === 'timeline' && (
            <div className="space-y-3 min-w-[640px]">
              {/* Snap-to-Grid & Timeline Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[var(--cg-accent-text)]" />
                  <span className="font-semibold text-[var(--cg-ink)]">
                    Timeline Multipista · 4 Compassos (4/4)
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSnapEnabled((v) => !v)}
                    aria-pressed={snapEnabled}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium cursor-pointer transition-colors ${
                      snapEnabled
                        ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                        : 'border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink-muted)]'
                    }`}
                  >
                    Snap na Grade: {snapEnabled ? 'ON' : 'OFF'}
                  </button>
                  <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)]">
                    {(
                      [
                        ['1/4', '1/4'],
                        ['1/2', '1/2'],
                        ['1bar', '1 compasso'],
                      ] as const
                    ).map(([mode, label]) => (
                      <button
                        key={mode}
                        type="button"
                        disabled={!snapEnabled}
                        onClick={() => setSnapGrid(mode)}
                        className={`px-2 py-0.5 rounded text-[11px] font-mono cursor-pointer disabled:opacity-40 ${
                          snapGrid === mode
                            ? 'bg-[var(--cg-accent)] text-white'
                            : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Timeline Container with Bar/Beat Ruler */}
              <div className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] overflow-hidden">
                {/* Bar / Beat Ruler (Régua de Compassos) */}
                <div className="border-b border-[var(--cg-border)] bg-[#0E131B] select-none">
                  <div className="grid grid-cols-16 relative">
                    {BARS.map((bar) => (
                      <div
                        key={bar}
                        className="col-span-4 border-r border-[#2B3548] last:border-r-0"
                      >
                        <div className="px-2 py-1 text-[10px] font-mono font-semibold text-[var(--cg-ink)] flex items-center justify-between border-b border-[#1E2635]">
                          <span>Compasso {bar}</span>
                          <span className="text-[9px] text-[var(--cg-ink-muted)]">{bar}.1</span>
                        </div>
                        <div className="grid grid-cols-4 h-4">
                          {[1, 2, 3, 4].map((beat) => {
                            const beatIdx = (bar - 1) * 4 + (beat - 1);
                            const isHead = playStep === beatIdx;
                            return (
                              <button
                                key={beat}
                                type="button"
                                onClick={() => {
                                  playStepRef.current = beatIdx;
                                  setPlayStep(beatIdx);
                                }}
                                title={`Ir para ${bar}.${beat}`}
                                className={`text-[9px] font-mono border-r border-[#1B2230] last:border-r-0 flex items-center justify-center cursor-pointer transition-colors ${
                                  isHead
                                    ? 'bg-[#EC4899]/35 text-white font-semibold'
                                    : 'text-[var(--cg-ink-muted)] hover:bg-white/5'
                                }`}
                              >
                                {bar}.{beat}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Track Lanes with Draggable Clips & Volume Automation Envelope */}
                <div className="divide-y divide-[var(--cg-border)] relative">
                  {/* Live Vertical Playhead Bar */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-[#EC4899] z-20 transition-[left] duration-75"
                    style={{ left: `${((playStep + 0.5) / TOTAL_BEATS) * 100}%` }}
                  />

                  {tracks.map((trk) => {
                    const silenced = trk.mute || (trk.kind !== 'bus' && anySoloActive && !trk.solo);
                    const yForGain = (g: number) => 92 - (Math.max(0, Math.min(1.2, g)) / 1.2) * 84;
                    const yStart = yForGain(trk.volumeEnvelope.start);
                    const yMid = yForGain(trk.volumeEnvelope.mid);
                    const yEnd = yForGain(trk.volumeEnvelope.end);

                    return (
                      <div
                        key={trk.id}
                        onClick={() => setSelectedTrackId(trk.id)}
                        onContextMenu={(e) => openTrackContextMenu(e, trk)}
                        className={`p-2 space-y-1.5 transition-colors ${
                          trk.id === selectedTrack?.id ? 'bg-[var(--cg-accent-soft)]/30' : ''
                        }`}
                      >
                        {/* Compact Lane Header Bar */}
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: trk.color }}
                            />
                            <span className="font-semibold text-[var(--cg-ink)] truncate">
                              {trk.name}
                            </span>
                            {trk.kind !== 'bus' && (
                              <span className="text-[10px] font-mono text-[var(--cg-ink-muted)]">
                                Início {formatBarBeat(trk.clipStart)} · {trk.clipLength / 4} comp.
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5">
                            {trk.kind !== 'bus' && (
                              <label className="inline-flex items-center gap-1 text-[10px] text-[var(--cg-ink-muted)]">
                                <span>Comp.</span>
                                <select
                                  value={trk.clipLength}
                                  onClick={(e) => e.stopPropagation()}
                                  onChange={(e) => {
                                    const nextLen = Number(e.target.value);
                                    updateTrack(trk.id, {
                                      clipLength: nextLen,
                                      clipStart: Math.min(trk.clipStart, TOTAL_BEATS - nextLen),
                                    });
                                  }}
                                  aria-label={`Duração do clipe ${trk.name}`}
                                  className="px-1 py-0.5 rounded bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[10px] font-mono text-[var(--cg-ink)]"
                                >
                                  <option value={4}>1 bar</option>
                                  <option value={8}>2 bars</option>
                                  <option value={12}>3 bars</option>
                                  <option value={16}>4 bars</option>
                                </select>
                              </label>
                            )}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                updateTrack(trk.id, { mute: !trk.mute });
                              }}
                              aria-pressed={trk.mute}
                              className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold cursor-pointer ${
                                trk.mute
                                  ? 'bg-amber-500/30 text-amber-300'
                                  : 'bg-[var(--cg-bg)] text-[var(--cg-ink-muted)]'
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
                                aria-pressed={trk.solo}
                                className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold cursor-pointer ${
                                  trk.solo
                                    ? 'bg-blue-500/30 text-blue-300'
                                    : 'bg-[var(--cg-bg)] text-[var(--cg-ink-muted)]'
                                }`}
                              >
                                S
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                updateTrack(trk.id, { showAutomation: !trk.showAutomation });
                              }}
                              aria-pressed={trk.showAutomation}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium cursor-pointer border ${
                                trk.showAutomation
                                  ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-300'
                                  : 'border-[var(--cg-border)] bg-[var(--cg-bg)] text-[var(--cg-ink-muted)]'
                              }`}
                            >
                              <Activity className="w-3 h-3" />
                              Automação
                            </button>
                          </div>
                        </div>

                        {/* Lane Track Surface */}
                        <div className="relative h-20 rounded-lg bg-[#0B0F17] border border-[#1E2635] overflow-hidden select-none">
                          {/* Beat & Bar Gridlines */}
                          <div className="absolute inset-0 grid grid-cols-16 pointer-events-none">
                            {Array.from({ length: TOTAL_BEATS }).map((_, idx) => (
                              <div
                                key={idx}
                                className={`h-full border-r last:border-r-0 ${
                                  (idx + 1) % 4 === 0 ? 'border-[#2B3548]' : 'border-[#161D2B]'
                                }`}
                              />
                            ))}
                          </div>

                          {/* Draggable Clip Region (for MIDI/Audio tracks) */}
                          {trk.kind !== 'bus' ? (
                            <div
                              role="group"
                              aria-label={`Clipe ${trk.name} arrastável`}
                              onPointerDown={(e) => handleClipPointerDown(e, trk)}
                              onPointerMove={handleClipPointerMove}
                              onPointerUp={handleClipPointerUp}
                              onPointerCancel={handleClipPointerUp}
                              style={{
                                left: `${(trk.clipStart / TOTAL_BEATS) * 100}%`,
                                width: `${(trk.clipLength / TOTAL_BEATS) * 100}%`,
                                borderColor: trk.color,
                                backgroundColor: `${trk.color}26`,
                              }}
                              className={`absolute top-1.5 bottom-1.5 rounded-md border-l-4 border cursor-grab active:cursor-grabbing overflow-hidden px-2 py-1 flex flex-col justify-between touch-none ${
                                silenced ? 'opacity-35' : ''
                              }`}
                            >
                              <div className="flex items-center justify-between text-[10px] font-medium text-white/90 pointer-events-none">
                                <span className="truncate">{trk.name}</span>
                                <span className="font-mono text-[9px] text-white/70">
                                  {trk.notes.length} notas
                                </span>
                              </div>
                              {/* Mini Piano-Roll Note Preview inside Clip */}
                              <div className="relative flex-1 mt-1 pointer-events-none">
                                {trk.notes.map((n) => (
                                  <span
                                    key={n.id}
                                    className="absolute h-1.5 rounded-full opacity-85"
                                    style={{
                                      left: `${(n.step / TOTAL_BEATS) * 100}%`,
                                      width: `${Math.max(4, (1 / TOTAL_BEATS) * 100)}%`,
                                      top: `${(n.pitchIdx / Math.max(1, PITCH_NAMES.length - 1)) * 80}%`,
                                      backgroundColor: trk.color,
                                    }}
                                  />
                                ))}
                              </div>
                            </div>
                          ) : (
                            <div className="absolute inset-x-2 inset-y-2 rounded border border-dashed border-emerald-500/35 bg-emerald-500/5 flex items-center justify-center text-[10px] font-mono text-emerald-300/75 pointer-events-none">
                              Master Bus · Envelope Global de Saída
                            </div>
                          )}

                          {/* Toggleable Volume Automation Envelope Overlay (Start / Mid / End) */}
                          {trk.showAutomation && (
                            <svg
                              viewBox="0 0 100 100"
                              preserveAspectRatio="none"
                              className="absolute inset-0 w-full h-full z-10 pointer-events-none"
                            >
                              <polygon
                                points={`2,${yStart} 50,${yMid} 98,${yEnd} 98,100 2,100`}
                                fill="rgba(52, 211, 153, 0.14)"
                              />
                              <polyline
                                points={`2,${yStart} 50,${yMid} 98,${yEnd}`}
                                fill="none"
                                stroke="#34D399"
                                strokeWidth="1.6"
                                vectorEffect="non-scaling-stroke"
                              />
                              {(
                                [
                                  ['start', 2, yStart, 'Início'],
                                  ['mid', 50, yMid, 'Meio'],
                                  ['end', 98, yEnd, 'Fim'],
                                ] as const
                              ).map(([ptKey, cx, cy, label]) => (
                                <circle
                                  key={ptKey}
                                  cx={cx}
                                  cy={cy}
                                  r={3.2}
                                  fill="#10B981"
                                  stroke="#ECFDF5"
                                  strokeWidth="1"
                                  vectorEffect="non-scaling-stroke"
                                  className="pointer-events-auto cursor-ns-resize"
                                  onPointerDown={(e) => handleEnvPointPointerDown(e, trk.id, ptKey)}
                                  onPointerMove={handleEnvPointPointerMove}
                                  onPointerUp={handleEnvPointPointerUp}
                                  onPointerCancel={handleEnvPointPointerUp}
                                >
                                  <title>
                                    {label}: {Math.round(trk.volumeEnvelope[ptKey] * 100)}% (arraste verticalmente)
                                  </title>
                                </circle>
                              ))}
                            </svg>
                          )}
                        </div>

                        {/* Quick Start / Mid / End numeric controls when automation is toggled on */}
                        {trk.showAutomation && (
                          <div className="flex flex-wrap items-center gap-3 px-1 pt-0.5 text-[10px] text-emerald-300/90">
                            <span className="font-semibold">Envelope de Volume (linearRamp):</span>
                            {(
                              [
                                ['start', 'Início'],
                                ['mid', 'Meio'],
                                ['end', 'Fim'],
                              ] as const
                            ).map(([ptKey, lbl]) => (
                              <label key={ptKey} className="inline-flex items-center gap-1.5">
                                <span className="text-[var(--cg-ink-muted)]">{lbl}</span>
                                <input
                                  type="range"
                                  min={0}
                                  max={1.2}
                                  step={0.05}
                                  value={trk.volumeEnvelope[ptKey]}
                                  onClick={(e) => e.stopPropagation()}
                                  onChange={(e) =>
                                    updateTrackEnvelope(trk.id, ptKey, Number(e.target.value))
                                  }
                                  className="w-16 accent-emerald-400"
                                />
                                <span className="font-mono tabular-nums w-8">
                                  {Math.round(trk.volumeEnvelope[ptKey] * 100)}%
                                </span>
                              </label>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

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
                      className={`px-2 py-0.5 rounded border font-mono cursor-pointer ${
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
                  {/* Bar / Beat Ruler inside Piano-Roll */}
                  <div className="flex items-center gap-1 min-w-[600px] pb-1 border-b border-[var(--cg-border)]">
                    <span className="w-9 text-[9px] font-mono text-[var(--cg-ink-muted)] text-right pr-1 shrink-0">
                      Comp.
                    </span>
                    <div className="grid grid-cols-16 gap-1 flex-1">
                      {Array.from({ length: 16 }).map((_, step) => {
                        const bar = Math.floor(step / 4) + 1;
                        const beat = (step % 4) + 1;
                        const isPlayhead = playStep === step;
                        return (
                          <div
                            key={step}
                            className={`text-center text-[9px] font-mono rounded py-0.5 ${
                              isPlayhead
                                ? 'bg-[#EC4899]/35 text-white font-semibold'
                                : beat === 1
                                ? 'bg-[#1A2232] text-[var(--cg-ink)] font-semibold'
                                : 'text-[var(--cg-ink-muted)]'
                            }`}
                          >
                            {bar}.{beat}
                          </div>
                        );
                      })}
                    </div>
                  </div>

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
                                className={`h-5 rounded-sm border transition-colors cursor-pointer ${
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
              {tracks.map((trk) => {
                const silencedBySolo = trk.kind !== 'bus' && anySoloActive && !trk.solo;
                return (
                  <div
                    key={trk.id}
                    onContextMenu={(e) => openTrackContextMenu(e, trk)}
                    className={`p-3 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] space-y-3 ${
                      trk.mute || silencedBySolo ? 'opacity-70' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: trk.color }} />
                        <span className="font-semibold text-[var(--cg-ink)] truncate">{trk.name}</span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          aria-label={`Mute ${trk.name}`}
                          aria-pressed={trk.mute}
                          onClick={() => updateTrack(trk.id, { mute: !trk.mute })}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold cursor-pointer ${
                            trk.mute
                              ? 'bg-amber-500/30 text-amber-300 ring-1 ring-amber-400/50'
                              : 'bg-[var(--cg-bg)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                          }`}
                        >
                          M
                        </button>
                        {trk.kind !== 'bus' && (
                          <button
                            type="button"
                            aria-label={`Solo ${trk.name}`}
                            aria-pressed={trk.solo}
                            onClick={() => updateTrack(trk.id, { solo: !trk.solo })}
                            className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold cursor-pointer ${
                              trk.solo
                                ? 'bg-blue-500/30 text-blue-300 ring-1 ring-blue-400/50'
                                : 'bg-[var(--cg-bg)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                            }`}
                          >
                            S
                          </button>
                        )}
                      </div>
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
                            className={`flex-1 py-1 rounded text-[10px] border cursor-pointer ${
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
                );
              })}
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
                    Modo ativo: {selectedTrack.automationMode} — ajuste os 8 breakpoints ao longo do compasso e o envelope Início/Meio/Fim.
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3 p-3 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)]">
                {(
                  [
                    ['start', 'Envelope Início'],
                    ['mid', 'Envelope Meio'],
                    ['end', 'Envelope Fim'],
                  ] as const
                ).map(([ptKey, lbl]) => (
                  <label key={ptKey} className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-[var(--cg-ink-muted)]">{lbl}</span>
                      <span className="font-mono text-emerald-300 tabular-nums">
                        {Math.round(selectedTrack.volumeEnvelope[ptKey] * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1.2}
                      step={0.05}
                      value={selectedTrack.volumeEnvelope[ptKey]}
                      onChange={(e) =>
                        updateTrackEnvelope(selectedTrack.id, ptKey, Number(e.target.value))
                      }
                      className="w-full accent-emerald-400"
                    />
                  </label>
                ))}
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
