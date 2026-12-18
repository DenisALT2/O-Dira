import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Heart,
  Package,
  RotateCcw,
  Shield,
  ShieldCheck,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import type { QuimeAvatarConfig } from '../../../../core/types/vault';
import { KANTO_151 } from '../../../../core/data/kanto151';
import { KantoSpriteRenderer } from './KantoSpriteRenderer';

export interface SoulWorldEncounter {
  id: string;
  name: string;
  subtitle: string;
  hp: number;
  accentColor: string;
}

export interface SoulHeroInput {
  id: string;
  name: string;
  speciesId: string;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  typeColor?: string;
}

export interface SoulEnemyInput {
  id: string;
  name: string;
  title?: string;
  maxHp: number;
  color: string;
  speciesId?: string;
  emoji?: string;
  patterns?: AttackPattern[];
}

export interface SoulBattleGamePanelProps {
  wins: number;
  onWin: (mode: 'pacifist' | 'fighter', bossName: string) => void;
  onDefeat?: () => void;
  onNotify?: (msg: string) => void;
  playerAvatar?: QuimeAvatarConfig;
  heroParty?: SoulHeroInput[];
  customEnemies?: SoulEnemyInput[];
  worldEncounter?: SoulWorldEncounter;
  onExit?: () => void;
}

type AttackPattern = 'bones' | 'spears' | 'soundwaves' | 'lasers' | 'stars' | 'void_rings';
type Phase = 'hero_select' | 'fight_bar' | 'act_menu' | 'skill_menu' | 'item_menu' | 'enemy_dodge' | 'victory' | 'defeat';

interface HeroState {
  id: string;
  name: string;
  speciesId: string;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  color: string;
  defending: boolean;
}

interface EnemyState {
  id: string;
  name: string;
  title: string;
  hp: number;
  maxHp: number;
  mercy: number;
  color: string;
  speciesId?: string;
  emoji: string;
  patterns: AttackPattern[];
  spared: boolean;
}

interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  kind: AttackPattern;
  age: number;
  maxAge: number;
  grazed?: boolean;
}

interface GrazeSpark {
  x: number;
  y: number;
  life: number;
}

interface EncounterPreset {
  id: string;
  label: string;
  enemies: SoulEnemyInput[];
}

const SPECIES_MAP = new Map(KANTO_151.map((s) => [s.id, s]));

const HERO_COLORS = ['#38BDF8', '#EC4899', '#FACC15'] as const;

const DEFAULT_HEROES: SoulHeroInput[] = [
  { id: 'h1', name: 'Pikachu', speciesId: 'pikachu', hp: 85, maxHp: 85, atk: 24, def: 12, typeColor: '#FACC15' },
  { id: 'h2', name: 'Bulbasaur', speciesId: 'bulbasaur', hp: 95, maxHp: 95, atk: 20, def: 16, typeColor: '#4ADE80' },
  { id: 'h3', name: 'Charmander', speciesId: 'charmander', hp: 82, maxHp: 82, atk: 26, def: 11, typeColor: '#FB923C' },
];

const BUILTIN_ENCOUNTERS: EncounterPreset[] = [
  {
    id: 'ossuary',
    label: 'Guardião Ossuário & Sentinelas',
    enemies: [
      { id: 'sk1', name: 'Caveirinha A', title: 'Escudeiro', maxHp: 65, color: '#94A3B8', emoji: '🦴', patterns: ['bones'] },
      { id: 'ossuary', name: 'Guardião Ossuário', title: 'Sentinela das Catacumbas', maxHp: 130, color: '#38BDF8', emoji: '💀', patterns: ['bones', 'soundwaves'] },
      { id: 'sk2', name: 'Caveirinha B', title: 'Arqueiro', maxHp: 65, color: '#94A3B8', emoji: '🦴', patterns: ['spears'] },
    ],
  },
  {
    id: 'valkyrie',
    label: 'Valquíria & Guarda Astral',
    enemies: [
      { id: 'vg1', name: 'Lança Prata', title: 'Vanguarda', maxHp: 80, color: '#FBBF24', emoji: '🗡️', patterns: ['spears'] },
      { id: 'valkyrie', name: 'Valquíria Astral', title: 'Capitã da Guarda', maxHp: 160, color: '#F59E0B', emoji: '🛡️', patterns: ['spears', 'lasers', 'stars'] },
    ],
  },
  {
    id: 'abyss_symphony',
    label: 'Sinfonia do Abismo',
    enemies: [
      { id: 'note1', name: 'Eco Dissonante', title: 'Coro', maxHp: 75, color: '#C084FC', emoji: '🎵', patterns: ['soundwaves'] },
      { id: 'abyss', name: 'Maestro do Abismo', title: 'Regente Sombrio', maxHp: 185, color: '#A855F7', emoji: '🎭', patterns: ['soundwaves', 'void_rings', 'lasers'] },
      { id: 'note2', name: 'Eco Rítmico', title: 'Coro', maxHp: 75, color: '#EC4899', emoji: '🎶', patterns: ['stars'] },
    ],
  },
];

function drawPixelHeart(ctx: CanvasRenderingContext2D, cx: number, cy: number, color: string, size = 12) {
  const s = size / 8;
  ctx.fillStyle = color;
  const rows = [
    [0, 1, 1, 0, 0, 1, 1, 0],
    [1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1],
    [0, 1, 1, 1, 1, 1, 1, 0],
    [0, 0, 1, 1, 1, 1, 0, 0],
    [0, 0, 0, 1, 1, 0, 0, 0],
  ];
  const ox = cx - size / 2;
  const oy = cy - (rows.length * s) / 2;
  for (let r = 0; r < rows.length; r++) {
    for (let c = 0; c < rows[r].length; c++) {
      if (rows[r][c]) {
        ctx.fillRect(Math.round(ox + c * s), Math.round(oy + r * s), Math.ceil(s), Math.ceil(s));
      }
    }
  }
}

export function SoulBattleGamePanel({
  wins,
  onWin,
  onDefeat,
  onNotify,
  heroParty,
  customEnemies,
  worldEncounter,
  onExit,
}: SoulBattleGamePanelProps) {
  const [encounterIdx, setEncounterIdx] = useState(0);
  const [muted, setMuted] = useState(false);

  const initialEnemies: EnemyState[] = useMemo(() => {
    const src: SoulEnemyInput[] = customEnemies && customEnemies.length > 0
      ? customEnemies
      : worldEncounter
        ? [
            { id: `${worldEncounter.id}_g1`, name: 'Sombra Eco', title: 'Guardião', maxHp: Math.round(worldEncounter.hp * 0.55), color: '#94A3B8', emoji: '👻', patterns: ['stars', 'soundwaves'] },
            { id: worldEncounter.id, name: worldEncounter.name, title: worldEncounter.subtitle, maxHp: worldEncounter.hp, color: worldEncounter.accentColor, emoji: '⚔️', patterns: ['bones', 'spears', 'void_rings', 'lasers'] },
          ]
        : BUILTIN_ENCOUNTERS[encounterIdx].enemies;

    return src.map((e) => ({
      id: e.id,
      name: e.name,
      title: e.title ?? 'Inimigo Astral',
      hp: e.maxHp,
      maxHp: e.maxHp,
      mercy: 0,
      color: e.color,
      speciesId: e.speciesId,
      emoji: e.emoji ?? '✦',
      patterns: e.patterns ?? ['stars', 'spears', 'void_rings'],
      spared: false,
    }));
  }, [customEnemies, encounterIdx, worldEncounter]);

  const initialHeroes: HeroState[] = useMemo(() => {
    const src = heroParty && heroParty.length > 0 ? heroParty.slice(0, 3) : DEFAULT_HEROES;
    return src.map((h, i) => ({
      id: h.id,
      name: h.name,
      speciesId: h.speciesId,
      hp: Math.max(1, h.hp),
      maxHp: Math.max(1, h.maxHp),
      atk: h.atk,
      def: h.def,
      color: h.typeColor ?? HERO_COLORS[i % HERO_COLORS.length],
      defending: false,
    }));
  }, [heroParty]);

  const [heroes, setHeroes] = useState<HeroState[]>(initialHeroes);
  const [enemies, setEnemies] = useState<EnemyState[]>(initialEnemies);
  const [activeHeroIdx, setActiveHeroIdx] = useState(0);
  const [targetEnemyIdx, setTargetEnemyIdx] = useState(0);
  const [tp, setTp] = useState(20); // Tension Points 0-100
  const [phase, setPhase] = useState<Phase>('hero_select');
  const [items, setItems] = useState({ pizza: 2, potion: 3 });
  const [log, setLog] = useState('Um grupo hostil bloqueia o caminho! Comande seus 3 heróis.');
  const [dodgeTimer, setDodgeTimer] = useState(0);
  const [barCursor, setBarCursor] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const soulRef = useRef({ x: 220, y: 120, invuln: 0 });
  const trailRef = useRef<Array<{ x: number; y: number }>>([]);
  const sparksRef = useRef<GrazeSpark[]>([]);
  const keysRef = useRef<Set<string>>(new Set());
  const bulletsRef = useRef<Bullet[]>([]);
  const heroesRef = useRef(heroes);
  const enemiesRef = useRef(enemies);
  const tpRef = useRef(tp);

  useEffect(() => {
    heroesRef.current = heroes;
  }, [heroes]);
  useEffect(() => {
    enemiesRef.current = enemies;
  }, [enemies]);
  useEffect(() => {
    tpRef.current = tp;
  }, [tp]);

  const playTone = useCallback(
    (freq: number, dur = 0.08, type: OscillatorType = 'square') => {
      if (muted) return;
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.value = freq;
        gain.gain.value = 0.06;
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + dur);
        osc.onended = () => void ctx.close();
      } catch {
        // ignore audio errors
      }
    },
    [muted]
  );

  const resetBattle = useCallback(() => {
    setHeroes(initialHeroes);
    setEnemies(initialEnemies);
    setActiveHeroIdx(0);
    setTargetEnemyIdx(0);
    setTp(20);
    setItems({ pizza: 2, potion: 3 });
    setPhase('hero_select');
    setLog('Encontro iniciado! Escolha a ação de cada herói.');
  }, [initialEnemies, initialHeroes]);

  // Ensure targetEnemyIdx points to an active enemy
  useEffect(() => {
    const aliveIdx = enemies.findIndex((e) => e.hp > 0 && !e.spared);
    if (aliveIdx >= 0 && (enemies[targetEnemyIdx]?.hp <= 0 || enemies[targetEnemyIdx]?.spared)) {
      setTargetEnemyIdx(aliveIdx);
    }
  }, [enemies, targetEnemyIdx]);

  const checkWinOrAdvanceTurn = useCallback(
    (nextEnemies: EnemyState[], modeUsed: 'fighter' | 'pacifist', msgPrefix: string) => {
      const remaining = nextEnemies.some((e) => e.hp > 0 && !e.spared);
      if (!remaining) {
        setPhase('victory');
        setLog(`${msgPrefix} Todos os inimigos foram vencidos!`);
        playTone(660, 0.2, 'triangle');
        onWin(modeUsed, nextEnemies[0]?.name ?? 'Inimigos');
        return;
      }

      // Advance to next alive hero, or start enemy bullet-hell!
      const curHeroes = heroesRef.current;
      let nextH = -1;
      for (let i = activeHeroIdx + 1; i < curHeroes.length; i++) {
        if (curHeroes[i].hp > 0) {
          nextH = i;
          break;
        }
      }
      if (nextH >= 0) {
        setActiveHeroIdx(nextH);
        setPhase('hero_select');
        setLog(`${msgPrefix} Agora comande ${curHeroes[nextH].name}!`);
      } else {
        setActiveHeroIdx(0);
        setPhase('enemy_dodge');
        setDodgeTimer(5.8);
        bulletsRef.current = [];
        sparksRef.current = [];
        soulRef.current = { x: 220, y: 120, invuln: 0 };
        setLog(`${msgPrefix} Desvie dos ataques com WASD / Setas!`);
      }
    },
    [activeHeroIdx, onWin, playTone]
  );

  // Fight bar animation
  useEffect(() => {
    if (phase !== 'fight_bar') return;
    let cursor = 0;
    let dir = 1;
    const id = window.setInterval(() => {
      cursor += dir * 3.8;
      if (cursor >= 100) {
        cursor = 100;
        dir = -1;
      } else if (cursor <= 0) {
        cursor = 0;
        dir = 1;
      }
      setBarCursor(cursor);
    }, 16);
    return () => window.clearInterval(id);
  }, [phase]);

  const executeFightStrike = () => {
    const hero = heroes[activeHeroIdx] ?? heroes[0];
    const distFromCenter = Math.abs(barCursor - 50) / 50;
    const mult = Math.max(0.45, 1.45 - distFromCenter);
    const dmg = Math.max(10, Math.round((hero.atk * 1.15) * mult));
    const isCrit = distFromCenter < 0.14;
    playTone(isCrit ? 520 : 340, 0.1, 'sawtooth');

    setTp((t) => Math.min(100, t + (isCrit ? 14 : 8)));
    const nextEnemies = enemies.map((e, idx) =>
      idx === targetEnemyIdx ? { ...e, hp: Math.max(0, e.hp - dmg) } : e
    );
    setEnemies(nextEnemies);
    checkWinOrAdvanceTurn(
      nextEnemies,
      'fighter',
      `${hero.name} atacou ${enemies[targetEnemyIdx]?.name} (-${dmg} HP${isCrit ? ' CRÍTICO!' : ''})!`
    );
  };

  const handleHeroDefend = () => {
    const hero = heroes[activeHeroIdx];
    const nextHeroes = heroes.map((h, i) => (i === activeHeroIdx ? { ...h, defending: true } : h));
    setHeroes(nextHeroes);
    heroesRef.current = nextHeroes;
    setTp((t) => Math.min(100, t + 16));
    playTone(440, 0.08, 'sine');
    checkWinOrAdvanceTurn(enemies, 'pacifist', `${hero.name} defendeu (+16% TP)!`);
  };

  const handleHeroAct = (mercyGain: number, text: string) => {
    const hero = heroes[activeHeroIdx];
    setTp((t) => Math.min(100, t + 10));
    const nextEnemies = enemies.map((e, idx) =>
      idx === targetEnemyIdx ? { ...e, mercy: Math.min(100, e.mercy + mercyGain) } : e
    );
    setEnemies(nextEnemies);
    playTone(580, 0.1, 'triangle');
    checkWinOrAdvanceTurn(nextEnemies, 'pacifist', `${hero.name}: ${text}`);
  };

  const handleHeroSpare = () => {
    const target = enemies[targetEnemyIdx];
    if (!target || target.mercy < 100) {
      onNotify?.('A barra de Poupar precisa estar em 100%!');
      return;
    }
    const nextEnemies = enemies.map((e, idx) =>
      idx === targetEnemyIdx ? { ...e, spared: true } : e
    );
    setEnemies(nextEnemies);
    playTone(680, 0.12, 'triangle');
    checkWinOrAdvanceTurn(nextEnemies, 'pacifist', `${target.name} foi poupado!`);
  };

  const handleSkill = (skill: 'burst' | 'heal_all' | 'pacify_all') => {
    const hero = heroes[activeHeroIdx];
    if (skill === 'burst') {
      if (tp < 32) return;
      setTp((t) => t - 32);
      const dmg = Math.round(hero.atk * 2.1);
      const nextEnemies = enemies.map((e, idx) =>
        idx === targetEnemyIdx ? { ...e, hp: Math.max(0, e.hp - dmg) } : e
      );
      setEnemies(nextEnemies);
      playTone(620, 0.15, 'sawtooth');
      checkWinOrAdvanceTurn(nextEnemies, 'fighter', `${hero.name} usou Rude Buster (-${dmg} HP)!`);
    } else if (skill === 'heal_all') {
      if (tp < 35) return;
      setTp((t) => t - 35);
      const nextHeroes = heroes.map((h) => ({
        ...h,
        hp: h.hp > 0 ? Math.min(h.maxHp, h.hp + 28) : Math.round(h.maxHp * 0.35),
      }));
      setHeroes(nextHeroes);
      heroesRef.current = nextHeroes;
      playTone(720, 0.15, 'sine');
      checkWinOrAdvanceTurn(enemies, 'pacifist', `${hero.name} usou Oração em Grupo (+28 HP a todos)!`);
    } else {
      if (tp < 25) return;
      setTp((t) => t - 25);
      const nextEnemies = enemies.map((e) =>
        e.hp > 0 && !e.spared ? { ...e, mercy: Math.min(100, e.mercy + 35) } : e
      );
      setEnemies(nextEnemies);
      playTone(540, 0.14, 'triangle');
      checkWinOrAdvanceTurn(nextEnemies, 'pacifist', `${hero.name} usou Canção Serena (+35% Mercy em todos)!`);
    }
  };

  const handleUseItem = (kind: 'pizza' | 'potion') => {
    if (items[kind] <= 0) return;
    const healAmt = kind === 'pizza' ? 45 : 28;
    setItems((prev) => ({ ...prev, [kind]: prev[kind] - 1 }));
    const nextHeroes = heroes.map((h, i) =>
      i === activeHeroIdx ? { ...h, hp: Math.min(h.maxHp, h.hp + healAmt) } : h
    );
    setHeroes(nextHeroes);
    heroesRef.current = nextHeroes;
    playTone(620, 0.1, 'sine');
    checkWinOrAdvanceTurn(
      enemies,
      'pacifist',
      `${heroes[activeHeroIdx].name} usou ${kind === 'pizza' ? 'Pizza' : 'Poção'} (+${healAmt} HP)!`
    );
  };

  // Keyboard listeners for bullet-hell & Fight bar Space
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      keysRef.current.add(e.key.toLowerCase());
      if (phase === 'fight_bar' && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault();
        executeFightStrike();
      }
    };
    const up = (e: KeyboardEvent) => keysRef.current.delete(e.key.toLowerCase());
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  });

  // Main 60fps Deltarune Bullet-Hell + Astral Stage Canvas Loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let spawnAccum = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const W = canvas.width;
          const H = canvas.height;

          // Deltarune animated astral grid background
          ctx.fillStyle = '#070412';
          ctx.fillRect(0, 0, W, H);

          const gridOffset = (now / 45) % 28;
          ctx.strokeStyle = 'rgba(168, 85, 247, 0.16)';
          ctx.lineWidth = 1;
          for (let gx = -28; gx < W + 28; gx += 28) {
            ctx.beginPath();
            ctx.moveTo(gx + gridOffset, 0);
            ctx.lineTo(gx + gridOffset, H);
            ctx.stroke();
          }
          for (let gy = -28; gy < H + 28; gy += 28) {
            ctx.beginPath();
            ctx.moveTo(0, gy + gridOffset);
            ctx.lineTo(W, gy + gridOffset);
            ctx.stroke();
          }

          // Bullet-hell box
          const boxX = 95;
          const boxY = 20;
          const boxW = 250;
          const boxH = 175;
          ctx.fillStyle = 'rgba(5, 3, 14, 0.92)';
          ctx.fillRect(boxX, boxY, boxW, boxH);
          ctx.strokeStyle = phase === 'enemy_dodge' ? '#F8FAFC' : '#6366F1';
          ctx.lineWidth = 3;
          ctx.strokeRect(boxX, boxY, boxW, boxH);

          if (phase === 'enemy_dodge') {
            // Soul movement
            const spd = 165;
            let vx = 0;
            let vy = 0;
            const k = keysRef.current;
            if (k.has('arrowup') || k.has('w')) vy -= 1;
            if (k.has('arrowdown') || k.has('s')) vy += 1;
            if (k.has('arrowleft') || k.has('a')) vx -= 1;
            if (k.has('arrowright') || k.has('d')) vx += 1;
            if (vx !== 0 || vy !== 0) {
              const len = Math.hypot(vx, vy);
              soulRef.current.x = Math.max(boxX + 10, Math.min(boxX + boxW - 10, soulRef.current.x + (vx / len) * spd * dt));
              soulRef.current.y = Math.max(boxY + 10, Math.min(boxY + boxH - 10, soulRef.current.y + (vy / len) * spd * dt));
            }
            if (soulRef.current.invuln > 0) soulRef.current.invuln -= dt;

            // Trail
            trailRef.current.unshift({ x: soulRef.current.x, y: soulRef.current.y });
            if (trailRef.current.length > 7) trailRef.current.pop();
            trailRef.current.forEach((pt, idx) => {
              ctx.globalAlpha = (1 - idx / 7) * 0.35;
              drawPixelHeart(ctx, pt.x, pt.y, '#F43F5E', 10);
            });
            ctx.globalAlpha = 1;

            // Spawn patterns from active enemies
            spawnAccum += dt;
            if (spawnAccum >= 0.34) {
              spawnAccum = 0;
              const activeEn = enemiesRef.current.filter((e) => e.hp > 0 && !e.spared);
              const picker = activeEn[Math.floor(Math.random() * Math.max(1, activeEn.length))];
              const pat = picker?.patterns[Math.floor(Math.random() * picker.patterns.length)] ?? 'stars';

              if (pat === 'stars' || pat === 'soundwaves') {
                const sx = boxX + 16 + Math.random() * (boxW - 32);
                bulletsRef.current.push({
                  x: sx,
                  y: boxY + 4,
                  vx: (Math.random() - 0.5) * 48,
                  vy: 95 + Math.random() * 45,
                  w: 8,
                  h: 8,
                  kind: pat,
                  age: 0,
                  maxAge: 3.5,
                });
              } else if (pat === 'void_rings') {
                for (let a = 0; a < 6; a++) {
                  const ang = (a / 6) * Math.PI * 2 + now / 500;
                  bulletsRef.current.push({
                    x: boxX + boxW / 2,
                    y: boxY + 26,
                    vx: Math.cos(ang) * 85,
                    vy: Math.sin(ang) * 85,
                    w: 7,
                    h: 7,
                    kind: 'void_rings',
                    age: 0,
                    maxAge: 3.2,
                  });
                }
              } else {
                const fromLeft = Math.random() < 0.5;
                const sy = boxY + 18 + Math.random() * (boxH - 36);
                bulletsRef.current.push({
                  x: fromLeft ? boxX + 4 : boxX + boxW - 12,
                  y: sy,
                  vx: fromLeft ? 135 : -135,
                  vy: 0,
                  w: 14,
                  h: 6,
                  kind: pat,
                  age: 0,
                  maxAge: 3.2,
                });
              }
            }

            // Update & draw bullets + Graze + Hit
            const nextBullets: Bullet[] = [];
            for (const b of bulletsRef.current) {
              b.age += dt;
              b.x += b.vx * dt;
              b.y += b.vy * dt;
              if (b.age > b.maxAge || b.x < boxX - 20 || b.x > boxX + boxW + 20 || b.y < boxY - 20 || b.y > boxY + boxH + 20) {
                continue;
              }
              nextBullets.push(b);

              ctx.fillStyle = b.kind === 'void_rings' ? '#C084FC' : b.kind === 'stars' ? '#FACC15' : '#F8FAFC';
              ctx.fillRect(Math.round(b.x), Math.round(b.y), b.w, b.h);

              const dist = Math.hypot(soulRef.current.x - (b.x + b.w / 2), soulRef.current.y - (b.y + b.h / 2));
              if (dist < 9 && soulRef.current.invuln <= 0) {
                soulRef.current.invuln = 0.75;
                playTone(150, 0.14, 'sawtooth');
                const alive = heroesRef.current.filter((h) => h.hp > 0);
                const victim = alive[Math.floor(Math.random() * alive.length)];
                if (victim) {
                  const dmg = victim.defending ? 6 : 13;
                  const updated = heroesRef.current.map((h) =>
                    h.id === victim.id ? { ...h, hp: Math.max(0, h.hp - dmg) } : h
                  );
                  heroesRef.current = updated;
                  setHeroes(updated);
                  if (updated.every((h) => h.hp <= 0)) {
                    setPhase('defeat');
                    setLog('Todos os heróis caíram...');
                    onDefeat?.();
                  }
                }
              } else if (dist < 22 && !b.grazed) {
                b.grazed = true;
                setTp((t) => Math.min(100, t + 3));
                sparksRef.current.push({ x: soulRef.current.x, y: soulRef.current.y, life: 0.35 });
                playTone(880, 0.04, 'sine');
              }
            }
            bulletsRef.current = nextBullets;

            // Graze sparks
            sparksRef.current = sparksRef.current.filter((s) => {
              s.life -= dt;
              if (s.life <= 0) return false;
              ctx.strokeStyle = `rgba(250, 204, 21, ${s.life * 2.5})`;
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.arc(s.x, s.y, (0.35 - s.life) * 45 + 6, 0, Math.PI * 2);
              ctx.stroke();
              return true;
            });

            // Draw Soul Heart
            if (soulRef.current.invuln <= 0 || Math.floor(now / 70) % 2 === 0) {
              drawPixelHeart(ctx, soulRef.current.x, soulRef.current.y, '#EF4444', 12);
            }
          } else {
            // Idle soul heart in center
            drawPixelHeart(ctx, boxX + boxW / 2, boxY + boxH / 2, '#EF4444', 14);
          }
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [onDefeat, phase, playTone]);

  // Dodge phase countdown
  useEffect(() => {
    if (phase !== 'enemy_dodge') return;
    const id = window.setInterval(() => {
      setDodgeTimer((t) => {
        if (t <= 0.1) {
          const resetDef = heroesRef.current.map((h) => ({ ...h, defending: false }));
          setHeroes(resetDef);
          heroesRef.current = resetDef;
          const firstAlive = Math.max(0, resetDef.findIndex((h) => h.hp > 0));
          setActiveHeroIdx(firstAlive);
          setPhase('hero_select');
          setLog(`Turno livre! Comande ${resetDef[firstAlive]?.name ?? 'seu time'}.`);
          return 0;
        }
        return Number((t - 0.1).toFixed(1));
      });
    }, 100);
    return () => window.clearInterval(id);
  }, [phase]);

  const activeHero = heroes[activeHeroIdx] ?? heroes[0];
  const targetEnemy = enemies[targetEnemyIdx] ?? enemies[0];

  return (
    <div className="h-full w-full flex flex-col bg-[#06030F] text-slate-100 p-3 sm:p-4 overflow-y-auto select-none">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-purple-500/30">
        <div className="flex items-center gap-2">
          {onExit && (
            <button
              type="button"
              onClick={onExit}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <Heart className="w-4 h-4 text-rose-500 fill-rose-500" />
          <span className="text-sm font-black tracking-wide text-white">
            CONTO DE BAIXO · DELTARUNE EDITION
          </span>
          <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-purple-500/20 text-purple-200">
            Vitórias: {wins}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {!customEnemies && !worldEncounter && (
            <select
              value={encounterIdx}
              onChange={(e) => {
                setEncounterIdx(Number(e.target.value));
              }}
              className="px-2 py-1 rounded-lg bg-slate-900 border border-white/15 text-xs text-white cursor-pointer"
            >
              {BUILTIN_ENCOUNTERS.map((enc, idx) => (
                <option key={enc.id} value={idx}>
                  {enc.label}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={resetBattle}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 cursor-pointer"
            title="Reiniciar Encontro"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Horizontal Deltarune Arena: TP | Heroes (Left) | Soul Box (Center) | Enemies (Right) */}
      <div className="max-w-5xl w-full mx-auto my-2 grid grid-cols-1 md:grid-cols-[48px_190px_1fr_205px] gap-2 items-stretch">
        {/* Far-Left Vertical TP Gauge */}
        <div className="hidden md:flex flex-col items-center justify-between py-2.5 px-2 rounded-xl bg-slate-950 border border-amber-500/40">
          <span className="text-[10px] font-black text-amber-300">TP</span>
          <div className="w-3.5 flex-1 my-1.5 rounded-full bg-slate-800 overflow-hidden flex flex-col justify-end">
            <div className="w-full bg-gradient-to-t from-orange-500 to-yellow-300 transition-all" style={{ height: `${tp}%` }} />
          </div>
          <span className="text-[10px] font-mono font-bold text-amber-200">{tp}%</span>
        </div>

        {/* Left Side: 3 Heroes on Stage */}
        <div className="flex md:flex-col justify-center gap-2 p-2 rounded-xl bg-slate-950/85 border border-white/10">
          {heroes.map((h, idx) => {
            const sp = SPECIES_MAP.get(h.speciesId);
            const active = idx === activeHeroIdx && phase !== 'enemy_dodge' && h.hp > 0;
            const dead = h.hp <= 0;
            return (
              <div
                key={h.id}
                className={`flex-1 md:flex-none p-2 rounded-xl border flex items-center gap-2 transition-transform ${
                  dead
                    ? 'opacity-40 bg-slate-950 border-white/5'
                    : active
                      ? 'bg-slate-900/95 translate-x-2 shadow-lg'
                      : 'bg-slate-950/75'
                }`}
                style={{ borderColor: active ? h.color : 'rgba(255,255,255,0.12)' }}
              >
                <div className="relative shrink-0">
                  {sp && <KantoSpriteRenderer species={sp} size={46} />}
                  {active && (
                    <span
                      className="absolute -left-2 top-1/2 -translate-y-1/2 text-[10px] font-black animate-pulse"
                      style={{ color: h.color }}
                    >
                      ▶
                    </span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-bold text-white truncate flex items-center gap-1">
                    <span className="truncate">{h.name}</span>
                    {h.defending && <Shield className="w-3 h-3 text-sky-400 shrink-0" />}
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden mt-1">
                    <div
                      className="h-full transition-all"
                      style={{ width: `${Math.round((h.hp / h.maxHp) * 100)}%`, backgroundColor: h.color }}
                    />
                  </div>
                  <div className="text-[10px] font-mono text-slate-300 mt-0.5">
                    {h.hp}/{h.maxHp}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Center: Soul Battle Box Canvas + Mobile TP */}
        <div className="flex flex-col items-center justify-center gap-2 p-2 rounded-xl bg-slate-950/70 border border-purple-500/30">
          <div className="flex md:hidden items-center gap-2 w-full px-1">
            <span className="text-[10px] font-black text-amber-300">TP {tp}%</span>
            <div className="flex-1 h-2 rounded-full bg-slate-800 overflow-hidden">
              <div className="h-full bg-gradient-to-r from-orange-500 to-yellow-300 transition-all" style={{ width: `${tp}%` }} />
            </div>
          </div>
          <canvas
            ref={canvasRef}
            width={420}
            height={230}
            className="rounded-xl border-2 border-purple-400/50 bg-slate-950 w-full max-w-[440px]"
          />
          <div className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-white/15 flex items-center justify-between gap-2 text-xs">
            <span className="text-slate-100 font-medium truncate">{log}</span>
            {phase === 'enemy_dodge' && (
              <span className="font-mono font-bold text-amber-300 shrink-0">{dodgeTimer}s</span>
            )}
          </div>
        </div>

        {/* Right Side: Multiple Enemies */}
        <div className="flex md:flex-col justify-center gap-2 p-2 rounded-xl bg-slate-950/85 border border-white/10">
          {enemies.map((en, idx) => {
            const deadOrSpared = en.hp <= 0 || en.spared;
            const isTarget = idx === targetEnemyIdx && !deadOrSpared;
            const sp = en.speciesId ? SPECIES_MAP.get(en.speciesId) : null;
            return (
              <button
                key={en.id}
                type="button"
                disabled={deadOrSpared}
                onClick={() => setTargetEnemyIdx(idx)}
                className={`flex-1 md:flex-none p-2 rounded-xl border text-left transition flex items-center gap-2 cursor-pointer ${
                  deadOrSpared
                    ? 'border-white/5 bg-slate-950/40 opacity-45 cursor-default'
                    : isTarget
                      ? 'border-amber-400 bg-purple-950/45 -translate-x-1 shadow-lg shadow-amber-500/10'
                      : 'border-white/15 bg-slate-900/70 hover:border-purple-400/50'
                }`}
              >
                <div className="w-11 h-11 rounded-lg bg-slate-950 border border-white/10 flex items-center justify-center shrink-0">
                  {sp ? <KantoSpriteRenderer species={sp} size={40} /> : <span className="text-xl">{en.emoji}</span>}
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-bold text-white truncate">{en.name}</span>
                    {isTarget && <span className="text-[9px] font-black text-amber-300 shrink-0">ALVO</span>}
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div className="h-full bg-rose-500 transition-all" style={{ width: `${Math.round((en.hp / en.maxHp) * 100)}%` }} />
                  </div>
                  <div className="flex items-center justify-between text-[9px] font-mono">
                    <span className="text-rose-300">{en.hp}/{en.maxHp}</span>
                    <span className="text-amber-300">{en.mercy}%</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Action Controls */}
      <div className="max-w-5xl w-full mx-auto mt-1">
        {phase === 'hero_select' && (
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            <button
              type="button"
              onClick={() => setPhase('fight_bar')}
              className="py-2 px-3 rounded-xl border-2 border-orange-500 bg-orange-500/15 hover:bg-orange-500/30 text-orange-200 text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Swords className="w-3.5 h-3.5" />
              <span>LUTAR</span>
            </button>
            <button
              type="button"
              onClick={() => setPhase('skill_menu')}
              className="py-2 px-3 rounded-xl border-2 border-purple-500 bg-purple-500/15 hover:bg-purple-500/30 text-purple-200 text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>MAGIA (TP)</span>
            </button>
            <button
              type="button"
              onClick={() => setPhase('act_menu')}
              className="py-2 px-3 rounded-xl border-2 border-sky-500 bg-sky-500/15 hover:bg-sky-500/30 text-sky-200 text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>AGIR</span>
            </button>
            <button
              type="button"
              onClick={() => setPhase('item_menu')}
              className="py-2 px-3 rounded-xl border-2 border-emerald-500 bg-emerald-500/15 hover:bg-emerald-500/30 text-emerald-200 text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Package className="w-3.5 h-3.5" />
              <span>ITEM</span>
            </button>
            <button
              type="button"
              onClick={handleHeroDefend}
              className="py-2 px-3 rounded-xl border-2 border-cyan-500 bg-cyan-500/15 hover:bg-cyan-500/30 text-cyan-200 text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Shield className="w-3.5 h-3.5" />
              <span>DEFENDER</span>
            </button>
            <button
              type="button"
              onClick={handleHeroSpare}
              disabled={!targetEnemy || targetEnemy.mercy < 100}
              className="py-2 px-3 rounded-xl border-2 border-yellow-400 bg-yellow-400/15 hover:bg-yellow-400/30 disabled:opacity-35 text-yellow-200 text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>POUPAR</span>
            </button>
          </div>
        )}

        {phase === 'fight_bar' && (
          <div className="p-3 rounded-xl bg-slate-900 border border-orange-500/50 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-orange-200">
              <span>Aperte ESPAÇO ou clique em ATACAR no centro!</span>
              <button
                type="button"
                onClick={executeFightStrike}
                className="px-3 py-1 rounded-lg bg-orange-500 text-slate-950 font-black cursor-pointer"
              >
                ATACAR!
              </button>
            </div>
            <div className="relative h-5 rounded-full bg-slate-950 border border-white/15 overflow-hidden">
              <div className="absolute inset-y-0 left-[44%] w-[12%] bg-emerald-500/40" />
              <div className="absolute inset-y-0 w-1.5 bg-white" style={{ left: `${barCursor}%` }} />
            </div>
          </div>
        )}

        {phase === 'skill_menu' && (
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <button
              type="button"
              disabled={tp < 32}
              onClick={() => handleSkill('burst')}
              className="p-2 rounded-xl border border-purple-500/40 bg-slate-900 text-xs font-bold disabled:opacity-40 cursor-pointer"
            >
              Rude Buster (32% TP)
            </button>
            <button
              type="button"
              disabled={tp < 35}
              onClick={() => handleSkill('heal_all')}
              className="p-2 rounded-xl border border-emerald-500/40 bg-slate-900 text-xs font-bold disabled:opacity-40 cursor-pointer"
            >
              Oração Grupo (35% TP)
            </button>
            <button
              type="button"
              disabled={tp < 25}
              onClick={() => handleSkill('pacify_all')}
              className="p-2 rounded-xl border border-sky-500/40 bg-slate-900 text-xs font-bold disabled:opacity-40 cursor-pointer"
            >
              Canção Serena (25% TP)
            </button>
            <button
              type="button"
              onClick={() => setPhase('hero_select')}
              className="p-2 rounded-xl border border-white/15 bg-slate-950 text-xs cursor-pointer"
            >
              Voltar
            </button>
          </div>
        )}

        {phase === 'act_menu' && (
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <button
              type="button"
              onClick={() => handleHeroAct(35, `conversou com ${targetEnemy?.name}!`)}
              className="p-2 rounded-xl border border-sky-500/40 bg-slate-900 text-xs font-bold cursor-pointer"
            >
              Conversar (+35% Mercy)
            </button>
            <button
              type="button"
              onClick={() => handleHeroAct(40, `elogiou ${targetEnemy?.name}!`)}
              className="p-2 rounded-xl border border-sky-500/40 bg-slate-900 text-xs font-bold cursor-pointer"
            >
              Elogiar (+40% Mercy)
            </button>
            <button
              type="button"
              onClick={() => handleHeroAct(30, `ofereceu paz a ${targetEnemy?.name}!`)}
              className="p-2 rounded-xl border border-sky-500/40 bg-slate-900 text-xs font-bold cursor-pointer"
            >
              Trégua (+30% Mercy)
            </button>
            <button
              type="button"
              onClick={() => setPhase('hero_select')}
              className="p-2 rounded-xl border border-white/15 bg-slate-950 text-xs cursor-pointer"
            >
              Voltar
            </button>
          </div>
        )}

        {phase === 'item_menu' && (
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              disabled={items.pizza <= 0}
              onClick={() => handleUseItem('pizza')}
              className="p-2 rounded-xl border border-orange-500/40 bg-slate-900 text-xs font-bold disabled:opacity-40 cursor-pointer"
            >
              Pizza (+45 HP) x{items.pizza}
            </button>
            <button
              type="button"
              disabled={items.potion <= 0}
              onClick={() => handleUseItem('potion')}
              className="p-2 rounded-xl border border-emerald-500/40 bg-slate-900 text-xs font-bold disabled:opacity-40 cursor-pointer"
            >
              Poção (+28 HP) x{items.potion}
            </button>
            <button
              type="button"
              onClick={() => setPhase('hero_select')}
              className="p-2 rounded-xl border border-white/15 bg-slate-950 text-xs cursor-pointer"
            >
              Voltar
            </button>
          </div>
        )}

        {(phase === 'victory' || phase === 'defeat') && (
          <div className="flex items-center justify-center gap-3 pt-2">
            {phase === 'defeat' && (
              <button
                type="button"
                onClick={resetBattle}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-bold text-white cursor-pointer"
              >
                Tentar Novamente
              </button>
            )}
            {onExit && (
              <button
                type="button"
                onClick={onExit}
                className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-xs font-bold text-white cursor-pointer"
              >
                {phase === 'victory' ? 'Continuar' : 'Voltar'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
