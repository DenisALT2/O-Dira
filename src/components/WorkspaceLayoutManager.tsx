import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import {
  BookOpen,
  Columns2,
  Dices,
  Disc3,
  GripHorizontal,
  Minus,
  Pause,
  Pin,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Timer,
  Volume2,
  X,
} from 'lucide-react';
import type { VaultNote, WorldBibleEntry } from '../types/vault';
import { useGlobalAudio } from '../contexts/GlobalAudioContext';
import { AccessibleTooltip } from './ui';
import { ModuleErrorBoundary } from './ModuleErrorBoundary';
import { playUiSound } from '../services/uiSoundService';

export type SplitPanePresetId =
  | 'wordcraft'
  | 'worldbuilding'
  | 'rpg'
  | 'musico'
  | 'visual'
  | 'studio3d'
  | 'story_arg'
  | 'chat';

export interface SplitPaneOption {
  id: SplitPanePresetId;
  label: string;
  shortLabel: string;
}

export const SPLIT_PANE_OPTIONS: SplitPaneOption[] = [
  { id: 'wordcraft', label: 'WordCraft (Documentos)', shortLabel: 'WordCraft' },
  { id: 'worldbuilding', label: 'Bíblia do Universo', shortLabel: 'Bíblia' },
  { id: 'rpg', label: 'Mesa RPG', shortLabel: 'Mesa RPG' },
  { id: 'musico', label: 'Estúdio Músico', shortLabel: 'Músico' },
  { id: 'visual', label: 'Visual / Galeria', shortLabel: 'Visual' },
  { id: 'studio3d', label: 'Estúdio 3D', shortLabel: 'Estúdio 3D' },
  { id: 'story_arg', label: 'História Interativa & ARG', shortLabel: 'Story/ARG' },
  { id: 'chat', label: 'Chat Global', shortLabel: 'Chat' },
];

export type PipWidgetKind = 'vitrola' | 'dice' | 'pomodoro' | 'reference';

export interface FloatingPipWindow {
  id: PipWidgetKind;
  title: string;
  x: number;
  y: number;
  zIndex: number;
  minimized: boolean;
}

export interface SplitViewContainerProps {
  splitEnabled: boolean;
  secondaryPreset: SplitPanePresetId;
  onChangeSecondaryPreset: (preset: SplitPanePresetId) => void;
  onCloseSplit: () => void;
  primaryPane: ReactNode;
  secondaryPane: ReactNode;
}

export function SplitViewContainer({
  splitEnabled,
  secondaryPreset,
  onChangeSecondaryPreset,
  onCloseSplit,
  primaryPane,
  secondaryPane,
}: SplitViewContainerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [ratio, setRatio] = useState<number>(52);
  const draggingRef = useRef(false);

  const handleDividerPointerDown = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    draggingRef.current = true;
    (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
  }, []);

  const handleDividerPointerMove = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = ((e.clientX - rect.left) / rect.width) * 100;
    setRatio(Math.max(24, Math.min(76, pct)));
  }, []);

  const handleDividerPointerUp = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    try {
      (e.currentTarget as HTMLDivElement).releasePointerCapture(e.pointerId);
    } catch {
      // ignore if already released
    }
  }, []);

  if (!splitEnabled) {
    return <div className="h-full w-full overflow-hidden">{primaryPane}</div>;
  }

  return (
    <div ref={containerRef} className="h-full w-full flex overflow-hidden relative">
      <div
        className="h-full min-w-0 overflow-hidden"
        style={{ width: `${ratio}%` }}
      >
        <ModuleErrorBoundary
          moduleName="Painel Principal"
          layer="module"
          resetKeys={[splitEnabled, secondaryPreset]}
        >
          {primaryPane}
        </ModuleErrorBoundary>
      </div>

      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Redimensionar divisão de tela"
        aria-valuenow={Math.round(ratio)}
        aria-valuemin={24}
        aria-valuemax={76}
        tabIndex={0}
        onPointerDown={handleDividerPointerDown}
        onPointerMove={handleDividerPointerMove}
        onPointerUp={handleDividerPointerUp}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') setRatio((r) => Math.max(24, r - 3));
          if (e.key === 'ArrowRight') setRatio((r) => Math.min(76, r + 3));
        }}
        className="w-1.5 shrink-0 cursor-col-resize bg-[var(--cg-border)] hover:bg-[var(--cg-accent)]/70 active:bg-[var(--cg-accent)] transition-colors flex items-center justify-center group select-none"
      >
        <div className="w-0.5 h-8 rounded-full bg-[var(--cg-ink-muted)]/40 group-hover:bg-white/80" />
      </div>

      <div
        className="h-full min-w-0 flex-1 flex flex-col overflow-hidden bg-[var(--cg-bg)]/95 border-l border-[var(--cg-border)]"
      >
        <div className="h-8 shrink-0 px-2 border-b border-[var(--cg-border)] bg-[var(--cg-surface)]/95 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <Columns2 className="w-3.5 h-3.5 text-[var(--cg-accent)] shrink-0" />
            <select
              aria-label="Selecionar módulo do painel secundário"
              value={secondaryPreset}
              onChange={(e) => {
                playUiSound('click');
                onChangeSecondaryPreset(e.target.value as SplitPanePresetId);
              }}
              className="bg-[var(--cg-bg)] border border-[var(--cg-border)] rounded-md px-2 py-0.5 text-[11px] font-medium text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
            >
              {SPLIT_PANE_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <AccessibleTooltip content="Fechar Split-View" side="bottom">
            <button
              type="button"
              onClick={() => {
                playUiSound('click');
                onCloseSplit();
              }}
              aria-label="Fechar Split-View"
              className="p-1 rounded-md text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-white/[0.06]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </AccessibleTooltip>
        </div>

        <div className="flex-1 min-h-0 overflow-hidden">
          <ModuleErrorBoundary
            moduleName={`Painel Split (${secondaryPreset})`}
            layer="module"
            compact
            resetKeys={[secondaryPreset]}
          >
            {secondaryPane}
          </ModuleErrorBoundary>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * FLOATING PiP WINDOWS (Vitrola, Rolador de Dados, Pomodoro, Card Referência)
 * ============================================================================ */

function playPomodoroChime(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.14;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.14, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.48);
    });
  } catch {
    // ignore Web Audio block
  }
}

function rollDiceExpression(expr: string): { total: number; detail: string } | null {
  const cleaned = expr.trim().toLowerCase().replace(/\s+/g, '');
  const match = /^(\d*)d(\d+)([+-]\d+)?$/.exec(cleaned);
  if (!match) return null;
  const count = Math.max(1, Math.min(30, parseInt(match[1] || '1', 10)));
  const sides = Math.max(2, Math.min(1000, parseInt(match[2], 10)));
  const mod = match[3] ? parseInt(match[3], 10) : 0;
  const rolls: number[] = [];
  for (let i = 0; i < count; i++) {
    rolls.push(Math.floor(Math.random() * sides) + 1);
  }
  const sum = rolls.reduce((a, b) => a + b, 0) + mod;
  const modStr = mod === 0 ? '' : mod > 0 ? `+${mod}` : `${mod}`;
  return {
    total: sum,
    detail: `${count}d${sides}${modStr} [${rolls.join(', ')}]`,
  };
}

function VitrolaPipBody() {
  const audio = useGlobalAudio();
  const trackName = audio.currentTrack?.title || audio.spotifySnap.trackName || 'Nenhuma faixa';
  const albumName = audio.activeAlbum?.title || audio.spotifySnap.artistName || 'Vitrola O-DIRÃ';
  const pct =
    audio.durationSec > 0 ? Math.min(100, (audio.currentTimeSec / audio.durationSec) * 100) : 0;

  return (
    <div className="p-2.5 space-y-2.5">
      <div className="flex items-center gap-2.5">
        <div
          className={`w-11 h-11 rounded-full shrink-0 flex items-center justify-center border border-[var(--cg-border)] bg-zinc-950 ${
            audio.isPlaying ? 'animate-spin' : ''
          }`}
          style={{ animationDuration: '4s' }}
        >
          <svg viewBox="0 0 40 40" className="w-10 h-10" aria-hidden="true">
            <circle cx="20" cy="20" r="18" fill="#111318" stroke="#2d3240" strokeWidth="1" />
            <circle cx="20" cy="20" r="13" fill="none" stroke="#272c38" strokeWidth="0.8" />
            <circle cx="20" cy="20" r="9" fill="none" stroke="#272c38" strokeWidth="0.8" />
            <circle cx="20" cy="20" r="5.5" fill="var(--cg-accent)" />
            <circle cx="20" cy="20" r="1.8" fill="#0d0f14" />
          </svg>
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-xs font-semibold text-[var(--cg-ink)] truncate">{trackName}</div>
          <div className="text-[10px] text-[var(--cg-ink-muted)] truncate">{albumName}</div>
        </div>
      </div>

      <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
        <div
          className="h-full bg-[var(--cg-accent)] transition-all"
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => void audio.playPrev()}
            aria-label="Faixa anterior"
            className="p-1.5 rounded-lg hover:bg-white/10 text-[var(--cg-ink)]"
          >
            <SkipBack className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => void audio.togglePlayPause()}
            aria-label={audio.isPlaying ? 'Pausar' : 'Tocar'}
            className="p-1.5 rounded-lg bg-[var(--cg-accent)] text-white hover:opacity-90"
          >
            {audio.isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => void audio.playNext()}
            aria-label="Próxima faixa"
            className="p-1.5 rounded-lg hover:bg-white/10 text-[var(--cg-ink)]"
          >
            <SkipForward className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-1.5 w-24">
          <Volume2 className="w-3 h-3 text-[var(--cg-ink-muted)] shrink-0" />
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={audio.volume}
            aria-label="Volume da Vitrola"
            onChange={(e) => audio.setVolume(parseFloat(e.target.value))}
            className="w-full accent-[var(--cg-accent)]"
          />
        </div>
      </div>
    </div>
  );
}

function DicePipBody() {
  const [expr, setExpr] = useState('1d20');
  const [history, setHistory] = useState<Array<{ id: number; total: number; detail: string }>>([]);

  const doRoll = useCallback((formula: string) => {
    const res = rollDiceExpression(formula);
    if (!res) return;
    playUiSound('click');
    setHistory((prev) => [{ id: Date.now() + Math.random(), ...res }, ...prev].slice(0, 6));
  }, []);

  const quickDice = ['1d4', '1d6', '1d8', '1d10', '1d12', '1d20', '1d100'];

  return (
    <div className="p-2.5 space-y-2">
      <div className="flex flex-wrap gap-1">
        {quickDice.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => doRoll(d)}
            className="px-2 py-1 rounded-md text-[10px] font-mono font-semibold bg-white/[0.06] hover:bg-[var(--cg-accent)]/25 text-[var(--cg-ink)] border border-[var(--cg-border)] transition"
          >
            {d.replace('1', '')}
          </button>
        ))}
      </div>

      <form
        className="flex gap-1"
        onSubmit={(e) => {
          e.preventDefault();
          doRoll(expr);
        }}
      >
        <input
          type="text"
          value={expr}
          onChange={(e) => setExpr(e.target.value)}
          placeholder="2d6+3"
          aria-label="Fórmula de dados"
          className="flex-1 min-w-0 px-2 py-1 rounded-md bg-[var(--cg-bg)] border border-[var(--cg-border)] text-xs font-mono text-[var(--cg-ink)]"
        />
        <button
          type="submit"
          className="px-2.5 py-1 rounded-md bg-[var(--cg-accent)] text-white text-xs font-semibold hover:opacity-90"
        >
          Rolar
        </button>
      </form>

      <div className="space-y-1 max-h-32 overflow-y-auto">
        {history.length === 0 ? (
          <div className="text-[11px] text-[var(--cg-ink-muted)] text-center py-2">
            Clique em um dado para rolar
          </div>
        ) : (
          history.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between px-2 py-1 rounded bg-white/[0.04] text-[11px]"
            >
              <span className="font-mono text-[var(--cg-ink-muted)] truncate">{item.detail}</span>
              <span className="font-mono font-bold text-[var(--cg-accent)] ml-2">{item.total}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function PomodoroPipBody() {
  const [presetMin, setPresetMin] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          playPomodoroChime();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="p-2.5 space-y-2.5 text-center">
      <div className="flex justify-center gap-1">
        {[25, 15, 5].map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => {
              setRunning(false);
              setPresetMin(m);
              setSecondsLeft(m * 60);
            }}
            className={`px-2 py-0.5 rounded text-[10px] font-semibold border transition ${
              presetMin === m
                ? 'bg-[var(--cg-accent)] text-white border-[var(--cg-accent)]'
                : 'border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
            }`}
          >
            {m}m
          </button>
        ))}
      </div>

      <div className="text-2xl font-mono font-bold tracking-wider text-[var(--cg-ink)]">
        {mins}:{secs}
      </div>

      <div className="flex justify-center gap-1.5">
        <button
          type="button"
          onClick={() => setRunning((r) => !r)}
          className="px-3 py-1 rounded-md bg-[var(--cg-accent)] text-white text-xs font-semibold flex items-center gap-1"
        >
          {running ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
          {running ? 'Pausar' : 'Focar'}
        </button>
        <button
          type="button"
          onClick={() => {
            setRunning(false);
            setSecondsLeft(presetMin * 60);
          }}
          aria-label="Reiniciar Pomodoro"
          className="p-1.5 rounded-md border border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

function ReferencePipBody({
  notes,
  bibleEntries,
}: {
  notes: VaultNote[];
  bibleEntries: WorldBibleEntry[];
}) {
  const [selectedId, setSelectedId] = useState<string>('scratch');
  const [scratch, setScratch] = useState<string>(() => {
    try {
      return localStorage.getItem('odira_pip_scratch') || '';
    } catch {
      return '';
    }
  });

  const options = useMemo(() => {
    const list: Array<{ id: string; label: string; body: string }> = [
      { id: 'scratch', label: 'Rascunho Rápido', body: '' },
    ];
    for (const n of notes.slice(0, 20)) {
      const body = n.blocks?.map((blk) => blk.content).filter(Boolean).join('\n\n') || n.summary || '';
      list.push({ id: `note:${n.id}`, label: `Nota: ${n.title}`, body });
    }
    for (const b of bibleEntries.slice(0, 20)) {
      list.push({
        id: `bible:${b.id}`,
        label: `Bíblia: ${b.title}`,
        body: b.summary || b.lore || '',
      });
    }
    return list;
  }, [notes, bibleEntries]);

  const current = options.find((o) => o.id === selectedId) || options[0];

  return (
    <div className="p-2.5 space-y-2">
      <select
        aria-label="Selecionar card de referência"
        value={selectedId}
        onChange={(e) => setSelectedId(e.target.value)}
        className="w-full bg-[var(--cg-bg)] border border-[var(--cg-border)] rounded-md px-2 py-1 text-[11px] text-[var(--cg-ink)]"
      >
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>

      {selectedId === 'scratch' ? (
        <textarea
          value={scratch}
          onChange={(e) => {
            setScratch(e.target.value);
            try {
              localStorage.setItem('odira_pip_scratch', e.target.value);
            } catch {
              // ignore quota
            }
          }}
          rows={5}
          placeholder="Anote referências rápidas aqui..."
          className="w-full resize-none rounded-md bg-[var(--cg-bg)] border border-[var(--cg-border)] p-2 text-xs text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
        />
      ) : (
        <div className="max-h-36 overflow-y-auto rounded-md bg-[var(--cg-bg)]/80 border border-[var(--cg-border)] p-2 text-xs text-[var(--cg-ink-muted)] whitespace-pre-wrap">
          {current?.body || 'Sem conteúdo.'}
        </div>
      )}
    </div>
  );
}

export interface FloatingPipLayerProps {
  windows: FloatingPipWindow[];
  notes: VaultNote[];
  bibleEntries: WorldBibleEntry[];
  onMove: (id: PipWidgetKind, x: number, y: number) => void;
  onFocus: (id: PipWidgetKind) => void;
  onToggleMinimize: (id: PipWidgetKind) => void;
  onClose: (id: PipWidgetKind) => void;
}

export function FloatingPipLayer({
  windows,
  notes,
  bibleEntries,
  onMove,
  onFocus,
  onToggleMinimize,
  onClose,
}: FloatingPipLayerProps) {
  const dragStateRef = useRef<{
    id: PipWidgetKind;
    offsetX: number;
    offsetY: number;
  } | null>(null);

  const handleHeaderPointerDown = useCallback(
    (win: FloatingPipWindow, e: ReactPointerEvent<HTMLDivElement>) => {
      e.preventDefault();
      onFocus(win.id);
      dragStateRef.current = {
        id: win.id,
        offsetX: e.clientX - win.x,
        offsetY: e.clientY - win.y,
      };
      (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
    },
    [onFocus]
  );

  const handleHeaderPointerMove = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      const ds = dragStateRef.current;
      if (!ds) return;
      const nextX = Math.max(8, Math.min(window.innerWidth - 260, e.clientX - ds.offsetX));
      const nextY = Math.max(40, Math.min(window.innerHeight - 60, e.clientY - ds.offsetY));
      onMove(ds.id, nextX, nextY);
    },
    [onMove]
  );

  const handleHeaderPointerUp = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current) return;
    dragStateRef.current = null;
    try {
      (e.currentTarget as HTMLDivElement).releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  }, []);

  if (windows.length === 0) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
      {windows.map((win) => (
        <div
          key={win.id}
          onPointerDown={() => onFocus(win.id)}
          style={{
            left: `${win.x}px`,
            top: `${win.y}px`,
            zIndex: win.zIndex,
          }}
          className="pointer-events-auto fixed w-64 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/95 backdrop-blur-md shadow-2xl overflow-hidden"
        >
          <div
            onPointerDown={(e) => handleHeaderPointerDown(win, e)}
            onPointerMove={handleHeaderPointerMove}
            onPointerUp={handleHeaderPointerUp}
            className="h-7 px-2 border-b border-[var(--cg-border)] bg-white/[0.04] flex items-center justify-between cursor-grab active:cursor-grabbing select-none"
          >
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--cg-ink)]">
              <GripHorizontal className="w-3 h-3 text-[var(--cg-ink-muted)]" />
              {win.id === 'vitrola' && <Disc3 className="w-3 h-3 text-[var(--cg-accent)]" />}
              {win.id === 'dice' && <Dices className="w-3 h-3 text-[var(--cg-accent)]" />}
              {win.id === 'pomodoro' && <Timer className="w-3 h-3 text-[var(--cg-accent)]" />}
              {win.id === 'reference' && <BookOpen className="w-3 h-3 text-[var(--cg-accent)]" />}
              <span>{win.title}</span>
            </div>
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => onToggleMinimize(win.id)}
                aria-label="Minimizar janela flutuante"
                className="p-0.5 rounded hover:bg-white/10 text-[var(--cg-ink-muted)]"
              >
                <Minus className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => onClose(win.id)}
                aria-label="Fechar janela flutuante"
                className="p-0.5 rounded hover:bg-white/10 text-[var(--cg-ink-muted)] hover:text-rose-400"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          </div>

          {!win.minimized && (
            <div>
              <ModuleErrorBoundary
                moduleName={win.title}
                layer="widget"
                compact
                resetKeys={[win.id]}
              >
                {win.id === 'vitrola' && <VitrolaPipBody />}
                {win.id === 'dice' && <DicePipBody />}
                {win.id === 'pomodoro' && <PomodoroPipBody />}
                {win.id === 'reference' && (
                  <ReferencePipBody notes={notes} bibleEntries={bibleEntries} />
                )}
              </ModuleErrorBoundary>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

export interface WorkspaceToolbarControlsProps {
  splitEnabled: boolean;
  onToggleSplit: () => void;
  openPips: PipWidgetKind[];
  onTogglePip: (kind: PipWidgetKind) => void;
}

export function WorkspaceToolbarControls({
  splitEnabled,
  onToggleSplit,
  openPips,
  onTogglePip,
}: WorkspaceToolbarControlsProps) {
  const [pipMenuOpen, setPipMenuOpen] = useState(false);

  const pipItems: Array<{ kind: PipWidgetKind; label: string; icon: ReactNode }> = [
    { kind: 'vitrola', label: 'Vitrola PiP', icon: <Disc3 className="w-3.5 h-3.5" /> },
    { kind: 'dice', label: 'Rolador de Dados', icon: <Dices className="w-3.5 h-3.5" /> },
    { kind: 'pomodoro', label: 'Timer Pomodoro', icon: <Timer className="w-3.5 h-3.5" /> },
    { kind: 'reference', label: 'Card de Referência', icon: <BookOpen className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="flex items-center gap-1 relative">
      <AccessibleTooltip
        content={splitEnabled ? 'Desativar Divisão de Tela (Split-View)' : 'Dividir Tela (Split-View)'}
        side="bottom"
      >
        <button
          type="button"
          onClick={() => {
            playUiSound('click');
            onToggleSplit();
          }}
          aria-pressed={splitEnabled}
          className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] transition ${
            splitEnabled
              ? 'bg-[var(--cg-accent)]/20 text-[var(--cg-accent)] border border-[var(--cg-accent)]/40'
              : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-white/[0.06]'
          }`}
        >
          <Columns2 className="w-3.5 h-3.5" />
          <span className="hidden md:inline">Dividir Tela</span>
        </button>
      </AccessibleTooltip>

      <div className="relative">
        <AccessibleTooltip content="Janelas Flutuantes (PiP Interno)" side="bottom">
          <button
            type="button"
            onClick={() => {
              playUiSound('click');
              setPipMenuOpen((v) => !v);
            }}
            aria-expanded={pipMenuOpen}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] transition ${
              openPips.length > 0
                ? 'bg-[var(--cg-accent)]/15 text-[var(--cg-accent)]'
                : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-white/[0.06]'
            }`}
          >
            <Pin className="w-3.5 h-3.5" />
            <span className="hidden md:inline">PiP</span>
            {openPips.length > 0 && (
              <span className="px-1 rounded-full bg-[var(--cg-accent)] text-white text-[9px] font-bold">
                {openPips.length}
              </span>
            )}
          </button>
        </AccessibleTooltip>

        {pipMenuOpen && (
          <div className="absolute right-0 mt-1.5 w-48 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] shadow-xl p-1 z-50">
            {pipItems.map((item) => {
              const active = openPips.includes(item.kind);
              return (
                <button
                  key={item.kind}
                  type="button"
                  onClick={() => {
                    playUiSound('click');
                    onTogglePip(item.kind);
                    setPipMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition ${
                    active
                      ? 'bg-[var(--cg-accent)]/20 text-[var(--cg-accent)] font-semibold'
                      : 'text-[var(--cg-ink)] hover:bg-white/[0.06]'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    {item.icon}
                    {item.label}
                  </span>
                  {active && <span className="text-[10px]">●</span>}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
