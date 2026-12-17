import {
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type MouseEvent,
} from 'react';
import {
  Anchor,
  Aperture,
  ArrowUpRight,
  BookOpen,
  Castle,
  ChevronRight,
  Compass,
  Copy,
  Crown,
  Download,
  Eraser,
  Flame,
  Grid,
  Home,
  Image as ImageIcon,
  Landmark,
  Layers,
  MapPin as MapPinIcon,
  Maximize,
  Mountain,
  Paintbrush,
  Plus,
  Ruler,
  Stamp,
  Swords,
  Trash2,
  Type,
  Undo2,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  AppSettings,
  GalleryMediaItem,
  MapCustomLayer,
  MapDrawing,
  MapPalette,
  MapPin,
  MapPinCategory,
  MapPreset,
  MapRoute,
  MapShape,
  MapStamp,
  MapStampKind,
  MapTerrainKind,
  MapTextLabel,
  VaultNote,
  WorldBibleEntry,
  WorldLocation,
  WorldMap,
} from '../../../../../core/types/vault';
import { PIN_CATEGORY_LABELS } from '../../../../../core/types/vault';
import { computeRouteDistance, generateId } from '../../../../../shared/utils/vaultLogic';
import {
  buildMapBreadcrumbs,
  computeTravelTimes,
  DEFAULT_MAP_LAYERS,
} from '../../../../../shared/utils/literaryLogic';
import { triggerFileDownload } from '../../../../../core/store/vaultDb';
import { MapArtworkSvg } from './MapArtworkSvg';
import { useContextMenu } from '../../../../../shared/ui/ContextMenu';
import { AccessibleTooltip } from '../../../../../shared/ui';

interface MapViewProps {
  universeId: string;
  maps: WorldMap[];
  notes: VaultNote[];
  locations?: WorldLocation[];
  bibleEntries?: WorldBibleEntry[];
  galleryItems?: GalleryMediaItem[];
  darkMode: boolean;
  settings: AppSettings;
  onUpdateMap: (mapId: string, updater: (map: WorldMap) => WorldMap) => void;
  onCreateMap: (map: WorldMap) => void;
  onDeleteMap: (mapId: string) => void;
  onSelectNote: (noteId: string) => void;
  onCreateLinkedNote: (title: string, initialContent?: string) => string;
  onOpenLocationOrBible?: (kind: 'location' | 'bible', id: string) => void;
}

type MapTool = 'explore' | 'add_pin' | 'measure' | 'draw';
type DrawSubTool = 'terrain' | 'stamp' | 'label' | 'erase';

const PIN_COLORS: Record<MapPinCategory, string> = {
  capital: '#1D4ED8',
  cidade: '#0F766E',
  vila: '#059669',
  templo: '#D97706',
  porto: '#0369A1',
  ruina: '#6D28D9',
  fortaleza: '#334155',
  portal: '#9333EA',
  santuario: '#B45309',
  natureza: '#15803D',
  batalha: '#B91C1C',
};

const TERRAIN_TOOLS: Array<{
  kind: MapTerrainKind;
  label: string;
  closed: boolean;
  swatch: string;
}> = [
  { kind: 'terra', label: 'Ilha / Terra', closed: true, swatch: '#EAE5D6' },
  { kind: 'planalto', label: 'Planalto', closed: true, swatch: '#D6CEB8' },
  { kind: 'floresta', label: 'Floresta', closed: true, swatch: '#A6C69F' },
  { kind: 'deserto', label: 'Deserto', closed: true, swatch: '#EBD39A' },
  { kind: 'neve', label: 'Neve / Gelo', closed: true, swatch: '#F5F8FA' },
  { kind: 'agua', label: 'Lago / Mar', closed: true, swatch: '#B8CFE0' },
  { kind: 'rio', label: 'Rio', closed: false, swatch: '#5B92B8' },
  { kind: 'estrada', label: 'Estrada', closed: false, swatch: '#8D673A' },
  { kind: 'fronteira', label: 'Fronteira', closed: false, swatch: '#B91C1C' },
];

const STAMP_TOOLS: Array<{ kind: MapStampKind; label: string }> = [
  { kind: 'montanha', label: 'Montanhas' },
  { kind: 'pico', label: 'Pico nevado' },
  { kind: 'floresta', label: 'Pinheiros' },
  { kind: 'cidade', label: 'Cidade' },
  { kind: 'castelo', label: 'Castelo' },
  { kind: 'porto', label: 'Porto' },
  { kind: 'farol', label: 'Farol' },
  { kind: 'ruina', label: 'Ruína' },
  { kind: 'vulcao', label: 'Vulcão' },
  { kind: 'navio', label: 'Navio' },
  { kind: 'estrela', label: 'Marco' },
];

const PALETTE_OPTIONS: Array<{ id: MapPalette; label: string; dot: string }> = [
  { id: 'nautico', label: 'Náutico', dot: '#CBD9E6' },
  { id: 'pergaminho', label: 'Pergaminho', dot: '#E5D5B5' },
  { id: 'botanico', label: 'Botânico', dot: '#C4D9CE' },
  { id: 'noturno', label: 'Noturno', dot: '#1E293B' },
];

const EMPTY_DRAWING: MapDrawing = { shapes: [], stamps: [], labels: [] };

function PinGlyph({ category }: { category: MapPinCategory }) {
  const cls = 'w-3.5 h-3.5 text-white';
  switch (category) {
    case 'capital':
      return <Crown className={cls} />;
    case 'vila':
      return <Home className={cls} />;
    case 'templo':
      return <Flame className={cls} />;
    case 'porto':
      return <Anchor className={cls} />;
    case 'fortaleza':
      return <Castle className={cls} />;
    case 'portal':
      return <Aperture className={cls} />;
    case 'ruina':
      return <Landmark className={cls} />;
    case 'natureza':
      return <Mountain className={cls} />;
    case 'batalha':
      return <Swords className={cls} />;
    case 'santuario':
      return <Compass className={cls} />;
    default:
      return <MapPinIcon className={cls} />;
  }
}

export function MapView({
  universeId,
  maps,
  notes,
  locations = [],
  bibleEntries = [],
  galleryItems = [],
  darkMode,
  settings,
  onUpdateMap,
  onCreateMap,
  onDeleteMap,
  onSelectNote,
  onCreateLinkedNote,
  onOpenLocationOrBible,
}: MapViewProps) {
  const { openMenu } = useContextMenu();
  const [activeMapId, setActiveMapId] = useState<string>(maps[0]?.id || '');
  const [newLayerName, setNewLayerName] = useState('');
  const [newMapParentPinId, setNewMapParentPinId] = useState<string | null>(null);
  const [newMapParentMapId, setNewMapParentMapId] = useState<string | null>(null);
  const [tool, setTool] = useState<MapTool>('explore');
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [panning, setPanning] = useState<{ startX: number; startY: number; ox: number; oy: number } | null>(null);
  const [draggingPinId, setDraggingPinId] = useState<string | null>(null);
  const [selectedPinId, setSelectedPinId] = useState<string | null>(maps[0]?.pins[0]?.id || null);

  // Visual Map Creator state
  const [drawSubTool, setDrawSubTool] = useState<DrawSubTool>('terrain');
  const [terrainKind, setTerrainKind] = useState<MapTerrainKind>('terra');
  const [stampKind, setStampKind] = useState<MapStampKind>('montanha');
  const [elementSize, setElementSize] = useState<'sm' | 'md' | 'lg'>('md');
  const [livePoints, setLivePoints] = useState<Array<{ x: number; y: number }> | null>(null);
  const [drawUndo, setDrawUndo] = useState<MapDrawing[]>([]);
  const [pendingLabel, setPendingLabel] = useState<{ x: number; y: number; text: string } | null>(null);

  // Layers
  const [showLayers, setShowLayers] = useState(false);
  const [showGrid, setShowGrid] = useState(settings.maps.defaultShowGrid);
  const [showRoutes, setShowRoutes] = useState(settings.maps.defaultShowRoutes);
  const [showLabels, setShowLabels] = useState(settings.maps.defaultShowLabels);
  const [layerPolitical, setLayerPolitical] = useState(true);
  const [layerRelief, setLayerRelief] = useState(true);
  const [layerTradeRoutes, setLayerTradeRoutes] = useState(true);
  const [hiddenCats, setHiddenCats] = useState<Set<MapPinCategory>>(new Set());
  const [hoveredPinId, setHoveredPinId] = useState<string | null>(null);

  // Measure / Route drawing
  const [measurePoints, setMeasurePoints] = useState<Array<{ x: number; y: number }>>([]);
  const [measureHoverPos, setMeasureHoverPos] = useState<{ x: number; y: number } | null>(null);
  const [routeName, setRouteName] = useState('');
  const [routeKind, setRouteKind] = useState<MapRoute['kind']>('maritima');

  // New map modal
  const [newMapOpen, setNewMapOpen] = useState(false);
  const [newMapName, setNewMapName] = useState('');
  const [newMapSub, setNewMapSub] = useState('');
  const [newMapPreset, setNewMapPreset] = useState<MapPreset>('blank');
  const [newMapPalette, setNewMapPalette] = useState<MapPalette>('noturno');
  const defaultUnit =
    !settings.maps.defaultScaleUnit || /^l[eé]guas?$/i.test(settings.maps.defaultScaleUnit.trim())
      ? 'Km'
      : settings.maps.defaultScaleUnit;
  const [newMapUnit, setNewMapUnit] = useState(defaultUnit);
  const [newMapScale, setNewMapScale] = useState('25');
  const [newMapImage, setNewMapImage] = useState<string | undefined>(undefined);
  const [mapError, setMapError] = useState('');

  const stageRef = useRef<HTMLDivElement>(null);
  const replaceImgRef = useRef<HTMLInputElement>(null);

  const rawActiveMap = maps.find((m) => m.id === activeMapId) || maps[0] || null;
  const activeMap = useMemo(() => {
    if (!rawActiveMap) return null;
    const unit =
      !rawActiveMap.scaleUnit || /^l[eé]guas?$/i.test(rawActiveMap.scaleUnit.trim())
        ? defaultUnit
        : rawActiveMap.scaleUnit;
    return unit === rawActiveMap.scaleUnit ? rawActiveMap : { ...rawActiveMap, scaleUnit: unit };
  }, [rawActiveMap, defaultUnit]);
  const activeDrawing: MapDrawing = activeMap?.drawing || EMPTY_DRAWING;
  const selectedPin = activeMap?.pins.find((p) => p.id === selectedPinId) || null;
  const activeTerrainMeta = TERRAIN_TOOLS.find((t) => t.kind === terrainKind) || TERRAIN_TOOLS[0];

  const breadcrumbs = useMemo(
    () => (activeMap ? buildMapBreadcrumbs(maps, activeMap.id) : []),
    [maps, activeMap]
  );

  const mapLayers: MapCustomLayer[] = useMemo(() => {
    if (activeMap?.customLayers && activeMap.customLayers.length > 0) {
      return activeMap.customLayers;
    }
    return DEFAULT_MAP_LAYERS;
  }, [activeMap?.customLayers]);

  const hiddenLayerIds = useMemo(
    () => new Set(mapLayers.filter((l) => !l.visible).map((l) => l.id)),
    [mapLayers]
  );

  const customLayerVisible = (layerId?: string): boolean => {
    if (!layerId) return true;
    return !hiddenLayerIds.has(layerId);
  };

  const bordersLayerVisible =
    !hiddenLayerIds.has('layer_borders') && layerPolitical;
  const routesLayerVisible =
    !hiddenLayerIds.has('layer_routes') && layerTradeRoutes;
  const biomesLayerVisible =
    !hiddenLayerIds.has('layer_biomes') && layerRelief;

  const isShapeVisibleByLayer = (kind: MapTerrainKind): boolean => {
    if (kind === 'fronteira') return bordersLayerVisible;
    if (kind === 'estrada') return routesLayerVisible;
    return biomesLayerVisible;
  };

  const isStampVisibleByLayer = (kind: MapStampKind): boolean => {
    if (kind === 'porto' || kind === 'navio') return routesLayerVisible;
    if (kind === 'montanha' || kind === 'pico' || kind === 'floresta' || kind === 'vulcao') {
      return biomesLayerVisible;
    }
    return bordersLayerVisible;
  };

  const isRouteVisibleByLayer = (rt: MapRoute): boolean => {
    if (rt.layerId && !customLayerVisible(rt.layerId)) return false;
    if (rt.kind === 'fronteira') return bordersLayerVisible;
    return routesLayerVisible;
  };

  const isPinVisibleByLayer = (pin: MapPin): boolean => {
    if (pin.layerId && !customLayerVisible(pin.layerId)) return false;
    if (pin.category === 'natureza') return biomesLayerVisible;
    if (pin.category === 'porto') return routesLayerVisible;
    return bordersLayerVisible;
  };

  const filteredDrawing: MapDrawing = {
    palette: activeDrawing.palette,
    shapes: activeDrawing.shapes.filter((s) => isShapeVisibleByLayer(s.kind)),
    stamps: activeDrawing.stamps.filter((st) => isStampVisibleByLayer(st.kind)),
    labels: bordersLayerVisible ? activeDrawing.labels : [],
  };

  const visibleRoutes = (activeMap?.routes || []).filter(
    (rt) => showRoutes && isRouteVisibleByLayer(rt)
  );

  const visiblePins = (activeMap?.pins || []).filter(
    (p) => !hiddenCats.has(p.category) && isPinVisibleByLayer(p)
  );

  const clientToMapPercent = (clientX: number, clientY: number) => {
    const el = stageRef.current;
    if (!el) return { x: 50, y: 50 };
    const rect = el.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * 100;
    const y = ((clientY - rect.top) / rect.height) * 100;
    return {
      x: Math.round(Math.max(2, Math.min(98, x)) * 10) / 10,
      y: Math.round(Math.max(2, Math.min(98, y)) * 10) / 10,
    };
  };

  const clientToSvgCoords = (clientX: number, clientY: number) => {
    const el = stageRef.current;
    if (!el) return { x: 600, y: 380 };
    const rect = el.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * 1200;
    const y = ((clientY - rect.top) / rect.height) * 760;
    return {
      x: Math.round(Math.max(26, Math.min(1174, x))),
      y: Math.round(Math.max(26, Math.min(734, y))),
    };
  };

  const commitDrawing = (updater: (cur: MapDrawing) => MapDrawing) => {
    if (!activeMap) return;
    const prev = activeMap.drawing || { shapes: [], stamps: [], labels: [] };
    setDrawUndo((stack) => [...stack.slice(-19), prev]);
    onUpdateMap(activeMap.id, (m) => ({
      ...m,
      drawing: updater(m.drawing || { shapes: [], stamps: [], labels: [] }),
    }));
  };

  const handleUndoDraw = () => {
    if (!activeMap || drawUndo.length === 0) return;
    const last = drawUndo[drawUndo.length - 1];
    setDrawUndo((s) => s.slice(0, -1));
    onUpdateMap(activeMap.id, (m) => ({ ...m, drawing: last }));
  };

  const addPinAt = (pos: { x: number; y: number }) => {
    if (!activeMap) return;
    const created: MapPin = {
      id: generateId('pin'),
      label: `Novo local ${activeMap.pins.length + 1}`,
      x: pos.x,
      y: pos.y,
      category: 'cidade',
      region: 'Região a definir',
      description: '',
    };
    onUpdateMap(activeMap.id, (m) => ({ ...m, pins: [...m.pins, created] }));
    setSelectedPinId(created.id);
  };

  const handleStageMouseDown = (e: MouseEvent<HTMLDivElement>) => {
    if (!activeMap || e.button !== 0) return;

    if (tool === 'draw' && !activeMap.imageUrl) {
      const pt = clientToSvgCoords(e.clientX, e.clientY);
      if (drawSubTool === 'terrain') {
        setLivePoints([pt]);
      } else if (drawSubTool === 'stamp') {
        const st: MapStamp = {
          id: generateId('ms'),
          kind: stampKind,
          x: pt.x,
          y: pt.y,
          size: elementSize,
        };
        commitDrawing((cur) => ({ ...cur, stamps: [...cur.stamps, st] }));
      } else if (drawSubTool === 'label') {
        setPendingLabel({ x: pt.x, y: pt.y, text: '' });
      }
      return;
    }

    if (tool === 'add_pin') {
      addPinAt(clientToMapPercent(e.clientX, e.clientY));
      setTool('explore');
      return;
    }

    if (tool === 'measure') {
      const pos = clientToMapPercent(e.clientX, e.clientY);
      setMeasurePoints((prev) => [...prev, pos]);
      return;
    }

    setPanning({ startX: e.clientX, startY: e.clientY, ox: pan.x, oy: pan.y });
  };

  const handleViewportMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (tool === 'measure' && measurePoints.length > 0) {
      setMeasureHoverPos(clientToMapPercent(e.clientX, e.clientY));
    }

    if (livePoints && tool === 'draw' && drawSubTool === 'terrain') {
      const pt = clientToSvgCoords(e.clientX, e.clientY);
      setLivePoints((prev) => {
        if (!prev || prev.length === 0) return [pt];
        const last = prev[prev.length - 1];
        if (Math.hypot(pt.x - last.x, pt.y - last.y) < 12) return prev;
        return [...prev, pt];
      });
      return;
    }

    if (draggingPinId && activeMap) {
      const pos = clientToMapPercent(e.clientX, e.clientY);
      onUpdateMap(activeMap.id, (m) => ({
        ...m,
        pins: m.pins.map((p) => (p.id === draggingPinId ? { ...p, x: pos.x, y: pos.y } : p)),
      }));
      return;
    }
    if (panning) {
      setPan({
        x: panning.ox + (e.clientX - panning.startX),
        y: panning.oy + (e.clientY - panning.startY),
      });
    }
  };

  const handleViewportMouseUp = () => {
    if (livePoints && tool === 'draw' && drawSubTool === 'terrain') {
      const minPts = activeTerrainMeta.closed ? 3 : 2;
      if (livePoints.length >= minPts) {
        const created: MapShape = {
          id: generateId('msh'),
          kind: terrainKind,
          points: livePoints,
          closed: activeTerrainMeta.closed,
        };
        commitDrawing((cur) => ({ ...cur, shapes: [...cur.shapes, created] }));
      }
      setLivePoints(null);
    }
    setPanning(null);
    setDraggingPinId(null);
  };

  const handleStageContextMenu = (e: MouseEvent<HTMLDivElement>) => {
    if (!activeMap) return;
    const pct = clientToMapPercent(e.clientX, e.clientY);
    const svgPt = clientToSvgCoords(e.clientX, e.clientY);
    openMenu(
      e,
      [
        {
          id: 'add-pin-here',
          label: 'Adicionar pino aqui',
          icon: <MapPinIcon className="w-3.5 h-3.5" />,
          onSelect: () => addPinAt(pct),
        },
        {
          id: 'measure-here',
          label: 'Medir / traçar rota a partir daqui',
          icon: <Ruler className="w-3.5 h-3.5" />,
          onSelect: () => {
            setTool('measure');
            setMeasurePoints([pct]);
          },
        },
        ...(!activeMap.imageUrl && settings.maps.enableVisualCreator
          ? ([
              { type: 'divider', id: 'd1' },
              {
                id: 'stamp-mtn',
                label: 'Carimbar montanhas aqui',
                icon: <Mountain className="w-3.5 h-3.5" />,
                onSelect: () =>
                  commitDrawing((cur) => ({
                    ...cur,
                    stamps: [
                      ...cur.stamps,
                      { id: generateId('ms'), kind: 'montanha', x: svgPt.x, y: svgPt.y, size: 'md' },
                    ],
                  })),
              },
              {
                id: 'stamp-city',
                label: 'Carimbar cidade aqui',
                icon: <Castle className="w-3.5 h-3.5" />,
                onSelect: () =>
                  commitDrawing((cur) => ({
                    ...cur,
                    stamps: [
                      ...cur.stamps,
                      { id: generateId('ms'), kind: 'cidade', x: svgPt.x, y: svgPt.y, size: 'md' },
                    ],
                  })),
              },
              {
                id: 'label-here',
                label: 'Escrever nome de região aqui',
                icon: <Type className="w-3.5 h-3.5" />,
                onSelect: () => {
                  setTool('draw');
                  setDrawSubTool('label');
                  setPendingLabel({ x: svgPt.x, y: svgPt.y, text: '' });
                },
              },
              {
                id: 'toggle-draw',
                label: tool === 'draw' ? 'Sair do modo Desenhar' : 'Abrir criador visual de mapa',
                icon: <Paintbrush className="w-3.5 h-3.5" />,
                onSelect: () => setTool(tool === 'draw' ? 'explore' : 'draw'),
              },
            ] as const)
          : []),
        { type: 'divider', id: 'd2' },
        {
          id: 'toggle-grid',
          label: showGrid ? 'Ocultar grade cartográfica' : 'Mostrar grade cartográfica',
          icon: <Grid className="w-3.5 h-3.5" />,
          onSelect: () => setShowGrid((g) => !g),
        },
        {
          id: 'reset-cam',
          label: 'Centralizar mapa',
          icon: <Maximize className="w-3.5 h-3.5" />,
          onSelect: () => {
            setZoom(1);
            setPan({ x: 0, y: 0 });
          },
        },
      ],
      `${pct.x.toFixed(1)}°L · ${pct.y.toFixed(1)}°N`
    );
  };

  const handlePinContextMenu = (e: MouseEvent, pin: MapPin) => {
    if (!activeMap) return;
    openMenu(
      e,
      [
        ...(pin.childMapId
          ? [
              {
                id: 'open-submap',
                label: 'Abrir submapa vinculado',
                icon: <ArrowUpRight className="w-3.5 h-3.5" />,
                onSelect: () => {
                  setActiveMapId(pin.childMapId!);
                  setSelectedPinId(null);
                  setZoom(1);
                  setPan({ x: 0, y: 0 });
                },
              },
            ]
          : []),
        pin.linkedNoteId
          ? {
              id: 'open-note',
              label: 'Abrir nota vinculada',
              icon: <ArrowUpRight className="w-3.5 h-3.5" />,
              onSelect: () => onSelectNote(pin.linkedNoteId!),
            }
          : {
              id: 'create-note',
              label: 'Criar nota para este local',
              icon: <Plus className="w-3.5 h-3.5" />,
              onSelect: () => {
                const nid = onCreateLinkedNote(
                  pin.label,
                  pin.description || `Localização em ${pin.region}.`
                );
                onUpdateMap(activeMap.id, (m) => ({
                  ...m,
                  pins: m.pins.map((p) => (p.id === pin.id ? { ...p, linkedNoteId: nid } : p)),
                }));
              },
            },
        {
          id: 'dup-pin',
          label: 'Duplicar pino',
          icon: <Copy className="w-3.5 h-3.5" />,
          onSelect: () => {
            const copy: MapPin = {
              ...pin,
              id: generateId('pin'),
              label: `${pin.label} (cópia)`,
              x: Math.min(96, pin.x + 3.5),
              y: Math.min(96, pin.y + 3.5),
            };
            onUpdateMap(activeMap.id, (m) => ({ ...m, pins: [...m.pins, copy] }));
            setSelectedPinId(copy.id);
          },
        },
        {
          type: 'swatches',
          id: 'cat-swatches',
          label: 'Categoria rápida',
          swatches: (Object.keys(PIN_CATEGORY_LABELS) as MapPinCategory[]).map((cat) => ({
            id: cat,
            title: PIN_CATEGORY_LABELS[cat],
            color: PIN_COLORS[cat],
            active: pin.category === cat,
            onSelect: () =>
              onUpdateMap(activeMap.id, (m) => ({
                ...m,
                pins: m.pins.map((p) => (p.id === pin.id ? { ...p, category: cat } : p)),
              })),
          })),
        },
        { type: 'divider', id: 'dp' },
        {
          id: 'del-pin',
          label: 'Excluir pino',
          icon: <Trash2 className="w-3.5 h-3.5" />,
          danger: true,
          onSelect: () => {
            onUpdateMap(activeMap.id, (m) => ({
              ...m,
              pins: m.pins.filter((p) => p.id !== pin.id),
            }));
            if (selectedPinId === pin.id) setSelectedPinId(null);
          },
        },
      ],
      pin.label
    );
  };

  const handleExportSvg = () => {
    if (!activeMap) return;
    const svgEl = document.getElementById(`map-svg-${activeMap.id}`);
    if (!svgEl) return;
    const serialized = new XMLSerializer().serializeToString(svgEl);
    const slug = activeMap.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    triggerFileDownload(`${slug || 'mapa'}.svg`, serialized, 'image/svg+xml;charset=utf-8');
  };

  const saveMeasuredRoute = () => {
    if (!activeMap || measurePoints.length < 2) return;
    const rt: MapRoute = {
      id: generateId('rt'),
      name: routeName.trim() || `Rota ${activeMap.routes.length + 1}`,
      kind: routeKind,
      points: measurePoints,
    };
    onUpdateMap(activeMap.id, (m) => ({ ...m, routes: [...m.routes, rt] }));
    setMeasurePoints([]);
    setRouteName('');
    setTool('explore');
  };

  const handleUploadNewImage = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setNewMapImage(reader.result);
        setNewMapPreset('custom');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleReplaceCurrentImage = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeMap) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateMap(activeMap.id, (m) => ({
          ...m,
          preset: 'custom',
          imageUrl: reader.result as string,
        }));
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleCreateMapSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!newMapName.trim()) {
      setMapError('Informe o nome do mapa.');
      return;
    }
    const created: WorldMap = {
      id: generateId('map'),
      universeId,
      parentMapId: newMapParentMapId,
      name: newMapName.trim(),
      subtitle: newMapSub.trim() || 'Carta personalizada do universo',
      preset: newMapImage ? 'custom' : newMapPreset,
      imageUrl: newMapImage,
      drawing: { palette: newMapPalette, shapes: [], stamps: [], labels: [] },
      scaleUnit: newMapUnit.trim() || defaultUnit || 'Km',
      scaleFactor: Math.max(1, Number(newMapScale) || 20),
      customLayers: DEFAULT_MAP_LAYERS.map((l) => ({ ...l })),
      pins: [],
      routes: [],
      createdAt: new Date().toISOString(),
    };
    onCreateMap(created);
    if (newMapParentMapId && newMapParentPinId) {
      onUpdateMap(newMapParentMapId, (parent) => ({
        ...parent,
        pins: parent.pins.map((p) =>
          p.id === newMapParentPinId ? { ...p, childMapId: created.id } : p
        ),
      }));
    }
    setActiveMapId(created.id);
    setNewMapParentMapId(null);
    setNewMapParentPinId(null);
    setSelectedPinId(null);
    setDrawUndo([]);
    setZoom(1);
    setPan({ x: 0, y: 0 });
    if (created.preset === 'blank' && settings.maps.enableVisualCreator) {
      setTool('draw');
    }
    setNewMapName('');
    setNewMapSub('');
    setNewMapImage(undefined);
    setMapError('');
    setNewMapOpen(false);
  };

  const toggleCustomLayer = (layerId: string) => {
    if (!activeMap) return;
    const base =
      activeMap.customLayers && activeMap.customLayers.length > 0
        ? activeMap.customLayers
        : DEFAULT_MAP_LAYERS;
    const next = base.map((l) => (l.id === layerId ? { ...l, visible: !l.visible } : l));
    onUpdateMap(activeMap.id, (m) => ({ ...m, customLayers: next }));
  };

  const addCustomLayer = () => {
    if (!activeMap || !newLayerName.trim()) return;
    const base =
      activeMap.customLayers && activeMap.customLayers.length > 0
        ? activeMap.customLayers
        : DEFAULT_MAP_LAYERS;
    const layer: MapCustomLayer = {
      id: generateId('lyr'),
      name: newLayerName.trim(),
      kind: 'custom',
      visible: true,
      color: '#38BDF8',
    };
    onUpdateMap(activeMap.id, (m) => ({ ...m, customLayers: [...base, layer] }));
    setNewLayerName('');
  };

  const removeCustomLayer = (layerId: string) => {
    if (!activeMap) return;
    const base =
      activeMap.customLayers && activeMap.customLayers.length > 0
        ? activeMap.customLayers
        : DEFAULT_MAP_LAYERS;
    onUpdateMap(activeMap.id, (m) => ({
      ...m,
      customLayers: base.filter((l) => l.id !== layerId),
    }));
  };

  const toggleCat = (c: MapPinCategory) => {
    setHiddenCats((prev) => {
      const next = new Set(prev);
      if (next.has(c)) next.delete(c);
      else next.add(c);
      return next;
    });
  };

  const measuredDistance = activeMap
    ? computeRouteDistance(measurePoints, activeMap.scaleFactor)
    : 0;
  const activeRulerDistance =
    measurePoints.length >= 2
      ? measuredDistance
      : measurePoints.length === 1 && measureHoverPos && activeMap
      ? computeRouteDistance([measurePoints[0], measureHoverPos], activeMap.scaleFactor)
      : 0;
  const travelEstimates = activeMap
    ? computeTravelTimes(activeRulerDistance, activeMap.scaleUnit)
    : null;

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Top Toolbar */}
      <div className="px-4 py-2.5 border-b border-[#E2E5EA] dark:border-[#242A35] bg-white dark:bg-[#141820] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <div className="min-w-0">
            {breadcrumbs.length > 1 && (
              <nav aria-label="Hierarquia de mapas" className="flex items-center gap-1 text-[11px] text-[var(--cg-ink-muted)] mb-0.5 flex-wrap">
                {breadcrumbs.map((bm, idx) => (
                  <span key={bm.id} className="inline-flex items-center gap-1">
                    {idx > 0 && <ChevronRight className="w-3 h-3 opacity-60" />}
                    <button
                      type="button"
                      onClick={() => {
                        setActiveMapId(bm.id);
                        setSelectedPinId(null);
                        setZoom(1);
                        setPan({ x: 0, y: 0 });
                      }}
                      className={`hover:text-[var(--cg-ink)] ${
                        bm.id === activeMap?.id ? 'font-semibold text-[var(--cg-accent-text)]' : ''
                      }`}
                    >
                      {bm.name}
                    </button>
                  </span>
                ))}
              </nav>
            )}
            {maps.length > 0 ? (
              <select
                value={activeMap?.id || ''}
                aria-label="Selecionar mapa"
                onChange={(e) => {
                  setActiveMapId(e.target.value);
                  setSelectedPinId(null);
                  setMeasurePoints([]);
                  setDrawUndo([]);
                  setZoom(1);
                  setPan({ x: 0, y: 0 });
                }}
                className="font-editorial text-lg font-semibold bg-transparent text-[#111827] dark:text-[#F8FAFC] focus:outline-none cursor-pointer"
              >
                {maps.map((m) => (
                  <option key={m.id} value={m.id} className="bg-white dark:bg-[#161B22] text-sm font-sans">
                    {m.name}
                  </option>
                ))}
              </select>
            ) : (
              <h1 className="font-editorial text-lg font-semibold text-[#111827] dark:text-[#F8FAFC]">
                Mapas
              </h1>
            )}
            {activeMap && (
              <p className="text-[11px] text-[var(--cg-ink-muted)] tabular-nums">
                {activeMap.pins.length} {activeMap.pins.length === 1 ? 'local' : 'locais'} ·{' '}
                {activeMap.routes.length} {activeMap.routes.length === 1 ? 'rota' : 'rotas'} ·{' '}
                {activeMap.scaleFactor} {activeMap.scaleUnit}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {activeMap && (
            <div className="flex items-center gap-0.5 p-0.5 bg-[#F1F2F4] dark:bg-[#0E1116] rounded-lg border border-[#DDE1E7] dark:border-[#242A35]">
              <button
                type="button"
                onClick={() => setTool('explore')}
                title="Explorar"
                aria-label="Explorar mapa"
                className={`p-1.5 rounded-md transition-colors ${
                  tool === 'explore'
                    ? 'bg-white dark:bg-[#1E2430] text-[#111827] dark:text-white shadow-xs'
                    : 'text-[#525B6B] dark:text-[#94A3B8] hover:text-white'
                }`}
              >
                <Compass className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setTool('add_pin')}
                title="Adicionar pino"
                aria-label="Adicionar pino"
                className={`p-1.5 rounded-md transition-colors ${
                  tool === 'add_pin'
                    ? 'bg-[#1D4ED8] text-white'
                    : 'text-[#525B6B] dark:text-[#94A3B8] hover:text-white'
                }`}
              >
                <MapPinIcon className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (tool === 'measure') {
                    setTool('explore');
                    setMeasurePoints([]);
                    setMeasureHoverPos(null);
                  } else {
                    setTool('measure');
                    setMeasurePoints([]);
                    setMeasureHoverPos(null);
                  }
                }}
                title="Régua — medir distâncias ou traçar rota"
                aria-label="Régua de distância"
                aria-pressed={tool === 'measure'}
                className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-md text-[11px] font-medium transition-colors ${
                  tool === 'measure'
                    ? 'bg-[#1D4ED8] text-white'
                    : 'text-[#525B6B] dark:text-[#94A3B8] hover:text-white'
                }`}
              >
                <Ruler className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Régua</span>
              </button>
              {settings.maps.enableVisualCreator && !activeMap.imageUrl && (
                <button
                  type="button"
                  onClick={() => setTool(tool === 'draw' ? 'explore' : 'draw')}
                  title="Desenhar mapa"
                  aria-label="Desenhar mapa"
                  className={`p-1.5 rounded-md transition-colors ${
                    tool === 'draw'
                      ? 'bg-[#1D4ED8] text-white'
                      : 'text-[#525B6B] dark:text-[#94A3B8] hover:text-white'
                  }`}
                >
                  <Paintbrush className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          {activeMap && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowLayers((v) => !v)}
                aria-expanded={showLayers}
                title="Camadas do mapa (Político, Relevo, Rotas Comerciais)"
                aria-label="Camadas do mapa"
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs border rounded-lg transition-colors ${
                  showLayers || !layerPolitical || !layerRelief || !layerTradeRoutes
                    ? 'border-[#1D4ED8] bg-[#EEF2FF]/15 text-[#60A5FA]'
                    : 'border-[#DDE1E7] dark:border-[#2A313D] hover:bg-[#F3F4F6] dark:hover:bg-[#1E242E]'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Camadas</span>
              </button>
              {showLayers && (
                <div className="absolute right-0 mt-1.5 z-30 w-68 p-3 bg-white dark:bg-[#161B22] border border-[#DDE1E7] dark:border-[#2A313D] rounded-xl shadow-xl space-y-2.5 text-xs">
                  <div className="space-y-1.5">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[#6B7280] dark:text-[#94A3B8]">
                      Camadas Personalizadas
                    </div>
                    {mapLayers.map((lyr) => (
                      <div key={lyr.id} className="flex items-center justify-between gap-2 py-0.5">
                        <label className="flex items-center gap-2 cursor-pointer flex-1 min-w-0">
                          <input
                            type="checkbox"
                            checked={lyr.visible}
                            onChange={() => toggleCustomLayer(lyr.id)}
                            className="accent-[#1D4ED8]"
                          />
                          <span className="truncate">{lyr.name}</span>
                        </label>
                        <div className="flex items-center gap-1 shrink-0">
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: lyr.color }}
                          />
                          {lyr.kind === 'custom' && (
                            <button
                              type="button"
                              onClick={() => removeCustomLayer(lyr.id)}
                              aria-label={`Excluir camada ${lyr.name}`}
                              className="p-0.5 text-rose-400 hover:text-rose-300"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                    <div className="flex gap-1 pt-1">
                      <input
                        type="text"
                        value={newLayerName}
                        onChange={(e) => setNewLayerName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') addCustomLayer();
                        }}
                        placeholder="+ Nova camada..."
                        className="flex-1 min-w-0 px-2 py-1 text-[11px] rounded border border-[#DDE1E7] dark:border-[#2A313D] bg-[#F8F9FA] dark:bg-[#0E1116]"
                      />
                      <button
                        type="button"
                        onClick={addCustomLayer}
                        className="px-2 py-1 rounded bg-[#1D4ED8] text-white text-[11px]"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[#E9ECEF] dark:border-[#242A35] space-y-1.5">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={showGrid} onChange={(e) => setShowGrid(e.target.checked)} className="accent-[#1D4ED8]" />
                      <span>Grade cartográfica</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={showRoutes} onChange={(e) => setShowRoutes(e.target.checked)} className="accent-[#1D4ED8]" />
                      <span>Traçados de rotas</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={showLabels} onChange={(e) => setShowLabels(e.target.checked)} className="accent-[#1D4ED8]" />
                      <span>Rótulos de pinos</span>
                    </label>
                  </div>

                  <div className="pt-2 border-t border-[#E9ECEF] dark:border-[#242A35] grid grid-cols-2 gap-1.5">
                    {(Object.keys(PIN_CATEGORY_LABELS) as MapPinCategory[]).map((c) => (
                      <label key={c} className="flex items-center gap-1.5 cursor-pointer text-[11px]">
                        <input
                          type="checkbox"
                          checked={!hiddenCats.has(c)}
                          onChange={() => toggleCat(c)}
                          className="accent-[#1D4ED8]"
                        />
                        <span className="truncate">{PIN_CATEGORY_LABELS[c]}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <input
            ref={replaceImgRef}
            type="file"
            accept="image/*"
            onChange={handleReplaceCurrentImage}
            className="hidden"
          />
          {activeMap && (
            <button
              type="button"
              onClick={() => replaceImgRef.current?.click()}
              title="Enviar imagem de mapa"
              aria-label="Enviar imagem de mapa"
              className="p-2 border border-[#DDE1E7] dark:border-[#2A313D] rounded-lg hover:bg-[#F3F4F6] dark:hover:bg-[#1E242E] transition-colors"
            >
              <Upload className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={() => setNewMapOpen(true)}
            title="Novo mapa"
            aria-label="Novo mapa"
            className="p-2 text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Visual Map Creator Secondary Studio Bar */}
      {activeMap && tool === 'draw' && !activeMap.imageUrl && settings.maps.enableVisualCreator && (
        <div className="px-5 py-2 border-b border-[#E2E5EA] dark:border-[#242A35] bg-[#F8F9FA] dark:bg-[#161B22] flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            {/* Subtool selector */}
            <div className="flex items-center gap-0.5 p-0.5 rounded-lg border border-[#DDE1E7] dark:border-[#2A313D] bg-white dark:bg-[#0E1116]">
              {(
                [
                  { id: 'terrain', label: 'Terreno / Rio', icon: Paintbrush },
                  { id: 'stamp', label: 'Carimbos', icon: Stamp },
                  { id: 'label', label: 'Texto', icon: Type },
                  { id: 'erase', label: 'Apagar', icon: Eraser },
                ] as const
              ).map((sub) => {
                const Icon = sub.icon;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setDrawSubTool(sub.id)}
                    title={sub.label}
                    aria-label={sub.label}
                    className={`p-1.5 rounded-md transition-colors ${
                      drawSubTool === sub.id
                        ? 'bg-[#EEF2FF] text-[#1D4ED8] dark:bg-[#1E293B] dark:text-[#93C5FD]'
                        : 'text-[#525B6B] dark:text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </button>
                );
              })}
            </div>

            {drawSubTool === 'terrain' && (
              <div className="flex flex-wrap items-center gap-1">
                {TERRAIN_TOOLS.map((tt) => (
                  <button
                    key={tt.kind}
                    type="button"
                    onClick={() => setTerrainKind(tt.kind)}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] border whitespace-nowrap ${
                      terrainKind === tt.kind
                        ? 'border-[#1D4ED8] bg-white dark:bg-[#1E2430] font-semibold'
                        : 'border-transparent hover:border-[#DDE1E7] dark:hover:border-[#2A313D]'
                    }`}
                  >
                    <span
                      style={{ backgroundColor: tt.swatch }}
                      className={`w-2.5 h-2.5 border border-black/25 ${
                        tt.closed ? 'rounded-xs' : 'rounded-full'
                      }`}
                    />
                    {tt.label}
                  </button>
                ))}
              </div>
            )}

            {drawSubTool === 'stamp' && (
              <div className="flex flex-wrap items-center gap-1">
                <select
                  aria-label="Escolher carimbo cartográfico"
                  value={stampKind}
                  onChange={(e) => setStampKind(e.target.value as MapStampKind)}
                  className="px-2 py-1 text-[11px] rounded-md bg-white dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                >
                  {STAMP_TOOLS.map((st) => (
                    <option key={st.kind} value={st.kind}>
                      {st.label}
                    </option>
                  ))}
                </select>
                <div className="flex items-center gap-0.5 border border-[#DDE1E7] dark:border-[#2A313D] rounded-md p-0.5 bg-white dark:bg-[#0E1116]">
                  {(['sm', 'md', 'lg'] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setElementSize(sz)}
                      className={`px-1.5 py-0.5 text-[10px] rounded ${
                        elementSize === sz
                          ? 'bg-[#1D4ED8] text-white'
                          : 'text-[#525B6B] dark:text-[#94A3B8]'
                      }`}
                    >
                      {sz === 'sm' ? 'P' : sz === 'md' ? 'M' : 'G'}
                    </button>
                  ))}
                </div>
                <span className="text-[11px] text-[#6B7280] dark:text-[#94A3B8] pl-1">
                  Clique no mapa para carimbar
                </span>
              </div>
            )}

            {drawSubTool === 'label' && (
              <div className="flex items-center gap-1.5">
                <div className="flex items-center gap-0.5 border border-[#DDE1E7] dark:border-[#2A313D] rounded-md p-0.5 bg-white dark:bg-[#0E1116]">
                  {(['sm', 'md', 'lg'] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setElementSize(sz)}
                      className={`px-1.5 py-0.5 text-[10px] rounded ${
                        elementSize === sz
                          ? 'bg-[#1D4ED8] text-white'
                          : 'text-[#525B6B] dark:text-[#94A3B8]'
                      }`}
                    >
                      {sz === 'sm' ? 'P' : sz === 'md' ? 'M' : 'G'}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right palette + undo + SVG export */}
          <div className="flex items-center gap-1.5">
            <select
              aria-label="Paleta de cores do mapa"
              title="Paleta de cores do mapa"
              value={activeDrawing.palette || 'noturno'}
              onChange={(e) =>
                commitDrawing((cur) => ({ ...cur, palette: e.target.value as MapPalette }))
              }
              className="px-2 py-1 text-[11px] rounded-md bg-white dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
            >
              {PALETTE_OPTIONS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={drawUndo.length === 0}
              onClick={handleUndoDraw}
              title="Desfazer desenho"
              aria-label="Desfazer desenho"
              className="p-1.5 rounded-md border border-[#DDE1E7] dark:border-[#2A313D] bg-white dark:bg-[#0E1116] disabled:opacity-35"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleExportSvg}
              title="Baixar SVG"
              aria-label="Baixar mapa como SVG"
              className="p-1.5 rounded-md border border-[#DDE1E7] dark:border-[#2A313D] bg-white dark:bg-[#0E1116] hover:border-[#1D4ED8]"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Map Stage + Inspector */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {!activeMap ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3">
            <Compass className="w-8 h-8 text-[#525B6B] dark:text-[#94A3B8] opacity-50" />
            <button
              type="button"
              onClick={() => setNewMapOpen(true)}
              title="Novo mapa"
              aria-label="Criar novo mapa"
              className="w-10 h-10 inline-flex items-center justify-center text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-xl"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div
            data-testid="map-viewport"
            onMouseMove={handleViewportMouseMove}
            onMouseUp={handleViewportMouseUp}
            onMouseLeave={handleViewportMouseUp}
            onWheel={(e) => {
              e.preventDefault();
              const delta = e.deltaY < 0 ? 0.14 : -0.14;
              setZoom((z) => Math.max(0.7, Math.min(2.8, +(z + delta).toFixed(2))));
            }}
            className={`relative flex-1 overflow-hidden bg-[#0B111A] flex items-center justify-center ${
              tool === 'add_pin' || tool === 'measure' || (tool === 'draw' && drawSubTool !== 'erase')
                ? 'cursor-crosshair'
                : tool === 'draw' && drawSubTool === 'erase'
                ? 'cursor-pointer'
                : panning
                ? 'cursor-grabbing'
                : 'cursor-grab'
            }`}
          >

            {tool === 'measure' && (
              <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5 max-w-[95%]">
                <div className="flex flex-wrap items-center gap-2 px-3.5 py-2 text-xs bg-white dark:bg-[#161B22] border border-[#DDE1E7] dark:border-[#2A313D] rounded-xl shadow-xl">
                  <Ruler className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#60A5FA]" />
                  <span className="font-mono tabular-nums font-semibold text-[#1D4ED8] dark:text-[#60A5FA]">
                    {activeRulerDistance} {activeMap.scaleUnit}
                  </span>
                  <span className="text-[#6B7280]">
                    ({measurePoints.length === 0 ? 'clique 2 pontos' : `${measurePoints.length} pts`})
                  </span>
                  <div className="flex items-center gap-1 pl-2 border-l border-[#E2E5EA] dark:border-[#2A313D]">
                    <span className="text-[10px] text-[#6B7280] dark:text-[#94A3B8]">Escala/10%:</span>
                    <input
                      type="number"
                      min={1}
                      max={10000}
                      value={activeMap.scaleFactor}
                      aria-label="Escala por 10% do mapa"
                      onChange={(e) => {
                        const nextScale = Math.max(1, Number(e.target.value) || 1);
                        onUpdateMap(activeMap.id, (m) => ({ ...m, scaleFactor: nextScale }));
                      }}
                      className="w-14 px-1.5 py-0.5 text-[11px] font-mono rounded border border-[#D1D5DB] dark:border-[#2F3746] bg-[#F8F9FA] dark:bg-[#0E1116]"
                    />
                    <input
                      type="text"
                      value={activeMap.scaleUnit}
                      aria-label="Unidade de escala"
                      onChange={(e) =>
                        onUpdateMap(activeMap.id, (m) => ({
                          ...m,
                          scaleUnit: e.target.value || 'Km',
                        }))
                      }
                      className="w-14 px-1.5 py-0.5 text-[11px] rounded border border-[#D1D5DB] dark:border-[#2F3746] bg-[#F8F9FA] dark:bg-[#0E1116]"
                    />
                  </div>
                  {measurePoints.length >= 2 && (
                    <>
                      <input
                        type="text"
                        value={routeName}
                        onChange={(e) => setRouteName(e.target.value)}
                        placeholder="Nome da rota..."
                        className="px-2 py-1 text-xs rounded border border-[#D1D5DB] dark:border-[#2F3746] bg-[#F8F9FA] dark:bg-[#0E1116] w-32"
                      />
                      <select
                        value={routeKind}
                        onChange={(e) => setRouteKind(e.target.value as MapRoute['kind'])}
                        className="px-2 py-1 text-xs rounded border border-[#D1D5DB] dark:border-[#2F3746] bg-[#F8F9FA] dark:bg-[#0E1116]"
                      >
                        <option value="maritima">Marítima</option>
                        <option value="terrestre">Terrestre</option>
                        <option value="fronteira">Fronteira</option>
                      </select>
                      <button
                        type="button"
                        onClick={saveMeasuredRoute}
                        className="px-2.5 py-1 text-xs font-medium text-white bg-[#1D4ED8] rounded whitespace-nowrap shrink-0"
                      >
                        Salvar rota
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setMeasurePoints([]);
                      setMeasureHoverPos(null);
                      setTool('explore');
                    }}
                    className="text-[#6B7280] hover:text-[#111827] dark:hover:text-white"
                  >
                    Limpar
                  </button>
                </div>

                {travelEstimates && activeRulerDistance > 0 && (
                  <div className="flex flex-wrap items-center gap-3 px-3 py-1 rounded-lg bg-[#0E131D]/95 border border-[#2A3345] text-[11px] text-[#CBD5E1] shadow-lg font-mono tabular-nums">
                    <span>A pé: <strong className="text-white">{travelEstimates.aPe}</strong></span>
                    <span>A cavalo: <strong className="text-white">{travelEstimates.aCavalo}</strong></span>
                    <span>Carruagem: <strong className="text-white">{travelEstimates.carruagem}</strong></span>
                    <span>Barco/Navio: <strong className="text-white">{travelEstimates.barco}</strong></span>
                  </div>
                )}
              </div>
            )}

            {/* Pending region label inline popover */}
            {pendingLabel && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const clean = pendingLabel.text.trim();
                  if (clean) {
                    const lbl: MapTextLabel = {
                      id: generateId('ml'),
                      text: clean,
                      x: pendingLabel.x,
                      y: pendingLabel.y,
                      size: elementSize,
                      italic: true,
                    };
                    commitDrawing((cur) => ({ ...cur, labels: [...cur.labels, lbl] }));
                  }
                  setPendingLabel(null);
                }}
                className="absolute top-12 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 p-2 bg-white dark:bg-[#161B22] border border-[#DDE1E7] dark:border-[#2A313D] rounded-xl shadow-xl text-xs"
              >
                <input
                  type="text"
                  autoFocus
                  value={pendingLabel.text}
                  onChange={(e) => setPendingLabel({ ...pendingLabel, text: e.target.value })}
                  placeholder="Nome da região ou mar..."
                  className="px-2.5 py-1 text-xs rounded-md bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D] w-48"
                />
                <button
                  type="submit"
                  className="px-2.5 py-1 text-xs font-medium text-white bg-[#1D4ED8] rounded-md"
                >
                  Colocar
                </button>
                <button
                  type="button"
                  onClick={() => setPendingLabel(null)}
                  className="p-1 text-[#6B7280]"
                  aria-label="Cancelar rótulo"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </form>
            )}

            {/* Transformed Map Stage */}
            <div
              ref={stageRef}
              onMouseDown={handleStageMouseDown}
              onContextMenu={handleStageContextMenu}
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                transformOrigin: 'center center',
              }}
              className="relative w-[92%] max-w-[1040px] aspect-[1200/760] shadow-xl rounded-sm overflow-visible transition-transform duration-75"
            >
              <div className="absolute inset-0 rounded-sm overflow-hidden">
                {activeMap.imageUrl ? (
                  <img
                    src={activeMap.imageUrl}
                    alt={activeMap.name}
                    referrerPolicy="no-referrer"
                    draggable={false}
                    className="w-full h-full object-cover select-none"
                  />
                ) : (
                  <MapArtworkSvg
                    svgId={`map-svg-${activeMap.id}`}
                    preset={activeMap.preset}
                    showGrid={showGrid}
                    darkMode={darkMode}
                    scaleUnit={activeMap.scaleUnit}
                    scaleFactor={activeMap.scaleFactor}
                    showCompass={settings.maps.showCompass}
                    showScaleBar={settings.maps.showScaleBar}
                    drawing={filteredDrawing}
                    liveShape={
                      livePoints
                        ? { kind: terrainKind, points: livePoints, closed: activeTerrainMeta.closed }
                        : null
                    }
                    eraserActive={tool === 'draw' && drawSubTool === 'erase'}
                    onEraseShape={(id) =>
                      commitDrawing((cur) => ({
                        ...cur,
                        shapes: cur.shapes.filter((s) => s.id !== id),
                      }))
                    }
                    onEraseStamp={(id) =>
                      commitDrawing((cur) => ({
                        ...cur,
                        stamps: cur.stamps.filter((s) => s.id !== id),
                      }))
                    }
                    onEraseLabel={(id) =>
                      commitDrawing((cur) => ({
                        ...cur,
                        labels: cur.labels.filter((l) => l.id !== id),
                      }))
                    }
                  />
                )}
              </div>

              {/* Saved Routes + Live Measurement Overlay */}
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="absolute inset-0 w-full h-full pointer-events-none"
              >
                {visibleRoutes.map((rt) => {
                  const pts = rt.points.map((p) => `${p.x},${p.y}`).join(' ');
                  return (
                    <polyline
                      key={rt.id}
                      points={pts}
                      fill="none"
                      stroke={
                        rt.kind === 'maritima'
                          ? '#1D4ED8'
                          : rt.kind === 'terrestre'
                          ? '#B45309'
                          : '#B91C1C'
                      }
                      strokeWidth="0.42"
                      strokeDasharray={rt.kind === 'maritima' ? '1.2 0.8' : rt.kind === 'fronteira' ? '2 1' : undefined}
                      opacity="0.85"
                    />
                  );
                })}

                {measurePoints.length > 0 && (
                  <>
                    <polyline
                      points={measurePoints.map((p) => `${p.x},${p.y}`).join(' ')}
                      fill="none"
                      stroke="#F59E0B"
                      strokeWidth="0.55"
                      strokeDasharray="1.2 0.7"
                    />
                    {tool === 'measure' && measureHoverPos && (
                      <line
                        x1={measurePoints[measurePoints.length - 1].x}
                        y1={measurePoints[measurePoints.length - 1].y}
                        x2={measureHoverPos.x}
                        y2={measureHoverPos.y}
                        stroke="#F59E0B"
                        strokeWidth="0.45"
                        strokeDasharray="1 0.8"
                        opacity="0.7"
                      />
                    )}
                    {measurePoints.map((p, idx) => (
                      <circle
                        key={idx}
                        cx={p.x}
                        cy={p.y}
                        r="0.75"
                        fill="#F59E0B"
                        stroke="#0B111A"
                        strokeWidth="0.22"
                      />
                    ))}
                  </>
                )}
              </svg>

              {/* Live Ruler Distance Tooltip on the line */}
              {tool === 'measure' && measurePoints.length > 0 && (() => {
                const activePts =
                  measurePoints.length >= 2
                    ? measurePoints
                    : measureHoverPos
                    ? [measurePoints[0], measureHoverPos]
                    : null;
                if (!activePts || activePts.length < 2) return null;
                const a = activePts[activePts.length - 2];
                const b = activePts[activePts.length - 1];
                const midX = (a.x + b.x) / 2;
                const midY = (a.y + b.y) / 2;
                const dist = computeRouteDistance(activePts, activeMap.scaleFactor);
                return (
                  <div
                    style={{
                      left: `${midX}%`,
                      top: `${midY}%`,
                      transform: `translate(-50%, -130%) scale(${1 / Math.sqrt(zoom)})`,
                    }}
                    className="absolute z-30 pointer-events-none px-2 py-0.5 rounded-md bg-[#0E131D]/95 border border-amber-400/60 text-amber-300 font-mono text-[11px] font-semibold shadow-lg whitespace-nowrap"
                  >
                    {dist} {activeMap.scaleUnit}
                  </div>
                );
              })()}

              {/* Interactive Pins + Hover Popover Preview Card */}
              {visiblePins.map((pin) => {
                const isSelected = pin.id === selectedPinId;
                const isHovered = pin.id === hoveredPinId && !draggingPinId && tool !== 'draw';
                const bg = pin.color || PIN_COLORS[pin.category] || '#1D4ED8';
                const linkedNote = pin.linkedNoteId
                  ? notes.find((n) => n.id === pin.linkedNoteId) || null
                  : null;
                const linkedLocation = pin.linkedLocationId
                  ? locations.find((l) => l.id === pin.linkedLocationId) || null
                  : null;
                const targetBibleId = pin.linkedBibleEntryId || pin.linkedLocationId;
                const linkedBible = targetBibleId
                  ? bibleEntries.find((b) => b.id === targetBibleId) || null
                  : null;
                const childMap = pin.childMapId
                  ? maps.find((m) => m.id === pin.childMapId) || null
                  : null;
                const galleryThumb =
                  pin.linkedImageUrl ||
                  (pin.linkedGalleryItemId
                    ? galleryItems.find((g) => g.id === pin.linkedGalleryItemId)?.thumbDataUrl
                    : undefined);
                const excerpt =
                  linkedLocation?.summary?.trim() ||
                  linkedBible?.summary?.trim() ||
                  linkedNote?.summary?.trim() ||
                  linkedNote?.blocks.find((blk) => blk.content.trim())?.content.trim() ||
                  pin.description.trim() ||
                  'Sem descrição cadastrada.';
                const pinTags = linkedNote?.supertags || [];

                return (
                  <div
                    key={pin.id}
                    onMouseEnter={() => setHoveredPinId(pin.id)}
                    onMouseLeave={() =>
                      setHoveredPinId((cur) => (cur === pin.id ? null : cur))
                    }
                    style={{
                      left: `${pin.x}%`,
                      top: `${pin.y}%`,
                      transform: `translate(-50%, -50%) scale(${1 / Math.sqrt(zoom)})`,
                      pointerEvents: tool === 'draw' ? 'none' : 'auto',
                      opacity: tool === 'draw' ? 0.55 : 1,
                    }}
                    className={`group absolute flex flex-col items-center ${
                      isHovered ? 'z-30' : 'z-10'
                    }`}
                  >
                    {/* Hover Popover Preview Card */}
                    {isHovered && (
                      <div
                        role="tooltip"
                        className="absolute bottom-full mb-2.5 w-64 rounded-xl border border-[#2A3345] bg-[#121722]/98 shadow-2xl p-3 text-left space-y-1.5 backdrop-blur-sm"
                        onMouseDown={(e) => e.stopPropagation()}
                      >
                        {galleryThumb && (
                          <img
                            src={galleryThumb}
                            alt={pin.label}
                            className="w-full h-24 object-cover rounded-lg border border-white/10 mb-1"
                          />
                        )}
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#F8FAFC] truncate">
                              {pin.label}
                            </div>
                            <div className="text-[10px] text-[#94A3B8] truncate">
                              {pin.region || 'Região indefinida'} ·{' '}
                              {PIN_CATEGORY_LABELS[pin.category]}
                            </div>
                          </div>
                          <span
                            style={{ backgroundColor: bg }}
                            className="w-2.5 h-2.5 rounded-full shrink-0 mt-1"
                          />
                        </div>
                        <p className="text-[11px] text-[#CBD5E1] line-clamp-3 leading-relaxed">
                          {excerpt}
                        </p>
                        {pinTags.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-0.5">
                            {pinTags.slice(0, 4).map((tg) => (
                              <span
                                key={tg}
                                className="px-1.5 py-0.5 rounded bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)] text-[10px] font-mono"
                              >
                                #{tg}
                              </span>
                            ))}
                          </div>
                        )}
                        {childMap && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveMapId(childMap.id);
                              setSelectedPinId(null);
                              setZoom(1);
                              setPan({ x: 0, y: 0 });
                            }}
                            className="w-full mt-1 pt-1.5 border-t border-white/10 inline-flex items-center justify-between text-[11px] font-medium text-emerald-400 hover:text-emerald-300"
                          >
                            <span>Abrir submapa: {childMap.name}</span>
                            <ArrowUpRight className="w-3 h-3 shrink-0" />
                          </button>
                        )}
                        {(linkedLocation || linkedBible) && onOpenLocationOrBible && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (linkedLocation) onOpenLocationOrBible('location', linkedLocation.id);
                              else if (linkedBible) onOpenLocationOrBible('bible', linkedBible.id);
                            }}
                            className="w-full pt-1 border-t border-white/10 inline-flex items-center justify-between text-[11px] font-medium text-amber-300 hover:text-amber-200"
                          >
                            <span>
                              Abrir {linkedLocation ? `Local: ${linkedLocation.name}` : `Bíblia: ${linkedBible?.title}`}
                            </span>
                            <BookOpen className="w-3 h-3 shrink-0" />
                          </button>
                        )}
                        {linkedNote && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectNote(linkedNote.id);
                            }}
                            className="w-full pt-1 border-t border-white/10 inline-flex items-center justify-between text-[11px] font-medium text-[#60A5FA] hover:text-[#93C5FD]"
                          >
                            <span>Abrir nota: {linkedNote.title}</span>
                            <ArrowUpRight className="w-3 h-3 shrink-0" />
                          </button>
                        )}
                      </div>
                    )}

                    <button
                      type="button"
                      aria-label={`Pino ${pin.label}`}
                      onContextMenu={(e) => handlePinContextMenu(e, pin)}
                      onMouseDown={(e) => {
                        if (tool === 'draw') return;
                        e.stopPropagation();
                        if (tool !== 'explore' || e.button !== 0) return;
                        setSelectedPinId(pin.id);
                        setDraggingPinId(pin.id);
                      }}
                      onClick={(e) => {
                        if (tool === 'draw') return;
                        e.stopPropagation();
                        setSelectedPinId(pin.id);
                      }}
                      onDoubleClick={(e) => {
                        if (tool === 'draw') return;
                        e.stopPropagation();
                        if (pin.childMapId) {
                          setActiveMapId(pin.childMapId);
                          setSelectedPinId(null);
                          setZoom(1);
                          setPan({ x: 0, y: 0 });
                        } else if ((pin.linkedBibleEntryId || pin.linkedLocationId) && onOpenLocationOrBible) {
                          onOpenLocationOrBible('bible', (pin.linkedBibleEntryId || pin.linkedLocationId)!);
                        } else if (pin.linkedNoteId) {
                          onSelectNote(pin.linkedNoteId);
                        }
                      }}
                      className="flex flex-col items-center focus:outline-none"
                    >
                      <span
                        style={{ backgroundColor: bg }}
                        className={`w-7 h-7 rounded-full flex items-center justify-center border-2 border-white dark:border-[#0E1116] shadow-md transition-transform ${
                          isSelected ? 'scale-125 ring-2 ring-[#1D4ED8]' : 'group-hover:scale-110'
                        } ${pin.childMapId ? 'ring-2 ring-emerald-400/70' : ''}`}
                      >
                        <PinGlyph category={pin.category} />
                      </span>
                      {showLabels && (
                        <span
                          className={`mt-1 px-1.5 py-0.5 text-[11px] font-medium rounded whitespace-nowrap shadow-xs ${
                            isSelected
                              ? 'bg-[#111827] text-white'
                              : 'bg-white/92 dark:bg-[#141820]/92 text-[#111827] dark:text-[#F1F5F9] border border-black/10 dark:border-white/10'
                          }`}
                        >
                          {pin.label}
                        </span>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Bottom Floating Zoom Controls */}
            <div className="absolute bottom-4 left-4 z-20 flex items-center gap-1 p-1 bg-white/95 dark:bg-[#161B22]/95 border border-[#DDE1E7] dark:border-[#2A313D] rounded-lg shadow-md">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.7, +(z - 0.2).toFixed(2)))}
                aria-label="Afastar mapa"
                className="p-1.5 text-[#374151] dark:text-[#CBD5E1] hover:bg-[#F3F4F6] dark:hover:bg-[#242B37] rounded"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-[11px] font-mono tabular-nums px-1.5 text-[#374151] dark:text-[#CBD5E1]">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2.8, +(z + 0.2).toFixed(2)))}
                aria-label="Aproximar mapa"
                className="p-1.5 text-[#374151] dark:text-[#CBD5E1] hover:bg-[#F3F4F6] dark:hover:bg-[#242B37] rounded"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setZoom(1);
                  setPan({ x: 0, y: 0 });
                }}
                aria-label="Centralizar mapa"
                title="Ajustar à tela"
                className="p-1.5 text-[#374151] dark:text-[#CBD5E1] hover:bg-[#F3F4F6] dark:hover:bg-[#242B37] rounded"
              >
                <Maximize className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Right Side Pin & Routes Inspector */}
        {activeMap &&
          (Boolean(selectedPin) ||
            activeMap.pins.length > 0 ||
            activeMap.routes.length > 0 ||
            Boolean(activeMap.imageUrl) ||
            activeDrawing.shapes.length > 0 ||
            activeDrawing.stamps.length > 0 ||
            activeDrawing.labels.length > 0 ||
            tool === 'measure') && (
          <aside
            aria-label="Inspetor do mapa"
            className="hidden lg:flex flex-col w-[288px] shrink-0 border-l border-[var(--cg-border)] bg-[var(--cg-sidebar)] overflow-y-auto p-5 space-y-6"
          >
            {selectedPin ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  {settings.maps.showCoordinates ? (
                    <span className="text-xs font-mono tabular-nums text-[#6B7280] dark:text-[#94A3B8]">
                      {selectedPin.x.toFixed(1)}°L · {selectedPin.y.toFixed(1)}°N
                    </span>
                  ) : (
                    <span className="text-xs font-semibold">Detalhes do pino</span>
                  )}
                  <button
                    type="button"
                    onClick={() => setSelectedPinId(null)}
                    aria-label="Fechar detalhes do pino"
                    className="p-1 text-[#6B7280] hover:text-[#111827] dark:hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="space-y-2.5 text-xs">
                  <div>
                    <label htmlFor="pin-name" className="block text-[11px] text-[#6B7280] mb-1">
                      Nome do local
                    </label>
                    <input
                      id="pin-name"
                      type="text"
                      value={selectedPin.label}
                      onChange={(e) =>
                        onUpdateMap(activeMap.id, (m) => ({
                          ...m,
                          pins: m.pins.map((p) =>
                            p.id === selectedPin.id ? { ...p, label: e.target.value } : p
                          ),
                        }))
                      }
                      className="w-full px-2.5 py-1.5 text-sm font-medium rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label htmlFor="pin-cat" className="block text-[11px] text-[#6B7280] mb-1">
                        Categoria
                      </label>
                      <select
                        id="pin-cat"
                        value={selectedPin.category}
                        onChange={(e) =>
                          onUpdateMap(activeMap.id, (m) => ({
                            ...m,
                            pins: m.pins.map((p) =>
                              p.id === selectedPin.id
                                ? { ...p, category: e.target.value as MapPinCategory }
                                : p
                            ),
                          }))
                        }
                        className="w-full px-2 py-1.5 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                      >
                        {(Object.keys(PIN_CATEGORY_LABELS) as MapPinCategory[]).map((c) => (
                          <option key={c} value={c}>
                            {PIN_CATEGORY_LABELS[c]}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="pin-reg" className="block text-[11px] text-[#6B7280] mb-1">
                        Região
                      </label>
                      <input
                        id="pin-reg"
                        type="text"
                        value={selectedPin.region}
                        onChange={(e) =>
                          onUpdateMap(activeMap.id, (m) => ({
                            ...m,
                            pins: m.pins.map((p) =>
                              p.id === selectedPin.id ? { ...p, region: e.target.value } : p
                            ),
                          }))
                        }
                        className="w-full px-2 py-1.5 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="pin-desc" className="block text-[11px] text-[#6B7280] mb-1">
                      Descrição cartográfica
                    </label>
                    <textarea
                      id="pin-desc"
                      rows={3}
                      value={selectedPin.description}
                      onChange={(e) =>
                        onUpdateMap(activeMap.id, (m) => ({
                          ...m,
                          pins: m.pins.map((p) =>
                            p.id === selectedPin.id ? { ...p, description: e.target.value } : p
                          ),
                        }))
                      }
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                    />
                  </div>

                  <div>
                    <label htmlFor="pin-note" className="block text-[11px] text-[#6B7280] mb-1">
                      Cor, Camada & Vínculos
                    </label>
                    <div className="flex items-center gap-2 mb-2">
                      <input
                        type="color"
                        aria-label="Cor personalizada do pino"
                        value={selectedPin.color || PIN_COLORS[selectedPin.category]}
                        onChange={(e) =>
                          onUpdateMap(activeMap.id, (m) => ({
                            ...m,
                            pins: m.pins.map((p) =>
                              p.id === selectedPin.id ? { ...p, color: e.target.value } : p
                            ),
                          }))
                        }
                        className="w-7 h-7 rounded cursor-pointer border border-[#DDE1E7] dark:border-[#2A313D] bg-transparent p-0"
                      />
                      <select
                        aria-label="Camada do pino"
                        value={selectedPin.layerId || ''}
                        onChange={(e) =>
                          onUpdateMap(activeMap.id, (m) => ({
                            ...m,
                            pins: m.pins.map((p) =>
                              p.id === selectedPin.id
                                ? { ...p, layerId: e.target.value || undefined }
                                : p
                            ),
                          }))
                        }
                        className="flex-1 px-2 py-1 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                      >
                        <option value="">Camada automática</option>
                        {mapLayers.map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <select
                      aria-label="Submapa (drill-down)"
                      value={selectedPin.childMapId || ''}
                      onChange={(e) =>
                        onUpdateMap(activeMap.id, (m) => ({
                          ...m,
                          pins: m.pins.map((p) =>
                            p.id === selectedPin.id
                              ? { ...p, childMapId: e.target.value || undefined }
                              : p
                          ),
                        }))
                      }
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D] mb-1.5"
                    >
                      <option value="">Sem submapa</option>
                      {maps
                        .filter((m) => m.id !== activeMap.id)
                        .map((m) => (
                          <option key={m.id} value={m.id}>
                            Submapa: {m.name}
                          </option>
                        ))}
                    </select>

                    {selectedPin.childMapId ? (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveMapId(selectedPin.childMapId!);
                          setSelectedPinId(null);
                          setZoom(1);
                          setPan({ x: 0, y: 0 });
                        }}
                        className="w-full mb-2 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg"
                      >
                        <span>Entrar no submapa</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <AccessibleTooltip content="Cria um submapa vinculado para detalhar este ponto" side="top">
                        <button
                          type="button"
                          onClick={() => {
                            setNewMapParentMapId(activeMap.id);
                            setNewMapParentPinId(selectedPin.id);
                            setNewMapName(selectedPin.label);
                            setNewMapOpen(true);
                          }}
                          className="w-full mb-2 inline-flex items-center justify-center gap-1 px-2.5 py-1 text-[11px] font-medium text-emerald-400 border border-emerald-500/35 rounded-lg hover:bg-emerald-500/10"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Criar submapa aqui</span>
                        </button>
                      </AccessibleTooltip>
                    )}

                    {(() => {
                      const localBibleEntries = bibleEntries.filter((b) => b.category === 'local');
                      const bibleLocalIds = new Set(localBibleEntries.map((b) => b.id));
                      const unmigratedLocations = locations.filter((l) => !bibleLocalIds.has(l.id));
                      const currentLinkedId =
                        selectedPin.linkedBibleEntryId || selectedPin.linkedLocationId || '';

                      return (
                        <>
                          {(localBibleEntries.length > 0 || unmigratedLocations.length > 0) && (
                            <select
                              aria-label="Local da Bíblia vinculado"
                              value={currentLinkedId}
                              onChange={(e) =>
                                onUpdateMap(activeMap.id, (m) => ({
                                  ...m,
                                  pins: m.pins.map((p) =>
                                    p.id === selectedPin.id
                                      ? {
                                          ...p,
                                          linkedBibleEntryId: e.target.value || undefined,
                                          linkedLocationId: undefined,
                                        }
                                      : p
                                  ),
                                }))
                              }
                              className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D] mb-1.5"
                            >
                              <option value="">Sem Local vinculado</option>
                              {localBibleEntries.map((b) => (
                                <option key={b.id} value={b.id}>
                                  Local: {b.title}
                                </option>
                              ))}
                              {unmigratedLocations.map((l) => (
                                <option key={l.id} value={l.id}>
                                  Local (legado): {l.name}
                                </option>
                              ))}
                            </select>
                          )}

                          {bibleEntries.length > 0 && (
                            <select
                              aria-label="Verbete da Bíblia vinculado"
                              value={selectedPin.linkedBibleEntryId || ''}
                              onChange={(e) =>
                                onUpdateMap(activeMap.id, (m) => ({
                                  ...m,
                                  pins: m.pins.map((p) =>
                                    p.id === selectedPin.id
                                      ? { ...p, linkedBibleEntryId: e.target.value || undefined }
                                      : p
                                  ),
                                }))
                              }
                              className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D] mb-1.5"
                            >
                              <option value="">Sem verbete da Bíblia</option>
                              {bibleEntries.map((b) => (
                                <option key={b.id} value={b.id}>
                                  Bíblia: {b.title}
                                </option>
                              ))}
                            </select>
                          )}
                        </>
                      );
                    })()}

                    {(selectedPin.linkedLocationId || selectedPin.linkedBibleEntryId) &&
                      onOpenLocationOrBible && (
                        <button
                          type="button"
                          onClick={() => {
                            const targetId = selectedPin.linkedBibleEntryId || selectedPin.linkedLocationId;
                            if (targetId) {
                              onOpenLocationOrBible('bible', targetId);
                            }
                          }}
                          className="w-full mb-2 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-amber-300 border border-amber-500/35 rounded-lg hover:bg-amber-500/10"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          <span>Abrir na Bíblia</span>
                        </button>
                      )}

                    {galleryItems.filter((g) => g.kind === 'image').length > 0 && (
                      <div className="mb-2">
                        <div className="text-[10px] text-[#6B7280] mb-1 flex items-center gap-1">
                          <ImageIcon className="w-3 h-3" /> Imagem da Galeria
                        </div>
                        <select
                          aria-label="Imagem da galeria para o pino"
                          value={selectedPin.linkedGalleryItemId || ''}
                          onChange={(e) => {
                            const gItem = galleryItems.find((g) => g.id === e.target.value);
                            onUpdateMap(activeMap.id, (m) => ({
                              ...m,
                              pins: m.pins.map((p) =>
                                p.id === selectedPin.id
                                  ? {
                                      ...p,
                                      linkedGalleryItemId: gItem?.id || undefined,
                                      linkedImageUrl: gItem?.thumbDataUrl || undefined,
                                    }
                                  : p
                              ),
                            }));
                          }}
                          className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                        >
                          <option value="">Sem imagem vinculada</option>
                          {galleryItems
                            .filter((g) => g.kind === 'image')
                            .map((g) => (
                              <option key={g.id} value={g.id}>
                                {g.name}
                              </option>
                            ))}
                        </select>
                      </div>
                    )}

                    <select
                      id="pin-note"
                      value={selectedPin.linkedNoteId || ''}
                      onChange={(e) =>
                        onUpdateMap(activeMap.id, (m) => ({
                          ...m,
                          pins: m.pins.map((p) =>
                            p.id === selectedPin.id
                              ? { ...p, linkedNoteId: e.target.value || undefined }
                              : p
                          ),
                        }))
                      }
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                    >
                      <option value="">Sem nota vinculada</option>
                      {notes.map((n) => (
                        <option key={n.id} value={n.id}>
                          Nota: {n.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    {selectedPin.linkedNoteId ? (
                      <button
                        type="button"
                        onClick={() => onSelectNote(selectedPin.linkedNoteId!)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg"
                      >
                        Abrir nota
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          const newId = onCreateLinkedNote(
                            selectedPin.label,
                            selectedPin.description || `Localização em ${selectedPin.region}.`
                          );
                          onUpdateMap(activeMap.id, (m) => ({
                            ...m,
                            pins: m.pins.map((p) =>
                              p.id === selectedPin.id ? { ...p, linkedNoteId: newId } : p
                            ),
                          }));
                        }}
                        className="flex-1 px-3 py-2 text-xs font-medium text-[#1D4ED8] dark:text-[#60A5FA] border border-[#1D4ED8]/40 rounded-lg hover:bg-[#EEF2FF]"
                      >
                        Criar nota vinculada
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        onUpdateMap(activeMap.id, (m) => ({
                          ...m,
                          pins: m.pins.filter((p) => p.id !== selectedPin.id),
                        }));
                        setSelectedPinId(null);
                      }}
                      aria-label={`Excluir pino ${selectedPin.label}`}
                      className="p-2 text-[#6B7280] hover:text-[#B91C1C] border border-[#DDE1E7] dark:border-[#2A313D] rounded-lg"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ) : null}

            {/* Index of Pins */}
            <div className={`space-y-2 ${selectedPin ? 'pt-4 border-t border-[#E9ECEF] dark:border-[#242A35]' : ''}`}>
              <div className="text-xs font-semibold text-[#111827] dark:text-[#F1F5F9] tabular-nums">
                Locais ({activeMap.pins.length})
              </div>
              {activeMap.pins.length === 0 ? (
                <div className="text-xs text-[#6B7280] dark:text-[#94A3B8]">—</div>
              ) : (
                <div className="space-y-1">
                  {activeMap.pins.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedPinId(p.id)}
                      onContextMenu={(e) => handlePinContextMenu(e, p)}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 text-xs rounded-md text-left transition-colors ${
                        p.id === selectedPinId
                          ? 'bg-[#EEF2FF] text-[#1D4ED8] dark:bg-[#1E293B] dark:text-[#93C5FD] font-medium'
                          : 'text-[#374151] dark:text-[#CBD5E1] hover:bg-[#F3F4F6] dark:hover:bg-[#1E242E]'
                      }`}
                    >
                      <span className="truncate">{p.label}</span>
                      <span className="text-[10px] text-[#6B7280] shrink-0 ml-2">
                        {PIN_CATEGORY_LABELS[p.category]}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Routes list */}
            {activeMap.routes.length > 0 && (
              <div className="space-y-2 pt-4 border-t border-[#E9ECEF] dark:border-[#242A35]">
                <div className="text-xs font-semibold text-[#111827] dark:text-[#F1F5F9]">
                  Rotas salvas ({activeMap.routes.length})
                </div>
                <div className="space-y-1.5">
                  {activeMap.routes.map((rt) => (
                    <div
                      key={rt.id}
                      className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-md bg-[#F8F9FA] dark:bg-[#1A202B]"
                    >
                      <div className="min-w-0">
                        <div className="font-medium truncate">{rt.name}</div>
                        <div className="text-[10px] font-mono tabular-nums text-[#6B7280]">
                          {computeRouteDistance(rt.points, activeMap.scaleFactor)}{' '}
                          {activeMap.scaleUnit}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateMap(activeMap.id, (m) => ({
                            ...m,
                            routes: m.routes.filter((x) => x.id !== rt.id),
                          }))
                        }
                        aria-label={`Remover rota ${rt.name}`}
                        className="p-1 text-[#6B7280] hover:text-[#B91C1C]"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Clear custom vector drawing / remove uploaded image */}
            {!activeMap.imageUrl &&
              (activeDrawing.shapes.length > 0 ||
                activeDrawing.stamps.length > 0 ||
                activeDrawing.labels.length > 0) && (
                <div className="pt-3 border-t border-[#E9ECEF] dark:border-[#242A35] space-y-1.5">
                  <div className="text-[11px] text-[#6B7280] dark:text-[#94A3B8] tabular-nums">
                    Desenho: {activeDrawing.shapes.length} terrenos · {activeDrawing.stamps.length}{' '}
                    carimbos · {activeDrawing.labels.length} rótulos
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      commitDrawing((cur) => ({
                        palette: cur.palette,
                        shapes: [],
                        stamps: [],
                        labels: [],
                      }))
                    }
                    className="text-xs text-[#6B7280] hover:text-[#B91C1C] hover:underline"
                  >
                    Limpar camada desenhada
                  </button>
                </div>
              )}

            {activeMap.imageUrl && (
              <button
                type="button"
                onClick={() =>
                  onUpdateMap(activeMap.id, (m) => ({ ...m, imageUrl: undefined, preset: 'blank' }))
                }
                className="text-xs text-[#525B6B] hover:underline text-left"
              >
                Remover imagem e usar criador vetorial
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                const next = maps.find((m) => m.id !== activeMap.id);
                onDeleteMap(activeMap.id);
                setActiveMapId(next?.id || '');
              }}
              className="text-xs text-[#B91C1C] dark:text-[#FCA5A5] hover:underline pt-2 text-left"
            >
              Excluir este mapa
            </button>
          </aside>
        )}
      </div>

      {/* Create New Map Modal */}
      {newMapOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center px-4 bg-black/40 backdrop-blur-[2px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setNewMapOpen(false);
          }}
        >
          <form
            onSubmit={handleCreateMapSubmit}
            role="dialog"
            aria-modal="true"
            aria-label="Criar novo mapa"
            className="w-full max-w-md bg-white dark:bg-[#161B22] border border-[#E2E5EA] dark:border-[#2A313D] rounded-xl shadow-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold">Novo mapa no atlas</h2>
              <button
                type="button"
                onClick={() => setNewMapOpen(false)}
                aria-label="Fechar"
                className="p-1 text-[#525B6B]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1">
              <label htmlFor="nm-name" className="block text-xs font-medium">
                Nome da carta
              </label>
              <input
                id="nm-name"
                type="text"
                autoFocus
                value={newMapName}
                onChange={(e) => {
                  setNewMapName(e.target.value);
                  setMapError('');
                }}
                placeholder="Ex.: Continente de Alvor"
                className="w-full px-3 py-2 text-sm rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#D1D5DB] dark:border-[#2F3746]"
              />
              {mapError && <p className="text-xs text-[#B91C1C]">{mapError}</p>}
            </div>

            <div className="space-y-1">
              <label htmlFor="nm-sub" className="block text-xs font-medium">
                Subtítulo
              </label>
              <input
                id="nm-sub"
                type="text"
                value={newMapSub}
                onChange={(e) => setNewMapSub(e.target.value)}
                placeholder="Ex.: Fronteiras do século III"
                className="w-full px-3 py-2 text-sm rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#D1D5DB] dark:border-[#2F3746]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="nm-preset" className="block text-xs font-medium">
                  Base cartográfica
                </label>
                <select
                  id="nm-preset"
                  value={newMapPreset}
                  onChange={(e) => setNewMapPreset(e.target.value as MapPreset)}
                  className="w-full px-2.5 py-2 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#D1D5DB] dark:border-[#2F3746]"
                >
                  <option value="blank">Folha em branco (desenhar)</option>
                  <option value="continent">Continente base</option>
                  <option value="archipelago">Arquipélago base</option>
                  <option value="citadel">Planta urbana / Cidadela</option>
                </select>
              </div>
              <div className="space-y-1">
                <label htmlFor="nm-pal" className="block text-xs font-medium">
                  Estilo de papel
                </label>
                <select
                  id="nm-pal"
                  value={newMapPalette}
                  onChange={(e) => setNewMapPalette(e.target.value as MapPalette)}
                  className="w-full px-2.5 py-2 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#D1D5DB] dark:border-[#2F3746]"
                >
                  {PALETTE_OPTIONS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <span className="block text-xs font-medium">Ou enviar imagem própria (opcional)</span>
              <label className="flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs rounded-lg border border-dashed border-[#9CA3AF] cursor-pointer hover:border-[#1D4ED8]">
                <Upload className="w-3.5 h-3.5" />
                <span>{newMapImage ? 'Imagem carregada' : 'Escolher arquivo de imagem'}</span>
                <input type="file" accept="image/*" onChange={handleUploadNewImage} className="hidden" />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="nm-scale" className="block text-xs font-medium">
                  Escala (por 10% larg.)
                </label>
                <input
                  id="nm-scale"
                  type="number"
                  value={newMapScale}
                  onChange={(e) => setNewMapScale(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs font-mono rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#D1D5DB] dark:border-[#2F3746]"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="nm-unit" className="block text-xs font-medium">
                  Unidade
                </label>
                <input
                  id="nm-unit"
                  type="text"
                  value={newMapUnit}
                  onChange={(e) => setNewMapUnit(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#D1D5DB] dark:border-[#2F3746]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#E2E5EA] dark:border-[#2A313D]">
              <button
                type="button"
                onClick={() => setNewMapOpen(false)}
                className="px-4 py-2 text-xs font-medium text-[#525B6B]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg"
              >
                Criar mapa
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
