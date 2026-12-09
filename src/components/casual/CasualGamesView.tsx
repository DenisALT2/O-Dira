import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Crown,
  Gamepad2,
  Grid3X3,
  MessageCircle,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  Zap,
} from 'lucide-react';
import type {
  ArkanyamonWorkspaceData,
  CasualGameId,
  CasualWorkspaceData,
} from '../../types/vault';
import {
  applyChessMove,
  canPlaceTowerAt,
  checkTicTacToeWinner,
  createInitialChessBoard,
  createMemoryDeck,
  DINO_SKINS,
  getAllLegalChessMoves,
  getLegalChessMovesForSquare,
  isKingInCheck,
  pickChessBotMove,
  pickTicTacToeBotMove,
  resolveUnlockedDinoSkins,
  TD_PATH_POINTS,
  TD_TOWER_SPECS,
  type ChessBoard,
  type ChessColor,
  type MemoryCard,
  type TowerKind,
  type TttCell,
} from '../../utils/casualGamesLogic';
import { ArkanyamonView } from '../arkanyamon/ArkanyamonView';

interface CasualGamesViewProps {
  data: CasualWorkspaceData;
  arkanyamonData: ArkanyamonWorkspaceData;
  activeGame: CasualGameId;
  onSelectGame: (game: CasualGameId) => void;
  onUpdateCasual: (updater: (prev: CasualWorkspaceData) => CasualWorkspaceData) => void;
  onUpdateArkanyamon: (updater: (prev: ArkanyamonWorkspaceData) => ArkanyamonWorkspaceData) => void;
  onInviteFriend?: (game: CasualGameId) => void;
  onNotify: (msg: string) => void;
  onRequestGoogleSignIn?: () => void;
  onMajorChange?: () => void;
}

const GAME_LIST: Array<{ id: CasualGameId; label: string; icon: typeof Gamepad2 }> = [
  { id: 'arkanyamon', label: 'Arkanyamon', icon: Sparkles },
  { id: 'xadrez', label: 'Xadrez', icon: Crown },
  { id: 'snake', label: 'Snake Game', icon: Gamepad2 },
  { id: 'dino', label: 'Dino Run', icon: Zap },
  { id: 'velha', label: 'Jogo da Velha', icon: Grid3X3 },
  { id: 'memoria', label: 'Jogo da Memória', icon: Trophy },
  { id: 'tower_defense', label: 'Tower Defense', icon: Shield },
];

const CHESS_GLYPHS: Record<string, string> = {
  wK: '♔',
  wQ: '♕',
  wR: '♖',
  wB: '♗',
  wN: '♘',
  wP: '♙',
  bK: '♚',
  bQ: '♛',
  bR: '♜',
  bB: '♝',
  bN: '♞',
  bP: '♟',
};

// ========================
// 1. XADREZ
// ========================
function ChessGamePanel({
  wins,
  onWin,
}: {
  wins: number;
  onWin: () => void;
}) {
  const [board, setBoard] = useState<ChessBoard>(() => createInitialChessBoard());
  const [turn, setTurn] = useState<ChessColor>('w');
  const [vsBot, setVsBot] = useState(true);
  const [selected, setSelected] = useState<[number, number] | null>(null);
  const [status, setStatus] = useState<'playing' | 'checkmate_w' | 'checkmate_b' | 'stalemate'>('playing');

  const legalMoves = useMemo(() => {
    if (!selected) return [];
    return getLegalChessMovesForSquare(board, selected[0], selected[1]);
  }, [board, selected]);

  const checkStatusAfterMove = useCallback(
    (nextBoard: ChessBoard, nextTurn: ChessColor) => {
      const nextLegal = getAllLegalChessMoves(nextBoard, nextTurn);
      if (nextLegal.length === 0) {
        if (isKingInCheck(nextBoard, nextTurn)) {
          if (nextTurn === 'b') {
            setStatus('checkmate_w');
            onWin();
          } else {
            setStatus('checkmate_b');
          }
        } else {
          setStatus('stalemate');
        }
        return true;
      }
      return false;
    },
    [onWin]
  );

  useEffect(() => {
    if (!vsBot || turn !== 'b' || status !== 'playing') return;
    const timer = setTimeout(() => {
      const botMove = pickChessBotMove(board, 'b');
      if (!botMove) {
        checkStatusAfterMove(board, 'b');
        return;
      }
      const next = applyChessMove(board, botMove);
      setBoard(next);
      setTurn('w');
      checkStatusAfterMove(next, 'w');
    }, 340);
    return () => clearTimeout(timer);
  }, [vsBot, turn, status, board, checkStatusAfterMove]);

  const handleSquareClick = (r: number, c: number) => {
    if (status !== 'playing') return;
    if (vsBot && turn === 'b') return;

    const isLegalTarget = legalMoves.some(([mr, mc]) => mr === r && mc === c);
    if (selected && isLegalTarget) {
      const next = applyChessMove(board, { from: selected, to: [r, c] });
      const nextTurn: ChessColor = turn === 'w' ? 'b' : 'w';
      setBoard(next);
      setSelected(null);
      setTurn(nextTurn);
      checkStatusAfterMove(next, nextTurn);
      return;
    }

    const piece = board[r][c];
    if (piece && piece.color === turn) {
      setSelected([r, c]);
    } else {
      setSelected(null);
    }
  };

  const resetChess = () => {
    setBoard(createInitialChessBoard());
    setTurn('w');
    setSelected(null);
    setStatus('playing');
  };

  const inCheck = isKingInCheck(board, turn);

  return (
    <div className="max-w-3xl mx-auto p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[var(--cg-ink)]">Xadrez</h2>
          <p className="text-xs text-[var(--cg-ink-muted)] tabular-nums">
            {status === 'checkmate_w'
              ? 'Xeque-mate! Brancas venceram.'
              : status === 'checkmate_b'
              ? 'Xeque-mate! Pretas venceram.'
              : status === 'stalemate'
              ? 'Empate por afogamento.'
              : `${turn === 'w' ? 'Vez das Brancas' : 'Vez das Pretas'}${inCheck ? ' · XEQUE!' : ''}`}{' '}
            · Vitórias: {wins}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setVsBot((v) => !v);
              resetChess();
            }}
            className="px-3 py-1.5 text-xs rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink)]"
          >
            Modo: {vsBot ? 'Contra Bot' : '2 Jogadores Local'}
          </button>
          <button
            type="button"
            onClick={resetChess}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg bg-[var(--cg-accent)] text-white"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reiniciar
          </button>
        </div>
      </div>

      <div className="mx-auto w-full max-w-[460px] aspect-square grid grid-cols-8 rounded-xl overflow-hidden border-2 border-[var(--cg-border)] shadow-xl">
        {board.map((row, r) =>
          row.map((cell, c) => {
            const dark = (r + c) % 2 === 1;
            const isSel = selected?.[0] === r && selected?.[1] === c;
            const isTarget = legalMoves.some(([mr, mc]) => mr === r && mc === c);
            return (
              <button
                key={`${r}_${c}`}
                type="button"
                aria-label={`Casa ${String.fromCharCode(65 + c)}${8 - r}`}
                onClick={() => handleSquareClick(r, c)}
                className={`relative flex items-center justify-center text-3xl select-none transition-colors ${
                  isSel
                    ? 'bg-amber-400/50'
                    : dark
                    ? 'bg-[#2B3344]'
                    : 'bg-[#CBD5E1]'
                }`}
              >
                {cell && (
                  <span
                    className={
                      cell.color === 'w'
                        ? 'text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]'
                        : 'text-[#0F172A]'
                    }
                  >
                    {CHESS_GLYPHS[`${cell.color}${cell.type}`]}
                  </span>
                )}
                {isTarget && (
                  <span
                    className={`absolute rounded-full pointer-events-none ${
                      cell
                        ? 'inset-1 border-2 border-emerald-400'
                        : 'w-3 h-3 bg-emerald-400/80'
                    }`}
                  />
                )}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}

// ========================
// 2. SNAKE GAME
// ========================
function SnakeGamePanel({
  bestScore,
  onSaveBest,
}: {
  bestScore: number;
  onSaveBest: (score: number) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<'title' | 'playing' | 'gameover'>('title');
  const [score, setScore] = useState(0);

  const stateRef = useRef({
    snake: [
      { x: 10, y: 10 },
      { x: 9, y: 10 },
      { x: 8, y: 10 },
    ],
    dir: { x: 1, y: 0 },
    nextDir: { x: 1, y: 0 },
    food: { x: 15, y: 10 },
    score: 0,
    phase: 'title' as 'title' | 'playing' | 'gameover',
  });

  const startSnake = useCallback(() => {
    stateRef.current = {
      snake: [
        { x: 10, y: 10 },
        { x: 9, y: 10 },
        { x: 8, y: 10 },
      ],
      dir: { x: 1, y: 0 },
      nextDir: { x: 1, y: 0 },
      food: { x: 15, y: 10 },
      score: 0,
      phase: 'playing',
    };
    setScore(0);
    setPhase('playing');
    document.body.dataset.state = 'playing';
  }, []);

  const changeDir = useCallback((dx: number, dy: number) => {
    const s = stateRef.current;
    if (s.dir.x === -dx && s.dir.y === -dy) return;
    s.nextDir = { x: dx, y: dy };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') {
        e.preventDefault();
        changeDir(0, -1);
      } else if (e.key === 'ArrowDown' || e.key.toLowerCase() === 's') {
        e.preventDefault();
        changeDir(0, 1);
      } else if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') {
        e.preventDefault();
        changeDir(-1, 0);
      } else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') {
        e.preventDefault();
        changeDir(1, 0);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [changeDir]);

  useEffect(() => {
    const draw = () => {
      const c = canvasRef.current;
      if (!c) return;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      const grid = 20;
      const cell = c.width / grid;
      ctx.fillStyle = '#0B1017';
      ctx.fillRect(0, 0, c.width, c.height);

      // Subtle grid
      ctx.strokeStyle = 'rgba(148,163,184,0.06)';
      for (let i = 0; i <= grid; i++) {
        ctx.beginPath();
        ctx.moveTo(i * cell, 0);
        ctx.lineTo(i * cell, c.height);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i * cell);
        ctx.lineTo(c.width, i * cell);
        ctx.stroke();
      }

      const st = stateRef.current;
      // Food
      ctx.fillStyle = '#F43F5E';
      ctx.beginPath();
      ctx.arc(
        st.food.x * cell + cell / 2,
        st.food.y * cell + cell / 2,
        cell * 0.36,
        0,
        Math.PI * 2
      );
      ctx.fill();

      // Snake
      st.snake.forEach((seg, idx) => {
        ctx.fillStyle = idx === 0 ? '#34D399' : '#10B981';
        ctx.fillRect(seg.x * cell + 1.5, seg.y * cell + 1.5, cell - 3, cell - 3);
      });
    };

    draw();
    if (phase !== 'playing') return;

    const timer = setInterval(() => {
      const st = stateRef.current;
      st.dir = st.nextDir;
      const head = { x: st.snake[0].x + st.dir.x, y: st.snake[0].y + st.dir.y };
      if (
        head.x < 0 ||
        head.x >= 20 ||
        head.y < 0 ||
        head.y >= 20 ||
        st.snake.some((s) => s.x === head.x && s.y === head.y)
      ) {
        st.phase = 'gameover';
        setPhase('gameover');
        document.body.dataset.state = 'gameover';
        onSaveBest(st.score);
        return;
      }

      const nextSnake = [head, ...st.snake];
      if (head.x === st.food.x && head.y === st.food.y) {
        st.score += 10;
        setScore(st.score);
        let fx = 0;
        let fy = 0;
        do {
          fx = Math.floor(Math.random() * 20);
          fy = Math.floor(Math.random() * 20);
        } while (nextSnake.some((s) => s.x === fx && s.y === fy));
        st.food = { x: fx, y: fy };
      } else {
        nextSnake.pop();
      }
      st.snake = nextSnake;
      draw();
    }, 115);

    return () => clearInterval(timer);
  }, [phase, onSaveBest]);

  return (
    <div className="max-w-2xl mx-auto p-6 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[var(--cg-ink)]">Snake Game</h2>
          <p className="text-xs text-[var(--cg-ink-muted)] tabular-nums">
            Pontos: <strong className="text-[#34D399]">{score}</strong> · Recorde:{' '}
            <strong>{Math.max(bestScore, score)}</strong>
          </p>
        </div>
        <button
          type="button"
          onClick={startSnake}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg bg-[#10B981] text-white"
        >
          <Play className="w-3.5 h-3.5" />
          {phase === 'playing' ? 'Reiniciar' : 'Iniciar'}
        </button>
      </div>

      <div className="relative mx-auto w-full max-w-[420px] aspect-square rounded-2xl overflow-hidden border border-[var(--cg-border)] bg-[#0B1017]">
        <canvas ref={canvasRef} width={420} height={420} className="w-full h-full block" />
        {phase !== 'playing' && (
          <div className="absolute inset-0 bg-black/65 flex flex-col items-center justify-center gap-3 text-center p-6">
            <div className="text-lg font-semibold text-white">
              {phase === 'gameover' ? `Fim de Jogo · ${score} pts` : 'Pronto para jogar Snake'}
            </div>
            <p className="text-xs text-[#CBD5E1]">Use as setas do teclado ou WASD.</p>
            <button
              type="button"
              data-start="true"
              onClick={startSnake}
              className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#10B981] text-white"
            >
              {phase === 'gameover' ? 'Jogar novamente' : 'Começar'}
            </button>
          </div>
        )}
      </div>

      {/* Touch D-Pad */}
      <div className="flex flex-col items-center gap-1 pt-1">
        <button
          type="button"
          onClick={() => changeDir(0, -1)}
          className="px-4 py-1.5 text-xs rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink)]"
        >
          ▲
        </button>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => changeDir(-1, 0)}
            className="px-4 py-1.5 text-xs rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink)]"
          >
            ◀
          </button>
          <button
            type="button"
            onClick={() => changeDir(0, 1)}
            className="px-4 py-1.5 text-xs rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink)]"
          >
            ▼
          </button>
          <button
            type="button"
            onClick={() => changeDir(1, 0)}
            className="px-4 py-1.5 text-xs rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink)]"
          >
            ▶
          </button>
        </div>
      </div>
    </div>
  );
}

// ========================
// 3. DINO RUN EXTENDED (w/ Skins)
// ========================
function DinoRunPanel({
  bestScore,
  unlockedSkins,
  selectedSkinId,
  onSelectSkin,
  onRecordScore,
}: {
  bestScore: number;
  unlockedSkins: string[];
  selectedSkinId: string;
  onSelectSkin: (skinId: string) => void;
  onRecordScore: (score: number) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<'title' | 'playing' | 'gameover'>('title');
  const [score, setScore] = useState(0);

  const skin = useMemo(
    () => DINO_SKINS.find((s) => s.id === selectedSkinId) || DINO_SKINS[0],
    [selectedSkinId]
  );

  const simRef = useRef({
    y: 0,
    vy: 0,
    jumpsLeft: 2,
    ducking: false,
    speed: 310,
    scoreFloat: 0,
    spawnTimer: 0.9,
    obstacles: [] as Array<{ x: number; w: number; h: number; flying: boolean }>,
    phase: 'title' as 'title' | 'playing' | 'gameover',
  });

  const triggerJump = useCallback(() => {
    const s = simRef.current;
    if (s.phase !== 'playing') return;
    if (s.jumpsLeft > 0) {
      s.vy = s.jumpsLeft === 2 ? 540 : 470;
      s.jumpsLeft -= 1;
    }
  }, []);

  const startDino = useCallback(() => {
    simRef.current = {
      y: 0,
      vy: 0,
      jumpsLeft: 2,
      ducking: false,
      speed: 320,
      scoreFloat: 0,
      spawnTimer: 0.85,
      obstacles: [],
      phase: 'playing',
    };
    setScore(0);
    setPhase('playing');
    document.body.dataset.state = 'playing';
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') {
        e.preventDefault();
        if (simRef.current.phase !== 'playing') startDino();
        else triggerJump();
      } else if (e.key === 'ArrowDown' || e.key.toLowerCase() === 's') {
        e.preventDefault();
        simRef.current.ducking = true;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown' || e.key.toLowerCase() === 's') {
        simRef.current.ducking = false;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [startDino, triggerJump]);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();

    const loop = (now: number) => {
      const rawDt = (now - last) / 1000;
      last = now;
      const dt = Math.min(rawDt, 0.05);

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      const s = simRef.current;

      if (canvas && ctx) {
        if (s.phase === 'playing') {
          s.scoreFloat += dt * 24;
          const intScore = Math.floor(s.scoreFloat);
          setScore(intScore);
          s.speed = Math.min(680, 320 + intScore * 0.35);

          // Physics
          s.y += s.vy * dt;
          s.vy -= 1420 * dt;
          if (s.y <= 0) {
            s.y = 0;
            s.vy = 0;
            s.jumpsLeft = 2;
          }

          // Obstacles
          s.spawnTimer -= dt;
          if (s.spawnTimer <= 0) {
            const flying = intScore > 120 && Math.random() > 0.68;
            s.obstacles.push({
              x: canvas.width + 20,
              w: flying ? 34 : 18 + Math.random() * 14,
              h: flying ? 22 : 28 + Math.random() * 24,
              flying,
            });
            s.spawnTimer = Math.max(0.65, 1.45 - intScore * 0.0012 + Math.random() * 0.4);
          }

          s.obstacles.forEach((o) => {
            o.x -= s.speed * dt;
          });
          s.obstacles = s.obstacles.filter((o) => o.x + o.w > -20);

          // Collision AABB
          const dinoH = s.ducking && s.y === 0 ? 24 : 44;
          const dinoX = 64;
          const dinoYTop = 210 - s.y - dinoH;
          const dinoW = 30;

          for (const o of s.obstacles) {
            const oYTop = o.flying ? 162 : 210 - o.h;
            if (
              dinoX + 4 < o.x + o.w - 3 &&
              dinoX + dinoW - 4 > o.x + 3 &&
              dinoYTop + 4 < oYTop + o.h &&
              dinoYTop + dinoH - 3 > oYTop
            ) {
              s.phase = 'gameover';
              setPhase('gameover');
              document.body.dataset.state = 'gameover';
              onRecordScore(intScore);
              break;
            }
          }
        }

        // Render
        const isNight = Math.floor(s.scoreFloat / 250) % 2 === 1;
        ctx.fillStyle = isNight ? '#0B1120' : '#131C2B';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Ground
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 210);
        ctx.lineTo(canvas.width, 210);
        ctx.stroke();

        // Dino
        const dinoH = s.ducking && s.y === 0 ? 24 : 44;
        const dinoY = 210 - s.y - dinoH;
        if (skin.trail) {
          ctx.fillStyle = `${skin.trail}44`;
          ctx.fillRect(48, dinoY + 6, 18, dinoH - 10);
        }
        ctx.fillStyle = skin.bodyColor;
        ctx.fillRect(64, dinoY, 30, dinoH);
        ctx.fillStyle = skin.bellyColor;
        ctx.fillRect(72, dinoY + 8, 14, Math.max(8, dinoH - 14));
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(86, dinoY + 5, 5, 5); // eye
        ctx.fillStyle = skin.accentColor;
        ctx.fillRect(62, dinoY - 4, 10, 6);

        // Obstacles
        s.obstacles.forEach((o) => {
          const oy = o.flying ? 162 : 210 - o.h;
          ctx.fillStyle = o.flying ? '#F472B6' : '#EF4444';
          ctx.fillRect(o.x, oy, o.w, o.h);
        });
      }

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [skin, onRecordScore]);

  const effectiveUnlocked = useMemo(() => {
    const merged = new Set([...unlockedSkins, ...resolveUnlockedDinoSkins(Math.max(bestScore, score))]);
    return Array.from(merged);
  }, [unlockedSkins, bestScore, score]);

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[var(--cg-ink)]">
            Dino Run Estendido (com Skins)
          </h2>
          <p className="text-xs text-[var(--cg-ink-muted)] tabular-nums">
            Pulo duplo + agachar! Pontos: <strong className="text-white">{score}</strong> · Recorde:{' '}
            <strong className="text-[#34D399]">{Math.max(bestScore, score)}</strong>
          </p>
        </div>
        <button
          type="button"
          onClick={startDino}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg bg-[var(--cg-accent)] text-white"
        >
          <Play className="w-3.5 h-3.5" />
          {phase === 'playing' ? 'Reiniciar' : 'Correr'}
        </button>
      </div>

      <div
        className="relative rounded-2xl overflow-hidden border border-[var(--cg-border)] bg-[#131C2B] cursor-pointer"
        onClick={() => {
          if (phase !== 'playing') startDino();
          else triggerJump();
        }}
      >
        <canvas ref={canvasRef} width={720} height={250} className="w-full h-auto block" />
        {phase !== 'playing' && (
          <div className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center gap-2 text-center p-4">
            <div className="text-lg font-semibold text-white">
              {phase === 'gameover' ? `Fim da Corrida · ${score} pts` : 'Dino Run — Salte para iniciar'}
            </div>
            <p className="text-xs text-[#CBD5E1]">
              Espaço / ↑ para Pulo Duplo · ↓ para Agachar
            </p>
            <button
              type="button"
              data-start="true"
              onClick={(e) => {
                e.stopPropagation();
                startDino();
              }}
              className="px-4 py-2 text-xs font-semibold rounded-xl bg-[var(--cg-accent)] text-white"
            >
              {phase === 'gameover' ? 'Tentar de novo' : 'Começar'}
            </button>
          </div>
        )}
      </div>

      {/* Skins Gallery */}
      <section className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] p-4 space-y-3">
        <div className="text-xs font-semibold text-[var(--cg-ink)]">
          Skins do Dino (desbloqueadas por pontuação)
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {DINO_SKINS.map((sk) => {
            const unlocked = effectiveUnlocked.includes(sk.id);
            const active = selectedSkinId === sk.id;
            return (
              <button
                key={sk.id}
                type="button"
                disabled={!unlocked}
                onClick={() => onSelectSkin(sk.id)}
                className={`p-2.5 rounded-xl border text-left transition-all ${
                  active
                    ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)]'
                    : unlocked
                    ? 'border-[var(--cg-border)] bg-[var(--cg-surface-soft)] hover:border-[var(--cg-accent)]'
                    : 'border-[var(--cg-border)] bg-[#0E1116] opacity-50 cursor-not-allowed'
                }`}
              >
                <div className="flex items-center gap-2 mb-1.5">
                  <span
                    className="w-4 h-4 rounded-sm border border-white/20"
                    style={{ backgroundColor: sk.bodyColor }}
                  />
                  <span className="text-xs font-medium text-[var(--cg-ink)] truncate">
                    {sk.name}
                  </span>
                </div>
                <div className="text-[10px] text-[var(--cg-ink-muted)]">
                  {unlocked ? (active ? 'Equipada' : 'Desbloqueada') : `Desbloqueia com ${sk.unlockScore} pts`}
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}

// ========================
// 4. JOGO DA VELHA
// ========================
function TicTacToePanel({ wins, onWin }: { wins: number; onWin: () => void }) {
  const [board, setBoard] = useState<TttCell[]>(() => Array(9).fill(null));
  const [turn, setTurn] = useState<'X' | 'O'>('X');
  const [vsBot, setVsBot] = useState(true);
  const result = useMemo(() => checkTicTacToeWinner(board), [board]);

  useEffect(() => {
    if (result.winner === 'X') onWin();
  }, [result.winner, onWin]);

  useEffect(() => {
    if (!vsBot || turn !== 'O' || result.winner) return;
    const t = setTimeout(() => {
      const idx = pickTicTacToeBotMove(board, 'O');
      if (idx >= 0) {
        setBoard((prev) => prev.map((v, i) => (i === idx ? 'O' : v)));
        setTurn('X');
      }
    }, 260);
    return () => clearTimeout(t);
  }, [vsBot, turn, result.winner, board]);

  const handleCell = (idx: number) => {
    if (result.winner || board[idx] !== null) return;
    if (vsBot && turn === 'O') return;
    setBoard((prev) => prev.map((v, i) => (i === idx ? turn : v)));
    setTurn((t) => (t === 'X' ? 'O' : 'X'));
  };

  return (
    <div className="max-w-md mx-auto p-6 space-y-4 text-center">
      <div className="flex items-center justify-between">
        <div className="text-left">
          <h2 className="text-lg font-semibold text-[var(--cg-ink)]">Jogo da Velha</h2>
          <p className="text-xs text-[var(--cg-ink-muted)] tabular-nums">
            {result.winner === 'empate'
              ? 'Empate!'
              : result.winner
              ? `Vitória de ${result.winner}!`
              : `Vez de ${turn}`}{' '}
            · Vitórias: {wins}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setVsBot((v) => !v);
              setBoard(Array(9).fill(null));
              setTurn('X');
            }}
            className="px-2.5 py-1.5 text-xs rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink)]"
          >
            {vsBot ? 'vs Bot' : '2P Local'}
          </button>
          <button
            type="button"
            onClick={() => {
              setBoard(Array(9).fill(null));
              setTurn('X');
            }}
            className="p-2 rounded-lg bg-[var(--cg-accent)] text-white"
            aria-label="Reiniciar Jogo da Velha"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2.5 aspect-square">
        {board.map((cell, idx) => {
          const isWinCell = result.line?.includes(idx);
          return (
            <button
              key={idx}
              type="button"
              onClick={() => handleCell(idx)}
              className={`rounded-2xl border text-4xl font-bold flex items-center justify-center transition-colors ${
                isWinCell
                  ? 'border-[#34D399] bg-[#34D399]/15 text-[#34D399]'
                  : 'border-[var(--cg-border)] bg-[var(--cg-surface)] hover:border-[var(--cg-accent)]'
              } ${cell === 'X' ? 'text-[#60A5FA]' : 'text-[#F472B6]'}`}
            >
              {cell}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ========================
// 5. JOGO DA MEMÓRIA
// ========================
function MemoryGamePanel({
  bestMoves,
  onComplete,
}: {
  bestMoves: number;
  onComplete: (moves: number) => void;
}) {
  const [cards, setCards] = useState<MemoryCard[]>(() => createMemoryDeck(8));
  const [openIndices, setOpenIndices] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [locked, setLocked] = useState(false);

  const allMatched = useMemo(() => cards.every((c) => c.matched), [cards]);

  useEffect(() => {
    if (allMatched && moves > 0) onComplete(moves);
  }, [allMatched, moves, onComplete]);

  const flipCard = (idx: number) => {
    if (locked || cards[idx].flipped || cards[idx].matched) return;
    const nextCards = cards.map((c, i) => (i === idx ? { ...c, flipped: true } : c));
    const nextOpen = [...openIndices, idx];
    setCards(nextCards);
    setOpenIndices(nextOpen);

    if (nextOpen.length === 2) {
      setMoves((m) => m + 1);
      setLocked(true);
      const [a, b] = nextOpen;
      if (nextCards[a].symbol === nextCards[b].symbol) {
        setTimeout(() => {
          setCards((prev) =>
            prev.map((c, i) => (i === a || i === b ? { ...c, matched: true } : c))
          );
          setOpenIndices([]);
          setLocked(false);
        }, 280);
      } else {
        setTimeout(() => {
          setCards((prev) =>
            prev.map((c, i) => (i === a || i === b ? { ...c, flipped: false } : c))
          );
          setOpenIndices([]);
          setLocked(false);
        }, 680);
      }
    }
  };

  return (
    <div className="max-w-lg mx-auto p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-[var(--cg-ink)]">Jogo da Memória</h2>
          <p className="text-xs text-[var(--cg-ink-muted)] tabular-nums">
            Jogadas: <strong>{moves}</strong> · Recorde:{' '}
            <strong>{bestMoves > 0 ? `${bestMoves} jogadas` : '—'}</strong>
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setCards(createMemoryDeck(8));
            setOpenIndices([]);
            setMoves(0);
            setLocked(false);
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg bg-[var(--cg-accent)] text-white"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Embaralhar
        </button>
      </div>

      {allMatched && (
        <div className="p-3 rounded-xl bg-[#10B981]/15 border border-[#10B981] text-xs text-[#6EE7B7] text-center font-medium">
          Parabéns! Todos os pares encontrados em {moves} jogadas.
        </div>
      )}

      <div className="grid grid-cols-4 gap-3">
        {cards.map((card, idx) => {
          const shown = card.flipped || card.matched;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => flipCard(idx)}
              aria-label={shown ? card.label : `Carta fechada ${idx + 1}`}
              className={`aspect-square rounded-2xl border text-3xl flex flex-col items-center justify-center transition-all ${
                card.matched
                  ? 'border-[#34D399] bg-[#34D399]/10'
                  : shown
                  ? 'border-[var(--cg-accent)] bg-[var(--cg-surface)]'
                  : 'border-[var(--cg-border)] bg-[var(--cg-surface-soft)] hover:border-[var(--cg-accent)]'
              }`}
              style={shown ? { color: card.color } : undefined}
            >
              {shown ? card.symbol : '?'}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ========================
// 6. TOWER DEFENSE
// ========================
function TowerDefensePanel({
  bestWave,
  onBestWave,
}: {
  bestWave: number;
  onBestWave: (wave: number) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [selectedKind, setSelectedKind] = useState<TowerKind>('arqueiro');
  const [gold, setGold] = useState(140);
  const [lives, setLives] = useState(15);
  const [wave, setWave] = useState(1);
  const [paused, setPaused] = useState(false);
  const [gameOver, setGameOver] = useState(false);

  const simRef = useRef({
    gold: 140,
    lives: 15,
    wave: 1,
    paused: false,
    gameOver: false,
    spawnRemaining: 6,
    spawnTimer: 0.6,
    waveCooldown: 0,
    towers: [] as Array<{ id: string; x: number; y: number; kind: TowerKind; cooldown: number }>,
    enemies: [] as Array<{
      id: string;
      x: number;
      y: number;
      seg: number;
      hp: number;
      maxHp: number;
      speed: number;
      reward: number;
      color: string;
    }>,
    shots: [] as Array<{ x1: number; y1: number; x2: number; y2: number; color: string; ttl: number }>,
  });

  const resetTd = () => {
    simRef.current = {
      gold: 140,
      lives: 15,
      wave: 1,
      paused: false,
      gameOver: false,
      spawnRemaining: 6,
      spawnTimer: 0.5,
      waveCooldown: 0,
      towers: [],
      enemies: [],
      shots: [],
    };
    setGold(140);
    setLives(15);
    setWave(1);
    setPaused(false);
    setGameOver(false);
  };

  useEffect(() => {
    simRef.current.paused = paused;
  }, [paused]);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();

    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const st = simRef.current;

      if (!st.paused && !st.gameOver) {
        // Spawn wave enemies
        if (st.spawnRemaining > 0) {
          st.spawnTimer -= dt;
          if (st.spawnTimer <= 0) {
            const idx = st.spawnRemaining;
            const kindRoll = idx % 3;
            const hpScale = 1 + (st.wave - 1) * 0.35;
            st.enemies.push({
              id: `e_${now}_${idx}`,
              x: TD_PATH_POINTS[0][0],
              y: TD_PATH_POINTS[0][1],
              seg: 1,
              hp: Math.round((kindRoll === 0 ? 75 : kindRoll === 1 ? 42 : 55) * hpScale),
              maxHp: Math.round((kindRoll === 0 ? 75 : kindRoll === 1 ? 42 : 55) * hpScale),
              speed: kindRoll === 1 ? 82 : kindRoll === 0 ? 44 : 60,
              reward: kindRoll === 0 ? 18 : 12,
              color: kindRoll === 0 ? '#F97316' : kindRoll === 1 ? '#38BDF8' : '#EF4444',
            });
            st.spawnRemaining -= 1;
            st.spawnTimer = 0.9;
          }
        } else if (st.enemies.length === 0) {
          st.waveCooldown += dt;
          if (st.waveCooldown >= 1.6) {
            st.wave += 1;
            st.spawnRemaining = 5 + st.wave * 2;
            st.waveCooldown = 0;
            setWave(st.wave);
            onBestWave(st.wave);
          }
        }

        // Move enemies
        const escaped: string[] = [];
        for (const e of st.enemies) {
          const target = TD_PATH_POINTS[e.seg];
          if (!target) {
            escaped.push(e.id);
            continue;
          }
          const dx = target[0] - e.x;
          const dy = target[1] - e.y;
          const dist = Math.hypot(dx, dy);
          if (dist <= e.speed * dt) {
            e.x = target[0];
            e.y = target[1];
            e.seg += 1;
            if (e.seg >= TD_PATH_POINTS.length) escaped.push(e.id);
          } else if (dist > 0) {
            e.x += (dx / dist) * e.speed * dt;
            e.y += (dy / dist) * e.speed * dt;
          }
        }
        if (escaped.length > 0) {
          st.enemies = st.enemies.filter((e) => !escaped.includes(e.id));
          st.lives = Math.max(0, st.lives - escaped.length);
          setLives(st.lives);
          if (st.lives <= 0) {
            st.gameOver = true;
            setGameOver(true);
            onBestWave(st.wave);
          }
        }

        // Towers fire
        for (const tw of st.towers) {
          tw.cooldown -= dt * 1000;
          if (tw.cooldown > 0) continue;
          const spec = TD_TOWER_SPECS[tw.kind];
          const target = st.enemies.find((e) => Math.hypot(e.x - tw.x, e.y - tw.y) <= spec.range);
          if (target) {
            target.hp -= spec.damage;
            tw.cooldown = spec.fireRateMs;
            st.shots.push({
              x1: tw.x,
              y1: tw.y,
              x2: target.x,
              y2: target.y,
              color: spec.color,
              ttl: 0.12,
            });
          }
        }

        // Remove dead enemies
        const dead = st.enemies.filter((e) => e.hp <= 0);
        if (dead.length > 0) {
          const earned = dead.reduce((acc, d) => acc + d.reward, 0);
          st.gold += earned;
          setGold(st.gold);
          st.enemies = st.enemies.filter((e) => e.hp > 0);
        }

        // Shots fade
        st.shots.forEach((sh) => {
          sh.ttl -= dt;
        });
        st.shots = st.shots.filter((sh) => sh.ttl > 0);
      }

      // Draw
      const c = canvasRef.current;
      const ctx = c?.getContext('2d');
      if (c && ctx) {
        ctx.fillStyle = '#0B121D';
        ctx.fillRect(0, 0, c.width, c.height);

        // Path
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 34;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        TD_PATH_POINTS.forEach(([px, py], i) => {
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();

        // Towers
        for (const tw of st.towers) {
          const spec = TD_TOWER_SPECS[tw.kind];
          ctx.beginPath();
          ctx.arc(tw.x, tw.y, spec.range, 0, Math.PI * 2);
          ctx.strokeStyle = `${spec.color}22`;
          ctx.lineWidth = 1;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(tw.x, tw.y, 13, 0, Math.PI * 2);
          ctx.fillStyle = spec.color;
          ctx.fill();
        }

        // Enemies
        for (const e of st.enemies) {
          ctx.beginPath();
          ctx.arc(e.x, e.y, 9, 0, Math.PI * 2);
          ctx.fillStyle = e.color;
          ctx.fill();
          const hpFrac = Math.max(0, e.hp / e.maxHp);
          ctx.fillStyle = '#111827';
          ctx.fillRect(e.x - 11, e.y - 16, 22, 4);
          ctx.fillStyle = '#34D399';
          ctx.fillRect(e.x - 11, e.y - 16, 22 * hpFrac, 4);
        }

        // Shots
        for (const sh of st.shots) {
          ctx.strokeStyle = sh.color;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(sh.x1, sh.y1);
          ctx.lineTo(sh.x2, sh.y2);
          ctx.stroke();
        }
      }

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [onBestWave]);

  const handlePlaceTower = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const c = canvasRef.current;
    if (!c || simRef.current.gameOver) return;
    const rect = c.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * c.width;
    const y = ((e.clientY - rect.top) / rect.height) * c.height;
    const spec = TD_TOWER_SPECS[selectedKind];
    if (simRef.current.gold < spec.cost) return;
    if (!canPlaceTowerAt(x, y, simRef.current.towers)) return;
    simRef.current.towers.push({
      id: `tw_${Date.now()}`,
      x,
      y,
      kind: selectedKind,
      cooldown: 0,
    });
    simRef.current.gold -= spec.cost;
    setGold(simRef.current.gold);
  };

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[var(--cg-ink)]">Tower Defense</h2>
          <p className="text-xs text-[var(--cg-ink-muted)] tabular-nums">
            Onda: <strong>{wave}</strong> (Recorde: {Math.max(bestWave, wave)}) · Ouro:{' '}
            <strong className="text-[#FBBF24]">{gold}</strong> · Vidas:{' '}
            <strong className="text-[#F43F5E]">{lives}</strong>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink)]"
          >
            {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            {paused ? 'Continuar' : 'Pausar'}
          </button>
          <button
            type="button"
            onClick={resetTd}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[var(--cg-accent)] text-white"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reiniciar
          </button>
        </div>
      </div>

      {/* Tower selector dock */}
      <div className="flex flex-wrap items-center gap-2">
        {(Object.keys(TD_TOWER_SPECS) as TowerKind[]).map((k) => {
          const sp = TD_TOWER_SPECS[k];
          const active = selectedKind === k;
          return (
            <button
              key={k}
              type="button"
              onClick={() => setSelectedKind(k)}
              className={`px-3 py-1.5 text-xs rounded-xl border flex items-center gap-2 transition-colors ${
                active
                  ? 'border-[var(--cg-accent)] bg-[var(--cg-surface)] text-[var(--cg-ink)]'
                  : 'border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink-muted)]'
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: sp.color }} />
              <span className="font-medium">{sp.name}</span>
              <span className="font-mono text-[#FBBF24]">{sp.cost}g</span>
            </button>
          );
        })}
        <span className="text-[11px] text-[var(--cg-ink-muted)] ml-auto">
          Clique no mapa (fora da trilha) para construir torres
        </span>
      </div>

      <div className="relative rounded-2xl overflow-hidden border border-[var(--cg-border)] bg-[#0B121D]">
        <canvas
          ref={canvasRef}
          width={680}
          height={380}
          onClick={handlePlaceTower}
          className="w-full h-auto block cursor-crosshair"
        />
        {gameOver && (
          <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center gap-3 text-center">
            <div className="text-xl font-semibold text-white">Base Invadida · Onda {wave}</div>
            <button
              type="button"
              onClick={resetTd}
              className="px-4 py-2 text-xs font-semibold rounded-xl bg-[var(--cg-accent)] text-white"
            >
              Jogar novamente
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ========================
// MAIN CASUAL SHELL
// ========================
export function CasualGamesView({
  data,
  arkanyamonData,
  activeGame,
  onSelectGame,
  onUpdateCasual,
  onUpdateArkanyamon,
  onInviteFriend,
  onNotify,
  onRequestGoogleSignIn,
  onMajorChange,
}: CasualGamesViewProps) {
  const activeGameMeta = GAME_LIST.find((g) => g.id === activeGame) || GAME_LIST[0];
  return (
    <div className="h-full flex flex-col overflow-hidden bg-[var(--cg-bg)]">
      {/* Slim contextual bar: mobile game selector + invite action */}
      <div className="px-4 py-1.5 border-b border-[var(--cg-border)] bg-[var(--cg-surface)]/80 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="hidden lg:flex items-center gap-2 text-xs font-semibold text-[var(--cg-ink)]">
            {activeGameMeta && <activeGameMeta.icon className="w-3.5 h-3.5 text-[#F59E0B]" />}
            <span>{activeGameMeta?.label}</span>
          </div>
          <div className="flex lg:hidden items-center gap-1 overflow-x-auto">
            {GAME_LIST.map(({ id, label, icon: Icon }) => {
              const active = activeGame === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectGame(id)}
                  aria-label={label}
                  title={label}
                  className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-lg whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                      : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="cg-legend">{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {onInviteFriend && (
          <button
            type="button"
            onClick={() => onInviteFriend(activeGame)}
            title="Convidar amigo no Chat"
            aria-label="Convidar amigo no Chat"
            data-custom-id="cas:invite"
            data-custom-label="Convidar"
            data-custom-icon="message-circle"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-lg border border-[var(--cg-border)] bg-[var(--cg-bg)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:border-[var(--cg-accent)] shrink-0"
          >
            <MessageCircle className="w-3.5 h-3.5 text-[#38BDF8]" />
            <span className="cg-legend">Convidar</span>
          </button>
        )}
      </div>

      {/* Active Game Area */}
      <div className="flex-1 min-h-0 overflow-y-auto">
        {activeGame === 'arkanyamon' && (
          <ArkanyamonView
            data={arkanyamonData}
            onUpdateData={onUpdateArkanyamon}
            onNotify={onNotify}
            onRequestGoogleSignIn={onRequestGoogleSignIn}
            onMajorChange={onMajorChange}
          />
        )}
        {activeGame === 'xadrez' && (
          <ChessGamePanel
            wins={data.highScores.chessWins}
            onWin={() =>
              onUpdateCasual((prev) => ({
                ...prev,
                highScores: { ...prev.highScores, chessWins: prev.highScores.chessWins + 1 },
              }))
            }
          />
        )}
        {activeGame === 'snake' && (
          <SnakeGamePanel
            bestScore={data.highScores.snake}
            onSaveBest={(s) => {
              if (s > data.highScores.snake) {
                onUpdateCasual((prev) => ({
                  ...prev,
                  highScores: { ...prev.highScores, snake: s },
                }));
              }
            }}
          />
        )}
        {activeGame === 'dino' && (
          <DinoRunPanel
            bestScore={data.highScores.dino}
            unlockedSkins={data.unlockedDinoSkins}
            selectedSkinId={data.selectedDinoSkin}
            onSelectSkin={(skinId) =>
              onUpdateCasual((prev) => ({ ...prev, selectedDinoSkin: skinId }))
            }
            onRecordScore={(s) => {
              const best = Math.max(data.highScores.dino, s);
              const unlocked = Array.from(
                new Set([...data.unlockedDinoSkins, ...resolveUnlockedDinoSkins(best)])
              );
              onUpdateCasual((prev) => ({
                ...prev,
                highScores: { ...prev.highScores, dino: best },
                unlockedDinoSkins: unlocked,
              }));
            }}
          />
        )}
        {activeGame === 'velha' && (
          <TicTacToePanel
            wins={data.highScores.tttWins}
            onWin={() =>
              onUpdateCasual((prev) => ({
                ...prev,
                highScores: { ...prev.highScores, tttWins: prev.highScores.tttWins + 1 },
              }))
            }
          />
        )}
        {activeGame === 'memoria' && (
          <MemoryGamePanel
            bestMoves={data.highScores.memoryBestMoves}
            onComplete={(moves) =>
              onUpdateCasual((prev) => ({
                ...prev,
                highScores: {
                  ...prev.highScores,
                  memoryBestMoves:
                    prev.highScores.memoryBestMoves === 0
                      ? moves
                      : Math.min(prev.highScores.memoryBestMoves, moves),
                },
              }))
            }
          />
        )}
        {activeGame === 'tower_defense' && (
          <TowerDefensePanel
            bestWave={data.highScores.towerDefenseBestWave}
            onBestWave={(w) => {
              if (w > data.highScores.towerDefenseBestWave) {
                onUpdateCasual((prev) => ({
                  ...prev,
                  highScores: { ...prev.highScores, towerDefenseBestWave: w },
                }));
              }
            }}
          />
        )}
      </div>
    </div>
  );
}
