import { useRef, useState, type PointerEvent } from 'react';
import {
  Check,
  Code2,
  Copy,
  Download,
  FlipHorizontal2,
  Layers,
  MessageSquare,
  Plus,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type { CharacterAvatar, CharacterAvatarConfig } from '../../types/vault';
import { generateId } from '../../utils/vaultLogic';
import { AvatarSvg } from './AvatarSvg';

interface StageActor {
  id: string;
  avatarId: string;
  name: string;
  config: CharacterAvatarConfig;
  x: number; // % 0..100
  y: number; // % 0..100
  scale: number;
  rotation: number;
  flipX: boolean;
  zIndex: number;
}

interface SpeechBubble {
  id: string;
  kind: 'fala' | 'pensamento' | 'narracao';
  text: string;
  x: number; // %
  y: number; // %
  bgColor: string;
  textColor: string;
  font: 'sans' | 'serif' | 'mono';
}

interface CharacterBio {
  age: string;
  role: string;
  personality: string;
  backstory: string;
}

interface CharacterStudioStageModalProps {
  currentName: string;
  currentConfig: CharacterAvatarConfig;
  avatars: CharacterAvatar[];
  onImportCode: (name: string, config: CharacterAvatarConfig) => void;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

const STAGE_BACKGROUNDS = [
  { id: 'estudo', label: 'Estúdio Neutro', css: 'linear-gradient(180deg, #171D28 0%, #0D1117 100%)' },
  { id: 'crepusculo', label: 'Crepúsculo', css: 'linear-gradient(160deg, #1E1B4B 0%, #4C1D95 45%, #831843 100%)' },
  { id: 'floresta', label: 'Bosque Noturno', css: 'linear-gradient(180deg, #064E3B 0%, #022C22 100%)' },
  { id: 'papel', label: 'Papel Editorial', css: 'linear-gradient(180deg, #F5F0E6 0%, #E7DFCF 100%)' },
  { id: 'palco', label: 'Holofote', css: 'radial-gradient(circle at 50% 30%, #334155 0%, #0F172A 65%, #020617 100%)' },
];

export function CharacterStudioStageModal({
  currentName,
  currentConfig,
  avatars,
  onImportCode,
  onClose,
  onNotify,
}: CharacterStudioStageModalProps) {
  const [subTab, setSubTab] = useState<'palco' | 'ficha' | 'codigo'>('palco');
  const [stageBg, setStageBg] = useState(STAGE_BACKGROUNDS[0].css);
  const [signature, setSignature] = useState('');
  const [actors, setActors] = useState<StageActor[]>(() => [
    {
      id: generateId('act'),
      avatarId: 'current',
      name: currentName || 'Personagem 1',
      config: { ...currentConfig, fullBody: true },
      x: 50,
      y: 55,
      scale: 1,
      rotation: 0,
      flipX: Boolean(currentConfig.flipX),
      zIndex: 1,
    },
  ]);
  const [selectedActorId, setSelectedActorId] = useState<string | null>(() => actors[0]?.id || null);
  const [bubbles, setBubbles] = useState<SpeechBubble[]>([
    {
      id: generateId('bub'),
      kind: 'fala',
      text: 'Olá! Vamos começar a cena.',
      x: 50,
      y: 16,
      bgColor: '#FFFFFF',
      textColor: '#0F172A',
      font: 'sans',
    },
  ]);
  const [selectedBubbleId, setSelectedBubbleId] = useState<string | null>(null);
  const [bio, setBio] = useState<CharacterBio>({
    age: '',
    role: '',
    personality: '',
    backstory: '',
  });
  const [codeInput, setCodeInput] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ kind: 'actor' | 'bubble'; id: string } | null>(null);

  const selectedActor = actors.find((a) => a.id === selectedActorId) || null;
  const selectedBubble = bubbles.find((b) => b.id === selectedBubbleId) || null;

  const encodedCode = (() => {
    try {
      const payload = JSON.stringify({ v: 1, name: currentName, config: currentConfig });
      return `ODIRA-OC::${btoa(unescape(encodeURIComponent(payload)))}`;
    } catch {
      return '';
    }
  })();

  const addActorToStage = (av?: CharacterAvatar) => {
    if (actors.length >= 16) {
      onNotify('Limite máximo de 16 personagens no palco atingido.');
      return;
    }
    const nextIdx = actors.length;
    const actor: StageActor = {
      id: generateId('act'),
      avatarId: av?.id || 'current',
      name: av?.name || currentName || `Personagem ${nextIdx + 1}`,
      config: { ...(av?.config || currentConfig), fullBody: true },
      x: Math.min(88, Math.max(12, 22 + (nextIdx % 5) * 15)),
      y: Math.min(82, Math.max(25, 48 + Math.floor(nextIdx / 5) * 12)),
      scale: 0.95,
      rotation: 0,
      flipX: false,
      zIndex: nextIdx + 1,
    };
    setActors((prev) => [...prev, actor]);
    setSelectedActorId(actor.id);
    setSelectedBubbleId(null);
  };

  const addBubble = (kind: SpeechBubble['kind']) => {
    const b: SpeechBubble = {
      id: generateId('bub'),
      kind,
      text:
        kind === 'fala'
          ? 'Nova fala...'
          : kind === 'pensamento'
            ? 'Pensando em algo...'
            : 'Mais tarde naquela noite...',
      x: 50,
      y: 22,
      bgColor: kind === 'narracao' ? '#1E293B' : '#FFFFFF',
      textColor: kind === 'narracao' ? '#F8FAFC' : '#0F172A',
      font: kind === 'narracao' ? 'serif' : 'sans',
    };
    setBubbles((prev) => [...prev, b]);
    setSelectedBubbleId(b.id);
    setSelectedActorId(null);
  };

  const handleStagePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const nx = Math.max(4, Math.min(96, ((e.clientX - rect.left) / rect.width) * 100));
    const ny = Math.max(6, Math.min(94, ((e.clientY - rect.top) / rect.height) * 100));
    if (dragRef.current.kind === 'actor') {
      const id = dragRef.current.id;
      setActors((prev) => prev.map((a) => (a.id === id ? { ...a, x: nx, y: ny } : a)));
    } else {
      const id = dragRef.current.id;
      setBubbles((prev) => prev.map((b) => (b.id === id ? { ...b, x: nx, y: ny } : b)));
    }
  };

  const handleExportStagePng = async () => {
    const stageEl = stageRef.current;
    if (!stageEl) return;
    const canvas = document.createElement('canvas');
    canvas.width = 1440;
    canvas.height = 810;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background fill
    const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    grad.addColorStop(0, '#171D28');
    grad.addColorStop(1, '#0D1117');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw each actor SVG ordered by zIndex
    const sorted = [...actors].sort((a, b) => a.zIndex - b.zIndex);
    for (const actor of sorted) {
      const svgEl = stageEl.querySelector(`[data-stage-actor="${actor.id}"] svg`) as SVGSVGElement | null;
      if (!svgEl) continue;
      const xml = new XMLSerializer().serializeToString(svgEl);
      const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml;charset=utf-8' }));
      await new Promise<void>((resolve) => {
        const img = new Image();
        img.onload = () => {
          const w = (actor.config.fullBody ? 185 : 260) * actor.scale;
          const h = (actor.config.fullBody ? 370 : 260) * actor.scale;
          const cx = (actor.x / 100) * canvas.width;
          const cy = (actor.y / 100) * canvas.height;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate((actor.rotation * Math.PI) / 180);
          if (actor.flipX) ctx.scale(-1, 1);
          ctx.drawImage(img, -w / 2, -h / 2, w, h);
          ctx.restore();
          URL.revokeObjectURL(url);
          resolve();
        };
        img.onerror = () => {
          URL.revokeObjectURL(url);
          resolve();
        };
        img.src = url;
      });
    }

    // Draw speech/thought/narration bubbles
    for (const b of bubbles) {
      const bx = (b.x / 100) * canvas.width;
      const by = (b.y / 100) * canvas.height;
      ctx.save();
      ctx.font =
        b.font === 'serif'
          ? '600 22px Georgia, serif'
          : b.font === 'mono'
            ? '600 20px monospace'
            : '600 21px sans-serif';
      const padX = 22;
      const textW = Math.min(460, Math.max(140, ctx.measureText(b.text).width + padX * 2));
      const boxH = 56;
      ctx.fillStyle = b.bgColor;
      ctx.strokeStyle = 'rgba(15,23,42,0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(bx - textW / 2, by - boxH / 2, textW, boxH, b.kind === 'narracao' ? 6 : 24);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = b.textColor;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.text.slice(0, 56), bx, by);
      ctx.restore();
    }

    // Optional creator signature watermark
    if (signature.trim()) {
      ctx.save();
      ctx.font = '600 18px sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.68)';
      ctx.textAlign = 'right';
      ctx.fillText(`© ${signature.trim()}`, canvas.width - 28, canvas.height - 24);
      ctx.restore();
    }

    canvas.toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `cena-estudio-${Date.now()}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      onNotify('Cena do Modo Estúdio exportada em PNG!');
    }, 'image/png');
  };

  const handleImportCodeClick = () => {
    try {
      const cleaned = codeInput.trim().replace(/^ODIRA-OC::/, '');
      const decoded = decodeURIComponent(escape(atob(cleaned)));
      const parsed = JSON.parse(decoded);
      if (parsed && parsed.config) {
        onImportCode(parsed.name || 'Personagem Importado', parsed.config);
        onNotify('Código de personagem importado com sucesso!');
        onClose();
        return;
      }
      onNotify('Código inválido.');
    } catch {
      onNotify('Não foi possível decodificar o código do personagem.');
    }
  };

  return (
    <div
      role="dialog"
      aria-label="Modo Estúdio e Códigos do Personagem"
      className="fixed inset-0 z-[120] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="w-full max-w-6xl h-[88vh] rounded-2xl bg-[var(--cg-surface)] border border-[var(--cg-border)] flex flex-col overflow-hidden shadow-2xl">
        {/* Top Bar */}
        <div className="px-4 py-2.5 border-b border-[var(--cg-border)] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[var(--cg-accent-text)]" />
            <span className="text-sm font-semibold">Estúdio de Personagens (até 16 OCs)</span>
            <div className="flex items-center gap-1 ml-2 p-0.5 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)]">
              {(
                [
                  { id: 'palco', label: 'Palco & Balões' },
                  { id: 'ficha', label: 'Ficha Biográfica' },
                  { id: 'codigo', label: 'Códigos de Texto' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSubTab(t.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                    subTab === t.id
                      ? 'bg-[var(--cg-accent)] text-white'
                      : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {subTab === 'palco' && (
              <button
                type="button"
                onClick={() => void handleExportStagePng()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] text-white text-xs font-medium"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Exportar PNG HD</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar Modo Estúdio"
              className="p-1.5 rounded-lg text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-white/[0.06]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        {subTab === 'palco' && (
          <div className="flex-1 min-h-0 grid lg:grid-cols-[1fr_300px] overflow-hidden">
            {/* Interactive 16-OC Stage */}
            <div className="p-4 flex flex-col gap-2 min-h-0 bg-[#080B10]">
              <div
                ref={stageRef}
                onPointerMove={handleStagePointerMove}
                onPointerUp={() => {
                  dragRef.current = null;
                }}
                onPointerLeave={() => {
                  dragRef.current = null;
                }}
                style={{ background: stageBg }}
                className="relative flex-1 rounded-2xl border border-[var(--cg-border)] overflow-hidden select-none"
              >
                {actors.map((actor) => (
                  <div
                    key={actor.id}
                    data-stage-actor={actor.id}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setSelectedActorId(actor.id);
                      setSelectedBubbleId(null);
                      dragRef.current = { kind: 'actor', id: actor.id };
                    }}
                    style={{
                      left: `${actor.x}%`,
                      top: `${actor.y}%`,
                      zIndex: actor.zIndex,
                      transform: `translate(-50%, -50%) scale(${actor.scale}) rotate(${actor.rotation}deg) scaleX(${actor.flipX ? -1 : 1})`,
                    }}
                    className={`absolute w-36 ${actor.config.fullBody ? 'aspect-[1/2]' : 'aspect-square'} cursor-grab active:cursor-grabbing ${
                      selectedActorId === actor.id ? 'ring-2 ring-[var(--cg-accent)] rounded-xl' : ''
                    }`}
                  >
                    <AvatarSvg config={actor.config} name={actor.name} transparent className="w-full h-full pointer-events-none" />
                  </div>
                ))}

                {bubbles.map((b) => (
                  <div
                    key={b.id}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setSelectedBubbleId(b.id);
                      setSelectedActorId(null);
                      dragRef.current = { kind: 'bubble', id: b.id };
                    }}
                    style={{
                      left: `${b.x}%`,
                      top: `${b.y}%`,
                      backgroundColor: b.bgColor,
                      color: b.textColor,
                      zIndex: 50,
                      fontFamily:
                        b.font === 'serif'
                          ? 'Georgia, serif'
                          : b.font === 'mono'
                            ? 'monospace'
                            : 'inherit',
                    }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 px-4 py-2 text-xs font-semibold shadow-lg cursor-grab max-w-[260px] text-center ${
                      b.kind === 'narracao'
                        ? 'rounded-md border border-white/25'
                        : b.kind === 'pensamento'
                          ? 'rounded-full border-2 border-dashed border-slate-400'
                          : 'rounded-2xl border border-slate-300'
                    } ${selectedBubbleId === b.id ? 'ring-2 ring-[var(--cg-accent)]' : ''}`}
                  >
                    {b.text}
                  </div>
                ))}

                {signature.trim() && (
                  <div className="absolute bottom-3 right-4 text-xs text-white/60 font-medium pointer-events-none">
                    © {signature.trim()}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between text-[11px] text-[var(--cg-ink-muted)]">
                <span>Personagens no palco: {actors.length}/16 · Arraste livremente personagens e balões</span>
                <div className="flex items-center gap-1.5">
                  {STAGE_BACKGROUNDS.map((bg) => (
                    <button
                      key={bg.id}
                      type="button"
                      onClick={() => setStageBg(bg.css)}
                      className="px-2 py-0.5 rounded border border-[var(--cg-border)] hover:border-[var(--cg-accent)]"
                    >
                      {bg.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Controls */}
            <aside className="border-l border-[var(--cg-border)] p-3.5 overflow-y-auto space-y-4 text-xs">
              <div className="space-y-2">
                <div className="font-semibold flex items-center justify-between">
                  <span>Adicionar ao Palco</span>
                  <span className="text-[10px] text-[var(--cg-ink-muted)]">{actors.length}/16</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => addActorToStage()}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)] font-medium"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Atual ({currentName || 'OC'})</span>
                  </button>
                  {avatars.slice(0, 6).map((av) => (
                    <button
                      key={av.id}
                      type="button"
                      onClick={() => addActorToStage(av)}
                      className="px-2 py-1 rounded-lg border border-[var(--cg-border)] hover:border-[var(--cg-accent)] truncate max-w-[120px]"
                    >
                      + {av.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-[var(--cg-border)]">
                <div className="font-semibold flex items-center gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Balões de Diálogo</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => addBubble('fala')}
                    className="py-1.5 rounded-lg border border-[var(--cg-border)] hover:border-[var(--cg-accent)]"
                  >
                    + Fala
                  </button>
                  <button
                    type="button"
                    onClick={() => addBubble('pensamento')}
                    className="py-1.5 rounded-lg border border-[var(--cg-border)] hover:border-[var(--cg-accent)]"
                  >
                    + Pensar
                  </button>
                  <button
                    type="button"
                    onClick={() => addBubble('narracao')}
                    className="py-1.5 rounded-lg border border-[var(--cg-border)] hover:border-[var(--cg-accent)]"
                  >
                    + Narrar
                  </button>
                </div>
              </div>

              {selectedActor && (
                <div className="space-y-2.5 pt-2 border-t border-[var(--cg-border)]">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold truncate">{selectedActor.name}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setActors((p) => p.filter((a) => a.id !== selectedActor.id));
                        setSelectedActorId(null);
                      }}
                      className="text-rose-400 hover:text-rose-300"
                      title="Remover do palco"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <label className="block space-y-1">
                    <span className="flex justify-between text-[11px] text-[var(--cg-ink-muted)]">
                      <span>Escala</span>
                      <span className="tabular-nums">{Math.round(selectedActor.scale * 100)}%</span>
                    </span>
                    <input
                      type="range"
                      min={0.4}
                      max={1.8}
                      step={0.05}
                      value={selectedActor.scale}
                      onChange={(e) =>
                        setActors((p) =>
                          p.map((a) =>
                            a.id === selectedActor.id ? { ...a, scale: Number(e.target.value) } : a
                          )
                        )
                      }
                      className="w-full accent-[var(--cg-accent)]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="flex justify-between text-[11px] text-[var(--cg-ink-muted)]">
                      <span>Rotação</span>
                      <span className="tabular-nums">{selectedActor.rotation}°</span>
                    </span>
                    <input
                      type="range"
                      min={-180}
                      max={180}
                      value={selectedActor.rotation}
                      onChange={(e) =>
                        setActors((p) =>
                          p.map((a) =>
                            a.id === selectedActor.id
                              ? { ...a, rotation: Number(e.target.value) }
                              : a
                          )
                        )
                      }
                      className="w-full accent-[var(--cg-accent)]"
                    />
                  </label>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setActors((p) =>
                          p.map((a) =>
                            a.id === selectedActor.id ? { ...a, flipX: !a.flipX } : a
                          )
                        )
                      }
                      className="flex-1 py-1.5 rounded-lg border border-[var(--cg-border)] inline-flex items-center justify-center gap-1"
                    >
                      <FlipHorizontal2 className="w-3.5 h-3.5" />
                      <span>Espelhar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setActors((p) =>
                          p.map((a) =>
                            a.id === selectedActor.id ? { ...a, zIndex: a.zIndex + 1 } : a
                          )
                        )
                      }
                      className="flex-1 py-1.5 rounded-lg border border-[var(--cg-border)] inline-flex items-center justify-center gap-1"
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>Frente</span>
                    </button>
                  </div>
                </div>
              )}

              {selectedBubble && (
                <div className="space-y-2.5 pt-2 border-t border-[var(--cg-border)]">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">Editar Balão ({selectedBubble.kind})</span>
                    <button
                      type="button"
                      onClick={() => {
                        setBubbles((p) => p.filter((b) => b.id !== selectedBubble.id));
                        setSelectedBubbleId(null);
                      }}
                      className="text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={selectedBubble.text}
                    onChange={(e) =>
                      setBubbles((p) =>
                        p.map((b) => (b.id === selectedBubble.id ? { ...b, text: e.target.value } : b))
                      )
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-xs"
                  />
                  <div className="grid grid-cols-3 gap-1.5">
                    <input
                      type="color"
                      aria-label="Fundo do balão"
                      value={selectedBubble.bgColor}
                      onChange={(e) =>
                        setBubbles((p) =>
                          p.map((b) =>
                            b.id === selectedBubble.id ? { ...b, bgColor: e.target.value } : b
                          )
                        )
                      }
                      className="w-full h-7 rounded border border-[var(--cg-border)]"
                    />
                    <input
                      type="color"
                      aria-label="Cor do texto"
                      value={selectedBubble.textColor}
                      onChange={(e) =>
                        setBubbles((p) =>
                          p.map((b) =>
                            b.id === selectedBubble.id ? { ...b, textColor: e.target.value } : b
                          )
                        )
                      }
                      className="w-full h-7 rounded border border-[var(--cg-border)]"
                    />
                    <select
                      value={selectedBubble.font}
                      onChange={(e) =>
                        setBubbles((p) =>
                          p.map((b) =>
                            b.id === selectedBubble.id
                              ? { ...b, font: e.target.value as SpeechBubble['font'] }
                              : b
                          )
                        )
                      }
                      className="px-1.5 py-1 rounded bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[11px]"
                    >
                      <option value="sans">Sans</option>
                      <option value="serif">Serif</option>
                      <option value="mono">Mono</option>
                    </select>
                  </div>
                </div>
              )}

              <div className="space-y-1.5 pt-2 border-t border-[var(--cg-border)]">
                <label className="block text-[11px] text-[var(--cg-ink-muted)]">
                  Selo / Assinatura do Criador (opcional)
                </label>
                <input
                  type="text"
                  value={signature}
                  onChange={(e) => setSignature(e.target.value)}
                  placeholder="@seu_nome"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-xs"
                />
              </div>
            </aside>
          </div>
        )}

        {subTab === 'ficha' && (
          <div className="flex-1 p-6 overflow-y-auto max-w-2xl mx-auto w-full space-y-4">
            <h3 className="font-editorial text-lg font-semibold">Ficha Biográfica — {currentName || 'Sem nome'}</h3>
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="space-y-1 text-xs">
                <span className="text-[var(--cg-ink-muted)]">Idade / Espécie</span>
                <input
                  type="text"
                  value={bio.age}
                  onChange={(e) => setBio((p) => ({ ...p, age: e.target.value }))}
                  placeholder="Ex.: 22 anos · Humano"
                  className="w-full px-3 py-2 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)]"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-[var(--cg-ink-muted)]">Papel / Ocupação</span>
                <input
                  type="text"
                  value={bio.role}
                  onChange={(e) => setBio((p) => ({ ...p, role: e.target.value }))}
                  placeholder="Ex.: Cartógrafo Imperial"
                  className="w-full px-3 py-2 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)]"
                />
              </label>
            </div>
            <label className="block space-y-1 text-xs">
              <span className="text-[var(--cg-ink-muted)]">Personalidade & Traços</span>
              <textarea
                rows={3}
                value={bio.personality}
                onChange={(e) => setBio((p) => ({ ...p, personality: e.target.value }))}
                placeholder="Descreva temperamento, medos, hábitos..."
                className="w-full px-3 py-2 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)]"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-[var(--cg-ink-muted)]">História & Origem</span>
              <textarea
                rows={5}
                value={bio.backstory}
                onChange={(e) => setBio((p) => ({ ...p, backstory: e.target.value }))}
                placeholder="Registre o passado e objetivos deste OC..."
                className="w-full px-3 py-2 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)]"
              />
            </label>
          </div>
        )}

        {subTab === 'codigo' && (
          <div className="flex-1 p-6 overflow-y-auto max-w-2xl mx-auto w-full space-y-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold flex items-center gap-1.5">
                  <Code2 className="w-4 h-4 text-[var(--cg-accent-text)]" />
                  Código Offline do Personagem (Compartilhe em texto)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(encodedCode);
                    setCopiedCode(true);
                    setTimeout(() => setCopiedCode(false), 1800);
                    onNotify('Código copiado!');
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--cg-accent)] text-white text-xs"
                >
                  {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedCode ? 'Copiado' : 'Copiar código'}</span>
                </button>
              </div>
              <textarea
                readOnly
                rows={4}
                value={encodedCode}
                className="w-full px-3 py-2 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] font-mono text-[11px] text-[var(--cg-ink-muted)]"
              />
            </div>

            <div className="space-y-2 pt-3 border-t border-[var(--cg-border)]">
              <span className="text-xs font-semibold block">Importar Personagem por Código</span>
              <textarea
                rows={3}
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                placeholder="Cole um código ODIRA-OC::... aqui"
                className="w-full px-3 py-2 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] font-mono text-[11px]"
              />
              <button
                type="button"
                onClick={handleImportCodeClick}
                className="px-4 py-2 rounded-lg bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] text-white text-xs font-medium"
              >
                Importar Código
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
