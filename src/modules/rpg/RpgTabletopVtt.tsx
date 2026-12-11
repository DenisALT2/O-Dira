import { useTouchPinchPan } from '../../hooks/useTouchPinchPan';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Circle as CircleIcon,
  CloudFog,
  Crosshair,
  Eye,
  EyeOff,
  Focus,
  Grid,
  Hand,
  Image as ImageIcon,
  Layers,
  Link2,
  Minus,
  MousePointer2,
  Pencil,
  Plus,
  RotateCcw,
  RotateCw,
  Ruler,
  Search,
  StickyNote,
  Trash2,
  Triangle,
  Unlink,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  RpgGridType,
  RpgMap,
  RpgMapNote,
  RpgMapPing,
  RpgRole,
  RpgSceneSubMap,
  RpgToken,
  RpgTokenAlignment,
  RpgTokenCondition,
  RpgTokenLayer,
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

interface QuickDockAsset {
  id: string;
  name: string;
  category: 'token' | 'prop' | 'attachment' | 'submap';
  color: string;
  alignment?: RpgTokenAlignment;
  layer?: RpgTokenLayer;
  size?: 1 | 2 | 3;
}

const QUICK_DOCK_ASSETS: QuickDockAsset[] = [
  { id: 'hero', name: 'Herói', category: 'token', color: '#10B981', alignment: 'ally', layer: 'character', size: 1 },
  { id: 'goblin', name: 'Goblin / Inimigo', category: 'token', color: '#EF4444', alignment: 'enemy', layer: 'character', size: 1 },
  { id: 'boss', name: 'Chefe (2x2)', category: 'token', color: '#F59E0B', alignment: 'boss', layer: 'character', size: 2 },
  { id: 'npc', name: 'NPC Neutro', category: 'token', color: '#94A3B8', alignment: 'neutral', layer: 'character', size: 1 },
  { id: 'mount', name: 'Montaria (2x2)', category: 'attachment', color: '#A16207', alignment: 'ally', layer: 'prop', size: 2 },
  { id: 'aura', name: 'Aura Mágica', category: 'attachment', color: '#8B5CF6', alignment: 'neutral', layer: 'prop', size: 2 },
  { id: 'torch', name: 'Tocha / Luz', category: 'attachment', color: '#F97316', alignment: 'neutral', layer: 'prop', size: 1 },
  { id: 'conc', name: 'Concentração', category: 'attachment', color: '#06B6D4', alignment: 'neutral', layer: 'prop', size: 1 },
  { id: 'chest', name: 'Baú / Prop', category: 'prop', color: '#D97706', alignment: 'neutral', layer: 'prop', size: 1 },
  { id: 'pillar', name: 'Pilar / Obstáculo', category: 'prop', color: '#64748B', alignment: 'neutral', layer: 'prop', size: 1 },
  { id: 'submap_room', name: 'Sala / Sub-Mapa', category: 'submap', color: '#1E293B' },
];

export interface RpgTabletopVttProps {
  map: RpgMap;
  role: RpgRole;
  pings: RpgMapPing[];
  syncedView?: { mapId: string; panX: number; panY: number; zoom: number; ts: number } | null;
  onSyncView?: (panX: number, panY: number, zoom: number) => void;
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
  syncedView,
  onSyncView,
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
  const [popoverTab, setPopoverTab] = useState<'main' | 'attachments' | 'conditions'>('main');
  const [dockOpen, setDockOpen] = useState(false);
  const [dockQuery, setDockQuery] = useState('');
  const [editingNote, setEditingNote] = useState<{
    id: string | null;
    x: number;
    y: number;
    title: string;
    text: string;
    gmOnly: boolean;
  } | null>(null);
  const [drawColor, setDrawColor] = useState('#38BDF8');
  const [spacePressed, setSpacePressed] = useState(false);

  // Sync camera when GM broadcasts View Sync
  useEffect(() => {
    if (!syncedView || syncedView.mapId !== map.id) return;
    setPan({ x: syncedView.panX, y: syncedView.panY });
    setZoom(syncedView.zoom);
  }, [syncedView, map.id]);

  // Reset popover sub-tab when selection changes
  useEffect(() => {
    setPopoverTab('main');
  }, [selectedTokenId]);

  const filteredDockAssets = useMemo(() => {
    const q = dockQuery.trim().toLowerCase();
    if (!q) return QUICK_DOCK_ASSETS;
    return QUICK_DOCK_ASSETS.filter(
      (a) => a.name.toLowerCase().includes(q) || a.category.toLowerCase().includes(q)
    );
  }, [dockQuery]);

  // Interactive drag state
  const dragRef = useRef<{
    kind: 'pan' | 'token' | 'submap' | 'measure' | 'draw' | 'fog';
    startScreenX: number;
    startScreenY: number;
    startPanX: number;
    startPanY: number;
    tokenId?: string;
    subMapId?: string;
    origTokenX?: number;
    origTokenY?: number;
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

          // 1. Base Map surface + Scene Sub-Maps (Scenes vs. Maps layer)
          ctx.fillStyle = map.backgroundColor || '#12151f';
          ctx.fillRect(0, 0, map.width, map.height);
          if (bgImageRef.current) {
            ctx.drawImage(bgImageRef.current, 0, 0, map.width, map.height);
          }
          (map.sceneMaps || []).forEach((sm) => {
            ctx.save();
            ctx.fillStyle = sm.color || '#1e293b';
            ctx.fillRect(sm.x, sm.y, sm.width, sm.height);
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
            ctx.lineWidth = 2 / zoom;
            ctx.strokeRect(sm.x, sm.y, sm.width, sm.height);
            ctx.fillStyle = 'rgba(248, 250, 252, 0.7)';
            ctx.font = '600 11px sans-serif';
            ctx.fillText(sm.name, sm.x + 8, sm.y + 16);
            ctx.restore();
          });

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

          // 3. Tokens sorted by Scene Layer: map -> prop -> character -> drawing
          const layerOrder: Record<RpgTokenLayer, number> = {
            map: 0,
            prop: 1,
            character: 2,
            drawing: 3,
          };
          const orderedTokens = [...map.tokens].sort(
            (a, b) => layerOrder[a.layer || 'character'] - layerOrder[b.layer || 'character']
          );

          orderedTokens.forEach((tok) => {
            if (tok.hiddenFromPlayers && role !== 'gm') return;
            const scale = tok.scale ?? 1;
            const sizePx = gs * tok.size * scale;
            const radius = sizePx / 2 - 3;
            const cx = tok.x + sizePx / 2;
            const cy = tok.y + sizePx / 2;
            const borderColor = ALIGNMENT_COLORS[tok.alignment] || tok.color;
            const rotRad = ((tok.rotation || 0) * Math.PI) / 180;

            // Subtle tether line if attached to a selected parent
            if (tok.parentId && (tok.parentId === selectedTokenId || tok.id === selectedTokenId)) {
              const parent = map.tokens.find((p) => p.id === tok.parentId);
              if (parent) {
                const pSize = gs * parent.size * (parent.scale ?? 1);
                ctx.save();
                ctx.strokeStyle = 'rgba(56, 189, 248, 0.7)';
                ctx.setLineDash([4, 4]);
                ctx.lineWidth = 2 / zoom;
                ctx.beginPath();
                ctx.moveTo(parent.x + pSize / 2, parent.y + pSize / 2);
                ctx.lineTo(cx, cy);
                ctx.stroke();
                ctx.restore();
              }
            }

            ctx.save();
            if (tok.hiddenFromPlayers) ctx.globalAlpha = 0.55;

            // Rotated body
            ctx.save();
            ctx.translate(cx, cy);
            if (rotRad !== 0) ctx.rotate(rotRad);

            ctx.beginPath();
            ctx.arc(0, 0, Math.max(8, radius), 0, Math.PI * 2);
            ctx.fillStyle = tok.color || '#1e293b';
            ctx.fill();

            const img = tok.imageUrl ? tokenImagesRef.current.get(tok.imageUrl) : undefined;
            if (img) {
              ctx.save();
              ctx.clip();
              ctx.drawImage(img, -radius, -radius, radius * 2, radius * 2);
              ctx.restore();
            } else {
              ctx.fillStyle = '#fff';
              ctx.font = `bold ${Math.max(12, Math.floor(radius * 0.65))}px sans-serif`;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(tok.name.slice(0, 2).toUpperCase(), 0, 0);
            }

            // Alignment ring
            ctx.lineWidth = selectedTokenId === tok.id ? 4 : 2.5;
            ctx.strokeStyle = selectedTokenId === tok.id ? '#ffffff' : borderColor;
            ctx.stroke();

            // Facing notch when rotated
            if (rotRad !== 0) {
              ctx.fillStyle = '#ffffff';
              ctx.beginPath();
              ctx.moveTo(0, -radius - 5);
              ctx.lineTo(-4, -radius + 2);
              ctx.lineTo(4, -radius + 2);
              ctx.closePath();
              ctx.fill();
            }
            ctx.restore();

            // Compact HP bar (only for character layer or non-zero maxHp)
            if ((tok.layer || 'character') === 'character' && tok.maxHp > 0) {
              const barW = Math.max(24, radius * 1.8);
              const barH = 5;
              const bx = cx - barW / 2;
              const by = cy - radius - 10;
              const pct = Math.max(0, Math.min(1, tok.hp / tok.maxHp));
              ctx.fillStyle = 'rgba(0,0,0,0.75)';
              ctx.fillRect(bx, by, barW, barH);
              ctx.fillStyle = pct > 0.5 ? '#10B981' : pct > 0.25 ? '#F59E0B' : '#EF4444';
              ctx.fillRect(bx, by, barW * pct, barH);
            }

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

          // 4. Freehand Strokes (Drawings layer)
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

          // 5. Map Notes / Canvas Labels
          map.notes.forEach((note) => {
            if (note.gmOnly && role !== 'gm') return;
            ctx.fillStyle = note.gmOnly ? 'rgba(245, 158, 11, 0.92)' : 'rgba(56, 189, 248, 0.92)';
            ctx.beginPath();
            ctx.arc(note.x, note.y, 9, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(9, 11, 16, 0.8)';
            ctx.font = 'bold 11px sans-serif';
            const nw = ctx.measureText(note.title).width + 10;
            ctx.fillRect(note.x + 12, note.y - 9, nw, 18);
            ctx.fillStyle = '#fff';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.fillText(note.title, note.x + 17, note.y);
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
      setEditingNote({
        id: null,
        x: world.x,
        y: world.y,
        title: '',
        text: '',
        gmOnly: role === 'gm',
      });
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
      const sizePx = gs * tok.size * (tok.scale ?? 1);
      return (
        world.x >= tok.x &&
        world.x <= tok.x + sizePx &&
        world.y >= tok.y &&
        world.y <= tok.y + sizePx
      );
    });

    if (hit) {
      setSelectedTokenId(hit.id);
      setEditingNote(null);
      dragRef.current = {
        kind: 'token',
        tokenId: hit.id,
        origTokenX: hit.x,
        origTokenY: hit.y,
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

    // Select / drag scene sub-map (GM only)
    if (role === 'gm' && map.sceneMaps && map.sceneMaps.length > 0) {
      const hitSub = [...map.sceneMaps].reverse().find(
        (sm) =>
          !sm.locked &&
          world.x >= sm.x &&
          world.x <= sm.x + sm.width &&
          world.y >= sm.y &&
          world.y <= sm.y + sm.height
      );
      if (hitSub) {
        setSelectedTokenId(null);
        dragRef.current = {
          kind: 'submap',
          subMapId: hitSub.id,
          origTokenX: hitSub.x,
          origTokenY: hitSub.y,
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
    }

    setSelectedTokenId(null);
    setEditingNote(null);
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const world = screenToWorld(e.clientX, e.clientY);
    const gs = Math.max(20, map.gridSize || 48);

    // Check if double-clicking an existing note
    const hitNote = map.notes.find(
      (n) => (!n.gmOnly || role === 'gm') && Math.hypot(world.x - n.x, world.y - n.y) <= 22
    );
    if (hitNote) {
      setEditingNote({
        id: hitNote.id,
        x: hitNote.x,
        y: hitNote.y,
        title: hitNote.title,
        text: hitNote.text,
        gmOnly: hitNote.gmOnly,
      });
      return;
    }

    // Check if double-clicking a token -> select it
    const hitTok = [...map.tokens].reverse().find((tok) => {
      if (tok.hiddenFromPlayers && role !== 'gm') return false;
      const sizePx = gs * tok.size * (tok.scale ?? 1);
      return (
        world.x >= tok.x &&
        world.x <= tok.x + sizePx &&
        world.y >= tok.y &&
        world.y <= tok.y + sizePx
      );
    });
    if (hitTok) {
      setSelectedTokenId(hitTok.id);
      setPopoverTab('main');
      return;
    }

    // Otherwise create a new inline note directly on the canvas
    setEditingNote({
      id: null,
      x: world.x,
      y: world.y,
      title: '',
      text: '',
      gmOnly: role === 'gm',
    });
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
    } else if (d.kind === 'submap' && d.subMapId) {
      const dx = world.x - d.worldStartX;
      const dy = world.y - d.worldStartY;
      const gs = Math.max(20, map.gridSize || 48);
      const rawX = (d.origTokenX ?? 0) + dx;
      const rawY = (d.origTokenY ?? 0) + dy;
      const nx = map.snapToGrid ? Math.round(rawX / gs) * gs : rawX;
      const ny = map.snapToGrid ? Math.round(rawY / gs) * gs : rawY;
      onUpdateMap((prev) => ({
        ...prev,
        sceneMaps: (prev.sceneMaps || []).map((sm) =>
          sm.id === d.subMapId ? { ...sm, x: nx, y: ny } : sm
        ),
      }));
    } else if (d.kind === 'token' && d.tokenId) {
      const gs = Math.max(20, map.gridSize || 48);
      const nx = map.snapToGrid ? Math.round(world.x / gs) * gs : world.x - gs / 2;
      const ny = map.snapToGrid ? Math.round(world.y / gs) * gs : world.y - gs / 2;
      onUpdateMap((prev) => {
        const target = prev.tokens.find((t) => t.id === d.tokenId);
        if (!target) return prev;
        const dx = nx - target.x;
        const dy = ny - target.y;
        return {
          ...prev,
          tokens: prev.tokens.map((t) => {
            if (t.id === d.tokenId) return { ...t, x: nx, y: ny };
            if (t.parentId === d.tokenId) return { ...t, x: t.x + dx, y: t.y + dy };
            return t;
          }),
        };
      });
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
  const attachedChildren = useMemo(
    () => (selectedToken ? map.tokens.filter((t) => t.parentId === selectedToken.id) : []),
    [map.tokens, selectedToken]
  );

  const updateSelectedToken = (patch: Partial<RpgToken>) => {
    if (!selectedToken) return;
    onUpdateMap((prev) => ({
      ...prev,
      tokens: prev.tokens.map((t) => (t.id === selectedToken.id ? { ...t, ...patch } : t)),
    }));
  };

  const rotateSelectedToken = (deltaDeg: number) => {
    if (!selectedToken) return;
    playUiSound('click');
    const nextRot = ((selectedToken.rotation || 0) + deltaDeg + 360) % 360;
    onUpdateMap((prev) => ({
      ...prev,
      tokens: prev.tokens.map((t) => {
        if (t.id === selectedToken.id) return { ...t, rotation: nextRot };
        if (t.parentId === selectedToken.id) {
          return { ...t, rotation: ((t.rotation || 0) + deltaDeg + 360) % 360 };
        }
        return t;
      }),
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
      layer: 'character',
      rotation: 0,
      scale: 1,
    };
    onUpdateMap((prev) => ({ ...prev, tokens: [...prev.tokens, tok] }));
    setSelectedTokenId(tok.id);
  };

  const handleSpawnDockAsset = (asset: QuickDockAsset) => {
    playUiSound('click');
    const gs = Math.max(20, map.gridSize || 48);
    const centerWorldX = Math.max(48, Math.round((-pan.x + 280) / zoom / gs) * gs);
    const centerWorldY = Math.max(48, Math.round((-pan.y + 200) / zoom / gs) * gs);

    if (asset.category === 'submap') {
      const sub: RpgSceneSubMap = {
        id: generateId('submap'),
        name: `Sub-Mapa ${(map.sceneMaps?.length || 0) + 1}`,
        x: centerWorldX,
        y: centerWorldY,
        width: gs * 6,
        height: gs * 5,
        color: asset.color,
      };
      onUpdateMap((prev) => ({ ...prev, sceneMaps: [...(prev.sceneMaps || []), sub] }));
      return;
    }

    const tok: RpgToken = {
      id: generateId('tok'),
      name: asset.name,
      x: selectedToken && asset.category === 'attachment' ? selectedToken.x : centerWorldX,
      y: selectedToken && asset.category === 'attachment' ? selectedToken.y : centerWorldY,
      size: asset.size || 1,
      alignment: asset.alignment || 'neutral',
      hp: asset.layer === 'character' ? 20 : 0,
      maxHp: asset.layer === 'character' ? 20 : 0,
      color: asset.color,
      conditions: [],
      hiddenFromPlayers: false,
      layer: asset.layer || 'character',
      rotation: 0,
      scale: 1,
      parentId: selectedToken && asset.category === 'attachment' ? selectedToken.id : undefined,
    };
    onUpdateMap((prev) => ({ ...prev, tokens: [...prev.tokens, tok] }));
    if (asset.category !== 'attachment' || !selectedToken) {
      setSelectedTokenId(tok.id);
    }
  };

  const handleAttachQuickChild = (name: string, color: string) => {
    if (!selectedToken) return;
    playUiSound('click');
    const child: RpgToken = {
      id: generateId('tok'),
      name,
      x: selectedToken.x,
      y: selectedToken.y,
      size: selectedToken.size,
      alignment: 'neutral',
      hp: 0,
      maxHp: 0,
      color,
      conditions: [],
      hiddenFromPlayers: selectedToken.hiddenFromPlayers,
      layer: 'prop',
      rotation: selectedToken.rotation || 0,
      scale: 1.15,
      parentId: selectedToken.id,
    };
    onUpdateMap((prev) => ({ ...prev, tokens: [...prev.tokens, child] }));
  };

  const handleSaveNote = () => {
    if (!editingNote) return;
    const title = editingNote.title.trim();
    if (!title) {
      setEditingNote(null);
      return;
    }
    onUpdateMap((prev) => {
      if (editingNote.id) {
        return {
          ...prev,
          notes: prev.notes.map((n) =>
            n.id === editingNote.id
              ? { ...n, title, text: editingNote.text, gmOnly: editingNote.gmOnly }
              : n
          ),
        };
      }
      const created: RpgMapNote = {
        id: generateId('note'),
        x: editingNote.x,
        y: editingNote.y,
        title,
        text: editingNote.text,
        gmOnly: editingNote.gmOnly,
      };
      return { ...prev, notes: [...prev.notes, created] };
    });
    setEditingNote(null);
  };

  // Compute clamped screen coordinates for the streamlined token popover
  const popoverPos = useMemo(() => {
    if (!selectedToken) return null;
    const gs = Math.max(20, map.gridSize || 48);
    const sizePx = gs * selectedToken.size * (selectedToken.scale ?? 1);
    const screenX = pan.x + (selectedToken.x + sizePx / 2) * zoom;
    const screenY = pan.y + selectedToken.y * zoom;
    const maxW = containerRef.current?.clientWidth || 800;
    const clampedX = Math.max(155, Math.min(maxW - 155, screenX));
    const clampedY = Math.max(76, screenY - 14);
    return { left: clampedX, top: clampedY };
  }, [selectedToken, map.gridSize, pan, zoom]);

  const tools: Array<{ id: VttTool; label: string; icon: typeof MousePointer2; gmOnly?: boolean }> = [
    { id: 'select', label: 'Selecionar / Mover Token', icon: MousePointer2 },
    { id: 'pan', label: 'Mover Câmera (Espaço)', icon: Hand },
    { id: 'ruler', label: 'Régua (Metros)', icon: Ruler },
    { id: 'cone', label: 'Cone de Área', icon: Triangle },
    { id: 'circle', label: 'Círculo de Área', icon: CircleIcon },
    { id: 'draw', label: 'Desenho Livre', icon: Pencil },
    { id: 'ping', label: 'Ping no Mapa', icon: Crosshair },
    { id: 'note', label: 'Anotação no Mapa (ou duplo clique)', icon: StickyNote },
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

          {role === 'gm' && onSyncView && (
            <AccessibleTooltip content="Puxar câmera e zoom dos jogadores para sua visão atual (View Sync)" side="bottom">
              <button
                type="button"
                onClick={() => onSyncView(pan.x, pan.y, zoom)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-sky-500/40 bg-sky-500/15 hover:bg-sky-500/25 text-sky-200 font-semibold text-[11px]"
              >
                <Focus className="w-3.5 h-3.5" /> Sincronizar Visão
              </button>
            </AccessibleTooltip>
          )}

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
          onDoubleClick={handleDoubleClick}
          {...pinchPanHandlers}
          onWheel={handleWheel}
          className="w-full h-full block cursor-crosshair touch-none"
        />

        {/* Retractable Quick Dock with Instant Search */}
        <div className="absolute top-3 left-3 z-20 flex items-start gap-1">
          {dockOpen && (
            <div className="w-52 rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/95 backdrop-blur-md shadow-2xl p-2.5 space-y-2 text-xs">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[var(--cg-ink-muted)] absolute left-2 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={dockQuery}
                  onChange={(e) => setDockQuery(e.target.value)}
                  placeholder="Buscar token, prop, aura..."
                  className="w-full pl-7 pr-2 py-1 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[11px] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
                />
              </div>
              <div className="max-h-60 overflow-y-auto space-y-1">
                {filteredDockAssets.map((asset) => (
                  <button
                    key={asset.id}
                    type="button"
                    onClick={() => handleSpawnDockAsset(asset)}
                    className="w-full px-2 py-1.5 rounded-lg bg-[var(--cg-bg)]/70 hover:bg-white/[0.08] border border-transparent hover:border-[var(--cg-border)] flex items-center gap-2 text-left transition"
                  >
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: asset.color }}
                    />
                    <span className="truncate flex-1 text-[11px] text-[var(--cg-ink)]">
                      {asset.name}
                    </span>
                    <span className="text-[9px] uppercase text-[var(--cg-ink-muted)]">
                      {asset.category}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
          <AccessibleTooltip content={dockOpen ? 'Recolher Dock Rápido' : 'Abrir Dock Rápido (Tokens & Props)'} side="right">
            <button
              type="button"
              onClick={() => setDockOpen((v) => !v)}
              aria-label="Alternar Dock Rápido"
              className="p-2 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/95 text-[var(--cg-ink)] hover:bg-white/[0.08] shadow-lg"
            >
              {dockOpen ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
            </button>
          </AccessibleTooltip>
        </div>

        {/* Inline Canvas Note Editor (Double-click anywhere) */}
        {editingNote && (
          <div
            style={{
              left: Math.max(16, Math.min((containerRef.current?.clientWidth || 600) - 240, pan.x + editingNote.x * zoom)),
              top: Math.max(16, Math.min((containerRef.current?.clientHeight || 400) - 160, pan.y + editingNote.y * zoom)),
            }}
            className="absolute z-30 w-56 p-2.5 rounded-xl border border-[var(--cg-accent)] bg-[var(--cg-surface)]/95 backdrop-blur-md shadow-2xl space-y-2 text-xs"
          >
            <input
              type="text"
              autoFocus
              value={editingNote.title}
              onChange={(e) => setEditingNote({ ...editingNote, title: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSaveNote();
                if (e.key === 'Escape') setEditingNote(null);
              }}
              placeholder="Rótulo / Nota no mapa..."
              className="w-full px-2 py-1 rounded bg-[var(--cg-bg)] border border-[var(--cg-border)] text-xs font-semibold text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
            />
            <textarea
              rows={2}
              value={editingNote.text}
              onChange={(e) => setEditingNote({ ...editingNote, text: e.target.value })}
              placeholder="Detalhes opcionais..."
              className="w-full px-2 py-1 rounded bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[11px] text-[var(--cg-ink)] focus:outline-none"
            />
            <div className="flex items-center justify-between gap-1">
              {editingNote.id && (
                <button
                  type="button"
                  onClick={() => {
                    onUpdateMap((prev) => ({
                      ...prev,
                      notes: prev.notes.filter((n) => n.id !== editingNote.id),
                    }));
                    setEditingNote(null);
                  }}
                  className="px-2 py-1 rounded bg-rose-500/20 text-rose-300 text-[10px] font-semibold"
                >
                  Excluir
                </button>
              )}
              <div className="ml-auto flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setEditingNote(null)}
                  className="px-2 py-1 rounded text-[10px] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleSaveNote}
                  className="px-2.5 py-1 rounded bg-[var(--cg-accent)] text-black text-[10px] font-bold"
                >
                  Salvar
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Owlbear Rodeo 2.0 Streamlined Contextual Popover above Selected Token */}
        {selectedToken && popoverPos && (
          <div
            style={{ left: popoverPos.left, top: popoverPos.top }}
            className="absolute z-25 -translate-x-1/2 -translate-y-full p-2 rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/95 backdrop-blur-md shadow-2xl w-76 space-y-2 text-xs"
          >
            {/* Top action strip */}
            <div className="flex items-center gap-1">
              <input
                type="text"
                value={selectedToken.name}
                onChange={(e) => updateSelectedToken({ name: e.target.value })}
                aria-label="Nome do token"
                className="flex-1 min-w-0 px-1.5 py-0.5 rounded bg-[var(--cg-bg)]/80 font-bold text-[var(--cg-ink)] focus:outline-none focus:ring-1 focus:ring-[var(--cg-accent)]"
              />
              <AccessibleTooltip content="Substituir Imagem (Replace Image)" side="top">
                <button
                  type="button"
                  onClick={() => onPickTokenImage(selectedToken.id)}
                  aria-label="Substituir imagem do token"
                  className="p-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] text-[var(--cg-ink)]"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                </button>
              </AccessibleTooltip>
              {role === 'gm' && (
                <AccessibleTooltip content="Visibilidade secreta do Mestre" side="top">
                  <button
                    type="button"
                    onClick={() =>
                      updateSelectedToken({ hiddenFromPlayers: !selectedToken.hiddenFromPlayers })
                    }
                    aria-label="Alternar visibilidade secreta"
                    className={`p-1 rounded-lg ${
                      selectedToken.hiddenFromPlayers
                        ? 'bg-amber-500/25 text-amber-200'
                        : 'bg-white/[0.06] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                    }`}
                  >
                    {selectedToken.hiddenFromPlayers ? (
                      <EyeOff className="w-3.5 h-3.5" />
                    ) : (
                      <Eye className="w-3.5 h-3.5" />
                    )}
                  </button>
                </AccessibleTooltip>
              )}
              <AccessibleTooltip content="Remover token" side="top">
                <button
                  type="button"
                  onClick={() => {
                    onUpdateMap((prev) => ({
                      ...prev,
                      tokens: prev.tokens.filter(
                        (t) => t.id !== selectedToken.id && t.parentId !== selectedToken.id
                      ),
                    }));
                    setSelectedTokenId(null);
                  }}
                  aria-label="Remover token"
                  className="p-1 rounded-lg text-rose-400 hover:bg-rose-500/20"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </AccessibleTooltip>
            </div>

            {/* Sub-tabs: Principal | Anexos | Condições */}
            <div className="flex items-center gap-1 border-b border-white/[0.06] pb-1 text-[10px] font-semibold">
              {(
                [
                  { id: 'main', label: 'Ações' },
                  { id: 'attachments', label: `Anexos (${attachedChildren.length})` },
                  { id: 'conditions', label: `Status (${selectedToken.conditions.length})` },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setPopoverTab(t.id)}
                  className={`px-2 py-0.5 rounded-md transition ${
                    popoverTab === t.id
                      ? 'bg-[var(--cg-accent)] text-black'
                      : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {popoverTab === 'main' && (
              <div className="space-y-2">
                {/* Quick HP +/- & Rotate & Scale */}
                <div className="flex items-center justify-between gap-1.5">
                  <div className="inline-flex items-center gap-1 bg-[var(--cg-bg)] rounded-lg px-1.5 py-0.5 border border-[var(--cg-border)]">
                    <span className="text-[10px] text-[var(--cg-ink-muted)] font-semibold">PV</span>
                    <button
                      type="button"
                      onClick={() => updateSelectedToken({ hp: Math.max(0, selectedToken.hp - 1) })}
                      aria-label="Diminuir PV"
                      className="p-0.5 rounded hover:bg-rose-500/20 text-rose-300"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="font-mono font-bold text-[11px] min-w-[2.5rem] text-center tabular-nums">
                      {selectedToken.hp}/{selectedToken.maxHp}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateSelectedToken({ hp: selectedToken.hp + 1 })}
                      aria-label="Aumentar PV"
                      className="p-0.5 rounded hover:bg-emerald-500/20 text-emerald-300"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>

                  {/* Rotate */}
                  <div className="inline-flex items-center gap-0.5 bg-[var(--cg-bg)] rounded-lg p-0.5 border border-[var(--cg-border)]">
                    <button
                      type="button"
                      onClick={() => rotateSelectedToken(-45)}
                      aria-label="Girar -45°"
                      className="p-1 rounded hover:bg-white/[0.08] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
                    >
                      <RotateCcw className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => rotateSelectedToken(45)}
                      aria-label="Girar +45°"
                      className="p-1 rounded hover:bg-white/[0.08] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
                    >
                      <RotateCw className="w-3 h-3" />
                    </button>
                  </div>

                  {/* Scale */}
                  <select
                    aria-label="Tamanho do token"
                    value={selectedToken.size}
                    onChange={(e) =>
                      updateSelectedToken({ size: Number(e.target.value) as 1 | 2 | 3 })
                    }
                    className="px-1.5 py-1 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[10px] text-[var(--cg-ink)]"
                  >
                    <option value={1}>1×1</option>
                    <option value={2}>2×2</option>
                    <option value={3}>3×3</option>
                  </select>
                </div>

                {/* Layer & Alignment */}
                <div className="grid grid-cols-2 gap-1.5">
                  <label className="flex items-center gap-1 bg-[var(--cg-bg)] border border-[var(--cg-border)] rounded-lg px-1.5 py-1 text-[10px] text-[var(--cg-ink-muted)]">
                    <Layers className="w-3 h-3 shrink-0" />
                    <select
                      aria-label="Camada do token"
                      value={selectedToken.layer || 'character'}
                      onChange={(e) =>
                        updateSelectedToken({ layer: e.target.value as RpgTokenLayer })
                      }
                      className="bg-transparent text-[var(--cg-ink)] flex-1 focus:outline-none"
                    >
                      <option value="map">Mapa</option>
                      <option value="prop">Prop</option>
                      <option value="character">Personagem</option>
                      <option value="drawing">Desenho</option>
                    </select>
                  </label>
                  <select
                    aria-label="Alinhamento"
                    value={selectedToken.alignment}
                    onChange={(e) =>
                      updateSelectedToken({ alignment: e.target.value as RpgTokenAlignment })
                    }
                    className="px-1.5 py-1 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[10px] text-[var(--cg-ink)]"
                  >
                    <option value="ally">Aliado</option>
                    <option value="enemy">Inimigo</option>
                    <option value="neutral">Neutro</option>
                    <option value="boss">Chefe</option>
                  </select>
                </div>
              </div>
            )}

            {popoverTab === 'attachments' && (
              <div className="space-y-2">
                <div className="flex flex-wrap gap-1">
                  <button
                    type="button"
                    onClick={() => handleAttachQuickChild('Aura Mágica', '#8B5CF6')}
                    className="px-2 py-0.5 rounded bg-violet-500/20 text-violet-200 text-[10px] font-semibold"
                  >
                    + Aura
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAttachQuickChild('Concentração', '#06B6D4')}
                    className="px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-200 text-[10px] font-semibold"
                  >
                    + Concentração
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAttachQuickChild('Tocha', '#F97316')}
                    className="px-2 py-0.5 rounded bg-orange-500/20 text-orange-200 text-[10px] font-semibold"
                  >
                    + Tocha
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAttachQuickChild('Montaria', '#A16207')}
                    className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 text-[10px] font-semibold"
                  >
                    + Montaria
                  </button>
                </div>

                {attachedChildren.length > 0 ? (
                  <div className="space-y-1 max-h-24 overflow-y-auto">
                    {attachedChildren.map((child) => (
                      <div
                        key={child.id}
                        className="flex items-center justify-between px-2 py-1 rounded bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[10px]"
                      >
                        <span className="inline-flex items-center gap-1 truncate text-[var(--cg-ink)]">
                          <Link2 className="w-3 h-3 text-sky-400 shrink-0" />
                          {child.name}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateMap((prev) => ({
                              ...prev,
                              tokens: prev.tokens.map((t) =>
                                t.id === child.id ? { ...t, parentId: undefined } : t
                              ),
                            }))
                          }
                          aria-label="Desanexar"
                          className="text-rose-400 hover:text-rose-300"
                        >
                          <Unlink className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-[10px] text-[var(--cg-ink-muted)]">
                    Nenhum anexo vinculado. Anexos se movem e giram junto com este token.
                  </div>
                )}
              </div>
            )}

            {popoverTab === 'conditions' && (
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
            )}
          </div>
        )}
      </div>
    </div>
  );
}
