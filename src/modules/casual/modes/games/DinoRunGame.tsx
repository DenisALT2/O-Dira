import React, { useEffect, useRef, useState } from 'react';
import { Flame, Magnet, Shield, Sparkles } from 'lucide-react';
import { DINO_SKINS } from '../../../../shared/utils/casualGamesLogic';
import { casualSfx } from '../../../../shared/utils/casualAudio';
import { AccessibleTooltip } from '../../../../shared/ui';

// ========================
// 9. DINO RUN PREMIUM (Biomas Dinâmicos: Deserto/Floresta Neon/Espaço + Chefes a cada 1000m + Escudo & Ímã)
// ========================
type BiomeId = 'deserto' | 'floresta_neon' | 'espaco';

const BIOME_META: Record<BiomeId, { label: string; badgeClass: string; desc: string }> = {
  deserto: {
    label: 'Deserto',
    badgeClass: 'bg-amber-500/20 border-amber-400/40 text-amber-200',
    desc: 'Gravidade padrão · Dunas escaldantes',
  },
  floresta_neon: {
    label: 'Floresta Neon',
    badgeClass: 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200',
    desc: 'Selva cibernética com flora luminosa',
  },
  espaco: {
    label: 'Espaço Sideral',
    badgeClass: 'bg-indigo-500/20 border-indigo-400/40 text-indigo-200',
    desc: 'Gravidade reduzida no pulo!',
  },
};

interface BossAttack {
  lane: 'high' | 'low';
  telegraph: number;
  active: number;
  x: number;
}

interface CloudLayerItem {
  x: number;
  y: number;
  w: number;
  speedMult: number;
}

interface StarItem {
  x: number;
  y: number;
  r: number;
  phase: number;
}

interface Obstacle {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'cactus_s' | 'cactus_t' | 'cactus_double' | 'ptero';
  wing: number;
}

interface Pickup {
  x: number;
  y: number;
  kind: 'feather' | 'shield' | 'magnet';
}

interface ScorePopup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

function lerpColor(a: [number, number, number], b: [number, number, number], t: number): string {
  const clamped = Math.max(0, Math.min(1, t));
  const r = Math.round(a[0] + (b[0] - a[0]) * clamped);
  const g = Math.round(a[1] + (b[1] - a[1]) * clamped);
  const bl = Math.round(a[2] + (b[2] - a[2]) * clamped);
  return `rgb(${r}, ${g}, ${bl})`;
}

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
  const [magnetSec, setMagnetSec] = useState(0);
  const [biome, setBiome] = useState<BiomeId>('deserto');
  const [bossName, setBossName] = useState<string | null>(null);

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
    let magnetTimer = 0;
    let invuln = 0;
    let speed = 340;
    let distScore = 0;
    let spawnCooldown = 1.1;
    let bonusCooldown = 2.6;
    let groundOffset = 0;
    let farMountainOffset = 0;
    let nearHillOffset = 0;
    let runDustTimer = 0;
    let hitstop = 0;

    let obstacles: Obstacle[] = [];
    let pickups: Pickup[] = [];
    let popups: ScorePopup[] = [];
    let curBiome: BiomeId = 'deserto';
    let nextBossMilestone = 1000;
    let bossTimer = 0;
    let bossType: 'mecha_rex' | 'meteor_shower' = 'mecha_rex';
    let bossAttackCd = 1.6;
    let bossAttacks: BossAttack[] = [];

    const stars: StarItem[] = Array.from({ length: 42 }, (_, idx) => ({
      x: ((idx * 173 + 31) % (W - 20)) + 10,
      y: ((idx * 89 + 17) % 135) + 12,
      r: idx % 5 === 0 ? 1.8 : 1.1,
      phase: idx * 0.9,
    }));

    const clouds: CloudLayerItem[] = [
      { x: 90, y: 44, w: 68, speedMult: 0.06 },
      { x: 270, y: 68, w: 84, speedMult: 0.085 },
      { x: 470, y: 38, w: 62, speedMult: 0.055 },
      { x: 640, y: 74, w: 92, speedMult: 0.095 },
    ];

    const dust = Array.from({ length: 32 }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      color: '#CBD5E1',
    }));

    const spawnDust = (x: number, y: number, color = '#CBD5E1', count = 6) => {
      let n = 0;
      for (const p of dust) {
        if (!p.active) {
          p.active = true;
          p.x = x;
          p.y = y;
          p.vx = -65 - Math.random() * 85;
          p.vy = -22 - Math.random() * 58;
          p.life = 0.28 + Math.random() * 0.22;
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
      magnetTimer = 0;
      invuln = 0;
      speed = 350;
      distScore = 0;
      spawnCooldown = 0.95;
      bonusCooldown = 2.4;
      obstacles = [];
      pickups = [];
      popups = [];
      curBiome = 'deserto';
      nextBossMilestone = 1000;
      bossTimer = 0;
      bossType = 'mecha_rex';
      bossAttackCd = 1.6;
      bossAttacks = [];
      setBiome('deserto');
      setBossName(null);
      setScore(0);
      setHasShield(false);
      setMagnetSec(0);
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
        speed = Math.min(710, speed + dt * 11);
        distScore += dt * 16;
        groundOffset = (groundOffset + speed * dt) % 48;
        farMountainOffset = (farMountainOffset + speed * 0.11 * dt) % 280;
        nearHillOffset = (nearHillOffset + speed * 0.26 * dt) % 220;

        // Dynamic Biome Transition based on score (Deserto -> Floresta Neon -> Espaço Sideral)
        const cycle = distScore % 1200;
        const nextBiome: BiomeId =
          cycle < 400 ? 'deserto' : cycle < 800 ? 'floresta_neon' : 'espaco';
        if (nextBiome !== curBiome) {
          curBiome = nextBiome;
          setBiome(nextBiome);
          popups.push({
            x: W / 2,
            y: 78,
            text: `BIOMA: ${BIOME_META[nextBiome].label.toUpperCase()}`,
            color: nextBiome === 'espaco' ? '#A5B4FC' : nextBiome === 'floresta_neon' ? '#34D399' : '#FBBF24',
            life: 1.4,
          });
        }

        // Boss trigger every 1000m
        if (distScore >= nextBossMilestone && bossTimer <= 0) {
          bossType = (nextBossMilestone / 1000) % 2 === 1 ? 'mecha_rex' : 'meteor_shower';
          bossTimer = 11.5;
          bossAttackCd = 1.2;
          nextBossMilestone += 1000;
          const label = bossType === 'mecha_rex' ? 'MECHA-REX' : 'CHUVA DE METEOROS';
          setBossName(label);
          casualSfx.switch();
          popups.push({ x: W / 2, y: 104, text: `⚠️ CHEFE: ${label}!`, color: '#FB7185', life: 1.6 });
        }

        if (bossTimer > 0) {
          bossTimer -= dt;
          bossAttackCd -= dt;
          if (bossAttackCd <= 0) {
            bossAttackCd = 2.1;
            bossAttacks.push({
              lane: Math.random() < 0.5 ? 'high' : 'low',
              telegraph: 0.72,
              active: 0.55,
              x: W - 90,
            });
          }
          if (bossTimer <= 0) {
            setBossName(null);
            distScore += 250;
            casualSfx.victory();
            popups.push({ x: W / 2, y: 92, text: 'CHEFE DERROTADO! +250', color: '#FACC15', life: 1.4 });
          }
        }

        for (const cl of clouds) {
          cl.x -= speed * cl.speedMult * dt;
          if (cl.x + cl.w < -20) {
            cl.x = W + 30 + Math.random() * 80;
            cl.y = 32 + Math.random() * 58;
          }
        }

        if (invuln > 0) invuln -= dt;
        if (magnetTimer > 0) {
          magnetTimer = Math.max(0, magnetTimer - dt);
        }

        const isGrounded = jumpsLeft === 2;
        const dinoH = ducking && isGrounded ? 28 : 46;
        const dinoW = ducking && isGrounded ? 44 : 34;

        // Reduced jump gravity in Espaço Sideral!
        const gravity = curBiome === 'espaco' ? 1020 : 1550;
        dinoVy += gravity * dt;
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

        // Running / ducking footstep dust
        if (jumpsLeft === 2) {
          runDustTimer -= dt;
          if (runDustTimer <= 0) {
            runDustTimer = ducking ? 0.08 : 0.14;
            spawnDust(86, GROUND_Y - 2, ducking ? '#FDE68A' : '#94A3B8', 1);
          }
        }

        // Spawn obstacles
        spawnCooldown -= dt;
        if (spawnCooldown <= 0) {
          spawnCooldown = Math.max(0.65, 1.44 - speed / 1000) + Math.random() * 0.42;
          const r = Math.random();
          if (distScore > 70 && r < 0.34) {
            const high = Math.random() < 0.55;
            obstacles.push({
              x: W + 30,
              y: high ? GROUND_Y - 62 : GROUND_Y - 36,
              w: 42,
              h: 24,
              kind: 'ptero',
              wing: 0,
            });
          } else if (r < 0.58) {
            obstacles.push({ x: W + 30, y: GROUND_Y - 40, w: 30, h: 40, kind: 'cactus_s', wing: 0 });
          } else if (r < 0.8) {
            obstacles.push({ x: W + 30, y: GROUND_Y - 56, w: 26, h: 56, kind: 'cactus_t', wing: 0 });
          } else {
            obstacles.push({ x: W + 30, y: GROUND_Y - 44, w: 46, h: 44, kind: 'cactus_double', wing: 0 });
          }
        }

        // Spawn golden feathers, shields & point magnets
        bonusCooldown -= dt;
        if (bonusCooldown <= 0) {
          bonusCooldown = 2.9 + Math.random() * 2.4;
          const roll = Math.random();
          let kind: Pickup['kind'] = 'feather';
          if (!shield && roll < 0.22) kind = 'shield';
          else if (magnetTimer <= 0 && roll >= 0.22 && roll < 0.44) kind = 'magnet';
          pickups.push({
            x: W + 40,
            y: GROUND_Y - 68 - Math.random() * 56,
            kind,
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
              setMagnetSec(0);
              onRecordScoreRef.current(finalScore);
              setPhase('gameover');
              break;
            }
          }
        }
        obstacles = obstacles.filter((o) => o.x > -80);

        // Step Boss telegraphed attacks
        for (const ba of bossAttacks) {
          if (ba.telegraph > 0) {
            ba.telegraph -= dt;
          } else {
            ba.active -= dt;
            const atkY = ba.lane === 'high' ? GROUND_Y - 58 : GROUND_Y - 26;
            const atkH = 22;
            const hitBoss =
              invuln <= 0 &&
              dBox.y < atkY + atkH &&
              dBox.y + dBox.h > atkY;
            if (hitBoss) {
              if (shield) {
                shield = false;
                invuln = 0.9;
                setHasShield(false);
                casualSfx.explosion();
              } else {
                hitstop = 0.1;
                casualSfx.defeat();
                const finalScore = Math.floor(distScore);
                setScore(finalScore);
                setMagnetSec(0);
                setBossName(null);
                onRecordScoreRef.current(finalScore);
                setPhase('gameover');
                break;
              }
            }
          }
        }
        bossAttacks = bossAttacks.filter((ba) => ba.active > 0);

        // Step pickups (with active Magnet attraction!)
        const dinoCenterX = 84 + dinoW / 2;
        const dinoCenterY = dinoY + dinoH / 2;
        for (const pk of pickups) {
          if (magnetTimer > 0 && pk.kind === 'feather') {
            const dx = dinoCenterX - pk.x;
            const dy = dinoCenterY - pk.y;
            const dist = Math.hypot(dx, dy);
            if (dist < 260 && dist > 1) {
              pk.x += (dx / dist) * 520 * dt;
              pk.y += (dy / dist) * 520 * dt;
            } else {
              pk.x -= speed * dt;
            }
          } else {
            pk.x -= speed * dt;
          }

          if (Math.hypot(pk.x - dinoCenterX, pk.y - dinoCenterY) < 30) {
            if (pk.kind === 'shield') {
              shield = true;
              setHasShield(true);
              casualSfx.match();
              spawnDust(pk.x, pk.y, '#38BDF8', 12);
              popups.push({ x: pk.x, y: pk.y - 10, text: 'ESCUDO!', color: '#38BDF8', life: 0.85 });
            } else if (pk.kind === 'magnet') {
              magnetTimer = 8.0;
              setMagnetSec(8);
              casualSfx.match();
              spawnDust(pk.x, pk.y, '#F472B6', 14);
              popups.push({ x: pk.x, y: pk.y - 10, text: 'ÍMÃ 8s!', color: '#F472B6', life: 0.9 });
            } else {
              const bonus = magnetTimer > 0 ? 75 : 50;
              distScore += bonus;
              casualSfx.gem();
              spawnDust(pk.x, pk.y, '#FDE047', 10);
              popups.push({ x: pk.x, y: pk.y - 8, text: `+${bonus}`, color: '#FDE047', life: 0.75 });
            }
            pk.x = -200;
          }
        }
        pickups = pickups.filter((pk) => pk.x > -40);

        scoreTick += dt;
        if (scoreTick >= 0.08) {
          scoreTick = 0;
          setScore(Math.floor(distScore));
          setMagnetSec(Math.ceil(magnetTimer));
        }
      }

      // Dust & popups
      for (const p of dust) {
        if (!p.active) continue;
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.life <= 0) p.active = false;
      }
      popups = popups.filter((pp) => {
        pp.life -= dt;
        pp.y -= 34 * dt;
        return pp.life > 0;
      });

      // === MULTI-LAYER PARALLAX SKY (Smooth Day -> Sunset -> Night Cycle) ===
      const cyclePos = (distScore / 260) % 3; // 0..1 Day, 1..2 Sunset, 2..3 Night
      const dayTop: [number, number, number] = [28, 78, 128];
      const dayBot: [number, number, number] = [56, 132, 178];
      const sunsetTop: [number, number, number] = [66, 26, 62];
      const sunsetBot: [number, number, number] = [180, 74, 34];
      const nightTop: [number, number, number] = [6, 10, 24];
      const nightBot: [number, number, number] = [23, 37, 84];

      let topCol: string;
      let botCol: string;
      let nightFactor = 0;
      if (cyclePos < 1) {
        topCol = lerpColor(dayTop, sunsetTop, Math.max(0, (cyclePos - 0.65) / 0.35));
        botCol = lerpColor(dayBot, sunsetBot, Math.max(0, (cyclePos - 0.65) / 0.35));
        nightFactor = 0;
      } else if (cyclePos < 2) {
        const t = Math.max(0, (cyclePos - 1.55) / 0.45);
        topCol = lerpColor(sunsetTop, nightTop, t);
        botCol = lerpColor(sunsetBot, nightBot, t);
        nightFactor = t;
      } else {
        const t = Math.max(0, (cyclePos - 2.65) / 0.35);
        topCol = lerpColor(nightTop, dayTop, t);
        botCol = lerpColor(nightBot, dayBot, t);
        nightFactor = 1 - t;
      }

      const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
      sky.addColorStop(0, topCol);
      sky.addColorStop(1, botCol);
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      // Twinkling stars during dusk & night
      if (nightFactor > 0.05) {
        for (const st of stars) {
          const twinkle = 0.45 + 0.55 * Math.sin(now / 320 + st.phase);
          ctx.fillStyle = `rgba(248, 250, 252, ${(nightFactor * twinkle).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Sun / Crescent Moon with soft glow halo
      const celestialY = 52 + Math.sin(cyclePos * Math.PI) * 14;
      const halo = ctx.createRadialGradient(640, celestialY, 8, 640, celestialY, 44);
      if (nightFactor > 0.5) {
        halo.addColorStop(0, 'rgba(226, 232, 240, 0.35)');
        halo.addColorStop(1, 'rgba(226, 232, 240, 0)');
      } else {
        halo.addColorStop(0, 'rgba(253, 224, 71, 0.45)');
        halo.addColorStop(1, 'rgba(253, 186, 116, 0)');
      }
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(640, celestialY, 44, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = nightFactor > 0.5 ? '#F1F5F9' : '#FDE68A';
      ctx.beginPath();
      ctx.arc(640, celestialY, 19, 0, Math.PI * 2);
      ctx.fill();
      if (nightFactor > 0.5) {
        ctx.fillStyle = topCol;
        ctx.beginPath();
        ctx.arc(647, celestialY - 4, 15, 0, Math.PI * 2);
        ctx.fill();
      }

      // Parallax Layer 2: Soft Drifting Clouds
      ctx.fillStyle = nightFactor > 0.5 ? 'rgba(148, 163, 184, 0.14)' : 'rgba(255, 255, 255, 0.24)';
      for (const cl of clouds) {
        ctx.beginPath();
        ctx.ellipse(cl.x, cl.y, cl.w * 0.42, 12, 0, 0, Math.PI * 2);
        ctx.ellipse(cl.x - cl.w * 0.24, cl.y + 4, cl.w * 0.28, 9, 0, 0, Math.PI * 2);
        ctx.ellipse(cl.x + cl.w * 0.26, cl.y + 4, cl.w * 0.3, 9, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Parallax Layer 3A: Biome-Specific Far Backdrop (Mountains / Neon Spires / Ringed Planet)
      if (curBiome === 'espaco') {
        // Distant ringed exoplanet in Space biome
        ctx.save();
        const px = 180;
        const py = 74;
        const pGrad = ctx.createRadialGradient(px - 8, py - 8, 4, px, py, 24);
        pGrad.addColorStop(0, '#C4B5FD');
        pGrad.addColorStop(0.6, '#6366F1');
        pGrad.addColorStop(1, '#1E1B4B');
        ctx.fillStyle = pGrad;
        ctx.beginPath();
        ctx.arc(px, py, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(196, 181, 253, 0.55)';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.ellipse(px, py + 2, 38, 8, -0.22, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (curBiome === 'floresta_neon') {
        // Glowing cyber-flora spires
        for (let mx = -farMountainOffset; mx < W + 280; mx += 280) {
          ctx.fillStyle = 'rgba(6, 78, 59, 0.55)';
          ctx.beginPath();
          ctx.moveTo(mx, GROUND_Y);
          ctx.lineTo(mx + 60, 140);
          ctx.lineTo(mx + 120, GROUND_Y);
          ctx.lineTo(mx + 175, 118);
          ctx.lineTo(mx + 235, GROUND_Y);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = 'rgba(52, 211, 153, 0.45)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(mx + 60, 140);
          ctx.lineTo(mx + 60, GROUND_Y);
          ctx.moveTo(mx + 175, 118);
          ctx.lineTo(mx + 175, GROUND_Y);
          ctx.stroke();
        }
      } else {
        ctx.fillStyle = nightFactor > 0.5 ? 'rgba(15, 23, 42, 0.65)' : 'rgba(15, 23, 42, 0.24)';
        for (let mx = -farMountainOffset; mx < W + 280; mx += 280) {
          ctx.beginPath();
          ctx.moveTo(mx, GROUND_Y);
          ctx.lineTo(mx + 85, 134);
          ctx.lineTo(mx + 150, 168);
          ctx.lineTo(mx + 210, 144);
          ctx.lineTo(mx + 280, GROUND_Y);
          ctx.closePath();
          ctx.fill();
        }
      }

      // Parallax Layer 3B: Near Rolling Dunes / Mesas
      ctx.fillStyle =
        curBiome === 'floresta_neon'
          ? 'rgba(4, 47, 46, 0.68)'
          : curBiome === 'espaco'
            ? 'rgba(30, 27, 75, 0.58)'
            : nightFactor > 0.5
              ? 'rgba(30, 41, 59, 0.72)'
              : 'rgba(30, 41, 59, 0.38)';
      for (let hx = -nearHillOffset; hx < W + 220; hx += 220) {
        ctx.beginPath();
        ctx.moveTo(hx, GROUND_Y);
        ctx.quadraticCurveTo(hx + 65, 184, hx + 120, 206);
        ctx.quadraticCurveTo(hx + 170, 192, hx + 220, GROUND_Y);
        ctx.closePath();
        ctx.fill();
      }

      // Parallax Layer 4: Biome-Aware Track Surface
      ctx.fillStyle = curBiome === 'floresta_neon' ? '#0C2522' : curBiome === 'espaco' ? '#1E1B3A' : '#1E293B';
      ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
      ctx.fillStyle = curBiome === 'floresta_neon' ? '#10B981' : curBiome === 'espaco' ? '#818CF8' : '#64748B';
      ctx.fillRect(0, GROUND_Y, W, 3);
      ctx.fillStyle = curBiome === 'floresta_neon' ? '#115E59' : curBiome === 'espaco' ? '#312E81' : '#334155';
      for (let gx = -groundOffset; gx < W + 48; gx += 48) {
        ctx.fillRect(gx, GROUND_Y + 12, 18, 3);
        ctx.fillRect(gx + 24, GROUND_Y + 26, 9, 2.5);
      }

      // Pickups (Golden Star, Shield Crest, U-Magnet) drawn as crisp Canvas 2D vector emblems
      for (const pk of pickups) {
        ctx.save();
        ctx.translate(pk.x, pk.y + Math.sin(now / 150) * 4);
        const haloColor =
          pk.kind === 'shield'
            ? 'rgba(56, 189, 248, 0.28)'
            : pk.kind === 'magnet'
              ? 'rgba(244, 114, 182, 0.3)'
              : 'rgba(250, 204, 21, 0.28)';
        ctx.fillStyle = haloColor;
        ctx.beginPath();
        ctx.arc(0, 0, 15, 0, Math.PI * 2);
        ctx.fill();

        const mainCol = pk.kind === 'shield' ? '#38BDF8' : pk.kind === 'magnet' ? '#F472B6' : '#FACC15';
        ctx.fillStyle = '#0F172AE6';
        ctx.strokeStyle = mainCol;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 10.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        if (pk.kind === 'shield') {
          ctx.fillStyle = '#BAE6FD';
          ctx.beginPath();
          ctx.moveTo(0, -6);
          ctx.lineTo(5, -3.5);
          ctx.lineTo(4.2, 2);
          ctx.lineTo(0, 6);
          ctx.lineTo(-4.2, 2);
          ctx.lineTo(-5, -3.5);
          ctx.closePath();
          ctx.fill();
        } else if (pk.kind === 'magnet') {
          ctx.strokeStyle = '#FBCFE8';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(0, -0.5, 4.2, 0, Math.PI, false);
          ctx.moveTo(-4.2, -0.5);
          ctx.lineTo(-4.2, -4.5);
          ctx.moveTo(4.2, -0.5);
          ctx.lineTo(4.2, -4.5);
          ctx.stroke();
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(-5.4, -5.4, 2.4, 1.8);
          ctx.fillRect(3.0, -5.4, 2.4, 1.8);
        } else {
          ctx.fillStyle = '#FEF08A';
          ctx.beginPath();
          for (let i = 0; i < 10; i++) {
            const rad = i % 2 === 0 ? 6.2 : 2.8;
            const ang = (i * Math.PI) / 5 - Math.PI / 2;
            if (i === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
            else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
          }
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      // Textured Obstacles
      const drawSingleCactus = (cx: number, cy: number, cw: number, ch: number) => {
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.beginPath();
        ctx.ellipse(cx + cw / 2, GROUND_Y + 1, cw * 0.55, 4, 0, 0, Math.PI * 2);
        ctx.fill();

        const cg = ctx.createLinearGradient(cx + 6, cy, cx + cw - 6, cy);
        cg.addColorStop(0, '#4ADE80');
        cg.addColorStop(0.5, '#16A34A');
        cg.addColorStop(1, '#14532D');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.roundRect(cx + 8, cy, Math.max(10, cw - 16), ch, [7, 7, 2, 2]);
        ctx.fill();

        ctx.beginPath();
        ctx.roundRect(cx, cy + 4, 6, 15, 3);
        ctx.roundRect(cx, cy + 13, 10, 6, 3);
        ctx.roundRect(cx + cw - 6, cy + 10, 6, 15, 3);
        ctx.roundRect(cx + cw - 10, cy + 19, 10, 6, 3);
        ctx.fill();

        ctx.strokeStyle = 'rgba(187, 247, 208, 0.45)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(cx + 11, cy + 5);
        ctx.lineTo(cx + 11, cy + ch - 3);
        ctx.stroke();
      };

      for (const o of obstacles) {
        if (o.kind === 'ptero') {
          const flap = Math.sin(o.wing) * 9;
          ctx.save();
          ctx.fillStyle = 'rgba(0,0,0,0.22)';
          ctx.beginPath();
          ctx.ellipse(o.x + 21, GROUND_Y + 2, 16, 3.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#9F1239';
          ctx.beginPath();
          ctx.moveTo(o.x + 15, o.y + 11);
          ctx.lineTo(o.x + 28, o.y - 8 + flap * 0.7);
          ctx.lineTo(o.x + 35, o.y + 10);
          ctx.closePath();
          ctx.fill();
          const pGrad = ctx.createLinearGradient(o.x, o.y + 4, o.x, o.y + 20);
          pGrad.addColorStop(0, '#FB7185');
          pGrad.addColorStop(1, '#BE123C');
          ctx.fillStyle = pGrad;
          ctx.beginPath();
          ctx.ellipse(o.x + 21, o.y + 13, 15, 6.5, -0.06, 0, Math.PI * 2);
          ctx.fill();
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
          ctx.fillStyle = '#FB7185';
          ctx.beginPath();
          ctx.moveTo(o.x + 13, o.y + 12);
          ctx.lineTo(o.x + 24, o.y - 10 + flap);
          ctx.lineTo(o.x + 32, o.y + 12);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#FEF08A';
          ctx.beginPath();
          ctx.arc(o.x + 10, o.y + 11.5, 2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (o.kind === 'cactus_double') {
          ctx.save();
          drawSingleCactus(o.x, o.y, 26, o.h);
          drawSingleCactus(o.x + 20, o.y + 10, 24, o.h - 10);
          ctx.restore();
        } else {
          ctx.save();
          drawSingleCactus(o.x, o.y, o.w, o.h);
          ctx.restore();
        }
      }

      // Sculpted Textured Dinosaur Character
      const skin = skinRef.current;
      const isDuck = ducking && jumpsLeft === 2;
      const dinoH = isDuck ? 28 : 46;
      const dinoW = isDuck ? 44 : 34;
      const stride = phaseRef.current === 'playing' ? Math.sin(now / 48) * 6 : 0;
      const runBob = phaseRef.current === 'playing' && jumpsLeft === 2 ? Math.abs(Math.sin(now / 48)) * -2.2 : 0;

      ctx.save();
      if (invuln > 0 && Math.floor(now / 70) % 2 === 0) ctx.globalAlpha = 0.5;

      // Ground contact shadow
      const heightRatio = Math.max(0.35, 1 - (GROUND_Y - (dinoY + dinoH)) / 140);
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.beginPath();
      ctx.ellipse(84 + dinoW / 2, GROUND_Y + 2, 18 * heightRatio, 4 * heightRatio, 0, 0, Math.PI * 2);
      ctx.fill();

      // Active Magnet Field Aura
      if (magnetTimer > 0) {
        const pulseR = 34 + Math.sin(now / 110) * 5;
        ctx.strokeStyle = 'rgba(244, 114, 182, 0.55)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.arc(84 + dinoW / 2, dinoY + dinoH / 2, pulseR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Active Energy Shield Aura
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
        const cx = 84 + dinoW / 2;
        const bodyTop = dinoY + runBob + (isDuck ? 4 : 0);
        const bodyHeight = isDuck ? 22 : 38;
        const bodyWidth = isDuck ? 34 : 22;

        ctx.strokeStyle = '#5C3415';
        ctx.lineWidth = 4.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - 4, bodyTop + bodyHeight - 2);
        ctx.lineTo(cx - 6 + stride, dinoY + dinoH - 2);
        ctx.moveTo(cx + 4, bodyTop + bodyHeight - 2);
        ctx.lineTo(cx + 6 - stride, dinoY + dinoH - 2);
        ctx.stroke();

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

        ctx.strokeStyle = 'rgba(63, 34, 11, 0.38)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx - 4, bodyTop + 4);
        ctx.lineTo(cx - 5, bodyTop + bodyHeight - 4);
        ctx.moveTo(cx + 5, bodyTop + 3);
        ctx.lineTo(cx + 4, bodyTop + bodyHeight - 5);
        ctx.stroke();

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
        ctx.strokeStyle = '#3F220B';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(cx + 5, bodyTop + 19, 4, 0.1, Math.PI - 0.1);
        ctx.stroke();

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
        const bx = 84;
        const by = dinoY + runBob;
        const bodyGrad = ctx.createLinearGradient(bx, by, bx, by + dinoH);
        bodyGrad.addColorStop(0, skin.bodyColor);
        bodyGrad.addColorStop(1, skin.accentColor);

        // Far leg
        ctx.fillStyle = skin.accentColor;
        ctx.beginPath();
        ctx.roundRect(bx + 8 - stride * 0.5, by + dinoH - 12, 7, 12, 3);
        ctx.fill();

        // Wagging muscular tail
        const tailWag = Math.sin(now / 70) * 2.5;
        ctx.fillStyle = bodyGrad;
        ctx.beginPath();
        ctx.moveTo(bx + 6, by + dinoH - 18);
        ctx.quadraticCurveTo(bx - 12, by + dinoH - 20 + tailWag, bx - 16, by + dinoH - 27 + tailWag);
        ctx.quadraticCurveTo(bx - 6, by + dinoH - 12, bx + 10, by + dinoH - 10);
        ctx.closePath();
        ctx.fill();

        if (isDuck) {
          ctx.fillStyle = bodyGrad;
          ctx.beginPath();
          ctx.roundRect(bx + 2, by + 4, 34, 18, 8);
          ctx.fill();
          ctx.fillStyle = skin.bellyColor;
          ctx.beginPath();
          ctx.roundRect(bx + 8, by + 13, 22, 7, 4);
          ctx.fill();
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
          ctx.fillStyle = skin.accentColor;
          for (let r = 0; r < 3; r++) {
            ctx.beginPath();
            ctx.moveTo(bx + 3 + r * 3, by + 12 + r * 6);
            ctx.lineTo(bx - 2 + r * 3, by + 9 + r * 6);
            ctx.lineTo(bx + 7 + r * 3, by + 15 + r * 6);
            ctx.closePath();
            ctx.fill();
          }

          ctx.fillStyle = bodyGrad;
          ctx.beginPath();
          ctx.roundRect(bx + 4, by + 14, 24, 24, 9);
          ctx.fill();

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

          ctx.strokeStyle = skin.accentColor;
          ctx.lineWidth = 3;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(bx + 24, by + 23);
          ctx.lineTo(bx + 31, by + 25);
          ctx.stroke();

          ctx.fillStyle = bodyGrad;
          ctx.beginPath();
          ctx.roundRect(bx + 11, by, 26, 17, [7, 8, 4, 5]);
          ctx.fill();
          ctx.fillStyle = skin.accentColor;
          ctx.beginPath();
          ctx.roundRect(bx + 18, by + 13, 17, 5, 2.5);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.moveTo(bx + 24, by + 13);
          ctx.lineTo(bx + 26, by + 16);
          ctx.lineTo(bx + 28, by + 13);
          ctx.moveTo(bx + 29, by + 13);
          ctx.lineTo(bx + 31, by + 16);
          ctx.lineTo(bx + 33, by + 13);
          ctx.fill();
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

        // Near leg
        ctx.fillStyle = skin.bodyColor;
        ctx.strokeStyle = skin.accentColor;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(bx + 16 + stride * 0.5, by + dinoH - 12, 8, 12, 3);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();

      // Dynamic Biome atmosphere overlay & 1000m Boss rendering
      if (curBiome === 'floresta_neon') {
        ctx.fillStyle = 'rgba(16, 185, 129, 0.12)';
        ctx.fillRect(0, 0, W, H);
      } else if (curBiome === 'espaco') {
        ctx.fillStyle = 'rgba(30, 27, 75, 0.34)';
        ctx.fillRect(0, 0, W, H);
      }

      if (bossTimer > 0) {
        ctx.save();
        const bxPos = W - 82;
        const byPos = 86 + Math.sin(now * 0.005) * 9;
        ctx.translate(bxPos, byPos);

        if (bossType === 'mecha_rex') {
          // Handcrafted Procedural Canvas 2D Armored Mecha-Rex Drone Boss
          const hoverFlame = 12 + Math.sin(now * 0.025) * 4;
          ctx.fillStyle = 'rgba(251, 146, 60, 0.78)';
          ctx.beginPath();
          ctx.moveTo(16, 4);
          ctx.lineTo(28 + hoverFlame, 10);
          ctx.lineTo(16, 16);
          ctx.closePath();
          ctx.fill();

          const armorGrad = ctx.createLinearGradient(-26, -24, 22, 22);
          armorGrad.addColorStop(0, '#94A3B8');
          armorGrad.addColorStop(0.5, '#475569');
          armorGrad.addColorStop(1, '#1E293B');
          ctx.fillStyle = armorGrad;
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 2;
          // Cranium + Snout
          ctx.beginPath();
          ctx.roundRect(-28, -20, 48, 26, [8, 10, 4, 6]);
          ctx.fill();
          ctx.stroke();
          // Lower armored jaw
          ctx.beginPath();
          ctx.roundRect(-24, 6, 36, 11, [3, 4, 6, 6]);
          ctx.fill();
          ctx.stroke();
          // Metallic fangs
          ctx.fillStyle = '#E2E8F0';
          for (let tx = -20; tx <= 2; tx += 7) {
            ctx.beginPath();
            ctx.moveTo(tx, 6);
            ctx.lineTo(tx + 3, 12);
            ctx.lineTo(tx + 6, 6);
            ctx.closePath();
            ctx.fill();
          }
          // Glowing crimson visor eye
          ctx.fillStyle = '#F43F5E';
          ctx.beginPath();
          ctx.roundRect(-22, -13, 18, 7, 3);
          ctx.fill();
          ctx.fillStyle = '#FFE4E6';
          ctx.fillRect(-19, -11, 8, 2.5);
          // Sensor antenna
          ctx.strokeStyle = '#CBD5E1';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(10, -20);
          ctx.lineTo(16, -30);
          ctx.stroke();
          ctx.fillStyle = '#FB7185';
          ctx.beginPath();
          ctx.arc(16, -31, 3, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Handcrafted Procedural Canvas 2D Flaming Meteor Cluster Boss
          const tailGrad = ctx.createLinearGradient(-24, 0, 46, -24);
          tailGrad.addColorStop(0, 'rgba(253, 224, 71, 0.92)');
          tailGrad.addColorStop(0.5, 'rgba(249, 115, 22, 0.65)');
          tailGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
          ctx.fillStyle = tailGrad;
          ctx.beginPath();
          ctx.moveTo(-18, -14);
          ctx.lineTo(48, -28);
          ctx.lineTo(36, 4);
          ctx.lineTo(-14, 18);
          ctx.closePath();
          ctx.fill();

          const rockGrad = ctx.createRadialGradient(-8, -6, 3, 0, 0, 22);
          rockGrad.addColorStop(0, '#FDE047');
          rockGrad.addColorStop(0.45, '#EA580C');
          rockGrad.addColorStop(1, '#451A03');
          ctx.fillStyle = rockGrad;
          ctx.strokeStyle = '#F97316';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-22, -4);
          ctx.lineTo(-14, -19);
          ctx.lineTo(4, -21);
          ctx.lineTo(19, -10);
          ctx.lineTo(16, 12);
          ctx.lineTo(-3, 20);
          ctx.lineTo(-19, 13);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          // Glowing magma cracks
          ctx.strokeStyle = '#FEF08A';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(-10, -8);
          ctx.lineTo(2, 0);
          ctx.lineTo(-4, 11);
          ctx.moveTo(2, 0);
          ctx.lineTo(11, -5);
          ctx.stroke();
        }

        ctx.font = 'bold 10px monospace';
        ctx.fillStyle = '#FB7185';
        ctx.textAlign = 'center';
        ctx.fillText(bossType === 'mecha_rex' ? 'MECHA-REX' : 'METEOROS', 0, 34);
        ctx.restore();
      }

      for (const ba of bossAttacks) {
        const laneY = ba.lane === 'high' ? GROUND_Y - 58 : GROUND_Y - 26;
        ctx.save();
        if (ba.telegraph > 0) {
          ctx.fillStyle = 'rgba(251, 113, 133, 0.25)';
          ctx.fillRect(0, laneY, W, 22);
          ctx.strokeStyle = '#FB7185';
          ctx.setLineDash([8, 6]);
          ctx.strokeRect(0, laneY, W, 22);
          ctx.font = 'bold 11px sans-serif';
          ctx.fillStyle = '#FFE4E6';
          ctx.textAlign = 'left';
          ctx.fillText(ba.lane === 'high' ? 'ABAIXE! (↓)' : 'PULE! (↑)', 16, laneY + 15);
        } else {
          ctx.fillStyle = 'rgba(244, 63, 94, 0.85)';
          ctx.fillRect(0, laneY + 3, W, 16);
          ctx.fillStyle = '#FEF08A';
          ctx.fillRect(0, laneY + 7, W, 8);
        }
        ctx.restore();
      }

      // Dust particles
      for (const p of dust) {
        if (!p.active) continue;
        ctx.globalAlpha = Math.max(0, p.life * 2.5);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, 4, 4);
      }
      ctx.globalAlpha = 1;

      // Floating popups
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      for (const pp of popups) {
        ctx.globalAlpha = Math.min(1, pp.life * 1.5);
        ctx.fillStyle = pp.color;
        ctx.fillText(pp.text, pp.x, pp.y);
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
      <div className="w-full max-w-[760px] flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2 text-xs flex-wrap">
          <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 font-bold font-mono">
            {score} pts
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink-muted)]">
            Recorde: <strong className="text-emerald-400">{Math.max(bestScore, score)}</strong>
          </span>
          <AccessibleTooltip content={BIOME_META[biome].desc}>
            <span className={`px-2 py-1 rounded-lg border font-semibold text-[11px] ${BIOME_META[biome].badgeClass}`}>
              {BIOME_META[biome].label}
            </span>
          </AccessibleTooltip>
          {bossName && (
            <span className="px-2 py-1 rounded-lg bg-rose-500/20 border border-rose-400/50 text-rose-200 font-black text-[11px] flex items-center gap-1 animate-pulse">
              <Flame className="w-3 h-3" /> {bossName}
            </span>
          )}
          {hasShield && (
            <span className="px-2 py-1 rounded-lg bg-sky-500/20 border border-sky-400/40 text-sky-300 font-semibold flex items-center gap-1">
              <Shield className="w-3 h-3" /> Escudo
            </span>
          )}
          {magnetSec > 0 && (
            <span className="px-2 py-1 rounded-lg bg-pink-500/20 border border-pink-400/40 text-pink-300 font-semibold flex items-center gap-1">
              <Magnet className="w-3 h-3" /> Ímã {magnetSec}s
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
                {phase === 'gameover' ? `FIM DA CORRIDA · ${score} PTS` : 'JURASSIR: PROJETO VERÃO'}
              </h3>
              <p className="mt-1 text-xs text-zinc-300">
                Paralaxe dia/noite com estrelas, pterodáctilos, Escudo Protetor e Ímã de Pontos!
              </p>
              <button
                type="button"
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
                type="button"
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

export default DinoRunPanel;
