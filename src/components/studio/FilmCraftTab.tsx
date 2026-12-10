import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent,
} from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Film,
  ImagePlus,
  Pause,
  Play,
  Redo2,
  RotateCcw,
  RotateCw,
  Scissors,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Trash2,
  Type,
  Undo2,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  StudioFilmClip,
  StudioFilmFilter,
  StudioFilmTransition,
  StudioProject,
} from '../../types/vault';
import {
  computeTimelineLayout,
  findClipAtTime,
  formatTimecode,
  reorderById,
  splitClipAtTimelineTime,
  trimClipEdge,
} from '../../utils/studioLogic';
import { deleteBlob, getBlob, saveBlob, triggerBlobDownload } from '../../store/blobDb';
import { generateId } from '../../utils/vaultLogic';
import { useContextMenu } from '../ContextMenu';
import { VfxMotionPanel } from './VfxMotionPanel';

interface FilmCraftTabProps {
  project: StudioProject;
  onUpdate: (patch: Partial<StudioProject>) => void;
  onNotify: (msg: string) => void;
}

const FILTER_CSS: Record<StudioFilmFilter, string> = {
  none: '',
  bw: 'grayscale(100%) contrast(120%)',
  warm: 'sepia(28%) saturate(120%) brightness(104%)',
  cool: 'hue-rotate(14deg) saturate(92%) contrast(110%)',
  cinematic: 'contrast(118%) saturate(88%) brightness(94%)',
  vhs: 'contrast(130%) saturate(140%) hue-rotate(5deg)',
  glitch: 'invert(8%) contrast(150%)',
  neon: 'saturate(200%) contrast(130%) brightness(110%)',
};

const TRANSITION_LABELS: Record<StudioFilmTransition, string> = {
  none: 'Nenhuma',
  fade: 'Fade',
  dissolve: 'Dissolver',
  slide: 'Deslizar',
};

function buildClipFilterCss(c: StudioFilmClip): string {
  const parts: string[] = [];
  const base = FILTER_CSS[c.filter];
  if (base) parts.push(base);
  const br = c.brightness ?? 100;
  const ct = c.contrast ?? 100;
  const st = c.saturate ?? 100;
  if (br !== 100) parts.push(`brightness(${br}%)`);
  if (ct !== 100) parts.push(`contrast(${ct}%)`);
  if (st !== 100) parts.push(`saturate(${st}%)`);
  return parts.length > 0 ? parts.join(' ') : 'none';
}

async function createMediaThumbnail(file: File): Promise<string | undefined> {
  try {
    const url = URL.createObjectURL(file);
    if (file.type.startsWith('image/')) {
      const dataUrl = await new Promise<string | undefined>((resolve) => {
        const img = new Image();
        img.onload = () => {
          const c = document.createElement('canvas');
          c.width = 128;
          c.height = 72;
          const ctx = c.getContext('2d');
          if (ctx) {
            const s = Math.max(c.width / img.width, c.height / img.height);
            ctx.drawImage(
              img,
              (c.width - img.width * s) / 2,
              (c.height - img.height * s) / 2,
              img.width * s,
              img.height * s
            );
            resolve(c.toDataURL('image/jpeg', 0.65));
          } else {
            resolve(undefined);
          }
          URL.revokeObjectURL(url);
        };
        img.onerror = () => {
          URL.revokeObjectURL(url);
          resolve(undefined);
        };
        img.src = url;
      });
      return dataUrl;
    }
    if (file.type.startsWith('video/')) {
      const dataUrl = await new Promise<string | undefined>((resolve) => {
        const v = document.createElement('video');
        v.muted = true;
        v.preload = 'metadata';
        v.onloadeddata = () => {
          v.currentTime = Math.min(0.2, v.duration || 0);
        };
        v.onseeked = () => {
          const c = document.createElement('canvas');
          c.width = 128;
          c.height = 72;
          const ctx = c.getContext('2d');
          if (ctx && v.videoWidth && v.videoHeight) {
            const s = Math.max(c.width / v.videoWidth, c.height / v.videoHeight);
            ctx.drawImage(
              v,
              (c.width - v.videoWidth * s) / 2,
              (c.height - v.videoHeight * s) / 2,
              v.videoWidth * s,
              v.videoHeight * s
            );
            resolve(c.toDataURL('image/jpeg', 0.65));
          } else {
            resolve(undefined);
          }
          URL.revokeObjectURL(url);
        };
        v.onerror = () => {
          URL.revokeObjectURL(url);
          resolve(undefined);
        };
        v.src = url;
      });
      return dataUrl;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export function FilmCraftTab({ project, onUpdate, onNotify }: FilmCraftTabProps) {
  const { openMenu } = useContextMenu();
  const clips = project.filmClips;
  const clipsRef = useRef(clips);
  clipsRef.current = clips;

  const [selectedId, setSelectedId] = useState<string | null>(clips[0]?.id || null);
  const [playhead, setPlayhead] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [exportProgress, setExportProgress] = useState<number | null>(null);
  const [mediaUrls, setMediaUrls] = useState<Record<string, string>>({});
  const [pxPerSec, setPxPerSec] = useState(56);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [vfxMode, setVfxMode] = useState(false);
  const [dragClipId, setDragClipId] = useState<string | null>(null);
  const [dropClipId, setDropClipId] = useState<string | null>(null);
  const [history, setHistory] = useState<StudioFilmClip[][]>([]);
  const [future, setFuture] = useState<StudioFilmClip[][]>([]);

  const fileRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const playheadRef = useRef(playhead);
  playheadRef.current = playhead;
  const rafRef = useRef<number>(0);
  const lastFrameRef = useRef<number>(0);

  const trimDragRef = useRef<{
    clipId: string;
    edge: 'left' | 'right';
    startX: number;
    origClip: StudioFilmClip;
  } | null>(null);

  const scrubRef = useRef(false);

  const { spans, totalDuration } = useMemo(() => computeTimelineLayout(clips), [clips]);

  const activeHit = useMemo(() => findClipAtTime(clips, playhead), [clips, playhead]);
  const previewClip = activeHit?.span.clip || null;
  const selectedClip = useMemo(
    () => clips.find((c) => c.id === selectedId) || previewClip || clips[0] || null,
    [clips, previewClip, selectedId]
  );

  // Clamp playhead when clips shorten/remove
  useEffect(() => {
    if (playhead > totalDuration) {
      setPlayhead(Math.max(0, totalDuration));
    }
  }, [playhead, totalDuration]);

  // Hydrate object URLs keyed by clip.blobId (shared after split!)
  const blobIdsKey = useMemo(
    () =>
      Array.from(new Set(clips.map((c) => c.blobId).filter(Boolean)))
        .sort()
        .join('|'),
    [clips]
  );

  useEffect(() => {
    let active = true;
    const created: string[] = [];
    (async () => {
      const next: Record<string, string> = {};
      const ids = blobIdsKey ? blobIdsKey.split('|') : [];
      for (const blobId of ids) {
        const blob = await getBlob(blobId);
        if (blob && active) {
          const url = URL.createObjectURL(blob);
          created.push(url);
          next[blobId] = url;
        }
      }
      if (active) setMediaUrls(next);
    })();
    return () => {
      active = false;
      created.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [blobIdsKey]);

  const pushHistory = useCallback((snap: StudioFilmClip[]) => {
    setHistory((h) => [...h.slice(-29), snap]);
    setFuture([]);
  }, []);

  const commitClips = useCallback(
    (next: StudioFilmClip[], record = true) => {
      if (record) pushHistory(clipsRef.current);
      onUpdate({ filmClips: next });
    },
    [onUpdate, pushHistory]
  );

  const undo = useCallback(() => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setFuture((f) => [clipsRef.current, ...f.slice(0, 29)]);
    onUpdate({ filmClips: prev });
  }, [history, onUpdate]);

  const redo = useCallback(() => {
    if (future.length === 0) return;
    const next = future[0];
    setFuture((f) => f.slice(1));
    setHistory((h) => [...h.slice(-29), clipsRef.current]);
    onUpdate({ filmClips: next });
  }, [future, onUpdate]);

  // Continuous RAF timeline playback clock
  useEffect(() => {
    if (!playing || totalDuration <= 0) {
      cancelAnimationFrame(rafRef.current);
      videoRef.current?.pause();
      return;
    }
    if (playheadRef.current >= totalDuration - 0.03) {
      setPlayhead(0);
      playheadRef.current = 0;
    }
    lastFrameRef.current = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.1, (now - lastFrameRef.current) / 1000);
      lastFrameRef.current = now;
      const next = playheadRef.current + dt;
      if (next >= totalDuration) {
        setPlayhead(totalDuration);
        setPlaying(false);
        return;
      }
      playheadRef.current = next;
      setPlayhead(next);
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafRef.current);
  }, [playing, totalDuration]);

  // Sync HTMLVideoElement currentTime, speed, volume, and mute smoothly
  useEffect(() => {
    const v = videoRef.current;
    if (!v || !previewClip || previewClip.kind !== 'video' || !activeHit) return;
    v.playbackRate = previewClip.speed || 1;
    v.muted = Boolean(previewClip.muted);
    v.volume = Math.max(0, Math.min(1, previewClip.volume ?? 1));

    const drift = Math.abs(v.currentTime - activeHit.sourceTime);
    if (!playing) {
      v.pause();
      if (Number.isFinite(activeHit.sourceTime) && drift > 0.04) {
        try {
          v.currentTime = activeHit.sourceTime;
        } catch {
          // video metadata still loading
        }
      }
    } else {
      if (drift > 0.35 && Number.isFinite(activeHit.sourceTime)) {
        try {
          v.currentTime = activeHit.sourceTime;
        } catch {
          // ignore
        }
      }
      if (v.paused) void v.play().catch(() => {});
    }
  }, [activeHit, playing, previewClip]);

  const handleAddFiles = async (files: FileList) => {
    const added: StudioFilmClip[] = [];
    for (const file of Array.from(files)) {
      const id = generateId('clip');
      const blobId = `film_${project.id}_${id}`;
      if (file.type.startsWith('video/')) {
        await saveBlob(blobId, file);
        const [dur, thumbUrl] = await Promise.all([
          new Promise<number>((resolve) => {
            const v = document.createElement('video');
            const url = URL.createObjectURL(file);
            v.preload = 'metadata';
            v.onloadedmetadata = () => {
              const d = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 5;
              URL.revokeObjectURL(url);
              resolve(d);
            };
            v.onerror = () => {
              URL.revokeObjectURL(url);
              resolve(5);
            };
            v.src = url;
          }),
          createMediaThumbnail(file),
        ]);
        added.push({
          id,
          name: file.name,
          kind: 'video',
          blobId,
          thumbUrl,
          duration: +dur.toFixed(2),
          trimStart: 0,
          trimEnd: +dur.toFixed(2),
          filter: 'none',
          speed: 1,
          volume: 1,
          muted: false,
          brightness: 100,
          contrast: 100,
          saturate: 100,
          opacity: 1,
          scale: 1,
          rotation: 0,
          fit: 'cover',
          transition: 'none',
          transitionDuration: 0.4,
        });
      } else if (file.type.startsWith('image/')) {
        await saveBlob(blobId, file);
        const thumbUrl = await createMediaThumbnail(file);
        added.push({
          id,
          name: file.name,
          kind: 'image',
          blobId,
          thumbUrl,
          duration: 3,
          trimStart: 0,
          trimEnd: 3,
          filter: 'none',
          speed: 1,
          brightness: 100,
          contrast: 100,
          saturate: 100,
          opacity: 1,
          scale: 1,
          rotation: 0,
          fit: 'cover',
          transition: 'fade',
          transitionDuration: 0.35,
        });
      }
    }
    if (added.length > 0) {
      commitClips([...clipsRef.current, ...added]);
      setSelectedId(added[0].id);
      onNotify(`${added.length} clipe(s) adicionado(s).`);
    }
  };

  const addTitleCard = () => {
    const clip: StudioFilmClip = {
      id: generateId('clip'),
      name: 'Título',
      kind: 'title',
      duration: 3,
      trimStart: 0,
      trimEnd: 3,
      text: project.name || 'Cena',
      textColor: '#F8FAFC',
      bgColor: '#141923',
      filter: 'none',
      speed: 1,
      opacity: 1,
      scale: 1,
      rotation: 0,
      fontSize: 56,
      transition: 'fade',
      transitionDuration: 0.4,
    };
    commitClips([...clipsRef.current, clip]);
    setSelectedId(clip.id);
    setPlayhead(totalDuration + 0.05);
  };

  const updateClip = useCallback(
    (id: string, patch: Partial<StudioFilmClip>, record = false) => {
      if (record) pushHistory(clipsRef.current);
      onUpdate({
        filmClips: clipsRef.current.map((c) => (c.id === id ? { ...c, ...patch } : c)),
      });
    },
    [onUpdate, pushHistory]
  );

  const splitAtPlayheadOrMid = useCallback(
    (fallbackClip?: StudioFilmClip | null) => {
      const cur = clipsRef.current;
      const res = splitClipAtTimelineTime(cur, playheadRef.current, () => generateId('clip'));
      if (res.createdId) {
        commitClips(res.clips);
        setSelectedId(res.createdId);
        onNotify('Clipe dividido no cursor.');
        return;
      }
      const target = fallbackClip || selectedClip;
      if (!target) return;
      const midSpan = computeTimelineLayout(cur).spans.find((s) => s.clip.id === target.id);
      if (!midSpan) return;
      const midRes = splitClipAtTimelineTime(
        cur,
        (midSpan.start + midSpan.end) / 2,
        () => generateId('clip')
      );
      if (midRes.createdId) {
        commitClips(midRes.clips);
        setSelectedId(midRes.createdId);
        onNotify('Clipe dividido ao meio.');
      } else {
        onNotify('Clipe curto demais para dividir.');
      }
    },
    [commitClips, onNotify, selectedClip]
  );

  const duplicateClip = useCallback(
    (clip: StudioFilmClip) => {
      const idx = clipsRef.current.findIndex((c) => c.id === clip.id);
      const copy: StudioFilmClip = {
        ...clip,
        id: generateId('clip'),
        name: `${clip.name} cópia`,
      };
      const next = [...clipsRef.current];
      next.splice(idx >= 0 ? idx + 1 : next.length, 0, copy);
      commitClips(next);
      setSelectedId(copy.id);
    },
    [commitClips]
  );

  const moveClip = useCallback(
    (id: string, delta: -1 | 1) => {
      const idx = clipsRef.current.findIndex((c) => c.id === id);
      const target = idx + delta;
      if (idx < 0 || target < 0 || target >= clipsRef.current.length) return;
      const next = [...clipsRef.current];
      const [m] = next.splice(idx, 1);
      next.splice(target, 0, m);
      commitClips(next);
    },
    [commitClips]
  );

  const removeClip = useCallback(
    async (clip: StudioFilmClip) => {
      const stillUsed = clipsRef.current.some(
        (c) => c.id !== clip.id && c.blobId && c.blobId === clip.blobId
      );
      if (clip.blobId && !stillUsed) await deleteBlob(clip.blobId);
      const next = clipsRef.current.filter((c) => c.id !== clip.id);
      commitClips(next);
      setSelectedId(next[0]?.id || null);
    },
    [commitClips]
  );

  const trimInOutAtPlayhead = useCallback(
    (edge: 'in' | 'out') => {
      const hit = findClipAtTime(clipsRef.current, playheadRef.current);
      if (!hit) return;
      const c = hit.span.clip;
      if (edge === 'in') {
        const nextStart = Math.max(0, Math.min(c.trimEnd - 0.3, hit.sourceTime));
        updateClip(c.id, { trimStart: +nextStart.toFixed(2) }, true);
        setPlayhead(hit.span.start);
      } else {
        const nextEnd = Math.max(c.trimStart + 0.3, Math.min(c.duration, hit.sourceTime));
        updateClip(c.id, { trimEnd: +nextEnd.toFixed(2) }, true);
      }
    },
    [updateClip]
  );

  // Keyboard shortcuts (Space, J/K/L, Arrows, S split, I/O trim, M mute, Ctrl+Z/Y/D, Del)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const mod = e.metaKey || e.ctrlKey;
      const k = e.key.toLowerCase();

      if (mod && k === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (mod && k === 'y') {
        e.preventDefault();
        redo();
        return;
      }
      if (mod && k === 'd' && selectedClip) {
        e.preventDefault();
        duplicateClip(selectedClip);
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        if (clipsRef.current.length > 0) setPlaying((p) => !p);
        return;
      }
      if (k === 'k') {
        e.preventDefault();
        setPlaying(false);
      } else if (k === 'l') {
        e.preventDefault();
        if (clipsRef.current.length > 0) setPlaying(true);
      } else if (k === 'j') {
        e.preventDefault();
        setPlaying(false);
        setPlayhead((t) => Math.max(0, +(t - 2).toFixed(2)));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setPlaying(false);
        const step = e.shiftKey ? 1 : 0.1;
        setPlayhead((t) => Math.max(0, +(t - step).toFixed(2)));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setPlaying(false);
        const step = e.shiftKey ? 1 : 0.1;
        setPlayhead((t) => Math.min(totalDuration, +(t + step).toFixed(2)));
      } else if (e.key === 'Home') {
        e.preventDefault();
        setPlayhead(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        setPlayhead(totalDuration);
      } else if (k === 's' && !mod) {
        e.preventDefault();
        splitAtPlayheadOrMid(selectedClip);
      } else if (k === 'i' && !mod) {
        e.preventDefault();
        trimInOutAtPlayhead('in');
      } else if (k === 'o' && !mod) {
        e.preventDefault();
        trimInOutAtPlayhead('out');
      } else if (k === 'm' && !mod && selectedClip?.kind === 'video') {
        e.preventDefault();
        updateClip(selectedClip.id, { muted: !selectedClip.muted }, true);
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedClip) {
        e.preventDefault();
        void removeClip(selectedClip);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    duplicateClip,
    redo,
    removeClip,
    selectedClip,
    splitAtPlayheadOrMid,
    totalDuration,
    trimInOutAtPlayhead,
    undo,
    updateClip,
  ]);

  // Global trim drag pointer move/up
  useEffect(() => {
    const onMove = (e: globalThis.PointerEvent) => {
      const td = trimDragRef.current;
      if (!td) return;
      const dxPx = e.clientX - td.startX;
      const deltaTimelineSec = dxPx / pxPerSec;
      const deltaSourceSec = deltaTimelineSec * (td.origClip.speed || 1);
      const updated = trimClipEdge(td.origClip, td.edge, deltaSourceSec);
      onUpdate({
        filmClips: clipsRef.current.map((c) => (c.id === updated.id ? updated : c)),
      });
    };
    const onUp = () => {
      trimDragRef.current = null;
      scrubRef.current = false;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [onUpdate, pxPerSec]);

  const seekFromClientX = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = clientX - rect.left + el.scrollLeft - 16;
    const sec = Math.max(0, Math.min(totalDuration, x / pxPerSec));
    setPlayhead(sec);
    const hit = findClipAtTime(clipsRef.current, sec);
    if (hit) setSelectedId(hit.span.clip.id);
  };

  const handleRulerPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    setPlaying(false);
    scrubRef.current = true;
    seekFromClientX(e.clientX);
  };

  const handleRulerPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!scrubRef.current) return;
    seekFromClientX(e.clientX);
  };

  const handleDropClip = (e: DragEvent, targetId: string) => {
    e.preventDefault();
    if (!dragClipId || dragClipId === targetId) {
      setDragClipId(null);
      setDropClipId(null);
      return;
    }
    commitClips(reorderById(clipsRef.current, dragClipId, targetId, 'before'));
    setDragClipId(null);
    setDropClipId(null);
  };

  const openClipContextMenu = (e: ReactMouseEvent, c: StudioFilmClip) => {
    e.preventDefault();
    e.stopPropagation();
    setSelectedId(c.id);
    openMenu(
      e,
      [
        {
          id: 'split',
          label: 'Dividir no cursor',
          icon: <Scissors className="w-3.5 h-3.5" />,
          shortcut: 'S',
          onSelect: () => splitAtPlayheadOrMid(c),
        },
        {
          id: 'dup',
          label: 'Duplicar',
          icon: <Copy className="w-3.5 h-3.5" />,
          shortcut: 'Ctrl+D',
          onSelect: () => duplicateClip(c),
        },
        { type: 'divider', id: 'd_mv' },
        {
          id: 'left',
          label: 'Mover à esquerda',
          icon: <ChevronLeft className="w-3.5 h-3.5" />,
          onSelect: () => moveClip(c.id, -1),
        },
        {
          id: 'right',
          label: 'Mover à direita',
          icon: <ChevronRight className="w-3.5 h-3.5" />,
          onSelect: () => moveClip(c.id, 1),
        },
        ...(c.kind === 'video'
          ? [
              {
                id: 'mute',
                label: c.muted ? 'Ativar áudio' : 'Silenciar',
                icon: c.muted ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />,
                shortcut: 'M',
                onSelect: () => updateClip(c.id, { muted: !c.muted }, true),
              },
            ]
          : []),
        {
          id: 'reset_fx',
          label: 'Resetar cor e escala',
          icon: <RotateCcw className="w-3.5 h-3.5" />,
          onSelect: () =>
            updateClip(
              c.id,
              { filter: 'none', brightness: 100, contrast: 100, saturate: 100, opacity: 1, scale: 1, rotation: 0 },
              true
            ),
        },
        { type: 'divider', id: 'd_del' },
        {
          id: 'del',
          label: 'Remover clipe',
          icon: <Trash2 className="w-3.5 h-3.5" />,
          shortcut: 'Del',
          danger: true,
          onSelect: () => void removeClip(c),
        },
      ],
      c.kind === 'title' ? c.text || 'Título' : c.name
    );
  };

  const handleExportWebM = async () => {
    if (clips.length === 0) return;
    if (typeof MediaRecorder === 'undefined') {
      onNotify('Exportação WebM não suportada neste navegador.');
      return;
    }
    setExportProgress(0);
    setPlaying(false);
    try {
      const maxDim = 720;
      const ratio = Math.min(maxDim / project.width, maxDim / project.height, 1);
      const cw = Math.max(320, Math.round(project.width * ratio));
      const ch = Math.max(320, Math.round(project.height * ratio));
      const canvas = document.createElement('canvas');
      canvas.width = cw;
      canvas.height = ch;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const stream = canvas.captureStream(24);
      const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm';
      const rec = new MediaRecorder(stream, { mimeType: mime });
      const chunks: BlobPart[] = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      const done = new Promise<Blob>((resolve) => {
        rec.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }));
      });
      rec.start();

      const drawCaption = (text: string, pos: 'top' | 'center' | 'bottom' = 'bottom') => {
        if (!text.trim()) return;
        ctx.save();
        ctx.filter = 'none';
        ctx.globalAlpha = 1;
        const fs = Math.max(16, Math.round(cw * 0.042));
        ctx.font = `700 ${fs}px "Plus Jakarta Sans", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const y = pos === 'top' ? ch * 0.12 : pos === 'center' ? ch * 0.5 : ch * 0.88;
        ctx.shadowColor = 'rgba(0,0,0,0.85)';
        ctx.shadowBlur = 10;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(text, cw / 2, y);
        ctx.restore();
      };

      const drawFrameTransform = (
        clip: StudioFilmClip,
        elapsedSec: number,
        segSec: number,
        drawContent: () => void
      ) => {
        const transDur = Math.min(clip.transitionDuration ?? 0.4, segSec * 0.45);
        let alpha = clip.opacity ?? 1;
        let offsetX = 0;
        if (clip.transition === 'fade' || clip.transition === 'dissolve') {
          if (elapsedSec < transDur) alpha *= elapsedSec / Math.max(0.01, transDur);
          if (clip.transition === 'fade' && segSec - elapsedSec < transDur) {
            alpha *= (segSec - elapsedSec) / Math.max(0.01, transDur);
          }
        } else if (clip.transition === 'slide' && elapsedSec < transDur) {
          const p = elapsedSec / Math.max(0.01, transDur);
          offsetX = cw * (1 - p) * 0.35;
          alpha *= p;
        }
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, cw, ch);
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        ctx.filter = buildClipFilterCss(clip);
        ctx.translate(cw / 2 + offsetX, ch / 2);
        if (clip.rotation) ctx.rotate((clip.rotation * Math.PI) / 180);
        const sc = clip.scale ?? 1;
        if (sc !== 1) ctx.scale(sc, sc);
        drawContent();
        ctx.restore();
        if (clip.caption) drawCaption(clip.caption, clip.captionPos || 'bottom');
        if (project.filmTitleOverlay) drawCaption(project.filmTitleOverlay, 'bottom');
      };

      let elapsedTotal = 0;
      for (const clip of clips) {
        const segSec = Math.max(0.3, (clip.trimEnd - clip.trimStart) / (clip.speed || 1));
        const ms = segSec * 1000;
        const start = performance.now();
        const url = clip.blobId ? mediaUrls[clip.blobId] : undefined;

        if (clip.kind === 'title') {
          while (performance.now() - start < ms) {
            const elSec = (performance.now() - start) / 1000;
            drawFrameTransform(clip, elSec, segSec, () => {
              ctx.fillStyle = clip.bgColor || '#141923';
              ctx.fillRect(-cw / 2, -ch / 2, cw, ch);
              ctx.fillStyle = clip.textColor || '#FFFFFF';
              const fs = Math.round(((clip.fontSize || 56) / 720) * cw);
              ctx.font = `700 ${Math.max(18, fs)}px "Plus Jakarta Sans", sans-serif`;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(clip.text || '', 0, 0);
            });
            setExportProgress(Math.min(99, Math.round(((elapsedTotal + elSec) / Math.max(0.1, totalDuration)) * 100)));
            await new Promise((r) => setTimeout(r, 42));
          }
        } else if (clip.kind === 'image' && url) {
          const img = await new Promise<HTMLImageElement | null>((resolve) => {
            const el = new Image();
            el.onload = () => resolve(el);
            el.onerror = () => resolve(null);
            el.src = url;
          });
          while (performance.now() - start < ms) {
            const elSec = (performance.now() - start) / 1000;
            drawFrameTransform(clip, elSec, segSec, () => {
              if (!img) return;
              const s =
                clip.fit === 'contain'
                  ? Math.min(cw / img.width, ch / img.height)
                  : Math.max(cw / img.width, ch / img.height);
              ctx.drawImage(img, (-img.width * s) / 2, (-img.height * s) / 2, img.width * s, img.height * s);
            });
            setExportProgress(Math.min(99, Math.round(((elapsedTotal + elSec) / Math.max(0.1, totalDuration)) * 100)));
            await new Promise((r) => setTimeout(r, 42));
          }
        } else if (clip.kind === 'video' && url) {
          const v = document.createElement('video');
          v.src = url;
          v.muted = true;
          v.currentTime = clip.trimStart;
          v.playbackRate = clip.speed || 1;
          await v.play().catch(() => {});
          while (performance.now() - start < ms) {
            const elSec = (performance.now() - start) / 1000;
            drawFrameTransform(clip, elSec, segSec, () => {
              if (!v.videoWidth || !v.videoHeight) return;
              const s =
                clip.fit === 'contain'
                  ? Math.min(cw / v.videoWidth, ch / v.videoHeight)
                  : Math.max(cw / v.videoWidth, ch / v.videoHeight);
              ctx.drawImage(v, (-v.videoWidth * s) / 2, (-v.videoHeight * s) / 2, v.videoWidth * s, v.videoHeight * s);
            });
            setExportProgress(Math.min(99, Math.round(((elapsedTotal + elSec) / Math.max(0.1, totalDuration)) * 100)));
            await new Promise((r) => setTimeout(r, 42));
          }
          v.pause();
        }
        elapsedTotal += segSec;
      }

      rec.stop();
      const out = await done;
      triggerBlobDownload(`${project.name || 'video'}.webm`, out);
      onNotify('WebM exportado.');
    } finally {
      setExportProgress(null);
    }
  };

  // Compute live transition CSS for preview stage (fade/slide active during playback so paused editing stays clearly visible)
  const previewTransitionStyle = useMemo(() => {
    if (!previewClip || !activeHit) return {};
    const seg = activeHit.span.effectiveDuration;
    const t = activeHit.localOffset;
    const td = Math.min(previewClip.transitionDuration ?? 0.4, seg * 0.45);
    let opacity = previewClip.opacity ?? 1;
    let tx = 0;
    if (playing) {
      if (previewClip.transition === 'fade' || previewClip.transition === 'dissolve') {
        if (t < td) opacity *= t / Math.max(0.01, td);
        if (previewClip.transition === 'fade' && seg - t < td) {
          opacity *= (seg - t) / Math.max(0.01, td);
        }
      } else if (previewClip.transition === 'slide' && t < td) {
        const p = t / Math.max(0.01, td);
        tx = (1 - p) * 28;
        opacity *= p;
      }
    }
    const rot = previewClip.rotation || 0;
    const sc = previewClip.scale ?? 1;
    return {
      opacity: Math.max(0, Math.min(1, opacity)),
      transform: `translateX(${tx.toFixed(1)}%) scale(${sc}) rotate(${rot}deg)`,
      filter: buildClipFilterCss(previewClip),
    };
  }, [activeHit, playing, previewClip]);

  // Ruler ticks
  const rulerWidth = Math.max(520, Math.ceil((totalDuration + 4) * pxPerSec));
  const tickStep = pxPerSec >= 90 ? 0.5 : pxPerSec >= 40 ? 1 : 2;
  const ticks: number[] = [];
  for (let t = 0; t <= Math.ceil(totalDuration + 4); t = +(t + tickStep).toFixed(2)) {
    ticks.push(t);
  }

  const clipUrl = previewClip?.blobId ? mediaUrls[previewClip.blobId] : undefined;

  const inspectorBody = selectedClip ? (
    <div className="space-y-3.5 text-xs">
      <div className="flex items-center justify-between gap-2">
        <input
          type="text"
          value={selectedClip.name}
          onChange={(e) => updateClip(selectedClip.id, { name: e.target.value })}
          aria-label="Nome do clipe"
          className="font-medium bg-transparent truncate flex-1 min-w-0 focus:outline-none focus:bg-[#0E1116] px-1 rounded"
        />
        <button
          type="button"
          onClick={() =>
            updateClip(
              selectedClip.id,
              {
                filter: 'none',
                brightness: 100,
                contrast: 100,
                saturate: 100,
                opacity: 1,
                scale: 1,
                rotation: 0,
              },
              true
            )
          }
          title="Resetar ajustes"
          aria-label="Resetar ajustes do clipe"
          className="p-1 text-[var(--cg-ink-muted)] hover:text-white"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Title Card fields */}
      {selectedClip.kind === 'title' && (
        <div className="space-y-2 border-t border-[var(--cg-border)] pt-2.5">
          <input
            type="text"
            value={selectedClip.text || ''}
            onChange={(e) => updateClip(selectedClip.id, { text: e.target.value })}
            aria-label="Texto do cartão"
            placeholder="Texto do título"
            className="w-full px-2.5 py-1.5 rounded bg-[#0E1116] border border-[var(--cg-border)]"
          />
          <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--cg-ink-muted)]">
            <label className="flex items-center gap-1.5">
              <span>Fundo</span>
              <input
                type="color"
                value={selectedClip.bgColor || '#141923'}
                onChange={(e) => updateClip(selectedClip.id, { bgColor: e.target.value })}
                className="w-6 h-5 bg-transparent border-0 cursor-pointer"
              />
            </label>
            <label className="flex items-center gap-1.5">
              <span>Texto</span>
              <input
                type="color"
                value={selectedClip.textColor || '#F8FAFC'}
                onChange={(e) => updateClip(selectedClip.id, { textColor: e.target.value })}
                className="w-6 h-5 bg-transparent border-0 cursor-pointer"
              />
            </label>
          </div>
          <label className="block space-y-1">
            <div className="flex justify-between text-[11px]">
              <span className="text-[var(--cg-ink-muted)]">Tamanho</span>
              <span className="font-mono">{selectedClip.fontSize || 56}px</span>
            </div>
            <input
              type="range"
              min={22}
              max={110}
              value={selectedClip.fontSize || 56}
              onChange={(e) => updateClip(selectedClip.id, { fontSize: Number(e.target.value) })}
              className="w-full accent-[var(--cg-accent)]"
            />
          </label>
        </div>
      )}

      {/* Timing & Trim */}
      <div className="space-y-2 border-t border-[var(--cg-border)] pt-2.5">
        <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px]">
          {selectedClip.kind === 'video' ? (
            <>
              <label className="flex items-center justify-between px-2 py-1 rounded bg-[#0E1116] border border-[var(--cg-border)]">
                <span className="text-[var(--cg-ink-muted)]">In</span>
                <input
                  type="number"
                  step={0.1}
                  min={0}
                  max={Math.max(0, +(selectedClip.trimEnd - 0.3).toFixed(1))}
                  value={+selectedClip.trimStart.toFixed(1)}
                  onChange={(e) =>
                    updateClip(selectedClip.id, {
                      trimStart: Math.max(0, Math.min(selectedClip.trimEnd - 0.3, Number(e.target.value) || 0)),
                    })
                  }
                  className="w-12 bg-transparent text-right focus:outline-none"
                />
              </label>
              <label className="flex items-center justify-between px-2 py-1 rounded bg-[#0E1116] border border-[var(--cg-border)]">
                <span className="text-[var(--cg-ink-muted)]">Out</span>
                <input
                  type="number"
                  step={0.1}
                  min={+(selectedClip.trimStart + 0.3).toFixed(1)}
                  max={+selectedClip.duration.toFixed(1)}
                  value={+selectedClip.trimEnd.toFixed(1)}
                  onChange={(e) =>
                    updateClip(selectedClip.id, {
                      trimEnd: Math.max(
                        selectedClip.trimStart + 0.3,
                        Math.min(selectedClip.duration, Number(e.target.value) || selectedClip.duration)
                      ),
                    })
                  }
                  className="w-12 bg-transparent text-right focus:outline-none"
                />
              </label>
            </>
          ) : (
            <label className="col-span-2 flex items-center justify-between px-2 py-1 rounded bg-[#0E1116] border border-[var(--cg-border)]">
              <span className="text-[var(--cg-ink-muted)]">Duração (s)</span>
              <input
                type="number"
                step={0.5}
                min={0.5}
                max={60}
                value={+(selectedClip.trimEnd - selectedClip.trimStart).toFixed(1)}
                onChange={(e) => {
                  const dur = Math.max(0.5, Math.min(60, Number(e.target.value) || 1));
                  updateClip(selectedClip.id, {
                    duration: Math.max(selectedClip.duration, dur),
                    trimStart: 0,
                    trimEnd: dur,
                  });
                }}
                className="w-14 bg-transparent text-right focus:outline-none"
              />
            </label>
          )}
        </div>

        <div className="grid grid-cols-2 gap-1.5 text-[11px]">
          <select
            value={selectedClip.speed}
            onChange={(e) => updateClip(selectedClip.id, { speed: Number(e.target.value) }, true)}
            aria-label="Velocidade"
            className="px-2 py-1 font-mono rounded bg-[#0E1116] border border-[var(--cg-border)]"
          >
            {[0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3].map((sp) => (
              <option key={sp} value={sp}>
                {sp}×
              </option>
            ))}
          </select>
          <select
            value={selectedClip.transition || 'none'}
            onChange={(e) =>
              updateClip(selectedClip.id, { transition: e.target.value as StudioFilmTransition }, true)
            }
            aria-label="Transição"
            className="px-2 py-1 rounded bg-[#0E1116] border border-[var(--cg-border)]"
          >
            {(Object.keys(TRANSITION_LABELS) as StudioFilmTransition[]).map((tr) => (
              <option key={tr} value={tr}>
                {TRANSITION_LABELS[tr]}
              </option>
            ))}
          </select>
        </div>

        {selectedClip.transition && selectedClip.transition !== 'none' && (
          <label className="block space-y-1">
            <div className="flex justify-between text-[11px]">
              <span className="text-[var(--cg-ink-muted)]">Transição</span>
              <span className="font-mono">{(selectedClip.transitionDuration ?? 0.4).toFixed(1)}s</span>
            </div>
            <input
              type="range"
              min={0.2}
              max={1.5}
              step={0.1}
              value={selectedClip.transitionDuration ?? 0.4}
              onChange={(e) =>
                updateClip(selectedClip.id, { transitionDuration: Number(e.target.value) })
              }
              className="w-full accent-[var(--cg-accent)]"
            />
          </label>
        )}
      </div>

      {/* Audio for video clips */}
      {selectedClip.kind === 'video' && (
        <div className="space-y-1.5 border-t border-[var(--cg-border)] pt-2.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-[var(--cg-ink-muted)]">Áudio</span>
            <button
              type="button"
              onClick={() => updateClip(selectedClip.id, { muted: !selectedClip.muted }, true)}
              title="Silenciar (M)"
              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] ${
                selectedClip.muted
                  ? 'border-[#F87171]/50 text-[#FCA5A5]'
                  : 'border-[var(--cg-border)] text-[var(--cg-ink-muted)]'
              }`}
            >
              {selectedClip.muted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
              <span>{selectedClip.muted ? 'Mudo' : `${Math.round((selectedClip.volume ?? 1) * 100)}%`}</span>
            </button>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            disabled={Boolean(selectedClip.muted)}
            value={Math.round((selectedClip.volume ?? 1) * 100)}
            onChange={(e) => updateClip(selectedClip.id, { volume: Number(e.target.value) / 100 })}
            className="w-full accent-[var(--cg-accent)] disabled:opacity-35"
          />
        </div>
      )}

      {/* Per-clip caption */}
      <div className="space-y-1.5 border-t border-[var(--cg-border)] pt-2.5">
        <div className="text-[11px] text-[var(--cg-ink-muted)]">Legenda do clipe</div>
        <input
          type="text"
          value={selectedClip.caption || ''}
          onChange={(e) => updateClip(selectedClip.id, { caption: e.target.value })}
          placeholder="Texto neste clipe..."
          aria-label="Legenda do clipe"
          className="w-full px-2 py-1 rounded bg-[#0E1116] border border-[var(--cg-border)]"
        />
        {selectedClip.caption && (
          <div className="grid grid-cols-3 gap-1">
            {(
              [
                ['top', 'Topo'],
                ['center', 'Centro'],
                ['bottom', 'Base'],
              ] as const
            ).map(([pos, lbl]) => (
              <button
                key={pos}
                type="button"
                onClick={() => updateClip(selectedClip.id, { captionPos: pos })}
                className={`py-0.5 text-[10px] rounded border ${
                  (selectedClip.captionPos || 'bottom') === pos
                    ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                    : 'border-[var(--cg-border)] bg-[#0E1116] text-[var(--cg-ink-muted)]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Color & Filter */}
      <div className="space-y-2 border-t border-[var(--cg-border)] pt-2.5">
        <select
          value={selectedClip.filter}
          onChange={(e) => updateClip(selectedClip.id, { filter: e.target.value as StudioFilmFilter }, true)}
          aria-label="Filtro do clipe"
          className="w-full px-2 py-1 text-[11px] rounded bg-[#0E1116] border border-[var(--cg-border)]"
        >
          <option value="none">Filtro: Normal</option>
          <option value="cinematic">Filtro: Cinema</option>
          <option value="bw">Filtro: P&amp;B</option>
          <option value="warm">Filtro: Quente</option>
          <option value="cool">Filtro: Frio</option>
        </select>

        {(
          [
            ['brightness', 'Brilho', 50, 160, 100, '%'],
            ['contrast', 'Contraste', 50, 160, 100, '%'],
            ['saturate', 'Saturação', 0, 200, 100, '%'],
          ] as const
        ).map(([key, lbl, min, max, def, unit]) => (
          <label key={key} className="block space-y-0.5">
            <div className="flex justify-between text-[11px]">
              <span className="text-[var(--cg-ink-muted)]">{lbl}</span>
              <span className="font-mono">{selectedClip[key] ?? def}{unit}</span>
            </div>
            <input
              type="range"
              min={min}
              max={max}
              value={selectedClip[key] ?? def}
              onChange={(e) => updateClip(selectedClip.id, { [key]: Number(e.target.value) })}
              className="w-full accent-[var(--cg-accent)]"
            />
          </label>
        ))}
      </div>

      {/* Transform */}
      <div className="space-y-2 border-t border-[var(--cg-border)] pt-2.5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              updateClip(
                selectedClip.id,
                { fit: selectedClip.fit === 'contain' ? 'cover' : 'contain' },
                true
              )
            }
            className="flex-1 py-1 text-[10px] rounded bg-[#0E1116] border border-[var(--cg-border)] hover:border-white/25"
          >
            {selectedClip.fit === 'contain' ? 'Conter' : 'Preencher'}
          </button>
          <button
            type="button"
            onClick={() =>
              updateClip(selectedClip.id, { rotation: ((selectedClip.rotation || 0) + 90) % 360 }, true)
            }
            title="Girar 90°"
            aria-label="Girar 90 graus"
            className="inline-flex items-center gap-1 px-2 py-1 text-[10px] rounded bg-[#0E1116] border border-[var(--cg-border)] hover:border-white/25"
          >
            <RotateCw className="w-3 h-3" />
            <span className="font-mono">{selectedClip.rotation || 0}°</span>
          </button>
        </div>

        <label className="block space-y-0.5">
          <div className="flex justify-between text-[11px]">
            <span className="text-[var(--cg-ink-muted)]">Zoom</span>
            <span className="font-mono">{Math.round((selectedClip.scale ?? 1) * 100)}%</span>
          </div>
          <input
            type="range"
            min={50}
            max={220}
            value={Math.round((selectedClip.scale ?? 1) * 100)}
            onChange={(e) => updateClip(selectedClip.id, { scale: Number(e.target.value) / 100 })}
            className="w-full accent-[var(--cg-accent)]"
          />
        </label>

        <label className="block space-y-0.5">
          <div className="flex justify-between text-[11px]">
            <span className="text-[var(--cg-ink-muted)]">Opacidade</span>
            <span className="font-mono">{Math.round((selectedClip.opacity ?? 1) * 100)}%</span>
          </div>
          <input
            type="range"
            min={10}
            max={100}
            value={Math.round((selectedClip.opacity ?? 1) * 100)}
            onChange={(e) => updateClip(selectedClip.id, { opacity: Number(e.target.value) / 100 })}
            className="w-full accent-[var(--cg-accent)]"
          />
        </label>
      </div>
    </div>
  ) : (
    <div className="py-10 text-center text-[11px] font-mono text-[var(--cg-ink-muted)]">—</div>
  );

  return (
    <div className="flex-1 flex min-h-0 overflow-hidden bg-[#090C10] select-none relative">
      <input
        ref={fileRef}
        type="file"
        multiple
        accept="video/*,image/*"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) void handleAddFiles(e.target.files);
          e.target.value = '';
        }}
      />

      {/* Main Column: Preview + Transport + Multi-row Timeline */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
        {/* Clean Mode Switch: Edição Ágil | Motion & VFX */}
        <div className="px-3 py-1.5 border-b border-[var(--cg-border)] bg-[#0E1219] flex items-center justify-between gap-2 shrink-0 text-xs">
          <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#161C27] border border-[var(--cg-border)]">
            <button
              type="button"
              onClick={() => setVfxMode(false)}
              className={`px-2.5 py-1 rounded-md font-medium ${
                !vfxMode ? 'bg-[var(--cg-accent)] text-white' : 'text-[var(--cg-ink-muted)] hover:text-white'
              }`}
            >
              Edição &amp; Timeline
            </button>
            <button
              type="button"
              onClick={() => setVfxMode(true)}
              className={`px-2.5 py-1 rounded-md font-medium ${
                vfxMode ? 'bg-[var(--cg-accent)] text-white' : 'text-[var(--cg-ink-muted)] hover:text-white'
              }`}
            >
              Motion &amp; VFX (2.5D / Keyframes)
            </button>
          </div>
          <span className="font-mono text-[10px] text-[var(--cg-ink-muted)] tabular-nums">
            {project.width}×{project.height}
          </span>
        </div>

        {vfxMode ? (
          <VfxMotionPanel
            clipName={selectedClip?.name || project.name}
            aspectRatio={
              project.width === project.height
                ? '1:1'
                : project.height > project.width
                ? '9:16'
                : project.width / project.height > 2
                ? '21:9'
                : '16:9'
            }
            onChangeAspectRatio={(r) => {
              const dims =
                r === '9:16'
                  ? { width: 720, height: 1280 }
                  : r === '1:1'
                  ? { width: 1080, height: 1080 }
                  : r === '21:9'
                  ? { width: 1680, height: 720 }
                  : { width: 1280, height: 720 };
              onUpdate(dims);
              onNotify(`Proporção ajustada para ${r} (${dims.width}×${dims.height}).`);
            }}
            onApplyAutoCaption={(txt) => {
              if (selectedClip) {
                updateClip(selectedClip.id, { caption: txt }, true);
                onNotify('Legenda automática aplicada ao clipe selecionado.');
              } else {
                onUpdate({ filmTitleOverlay: txt });
                onNotify('Legenda global aplicada ao projeto.');
              }
            }}
            onNotify={onNotify}
          />
        ) : (
        <>
        {/* Preview Stage */}
        <div
          onContextMenu={(e) => {
            if (previewClip) openClipContextMenu(e, previewClip);
          }}
          className="flex-1 flex items-center justify-center p-3 sm:p-4 min-h-0 overflow-hidden"
        >
          <div
            className="relative max-w-full max-h-full rounded-xl overflow-hidden border border-white/12 shadow-2xl flex items-center justify-center bg-black"
            style={{
              aspectRatio: `${project.width} / ${project.height}`,
              height: '100%',
              maxHeight: '420px',
            }}
          >
            {!previewClip ? (
              <div className="flex flex-col items-center gap-3 text-[var(--cg-ink-muted)] p-6">
                <Film className="w-7 h-7 opacity-60" />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg bg-[var(--cg-accent)] text-white"
                  >
                    Adicionar mídia
                  </button>
                  <button
                    type="button"
                    onClick={addTitleCard}
                    className="px-3 py-1.5 text-xs rounded-lg bg-[#1B222C] border border-[var(--cg-border)] text-[#EDF2F7]"
                  >
                    Título
                  </button>
                </div>
              </div>
            ) : previewClip.kind === 'title' ? (
              <div
                className="w-full h-full flex items-center justify-center p-6 text-center"
                style={{
                  backgroundColor: previewClip.bgColor || '#141923',
                  ...previewTransitionStyle,
                }}
              >
                <span
                  className="font-editorial font-semibold leading-tight"
                  style={{
                    color: previewClip.textColor || '#F8FAFC',
                    fontSize: `${Math.max(18, Math.round((previewClip.fontSize || 56) * 0.55))}px`,
                  }}
                >
                  {previewClip.text || 'Título'}
                </span>
              </div>
            ) : previewClip.kind === 'image' ? (
              clipUrl ? (
                <img
                  src={clipUrl}
                  alt={previewClip.name}
                  draggable={false}
                  style={previewTransitionStyle}
                  className={`w-full h-full ${previewClip.fit === 'contain' ? 'object-contain' : 'object-cover'}`}
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-xs text-[var(--cg-ink-muted)] bg-[#0E1116]">
                  {previewClip.name}
                </div>
              )
            ) : clipUrl ? (
              <video
                ref={videoRef}
                src={clipUrl}
                playsInline
                style={previewTransitionStyle}
                className={`w-full h-full ${previewClip.fit === 'contain' ? 'object-contain' : 'object-cover'}`}
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-xs text-[var(--cg-ink-muted)] bg-[#0E1116]">
                {previewClip.name}
              </div>
            )}

            {/* Per-clip caption overlay */}
            {previewClip?.caption && (
              <div
                className={`absolute inset-x-4 text-center pointer-events-none ${
                  previewClip.captionPos === 'top'
                    ? 'top-4'
                    : previewClip.captionPos === 'center'
                    ? 'top-1/2 -translate-y-1/2'
                    : 'bottom-10'
                }`}
              >
                <span className="px-2 py-0.5 rounded bg-black/45 text-sm font-semibold text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
                  {previewClip.caption}
                </span>
              </div>
            )}

            {/* Global fixed overlay */}
            {project.filmTitleOverlay && (
              <div className="absolute bottom-3 inset-x-4 text-center pointer-events-none">
                <span className="text-xs font-semibold text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
                  {project.filmTitleOverlay}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Transport & Quick Edit Bar */}
        <div className="px-3 py-2 border-t border-[var(--cg-border)] bg-[var(--cg-surface)] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              title="Adicionar vídeo ou imagem"
              aria-label="Adicionar mídia"
              className="p-2 rounded-lg bg-[#0E1116] border border-[var(--cg-border)] hover:border-[var(--cg-accent)]"
            >
              <ImagePlus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={addTitleCard}
              title="Cartão de título"
              aria-label="Cartão de título"
              className="p-2 rounded-lg bg-[#0E1116] border border-[var(--cg-border)] hover:border-[var(--cg-accent)]"
            >
              <Type className="w-4 h-4" />
            </button>
            <div className="w-px h-5 bg-[var(--cg-border)] mx-0.5" />
            <button
              type="button"
              disabled={!selectedClip}
              onClick={() => splitAtPlayheadOrMid(selectedClip)}
              title="Dividir no cursor (S)"
              aria-label="Dividir clipe"
              className="p-2 rounded-lg text-[var(--cg-ink-muted)] hover:text-white hover:bg-white/[0.05] disabled:opacity-30"
            >
              <Scissors className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={!selectedClip}
              onClick={() => selectedClip && duplicateClip(selectedClip)}
              title="Duplicar (Ctrl+D)"
              aria-label="Duplicar clipe"
              className="hidden sm:inline-flex p-2 rounded-lg text-[var(--cg-ink-muted)] hover:text-white hover:bg-white/[0.05] disabled:opacity-30"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={!selectedClip}
              onClick={() => selectedClip && void removeClip(selectedClip)}
              title="Remover (Del)"
              aria-label="Remover clipe"
              className="p-2 rounded-lg text-[var(--cg-ink-muted)] hover:text-[#FCA5A5] disabled:opacity-30"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
            <div className="hidden sm:block w-px h-5 bg-[var(--cg-border)] mx-0.5" />
            <button
              type="button"
              disabled={history.length === 0}
              onClick={undo}
              title="Desfazer (Ctrl+Z)"
              aria-label="Desfazer"
              className="hidden sm:inline-flex p-1.5 rounded text-[var(--cg-ink-muted)] hover:text-white disabled:opacity-30"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={future.length === 0}
              onClick={redo}
              title="Refazer (Ctrl+Shift+Z)"
              aria-label="Refazer"
              className="hidden sm:inline-flex p-1.5 rounded text-[var(--cg-ink-muted)] hover:text-white disabled:opacity-30"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Center playback controls */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={clips.length === 0}
              onClick={() => {
                setPlaying(false);
                setPlayhead(0);
              }}
              title="Início (Home)"
              aria-label="Ir ao início"
              className="p-1.5 rounded text-[var(--cg-ink-muted)] hover:text-white disabled:opacity-30"
            >
              <SkipBack className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={clips.length === 0}
              onClick={() => setPlaying((v) => !v)}
              title={playing ? 'Pausar (Espaço)' : 'Reproduzir (Espaço)'}
              aria-label={playing ? 'Pausar' : 'Reproduzir'}
              className="w-9 h-9 rounded-xl bg-[var(--cg-accent)] text-white flex items-center justify-center disabled:opacity-40"
            >
              {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </button>
            <button
              type="button"
              disabled={clips.length === 0}
              onClick={() => {
                setPlaying(false);
                setPlayhead(totalDuration);
              }}
              title="Fim (End)"
              aria-label="Ir ao fim"
              className="p-1.5 rounded text-[var(--cg-ink-muted)] hover:text-white disabled:opacity-30"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>
            <span className="ml-1 text-[11px] font-mono tabular-nums text-[var(--cg-ink)]">
              {formatTimecode(playhead)}
              <span className="text-[var(--cg-ink-muted)]"> / {formatTimecode(totalDuration)}</span>
            </span>
          </div>

          {/* Right actions: zoom, fixed caption, mobile inspector, export */}
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={project.filmTitleOverlay || ''}
              onChange={(e) => onUpdate({ filmTitleOverlay: e.target.value })}
              placeholder="Legenda fixa"
              aria-label="Legenda fixa"
              className="hidden xl:block w-32 px-2 py-1 text-xs rounded-lg bg-[#0E1116] border border-[var(--cg-border)]"
            />
            <div className="hidden md:flex items-center gap-0.5 px-1 py-0.5 rounded-lg bg-[#0E1116] border border-[var(--cg-border)]">
              <button
                type="button"
                onClick={() => setPxPerSec((z) => Math.max(24, z - 12))}
                title="Diminuir zoom da timeline"
                aria-label="Diminuir zoom da timeline"
                className="p-1 text-[var(--cg-ink-muted)] hover:text-white"
              >
                <ZoomOut className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => setPxPerSec((z) => Math.min(140, z + 12))}
                title="Aumentar zoom da timeline"
                aria-label="Aumentar zoom da timeline"
                className="p-1 text-[var(--cg-ink-muted)] hover:text-white"
              >
                <ZoomIn className="w-3 h-3" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => setInspectorOpen(true)}
              title="Ajustes do clipe"
              aria-label="Ajustes do clipe"
              className="lg:hidden p-2 rounded-lg bg-[#0E1116] border border-[var(--cg-border)] text-[var(--cg-accent-text)]"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={clips.length === 0 || exportProgress !== null}
              onClick={() => void handleExportWebM()}
              title="Exportar vídeo (.webm)"
              aria-label="Exportar WebM"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)] hover:bg-[var(--cg-accent)] hover:text-white disabled:opacity-40"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{exportProgress !== null ? `${exportProgress}%` : 'WebM'}</span>
            </button>
          </div>
        </div>

        {/* Interactive Scrubbable Multi-Track Timeline */}
        <div
          ref={trackRef}
          onWheel={(e) => {
            if (e.ctrlKey || e.metaKey) {
              e.preventDefault();
              setPxPerSec((z) => Math.max(24, Math.min(140, Math.round(z - e.deltaY * 0.15))));
            }
          }}
          className="h-40 border-t border-[var(--cg-border)] bg-[#0D1016] overflow-x-auto overflow-y-hidden relative shrink-0"
        >
          <div className="relative h-full px-4" style={{ width: `${rulerWidth + 32}px` }}>
            {/* Time Ruler (click/drag to scrub) */}
            <div
              onPointerDown={handleRulerPointerDown}
              onPointerMove={handleRulerPointerMove}
              className="h-7 border-b border-[var(--cg-border)] relative cursor-ew-resize"
              role="slider"
              aria-label="Linha do tempo"
              aria-valuemin={0}
              aria-valuemax={Math.round(totalDuration * 10) / 10}
              aria-valuenow={Math.round(playhead * 10) / 10}
              tabIndex={0}
            >
              {ticks.map((t) => {
                const isMajor = Math.abs(t - Math.round(t)) < 0.01;
                return (
                  <div
                    key={t}
                    style={{ left: `${t * pxPerSec}px` }}
                    className="absolute bottom-0 flex flex-col items-start pointer-events-none"
                  >
                    {isMajor && (
                      <span className="text-[9px] font-mono text-[#64748B] pl-1 leading-none mb-0.5 tabular-nums">
                        {t}s
                      </span>
                    )}
                    <div
                      className={`w-px ${isMajor ? 'h-2.5 bg-[#475569]' : 'h-1.5 bg-[#2A3342]'}`}
                    />
                  </div>
                );
              })}
            </div>

            {/* Video / Media Track */}
            <div className="relative h-16 mt-2.5 flex items-center">
              {spans.map(({ clip: c, start, effectiveDuration }) => {
                const widthPx = Math.max(44, effectiveDuration * pxPerSec);
                const active = selectedClip?.id === c.id;
                const isDrop = dropClipId === c.id && dragClipId !== c.id;
                const kindLabel = c.kind === 'image' ? 'imagem' : c.kind === 'video' ? 'vídeo' : 'título';

                return (
                  <div
                    key={c.id}
                    draggable
                    onDragStart={(e) => {
                      if (trimDragRef.current) {
                        e.preventDefault();
                        return;
                      }
                      setDragClipId(c.id);
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDropClipId(c.id);
                    }}
                    onDragLeave={() => setDropClipId(null)}
                    onDrop={(e) => handleDropClip(e, c.id)}
                    onDragEnd={() => {
                      setDragClipId(null);
                      setDropClipId(null);
                    }}
                    onClick={() => {
                      setSelectedId(c.id);
                      if (!playing && (playhead < start || playhead > start + effectiveDuration)) {
                        setPlayhead(start);
                      }
                    }}
                    onContextMenu={(e) => openClipContextMenu(e, c)}
                    style={{ width: `${widthPx}px` }}
                    className={`relative h-15 rounded-lg border overflow-hidden shrink-0 cursor-pointer transition-colors group mr-0.5 ${
                      isDrop
                        ? 'border-[#38BDF8] ring-2 ring-[#38BDF8]/60'
                        : active
                        ? 'border-[var(--cg-accent)] bg-[#1A2438]'
                        : 'border-[var(--cg-border)] bg-[var(--cg-surface)] hover:border-white/25'
                    }`}
                  >
                    {/* Thumbnail background preview */}
                    {c.thumbUrl && (
                      <div
                        className="absolute inset-0 bg-repeat-x bg-cover opacity-35 pointer-events-none"
                        style={{
                          backgroundImage: `url(${c.thumbUrl})`,
                          backgroundSize: 'auto 100%',
                        }}
                      />
                    )}
                    {c.kind === 'title' && (
                      <div
                        className="absolute inset-0 opacity-45 pointer-events-none"
                        style={{ backgroundColor: c.bgColor || '#141923' }}
                      />
                    )}

                    {/* Left trim drag handle */}
                    <div
                      role="button"
                      tabIndex={-1}
                      aria-label={`Aparar início de ${c.name}`}
                      title="Arrastar para aparar início"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        setSelectedId(c.id);
                        pushHistory(clipsRef.current);
                        trimDragRef.current = {
                          clipId: c.id,
                          edge: 'left',
                          startX: e.clientX,
                          origClip: { ...c },
                        };
                      }}
                      className={`absolute inset-y-0 left-0 w-2 z-10 cursor-ew-resize flex items-center justify-center ${
                        active ? 'bg-[var(--cg-accent)]/80' : 'bg-white/0 group-hover:bg-white/25'
                      }`}
                    >
                      <span className="w-0.5 h-5 rounded bg-white/80 opacity-0 group-hover:opacity-100" />
                    </div>

                    {/* Right trim drag handle */}
                    <div
                      role="button"
                      tabIndex={-1}
                      aria-label={`Aparar fim de ${c.name}`}
                      title="Arrastar para aparar fim"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        setSelectedId(c.id);
                        pushHistory(clipsRef.current);
                        trimDragRef.current = {
                          clipId: c.id,
                          edge: 'right',
                          startX: e.clientX,
                          origClip: { ...c },
                        };
                      }}
                      className={`absolute inset-y-0 right-0 w-2 z-10 cursor-ew-resize flex items-center justify-center ${
                        active ? 'bg-[var(--cg-accent)]/80' : 'bg-white/0 group-hover:bg-white/25'
                      }`}
                    >
                      <span className="w-0.5 h-5 rounded bg-white/80 opacity-0 group-hover:opacity-100" />
                    </div>

                    {/* Clip label & meta */}
                    <div className="relative z-0 h-full px-3 py-1.5 flex flex-col justify-between overflow-hidden pointer-events-none">
                      <div className="flex items-center gap-1 min-w-0">
                        <span className="text-[11px] font-medium leading-tight text-white truncate drop-shadow">
                          {c.kind === 'title' ? c.text || 'Título' : c.name}
                        </span>
                        {c.muted && <VolumeX className="w-2.5 h-2.5 text-[#FCA5A5] shrink-0" />}
                      </div>
                      <span className="text-[10px] font-mono leading-tight text-[#CBD5E1]/85 tabular-nums truncate whitespace-nowrap drop-shadow">
                        {effectiveDuration.toFixed(1)}s · {kindLabel}
                        {c.speed !== 1 ? ` · ${c.speed}×` : ''}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Captions / Subtitle Secondary Track */}
            <div className="relative h-6 mt-2 flex items-center">
              {spans.map(({ clip: c, effectiveDuration }) => {
                const widthPx = Math.max(44, effectiveDuration * pxPerSec);
                return (
                  <div
                    key={`cap_${c.id}`}
                    style={{ width: `${widthPx}px` }}
                    onClick={() => {
                      setSelectedId(c.id);
                      setInspectorOpen(true);
                    }}
                    className={`h-5 mr-0.5 rounded px-1.5 flex items-center overflow-hidden shrink-0 cursor-pointer text-[10px] ${
                      c.caption
                        ? 'bg-[#312E81]/60 border border-[#6366F1]/50 text-[#E0E7FF]'
                        : 'bg-white/[0.02] border border-dashed border-white/[0.06] text-transparent hover:text-[#64748B]'
                    }`}
                  >
                    <span className="truncate">{c.caption || '+ legenda'}</span>
                  </div>
                );
              })}
            </div>

            {/* Vertical Playhead Line bounded cleanly across Ruler & Tracks */}
            <div
              style={{ left: `${16 + playhead * pxPerSec}px` }}
              className="absolute top-0 h-[138px] w-0.5 bg-[#60A5FA] z-20 pointer-events-none rounded-b"
            >
              <div className="w-2.5 h-2.5 -ml-[4px] bg-[#60A5FA] rotate-45 mt-0.5 rounded-[1px]" />
            </div>
          </div>
        </div>
        </>
        )}
      </div>

      {/* Desktop Clip Inspector */}
      <aside className="hidden lg:block w-64 shrink-0 border-l border-[var(--cg-border)] bg-[var(--cg-surface)] overflow-y-auto p-3.5">
        {inspectorBody}
      </aside>

      {/* Mobile / Tablet Slide-up Clip Inspector */}
      {inspectorOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-black/50 flex items-end"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setInspectorOpen(false);
          }}
        >
          <div className="w-full max-h-[75vh] overflow-y-auto bg-[var(--cg-surface)] border-t border-[var(--cg-border)] rounded-t-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">Clipe</span>
              <button type="button" onClick={() => setInspectorOpen(false)} aria-label="Fechar">
                <X className="w-4 h-4" />
              </button>
            </div>
            {inspectorBody}
          </div>
        </div>
      )}
    </div>
  );
}
