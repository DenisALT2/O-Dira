import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Anchor,
  Bomb,
  Box,
  Clock,
  Flame,
  Hand,
  HeartPulse,
  Link2,
  Magnet,
  Pause,
  Play,
  RotateCcw,
  Snowflake,
  Trash2,
  UserPlus,
  Wind,
  Image as ImageIcon,
  Zap,
} from 'lucide-react';
import { casualSfx } from '../../../../shared/utils/casualAudio';
import { AccessibleTooltip } from '../../../../shared/ui';

const SVG_AVATAR_PRESETS: Array<{ id: string; label: string; dataUri: string }> = [
  {
    id: 'robo',
    label: 'Robô Cyber',
    dataUri:
      'data:image/svg+xml;utf8,' +
      encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="32" fill="#1e293b"/><rect x="14" y="18" width="36" height="28" rx="6" fill="#38bdf8"/><circle cx="24" cy="30" r="4" fill="#0f172a"/><circle cx="40" cy="30" r="4" fill="#0f172a"/><rect x="22" y="38" width="20" height="4" rx="2" fill="#0f172a"/></svg>'
      ),
  },
  {
    id: 'gato',
    label: 'Gato Neon',
    dataUri:
      'data:image/svg+xml;utf8,' +
      encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="32" fill="#4c1d95"/><polygon points="12,26 18,8 28,20" fill="#f472b6"/><polygon points="52,26 46,8 36,20" fill="#f472b6"/><circle cx="32" cy="34" r="18" fill="#f472b6"/><circle cx="25" cy="31" r="3.5" fill="#0f172a"/><circle cx="39" cy="31" r="3.5" fill="#0f172a"/><polygon points="32,36 28,40 36,40" fill="#be185d"/></svg>'
      ),
  },
  {
    id: 'alien',
    label: 'Alien Verde',
    dataUri:
      'data:image/svg+xml;utf8,' +
      encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="32" fill="#064e3b"/><ellipse cx="32" cy="34" rx="18" ry="20" fill="#4ade80"/><ellipse cx="24" cy="30" rx="5" ry="7" fill="#09090b"/><ellipse cx="40" cy="30" rx="5" ry="7" fill="#09090b"/><path d="M25 43 Q32 48 39 43" stroke="#09090b" stroke-width="2.5" fill="none"/></svg>'
      ),
  },
];
import {
  addRopeConnection,
  applyExplosion,
  applyKineticPulse,
  clearPlaygroundWorld,
  createPlaygroundWorld,
  findNearestPoint,
  healRagdollAt,
  spawnProp,
  spawnRagdoll,
  stepPlaygroundWorld,
  toggleFreezeAt,
  type PlaygroundPoint,
  type PlaygroundSpawnKind,
  type PlaygroundToolId,
  type PlaygroundWorld,
} from '../../../../shared/utils/ragdollPlaygroundLogic';

interface RagdollPlaygroundGameProps {
  bestInteractions: number;
  onRecordInteractions: (count: number) => void;
}

const TOOLS: Array<{ id: PlaygroundToolId; label: string; hint: string; icon: typeof Hand }> = [
  { id: 'grab', label: 'Arrastar', hint: 'Segure e arremesse bonecos ou objetos', icon: Hand },
  { id: 'impulse', label: 'Pulso', hint: 'Dispara onda cinética no clique', icon: Zap },
  { id: 'bomb', label: 'Explosão', hint: 'Detona choque C4 e barris próximos', icon: Bomb },
  { id: 'rope', label: 'Corda', hint: 'Clique em 2 pontos para amarrar', icon: Link2 },
  { id: 'freeze', label: 'Congelar', hint: 'Trava ou libera objeto no ar', icon: Snowflake },
  { id: 'heal', label: 'Curar', hint: 'Restaura integridade do boneco', icon: HeartPulse },
];

const SPAWNS: Array<{ id: PlaygroundSpawnKind; label: string; icon: typeof Box }> = [
  { id: 'ragdoll', label: 'Boneco', icon: UserPlus },
  { id: 'crate', label: 'Caixa', icon: Box },
  { id: 'barrel', label: 'Barril TNT', icon: Flame },
  { id: 'spring', label: 'Mola', icon: Magnet },
  { id: 'anvil', label: 'Bigorna', icon: Anchor },
  { id: 'fan', label: 'Turbina', icon: Wind },
];

type RagdollSceneTheme = 'lab' | 'space' | 'park';

const SCENE_THEMES: Array<{ id: RagdollSceneTheme; label: string }> = [
  { id: 'lab', label: 'Laboratório' },
  { id: 'space', label: 'Arena Espacial' },
  { id: 'park', label: 'Parque' },
];

function drawSceneBackground(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  theme: RagdollSceneTheme,
  bulletTime: boolean,
  now: number
) {
  if (theme === 'space') {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, bulletTime ? '#050B1C' : '#070B18');
    grad.addColorStop(0.65, '#111633');
    grad.addColorStop(1, '#1A1E3D');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle nebula glow
    const neb = ctx.createRadialGradient(w * 0.72, h * 0.32, 20, w * 0.72, h * 0.32, 240);
    neb.addColorStop(0, 'rgba(139, 92, 246, 0.22)');
    neb.addColorStop(0.55, 'rgba(56, 189, 248, 0.08)');
    neb.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = neb;
    ctx.fillRect(0, 0, w, h);

    // Deterministic twinkling starfield
    for (let i = 0; i < 42; i++) {
      const sx = ((i * 197 + 43) % (w - 48)) + 24;
      const sy = ((i * 131 + 29) % (h - 90)) + 24;
      const alpha = 0.35 + 0.5 * Math.abs(Math.sin(now * 0.0018 + i * 1.7));
      ctx.fillStyle = i % 5 === 0 ? `rgba(125,211,252,${alpha})` : `rgba(248,250,252,${alpha})`;
      ctx.beginPath();
      ctx.arc(sx, sy, i % 4 === 0 ? 1.8 : 1.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sci-fi containment frame & neon deck
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 18, w - 36, h - 44);

    ctx.fillStyle = '#0F172A';
    ctx.fillRect(18, h - 26, w - 36, 26);
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(18, h - 26);
    ctx.lineTo(w - 18, h - 26);
    ctx.stroke();

    ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
    for (let x = 32; x < w - 44; x += 56) {
      ctx.fillRect(x, h - 20, 24, 3);
    }
    return;
  }

  if (theme === 'park') {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, bulletTime ? '#16344A' : '#1E4A68');
    sky.addColorStop(0.55, '#35748A');
    sky.addColorStop(1, '#265344');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Warm sun & clouds
    ctx.fillStyle = 'rgba(254, 240, 138, 0.22)';
    ctx.beginPath();
    ctx.arc(w - 135, 92, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(254, 249, 195, 0.55)';
    ctx.beginPath();
    ctx.arc(w - 135, 92, 22, 0, Math.PI * 2);
    ctx.fill();

    // Rolling distant hills
    ctx.fillStyle = 'rgba(22, 78, 56, 0.55)';
    ctx.beginPath();
    ctx.moveTo(18, h - 26);
    ctx.quadraticCurveTo(w * 0.28, h - 155, w * 0.56, h - 75);
    ctx.quadraticCurveTo(w * 0.8, h - 140, w - 18, h - 60);
    ctx.lineTo(w - 18, h - 26);
    ctx.closePath();
    ctx.fill();

    // Park trees
    for (const tx of [120, 310, 680, 845]) {
      ctx.fillStyle = '#3F2A1A';
      ctx.fillRect(tx - 6, h - 98, 12, 72);
      ctx.fillStyle = '#1E5B37';
      ctx.beginPath();
      ctx.arc(tx, h - 115, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2B7A4B';
      ctx.beginPath();
      ctx.arc(tx - 12, h - 122, 22, 0, Math.PI * 2);
      ctx.fill();
    }

    // Arena boundary & lush park turf
    ctx.strokeStyle = 'rgba(134, 239, 172, 0.38)';
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 18, w - 36, h - 44);

    ctx.fillStyle = '#14532D';
    ctx.fillRect(18, h - 26, w - 36, 26);
    ctx.fillStyle = '#22C55E';
    ctx.fillRect(18, h - 26, w - 36, 5);
    return;
  }

  // Default: Laboratório
  ctx.fillStyle = bulletTime ? '#0E1520' : '#11151C';
  ctx.fillRect(0, 0, w, h);

  // Subtle metric grid
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
  ctx.lineWidth = 1;
  const step = 40;
  ctx.beginPath();
  for (let x = 20; x < w; x += step) {
    ctx.moveTo(x, 18);
    ctx.lineTo(x, h - 26);
  }
  for (let y = 18; y < h - 26; y += step) {
    ctx.moveTo(18, y);
    ctx.lineTo(w - 18, y);
  }
  ctx.stroke();

  // Chamber border & reinforced floor
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 18, w - 36, h - 44);

  ctx.fillStyle = '#1E2530';
  ctx.fillRect(18, h - 26, w - 36, 26);
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(18, h - 26);
  ctx.lineTo(w - 18, h - 26);
  ctx.stroke();

  // Subtle hazard ticks on floor
  ctx.fillStyle = 'rgba(245, 158, 11, 0.28)';
  for (let x = 28; x < w - 40; x += 48) {
    ctx.fillRect(x, h - 21, 18, 4);
  }
}

function drawTexturedLimb(
  ctx: CanvasRenderingContext2D,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  width: number,
  baseColor: string,
  highlightColor: string,
  outline = '#090D14'
) {
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;

  ctx.lineCap = 'round';
  // Outer silhouette ink
  ctx.strokeStyle = outline;
  ctx.lineWidth = width + 3.5;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  ctx.stroke();

  // Base volume fill
  ctx.strokeStyle = baseColor;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  ctx.stroke();

  // Specular rim highlight along one side of the limb for 3D cylindrical volume
  ctx.strokeStyle = highlightColor;
  ctx.globalAlpha = 0.34;
  ctx.lineWidth = Math.max(2, width * 0.32);
  ctx.beginPath();
  ctx.moveTo(ax + nx * (width * 0.18), ay + ny * (width * 0.18));
  ctx.lineTo(bx + nx * (width * 0.18), by + ny * (width * 0.18));
  ctx.stroke();
  ctx.globalAlpha = 1;
}

export function RagdollPlaygroundGame({
  bestInteractions,
  onRecordInteractions,
}: RagdollPlaygroundGameProps) {
  const customHeadImgRef = useRef<HTMLImageElement | null>(null);
  const avatarFileInputRef = useRef<HTMLInputElement | null>(null);
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);
  const [customHeadLabel, setCustomHeadLabel] = useState<string | null>(null);

  const applyHeadAvatar = useCallback((src: string | null, label: string | null) => {
    if (!src) {
      customHeadImgRef.current = null;
      setCustomHeadLabel(null);
      return;
    }
    const img = new Image();
    img.onload = () => {
      customHeadImgRef.current = img;
      setCustomHeadLabel(label || 'Custom');
      casualSfx.match();
    };
    img.src = src;
  }, []);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const worldRef = useRef<PlaygroundWorld>(createPlaygroundWorld(960, 540));
  const toolRef = useRef<PlaygroundToolId>('grab');
  const sceneThemeRef = useRef<RagdollSceneTheme>('lab');
  const bulletTimeRef = useRef(false);
  const shockwavesRef = useRef<
    Array<{ x: number; y: number; r: number; maxR: number; color: string; alpha: number }>
  >([]);
  const trailsRef = useRef<
    Array<{ x: number; y: number; r: number; color: string; alpha: number }>
  >([]);
  const dragPointRef = useRef<PlaygroundPoint | null>(null);
  const ropeStartRef = useRef<string | null>(null);
  const pointerRef = useRef<{ x: number; y: number; prevX: number; prevY: number }>({
    x: 0,
    y: 0,
    prevX: 0,
    prevY: 0,
  });
  const onRecordRef = useRef(onRecordInteractions);
  onRecordRef.current = onRecordInteractions;

  const [tool, setTool] = useState<PlaygroundToolId>('grab');
  const [sceneTheme, setSceneTheme] = useState<RagdollSceneTheme>('lab');
  const [paused, setPaused] = useState(false);
  const [slowMo, setSlowMo] = useState(false);
  const [gravityEnabled, setGravityEnabled] = useState(true);
  const [counts, setCounts] = useState({ ragdolls: 1, props: 3, interactions: 0 });
  const [statusHint, setStatusHint] = useState('Arraste bonecos, dispare pulsos ou detone barris TNT.');

  useEffect(() => {
    toolRef.current = tool;
    ropeStartRef.current = null;
  }, [tool]);

  useEffect(() => {
    sceneThemeRef.current = sceneTheme;
  }, [sceneTheme]);

  useEffect(() => {
    bulletTimeRef.current = slowMo;
  }, [slowMo]);

  const syncCounts = () => {
    const w = worldRef.current;
    setCounts({
      ragdolls: w.ragdolls.length,
      props: w.props.length,
      interactions: w.totalInteractions,
    });
    if (w.totalInteractions > bestInteractions) {
      onRecordRef.current(w.totalInteractions);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space') {
        e.preventDefault();
        worldRef.current.paused = !worldRef.current.paused;
        setPaused(worldRef.current.paused);
      } else if (e.key.toLowerCase() === 't') {
        setSlowMo((prev) => {
          const next = !prev;
          bulletTimeRef.current = next;
          return next;
        });
      } else if (e.key.toLowerCase() === 'g') {
        worldRef.current.gravityEnabled = !worldRef.current.gravityEnabled;
        setGravityEnabled(worldRef.current.gravityEnabled);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();

    const render = (now: number) => {
      const rawDt = Math.min(0.035, (now - last) / 1000);
      last = now;
      const isBulletTime = bulletTimeRef.current;
      const simDt = isBulletTime ? rawDt * 0.35 : rawDt;

      const world = worldRef.current;
      world.slowMo = false;

      // Follow dragged joint smoothly
      if (dragPointRef.current) {
        const dp = dragPointRef.current;
        const p = pointerRef.current;
        const dx = p.x - dp.x;
        const dy = p.y - dp.y;
        dp.x += dx * 0.48;
        dp.y += dy * 0.48;
        dp.oldX = dp.x - (p.x - p.prevX) * 0.62;
        dp.oldY = dp.y - (p.y - p.prevY) * 0.62;
        p.prevX = p.x;
        p.prevY = p.y;
      }

      const prevBarrels = world.props.filter((pr) => pr.kind === 'barrel').map((pr) => {
        const pt = world.points.find((p) => p.id === pr.pointId);
        return { id: pr.id, x: pt?.x ?? 0, y: pt?.y ?? 0 };
      });

      stepPlaygroundWorld(world, simDt);

      // Detect detonated TNT barrels and emit shockwave rings
      if (prevBarrels.length > 0) {
        const aliveIds = new Set(world.props.map((pr) => pr.id));
        for (const b of prevBarrels) {
          if (!aliveIds.has(b.id)) {
            shockwavesRef.current.push({
              x: b.x,
              y: b.y,
              r: 14,
              maxR: 220,
              color: '#F97316',
              alpha: 0.95,
            });
          }
        }
      }

      // Record motion trails for fast-moving points
      if (!world.paused) {
        for (const pt of world.points) {
          const speed = Math.hypot(pt.x - pt.oldX, pt.y - pt.oldY);
          if (speed > 4.2) {
            trailsRef.current.push({
              x: pt.x,
              y: pt.y,
              r: Math.min(7, Math.max(2.5, pt.radius * 0.42)),
              color: isBulletTime ? '#38BDF8' : '#F59E0B',
              alpha: Math.min(0.6, speed * 0.045),
            });
          }
        }
        if (trailsRef.current.length > 140) {
          trailsRef.current.splice(0, trailsRef.current.length - 140);
        }
      }

      // Advance trails & shockwaves
      for (let i = trailsRef.current.length - 1; i >= 0; i--) {
        trailsRef.current[i].alpha -= rawDt * (isBulletTime ? 0.95 : 2.1);
        if (trailsRef.current[i].alpha <= 0) trailsRef.current.splice(i, 1);
      }
      for (let i = shockwavesRef.current.length - 1; i >= 0; i--) {
        const sw = shockwavesRef.current[i];
        sw.r += (sw.maxR - sw.r) * Math.min(1, rawDt * 8.5) + rawDt * 90;
        sw.alpha -= rawDt * 1.9;
        if (sw.alpha <= 0 || sw.r >= sw.maxR) shockwavesRef.current.splice(i, 1);
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const sx = world.shake > 0 ? (Math.random() - 0.5) * 16 * world.shake * world.shake : 0;
          const sy = world.shake > 0 ? (Math.random() - 0.5) * 16 * world.shake * world.shake : 0;

          ctx.save();
          ctx.translate(sx, sy);
          drawSceneBackground(ctx, world.width, world.height, sceneThemeRef.current, isBulletTime, now);

          // Draw motion trails behind ragdolls & props
          for (const tr of trailsRef.current) {
            ctx.globalAlpha = Math.max(0, tr.alpha);
            ctx.fillStyle = tr.color;
            ctx.beginPath();
            ctx.arc(tr.x, tr.y, tr.r, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;

          const pointMap = new Map<string, PlaygroundPoint>();
          for (const p of world.points) pointMap.set(p.id, p);

          // Draw ropes
          for (const s of world.sticks) {
            if (s.kind !== 'rope' || s.broken) continue;
            const a = pointMap.get(s.a);
            const b = pointMap.get(s.b);
            if (!a || !b) continue;
            ctx.strokeStyle = '#FACC15';
            ctx.lineWidth = 2.5;
            ctx.setLineDash([6, 4]);
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
            ctx.setLineDash([]);
          }

          // Rope preview line
          if (toolRef.current === 'rope' && ropeStartRef.current) {
            const startPt = pointMap.get(ropeStartRef.current);
            if (startPt) {
              ctx.strokeStyle = 'rgba(250, 204, 21, 0.7)';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.moveTo(startPt.x, startPt.y);
              ctx.lineTo(pointerRef.current.x, pointerRef.current.y);
              ctx.stroke();
            }
          }

          // Draw richly textured props
          for (const prop of world.props) {
            const pt = pointMap.get(prop.pointId);
            if (!pt) continue;
            ctx.save();
            ctx.translate(pt.x, pt.y);
            if (!pt.pinned) ctx.rotate(prop.angle);

            if (prop.kind === 'crate') {
              const hw = prop.width / 2;
              const hh = prop.height / 2;
              const wg = ctx.createLinearGradient(-hw, -hh, hw, hh);
              wg.addColorStop(0, '#B45309');
              wg.addColorStop(0.5, '#92400E');
              wg.addColorStop(1, '#5C2606');
              ctx.fillStyle = wg;
              ctx.fillRect(-hw, -hh, prop.width, prop.height);
              // Plank grooves
              ctx.strokeStyle = 'rgba(40, 16, 4, 0.55)';
              ctx.lineWidth = 1.5;
              for (let py = -hh + 11; py < hh; py += 11) {
                ctx.beginPath();
                ctx.moveTo(-hw, py);
                ctx.lineTo(hw, py);
                ctx.stroke();
              }
              // Diagonal brace + metal corner rivets
              ctx.strokeStyle = '#D97706';
              ctx.lineWidth = 3;
              ctx.beginPath();
              ctx.moveTo(-hw + 5, -hh + 5);
              ctx.lineTo(hw - 5, hh - 5);
              ctx.moveTo(hw - 5, -hh + 5);
              ctx.lineTo(-hw + 5, hh - 5);
              ctx.stroke();
              ctx.strokeStyle = '#451A03';
              ctx.lineWidth = 2.5;
              ctx.strokeRect(-hw, -hh, prop.width, prop.height);
              ctx.fillStyle = '#94A3B8';
              for (const [rx, ry] of [[-hw + 5, -hh + 5], [hw - 5, -hh + 5], [-hw + 5, hh - 5], [hw - 5, hh - 5]]) {
                ctx.beginPath();
                ctx.arc(rx, ry, 2, 0, Math.PI * 2);
                ctx.fill();
              }
            } else if (prop.kind === 'barrel') {
              const hw = prop.width / 2;
              const hh = prop.height / 2;
              const bg = ctx.createLinearGradient(-hw, 0, hw, 0);
              bg.addColorStop(0, '#7F1D1D');
              bg.addColorStop(0.35, '#EF4444');
              bg.addColorStop(0.7, '#DC2626');
              bg.addColorStop(1, '#450A0A');
              ctx.fillStyle = bg;
              ctx.beginPath();
              ctx.roundRect(-hw, -hh, prop.width, prop.height, 4);
              ctx.fill();
              // Steel barrel hoops
              ctx.fillStyle = '#334155';
              ctx.fillRect(-hw - 1, -hh + 6, prop.width + 2, 4);
              ctx.fillRect(-hw - 1, hh - 10, prop.width + 2, 4);
              ctx.fillStyle = '#FEF08A';
              ctx.fillRect(-hw + 2, -9, prop.width - 4, 18);
              ctx.fillStyle = '#991B1B';
              ctx.font = 'bold 10px monospace';
              ctx.textAlign = 'center';
              ctx.fillText('TNT', 0, 4);
              ctx.strokeStyle = '#2B0707';
              ctx.lineWidth = 2;
              ctx.strokeRect(-hw, -hh, prop.width, prop.height);
            } else if (prop.kind === 'spring') {
              const sg = ctx.createLinearGradient(-prop.width / 2, -10, prop.width / 2, -2);
              sg.addColorStop(0, '#0284C7');
              sg.addColorStop(0.5, '#38BDF8');
              sg.addColorStop(1, '#0369A1');
              ctx.fillStyle = sg;
              ctx.beginPath();
              ctx.roundRect(-prop.width / 2, -prop.height / 2, prop.width, 9, 3);
              ctx.fill();
              ctx.strokeStyle = '#CBD5E1';
              ctx.lineWidth = 3;
              ctx.beginPath();
              ctx.moveTo(-18, -1);
              ctx.lineTo(18, 4);
              ctx.lineTo(-18, 10);
              ctx.stroke();
            } else if (prop.kind === 'anvil') {
              const ag = ctx.createLinearGradient(0, -16, 0, 16);
              ag.addColorStop(0, '#94A3B8');
              ag.addColorStop(0.35, '#475569');
              ag.addColorStop(1, '#1E293B');
              ctx.fillStyle = ag;
              ctx.strokeStyle = '#090D14';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.moveTo(-26, -14);
              ctx.lineTo(26, -14);
              ctx.lineTo(16, 4);
              ctx.lineTo(22, 16);
              ctx.lineTo(-22, 16);
              ctx.lineTo(-16, 4);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
              // Specular steel top edge
              ctx.strokeStyle = 'rgba(255,255,255,0.4)';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.moveTo(-22, -11);
              ctx.lineTo(22, -11);
              ctx.stroke();
            } else if (prop.kind === 'fan') {
              const fg = ctx.createLinearGradient(-20, -22, 20, 22);
              fg.addColorStop(0, '#334155');
              fg.addColorStop(1, '#0F172A');
              ctx.fillStyle = fg;
              ctx.strokeStyle = '#38BDF8';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.roundRect(-20, -22, 40, 44, 5);
              ctx.fill();
              ctx.stroke();
              // Spinning rotor grill
              const bladeShift = Math.sin(now * 0.03) * 10;
              ctx.strokeStyle = '#7DD3FC';
              ctx.lineWidth = 2.5;
              ctx.beginPath();
              ctx.moveTo(0, -14);
              ctx.lineTo(0, 14);
              ctx.moveTo(-10, bladeShift);
              ctx.lineTo(10, -bladeShift);
              ctx.stroke();
              // Wind streaks
              const phase = (now * 0.015) % 40;
              ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
              ctx.lineWidth = 1.5;
              for (let row = -14; row <= 14; row += 14) {
                ctx.beginPath();
                ctx.moveTo(26 + phase, row);
                ctx.lineTo(74 + phase, row);
                ctx.stroke();
              }
            }

            if (pt.frozen) {
              ctx.strokeStyle = '#7DD3FC';
              ctx.lineWidth = 2;
              ctx.strokeRect(-prop.width / 2 - 4, -prop.height / 2 - 4, prop.width + 8, prop.height + 8);
            }
            ctx.restore();
          }

          // Draw richly textured articulated ragdolls
          for (const rag of world.ragdolls) {
            const p = {
              head: pointMap.get(rag.pointIds.head),
              neck: pointMap.get(rag.pointIds.neck),
              chest: pointMap.get(rag.pointIds.chest),
              pelvis: pointMap.get(rag.pointIds.pelvis),
              elbowL: pointMap.get(rag.pointIds.elbowL),
              handL: pointMap.get(rag.pointIds.handL),
              elbowR: pointMap.get(rag.pointIds.elbowR),
              handR: pointMap.get(rag.pointIds.handR),
              kneeL: pointMap.get(rag.pointIds.kneeL),
              footL: pointMap.get(rag.pointIds.footL),
              kneeR: pointMap.get(rag.pointIds.kneeR),
              footR: pointMap.get(rag.pointIds.footR),
            };
            if (!p.head || !p.neck || !p.chest || !p.pelvis) continue;
            const flash = rag.hitFlash > 0;
            const skin = flash ? '#FCA5A5' : '#F3CFA4';
            const skinHi = flash ? '#FEE2E2' : '#FEF3C7';
            const shirt = flash ? '#EF4444' : rag.shirtColor;
            const pants = flash ? '#991B1B' : rag.pantsColor;

            // Ground shadow beneath pelvis
            const floorY = world.height - 26;
            const heightAbove = Math.max(0, floorY - p.pelvis.y);
            const shadowScale = Math.max(0.25, 1 - heightAbove / 420);
            ctx.fillStyle = `rgba(0, 0, 0, ${0.32 * shadowScale})`;
            ctx.beginPath();
            ctx.ellipse(p.pelvis.x, floorY - 2, 26 * shadowScale, 5 * shadowScale, 0, 0, Math.PI * 2);
            ctx.fill();

            // Back limbs (legs + boot tips + arm + sleeve)
            if (p.kneeL && p.footL) {
              drawTexturedLimb(ctx, p.pelvis.x, p.pelvis.y, p.kneeL.x, p.kneeL.y, 10, pants, '#94A3B8');
              drawTexturedLimb(ctx, p.kneeL.x, p.kneeL.y, p.footL.x, p.footL.y, 9, '#1E293B', '#64748B');
              ctx.fillStyle = '#0F172A';
              ctx.beginPath();
              ctx.arc(p.footL.x, p.footL.y, 5.5, 0, Math.PI * 2);
              ctx.fill();
            }
            if (p.elbowL && p.handL) {
              drawTexturedLimb(ctx, p.neck.x, p.neck.y, p.elbowL.x, p.elbowL.y, 9, shirt, '#FFFFFF');
              drawTexturedLimb(ctx, p.elbowL.x, p.elbowL.y, p.handL.x, p.handL.y, 7.5, skin, skinHi);
            }

            // Armored Jacket Torso with tactical belt & vest highlight
            drawTexturedLimb(ctx, p.neck.x, p.neck.y, p.chest.x, p.chest.y, 17, shirt, '#FFFFFF');
            drawTexturedLimb(ctx, p.chest.x, p.chest.y, p.pelvis.x, p.pelvis.y, 15, shirt, '#E2E8F0');
            // Belt buckle at pelvis
            ctx.fillStyle = '#0F172A';
            ctx.beginPath();
            ctx.arc(p.pelvis.x, p.pelvis.y, 7.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#F59E0B';
            ctx.fillRect(p.pelvis.x - 3, p.pelvis.y - 2.5, 6, 5);

            // Front limbs
            if (p.kneeR && p.footR) {
              drawTexturedLimb(ctx, p.pelvis.x, p.pelvis.y, p.kneeR.x, p.kneeR.y, 10, pants, '#CBD5E1');
              drawTexturedLimb(ctx, p.kneeR.x, p.kneeR.y, p.footR.x, p.footR.y, 9, '#1E293B', '#64748B');
              ctx.fillStyle = '#0F172A';
              ctx.beginPath();
              ctx.arc(p.footR.x, p.footR.y, 5.5, 0, Math.PI * 2);
              ctx.fill();
            }
            if (p.elbowR && p.handR) {
              drawTexturedLimb(ctx, p.neck.x, p.neck.y, p.elbowR.x, p.elbowR.y, 9, shirt, '#FFFFFF');
              drawTexturedLimb(ctx, p.elbowR.x, p.elbowR.y, p.handR.x, p.handR.y, 7.5, skin, skinHi);
            }

            // Sculpted Head with radial skin shading, hair tuft, and expressive eyes
            const headAngle = Math.atan2(p.head.y - p.neck.y, p.head.x - p.neck.x) + Math.PI / 2;
            ctx.save();
            ctx.translate(p.head.x, p.head.y);
            ctx.rotate(headAngle);

            const headGrad = ctx.createRadialGradient(-4, -5, 2, 0, 0, p.head.radius);
            headGrad.addColorStop(0, skinHi);
            headGrad.addColorStop(0.55, skin);
            headGrad.addColorStop(1, flash ? '#B91C1C' : '#C28D5E');
            ctx.fillStyle = headGrad;
            ctx.strokeStyle = p.head.frozen ? '#38BDF8' : '#090D14';
            ctx.lineWidth = p.head.frozen ? 3 : 2;
            ctx.beginPath();
            ctx.arc(0, 0, p.head.radius, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            if (customHeadImgRef.current) {
              ctx.save();
              ctx.beginPath();
              ctx.arc(0, 0, p.head.radius - 1, 0, Math.PI * 2);
              ctx.clip();
              const r = p.head.radius;
              ctx.drawImage(customHeadImgRef.current, -r, -r, r * 2, r * 2);
              ctx.restore();
              ctx.restore();
              continue;
            }

            // Hair cap / headband accent
            ctx.fillStyle = '#1E293B';
            ctx.beginPath();
            ctx.arc(0, -3, p.head.radius - 0.5, Math.PI * 1.08, Math.PI * 1.92);
            ctx.fill();
            ctx.strokeStyle = shirt;
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(-p.head.radius + 2, -5);
            ctx.lineTo(p.head.radius - 2, -5);
            ctx.stroke();

            // Expressive eyes (X X if knocked out)
            ctx.strokeStyle = '#0F172A';
            ctx.lineWidth = 1.8;
            if (rag.knockedOut) {
              for (const ox of [-4.5, 4.5]) {
                ctx.beginPath();
                ctx.moveTo(ox - 2.2, -1);
                ctx.lineTo(ox + 2.2, 3.2);
                ctx.moveTo(ox + 2.2, -1);
                ctx.lineTo(ox - 2.2, 3.2);
                ctx.stroke();
              }
            } else {
              ctx.fillStyle = '#FFFFFF';
              ctx.beginPath();
              ctx.arc(-4.5, 0.5, 2.8, 0, Math.PI * 2);
              ctx.arc(4.5, 0.5, 2.8, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#0F172A';
              ctx.beginPath();
              ctx.arc(-4.2, 0.8, 1.5, 0, Math.PI * 2);
              ctx.arc(4.8, 0.8, 1.5, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();

            // Compact overhead HP bar only when damaged
            if (rag.health < rag.maxHealth) {
              const barW = 32;
              const bx = p.head.x - barW / 2;
              const by = p.head.y - 25;
              ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
              ctx.fillRect(bx, by, barW, 4);
              ctx.fillStyle = rag.health > 40 ? '#22C55E' : '#EF4444';
              ctx.fillRect(bx, by, barW * (rag.health / rag.maxHealth), 4);
            }
          }

          // Expanding shockwave rings (TNT barrels, explosions, kinetic pulses)
          for (const sw of shockwavesRef.current) {
            ctx.save();
            ctx.globalAlpha = Math.max(0, sw.alpha);
            ctx.strokeStyle = sw.color;
            ctx.lineWidth = Math.max(1.5, 6 * sw.alpha);
            ctx.beginPath();
            ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
            ctx.stroke();

            ctx.strokeStyle = '#FEF08A';
            ctx.lineWidth = Math.max(1, 2.5 * sw.alpha);
            ctx.beginPath();
            ctx.arc(sw.x, sw.y, Math.max(4, sw.r * 0.72), 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }

          // Particles
          for (const pt of world.particles) {
            ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
            ctx.fillStyle = pt.color;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;

          // Bullet-time 0.35x cyan frame & status badge inside chamber
          if (isBulletTime) {
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
            ctx.lineWidth = 6;
            ctx.strokeRect(21, 21, world.width - 42, world.height - 50);
          }
          if (isBulletTime || world.paused) {
            ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
            ctx.fillRect(28, 28, 152, 24);
            ctx.fillStyle = world.paused ? '#F59E0B' : '#38BDF8';
            ctx.font = 'bold 11px monospace';
            ctx.textAlign = 'left';
            ctx.fillText(world.paused ? 'PAUSADO [ESPAÇO]' : 'BULLET TIME 0.35x', 36, 44);
          }

          ctx.restore();
        }
      }

      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, []);

  const toCanvasCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const w = worldRef.current;
    return {
      x: ((e.clientX - rect.left) / Math.max(1, rect.width)) * w.width,
      y: ((e.clientY - rect.top) / Math.max(1, rect.height)) * w.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const pos = toCanvasCoords(e);
    pointerRef.current = { x: pos.x, y: pos.y, prevX: pos.x, prevY: pos.y };
    const world = worldRef.current;
    const currentTool = toolRef.current;

    if (currentTool === 'grab') {
      const hit = findNearestPoint(world, pos.x, pos.y, 44);
      if (hit) {
        dragPointRef.current = hit;
        casualSfx.click();
      }
    } else if (currentTool === 'impulse') {
      applyKineticPulse(world, pos.x, pos.y, 0, -1);
      shockwavesRef.current.push({
        x: pos.x,
        y: pos.y,
        r: 10,
        maxR: 155,
        color: '#38BDF8',
        alpha: 0.9,
      });
      casualSfx.zap();
      setStatusHint('Onda cinética disparada!');
      syncCounts();
    } else if (currentTool === 'bomb') {
      applyExplosion(world, pos.x, pos.y, 215, 26);
      shockwavesRef.current.push({
        x: pos.x,
        y: pos.y,
        r: 14,
        maxR: 235,
        color: '#F97316',
        alpha: 1,
      });
      casualSfx.explosion();
      setStatusHint('Explosão C4 detonada!');
      syncCounts();
    } else if (currentTool === 'rope') {
      const hit = findNearestPoint(world, pos.x, pos.y, 46);
      if (!hit) {
        ropeStartRef.current = null;
        return;
      }
      if (!ropeStartRef.current) {
        ropeStartRef.current = hit.id;
        setStatusHint('Agora clique no segundo ponto para amarrar a corda.');
        casualSfx.click();
      } else {
        const created = addRopeConnection(world, ropeStartRef.current, hit.id);
        ropeStartRef.current = null;
        if (created) {
          casualSfx.switch();
          setStatusHint('Corda conectada!');
          syncCounts();
        }
      }
    } else if (currentTool === 'freeze') {
      if (toggleFreezeAt(world, pos.x, pos.y)) {
        casualSfx.switch();
        setStatusHint('Estado de congelamento alternado.');
        syncCounts();
      }
    } else if (currentTool === 'heal') {
      if (healRagdollAt(world, pos.x, pos.y)) {
        casualSfx.gem();
        setStatusHint('Boneco restaurado para 100%!');
        syncCounts();
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pos = toCanvasCoords(e);
    pointerRef.current.prevX = pointerRef.current.x;
    pointerRef.current.prevY = pointerRef.current.y;
    pointerRef.current.x = pos.x;
    pointerRef.current.y = pos.y;
  };

  const handlePointerUp = () => {
    if (dragPointRef.current) {
      dragPointRef.current = null;
      worldRef.current.totalInteractions += 1;
      syncCounts();
    }
  };

  const handleSpawn = (kind: PlaygroundSpawnKind) => {
    const w = worldRef.current;
    const x = 180 + Math.random() * (w.width - 360);
    const y = kind === 'spring' ? w.height - 40 : 120 + Math.random() * 140;
    if (kind === 'ragdoll') {
      spawnRagdoll(w, x, y);
      setStatusHint(`Boneco #${w.ragdolls.length} inserido na câmara.`);
    } else {
      spawnProp(w, kind, x, y);
      setStatusHint(`Objeto "${SPAWNS.find((s) => s.id === kind)?.label}" inserido.`);
    }
    w.totalInteractions += 1;
    casualSfx.blockPlace();
    syncCounts();
  };

  const handleResetChamber = () => {
    worldRef.current = createPlaygroundWorld(960, 540);
    trailsRef.current = [];
    shockwavesRef.current = [];
    setPaused(false);
    setSlowMo(false);
    bulletTimeRef.current = false;
    setGravityEnabled(true);
    setStatusHint('Câmara reiniciada com 1 boneco e itens de teste.');
    casualSfx.click();
    syncCounts();
  };

  const handleClearAll = () => {
    clearPlaygroundWorld(worldRef.current);
    trailsRef.current = [];
    shockwavesRef.current = [];
    setStatusHint('Câmara limpa. Use os botões acima para adicionar bonecos ou objetos.');
    casualSfx.blockBreak();
    syncCounts();
  };

  return (
    <div className="flex flex-col h-full bg-[#0B0F17] text-slate-100 select-none">
      {/* Compact Top Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-slate-800 bg-[#111722] shrink-0">
        <div className="flex flex-wrap items-center gap-1.5">
          {SPAWNS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => handleSpawn(id)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-xs font-medium text-slate-100 transition-colors cursor-pointer"
            >
              <Icon className="w-3.5 h-3.5 text-amber-400" />
              <span>+ {label}</span>
            </button>
          ))}
          <AccessibleTooltip
            title="Bonecos Customizados"
            content="Importe uma imagem local ou escolha um Avatar SVG para aplicar diretamente na cabeça articulada do boneco."
            side="bottom"
          >
            <button
              type="button"
              onClick={() => setAvatarModalOpen(true)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                customHeadLabel
                  ? 'border-fuchsia-400/60 bg-fuchsia-500/20 text-fuchsia-200'
                  : 'border-slate-700 bg-slate-800/90 hover:bg-slate-700 text-slate-100'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5 text-fuchsia-400" />
              <span>{customHeadLabel ? `Avatar: ${customHeadLabel}` : 'Importar Avatar/Imagem'}</span>
            </button>
          </AccessibleTooltip>
          <input
            ref={avatarFileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const reader = new FileReader();
              reader.onload = () => {
                if (typeof reader.result === 'string') {
                  applyHeadAvatar(reader.result, file.name.slice(0, 14));
                  setAvatarModalOpen(false);
                }
              };
              reader.readAsDataURL(file);
              e.target.value = '';
            }}
          />
          {avatarModalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
              <div className="w-full max-w-sm rounded-2xl border border-slate-700 bg-[#111722] p-4 shadow-2xl space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                    <ImageIcon className="w-4 h-4 text-fuchsia-400" />
                    Importar Avatar / Imagem
                  </h3>
                  <button
                    type="button"
                    onClick={() => setAvatarModalOpen(false)}
                    className="text-xs text-slate-400 hover:text-white px-2 py-1 rounded bg-slate-800"
                  >
                    Fechar
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => avatarFileInputRef.current?.click()}
                  className="w-full py-2.5 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-500 text-white font-bold text-xs cursor-pointer"
                >
                  Enviar Imagem do Dispositivo (PNG / JPG / SVG)
                </button>
                <div className="space-y-1.5">
                  <div className="text-[11px] text-slate-400 font-semibold">Ou escolha um Avatar SVG:</div>
                  <div className="grid grid-cols-3 gap-2">
                    {SVG_AVATAR_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          applyHeadAvatar(preset.dataUri, preset.label);
                          setAvatarModalOpen(false);
                        }}
                        className="flex flex-col items-center gap-1.5 p-2 rounded-xl border border-slate-700 bg-slate-900/70 hover:border-fuchsia-400/60 cursor-pointer"
                      >
                        <img src={preset.dataUri} alt={preset.label} className="w-10 h-10 rounded-full" />
                        <span className="text-[10px] text-slate-200">{preset.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
                {customHeadLabel && (
                  <button
                    type="button"
                    onClick={() => {
                      applyHeadAvatar(null, null);
                      setAvatarModalOpen(false);
                    }}
                    className="w-full py-1.5 rounded-lg border border-slate-700 text-xs text-slate-300 hover:text-white"
                  >
                    Restaurar Cabeça Padrão
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              worldRef.current.paused = !worldRef.current.paused;
              setPaused(worldRef.current.paused);
            }}
            aria-label={paused ? 'Retomar física' : 'Pausar física'}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              paused ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
            }`}
          >
            {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            <span>{paused ? 'Retomar' : 'Pausar'}</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              setSlowMo((prev) => {
                const next = !prev;
                bulletTimeRef.current = next;
                return next;
              });
            }}
            aria-label="Alternar câmera lenta bullet time 0.35x"
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              slowMo ? 'bg-sky-500 text-slate-950 font-bold' : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>0.35x</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              worldRef.current.gravityEnabled = !worldRef.current.gravityEnabled;
              setGravityEnabled(worldRef.current.gravityEnabled);
            }}
            aria-label="Alternar gravidade"
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              gravityEnabled
                ? 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                : 'bg-indigo-500 text-white'
            }`}
          >
            {gravityEnabled ? 'Gravidade: ON' : 'Gravidade: 0G'}
          </button>

          <button
            type="button"
            onClick={handleResetChamber}
            aria-label="Reiniciar câmara"
            title="Reiniciar câmara"
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={handleClearAll}
            aria-label="Limpar tudo"
            title="Limpar tudo"
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-red-900/70 text-slate-200 hover:text-red-200 transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main Arena + Left Tool Dock */}
      <div className="flex-1 min-h-0 flex">
        <aside className="w-40 shrink-0 border-r border-slate-800 bg-[#0F141F] p-2 flex flex-col gap-1.5 overflow-y-auto">
          <p className="text-[11px] font-semibold text-slate-400 px-1.5 pb-1">Ferramentas</p>
          {TOOLS.map(({ id, label, icon: Icon }) => {
            const active = tool === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setTool(id);
                  setStatusHint(TOOLS.find((t) => t.id === id)?.hint || '');
                  casualSfx.click();
                }}
                className={`flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-left transition-colors cursor-pointer ${
                  active
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    : 'text-slate-300 hover:bg-slate-800/80 border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}

          <div className="pt-2.5 mt-1 border-t border-slate-800/80 space-y-1">
            <p className="text-[11px] font-semibold text-slate-400 px-1.5">Cenário</p>
            {SCENE_THEMES.map((sc) => {
              const active = sceneTheme === sc.id;
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => {
                    setSceneTheme(sc.id);
                    sceneThemeRef.current = sc.id;
                    setStatusHint(`Cenário alterado para ${sc.label}.`);
                    casualSfx.click();
                  }}
                  className={`w-full px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-sky-500/20 text-sky-300 border border-sky-400/45'
                      : 'text-slate-300 hover:bg-slate-800/80 border border-transparent'
                  }`}
                >
                  {sc.label}
                </button>
              );
            })}
          </div>

          <div className="mt-auto pt-3 border-t border-slate-800/80 px-1.5 space-y-1 text-[11px] text-slate-400 tabular-nums">
            <div>Bonecos: <span className="text-slate-100 font-semibold">{counts.ragdolls}</span></div>
            <div>Objetos: <span className="text-slate-100 font-semibold">{counts.props}</span></div>
            <div>Ações: <span className="text-amber-300 font-semibold">{counts.interactions}</span></div>
          </div>
        </aside>

        <div className="flex-1 min-w-0 flex flex-col p-3 gap-2">
          <div className="flex-1 min-h-[340px] flex items-center justify-center bg-[#090C12] rounded-xl border border-slate-800 overflow-hidden">
            <canvas
              ref={canvasRef}
              width={960}
              height={540}
              data-testid="ragdoll-playground-canvas"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="w-full h-full object-contain cursor-crosshair touch-none"
            />
          </div>

          <div className="flex items-center justify-between text-xs text-slate-400 px-1">
            <span>{statusHint}</span>
            <span className="hidden sm:inline text-slate-500">
              Espaço Pausar · T Câmera Lenta · G Gravidade
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
