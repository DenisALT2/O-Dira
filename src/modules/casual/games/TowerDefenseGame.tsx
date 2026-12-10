import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowUpCircle,
  FastForward,
  Play,
  RotateCcw,
  Shuffle,
  Skull,
  Trash2,
} from 'lucide-react';
import {
  buildWaveEnemies,
  canPlaceTowerAt,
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
import { casualSfx } from '../../../utils/casualAudio';

// ========================
// 12. TOWER DEFENSE PREMIUM (Caminhos Texturizados + Luz Suave, 4 Torres Evoluíveis, Rastro de Projéteis, Explosões e Chefes)
// ========================
interface FloatingPopup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

interface TdParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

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
  trail: Array<[number, number]>;
}

interface TdLightningArc {
  points: Array<[number, number]>;
  life: number;
  color: string;
}

const TOWER_DISPLAY_NAME: Record<TowerKind, string> = {
  arqueiro: 'Arqueira',
  canhao: 'Canhão',
  arcana: 'Criogênica',
  tesla: 'Tesla',
};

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
    bossActive: false,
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
    particles: [] as TdParticle[],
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
    const bossActive =
      s.enemies.some((e) => e.kind === 'chefe') || s.spawnQueue.some((e) => e.kind === 'chefe');
    setHud({
      gold: s.gold,
      lives: s.lives,
      wave: s.wave,
      running: s.running,
      gameover: s.gameover,
      towerCount: s.towers.length,
      bossActive,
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
      s.particles = [];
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
    for (let i = 0; i < 12; i++) {
      const a = (Math.PI * 2 * i) / 12;
      s.particles.push({
        x: t.x,
        y: t.y,
        vx: Math.cos(a) * 65,
        vy: Math.sin(a) * 65,
        life: 0.4,
        maxLife: 0.4,
        size: 3,
        color: '#FDE047',
      });
    }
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

    const spawnExplosion = (x: number, y: number, color: string, count: number, speedMax = 115) => {
      const s = simRef.current;
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 24 + Math.random() * speedMax;
        const maxLife = 0.25 + Math.random() * 0.3;
        s.particles.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          life: maxLife,
          maxLife,
          size: 2 + Math.random() * 3.2,
          color,
        });
      }
      if (s.particles.length > 180) {
        s.particles.splice(0, s.particles.length - 180);
      }
    };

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
          const effSpeed = e.speed * (e.slowTimer > 0 ? 0.48 : 1);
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
            const targets = inRange.slice(0, spec.chainCount + (t.level === 3 ? 1 : 0));
            const pts: Array<[number, number]> = [[t.x, t.y]];
            for (const tgt of targets) {
              pts.push([tgt.x, tgt.y]);
              tgt.hp -= upg.damage;
              spawnExplosion(tgt.x, tgt.y, '#C084FC', 6, 75);
            }
            s.arcs.push({ points: pts, life: 0.22, color: spec.color });
            casualSfx.zap();
          } else {
            s.projectiles.push({
              x: t.x,
              y: t.y,
              tx: primary.x,
              ty: primary.y,
              speed: t.kind === 'canhao' ? 285 : 430,
              damage: upg.damage,
              color: spec.color,
              splashRadius: spec.splashRadius,
              slowFactor: spec.slowFactor,
              targetId: primary.id,
              trail: [[t.x, t.y]],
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
              s.arcs.push({ points: [[pr.tx, pr.ty]], life: 0.24, color: '#FB923C' });
              spawnExplosion(pr.tx, pr.ty, '#FB923C', 14, 130);
              spawnExplosion(pr.tx, pr.ty, '#FDE047', 6, 80);
              for (const e of s.enemies) {
                if (e.hp > 0 && Math.hypot(e.x - pr.tx, e.y - pr.ty) <= pr.splashRadius) {
                  e.hp -= pr.damage;
                }
              }
            } else if (tgt) {
              tgt.hp -= pr.damage;
              if (pr.slowFactor) {
                tgt.slowTimer = 2.6;
                spawnExplosion(pr.tx, pr.ty, '#7DD3FC', 8, 70);
              } else {
                spawnExplosion(pr.tx, pr.ty, pr.color, 5, 60);
              }
            }
          } else {
            pr.x += (dx / dist) * pr.speed * dt;
            pr.y += (dy / dist) * pr.speed * dt;
            pr.trail.push([pr.x, pr.y]);
            if (pr.trail.length > 8) pr.trail.shift();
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
              spawnExplosion(
                e.x,
                e.y,
                e.kind === 'chefe' ? '#FDE047' : TD_ENEMY_SPECS[e.kind].color,
                e.kind === 'chefe' ? 24 : 10,
                e.kind === 'chefe' ? 155 : 95
              );
              s.popups.push({
                x: e.x,
                y: e.y - 8,
                text: e.kind === 'chefe' ? `CHEFE +${e.reward}g!` : `+${e.reward}g`,
                color: '#FDE047',
                life: e.kind === 'chefe' ? 1.15 : 0.75,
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
      s.particles = s.particles.filter((p) => {
        p.life -= rawDt;
        p.x += p.vx * rawDt;
        p.y += p.vy * rawDt;
        p.vx *= 0.94;
        p.vy *= 0.94;
        return p.life > 0;
      });
      s.popups = s.popups.filter((p) => {
        p.life -= rawDt;
        p.y -= 28 * rawDt;
        return p.life > 0;
      });

      // === RENDER TEXTURED BATTLEFIELD WITH SOFT LIGHTING ===
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#143322');
      bg.addColorStop(0.5, '#10271B');
      bg.addColorStop(1, '#0B1C14');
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

      // Textured stone cobblestone road with outer shadow & curb
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.38)';
      ctx.lineWidth = 48;
      ctx.beginPath();
      pathPts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py + 3) : ctx.lineTo(px, py + 3)));
      ctx.stroke();

      ctx.strokeStyle = '#31271F';
      ctx.lineWidth = 42;
      ctx.beginPath();
      pathPts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      ctx.stroke();

      ctx.strokeStyle = '#6D5C49';
      ctx.lineWidth = 34;
      ctx.stroke();

      ctx.strokeStyle = 'rgba(214, 198, 176, 0.3)';
      ctx.lineWidth = 24;
      ctx.setLineDash([10, 12]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Soft warm lantern lights at path waypoints
      for (let i = 1; i < pathPts.length - 1; i++) {
        const [wx, wy] = pathPts[i];
        const glow = ctx.createRadialGradient(wx, wy, 2, wx, wy, 48);
        glow.addColorStop(0, 'rgba(251, 191, 36, 0.14)');
        glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(wx, wy, 48, 0, Math.PI * 2);
        ctx.fill();
      }

      // Spawn Banner at road start
      const [sx, sy] = pathPts[0];
      ctx.fillStyle = '#991B1B';
      ctx.fillRect(sx + 2, sy - 16, 12, 32);
      ctx.fillStyle = '#F87171';
      ctx.fillRect(sx + 4, sy - 12, 6, 24);

      // Ornate Fortress Gate at road exit with warm torch light
      const [fx, fy] = pathPts[pathPts.length - 1];
      const gateLight = ctx.createRadialGradient(fx - 12, fy, 6, fx - 12, fy, 64);
      gateLight.addColorStop(0, 'rgba(245, 158, 11, 0.28)');
      gateLight.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = gateLight;
      ctx.beginPath();
      ctx.arc(fx - 12, fy, 64, 0, Math.PI * 2);
      ctx.fill();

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
        ctx.save();
        ctx.fillStyle = valid ? 'rgba(52, 211, 153, 0.14)' : 'rgba(244, 63, 94, 0.18)';
        ctx.strokeStyle = valid ? '#34D399' : '#F43F5E';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.arc(x, y, spec.range, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Rich Textured Evolvable Towers
      for (const t of s.towers) {
        const spec = TD_TOWER_SPECS[t.kind];
        const upg = getTowerUpgradeStats(t.kind, t.level);
        if (t.id === selectedTowerIdRef.current) {
          ctx.save();
          ctx.fillStyle = 'rgba(253, 224, 71, 0.12)';
          ctx.strokeStyle = '#FDE047';
          ctx.lineWidth = 1.8;
          ctx.setLineDash([7, 5]);
          ctx.beginPath();
          ctx.arc(t.x, t.y, upg.range, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }

        // Level 3 prestige aura
        if (t.level === 3) {
          const aura = ctx.createRadialGradient(t.x, t.y, 10, t.x, t.y, 26);
          aura.addColorStop(0, `${spec.color}44`);
          aura.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = aura;
          ctx.beginPath();
          ctx.arc(t.x, t.y, 26, 0, Math.PI * 2);
          ctx.fill();
        }

        // Cast ground shadow
        ctx.fillStyle = 'rgba(0,0,0,0.42)';
        ctx.beginPath();
        ctx.ellipse(t.x + 2, t.y + 6, 18, 13, 0, 0, Math.PI * 2);
        ctx.fill();

        // Carved stone bastion pedestal (evolves with level)
        const baseGrad = ctx.createRadialGradient(t.x - 5, t.y - 5, 2, t.x, t.y, 17);
        baseGrad.addColorStop(0, t.level >= 2 ? '#94A3B8' : '#64748B');
        baseGrad.addColorStop(0.65, '#334155');
        baseGrad.addColorStop(1, '#0F172A');
        ctx.fillStyle = baseGrad;
        ctx.beginPath();
        ctx.arc(t.x, t.y, 16.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = t.level === 3 ? '#FDE047' : spec.color;
        ctx.lineWidth = t.level >= 2 ? 2.6 : 2;
        ctx.stroke();

        // Distinct textured turret by kind
        ctx.save();
        ctx.translate(t.x, t.y);
        if (t.kind === 'arqueiro') {
          ctx.rotate(t.angle);
          ctx.strokeStyle = t.level >= 2 ? '#D97706' : '#92400E';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(4, 0, 11, -1.1, 1.1);
          ctx.stroke();
          ctx.strokeStyle = '#E2E8F0';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(9, -10);
          ctx.lineTo(-4, 0);
          ctx.lineTo(9, 10);
          ctx.stroke();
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
          ctx.roundRect(-7, -6.5, 24 + t.level * 1.2, 13, 3);
          ctx.fill();
          ctx.fillStyle = '#F59E0B';
          ctx.fillRect(-3, -7, 3, 14);
          ctx.fillRect(12, -7, 3, 14);
        } else if (t.kind === 'arcana') {
          const spin = now / 650;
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
          const shards = t.level + 1;
          for (let k = 0; k < shards; k++) {
            const ang = spin + (k * Math.PI * 2) / shards;
            ctx.beginPath();
            ctx.arc(Math.cos(ang) * 12, Math.sin(ang) * 12, 2.5, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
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

      // Rich Textured Enemies
      for (const e of s.enemies) {
        const spec = TD_ENEMY_SPECS[e.kind];
        const r = e.radius;
        const frozen = e.slowTimer > 0;
        const bob = Math.sin(now / 110 + e.x * 0.1) * 1.4;

        ctx.fillStyle = 'rgba(0,0,0,0.38)';
        ctx.beginPath();
        ctx.ellipse(e.x, e.y + r * 0.85, r * 0.95, r * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.translate(e.x, e.y + bob);

        if (e.kind === 'goblin') {
          ctx.fillStyle = frozen ? '#38BDF8' : '#22C55E';
          ctx.beginPath();
          ctx.moveTo(-r, -2);
          ctx.lineTo(-r - 5, -5);
          ctx.lineTo(-r + 2, 2);
          ctx.moveTo(r, -2);
          ctx.lineTo(r + 5, -5);
          ctx.lineTo(r - 2, 2);
          ctx.fill();
          const gGrad = ctx.createRadialGradient(-2, -3, 1, 0, 0, r);
          gGrad.addColorStop(0, frozen ? '#BAE6FD' : '#86EFAC');
          gGrad.addColorStop(1, frozen ? '#0284C7' : '#166534');
          ctx.fillStyle = gGrad;
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FEF08A';
          ctx.fillRect(-4, -2, 3, 2.4);
          ctx.fillRect(1, -2, 3, 2.4);
        } else if (e.kind === 'guerreiro') {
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
          ctx.fillStyle = '#090D16';
          ctx.fillRect(-6, -1.5, 12, 3);
          ctx.fillStyle = '#FB7185';
          ctx.fillRect(-4, -0.8, 3, 1.5);
          ctx.fillRect(1, -0.8, 3, 1.5);
        } else if (e.kind === 'etereo') {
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
          // Boss Golem with glowing aura
          const bGrad = ctx.createRadialGradient(-4, -5, 2, 0, 0, r);
          bGrad.addColorStop(0, frozen ? '#7DD3FC' : '#7E22CE');
          bGrad.addColorStop(0.65, frozen ? '#0369A1' : '#3B0764');
          bGrad.addColorStop(1, '#0F0720');
          ctx.fillStyle = bGrad;
          ctx.beginPath();
          ctx.roundRect(-r, -r, r * 2, r * 2, 6);
          ctx.fill();
          ctx.strokeStyle = spec.armorColor;
          ctx.lineWidth = 2.6;
          ctx.stroke();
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
        const bw = e.kind === 'chefe' ? e.radius * 3.1 : e.radius * 2.5;
        const bh = e.kind === 'chefe' ? 6 : 4.5;
        const hpRatio = Math.max(0, e.hp / e.maxHp);
        ctx.fillStyle = '#090D16';
        ctx.fillRect(e.x - bw / 2, e.y - e.radius - 11, bw, bh);
        ctx.fillStyle =
          e.kind === 'chefe'
            ? '#F43F5E'
            : hpRatio > 0.5
              ? '#4ADE80'
              : hpRatio > 0.25
                ? '#FACC15'
                : '#F43F5E';
        ctx.fillRect(e.x - bw / 2, e.y - e.radius - 11, bw * hpRatio, bh);
      }

      // Projectiles with glowing trails
      for (const pr of s.projectiles) {
        if (pr.trail.length > 1) {
          for (let i = 1; i < pr.trail.length; i++) {
            const ratio = i / pr.trail.length;
            ctx.save();
            ctx.globalAlpha = ratio * 0.55;
            ctx.strokeStyle = pr.color;
            ctx.lineWidth = (pr.splashRadius ? 5 : 3) * ratio;
            ctx.beginPath();
            ctx.moveTo(pr.trail[i - 1][0], pr.trail[i - 1][1]);
            ctx.lineTo(pr.trail[i][0], pr.trail[i][1]);
            ctx.stroke();
            ctx.restore();
          }
        }
        ctx.fillStyle = pr.color;
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.splashRadius ? 5.8 : 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(pr.x - 1, pr.y - 1, pr.splashRadius ? 2 : 1.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Explosion & impact particles
      for (const p of s.particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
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

      // Soft ambient edge vignette for atmospheric depth
      const vignette = ctx.createRadialGradient(
        W * 0.5,
        H * 0.5,
        Math.min(W, H) * 0.35,
        W * 0.5,
        H * 0.5,
        Math.max(W, H) * 0.72
      );
      vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vignette.addColorStop(1, 'rgba(2, 6, 12, 0.36)');
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, W, H);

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
                type="button"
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
                type="button"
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
          type="button"
          onClick={() => resetDefense(mapSize, difficulty, true)}
          className="px-2.5 py-1.5 rounded-lg bg-[var(--cg-surface)] hover:border-emerald-400 border border-[var(--cg-border)] text-[var(--cg-ink)] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
        >
          <Shuffle className="w-3.5 h-3.5 text-emerald-400" />
          Mapa Aleatório
        </button>
      </div>

      {/* Compact HUD Bar */}
      <div className="w-full max-w-[920px] flex flex-wrap items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2 text-xs flex-wrap">
          <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 font-bold">
            Ouro: {hud.gold}g
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 font-bold">
            Vidas: {hud.lives}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-bold">
            Onda {hud.wave} (Rec: {bestWave})
          </span>
          {hud.bossActive && (
            <span className="px-2.5 py-1 rounded-lg bg-purple-600/25 border border-purple-400 text-purple-200 font-black flex items-center gap-1 animate-pulse">
              <Skull className="w-3.5 h-3.5 text-amber-300" />
              ONDA DE CHEFE!
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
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
            type="button"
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
            type="button"
            disabled={hud.running || hud.gameover}
            onClick={startNextWave}
            className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-45 text-zinc-950 text-xs font-black flex items-center gap-1 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            Onda {hud.wave + 1}
          </button>

          <button
            type="button"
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
                type="button"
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
                {TOWER_DISPLAY_NAME[inspectedTower.kind]} · Nível {inspectedTower.level}/3
              </div>
              <div className="text-[11px] text-[var(--cg-ink-muted)]">
                Dano: {inspectedStats.damage} · Alcance: {inspectedStats.range}
              </div>
            </div>
            <div className="flex items-center gap-2">
              {inspectedStats.upgradeCost !== null && (
                <button
                  type="button"
                  disabled={hud.gold < inspectedStats.upgradeCost}
                  onClick={upgradeSelectedTower}
                  className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-zinc-950 text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <ArrowUpCircle className="w-3.5 h-3.5" />
                  Melhorar ({inspectedStats.upgradeCost}g)
                </button>
              )}
              <button
                type="button"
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
                  type="button"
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
                      {TOWER_DISPLAY_NAME[kind]}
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

export default TowerDefensePanel;
