import React, { useEffect, useRef, useState } from 'react';
import {
  Clock,
  Flame,
  Heart,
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
    backBg: 'from-indigo-950 via-slate-900 to-blue-950',
    backBorder: 'border-indigo-400/40 hover:border-sky-300/70',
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
    backBg: 'from-emerald-950 via-teal-950 to-slate-900',
    backBorder: 'border-emerald-400/40 hover:border-emerald-300/70',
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
    backBg: 'from-purple-950 via-zinc-900 to-fuchsia-950',
    backBorder: 'border-fuchsia-400/40 hover:border-purple-300/70',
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
    backBg: 'from-amber-950 via-stone-900 to-zinc-950',
    backBorder: 'border-amber-400/40 hover:border-amber-300/70',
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
}: {
  bestMoves: number;
  onComplete: (moves: number) => void;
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
    <div className="w-full h-full flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-2xl rounded-2xl bg-[var(--cg-surface)] border border-[var(--cg-border)] p-4 shadow-xl">
        {/* Header & Size Presets */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-400" />
            <h3 className="text-base font-bold text-[var(--cg-ink)]">Alzheimer</h3>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {MEMORY_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => startDeck(p, deckTheme, timedMode, rpgMode)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                  preset.id === p.id
                    ? 'bg-violet-500 text-white border-violet-300'
                    : 'bg-[var(--cg-bg)] text-[var(--cg-ink-muted)] border-[var(--cg-border)]'
                }`}
              >
                {p.label}
              </button>
            ))}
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
                  className={`px-2 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                    deckTheme === id
                      ? 'bg-amber-500/20 text-amber-200 border-amber-400'
                      : 'bg-[var(--cg-bg)] text-[var(--cg-ink-muted)] border-[var(--cg-border)] hover:text-[var(--cg-ink)]'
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
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border flex items-center gap-1 transition cursor-pointer ${
                  rpgMode
                    ? 'bg-orange-500 text-zinc-950 border-orange-300 shadow-sm'
                    : 'bg-[var(--cg-bg)] text-[var(--cg-ink-muted)] border-[var(--cg-border)] hover:text-[var(--cg-ink)]'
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
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border flex items-center gap-1 transition cursor-pointer ${
                  timedMode
                    ? 'bg-rose-500 text-white border-rose-300 shadow-sm'
                    : 'bg-[var(--cg-bg)] text-[var(--cg-ink-muted)] border-[var(--cg-border)] hover:text-[var(--cg-ink)]'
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
          <div className="mb-3 rounded-xl bg-gradient-to-r from-zinc-950 via-slate-900 to-zinc-950 border border-orange-500/30 p-3">
            <div className="flex items-center justify-between gap-3">
              {/* Player Status */}
              <div className={`flex-1 transition-transform ${playerHit ? 'translate-x-1 text-rose-400' : ''}`}>
                <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                  <span className="flex items-center gap-1 text-emerald-300">
                    <Heart className="w-3.5 h-3.5" /> Herói
                  </span>
                  <span className="font-mono text-zinc-200">
                    {playerHp}/100 {playerShield > 0 && <span className="text-sky-300">🛡️+{playerShield}</span>}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-zinc-800 overflow-hidden">
                  <div
                    className="h-full bg-emerald-400 transition-all duration-300"
                    style={{ width: `${playerHp}%` }}
                  />
                </div>
              </div>

              {/* Monster Sprite */}
              <div
                className={`text-3xl select-none transition-transform duration-200 ${
                  monsterHit ? 'scale-125 -rotate-12 brightness-150' : 'animate-bounce'
                }`}
                style={{ filter: `drop-shadow(0 0 10px ${monster.accent})` }}
              >
                {monster.emoji}
              </div>

              {/* Monster Status */}
              <div className="flex-1">
                <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                  <span className="text-orange-300 truncate">{monster.name}</span>
                  <span className="font-mono text-zinc-200">
                    {monsterHp}/{monster.maxHp}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-zinc-800 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-rose-500 to-orange-400 transition-all duration-300"
                    style={{ width: `${Math.max(0, (monsterHp / monster.maxHp) * 100)}%` }}
                  />
                </div>
              </div>
            </div>
            <div className="mt-2 text-[11px] text-center text-amber-200/90 font-medium">
              {battleLog}
            </div>
          </div>
        )}

        {/* Timed Mode Progress Bar */}
        {timedMode && (
          <div className="mb-3">
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="text-[var(--cg-ink-muted)]">
                Tempo restante (combos 2x+ concedem +2s)
              </span>
              <span
                className={`font-mono font-bold ${
                  timeLeft <= 10 ? 'text-rose-400 animate-pulse' : 'text-amber-300'
                }`}
              >
                {timeLeft}s
              </span>
            </div>
            <div className="h-2 rounded-full bg-zinc-900 overflow-hidden border border-white/10">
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
          <div className="rounded-xl bg-[var(--cg-bg)] border border-[var(--cg-border)] py-1.5">
            <div className="text-[10px] text-[var(--cg-ink-muted)]">Jogadas</div>
            <div className="font-bold text-[var(--cg-ink)]">{moves}</div>
          </div>
          <div className="rounded-xl bg-[var(--cg-bg)] border border-[var(--cg-border)] py-1.5">
            <div className="text-[10px] text-[var(--cg-ink-muted)]">
              {timedMode ? 'Restante' : 'Tempo'}
            </div>
            <div
              className={`font-bold font-mono ${
                timedMode && timeLeft <= 10 ? 'text-rose-400' : 'text-[var(--cg-ink)]'
              }`}
            >
              {timedMode ? `${timeLeft}s` : `${seconds}s`}
            </div>
          </div>
          <div className="rounded-xl bg-[var(--cg-bg)] border border-[var(--cg-border)] py-1.5">
            <div className="text-[10px] text-[var(--cg-ink-muted)]">Pontos</div>
            <div className="font-bold text-amber-300 flex items-center justify-center gap-1">
              <span>{score}</span>
              {combo >= 2 && (
                <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-amber-500/20 text-[10px] font-black text-amber-200">
                  <Flame className="w-2.5 h-2.5 mr-0.5 text-orange-400" />
                  {combo}x
                </span>
              )}
            </div>
          </div>
          <div className="rounded-xl bg-[var(--cg-bg)] border border-[var(--cg-border)] py-1.5">
            <div className="text-[10px] text-[var(--cg-ink-muted)]">Recorde</div>
            <div className="font-bold text-emerald-400">
              {bestMoves > 0 ? `${bestMoves} jog.` : '—'}
            </div>
          </div>
        </div>

        {/* 3D Flip Card Grid */}
        <div className={`grid ${preset.colsClass} gap-2.5`} style={{ perspective: '1000px' }}>
          {cards.map((card) => {
            const revealed = card.flipped || card.matched;
            return (
              <button
                key={card.id}
                type="button"
                disabled={timeUp || rpgDefeat}
                onClick={() => handleCardClick(card.id)}
                className="relative aspect-square rounded-xl cursor-pointer focus:outline-none disabled:cursor-not-allowed"
                style={{
                  transformStyle: 'preserve-3d',
                  transition: 'transform 380ms cubic-bezier(0.22, 1, 0.36, 1)',
                  transform: revealed ? 'rotateY(180deg)' : 'rotateY(0deg)',
                }}
              >
                {/* Card Back */}
                <div
                  className={`absolute inset-0 rounded-xl bg-gradient-to-br ${activeDeck.backBg} border-2 ${activeDeck.backBorder} flex items-center justify-center shadow-md`}
                  style={{ backfaceVisibility: 'hidden' }}
                >
                  <div className="w-8 h-8 rounded-full border border-white/15 flex items-center justify-center bg-black/20">
                    <Sparkles className="w-4 h-4" style={{ color: activeDeck.accentColor }} />
                  </div>
                </div>

                {/* Card Front */}
                <div
                  className={`absolute inset-0 rounded-xl border-2 flex flex-col items-center justify-center shadow-lg transition-colors ${
                    card.matched
                      ? 'bg-emerald-950/85 border-emerald-400 shadow-[0_0_14px_rgba(52,211,153,0.28)]'
                      : card.rpgEffect === 'heal'
                        ? 'bg-emerald-950/90 border-emerald-400/80'
                        : card.rpgEffect === 'shield'
                          ? 'bg-sky-950/90 border-sky-400/80'
                          : 'bg-[#161B2B] border-amber-400/70'
                  }`}
                  style={{
                    backfaceVisibility: 'hidden',
                    transform: 'rotateY(180deg)',
                  }}
                >
                  {rpgMode && card.rpgEffect && card.rpgEffect !== 'attack' && (
                    <span
                      className={`absolute top-1 right-1 px-1 py-0.5 rounded text-[8px] font-black uppercase ${
                        card.rpgEffect === 'heal'
                          ? 'bg-emerald-500 text-zinc-950'
                          : 'bg-sky-400 text-zinc-950'
                      }`}
                    >
                      {card.rpgEffect === 'heal' ? 'Cura' : 'Escudo'}
                    </span>
                  )}
                  <span
                    className="text-3xl leading-none drop-shadow-[0_2px_6px_rgba(0,0,0,0.5)]"
                    style={{ color: card.color }}
                  >
                    {card.symbol}
                  </span>
                  <span className="mt-1 text-[10px] font-semibold text-zinc-200">{card.label}</span>
                </div>
              </button>
            );
          })}
        </div>

        {/* RPG Defeat Banner */}
        {rpgDefeat && (
          <div className="mt-4 rounded-xl bg-rose-500/15 border border-rose-400/45 p-3 flex items-center justify-between gap-3">
            <div>
              <div className="text-sm font-black text-rose-300">Derrotado por {monster.name}!</div>
              <div className="text-xs text-zinc-300">
                {score} pontos · maior combo {maxCombo}x
              </div>
            </div>
            <button
              type="button"
              onClick={() => startDeck(preset, deckTheme, timedMode, true, monsterIdx)}
              className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Revanche
            </button>
          </div>
        )}

        {/* Time Up Banner */}
        {timeUp && !allMatched && !rpgDefeat && (
          <div className="mt-4 rounded-xl bg-rose-500/15 border border-rose-400/45 p-3 flex items-center justify-between gap-3">
            <div>
              <div className="text-sm font-black text-rose-300">Tempo Esgotado!</div>
              <div className="text-xs text-zinc-300">
                {score} pontos · maior combo {maxCombo}x
              </div>
            </div>
            <button
              type="button"
              onClick={() => startDeck(preset, deckTheme, timedMode, rpgMode)}
              className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Tentar Novamente
            </button>
          </div>
        )}

        {/* Victory Banner */}
        {allMatched && (
          <div className="mt-4 rounded-xl bg-emerald-500/15 border border-emerald-400/40 p-3 flex items-center justify-between gap-3">
            <div>
              <div className="text-sm font-black text-emerald-300">
                {rpgMode ? `${monster.name} Derrotado!` : 'Memória Completa!'} {'★'.repeat(stars)}
                {'☆'.repeat(3 - stars)}
              </div>
              <div className="text-xs text-zinc-300">
                {moves} jogadas · {seconds}s · {score} pts · Combo máx. {maxCombo}x
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                startDeck(preset, deckTheme, timedMode, rpgMode, rpgMode ? monsterIdx + 1 : monsterIdx)
              }
              className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-bold cursor-pointer"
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
