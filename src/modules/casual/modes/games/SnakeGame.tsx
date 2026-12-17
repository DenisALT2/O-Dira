import React, { useEffect, useRef, useState } from 'react';
import { Ghost, Magnet, Pause, Play, Volume2, VolumeX, Zap } from 'lucide-react';
import { casualSfx, isCasualAudioMuted, setCasualAudioMuted } from '../../../../shared/utils/casualAudio';
import { AccessibleTooltip } from '../../../../shared/ui';

// ========================
// 8. SNAKE GAME PREMIUM (Cobra Articulada + Cobras Rivais IA + Power-ups Fantasma/Ímã/Laser)
// ========================
type SnakeMode = 'classico' | 'sem_paredes' | 'progressivo' | 'arena';
type PowerupKind = 'ghost' | 'magnet' | 'laser';

interface SnakePowerup {
  x: number;
  y: number;
  kind: PowerupKind;
  ttl: number;
}

interface RivalSnake {
  segments: Array<{ x: number; y: number }>;
  dir: { x: number; y: number };
  color: string;
  respawnTimer: number;
}

interface BonusOrb {
  x: number;
  y: number;
  color: string;
  ttl: number;
}

interface LaserBeam {
  x: number;
  y: number;
  dx: number;
  dy: number;
  life: number;
}

interface SnakeParticle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface TrailNode {
  x: number;
  y: number;
  life: number;
  color: string;
}

interface CollectRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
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

const SNAKE_MODES: Array<{ id: SnakeMode; label: string; desc: string }> = [
  { id: 'classico', label: 'Clássico', desc: 'Paredes sólidas e ritmo equilibrado' },
  { id: 'sem_paredes', label: 'Sem Paredes', desc: 'Atravesse as bordas da arena' },
  { id: 'progressivo', label: 'Velocidade Progressiva', desc: 'Acelera a cada fruta coletada' },
  { id: 'arena', label: 'Arena (Cobras Rivais IA)', desc: '2–3 rivais IA disputam frutas e explodem em bônus!' },
];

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
  const [speedLevel, setSpeedLevel] = useState(1);
  const [activePowerup, setActivePowerup] = useState<{ kind: PowerupKind; sec: number } | null>(null);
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
    const GOLDEN_TTL = 7.0;

    let snake: Array<{ x: number; y: number }> = [
      { x: 10, y: 10 },
      { x: 9, y: 10 },
      { x: 8, y: 10 },
    ];
    let prevSnake: Array<{ x: number; y: number }> = snake.map((s) => ({ ...s }));
    let dir = { x: 1, y: 0 };
    const dirQueue: Array<{ x: number; y: number }> = [];
    let food = { x: 15, y: 10 };
    let goldenFood: { x: number; y: number; ttl: number; maxTtl: number } | null = null;
    let powerup: SnakePowerup | null = null;
    let ghostTimer = 0;
    let magnetTimer = 0;
    let powerupSpawnCd = 5.5;
    let laserBeam: LaserBeam | null = null;
    let rivals: RivalSnake[] = [];
    let bonusOrbs: BonusOrb[] = [];
    let curScore = 0;
    let fruitsEaten = 0;
    let curCombo = 1;
    let comboTimer = 0;
    let accum = 0;
    let shake = 0;
    let trailAccum = 0;
    let trail: TrailNode[] = [];
    let rings: CollectRing[] = [];
    let popups: FloatingPopup[] = [];

    const RIVAL_COLORS = ['#F43F5E', '#38BDF8', '#C084FC'];

    const createRivals = (): RivalSnake[] => [
      { segments: [{ x: 3, y: 3 }, { x: 2, y: 3 }, { x: 1, y: 3 }], dir: { x: 1, y: 0 }, color: RIVAL_COLORS[0], respawnTimer: 0 },
      { segments: [{ x: 16, y: 16 }, { x: 17, y: 16 }, { x: 18, y: 16 }], dir: { x: -1, y: 0 }, color: RIVAL_COLORS[1], respawnTimer: 0 },
      { segments: [{ x: 16, y: 3 }, { x: 16, y: 2 }, { x: 16, y: 1 }], dir: { x: 0, y: 1 }, color: RIVAL_COLORS[2], respawnTimer: 0 },
    ];

    const explodeRival = (r: RivalSnake) => {
      for (const seg of r.segments) {
        bonusOrbs.push({ x: seg.x, y: seg.y, color: r.color, ttl: 10 });
        spawnBurst(seg.x, seg.y, r.color, 6);
      }
      r.segments = [];
      r.respawnTimer = 4.5;
      casualSfx.explosion();
    };

    const particles: SnakeParticle[] = Array.from({ length: 64 }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 0.4,
      size: 3,
      color: '#34D399',
    }));

    const spawnBurst = (gx: number, gy: number, color: string, count = 14) => {
      const cx = gx * CELL + CELL / 2;
      const cy = gy * CELL + CELL / 2;
      rings.push({ x: cx, y: cy, radius: 6, maxRadius: 28, life: 0.36, color });
      let n = 0;
      for (const p of particles) {
        if (!p.active) {
          p.active = true;
          p.x = cx;
          p.y = cy;
          const a = Math.random() * Math.PI * 2;
          const spd = 45 + Math.random() * 145;
          p.vx = Math.cos(a) * spd;
          p.vy = Math.sin(a) * spd;
          p.maxLife = 0.36 + Math.random() * 0.24;
          p.life = p.maxLife;
          p.size = 2 + Math.random() * 2.5;
          p.color = color;
          n++;
          if (n >= count) break;
        }
      }
    };

    const randomFreeCell = () => {
      for (let tries = 0; tries < 100; tries++) {
        const x = Math.floor(Math.random() * GRID);
        const y = Math.floor(Math.random() * GRID);
        const onSnake = snake.some((s) => s.x === x && s.y === y);
        const onFood = food.x === x && food.y === y;
        const onGolden = goldenFood !== null && goldenFood.x === x && goldenFood.y === y;
        if (!onSnake && !onFood && !onGolden) return { x, y };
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
      goldenFood = null;
      powerup = null;
      ghostTimer = 0;
      magnetTimer = 0;
      powerupSpawnCd = 4.5;
      laserBeam = null;
      bonusOrbs = [];
      rivals = modeRef.current === 'arena' ? createRivals() : [];
      setActivePowerup(null);
      food = randomFreeCell();
      curScore = 0;
      fruitsEaten = 0;
      curCombo = 1;
      comboTimer = 0;
      accum = 0;
      shake = 0;
      trail = [];
      rings = [];
      popups = [];
      setScore(0);
      setCombo(1);
      setSpeedLevel(1);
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
        modeRef.current === 'progressivo'
          ? Math.max(0.052, 0.132 - fruitsEaten * 0.0045)
          : Math.max(0.088, 0.132 - fruitsEaten * 0.0012);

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
        if (ghostTimer > 0) {
          ghostTimer = Math.max(0, ghostTimer - dt);
          setActivePowerup(ghostTimer > 0 ? { kind: 'ghost', sec: Math.ceil(ghostTimer) } : null);
        }
        if (magnetTimer > 0) {
          magnetTimer = Math.max(0, magnetTimer - dt);
          if (ghostTimer <= 0) {
            setActivePowerup(magnetTimer > 0 ? { kind: 'magnet', sec: Math.ceil(magnetTimer) } : null);
          }
        }
        if (laserBeam) {
          laserBeam.life -= dt;
          if (laserBeam.life <= 0) laserBeam = null;
        }
        if (powerup) {
          powerup.ttl -= dt;
          if (powerup.ttl <= 0) powerup = null;
        } else {
          powerupSpawnCd -= dt;
          if (powerupSpawnCd <= 0) {
            powerupSpawnCd = 8 + Math.random() * 5;
            const kinds: PowerupKind[] = ['ghost', 'magnet', 'laser'];
            const cell = randomFreeCell();
            powerup = { ...cell, kind: kinds[Math.floor(Math.random() * kinds.length)], ttl: 9.5 };
          }
        }
        bonusOrbs = bonusOrbs.filter((o) => {
          o.ttl -= dt;
          return o.ttl > 0;
        });
        if (shake > 0) shake = Math.max(0, shake - dt * 28);

        accum += dt;
        while (accum >= baseStep) {
          accum -= baseStep;
          prevSnake = snake.map((s) => ({ ...s }));
          if (dirQueue.length > 0) dir = dirQueue.shift()!;

          let nx = snake[0].x + dir.x;
          let ny = snake[0].y + dir.y;

          if (modeRef.current === 'sem_paredes' || modeRef.current === 'arena') {
            nx = (nx + GRID) % GRID;
            ny = (ny + GRID) % GRID;
          } else if (nx < 0 || nx >= GRID || ny < 0 || ny >= GRID) {
            shake = 9;
            casualSfx.defeat();
            if (curScore > bestRef.current) onSaveBestRef.current(curScore);
            setPhase('gameover');
            break;
          }

          const hitSelf = snake.some((s) => s.x === nx && s.y === ny);
          const hitRival = rivals.some((r) => r.segments.some((s) => s.x === nx && s.y === ny));
          if ((hitSelf || hitRival) && ghostTimer <= 0) {
            shake = 9;
            casualSfx.defeat();
            if (curScore > bestRef.current) onSaveBestRef.current(curScore);
            setPhase('gameover');
            break;
          }

          snake.unshift({ x: nx, y: ny });

          // Magnet pulls food & nearby bonus orbs 1 cell closer
          if (magnetTimer > 0) {
            const distF = Math.hypot(food.x - nx, food.y - ny);
            if (distF > 0 && distF <= 5) {
              food.x += Math.sign(nx - food.x);
              food.y += Math.sign(ny - food.y);
            }
          }

          // Collect special power-up
          if (powerup && nx === powerup.x && ny === powerup.y) {
            const picked = powerup.kind;
            powerup = null;
            if (picked === 'ghost') {
              ghostTimer = 6.5;
              setActivePowerup({ kind: 'ghost', sec: 7 });
              popups.push({ x: nx * CELL + CELL / 2, y: ny * CELL, text: 'FANTASMA!', color: '#38BDF8', life: 1.0 });
            } else if (picked === 'magnet') {
              magnetTimer = 7.5;
              setActivePowerup({ kind: 'magnet', sec: 8 });
              popups.push({ x: nx * CELL + CELL / 2, y: ny * CELL, text: 'ÍMÃ!', color: '#E879F9', life: 1.0 });
            } else {
              laserBeam = { x: nx, y: ny, dx: dir.x, dy: dir.y, life: 0.4 };
              popups.push({ x: nx * CELL + CELL / 2, y: ny * CELL, text: 'LASER!', color: '#FB923C', life: 1.0 });
              // Destroy any rival in laser path
              for (const r of rivals) {
                const hitByLaser = r.segments.some(
                  (seg) =>
                    (dir.x !== 0 && seg.y === ny && Math.sign(seg.x - nx) === dir.x) ||
                    (dir.y !== 0 && seg.x === nx && Math.sign(seg.y - ny) === dir.y)
                );
                if (hitByLaser) explodeRival(r);
              }
            }
            spawnBurst(nx, ny, '#38BDF8', 16);
            casualSfx.match();
          }

          // Collect bonus orbs from exploded rivals
          const orbIdx = bonusOrbs.findIndex((o) => o.x === nx && o.y === ny);
          if (orbIdx !== -1) {
            const orb = bonusOrbs[orbIdx];
            bonusOrbs.splice(orbIdx, 1);
            curScore += 15;
            setScore(curScore);
            if (curScore > bestRef.current) onSaveBestRef.current(curScore);
            spawnBurst(nx, ny, orb.color, 10);
            popups.push({ x: nx * CELL + CELL / 2, y: ny * CELL, text: '+15', color: orb.color, life: 0.7 });
            casualSfx.gem();
          }

          // Step Arena Rival Snakes AI
          if (modeRef.current === 'arena') {
            for (const r of rivals) {
              if (r.segments.length === 0) {
                r.respawnTimer -= baseStep;
                if (r.respawnTimer <= 0) {
                  const sp = randomFreeCell();
                  r.segments = [sp, { x: (sp.x - 1 + GRID) % GRID, y: sp.y }, { x: (sp.x - 2 + GRID) % GRID, y: sp.y }];
                  r.dir = { x: 1, y: 0 };
                }
                continue;
              }
              const head = r.segments[0];
              const candidates = [
                { x: 1, y: 0 },
                { x: -1, y: 0 },
                { x: 0, y: 1 },
                { x: 0, y: -1 },
              ].filter((d) => !(d.x === -r.dir.x && d.y === -r.dir.y));
              candidates.sort((a, b) => {
                const da = Math.abs(((head.x + a.x + GRID) % GRID) - food.x) + Math.abs(((head.y + a.y + GRID) % GRID) - food.y);
                const db = Math.abs(((head.x + b.x + GRID) % GRID) - food.x) + Math.abs(((head.y + b.y + GRID) % GRID) - food.y);
                return da - db;
              });
              const chosen = candidates[0] || r.dir;
              r.dir = chosen;
              const rx = (head.x + chosen.x + GRID) % GRID;
              const ry = (head.y + chosen.y + GRID) % GRID;
              // If rival crashes into player's body -> explodes into bonus orbs!
              if (snake.some((s) => s.x === rx && s.y === ry)) {
                explodeRival(r);
                popups.push({ x: rx * CELL + CELL / 2, y: ry * CELL, text: 'RIVAL EXPLODIU!', color: '#FACC15', life: 1.0 });
                continue;
              }
              r.segments.unshift({ x: rx, y: ry });
              if (rx === food.x && ry === food.y) {
                food = randomFreeCell();
              } else {
                r.segments.pop();
              }
            }
          }

          let ate = false;
          if (nx === food.x && ny === food.y) {
            ate = true;
            fruitsEaten += 1;
            const gained = 10 * curCombo;
            curScore += gained;
            curCombo = Math.min(5, curCombo + 1);
            comboTimer = 4.2;
            setScore(curScore);
            setCombo(curCombo);
            setSpeedLevel(1 + Math.floor(fruitsEaten / 3));
            if (curScore > bestRef.current) onSaveBestRef.current(curScore);
            spawnBurst(nx, ny, '#F43F5E', 14);
            popups.push({
              x: nx * CELL + CELL / 2,
              y: ny * CELL,
              text: `+${gained}`,
              color: '#FDE047',
              life: 0.78,
            });
            casualSfx.eat();
            food = randomFreeCell();
            if (!goldenFood && (fruitsEaten % 4 === 0 || Math.random() < 0.25)) {
              const gf = randomFreeCell();
              goldenFood = { ...gf, ttl: GOLDEN_TTL, maxTtl: GOLDEN_TTL };
            }
          } else if (goldenFood && nx === goldenFood.x && ny === goldenFood.y) {
            ate = true;
            fruitsEaten += 1;
            const gained = 30 * curCombo;
            curScore += gained;
            curCombo = Math.min(5, curCombo + 1);
            comboTimer = 5.0;
            setScore(curScore);
            setCombo(curCombo);
            setSpeedLevel(1 + Math.floor(fruitsEaten / 3));
            if (curScore > bestRef.current) onSaveBestRef.current(curScore);
            spawnBurst(nx, ny, '#FACC15', 22);
            popups.push({
              x: nx * CELL + CELL / 2,
              y: ny * CELL,
              text: `+${gained} ★`,
              color: '#FACC15',
              life: 0.95,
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

      // Compute interpolated snake positions
      const alpha = phaseRef.current === 'playing' ? Math.min(1, accum / baseStep) : 1;
      const interpPts = snake.map((cur, i) => {
        const prev = prevSnake[i] || cur;
        const wrapJump = Math.abs(cur.x - prev.x) > 1 || Math.abs(cur.y - prev.y) > 1;
        const ix = wrapJump ? cur.x : prev.x + (cur.x - prev.x) * alpha;
        const iy = wrapJump ? cur.y : prev.y + (cur.y - prev.y) * alpha;
        return { px: ix * CELL + CELL / 2, py: iy * CELL + CELL / 2, wrapJump };
      });

      // Emit soft glowing trail from tail/body while moving
      if (phaseRef.current === 'playing') {
        trailAccum += dt;
        if (trailAccum >= 0.025 && interpPts.length > 0) {
          trailAccum = 0;
          const tail = interpPts[interpPts.length - 1];
          trail.push({
            x: tail.px,
            y: tail.py,
            life: 0.45,
            color: curCombo >= 3 ? '#FACC15' : '#34D399',
          });
          if (trail.length > 36) trail.shift();
        }
      }

      trail = trail.filter((t) => {
        t.life -= dt;
        return t.life > 0;
      });
      rings = rings.filter((r) => {
        r.life -= dt;
        r.radius += (r.maxRadius - r.radius) * Math.min(1, dt * 11);
        return r.life > 0;
      });

      // Step particles & floating popups
      for (const p of particles) {
        if (!p.active) continue;
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.95;
        p.vy *= 0.95;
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
          ctx.fillStyle = (r + c) % 2 === 0 ? '#0B1120' : '#0F182C';
          ctx.fillRect(c * CELL, r * CELL, CELL, CELL);
        }
      }

      // Soft ambient border glow when in Sem Paredes mode
      if (modeRef.current === 'sem_paredes') {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
        ctx.lineWidth = 4;
        ctx.setLineDash([8, 8]);
        ctx.strokeRect(2, 2, GRID * CELL - 4, GRID * CELL - 4);
        ctx.setLineDash([]);
      }

      // Soft Glowing Trail behind Snake
      for (const node of trail) {
        const ratio = Math.max(0, node.life / 0.45);
        ctx.save();
        ctx.globalAlpha = ratio * 0.36;
        const glow = ctx.createRadialGradient(node.x, node.y, 1, node.x, node.y, 10 * ratio + 3);
        glow.addColorStop(0, node.color);
        glow.addColorStop(1, 'rgba(16, 185, 129, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(node.x, node.y, 10 * ratio + 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Regular Apple with layered radial shading, leaf & specular shine
      const pulse = 1 + Math.sin(now / 160) * 0.1;
      const fx = food.x * CELL + CELL / 2;
      const fy = food.y * CELL + CELL / 2;
      ctx.fillStyle = 'rgba(244, 63, 94, 0.26)';
      ctx.beginPath();
      ctx.arc(fx, fy, 12 * pulse, 0, Math.PI * 2);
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

      // Timed Golden Special Fruit (+30 pts) with countdown ring
      if (goldenFood) {
        const gx = goldenFood.x * CELL + CELL / 2;
        const gy = goldenFood.y * CELL + CELL / 2;
        const pct = Math.max(0, goldenFood.ttl / goldenFood.maxTtl);

        // Countdown halo arc
        ctx.save();
        ctx.strokeStyle = pct < 0.3 ? '#FB7185' : '#FACC15';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(gx, gy, 13.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = 'rgba(250, 204, 21, 0.32)';
        ctx.beginPath();
        ctx.arc(gx, gy, 12.5 * pulse, 0, Math.PI * 2);
        ctx.fill();
        const goldGrad = ctx.createRadialGradient(gx - 2.5, fy ? gy - 2.5 : gy, 1.5, gx, gy, 9);
        goldGrad.addColorStop(0, '#FEF9C3');
        goldGrad.addColorStop(0.5, '#FACC15');
        goldGrad.addColorStop(1, '#B45309');
        ctx.fillStyle = goldGrad;
        ctx.beginPath();
        ctx.arc(gx, gy, 8.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(gx - 2.6, gy - 2.6, 2.1, 0, Math.PI * 2);
        ctx.fill();
      }

      // Articulated snake spine & soft glow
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

      // Target fruit for eye tracking (golden if closer, else regular apple)
      const headPt = interpPts[0];
      let targetX = fx;
      let targetY = fy;
      if (goldenFood && headPt) {
        const gx = goldenFood.x * CELL + CELL / 2;
        const gy = goldenFood.y * CELL + CELL / 2;
        const distGold = Math.hypot(gx - headPt.px, gy - headPt.py);
        const distReg = Math.hypot(fx - headPt.px, fy - headPt.py);
        if (distGold <= distReg) {
          targetX = gx;
          targetY = gy;
        }
      }

      for (let i = interpPts.length - 1; i >= 0; i--) {
        const { px, py } = interpPts[i];
        const t = i / Math.max(1, interpPts.length);
        const radius = i === 0 ? 11.8 : Math.max(6.0, 9.8 - t * 3.2);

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

        // Articulated scale joint highlight
        if (i > 0 && i % 2 === 0) {
          ctx.fillStyle = 'rgba(167, 243, 208, 0.38)';
          ctx.beginPath();
          ctx.moveTo(px, py - radius * 0.48);
          ctx.lineTo(px + radius * 0.42, py);
          ctx.lineTo(px, py + radius * 0.48);
          ctx.lineTo(px - radius * 0.42, py);
          ctx.closePath();
          ctx.fill();
        }

        if (i === 0) {
          // Forked tongue
          const tongue = Math.sin(now / 90) > 0.1 ? 7.5 : 2.5;
          const tipX = px + dir.x * (10 + tongue);
          const tipY = py + dir.y * (10 + tongue);
          ctx.strokeStyle = '#FB7185';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(px + dir.x * 9.5, py + dir.y * 9.5);
          ctx.lineTo(tipX, tipY);
          ctx.stroke();

          // Eyes that actively track the nearest fruit!
          const perpX = -dir.y * 4.5;
          const perpY = dir.x * 4.5;
          const leftEyeX = px + dir.x * 3.2 + perpX;
          const leftEyeY = py + dir.y * 3.2 + perpY;
          const rightEyeX = px + dir.x * 3.2 - perpX;
          const rightEyeY = py + dir.y * 3.2 - perpY;

          const angleToFruit = Math.atan2(targetY - py, targetX - px);
          const lookX = Math.cos(angleToFruit) * 1.55;
          const lookY = Math.sin(angleToFruit) * 1.55;

          // Sclera
          ctx.fillStyle = '#FEF3C7';
          ctx.beginPath();
          ctx.arc(leftEyeX, leftEyeY, 3.4, 0, Math.PI * 2);
          ctx.arc(rightEyeX, rightEyeY, 3.4, 0, Math.PI * 2);
          ctx.fill();

          // Pupils aimed at fruit
          ctx.fillStyle = '#090D16';
          ctx.beginPath();
          ctx.arc(leftEyeX + lookX, leftEyeY + lookY, 1.65, 0, Math.PI * 2);
          ctx.arc(rightEyeX + lookX, rightEyeY + lookY, 1.65, 0, Math.PI * 2);
          ctx.fill();

          // Catchlight
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(leftEyeX + lookX * 0.5 - 0.7, leftEyeY + lookY * 0.5 - 0.7, 0.75, 0, Math.PI * 2);
          ctx.arc(rightEyeX + lookX * 0.5 - 0.7, rightEyeY + lookY * 0.5 - 0.7, 0.75, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Draw Bonus Orbs from exploded rivals
      for (const orb of bonusOrbs) {
        ctx.save();
        ctx.fillStyle = orb.color;
        ctx.shadowColor = orb.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(orb.x * CELL + CELL / 2, orb.y * CELL + CELL / 2, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Draw Special Power-up (Ghost / Magnet / Laser) with crisp Canvas 2D vector icons
      if (powerup) {
        const px = powerup.x * CELL + CELL / 2;
        const py = powerup.y * CELL + CELL / 2;
        const pColor = powerup.kind === 'ghost' ? '#38BDF8' : powerup.kind === 'magnet' ? '#E879F9' : '#FB923C';
        const pPulse = 1 + Math.sin(now / 140) * 0.08;
        ctx.save();
        ctx.translate(px, py);
        ctx.scale(pPulse, pPulse);

        // Glowing badge disc
        const badgeGrad = ctx.createRadialGradient(-2, -2, 1, 0, 0, 11);
        badgeGrad.addColorStop(0, `${pColor}55`);
        badgeGrad.addColorStop(1, '#0F172ACC');
        ctx.fillStyle = badgeGrad;
        ctx.strokeStyle = pColor;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 10.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        if (powerup.kind === 'ghost') {
          // Spectral ghost silhouette
          ctx.fillStyle = '#E0F2FE';
          ctx.beginPath();
          ctx.arc(0, -1.5, 5, Math.PI, 0, false);
          ctx.lineTo(5, 5.5);
          ctx.lineTo(2.5, 3.5);
          ctx.lineTo(0, 5.5);
          ctx.lineTo(-2.5, 3.5);
          ctx.lineTo(-5, 5.5);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#0F172A';
          ctx.beginPath();
          ctx.arc(-1.8, -1.2, 1.1, 0, Math.PI * 2);
          ctx.arc(1.8, -1.2, 1.1, 0, Math.PI * 2);
          ctx.fill();
        } else if (powerup.kind === 'magnet') {
          // U-shaped horseshoe magnet
          ctx.strokeStyle = '#F0ABFC';
          ctx.lineWidth = 2.6;
          ctx.lineCap = 'butt';
          ctx.beginPath();
          ctx.arc(0, -0.5, 4.4, 0, Math.PI, false);
          ctx.moveTo(-4.4, -0.5);
          ctx.lineTo(-4.4, -4.5);
          ctx.moveTo(4.4, -0.5);
          ctx.lineTo(4.4, -4.5);
          ctx.stroke();
          ctx.fillStyle = '#F8FAFC';
          ctx.fillRect(-5.7, -5.6, 2.6, 2);
          ctx.fillRect(3.1, -5.6, 2.6, 2);
        } else {
          // Crisp lightning bolt
          ctx.fillStyle = '#FEF08A';
          ctx.strokeStyle = '#EA580C';
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(1.5, -6.5);
          ctx.lineTo(-4.2, 0.5);
          ctx.lineTo(-0.2, 0.5);
          ctx.lineTo(-1.8, 6.5);
          ctx.lineTo(4.4, -0.8);
          ctx.lineTo(0.4, -0.8);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }

      // Draw Arena Rival Snakes as articulated shaded serpents with directional eyes
      for (const r of rivals) {
        if (r.segments.length === 0) continue;
        ctx.save();
        for (let idx = r.segments.length - 1; idx >= 0; idx--) {
          const seg = r.segments[idx];
          const cx = seg.x * CELL + CELL / 2;
          const cy = seg.y * CELL + CELL / 2;
          const rad = idx === 0 ? 10 : Math.max(5.5, 8.8 - (idx / Math.max(1, r.segments.length)) * 2.8);
          ctx.fillStyle = 'rgba(0,0,0,0.35)';
          ctx.beginPath();
          ctx.arc(cx + 1.5, cy + 2, rad, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = r.color;
          ctx.strokeStyle = '#090D16';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(cx, cy, rad, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          if (idx === 0) {
            const px = -r.dir.y * 3.8;
            const py = r.dir.x * 3.8;
            ctx.fillStyle = '#FEF08A';
            ctx.beginPath();
            ctx.arc(cx + r.dir.x * 2.5 + px, cy + r.dir.y * 2.5 + py, 2.4, 0, Math.PI * 2);
            ctx.arc(cx + r.dir.x * 2.5 - px, cy + r.dir.y * 2.5 - py, 2.4, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#090D16';
            ctx.beginPath();
            ctx.arc(cx + r.dir.x * 3.4 + px, cy + r.dir.y * 3.4 + py, 1.1, 0, Math.PI * 2);
            ctx.arc(cx + r.dir.x * 3.4 - px, cy + r.dir.y * 3.4 - py, 1.1, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }

      // Draw Laser Beam
      if (laserBeam) {
        ctx.save();
        ctx.strokeStyle = '#FB923C';
        ctx.lineWidth = 8 * (laserBeam.life / 0.4);
        ctx.shadowColor = '#F97316';
        ctx.shadowBlur = 16;
        ctx.beginPath();
        const sx = laserBeam.x * CELL + CELL / 2;
        const sy = laserBeam.y * CELL + CELL / 2;
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + laserBeam.dx * 480, sy + laserBeam.dy * 480);
        ctx.stroke();
        ctx.restore();
      }

      // Collect expanding rings
      for (const r of rings) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, r.life * 2.4);
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Pooled collection particles
      for (const p of particles) {
        if (!p.active) continue;
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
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

      // Subtle arena depth vignette
      const vig = ctx.createRadialGradient(240, 240, 150, 240, 240, 330);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(2,6,23,0.42)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, 480, 480);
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
        <div className="flex items-center gap-2 text-xs flex-wrap">
          <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-bold">
            Pontos: {score} {combo > 1 ? `(${combo}x)` : ''}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink-muted)]">
            Recorde: <strong className="text-amber-300">{Math.max(bestScore, score)}</strong>
          </span>
          {mode === 'progressivo' && phase === 'playing' && (
            <span className="px-2 py-1 rounded-lg bg-sky-500/15 border border-sky-400/30 text-sky-300 font-mono font-bold text-[11px]">
              Vel. {speedLevel}
            </span>
          )}
          {activePowerup && phase === 'playing' && (
            <AccessibleTooltip
              content={
                activePowerup.kind === 'ghost'
                  ? 'Fantasma: atravesse o próprio corpo e rivais'
                  : activePowerup.kind === 'magnet'
                    ? 'Ímã: puxa frutas próximas'
                    : 'Laser: dispara feixe destruidor'
              }
            >
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-fuchsia-500/20 border border-fuchsia-400/40 text-fuchsia-200 font-bold text-[11px]">
                {activePowerup.kind === 'ghost' ? (
                  <Ghost className="w-3 h-3" />
                ) : activePowerup.kind === 'magnet' ? (
                  <Magnet className="w-3 h-3" />
                ) : (
                  <Zap className="w-3 h-3" />
                )}
                {activePowerup.kind === 'ghost' ? 'Fantasma' : activePowerup.kind === 'magnet' ? 'Ímã' : 'Laser'} {activePowerup.sec}s
              </span>
            </AccessibleTooltip>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <AccessibleTooltip content={muted ? 'Ativar som' : 'Silenciar'}>
            <button
              type="button"
              onClick={() => {
                const next = !muted;
                setCasualAudioMuted(next);
                setMuted(next);
              }}
              aria-label={muted ? 'Ativar som' : 'Silenciar'}
              className="p-1.5 rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink-muted)] cursor-pointer"
            >
              {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
          </AccessibleTooltip>
          {phase === 'playing' || phase === 'paused' ? (
            <AccessibleTooltip content={phase === 'paused' ? 'Continuar (P)' : 'Pausar (P)'}>
              <button
                type="button"
                onClick={() => setPhase((p) => (p === 'paused' ? 'playing' : 'paused'))}
                aria-label={phase === 'paused' ? 'Continuar' : 'Pausar'}
                className="p-1.5 rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink)] cursor-pointer"
              >
                {phase === 'paused' ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              </button>
            </AccessibleTooltip>
          ) : null}
        </div>
      </div>

      <div className="relative w-full max-w-[480px] aspect-square rounded-2xl overflow-hidden border-2 border-emerald-500/30 shadow-2xl bg-[#0B1120]">
        <canvas ref={canvasRef} width={480} height={480} className="w-full h-full block" />

        {phase === 'title' && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#090d16]/88 p-5">
            <div className="w-full max-w-xs rounded-2xl bg-[#111827] border border-emerald-400/30 p-6 text-center shadow-2xl">
              <h3 className="text-2xl font-black text-emerald-400">LÚCIA, A COBRA</h3>
              <p className="mt-1 text-xs text-zinc-300">
                Cobra articulada, rastro brilhante e Fruta Dourada cronometrada (+30 pts)!
              </p>
              <div className="mt-4 flex flex-col gap-1.5">
                {SNAKE_MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMode(m.id)}
                    className={`px-3 py-1.5 rounded-lg text-left border transition cursor-pointer ${
                      mode === m.id
                        ? 'bg-emerald-500 text-zinc-950 border-emerald-300'
                        : 'bg-zinc-900 text-zinc-300 border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div className="text-xs font-bold">{m.label}</div>
                    <div className={`text-[10px] ${mode === m.id ? 'text-zinc-900/80' : 'text-zinc-400'}`}>
                      {m.desc}
                    </div>
                  </button>
                ))}
              </div>
              <button
                type="button"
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
                type="button"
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
              <div className="mt-3 flex justify-center gap-1 flex-wrap">
                {SNAKE_MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMode(m.id)}
                    className={`px-2 py-1 rounded-md text-[10px] font-bold border cursor-pointer ${
                      mode === m.id
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400'
                        : 'bg-zinc-900 text-zinc-400 border-white/10'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => restartRef.current?.()}
                className="mt-4 w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-sm cursor-pointer"
              >
                Jogar Novamente (R)
              </button>
            </div>
          </div>
        )}
      </div>

      <p className="mt-2 text-[11px] text-[var(--cg-ink-muted)] text-center">
        WASD ou Setas para mover · P para pausar · Fruta Dourada cronometrada vale +30 pts base!
      </p>
    </div>
  );
}

export default SnakeGamePanel;
