import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Flame,
  Droplets,
  Pause,
  Play,
  RotateCcw,
  Star,
  Trophy,
  Users,
  User,
  Volume2,
  VolumeX,
  ChevronRight,
  Shuffle,
  Swords,
  Zap,
} from 'lucide-react';
import { AccessibleTooltip } from '../../../../shared/ui';
import {
  ALL_FIRE_WATER_LEVELS,
  calculateFireWaterStars,
  createFireWaterState,
  createFireWaterStateFromDef,
  FW_HEIGHT,
  FW_WIDTH,
  generateRandomFireWaterLevel,
  stepFireWaterState,
  type DualHeroInput,
  type FireWaterLevelDef,
  type FireWaterState,
  type HeroEntity,
} from '../../../../shared/utils/fireWaterLogic';
import { casualSfx, isCasualAudioMuted, setCasualAudioMuted } from '../../../../shared/utils/casualAudio';

const STARS_STORAGE_KEY = 'odira_fire_water_stars_v1';

function loadBestStars(): Record<number, number> {
  try {
    const raw = localStorage.getItem(STARS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, number>;
    const out: Record<number, number> = {};
    for (const [k, v] of Object.entries(parsed)) {
      const id = Number(k);
      if (Number.isFinite(id) && typeof v === 'number') out[id] = Math.min(3, Math.max(0, v));
    }
    return out;
  } catch {
    return {};
  }
}

interface FireWaterGameProps {
  levelsCleared: number;
  onRecordLevelCleared: (highestClearedCount: number) => void;
}

type UiPhase = 'title' | 'playing' | 'paused' | 'victory' | 'gameover';

interface TempleParticle {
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

function drawHeroSprite(
  ctx: CanvasRenderingContext2D,
  hero: HeroEntity,
  time: number,
  isActiveSolo: boolean
) {
  const cx = hero.x + hero.w / 2;
  const bottomY = hero.y + hero.h;

  ctx.save();
  ctx.translate(cx, bottomY);
  ctx.scale(hero.squashX, hero.squashY);

  // Ground contact shadow
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.beginPath();
  ctx.ellipse(0, -1, 13, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();

  const isFire = hero.kind === 'fire';

  // Soft elemental aura glow
  const glow = ctx.createRadialGradient(0, -22, 3, 0, -22, 28);
  glow.addColorStop(0, isFire ? 'rgba(251,146,60,0.48)' : 'rgba(56,189,248,0.48)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, -22, 28, 0, Math.PI * 2);
  ctx.fill();

  // Animated legs & elemental boots
  const legSwing = Math.abs(hero.vx) > 10 ? Math.sin(hero.walkPhase) * 4.5 : 0;
  ctx.strokeStyle = isFire ? '#7C2D12' : '#0C4A6E';
  ctx.lineWidth = 4.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-4, -10);
  ctx.lineTo(-5 + legSwing, -2.5);
  ctx.moveTo(4, -10);
  ctx.lineTo(5 - legSwing, -2.5);
  ctx.stroke();

  // Boots highlight
  ctx.fillStyle = isFire ? '#F59E0B' : '#38BDF8';
  ctx.beginPath();
  ctx.ellipse(-5 + legSwing, -2, 3.2, 1.8, 0, 0, Math.PI * 2);
  ctx.ellipse(5 - legSwing, -2, 3.2, 1.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Textured Tunic Torso with radial gradient + emblem belt
  const torsoGrad = ctx.createLinearGradient(-8, -25, 8, -9);
  if (isFire) {
    torsoGrad.addColorStop(0, '#FDBA74');
    torsoGrad.addColorStop(0.45, '#EA580C');
    torsoGrad.addColorStop(1, '#7C2D12');
  } else {
    torsoGrad.addColorStop(0, '#BAE6FD');
    torsoGrad.addColorStop(0.45, '#0284C7');
    torsoGrad.addColorStop(1, '#0C4A6E');
  }
  ctx.fillStyle = torsoGrad;
  ctx.strokeStyle = isFire ? '#431407' : '#082F49';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(-8.5, -24.5, 17, 15.5, 6);
  ctx.fill();
  ctx.stroke();

  // Chest specular rune strip
  ctx.fillStyle = isFire ? 'rgba(254, 240, 138, 0.5)' : 'rgba(224, 242, 254, 0.55)';
  ctx.beginPath();
  ctx.moveTo(0, -21);
  ctx.lineTo(3.5, -16);
  ctx.lineTo(0, -11.5);
  ctx.lineTo(-3.5, -16);
  ctx.closePath();
  ctx.fill();

  // Elemental Head with radial volume shading
  const headGrad = ctx.createRadialGradient(-3, -32, 1.5, 0, -29, 11);
  if (isFire) {
    headGrad.addColorStop(0, '#FEF08A');
    headGrad.addColorStop(0.45, '#F97316');
    headGrad.addColorStop(1, '#B91C1C');
  } else {
    headGrad.addColorStop(0, '#F0F9FF');
    headGrad.addColorStop(0.45, '#38BDF8');
    headGrad.addColorStop(1, '#0369A1');
  }
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.arc(0, -29, 9.8, 0, Math.PI * 2);
  ctx.fill();

  // Layered Flame Mane (Fireboy) vs Glossy Liquid Wave Crest (Watergirl)
  if (isFire) {
    const flick1 = Math.sin(time * 15) * 2.4;
    const flick2 = Math.cos(time * 12) * 2.0;
    // Outer crimson-orange tongues
    const outerFlame = ctx.createLinearGradient(0, -52, 0, -32);
    outerFlame.addColorStop(0, '#FDE047');
    outerFlame.addColorStop(0.55, '#F97316');
    outerFlame.addColorStop(1, '#DC2626');
    ctx.fillStyle = outerFlame;
    ctx.beginPath();
    ctx.moveTo(-9, -32);
    ctx.quadraticCurveTo(-9, -45 + flick2, -3, -47);
    ctx.quadraticCurveTo(0, -55 + flick1, 3, -46);
    ctx.quadraticCurveTo(9, -44 - flick2, 9, -32);
    ctx.closePath();
    ctx.fill();
    // Bright incandescent inner core
    ctx.fillStyle = '#FEF9C3';
    ctx.beginPath();
    ctx.moveTo(-4, -34);
    ctx.quadraticCurveTo(0, -47 - flick1 * 0.6, 4, -34);
    ctx.closePath();
    ctx.fill();
  } else {
    const wave = Math.sin(time * 9) * 2.0;
    const crestGrad = ctx.createLinearGradient(-8, -48, 8, -30);
    crestGrad.addColorStop(0, '#E0F2FE');
    crestGrad.addColorStop(0.55, '#38BDF8');
    crestGrad.addColorStop(1, '#0284C7');
    ctx.fillStyle = crestGrad;
    ctx.beginPath();
    ctx.moveTo(-9, -31);
    ctx.quadraticCurveTo(-5, -48 + wave, 3, -46);
    ctx.quadraticCurveTo(11, -43 - wave, 9, -30);
    ctx.closePath();
    ctx.fill();
    // Specular water-droplet shine streak
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.ellipse(-2, -41 + wave * 0.3, 3.2, 1.3, -0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Expressive Eyes with tinted iris & crisp white catchlight
  const eyeOffset = hero.facing * 2.5;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.ellipse(-3 + eyeOffset, -28.5, 2.8, 3.4, 0, 0, Math.PI * 2);
  ctx.ellipse(3.6 + eyeOffset, -28.5, 2.8, 3.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = isFire ? '#7C2D12' : '#0C4A6E';
  ctx.beginPath();
  ctx.arc(-2.5 + eyeOffset * 1.15, -28.5, 1.6, 0, Math.PI * 2);
  ctx.arc(4.1 + eyeOffset * 1.15, -28.5, 1.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(-3.2 + eyeOffset * 1.1, -29.4, 0.7, 0, Math.PI * 2);
  ctx.arc(3.4 + eyeOffset * 1.1, -29.4, 0.7, 0, Math.PI * 2);
  ctx.fill();

  // Active Solo Indicator Arrow
  if (isActiveSolo) {
    const bob = Math.sin(time * 7) * 3;
    ctx.fillStyle = isFire ? '#FDE047' : '#7DD3FC';
    ctx.beginPath();
    ctx.moveTo(0, -57 + bob);
    ctx.lineTo(-5, -64 + bob);
    ctx.lineTo(5, -64 + bob);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

export const FireWaterGame: React.FC<FireWaterGameProps> = ({
  levelsCleared,
  onRecordLevelCleared,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [levelIdx, setLevelIdx] = useState(0);
  const [randomDef, setRandomDef] = useState<FireWaterLevelDef | null>(null);
  const [randomCount, setRandomCount] = useState(0);
  const [uiPhase, setUiPhase] = useState<UiPhase>('title');
  const [soloMode, setSoloMode] = useState(false);
  const [activeSoloHero, setActiveSoloHero] = useState<'fire' | 'water'>('fire');
  const [muted, setMuted] = useState(isCasualAudioMuted());
  const [bestStars, setBestStars] = useState<Record<number, number>>(() => loadBestStars());
  const [hudStats, setHudStats] = useState({
    time: 0,
    gems: 0,
    totalGems: ALL_FIRE_WATER_LEVELS[0].gems.length,
    deathReason: '',
  });

  const stateRef = useRef<FireWaterState>(createFireWaterState(0));
  const randomDefRef = useRef<FireWaterLevelDef | null>(null);
  const uiPhaseRef = useRef<UiPhase>('title');
  const soloModeRef = useRef(false);
  const activeSoloRef = useRef<'fire' | 'water'>('fire');
  const clearedRef = useRef(levelsCleared);
  const onRecordLevelClearedRef = useRef(onRecordLevelCleared);
  const [sabotageMode, setSabotageMode] = useState(false);
  const sabotageModeRef = useRef(false);
  const [sabotageWinner, setSabotageWinner] = useState<'fire' | 'water' | null>(null);
  const [powerHud, setPowerHud] = useState({ fireCd: 0, waterCd: 0, bubbleActive: false });
  const powersRef = useRef({
    fireDashCd: 0,
    waterBubbleCd: 0,
    waterBubbleTimer: 0,
    sabotageSlowFire: 0,
    sabotageSlowWater: 0,
    crystalX: FW_WIDTH / 2,
    crystalY: 120,
  });

  useEffect(() => {
    sabotageModeRef.current = sabotageMode;
  }, [sabotageMode]);

  const triggerFireDash = useCallback(() => {
    const p = powersRef.current;
    if (p.fireDashCd > 0 || uiPhaseRef.current !== 'playing') return;
    const hero = stateRef.current.fire;
    const dir = hero.facing < 0 ? -1 : 1;
    hero.x = Math.max(20, Math.min(FW_WIDTH - hero.w - 20, hero.x + dir * 86));
    hero.vx = dir * 240;
    p.fireDashCd = 4.0;
    casualSfx.jump();
  }, []);

  const triggerWaterBubble = useCallback(() => {
    const p = powersRef.current;
    if (p.waterBubbleCd > 0 || uiPhaseRef.current !== 'playing') return;
    p.waterBubbleTimer = 3.5;
    p.waterBubbleCd = 5.0;
    casualSfx.match();
  }, []);

  useEffect(() => {
    uiPhaseRef.current = uiPhase;
    document.body.dataset.state =
      uiPhase === 'victory' ? 'gameover' : uiPhase;
    return () => {
      if (document.body.dataset.state === uiPhase || document.body.dataset.state === 'gameover') {
        delete document.body.dataset.state;
      }
    };
  }, [uiPhase]);

  useEffect(() => {
    soloModeRef.current = soloMode;
  }, [soloMode]);

  useEffect(() => {
    activeSoloRef.current = activeSoloHero;
  }, [activeSoloHero]);

  useEffect(() => {
    clearedRef.current = levelsCleared;
  }, [levelsCleared]);

  useEffect(() => {
    onRecordLevelClearedRef.current = onRecordLevelCleared;
  }, [onRecordLevelCleared]);

  const startLevel = useCallback((idx: number) => {
    const safe = Math.max(0, Math.min(ALL_FIRE_WATER_LEVELS.length - 1, idx));
    randomDefRef.current = null;
    setRandomDef(null);
    setLevelIdx(safe);
    const fresh = createFireWaterState(safe);
    stateRef.current = fresh;
    setHudStats({
      time: 0,
      gems: 0,
      totalGems: fresh.gems.length,
      deathReason: '',
    });
    setUiPhase('playing');
    casualSfx.match();
  }, []);

  const startRandomLevel = useCallback((nextNum?: number) => {
    const stageNum = nextNum ?? randomCount + 1;
    const def = generateRandomFireWaterLevel(stageNum);
    randomDefRef.current = def;
    setRandomDef(def);
    setRandomCount(stageNum);
    const fresh = createFireWaterStateFromDef(def, ALL_FIRE_WATER_LEVELS.length - 1);
    stateRef.current = fresh;
    setHudStats({
      time: 0,
      gems: 0,
      totalGems: fresh.gems.length,
      deathReason: '',
    });
    setUiPhase('playing');
    casualSfx.match();
  }, [randomCount]);

  const restartCurrentLevel = useCallback(() => {
    if (randomDefRef.current) {
      const fresh = createFireWaterStateFromDef(randomDefRef.current, ALL_FIRE_WATER_LEVELS.length - 1);
      stateRef.current = fresh;
      setHudStats({
        time: 0,
        gems: 0,
        totalGems: fresh.gems.length,
        deathReason: '',
      });
      setUiPhase('playing');
      casualSfx.match();
    } else {
      startLevel(stateRef.current.levelIndex);
    }
  }, [startLevel]);

  const handleToggleMute = useCallback(() => {
    const next = !muted;
    setCasualAudioMuted(next);
    setMuted(next);
    if (!next) casualSfx.click();
  }, [muted]);

  // Core 60 FPS Canvas2D Game Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const heldKeys = new Set<string>();
    let fireJumpEdge = false;
    let waterJumpEdge = false;

    // Pooled 96 particles (zero per-frame allocations)
    const particles: TempleParticle[] = Array.from({ length: 96 }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 0.4,
      size: 3,
      color: '#FDE047',
    }));

    const spawnBurst = (x: number, y: number, color: string, count = 10) => {
      let n = 0;
      for (const p of particles) {
        if (!p.active) {
          p.active = true;
          p.x = x;
          p.y = y;
          const angle = Math.random() * Math.PI * 2;
          const spd = 45 + Math.random() * 130;
          p.vx = Math.cos(angle) * spd;
          p.vy = Math.sin(angle) * spd - 45;
          p.maxLife = 0.28 + Math.random() * 0.25;
          p.life = p.maxLife;
          p.size = 2.5 + Math.random() * 3;
          p.color = color;
          n++;
          if (n >= count) break;
        }
      }
    };

    const LAVA_COLORS = ['#FB923C', '#FDE047', '#EF4444'];
    const WATER_COLORS = ['#38BDF8', '#BAE6FD', '#E0F2FE'];
    const spawnPoolSplash = (x: number, y: number, kind: 'lava' | 'water', count = 3) => {
      const palette = kind === 'lava' ? LAVA_COLORS : WATER_COLORS;
      let n = 0;
      for (const p of particles) {
        if (!p.active) {
          p.active = true;
          p.x = x + (Math.random() - 0.5) * 14;
          p.y = y;
          p.vx = (Math.random() - 0.5) * 95;
          p.vy = -(70 + Math.random() * 95);
          p.maxLife = 0.22 + Math.random() * 0.22;
          p.life = p.maxLife;
          p.size = 1.8 + Math.random() * 2.2;
          p.color = palette[n % palette.length];
          n++;
          if (n >= count) break;
        }
      }
    };
    let splashCooldown = 0;

    const onKeyDown = (e: KeyboardEvent) => {
      if (uiPhaseRef.current === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        startLevel(stateRef.current.levelIndex);
        return;
      }
      if (e.code === 'KeyR' && (uiPhaseRef.current === 'playing' || uiPhaseRef.current === 'gameover')) {
        e.preventDefault();
        restartCurrentLevel();
        return;
      }
      if (e.code === 'KeyP' || e.code === 'Escape') {
        if (uiPhaseRef.current === 'playing') setUiPhase('paused');
        else if (uiPhaseRef.current === 'paused') setUiPhase('playing');
        return;
      }
      if (e.code === 'Tab' && soloModeRef.current && uiPhaseRef.current === 'playing') {
        e.preventDefault();
        setActiveSoloHero((prev) => (prev === 'fire' ? 'water' : 'fire'));
        casualSfx.click();
        return;
      }
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (!heldKeys.has(e.code)) {
        if (soloModeRef.current) {
          if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') {
            if (activeSoloRef.current === 'fire') fireJumpEdge = true;
            else waterJumpEdge = true;
          }
        } else {
          if (e.code === 'ArrowUp') fireJumpEdge = true;
          if (e.code === 'KeyW') waterJumpEdge = true;
        }
      }
      heldKeys.add(e.code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      heldKeys.delete(e.code);
    };

    const clearHeld = () => heldKeys.clear();

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearHeld);
    document.addEventListener('visibilitychange', clearHeld);

    let rafId = 0;
    let prev = performance.now();
    let hudTimer = 0;

    const renderScene = (st: FireWaterState, time: number) => {
      // 1. Stone Temple Background
      const bgGrad = ctx.createLinearGradient(0, 0, 0, FW_HEIGHT);
      bgGrad.addColorStop(0, '#141118');
      bgGrad.addColorStop(0.5, '#1D1821');
      bgGrad.addColorStop(1, '#120F15');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, FW_WIDTH, FW_HEIGHT);

      // Subtle masonry brick grid in background
      ctx.strokeStyle = 'rgba(255,255,255,0.032)';
      ctx.lineWidth = 1;
      for (let row = 0; row < FW_HEIGHT; row += 32) {
        ctx.beginPath();
        ctx.moveTo(0, row);
        ctx.lineTo(FW_WIDTH, row);
        ctx.stroke();
        const offset = (Math.floor(row / 32) % 2) * 32;
        for (let col = offset; col < FW_WIDTH; col += 64) {
          ctx.beginPath();
          ctx.moveTo(col, row);
          ctx.lineTo(col, row + 32);
          ctx.stroke();
        }
      }

      // Atmospheric carved stone temple archways & pilasters in background
      ctx.save();
      ctx.fillStyle = 'rgba(10, 8, 14, 0.36)';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
      ctx.lineWidth = 2;
      for (const ax of [160, 460, 760]) {
        ctx.beginPath();
        ctx.moveTo(ax - 72, FW_HEIGHT);
        ctx.lineTo(ax - 72, 148);
        ctx.arc(ax, 148, 72, Math.PI, 0, false);
        ctx.lineTo(ax + 72, FW_HEIGHT);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();

      // Ambient flickering temple wall torches
      const torchSpots: Array<[number, number]> = [
        [140, 120],
        [460, 110],
        [780, 120],
        [240, 360],
        [680, 360],
      ];
      for (const [tx, ty] of torchSpots) {
        const flick = 0.85 + Math.sin(time * 9 + tx) * 0.15;
        const rad = ctx.createRadialGradient(tx, ty, 3, tx, ty, 88 * flick);
        rad.addColorStop(0, 'rgba(251, 146, 60, 0.28)');
        rad.addColorStop(0.5, 'rgba(234, 88, 12, 0.1)');
        rad.addColorStop(1, 'rgba(251, 146, 60, 0)');
        ctx.fillStyle = rad;
        ctx.beginPath();
        ctx.arc(tx, ty, 88 * flick, 0, Math.PI * 2);
        ctx.fill();

        // Ornate iron sconce & dual-tone flame
        ctx.fillStyle = '#44403C';
        ctx.fillRect(tx - 3, ty, 6, 15);
        ctx.fillStyle = '#78716C';
        ctx.fillRect(tx - 6, ty - 1, 12, 3);
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.moveTo(tx - 4.5, ty - 1);
        ctx.quadraticCurveTo(tx, ty - 13 * flick, tx + 4.5, ty - 1);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(tx, ty - 3.5, 2.8 * flick, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Dashed color-coded conduit wires linking plates/levers to elevators
      ctx.save();
      ctx.setLineDash([5, 5]);
      ctx.lineWidth = 2;
      for (const p of st.plates) {
        const target = st.platforms.find((pl) => pl.id === p.targetPlatformId);
        if (!target) continue;
        ctx.strokeStyle = p.pressed ? p.color : `${p.color}55`;
        ctx.beginPath();
        ctx.moveTo(p.x + p.w / 2, p.y);
        ctx.lineTo(target.x + target.w / 2, target.y + target.h / 2);
        ctx.stroke();
      }
      for (const lv of st.levers) {
        const target = st.platforms.find((pl) => pl.id === lv.targetPlatformId);
        if (!target) continue;
        ctx.strokeStyle = lv.active ? lv.color : `${lv.color}55`;
        ctx.beginPath();
        ctx.moveTo(lv.x, lv.y - 12);
        ctx.lineTo(target.x + target.w / 2, target.y + target.h / 2);
        ctx.stroke();
      }
      ctx.restore();

      // 3. Temple Walls & Carved Stone Ledges with Ashlar Block Seams
      for (const w of st.walls) {
        const stoneGrad = ctx.createLinearGradient(w.x, w.y, w.x, w.y + w.h);
        stoneGrad.addColorStop(0, '#5E5852');
        stoneGrad.addColorStop(0.22, '#44403C');
        stoneGrad.addColorStop(1, '#262321');
        ctx.fillStyle = stoneGrad;
        ctx.fillRect(w.x, w.y, w.w, w.h);
        // Subtle ashlar stone joints along horizontal ledges
        if (w.w >= 48) {
          ctx.strokeStyle = 'rgba(0,0,0,0.22)';
          ctx.lineWidth = 1;
          for (let sx = w.x + 28; sx < w.x + w.w - 10; sx += 28) {
            ctx.beginPath();
            ctx.moveTo(sx, w.y + 3);
            ctx.lineTo(sx, w.y + w.h - 1);
            ctx.stroke();
          }
        }
        // Top highlight bevel + bottom shadow lip
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.fillRect(w.x, w.y, w.w, 3);
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.fillRect(w.x, w.y + w.h - 2, w.w, 2);
        ctx.strokeStyle = '#181513';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(w.x, w.y, w.w, w.h);
      }

      // 4. Moving Stone Elevators
      for (const pl of st.platforms) {
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.roundRect(pl.x, pl.y, pl.w, pl.h, 4);
        ctx.fill();
        ctx.fillStyle = pl.color;
        ctx.fillRect(pl.x + 6, pl.y + 3, pl.w - 12, 4);
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(pl.x, pl.y, pl.w, pl.h);
      }

      // 5. Elemental Hazards (Lava, Water, Acid) with dynamic glow, animated waves & bubbles
      for (const hz of st.hazards) {
        const cTop =
          hz.kind === 'lava' ? '#FB923C' : hz.kind === 'water' ? '#38BDF8' : '#4ADE80';
        const cBot =
          hz.kind === 'lava' ? '#B91C1C' : hz.kind === 'water' ? '#1D4ED8' : '#15803D';
        const glowColor =
          hz.kind === 'lava'
            ? 'rgba(251, 146, 60, 0.28)'
            : hz.kind === 'water'
              ? 'rgba(56, 189, 248, 0.26)'
              : 'rgba(74, 222, 128, 0.26)';

        // Dynamic upward surface glow
        const pulse = 0.85 + Math.sin(time * 4.5 + hz.x * 0.04) * 0.15;
        const halo = ctx.createLinearGradient(hz.x, hz.y - 26 * pulse, hz.x, hz.y + 4);
        halo.addColorStop(0, 'rgba(0,0,0,0)');
        halo.addColorStop(1, glowColor);
        ctx.fillStyle = halo;
        ctx.fillRect(hz.x - 4, hz.y - 26 * pulse, hz.w + 8, 30 * pulse);

        const hg = ctx.createLinearGradient(hz.x, hz.y, hz.x, hz.y + hz.h + 4);
        hg.addColorStop(0, cTop);
        hg.addColorStop(1, cBot);
        ctx.fillStyle = hg;
        ctx.beginPath();
        ctx.moveTo(hz.x, hz.y + hz.h);
        for (let px = 0; px <= hz.w; px += 10) {
          const waveY = Math.sin(time * 5 + (hz.x + px) * 0.08) * 2.2;
          ctx.lineTo(hz.x + px, hz.y + waveY);
        }
        ctx.lineTo(hz.x + hz.w, hz.y + hz.h);
        ctx.closePath();
        ctx.fill();

        // Rising bubbles
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        for (let b = 0; b < 3; b++) {
          const bx = hz.x + 14 + ((b * 37 + Math.floor(time * 18)) % Math.max(12, hz.w - 28));
          const by = hz.y + 4 - ((time * 16 + b * 7) % 10);
          ctx.beginPath();
          ctx.arc(bx, by, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 6. Pressure Plates (with timed countdown bar) & Levers
      for (const p of st.plates) {
        const lift = p.pressed ? 3 : 0;
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(p.x - 2, p.y + 4, p.w + 4, 5);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y + lift, p.w, Math.max(3, p.h - lift));

        if (p.timedHoldSec && p.timedHoldSec > 0) {
          const ratio = Math.max(0, Math.min(1, (p.holdTimer ?? 0) / p.timedHoldSec));
          ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
          ctx.fillRect(p.x, p.y - 10, p.w, 4);
          if (ratio > 0) {
            ctx.fillStyle = p.color;
            ctx.fillRect(p.x, p.y - 10, p.w * ratio, 4);
          }
        }
      }

      // 6b. Elemental Portals (Phases 6-8)
      for (const pt of st.portals) {
        const pcx = pt.x + pt.w / 2;
        const pcy = pt.y + pt.h / 2;
        const pulse = 0.88 + Math.sin(time * 6 + pt.x) * 0.12;

        // Dashed destination link hint
        ctx.save();
        ctx.setLineDash([4, 6]);
        ctx.strokeStyle = `${pt.color}44`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(pcx, pcy);
        ctx.lineTo(pt.targetX + 12, pt.targetY + 18);
        ctx.stroke();
        ctx.setLineDash([]);

        // Destination landing beacon
        ctx.fillStyle = `${pt.color}55`;
        ctx.beginPath();
        ctx.arc(pt.targetX + 12, pt.targetY + 26, 6 * pulse, 0, Math.PI * 2);
        ctx.fill();

        // Outer portal aura
        const aura = ctx.createRadialGradient(pcx, pcy, 4, pcx, pcy, 30 * pulse);
        aura.addColorStop(0, `${pt.color}99`);
        aura.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(pcx, pcy, 30 * pulse, 0, Math.PI * 2);
        ctx.fill();

        // Swirling vortex ellipse
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(pcx, pcy, 13 * pulse, 22 * pulse, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = pt.cooldown > 0 ? 'rgba(255,255,255,0.2)' : `${pt.color}66`;
        ctx.beginPath();
        ctx.ellipse(pcx, pcy, 9, 17, 0, 0, Math.PI * 2);
        ctx.fill();

        // Rotating inner spark
        const sx = pcx + Math.cos(time * 5.5) * 6;
        const sy = pcy + Math.sin(time * 5.5) * 11;
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(sx, sy, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      for (const lv of st.levers) {
        ctx.fillStyle = '#334155';
        ctx.fillRect(lv.x - 10, lv.y - 6, 20, 6);
        const angle = lv.active ? 0.55 : -0.55;
        ctx.save();
        ctx.translate(lv.x, lv.y - 5);
        ctx.rotate(angle);
        ctx.strokeStyle = '#CBD5E1';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -22);
        ctx.stroke();
        ctx.fillStyle = lv.color;
        ctx.beginPath();
        ctx.arc(0, -22, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 7. Iron-Bound Pushable Wooden Crates
      for (const c of st.crates) {
        const crateGrad = ctx.createLinearGradient(c.x, c.y, c.x, c.y + c.h);
        crateGrad.addColorStop(0, '#B45309');
        crateGrad.addColorStop(1, '#78350F');
        ctx.fillStyle = crateGrad;
        ctx.beginPath();
        ctx.roundRect(c.x, c.y, c.w, c.h, 3);
        ctx.fill();
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 2;
        ctx.strokeRect(c.x + 2, c.y + 2, c.w - 4, c.h - 4);
        ctx.beginPath();
        ctx.moveTo(c.x + 3, c.y + 3);
        ctx.lineTo(c.x + c.w - 3, c.y + c.h - 3);
        ctx.moveTo(c.x + c.w - 3, c.y + 3);
        ctx.lineTo(c.x + 3, c.y + c.h - 3);
        ctx.stroke();
        // Corner iron rivets
        ctx.fillStyle = '#FDE68A';
        for (const [rx, ry] of [
          [c.x + 5, c.y + 5],
          [c.x + c.w - 5, c.y + 5],
          [c.x + 5, c.y + c.h - 5],
          [c.x + c.w - 5, c.y + c.h - 5],
        ]) {
          ctx.beginPath();
          ctx.arc(rx, ry, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 8. Ornate Carved Elemental Shrine Exit Doors
      for (const door of st.doors) {
        const isFire = door.kind === 'fire';
        const lit = isFire ? st.fire.inDoor : st.water.inDoor;
        const dcx = door.x + door.w / 2;
        ctx.save();
        // Stone outer frame shadow
        ctx.fillStyle = '#1C1917';
        ctx.beginPath();
        ctx.roundRect(door.x - 3, door.y - 3, door.w + 6, door.h + 3, [20, 20, 2, 2]);
        ctx.fill();

        // Carved archway body
        ctx.fillStyle = '#292524';
        ctx.beginPath();
        ctx.roundRect(door.x, door.y, door.w, door.h, [18, 18, 2, 2]);
        ctx.fill();
        ctx.strokeStyle = isFire ? '#F97316' : '#38BDF8';
        ctx.lineWidth = lit ? 3.5 : 2.2;
        ctx.stroke();

        // Inner portal luminescence
        const portalGrad = ctx.createLinearGradient(door.x, door.y + 6, door.x, door.y + door.h);
        if (lit) {
          portalGrad.addColorStop(0, isFire ? 'rgba(253,224,71,0.82)' : 'rgba(186,230,253,0.82)');
          portalGrad.addColorStop(1, isFire ? 'rgba(234,88,12,0.55)' : 'rgba(2,132,199,0.55)');
        } else {
          portalGrad.addColorStop(0, isFire ? 'rgba(154,52,18,0.48)' : 'rgba(12,74,110,0.48)');
          portalGrad.addColorStop(1, 'rgba(15,12,20,0.72)');
        }
        ctx.fillStyle = portalGrad;
        ctx.beginPath();
        ctx.roundRect(door.x + 5, door.y + 6, door.w - 10, door.h - 6, [14, 14, 0, 0]);
        ctx.fill();

        // Carved Flame or Water Droplet Rune Emblem
        ctx.fillStyle = isFire ? '#FDE047' : '#BAE6FD';
        if (isFire) {
          ctx.beginPath();
          ctx.moveTo(dcx, door.y + 13);
          ctx.quadraticCurveTo(dcx + 7, door.y + 21, dcx + 4, door.y + 28);
          ctx.quadraticCurveTo(dcx, door.y + 31, dcx - 4, door.y + 28);
          ctx.quadraticCurveTo(dcx - 7, door.y + 21, dcx, door.y + 13);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.moveTo(dcx, door.y + 14);
          ctx.bezierCurveTo(dcx + 7, door.y + 22, dcx + 6, door.y + 30, dcx, door.y + 30);
          ctx.bezierCurveTo(dcx - 6, door.y + 30, dcx - 7, door.y + 22, dcx, door.y + 14);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      // 9. Floating Faceted Elemental Gems with dynamic pulsing glow
      for (const gem of st.gems) {
        if (gem.collected) continue;
        const bob = Math.sin(time * 4.5 + gem.x * 0.05) * 4;
        const gy = gem.y + bob;
        const isFire = gem.kind === 'fire';
        const gPulse = 0.85 + Math.sin(time * 6 + gem.x) * 0.15;
        ctx.save();
        ctx.translate(gem.x, gy);
        const gemHalo = ctx.createRadialGradient(0, 0, 2, 0, 0, 20 * gPulse);
        gemHalo.addColorStop(0, isFire ? 'rgba(251, 146, 60, 0.55)' : 'rgba(56, 189, 248, 0.55)');
        gemHalo.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = gemHalo;
        ctx.beginPath();
        ctx.arc(0, 0, 20 * gPulse, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = isFire ? '#EF4444' : '#38BDF8';
        ctx.beginPath();
        ctx.moveTo(0, -11);
        ctx.lineTo(9, 0);
        ctx.lineTo(0, 11);
        ctx.lineTo(-9, 0);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = isFire ? '#FCA5A5' : '#E0F2FE';
        ctx.beginPath();
        ctx.moveTo(0, -8);
        ctx.lineTo(4, -1);
        ctx.lineTo(0, 2);
        ctx.lineTo(-4, -1);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // 10. Heroes
      drawHeroSprite(ctx, st.water, time, soloModeRef.current && activeSoloRef.current === 'water');
      drawHeroSprite(ctx, st.fire, time, soloModeRef.current && activeSoloRef.current === 'fire');

      // Elemental Power & Sabotage Mode overlays
      const pw = powersRef.current;
      if (pw.waterBubbleTimer > 0) {
        const bx = st.water.x + st.water.w / 2;
        const by = st.water.y + st.water.h + 4;
        ctx.save();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.9)';
        ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(bx, by, 20, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      if (pw.sabotageSlowFire > 0) {
        ctx.strokeStyle = '#E879F9';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(st.fire.x + st.fire.w / 2, st.fire.y + st.fire.h / 2, 22, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (pw.sabotageSlowWater > 0) {
        ctx.strokeStyle = '#E879F9';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(st.water.x + st.water.w / 2, st.water.y + st.water.h / 2, 22, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (sabotageModeRef.current) {
        const cx = pw.crystalX;
        const cy = pw.crystalY + Math.sin(time * 4) * 5;
        ctx.save();
        ctx.fillStyle = '#F0ABFC';
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy - 16);
        ctx.lineTo(cx + 12, cy);
        ctx.lineTo(cx, cy + 16);
        ctx.lineTo(cx - 12, cy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // 11. Pooled Particles
      for (const p of particles) {
        if (!p.active) continue;
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - prev) / 1000));
      prev = now;
      const time = now / 1000;

      if (uiPhaseRef.current === 'playing') {
        const input: DualHeroInput = soloModeRef.current
          ? {
              fireLeft:
                activeSoloRef.current === 'fire' &&
                (heldKeys.has('ArrowLeft') || heldKeys.has('KeyA')),
              fireRight:
                activeSoloRef.current === 'fire' &&
                (heldKeys.has('ArrowRight') || heldKeys.has('KeyD')),
              fireJump:
                activeSoloRef.current === 'fire' &&
                (heldKeys.has('ArrowUp') || heldKeys.has('KeyW') || heldKeys.has('Space')),
              fireJumpPressed: fireJumpEdge,
              waterLeft:
                activeSoloRef.current === 'water' &&
                (heldKeys.has('ArrowLeft') || heldKeys.has('KeyA')),
              waterRight:
                activeSoloRef.current === 'water' &&
                (heldKeys.has('ArrowRight') || heldKeys.has('KeyD')),
              waterJump:
                activeSoloRef.current === 'water' &&
                (heldKeys.has('ArrowUp') || heldKeys.has('KeyW') || heldKeys.has('Space')),
              waterJumpPressed: waterJumpEdge,
            }
          : {
              fireLeft: heldKeys.has('ArrowLeft'),
              fireRight: heldKeys.has('ArrowRight'),
              fireJump: heldKeys.has('ArrowUp'),
              fireJumpPressed: fireJumpEdge,
              waterLeft: heldKeys.has('KeyA'),
              waterRight: heldKeys.has('KeyD'),
              waterJump: heldKeys.has('KeyW'),
              waterJumpPressed: waterJumpEdge,
            };

        fireJumpEdge = false;
        waterJumpEdge = false;

        // Elemental Power hotkeys (Fire: ArrowDown/ShiftRight, Water: KeyS/KeyE)
        const pw = powersRef.current;
        pw.fireDashCd = Math.max(0, pw.fireDashCd - dt);
        pw.waterBubbleCd = Math.max(0, pw.waterBubbleCd - dt);
        pw.waterBubbleTimer = Math.max(0, pw.waterBubbleTimer - dt);
        pw.sabotageSlowFire = Math.max(0, pw.sabotageSlowFire - dt);
        pw.sabotageSlowWater = Math.max(0, pw.sabotageSlowWater - dt);

        if ((heldKeys.has('ArrowDown') || heldKeys.has('ShiftRight')) && pw.fireDashCd <= 0) {
          triggerFireDash();
        }
        if ((heldKeys.has('KeyS') || heldKeys.has('KeyE')) && pw.waterBubbleCd <= 0) {
          triggerWaterBubble();
        }

        // Apply Sabotage slow debuff if opponent flipped a lever
        if (pw.sabotageSlowFire > 0) {
          stateRef.current.fire.vx *= 0.45;
        }
        if (pw.sabotageSlowWater > 0) {
          stateRef.current.water.vx *= 0.45;
        }

        // Bolha Flutuante: protect Water over acid puddles
        if (pw.waterBubbleTimer > 0) {
          const wHero = stateRef.current.water;
          for (const hz of stateRef.current.hazards) {
            if (hz.kind !== 'acid') continue;
            if (
              wHero.x + wHero.w > hz.x - 6 &&
              wHero.x < hz.x + hz.w + 6 &&
              wHero.y + wHero.h >= hz.y - 14 &&
              wHero.y <= hz.y + hz.h
            ) {
              wHero.y = hz.y - wHero.h - 14;
              if (wHero.vy > 0) wHero.vy = -40;
            }
          }
        }

        const st = stepFireWaterState(stateRef.current, input, dt);

        // Sabotage Mode: lever flips slow opponent; touching Central Crystal wins immediately
        if (sabotageModeRef.current) {
          if (st.events.includes('switch')) {
            const dFire = Math.min(
              ...st.levers.map((l) => Math.hypot(st.fire.x - l.x, st.fire.y - l.y)),
              999
            );
            const dWater = Math.min(
              ...st.levers.map((l) => Math.hypot(st.water.x - l.x, st.water.y - l.y)),
              999
            );
            if (dFire < dWater) {
              pw.sabotageSlowWater = 2.5;
            } else {
              pw.sabotageSlowFire = 2.5;
            }
          }
          const fireDist = Math.hypot(st.fire.x + st.fire.w / 2 - pw.crystalX, st.fire.y + st.fire.h / 2 - pw.crystalY);
          const waterDist = Math.hypot(st.water.x + st.water.w / 2 - pw.crystalX, st.water.y + st.water.h / 2 - pw.crystalY);
          if (fireDist < 28 || waterDist < 28) {
            const winner: 'fire' | 'water' = fireDist < waterDist ? 'fire' : 'water';
            setSabotageWinner(winner);
            casualSfx.victory();
            setUiPhase('victory');
          }
        }
        const didJump = st.events.includes('jump');

        // Lightweight water/lava splash particles when heroes walk or jump on their matching pools
        splashCooldown = Math.max(0, splashCooldown - dt);
        const checkMatchingPoolSplash = (hero: HeroEntity, matchKind: 'lava' | 'water') => {
          const feetY = hero.y + hero.h;
          const cx = hero.x + hero.w / 2;
          for (const hz of st.hazards) {
            if (hz.kind !== matchKind) continue;
            const inHoriz = hero.x + hero.w > hz.x + 2 && hero.x < hz.x + hz.w - 2;
            const nearSurface = feetY >= hz.y - 4 && hero.y <= hz.y + hz.h;
            if (!inHoriz || !nearSurface) continue;
            if (didJump && hero.vy < -300) {
              spawnPoolSplash(cx, hz.y, matchKind, 7);
            } else if (Math.abs(hero.vx) > 20 && splashCooldown <= 0) {
              spawnPoolSplash(cx, hz.y, matchKind, 3);
            }
          }
        };
        checkMatchingPoolSplash(st.fire, 'lava');
        checkMatchingPoolSplash(st.water, 'water');
        if (splashCooldown <= 0) splashCooldown = 0.075;

        // Emit sounds & pooled particles for simulation events
        for (const ev of st.events) {
          if (ev === 'jump') {
            casualSfx.jump();
          } else if (ev === 'gem') {
            casualSfx.gem();
            spawnBurst(st.fire.x + 12, st.fire.y + 18, '#FDE047', 6);
            spawnBurst(st.water.x + 12, st.water.y + 18, '#7DD3FC', 6);
          } else if (ev === 'switch') {
            casualSfx.switch();
          } else if (ev === 'portal') {
            casualSfx.switch();
            spawnBurst(st.fire.x + 12, st.fire.y + 18, '#C084FC', 10);
            spawnBurst(st.water.x + 12, st.water.y + 18, '#38BDF8', 10);
          } else if (ev === 'death') {
            casualSfx.defeat();
            spawnBurst(st.fire.x + 12, st.fire.y + 20, '#F97316', 12);
            spawnBurst(st.water.x + 12, st.water.y + 20, '#38BDF8', 12);
            setHudStats({
              time: st.elapsedSec,
              gems: st.gems.filter((g) => g.collected).length,
              totalGems: st.gems.length,
              deathReason: st.deathReason || 'Um dos heróis caiu no perigo elemental!',
            });
            setUiPhase('gameover');
          } else if (ev === 'victory') {
            casualSfx.victory();
            spawnBurst(st.fire.x + 12, st.fire.y + 12, '#FDE047', 16);
            spawnBurst(st.water.x + 12, st.water.y + 12, '#38BDF8', 16);
            const collectedCount = st.gems.filter((g) => g.collected).length;
            const starsEarned = calculateFireWaterStars(
              collectedCount,
              st.gems.length,
              st.elapsedSec
            );
            if (!randomDefRef.current) {
              const lvlId = ALL_FIRE_WATER_LEVELS[st.levelIndex]?.id;
              if (lvlId) {
                setBestStars((prev) => {
                  const next = { ...prev, [lvlId]: Math.max(prev[lvlId] || 0, starsEarned) };
                  try {
                    localStorage.setItem(STARS_STORAGE_KEY, JSON.stringify(next));
                  } catch {
                    // ignore quota
                  }
                  return next;
                });
              }
            }
            const cleared = st.levelIndex + 1;
            if (cleared > clearedRef.current) {
              clearedRef.current = cleared;
              onRecordLevelClearedRef.current(cleared);
            }
            setHudStats({
              time: st.elapsedSec,
              gems: collectedCount,
              totalGems: st.gems.length,
              deathReason: '',
            });
            setUiPhase('victory');
          }
        }

        hudTimer += dt;
        if (hudTimer >= 0.15) {
          hudTimer = 0;
          setHudStats({
            time: st.elapsedSec,
            gems: st.gems.filter((g) => g.collected).length,
            totalGems: st.gems.length,
            deathReason: st.deathReason || '',
          });
        }
      }

      // Step particles even on overlays so victory bursts finish cleanly
      for (const p of particles) {
        if (!p.active) continue;
        p.life -= dt;
        p.vy += 320 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.life <= 0) p.active = false;
      }

      renderScene(stateRef.current, time);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearHeld);
      document.removeEventListener('visibilitychange', clearHeld);
    };
  }, [startLevel, restartCurrentLevel]);

  const currentDef = randomDef || ALL_FIRE_WATER_LEVELS[levelIdx];
  const earnedStars = calculateFireWaterStars(
    hudStats.gems,
    hudStats.totalGems,
    hudStats.time
  );
  const rank = earnedStars === 3 ? 'A' : earnedStars === 2 ? 'B' : 'C';

  return (
    <div className="relative w-full h-full flex flex-col items-center justify-center bg-[#0e0b12] p-3 select-none overflow-hidden">
      {/* Compact Top Bar */}
      <div className="w-full max-w-[920px] flex flex-wrap items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2.5">
          <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-bold">
            {randomDef ? `Aleatória #${randomCount}` : `Fase ${currentDef.id}/${ALL_FIRE_WATER_LEVELS.length}`} · {currentDef.name}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-zinc-900 border border-white/10 text-xs font-mono text-zinc-200">
            {hudStats.time.toFixed(1)}s
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-zinc-900 border border-white/10 text-xs text-zinc-200">
            Gemas: <strong className="text-amber-300">{hudStats.gems}/{hudStats.totalGems}</strong>
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <AccessibleTooltip content="Gerar uma nova fase de templo aleatória">
            <button
              onClick={() => startRandomLevel()}
              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border bg-emerald-500/15 text-emerald-300 border-emerald-500/35 hover:bg-emerald-500/25 flex items-center gap-1.5 cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5" />
              Fase Aleatória
            </button>
          </AccessibleTooltip>

          <AccessibleTooltip content="Alternar entre 2 Jogadores (Setas + WASD) ou 1 Jogador (Tab alterna herói)">
            <button
              onClick={() => {
                setSoloMode((s) => !s);
                casualSfx.click();
              }}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border flex items-center gap-1.5 cursor-pointer ${
                soloMode
                  ? 'bg-violet-600 text-white border-violet-400'
                  : 'bg-zinc-900 text-zinc-300 border-white/10 hover:bg-zinc-800'
              }`}
            >
              {soloMode ? <User className="w-3.5 h-3.5" /> : <Users className="w-3.5 h-3.5" />}
              {soloMode ? `1P (${activeSoloHero === 'fire' ? 'Fogo' : 'Água'} · Tab)` : '2P Co-op'}
            </button>
          </AccessibleTooltip>

          <AccessibleTooltip content="Reiniciar Fase (R)">
            <button
              onClick={restartCurrentLevel}
              aria-label="Reiniciar Fase"
              className="p-1.5 rounded-lg bg-zinc-900 text-zinc-300 border border-white/10 hover:bg-zinc-800 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </AccessibleTooltip>

          <AccessibleTooltip content={muted ? 'Ativar Som' : 'Silenciar'}>
            <button
              onClick={handleToggleMute}
              aria-label={muted ? 'Ativar Som' : 'Silenciar'}
              className="p-1.5 rounded-lg bg-zinc-900 text-zinc-300 border border-white/10 hover:bg-zinc-800 cursor-pointer"
            >
              {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
          </AccessibleTooltip>

          {uiPhase !== 'title' && (
            <AccessibleTooltip content="Pausar / Continuar (P)">
              <button
                onClick={() => setUiPhase((p) => (p === 'paused' ? 'playing' : 'paused'))}
                aria-label="Pausar ou continuar"
                className="p-1.5 rounded-lg bg-zinc-900 text-zinc-300 border border-white/10 hover:bg-zinc-800 cursor-pointer"
              >
                {uiPhase === 'paused' ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              </button>
            </AccessibleTooltip>
          )}
        </div>
      </div>

      {/* Temple Canvas Container */}
      <div className="relative w-full max-w-[880px] max-h-[calc(100%-86px)] aspect-[920/560] rounded-2xl overflow-hidden border border-amber-500/25 shadow-2xl bg-[#141118] shrink-0">
        <canvas
          ref={canvasRef}
          width={FW_WIDTH}
          height={FW_HEIGHT}
          className="w-full h-full block"
        />

        {/* Title Screen Overlay */}
        {uiPhase === 'title' && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#0d0a12]/88 p-5 z-20">
            <div className="w-full max-w-lg rounded-2xl bg-[#17121e] border border-amber-500/30 p-6 text-center shadow-2xl">
              <div className="flex items-center justify-center gap-3 mb-2">
                <div className="w-11 h-11 rounded-xl bg-orange-500/20 border border-orange-500/40 flex items-center justify-center text-orange-400">
                  <Flame className="w-6 h-6" />
                </div>
                <div className="w-11 h-11 rounded-xl bg-sky-500/20 border border-sky-500/40 flex items-center justify-center text-sky-400">
                  <Droplets className="w-6 h-6" />
                </div>
              </div>
              <h2 className="text-2xl font-black tracking-tight text-white">
                SHARKLAVA E BOYGIRL
              </h2>
              <p className="mt-1 text-xs text-zinc-300">
                Templo Elemental · 8 fases cooperativas com lava, água, ácido, portais, botões temporizados e elevadores.
              </p>

              {/* Stage selector with earned star ratings */}
              <div className="mt-4 flex items-center justify-center gap-1.5 flex-wrap">
                {ALL_FIRE_WATER_LEVELS.map((lvl, idx) => {
                  const stars = bestStars[lvl.id] || 0;
                  return (
                    <button
                      key={lvl.id}
                      onClick={() => {
                        setLevelIdx(idx);
                        stateRef.current = createFireWaterState(idx);
                        casualSfx.click();
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer flex flex-col items-center gap-0.5 ${
                        levelIdx === idx
                          ? 'bg-amber-500 text-zinc-950 border-amber-300'
                          : 'bg-zinc-900 text-zinc-300 border-white/10 hover:border-amber-400/50'
                      }`}
                    >
                      <span>Fase {lvl.id}</span>
                      <span className="inline-flex items-center gap-0.5 text-[9px] leading-none">
                        {[1, 2, 3].map((n) => (
                          <Star
                            key={n}
                            className={`w-2.5 h-2.5 ${
                              n <= stars
                                ? levelIdx === idx
                                  ? 'fill-zinc-950 text-zinc-950'
                                  : 'fill-amber-400 text-amber-400'
                                : levelIdx === idx
                                  ? 'text-zinc-950/35'
                                  : 'text-zinc-600'
                            }`}
                          />
                        ))}
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-[11px] text-amber-300/90">{currentDef.subtitle}</p>

              <div className="mt-4 grid grid-cols-2 gap-2 text-left text-[11px] bg-black/35 rounded-xl p-3 border border-white/10">
                <div className="text-orange-300">
                  <strong>Fogo:</strong> Setas ← → ↑ · <strong>↓ / Shift</strong> Dash Ígneo
                </div>
                <div className="text-sky-300">
                  <strong>Água:</strong> W A D · <strong>S / E</strong> Bolha Flutuante
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  data-start="true"
                  onClick={() => {
                    setSabotageMode(false);
                    setSabotageWinner(null);
                    startLevel(levelIdx);
                  }}
                  className="flex-1 py-3 rounded-xl bg-gradient-to-r from-orange-500 to-sky-500 hover:brightness-110 text-zinc-950 font-black text-sm flex items-center justify-center gap-2 shadow-lg cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  JOGAR FASE {ALL_FIRE_WATER_LEVELS[levelIdx].id}
                </button>
                <AccessibleTooltip
                  title="Modo Sabotagem (2P Competitivo)"
                  content="Quem pegar o Cristal Central primeiro vence! Alavancas desaceleram o oponente."
                  side="top"
                >
                  <button
                    onClick={() => {
                      setSabotageMode(true);
                      setSabotageWinner(null);
                      startLevel(levelIdx);
                    }}
                    className="px-3.5 py-3 rounded-xl bg-fuchsia-500 hover:bg-fuchsia-400 text-zinc-950 font-black text-xs flex items-center justify-center gap-1.5 shadow-lg cursor-pointer"
                  >
                    <Swords className="w-4 h-4" />
                    Sabotagem 2P
                  </button>
                </AccessibleTooltip>
                <button
                  onClick={() => {
                    setSabotageMode(false);
                    setSabotageWinner(null);
                    startRandomLevel();
                  }}
                  className="px-3.5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black text-xs flex items-center justify-center gap-1.5 shadow-lg cursor-pointer"
                >
                  <Shuffle className="w-4 h-4" />
                  Aleatória
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Pause Modal */}
        {uiPhase === 'paused' && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/75 z-20 p-4">
            <div className="w-full max-w-xs rounded-2xl bg-[#17121e] border border-white/15 p-6 text-center">
              <h3 className="text-lg font-bold text-white">Templo Pausado</h3>
              <div className="mt-4 flex flex-col gap-2">
                <button
                  onClick={() => setUiPhase('playing')}
                  className="w-full py-2.5 rounded-xl bg-amber-500 text-zinc-950 font-bold text-sm cursor-pointer"
                >
                  Continuar
                </button>
                <button
                  onClick={restartCurrentLevel}
                  className="w-full py-2.5 rounded-xl bg-zinc-800 text-zinc-200 text-xs font-medium cursor-pointer"
                >
                  Reiniciar Fase
                </button>
                <button
                  onClick={() => setUiPhase('title')}
                  className="w-full py-2 rounded-xl bg-zinc-900 text-zinc-400 text-xs cursor-pointer"
                >
                  Escolher Fase
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Game Over Modal */}
        {uiPhase === 'gameover' && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/78 z-20 p-4">
            <div className="w-full max-w-sm rounded-2xl bg-[#1c1014] border border-rose-500/40 p-6 text-center shadow-2xl">
              <h3 className="text-xl font-black text-rose-400">ELEMENTO DISSIPADO!</h3>
              <p className="mt-2 text-sm text-zinc-200">{hudStats.deathReason}</p>
              <div className="mt-5 flex gap-2">
                <button
                  onClick={restartCurrentLevel}
                  className="flex-1 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-bold text-sm cursor-pointer"
                >
                  Tentar Novamente (R)
                </button>
                <button
                  onClick={() => setUiPhase('title')}
                  className="px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium cursor-pointer"
                >
                  Fases
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Victory Modal with Star Classification (★ / ★★ / ★★★) */}
        {uiPhase === 'victory' && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/78 z-20 p-4">
            <div className="w-full max-w-sm rounded-2xl bg-[#121c18] border border-emerald-400/40 p-6 text-center shadow-2xl">
              <Trophy className="w-9 h-9 text-amber-400 mx-auto mb-1.5" />
              <h3 className="text-xl font-black text-emerald-300">
                {sabotageWinner
                  ? sabotageWinner === 'fire'
                    ? 'FOGO CONQUISTOU O CRISTAL!'
                    : 'ÁGUA CONQUISTOU O CRISTAL!'
                  : 'TEMPLO CONCLUÍDO!'}
              </h3>

              {/* Classificação por Estrelas (★ / ★★ / ★★★) */}
              <div className="mt-2.5 flex items-center justify-center gap-2" aria-label={`Classificação ${earnedStars} de 3 estrelas`}>
                {[1, 2, 3].map((n) => (
                  <Star
                    key={n}
                    className={`w-7 h-7 transition-transform ${
                      n <= earnedStars
                        ? 'fill-amber-400 text-amber-300 drop-shadow-[0_0_10px_rgba(251,191,36,0.65)] scale-110'
                        : 'text-zinc-600'
                    }`}
                  />
                ))}
              </div>
              <p className="mt-1 text-[11px] font-semibold text-amber-200/90">
                {earnedStars === 3
                  ? '★★★ Perfeito! Todas as gemas em tempo recorde!'
                  : earnedStars === 2
                    ? '★★ Excelente! Colete todas as gemas em até 60s para ★★★.'
                    : '★ Concluído! Colete mais gemas para melhorar sua nota.'}
              </p>

              <div className="mt-3 grid grid-cols-3 gap-2 bg-black/35 rounded-xl p-3 border border-white/10">
                <div>
                  <div className="text-[10px] text-zinc-400">Tempo</div>
                  <div className="text-sm font-bold text-white">{hudStats.time.toFixed(1)}s</div>
                </div>
                <div>
                  <div className="text-[10px] text-zinc-400">Gemas</div>
                  <div className="text-sm font-bold text-amber-300">
                    {hudStats.gems}/{hudStats.totalGems}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-zinc-400">Nota</div>
                  <div className="text-sm font-black text-emerald-400">
                    {rank} ({'★'.repeat(earnedStars)})
                  </div>
                </div>
              </div>
              <div className="mt-5 flex gap-2">
                {randomDef ? (
                  <button
                    onClick={() => startRandomLevel()}
                    className="flex-1 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-sm flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Shuffle className="w-4 h-4" />
                    Nova Aleatória
                  </button>
                ) : levelIdx < ALL_FIRE_WATER_LEVELS.length - 1 ? (
                  <button
                    onClick={() => startLevel(levelIdx + 1)}
                    className="flex-1 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-sm flex items-center justify-center gap-1 cursor-pointer"
                  >
                    Próxima Fase
                    <ChevronRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    onClick={() => startRandomLevel()}
                    className="flex-1 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold text-sm flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Shuffle className="w-4 h-4" />
                    Fase Aleatória
                  </button>
                )}
                <button
                  onClick={() => setUiPhase('title')}
                  className="px-4 py-2.5 rounded-xl bg-zinc-800 text-zinc-200 text-xs font-medium cursor-pointer"
                >
                  Menu
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom concise controls legend */}
      <div className="mt-2 flex flex-wrap items-center justify-center gap-4 text-[11px] text-zinc-400">
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-orange-500" /> Fogo: Setas
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-sky-400" /> Água: WASD
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" /> Ácido: Letal para ambos
        </span>
        <span>R: Reiniciar · P: Pausar</span>
      </div>
    </div>
  );
};
