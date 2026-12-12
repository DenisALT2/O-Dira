import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MidiAndVoiceRack } from './MidiAndVoiceRack';
import {
  Circle,
  Copy,
  Disc3,
  Download,
  Gamepad2,
  Mic,
  Pause,
  Play,
  Plus,
  Repeat,
  Scissors,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { AccessibleTooltip } from '../../components/ui';
import { saveBlob, triggerBlobDownload } from '../../store/blobDb';
import { generateId } from '../../utils/vaultLogic';
import { encodeWav16Bit } from './synthEngine';

export type DawTrackKind = 'synth' | 'drum' | 'audio' | 'mic';
export type SnapDivision = '1/4' | '1/8' | '1/16' | 'tercina';
export type TimeSignature = '4/4' | '3/4' | '6/8';

export interface DawClip {
  id: string;
  name: string;
  startBeat: number;
  lengthBeats: number;
  blob?: Blob;
  color: string;
}

export interface AutomationPoint {
  beat: number;
  value: number; // 0..1
}

export interface DawTrack {
  id: string;
  name: string;
  kind: DawTrackKind;
  color: string;
  muted: boolean;
  solo: boolean;
  armed: boolean;
  volumeDb: number; // -48..+6
  pan: number; // -1..+1
  clips: DawClip[];
  showAutomation: boolean;
  automationLane: 'volume' | 'pan';
  volumeAutomation: AutomationPoint[];
  panAutomation: AutomationPoint[];
}

export interface DawIncomingClip {
  title: string;
  blob: Blob;
  duration: number;
  bpm: number;
}

export interface DawStudioViewProps {
  incomingClip?: DawIncomingClip | null;
  onConsumeIncomingClip?: () => void;
  onPublishToVinyl?: (payload: { title: string; blob: Blob; duration: number; bpm: number }) => void;
  onPublishToSfx?: (payload: { title: string; blob: Blob; duration: number }) => void;
  onExportToFnf?: (payload: { title: string; blob: Blob; duration: number; bpm: number }) => void;
  onNotify?: (msg: string) => void;
}

const TRACK_COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#06b6d4', '#a855f7'];
const FNF_CUSTOM_TRACKS_KEY = 'odira_fnf_custom_tracks';

function dbToGain(db: number): number {
  if (db <= -48) return 0;
  return Math.pow(10, db / 20);
}

function getSnapStepBeats(snap: SnapDivision): number {
  switch (snap) {
    case '1/4':
      return 1;
    case '1/8':
      return 0.5;
    case '1/16':
      return 0.25;
    case 'tercina':
      return 1 / 3;
  }
}

function getBeatsPerBar(ts: TimeSignature): number {
  if (ts === '3/4') return 3;
  if (ts === '6/8') return 6;
  return 4;
}

export function DawStudioView({
  incomingClip,
  onConsumeIncomingClip,
  onPublishToVinyl,
  onPublishToSfx,
  onExportToFnf,
  onNotify,
}: DawStudioViewProps) {
  const [projectTitle, setProjectTitle] = useState('Projeto O-DIRÃ Studio');
  const [bpm, setBpm] = useState(120);
  const [timeSig, setTimeSig] = useState<TimeSignature>('4/4');
  const [snap, setSnap] = useState<SnapDivision>('1/4');
  const [zoomX, setZoomX] = useState(36); // px per beat
  const [trackHeight, setTrackHeight] = useState(64);
  const [bladeMode, setBladeMode] = useState(false);
  const [metronomeOn, setMetronomeOn] = useState(true);
  const [loopEnabled, setLoopEnabled] = useState(true);
  const [loopStartBeat, setLoopStartBeat] = useState(0);
  const [loopEndBeat, setLoopEndBeat] = useState(16);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [countInBeat, setCountInBeat] = useState<number | null>(null);
  const [playheadBeat, setPlayheadBeat] = useState(0);
  const [selectedClipRef, setSelectedClipRef] = useState<{ trackId: string; clipId: string } | null>(null);
  const [rendering, setRendering] = useState(false);
  const [meterLevel, setMeterLevel] = useState(0);

  const [tracks, setTracks] = useState<DawTrack[]>(() => [
    {
      id: generateId('trk'),
      name: 'Synth Lead',
      kind: 'synth',
      color: '#6366f1',
      muted: false,
      solo: false,
      armed: false,
      volumeDb: -3,
      pan: 0,
      clips: [{ id: generateId('clp'), name: 'Melodia Intro', startBeat: 0, lengthBeats: 8, color: '#6366f1' }],
      showAutomation: false,
      automationLane: 'volume',
      volumeAutomation: [
        { beat: 0, value: 0.75 },
        { beat: 8, value: 0.9 },
        { beat: 16, value: 0.7 },
      ],
      panAutomation: [
        { beat: 0, value: 0.5 },
        { beat: 16, value: 0.5 },
      ],
    },
    {
      id: generateId('trk'),
      name: 'Bateria / Beat',
      kind: 'drum',
      color: '#10b981',
      muted: false,
      solo: false,
      armed: false,
      volumeDb: -2,
      pan: 0,
      clips: [{ id: generateId('clp'), name: 'Groove Principal', startBeat: 0, lengthBeats: 16, color: '#10b981' }],
      showAutomation: false,
      automationLane: 'volume',
      volumeAutomation: [
        { beat: 0, value: 0.85 },
        { beat: 16, value: 0.85 },
      ],
      panAutomation: [
        { beat: 0, value: 0.5 },
        { beat: 16, value: 0.5 },
      ],
    },
    {
      id: generateId('trk'),
      name: 'Voz / Microfone',
      kind: 'mic',
      color: '#ec4899',
      muted: false,
      solo: false,
      armed: true,
      volumeDb: 0,
      pan: 0,
      clips: [],
      showAutomation: false,
      automationLane: 'volume',
      volumeAutomation: [
        { beat: 0, value: 0.8 },
        { beat: 16, value: 0.8 },
      ],
      panAutomation: [
        { beat: 0, value: 0.5 },
        { beat: 16, value: 0.5 },
      ],
    },
  ]);

  const ctxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number>(0);
  const lastMetroBeatRef = useRef<number>(-1);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const tracksRef = useRef(tracks);
  tracksRef.current = tracks;

  const totalBeats = 32;
  const beatsPerBar = getBeatsPerBar(timeSig);

  // Consume incoming clip from PianoRoll or Sequencer
  useEffect(() => {
    if (!incomingClip) return;
    const clipBeats = Math.max(2, Math.round((incomingClip.duration / (60 / incomingClip.bpm)) * 4) / 4);
    const color = TRACK_COLORS[tracksRef.current.length % TRACK_COLORS.length];
    const newTrack: DawTrack = {
      id: generateId('trk'),
      name: incomingClip.title,
      kind: 'audio',
      color,
      muted: false,
      solo: false,
      armed: false,
      volumeDb: -2,
      pan: 0,
      clips: [
        {
          id: generateId('clp'),
          name: incomingClip.title,
          startBeat: 0,
          lengthBeats: clipBeats,
          blob: incomingClip.blob,
          color,
        },
      ],
      showAutomation: false,
      automationLane: 'volume',
      volumeAutomation: [
        { beat: 0, value: 0.85 },
        { beat: clipBeats, value: 0.85 },
      ],
      panAutomation: [
        { beat: 0, value: 0.5 },
        { beat: clipBeats, value: 0.5 },
      ],
    };
    setTracks((prev) => [...prev, newTrack]);
    onConsumeIncomingClip?.();
  }, [incomingClip, onConsumeIncomingClip]);

  const ensureCtx = useCallback(() => {
    if (!ctxRef.current) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctxRef.current = new AudioCtx();
    }
    if (ctxRef.current.state === 'suspended') void ctxRef.current.resume();
    return ctxRef.current;
  }, []);

  const triggerMetronomeClick = useCallback(
    (accent: boolean) => {
      const ctx = ensureCtx();
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = accent ? 1100 : 760;
      g.gain.setValueAtTime(0.18, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.045);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.05);
    },
    [ensureCtx]
  );

  const stopTransport = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsPlaying(false);
    setIsRecording(false);
    setCountInBeat(null);
    setMeterLevel(0);
  }, []);

  const togglePlayPause = useCallback(() => {
    if (isPlaying) {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      setIsPlaying(false);
      setMeterLevel(0);
      return;
    }
    ensureCtx();
    setIsPlaying(true);
    lastFrameRef.current = performance.now();
    lastMetroBeatRef.current = -1;

    const tick = (now: number) => {
      const dtSec = (now - lastFrameRef.current) / 1000;
      lastFrameRef.current = now;
      const deltaBeats = (dtSec * bpm) / 60;

      setPlayheadBeat((prev) => {
        let next = prev + deltaBeats;
        if (loopEnabled && next >= loopEndBeat) {
          next = loopStartBeat;
        } else if (next >= totalBeats) {
          next = 0;
        }
        const wholeBeat = Math.floor(next);
        if (metronomeOn && wholeBeat !== lastMetroBeatRef.current) {
          lastMetroBeatRef.current = wholeBeat;
          triggerMetronomeClick(wholeBeat % beatsPerBar === 0);
        }
        setMeterLevel(0.25 + Math.abs(Math.sin(next * 2.4)) * 0.6);
        return next;
      });

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  }, [isPlaying, bpm, loopEnabled, loopStartBeat, loopEndBeat, metronomeOn, beatsPerBar, ensureCtx, triggerMetronomeClick]);

  // Keyboard shortcuts: Space (Play/Pause), S (Blade), Ctrl+D (Duplicate clip)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'Space') {
        e.preventDefault();
        togglePlayPause();
      } else if (e.key.toLowerCase() === 's' && !e.ctrlKey && !e.metaKey) {
        setBladeMode((v) => !v);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        if (!selectedClipRef) return;
        e.preventDefault();
        setTracks((prev) =>
          prev.map((t) => {
            if (t.id !== selectedClipRef.trackId) return t;
            const src = t.clips.find((c) => c.id === selectedClipRef.clipId);
            if (!src) return t;
            const dup: DawClip = {
              ...src,
              id: generateId('clp'),
              name: `${src.name} (Cópia)`,
              startBeat: Math.min(totalBeats - 1, src.startBeat + src.lengthBeats),
            };
            return { ...t, clips: [...t.clips, dup] };
          })
        );
        onNotify?.('Clipe duplicado (Ctrl+D).');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [togglePlayPause, selectedClipRef, onNotify]);

  useEffect(() => () => stopTransport(), [stopTransport]);

  const startLiveMicRecord = async () => {
    if (isRecording) {
      stopTransport();
      return;
    }
    const armedTrack = tracks.find((t) => t.armed);
    if (!armedTrack) {
      onNotify?.('Arme (R) uma faixa antes de gravar.');
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      onNotify?.('Microfone indisponível neste navegador.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      // Metronome count-in (4 beats)
      for (let i = 1; i <= beatsPerBar; i += 1) {
        setCountInBeat(i);
        triggerMetronomeClick(i === 1);
        await new Promise((r) => window.setTimeout(r, (60 / bpm) * 1000));
      }
      setCountInBeat(null);

      const recorder = new MediaRecorder(stream);
      recordedChunksRef.current = [];
      const startBeatSnapshot = playheadBeat;
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) recordedChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(recordedChunksRef.current, { type: 'audio/webm' });
        const newClip: DawClip = {
          id: generateId('clp'),
          name: `Take Mic ${new Date().toLocaleTimeString().slice(0, 5)}`,
          startBeat: Math.round(startBeatSnapshot * 4) / 4,
          lengthBeats: Math.max(2, Math.round((playheadBeat - startBeatSnapshot) * 4) / 4 || 4),
          blob,
          color: armedTrack.color,
        };
        setTracks((prev) =>
          prev.map((t) => (t.id === armedTrack.id ? { ...t, clips: [...t.clips, newClip] } : t))
        );
        onNotify?.('Gravação adicionada à faixa armada!');
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      if (!isPlaying) togglePlayPause();
    } catch {
      setCountInBeat(null);
      onNotify?.('Permissão de microfone negada.');
    }
  };

  const addTrack = (kind: DawTrackKind) => {
    const color = TRACK_COLORS[tracks.length % TRACK_COLORS.length];
    const labels: Record<DawTrackKind, string> = {
      synth: 'Synth / MIDI',
      drum: 'Bateria / Beat',
      audio: 'Áudio / Sample',
      mic: 'Microfone',
    };
    const next: DawTrack = {
      id: generateId('trk'),
      name: `${labels[kind]} ${tracks.length + 1}`,
      kind,
      color,
      muted: false,
      solo: false,
      armed: kind === 'mic',
      volumeDb: -3,
      pan: 0,
      clips: [],
      showAutomation: false,
      automationLane: 'volume',
      volumeAutomation: [
        { beat: 0, value: 0.8 },
        { beat: 16, value: 0.8 },
      ],
      panAutomation: [
        { beat: 0, value: 0.5 },
        { beat: 16, value: 0.5 },
      ],
    };
    setTracks((prev) => [...prev, next]);
  };

  const handleClipClick = (trackId: string, clip: DawClip, clickRatio: number) => {
    setSelectedClipRef({ trackId, clipId: clip.id });
    if (!bladeMode || clip.lengthBeats < 1) return;
    const snapStep = getSnapStepBeats(snap);
    const splitOffset = Math.max(
      snapStep,
      Math.min(clip.lengthBeats - snapStep, Math.round((clickRatio * clip.lengthBeats) / snapStep) * snapStep)
    );
    const leftClip: DawClip = { ...clip, lengthBeats: splitOffset };
    const rightClip: DawClip = {
      ...clip,
      id: generateId('clp'),
      name: `${clip.name} B`,
      startBeat: clip.startBeat + splitOffset,
      lengthBeats: clip.lengthBeats - splitOffset,
    };
    setTracks((prev) =>
      prev.map((t) =>
        t.id === trackId
          ? { ...t, clips: t.clips.flatMap((c) => (c.id === clip.id ? [leftClip, rightClip] : [c])) }
          : t
      )
    );
    onNotify?.('Clipe cortado com Blade (S).');
  };

  const renderMixdownWav = useCallback(async (): Promise<{ blob: Blob; duration: number }> => {
    const sampleRate = 44100;
    const beatSec = 60 / Math.max(40, Math.min(240, bpm));
    const maxBeat = tracks.reduce(
      (acc, t) => Math.max(acc, ...t.clips.map((c) => c.startBeat + c.lengthBeats), 8),
      8
    );
    const duration = Math.max(2, maxBeat * beatSec + 0.4);
    const offline = new OfflineAudioContext(2, Math.ceil(duration * sampleRate), sampleRate);
    const hasSolo = tracks.some((t) => t.solo);

    for (const track of tracks) {
      if (track.muted || (hasSolo && !track.solo)) continue;
      const trackGain = offline.createGain();
      trackGain.gain.value = dbToGain(track.volumeDb);
      const panner = offline.createStereoPanner();
      panner.pan.value = track.pan;
      trackGain.connect(panner);
      panner.connect(offline.destination);

      for (const clip of track.clips) {
        const startSec = clip.startBeat * beatSec;
        const lenSec = Math.max(0.1, clip.lengthBeats * beatSec);
        if (clip.blob) {
          try {
            const decoded = await offline.decodeAudioData(await clip.blob.arrayBuffer());
            const src = offline.createBufferSource();
            src.buffer = decoded;
            src.connect(trackGain);
            src.start(startSec, 0, Math.min(lenSec, decoded.duration));
          } catch {
            // fallback if webm cannot decode in offline ctx
          }
        } else {
          // Synthesize musical placeholder stem for MIDI/Drum clips without pre-rendered blob
          const osc = offline.createOscillator();
          osc.type = track.kind === 'drum' ? 'triangle' : 'sawtooth';
          osc.frequency.setValueAtTime(track.kind === 'drum' ? 95 : 220, startSec);
          const env = offline.createGain();
          env.gain.setValueAtTime(0.001, startSec);
          env.gain.linearRampToValueAtTime(0.18, startSec + 0.05);
          env.gain.exponentialRampToValueAtTime(0.001, startSec + lenSec);
          osc.connect(env);
          env.connect(trackGain);
          osc.start(startSec);
          osc.stop(startSec + lenSec + 0.02);
        }
      }
    }

    const rendered = await offline.startRendering();
    return { blob: encodeWav16Bit(rendered), duration };
  }, [tracks, bpm]);

  const handleAction = async (target: 'download' | 'vinyl' | 'sfx' | 'fnf') => {
    setRendering(true);
    try {
      const { blob, duration } = await renderMixdownWav();
      const title = projectTitle.trim() || 'Faixa O-DIRÃ';
      if (target === 'download') {
        triggerBlobDownload(`${title.replace(/\s+/g, '_')}-${bpm}bpm.wav`, blob);
        onNotify?.('Mixdown .WAV 16-bit renderizado!');
      } else if (target === 'vinyl') {
        onPublishToVinyl?.({ title, blob, duration, bpm });
      } else if (target === 'sfx') {
        onPublishToSfx?.({ title, blob, duration });
      } else if (target === 'fnf') {
        const blobId = generateId('fnf_wav');
        await saveBlob(blobId, blob, { name: `${title}.wav`, type: 'audio/wav' });
        try {
          const existing = JSON.parse(localStorage.getItem(FNF_CUSTOM_TRACKS_KEY) || '[]') as Array<{
            id: string;
            title: string;
            bpm: number;
            duration: number;
            blobId: string;
            createdAt: string;
          }>;
          existing.unshift({
            id: generateId('fnf_song'),
            title,
            bpm,
            duration,
            blobId,
            createdAt: new Date().toISOString(),
          });
          localStorage.setItem(FNF_CUSTOM_TRACKS_KEY, JSON.stringify(existing.slice(0, 20)));
        } catch {
          // ignore storage quota
        }
        onExportToFnf?.({ title, blob, duration, bpm });
        onNotify?.(`"${title}" exportada para Friday Night Funkin' (FnfGame)!`);
      }
    } finally {
      setRendering(false);
    }
  };

  const timelineWidthPx = useMemo(() => totalBeats * zoomX, [zoomX]);
  const [midiPopoverOpen, setMidiPopoverOpen] = useState(false);
  const [addTrackMenuOpen, setAddTrackMenuOpen] = useState(false);
  const hasArmedMic = useMemo(
    () => tracks.some((t) => t.kind === 'mic' && t.armed),
    [tracks]
  );

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-zinc-800 bg-zinc-950/90 p-3 text-zinc-100">
      {/* Contextual Voice FX only when a Mic track is armed */}
      {hasArmedMic && <MidiAndVoiceRack mode="voice" onNotify={onNotify} />}

      {/* Single-row Consolidated Transport Bar */}
      <div className="relative flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <input
            type="text"
            value={projectTitle}
            onChange={(e) => setProjectTitle(e.target.value)}
            className="w-36 rounded-lg border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs font-semibold text-zinc-100"
            aria-label="Nome do projeto DAW"
          />

          <AccessibleTooltip content="Play / Pause (Space)" side="bottom">
            <button
              type="button"
              onClick={togglePlayPause}
              className={`rounded-lg p-1.5 ${
                isPlaying ? 'bg-amber-500 text-zinc-950' : 'bg-emerald-600 text-white hover:bg-emerald-500'
              }`}
            >
              {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </button>
          </AccessibleTooltip>

          <AccessibleTooltip content="Parar e voltar ao início" side="bottom">
            <button
              type="button"
              onClick={() => {
                stopTransport();
                setPlayheadBeat(0);
              }}
              className="rounded-lg border border-zinc-700 bg-zinc-900 p-1.5 text-zinc-300 hover:bg-zinc-800"
            >
              <Square className="h-4 w-4" />
            </button>
          </AccessibleTooltip>

          <AccessibleTooltip content="Conectar controlador Web MIDI & FM Synth" side="bottom">
            <button
              type="button"
              onClick={() => setMidiPopoverOpen((v) => !v)}
              className={`rounded-lg border px-2 py-1 text-[11px] font-mono font-semibold transition ${
                midiPopoverOpen
                  ? 'border-indigo-400 bg-indigo-500/25 text-indigo-200'
                  : 'border-zinc-700 bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
              }`}
            >
              MIDI
            </button>
          </AccessibleTooltip>

          {midiPopoverOpen && (
            <div className="absolute left-0 top-full z-40 mt-2 w-full max-w-2xl rounded-xl border border-zinc-700 bg-zinc-950 p-2 shadow-2xl">
              <MidiAndVoiceRack mode="daw" onNotify={onNotify} />
            </div>
          )}

          <AccessibleTooltip content="Gravar Microfone com Count-in" side="bottom">
            <button
              type="button"
              onClick={() => void startLiveMicRecord()}
              className={`flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium ${
                isRecording
                  ? 'animate-pulse bg-rose-600 text-white'
                  : 'border border-rose-500/40 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25'
              }`}
            >
              <Circle className="h-3 w-3 fill-current" />
              {countInBeat ? `Count ${countInBeat}` : isRecording ? 'Gravando' : 'Rec'}
            </button>
          </AccessibleTooltip>

          <AccessibleTooltip content="Metrônomo" side="bottom">
            <button
              type="button"
              onClick={() => setMetronomeOn((v) => !v)}
              className={`rounded-lg border px-2 py-1 text-[11px] ${
                metronomeOn
                  ? 'border-amber-500/60 bg-amber-500/20 text-amber-200'
                  : 'border-zinc-700 bg-zinc-900 text-zinc-400'
              }`}
            >
              Click
            </button>
          </AccessibleTooltip>

          <AccessibleTooltip content="Ativar região de Loop" side="bottom">
            <button
              type="button"
              onClick={() => setLoopEnabled((v) => !v)}
              className={`rounded-lg border p-1.5 ${
                loopEnabled
                  ? 'border-indigo-500/60 bg-indigo-500/20 text-indigo-200'
                  : 'border-zinc-700 bg-zinc-900 text-zinc-400'
              }`}
            >
              <Repeat className="h-3.5 w-3.5" />
            </button>
          </AccessibleTooltip>

          <label className="flex items-center gap-1 text-[11px] text-zinc-400">
            BPM
            <input
              type="number"
              min={40}
              max={240}
              value={bpm}
              onChange={(e) => setBpm(Math.max(40, Math.min(240, Number(e.target.value) || 120)))}
              className="w-14 rounded border border-zinc-700 bg-zinc-900 px-1.5 py-1 text-xs text-zinc-100"
            />
          </label>

          <select
            value={timeSig}
            onChange={(e) => setTimeSig(e.target.value as TimeSignature)}
            className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-1 text-xs text-zinc-100"
            aria-label="Fórmula de compasso"
          >
            <option value="4/4">4/4</option>
            <option value="3/4">3/4</option>
            <option value="6/8">6/8</option>
          </select>

          <select
            value={snap}
            onChange={(e) => setSnap(e.target.value as SnapDivision)}
            className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-1 text-xs text-zinc-100"
            aria-label="Snap-to-grid"
          >
            <option value="1/4">Snap 1/4</option>
            <option value="1/8">Snap 1/8</option>
            <option value="1/16">Snap 1/16</option>
            <option value="tercina">Tercina</option>
          </select>

          <AccessibleTooltip content="Ferramenta Blade / Cortar clipe (S)" side="bottom">
            <button
              type="button"
              onClick={() => setBladeMode((v) => !v)}
              className={`rounded-lg border p-1.5 ${
                bladeMode
                  ? 'border-amber-400 bg-amber-500/25 text-amber-200'
                  : 'border-zinc-700 bg-zinc-900 text-zinc-300'
              }`}
            >
              <Scissors className="h-3.5 w-3.5" />
            </button>
          </AccessibleTooltip>

          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => setZoomX((z) => Math.max(20, z - 8))}
              className="rounded border border-zinc-700 bg-zinc-900 p-1 text-zinc-300 hover:bg-zinc-800"
              title="Zoom Out"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoomX((z) => Math.min(80, z + 8))}
              className="rounded border border-zinc-700 bg-zinc-900 p-1 text-zinc-300 hover:bg-zinc-800"
              title="Zoom In"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Render & Cross-Module Publish */}
        <div className="flex flex-wrap items-center gap-1.5">
          <AccessibleTooltip content="Renderizar Mixdown .WAV 16-bit offline" side="bottom">
            <button
              type="button"
              disabled={rendering}
              onClick={() => void handleAction('download')}
              className="flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2 py-1.5 text-[11px] font-medium text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              .WAV
            </button>
          </AccessibleTooltip>

          <AccessibleTooltip content="Enviar para Coleção de Vinil" side="bottom">
            <button
              type="button"
              disabled={rendering}
              onClick={() => void handleAction('vinyl')}
              className="flex items-center gap-1 rounded-lg bg-indigo-600 px-2 py-1.5 text-[11px] font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              <Disc3 className="h-3.5 w-3.5" />
              Vinil
            </button>
          </AccessibleTooltip>

          <AccessibleTooltip content="Salvar na Biblioteca de SFX" side="bottom">
            <button
              type="button"
              disabled={rendering}
              onClick={() => void handleAction('sfx')}
              className="flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2 py-1.5 text-[11px] font-medium text-amber-200 hover:bg-amber-500/25 disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              SFX
            </button>
          </AccessibleTooltip>

          <AccessibleTooltip content="Exportar para Friday Night Funkin' (FnfGame)" side="bottom">
            <button
              type="button"
              disabled={rendering}
              onClick={() => void handleAction('fnf')}
              className="flex items-center gap-1 rounded-lg border border-pink-500/40 bg-pink-500/15 px-2 py-1.5 text-[11px] font-medium text-pink-200 hover:bg-pink-500/25 disabled:opacity-50"
            >
              <Gamepad2 className="h-3.5 w-3.5" />
              FNF
            </button>
          </AccessibleTooltip>
        </div>
      </div>

      {/* Multi-Track Timeline */}
      <div className="overflow-auto rounded-lg border border-zinc-800 bg-zinc-950">
        <div className="min-w-[820px]">
          {/* Measure Ruler + Loop Bar */}
          <div className="flex border-b border-zinc-800 bg-zinc-900/70">
            <div className="relative flex w-56 shrink-0 items-center justify-between border-r border-zinc-800 px-2 py-1 text-[10px] font-semibold text-zinc-400">
              <span>FAIXAS ({tracks.length})</span>
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-emerald-400">
                  B{(playheadBeat + 1).toFixed(1)}
                </span>
                <button
                  type="button"
                  onClick={() => setAddTrackMenuOpen((v) => !v)}
                  className="inline-flex items-center gap-0.5 rounded bg-indigo-500/20 px-1.5 py-0.5 text-[10px] font-bold text-indigo-200 hover:bg-indigo-500/35"
                >
                  <Plus className="h-3 w-3" /> Nova Faixa
                </button>
              </div>
              {addTrackMenuOpen && (
                <div className="absolute right-1 top-full z-40 mt-1 w-40 rounded-lg border border-zinc-700 bg-zinc-950 p-1 shadow-xl space-y-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => { addTrack('synth'); setAddTrackMenuOpen(false); }}
                    className="flex w-full items-center gap-1.5 rounded px-2 py-1 text-left hover:bg-zinc-800 text-zinc-200"
                  >
                    <Plus className="h-3 w-3 text-indigo-400" /> Synth / MIDI
                  </button>
                  <button
                    type="button"
                    onClick={() => { addTrack('drum'); setAddTrackMenuOpen(false); }}
                    className="flex w-full items-center gap-1.5 rounded px-2 py-1 text-left hover:bg-zinc-800 text-zinc-200"
                  >
                    <Plus className="h-3 w-3 text-emerald-400" /> Drum / Beat
                  </button>
                  <button
                    type="button"
                    onClick={() => { addTrack('audio'); setAddTrackMenuOpen(false); }}
                    className="flex w-full items-center gap-1.5 rounded px-2 py-1 text-left hover:bg-zinc-800 text-zinc-200"
                  >
                    <Plus className="h-3 w-3 text-amber-400" /> Audio / Sample
                  </button>
                  <button
                    type="button"
                    onClick={() => { addTrack('mic'); setAddTrackMenuOpen(false); }}
                    className="flex w-full items-center gap-1.5 rounded px-2 py-1 text-left hover:bg-zinc-800 text-zinc-200"
                  >
                    <Mic className="h-3 w-3 text-pink-400" /> Voz / Microfone
                  </button>
                  <div className="border-t border-zinc-800 pt-1 px-2 flex items-center justify-between text-[10px] text-zinc-400">
                    <span>Altura</span>
                    <input
                      type="range"
                      min={52}
                      max={96}
                      value={trackHeight}
                      onChange={(e) => setTrackHeight(Number(e.target.value))}
                      className="w-16 accent-indigo-500"
                    />
                  </div>
                </div>
              )}
            </div>
            <div
              className="relative h-7 select-none"
              style={{ width: `${timelineWidthPx}px` }}
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const beat = Math.max(0, Math.min(totalBeats, (e.clientX - rect.left) / zoomX));
                setPlayheadBeat(beat);
              }}
            >
              {/* Loop Region */}
              {loopEnabled && (
                <div
                  className="absolute top-0 h-2 bg-indigo-500/60"
                  style={{
                    left: `${loopStartBeat * zoomX}px`,
                    width: `${Math.max(zoomX, (loopEndBeat - loopStartBeat) * zoomX)}px`,
                  }}
                  title={`Loop: Beat ${loopStartBeat + 1} – ${loopEndBeat}`}
                />
              )}
              {Array.from({ length: totalBeats }, (_, b) => (
                <div
                  key={b}
                  className={`absolute top-2 bottom-0 border-l pl-1 text-[9px] font-mono ${
                    b % beatsPerBar === 0
                      ? 'border-zinc-600 text-zinc-300'
                      : 'border-zinc-800/80 text-zinc-600'
                  }`}
                  style={{ left: `${b * zoomX}px` }}
                >
                  {b % beatsPerBar === 0 ? `${Math.floor(b / beatsPerBar) + 1}` : ''}
                </div>
              ))}
              {/* Playhead */}
              <div
                className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-emerald-400"
                style={{ left: `${playheadBeat * zoomX}px` }}
              />
            </div>
          </div>

          {/* Tracks */}
          {tracks.map((track) => (
            <div key={track.id} className="border-b border-zinc-800/80">
              <div className="flex" style={{ minHeight: `${trackHeight}px` }}>
                {/* Track Header */}
                <div className="flex w-56 shrink-0 flex-col justify-between gap-1 border-r border-zinc-800 bg-zinc-900/40 p-2">
                  <div className="flex items-center gap-1.5">
                    <input
                      type="color"
                      value={track.color}
                      onChange={(e) =>
                        setTracks((prev) =>
                          prev.map((t) => (t.id === track.id ? { ...t, color: e.target.value } : t))
                        )
                      }
                      className="h-4 w-4 cursor-pointer rounded border-0 bg-transparent"
                      title="Cor da faixa"
                    />
                    <input
                      type="text"
                      value={track.name}
                      onChange={(e) =>
                        setTracks((prev) =>
                          prev.map((t) => (t.id === track.id ? { ...t, name: e.target.value } : t))
                        )
                      }
                      className="min-w-0 flex-1 rounded bg-transparent px-1 text-xs font-medium text-zinc-100 focus:bg-zinc-950"
                    />
                    <button
                      type="button"
                      onClick={() => setTracks((prev) => prev.filter((t) => t.id !== track.id))}
                      className="text-zinc-500 hover:text-rose-400"
                      title="Remover faixa"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setTracks((prev) =>
                          prev.map((t) => (t.id === track.id ? { ...t, muted: !t.muted } : t))
                        )
                      }
                      className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                        track.muted ? 'bg-rose-600 text-white' : 'bg-zinc-800 text-zinc-400'
                      }`}
                    >
                      M
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setTracks((prev) =>
                          prev.map((t) => (t.id === track.id ? { ...t, solo: !t.solo } : t))
                        )
                      }
                      className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                        track.solo ? 'bg-amber-500 text-zinc-950' : 'bg-zinc-800 text-zinc-400'
                      }`}
                    >
                      S
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setTracks((prev) =>
                          prev.map((t) => (t.id === track.id ? { ...t, armed: !t.armed } : t))
                        )
                      }
                      className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                        track.armed ? 'bg-pink-600 text-white' : 'bg-zinc-800 text-zinc-400'
                      }`}
                    >
                      R
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setTracks((prev) =>
                          prev.map((t) =>
                            t.id === track.id ? { ...t, showAutomation: !t.showAutomation } : t
                          )
                        )
                      }
                      className={`rounded px-1.5 py-0.5 text-[10px] ${
                        track.showAutomation
                          ? 'bg-indigo-600 text-white'
                          : 'bg-zinc-800 text-zinc-400'
                      }`}
                      title="Curvas de Automação (Volume / Pan)"
                    >
                      Auto
                    </button>
                    {/* Live level meter */}
                    <div className="ml-auto h-1.5 w-10 overflow-hidden rounded bg-zinc-950">
                      <div
                        className="h-full bg-emerald-400 transition-all duration-75"
                        style={{
                          width: `${
                            track.muted ? 0 : Math.round(meterLevel * dbToGain(track.volumeDb) * 100)
                          }%`,
                        }}
                      />
                    </div>
                  </div>

                  {/* dB Fader & Pan */}
                  <div className="flex items-center gap-2 text-[9px] text-zinc-400">
                    <Volume2 className="h-3 w-3 shrink-0" />
                    <input
                      type="range"
                      min={-48}
                      max={6}
                      step={1}
                      value={track.volumeDb}
                      onChange={(e) =>
                        setTracks((prev) =>
                          prev.map((t) =>
                            t.id === track.id ? { ...t, volumeDb: Number(e.target.value) } : t
                          )
                        )
                      }
                      className="w-16 accent-emerald-500"
                      title={`Volume: ${track.volumeDb} dB`}
                    />
                    <span className="w-8 font-mono">{track.volumeDb}dB</span>
                    <input
                      type="range"
                      min={-1}
                      max={1}
                      step={0.1}
                      value={track.pan}
                      onChange={(e) =>
                        setTracks((prev) =>
                          prev.map((t) =>
                            t.id === track.id ? { ...t, pan: Number(e.target.value) } : t
                          )
                        )
                      }
                      className="w-12 accent-indigo-500"
                      title={`Pan: ${track.pan === 0 ? 'C' : track.pan < 0 ? `L${Math.abs(track.pan * 100)}` : `R${track.pan * 100}`}`}
                    />
                  </div>
                </div>

                {/* Track Clips Lane */}
                <div
                  className="relative flex-1 bg-zinc-950/80"
                  style={{ width: `${timelineWidthPx}px` }}
                  onDoubleClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const snapStep = getSnapStepBeats(snap);
                    const rawBeat = (e.clientX - rect.left) / zoomX;
                    const startBeat = Math.max(0, Math.floor(rawBeat / snapStep) * snapStep);
                    const newClip: DawClip = {
                      id: generateId('clp'),
                      name: `${track.name} Clipe`,
                      startBeat,
                      lengthBeats: 4,
                      color: track.color,
                    };
                    setTracks((prev) =>
                      prev.map((t) =>
                        t.id === track.id ? { ...t, clips: [...t.clips, newClip] } : t
                      )
                    );
                  }}
                >
                  {/* Grid lines */}
                  {Array.from({ length: totalBeats }, (_, b) => (
                    <div
                      key={b}
                      className={`pointer-events-none absolute top-0 bottom-0 border-l ${
                        b % beatsPerBar === 0 ? 'border-zinc-800' : 'border-zinc-900/70'
                      }`}
                      style={{ left: `${b * zoomX}px` }}
                    />
                  ))}

                  {/* Clips */}
                  {track.clips.map((clip) => {
                    const isSelected =
                      selectedClipRef?.trackId === track.id && selectedClipRef?.clipId === clip.id;
                    return (
                      <div
                        key={clip.id}
                        onClick={(e) => {
                          const rect = e.currentTarget.getBoundingClientRect();
                          handleClipClick(track.id, clip, (e.clientX - rect.left) / rect.width);
                        }}
                        className={`absolute top-1.5 bottom-1.5 flex cursor-pointer items-center justify-between overflow-hidden rounded-md border px-2 text-[11px] font-medium text-white shadow-sm ${
                          isSelected ? 'ring-2 ring-amber-400' : ''
                        }`}
                        style={{
                          left: `${clip.startBeat * zoomX}px`,
                          width: `${Math.max(24, clip.lengthBeats * zoomX)}px`,
                          backgroundColor: `${clip.color}cc`,
                          borderColor: clip.color,
                        }}
                        title={`${clip.name} (${clip.lengthBeats} beats)`}
                      >
                        <span className="truncate">{clip.name}</span>
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              const dup: DawClip = {
                                ...clip,
                                id: generateId('clp'),
                                startBeat: Math.min(totalBeats - 1, clip.startBeat + clip.lengthBeats),
                              };
                              setTracks((prev) =>
                                prev.map((t) =>
                                  t.id === track.id ? { ...t, clips: [...t.clips, dup] } : t
                                )
                              );
                            }}
                            className="rounded bg-black/30 p-0.5 hover:bg-black/60"
                            title="Duplicar clipe"
                          >
                            <Copy className="h-2.5 w-2.5" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setTracks((prev) =>
                                prev.map((t) =>
                                  t.id === track.id
                                    ? { ...t, clips: t.clips.filter((c) => c.id !== clip.id) }
                                    : t
                                )
                              );
                            }}
                            className="rounded bg-black/30 p-0.5 hover:bg-rose-600"
                            title="Remover clipe"
                          >
                            <Trash2 className="h-2.5 w-2.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}

                  {/* Playhead */}
                  <div
                    className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-emerald-400/90"
                    style={{ left: `${playheadBeat * zoomX}px` }}
                  />
                </div>
              </div>

              {/* Volume & Pan Automation Curve Lane */}
              {track.showAutomation && (
                <div className="flex h-12 border-t border-zinc-800/60 bg-zinc-950">
                  <div className="flex w-56 shrink-0 items-center justify-between border-r border-zinc-800 px-2 text-[10px] text-zinc-400">
                    <span>Automação</span>
                    <select
                      value={track.automationLane}
                      onChange={(e) =>
                        setTracks((prev) =>
                          prev.map((t) =>
                            t.id === track.id
                              ? { ...t, automationLane: e.target.value as 'volume' | 'pan' }
                              : t
                          )
                        )
                      }
                      className="rounded border border-zinc-700 bg-zinc-900 px-1 py-0.5 text-[10px]"
                    >
                      <option value="volume">Volume</option>
                      <option value="pan">Pan (L/R)</option>
                    </select>
                  </div>
                  <svg
                    width={timelineWidthPx}
                    height={48}
                    className="cursor-crosshair"
                    onClick={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      const beat = Math.max(0, Math.min(totalBeats, (e.clientX - rect.left) / zoomX));
                      const val = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));
                      setTracks((prev) =>
                        prev.map((t) => {
                          if (t.id !== track.id) return t;
                          const key = t.automationLane === 'volume' ? 'volumeAutomation' : 'panAutomation';
                          const pts = [...t[key], { beat, value: val }].sort((a, b) => a.beat - b.beat);
                          return { ...t, [key]: pts };
                        })
                      );
                    }}
                  >
                    {(() => {
                      const pts =
                        track.automationLane === 'volume'
                          ? track.volumeAutomation
                          : track.panAutomation;
                      const d = pts
                        .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.beat * zoomX} ${(1 - p.value) * 44 + 2}`)
                        .join(' ');
                      return (
                        <>
                          <path d={d} fill="none" stroke={track.color} strokeWidth={1.8} />
                          {pts.map((p, idx) => (
                            <circle
                              key={idx}
                              cx={p.beat * zoomX}
                              cy={(1 - p.value) * 44 + 2}
                              r={3}
                              fill="#f8fafc"
                            />
                          ))}
                        </>
                      );
                    })()}
                  </svg>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Loop Range Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-zinc-400">
        <span>
          Atalhos: <kbd className="rounded bg-zinc-800 px-1">Space</kbd> Play/Pause ·{' '}
          <kbd className="rounded bg-zinc-800 px-1">S</kbd> Blade ·{' '}
          <kbd className="rounded bg-zinc-800 px-1">Ctrl+D</kbd> Duplicar · Duplo clique cria clipe.
        </span>
        <div className="flex items-center gap-2">
          <span>Loop Beats:</span>
          <input
            type="number"
            min={0}
            max={loopEndBeat - 1}
            value={loopStartBeat}
            onChange={(e) => setLoopStartBeat(Math.max(0, Number(e.target.value) || 0))}
            className="w-12 rounded border border-zinc-700 bg-zinc-900 px-1 py-0.5 text-zinc-200"
          />
          <span>até</span>
          <input
            type="number"
            min={loopStartBeat + 1}
            max={totalBeats}
            value={loopEndBeat}
            onChange={(e) => setLoopEndBeat(Math.min(totalBeats, Number(e.target.value) || 16))}
            className="w-12 rounded border border-zinc-700 bg-zinc-900 px-1 py-0.5 text-zinc-200"
          />
        </div>
      </div>
    </div>
  );
}
