import { useTouchPinchPan } from '../../hooks/useTouchPinchPan';
import { useEffect, useRef, useState } from 'react';
import {
  Circle as CircleIcon,
  CloudFog,
  Crosshair,
  Eye,
  EyeOff,
  Grid,
  Hand,
  Image as ImageIcon,
  MousePointer2,
  Pencil,
  Plus,
  Ruler,
  StickyNote,
  Trash2,
  Triangle,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  RpgGridType,
  RpgMap,
  RpgMapPing,
  RpgRole,
  RpgToken,
  RpgTokenAlignment,
  RpgTokenCondition,
} from '../../types/rpg';
import { generateId } from '../../utils/vaultLogic';
import { AccessibleTooltip } from '../../components/ui';
import { playUiSound } from '../../services/uiSoundService';

type VttTool =
  | 'select'
  | 'pan'
  | 'ruler'
  | 'cone'
  | 'circle'
  | 'draw'
  | 'fog_reveal'
  | 'fog_hide'
  | 'ping'
  | 'note';

const ALIGNMENT_COLORS: Record<RpgTokenAlignment, string> = {
  ally: '#10B981',
  enemy: '#EF4444',
  neutral: '#94A3B8',
  boss: '#F59E0B',
};

const ALL_CONDITIONS: Array<{ id: RpgTokenCondition; label: string; short: string }> = [
  { id: 'caido', label: 'Caído', short: 'C' },
  { id: 'atordoado', label: 'Atordoado', short: 'A' },
  { id: 'envenenado', label: 'Envenenado', short: 'V' },
  { id: 'oculto', label: 'Oculto', short: 'O' },
  { id: 'concentrando', label: 'Concentrando', short: 'K' },
  { id: 'sangrando', label: 'Sangrando', short: 'S' },
  { id: 'inspirado', label: 'Inspirado', short: 'I' },
];

export interface RpgTabletopVttProps {
  map: RpgMap;
  role: RpgRole;
  pings: RpgMapPing[];
  onUpdateMap: (updater: (prev: RpgMap) => RpgMap) => void;
  onTokenMoved?: (tokenId: string, x: number, y: number) => void;
  onEmitPing: (x: number, y: number) => void;
  onPickMapImage: () => void;
  onPickTokenImage: (tokenId: string) => void;
}

export function RpgTabletopVtt({
  map,
  role,
  pings,
  onUpdateMap,
  onTokenMoved,
  onEmitPing,
  onPickMapImage,
  onPickTokenImage,
}: RpgTabletopVttProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const bgImageRef = useRef<HTMLImageElement | null>(null);
  const tokenImagesRef = useRef<Map<string, HTMLImageElement>>(new Map());

  const [tool, setTool] = useState<VttTool>('select');
  const [zoom, setZoom] = useState(0.85);
  const [pan, setPan] = useState({ x: 40, y: 40 });
  const { touchHandlers: pinchPanHandlers } = useTouchPinchPan({
    onPinchZoom: (ratio) => setZoom((z) => Math.max(0.3, Math.min(2.5, +(z * ratio).toFixed(3)))),
    onPan: (dx, dy) => setPan((p) => ({ x: p.x + dx, y: p.y + dy })),
  });
  const [selectedTokenId, setSelectedTokenId] = useState<string | null>(null);
  const [drawColor, setDrawColor] = useState('#38BDF8');
  const [spacePressed, setSpacePressed] = useState(false);

  // Interactive drag state
  const dragRef = useRef<{
    kind: 'pan' | 'token' | 'measure' | 'draw' | 'fog';
    startScreenX: number;
    startScreenY: number;
    startPanX: number;
    startPanY: number;
    tokenId?: string;
    worldStartX: number;
    worldStartY: number;
    worldCurrX: number;
    worldCurrY: number;
    points: Array<{ x: number; y: number }>;
  } | null>(null);

  const [measurePreview, setMeasurePreview] = useState<{
    kind: 'ruler' | 'cone' | 'circle';
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  } | null>(null);

  // Load map background image
  useEffect(() => {
    if (!map.imageUrl) {
      bgImageRef.current = null;
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = map.imageUrl;
    img.onload = () => {
      bgImageRef.current = img;
    };
  }, [map.imageUrl]);

  // Load token images
  useEffect(() => {
    map.tokens.forEach((tok) => {
      if (tok.imageUrl && !tokenImagesRef.current.has(tok.imageUrl)) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.src = tok.imageUrl;
        img.onload = () => {
          tokenImagesRef.current.set(tok.imageUrl!, img);
        };
      }
    });
  }, [map.tokens]);

  // Spacebar for quick pan
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
        setSpacePressed(true);
      }
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(false);
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, []);

  const screenToWorld = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left - pan.x) / zoom,
      y: (clientY - rect.top - pan.y) / zoom,
    };
  };

  // 60 FPS Render Loop
  useEffect(() => {
    let rafId = 0;

    const render = () => {
      const canvas = canvasRef.current;
      const parent = containerRef.current;
      if (canvas && parent) {
        const dpr = window.devicePixelRatio || 1;
        const w = parent.clientWidth;
        const h = parent.clientHeight;
        if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
          canvas.width = Math.floor(w * dpr);
          canvas.height = Math.floor(h * dpr);
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.fillStyle = '#090b10';
          ctx.fillRect(0, 0, w, h);

          ctx.save();
          ctx.translate(pan.x, pan.y);
          ctx.scale(zoom, zoom);

          // 1. Map surface
          ctx.fillStyle = map.backgroundColor || '#12151f';
          ctx.fillRect(0, 0, map.width, map.height);
          if (bgImageRef.current) {
            ctx.drawImage(bgImageRef.current, 0, 0, map.width, map.height);
          }

          // 2. Grid (Square or Hex)
          const gs = Math.max(20, map.gridSize || 48);
          ctx.strokeStyle = map.gridColor || 'rgba(255,255,255,0.12)';
          ctx.lineWidth = 1 / zoom;
          if (map.gridType === 'square') {
            ctx.beginPath();
            for (let x = 0; x <= map.width; x += gs) {
              ctx.moveTo(x, 0);
              ctx.lineTo(x, map.height);
            }
            for (let y = 0; y <= map.height; y += gs) {
              ctx.moveTo(0, y);
              ctx.lineTo(map.width, y);
            }
            ctx.stroke();
          } else if (map.gridType === 'hex') {
            const r = gs * 0.58;
            const dx = r * 1.5;
            const dy = r * Math.sqrt(3);
            ctx.beginPath();
            for (let col = 0; col * dx < map.width + r; col += 1) {
              for (let row = 0; row * dy < map.height + r; row += 1) {
                const cx = col * dx;
                const cy = row * dy + (col % 2 === 1 ? dy / 2 : 0);
                for (let i = 0; i < 6; i += 1) {
                  const ang = (Math.PI / 3) * i;
                  const px = cx + r * Math.cos(ang);
                  const py = cy + r * Math.sin(ang);
                  if (i === 0) ctx.moveTo(px, py);
                  else ctx.lineTo(px, py);
                }
                ctx.closePath();
              }
            }
            ctx.stroke();
          }

          // 3. Freehand Strokes
          map.strokes.forEach((st) => {
            if (st.points.length < 2) return;
            ctx.strokeStyle = st.color;
            ctx.lineWidth = st.width;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.beginPath();
            st.points.forEach((pt, idx) => {
              if (idx === 0) ctx.moveTo(pt.x, pt.y);
              else ctx.lineTo(pt.x, pt.y);
            });
            ctx.stroke();
          });

          // 4. Map Notes
          map.notes.forEach((note) => {
            if (note.gmOnly && role !== 'gm') return;
            ctx.fillStyle = note.gmOnly ? 'rgba(245, 158, 11, 0.9)' : 'rgba(56, 189, 248, 0.9)';
            ctx.beginPath();
            ctx.arc(note.x, note.y, 10, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#fff';
            ctx.font = 'bold 11px sans-serif';
            ctx.fillText(note.title, note.x + 14, note.y + 4);
          });

          // 5. Tokens
          map.tokens.forEach((tok) => {
            if (tok.hiddenFromPlayers && role !== 'gm') return;
            const radius = (gs * tok.size) / 2 - 3;
            const cx = tok.x + (gs * tok.size) / 2;
            const cy = tok.y + (gs * tok.size) / 2;
            const borderColor = ALIGNMENT_COLORS[tok.alignment] || tok.color;

            ctx.save();
            if (tok.hiddenFromPlayers) ctx.globalAlpha = 0.55;

            // Clip circle for image or fill
            ctx.beginPath();
            ctx.arc(cx, cy, radius, 0, Math.PI * 2);
            ctx.fillStyle = tok.color || '#1e293b';
            ctx.fill();

            const img = tok.imageUrl ? tokenImagesRef.current.get(tok.imageUrl) : undefined;
            if (img) {
              ctx.save();
              ctx.clip();
              ctx.drawImage(img, cx - radius, cy - radius, radius * 2, radius * 2);
              ctx.restore();
            } else {
              ctx.fillStyle = '#fff';
              ctx.font = `bold ${Math.max(12, Math.floor(radius * 0.65))}px sans-serif`;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(tok.name.slice(0, 2).toUpperCase(), cx, cy);
            }

            // Alignment ring
            ctx.lineWidth = selectedTokenId === tok.id ? 4 : 2.5;
            ctx.strokeStyle = selectedTokenId === tok.id ? '#ffffff' : borderColor;
            ctx.stroke();

            // Compact HP bar
            const barW = radius * 1.8;
            const barH = 5;
            const bx = cx - barW / 2;
            const by = cy - radius - 10;
            const pct = Math.max(0, Math.min(1, tok.maxHp > 0 ? tok.hp / tok.maxHp : 0));
            ctx.fillStyle = 'rgba(0,0,0,0.75)';
            ctx.fillRect(bx, by, barW, barH);
            ctx.fillStyle = pct > 0.5 ? '#10B981' : pct > 0.25 ? '#F59E0B' : '#EF4444';
            ctx.fillRect(bx, by, barW * pct, barH);

            // Condition badges
            tok.conditions.slice(0, 4).forEach((cond, idx) => {
              const badge = ALL_CONDITIONS.find((c) => c.id === cond);
              const px = cx - radius + idx * 14;
              const py = cy + radius - 4;
              ctx.fillStyle = '#7C3AED';
              ctx.beginPath();
              ctx.arc(px, py, 6.5, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#fff';
              ctx.font = 'bold 8px sans-serif';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(badge?.short || '!', px, py);
            });

            // Name label
            ctx.fillStyle = 'rgba(0,0,0,0.65)';
            ctx.font = '600 10px sans-serif';
            const tw = ctx.measureText(tok.name).width + 8;
            ctx.fillRect(cx - tw / 2, cy + radius + 4, tw, 14);
            ctx.fillStyle = '#f8fafc';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(tok.name, cx, cy + radius + 11);

            ctx.restore();
          });

          // 6. Fog of War
          if (map.fogEnabled) {
            ctx.save();
            ctx.fillStyle = role === 'gm' ? 'rgba(8, 10, 18, 0.55)' : 'rgba(6, 8, 14, 0.96)';
            ctx.fillRect(0, 0, map.width, map.height);
            ctx.globalCompositeOperation = 'destination-out';
            map.fogRegions.forEach((reg) => {
              if (reg.mode === 'reveal' && reg.points.length > 0) {
                ctx.beginPath();
                if (reg.shape === 'brush') {
                  reg.points.forEach((pt) => {
                    ctx.moveTo(pt.x + (reg.radius || 70), pt.y);
                    ctx.arc(pt.x, pt.y, reg.radius || 70, 0, Math.PI * 2);
                  });
                }
                ctx.fill();
              }
            });
            ctx.restore();
          }

          // 7. Measurement Preview (Ruler / Cone / Circle)
          if (measurePreview) {
            const { kind, x1, y1, x2, y2 } = measurePreview;
            const distPx = Math.hypot(x2 - x1, y2 - y1);
            const cells = distPx / gs;
            const meters = cells * (map.metersPerCell || 1.5);

            ctx.save();
            ctx.strokeStyle = '#F59E0B';
            ctx.fillStyle = 'rgba(245, 158, 11, 0.18)';
            ctx.lineWidth = 2.5 / zoom;

            if (kind === 'ruler') {
              ctx.beginPath();
              ctx.moveTo(x1, y1);
              ctx.lineTo(x2, y2);
              ctx.stroke();
            } else if (kind === 'circle') {
              ctx.beginPath();
              ctx.arc(x1, y1, distPx, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
            } else if (kind === 'cone') {
              const ang = Math.atan2(y2 - y1, x2 - x1);
              const spread = Math.PI / 6;
              ctx.beginPath();
              ctx.moveTo(x1, y1);
              ctx.arc(x1, y1, distPx, ang - spread, ang + spread);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
            }

            const label = `${meters.toFixed(1)}m (${cells.toFixed(1)} quad.)`;
            ctx.fillStyle = '#090b10';
            ctx.font = 'bold 12px monospace';
            const lw = ctx.measureText(label).width + 12;
            ctx.fillRect(x2 + 8, y2 - 12, lw, 20);
            ctx.fillStyle = '#FCD34D';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.fillText(label, x2 + 14, y2 - 2);
            ctx.restore();
          }

          // 8. Pulsing Pings
          const now = Date.now();
          pings.forEach((p) => {
            const age = (now - p.createdAt) / 1000;
            if (age > 2.5) return;
            const progress = (age % 0.9) / 0.9;
            const r = 10 + progress * 48;
            ctx.save();
            ctx.strokeStyle = p.color || '#F43F5E';
            ctx.globalAlpha = Math.max(0, 1 - progress);
            ctx.lineWidth = 3 / zoom;
            ctx.beginPath();
            ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          });

          ctx.restore();
        }
      }
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [map, pan, zoom, role, selectedTokenId, measurePreview, pings]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const world = screenToWorld(e.clientX, e.clientY);
    const gs = Math.max(20, map.gridSize || 48);

    // Middle click or Space+drag or Pan tool
    if (e.button === 1 || spacePressed || tool === 'pan') {
      dragRef.current = {
        kind: 'pan',
        startScreenX: e.clientX,
        startScreenY: e.clientY,
        startPanX: pan.x,
        startPanY: pan.y,
        worldStartX: world.x,
        worldStartY: world.y,
        worldCurrX: world.x,
        worldCurrY: world.y,
        points: [],
      };
      return;
    }

    if (tool === 'ping') {
      playUiSound('ping');
      onEmitPing(world.x, world.y);
      return;
    }

    if (tool === 'note') {
      const title = window.prompt('Título da anotação no mapa:');
      if (title?.trim()) {
        onUpdateMap((prev) => ({
          ...prev,
          notes: [
            ...prev.notes,
            {
              id: generateId('note'),
              x: world.x,
              y: world.y,
              title: title.trim(),
              text: '',
              gmOnly: role === 'gm',
            },
          ],
        }));
      }
      return;
    }

    if (tool === 'ruler' || tool === 'cone' || tool === 'circle') {
      dragRef.current = {
        kind: 'measure',
        startScreenX: e.clientX,
        startScreenY: e.clientY,
        startPanX: pan.x,
        startPanY: pan.y,
        worldStartX: world.x,
        worldStartY: world.y,
        worldCurrX: world.x,
        worldCurrY: world.y,
        points: [],
      };
      setMeasurePreview({ kind: tool, x1: world.x, y1: world.y, x2: world.x, y2: world.y });
      return;
    }

    if (tool === 'draw') {
      dragRef.current = {
        kind: 'draw',
        startScreenX: e.clientX,
        startScreenY: e.clientY,
        startPanX: pan.x,
        startPanY: pan.y,
        worldStartX: world.x,
        worldStartY: world.y,
        worldCurrX: world.x,
        worldCurrY: world.y,
        points: [{ x: world.x, y: world.y }],
      };
      return;
    }

    if ((tool === 'fog_reveal' || tool === 'fog_hide') && role === 'gm') {
      dragRef.current = {
        kind: 'fog',
        startScreenX: e.clientX,
        startScreenY: e.clientY,
        startPanX: pan.x,
        startPanY: pan.y,
        worldStartX: world.x,
        worldStartY: world.y,
        worldCurrX: world.x,
        worldCurrY: world.y,
        points: [{ x: world.x, y: world.y }],
      };
      return;
    }

    // Select / drag token
    const hit = [...map.tokens].reverse().find((tok) => {
      if (tok.hiddenFromPlayers && role !== 'gm') return false;
      const sizePx = gs * tok.size;
      return (
        world.x >= tok.x &&
        world.x <= tok.x + sizePx &&
        world.y >= tok.y &&
        world.y <= tok.y + sizePx
      );
    });

    if (hit) {
      setSelectedTokenId(hit.id);
      dragRef.current = {
        kind: 'token',
        tokenId: hit.id,
        startScreenX: e.clientX,
        startScreenY: e.clientY,
        startPanX: pan.x,
        startPanY: pan.y,
        worldStartX: world.x,
        worldStartY: world.y,
        worldCurrX: world.x,
        worldCurrY: world.y,
        points: [],
      };
    } else {
      setSelectedTokenId(null);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = dragRef.current;
    if (!d) return;
    const world = screenToWorld(e.clientX, e.clientY);

    if (d.kind === 'pan') {
      setPan({
        x: d.startPanX + (e.clientX - d.startScreenX),
        y: d.startPanY + (e.clientY - d.startScreenY),
      });
    } else if (d.kind === 'measure' && (tool === 'ruler' || tool === 'cone' || tool === 'circle')) {
      setMeasurePreview({ kind: tool, x1: d.worldStartX, y1: d.worldStartY, x2: world.x, y2: world.y });
    } else if (d.kind === 'draw' || d.kind === 'fog') {
      d.points.push({ x: world.x, y: world.y });
    } else if (d.kind === 'token' && d.tokenId) {
      const gs = Math.max(20, map.gridSize || 48);
      const nx = map.snapToGrid ? Math.round(world.x / gs) * gs : world.x - gs / 2;
      const ny = map.snapToGrid ? Math.round(world.y / gs) * gs : world.y - gs / 2;
      onUpdateMap((prev) => ({
        ...prev,
        tokens: prev.tokens.map((t) => (t.id === d.tokenId ? { ...t, x: nx, y: ny } : t)),
      }));
      onTokenMoved?.(d.tokenId, nx, ny);
    }
  };

  const handlePointerUp = () => {
    const d = dragRef.current;
    if (!d) return;
    if (d.kind === 'draw' && d.points.length > 1) {
      onUpdateMap((prev) => ({
        ...prev,
        strokes: [
          ...prev.strokes,
          {
            id: generateId('stk'),
            color: drawColor,
            width: 3,
            shape: 'freehand',
            points: d.points,
          },
        ],
      }));
    } else if (d.kind === 'fog' && d.points.length > 0) {
      onUpdateMap((prev) => ({
        ...prev,
        fogEnabled: true,
        fogRegions: [
          ...prev.fogRegions,
          {
            id: generateId('fog'),
            mode: tool === 'fog_reveal' ? 'reveal' : 'hide',
            shape: 'brush',
            points: d.points,
            radius: 75,
          },
        ],
      }));
    }
    setMeasurePreview(null);
    dragRef.current = null;
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.1 : 0.9;
    setZoom((z) => Math.max(0.3, Math.min(2.5, z * factor)));
  };

  const selectedToken = map.tokens.find((t) => t.id === selectedTokenId) || null;

  const updateSelectedToken = (patch: Partial<RpgToken>) => {
    if (!selectedToken) return;
    onUpdateMap((prev) => ({
      ...prev,
      tokens: prev.tokens.map((t) => (t.id === selectedToken.id ? { ...t, ...patch } : t)),
    }));
  };

  const handleAddToken = () => {
    playUiSound('click');
    const tok: RpgToken = {
      id: generateId('tok'),
      name: `Token ${map.tokens.length + 1}`,
      x: 192,
      y: 192,
      size: 1,
      alignment: 'ally',
      hp: 20,
      maxHp: 20,
      color: '#10B981',
      conditions: [],
      hiddenFromPlayers: false,
    };
    onUpdateMap((prev) => ({ ...prev, tokens: [...prev.tokens, tok] }));
    setSelectedTokenId(tok.id);
  };

  const tools: Array<{ id: VttTool; label: string; icon: typeof MousePointer2; gmOnly?: boolean }> = [
    { id: 'select', label: 'Selecionar / Mover Token', icon: MousePointer2 },
    { id: 'pan', label: 'Mover Câmera (Espaço)', icon: Hand },
    { id: 'ruler', label: 'Régua (Metros)', icon: Ruler },
    { id: 'cone', label: 'Cone de Área', icon: Triangle },
    { id: 'circle', label: 'Círculo de Área', icon: CircleIcon },
    { id: 'draw', label: 'Desenho Livre', icon: Pencil },
    { id: 'ping', label: 'Ping no Mapa', icon: Crosshair },
    { id: 'note', label: 'Anotação no Mapa', icon: StickyNote },
    { id: 'fog_reveal', label: 'Revelar Névoa (Mestre)', icon: CloudFog, gmOnly: true },
  ];

  return (
    <div className="relative h-full w-full flex flex-col overflow-hidden bg-[#090b10]">
      {/* Compact Top Toolbar */}
      <div className="h-11 shrink-0 px-3 border-b border-[var(--cg-border)] bg-[var(--cg-surface)]/95 flex items-center justify-between gap-2 overflow-x-auto">
        <div className="flex items-center gap-1">
          {tools
            .filter((t) => !t.gmOnly || role === 'gm')
            .map((t) => {
              const Icon = t.icon;
              const active = tool === t.id;
              return (
                <AccessibleTooltip key={t.id} content={t.label} side="bottom">
                  <button
                    type="button"
                    onClick={() => {
                      playUiSound('click');
                      setTool(t.id);
                    }}
                    aria-label={t.label}
                    className={`p-1.5 rounded-lg transition ${
                      active
                        ? 'bg-[var(--cg-accent)] text-black'
                        : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-white/[0.06]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </button>
                </AccessibleTooltip>
              );
            })}

          {tool === 'draw' && (
            <input
              type="color"
              value={drawColor}
              onChange={(e) => setDrawColor(e.target.value)}
              aria-label="Cor do pincel"
              className="w-6 h-6 rounded cursor-pointer bg-transparent border-0 ml-1"
            />
          )}
        </div>

        <div className="flex items-center gap-1.5 text-xs">
          <AccessibleTooltip content="Adicionar novo token ao mapa" side="bottom">
            <button
              type="button"
              onClick={handleAddToken}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 font-semibold"
            >
              <Plus className="w-3.5 h-3.5" /> Token
            </button>
          </AccessibleTooltip>

          <AccessibleTooltip content="Importar imagem de mapa do Cofre" side="bottom">
            <button
              type="button"
              onClick={onPickMapImage}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-bg)] text-[var(--cg-ink)] hover:bg-white/[0.06]"
            >
              <ImageIcon className="w-3.5 h-3.5" /> Mapa
            </button>
          </AccessibleTooltip>

          <select
            aria-label="Tipo de grade"
            value={map.gridType}
            onChange={(e) =>
              onUpdateMap((prev) => ({ ...prev, gridType: e.target.value as RpgGridType }))
            }
            className="px-2 py-1 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[11px] text-[var(--cg-ink)]"
          >
            <option value="square">Grade Quadrada</option>
            <option value="hex">Grade Hexagonal</option>
            <option value="none">Sem Grade</option>
          </select>

          {role === 'gm' && (
            <AccessibleTooltip content="Ativar/Desativar Névoa de Guerra" side="bottom">
              <button
                type="button"
                onClick={() =>
                  onUpdateMap((prev) => ({ ...prev, fogEnabled: !prev.fogEnabled }))
                }
                className={`px-2 py-1 rounded-lg border text-[11px] font-medium ${
                  map.fogEnabled
                    ? 'border-violet-400 bg-violet-500/20 text-violet-200'
                    : 'border-[var(--cg-border)] bg-[var(--cg-bg)] text-[var(--cg-ink-muted)]'
                }`}
              >
                <Grid className="w-3 h-3 inline mr-1" />
                Névoa
              </button>
            </AccessibleTooltip>
          )}

          <div className="flex items-center gap-0.5 ml-1">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.3, z - 0.15))}
              aria-label="Diminuir zoom"
              className="p-1 rounded hover:bg-white/[0.08] text-[var(--cg-ink-muted)]"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-[10px] font-mono w-9 text-center text-[var(--cg-ink-muted)]">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.5, z + 0.15))}
              aria-label="Aumentar zoom"
              className="p-1 rounded hover:bg-white/[0.08] text-[var(--cg-ink-muted)]"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Canvas Stage */}
      <div ref={containerRef} className="relative flex-1 min-h-0 overflow-hidden">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          {...pinchPanHandlers}
          onWheel={handleWheel}
          className="w-full h-full block cursor-crosshair touch-none"
        />

        {/* Selected Token Floating Inspector */}
        {selectedToken && (
          <div className="absolute bottom-3 left-3 z-20 p-3 rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/95 backdrop-blur-md shadow-2xl w-72 space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <input
                type="text"
                value={selectedToken.name}
                onChange={(e) => updateSelectedToken({ name: e.target.value })}
                className="flex-1 bg-transparent font-bold text-[var(--cg-ink)] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => onPickTokenImage(selectedToken.id)}
                className="text-[10px] px-2 py-0.5 rounded bg-white/[0.08] hover:bg-white/[0.14] text-[var(--cg-ink)]"
              >
                Avatar
              </button>
              <button
                type="button"
                onClick={() => {
                  onUpdateMap((prev) => ({
                    ...prev,
                    tokens: prev.tokens.filter((t) => t.id !== selectedToken.id),
                  }));
                  setSelectedTokenId(null);
                }}
                aria-label="Remover token"
                className="text-rose-400 hover:text-rose-300"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              <label className="text-[10px] text-[var(--cg-ink-muted)]">
                HP Atual
                <input
                  type="number"
                  value={selectedToken.hp}
                  onChange={(e) => updateSelectedToken({ hp: Number(e.target.value) || 0 })}
                  className="mt-0.5 w-full px-1.5 py-1 rounded bg-[var(--cg-bg)] border border-[var(--cg-border)] text-xs font-mono text-[var(--cg-ink)]"
                />
              </label>
              <label className="text-[10px] text-[var(--cg-ink-muted)]">
                HP Máx
                <input
                  type="number"
                  value={selectedToken.maxHp}
                  onChange={(e) => updateSelectedToken({ maxHp: Number(e.target.value) || 1 })}
                  className="mt-0.5 w-full px-1.5 py-1 rounded bg-[var(--cg-bg)] border border-[var(--cg-border)] text-xs font-mono text-[var(--cg-ink)]"
                />
              </label>
              <label className="text-[10px] text-[var(--cg-ink-muted)]">
                Tamanho
                <select
                  value={selectedToken.size}
                  onChange={(e) =>
                    updateSelectedToken({ size: Number(e.target.value) as 1 | 2 | 3 })
                  }
                  className="mt-0.5 w-full px-1.5 py-1 rounded bg-[var(--cg-bg)] border border-[var(--cg-border)] text-xs text-[var(--cg-ink)]"
                >
                  <option value={1}>1x1</option>
                  <option value={2}>2x2</option>
                  <option value={3}>3x3</option>
                </select>
              </label>
            </div>

            <div className="flex items-center justify-between gap-2">
              <select
                value={selectedToken.alignment}
                onChange={(e) =>
                  updateSelectedToken({ alignment: e.target.value as RpgTokenAlignment })
                }
                className="flex-1 px-2 py-1 rounded bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[11px] text-[var(--cg-ink)]"
              >
                <option value="ally">Aliado</option>
                <option value="enemy">Inimigo</option>
                <option value="neutral">Neutro</option>
                <option value="boss">Chefe</option>
              </select>

              {role === 'gm' && (
                <button
                  type="button"
                  onClick={() =>
                    updateSelectedToken({ hiddenFromPlayers: !selectedToken.hiddenFromPlayers })
                  }
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-[11px] ${
                    selectedToken.hiddenFromPlayers
                      ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                      : 'border-[var(--cg-border)] text-[var(--cg-ink-muted)]'
                  }`}
                >
                  {selectedToken.hiddenFromPlayers ? (
                    <EyeOff className="w-3 h-3" />
                  ) : (
                    <Eye className="w-3 h-3" />
                  )}
                  <span>Oculto</span>
                </button>
              )}
            </div>

            {/* Conditions */}
            <div className="flex flex-wrap gap-1">
              {ALL_CONDITIONS.map((c) => {
                const active = selectedToken.conditions.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      const next = active
                        ? selectedToken.conditions.filter((x) => x !== c.id)
                        : [...selectedToken.conditions, c.id];
                      updateSelectedToken({ conditions: next });
                    }}
                    className={`px-1.5 py-0.5 rounded text-[10px] border transition ${
                      active
                        ? 'border-violet-400 bg-violet-500/25 text-violet-200'
                        : 'border-[var(--cg-border)] text-[var(--cg-ink-muted)]'
                    }`}
                  >
                    {c.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
