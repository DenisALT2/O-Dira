import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BatteryCharging,
  Camera,
  Coins,
  DoorClosed,
  Fan,
  Flame,
  Flashlight,
  Lock,
  LogOut,
  Moon,
  Music,
  Pizza,
  Play,
  RotateCcw,
  Shield,
  ShieldAlert,
  ShoppingBag,
  Sparkles,
  Star,
  Sun,
  Thermometer,
  Volume2,
  VolumeX,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import type { QuimeAvatarConfig, QuimeEconomyState } from '../../../core/types/vault';
import { QUIME_INTERIORS, isInteriorTileWalkable } from './quimeInteriors';
import { QUIME_TILE_SIZE } from './quimeMapData';
import {
  drawInteriorTile,
  getAnimatronicSprite,
  getCharacterSprite,
  type AnimatronicId,
} from './quimePixelAtlas';
import {
  DAY_STAGE_TRACKS,
  PIZZERIA_UPGRADES_CATALOG,
  UCN_ANIMATRONICS,
  UCN_ANIMATRONIC_MAP,
  UCN_PRESETS,
  calculateUcnRewardQ,
  calculateUcnTargetScore,
  type UcnAnimatronicId,
} from './quimePizzeriaUcnEngine';
import { casualSfx } from '../../../shared/utils/casualAudio';

interface QuimePhpExtremeFreeRoamProps {
  playerAvatar: QuimeAvatarConfig;
  nightsCleared: number;
  economy: QuimeEconomyState;
  onUpdateEconomy: (updater: (eco: QuimeEconomyState) => QuimeEconomyState) => void;
  onShiftVictory: (nightNumber: number, ucnScore: number, rewardQ: number) => void;
  onNotify: (msg: string) => void;
  onExit: () => void;
}

interface UcnEntityRuntime {
  id: UcnAnimatronicId;
  name: string;
  level: number;
  x: number;
  y: number;
  routeIdx: number;
  progress: number;
  walkStep: 0 | 1;
  color: string;
  inOfficeTimer: number;
}

interface DayCustomer {
  id: string;
  tableX: number;
  tableY: number;
  avatar: Pick<
    QuimeAvatarConfig,
    'skinTone' | 'hairStyle' | 'hairColor' | 'shirtColor' | 'pantsColor' | 'accentColor'
  >;
  request: 'pizza' | 'clean' | null;
  patience: number;
}

const PIZZARIA = QUIME_INTERIORS.fnaf1;
const HOUR_DURATION_MS = 13_000; // 6 hours = 78 seconds

const TABLE_SPOTS = [
  { x: 11, y: 8 },
  { x: 22, y: 8 },
  { x: 11, y: 12 },
  { x: 22, y: 12 },
];

const CUSTOMER_LOOKS: DayCustomer['avatar'][] = [
  { skinTone: '#F4C29F', hairStyle: 'bob', hairColor: '#7C2D12', shirtColor: '#3B82F6', pantsColor: '#1E293B', accentColor: '#FACC15' },
  { skinTone: '#D99B66', hairStyle: 'ponytail', hairColor: '#1E293B', shirtColor: '#EC4899', pantsColor: '#334155', accentColor: '#38BDF8' },
  { skinTone: '#FCE7D6', hairStyle: 'spiky', hairColor: '#D97706', shirtColor: '#10B981', pantsColor: '#0F172A', accentColor: '#FFFFFF' },
  { skinTone: '#A66E43', hairStyle: 'long', hairColor: '#1E293B', shirtColor: '#8B5CF6', pantsColor: '#1E3A8A', accentColor: '#F472B6' },
];

function AnimatronicCanvasIcon({
  id,
  performInstrument,
  size = 44,
}: {
  id: AnimatronicId;
  performInstrument?: string | null;
  size?: number;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, c.width, c.height);
    const sp = getAnimatronicSprite(id, 0, true, performInstrument);
    ctx.drawImage(sp, 0, 0, c.width, c.height);
  }, [id, performInstrument]);
  return (
    <canvas
      ref={ref}
      width={40}
      height={52}
      style={{ width: size, height: Math.round((size * 52) / 40), imageRendering: 'pixelated' }}
      className="shrink-0"
    />
  );
}

export function QuimePhpExtremeFreeRoam({
  playerAvatar,
  nightsCleared,
  economy,
  onUpdateEconomy,
  onShiftVictory,
  onNotify,
  onExit,
}: QuimePhpExtremeFreeRoamProps) {
  const sim = economy.pizzeriaSim!;
  const nightNumber = Math.max(1, nightsCleared + 1);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [mode, setMode] = useState<'day' | 'ucn_setup' | 'night'>('day');
  const [showCatalogModal, setShowCatalogModal] = useState(false);
  const [selectedTrackId, setSelectedTrackId] = useState<string>('php_classic');
  const [holdingPizza, setHoldingPizza] = useState(false);
  const holdingPizzaRef = useRef(false);
  useEffect(() => {
    holdingPizzaRef.current = holdingPizza;
  }, [holdingPizza]);

  const staticPizzariaBg = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = PIZZARIA.width * QUIME_TILE_SIZE;
    c.height = PIZZARIA.height * QUIME_TILE_SIZE;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.imageSmoothingEnabled = false;
      for (let ty = 0; ty < PIZZARIA.height; ty++) {
        for (let tx = 0; tx < PIZZARIA.width; tx++) {
          drawInteriorTile(
            ctx,
            PIZZARIA.grid[ty][tx],
            tx * QUIME_TILE_SIZE,
            ty * QUIME_TILE_SIZE,
            PIZZARIA.wallColor,
            0,
            { left: false, right: false }
          );
        }
      }
    }
    return c;
  }, []);

  const lastHudRef = useRef({ hour: -1, power: -1, temp: -1, noise: -1, musicBox: -1 });
  const [dayServedCount, setDayServedCount] = useState(0);
  const [dayEarnedQ, setDayEarnedQ] = useState(0);

  // Night UCN states
  const [nightStatus, setNightStatus] = useState<'playing' | 'jumpscare' | 'gameover' | 'victory'>('playing');
  const [killerId, setKillerId] = useState<UcnAnimatronicId>('freddy_php');
  const [killerName, setKillerName] = useState('');
  const [hour, setHour] = useState(0);
  const [power, setPower] = useState(100);
  const [temperature, setTemperature] = useState(22);
  const [noiseLevel, setNoiseLevel] = useState(1);
  const [musicBox, setMusicBox] = useState(100);
  const [leftDoorClosed, setLeftDoorClosed] = useState(false);
  const [rightDoorClosed, setRightDoorClosed] = useState(false);
  const [ventClosed, setVentClosed] = useState(false);
  const [hallLightsOn, setHallLightsOn] = useState(false);
  const [flashlightOn, setFlashlightOn] = useState(true);
  const [maskOn, setMaskOn] = useState(false);
  const [fanOn, setFanOn] = useState(true);
  const [acOn, setAcOn] = useState(false);
  const [silentVentOn, setSilentVentOn] = useState(false);
  const [generatorOn, setGeneratorOn] = useState(false);
  const [camsOpen, setCamsOpen] = useState(false);
  const [selectedCamIdx, setSelectedCamIdx] = useState(0);
  const [lureCamId, setLureCamId] = useState<string | null>(null);

  const menteAfiadaActive = economy.buffs.menteAfiadaUntil > Date.now();
  const nervosDeAcoActive = economy.buffs.nervosDeAcoUntil > Date.now();

  // Active stage cast: animatronics with UCN level > 0, or first 4 unlocked
  const activeStageCast = useMemo(() => {
    const withLevel = sim.unlockedAnimatronics.filter((id) => (sim.ucnLevels[id] ?? 0) > 0);
    const list = withLevel.length > 0 ? withLevel : sim.unlockedAnimatronics.slice(0, 4);
    return list.slice(0, 6) as UcnAnimatronicId[];
  }, [sim.ucnLevels, sim.unlockedAnimatronics]);

  const ucnTargetScore = useMemo(() => calculateUcnTargetScore(sim.ucnLevels), [sim.ucnLevels]);
  const ucnRewardQ = useMemo(() => calculateUcnRewardQ(ucnTargetScore), [ucnTargetScore]);

  // Simulation refs
  const playerRef = useRef<{
    x: number;
    y: number;
    facing: 'up' | 'down' | 'left' | 'right';
    walkStep: 0 | 1;
    stepAccum: number;
  }>({ x: 16, y: 12, facing: 'up', walkStep: 0, stepAccum: 0 });

  const keysRef = useRef<Set<string>>(new Set());
  const customersRef = useRef<DayCustomer[]>(
    TABLE_SPOTS.map((t, idx) => ({
      id: `cust_${idx}`,
      tableX: t.x,
      tableY: t.y,
      avatar: CUSTOMER_LOOKS[idx % CUSTOMER_LOOKS.length],
      request: idx % 2 === 0 ? 'pizza' : null,
      patience: 100,
    }))
  );
  const animsRef = useRef<UcnEntityRuntime[]>([]);
  const nightStateRef = useRef({
    leftDoorClosed: false,
    rightDoorClosed: false,
    ventClosed: false,
    hallLightsOn: false,
    flashlightOn: true,
    maskOn: false,
    fanOn: true,
    acOn: false,
    silentVentOn: false,
    generatorOn: false,
    camsOpen: false,
    selectedCamIdx: 0,
    lureCamId: null as string | null,
    power: 100,
    temperature: 22,
    noiseLevel: 1,
    musicBox: 100,
    elapsed: 0,
    status: 'playing' as 'playing' | 'jumpscare' | 'gameover' | 'victory',
  });
  const jumpscareTimerRef = useRef<number | null>(null);

  useEffect(() => {
    nightStateRef.current.leftDoorClosed = leftDoorClosed;
    nightStateRef.current.rightDoorClosed = rightDoorClosed;
    nightStateRef.current.ventClosed = ventClosed;
    nightStateRef.current.hallLightsOn = hallLightsOn;
    nightStateRef.current.flashlightOn = flashlightOn;
    nightStateRef.current.maskOn = maskOn;
    nightStateRef.current.fanOn = fanOn;
    nightStateRef.current.acOn = acOn;
    nightStateRef.current.silentVentOn = silentVentOn;
    nightStateRef.current.generatorOn = generatorOn;
    nightStateRef.current.camsOpen = camsOpen;
    nightStateRef.current.selectedCamIdx = selectedCamIdx;
    nightStateRef.current.lureCamId = lureCamId;
  }, [
    acOn,
    camsOpen,
    fanOn,
    flashlightOn,
    generatorOn,
    hallLightsOn,
    leftDoorClosed,
    lureCamId,
    maskOn,
    rightDoorClosed,
    selectedCamIdx,
    silentVentOn,
    ventClosed,
  ]);

  // Day customer serving action
  const handleServeOrPickupDay = useCallback(() => {
    if (mode !== 'day') return;
    const p = playerRef.current;
    // Near kitchen counter?
    if (p.x <= 10 && p.y <= 9) {
      if (!holdingPizza) {
        setHoldingPizza(true);
        casualSfx.click();
        onNotify('Pegou uma Pizza quentinha da cozinha! Leve até uma mesa com pedido.');
      }
      return;
    }
    // Near any customer table?
    const nearCust = customersRef.current.find(
      (c) => c.request !== null && Math.hypot(c.tableX - p.x, c.tableY - p.y) <= 2.6
    );
    if (!nearCust) return;
    if (nearCust.request === 'pizza' && !holdingPizza) {
      onNotify('Passe na Cozinha (Oeste) para pegar uma Pizza antes de servir!');
      return;
    }

    if (nearCust.request === 'pizza') setHoldingPizza(false);
    nearCust.request = null;

    const earned =
      20 +
      sim.upgrades.stageLevel * 8 +
      sim.upgrades.kitchenLevel * 8 +
      activeStageCast.length * 3 +
      economy.upgrades.musicalPopularity * 5;
    const nextServed = dayServedCount + 1;
    const bonusPizza = nextServed % 3 === 0 ? 1 : 0;

    setDayServedCount(nextServed);
    setDayEarnedQ((q) => q + earned);
    casualSfx.victory();
    onUpdateEconomy((eco) => ({
      ...eco,
      coins: eco.coins + earned,
      resources: {
        ...eco.resources,
        pizzaSnacks: eco.resources.pizzaSnacks + bonusPizza,
      },
      pizzeriaSim: {
        ...eco.pizzeriaSim!,
        reputationStars: Math.min(5, Number((eco.pizzeriaSim!.reputationStars + 0.1).toFixed(1))),
        pizzasProducedTotal: eco.pizzeriaSim!.pizzasProducedTotal + 1,
      },
    }));
    onNotify(
      `Pedido atendido! +${earned} Q$${bonusPizza ? ' e +1 Pizza Especial na mochila!' : '!'}`
    );
  }, [
    activeStageCast.length,
    dayServedCount,
    economy.upgrades.musicalPopularity,
    holdingPizza,
    mode,
    onNotify,
    onUpdateEconomy,
    sim.upgrades.kitchenLevel,
    sim.upgrades.stageLevel,
  ]);

  // Day customer spawn/request & autoStaff interval
  useEffect(() => {
    if (mode !== 'day') return;
    const interval = window.setInterval(() => {
      const custs = customersRef.current;
      const idle = custs.filter((c) => c.request === null);
      if (idle.length > 0 && Math.random() < 0.45) {
        const pick = idle[Math.floor(Math.random() * idle.length)];
        pick.request = Math.random() < 0.78 ? 'pizza' : 'clean';
      }
      if (sim.upgrades.autoStaff) {
        const pending = custs.find((c) => c.request !== null);
        if (pending) {
          pending.request = null;
          const autoQ = 16 + sim.upgrades.stageLevel * 6 + sim.upgrades.kitchenLevel * 6;
          setDayEarnedQ((q) => q + autoQ);
          onUpdateEconomy((eco) => ({
            ...eco,
            coins: eco.coins + autoQ,
          }));
        }
      }
    }, 3200);
    return () => window.clearInterval(interval);
  }, [mode, onUpdateEconomy, sim.upgrades.autoStaff, sim.upgrades.kitchenLevel, sim.upgrades.stageLevel]);

  // Start Night UCN
  const startNightShift = useCallback(() => {
    const activeIds = sim.unlockedAnimatronics.filter((id) => (sim.ucnLevels[id] ?? 0) > 0);
    const roster = activeIds.length > 0 ? activeIds : ['freddy_php', 'bonnie_sql'];

    animsRef.current = roster.map((rawId) => {
      const id = rawId as UcnAnimatronicId;
      const def = UCN_ANIMATRONIC_MAP.get(id)!;
      const startPt = def.route[0];
      return {
        id,
        name: def.name,
        level: Math.max(1, Math.min(20, sim.ucnLevels[id] ?? 5)),
        x: startPt.x,
        y: startPt.y,
        routeIdx: 0,
        progress: 0,
        walkStep: 0,
        color: def.color,
        inOfficeTimer: 0,
      };
    });

    playerRef.current = { x: 16, y: 20, facing: 'up', walkStep: 0, stepAccum: 0 };
    nightStateRef.current = {
      leftDoorClosed: false,
      rightDoorClosed: false,
      ventClosed: false,
      hallLightsOn: false,
      flashlightOn: true,
      maskOn: false,
      fanOn: true,
      acOn: false,
      silentVentOn: false,
      generatorOn: false,
      camsOpen: false,
      selectedCamIdx: 0,
      lureCamId: null,
      power: 100,
      temperature: 22,
      noiseLevel: 1,
      musicBox: 100,
      elapsed: 0,
      status: 'playing',
    };
    setLeftDoorClosed(false);
    setRightDoorClosed(false);
    setVentClosed(false);
    setHallLightsOn(false);
    setFlashlightOn(true);
    setMaskOn(false);
    setFanOn(true);
    setAcOn(false);
    setSilentVentOn(false);
    setGeneratorOn(false);
    setCamsOpen(false);
    setLureCamId(null);
    setPower(100);
    setTemperature(22);
    setNoiseLevel(1);
    setMusicBox(100);
    setHour(0);
    setNightStatus('playing');
    setMode('night');
  }, [sim.ucnLevels, sim.unlockedAnimatronics]);

  // Keyboard bindings
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      keysRef.current.add(k);
      if (mode === 'day') {
        if (k === 'e' || k === ' ') {
          e.preventDefault();
          handleServeOrPickupDay();
        }
        return;
      }
      if (mode !== 'night' || nightStateRef.current.status !== 'playing') return;
      if (k === 'a' && !keysRef.current.has('arrowleft')) return;
      if (k === 'q') setLeftDoorClosed((v) => !v);
      else if (k === 'e') setRightDoorClosed((v) => !v);
      else if (k === 'v') setVentClosed((v) => !v);
      else if (k === 'l') setHallLightsOn((v) => !v);
      else if (k === 'f') setFlashlightOn((v) => !v);
      else if (k === 'm') setMaskOn((v) => !v);
      else if (k === 'c') setCamsOpen((v) => !v);
      else if (k === '1') setFanOn((v) => !v);
      else if (k === '2') setAcOn((v) => !v);
      else if (k === '3') setSilentVentOn((v) => !v);
      else if (k === '4') setGeneratorOn((v) => !v);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      if (jumpscareTimerRef.current) window.clearTimeout(jumpscareTimerRef.current);
    };
  }, [handleServeOrPickupDay, mode]);

  // Main 60fps simulation & canvas render loop (for Day & Night)
  useEffect(() => {
    if (mode === 'ucn_setup') return;
    let rafId = 0;
    let lastTs = performance.now();

    const triggerJumpscare = (id: UcnAnimatronicId, name: string) => {
      if (nightStateRef.current.status !== 'playing') return;
      nightStateRef.current.status = 'jumpscare';
      setKillerId(id);
      setKillerName(name);
      setNightStatus('jumpscare');
      casualSfx.jumpscare();
      jumpscareTimerRef.current = window.setTimeout(() => {
        nightStateRef.current.status = 'gameover';
        setNightStatus('gameover');
      }, 1500);
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      // 1. Player movement (both Day & Night!)
      let isPlayerMoving = false;
      const canMove = mode === 'day' || (mode === 'night' && nightStateRef.current.status === 'playing' && !nightStateRef.current.camsOpen);
      if (canMove) {
        let vx = 0;
        let vy = 0;
        const keys = keysRef.current;
        if (keys.has('arrowup') || keys.has('w')) vy -= 1;
        if (keys.has('arrowdown') || keys.has('s')) vy += 1;
        if (keys.has('arrowleft') || (mode === 'day' && keys.has('a'))) vx -= 1;
        if (keys.has('arrowright') || (mode === 'day' && keys.has('d'))) vx += 1;

        if (vx !== 0 || vy !== 0) {
          isPlayerMoving = true;
          const len = Math.hypot(vx, vy);
          const speed = 5.4;
          const nx = playerRef.current.x + (vx / len) * speed * dt;
          const ny = playerRef.current.y + (vy / len) * speed * dt;

          if (Math.abs(vx) >= Math.abs(vy)) {
            playerRef.current.facing = vx < 0 ? 'left' : 'right';
          } else {
            playerRef.current.facing = vy < 0 ? 'up' : 'down';
          }

          const closedDoors = mode === 'night' ? { left: nightStateRef.current.leftDoorClosed, right: nightStateRef.current.rightDoorClosed } : { left: false, right: false };
          if (isInteriorTileWalkable(PIZZARIA, Math.round(nx), Math.round(playerRef.current.y), closedDoors)) {
            playerRef.current.x = nx;
          }
          if (isInteriorTileWalkable(PIZZARIA, Math.round(playerRef.current.x), Math.round(ny), closedDoors)) {
            playerRef.current.y = ny;
          }
          playerRef.current.stepAccum += dt;
          if (playerRef.current.stepAccum > 0.14) {
            playerRef.current.stepAccum = 0;
            playerRef.current.walkStep = playerRef.current.walkStep === 0 ? 1 : 0;
          }
        }
      }

      // 2. Night UCN Simulation
      if (mode === 'night' && nightStateRef.current.status === 'playing') {
        const ns = nightStateRef.current;
        ns.elapsed += dt * 1000;
        const curHour = Math.min(6, Math.floor(ns.elapsed / HOUR_DURATION_MS));
        if (lastHudRef.current.hour !== curHour) {
          lastHudRef.current.hour = curHour;
          setHour(curHour);
        }

        if (curHour >= 6) {
          ns.status = 'victory';
          setNightStatus('victory');
          casualSfx.victory();
          onShiftVictory(nightNumber, ucnTargetScore, ucnRewardQ);
          return;
        }

        // Power, Temperature & Noise
        const secReduction = Math.max(0.55, 1 - (sim.upgrades.securityLevel - 1) * 0.12 - (menteAfiadaActive ? 0.15 : 0));
        let drain = 0.28;
        if (ns.leftDoorClosed) drain += 0.65;
        if (ns.rightDoorClosed) drain += 0.65;
        if (ns.ventClosed) drain += 0.45;
        if (ns.hallLightsOn) drain += 0.35;
        if (ns.camsOpen) drain += 0.45;
        if (ns.fanOn) drain += 0.25;
        if (ns.acOn) drain += 0.55;
        if (ns.silentVentOn) drain += 0.3;
        if (ns.generatorOn) drain -= 0.75; // Recharges power!

        ns.power = Math.max(0, Math.min(100, ns.power - drain * secReduction * dt));
        const nextPowerInt = Math.ceil(ns.power);
        if (lastHudRef.current.power !== nextPowerInt) {
          lastHudRef.current.power = nextPowerInt;
          setPower(nextPowerInt);
        }

        if (ns.power <= 0) {
          setLeftDoorClosed(false);
          setRightDoorClosed(false);
          setVentClosed(false);
          setHallLightsOn(false);
          setCamsOpen(false);
          setFanOn(false);
          setAcOn(false);
          setGeneratorOn(false);
        }

        // Temperature
        let tempDelta = 0.35;
        if (ns.generatorOn) tempDelta += 1.4;
        if (ns.leftDoorClosed || ns.rightDoorClosed) tempDelta += 0.35;
        if (ns.fanOn) tempDelta -= 0.65;
        if (ns.acOn) tempDelta -= 1.45;
        ns.temperature = Math.max(18, Math.min(44, ns.temperature + tempDelta * dt));
        const nextTempInt = Math.round(ns.temperature);
        if (lastHudRef.current.temp !== nextTempInt) {
          lastHudRef.current.temp = nextTempInt;
          setTemperature(nextTempInt);
        }

        // Noise
        let noise = 1;
        if (ns.leftDoorClosed) noise += 1;
        if (ns.rightDoorClosed) noise += 1;
        if (ns.generatorOn) noise += 2;
        if (ns.acOn) noise += 1;
        if (ns.fanOn && !ns.silentVentOn) noise += 1;
        if (ns.silentVentOn) noise = Math.max(1, noise - 2);
        ns.noiseLevel = Math.min(5, noise);
        if (lastHudRef.current.noise !== ns.noiseLevel) {
          lastHudRef.current.noise = ns.noiseLevel;
          setNoiseLevel(ns.noiseLevel);
        }

        // Music Box (Puppet Async)
        const hasPuppet = animsRef.current.some((a) => a.id === 'puppet_async');
        if (hasPuppet) {
          ns.musicBox = Math.max(0, ns.musicBox - dt * 2.9);
          const nextMbInt = Math.round(ns.musicBox);
          if (lastHudRef.current.musicBox !== nextMbInt) {
            lastHudRef.current.musicBox = nextMbInt;
            setMusicBox(nextMbInt);
          }
          if (ns.musicBox <= 0) {
            triggerJumpscare('puppet_async', 'Puppet Async');
          }
        }

        // AI Tick for each active animatronic
        const buffSlow = nervosDeAcoActive ? 0.72 : 1;
        const activeCam = PIZZARIA.rooms?.[ns.selectedCamIdx]?.id ?? '';

        for (const anim of animsRef.current) {
          const def = UCN_ANIMATRONIC_MAP.get(anim.id)!;
          const baseRate = (0.045 + anim.level * 0.011) * buffSlow;

          // Archetype-specific AI!
          if (def.archetype === 'music_box') continue;

          if (def.archetype === 'mask_invader') {
            if (anim.inOfficeTimer > 0) {
              if (ns.maskOn) {
                anim.inOfficeTimer = 0;
              } else {
                anim.inOfficeTimer -= dt;
                if (anim.inOfficeTimer <= 0) triggerJumpscare(anim.id, anim.name);
              }
            } else if (Math.random() < baseRate * dt * 0.7) {
              anim.inOfficeTimer = 3.6;
            }
            continue;
          }

          if (def.archetype === 'flashlight_invader') {
            if (anim.inOfficeTimer > 0) {
              if (ns.flashlightOn) {
                anim.inOfficeTimer = 0;
              } else {
                anim.inOfficeTimer -= dt;
                if (anim.inOfficeTimer <= 0) triggerJumpscare(anim.id, anim.name);
              }
            } else if (Math.random() < baseRate * dt * 0.65) {
              anim.inOfficeTimer = 3.8;
            }
            continue;
          }

          let mult = 1;
          const curCamId = def.route[anim.routeIdx]?.camId;
          if (def.archetype === 'corridor_right' && ns.camsOpen && activeCam === curCamId) mult = 0.2;
          if (def.archetype === 'camera_shy' && ns.camsOpen && activeCam === curCamId) mult = 0.1;
          if (def.archetype === 'thermal_stalker' && ns.temperature > 30) mult = 2.6;
          if (def.archetype === 'noise_stalker' && ns.noiseLevel >= 4) mult = 2.4;
          if (def.archetype === 'sprinter_left') mult = 1.45;
          if ((def.archetype === 'vent_lure' || def.archetype === 'camera_shy') && ns.lureCamId && ns.lureCamId !== 'office') {
            if (anim.routeIdx > 0 && Math.random() < 0.35 * dt) {
              anim.routeIdx = Math.max(0, anim.routeIdx - 1);
            }
          }

          anim.progress += baseRate * mult * dt;
          if (anim.progress >= 1) {
            anim.progress = 0;
            anim.walkStep = anim.walkStep === 0 ? 1 : 0;
            if (anim.routeIdx < def.route.length - 1) {
              anim.routeIdx += 1;
              const nextPt = def.route[anim.routeIdx];
              anim.x = nextPt.x;
              anim.y = nextPt.y;
            } else {
              // At office door / vent!
              const blocked =
                (def.archetype === 'corridor_left' || def.archetype === 'sprinter_left' || def.archetype === 'thermal_stalker')
                  ? ns.leftDoorClosed
                  : (def.archetype === 'corridor_right' || def.archetype === 'noise_stalker' || def.archetype === 'camera_shy')
                    ? ns.rightDoorClosed
                    : ns.ventClosed;

              if (blocked) {
                anim.routeIdx = 0;
                anim.x = def.route[0].x;
                anim.y = def.route[0].y;
                casualSfx.click();
              } else {
                triggerJumpscare(anim.id, anim.name);
              }
            }
          }
        }
      }

      // 3. Render Canvas (Day Show OR Night Survival!)
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.imageSmoothingEnabled = false;
          const animFrame = Math.floor(now / 320) % 3;
          const closedDoors = mode === 'night' ? { left: nightStateRef.current.leftDoorClosed, right: nightStateRef.current.rightDoorClosed } : { left: false, right: false };

          ctx.fillStyle = mode === 'day' ? '#1A1128' : '#05060C';
          ctx.fillRect(0, 0, canvas.width, canvas.height);

          const zoom = 2.1;
          const viewW = canvas.width / zoom;
          const viewH = canvas.height / zoom;
          const camX = Math.max(0, Math.min(PIZZARIA.width * 16 - viewW, playerRef.current.x * 16 + 8 - viewW / 2));
          const camY = Math.max(0, Math.min(PIZZARIA.height * 16 - viewH, playerRef.current.y * 16 + 8 - viewH / 2));

          ctx.save();
          ctx.scale(zoom, zoom);
          ctx.translate(-Math.round(camX), -Math.round(camY));

          // Single blit of pre-rendered static 34x24 Pizzaria background!
          ctx.drawImage(staticPizzariaBg, 0, 0);

          // Redraw only animated / stateful tiles (stage & security doors)
          for (let ty = 0; ty < PIZZARIA.height; ty++) {
            for (let tx = 0; tx < PIZZARIA.width; tx++) {
              const kind = PIZZARIA.grid[ty][tx];
              if (kind === 'stage' || kind === 'security_door_left' || kind === 'security_door_right') {
                drawInteriorTile(
                  ctx,
                  kind,
                  tx * QUIME_TILE_SIZE,
                  ty * QUIME_TILE_SIZE,
                  PIZZARIA.wallColor,
                  animFrame,
                  closedDoors
                );
              }
            }
          }

          if (mode === 'day') {
            // Stage spotlights & animated performing animatronics!
            const track = DAY_STAGE_TRACKS.find((t) => t.id === selectedTrackId) ?? DAY_STAGE_TRACKS[0];
            const beatStep = Math.floor((now * track.bpm) / 30000) % 2 === 0 ? 0 : 1;
            const spotColors = ['rgba(236,72,153,0.22)', 'rgba(56,189,248,0.22)', 'rgba(250,204,21,0.22)'];

            activeStageCast.forEach((id, idx) => {
              const def = UCN_ANIMATRONIC_MAP.get(id)!;
              const sx = 12 + idx * 1.8;
              const sy = 2.4;
              // Stage spotlight cone
              ctx.fillStyle = spotColors[(idx + beatStep) % spotColors.length];
              ctx.beginPath();
              ctx.moveTo(sx * 16 + 8, sy * 16 - 10);
              ctx.lineTo(sx * 16 - 6, sy * 16 + 22);
              ctx.lineTo(sx * 16 + 22, sy * 16 + 22);
              ctx.closePath();
              ctx.fill();

              const sp = getAnimatronicSprite(id, (beatStep + (idx % 2)) % 2 as 0 | 1, true, def.instrument);
              ctx.drawImage(sp, Math.round(sx * 16 - 2), Math.round(sy * 16 - 10));

              // Floating music note
              if ((idx + beatStep) % 2 === 0) {
                const ny = sy * 16 - 14 - Math.abs(Math.sin(now / 260 + idx)) * 4;
                ctx.fillStyle = '#FACC15';
                ctx.font = 'bold 7px monospace';
                ctx.fillText('♪', sx * 16 + 8, ny);
              }
            });

            // Day customers & order bubbles
            for (const c of customersRef.current) {
              const sp = getCharacterSprite(c.avatar, 'up', 0, false, false, false, Math.floor(now / 700) % 2 === 1);
              ctx.drawImage(sp, Math.round(c.tableX * 16 - 4), Math.round(c.tableY * 16 - 10));
              if (c.request) {
                const hop = Math.sin(now / 220) * 1.5;
                ctx.fillStyle = 'rgba(15,23,42,0.92)';
                ctx.fillRect(c.tableX * 16 - 1, c.tableY * 16 - 24 + hop, 18, 12);
                ctx.strokeStyle = c.request === 'pizza' ? '#FB923C' : '#38BDF8';
                ctx.lineWidth = 1;
                ctx.strokeRect(c.tableX * 16 - 1, c.tableY * 16 - 24 + hop, 18, 12);
                ctx.fillStyle = '#FFFFFF';
                ctx.font = 'bold 7px sans-serif';
                ctx.textAlign = 'center';
                ctx.fillText(c.request === 'pizza' ? '🍕' : '🧹', c.tableX * 16 + 8, c.tableY * 16 - 15 + hop);
              }
            }
          } else {
            // Night Animatronics
            for (const anim of animsRef.current) {
              const sp = getAnimatronicSprite(anim.id, anim.walkStep, true);
              ctx.drawImage(sp, Math.round(anim.x * 16 - 2), Math.round(anim.y * 16 - 10));
              if (anim.inOfficeTimer > 0) {
                ctx.fillStyle = 'rgba(239,68,68,0.85)';
                ctx.fillRect(anim.x * 16 - 4, anim.y * 16 - 18, 24, 8);
                ctx.fillStyle = '#FFFFFF';
                ctx.font = 'bold 5px monospace';
                ctx.textAlign = 'center';
                ctx.fillText(anim.id === 'golden_pdo' ? 'MÁSCARA!' : 'LANTERNA!', anim.x * 16 + 8, anim.y * 16 - 12);
              }
            }
          }

          // Player 24x32 sprite
          const p = playerRef.current;
          const pSprite = getCharacterSprite(
            playerAvatar,
            p.facing,
            p.walkStep,
            isPlayerMoving,
            false,
            false,
            !isPlayerMoving && Math.floor(now / 650) % 2 === 1
          );
          ctx.drawImage(pSprite, Math.round(p.x * 16 - 4), Math.round(p.y * 16 - 16));

          if (mode === 'day' && holdingPizzaRef.current) {
            ctx.fillStyle = '#FB923C';
            ctx.font = 'bold 8px sans-serif';
            ctx.fillText('🍕', Math.round(p.x * 16 + 8), Math.round(p.y * 16 - 18));
          }

          // Night directional flashlight & darkness mask
          if (mode === 'night') {
            ctx.fillStyle = nightStateRef.current.hallLightsOn ? 'rgba(4,5,14,0.48)' : 'rgba(2,3,10,0.84)';
            ctx.fillRect(0, 0, PIZZARIA.width * 16, PIZZARIA.height * 16);

            if (nightStateRef.current.flashlightOn && nightStateRef.current.power > 0) {
              ctx.save();
              ctx.globalCompositeOperation = 'lighter';
              const px = p.x * 16 + 8;
              const py = p.y * 16 + 4;
              const grad = ctx.createRadialGradient(px, py, 4, px, py, 64);
              grad.addColorStop(0, 'rgba(254, 240, 138, 0.34)');
              grad.addColorStop(1, 'rgba(254, 240, 138, 0)');
              ctx.fillStyle = grad;
              ctx.beginPath();
              ctx.arc(px, py, 64, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }
          }

          ctx.restore();
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [
    activeStageCast,
    menteAfiadaActive,
    mode,
    nervosDeAcoActive,
    nightNumber,
    onShiftVictory,
    selectedTrackId,
    sim.upgrades.securityLevel,
    staticPizzariaBg,
    ucnRewardQ,
    ucnTargetScore,
    playerAvatar,
  ]);

  const handleBuyAnimatronic = (id: UcnAnimatronicId, priceQ: number, name: string) => {
    if (economy.coins < priceQ) {
      onNotify(`Q$ insuficientes! ${name} custa ${priceQ} Q$.`);
      return;
    }
    onUpdateEconomy((eco) => ({
      ...eco,
      coins: eco.coins - priceQ,
      pizzeriaSim: {
        ...eco.pizzeriaSim!,
        unlockedAnimatronics: Array.from(new Set([...eco.pizzeriaSim!.unlockedAnimatronics, id])),
        ucnLevels: { ...eco.pizzeriaSim!.ucnLevels, [id]: 5 },
      },
    }));
    onNotify(`${name} contratado! Agora ele performa no palco de dia e aparece na UCN!`);
  };

  const handleBuyUpgrade = (key: keyof typeof sim.upgrades, priceQ: number, name: string) => {
    if (economy.coins < priceQ) {
      onNotify(`Q$ insuficientes! ${name} custa ${priceQ} Q$.`);
      return;
    }
    onUpdateEconomy((eco) => {
      const cur = eco.pizzeriaSim!.upgrades;
      return {
        ...eco,
        coins: eco.coins - priceQ,
        pizzeriaSim: {
          ...eco.pizzeriaSim!,
          upgrades: {
            ...cur,
            [key]: key === 'autoStaff' ? true : (cur[key] as number) + 1,
          },
        },
      };
    });
    onNotify(`Upgrade adquirido: ${name}!`);
  };

  const setUcnLevel = (id: string, val: number) => {
    const clamped = Math.max(0, Math.min(20, val));
    onUpdateEconomy((eco) => ({
      ...eco,
      pizzeriaSim: {
        ...eco.pizzeriaSim!,
        ucnLevels: { ...eco.pizzeriaSim!.ucnLevels, [id]: clamped },
      },
    }));
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-950 text-slate-100 select-none">
      {/* Top Bar */}
      <header className="h-12 px-3 bg-slate-950/95 border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          {mode === 'day' ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-400/40 text-xs font-bold text-amber-300">
              <Sun className="w-3.5 h-3.5" />
              <span>Simulador Diurno · Show no Palco</span>
            </span>
          ) : mode === 'ucn_setup' ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-purple-500/20 border border-purple-400/40 text-xs font-bold text-purple-200">
              <Moon className="w-3.5 h-3.5" />
              <span>PHP Extreme · Ultimate Custom Night (0–20)</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-500/20 border border-rose-400/40 text-xs font-bold text-rose-200">
              <Moon className="w-3.5 h-3.5" />
              <span>UCN · 0{hour}:00 AM</span>
            </span>
          )}

          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500/15 border border-amber-400/30 text-xs font-mono font-bold text-amber-300">
            <Coins className="w-3.5 h-3.5" />
            {economy.coins} Q$
          </span>

          {mode === 'day' && (
            <>
              <span className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/5 border border-white/10 text-xs text-amber-300">
                <Star className="w-3.5 h-3.5 fill-amber-400" />
                {sim.reputationStars.toFixed(1)}
              </span>
              <span className="hidden md:inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-orange-500/15 border border-orange-400/30 text-xs text-orange-200">
                <Pizza className="w-3.5 h-3.5" />
                {economy.resources.pizzaSnacks} Pizzas
              </span>
            </>
          )}

          {mode === 'night' && (
            <div className="flex items-center gap-2 text-xs font-mono">
              <span className={`px-2 py-0.5 rounded border ${power <= 20 ? 'border-rose-500 bg-rose-500/20 text-rose-300' : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'}`}>
                ⚡ {power}%
              </span>
              <span className={`px-2 py-0.5 rounded border ${temperature >= 30 ? 'border-orange-500 bg-orange-500/20 text-orange-300' : 'border-sky-500/40 bg-sky-500/15 text-sky-200'}`}>
                <Thermometer className="w-3 h-3 inline mr-0.5" />
                {temperature}°C
              </span>
              <span className={`hidden sm:inline px-2 py-0.5 rounded border ${noiseLevel >= 4 ? 'border-rose-500 bg-rose-500/20 text-rose-300' : 'border-white/15 bg-white/5 text-slate-300'}`}>
                Ruído: {'▮'.repeat(noiseLevel)}{'▯'.repeat(5 - noiseLevel)}
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {mode === 'day' && (
            <>
              <button
                type="button"
                onClick={() => setShowCatalogModal(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-pink-600/25 hover:bg-pink-600/40 border border-pink-400/40 text-xs font-bold text-pink-200 cursor-pointer"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>Catálogo & Upgrades</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('ucn_setup')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-xs font-bold text-white cursor-pointer"
              >
                <Moon className="w-3.5 h-3.5" />
                <span>Iniciar Turno Noturno (UCN)</span>
              </button>
            </>
          )}
          {mode === 'ucn_setup' && (
            <button
              type="button"
              onClick={() => setMode('day')}
              className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold cursor-pointer"
            >
              Voltar ao Dia
            </button>
          )}
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sair</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      {mode === 'ucn_setup' ? (
        <div className="flex-1 overflow-y-auto p-4 max-w-6xl w-full mx-auto space-y-4">
          {/* Presets + Score Summary */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-900 border border-purple-500/30">
            <div className="flex flex-wrap items-center gap-1.5">
              {UCN_PRESETS.map((pr) => (
                <button
                  key={pr.id}
                  type="button"
                  title={pr.desc}
                  onClick={() => {
                    onUpdateEconomy((eco) => {
                      const next: Record<string, number> = {};
                      for (const id of eco.pizzeriaSim!.unlockedAnimatronics) {
                        next[id] = pr.levels[id as UcnAnimatronicId] ?? 0;
                      }
                      return { ...eco, pizzeriaSim: { ...eco.pizzeriaSim!, ucnLevels: next } };
                    });
                  }}
                  className="px-2.5 py-1 rounded-lg bg-purple-500/15 hover:bg-purple-500/30 border border-purple-400/30 text-xs font-semibold text-purple-200 cursor-pointer"
                >
                  {pr.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() =>
                  onUpdateEconomy((eco) => ({
                    ...eco,
                    pizzeriaSim: { ...eco.pizzeriaSim!, ucnLevels: {} },
                  }))
                }
                className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-slate-300 cursor-pointer"
              >
                Zerar Todos
              </button>
            </div>

            <div className="flex items-center gap-3">
              <div className="text-right">
                <div className="text-xs font-bold text-amber-300">
                  Pontuação Alvo: {ucnTargetScore} pts · Prêmio: +{ucnRewardQ} Q$
                </div>
                <div className="text-[11px] text-slate-400">
                  Recorde: {sim.bestUcnScore} pts · {menteAfiadaActive ? '⚡ Mente Afiada (-15% Energia)' : ''} {nervosDeAcoActive ? '🛡️ Nervos de Aço (IA Lenta)' : ''}
                </div>
              </div>
              <button
                type="button"
                onClick={startNightShift}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-lg cursor-pointer"
              >
                <Play className="w-4 h-4" />
                <span>Começar Turno</span>
              </button>
            </div>
          </div>

          {/* 12 Animatronics Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {UCN_ANIMATRONICS.map((def) => {
              const unlocked = sim.unlockedAnimatronics.includes(def.id);
              const lv = sim.ucnLevels[def.id] ?? 0;
              return (
                <div
                  key={def.id}
                  title={`${def.mechanicSummary} — ${def.counterHint}`}
                  className={`p-3 rounded-xl border flex flex-col justify-between gap-2.5 ${
                    !unlocked
                      ? 'border-white/10 bg-slate-900/60 opacity-85'
                      : lv > 0
                        ? 'border-purple-400/60 bg-purple-950/25'
                        : 'border-white/10 bg-slate-900'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className="p-1.5 rounded-xl bg-slate-950 border border-white/10">
                      <AnimatronicCanvasIcon id={def.id} performInstrument={def.instrument} size={42} />
                    </div>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-white truncate">{def.name}</span>
                        {unlocked && (
                          <span className="text-xs font-mono font-bold text-purple-300">Nv. {lv}</span>
                        )}
                      </div>
                      <div className="text-[10px] font-semibold" style={{ color: def.color }}>
                        {def.role}
                      </div>
                      <p className="text-[11px] text-slate-300 leading-snug">{def.mechanicSummary}</p>
                      <p className="text-[10px] text-emerald-300/90">{def.counterHint}</p>
                    </div>
                  </div>

                  {unlocked ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setUcnLevel(def.id, lv - 1)}
                        className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold cursor-pointer"
                      >
                        -
                      </button>
                      <input
                        type="range"
                        min={0}
                        max={20}
                        value={lv}
                        onChange={(e) => setUcnLevel(def.id, Number(e.target.value))}
                        className="flex-1 accent-purple-500 cursor-pointer"
                      />
                      <button
                        type="button"
                        onClick={() => setUcnLevel(def.id, lv + 1)}
                        className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleBuyAnimatronic(def.id, def.unlockPriceQ, def.name)}
                      className="w-full py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>Contratar ({def.unlockPriceQ} Q$)</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="relative flex-1 min-h-0 flex flex-col">
          <canvas
            ref={canvasRef}
            width={960}
            height={540}
            className="w-full h-full object-contain bg-slate-950"
          />

          {/* Day Mode Bottom Controls */}
          {mode === 'day' && (
            <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
              <div className="pointer-events-auto flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-950/90 border border-white/15 text-xs">
                <Music className="w-3.5 h-3.5 text-pink-400" />
                <select
                  value={selectedTrackId}
                  onChange={(e) => setSelectedTrackId(e.target.value)}
                  className="bg-transparent text-xs text-white focus:outline-none cursor-pointer"
                >
                  {DAY_STAGE_TRACKS.map((t) => {
                    const locked = economy.upgrades.musicalPopularity < t.minPopularity;
                    return (
                      <option key={t.id} value={t.id} disabled={locked} className="bg-slate-900">
                        {t.title} {locked ? `(Requer Popularidade ${t.minPopularity})` : ''}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="pointer-events-auto flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleServeOrPickupDay}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 text-xs font-bold shadow-lg cursor-pointer"
                >
                  <Pizza className="w-4 h-4" />
                  <span>{holdingPizza ? 'Servir Mesa (E)' : 'Pegar Pizza na Cozinha / Servir (E)'}</span>
                </button>
                <div className="hidden sm:block px-3 py-2 rounded-xl bg-slate-950/90 border border-white/15 text-xs text-slate-300">
                  Turno: {dayServedCount} atendidos (+{dayEarnedQ} Q$)
                </div>
              </div>
            </div>
          )}

          {/* Night UCN Tactical HUD */}
          {mode === 'night' && nightStatus === 'playing' && (
            <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-center gap-1.5">
              <button
                type="button"
                onClick={() => setLeftDoorClosed((v) => !v)}
                className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                  leftDoorClosed ? 'bg-rose-600 border-rose-400 text-white' : 'bg-slate-900/90 border-white/15 text-slate-200'
                }`}
              >
                <DoorClosed className="w-3.5 h-3.5" />
                <span>Porta E (Q)</span>
              </button>
              <button
                type="button"
                onClick={() => setRightDoorClosed((v) => !v)}
                className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                  rightDoorClosed ? 'bg-rose-600 border-rose-400 text-white' : 'bg-slate-900/90 border-white/15 text-slate-200'
                }`}
              >
                <DoorClosed className="w-3.5 h-3.5" />
                <span>Porta D (E)</span>
              </button>
              <button
                type="button"
                onClick={() => setVentClosed((v) => !v)}
                className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                  ventClosed ? 'bg-amber-600 border-amber-400 text-white' : 'bg-slate-900/90 border-white/15 text-slate-200'
                }`}
              >
                <Wind className="w-3.5 h-3.5" />
                <span>Duto (V)</span>
              </button>
              <button
                type="button"
                onClick={() => setMaskOn((v) => !v)}
                className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                  maskOn ? 'bg-yellow-500 border-yellow-300 text-slate-950' : 'bg-slate-900/90 border-white/15 text-slate-200'
                }`}
              >
                <Shield className="w-3.5 h-3.5" />
                <span>Máscara (M)</span>
              </button>
              <button
                type="button"
                onClick={() => setFlashlightOn((v) => !v)}
                className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                  flashlightOn ? 'bg-amber-400/25 border-amber-400 text-amber-200' : 'bg-slate-900/90 border-white/15 text-slate-400'
                }`}
              >
                <Flashlight className="w-3.5 h-3.5" />
                <span>Lanterna (F)</span>
              </button>
              <button
                type="button"
                onClick={() => setCamsOpen((v) => !v)}
                className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                  camsOpen ? 'bg-emerald-600 border-emerald-400 text-white' : 'bg-slate-900/90 border-white/15 text-slate-200'
                }`}
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Câmeras (C)</span>
              </button>
              <button
                type="button"
                onClick={() => setFanOn((v) => !v)}
                className={`px-2 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                  fanOn ? 'bg-sky-500/25 border-sky-400 text-sky-200' : 'bg-slate-900/90 border-white/15 text-slate-400'
                }`}
              >
                <Fan className="w-3.5 h-3.5 inline mr-1" />1
              </button>
              <button
                type="button"
                onClick={() => setAcOn((v) => !v)}
                className={`px-2 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                  acOn ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200' : 'bg-slate-900/90 border-white/15 text-slate-400'
                }`}
              >
                AC 2
              </button>
              <button
                type="button"
                onClick={() => setSilentVentOn((v) => !v)}
                className={`px-2 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                  silentVentOn ? 'bg-indigo-500/25 border-indigo-400 text-indigo-200' : 'bg-slate-900/90 border-white/15 text-slate-400'
                }`}
              >
                <VolumeX className="w-3.5 h-3.5 inline mr-1" />3
              </button>
              <button
                type="button"
                onClick={() => setGeneratorOn((v) => !v)}
                className={`px-2 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                  generatorOn ? 'bg-amber-500/25 border-amber-400 text-amber-200' : 'bg-slate-900/90 border-white/15 text-slate-400'
                }`}
              >
                <BatteryCharging className="w-3.5 h-3.5 inline mr-1" />4
              </button>
            </div>
          )}

          {/* Camera Monitor Overlay */}
          {mode === 'night' && camsOpen && nightStatus === 'playing' && (
            <div className="absolute inset-4 rounded-2xl bg-slate-950/95 border-2 border-emerald-500/60 p-4 flex flex-col justify-between z-20">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-emerald-300">
                  <Camera className="w-4 h-4" />
                  <span>MONITOR DE CÂMERAS & RADAR DO DUTO</span>
                </div>
                <button
                  type="button"
                  onClick={() => setCamsOpen(false)}
                  className="px-2.5 py-1 rounded-lg bg-white/10 text-xs font-bold cursor-pointer"
                >
                  Fechar (C)
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 my-3">
                {(PIZZARIA.rooms ?? []).slice(0, 6).map((room, idx) => {
                  const inRoom = animsRef.current.filter(
                    (a) => UCN_ANIMATRONIC_MAP.get(a.id)?.route[a.routeIdx]?.camId === room.id
                  );
                  const active = selectedCamIdx === idx;
                  return (
                    <button
                      key={room.id}
                      type="button"
                      onClick={() => setSelectedCamIdx(idx)}
                      className={`p-3 rounded-xl border text-left cursor-pointer ${
                        active ? 'border-emerald-400 bg-emerald-500/15' : 'border-white/15 bg-slate-900'
                      }`}
                    >
                      <div className="text-xs font-bold text-white">{room.name}</div>
                      <div className="text-[11px] text-emerald-300 mt-1">
                        {inRoom.length === 0 ? 'Vazio' : inRoom.map((a) => a.name).join(', ')}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const roomId = PIZZARIA.rooms?.[selectedCamIdx]?.id ?? 'cam_dining';
                      setLureCamId(roomId);
                      casualSfx.click();
                      onNotify(`Isca Sonora tocada em ${PIZZARIA.rooms?.[selectedCamIdx]?.name}!`);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-xs font-bold text-white cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>Tocar Isca Sonora nesta Câmera</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      nightStateRef.current.musicBox = Math.min(100, nightStateRef.current.musicBox + 35);
                      setMusicBox(Math.round(nightStateRef.current.musicBox));
                      casualSfx.click();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white cursor-pointer"
                  >
                    <Music className="w-3.5 h-3.5" />
                    <span>Dar Corda Caixa ({musicBox}%)</span>
                  </button>
                </div>

                <div className="text-xs font-mono text-amber-300">
                  Duto: {animsRef.current.filter((a) => {
                    const arch = UCN_ANIMATRONIC_MAP.get(a.id)?.archetype;
                    return (arch === 'vent_crawler' || arch === 'vent_lure') && a.routeIdx >= 1;
                  }).map((a) => a.name).join(', ') || 'Limpo'}
                </div>
              </div>
            </div>
          )}

          {/* Jumpscare / Game Over / Victory Overlays */}
          {mode === 'night' && nightStatus === 'jumpscare' && (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-rose-950/90 animate-pulse">
              <AnimatronicCanvasIcon id={killerId} size={130} />
              <div className="text-2xl font-black text-rose-200 mt-3">{killerName.toUpperCase()}!</div>
            </div>
          )}

          {mode === 'night' && nightStatus === 'gameover' && (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/90 p-6 text-center space-y-4">
              <ShieldAlert className="w-12 h-12 text-rose-500" />
              <h2 className="text-xl font-black text-white">Turno Encerrado por {killerName}</h2>
              <p className="text-xs text-slate-300 max-w-sm">
                Ajuste as dificuldades na UCN ou cheque as dicas de cada animatrônico para sobreviver até as 06:00 AM.
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={startNightShift}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-bold text-white cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Tentar Novamente</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMode('day')}
                  className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold cursor-pointer"
                >
                  Voltar ao Dia
                </button>
              </div>
            </div>
          )}

          {mode === 'night' && nightStatus === 'victory' && (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-slate-950/95 p-6 text-center space-y-4">
              <Award className="w-14 h-14 text-amber-400" />
              <h2 className="text-2xl font-black text-amber-300">06:00 AM — TURNO VENCIDO!</h2>
              <p className="text-sm text-slate-200">
                Pontuação UCN: <strong>{ucnTargetScore} pts</strong> · Recompensa: <strong className="text-amber-300">+{ucnRewardQ} Q$</strong> e <strong>+2 Pizzas Especiais</strong>!
              </p>
              <button
                type="button"
                onClick={() => setMode('day')}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer"
              >
                <Sun className="w-4 h-4" />
                <span>Voltar ao Simulador Diurno</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Pizzeria Upgrades & Catalog Modal */}
      {showCatalogModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3">
          <div className="w-full max-w-xl rounded-2xl border border-white/15 bg-slate-900 shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-slate-950">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <Sparkles className="w-4 h-4 text-pink-400" />
                <span>Catálogo & Upgrades da Pizzaria</span>
              </div>
              <button
                type="button"
                onClick={() => setShowCatalogModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-2.5 overflow-y-auto">
              {PIZZERIA_UPGRADES_CATALOG.map((up) => {
                const curLv = up.key === 'autoStaff' ? (sim.upgrades.autoStaff ? 1 : 0) : (sim.upgrades[up.key] as number);
                const maxed = curLv >= up.maxLevel;
                const price = up.basePriceQ + curLv * up.stepPriceQ;
                return (
                  <div
                    key={up.key}
                    className="p-3 rounded-xl border border-white/10 bg-slate-950 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-xs font-bold text-white">
                        {up.name}{' '}
                        <span className="text-[10px] font-mono text-amber-300">
                          (Nível {curLv}/{up.maxLevel})
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400">{up.desc}</div>
                    </div>
                    <button
                      type="button"
                      disabled={maxed}
                      onClick={() => handleBuyUpgrade(up.key, price, up.name)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 ${
                        maxed
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                          : 'bg-pink-600 hover:bg-pink-500 text-white cursor-pointer'
                      }`}
                    >
                      {maxed ? 'Máximo' : `${price} Q$`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
