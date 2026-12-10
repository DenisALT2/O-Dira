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

export default DinoRunPanel;
