import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Flame,
  Droplets,
  Pause,
  Play,
  RotateCcw,
  Trophy,
  Users,
  User,
  Volume2,
  VolumeX,
  ChevronRight,
  Shuffle,
} from 'lucide-react';
import {
  createFireWaterState,
  createFireWaterStateFromDef,
  FIRE_WATER_LEVELS,
  FW_HEIGHT,
  FW_WIDTH,
  generateRandomFireWaterLevel,
  stepFireWaterState,
  type DualHeroInput,
  type FireWaterLevelDef,
  type FireWaterState,
  type HeroEntity,
} from '../../utils/fireWaterLogic';
import { casualSfx, isCasualAudioMuted, setCasualAudioMuted } from '../../utils/casualAudio';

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
  const [hudStats, setHudStats] = useState({
    time: 0,
    gems: 0,
    totalGems: FIRE_WATER_LEVELS[0].gems.length,
    deathReason: '',
  });

  const stateRef = useRef<FireWaterState>(createFireWaterState(0));
  const randomDefRef = useRef<FireWaterLevelDef | null>(null);
  const uiPhaseRef = useRef<UiPhase>('title');
  const soloModeRef = useRef(false);
  const activeSoloRef = useRef<'fire' | 'water'>('fire');
  const clearedRef = useRef(levelsCleared);
  const onRecordLevelClearedRef = useRef(onRecordLevelCleared);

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
    const safe = Math.max(0, Math.min(FIRE_WATER_LEVELS.length - 1, idx));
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
    const fresh = createFireWaterStateFromDef(def, FIRE_WATER_LEVELS.length - 1);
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
      const fresh = createFireWaterStateFromDef(randomDefRef.current, FIRE_WATER_LEVELS.length - 1);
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

    // Pooled 64 particles (zero per-frame allocations)
    const particles: TempleParticle[] = Array.from({ length: 64 }, () => ({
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
        const rad = ctx.createRadialGradient(tx, ty, 3, tx, ty, 82 * flick);
        rad.addColorStop(0, 'rgba(251, 146, 60, 0.24)');
        rad.addColorStop(1, 'rgba(251, 146, 60, 0)');
        ctx.fillStyle = rad;
        ctx.beginPath();
        ctx.arc(tx, ty, 82 * flick, 0, Math.PI * 2);
        ctx.fill();

        // Sconce bracket & flame
        ctx.fillStyle = '#57534E';
        ctx.fillRect(tx - 3, ty, 6, 14);
        ctx.fillStyle = '#FDE047';
        ctx.beginPath();
        ctx.arc(tx, ty - 2, 4 * flick, 0, Math.PI * 2);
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

      // 3. Temple Walls & Carved Stone Ledges
      for (const w of st.walls) {
        const stoneGrad = ctx.createLinearGradient(w.x, w.y, w.x, w.y + w.h);
        stoneGrad.addColorStop(0, '#57534E');
        stoneGrad.addColorStop(0.25, '#44403C');
        stoneGrad.addColorStop(1, '#292524');
        ctx.fillStyle = stoneGrad;
        ctx.fillRect(w.x, w.y, w.w, w.h);
        // Top highlight bevel
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fillRect(w.x, w.y, w.w, 3);
        ctx.strokeStyle = '#1C1917';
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

      // 5. Elemental Hazards (Lava, Water, Acid) with animated waves & bubbles
      for (const hz of st.hazards) {
        const cTop =
          hz.kind === 'lava' ? '#FB923C' : hz.kind === 'water' ? '#38BDF8' : '#4ADE80';
        const cBot =
          hz.kind === 'lava' ? '#B91C1C' : hz.kind === 'water' ? '#1D4ED8' : '#15803D';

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

      // 6. Pressure Plates & Levers
      for (const p of st.plates) {
        const lift = p.pressed ? 3 : 0;
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(p.x - 2, p.y + 4, p.w + 4, 5);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y + lift, p.w, Math.max(3, p.h - lift));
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

      // 7. Pushable Wooden Crates
      for (const c of st.crates) {
        ctx.fillStyle = '#92400E';
        ctx.fillRect(c.x, c.y, c.w, c.h);
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 2;
        ctx.strokeRect(c.x + 2, c.y + 2, c.w - 4, c.h - 4);
        ctx.beginPath();
        ctx.moveTo(c.x + 3, c.y + 3);
        ctx.lineTo(c.x + c.w - 3, c.y + c.h - 3);
        ctx.moveTo(c.x + c.w - 3, c.y + 3);
        ctx.lineTo(c.x + 3, c.y + c.h - 3);
        ctx.stroke();
      }

      // 8. Ornate Elemental Exit Doors
      for (const door of st.doors) {
        const isFire = door.kind === 'fire';
        const lit = isFire ? st.fire.inDoor : st.water.inDoor;
        ctx.save();
        ctx.fillStyle = '#292524';
        ctx.beginPath();
        ctx.roundRect(door.x, door.y, door.w, door.h, [18, 18, 2, 2]);
        ctx.fill();
        ctx.strokeStyle = isFire ? '#F97316' : '#38BDF8';
        ctx.lineWidth = lit ? 3.5 : 2;
        ctx.stroke();

        // Inner portal glow
        ctx.fillStyle = lit
          ? isFire
            ? 'rgba(251,146,60,0.65)'
            : 'rgba(56,189,248,0.65)'
          : isFire
          ? 'rgba(154,52,18,0.38)'
          : 'rgba(12,74,110,0.38)';
        ctx.beginPath();
        ctx.roundRect(door.x + 5, door.y + 6, door.w - 10, door.h - 6, [14, 14, 0, 0]);
        ctx.fill();

        // Emblem icon inside door
        ctx.fillStyle = isFire ? '#FDE047' : '#BAE6FD';
        ctx.beginPath();
        ctx.arc(door.x + door.w / 2, door.y + 22, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 9. Floating Faceted Elemental Gems
      for (const gem of st.gems) {
        if (gem.collected) continue;
        const bob = Math.sin(time * 4.5 + gem.x * 0.05) * 4;
        const gy = gem.y + bob;
        const isFire = gem.kind === 'fire';
        ctx.save();
        ctx.translate(gem.x, gy);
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

        const st = stepFireWaterState(stateRef.current, input, dt);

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
            const cleared = st.levelIndex + 1;
            if (cleared > clearedRef.current) {
              clearedRef.current = cleared;
              onRecordLevelClearedRef.current(cleared);
            }
            setHudStats({
              time: st.elapsedSec,
              gems: st.gems.filter((g) => g.collected).length,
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

  const currentDef = randomDef || FIRE_WATER_LEVELS[levelIdx];
  const rank =
    hudStats.gems === hudStats.totalGems && hudStats.time < 55
      ? 'A'
      : hudStats.gems >= Math.ceil(hudStats.totalGems * 0.65)
      ? 'B'
      : 'C';

  return (
    <div className="relative w-full h-full flex flex-col items-center justify-center bg-[#0e0b12] p-3 select-none overflow-hidden">
      {/* Compact Top Bar */}
      <div className="w-full max-w-[920px] flex flex-wrap items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2.5">
          <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-bold">
            {randomDef ? `Aleatória #${randomCount}` : `Fase ${currentDef.id}/5`} · {currentDef.name}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-zinc-900 border border-white/10 text-xs font-mono text-zinc-200">
            {hudStats.time.toFixed(1)}s
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-zinc-900 border border-white/10 text-xs text-zinc-200">
            Gemas: <strong className="text-amber-300">{hudStats.gems}/{hudStats.totalGems}</strong>
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => startRandomLevel()}
            title="Gerar uma nova fase de templo aleatória"
            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border bg-emerald-500/15 text-emerald-300 border-emerald-500/35 hover:bg-emerald-500/25 flex items-center gap-1.5 cursor-pointer"
          >
            <Shuffle className="w-3.5 h-3.5" />
            Fase Aleatória
          </button>

          <button
            onClick={() => {
              setSoloMode((s) => !s);
              casualSfx.click();
            }}
            title="Alternar entre 2 Jogadores (Setas + WASD) ou 1 Jogador (Tab alterna herói)"
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border flex items-center gap-1.5 cursor-pointer ${
              soloMode
                ? 'bg-violet-600 text-white border-violet-400'
                : 'bg-zinc-900 text-zinc-300 border-white/10 hover:bg-zinc-800'
            }`}
          >
            {soloMode ? <User className="w-3.5 h-3.5" /> : <Users className="w-3.5 h-3.5" />}
            {soloMode ? `1P (${activeSoloHero === 'fire' ? 'Fogo' : 'Água'} · Tab)` : '2P Co-op'}
          </button>

          <button
            onClick={restartCurrentLevel}
            title="Reiniciar Fase (R)"
            className="p-1.5 rounded-lg bg-zinc-900 text-zinc-300 border border-white/10 hover:bg-zinc-800 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={handleToggleMute}
            title={muted ? 'Ativar Som' : 'Silenciar'}
            className="p-1.5 rounded-lg bg-zinc-900 text-zinc-300 border border-white/10 hover:bg-zinc-800 cursor-pointer"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>

          {uiPhase !== 'title' && (
            <button
              onClick={() => setUiPhase((p) => (p === 'paused' ? 'playing' : 'paused'))}
              title="Pausar (P)"
              className="p-1.5 rounded-lg bg-zinc-900 text-zinc-300 border border-white/10 hover:bg-zinc-800 cursor-pointer"
            >
              {uiPhase === 'paused' ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            </button>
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
                O JOGO DO FOGO E DA ÁGUA
              </h2>
              <p className="mt-1 text-xs text-zinc-300">
                Templo Elemental · 5 fases cooperativas com lava, água, ácido, alavancas, elevadores e caixas.
              </p>

              {/* Stage selector */}
              <div className="mt-4 flex items-center justify-center gap-1.5">
                {FIRE_WATER_LEVELS.map((lvl, idx) => (
                  <button
                    key={lvl.id}
                    onClick={() => {
                      setLevelIdx(idx);
                      stateRef.current = createFireWaterState(idx);
                      casualSfx.click();
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                      levelIdx === idx
                        ? 'bg-amber-500 text-zinc-950 border-amber-300'
                        : 'bg-zinc-900 text-zinc-300 border-white/10 hover:border-amber-400/50'
                    }`}
                  >
                    Fase {lvl.id}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[11px] text-amber-300/90">{currentDef.subtitle}</p>

              <div className="mt-4 grid grid-cols-2 gap-2 text-left text-[11px] bg-black/35 rounded-xl p-3 border border-white/10">
                <div className="text-orange-300">
                  <strong>Fogo:</strong> Setas ← → ↑ · Imune à Lava
                </div>
                <div className="text-sky-300">
                  <strong>Água:</strong> W A D · Imune à Água
                </div>
              </div>

              <div className="mt-4 flex gap-2">
                <button
                  data-start="true"
                  onClick={() => startLevel(levelIdx)}
                  className="flex-1 py-3 rounded-xl bg-gradient-to-r from-orange-500 to-sky-500 hover:brightness-110 text-zinc-950 font-black text-sm flex items-center justify-center gap-2 shadow-lg cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  JOGAR FASE {FIRE_WATER_LEVELS[levelIdx].id}
                </button>
                <button
                  onClick={() => startRandomLevel()}
                  className="px-4 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black text-xs flex items-center justify-center gap-1.5 shadow-lg cursor-pointer"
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
                  className="w-full py-2 rounded-xl bg-zinc-800 text-zinc-200 text-xs font-medium cursor-pointer"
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

        {/* Victory Modal */}
        {uiPhase === 'victory' && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/78 z-20 p-4">
            <div className="w-full max-w-sm rounded-2xl bg-[#121c18] border border-emerald-400/40 p-6 text-center shadow-2xl">
              <Trophy className="w-10 h-10 text-amber-400 mx-auto mb-2" />
              <h3 className="text-xl font-black text-emerald-300">TEMPLO CONCLUÍDO!</h3>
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
                  <div className="text-[10px] text-zinc-400">Rank</div>
                  <div className="text-sm font-black text-emerald-400">{rank}</div>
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
                ) : levelIdx < FIRE_WATER_LEVELS.length - 1 ? (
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
