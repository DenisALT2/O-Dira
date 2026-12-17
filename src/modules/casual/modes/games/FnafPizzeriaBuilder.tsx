import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  DoorOpen,
  Eraser,
  Flame,
  Gamepad2,
  Gift,
  ImagePlus,
  Lamp,
  Music2,
  PartyPopper,
  Play,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Star,
  Users,
  UtensilsCrossed,
  Wind,
  Wrench,
} from 'lucide-react';
import {
  calculatePizzeriaStats,
  createDefaultCustomPizzeria,
  CUSTOM_OFFICE_COL,
  CUSTOM_OFFICE_ROW,
  PIZZERIA_THEMES,
  PIZZERIA_TILE_PALETTE,
  type CustomPizzeriaConfig,
  type PizzeriaThemeId,
  type PizzeriaTileType,
} from '../../../../shared/utils/fnafLogic';
import { AccessibleTooltip } from '../../../../shared/ui';

interface PizzeriaChaosEvent {
  kind: 'inspection' | 'malfunction';
  title: string;
  desc: string;
  actionLabel: string;
}

interface FnafPizzeriaBuilderProps {
  config: CustomPizzeriaConfig;
  onChange: (next: CustomPizzeriaConfig) => void;
  onPlayCustomPizzeria: () => void;
}

type DecorItemId =
  | 'party_tables'
  | 'balloons'
  | 'neon_sign'
  | 'star_carpet'
  | 'fazbear_statue'
  | 'jukebox';

interface DecorItemSpec {
  id: DecorItemId;
  label: string;
  color: string;
  funBonus: number;
  atmoBonus: number;
}

const DECOR_ITEMS: DecorItemSpec[] = [
  { id: 'party_tables', label: 'Mesas de Festa', color: '#F59E0B', funBonus: 6, atmoBonus: 4 },
  { id: 'balloons', label: 'Arco de Balões', color: '#EC4899', funBonus: 7, atmoBonus: 5 },
  { id: 'neon_sign', label: 'Letreiro Neon', color: '#38BDF8', funBonus: 4, atmoBonus: 9 },
  { id: 'star_carpet', label: 'Tapete Estrelado', color: '#A855F7', funBonus: 3, atmoBonus: 8 },
  { id: 'fazbear_statue', label: 'Estátua Fazbear', color: '#EAB308', funBonus: 8, atmoBonus: 6 },
  { id: 'jukebox', label: 'Caixa de Som', color: '#34D399', funBonus: 7, atmoBonus: 5 },
];

const DECOR_STORAGE_KEY = 'odira_fnaf_pizzeria_decor_v1';

function loadSavedDecor(): DecorItemId[] {
  try {
    const raw = localStorage.getItem(DECOR_STORAGE_KEY);
    if (!raw) return ['party_tables', 'balloons', 'neon_sign'];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return ['party_tables', 'balloons'];
    return parsed.filter((item): item is DecorItemId =>
      DECOR_ITEMS.some((d) => d.id === item)
    );
  } catch {
    return ['party_tables', 'balloons'];
  }
}

interface AnimatedGuest {
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  shirtColor: string;
  hatColor: string;
  hasBalloon: boolean;
  speed: number;
  pauseTimer: number;
  phase: number;
}

function getTileIcon(type: PizzeriaTileType) {
  switch (type) {
    case 'stage':
      return <Sparkles className="w-4 h-4" />;
    case 'pirate_cove':
      return <ShieldAlert className="w-4 h-4" />;
    case 'prize_corner':
      return <Gift className="w-4 h-4" />;
    case 'arcade':
      return <Gamepad2 className="w-4 h-4" />;
    case 'kitchen':
      return <UtensilsCrossed className="w-4 h-4" />;
    case 'vent':
      return <Wind className="w-4 h-4" />;
    case 'office':
      return <DoorOpen className="w-4 h-4" />;
    case 'empty':
      return <Eraser className="w-3.5 h-3.5" />;
    default:
      return <Building2 className="w-4 h-4" />;
  }
}

function getDecorIcon(id: DecorItemId) {
  switch (id) {
    case 'party_tables':
      return <UtensilsCrossed className="w-3.5 h-3.5" />;
    case 'balloons':
      return <PartyPopper className="w-3.5 h-3.5" />;
    case 'neon_sign':
      return <Lamp className="w-3.5 h-3.5" />;
    case 'star_carpet':
      return <Star className="w-3.5 h-3.5" />;
    case 'fazbear_statue':
      return <Sparkles className="w-3.5 h-3.5" />;
    case 'jukebox':
      return <Music2 className="w-3.5 h-3.5" />;
  }
}

export const FnafPizzeriaBuilder: React.FC<FnafPizzeriaBuilderProps> = ({
  config,
  onChange,
  onPlayCustomPizzeria,
}) => {
  const [selectedBrush, setSelectedBrush] = useState<PizzeriaTileType>('stage');
  const [selectedCellKey, setSelectedCellKey] = useState<string | null>(null);
  const [activeDecor, setActiveDecor] = useState<DecorItemId[]>(loadSavedDecor);
  const [chaosMode, setChaosMode] = useState<boolean>(false);
  const [chaosEvent, setChaosEvent] = useState<PizzeriaChaosEvent | null>(null);
  const [chaosPenalty, setChaosPenalty] = useState<number>(0);
  const [customPosterUrl, setCustomPosterUrl] = useState<string | null>(null);
  const [customFaceUrl, setCustomFaceUrl] = useState<string | null>(null);
  const loungeCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!chaosMode) {
      setChaosEvent(null);
      return;
    }
    const timer = window.setInterval(() => {
      setChaosEvent((cur) => {
        if (cur) return cur;
        const isInspection = Math.random() < 0.5;
        return isInspection
          ? {
              kind: 'inspection',
              title: 'Inspeção Sanitária Surpresa!',
              desc: 'O inspetor encontrou óleo de animatrônico na cozinha! Limpe agora para evitar multa.',
              actionLabel: 'Limpar Cozinha',
            }
          : {
              kind: 'malfunction',
              title: 'Falha de Animatrônico no Palco!',
              desc: 'Freddy começou a soltar faíscas no meio do show! Reinicie os servos imediatamente.',
              actionLabel: 'Reiniciar Servos',
            };
      });
    }, 9000);
    return () => window.clearInterval(timer);
  }, [chaosMode]);

  const handleImageFile = (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'poster' | 'face'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        if (target === 'poster') setCustomPosterUrl(reader.result);
        else setCustomFaceUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const baseStats = useMemo(() => calculatePizzeriaStats(config), [config]);
  const decorBonus = useMemo(() => {
    let fun = 0;
    let atmo = 0;
    for (const id of activeDecor) {
      const spec = DECOR_ITEMS.find((d) => d.id === id);
      if (spec) {
        fun += spec.funBonus;
        atmo += spec.atmoBonus;
      }
    }
    return { fun, atmo };
  }, [activeDecor]);

  const stats = useMemo(
    () => ({
      ...baseStats,
      funRating: Math.max(0, Math.min(100, baseStats.funRating + decorBonus.fun - chaosPenalty)),
      atmosphereRating: Math.min(100, baseStats.atmosphereRating + decorBonus.atmo),
      riskRating: Math.min(100, baseStats.riskRating + (chaosEvent ? 18 : 0)),
    }),
    [baseStats, chaosEvent, chaosPenalty, decorBonus]
  );

  const activeTheme = useMemo(
    () => PIZZERIA_THEMES.find((t) => t.id === config.theme) ?? PIZZERIA_THEMES[0],
    [config.theme]
  );

  const selectedCell = useMemo(() => {
    if (!selectedCellKey) return null;
    return config.cells.find((c) => `${c.col},${c.row}` === selectedCellKey) ?? null;
  }, [config.cells, selectedCellKey]);

  const configRef = useRef(config);
  const decorRef = useRef(activeDecor);
  const themeRef = useRef(activeTheme);

  useEffect(() => {
    configRef.current = config;
  }, [config]);

  useEffect(() => {
    decorRef.current = activeDecor;
    try {
      localStorage.setItem(DECOR_STORAGE_KEY, JSON.stringify(activeDecor));
    } catch {
      // ignore storage errors
    }
  }, [activeDecor]);

  useEffect(() => {
    themeRef.current = activeTheme;
  }, [activeTheme]);

  // Live animated Pizzeria Lounge with strolling guests & decorative items
  useEffect(() => {
    const canvas = loungeCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 540;
    const H = 190;
    const SHIRTS = ['#38BDF8', '#F472B6', '#34D399', '#FBBF24', '#A78BFA', '#FB7185', '#2DD4BF'];
    const HATS = ['#FACC15', '#F43F5E', '#38BDF8', '#A855F7', '#4ADE80'];

    const pickWaypoint = (): { x: number; y: number } => {
      const cells = configRef.current.cells.filter(
        (c) => c.type !== 'empty' && c.type !== 'office' && c.type !== 'vent'
      );
      if (cells.length > 0 && Math.random() < 0.72) {
        const chosen = cells[Math.floor(Math.random() * cells.length)];
        return {
          x: 42 + (chosen.col / 5) * (W - 84) + (Math.random() - 0.5) * 36,
          y: 46 + (chosen.row / 3) * (H - 72) + (Math.random() - 0.5) * 18,
        };
      }
      return {
        x: 34 + Math.random() * (W - 68),
        y: 44 + Math.random() * (H - 68),
      };
    };

    const guests: AnimatedGuest[] = Array.from({ length: 10 }, (_, idx) => {
      const start = pickWaypoint();
      const target = pickWaypoint();
      return {
        x: start.x,
        y: start.y,
        targetX: target.x,
        targetY: target.y,
        shirtColor: SHIRTS[idx % SHIRTS.length],
        hatColor: HATS[idx % HATS.length],
        hasBalloon: idx % 3 === 0,
        speed: 24 + (idx % 4) * 7,
        pauseTimer: Math.random() * 1.6,
        phase: idx * 1.1,
      };
    });

    let rafId = 0;
    let prev = performance.now();

    const draw = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - prev) / 1000));
      prev = now;
      const curConfig = configRef.current;
      const curDecor = decorRef.current;
      const theme = themeRef.current;

      // Checkered pizzeria floor
      ctx.fillStyle = theme.wallBg;
      ctx.fillRect(0, 0, W, H);
      const tile = 22;
      for (let r = 0; r < Math.ceil(H / tile); r++) {
        for (let c = 0; c < Math.ceil(W / tile); c++) {
          ctx.fillStyle = (r + c) % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.22)';
          ctx.fillRect(c * tile, r * tile, tile, tile);
        }
      }

      // Star carpet decor
      if (curDecor.includes('star_carpet')) {
        ctx.fillStyle = 'rgba(139, 92, 246, 0.22)';
        ctx.beginPath();
        ctx.roundRect(40, H / 2 - 22, W - 80, 44, 14);
        ctx.fill();
        ctx.strokeStyle = 'rgba(196, 181, 253, 0.45)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = '#FDE047';
        for (let sx = 72; sx < W - 64; sx += 58) {
          ctx.beginPath();
          ctx.arc(sx, H / 2, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Neon Sign at top wall
      if (curDecor.includes('neon_sign')) {
        const pulse = 0.72 + Math.sin(now / 260) * 0.25;
        ctx.save();
        ctx.globalAlpha = pulse;
        ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
        ctx.fillRect(W / 2 - 115, 6, 230, 22);
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(W / 2 - 115, 6, 230, 22);
        ctx.fillStyle = '#E0F2FE';
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(
          (curConfig.name || 'FAZBEAR PIZZA').toUpperCase().slice(0, 24),
          W / 2,
          20
        );
        ctx.restore();
      }

      // Room zones miniature backdrop
      for (const cell of curConfig.cells) {
        if (cell.type === 'empty') continue;
        const pal = PIZZERIA_TILE_PALETTE.find((p) => p.type === cell.type);
        const cx = 42 + (cell.col / 5) * (W - 84);
        const cy = 48 + (cell.row / 3) * (H - 74);
        ctx.fillStyle = `${pal?.color ?? '#52525B'}28`;
        ctx.strokeStyle = `${pal?.color ?? '#71717A'}66`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(cx - 28, cy - 14, 56, 28, 6);
        ctx.fill();
        ctx.stroke();
      }

      // Party tables decor
      if (curDecor.includes('party_tables')) {
        const tablePos: Array<[number, number]> = [
          [135, 92],
          [270, 118],
          [405, 92],
        ];
        for (const [tx, ty] of tablePos) {
          ctx.fillStyle = 'rgba(0,0,0,0.35)';
          ctx.fillRect(tx - 20, ty - 7, 40, 17);
          ctx.fillStyle = '#F8FAFC';
          ctx.fillRect(tx - 19, ty - 8, 38, 14);
          ctx.fillStyle = '#EF4444';
          ctx.fillRect(tx - 19, ty - 8, 38, 3);
          ctx.fillStyle = '#FACC15';
          ctx.beginPath();
          ctx.arc(tx, ty - 1, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Fazbear golden statue decor
      if (curDecor.includes('fazbear_statue')) {
        ctx.fillStyle = '#78350F';
        ctx.beginPath();
        ctx.roundRect(W / 2 - 12, 42, 24, 16, 4);
        ctx.fill();
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.arc(W / 2, 42, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(W / 2 - 6, 35, 3, 0, Math.PI * 2);
        ctx.arc(W / 2 + 6, 35, 3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Jukebox decor with sound waves
      if (curDecor.includes('jukebox')) {
        ctx.fillStyle = '#10B981';
        ctx.beginPath();
        ctx.roundRect(22, H - 46, 18, 28, 6);
        ctx.fill();
        const wave = 8 + ((now / 35) % 16);
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.55)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(31, H - 32, wave, -0.8, 0.8);
        ctx.stroke();
      }

      // Balloon arches decor
      if (curDecor.includes('balloons')) {
        const bColors = ['#F43F5E', '#38BDF8', '#FACC15', '#A855F7'];
        for (let i = 0; i < 4; i++) {
          const bx = W - 26 - i * 10;
          const by = 40 + Math.sin(now / 260 + i) * 3;
          ctx.strokeStyle = 'rgba(255,255,255,0.4)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(bx, by + 5);
          ctx.lineTo(bx, by + 18);
          ctx.stroke();
          ctx.fillStyle = bColors[i];
          ctx.beginPath();
          ctx.arc(bx, by, 5.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Update & render animated strolling guests
      for (const g of guests) {
        if (g.pauseTimer > 0) {
          g.pauseTimer -= dt;
        } else {
          const dx = g.targetX - g.x;
          const dy = g.targetY - g.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 4) {
            const next = pickWaypoint();
            g.targetX = next.x;
            g.targetY = next.y;
            g.pauseTimer = 0.6 + Math.random() * 1.4;
          } else {
            g.x += (dx / dist) * g.speed * dt;
            g.y += (dy / dist) * g.speed * dt;
          }
        }

        const bob = g.pauseTimer > 0 ? 0 : Math.abs(Math.sin(now / 120 + g.phase)) * -2.2;
        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.beginPath();
        ctx.ellipse(g.x, g.y + 7, 5.5, 2.4, 0, 0, Math.PI * 2);
        ctx.fill();

        // Body
        ctx.fillStyle = g.shirtColor;
        ctx.beginPath();
        ctx.roundRect(g.x - 4, g.y - 2 + bob, 8, 9, 3);
        ctx.fill();

        // Head
        ctx.fillStyle = '#FDE68A';
        ctx.beginPath();
        ctx.arc(g.x, g.y - 5 + bob, 4.2, 0, Math.PI * 2);
        ctx.fill();

        // Party hat
        ctx.fillStyle = g.hatColor;
        ctx.beginPath();
        ctx.moveTo(g.x - 3.2, g.y - 8 + bob);
        ctx.lineTo(g.x, g.y - 14 + bob);
        ctx.lineTo(g.x + 3.2, g.y - 8 + bob);
        ctx.closePath();
        ctx.fill();

        // Optional floating balloon held by guest
        if (g.hasBalloon && curDecor.includes('balloons')) {
          const bOff = Math.sin(now / 220 + g.phase) * 2;
          ctx.strokeStyle = 'rgba(255,255,255,0.45)';
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.moveTo(g.x + 4, g.y + bob);
          ctx.lineTo(g.x + 8 + bOff, g.y - 14 + bob);
          ctx.stroke();
          ctx.fillStyle = g.hatColor;
          ctx.beginPath();
          ctx.arc(g.x + 8 + bOff, g.y - 17 + bob, 3.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Soft warm spotlight beams from stage/theme accent
      const spot = ctx.createRadialGradient(W * 0.5, 0, 10, W * 0.5, 60, W * 0.55);
      spot.addColorStop(0, `${theme.accent}22`);
      spot.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = spot;
      ctx.fillRect(0, 0, W, H);

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const handleCellClick = (col: number, row: number) => {
    if (col === CUSTOM_OFFICE_COL && row === CUSTOM_OFFICE_ROW) return;
    const key = `${col},${row}`;
    const existing = config.cells.find((c) => c.col === col && c.row === row);
    const nextType: PizzeriaTileType =
      existing && existing.type === selectedBrush ? 'empty' : selectedBrush;

    const nextCells = config.cells.map((cell) =>
      cell.col === col && cell.row === row
        ? { ...cell, type: nextType, label: nextType === 'empty' ? undefined : cell.label }
        : cell
    );

    onChange({ ...config, cells: nextCells });
    setSelectedCellKey(nextType === 'empty' ? null : key);
  };

  const handleRenameSelectedCell = (label: string) => {
    if (!selectedCell) return;
    const nextCells = config.cells.map((cell) =>
      cell.col === selectedCell.col && cell.row === selectedCell.row
        ? { ...cell, label }
        : cell
    );
    onChange({ ...config, cells: nextCells });
  };

  const handleThemeChange = (theme: PizzeriaThemeId) => {
    onChange({ ...config, theme });
  };

  const toggleDecorItem = (id: DecorItemId) => {
    setActiveDecor((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleReset = () => {
    onChange(createDefaultCustomPizzeria());
    setSelectedCellKey(null);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left: Name, Theme, Animated Lounge & Interactive Floorplan */}
      <div className="lg:col-span-8 space-y-4">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-950/90 p-4 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end gap-3 justify-between">
            <div className="flex-1">
              <label
                htmlFor="fnaf-pizzeria-name"
                className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1.5"
              >
                Nome da Pizzaria
              </label>
              <input
                id="fnaf-pizzeria-name"
                type="text"
                maxLength={36}
                value={config.name}
                onChange={(e) => onChange({ ...config, name: e.target.value })}
                placeholder="Ex: Pizzaria do Caos"
                className="w-full rounded-xl bg-zinc-900 border border-zinc-700 px-3.5 py-2 text-sm font-semibold text-zinc-100 focus:outline-none focus:border-amber-400"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-xs font-medium text-zinc-300 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Padrão
              </button>
              <button
                type="button"
                onClick={onPlayCustomPizzeria}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-bold tracking-wide transition-colors cursor-pointer shadow-lg shadow-amber-500/20"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                Jogar na Minha Pizzaria
              </button>
            </div>
          </div>

          {/* Visual Theme Selector */}
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-2">
              Estilo da Pizzaria
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {PIZZERIA_THEMES.map((theme) => {
                const active = config.theme === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => handleThemeChange(theme.id)}
                    className={`text-left rounded-xl p-2.5 border transition-all cursor-pointer ${
                      active
                        ? 'border-amber-400 bg-zinc-900 shadow-sm'
                        : 'border-zinc-800 bg-zinc-900/50 hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="w-3 h-3 rounded-full shrink-0 border border-white/20"
                        style={{ backgroundColor: theme.accent }}
                      />
                      <span className="text-xs font-bold text-zinc-100 truncate">
                        {theme.name}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Live Animated Dining Hall with Strolling Customers & Decorations */}
        <div className="rounded-2xl border border-zinc-800 bg-zinc-950/90 p-3.5 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 font-bold text-zinc-100">
              <Users className="w-4 h-4 text-amber-400" />
              Salão ao Vivo · Clientes Passeando
            </div>
            <span className="text-[11px] font-mono text-zinc-400">
              {activeDecor.length}/{DECOR_ITEMS.length} decorações ativas
            </span>
          </div>
          <div className="rounded-xl overflow-hidden border border-zinc-800 bg-black">
            <canvas
              ref={loungeCanvasRef}
              width={540}
              height={190}
              className="w-full h-auto block"
            />
          </div>
        </div>

        {/* Interactive 6x4 Floorplan Grid */}
        <div
          className="rounded-2xl border border-zinc-800 p-4 space-y-3"
          style={{
            background: `linear-gradient(180deg, ${activeTheme.wallBg} 0%, #09090b 100%)`,
          }}
        >
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-zinc-100">
                Planta das Salas & Câmeras
              </h3>
              <p className="text-xs text-zinc-400">
                Clique em qualquer bloco para construir ou remover salas. Cada sala vira uma câmera no turno.
              </p>
            </div>
            <span className="text-xs font-mono text-zinc-400">
              {stats.roomCount} salas
            </span>
          </div>

          <div className="grid grid-cols-6 gap-2">
            {config.cells.map((cell) => {
              const isOffice = cell.type === 'office';
              const palette = PIZZERIA_TILE_PALETTE.find((p) => p.type === cell.type);
              const cellKey = `${cell.col},${cell.row}`;
              const isSelected = selectedCellKey === cellKey;
              const title = isOffice
                ? 'Escritório'
                : cell.label?.trim() || palette?.short || '';

              return (
                <button
                  key={cellKey}
                  type="button"
                  disabled={isOffice}
                  onClick={() => handleCellClick(cell.col, cell.row)}
                  aria-label={`Bloco ${cell.col + 1}-${cell.row + 1}: ${isOffice ? 'Escritório (fixo)' : title || 'Vazio'}`}
                  className={`relative h-16 sm:h-[72px] rounded-xl border flex flex-col items-center justify-center gap-1 px-1 text-center transition-all ${
                    isOffice
                      ? 'border-emerald-400/70 bg-emerald-950/70 text-emerald-200 cursor-default'
                      : cell.type === 'empty'
                        ? 'border-zinc-800/90 bg-zinc-950/60 hover:border-zinc-600 text-zinc-600 cursor-pointer'
                        : isSelected
                          ? 'border-amber-300 text-white shadow-md cursor-pointer'
                          : 'border-white/15 hover:border-white/40 text-zinc-100 cursor-pointer'
                  }`}
                  style={
                    !isOffice && cell.type !== 'empty'
                      ? {
                          backgroundColor: `${palette?.color ?? '#3f3f46'}33`,
                          borderColor: isSelected ? '#fcd34d' : `${palette?.color ?? '#52525b'}88`,
                        }
                      : undefined
                  }
                >
                  <span style={!isOffice && palette ? { color: palette.color } : undefined}>
                    {getTileIcon(cell.type)}
                  </span>
                  <span className="text-[10px] font-bold leading-tight truncate max-w-full">
                    {cell.type === 'empty' ? '+' : title}
                  </span>
                </button>
              );
            })}
          </div>

          {selectedCell && selectedCell.type !== 'empty' && selectedCell.type !== 'office' && (
            <div className="flex items-center gap-3 pt-2 border-t border-zinc-800/80">
              <label htmlFor="fnaf-room-label" className="text-xs text-zinc-400 shrink-0">
                Nome da sala selecionada:
              </label>
              <input
                id="fnaf-room-label"
                type="text"
                maxLength={22}
                value={selectedCell.label ?? ''}
                onChange={(e) => handleRenameSelectedCell(e.target.value)}
                placeholder={
                  PIZZERIA_TILE_PALETTE.find((p) => p.type === selectedCell.type)?.label ?? 'Sala'
                }
                className="flex-1 rounded-lg bg-zinc-900 border border-zinc-700 px-2.5 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-amber-400"
              />
            </div>
          )}
        </div>
      </div>

      {/* Right: Room Brush Palette, Decorative Items & Live Pizzeria Stats */}
      <div className="lg:col-span-4 space-y-4">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-950/90 p-4 space-y-3">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            Catálogo de Salas
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {PIZZERIA_TILE_PALETTE.map((item) => {
              const active = selectedBrush === item.type;
              return (
                <button
                  key={item.type}
                  type="button"
                  onClick={() => setSelectedBrush(item.type)}
                  className={`flex items-center gap-2 px-2.5 py-2 rounded-xl border text-left text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? 'border-amber-400 bg-zinc-800 text-white'
                      : 'border-zinc-800 bg-zinc-900/60 text-zinc-300 hover:border-zinc-700'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="truncate">{item.short}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* New Decorative Items Selector */}
        <div className="rounded-2xl border border-zinc-800 bg-zinc-950/90 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Itens Decorativos do Salão
            </span>
            <span className="text-[10px] text-amber-300 font-mono">
              +{decorBonus.fun} Div · +{decorBonus.atmo} Atm
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {DECOR_ITEMS.map((item) => {
              const enabled = activeDecor.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleDecorItem(item.id)}
                  className={`flex items-center gap-2 px-2.5 py-2 rounded-xl border text-left text-xs font-semibold transition-all cursor-pointer ${
                    enabled
                      ? 'border-amber-400/80 bg-amber-500/15 text-amber-100'
                      : 'border-zinc-800 bg-zinc-900/50 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                  }`}
                >
                  <span style={{ color: item.color }}>{getDecorIcon(item.id)}</span>
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-800 bg-zinc-950/90 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Avaliação da Pizzaria
            </span>
            <span className="text-xs font-mono text-emerald-400">
              +{stats.powerBonus}% Energia
            </span>
          </div>

          {[
            { label: 'Diversão', value: stats.funRating, color: 'bg-amber-400' },
            { label: 'Atmosfera', value: stats.atmosphereRating, color: 'bg-indigo-400' },
            { label: 'Risco', value: stats.riskRating, color: 'bg-rose-500' },
          ].map((bar) => (
            <div key={bar.label} className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-zinc-400">{bar.label}</span>
                <span className="font-mono text-zinc-200">{bar.value}/100</span>
              </div>
              <div className="h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${bar.color}`}
                  style={{ width: `${bar.value}%` }}
                />
              </div>
            </div>
          ))}

          <p className="text-[11px] text-zinc-500 pt-1">
            Adicionar Palco, Fliperamas e decorações aumenta a diversão e concede até +10% de energia extra no turno.
          </p>
        </div>

        {/* Modo Caos na Pizzaria & Imagens Customizadas */}
        <div className="rounded-2xl border border-zinc-800 bg-zinc-950/90 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5 text-orange-400" />
              Modo Caos &amp; Personalização
            </span>
            <AccessibleTooltip content="Ativa eventos aleatórios: Inspeção Sanitária e falhas de animatrônicos no palco">
              <button
                type="button"
                onClick={() => {
                  setChaosMode((v) => !v);
                  setChaosPenalty(0);
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition ${
                  chaosMode
                    ? 'bg-rose-500 text-white border-rose-300'
                    : 'bg-zinc-900 text-zinc-400 border-zinc-700 hover:text-zinc-200'
                }`}
              >
                Caos: {chaosMode ? 'ON' : 'OFF'}
              </button>
            </AccessibleTooltip>
          </div>

          {chaosEvent && (
            <div className="rounded-xl bg-rose-500/15 border border-rose-500/50 p-2.5 space-y-2 animate-pulse">
              <div className="flex items-center gap-1.5 text-xs font-black text-rose-300">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>{chaosEvent.title}</span>
              </div>
              <p className="text-[11px] text-zinc-300">{chaosEvent.desc}</p>
              <button
                type="button"
                onClick={() => setChaosEvent(null)}
                className="w-full py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Wrench className="w-3.5 h-3.5" />
                {chaosEvent.actionLabel}
              </button>
            </div>
          )}

          {/* Custom Poster & Animatronic Face Image Uploaders */}
          <div className="grid grid-cols-2 gap-2 pt-1">
            <label className="flex flex-col items-center justify-center gap-1.5 p-2 rounded-xl border border-dashed border-zinc-700 bg-zinc-900/60 hover:border-amber-400/60 cursor-pointer text-center">
              {customPosterUrl ? (
                <img
                  src={customPosterUrl}
                  alt="Pôster customizado"
                  className="w-full h-14 object-cover rounded-lg border border-amber-400/40"
                />
              ) : (
                <ImagePlus className="w-4 h-4 text-amber-400" />
              )}
              <span className="text-[10px] font-semibold text-zinc-300">Pôster do Salão</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleImageFile(e, 'poster')}
              />
            </label>

            <label className="flex flex-col items-center justify-center gap-1.5 p-2 rounded-xl border border-dashed border-zinc-700 bg-zinc-900/60 hover:border-fuchsia-400/60 cursor-pointer text-center">
              {customFaceUrl ? (
                <img
                  src={customFaceUrl}
                  alt="Rosto de animatrônico"
                  className="w-14 h-14 object-cover rounded-full border-2 border-fuchsia-400/60"
                />
              ) : (
                <ImagePlus className="w-4 h-4 text-fuchsia-400" />
              )}
              <span className="text-[10px] font-semibold text-zinc-300">Rosto Animatrônico</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleImageFile(e, 'face')}
              />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
};
