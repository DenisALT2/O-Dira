import { useCallback, useMemo, useRef, useState } from 'react';
import {
  Coins,
  Droplets,
  Flame,
  FlaskConical,
  Hammer,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import { AccessibleTooltip } from '../../../components/ui';

export interface AlchemyGamePanelProps {
  potionsBrewed: number;
  onBrewPotion: (effectName: string, totalBrewed: number) => void;
  onNotify?: (msg: string) => void;
}

type PotionEffectId = 'cura' | 'fogo' | 'invisibilidade' | 'clarividencia' | 'entropia';

interface EffectNode {
  id: PotionEffectId;
  name: string;
  color: string;
  emoji: string;
  x: number; // -100..100
  y: number; // -100..100
}

interface IngredientDef {
  id: string;
  name: string;
  emoji: string;
  color: string;
  dx: number;
  dy: number;
  cost: number;
}

interface CustomerOrder {
  id: string;
  customer: string;
  avatar: string;
  requestText: string;
  effectId: PotionEffectId;
  reward: number;
}

const EFFECT_NODES: EffectNode[] = [
  { id: 'cura', name: 'Cura', color: '#22C55E', emoji: '💚', x: 52, y: -45 },
  { id: 'fogo', name: 'Fogo', color: '#EF4444', emoji: '🔥', x: -58, y: -38 },
  { id: 'invisibilidade', name: 'Invisibilidade', color: '#38BDF8', emoji: '👻', x: 12, y: -74 },
  { id: 'clarividencia', name: 'Clarividência', color: '#A855F7', emoji: '🔮', x: 64, y: 42 },
  { id: 'entropia', name: 'Entropia', color: '#F59E0B', emoji: '🌀', x: -54, y: 54 },
];

const INGREDIENTS: IngredientDef[] = [
  { id: 'terramoss', name: 'Erva-Vida', emoji: '🌿', color: '#22C55E', dx: 24, dy: -20, cost: 4 },
  { id: 'firebell', name: 'Flor-Brasa', emoji: '🌺', color: '#EF4444', dx: -26, dy: -16, cost: 5 },
  { id: 'windbloom', name: 'Pétala-Brisa', emoji: '🍃', color: '#38BDF8', dx: 6, dy: -30, cost: 5 },
  { id: 'moonshard', name: 'Cristal Lunar', emoji: '💎', color: '#A855F7', dx: 28, dy: 18, cost: 6 },
  { id: 'voidspore', name: 'Esporo do Caos', emoji: '🍄', color: '#F59E0B', dx: -24, dy: 24, cost: 6 },
];

const CUSTOMER_POOL: Array<Omit<CustomerOrder, 'id'>> = [
  {
    customer: 'Cavaleiro Aldric',
    avatar: '🛡️',
    requestText: 'Preciso de uma poção de Cura após explorar as ruínas!',
    effectId: 'cura',
    reward: 25,
  },
  {
    customer: 'Ferreira Nyx',
    avatar: '⚒️',
    requestText: 'Minha forja apagou. Traga-me essência de Fogo!',
    effectId: 'fogo',
    reward: 28,
  },
  {
    customer: 'Ladino Vesper',
    avatar: '🗡️',
    requestText: 'Tenho uma missão silenciosa... precisa ser Invisibilidade.',
    effectId: 'invisibilidade',
    reward: 34,
  },
  {
    customer: 'Oráculo Lyra',
    avatar: '🌙',
    requestText: 'Desejo enxergar além do véu com Clarividência.',
    effectId: 'clarividencia',
    reward: 32,
  },
  {
    customer: 'Alquimista Errante',
    avatar: '🧪',
    requestText: 'Estou estudando o caos. Destile Entropia para mim!',
    effectId: 'entropia',
    reward: 36,
  },
];

function nextOrder(index: number): CustomerOrder {
  const base = CUSTOMER_POOL[index % CUSTOMER_POOL.length];
  return { ...base, id: `ord-${index}-${Date.now()}` };
}

export function AlchemyGamePanel({
  potionsBrewed,
  onBrewPotion,
  onNotify,
}: AlchemyGamePanelProps) {
  const [coins, setCoins] = useState(40);
  const [brewedCount, setBrewedCount] = useState(potionsBrewed);
  const [orderIndex, setOrderIndex] = useState(0);
  const [order, setOrder] = useState<CustomerOrder>(() => nextOrder(0));
  const [discovered, setDiscovered] = useState<Set<PotionEffectId>>(() => new Set(['cura']));
  const [muted, setMuted] = useState(false);

  // Cauldron map position (-100..100)
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [trail, setTrail] = useState<Array<{ x: number; y: number }>>([{ x: 0, y: 0 }]);

  // Mortar state
  const [selectedIngId, setSelectedIngId] = useState<string>(INGREDIENTS[0].id);
  const [grindPct, setGrindPct] = useState(0); // 0..100
  const [queuedDelta, setQueuedDelta] = useState<{ dx: number; dy: number } | null>(null);
  const [heat, setHeat] = useState(0); // 0..100
  const [statusMsg, setStatusMsg] = useState('Moa um ingrediente no pilão e misture no caldeirão.');

  const audioCtxRef = useRef<AudioContext | null>(null);
  const selectedIng = INGREDIENTS.find((i) => i.id === selectedIngId) ?? INGREDIENTS[0];

  const playSfx = useCallback(
    (freq: number, dur = 0.09, type: OscillatorType = 'sine', vol = 0.1) => {
      if (muted) return;
      try {
        if (!audioCtxRef.current) {
          const Ctx =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
          audioCtxRef.current = new Ctx();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === 'suspended') void ctx.resume();
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(vol, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + dur + 0.02);
      } catch {
        // ignore
      }
    },
    [muted]
  );

  // Nearest effect node within distillation radius
  const activeEffect = useMemo(() => {
    for (const node of EFFECT_NODES) {
      const d = Math.hypot(pos.x - node.x, pos.y - node.y);
      if (d <= 18) return node;
    }
    return null;
  }, [pos]);

  const handleGrind = () => {
    const next = Math.min(100, grindPct + 25);
    setGrindPct(next);
    playSfx(180 + next * 2, 0.07, 'triangle', 0.1);
    setStatusMsg(`${selectedIng.name} moído em ${next}% (alcance maior!).`);
  };

  const handleAddToCauldron = () => {
    if (coins < selectedIng.cost) {
      setStatusMsg('Moedas insuficientes! Reinicie o caldeirão ou use água.');
      return;
    }
    const mult = 0.55 + (grindPct / 100) * 0.95; // 0.55x to 1.5x
    const dx = selectedIng.dx * mult;
    const dy = selectedIng.dy * mult;
    setCoins((c) => c - selectedIng.cost);
    setQueuedDelta({ dx, dy });
    setGrindPct(0);
    playSfx(320, 0.12, 'sine', 0.12);
    setStatusMsg(`${selectedIng.name} adicionado! Clique em Mexer Caldeirão para avançar.`);
  };

  const handleStir = () => {
    if (!queuedDelta) {
      setStatusMsg('Adicione um ingrediente ao caldeirão primeiro!');
      return;
    }
    const nx = Math.max(-92, Math.min(92, pos.x + queuedDelta.dx));
    const ny = Math.max(-92, Math.min(92, pos.y + queuedDelta.dy));
    const nextPos = { x: nx, y: ny };
    setPos(nextPos);
    setTrail((prev) => [...prev, nextPos]);
    setQueuedDelta(null);
    playSfx(260, 0.14, 'sine', 0.11);

    // Reveal nearby effects
    for (const node of EFFECT_NODES) {
      if (Math.hypot(nx - node.x, ny - node.y) <= 30) {
        setDiscovered((prev) => new Set(prev).add(node.id));
      }
    }
    setStatusMsg('Mistura mexida! Use o Fole quando alcançar um efeito no mapa.');
  };

  const handleDilute = () => {
    const nx = pos.x * 0.65;
    const ny = pos.y * 0.65;
    const nextPos = { x: nx, y: ny };
    setPos(nextPos);
    setTrail((prev) => [...prev, nextPos]);
    playSfx(420, 0.08, 'sine', 0.08);
    setStatusMsg('Água adicionada: poção diluída em direção ao centro.');
  };

  const handlePumpBellows = () => {
    const nextHeat = Math.min(100, heat + 34);
    setHeat(nextHeat);
    playSfx(140 + nextHeat * 3, 0.1, 'sawtooth', 0.07);

    if (nextHeat >= 100) {
      setHeat(0);
      if (!activeEffect) {
        setStatusMsg('Nenhum efeito próximo o suficiente para destilar! Aproxime-se de um ícone.');
        return;
      }
      const nextTotal = brewedCount + 1;
      setBrewedCount(nextTotal);
      onBrewPotion(activeEffect.name, nextTotal);

      if (activeEffect.id === order.effectId) {
        setCoins((c) => c + order.reward);
        const nextIdx = orderIndex + 1;
        setOrderIndex(nextIdx);
        setOrder(nextOrder(nextIdx));
        playSfx(660, 0.22, 'triangle', 0.14);
        onNotify?.(`Poção de ${activeEffect.name} entregue! +${order.reward} moedas!`);
        setStatusMsg(`✨ Pedido entregue! ${order.customer} pagou ${order.reward} moedas.`);
      } else {
        setCoins((c) => c + 10);
        playSfx(520, 0.16, 'triangle', 0.12);
        setStatusMsg(
          `Poção de ${activeEffect.name} destilada (+10 moedas), mas o cliente pediu ${
            EFFECT_NODES.find((n) => n.id === order.effectId)?.name ?? ''
          }!`
        );
      }

      // Reset cauldron to center
      setPos({ x: 0, y: 0 });
      setTrail([{ x: 0, y: 0 }]);
      setQueuedDelta(null);
    }
  };

  const handleResetCauldron = () => {
    setPos({ x: 0, y: 0 });
    setTrail([{ x: 0, y: 0 }]);
    setQueuedDelta(null);
    setHeat(0);
    setStatusMsg('Caldeirão limpo e pronto para uma nova receita.');
  };

  return (
    <div className="h-full flex flex-col gap-2.5 p-3 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)]">
        <div className="flex items-center gap-2">
          <FlaskConical className="w-4 h-4 text-emerald-400" />
          <span className="text-sm font-bold text-[var(--cg-ink)]">Caldeirão &amp; Alquimia</span>
        </div>
        <div className="flex items-center gap-2 text-xs font-mono">
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500/15 text-amber-300">
            <Coins className="w-3.5 h-3.5" /> {coins}
          </span>
          <span className="px-2 py-1 rounded-lg bg-[var(--cg-bg)] text-emerald-300">
            Poções: {brewedCount}
          </span>
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            className="p-1.5 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-bg)] text-[var(--cg-ink-muted)] cursor-pointer"
            aria-label="Alternar som"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Customer Order Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl border border-amber-400/35 bg-amber-500/10">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-2xl">{order.avatar}</span>
          <div className="min-w-0">
            <div className="text-xs font-bold text-amber-200">{order.customer}</div>
            <div className="text-xs text-[var(--cg-ink)] truncate">{order.requestText}</div>
          </div>
        </div>
        <span className="text-xs font-mono px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-200 shrink-0">
          Recompensa: +{order.reward} 🪙
        </span>
      </div>

      {/* Main Workbench: 2D Map + Controls */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-2.5">
        {/* 2D Hidden Alchemy Map */}
        <div className="flex flex-col items-center justify-center p-3 rounded-xl border border-[var(--cg-border)] bg-[#0B101B] relative overflow-hidden">
          <svg viewBox="-105 -105 210 210" className="w-full max-w-[340px] aspect-square">
            {/* Parchment rings */}
            <circle cx="0" cy="0" r="95" fill="#111827" stroke="#334155" strokeWidth="1.2" />
            <circle cx="0" cy="0" r="60" fill="none" stroke="#1E293B" strokeDasharray="3 3" />
            <circle cx="0" cy="0" r="30" fill="none" stroke="#1E293B" strokeDasharray="2 2" />
            <line x1="-95" y1="0" x2="95" y2="0" stroke="#1E293B" strokeWidth="0.8" />
            <line x1="0" y1="-95" x2="0" y2="95" stroke="#1E293B" strokeWidth="0.8" />

            {/* Trail */}
            {trail.length > 1 && (
              <polyline
                fill="none"
                stroke="#38BDF8"
                strokeWidth="2"
                strokeOpacity="0.6"
                points={trail.map((p) => `${p.x},${p.y}`).join(' ')}
              />
            )}

            {/* Queued preview vector */}
            {queuedDelta && (
              <line
                x1={pos.x}
                y1={pos.y}
                x2={Math.max(-92, Math.min(92, pos.x + queuedDelta.dx))}
                y2={Math.max(-92, Math.min(92, pos.y + queuedDelta.dy))}
                stroke="#F59E0B"
                strokeWidth="2.2"
                strokeDasharray="4 3"
              />
            )}

            {/* Effect nodes */}
            {EFFECT_NODES.map((node) => {
              const isKnown = discovered.has(node.id) || node.id === order.effectId;
              const isNear = Math.hypot(pos.x - node.x, pos.y - node.y) <= 18;
              return (
                <g key={node.id} transform={`translate(${node.x}, ${node.y})`}>
                  <circle
                    r={isNear ? 15 : 12}
                    fill={isKnown ? `${node.color}33` : 'rgba(148,163,184,0.12)'}
                    stroke={isKnown ? node.color : '#475569'}
                    strokeWidth={isNear ? 2.5 : 1.5}
                  />
                  <text
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="11"
                    fill="#FFFFFF"
                  >
                    {isKnown ? node.emoji : '?'}
                  </text>
                  {isKnown && (
                    <text
                      y="20"
                      textAnchor="middle"
                      fontSize="6.5"
                      fill="#CBD5E1"
                      fontWeight="bold"
                    >
                      {node.name}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Current Potion Bottle */}
            <g transform={`translate(${pos.x}, ${pos.y})`}>
              <circle r="7.5" fill="#F8FAFC" stroke="#0F172A" strokeWidth="1.5" />
              <text textAnchor="middle" dominantBaseline="central" fontSize="9">
                🧪
              </text>
            </g>
          </svg>
          <p className="text-xs text-center text-zinc-300 mt-1">{statusMsg}</p>
        </div>

        {/* Ingredients, Mortar, Cauldron & Bellows */}
        <div className="flex flex-col gap-2.5 p-3 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] overflow-y-auto">
          <div className="space-y-1.5">
            <div className="text-[11px] font-bold uppercase text-[var(--cg-ink-muted)]">
              1. Ingredientes
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              {INGREDIENTS.map((ing) => (
                <button
                  key={ing.id}
                  type="button"
                  onClick={() => {
                    setSelectedIngId(ing.id);
                    setGrindPct(0);
                  }}
                  className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                    selectedIngId === ing.id
                      ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-ink)]'
                      : 'border-[var(--cg-border)] bg-[var(--cg-bg)] text-[var(--cg-ink-muted)]'
                  }`}
                >
                  <span>
                    {ing.emoji} <strong>{ing.name}</strong>
                  </span>
                  <span className="font-mono text-[10px]">{ing.cost} 🪙</span>
                </button>
              ))}
            </div>
          </div>

          {/* Mortar */}
          <div className="space-y-1.5 pt-1 border-t border-[var(--cg-border)]">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase text-[var(--cg-ink-muted)]">
              <span>2. Pilão (Moer)</span>
              <span className="font-mono text-amber-300">{grindPct}%</span>
            </div>
            <div className="h-2 rounded-full bg-[var(--cg-bg)] overflow-hidden">
              <div
                className="h-full bg-amber-400 transition-all"
                style={{ width: `${grindPct}%` }}
              />
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <AccessibleTooltip content="Moer estende o alcance do ingrediente no mapa" side="top">
                <button
                  type="button"
                  onClick={handleGrind}
                  className="inline-flex items-center justify-center gap-1 py-1.5 rounded-lg border border-amber-400/40 bg-amber-500/15 hover:bg-amber-500/25 text-xs font-semibold text-amber-200 cursor-pointer"
                >
                  <Hammer className="w-3.5 h-3.5" /> Moer
                </button>
              </AccessibleTooltip>
              <button
                type="button"
                onClick={handleAddToCauldron}
                className="inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" /> Jogar ({selectedIng.cost}🪙)
              </button>
            </div>
          </div>

          {/* Cauldron & Bellows */}
          <div className="space-y-1.5 pt-1 border-t border-[var(--cg-border)]">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase text-[var(--cg-ink-muted)]">
              <span>3. Caldeirão &amp; Fole</span>
              <span className="font-mono text-rose-300">Calor {heat}%</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={handleStir}
                disabled={!queuedDelta}
                className="inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
              >
                <Wind className="w-3.5 h-3.5" /> Mexer
              </button>
              <button
                type="button"
                onClick={handleDilute}
                className="inline-flex items-center justify-center gap-1 py-1.5 rounded-lg border border-sky-400/40 bg-sky-500/10 hover:bg-sky-500/20 text-sky-200 text-xs font-semibold cursor-pointer"
              >
                <Droplets className="w-3.5 h-3.5" /> Água
              </button>
            </div>
            <div className="grid grid-cols-[1fr_auto] gap-1.5">
              <button
                type="button"
                onClick={handlePumpBellows}
                className={`inline-flex items-center justify-center gap-1 py-2 rounded-lg text-xs font-bold cursor-pointer ${
                  activeEffect
                    ? 'bg-rose-600 hover:bg-rose-500 text-white animate-pulse'
                    : 'border border-rose-500/40 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25'
                }`}
              >
                <Flame className="w-3.5 h-3.5" />
                {activeEffect ? `Destilar ${activeEffect.name}!` : 'Soprar Fole'}
              </button>
              <AccessibleTooltip content="Limpar caldeirão" side="top">
                <button
                  type="button"
                  onClick={handleResetCauldron}
                  className="p-2 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-bg)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] cursor-pointer"
                  aria-label="Limpar caldeirão"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </AccessibleTooltip>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
