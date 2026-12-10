import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Crown,
  Infinity as InfinityIcon,
  RotateCcw,
  Sparkles,
  Swords,
  Trophy,
  Undo2,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  applyBoltTicTacToeMove,
  applyChessMove,
  CHESS_PIECE_VALUES,
  checkTicTacToeWinner,
  createInitialCastlingRights,
  createInitialChessBoard,
  createMemoryDeck,
  formatChessMoveNotation,
  getAllLegalChessMoves,
  getLegalChessMovesForSquare,
  isKingInCheck,
  pickChessBotMove,
  pickTicTacToeBotMove,
  updateCastlingRights,
  type ChessBoard,
  type ChessCastlingRights,
  type ChessColor,
  type ChessDifficulty,
  type ChessMove,
  type ChessPiece,
  type ChessPieceType,
  type MemoryCard,
  type TttCell,
  type TttDifficulty,
} from '../../../utils/casualGamesLogic';
import { casualSfx, isCasualAudioMuted, setCasualAudioMuted } from '../../../utils/casualAudio';



// ========================
// 3. JOGO DA MEMÓRIA PREMIUM (3D Flip, 3 Tamanhos, Combo, ★★★)
// ========================
type MemoryPreset = { id: '4x3' | '4x4' | '6x4'; label: string; pairs: number; colsClass: string };
const MEMORY_PRESETS: MemoryPreset[] = [
  { id: '4x3', label: '4×3 (Fácil)', pairs: 6, colsClass: 'grid-cols-4' },
  { id: '4x4', label: '4×4 (Padrão)', pairs: 8, colsClass: 'grid-cols-4' },
  { id: '6x4', label: '6×4 (Mestre)', pairs: 12, colsClass: 'grid-cols-6' },
];

export function MemoryGamePanel({
  bestMoves,
  onComplete,
}: {
  bestMoves: number;
  onComplete: (moves: number) => void;
}) {
  const [preset, setPreset] = useState<MemoryPreset>(MEMORY_PRESETS[1]);
  const [cards, setCards] = useState<MemoryCard[]>(() => createMemoryDeck(8));
  const [flippedIds, setFlippedIds] = useState<string[]>([]);
  const [moves, setMoves] = useState(0);
  const [combo, setCombo] = useState(0);
  const [score, setScore] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [locked, setLocked] = useState(false);

  const allMatched = cards.length > 0 && cards.every((c) => c.matched);

  useEffect(() => {
    if (allMatched || moves === 0) return;
    const t = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [allMatched, moves]);

  const startDeck = (nextPreset: MemoryPreset) => {
    setPreset(nextPreset);
    setCards(createMemoryDeck(nextPreset.pairs));
    setFlippedIds([]);
    setMoves(0);
    setCombo(0);
    setScore(0);
    setSeconds(0);
    setLocked(false);
    casualSfx.switch();
  };

  const handleCardClick = (id: string) => {
    if (locked || allMatched) return;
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
        setScore((s) => s + 100 * nextCombo);
        window.setTimeout(() => {
          const matched = nextCards.map((c) =>
            c.id === idA || c.id === idB ? { ...c, matched: true } : c
          );
          setCards(matched);
          setFlippedIds([]);
          setLocked(false);
          if (matched.every((c) => c.matched)) {
            casualSfx.victory();
            onComplete(nextMoves);
          } else {
            casualSfx.match();
          }
        }, 280);
      } else {
        setCombo(0);
        window.setTimeout(() => {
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

  return (
    <div className="w-full h-full flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-2xl rounded-2xl bg-[var(--cg-surface)] border border-[var(--cg-border)] p-5 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-400" />
            <h3 className="text-base font-bold text-[var(--cg-ink)]">Jogo da Memória</h3>
          </div>
          <div className="flex items-center gap-1.5">
            {MEMORY_PRESETS.map((p) => (
              <button
                key={p.id}
                onClick={() => startDeck(p)}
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

        {/* Live Telemetry */}
        <div className="grid grid-cols-4 gap-2 mb-4 text-center text-xs">
          <div className="rounded-xl bg-[var(--cg-bg)] border border-[var(--cg-border)] py-2">
            <div className="text-[10px] text-[var(--cg-ink-muted)]">Jogadas</div>
            <div className="font-bold text-[var(--cg-ink)]">{moves}</div>
          </div>
          <div className="rounded-xl bg-[var(--cg-bg)] border border-[var(--cg-border)] py-2">
            <div className="text-[10px] text-[var(--cg-ink-muted)]">Tempo</div>
            <div className="font-bold font-mono text-[var(--cg-ink)]">{seconds}s</div>
          </div>
          <div className="rounded-xl bg-[var(--cg-bg)] border border-[var(--cg-border)] py-2">
            <div className="text-[10px] text-[var(--cg-ink-muted)]">Pontos</div>
            <div className="font-bold text-amber-300">
              {score} {combo > 1 ? `(${combo}x)` : ''}
            </div>
          </div>
          <div className="rounded-xl bg-[var(--cg-bg)] border border-[var(--cg-border)] py-2">
            <div className="text-[10px] text-[var(--cg-ink-muted)]">Recorde</div>
            <div className="font-bold text-emerald-400">
              {bestMoves > 0 ? `${bestMoves} jog.` : '—'}
            </div>
          </div>
        </div>

        {/* 3D Flip Card Grid */}
        <div className={`grid ${preset.colsClass} gap-2.5`} style={{ perspective: '900px' }}>
          {cards.map((card) => {
            const revealed = card.flipped || card.matched;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => handleCardClick(card.id)}
                className="relative aspect-square rounded-xl cursor-pointer focus:outline-none"
                style={{
                  transformStyle: 'preserve-3d',
                  transition: 'transform 340ms cubic-bezier(0.22, 1, 0.36, 1)',
                  transform: revealed ? 'rotateY(180deg)' : 'rotateY(0deg)',
                }}
              >
                {/* Card Back */}
                <div
                  className="absolute inset-0 rounded-xl bg-gradient-to-br from-indigo-900 to-slate-900 border-2 border-indigo-400/30 flex items-center justify-center shadow-md hover:border-indigo-300/60"
                  style={{ backfaceVisibility: 'hidden' }}
                >
                  <Sparkles className="w-5 h-5 text-indigo-300/60" />
                </div>

                {/* Card Front */}
                <div
                  className={`absolute inset-0 rounded-xl border-2 flex flex-col items-center justify-center shadow-lg ${
                    card.matched
                      ? 'bg-emerald-950/80 border-emerald-400'
                      : 'bg-[#181C2A] border-amber-400/60'
                  }`}
                  style={{
                    backfaceVisibility: 'hidden',
                    transform: 'rotateY(180deg)',
                  }}
                >
                  <span className="text-3xl leading-none" style={{ color: card.color }}>
                    {card.symbol}
                  </span>
                  <span className="mt-1 text-[10px] font-medium text-zinc-300">{card.label}</span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Victory Banner */}
        {allMatched && (
          <div className="mt-4 rounded-xl bg-emerald-500/15 border border-emerald-400/40 p-3 flex items-center justify-between gap-3">
            <div>
              <div className="text-sm font-black text-emerald-300">
                Memória Completa! {'★'.repeat(stars)}{'☆'.repeat(3 - stars)}
              </div>
              <div className="text-xs text-zinc-300">
                {moves} jogadas · {seconds}s · {score} pontos
              </div>
            </div>
            <button
              onClick={() => startDeck(preset)}
              className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-bold cursor-pointer"
            >
              Jogar Novamente
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default MemoryGamePanel;
