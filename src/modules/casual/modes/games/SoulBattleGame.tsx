import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Heart,
  Package,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Swords,
  UserPlus,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { QuimeAvatarConfig } from '../../../../core/types/vault';
import { DEFAULT_QUIME_AVATAR, QuimeAvatarSvg } from '../../quime/QuimeAvatarSvg';
import { AccessibleTooltip } from '../../../../shared/ui';
import { GameAiToggle } from '../../shared/GameAiToggle';
import { generateAiText } from '../../../../services/aiService';

export interface SoulWorldEncounter {
  id: string;
  name: string;
  subtitle: string;
  hp: number;
  accentColor: string;
}

export interface SoulBattleGamePanelProps {
  wins: number;
  onWin: (mode: 'pacifist' | 'fighter', bossName: string) => void;
  onNotify?: (msg: string) => void;
  playerAvatar?: QuimeAvatarConfig;
  worldEncounter?: SoulWorldEncounter;
  onExit?: () => void;
}

type AttackPattern = 'bones' | 'spears' | 'soundwaves' | 'lasers';
type Phase = 'menu' | 'fight_bar' | 'act_menu' | 'item_menu' | 'enemy_dodge' | 'victory' | 'defeat';

interface BossDef {
  id: string;
  name: string;
  title: string;
  maxHp: number;
  color: string;
  emoji: string;
  patterns: AttackPattern[];
  acts: Array<{ label: string; mercyGain: number; reply: string }>;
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
}

interface ItemDef {
  id: string;
  name: string;
  heal: number;
  count: number;
}

const CUSTOM_BOSS_KEY = 'odira_soul_custom_boss_v1';

const BUILTIN_BOSSES: BossDef[] = [
  {
    id: 'ossuary',
    name: 'Guardião Ossuário',
    title: 'Sentinela das Catacumbas',
    maxHp: 120,
    color: '#38BDF8',
    emoji: '💀',
    patterns: ['bones', 'soundwaves'],
    acts: [
      { label: 'Contar Piada', mercyGain: 35, reply: 'Ele segura o riso... seus ossos chacoalham!' },
      { label: 'Elogiar Postura', mercyGain: 30, reply: 'O Guardião endireita a coluna com orgulho.' },
      { label: 'Ouvir História', mercyGain: 40, reply: 'Ele suspira e abaixa a guarda por um instante.' },
    ],
  },
  {
    id: 'valkyrie',
    name: 'Valquíria da Lança',
    title: 'Capitã da Guarda Astral',
    maxHp: 150,
    color: '#F59E0B',
    emoji: '🛡️',
    patterns: ['spears', 'lasers'],
    acts: [
      { label: 'Desafiar Honra', mercyGain: 30, reply: 'Ela sorri respeitando sua determinação!' },
      { label: 'Abaixar Arma', mercyGain: 40, reply: 'A Valquíria hesita em atacar alguém desarmado.' },
      { label: 'Saudação Real', mercyGain: 35, reply: 'Ela retribui a continência com firmeza.' },
    ],
  },
  {
    id: 'abyss_symphony',
    name: 'Sinfonia do Abismo',
    title: 'Maestro das Frequências',
    maxHp: 180,
    color: '#A855F7',
    emoji: '🎭',
    patterns: ['soundwaves', 'lasers', 'spears'],
    acts: [
      { label: 'Acompanhar Ritmo', mercyGain: 35, reply: 'As ondas sonoras se harmonizam com sua alma!' },
      { label: 'Aplaudir Solo', mercyGain: 35, reply: 'O Maestro faz uma reverência dramática.' },
      { label: 'Cantar Baixo', mercyGain: 40, reply: 'Uma melodia calma ecoa pela arena.' },
    ],
  },
];

function loadCustomBoss(): BossDef | null {
  try {
    const raw = window.localStorage.getItem(CUSTOM_BOSS_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as BossDef;
  } catch {
    return null;
  }
}

function buildWorldBoss(enc: SoulWorldEncounter): BossDef {
  return {
    id: `world_${enc.id}`,
    name: enc.name,
    title: enc.subtitle,
    maxHp: Math.max(40, enc.hp),
    color: enc.accentColor,
    emoji: '⚔️',
    patterns: ['bones', 'spears', 'soundwaves', 'lasers'],
    acts: [
      {
        label: 'Conversar',
        mercyGain: 35,
        reply: `${enc.name} ouve sua voz em Quimê e hesita.`,
      },
      {
        label: 'Observar Aura',
        mercyGain: 35,
        reply: `Você sente a determinação de ${enc.name} vibrando.`,
      },
      {
        label: 'Oferecer Trégua',
        mercyGain: 40,
        reply: `${enc.name} abaixa a guarda diante do seu gesto.`,
      },
    ],
  };
}

function drawPixelHeart(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  color: string
): void {
  const x = Math.round(cx) - 7;
  const y = Math.round(cy) - 6;
  ctx.fillStyle = color;
  // Crisp 14x12 pixel heart (2px per pixel cell)
  ctx.fillRect(x + 2, y, 4, 2);
  ctx.fillRect(x + 8, y, 4, 2);
  ctx.fillRect(x, y + 2, 14, 4);
  ctx.fillRect(x + 2, y + 6, 10, 2);
  ctx.fillRect(x + 4, y + 8, 6, 2);
  ctx.fillRect(x + 6, y + 10, 2, 2);
}

export function SoulBattleGamePanel({
  wins,
  onWin,
  onNotify,
  playerAvatar,
  worldEncounter,
  onExit,
}: SoulBattleGamePanelProps) {
  const activeAvatar = playerAvatar ?? DEFAULT_QUIME_AVATAR;
  const worldBoss = useMemo(
    () => (worldEncounter ? buildWorldBoss(worldEncounter) : null),
    [worldEncounter]
  );

  const [customBoss, setCustomBoss] = useState<BossDef | null>(() => loadCustomBoss());
  const bosses = useMemo(() => {
    const base = customBoss ? [...BUILTIN_BOSSES, customBoss] : BUILTIN_BOSSES;
    return worldBoss ? [worldBoss, ...base] : base;
  }, [customBoss, worldBoss]);

  const [bossId, setBossId] = useState<string>(() =>
    worldBoss ? worldBoss.id : BUILTIN_BOSSES[0].id
  );
  const boss = bosses.find((b) => b.id === bossId) ?? bosses[0];

  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customTitle, setCustomTitle] = useState('');

  const [aiEnabled, setAiEnabled] = useState(false);
  const [muted, setMuted] = useState(false);

  const [phase, setPhase] = useState<Phase>('menu');
  const [playerHp, setPlayerHp] = useState(20);
  const [bossHp, setBossHp] = useState(boss.maxHp);
  const [mercy, setMercy] = useState(0);
  const [dialogue, setDialogue] = useState(`* ${boss.name} bloqueia o caminho!`);
  const [items, setItems] = useState<ItemDef[]>([
    { id: 'cake', name: 'Bolo Estelar (+10 HP)', heal: 10, count: 2 },
    { id: 'tea', name: 'Chá Astral (+6 HP)', heal: 6, count: 3 },
  ]);

  // Fight bar state
  const [barPos, setBarPos] = useState(0);
  const barDirRef = useRef(1);
  const barPosRef = useRef(0);

  // Dodge canvas refs
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const soulRef = useRef({ x: 140, y: 90, invuln: 0 });
  const keysRef = useRef<Set<string>>(new Set());
  const audioCtxRef = useRef<AudioContext | null>(null);
  const turnCountRef = useRef(0);

  const playTone = useCallback(
    (freq: number, dur = 0.09, type: OscillatorType = 'square', vol = 0.1) => {
      if (muted) return;
      try {
        if (!audioCtxRef.current) {
          const Ctx =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
          audioCtxRef.current = new Ctx();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === 'suspended') void ctx.resume();
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(vol, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + dur + 0.01);
      } catch {
        // ignore audio errors
      }
    },
    [muted]
  );

  const resetBattle = useCallback(
    (targetBoss: BossDef) => {
      setPhase('menu');
      setPlayerHp(20);
      setBossHp(targetBoss.maxHp);
      setMercy(0);
      setDialogue(`* ${targetBoss.name} bloqueia o caminho!`);
      setItems([
        { id: 'cake', name: 'Bolo Estelar (+10 HP)', heal: 10, count: 2 },
        { id: 'tea', name: 'Chá Astral (+6 HP)', heal: 6, count: 3 },
      ]);
      turnCountRef.current = 0;
    },
    []
  );

  useEffect(() => {
    if (worldBoss) {
      setBossId(worldBoss.id);
      resetBattle(worldBoss);
    }
  }, [resetBattle, worldBoss]);

  useEffect(() => {
    return () => {
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, []);

  const handleSelectBoss = (id: string) => {
    setBossId(id);
    const next = bosses.find((b) => b.id === id) ?? bosses[0];
    resetBattle(next);
  };

  const handleSaveCustomBoss = () => {
    if (!customName.trim()) return;
    const created: BossDef = {
      id: 'custom_boss',
      name: customName.trim(),
      title: customTitle.trim() || 'Personagem do Universo O-DIRÃ',
      maxHp: 140,
      color: '#EC4899',
      emoji: '✨',
      patterns: ['bones', 'spears', 'soundwaves', 'lasers'],
      acts: [
        { label: 'Conversar', mercyGain: 35, reply: `${customName.trim()} escuta atentamente suas palavras.` },
        { label: 'Compreender', mercyGain: 40, reply: `A aura de ${customName.trim()} se acalma.` },
        { label: 'Oferecer Trégua', mercyGain: 35, reply: `${customName.trim()} considera baixar as armas.` },
      ],
    };
    try {
      window.localStorage.setItem(CUSTOM_BOSS_KEY, JSON.stringify(created));
    } catch {
      // ignore
    }
    setCustomBoss(created);
    setBossId(created.id);
    resetBattle(created);
    setShowCustomForm(false);
    onNotify?.(`Oponente "${created.name}" criado!`);
  };

  // Fight precision bar animation
  useEffect(() => {
    if (phase !== 'fight_bar') return;
    barPosRef.current = 0;
    barDirRef.current = 1;
    let raf = 0;
    const tick = () => {
      barPosRef.current += barDirRef.current * 2.4;
      if (barPosRef.current >= 100) {
        barPosRef.current = 100;
        barDirRef.current = -1;
      } else if (barPosRef.current <= 0) {
        barPosRef.current = 0;
        barDirRef.current = 1;
      }
      setBarPos(barPosRef.current);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  const confirmStrike = useCallback(() => {
    if (phase !== 'fight_bar') return;
    const distFromCenter = Math.abs(50 - barPosRef.current);
    let dmg = 14;
    let msg = '* Ataque normal!';
    if (distFromCenter <= 8) {
      dmg = 38;
      msg = '* CRÍTICO PERFEITO!! Dano massivo!';
      playTone(660, 0.14, 'triangle', 0.14);
    } else if (distFromCenter <= 20) {
      dmg = 24;
      msg = '* Bom golpe!';
      playTone(440, 0.1, 'square', 0.12);
    } else {
      playTone(220, 0.1, 'sawtooth', 0.1);
    }

    const nextHp = Math.max(0, bossHp - dmg);
    setBossHp(nextHp);
    setDialogue(`${msg} (-${dmg} HP)`);

    if (nextHp <= 0) {
      setPhase('victory');
      onWin('fighter', boss.name);
      onNotify?.(`Vitória contra ${boss.name}!`);
    } else {
      setPhase('enemy_dodge');
    }
  }, [boss.name, bossHp, onNotify, onWin, phase, playTone]);

  // Allow Space/Enter during fight_bar
  useEffect(() => {
    if (phase !== 'fight_bar') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        confirmStrike();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [confirmStrike, phase]);

  const handleAct = async (act: BossDef['acts'][number]) => {
    playTone(520, 0.08, 'triangle', 0.1);
    const nextMercy = Math.min(100, mercy + act.mercyGain);
    setMercy(nextMercy);
    setDialogue(`* ${act.reply}`);
    setPhase('enemy_dodge');

    if (aiEnabled) {
      try {
        const res = await generateAiText({
          prompt: `Você é o chefe "${boss.name}" (${boss.title}) em uma batalha estilo Undertale. O jogador usou a ação "${act.label}". Responda com 1 frase curta e expressiva em português (máximo 120 caracteres).`,
          temperature: 0.8,
          maxOutputTokens: 60,
        });
        if (res.text.trim()) {
          setDialogue(`* ${res.text.trim()}`);
        }
      } catch {
        // fallback already displayed
      }
    }
  };

  const handleUseItem = (item: ItemDef) => {
    if (item.count <= 0) return;
    playTone(587, 0.12, 'sine', 0.12);
    setPlayerHp((hp) => Math.min(20, hp + item.heal));
    setItems((prev) =>
      prev.map((it) => (it.id === item.id ? { ...it, count: it.count - 1 } : it))
    );
    setDialogue(`* Você usou ${item.name}! Alma restaurada.`);
    setPhase('enemy_dodge');
  };

  const handleSpare = () => {
    if (mercy >= 100) {
      playTone(784, 0.25, 'sine', 0.14);
      setDialogue(`* Você poupou ${boss.name}! Vitória Pacifista!`);
      setPhase('victory');
      onWin('pacifist', boss.name);
      onNotify?.(`Vitória Pacifista! ${boss.name} foi poupado!`);
    } else {
      playTone(180, 0.1, 'sawtooth', 0.1);
      setDialogue(`* ${boss.name} ainda não quer recuar (Piedade: ${mercy}%). Use AGIR!`);
      setPhase('enemy_dodge');
    }
  };

  // Bullet Hell Dodge Loop
  useEffect(() => {
    if (phase !== 'enemy_dodge') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;
    soulRef.current = { x: W / 2, y: H / 2, invuln: 0 };
    const pattern = boss.patterns[turnCountRef.current % boss.patterns.length];
    turnCountRef.current += 1;

    const bullets: Bullet[] = [];
    const durationMs = 5200;
    const start = performance.now();
    let lastSpawn = 0;
    let currentHp = playerHp;
    let raf = 0;

    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd'].includes(e.key)) {
        e.preventDefault();
        keysRef.current.add(e.key.toLowerCase());
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const spawnBullet = (elapsed: number) => {
      if (pattern === 'bones') {
        const fromLeft = Math.random() > 0.5;
        const h = 28 + Math.random() * 44;
        const bottom = Math.random() > 0.5;
        bullets.push({
          x: fromLeft ? -14 : W + 14,
          y: bottom ? H - h : 0,
          vx: fromLeft ? 2.4 : -2.4,
          vy: 0,
          w: 12,
          h,
          kind: 'bones',
          age: 0,
          maxAge: 260,
        });
      } else if (pattern === 'spears') {
        const side = Math.floor(Math.random() * 4);
        const sx = side === 0 ? 0 : side === 1 ? W : Math.random() * W;
        const sy = side === 2 ? 0 : side === 3 ? H : Math.random() * H;
        const dx = soulRef.current.x - sx;
        const dy = soulRef.current.y - sy;
        const len = Math.hypot(dx, dy) || 1;
        bullets.push({
          x: sx,
          y: sy,
          vx: (dx / len) * 2.8,
          vy: (dy / len) * 2.8,
          w: 12,
          h: 12,
          kind: 'spears',
          age: 0,
          maxAge: 200,
        });
      } else if (pattern === 'soundwaves') {
        const angle = (elapsed / 200) % (Math.PI * 2);
        bullets.push({
          x: W / 2,
          y: 12,
          vx: Math.cos(angle) * 2.1,
          vy: Math.abs(Math.sin(angle)) * 2.0 + 1.0,
          w: 14,
          h: 14,
          kind: 'soundwaves',
          age: 0,
          maxAge: 200,
        });
      } else {
        // lasers
        const horizontal = Math.random() > 0.5;
        bullets.push({
          x: horizontal ? 0 : 20 + Math.random() * (W - 40),
          y: horizontal ? 20 + Math.random() * (H - 40) : 0,
          vx: 0,
          vy: 0,
          w: horizontal ? W : 14,
          h: horizontal ? 14 : H,
          kind: 'lasers',
          age: 0,
          maxAge: 75,
        });
      }
    };

    const tick = () => {
      const elapsed = performance.now() - start;
      const soul = soulRef.current;

      // Move soul
      const speed = 3.1;
      if (keysRef.current.has('arrowleft') || keysRef.current.has('a')) soul.x -= speed;
      if (keysRef.current.has('arrowright') || keysRef.current.has('d')) soul.x += speed;
      if (keysRef.current.has('arrowup') || keysRef.current.has('w')) soul.y -= speed;
      if (keysRef.current.has('arrowdown') || keysRef.current.has('s')) soul.y += speed;
      soul.x = Math.max(12, Math.min(W - 12, soul.x));
      soul.y = Math.max(12, Math.min(H - 12, soul.y));
      if (soul.invuln > 0) soul.invuln -= 1;

      // Spawn
      const interval = pattern === 'lasers' ? 750 : pattern === 'bones' ? 460 : 380;
      if (elapsed - lastSpawn > interval) {
        lastSpawn = elapsed;
        spawnBullet(elapsed);
      }

      // Clear (crisp pixel-art mode)
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = '#05070E';
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, W - 4, H - 4);

      // Update & draw bullets
      for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        b.age += 1;
        b.x += b.vx;
        b.y += b.vy;
        if (b.age > b.maxAge) {
          bullets.splice(i, 1);
          continue;
        }

        const isLaserWarning = b.kind === 'lasers' && b.age < 32;
        const bx = Math.round(b.x);
        const by = Math.round(b.y);
        if (b.kind === 'lasers') {
          ctx.fillStyle = isLaserWarning ? 'rgba(239,68,68,0.28)' : '#EF4444';
          ctx.fillRect(bx, by, b.w, b.h);
        } else if (b.kind === 'soundwaves') {
          ctx.fillStyle = '#A855F7';
          ctx.fillRect(bx - Math.round(b.w / 2), by - Math.round(b.h / 2), b.w, b.h);
          ctx.strokeStyle = '#E9D5FF';
          ctx.lineWidth = 1;
          ctx.strokeRect(bx - Math.round(b.w / 2), by - Math.round(b.h / 2), b.w, b.h);
        } else {
          ctx.fillStyle = b.kind === 'spears' ? '#F59E0B' : '#E2E8F0';
          ctx.fillRect(bx, by, b.w, b.h);
        }

        // Collision
        if (!isLaserWarning && soul.invuln === 0) {
          const hit =
            soul.x + 6 > b.x &&
            soul.x - 6 < b.x + b.w &&
            soul.y + 6 > b.y &&
            soul.y - 6 < b.y + b.h;
          if (hit) {
            soul.invuln = 36;
            currentHp = Math.max(0, currentHp - 3);
            setPlayerHp(currentHp);
            playTone(120, 0.14, 'sawtooth', 0.16);
            if (currentHp <= 0) {
              window.removeEventListener('keydown', onKeyDown);
              window.removeEventListener('keyup', onKeyUp);
              setPhase('defeat');
              return;
            }
          }
        }
      }

      // Draw crisp pixel-art soul heart
      drawPixelHeart(ctx, soul.x, soul.y, soul.invuln % 6 > 2 ? '#FCA5A5' : '#EF4444');

      if (elapsed >= durationMs) {
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        setPhase('menu');
        return;
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [boss.patterns, phase, playTone, playerHp]);

  return (
    <div
      className="h-full flex flex-col gap-2.5 p-3 max-w-4xl mx-auto"
      style={{ imageRendering: 'pixelated' }}
    >
      {/* Header */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-2 bg-[var(--cg-surface)] shadow-[3px_3px_0_#04060c]"
        style={{ borderColor: worldEncounter ? boss.color : 'var(--cg-border)' }}
      >
        <div className="flex items-center gap-2 flex-wrap">
          {onExit && (
            <button
              type="button"
              onClick={onExit}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 border-2 border-amber-400/60 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 text-xs font-mono font-bold cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Voltar a Quimê</span>
            </button>
          )}
          <Heart className="w-4 h-4 text-rose-500" />
          <span className="text-sm font-mono font-bold text-[var(--cg-ink)]">
            {worldEncounter ? 'Ruínas de Quimê · Encontro' : 'Conto de Baixo'}
          </span>
          {worldEncounter ? (
            <span
              className="text-xs font-mono font-bold px-2 py-0.5 border"
              style={{ borderColor: boss.color, color: boss.color }}
            >
              {boss.name}
            </span>
          ) : (
            <>
              <select
                value={bossId}
                onChange={(e) => handleSelectBoss(e.target.value)}
                aria-label="Escolher chefe"
                className="text-xs font-mono px-2 py-1 border-2 border-[var(--cg-border)] bg-[var(--cg-bg)] text-[var(--cg-ink)]"
              >
                {bosses.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.emoji} {b.name}
                  </option>
                ))}
              </select>
              <AccessibleTooltip content="Criar oponente customizado do universo O-DIRÃ" side="bottom">
                <button
                  type="button"
                  onClick={() => setShowCustomForm((s) => !s)}
                  className="inline-flex items-center gap-1 px-2 py-1 border-2 border-[var(--cg-border)] bg-[var(--cg-bg)] text-xs font-mono text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Custom</span>
                </button>
              </AccessibleTooltip>
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          <GameAiToggle enabled={aiEnabled} onChange={setAiEnabled} compact label="IA Diálogo" />
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            className="p-1.5 border-2 border-[var(--cg-border)] bg-[var(--cg-bg)] text-[var(--cg-ink-muted)] cursor-pointer"
            aria-label="Alternar som"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
          <span className="text-xs font-mono px-2 py-1 border border-amber-500/30 bg-[var(--cg-bg)] text-amber-300">
            Vitórias: {wins}
          </span>
        </div>
      </div>

      {showCustomForm && (
        <div className="flex flex-wrap items-center gap-2 px-3 py-2 rounded-xl border border-pink-500/40 bg-[var(--cg-surface)]">
          <input
            type="text"
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            placeholder="Nome do Oponente (ex: Cavaleiro Lunar)"
            className="flex-1 min-w-[160px] text-xs px-2.5 py-1.5 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-bg)] text-[var(--cg-ink)]"
          />
          <input
            type="text"
            value={customTitle}
            onChange={(e) => setCustomTitle(e.target.value)}
            placeholder="Título / Tema"
            className="flex-1 min-w-[140px] text-xs px-2.5 py-1.5 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-bg)] text-[var(--cg-ink)]"
          />
          <button
            type="button"
            onClick={handleSaveCustomBoss}
            className="px-3 py-1.5 rounded-lg bg-pink-600 hover:bg-pink-500 text-white text-xs font-bold cursor-pointer"
          >
            Enfrentar
          </button>
        </div>
      )}

      {/* Battle Arena */}
      <div
        className="flex-1 min-h-0 flex flex-col items-center justify-between gap-3 p-4 border-2 bg-[#060811] shadow-[4px_4px_0_#020306]"
        style={{ borderColor: worldEncounter ? boss.color : 'var(--cg-border)' }}
      >
        {/* Boss Visual & Bars */}
        <div className="w-full max-w-md flex flex-col items-center gap-1.5">
          <div
            className="w-16 h-16 flex items-center justify-center border-2 bg-[#0B0F1E] shadow-[3px_3px_0_#000]"
            style={{ borderColor: boss.color }}
          >
            <span className="text-3xl select-none">{boss.emoji}</span>
          </div>
          <div className="text-sm font-mono font-bold text-white">{boss.name}</div>
          <div className="text-[11px] font-mono text-zinc-400">{boss.title}</div>
          <div className="w-full grid grid-cols-2 gap-2 mt-1">
            <div>
              <div className="flex justify-between text-[10px] font-mono text-rose-300">
                <span>HP Chefe</span>
                <span>
                  {bossHp}/{boss.maxHp}
                </span>
              </div>
              <div className="h-2.5 bg-zinc-900 border border-white/20 overflow-hidden">
                <div
                  className="h-full bg-rose-500 transition-all"
                  style={{ width: `${(bossHp / boss.maxHp) * 100}%` }}
                />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-[10px] font-mono text-amber-300">
                <span>Piedade</span>
                <span>{mercy}%</span>
              </div>
              <div className="h-2.5 bg-zinc-900 border border-white/20 overflow-hidden">
                <div
                  className="h-full bg-amber-400 transition-all"
                  style={{ width: `${mercy}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Center Box: Dialogue / Fight Bar / Dodge Canvas */}
        <div className="w-full max-w-md flex flex-col items-center justify-center min-h-[190px]">
          {phase === 'enemy_dodge' ? (
            <div className="flex flex-col items-center gap-1.5">
              <canvas
                ref={canvasRef}
                width={280}
                height={180}
                className="border-2 border-white bg-black"
                style={{ imageRendering: 'pixelated' }}
              />
              <span className="text-[11px] font-mono text-zinc-400">
                Desvie com <strong>WASD</strong> ou <strong>Setas</strong>!
              </span>
            </div>
          ) : phase === 'fight_bar' ? (
            <div className="w-full p-4 border-2 border-white bg-black space-y-3 text-center">
              <div className="text-xs font-mono font-bold text-amber-300">
                Pressione ESPAÇO ou clique no centro para CRÍTICO!
              </div>
              <div className="relative h-8 bg-gradient-to-r from-rose-900 via-emerald-500 to-rose-900 border-2 border-white/40">
                <div
                  className="absolute top-0 bottom-0 w-2 bg-white shadow-[0_0_8px_#fff]"
                  style={{ left: `calc(${barPos}% - 4px)` }}
                />
              </div>
              <button
                type="button"
                onClick={confirmStrike}
                className="px-4 py-1.5 border-2 border-amber-200 bg-amber-500 hover:bg-amber-400 text-black text-xs font-mono font-bold cursor-pointer"
              >
                ATACAR AGORA!
              </button>
            </div>
          ) : phase === 'act_menu' ? (
            <div className="w-full p-3 border-2 border-white bg-black space-y-2">
              <div className="text-xs text-zinc-300 font-mono">* Escolha uma ação:</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {boss.acts.map((act) => (
                  <button
                    key={act.label}
                    type="button"
                    onClick={() => void handleAct(act)}
                    className="px-2.5 py-2 border-2 border-amber-400/60 bg-amber-500/10 hover:bg-amber-500/20 text-xs font-mono font-bold text-amber-200 cursor-pointer"
                  >
                    * {act.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setPhase('menu')}
                className="text-[11px] font-mono text-zinc-400 hover:text-white cursor-pointer"
              >
                ← Voltar
              </button>
            </div>
          ) : phase === 'item_menu' ? (
            <div className="w-full p-3 border-2 border-white bg-black space-y-2">
              <div className="text-xs text-zinc-300 font-mono">* Inventário da Alma:</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {items.map((it) => (
                  <button
                    key={it.id}
                    type="button"
                    disabled={it.count <= 0}
                    onClick={() => handleUseItem(it)}
                    className="px-2.5 py-2 border-2 border-emerald-400/50 bg-emerald-500/10 hover:bg-emerald-500/20 disabled:opacity-40 text-xs font-mono font-bold text-emerald-200 cursor-pointer"
                  >
                    {it.name} (x{it.count})
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setPhase('menu')}
                className="text-[11px] font-mono text-zinc-400 hover:text-white cursor-pointer"
              >
                ← Voltar
              </button>
            </div>
          ) : phase === 'victory' || phase === 'defeat' ? (
            <div className="w-full p-4 border-2 border-white bg-black text-center space-y-3">
              <div
                className={`text-base font-mono font-bold ${
                  phase === 'victory' ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {phase === 'victory' ? '✨ BATALHA VENCIDA!' : '💔 SUA ALMA SE PARTIU...'}
              </div>
              <p className="text-xs text-zinc-300 font-mono">{dialogue}</p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => resetBattle(boss)}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 border-2 border-zinc-300 bg-white text-black text-xs font-mono font-bold cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Jogar Novamente
                </button>
                {onExit && (
                  <button
                    type="button"
                    onClick={onExit}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 border-2 border-amber-400/70 bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 text-xs font-mono font-bold cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" /> Voltar a Quimê
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="w-full p-4 border-2 border-white bg-black min-h-[120px] flex items-center">
              <p className="text-sm text-white font-mono leading-relaxed">{dialogue}</p>
            </div>
          )}
        </div>

        {/* Player HP & 4 Action Buttons */}
        <div className="w-full max-w-md space-y-2">
          <div className="flex items-center justify-between text-xs font-mono text-white">
            <div className="flex items-center gap-2">
              <div className="p-0.5 border border-white/30 bg-[#0B0F1E]">
                <QuimeAvatarSvg avatar={activeAvatar} facing="up" size={24} />
              </div>
              <span>
                {(activeAvatar.trainerName || 'ALMA').toUpperCase()} LV 1
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span>HP</span>
              <div className="w-28 h-3 bg-rose-950 border-2 border-white/30 overflow-hidden">
                <div
                  className="h-full bg-amber-400 transition-all"
                  style={{ width: `${(playerHp / 20) * 100}%` }}
                />
              </div>
              <span>{playerHp}/20</span>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2">
            <button
              type="button"
              disabled={phase !== 'menu'}
              onClick={() => setPhase('fight_bar')}
              className="inline-flex items-center justify-center gap-1 py-2 border-2 border-orange-500 text-orange-400 hover:bg-orange-500/20 disabled:opacity-40 text-xs font-mono font-bold cursor-pointer"
            >
              <Swords className="w-3.5 h-3.5" /> LUTAR
            </button>
            <button
              type="button"
              disabled={phase !== 'menu'}
              onClick={() => setPhase('act_menu')}
              className="inline-flex items-center justify-center gap-1 py-2 border-2 border-sky-400 text-sky-300 hover:bg-sky-500/20 disabled:opacity-40 text-xs font-mono font-bold cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" /> AGIR
            </button>
            <button
              type="button"
              disabled={phase !== 'menu'}
              onClick={() => setPhase('item_menu')}
              className="inline-flex items-center justify-center gap-1 py-2 border-2 border-emerald-400 text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-40 text-xs font-mono font-bold cursor-pointer"
            >
              <Package className="w-3.5 h-3.5" /> ITEM
            </button>
            <button
              type="button"
              disabled={phase !== 'menu'}
              onClick={handleSpare}
              className={`inline-flex items-center justify-center gap-1 py-2 border-2 text-xs font-mono font-bold cursor-pointer disabled:opacity-40 ${
                mercy >= 100
                  ? 'border-amber-300 bg-amber-400/25 text-amber-200 animate-pulse'
                  : 'border-amber-500/70 text-amber-400 hover:bg-amber-500/20'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" /> POUPAR
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
