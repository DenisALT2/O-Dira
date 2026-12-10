import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import {
  Activity,
  Download,
  Mic,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Scissors,
  Square,
  Trash2,
  Undo2,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { StudioAudioTrackMeta, StudioProject } from '../../types/vault';
import { encodePcmToWav, formatDuration } from '../../utils/craftLogic';
import { deleteBlob, getBlob, saveBlob, triggerBlobDownload } from '../../store/blobDb';
import { generateId } from '../../utils/vaultLogic';
import { useContextMenu } from '../ContextMenu';

interface SoundCraftTabProps {
  project: StudioProject;
  onUpdate: (patch: Partial<StudioProject>) => void;
  onNotify: (msg: string) => void;
}

/**
 * Renders a StudioAudioTrackMeta (with trim, speed, gain, fade in/out, and 3-band EQ)
 * into a fresh WAV Blob so saved Album tracks & SFX preserve every studio edit.
 */
export async function renderStudioTrackToWav(
  blobId: string,
  track: StudioAudioTrackMeta
): Promise<{ blob: Blob; duration: number } | null> {
  const srcBlob = await getBlob(blobId);
  if (!srcBlob) return null;
  const arr = await srcBlob.arrayBuffer();
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const decodeCtx = new AudioCtx();
  let audioBuffer: AudioBuffer;
  try {
    audioBuffer = await decodeCtx.decodeAudioData(arr.slice(0));
  } finally {
    void decodeCtx.close().catch(() => {});
  }
  const sr = audioBuffer.sampleRate;
  const safeStart = Math.max(0, Math.min(audioBuffer.duration - 0.05, track.trimStart));
  const safeEnd = Math.max(safeStart + 0.05, Math.min(audioBuffer.duration, track.trimEnd));
  const rawSpan = Math.max(0.05, safeEnd - safeStart);
  const safeSpeed = Math.max(0.5, Math.min(2, track.speed || 1));
  const outDuration = Math.max(0.05, rawSpan / safeSpeed);
  const frameCount = Math.max(1, Math.round(outDuration * sr));

  const offline = new OfflineAudioContext(audioBuffer.numberOfChannels, frameCount, sr);
  const src = offline.createBufferSource();
  src.buffer = audioBuffer;
  src.playbackRate.value = safeSpeed;

  const low = offline.createBiquadFilter();
  low.type = 'lowshelf';
  low.frequency.value = 180;
  low.gain.value = track.eqLow;

  const mid = offline.createBiquadFilter();
  mid.type = 'peaking';
  mid.frequency.value = 1200;
  mid.gain.value = track.eqMid;

  const high = offline.createBiquadFilter();
  high.type = 'highshelf';
  high.frequency.value = 5000;
  high.gain.value = track.eqHigh;

  const gain = offline.createGain();
  if (track.fadeIn > 0) {
    gain.gain.setValueAtTime(0.001, 0);
    gain.gain.linearRampToValueAtTime(track.gain, Math.min(track.fadeIn, outDuration * 0.5));
  } else {
    gain.gain.setValueAtTime(track.gain, 0);
  }
  if (track.fadeOut > 0) {
    const fStart = Math.max(0, outDuration - Math.min(track.fadeOut, outDuration * 0.5));
    gain.gain.setValueAtTime(track.gain, fStart);
    gain.gain.linearRampToValueAtTime(0.001, outDuration);
  }

  src.connect(low).connect(mid).connect(high).connect(gain).connect(offline.destination);
  src.start(0, safeStart, rawSpan);
  const rendered = await offline.startRendering();
  const channels: Float32Array[] = [];
  for (let c = 0; c < rendered.numberOfChannels; c++) {
    channels.push(rendered.getChannelData(c));
  }
  const wav = encodePcmToWav(channels, rendered.sampleRate);
  return {
    blob: new Blob([wav], { type: 'audio/wav' }),
    duration: Number(outDuration.toFixed(2)),
  };
}

export function SoundCraftTab({ project, onUpdate, onNotify }: SoundCraftTabProps) {
  const { openMenu } = useContextMenu();
  const [audioBuffer, setAudioBuffer] = useState<AudioBuffer | null>(null);
  const [playing, setPlaying] = useState(false);
  const [recording, setRecording] = useState(false);
  const [playhead, setPlayhead] = useState(0);
  const [waveZoom, setWaveZoom] = useState(1);
  const [hoverMode, setHoverMode] = useState<'scrub' | 'trimStart' | 'trimEnd'>('scrub');
  const [history, setHistory] = useState<StudioAudioTrackMeta[]>([]);

  const fileRef = useRef<HTMLInputElement>(null);
  const waveRef = useRef<HTMLCanvasElement>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<AudioBufferSourceNode | null>(null);
  const liveNodesRef = useRef<{
    gain: GainNode;
    low: BiquadFilterNode;
    mid: BiquadFilterNode;
    high: BiquadFilterNode;
  } | null>(null);
  const rafRef = useRef<number>(0);
  const startClockRef = useRef<number>(0);
  const startOffsetRef = useRef<number>(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const waveDragRef = useRef<'scrub' | 'trimStart' | 'trimEnd' | null>(null);

  const track = project.audioTrack;

  const ensureAudioCtx = () => {
    if (!ctxRef.current) {
      ctxRef.current = new AudioContext();
    }
    if (ctxRef.current.state === 'suspended') {
      void ctxRef.current.resume();
    }
    return ctxRef.current;
  };

  const stopPlayback = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    rafRef.current = 0;
    if (sourceRef.current) {
      try {
        sourceRef.current.onended = null;
        sourceRef.current.stop();
        sourceRef.current.disconnect();
      } catch {
        // ignore
      }
      sourceRef.current = null;
    }
    liveNodesRef.current = null;
    setPlaying(false);
  }, []);

  // Close AudioContext and stop recorder cleanly on unmount
  useEffect(() => {
    return () => {
      cancelAnimationFrame(rafRef.current);
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        try {
          recorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      if (ctxRef.current) {
        void ctxRef.current.close().catch(() => {});
        ctxRef.current = null;
      }
    };
  }, []);

  // Apply real-time gain / EQ / speed tweaks while playing
  useEffect(() => {
    if (!playing || !track || !liveNodesRef.current) return;
    const { gain, low, mid, high } = liveNodesRef.current;
    const now = ctxRef.current?.currentTime ?? 0;
    gain.gain.setTargetAtTime(track.gain, now, 0.02);
    low.gain.setTargetAtTime(track.eqLow, now, 0.02);
    mid.gain.setTargetAtTime(track.eqMid, now, 0.02);
    high.gain.setTargetAtTime(track.eqHigh, now, 0.02);
    if (sourceRef.current) {
      sourceRef.current.playbackRate.setTargetAtTime(track.speed, now, 0.02);
    }
  }, [playing, track?.gain, track?.eqLow, track?.eqMid, track?.eqHigh, track?.speed, track]);

  // Load saved blob
  useEffect(() => {
    let active = true;
    stopPlayback();
    if (!track?.blobId) {
      setAudioBuffer(null);
      return;
    }
    (async () => {
      const blob = await getBlob(track.blobId!);
      if (!blob || !active) return;
      const arr = await blob.arrayBuffer();
      const actx = ensureAudioCtx();
      const decoded = await actx.decodeAudioData(arr.slice(0));
      if (active) {
        setAudioBuffer(decoded);
        setPlayhead(track.trimStart || 0);
      }
    })().catch(() => {
      if (active) setAudioBuffer(null);
    });
    return () => {
      active = false;
      stopPlayback();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [track?.blobId]);

  // Draw waveform canvas
  useEffect(() => {
    const canvas = waveRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = '#0E1116';
    ctx.fillRect(0, 0, w, h);

    // Subtle center line
    ctx.strokeStyle = 'rgba(148,163,184,0.16)';
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();

    if (!audioBuffer || !track) return;
    const data = audioBuffer.getChannelData(0);
    const step = Math.max(1, Math.floor(data.length / w));
    const mid = h / 2;

    const dur = Math.max(0.01, audioBuffer.duration);
    const startX = (track.trimStart / dur) * w;
    const endX = (track.trimEnd / dur) * w;

    for (let x = 0; x < w; x++) {
      let min = 1;
      let max = -1;
      const base = x * step;
      for (let i = 0; i < step && base + i < data.length; i++) {
        const v = data[base + i];
        if (v < min) min = v;
        if (v > max) max = v;
      }
      const inRange = x >= startX && x <= endX;
      ctx.fillStyle = inRange ? '#60A5FA' : 'rgba(100,116,139,0.28)';
      const yTop = mid - max * mid * 0.88 * Math.min(1.2, track.gain);
      const yBot = mid - min * mid * 0.88 * Math.min(1.2, track.gain);
      ctx.fillRect(x, Math.max(2, yTop), 1.5, Math.max(2, yBot - yTop));
    }

    // Trim markers + draggable grab handles
    ctx.fillStyle = 'rgba(59,130,246,0.12)';
    ctx.fillRect(startX, 0, Math.max(0, endX - startX), h);
    ctx.fillStyle = '#3B82F6';
    ctx.fillRect(startX, 0, 2.5, h);
    ctx.fillRect(Math.max(0, endX - 2.5), 0, 2.5, h);

    // Top/bottom handle tabs for visual affordance
    ctx.fillStyle = '#60A5FA';
    ctx.fillRect(startX, 0, 10, 14);
    ctx.fillRect(startX, h - 14, 10, 14);
    ctx.fillRect(Math.max(0, endX - 10), 0, 10, 14);
    ctx.fillRect(Math.max(0, endX - 10), h - 14, 10, 14);

    // Playhead
    const px = (playhead / dur) * w;
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(px - 1, 0, 2, h);
    ctx.beginPath();
    ctx.moveTo(px - 5, 0);
    ctx.lineTo(px + 5, 0);
    ctx.lineTo(px, 7);
    ctx.closePath();
    ctx.fill();
  }, [audioBuffer, playhead, track, waveZoom]);

  const loadAudioBlob = async (blob: Blob, name: string) => {
    const actx = ensureAudioCtx();
    const arr = await blob.arrayBuffer();
    const decoded = await actx.decodeAudioData(arr.slice(0));
    const blobId = `audio_${project.id}_${Date.now()}`;
    if (track?.blobId) await deleteBlob(track.blobId);
    await saveBlob(blobId, blob);
    const meta: StudioAudioTrackMeta = {
      id: generateId('aud'),
      name,
      blobId,
      duration: decoded.duration,
      trimStart: 0,
      trimEnd: decoded.duration,
      gain: 1,
      fadeIn: 0,
      fadeOut: 0,
      speed: 1,
      eqLow: 0,
      eqMid: 0,
      eqHigh: 0,
      loop: false,
    };
    setAudioBuffer(decoded);
    setPlayhead(0);
    onUpdate({ audioTrack: meta });
    onNotify(`"${name}" pronto.`);
  };

  const pushHistory = useCallback(() => {
    if (!track) return;
    setHistory((h) => [...h.slice(-24), { ...track }]);
  }, [track]);

  const undo = useCallback(() => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    onUpdate({ audioTrack: prev });
  }, [history, onUpdate]);

  const updateTrack = useCallback(
    (patch: Partial<StudioAudioTrackMeta>, record = false) => {
      if (!track) return;
      if (record) pushHistory();
      onUpdate({ audioTrack: { ...track, ...patch } });
    },
    [onUpdate, pushHistory, track]
  );

  const normalizePeak = useCallback(() => {
    if (!audioBuffer || !track) return;
    const sr = audioBuffer.sampleRate;
    const startIdx = Math.max(0, Math.floor(track.trimStart * sr));
    const endIdx = Math.min(audioBuffer.length, Math.ceil(track.trimEnd * sr));
    let peak = 0;
    for (let c = 0; c < audioBuffer.numberOfChannels; c++) {
      const ch = audioBuffer.getChannelData(c);
      for (let i = startIdx; i < endIdx; i++) {
        const a = Math.abs(ch[i]);
        if (a > peak) peak = a;
      }
    }
    if (peak < 0.001) {
      onNotify('Trecho silencioso.');
      return;
    }
    const targetGain = Math.min(2, Math.max(0.1, +(0.96 / peak).toFixed(2)));
    updateTrack({ gain: targetGain }, true);
    onNotify(`Volume normalizado (${Math.round(targetGain * 100)}%).`);
  }, [audioBuffer, onNotify, track, updateTrack]);

  const removeTrack = useCallback(async () => {
    if (!track) return;
    stopPlayback();
    if (track.blobId) await deleteBlob(track.blobId);
    setAudioBuffer(null);
    setHistory([]);
    onUpdate({ audioTrack: undefined });
  }, [onUpdate, stopPlayback, track]);

  const startPlayback = useCallback(() => {
    if (!audioBuffer || !track) return;
    stopPlayback();
    const actx = ensureAudioCtx();
    const src = actx.createBufferSource();
    src.buffer = audioBuffer;
    src.playbackRate.value = track.speed;
    src.loop = track.loop;
    src.loopStart = track.trimStart;
    src.loopEnd = Math.max(track.trimStart + 0.05, track.trimEnd);

    const low = actx.createBiquadFilter();
    low.type = 'lowshelf';
    low.frequency.value = 180;
    low.gain.value = track.eqLow;

    const mid = actx.createBiquadFilter();
    mid.type = 'peaking';
    mid.frequency.value = 1200;
    mid.gain.value = track.eqMid;

    const high = actx.createBiquadFilter();
    high.type = 'highshelf';
    high.frequency.value = 5000;
    high.gain.value = track.eqHigh;

    const gainNode = actx.createGain();
    const offset =
      playhead >= track.trimStart && playhead < track.trimEnd ? playhead : track.trimStart;
    const span = Math.max(0.05, (track.trimEnd - offset) / track.speed);
    const now = actx.currentTime;

    if (track.fadeIn > 0 && offset <= track.trimStart + 0.05) {
      gainNode.gain.setValueAtTime(0.001, now);
      gainNode.gain.linearRampToValueAtTime(track.gain, now + Math.min(track.fadeIn, span * 0.5));
    } else {
      gainNode.gain.setValueAtTime(track.gain, now);
    }
    if (track.fadeOut > 0 && !track.loop) {
      const fStart = Math.max(now, now + span - Math.min(track.fadeOut, span * 0.5));
      gainNode.gain.setValueAtTime(track.gain, fStart);
      gainNode.gain.linearRampToValueAtTime(0.001, now + span);
    }

    src.connect(low).connect(mid).connect(high).connect(gainNode).connect(actx.destination);
    startClockRef.current = now;
    startOffsetRef.current = offset;
    sourceRef.current = src;
    liveNodesRef.current = { gain: gainNode, low, mid, high };
    setPlaying(true);

    if (track.loop) {
      src.start(0, offset);
    } else {
      src.start(0, offset, Math.max(0.05, track.trimEnd - offset));
      src.onended = () => {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
        sourceRef.current = null;
        liveNodesRef.current = null;
        setPlaying(false);
        setPlayhead(track.trimStart);
      };
    }

    const tick = () => {
      if (!sourceRef.current) return;
      const elapsed = (actx.currentTime - startClockRef.current) * track.speed;
      const segLen = Math.max(0.05, track.trimEnd - track.trimStart);
      const next = track.loop
        ? track.trimStart + ((startOffsetRef.current - track.trimStart + elapsed) % segLen)
        : Math.min(track.trimEnd, startOffsetRef.current + elapsed);
      setPlayhead(next);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [audioBuffer, playhead, stopPlayback, track]);

  const toggleRecord = async () => {
    if (recording && recorderRef.current) {
      recorderRef.current.stop();
      setRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks: BlobPart[] = [];
      const rec = new MediaRecorder(stream);
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
        void loadAudioBlob(blob, `Gravação ${new Date().toLocaleTimeString('pt-BR')}`);
      };
      recorderRef.current = rec;
      rec.start();
      setRecording(true);
    } catch {
      onNotify('Microfone indisponível neste dispositivo.');
    }
  };

  const handleExportWav = async () => {
    if (!audioBuffer || !track) return;
    const sr = audioBuffer.sampleRate;
    const rawSpan = Math.max(0.05, track.trimEnd - track.trimStart);
    const outDuration = Math.max(0.05, rawSpan / track.speed);
    const frameCount = Math.max(1, Math.round(outDuration * sr));
    const offline = new OfflineAudioContext(audioBuffer.numberOfChannels, frameCount, sr);
    const src = offline.createBufferSource();
    src.buffer = audioBuffer;
    src.playbackRate.value = track.speed;

    const low = offline.createBiquadFilter();
    low.type = 'lowshelf';
    low.frequency.value = 180;
    low.gain.value = track.eqLow;

    const mid = offline.createBiquadFilter();
    mid.type = 'peaking';
    mid.frequency.value = 1200;
    mid.gain.value = track.eqMid;

    const high = offline.createBiquadFilter();
    high.type = 'highshelf';
    high.frequency.value = 5000;
    high.gain.value = track.eqHigh;

    const gain = offline.createGain();
    if (track.fadeIn > 0) {
      gain.gain.setValueAtTime(0.001, 0);
      gain.gain.linearRampToValueAtTime(track.gain, Math.min(track.fadeIn, outDuration * 0.5));
    } else {
      gain.gain.setValueAtTime(track.gain, 0);
    }
    if (track.fadeOut > 0) {
      const fStart = Math.max(0, outDuration - Math.min(track.fadeOut, outDuration * 0.5));
      gain.gain.setValueAtTime(track.gain, fStart);
      gain.gain.linearRampToValueAtTime(0.001, outDuration);
    }

    src.connect(low).connect(mid).connect(high).connect(gain).connect(offline.destination);
    src.start(0, track.trimStart, rawSpan);
    const rendered = await offline.startRendering();
    const channels: Float32Array[] = [];
    for (let c = 0; c < rendered.numberOfChannels; c++) {
      channels.push(rendered.getChannelData(c));
    }
    const wav = encodePcmToWav(channels, rendered.sampleRate);
    triggerBlobDownload(`${track.name.replace(/\.[^.]+$/, '')}.wav`, new Blob([wav], { type: 'audio/wav' }));
    onNotify('WAV exportado.');
  };

  // Keyboard shortcuts (stable listener via ref — zero per-frame listener churn)
  const keyHandlerRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyHandlerRef.current = (e: KeyboardEvent) => {
    const target = e.target as HTMLElement | null;
    const tag = target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) return;
    const mod = e.metaKey || e.ctrlKey;
    const lower = e.key.toLowerCase();
    if (mod && lower === 'z') {
      e.preventDefault();
      undo();
      return;
    }
    if (!audioBuffer || !track) return;
    if (e.code === 'Space') {
      e.preventDefault();
      if (playing) stopPlayback();
      else startPlayback();
    } else if (e.key === 'Home') {
      e.preventDefault();
      setPlayhead(track.trimStart);
    } else if (e.key === 'End') {
      e.preventDefault();
      setPlayhead(track.trimEnd);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      const step = e.shiftKey ? 5 : 1;
      const delta = e.key === 'ArrowLeft' ? -step : step;
      setPlayhead((p) => Math.max(0, Math.min(audioBuffer.duration, +(p + delta).toFixed(2))));
    } else if (!mod && lower === 'i') {
      const next = Math.max(0, Math.min(track.trimEnd - 0.1, +playhead.toFixed(2)));
      updateTrack({ trimStart: next }, true);
    } else if (!mod && lower === 'o') {
      const next = Math.min(audioBuffer.duration, Math.max(track.trimStart + 0.1, +playhead.toFixed(2)));
      updateTrack({ trimEnd: next }, true);
    } else if (!mod && lower === 'l') {
      updateTrack({ loop: !track.loop }, true);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keyHandlerRef.current(e);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const getWaveHit = (clientX: number, el: HTMLCanvasElement) => {
    const rect = el.getBoundingClientRect();
    const relX = Math.max(0, Math.min(rect.width, clientX - rect.left));
    const ratio = relX / Math.max(1, rect.width);
    const dur = Math.max(0.01, audioBuffer?.duration || 1);
    const time = ratio * dur;
    if (!track) return { mode: 'scrub' as const, time };
    const startPx = (track.trimStart / dur) * rect.width;
    const endPx = (track.trimEnd / dur) * rect.width;
    const tol = 12;
    if (Math.abs(relX - startPx) <= tol && Math.abs(relX - startPx) <= Math.abs(relX - endPx)) {
      return { mode: 'trimStart' as const, time };
    }
    if (Math.abs(relX - endPx) <= tol) {
      return { mode: 'trimEnd' as const, time };
    }
    return { mode: 'scrub' as const, time };
  };

  const handleWavePointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    if (e.button === 2 || !audioBuffer || !track) return;
    const hit = getWaveHit(e.clientX, e.currentTarget);
    waveDragRef.current = hit.mode;
    e.currentTarget.setPointerCapture(e.pointerId);
    if (hit.mode === 'trimStart' || hit.mode === 'trimEnd') {
      pushHistory();
    } else {
      setPlayhead(hit.time);
    }
  };

  const handleWavePointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!audioBuffer || !track) return;
    const drag = waveDragRef.current;
    if (!drag) {
      setHoverMode(getWaveHit(e.clientX, e.currentTarget).mode);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    const t = +(ratio * audioBuffer.duration).toFixed(2);
    if (drag === 'trimStart') {
      const next = Math.max(0, Math.min(track.trimEnd - 0.1, t));
      updateTrack({ trimStart: next });
      if (playhead < next) setPlayhead(next);
    } else if (drag === 'trimEnd') {
      const next = Math.min(audioBuffer.duration, Math.max(track.trimStart + 0.1, t));
      updateTrack({ trimEnd: next });
      if (playhead > next) setPlayhead(next);
    } else {
      setPlayhead(t);
    }
  };

  const handleWavePointerUp = () => {
    waveDragRef.current = null;
  };

  return (
    <div className="flex-1 flex flex-col bg-[#090C10] p-4 sm:p-6">
      <input
        ref={fileRef}
        type="file"
        accept="audio/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void loadAudioBlob(f, f.name);
          e.target.value = '';
        }}
      />

      <div className="max-w-3xl w-full mx-auto flex-1 flex flex-col justify-center space-y-5">
        {!track || !audioBuffer ? (
          <div className="py-10 flex flex-col sm:flex-row items-stretch justify-center gap-4">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="w-full sm:w-56 min-h-[156px] py-8 px-6 rounded-2xl border border-dashed border-[var(--cg-border)] hover:border-[var(--cg-accent)] bg-[var(--cg-surface)] flex flex-col items-center justify-center gap-2.5 transition-colors cursor-pointer"
            >
              <Upload className="w-6 h-6 text-[var(--cg-accent-text)]" />
              <span className="text-xs font-medium text-[var(--cg-ink)]">Importar áudio</span>
              <span className="text-[10px] font-mono text-[var(--cg-ink-muted)]">MP3 · WAV · OGG</span>
            </button>

            <button
              type="button"
              onClick={() => void toggleRecord()}
              className={`w-full sm:w-56 min-h-[156px] py-8 px-6 rounded-2xl border bg-[var(--cg-surface)] flex flex-col items-center justify-center gap-2.5 transition-colors cursor-pointer ${
                recording
                  ? 'border-[#EF4444] text-[#FCA5A5]'
                  : 'border-[var(--cg-border)] hover:border-[#EF4444]'
              }`}
            >
              {recording ? <Square className="w-6 h-6" /> : <Mic className="w-6 h-6 text-[#F87171]" />}
              <span className="text-xs font-medium text-[var(--cg-ink)]">
                {recording ? 'Parar gravação' : 'Gravar microfone'}
              </span>
              <span className="text-[10px] font-mono text-[var(--cg-ink-muted)]">
                {recording ? 'Gravando ao vivo...' : 'Microfone · WebM'}
              </span>
            </button>
          </div>
        ) : (
          <>
            {/* Track bar */}
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-sm font-medium truncate">{track.name}</div>
                <div className="text-[11px] font-mono tabular-nums text-[var(--cg-ink-muted)]">
                  {formatDuration(playhead)} / {formatDuration(audioBuffer.duration)}
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={history.length === 0}
                  onClick={undo}
                  title="Desfazer (Ctrl+Z)"
                  aria-label="Desfazer"
                  className="p-2 rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-white disabled:opacity-35"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setWaveZoom((z) => Math.max(1, +(z - 0.5).toFixed(1)))}
                  disabled={waveZoom <= 1}
                  title="Diminuir zoom da onda"
                  aria-label="Diminuir zoom da onda"
                  className="hidden sm:inline-flex p-2 rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-white disabled:opacity-35"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="hidden sm:inline text-[10px] font-mono text-[var(--cg-ink-muted)] w-7 text-center">
                  {waveZoom}×
                </span>
                <button
                  type="button"
                  onClick={() => setWaveZoom((z) => Math.min(4, +(z + 0.5).toFixed(1)))}
                  disabled={waveZoom >= 4}
                  title="Aumentar zoom da onda"
                  aria-label="Aumentar zoom da onda"
                  className="hidden sm:inline-flex p-2 rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-white disabled:opacity-35"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={normalizePeak}
                  title="Normalizar volume"
                  aria-label="Normalizar volume"
                  className="p-2 rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-accent-text)]"
                >
                  <Activity className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  title="Trocar áudio"
                  aria-label="Trocar áudio"
                  className="p-2 rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-white"
                >
                  <Upload className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => void toggleRecord()}
                  title={recording ? 'Parar (R)' : 'Gravar (R)'}
                  aria-label="Gravar microfone"
                  className={`p-2 rounded-lg border ${
                    recording
                      ? 'bg-[#EF4444]/20 border-[#EF4444] text-[#FCA5A5]'
                      : 'bg-[var(--cg-surface)] border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-white'
                  }`}
                >
                  {recording ? <Square className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => void removeTrack()}
                  title="Remover áudio"
                  aria-label="Remover áudio"
                  className="p-2 rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[#FCA5A5]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Interactive Zoomable Waveform with Draggable Trim Handles */}
            <div
              onWheel={(e) => {
                if (e.ctrlKey || e.metaKey) {
                  e.preventDefault();
                  setWaveZoom((z) =>
                    Math.max(1, Math.min(4, +(z + (e.deltaY < 0 ? 0.5 : -0.5)).toFixed(1)))
                  );
                }
              }}
              className="overflow-x-auto rounded-xl border border-[var(--cg-border)] bg-[#0E1116]"
            >
              <canvas
                ref={waveRef}
                width={Math.round(900 * waveZoom)}
                height={180}
                onPointerDown={handleWavePointerDown}
                onPointerMove={handleWavePointerMove}
                onPointerUp={handleWavePointerUp}
                onPointerCancel={handleWavePointerUp}
                onContextMenu={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  const hit = getWaveHit(e.clientX, e.currentTarget);
                  const t = +hit.time.toFixed(2);
                  openMenu(
                    e,
                    [
                      {
                        id: 'in',
                        label: `Definir início (${formatDuration(t)})`,
                        icon: <Scissors className="w-3.5 h-3.5" />,
                        shortcut: 'I',
                        onSelect: () =>
                          updateTrack(
                            { trimStart: Math.max(0, Math.min(track.trimEnd - 0.1, t)) },
                            true
                          ),
                      },
                      {
                        id: 'out',
                        label: `Definir fim (${formatDuration(t)})`,
                        icon: <Scissors className="w-3.5 h-3.5" />,
                        shortcut: 'O',
                        onSelect: () =>
                          updateTrack(
                            {
                              trimEnd: Math.min(
                                audioBuffer.duration,
                                Math.max(track.trimStart + 0.1, t)
                              ),
                            },
                            true
                          ),
                      },
                      {
                        id: 'reset_trim',
                        label: 'Resetar corte',
                        icon: <RotateCcw className="w-3.5 h-3.5" />,
                        onSelect: () =>
                          updateTrack({ trimStart: 0, trimEnd: audioBuffer.duration }, true),
                      },
                      { type: 'divider', id: 'd1' },
                      {
                        id: 'norm',
                        label: 'Normalizar volume',
                        icon: <Activity className="w-3.5 h-3.5" />,
                        onSelect: normalizePeak,
                      },
                      {
                        id: 'loop',
                        label: track.loop ? 'Desativar loop' : 'Ativar loop',
                        icon: <Repeat className="w-3.5 h-3.5" />,
                        shortcut: 'L',
                        onSelect: () => updateTrack({ loop: !track.loop }, true),
                      },
                      {
                        id: 'wav',
                        label: 'Exportar WAV',
                        icon: <Download className="w-3.5 h-3.5" />,
                        onSelect: () => void handleExportWav(),
                      },
                      { type: 'divider', id: 'd2' },
                      {
                        id: 'del',
                        label: 'Remover faixa',
                        icon: <Trash2 className="w-3.5 h-3.5" />,
                        danger: true,
                        onSelect: () => void removeTrack(),
                      },
                    ],
                    track.name.slice(0, 24)
                  );
                }}
                style={{ width: `${waveZoom * 100}%` }}
                className={`block h-40 touch-none ${
                  hoverMode === 'scrub' ? 'cursor-pointer' : 'cursor-ew-resize'
                }`}
              />
            </div>

            {/* Transport */}
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => updateTrack({ loop: !track.loop })}
                title="Repetir trecho"
                aria-label="Repetir"
                className={`p-2.5 rounded-xl border ${
                  track.loop
                    ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                    : 'border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink-muted)]'
                }`}
              >
                <Repeat className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={playing ? stopPlayback : startPlayback}
                title={playing ? 'Pausar' : 'Reproduzir'}
                aria-label={playing ? 'Pausar' : 'Reproduzir'}
                className="w-12 h-12 rounded-2xl bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] text-white flex items-center justify-center shadow-lg"
              >
                {playing ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
              </button>
              <button
                type="button"
                onClick={() => void handleExportWav()}
                title="Exportar WAV"
                aria-label="Exportar WAV"
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[var(--cg-surface)] border border-[var(--cg-border)] hover:border-[var(--cg-accent)] text-xs font-medium"
              >
                <Download className="w-4 h-4" />
                <span>WAV</span>
              </button>
            </div>

            {/* Sliders Grid */}
            <div className="grid sm:grid-cols-2 gap-4 p-4 rounded-2xl bg-[var(--cg-surface)] border border-[var(--cg-border)] text-xs">
              <label className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-[var(--cg-ink-muted)]">Início</span>
                  <span className="font-mono">{track.trimStart.toFixed(1)}s</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={Math.max(0, track.trimEnd - 0.1)}
                  step={0.1}
                  value={track.trimStart}
                  onChange={(e) => updateTrack({ trimStart: Number(e.target.value) })}
                  className="w-full accent-[var(--cg-accent)]"
                />
              </label>

              <label className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-[var(--cg-ink-muted)]">Fim</span>
                  <span className="font-mono">{track.trimEnd.toFixed(1)}s</span>
                </div>
                <input
                  type="range"
                  min={Math.min(audioBuffer.duration, track.trimStart + 0.1)}
                  max={audioBuffer.duration}
                  step={0.1}
                  value={track.trimEnd}
                  onChange={(e) => updateTrack({ trimEnd: Number(e.target.value) })}
                  className="w-full accent-[var(--cg-accent)]"
                />
              </label>

              <label className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-[var(--cg-ink-muted)]">Volume</span>
                  <span className="font-mono">{Math.round(track.gain * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={2}
                  step={0.05}
                  value={track.gain}
                  onChange={(e) => updateTrack({ gain: Number(e.target.value) })}
                  className="w-full accent-[var(--cg-accent)]"
                />
              </label>

              <label className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-[var(--cg-ink-muted)]">Velocidade</span>
                  <span className="font-mono">{track.speed.toFixed(2)}×</span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={2}
                  step={0.05}
                  value={track.speed}
                  onChange={(e) => updateTrack({ speed: Number(e.target.value) })}
                  className="w-full accent-[var(--cg-accent)]"
                />
              </label>

              <label className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-[var(--cg-ink-muted)]">Fade in</span>
                  <span className="font-mono">{track.fadeIn.toFixed(1)}s</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={5}
                  step={0.1}
                  value={track.fadeIn}
                  onChange={(e) => updateTrack({ fadeIn: Number(e.target.value) })}
                  className="w-full accent-[var(--cg-accent)]"
                />
              </label>

              <label className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-[var(--cg-ink-muted)]">Fade out</span>
                  <span className="font-mono">{track.fadeOut.toFixed(1)}s</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={5}
                  step={0.1}
                  value={track.fadeOut}
                  onChange={(e) => updateTrack({ fadeOut: Number(e.target.value) })}
                  className="w-full accent-[var(--cg-accent)]"
                />
              </label>

              <div className="sm:col-span-2 grid grid-cols-3 gap-3 pt-2 border-t border-[var(--cg-border)]">
                {(
                  [
                    ['Graves', 'eqLow'],
                    ['Médios', 'eqMid'],
                    ['Agudos', 'eqHigh'],
                  ] as const
                ).map(([lbl, key]) => (
                  <label key={key} className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-[var(--cg-ink-muted)]">{lbl}</span>
                      <span className="font-mono">{track[key]} dB</span>
                    </div>
                    <input
                      type="range"
                      min={-12}
                      max={12}
                      step={1}
                      value={track[key]}
                      onChange={(e) => updateTrack({ [key]: Number(e.target.value) })}
                      className="w-full accent-[var(--cg-accent)]"
                    />
                  </label>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
