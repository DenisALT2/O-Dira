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
} from '../../../utils/casualGamesLogic';
import { casualSfx, isCasualAudioMuted, setCasualAudioMuted } from '../../../utils/casualAudio';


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


export default SnakeGamePanel;
