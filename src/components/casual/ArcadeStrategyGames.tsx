import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowUpCircle,
  FastForward,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Shuffle,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  buildWaveEnemies,
  canPlaceTowerAt,
  DINO_SKINS,
  generateRandomTdPath,
  generateTdTrees,
  getTowerUpgradeStats,
  TD_DIFFICULTY_SPECS,
  TD_ENEMY_SPECS,
  TD_MAP_SIZE_SPECS,
  TD_TOWER_SPECS,
  type TdDifficulty,
  type TdEnemyKind,
  type TdMapSize,
  type TowerKind,
} from '../../utils/casualGamesLogic';
import { casualSfx, isCasualAudioMuted, setCasualAudioMuted } from '../../utils/casualAudio';

// ========================
// 1. SNAKE GAME PREMIUM (60 FPS Interpolated, 3 Modes, Golden Apple, Combo, Particles)
// ========================
type SnakeMode = 'classico' | 'sem_paredes' | 'turbo';

interface SnakeParticle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

interface FloatingPopup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

export function SnakeGamePanel({
  bestScore,
  onSaveBest,
}: {
  bestScore: number;
  onSaveBest: (score: number) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [mode, setMode] = useState<SnakeMode>('classico');
  const [phase, setPhase] = useState<'title' | 'playing' | 'paused' | 'gameover'>('title');
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(1);
  const [muted, setMuted] = useState(isCasualAudioMuted());

  const phaseRef = useRef(phase);
  const modeRef = useRef(mode);
  const bestRef = useRef(bestScore);
  const onSaveBestRef = useRef(onSaveBest);
  const restartRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    phaseRef.current = phase;
    document.body.dataset.state = phase;
    return () => {
      if (document.body.dataset.state === phase) delete document.body.dataset.state;
    };
  }, [phase]);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    bestRef.current = bestScore;
  }, [bestScore]);

  useEffect(() => {
    onSaveBestRef.current = onSaveBest;
  }, [onSaveBest]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const GRID = 20;
    const CELL = 24; // 480x480 crisp canvas

    let snake: Array<{ x: number; y: number }> = [
      { x: 10, y: 10 },
      { x: 9, y: 10 },
      { x: 8, y: 10 },
    ];
    let prevSnake: Array<{ x: number; y: number }> = snake.map((s) => ({ ...s }));
    let dir = { x: 1, y: 0 };
    const dirQueue: Array<{ x: number; y: number }> = [];
    let food = { x: 15, y: 10 };
    let goldenFood: { x: number; y: number; ttl: number } | null = null;
    let curScore = 0;
    let curCombo = 1;
    let comboTimer = 0;
    let accum = 0;
    let shake = 0;
    let popups: FloatingPopup[] = [];

    const particles: SnakeParticle[] = Array.from({ length: 48 }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      color: '#34D399',
    }));

    const spawnBurst = (gx: number, gy: number, color: string, count = 12) => {
      let n = 0;
      for (const p of particles) {
        if (!p.active) {
          p.active = true;
          p.x = gx * CELL + CELL / 2;
          p.y = gy * CELL + CELL / 2;
          const a = Math.random() * Math.PI * 2;
          const spd = 45 + Math.random() * 140;
          p.vx = Math.cos(a) * spd;
          p.vy = Math.sin(a) * spd;
          p.life = 0.36 + Math.random() * 0.2;
          p.color = color;
          n++;
          if (n >= count) break;
        }
      }
    };

    const randomFreeCell = () => {
      for (let tries = 0; tries < 80; tries++) {
        const x = Math.floor(Math.random() * GRID);
        const y = Math.floor(Math.random() * GRID);
        if (!snake.some((s) => s.x === x && s.y === y)) return { x, y };
      }
      return { x: 2, y: 2 };
    };

    const resetGame = () => {
      snake = [
        { x: 10, y: 10 },
        { x: 9, y: 10 },
        { x: 8, y: 10 },
      ];
      prevSnake = snake.map((s) => ({ ...s }));
      dir = { x: 1, y: 0 };
      dirQueue.length = 0;
      food = randomFreeCell();
      goldenFood = null;
      curScore = 0;
      curCombo = 1;
      comboTimer = 0;
      accum = 0;
      shake = 0;
      popups = [];
      setScore(0);
      setCombo(1);
      setPhase('playing');
      casualSfx.match();
    };
    restartRef.current = resetGame;

    const queueDir = (nx: number, ny: number) => {
      const last = dirQueue.length > 0 ? dirQueue[dirQueue.length - 1] : dir;
      if (last.x === -nx && last.y === -ny) return;
      if (last.x === nx && last.y === ny) return;
      if (dirQueue.length < 2) dirQueue.push({ x: nx, y: ny });
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (phaseRef.current === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        resetGame();
        return;
      }
      if (e.code === 'KeyP' || e.code === 'Escape') {
        if (phaseRef.current === 'playing') setPhase('paused');
        else if (phaseRef.current === 'paused') setPhase('playing');
        return;
      }
      if (e.code === 'KeyR' && phaseRef.current === 'gameover') {
        resetGame();
        return;
      }
      if (phaseRef.current !== 'playing') return;
      if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        queueDir(0, -1);
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        queueDir(0, 1);
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        queueDir(-1, 0);
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        queueDir(1, 0);
      }
    };

    window.addEventListener('keydown', onKeyDown);

    let rafId = 0;
    let prevTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
      prevTime = now;

      const baseStep =
        modeRef.current === 'turbo'
          ? Math.max(0.055, 0.095 - curScore * 0.00018)
          : Math.max(0.075, 0.135 - curScore * 0.00022);

      if (phaseRef.current === 'playing') {
        if (comboTimer > 0) {
          comboTimer -= dt;
          if (comboTimer <= 0) {
            curCombo = 1;
            setCombo(1);
          }
        }
        if (goldenFood) {
          goldenFood.ttl -= dt;
          if (goldenFood.ttl <= 0) goldenFood = null;
        }
        if (shake > 0) shake = Math.max(0, shake - dt * 28);

        accum += dt;
        while (accum >= baseStep) {
          accum -= baseStep;
          prevSnake = snake.map((s) => ({ ...s }));
          if (dirQueue.length > 0) dir = dirQueue.shift()!;

          let nx = snake[0].x + dir.x;
          let ny = snake[0].y + dir.y;

          if (modeRef.current === 'sem_paredes') {
            nx = (nx + GRID) % GRID;
            ny = (ny + GRID) % GRID;
          } else if (nx < 0 || nx >= GRID || ny < 0 || ny >= GRID) {
            shake = 9;
            casualSfx.defeat();
            if (curScore > bestRef.current) onSaveBestRef.current(curScore);
            setPhase('gameover');
            break;
          }

          if (snake.some((s) => s.x === nx && s.y === ny)) {
            shake = 9;
            casualSfx.defeat();
            if (curScore > bestRef.current) onSaveBestRef.current(curScore);
            setPhase('gameover');
            break;
          }

          snake.unshift({ x: nx, y: ny });

          let ate = false;
          if (nx === food.x && ny === food.y) {
            ate = true;
            const gained = 10 * curCombo;
            curScore += gained;
            curCombo = Math.min(5, curCombo + 1);
            comboTimer = 4.2;
            setScore(curScore);
            setCombo(curCombo);
            if (curScore > bestRef.current) onSaveBestRef.current(curScore);
            spawnBurst(nx, ny, '#F43F5E', 12);
            popups.push({
              x: nx * CELL + CELL / 2,
              y: ny * CELL,
              text: `+${gained}`,
              color: '#FDE047',
              life: 0.75,
            });
            casualSfx.eat();
            food = randomFreeCell();
            if (!goldenFood && Math.random() < 0.28) {
              const gf = randomFreeCell();
              goldenFood = { ...gf, ttl: 6.5 };
            }
          } else if (goldenFood && nx === goldenFood.x && ny === goldenFood.y) {
            ate = true;
            const gained = 35 * curCombo;
            curScore += gained;
            curCombo = Math.min(5, curCombo + 1);
            comboTimer = 5.0;
            setScore(curScore);
            setCombo(curCombo);
            if (curScore > bestRef.current) onSaveBestRef.current(curScore);
            spawnBurst(nx, ny, '#FACC15', 18);
            popups.push({
              x: nx * CELL + CELL / 2,
              y: ny * CELL,
              text: `+${gained} ★`,
              color: '#FACC15',
              life: 0.9,
            });
            casualSfx.gem();
            goldenFood = null;
          }

          if (!ate) {
            snake.pop();
          } else {
            prevSnake.push({ ...prevSnake[prevSnake.length - 1] });
          }
        }
      }

      // Step particles & floating popups
      for (const p of particles) {
        if (!p.active) continue;
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.life <= 0) p.active = false;
      }
      popups = popups.filter((pp) => {
        pp.life -= dt;
        pp.y -= 36 * dt;
        return pp.life > 0;
      });

      // Render 480x480 Arena
      ctx.save();
      if (shake > 0) {
        ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      }

      // Dark checkerboard meadow
      for (let r = 0; r < GRID; r++) {
        for (let c = 0; c < GRID; c++) {
          ctx.fillStyle = (r + c) % 2 === 0 ? '#0C1220' : '#10182B';
          ctx.fillRect(c * CELL, r * CELL, CELL, CELL);
        }
      }

      // Regular Apple with layered radial shading, leaf & specular shine
      const pulse = 1 + Math.sin(now / 160) * 0.1;
      const fx = food.x * CELL + CELL / 2;
      const fy = food.y * CELL + CELL / 2;
      ctx.fillStyle = 'rgba(244, 63, 94, 0.25)';
      ctx.beginPath();
      ctx.arc(fx, fy, 11.5 * pulse, 0, Math.PI * 2);
      ctx.fill();
      const appleGrad = ctx.createRadialGradient(fx - 2.5, fy - 2.5, 1.5, fx, fy, 8.5 * pulse);
      appleGrad.addColorStop(0, '#FDA4AF');
      appleGrad.addColorStop(0.45, '#F43F5E');
      appleGrad.addColorStop(1, '#9F1239');
      ctx.fillStyle = appleGrad;
      ctx.beginPath();
      ctx.arc(fx, fy, 7.8 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath();
      ctx.ellipse(fx - 2.5, fy - 2.8, 2.2, 1.3, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#78350F';
      ctx.fillRect(fx - 0.8, fy - 11.2, 1.8, 4.2);
      ctx.fillStyle = '#4ADE80';
      ctx.beginPath();
      ctx.ellipse(fx + 3, fy - 10, 3.2, 1.6, -0.45, 0, Math.PI * 2);
      ctx.fill();

      // Golden Star Apple with metallic gleam
      if (goldenFood) {
        const gx = goldenFood.x * CELL + CELL / 2;
        const gy = goldenFood.y * CELL + CELL / 2;
        ctx.fillStyle = 'rgba(250, 204, 21, 0.34)';
        ctx.beginPath();
        ctx.arc(gx, gy, 13.5 * pulse, 0, Math.PI * 2);
        ctx.fill();
        const goldGrad = ctx.createRadialGradient(gx - 2.5, gy - 2.5, 1.5, gx, gy, 9);
        goldGrad.addColorStop(0, '#FEF9C3');
        goldGrad.addColorStop(0.5, '#FACC15');
        goldGrad.addColorStop(1, '#B45309');
        ctx.fillStyle = goldGrad;
        ctx.beginPath();
        ctx.arc(gx, gy, 8.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(gx - 2.6, gy - 2.6, 2.1, 0, Math.PI * 2);
        ctx.fill();
      }

      // Smoothly interpolated snake segments with textured emerald scales & shading
      const alpha = phaseRef.current === 'playing' ? Math.min(1, accum / baseStep) : 1;
      const interpPts = snake.map((cur, i) => {
        const prev = prevSnake[i] || cur;
        const wrapJump = Math.abs(cur.x - prev.x) > 1 || Math.abs(cur.y - prev.y) > 1;
        const ix = wrapJump ? cur.x : prev.x + (cur.x - prev.x) * alpha;
        const iy = wrapJump ? cur.y : prev.y + (cur.y - prev.y) * alpha;
        return { px: ix * CELL + CELL / 2, py: iy * CELL + CELL / 2, wrapJump };
      });

      // Soft ground drop-shadow along body
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let i = interpPts.length - 1; i > 0; i--) {
        const a = interpPts[i];
        const b = interpPts[i - 1];
        if (Math.hypot(a.px - b.px, a.py - b.py) > CELL * 2) continue;
        const t = i / Math.max(1, interpPts.length);
        ctx.strokeStyle = 'rgba(0,0,0,0.38)';
        ctx.lineWidth = Math.max(13, 21 - t * 6);
        ctx.beginPath();
        ctx.moveTo(a.px + 2, a.py + 3);
        ctx.lineTo(b.px + 2, b.py + 3);
        ctx.stroke();

        ctx.strokeStyle = i % 2 === 0 ? '#10B981' : '#059669';
        ctx.lineWidth = Math.max(12, 19.5 - t * 6);
        ctx.beginPath();
        ctx.moveTo(a.px, a.py);
        ctx.lineTo(b.px, b.py);
        ctx.stroke();
      }

      for (let i = interpPts.length - 1; i >= 0; i--) {
        const { px, py } = interpPts[i];
        const t = i / Math.max(1, interpPts.length);
        const radius = i === 0 ? 11.4 : Math.max(6.2, 9.8 - t * 3);

        const segGrad = ctx.createRadialGradient(px - radius * 0.3, py - radius * 0.3, 1, px, py, radius);
        if (i === 0) {
          segGrad.addColorStop(0, '#6EE7B7');
          segGrad.addColorStop(0.55, '#10B981');
          segGrad.addColorStop(1, '#047857');
        } else if (i % 2 === 0) {
          segGrad.addColorStop(0, '#34D399');
          segGrad.addColorStop(0.65, '#059669');
          segGrad.addColorStop(1, '#064E3B');
        } else {
          segGrad.addColorStop(0, '#10B981');
          segGrad.addColorStop(0.65, '#047857');
          segGrad.addColorStop(1, '#022C22');
        }
        ctx.fillStyle = segGrad;
        ctx.beginPath();
        ctx.arc(px, py, radius, 0, Math.PI * 2);
        ctx.fill();

        // Dorsal scale diamond pattern on body segments
        if (i > 0 && i % 2 === 0) {
          ctx.fillStyle = 'rgba(167, 243, 208, 0.36)';
          ctx.beginPath();
          ctx.moveTo(px, py - radius * 0.48);
          ctx.lineTo(px + radius * 0.42, py);
          ctx.lineTo(px, py + radius * 0.48);
          ctx.lineTo(px - radius * 0.42, py);
          ctx.closePath();
          ctx.fill();
        }

        if (i === 0) {
          // Forked tongue + brow ridge + glossy eyes
          const tongue = Math.sin(now / 90) > 0.15 ? 7 : 2;
          ctx.strokeStyle = '#FB7185';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(px + dir.x * 9.5, py + dir.y * 9.5);
          ctx.lineTo(px + dir.x * (9.5 + tongue), py + dir.y * (9.5 + tongue));
          ctx.stroke();

          const perpX = -dir.y * 4.3;
          const perpY = dir.x * 4.3;
          ctx.fillStyle = '#FEF3C7';
          ctx.beginPath();
          ctx.arc(px + dir.x * 3.2 + perpX, py + dir.y * 3.2 + perpY, 3.1, 0, Math.PI * 2);
          ctx.arc(px + dir.x * 3.2 - perpX, py + dir.y * 3.2 - perpY, 3.1, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#090D16';
          ctx.beginPath();
          ctx.arc(px + dir.x * 4.3 + perpX, py + dir.y * 4.3 + perpY, 1.5, 0, Math.PI * 2);
          ctx.arc(px + dir.x * 4.3 - perpX, py + dir.y * 4.3 - perpY, 1.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(px + dir.x * 3.7 + perpX - 0.7, py + dir.y * 3.7 + perpY - 0.7, 0.7, 0, Math.PI * 2);
          ctx.arc(px + dir.x * 3.7 - perpX - 0.7, py + dir.y * 3.7 - perpY - 0.7, 0.7, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Pooled particles
      for (const p of particles) {
        if (!p.active) continue;
        ctx.globalAlpha = Math.max(0, p.life * 2);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Floating popups
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      for (const pp of popups) {
        ctx.globalAlpha = Math.min(1, pp.life * 1.5);
        ctx.fillStyle = pp.color;
        ctx.fillText(pp.text, pp.x, pp.y);
      }
      ctx.globalAlpha = 1;
      ctx.restore();

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  return (
    <div className="w-full h-full flex flex-col items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-[480px] flex items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2 text-xs">
          <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-bold">
            Pontos: {score} {combo > 1 ? `(${combo}x)` : ''}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink-muted)]">
            Recorde: <strong className="text-amber-300">{Math.max(bestScore, score)}</strong>
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => {
              const next = !muted;
              setCasualAudioMuted(next);
              setMuted(next);
            }}
            className="p-1.5 rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink-muted)] cursor-pointer"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
          {phase === 'playing' || phase === 'paused' ? (
            <button
              onClick={() => setPhase((p) => (p === 'paused' ? 'playing' : 'paused'))}
              className="p-1.5 rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink)] cursor-pointer"
            >
              {phase === 'paused' ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            </button>
          ) : null}
        </div>
      </div>

      <div className="relative w-full max-w-[480px] aspect-square rounded-2xl overflow-hidden border-2 border-emerald-500/30 shadow-2xl bg-[#0C1220]">
        <canvas ref={canvasRef} width={480} height={480} className="w-full h-full block" />

        {phase === 'title' && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#090d16]/88 p-5">
            <div className="w-full max-w-xs rounded-2xl bg-[#111827] border border-emerald-400/30 p-6 text-center shadow-2xl">
              <h3 className="text-2xl font-black text-emerald-400">SNAKE NÉON</h3>
              <p className="mt-1 text-xs text-zinc-300">
                Movimento suave 60 FPS, Maçã Dourada e multiplicador de combo!
              </p>
              <div className="mt-4 flex justify-center gap-1.5">
                {(['classico', 'sem_paredes', 'turbo'] as SnakeMode[]).map((m) => (
                  <button
                    key={m}
                    onClick={() => setMode(m)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                      mode === m
                        ? 'bg-emerald-500 text-zinc-950 border-emerald-300'
                        : 'bg-zinc-900 text-zinc-300 border-white/10'
                    }`}
                  >
                    {m === 'classico' ? 'Clássico' : m === 'sem_paredes' ? 'Sem Paredes' : 'Turbo'}
                  </button>
                ))}
              </div>
              <button
                data-start="true"
                onClick={() => restartRef.current?.()}
                className="mt-4 w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black text-sm cursor-pointer"
              >
                JOGAR AGORA
              </button>
            </div>
          </div>
        )}

        {phase === 'paused' && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/75">
            <div className="rounded-2xl bg-[#111827] border border-white/15 p-6 text-center">
              <h4 className="text-lg font-bold text-white mb-3">Pausado</h4>
              <button
                onClick={() => setPhase('playing')}
                className="px-5 py-2 rounded-xl bg-emerald-500 text-zinc-950 font-bold text-xs cursor-pointer"
              >
                Continuar
              </button>
            </div>
          </div>
        )}

        {phase === 'gameover' && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/80 p-4">
            <div className="w-full max-w-xs rounded-2xl bg-[#161018] border border-rose-500/40 p-6 text-center shadow-2xl">
              <h4 className="text-xl font-black text-rose-400">FIM DE JOGO!</h4>
              <p className="mt-2 text-sm text-zinc-200">
                Pontuação: <strong className="text-amber-300">{score}</strong>
              </p>
              <button
                onClick={() => restartRef.current?.()}
                className="mt-4 w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-sm cursor-pointer"
              >
                Jogar Novamente (R)
              </button>
            </div>
          </div>
        )}
      </div>

      <p className="mt-2 text-[11px] text-[var(--cg-ink-muted)]">
        WASD ou Setas para mover · P para pausar · Pegue Maçãs Douradas para bônus!
      </p>
    </div>
  );
}

// ========================
// 2. DINO RUN PREMIUM (Double Jump + Duck, Pterodactyls, Golden Feathers, Shield, Day/Night Sky)
// ========================
export function DinoRunPanel({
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
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'title' | 'playing' | 'gameover'>('title');
  const [score, setScore] = useState(0);
  const [hasShield, setHasShield] = useState(false);

  const skinRef = useRef(DINO_SKINS.find((s) => s.id === selectedSkinId) || DINO_SKINS[0]);
  const phaseRef = useRef(phase);
  const onRecordScoreRef = useRef(onRecordScore);
  const startRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    skinRef.current = DINO_SKINS.find((s) => s.id === selectedSkinId) || DINO_SKINS[0];
  }, [selectedSkinId]);

  useEffect(() => {
    onRecordScoreRef.current = onRecordScore;
  }, [onRecordScore]);

  useEffect(() => {
    phaseRef.current = phase;
    document.body.dataset.state = phase;
    return () => {
      if (document.body.dataset.state === phase) delete document.body.dataset.state;
    };
  }, [phase]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 760;
    const H = 290;
    const GROUND_Y = 236;

    let dinoY = GROUND_Y - 46;
    let dinoVy = 0;
    let jumpsLeft = 2;
    let ducking = false;
    let shield = false;
    let invuln = 0;
    let speed = 340;
    let distScore = 0;
    let spawnCooldown = 1.1;
    let bonusCooldown = 3.2;
    let groundOffset = 0;
    let mountainOffset = 0;
    let hitstop = 0;

    type Obstacle = { x: number; y: number; w: number; h: number; kind: 'cactus_s' | 'cactus_t' | 'ptero'; wing: number };
    type Pickup = { x: number; y: number; kind: 'feather' | 'shield' };
    let obstacles: Obstacle[] = [];
    let pickups: Pickup[] = [];

    const dust = Array.from({ length: 24 }, () => ({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, color: '#CBD5E1' }));
    const spawnDust = (x: number, y: number, color = '#CBD5E1', count = 6) => {
      let n = 0;
      for (const p of dust) {
        if (!p.active) {
          p.active = true;
          p.x = x;
          p.y = y;
          p.vx = -60 - Math.random() * 80;
          p.vy = -25 - Math.random() * 55;
          p.life = 0.28 + Math.random() * 0.2;
          p.color = color;
          n++;
          if (n >= count) break;
        }
      }
    };

    const startRun = () => {
      dinoY = GROUND_Y - 46;
      dinoVy = 0;
      jumpsLeft = 2;
      ducking = false;
      shield = false;
      invuln = 0;
      speed = 350;
      distScore = 0;
      spawnCooldown = 0.95;
      bonusCooldown = 2.8;
      obstacles = [];
      pickups = [];
      setScore(0);
      setHasShield(false);
      setPhase('playing');
      casualSfx.match();
    };
    startRef.current = startRun;

    const triggerJump = () => {
      if (phaseRef.current !== 'playing') {
        startRun();
        return;
      }
      if (jumpsLeft > 0) {
        dinoVy = jumpsLeft === 2 ? -575 : -495;
        jumpsLeft -= 1;
        spawnDust(96, GROUND_Y - 4, skinRef.current.trail || '#CBD5E1', 7);
        casualSfx.jump();
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        triggerJump();
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        ducking = true;
        if (dinoY < GROUND_Y - 46) dinoVy = Math.max(dinoVy, 420);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowDown' || e.code === 'KeyS') ducking = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let rafId = 0;
    let prev = performance.now();
    let scoreTick = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - prev) / 1000));
      prev = now;

      if (hitstop > 0) {
        hitstop -= dt;
      } else if (phaseRef.current === 'playing') {
        speed = Math.min(690, speed + dt * 11);
        distScore += dt * 16;
        groundOffset = (groundOffset + speed * dt) % 40;
        mountainOffset = (mountainOffset + speed * 0.16 * dt) % 260;
        if (invuln > 0) invuln -= dt;

        const dinoH = ducking && jumpsLeft === 2 ? 28 : 46;
        const dinoW = ducking && jumpsLeft === 2 ? 44 : 34;

        dinoVy += 1550 * dt;
        dinoY += dinoVy * dt;
        if (dinoY >= GROUND_Y - dinoH) {
          if (jumpsLeft < 2) {
            spawnDust(94, GROUND_Y - 2, '#94A3B8', 5);
            casualSfx.land();
          }
          dinoY = GROUND_Y - dinoH;
          dinoVy = 0;
          jumpsLeft = 2;
        }

        // Spawn obstacles
        spawnCooldown -= dt;
        if (spawnCooldown <= 0) {
          spawnCooldown = Math.max(0.68, 1.45 - speed / 1000) + Math.random() * 0.45;
          const r = Math.random();
          if (distScore > 80 && r < 0.34) {
            const high = Math.random() < 0.5;
            obstacles.push({
              x: W + 30,
              y: high ? GROUND_Y - 62 : GROUND_Y - 36,
              w: 42,
              h: 24,
              kind: 'ptero',
              wing: 0,
            });
          } else if (r < 0.68) {
            obstacles.push({ x: W + 30, y: GROUND_Y - 40, w: 30, h: 40, kind: 'cactus_s', wing: 0 });
          } else {
            obstacles.push({ x: W + 30, y: GROUND_Y - 56, w: 26, h: 56, kind: 'cactus_t', wing: 0 });
          }
        }

        // Spawn golden feathers & shields
        bonusCooldown -= dt;
        if (bonusCooldown <= 0) {
          bonusCooldown = 4.0 + Math.random() * 3.5;
          pickups.push({
            x: W + 40,
            y: GROUND_Y - 75 - Math.random() * 45,
            kind: !shield && Math.random() < 0.35 ? 'shield' : 'feather',
          });
        }

        // Step obstacles & collisions
        const dBox = { x: 84 + 5, y: dinoY + 4, w: dinoW - 10, h: dinoH - 8 };
        for (const o of obstacles) {
          o.x -= speed * dt;
          o.wing += dt * 11;
          const hit =
            dBox.x < o.x + o.w - 4 &&
            dBox.x + dBox.w > o.x + 4 &&
            dBox.y < o.y + o.h - 4 &&
            dBox.y + dBox.h > o.y + 4;
          if (hit && invuln <= 0) {
            if (shield) {
              shield = false;
              invuln = 0.9;
              hitstop = 0.08;
              setHasShield(false);
              spawnDust(o.x, o.y + 12, '#38BDF8', 14);
              casualSfx.explosion();
              o.x = -200;
            } else {
              hitstop = 0.1;
              casualSfx.defeat();
              const finalScore = Math.floor(distScore);
              setScore(finalScore);
              onRecordScoreRef.current(finalScore);
              setPhase('gameover');
              break;
            }
          }
        }
        obstacles = obstacles.filter((o) => o.x > -80);

        // Step pickups
        for (const pk of pickups) {
          pk.x -= speed * dt;
          if (Math.hypot(pk.x - (84 + dinoW / 2), pk.y - (dinoY + dinoH / 2)) < 28) {
            if (pk.kind === 'shield') {
              shield = true;
              setHasShield(true);
              casualSfx.match();
              spawnDust(pk.x, pk.y, '#38BDF8', 12);
            } else {
              distScore += 50;
              casualSfx.gem();
              spawnDust(pk.x, pk.y, '#FDE047', 10);
            }
            pk.x = -200;
          }
        }
        pickups = pickups.filter((pk) => pk.x > -40);

        scoreTick += dt;
        if (scoreTick >= 0.08) {
          scoreTick = 0;
          setScore(Math.floor(distScore));
        }
      }

      // Dust particles
      for (const p of dust) {
        if (!p.active) continue;
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.life <= 0) p.active = false;
      }

      // Sky gradient shifts smoothly Day -> Sunset -> Night as score climbs
      const cycle = Math.floor(distScore / 260) % 3;
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      if (cycle === 0) {
        sky.addColorStop(0, '#0F172A');
        sky.addColorStop(1, '#1E293B');
      } else if (cycle === 1) {
        sky.addColorStop(0, '#3B1830');
        sky.addColorStop(1, '#7C2D12');
      } else {
        sky.addColorStop(0, '#060913');
        sky.addColorStop(1, '#172554');
      }
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      // Moon / Sun & distant parallax mesas
      ctx.fillStyle = cycle === 1 ? '#FDBA74' : '#FDE68A';
      ctx.beginPath();
      ctx.arc(640, 56, 20, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      for (let mx = -mountainOffset; mx < W + 260; mx += 260) {
        ctx.beginPath();
        ctx.moveTo(mx, GROUND_Y);
        ctx.lineTo(mx + 80, 155);
        ctx.lineTo(mx + 170, 175);
        ctx.lineTo(mx + 260, GROUND_Y);
        ctx.closePath();
        ctx.fill();
      }

      // Desert track
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
      ctx.fillStyle = '#475569';
      ctx.fillRect(0, GROUND_Y, W, 3);
      ctx.fillStyle = '#334155';
      for (let gx = -groundOffset; gx < W; gx += 40) {
        ctx.fillRect(gx, GROUND_Y + 12, 16, 3);
      }

      // Pickups
      for (const pk of pickups) {
        ctx.save();
        ctx.translate(pk.x, pk.y + Math.sin(now / 150) * 4);
        ctx.fillStyle = pk.kind === 'shield' ? '#38BDF8' : '#FACC15';
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0F172A';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(pk.kind === 'shield' ? 'S' : '★', 0, 1);
        ctx.restore();
      }

      // Textured Obstacles (Crested Pterodactyls & Ribbed Desert Cacti)
      for (const o of obstacles) {
        if (o.kind === 'ptero') {
          const flap = Math.sin(o.wing) * 9;
          ctx.save();
          // Shadow
          ctx.fillStyle = 'rgba(0,0,0,0.22)';
          ctx.beginPath();
          ctx.ellipse(o.x + 21, GROUND_Y + 2, 16, 3.5, 0, 0, Math.PI * 2);
          ctx.fill();
          // Back membrane wing
          ctx.fillStyle = '#9F1239';
          ctx.beginPath();
          ctx.moveTo(o.x + 15, o.y + 11);
          ctx.lineTo(o.x + 28, o.y - 8 + flap * 0.7);
          ctx.lineTo(o.x + 35, o.y + 10);
          ctx.closePath();
          ctx.fill();
          // Body with gradient
          const pGrad = ctx.createLinearGradient(o.x, o.y + 4, o.x, o.y + 20);
          pGrad.addColorStop(0, '#FB7185');
          pGrad.addColorStop(1, '#BE123C');
          ctx.fillStyle = pGrad;
          ctx.beginPath();
          ctx.ellipse(o.x + 21, o.y + 13, 15, 6.5, -0.06, 0, Math.PI * 2);
          ctx.fill();
          // Head crest & sharp beak
          ctx.fillStyle = '#F43F5E';
          ctx.beginPath();
          ctx.moveTo(o.x + 10, o.y + 10);
          ctx.lineTo(o.x - 2, o.y + 14);
          ctx.lineTo(o.x + 12, o.y + 16);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#881337';
          ctx.beginPath();
          ctx.moveTo(o.x + 12, o.y + 9);
          ctx.lineTo(o.x + 23, o.y + 4);
          ctx.lineTo(o.x + 17, o.y + 11);
          ctx.closePath();
          ctx.fill();
          // Front wing
          ctx.fillStyle = '#FB7185';
          ctx.beginPath();
          ctx.moveTo(o.x + 13, o.y + 12);
          ctx.lineTo(o.x + 24, o.y - 10 + flap);
          ctx.lineTo(o.x + 32, o.y + 12);
          ctx.closePath();
          ctx.fill();
          // Eye
          ctx.fillStyle = '#FEF08A';
          ctx.beginPath();
          ctx.arc(o.x + 10, o.y + 11.5, 2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else {
          ctx.save();
          // Ground shadow
          ctx.fillStyle = 'rgba(0,0,0,0.28)';
          ctx.beginPath();
          ctx.ellipse(o.x + o.w / 2, GROUND_Y + 1, o.w * 0.55, 4, 0, 0, Math.PI * 2);
          ctx.fill();
          // Ribbed cactus gradient
          const cg = ctx.createLinearGradient(o.x + 6, o.y, o.x + o.w - 6, o.y);
          cg.addColorStop(0, '#4ADE80');
          cg.addColorStop(0.5, '#16A34A');
          cg.addColorStop(1, '#14532D');
          ctx.fillStyle = cg;
          ctx.beginPath();
          ctx.roundRect(o.x + 8, o.y, o.w - 16, o.h, [7, 7, 2, 2]);
          ctx.fill();
          // Side arms with rounded elbow joints
          ctx.beginPath();
          ctx.roundRect(o.x, o.y + 4, 6, 15, 3);
          ctx.roundRect(o.x, o.y + 13, 10, 6, 3);
          ctx.roundRect(o.x + o.w - 6, o.y + 10, 6, 15, 3);
          ctx.roundRect(o.x + o.w - 10, o.y + 19, 10, 6, 3);
          ctx.fill();
          // Vertical cactus rib highlights
          ctx.strokeStyle = 'rgba(187, 247, 208, 0.45)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(o.x + 11, o.y + 5);
          ctx.lineTo(o.x + 11, o.y + o.h - 3);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Sculpted Textured Dinosaur Character (or Tung Tung Tung Sahur Hardwood Skin!)
      const skin = skinRef.current;
      const isDuck = ducking && jumpsLeft === 2;
      const dinoH = isDuck ? 28 : 46;
      const dinoW = isDuck ? 44 : 34;
      const stride = phaseRef.current === 'playing' ? Math.sin(now / 52) * 5.5 : 0;

      ctx.save();
      if (invuln > 0 && Math.floor(now / 70) % 2 === 0) ctx.globalAlpha = 0.5;

      // Ground contact shadow
      const heightRatio = Math.max(0.35, 1 - (GROUND_Y - (dinoY + dinoH)) / 140);
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.beginPath();
      ctx.ellipse(84 + dinoW / 2, GROUND_Y + 2, 18 * heightRatio, 4 * heightRatio, 0, 0, Math.PI * 2);
      ctx.fill();

      if (shield) {
        const shGrad = ctx.createRadialGradient(
          84 + dinoW / 2,
          dinoY + dinoH / 2,
          10,
          84 + dinoW / 2,
          dinoY + dinoH / 2,
          31
        );
        shGrad.addColorStop(0, 'rgba(56, 189, 248, 0.08)');
        shGrad.addColorStop(1, 'rgba(56, 189, 248, 0.35)');
        ctx.fillStyle = shGrad;
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(84 + dinoW / 2, dinoY + dinoH / 2, 30, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      if (skin.id === 'tung_sahur') {
        // Bespoke Tung Tung Tung Sahur carved wood-log runner with wooden bat!
        const cx = 84 + dinoW / 2;
        const bodyTop = dinoY + (isDuck ? 4 : 0);
        const bodyHeight = isDuck ? 22 : 38;
        const bodyWidth = isDuck ? 34 : 22;

        // Running legs
        ctx.strokeStyle = '#5C3415';
        ctx.lineWidth = 4.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - 4, bodyTop + bodyHeight - 2);
        ctx.lineTo(cx - 6 + stride, dinoY + dinoH - 2);
        ctx.moveTo(cx + 4, bodyTop + bodyHeight - 2);
        ctx.lineTo(cx + 6 - stride, dinoY + dinoH - 2);
        ctx.stroke();

        // Carved hardwood cylinder with wood-grain gradient
        const woodGrad = ctx.createLinearGradient(cx - bodyWidth / 2, bodyTop, cx + bodyWidth / 2, bodyTop);
        woodGrad.addColorStop(0, '#7C4A1D');
        woodGrad.addColorStop(0.35, '#C98E55');
        woodGrad.addColorStop(0.65, '#E3B079');
        woodGrad.addColorStop(1, '#6E3F18');
        ctx.fillStyle = woodGrad;
        ctx.strokeStyle = '#3F220B';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(cx - bodyWidth / 2, bodyTop, bodyWidth, bodyHeight, 8);
        ctx.fill();
        ctx.stroke();

        // Vertical wood grain lines
        ctx.strokeStyle = 'rgba(63, 34, 11, 0.38)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx - 4, bodyTop + 4);
        ctx.lineTo(cx - 5, bodyTop + bodyHeight - 4);
        ctx.moveTo(cx + 5, bodyTop + 3);
        ctx.lineTo(cx + 4, bodyTop + bodyHeight - 5);
        ctx.stroke();

        // Expressive cartoon eyes & thick brow
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.ellipse(cx + 2, bodyTop + 12, 3.6, 4.2, 0, 0, Math.PI * 2);
        ctx.ellipse(cx + 8, bodyTop + 12, 3.2, 3.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(cx + 3.2, bodyTop + 12.2, 1.8, 0, Math.PI * 2);
        ctx.arc(cx + 9.0, bodyTop + 12.2, 1.6, 0, Math.PI * 2);
        ctx.fill();
        // Smile
        ctx.strokeStyle = '#3F220B';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(cx + 5, bodyTop + 19, 4, 0.1, Math.PI - 0.1);
        ctx.stroke();

        // Signature wooden baseball bat held forward
        ctx.save();
        ctx.translate(cx + 9, bodyTop + 21);
        ctx.rotate(-0.45 + Math.sin(now / 90) * 0.18);
        const batGrad = ctx.createLinearGradient(0, -18, 5, 4);
        batGrad.addColorStop(0, '#FDE68A');
        batGrad.addColorStop(1, '#92400E');
        ctx.fillStyle = batGrad;
        ctx.beginPath();
        ctx.roundRect(-2, -20, 6, 22, 3);
        ctx.fill();
        ctx.strokeStyle = '#451A03';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();
      } else {
        // Sculpted Shaded T-Rex with snout, teeth, dorsal ridges, belly scales, curled tail & clawed legs
        const bx = 84;
        const by = dinoY;
        const bodyGrad = ctx.createLinearGradient(bx, by, bx, by + dinoH);
        bodyGrad.addColorStop(0, skin.bodyColor);
        bodyGrad.addColorStop(1, skin.accentColor);

        // Far leg
        ctx.fillStyle = skin.accentColor;
        ctx.beginPath();
        ctx.roundRect(bx + 8 - stride * 0.45, by + dinoH - 12, 7, 12, 3);
        ctx.fill();

        // Curled muscular tail
        ctx.fillStyle = bodyGrad;
        ctx.beginPath();
        ctx.moveTo(bx + 6, by + dinoH - 18);
        ctx.quadraticCurveTo(bx - 12, by + dinoH - 20, bx - 16, by + dinoH - 27);
        ctx.quadraticCurveTo(bx - 6, by + dinoH - 12, bx + 10, by + dinoH - 10);
        ctx.closePath();
        ctx.fill();

        if (isDuck) {
          // Streamlined ducking raptor posture
          ctx.fillStyle = bodyGrad;
          ctx.beginPath();
          ctx.roundRect(bx + 2, by + 4, 34, 18, 8);
          ctx.fill();
          ctx.fillStyle = skin.bellyColor;
          ctx.beginPath();
          ctx.roundRect(bx + 8, by + 13, 22, 7, 4);
          ctx.fill();
          // Forward head & snout
          ctx.fillStyle = bodyGrad;
          ctx.beginPath();
          ctx.roundRect(bx + 26, by + 1, 20, 14, 5);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(bx + 36, by + 6, 3.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#0F172A';
          ctx.beginPath();
          ctx.arc(bx + 37.2, by + 6, 1.6, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Dorsal spine ridges
          ctx.fillStyle = skin.accentColor;
          for (let r = 0; r < 3; r++) {
            ctx.beginPath();
            ctx.moveTo(bx + 3 + r * 3, by + 12 + r * 6);
            ctx.lineTo(bx - 2 + r * 3, by + 9 + r * 6);
            ctx.lineTo(bx + 7 + r * 3, by + 15 + r * 6);
            ctx.closePath();
            ctx.fill();
          }

          // Torso
          ctx.fillStyle = bodyGrad;
          ctx.beginPath();
          ctx.roundRect(bx + 4, by + 14, 24, 24, 9);
          ctx.fill();

          // Textured striped belly
          ctx.fillStyle = skin.bellyColor;
          ctx.beginPath();
          ctx.roundRect(bx + 15, by + 18, 12, 16, 5);
          ctx.fill();
          ctx.strokeStyle = 'rgba(0,0,0,0.14)';
          ctx.lineWidth = 1;
          for (let sy = 21; sy <= 31; sy += 4) {
            ctx.beginPath();
            ctx.moveTo(bx + 16, by + sy);
            ctx.lineTo(bx + 26, by + sy);
            ctx.stroke();
          }

          // Tiny T-Rex forearm
          ctx.strokeStyle = skin.accentColor;
          ctx.lineWidth = 3;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(bx + 24, by + 23);
          ctx.lineTo(bx + 31, by + 25);
          ctx.stroke();

          // Sculpted T-Rex Head & Snout
          ctx.fillStyle = bodyGrad;
          ctx.beginPath();
          ctx.roundRect(bx + 11, by, 26, 17, [7, 8, 4, 5]);
          ctx.fill();
          // Lower jaw
          ctx.fillStyle = skin.accentColor;
          ctx.beginPath();
          ctx.roundRect(bx + 18, by + 13, 17, 5, 2.5);
          ctx.fill();
          // White teeth along snout
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.moveTo(bx + 24, by + 13);
          ctx.lineTo(bx + 26, by + 16);
          ctx.lineTo(bx + 28, by + 13);
          ctx.moveTo(bx + 29, by + 13);
          ctx.lineTo(bx + 31, by + 16);
          ctx.lineTo(bx + 33, by + 13);
          ctx.fill();
          // Glossy eye with catchlight
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(bx + 24, by + 6.5, 3.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#0F172A';
          ctx.beginPath();
          ctx.arc(bx + 25.2, by + 6.5, 1.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(bx + 24.4, by + 5.6, 0.8, 0, Math.PI * 2);
          ctx.fill();
        }

        // Near leg + toes
        ctx.fillStyle = skin.bodyColor;
        ctx.strokeStyle = skin.accentColor;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(bx + 16 + stride * 0.45, by + dinoH - 12, 8, 12, 3);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();

      // Dust particles
      for (const p of dust) {
        if (!p.active) continue;
        ctx.globalAlpha = Math.max(0, p.life * 2.5);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, 4, 4);
      }
      ctx.globalAlpha = 1;

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  return (
    <div className="w-full h-full flex flex-col items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-[760px] flex items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2 text-xs">
          <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 font-bold font-mono">
            {score} pts
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink-muted)]">
            Recorde: <strong className="text-emerald-400">{Math.max(bestScore, score)}</strong>
          </span>
          {hasShield && (
            <span className="px-2 py-1 rounded-lg bg-sky-500/20 text-sky-300 font-semibold flex items-center gap-1">
              <Shield className="w-3 h-3" /> Escudo Ativo
            </span>
          )}
        </div>
        <span className="text-[11px] text-[var(--cg-ink-muted)]">
          Espaço / ↑: Pulo Duplo · ↓: Abaixar
        </span>
      </div>

      <div className="relative w-full max-w-[760px] aspect-[760/290] rounded-2xl overflow-hidden border border-[var(--cg-border)] shadow-2xl bg-[#0F172A]">
        <canvas ref={canvasRef} width={760} height={290} className="w-full h-full block" />

        {phase !== 'playing' && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/72 p-4">
            <div className="rounded-2xl bg-[#111827] border border-amber-400/35 px-7 py-5 text-center shadow-2xl">
              <h3 className="text-xl font-black text-white">
                {phase === 'gameover' ? `FIM DA CORRIDA · ${score} PTS` : 'DINO RUN TURBO'}
              </h3>
              <p className="mt-1 text-xs text-zinc-300">
                Pulo duplo, pterodáctilos, penas douradas (+50) e escudos de energia.
              </p>
              <button
                data-start="true"
                onClick={() => startRef.current?.()}
                className="mt-4 px-6 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 font-black text-xs cursor-pointer"
              >
                {phase === 'gameover' ? 'CORRER NOVAMENTE' : 'COMEÇAR CORRIDA'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Unlockable Skin Selector */}
      <div className="w-full max-w-[760px] mt-4 rounded-2xl bg-[var(--cg-surface)] border border-[var(--cg-border)] p-3.5">
        <div className="text-xs font-bold text-[var(--cg-ink)] mb-2 flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-amber-400" />
          Skins do Dino (desbloqueie batendo recordes)
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
          {DINO_SKINS.map((skin) => {
            const unlocked = unlockedSkins.includes(skin.id) || bestScore >= skin.unlockScore;
            const active = selectedSkinId === skin.id;
            return (
              <button
                key={skin.id}
                disabled={!unlocked}
                onClick={() => {
                  onSelectSkin(skin.id);
                  casualSfx.click();
                }}
                className={`rounded-xl p-2 border text-left transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                  active
                    ? 'border-amber-400 bg-amber-500/15'
                    : 'border-[var(--cg-border)] bg-[var(--cg-bg)] hover:border-white/30'
                }`}
              >
                <div className="flex items-center gap-1.5 mb-1">
                  <span
                    className="w-4 h-4 rounded-md border border-black/30"
                    style={{ backgroundColor: skin.bodyColor }}
                  />
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: skin.accentColor }}
                  />
                </div>
                <div className="text-[11px] font-bold text-[var(--cg-ink)] truncate">
                  {skin.name}
                </div>
                <div className="text-[10px] text-[var(--cg-ink-muted)]">
                  {unlocked ? (active ? 'Equipada' : 'Liberada') : `${skin.unlockScore} pts`}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ========================
// 3. TOWER DEFENSE PREMIUM (4 Towers incl. Tesla, AoE Splash, Frost Slow, Upgrade Nv1-3 & Sell, 4 Enemy Types + Bosses)
// ========================
interface TdTowerEntity {
  id: string;
  kind: TowerKind;
  x: number;
  y: number;
  level: number;
  cooldown: number;
  angle: number;
}

interface TdEnemyEntity {
  id: string;
  kind: TdEnemyKind;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  speed: number;
  reward: number;
  radius: number;
  pathIdx: number;
  slowTimer: number;
}

interface TdProjectile {
  x: number;
  y: number;
  tx: number;
  ty: number;
  speed: number;
  damage: number;
  color: string;
  splashRadius?: number;
  slowFactor?: number;
  targetId: string;
}

interface TdLightningArc {
  points: Array<[number, number]>;
  life: number;
  color: string;
}

export function TowerDefensePanel({
  bestWave,
  onBestWave,
}: {
  bestWave: number;
  onBestWave: (wave: number) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [mapSize, setMapSize] = useState<TdMapSize>('medio');
  const [difficulty, setDifficulty] = useState<TdDifficulty>('normal');
  const [selectedKind, setSelectedKind] = useState<TowerKind>('arqueiro');
  const [selectedTowerId, setSelectedTowerId] = useState<string | null>(null);
  const [speedMult, setSpeedMult] = useState<1 | 2>(1);
  const [autoWave, setAutoWave] = useState(false);

  const initialDiff = TD_DIFFICULTY_SPECS.normal;
  const initialSize = TD_MAP_SIZE_SPECS.medio;
  const [hud, setHud] = useState({
    gold: initialDiff.startGold + initialSize.bonusGold,
    lives: initialDiff.startLives,
    wave: 0,
    running: false,
    gameover: false,
    towerCount: 0,
  });

  const initialPath = useRef<Array<[number, number]>>(generateRandomTdPath('medio'));
  const initialTrees = useRef<Array<[number, number, number]>>(
    generateTdTrees('medio', initialPath.current)
  );

  const simRef = useRef({
    gold: initialDiff.startGold + initialSize.bonusGold,
    lives: initialDiff.startLives,
    wave: 0,
    running: false,
    gameover: false,
    mapSize: 'medio' as TdMapSize,
    difficulty: 'normal' as TdDifficulty,
    path: initialPath.current,
    trees: initialTrees.current,
    towers: [] as TdTowerEntity[],
    enemies: [] as TdEnemyEntity[],
    spawnQueue: [] as Array<{ kind: TdEnemyKind; hp: number; speed: number; reward: number; radius: number }>,
    spawnTimer: 0,
    projectiles: [] as TdProjectile[],
    arcs: [] as TdLightningArc[],
    popups: [] as FloatingPopup[],
    hoverPos: null as { x: number; y: number } | null,
  });

  const selectedKindRef = useRef<TowerKind>('arqueiro');
  const selectedTowerIdRef = useRef<string | null>(null);
  const speedRef = useRef<1 | 2>(1);
  const autoWaveRef = useRef(false);
  const bestWaveRef = useRef(bestWave);

  useEffect(() => {
    selectedKindRef.current = selectedKind;
  }, [selectedKind]);
  useEffect(() => {
    selectedTowerIdRef.current = selectedTowerId;
  }, [selectedTowerId]);
  useEffect(() => {
    speedRef.current = speedMult;
  }, [speedMult]);
  useEffect(() => {
    autoWaveRef.current = autoWave;
  }, [autoWave]);
  useEffect(() => {
    bestWaveRef.current = bestWave;
  }, [bestWave]);

  const syncHud = useCallback(() => {
    const s = simRef.current;
    setHud({
      gold: s.gold,
      lives: s.lives,
      wave: s.wave,
      running: s.running,
      gameover: s.gameover,
      towerCount: s.towers.length,
    });
  }, []);

  const resetDefense = useCallback(
    (nextSize?: TdMapSize, nextDiff?: TdDifficulty, randomizeMap = false) => {
      const s = simRef.current;
      const targetSize = nextSize ?? s.mapSize;
      const targetDiff = nextDiff ?? s.difficulty;
      const sizeSpec = TD_MAP_SIZE_SPECS[targetSize];
      const diffSpec = TD_DIFFICULTY_SPECS[targetDiff];

      s.mapSize = targetSize;
      s.difficulty = targetDiff;
      if (randomizeMap || nextSize) {
        s.path = generateRandomTdPath(targetSize);
        s.trees = generateTdTrees(targetSize, s.path);
      }
      s.gold = diffSpec.startGold + sizeSpec.bonusGold;
      s.lives = diffSpec.startLives;
      s.wave = 0;
      s.running = false;
      s.gameover = false;
      s.towers = [];
      s.enemies = [];
      s.spawnQueue = [];
      s.projectiles = [];
      s.arcs = [];
      s.popups = [];
      setSelectedTowerId(null);
      casualSfx.click();
      syncHud();
    },
    [syncHud]
  );

  const handleSelectSize = (nextSize: TdMapSize) => {
    setMapSize(nextSize);
    resetDefense(nextSize, difficulty, true);
  };

  const handleSelectDifficulty = (nextDiff: TdDifficulty) => {
    setDifficulty(nextDiff);
    resetDefense(mapSize, nextDiff, false);
  };

  const startNextWave = useCallback(() => {
    const s = simRef.current;
    if (s.gameover || s.running) return;
    s.wave += 1;
    s.spawnQueue = buildWaveEnemies(s.wave, s.difficulty);
    s.spawnTimer = 0.2;
    s.running = true;
    if (s.wave > bestWaveRef.current) {
      bestWaveRef.current = s.wave;
      onBestWave(s.wave);
    }
    casualSfx.switch();
    syncHud();
  }, [onBestWave, syncHud]);

  const upgradeSelectedTower = () => {
    const s = simRef.current;
    const t = s.towers.find((tw) => tw.id === selectedTowerId);
    if (!t || t.level >= 3) return;
    const stats = getTowerUpgradeStats(t.kind, t.level);
    if (!stats.upgradeCost || s.gold < stats.upgradeCost) return;
    s.gold -= stats.upgradeCost;
    t.level += 1;
    s.popups.push({ x: t.x, y: t.y - 16, text: `Nv ${t.level}!`, color: '#FDE047', life: 0.9 });
    casualSfx.match();
    syncHud();
  };

  const sellSelectedTower = () => {
    const s = simRef.current;
    const idx = s.towers.findIndex((tw) => tw.id === selectedTowerId);
    if (idx === -1) return;
    const t = s.towers[idx];
    const refund = getTowerUpgradeStats(t.kind, t.level).sellValue;
    s.gold += refund;
    s.towers.splice(idx, 1);
    s.popups.push({ x: t.x, y: t.y - 12, text: `+${refund}g`, color: '#4ADE80', life: 0.85 });
    setSelectedTowerId(null);
    casualSfx.click();
    syncHud();
  };

  const activeSizeSpec = TD_MAP_SIZE_SPECS[mapSize];

  // Main Canvas 2D Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let prev = performance.now();
    let hudAccum = 0;

    const tick = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0.001, (now - prev) / 1000));
      prev = now;
      const dt = rawDt * speedRef.current;
      const s = simRef.current;
      const specSize = TD_MAP_SIZE_SPECS[s.mapSize];
      const W = specSize.width;
      const H = specSize.height;
      const pathPts = s.path;

      if (!s.gameover && s.running) {
        // Spawn enemies
        if (s.spawnQueue.length > 0) {
          s.spawnTimer -= dt;
          if (s.spawnTimer <= 0) {
            const next = s.spawnQueue.shift()!;
            s.spawnTimer = next.kind === 'chefe' ? 1.15 : 0.58;
            s.enemies.push({
              id: `e_${now}_${Math.random()}`,
              kind: next.kind,
              x: pathPts[0][0],
              y: pathPts[0][1],
              hp: next.hp,
              maxHp: next.hp,
              speed: next.speed,
              reward: next.reward,
              radius: next.radius,
              pathIdx: 1,
              slowTimer: 0,
            });
          }
        }

        // Move enemies
        for (const e of s.enemies) {
          if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);
          const target = pathPts[e.pathIdx];
          if (!target) continue;
          const dx = target[0] - e.x;
          const dy = target[1] - e.y;
          const dist = Math.hypot(dx, dy);
          const effSpeed = e.speed * (e.slowTimer > 0 ? 0.5 : 1);
          const step = effSpeed * dt;
          if (dist <= step) {
            e.x = target[0];
            e.y = target[1];
            e.pathIdx += 1;
            if (e.pathIdx >= pathPts.length) {
              e.hp = 0;
              s.lives = Math.max(0, s.lives - (e.kind === 'chefe' ? 4 : 1));
              casualSfx.defeat();
              if (s.lives <= 0) {
                s.gameover = true;
                s.running = false;
                syncHud();
              }
            }
          } else {
            e.x += (dx / dist) * step;
            e.y += (dy / dist) * step;
          }
        }

        // Towers fire
        for (const t of s.towers) {
          t.cooldown -= dt * 1000;
          if (t.cooldown > 0) continue;
          const spec = TD_TOWER_SPECS[t.kind];
          const upg = getTowerUpgradeStats(t.kind, t.level);
          const inRange = s.enemies
            .filter((e) => e.hp > 0 && Math.hypot(e.x - t.x, e.y - t.y) <= upg.range)
            .sort((a, b) => b.pathIdx - a.pathIdx);
          if (inRange.length === 0) continue;

          const primary = inRange[0];
          t.angle = Math.atan2(primary.y - t.y, primary.x - t.x);
          t.cooldown = upg.fireRateMs;

          if (spec.chainCount) {
            const targets = inRange.slice(0, spec.chainCount);
            const pts: Array<[number, number]> = [[t.x, t.y]];
            for (const tgt of targets) {
              pts.push([tgt.x, tgt.y]);
              tgt.hp -= upg.damage;
            }
            s.arcs.push({ points: pts, life: 0.22, color: spec.color });
            casualSfx.zap();
          } else {
            s.projectiles.push({
              x: t.x,
              y: t.y,
              tx: primary.x,
              ty: primary.y,
              speed: t.kind === 'canhao' ? 280 : 420,
              damage: upg.damage,
              color: spec.color,
              splashRadius: spec.splashRadius,
              slowFactor: spec.slowFactor,
              targetId: primary.id,
            });
            casualSfx.shoot();
          }
        }

        // Projectiles travel & impact
        const aliveProj: TdProjectile[] = [];
        for (const pr of s.projectiles) {
          const tgt = s.enemies.find((e) => e.id === pr.targetId && e.hp > 0);
          if (tgt) {
            pr.tx = tgt.x;
            pr.ty = tgt.y;
          }
          const dx = pr.tx - pr.x;
          const dy = pr.ty - pr.y;
          const dist = Math.hypot(dx, dy);
          if (dist <= pr.speed * dt + 6) {
            if (pr.splashRadius) {
              casualSfx.explosion();
              s.arcs.push({ points: [[pr.tx, pr.ty]], life: 0.22, color: '#FB923C' });
              for (const e of s.enemies) {
                if (e.hp > 0 && Math.hypot(e.x - pr.tx, e.y - pr.ty) <= pr.splashRadius) {
                  e.hp -= pr.damage;
                }
              }
            } else if (tgt) {
              tgt.hp -= pr.damage;
              if (pr.slowFactor) tgt.slowTimer = 2.4;
            }
          } else {
            pr.x += (dx / dist) * pr.speed * dt;
            pr.y += (dy / dist) * pr.speed * dt;
            aliveProj.push(pr);
          }
        }
        s.projectiles = aliveProj;

        // Collect gold for defeated enemies
        const remaining: TdEnemyEntity[] = [];
        for (const e of s.enemies) {
          if (e.hp <= 0) {
            if (e.pathIdx < pathPts.length) {
              s.gold += e.reward;
              s.popups.push({
                x: e.x,
                y: e.y - 8,
                text: `+${e.reward}g`,
                color: '#FDE047',
                life: 0.75,
              });
            }
          } else {
            remaining.push(e);
          }
        }
        s.enemies = remaining;

        // Check wave completion
        if (s.spawnQueue.length === 0 && s.enemies.length === 0 && !s.gameover) {
          s.running = false;
          s.gold += 25 + s.wave * 6;
          casualSfx.victory();
          syncHud();
          if (autoWaveRef.current) {
            startNextWave();
          }
        }

        hudAccum += rawDt;
        if (hudAccum >= 0.16) {
          hudAccum = 0;
          syncHud();
        }
      }

      // Step visual FX
      s.arcs = s.arcs.filter((a) => {
        a.life -= rawDt;
        return a.life > 0;
      });
      s.popups = s.popups.filter((p) => {
        p.life -= rawDt;
        p.y -= 28 * rawDt;
        return p.life > 0;
      });

      // === RENDER TEXTURED BATTLEFIELD ===
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#143322');
      bg.addColorStop(0.5, '#10271B');
      bg.addColorStop(1, '#0C1E15');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Subtle grassy terrain patches
      ctx.fillStyle = 'rgba(74, 222, 128, 0.045)';
      for (let gx = 28; gx < W; gx += 68) {
        for (let gy = 26; gy < H; gy += 64) {
          ctx.beginPath();
          ctx.ellipse(gx, gy, 20, 11, 0.25, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Layered shaded pine trees
      for (const [tx, ty, tr] of s.trees) {
        ctx.fillStyle = 'rgba(0,0,0,0.34)';
        ctx.beginPath();
        ctx.ellipse(tx + 4, ty + 6, tr * 1.05, tr * 0.72, 0, 0, Math.PI * 2);
        ctx.fill();
        const tg = ctx.createRadialGradient(tx - tr * 0.3, ty - tr * 0.3, 2, tx, ty, tr);
        tg.addColorStop(0, '#4ADE80');
        tg.addColorStop(0.55, '#15803D');
        tg.addColorStop(1, '#14532D');
        ctx.fillStyle = tg;
        ctx.beginPath();
        ctx.arc(tx, ty, tr, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(187, 247, 208, 0.22)';
        ctx.beginPath();
        ctx.arc(tx - tr * 0.26, ty - tr * 0.26, tr * 0.44, 0, Math.PI * 2);
        ctx.fill();
      }

      // Textured stone cobblestone road
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#29221B';
      ctx.lineWidth = 42;
      ctx.beginPath();
      pathPts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      ctx.stroke();

      ctx.strokeStyle = '#6D5C49';
      ctx.lineWidth = 34;
      ctx.stroke();

      ctx.strokeStyle = 'rgba(214, 198, 176, 0.28)';
      ctx.lineWidth = 24;
      ctx.setLineDash([10, 12]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Spawn Banner at road start
      const [sx, sy] = pathPts[0];
      ctx.fillStyle = '#991B1B';
      ctx.fillRect(sx + 2, sy - 16, 12, 32);
      ctx.fillStyle = '#F87171';
      ctx.fillRect(sx + 4, sy - 12, 6, 24);

      // Ornate Fortress Gate at road exit
      const [fx, fy] = pathPts[pathPts.length - 1];
      ctx.fillStyle = '#334155';
      ctx.fillRect(fx - 28, fy - 28, 28, 56);
      ctx.fillStyle = '#64748B';
      ctx.fillRect(fx - 28, fy - 28, 8, 12);
      ctx.fillRect(fx - 28, fy + 16, 8, 12);
      ctx.fillStyle = '#B45309';
      ctx.fillRect(fx - 22, fy - 14, 16, 28);
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(fx - 19, fy - 11, 10, 22);

      // Placement hover preview ring
      if (s.hoverPos && !selectedTowerIdRef.current) {
        const { x, y } = s.hoverPos;
        const spec = TD_TOWER_SPECS[selectedKindRef.current];
        const valid =
          canPlaceTowerAt(x, y, s.towers, 28, pathPts, W, H) && s.gold >= spec.cost;
        ctx.fillStyle = valid ? 'rgba(52, 211, 153, 0.14)' : 'rgba(244, 63, 94, 0.18)';
        ctx.strokeStyle = valid ? '#34D399' : '#F43F5E';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(x, y, spec.range, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Rich Textured Towers
      for (const t of s.towers) {
        const spec = TD_TOWER_SPECS[t.kind];
        const upg = getTowerUpgradeStats(t.kind, t.level);
        if (t.id === selectedTowerIdRef.current) {
          ctx.fillStyle = 'rgba(253, 224, 71, 0.12)';
          ctx.strokeStyle = '#FDE047';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(t.x, t.y, upg.range, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        // Cast ground shadow
        ctx.fillStyle = 'rgba(0,0,0,0.42)';
        ctx.beginPath();
        ctx.ellipse(t.x + 2, t.y + 6, 18, 13, 0, 0, Math.PI * 2);
        ctx.fill();

        // Carved stone bastion pedestal
        const baseGrad = ctx.createRadialGradient(t.x - 5, t.y - 5, 2, t.x, t.y, 17);
        baseGrad.addColorStop(0, '#64748B');
        baseGrad.addColorStop(0.65, '#334155');
        baseGrad.addColorStop(1, '#0F172A');
        ctx.fillStyle = baseGrad;
        ctx.beginPath();
        ctx.arc(t.x, t.y, 16.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = spec.color;
        ctx.lineWidth = 2;
        ctx.stroke();

        // Distinct textured turret by kind
        ctx.save();
        ctx.translate(t.x, t.y);
        if (t.kind === 'arqueiro') {
          ctx.rotate(t.angle);
          // Crossbow arms
          ctx.strokeStyle = '#92400E';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(4, 0, 11, -1.1, 1.1);
          ctx.stroke();
          // Bowstring
          ctx.strokeStyle = '#E2E8F0';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(9, -10);
          ctx.lineTo(-4, 0);
          ctx.lineTo(9, 10);
          ctx.stroke();
          // Emerald arrow bolt
          ctx.strokeStyle = '#34D399';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(-5, 0);
          ctx.lineTo(15, 0);
          ctx.stroke();
        } else if (t.kind === 'canhao') {
          ctx.rotate(t.angle);
          const barrelGrad = ctx.createLinearGradient(0, -6, 0, 6);
          barrelGrad.addColorStop(0, '#475569');
          barrelGrad.addColorStop(0.45, '#1E293B');
          barrelGrad.addColorStop(1, '#0F172A');
          ctx.fillStyle = barrelGrad;
          ctx.beginPath();
          ctx.roundRect(-7, -6, 24, 12, 3);
          ctx.fill();
          // Brass reinforcing rings
          ctx.fillStyle = '#F59E0B';
          ctx.fillRect(-3, -6.5, 3, 13);
          ctx.fillRect(12, -6.5, 3, 13);
        } else if (t.kind === 'arcana') {
          // Faceted frost crystal with orbiting ice shards
          const spin = now / 700;
          ctx.fillStyle = '#0284C7';
          ctx.beginPath();
          ctx.moveTo(0, -13);
          ctx.lineTo(10, 0);
          ctx.lineTo(0, 13);
          ctx.lineTo(-10, 0);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#BAE6FD';
          ctx.beginPath();
          ctx.moveTo(0, -10);
          ctx.lineTo(5, -1);
          ctx.lineTo(0, 4);
          ctx.lineTo(-5, -1);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#7DD3FC';
          for (let k = 0; k < 2; k++) {
            const ang = spin + k * Math.PI;
            ctx.beginPath();
            ctx.arc(Math.cos(ang) * 12, Math.sin(ang) * 12, 2.5, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          // Copper Tesla coil with crackling violet plasma orb
          ctx.strokeStyle = '#D97706';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(0, 0, 10, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
          ctx.stroke();
          const orb = ctx.createRadialGradient(-2, -2, 1, 0, 0, 7);
          orb.addColorStop(0, '#FFFFFF');
          orb.addColorStop(0.5, '#C084FC');
          orb.addColorStop(1, '#6B21A8');
          ctx.fillStyle = orb;
          ctx.beginPath();
          ctx.arc(0, 0, 6 + Math.sin(now / 110) * 1, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        // Level stars
        ctx.fillStyle = '#FDE047';
        ctx.font = 'bold 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('★'.repeat(t.level), t.x, t.y + 26);
      }

      // Rich Textured Enemies (Goblin, Armored Knight, Spectral Runner, Rune Boss Golem)
      for (const e of s.enemies) {
        const spec = TD_ENEMY_SPECS[e.kind];
        const r = e.radius;
        const frozen = e.slowTimer > 0;
        const bob = Math.sin(now / 110 + e.x * 0.1) * 1.4;

        // Ground shadow
        ctx.fillStyle = 'rgba(0,0,0,0.38)';
        ctx.beginPath();
        ctx.ellipse(e.x, e.y + r * 0.85, r * 0.95, r * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.translate(e.x, e.y + bob);

        if (e.kind === 'goblin') {
          // Pointy goblin ears
          ctx.fillStyle = frozen ? '#38BDF8' : '#22C55E';
          ctx.beginPath();
          ctx.moveTo(-r, -2);
          ctx.lineTo(-r - 5, -5);
          ctx.lineTo(-r + 2, 2);
          ctx.moveTo(r, -2);
          ctx.lineTo(r + 5, -5);
          ctx.lineTo(r - 2, 2);
          ctx.fill();
          // Shaded head
          const gGrad = ctx.createRadialGradient(-2, -3, 1, 0, 0, r);
          gGrad.addColorStop(0, frozen ? '#BAE6FD' : '#86EFAC');
          gGrad.addColorStop(1, frozen ? '#0284C7' : '#166534');
          ctx.fillStyle = gGrad;
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.fill();
          // Fierce yellow eyes
          ctx.fillStyle = '#FEF08A';
          ctx.fillRect(-4, -2, 3, 2.4);
          ctx.fillRect(1, -2, 3, 2.4);
        } else if (e.kind === 'guerreiro') {
          // Steel helmet & crimson plume
          ctx.fillStyle = '#F43F5E';
          ctx.beginPath();
          ctx.ellipse(0, -r + 1, 4, 5, 0, 0, Math.PI * 2);
          ctx.fill();
          const kGrad = ctx.createRadialGradient(-3, -3, 1, 0, 0, r);
          kGrad.addColorStop(0, frozen ? '#BAE6FD' : '#CBD5E1');
          kGrad.addColorStop(0.55, frozen ? '#0284C7' : '#64748B');
          kGrad.addColorStop(1, '#1E293B');
          ctx.fillStyle = kGrad;
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#9F1239';
          ctx.lineWidth = 2;
          ctx.stroke();
          // Visor slit
          ctx.fillStyle = '#090D16';
          ctx.fillRect(-6, -1.5, 12, 3);
          ctx.fillStyle = '#FB7185';
          ctx.fillRect(-4, -0.8, 3, 1.5);
          ctx.fillRect(1, -0.8, 3, 1.5);
        } else if (e.kind === 'etereo') {
          // Glowing spectral runner
          const eGrad = ctx.createRadialGradient(0, -2, 1, 0, 0, r * 1.25);
          eGrad.addColorStop(0, '#FFFFFF');
          eGrad.addColorStop(0.45, '#38BDF8');
          eGrad.addColorStop(1, 'rgba(30, 58, 138, 0.25)');
          ctx.fillStyle = eGrad;
          ctx.beginPath();
          ctx.arc(0, 0, r * 1.15, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#0F172A';
          ctx.beginPath();
          ctx.arc(-3, -1, 1.8, 0, Math.PI * 2);
          ctx.arc(3, -1, 1.8, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Cracked Obsidian Boss Golem with golden rune core & shoulder horns
          const bGrad = ctx.createRadialGradient(-4, -5, 2, 0, 0, r);
          bGrad.addColorStop(0, frozen ? '#7DD3FC' : '#7E22CE');
          bGrad.addColorStop(0.65, frozen ? '#0369A1' : '#3B0764');
          bGrad.addColorStop(1, '#0F0720');
          ctx.fillStyle = bGrad;
          ctx.beginPath();
          ctx.roundRect(-r, -r, r * 2, r * 2, 6);
          ctx.fill();
          ctx.strokeStyle = spec.armorColor;
          ctx.lineWidth = 2.4;
          ctx.stroke();
          // Glowing golden rune core & eyes
          ctx.fillStyle = '#FDE047';
          ctx.beginPath();
          ctx.moveTo(0, -7);
          ctx.lineTo(5, 1);
          ctx.lineTo(0, 8);
          ctx.lineTo(-5, 1);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#F43F5E';
          ctx.fillRect(-8, -9, 5, 3);
          ctx.fillRect(3, -9, 5, 3);
        }
        ctx.restore();

        // Crisp HP bar
        const bw = e.radius * 2.5;
        const hpRatio = Math.max(0, e.hp / e.maxHp);
        ctx.fillStyle = '#090D16';
        ctx.fillRect(e.x - bw / 2, e.y - e.radius - 10, bw, 4.5);
        ctx.fillStyle = hpRatio > 0.5 ? '#4ADE80' : hpRatio > 0.25 ? '#FACC15' : '#F43F5E';
        ctx.fillRect(e.x - bw / 2, e.y - e.radius - 10, bw * hpRatio, 4.5);
      }

      // Projectiles with glow core
      for (const pr of s.projectiles) {
        ctx.fillStyle = pr.color;
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.splashRadius ? 5.8 : 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(pr.x - 1, pr.y - 1, pr.splashRadius ? 2 : 1.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Lightning arcs & cannon blast rings
      for (const arc of s.arcs) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, arc.life * 4.5);
        if (arc.points.length === 1) {
          ctx.strokeStyle = arc.color;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(arc.points[0][0], arc.points[0][1], (0.24 - arc.life) * 210, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.strokeStyle = arc.color;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          arc.points.forEach(([ax, ay], i) => (i === 0 ? ctx.moveTo(ax, ay) : ctx.lineTo(ax, ay)));
          ctx.stroke();
        }
        ctx.restore();
      }

      // Popups
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      for (const pp of s.popups) {
        ctx.globalAlpha = Math.min(1, pp.life * 1.6);
        ctx.fillStyle = pp.color;
        ctx.fillText(pp.text, pp.x, pp.y);
      }
      ctx.globalAlpha = 1;

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [startNextWave, syncHud]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const s = simRef.current;
    const specSize = TD_MAP_SIZE_SPECS[s.mapSize];
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * specSize.width;
    const y = ((e.clientY - rect.top) / rect.height) * specSize.height;
    if (s.gameover) return;

    const clickedTower = s.towers.find((t) => Math.hypot(t.x - x, t.y - y) <= 20);
    if (clickedTower) {
      setSelectedTowerId(clickedTower.id);
      casualSfx.click();
      return;
    }

    if (selectedTowerId) {
      setSelectedTowerId(null);
      return;
    }

    const spec = TD_TOWER_SPECS[selectedKind];
    if (
      s.gold >= spec.cost &&
      canPlaceTowerAt(x, y, s.towers, 28, s.path, specSize.width, specSize.height)
    ) {
      s.gold -= spec.cost;
      s.towers.push({
        id: `t_${Date.now()}_${Math.random()}`,
        kind: selectedKind,
        x,
        y,
        level: 1,
        cooldown: 0,
        angle: 0,
      });
      casualSfx.blockPlace();
      syncHud();
    }
  };

  const inspectedTower = simRef.current.towers.find((t) => t.id === selectedTowerId) || null;
  const inspectedStats = inspectedTower
    ? getTowerUpgradeStats(inspectedTower.kind, inspectedTower.level)
    : null;

  return (
    <div className="w-full h-full flex flex-col items-center justify-center p-3 overflow-y-auto">
      {/* Clean Map Size + Difficulty + Random Map Setup Bar */}
      <div className="w-full max-w-[920px] flex flex-wrap items-center justify-between gap-2 mb-2">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="flex items-center gap-1 bg-[var(--cg-surface)] border border-[var(--cg-border)] rounded-lg p-0.5">
            <span className="px-1.5 text-[10px] font-semibold text-[var(--cg-ink-muted)]">
              Tamanho:
            </span>
            {(['pequeno', 'medio', 'grande', 'gigante'] as TdMapSize[]).map((sz) => (
              <button
                key={sz}
                onClick={() => handleSelectSize(sz)}
                className={`px-2 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                  mapSize === sz
                    ? 'bg-emerald-500 text-zinc-950'
                    : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                }`}
              >
                {TD_MAP_SIZE_SPECS[sz].label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 bg-[var(--cg-surface)] border border-[var(--cg-border)] rounded-lg p-0.5">
            <span className="px-1.5 text-[10px] font-semibold text-[var(--cg-ink-muted)]">
              Dificuldade:
            </span>
            {(['facil', 'normal', 'dificil', 'pesadelo'] as TdDifficulty[]).map((df) => (
              <button
                key={df}
                onClick={() => handleSelectDifficulty(df)}
                className={`px-2 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                  difficulty === df
                    ? df === 'pesadelo'
                      ? 'bg-rose-500 text-white'
                      : df === 'dificil'
                      ? 'bg-amber-500 text-zinc-950'
                      : 'bg-sky-500 text-zinc-950'
                    : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                }`}
              >
                {TD_DIFFICULTY_SPECS[df].label}
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={() => resetDefense(mapSize, difficulty, true)}
          className="px-2.5 py-1.5 rounded-lg bg-[var(--cg-surface)] hover:border-emerald-400 border border-[var(--cg-border)] text-[var(--cg-ink)] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
        >
          <Shuffle className="w-3.5 h-3.5 text-emerald-400" />
          Mapa Aleatório
        </button>
      </div>

      {/* Compact HUD Bar */}
      <div className="w-full max-w-[920px] flex flex-wrap items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2 text-xs">
          <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 font-bold">
            Ouro: {hud.gold}g
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 font-bold">
            Vidas: {hud.lives}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-bold">
            Onda {hud.wave} (Rec: {bestWave})
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setSpeedMult((m) => (m === 1 ? 2 : 1))}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border flex items-center gap-1 cursor-pointer ${
              speedMult === 2
                ? 'bg-sky-500 text-zinc-950 border-sky-300'
                : 'bg-[var(--cg-surface)] text-[var(--cg-ink)] border-[var(--cg-border)]'
            }`}
          >
            <FastForward className="w-3.5 h-3.5" />
            {speedMult}×
          </button>

          <button
            onClick={() => setAutoWave((a) => !a)}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
              autoWave
                ? 'bg-violet-600 text-white border-violet-400'
                : 'bg-[var(--cg-surface)] text-[var(--cg-ink-muted)] border-[var(--cg-border)]'
            }`}
          >
            Auto
          </button>

          <button
            disabled={hud.running || hud.gameover}
            onClick={startNextWave}
            className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-45 text-zinc-950 text-xs font-black flex items-center gap-1 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            Onda {hud.wave + 1}
          </button>

          <button
            onClick={() => resetDefense(mapSize, difficulty, false)}
            title="Reiniciar"
            className="p-1.5 rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink-muted)] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Dynamic-Size Canvas Arena */}
      <div
        className="relative w-full rounded-2xl overflow-hidden border border-emerald-500/30 shadow-2xl bg-[#132A1F]"
        style={{
          maxWidth: `${Math.min(920, activeSizeSpec.width)}px`,
          aspectRatio: `${activeSizeSpec.width} / ${activeSizeSpec.height}`,
        }}
      >
        <canvas
          ref={canvasRef}
          width={activeSizeSpec.width}
          height={activeSizeSpec.height}
          onClick={handleCanvasClick}
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            simRef.current.hoverPos = {
              x: ((e.clientX - rect.left) / rect.width) * activeSizeSpec.width,
              y: ((e.clientY - rect.top) / rect.height) * activeSizeSpec.height,
            };
          }}
          onMouseLeave={() => {
            simRef.current.hoverPos = null;
          }}
          className="w-full h-full block cursor-crosshair"
        />

        {hud.gameover && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/80 p-4">
            <div className="rounded-2xl bg-[#1a1014] border border-rose-500/40 p-6 text-center shadow-2xl">
              <h4 className="text-xl font-black text-rose-400">FORTALEZA INVADIDA!</h4>
              <p className="mt-1 text-xs text-zinc-300">
                Você resistiu até a Onda {hud.wave} ({TD_DIFFICULTY_SPECS[difficulty].label} ·{' '}
                {activeSizeSpec.label}).
              </p>
              <button
                onClick={() => resetDefense(mapSize, difficulty, true)}
                className="mt-4 px-5 py-2 rounded-xl bg-emerald-500 text-zinc-950 font-bold text-xs cursor-pointer"
              >
                Novo Mapa Aleatório
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Tower Picker OR Selected Tower Upgrade Inspector */}
      <div className="w-full max-w-[920px] mt-2.5">
        {inspectedTower && inspectedStats ? (
          <div className="rounded-2xl bg-[var(--cg-surface)] border border-amber-400/40 p-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-amber-300">
                {TD_TOWER_SPECS[inspectedTower.kind].name} · Nível {inspectedTower.level}/3
              </div>
              <div className="text-[11px] text-[var(--cg-ink-muted)]">
                Dano: {inspectedStats.damage} · Alcance: {inspectedStats.range}
              </div>
            </div>
            <div className="flex items-center gap-2">
              {inspectedStats.upgradeCost !== null && (
                <button
                  disabled={hud.gold < inspectedStats.upgradeCost}
                  onClick={upgradeSelectedTower}
                  className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-zinc-950 text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <ArrowUpCircle className="w-3.5 h-3.5" />
                  Melhorar ({inspectedStats.upgradeCost}g)
                </button>
              )}
              <button
                onClick={sellSelectedTower}
                className="px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Vender (+{inspectedStats.sellValue}g)
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(Object.keys(TD_TOWER_SPECS) as TowerKind[]).map((kind) => {
              const spec = TD_TOWER_SPECS[kind];
              const active = selectedKind === kind;
              const canAfford = hud.gold >= spec.cost;
              return (
                <button
                  key={kind}
                  onClick={() => {
                    setSelectedKind(kind);
                    casualSfx.click();
                  }}
                  className={`rounded-xl p-2.5 border text-left transition cursor-pointer ${
                    active
                      ? 'bg-emerald-500/15 border-emerald-400'
                      : 'bg-[var(--cg-surface)] border-[var(--cg-border)] hover:border-white/30'
                  } ${!canAfford ? 'opacity-60' : ''}`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold text-[var(--cg-ink)] flex items-center gap-1.5">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: spec.color }}
                      />
                      {spec.name}
                    </span>
                    <span className="text-[11px] font-bold text-amber-300">{spec.cost}g</span>
                  </div>
                  <div className="mt-0.5 text-[10px] text-[var(--cg-ink-muted)] truncate">
                    {spec.role}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
