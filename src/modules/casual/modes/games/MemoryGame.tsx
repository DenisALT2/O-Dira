import React, { useEffect, useRef, useState } from 'react';
import {
  Clock,
  Flame,
  Heart,
  LogOut,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  Trophy,
} from 'lucide-react';
import { type MemoryCard } from '../../../../shared/utils/casualGamesLogic';
import { casualSfx } from '../../../../shared/utils/casualAudio';
import { AccessibleTooltip } from '../../../../shared/ui';

// ========================
// 11. JOGO DA MEMÓRIA PREMIUM (Flip 3D rotateY, 4 Baralhos Ilustrados, Combo, Contra o Relógio, Batalha RPG)
// ========================
type MemoryPreset = {
  id: '4x3' | '4x4' | '6x4';
  label: string;
  pairs: number;
  colsClass: string;
  timeLimitSec: number;
};

type RpgCardEffect = 'attack' | 'heal' | 'shield';

interface RpgMemoryCard extends MemoryCard {
  rpgEffect?: RpgCardEffect;
}

interface RpgMonster {
  name: string;
  emoji: string;
  element: string;
  maxHp: number;
  atk: number;
  accent: string;
}

const RPG_MONSTERS: RpgMonster[] = [
  { name: 'Dragão de Obsidiana', emoji: '🐉', element: 'Fogo', maxHp: 120, atk: 14, accent: '#F97316' },
  { name: 'Lich das Runas', emoji: '💀', element: 'Arcano', maxHp: 150, atk: 16, accent: '#A855F7' },
  { name: 'Kraken Abissal', emoji: '🐙', element: 'Água', maxHp: 180, atk: 18, accent: '#38BDF8' },
];

type MemoryDeckThemeId = 'constelacoes' | 'criaturas' | 'runas' | 'icones';

interface DeckEntry {
  symbol: string;
  label: string;
  color: string;
}

interface MemoryDeckTheme {
  id: MemoryDeckThemeId;
  label: string;
  backBg: string;
  backBorder: string;
  accentColor: string;
  entries: DeckEntry[];
}

const MEMORY_PRESETS: MemoryPreset[] = [
  { id: '4x3', label: '4×3 (Fácil)', pairs: 6, colsClass: 'grid-cols-4', timeLimitSec: 45 },
  { id: '4x4', label: '4×4 (Padrão)', pairs: 8, colsClass: 'grid-cols-4', timeLimitSec: 75 },
  { id: '6x4', label: '6×4 (Mestre)', pairs: 12, colsClass: 'grid-cols-6', timeLimitSec: 120 },
];

const MEMORY_DECKS: Record<MemoryDeckThemeId, MemoryDeckTheme> = {
  constelacoes: {
    id: 'constelacoes',
    label: 'Constelações',
    backBg: 'bg-[#171E38]',
    backBorder: 'border-[#6366F1] hover:border-[#38BDF8]',
    accentColor: '#38BDF8',
    entries: [
      { symbol: '✦', label: 'Órion', color: '#38BDF8' },
      { symbol: '☽', label: 'Selene', color: '#FDE68A' },
      { symbol: '☀', label: 'Hélio', color: '#FB923C' },
      { symbol: '☄', label: 'Cometa', color: '#F472B6' },
      { symbol: '✧', label: 'Lyra', color: '#C084FC' },
      { symbol: '✶', label: 'Sírius', color: '#60A5FA' },
      { symbol: '✵', label: 'Vega', color: '#34D399' },
      { symbol: '❂', label: 'Eclipse', color: '#FBBF24' },
      { symbol: '✴', label: 'Fênix', color: '#FB7185' },
      { symbol: '✺', label: 'Nebula', color: '#A78BFA' },
      { symbol: '✪', label: 'Polaris', color: '#2DD4BF' },
      { symbol: '✹', label: 'Nova', color: '#FACC15' },
    ],
  },
  criaturas: {
    id: 'criaturas',
    label: 'Criaturas',
    backBg: 'bg-[#132A22]',
    backBorder: 'border-[#34D399] hover:border-[#6EE7B7]',
    accentColor: '#34D399',
    entries: [
      { symbol: '🐉', label: 'Dragão', color: '#34D399' },
      { symbol: '🦊', label: 'Raposa', color: '#FB923C' },
      { symbol: '🦉', label: 'Coruja', color: '#FBBF24' },
      { symbol: '🐺', label: 'Lobo', color: '#94A3B8' },
      { symbol: '🦋', label: 'Borboleta', color: '#38BDF8' },
      { symbol: '🐙', label: 'Kraken', color: '#F472B6' },
      { symbol: '🦅', label: 'Águia', color: '#FDE047' },
      { symbol: '🐢', label: 'Tartaruga', color: '#4ADE80' },
      { symbol: '🦁', label: 'Leão', color: '#F59E0B' },
      { symbol: '🦄', label: 'Unicórnio', color: '#E879F9' },
      { symbol: '🐬', label: 'Golfinho', color: '#22D3EE' },
      { symbol: '🦂', label: 'Escorpião', color: '#FB7185' },
    ],
  },
  runas: {
    id: 'runas',
    label: 'Runas',
    backBg: 'bg-[#261433]',
    backBorder: 'border-[#C084FC] hover:border-[#E879F9]',
    accentColor: '#C084FC',
    entries: [
      { symbol: 'ᚠ', label: 'Fehu', color: '#FACC15' },
      { symbol: 'ᚢ', label: 'Uruz', color: '#FB923C' },
      { symbol: 'ᚦ', label: 'Thurisaz', color: '#F43F5E' },
      { symbol: 'ᚨ', label: 'Ansuz', color: '#38BDF8' },
      { symbol: 'ᚱ', label: 'Raido', color: '#34D399' },
      { symbol: 'ᚲ', label: 'Kenaz', color: '#FBBF24' },
      { symbol: 'ᚷ', label: 'Gebo', color: '#E879F9' },
      { symbol: 'ᚹ', label: 'Wunjo', color: '#4ADE80' },
      { symbol: 'ᚺ', label: 'Hagalaz', color: '#60A5FA' },
      { symbol: 'ᛁ', label: 'Isa', color: '#67E8F9' },
      { symbol: 'ᛉ', label: 'Algiz', color: '#A78BFA' },
      { symbol: 'ᛟ', label: 'Othala', color: '#F472B6' },
    ],
  },
  icones: {
    id: 'icones',
    label: 'Ícones',
    backBg: 'bg-[#2D1D12]',
    backBorder: 'border-[#D99B52] hover:border-[#FDE68A]',
    accentColor: '#FBBF24',
    entries: [
      { symbol: '⚡', label: 'Raio', color: '#FACC15' },
      { symbol: '💎', label: 'Gema', color: '#38BDF8' },
      { symbol: '🔥', label: 'Chama', color: '#FB923C' },
      { symbol: '👑', label: 'Coroa', color: '#FDE047' },
      { symbol: '⚔️', label: 'Espadas', color: '#CBD5E1' },
      { symbol: '🛡️', label: 'Escudo', color: '#60A5FA' },
      { symbol: '🧭', label: 'Bússola', color: '#34D399' },
      { symbol: '🎯', label: 'Alvo', color: '#F43F5E' },
      { symbol: '🔮', label: 'Orbe', color: '#C084FC' },
      { symbol: '🗝️', label: 'Chave', color: '#FBBF24' },
      { symbol: '⚓', label: 'Âncora', color: '#2DD4BF' },
      { symbol: '🎵', label: 'Nota', color: '#F472B6' },
    ],
  },
};

function PixelCardBackCrest({ accentColor }: { accentColor: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className="w-8 h-8 pointer-events-none select-none"
      style={{ imageRendering: 'pixelated' }}
      aria-hidden="true"
    >
      {/* Corner pixel pips */}
      <rect x="1" y="1" width="2" height="2" fill={accentColor} fillOpacity="0.55" />
      <rect x="13" y="1" width="2" height="2" fill={accentColor} fillOpacity="0.55" />
      <rect x="1" y="13" width="2" height="2" fill={accentColor} fillOpacity="0.55" />
      <rect x="13" y="13" width="2" height="2" fill={accentColor} fillOpacity="0.55" />
      {/* Center pixel diamond */}
      <rect x="7" y="3" width="2" height="1" fill={accentColor} />
      <rect x="6" y="4" width="4" height="1" fill={accentColor} />
      <rect x="5" y="5" width="6" height="2" fill={accentColor} />
      <rect x="4" y="7" width="8" height="2" fill={accentColor} />
      <rect x="5" y="9" width="6" height="2" fill={accentColor} />
      <rect x="6" y="11" width="4" height="1" fill={accentColor} />
      <rect x="7" y="12" width="2" height="1" fill={accentColor} />
      {/* Inner hollow core */}
      <rect x="7" y="6" width="2" height="4" fill="#120E0C" />
      <rect x="6" y="7" width="4" height="2" fill="#120E0C" />
      <rect x="7" y="7" width="2" height="2" fill="#FEF3C7" />
    </svg>
  );
}

function buildThemedMemoryDeck(
  pairs: number,
  themeId: MemoryDeckThemeId,
  rpgMode = false
): RpgMemoryCard[] {
  const theme = MEMORY_DECKS[themeId];
  const chosen = theme.entries.slice(0, pairs);
  const deck: RpgMemoryCard[] = [];
  chosen.forEach((entry, idx) => {
    const rpgEffect: RpgCardEffect | undefined = rpgMode
      ? idx === 0
        ? 'heal'
        : idx === 1
          ? 'shield'
          : 'attack'
      : undefined;
    deck.push({
      id: `${themeId}-${idx}-a`,
      symbol: entry.symbol,
      label: entry.label,
      color: entry.color,
      flipped: false,
      matched: false,
      rpgEffect,
    });
    deck.push({
      id: `${themeId}-${idx}-b`,
      symbol: entry.symbol,
      label: entry.label,
      color: entry.color,
      flipped: false,
      matched: false,
      rpgEffect,
    });
  });
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function MemoryGamePanel({
  bestMoves,
  onComplete,
  onExit,
}: {
  bestMoves: number;
  onComplete: (moves: number) => void;
  onExit?: () => void;
}) {
  const [preset, setPreset] = useState<MemoryPreset>(MEMORY_PRESETS[1]);
  const [deckTheme, setDeckTheme] = useState<MemoryDeckThemeId>('constelacoes');
  const [timedMode, setTimedMode] = useState(false);
  const [rpgMode, setRpgMode] = useState(false);
  const [cards, setCards] = useState<RpgMemoryCard[]>(() =>
    buildThemedMemoryDeck(MEMORY_PRESETS[1].pairs, 'constelacoes', false)
  );
  const [flippedIds, setFlippedIds] = useState<string[]>([]);
  const [moves, setMoves] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [score, setScore] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [timeLeft, setTimeLeft] = useState(MEMORY_PRESETS[1].timeLimitSec);
  const [timeUp, setTimeUp] = useState(false);
  const [locked, setLocked] = useState(false);

  // RPG Battle state
  const [monsterIdx, setMonsterIdx] = useState(0);
  const [monsterHp, setMonsterHp] = useState(RPG_MONSTERS[0].maxHp);
  const [playerHp, setPlayerHp] = useState(100);
  const [playerShield, setPlayerShield] = useState(0);
  const [battleLog, setBattleLog] = useState('Combine pares para atacar o chefe!');
  const [monsterHit, setMonsterHit] = useState(false);
  const [playerHit, setPlayerHit] = useState(false);

  const flipTimeoutRef = useRef<number | null>(null);

  const monster = RPG_MONSTERS[monsterIdx % RPG_MONSTERS.length];
  const rpgDefeat = rpgMode && playerHp <= 0;
  const rpgVictory = rpgMode && monsterHp <= 0;
  const allMatched = rpgMode ? rpgVictory : cards.length > 0 && cards.every((c) => c.matched);
  const activeDeck = MEMORY_DECKS[deckTheme];

  useEffect(() => {
    return () => {
      if (flipTimeoutRef.current !== null) {
        window.clearTimeout(flipTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (allMatched || timeUp || rpgDefeat || (moves === 0 && flippedIds.length === 0)) return;
    const t = window.setInterval(() => {
      if (timedMode) {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            setTimeUp(true);
            casualSfx.defeat();
            return 0;
          }
          return prev - 1;
        });
      }
      setSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(t);
  }, [allMatched, flippedIds.length, moves, rpgDefeat, timeUp, timedMode]);

  const startDeck = (
    nextPreset: MemoryPreset = preset,
    nextTheme: MemoryDeckThemeId = deckTheme,
    nextTimed: boolean = timedMode,
    nextRpg: boolean = rpgMode,
    nextMonsterIdx: number = monsterIdx
  ) => {
    if (flipTimeoutRef.current !== null) {
      window.clearTimeout(flipTimeoutRef.current);
      flipTimeoutRef.current = null;
    }
    const targetMonster = RPG_MONSTERS[nextMonsterIdx % RPG_MONSTERS.length];
    setPreset(nextPreset);
    setDeckTheme(nextTheme);
    setTimedMode(nextTimed);
    setRpgMode(nextRpg);
    setMonsterIdx(nextMonsterIdx);
    setMonsterHp(targetMonster.maxHp);
    setPlayerHp(100);
    setPlayerShield(0);
    setBattleLog(`Um ${targetMonster.name} surgiu! Combine pares para atacar.`);
    setCards(buildThemedMemoryDeck(nextPreset.pairs, nextTheme, nextRpg));
    setFlippedIds([]);
    setMoves(0);
    setCombo(0);
    setMaxCombo(0);
    setScore(0);
    setSeconds(0);
    setTimeLeft(nextPreset.timeLimitSec);
    setTimeUp(false);
    setLocked(false);
    casualSfx.switch();
  };

  const handleCardClick = (id: string) => {
    if (locked || allMatched || timeUp || rpgDefeat) return;
    const clicked = cards.find((c) => c.id === id);
    if (!clicked || clicked.flipped || clicked.matched) return;

    casualSfx.flip();
    const nextCards = cards.map((c) => (c.id === id ? { ...c, flipped: true } : c));
    const nextFlipped = [...flippedIds, id];
    setCards(nextCards);
    setFlippedIds(nextFlipped);

    if (nextFlipped.length === 2) {
      setLocked(true);
      const nextMoves = moves + 1;
      setMoves(nextMoves);
      const [idA, idB] = nextFlipped;
      const cardA = nextCards.find((c) => c.id === idA)!;
      const cardB = nextCards.find((c) => c.id === idB)!;

      if (cardA.symbol === cardB.symbol) {
        const nextCombo = combo + 1;
        setCombo(nextCombo);
        setMaxCombo((prev) => Math.max(prev, nextCombo));
        setScore((s) => s + 100 * nextCombo);
        if (timedMode && nextCombo >= 2) {
          setTimeLeft((prev) => Math.min(preset.timeLimitSec, prev + 2));
        }

        let defeatedBoss = false;
        if (rpgMode) {
          if (cardA.rpgEffect === 'heal') {
            setPlayerHp((hp) => Math.min(100, hp + 22));
            setBattleLog('💚 Carta de Cura! +22 HP restaurados.');
          } else if (cardA.rpgEffect === 'shield') {
            setPlayerShield((sh) => Math.min(60, sh + 20));
            setBattleLog('🛡️ Carta de Escudo! +20 de barreira arcana.');
          } else {
            const dmg = 18 + nextCombo * 6;
            setMonsterHit(true);
            window.setTimeout(() => setMonsterHit(false), 320);
            const nextHp = Math.max(0, monsterHp - dmg);
            setMonsterHp(nextHp);
            setBattleLog(`⚡ Ataque elemental (${cardA.label}) causou ${dmg} de dano!`);
            if (nextHp <= 0) defeatedBoss = true;
          }
        }

        flipTimeoutRef.current = window.setTimeout(() => {
          const matched = nextCards.map((c) =>
            c.id === idA || c.id === idB ? { ...c, matched: true } : c
          );
          const boardCleared = matched.every((c) => c.matched);
          if (rpgMode && boardCleared && !defeatedBoss) {
            setCards(buildThemedMemoryDeck(preset.pairs, deckTheme, true));
            setBattleLog('✨ Novo baralho conjurado! Continue atacando o chefe!');
          } else {
            setCards(matched);
          }
          setFlippedIds([]);
          setLocked(false);
          if (defeatedBoss || (!rpgMode && boardCleared)) {
            casualSfx.victory();
            onComplete(nextMoves);
          } else {
            casualSfx.match();
          }
        }, 280);
      } else {
        setCombo(0);
        if (rpgMode) {
          const incoming = monster.atk;
          const absorbed = Math.min(playerShield, incoming);
          const dmgToHp = incoming - absorbed;
          setPlayerShield((sh) => Math.max(0, sh - absorbed));
          setPlayerHp((hp) => {
            const next = Math.max(0, hp - dmgToHp);
            if (next <= 0) casualSfx.defeat();
            return next;
          });
          setPlayerHit(true);
          window.setTimeout(() => setPlayerHit(false), 320);
          setBattleLog(
            absorbed > 0
              ? `💥 ${monster.name} atacou! Escudo absorveu ${absorbed}, você perdeu ${dmgToHp} HP.`
              : `💥 ${monster.name} contra-atacou e causou ${dmgToHp} de dano!`
          );
        }
        flipTimeoutRef.current = window.setTimeout(() => {
          setCards((prev) =>
            prev.map((c) => (c.id === idA || c.id === idB ? { ...c, flipped: false } : c))
          );
          setFlippedIds([]);
          setLocked(false);
        }, 680);
      }
    }
  };

  const stars =
    moves <= preset.pairs + 4 ? 3 : moves <= preset.pairs * 2 ? 2 : 1;
  const timeRatio = Math.max(0, Math.min(100, (timeLeft / preset.timeLimitSec) * 100));

  return (
    <div
      className="w-full h-full flex items-center justify-center p-4 overflow-y-auto font-mono"
      style={{ imageRendering: 'pixelated' }}
    >
      <div className="relative w-full max-w-2xl rounded-none bg-[#1E1510] border-2 border-[#6B4830] shadow-[6px_6px_0_0_#0A0604] p-4 text-[#F3E5D0]">
        {/* Pixel corner rivets */}
        <span className="pointer-events-none absolute top-1 left-1 w-1.5 h-1.5 bg-[#D4A373]/70" />
        <span className="pointer-events-none absolute top-1 right-1 w-1.5 h-1.5 bg-[#D4A373]/70" />
        <span className="pointer-events-none absolute bottom-1 left-1 w-1.5 h-1.5 bg-[#D4A373]/70" />
        <span className="pointer-events-none absolute bottom-1 right-1 w-1.5 h-1.5 bg-[#D4A373]/70" />

        {/* Header & Size Presets */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-3 border-b-2 border-[#3C281B]">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-[#FBBF24]" />
            <div>
              <h3 className="text-base font-bold uppercase tracking-wider text-[#FBE7C6]">
                Mesa de Cartas · Alzheimer
              </h3>
              <p className="text-[10px] text-[#B79B80]">Casa de Repouso</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {MEMORY_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => startDeck(p, deckTheme, timedMode, rpgMode)}
                className={`px-2.5 py-1 rounded-none text-xs font-bold border-2 cursor-pointer ${
                  preset.id === p.id
                    ? 'bg-violet-500 text-white border-violet-300 shadow-[2px_2px_0_0_#0A0604]'
                    : 'bg-[#140E0B] text-[#B79B80] border-[#4A3222] hover:text-[#F3E5D0]'
                }`}
              >
                {p.label}
              </button>
            ))}
            {onExit && (
              <button
                type="button"
                onClick={onExit}
                title="Voltar"
                className="px-2 py-1 rounded-none bg-[#291C15] border-2 border-[#5D3F2A] text-[#D7BE9F] hover:text-white hover:border-rose-400 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
              >
                <LogOut className="w-3 h-3" />
                Sair
              </button>
            )}
          </div>
        </div>

        {/* Deck Theme Selector + Contra o Relógio + Batalha RPG */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(Object.keys(MEMORY_DECKS) as MemoryDeckThemeId[]).map((id) => {
              const d = MEMORY_DECKS[id];
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => startDeck(preset, id, timedMode, rpgMode)}
                  className={`px-2 py-1 rounded-none text-[11px] font-bold border-2 transition cursor-pointer ${
                    deckTheme === id
                      ? 'bg-[#462C1B] text-[#FDE68A] border-[#F59E0B] shadow-[2px_2px_0_0_#0A0604]'
                      : 'bg-[#140E0B] text-[#B79B80] border-[#4A3222] hover:text-[#F3E5D0]'
                  }`}
                >
                  {d.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            <AccessibleTooltip content="Modo Batalha RPG: pares causam dano elemental; cartas especiais concedem Cura e Escudo">
              <button
                type="button"
                onClick={() => startDeck(preset, deckTheme, timedMode, !rpgMode)}
                className={`px-2.5 py-1 rounded-none text-[11px] font-bold border-2 flex items-center gap-1 transition cursor-pointer ${
                  rpgMode
                    ? 'bg-orange-500 text-zinc-950 border-orange-200 shadow-[2px_2px_0_0_#0A0604]'
                    : 'bg-[#140E0B] text-[#B79B80] border-[#4A3222] hover:text-[#F3E5D0]'
                }`}
              >
                <Swords className="w-3.5 h-3.5" />
                Batalha RPG
              </button>
            </AccessibleTooltip>

            <AccessibleTooltip content="Contra o Relógio: vença antes do tempo zerar">
              <button
                type="button"
                onClick={() => startDeck(preset, deckTheme, !timedMode, rpgMode)}
                className={`px-2.5 py-1 rounded-none text-[11px] font-bold border-2 flex items-center gap-1 transition cursor-pointer ${
                  timedMode
                    ? 'bg-rose-500 text-white border-rose-300 shadow-[2px_2px_0_0_#0A0604]'
                    : 'bg-[#140E0B] text-[#B79B80] border-[#4A3222] hover:text-[#F3E5D0]'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                Relógio
              </button>
            </AccessibleTooltip>
          </div>
        </div>

        {/* RPG Battle Arena HUD */}
        {rpgMode && (
          <div className="mb-3 rounded-none bg-[#120D0A] border-2 border-orange-500/70 shadow-[3px_3px_0_0_#0A0604] p-3">
            <div className="flex items-center justify-between gap-3">
              {/* Player Status */}
              <div className={`flex-1 transition-transform ${playerHit ? 'translate-x-1 text-rose-400' : ''}`}>
                <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                  <span className="flex items-center gap-1 text-emerald-300">
                    <Heart className="w-3.5 h-3.5" /> Herói
                  </span>
                  <span className="font-mono text-zinc-200 tabular-nums">
                    {playerHp}/100 {playerShield > 0 && <span className="text-sky-300">🛡️+{playerShield}</span>}
                  </span>
                </div>
                <div className="h-2.5 rounded-none bg-[#231914] border border-[#4A3222] overflow-hidden">
                  <div
                    className="h-full bg-emerald-400 transition-all duration-300"
                    style={{ width: `${playerHp}%` }}
                  />
                </div>
              </div>

              {/* Monster Sprite */}
              <div
                className={`px-2 py-1 rounded-none bg-[#221610] border-2 border-[#5D3F2A] text-2xl select-none transition-transform duration-200 ${
                  monsterHit ? 'scale-125 -rotate-12 brightness-150' : 'animate-bounce'
                }`}
                style={{ filter: `drop-shadow(2px 2px 0px ${monster.accent})` }}
              >
                {monster.emoji}
              </div>

              {/* Monster Status */}
              <div className="flex-1">
                <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                  <span className="text-orange-300 truncate">{monster.name}</span>
                  <span className="font-mono text-zinc-200 tabular-nums">
                    {monsterHp}/{monster.maxHp}
                  </span>
                </div>
                <div className="h-2.5 rounded-none bg-[#231914] border border-[#4A3222] overflow-hidden">
                  <div
                    className="h-full bg-rose-500 transition-all duration-300"
                    style={{ width: `${Math.max(0, (monsterHp / monster.maxHp) * 100)}%` }}
                  />
                </div>
              </div>
            </div>
            <div className="mt-2 pt-1.5 border-t border-[#2D1E14] text-[11px] text-center text-amber-200 font-bold">
              {battleLog}
            </div>
          </div>
        )}

        {/* Timed Mode Progress Bar */}
        {timedMode && (
          <div className="mb-3">
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="text-[#B79B80]">
                Tempo restante (combos 2x+ concedem +2s)
              </span>
              <span
                className={`font-mono font-bold tabular-nums ${
                  timeLeft <= 10 ? 'text-rose-400 animate-pulse' : 'text-amber-300'
                }`}
              >
                {timeLeft}s
              </span>
            </div>
            <div className="h-2.5 rounded-none bg-[#120D0A] overflow-hidden border-2 border-[#4A3222]">
              <div
                className={`h-full transition-all duration-300 ${
                  timeLeft <= 10 ? 'bg-rose-500' : timeLeft <= 25 ? 'bg-amber-400' : 'bg-emerald-400'
                }`}
                style={{ width: `${timeRatio}%` }}
              />
            </div>
          </div>
        )}

        {/* Live Telemetry */}
        <div className="grid grid-cols-4 gap-2 mb-3 text-center text-xs">
          <div className="rounded-none bg-[#140E0B] border-2 border-[#4A3222] py-1.5 shadow-[2px_2px_0_0_#0A0604]">
            <div className="text-[10px] text-[#B79B80] uppercase">Jogadas</div>
            <div className="font-black text-[#FBE7C6] tabular-nums">{moves}</div>
          </div>
          <div className="rounded-none bg-[#140E0B] border-2 border-[#4A3222] py-1.5 shadow-[2px_2px_0_0_#0A0604]">
            <div className="text-[10px] text-[#B79B80] uppercase">
              {timedMode ? 'Restante' : 'Tempo'}
            </div>
            <div
              className={`font-black font-mono tabular-nums ${
                timedMode && timeLeft <= 10 ? 'text-rose-400' : 'text-[#FBE7C6]'
              }`}
            >
              {timedMode ? `${timeLeft}s` : `${seconds}s`}
            </div>
          </div>
          <div className="rounded-none bg-[#140E0B] border-2 border-[#4A3222] py-1.5 shadow-[2px_2px_0_0_#0A0604]">
            <div className="text-[10px] text-[#B79B80] uppercase">Pontos</div>
            <div className="font-black text-amber-300 flex items-center justify-center gap-1 tabular-nums">
              <span>{score}</span>
              {combo >= 2 && (
                <span className="inline-flex items-center px-1 py-0.5 rounded-none bg-amber-500/25 border border-amber-400 text-[10px] font-black text-amber-200">
                  <Flame className="w-2.5 h-2.5 mr-0.5 text-orange-400" />
                  {combo}x
                </span>
              )}
            </div>
          </div>
          <div className="rounded-none bg-[#140E0B] border-2 border-[#4A3222] py-1.5 shadow-[2px_2px_0_0_#0A0604]">
            <div className="text-[10px] text-[#B79B80] uppercase">Recorde</div>
            <div className="font-black text-emerald-400 tabular-nums">
              {bestMoves > 0 ? `${bestMoves} jog.` : '—'}
            </div>
          </div>
        </div>

        {/* Pixel-Art Felt Card Table + 3D Flip Card Grid */}
        <div
          className={`p-2.5 bg-[#2B1B12] border-2 border-[#7A5033] shadow-[inset_2px_2px_0_rgba(255,215,175,0.08)] grid ${preset.colsClass} gap-2.5`}
          style={{ perspective: '1000px' }}
        >
          {cards.map((card) => {
            const revealed = card.flipped || card.matched;
            return (
              <button
                key={card.id}
                type="button"
                disabled={timeUp || rpgDefeat}
                onClick={() => handleCardClick(card.id)}
                className="relative aspect-square rounded-none cursor-pointer focus:outline-none disabled:cursor-not-allowed"
                style={{
                  transformStyle: 'preserve-3d',
                  transition: 'transform 300ms steps(6)',
                  transform: revealed ? 'rotateY(180deg)' : 'rotateY(0deg)',
                }}
              >
                {/* Pixel Card Back */}
                <div
                  className={`absolute inset-0 rounded-none ${activeDeck.backBg} border-2 ${activeDeck.backBorder} flex items-center justify-center shadow-[3px_3px_0_0_#0A0604]`}
                  style={{ backfaceVisibility: 'hidden' }}
                >
                  <div className="w-[82%] h-[82%] border border-white/15 bg-black/25 flex items-center justify-center">
                    <PixelCardBackCrest accentColor={activeDeck.accentColor} />
                  </div>
                </div>

                {/* Pixel Card Front */}
                <div
                  className={`absolute inset-0 rounded-none border-2 flex flex-col items-center justify-center shadow-[3px_3px_0_0_#0A0604] transition-colors ${
                    card.matched
                      ? 'bg-[#12291E] border-[#4ADE80]'
                      : card.rpgEffect === 'heal'
                        ? 'bg-[#112A22] border-[#34D399]'
                        : card.rpgEffect === 'shield'
                          ? 'bg-[#102536] border-[#38BDF8]'
                          : 'bg-[#261B14] border-[#D99B52]'
                  }`}
                  style={{
                    backfaceVisibility: 'hidden',
                    transform: 'rotateY(180deg)',
                  }}
                >
                  {/* Pixel inner frame */}
                  <span className="pointer-events-none absolute inset-1 border border-white/10" />
                  {rpgMode && card.rpgEffect && card.rpgEffect !== 'attack' && (
                    <span
                      className={`absolute top-1 right-1 px-1 py-0.5 rounded-none border border-[#0A0604] text-[8px] font-black uppercase ${
                        card.rpgEffect === 'heal'
                          ? 'bg-emerald-400 text-zinc-950'
                          : 'bg-sky-400 text-zinc-950'
                      }`}
                    >
                      {card.rpgEffect === 'heal' ? 'Cura' : 'Escudo'}
                    </span>
                  )}
                  <span
                    className="text-3xl leading-none drop-shadow-[2px_2px_0_#0A0604]"
                    style={{ color: card.color }}
                  >
                    {card.symbol}
                  </span>
                  <span className="mt-1 text-[10px] font-bold uppercase tracking-tight text-[#FBE7C6]">
                    {card.label}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* RPG Defeat Banner */}
        {rpgDefeat && (
          <div className="mt-4 rounded-none bg-rose-950/75 border-2 border-rose-400 shadow-[4px_4px_0_0_#0A0604] p-3 flex items-center justify-between gap-3">
            <div>
              <div className="text-sm font-black text-rose-300">Derrotado por {monster.name}!</div>
              <div className="text-xs text-[#F3E5D0]">
                {score} pontos · maior combo {maxCombo}x
              </div>
            </div>
            <button
              type="button"
              onClick={() => startDeck(preset, deckTheme, timedMode, true, monsterIdx)}
              className="px-4 py-2 rounded-none bg-rose-500 hover:bg-rose-400 border-2 border-rose-200 text-white text-xs font-black shadow-[2px_2px_0_0_#0A0604] flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Revanche
            </button>
          </div>
        )}

        {/* Time Up Banner */}
        {timeUp && !allMatched && !rpgDefeat && (
          <div className="mt-4 rounded-none bg-rose-950/75 border-2 border-rose-400 shadow-[4px_4px_0_0_#0A0604] p-3 flex items-center justify-between gap-3">
            <div>
              <div className="text-sm font-black text-rose-300">Tempo Esgotado!</div>
              <div className="text-xs text-[#F3E5D0]">
                {score} pontos · maior combo {maxCombo}x
              </div>
            </div>
            <button
              type="button"
              onClick={() => startDeck(preset, deckTheme, timedMode, rpgMode)}
              className="px-4 py-2 rounded-none bg-rose-500 hover:bg-rose-400 border-2 border-rose-200 text-white text-xs font-black shadow-[2px_2px_0_0_#0A0604] flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Tentar Novamente
            </button>
          </div>
        )}

        {/* Victory Banner */}
        {allMatched && (
          <div className="mt-4 rounded-none bg-emerald-950/75 border-2 border-emerald-400 shadow-[4px_4px_0_0_#0A0604] p-3 flex items-center justify-between gap-3">
            <div>
              <div className="text-sm font-black text-emerald-300">
                {rpgMode ? `${monster.name} Derrotado!` : 'Memória Completa!'} {'★'.repeat(stars)}
                {'☆'.repeat(3 - stars)}
              </div>
              <div className="text-xs text-[#F3E5D0]">
                {moves} jogadas · {seconds}s · {score} pts · Combo máx. {maxCombo}x
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                startDeck(preset, deckTheme, timedMode, rpgMode, rpgMode ? monsterIdx + 1 : monsterIdx)
              }
              className="px-4 py-2 rounded-none bg-[#4ADE80] hover:bg-[#86EFAC] border-2 border-[#DCFCE7] text-[#0A1F12] text-xs font-black shadow-[2px_2px_0_0_#0A0604] cursor-pointer"
            >
              {rpgMode ? 'Próximo Chefe' : 'Jogar Novamente'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default MemoryGamePanel;
