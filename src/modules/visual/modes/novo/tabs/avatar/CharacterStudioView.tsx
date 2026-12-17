import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Copy,
  Download,
  Eye,
  EyeOff,
  Feather,
  FileCode2,
  FlipHorizontal2,
  Glasses,
  Hand,
  Image as ImageIcon,
  Layers,
  Link2,
  Lock,
  Move,
  Plus,
  Redo2,
  RotateCcw,
  RotateCw,
  Save,
  Smile,
  Sparkles,
  Trash2,
  Undo2,
  Unlock,
  Upload,
  User,
  Users,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  CharacterAvatar,
  CharacterAvatarConfig,
  VaultNote,
} from '../../../../../../core/types/vault';
import {
  AVATAR_AGE_DETAILS,
  AVATAR_BACKDROPS,
  AVATAR_BACK_ACCESSORIES,
  AVATAR_BELTS,
  AVATAR_BODY_TYPES,
  AVATAR_BOTTOM_OUTFITS,
  AVATAR_COLLARS,
  AVATAR_EARRINGS,
  AVATAR_EARS,
  AVATAR_EFFECTS,
  AVATAR_EYE_GAZES,
  AVATAR_EYEBROWS,
  AVATAR_EYES,
  AVATAR_FACE_DETAILS,
  AVATAR_FACE_MARKS,
  AVATAR_FACIAL_HAIR,
  AVATAR_FOOT_STYLES,
  AVATAR_FRAMES,
  AVATAR_FULL_PIECES,
  AVATAR_GLASSES,
  AVATAR_GLOVES_OPTIONS,
  AVATAR_HAIR_AHOGE,
  AVATAR_HAIR_BACK,
  AVATAR_HAIR_COLOR_MODES,
  AVATAR_HAIR_FRONT,
  AVATAR_HAIR_SIDE,
  AVATAR_HAIR_STREAKS,
  AVATAR_HEADGEAR,
  AVATAR_HYBRID_FANGS,
  AVATAR_HYBRID_HORNS,
  AVATAR_HYBRID_MARKS,
  AVATAR_HYBRID_TAILS,
  AVATAR_HYBRID_WINGS,
  AVATAR_LEG_DETAILS,
  AVATAR_LIGHT_DIRS,
  AVATAR_MAKEUP,
  AVATAR_MOUTHS,
  AVATAR_NECKLACES,
  AVATAR_NOSES,
  AVATAR_OUTFITS,
  AVATAR_OUTERWEAR,
  AVATAR_PELVIS_SHAPES,
  AVATAR_PUPILS,
  AVATAR_TORSO_SHAPES,
  countTotalAvatarOptions,
  createDefaultAvatarConfig,
  EXPRESSION_PRESETS,
  EYE_PALETTE,
  filterAndGroupHairOptions,
  HAIR_LENGTH_FILTERS,
  HAIR_PALETTE,
  HAIR_TYPE_FILTERS,
  LIP_PALETTE,
  normalizeAvatarConfig,
  OUTFIT_PALETTE,
  RIM_LIGHT_PALETTE,
  SKIN_PALETTE,
  type AvatarCategoryKey,
  type AvatarOption,
  type HairLengthCategory,
  type HairTypeCategory,
} from '../../../../../../shared/utils/avatarCatalog';
import {
  AVATAR_EXPORT_GROUP_LABELS,
  buildIsolatedPartSvgElement,
  getActiveExportParts,
  sanitizePartSlug,
  type AvatarExportPartGroup,
} from '../../../../../../shared/utils/avatarPartExport';
import {
  applyLineartDragDeform,
  applyModeMoveDrag,
  applyModeRotateDrag,
  applyMoveArrowStep,
  getMirrorPartId,
  resolveModeTargetKey,
  type SculptPartId,
  type SculptToolMode,
} from '../../../../../../shared/utils/avatarSculpt';
import { mixHex } from '../../../../../../shared/utils/avatarColors';
import { generateId } from '../../../../../../shared/utils/vaultLogic';
import { triggerFileDownload } from '../../../../../../core/store/vaultDb';
import { AccessibleTooltip, ChromaticTrianglePicker } from '../../../../../../shared/ui';
import { AvatarSvg } from './AvatarSvg';
import { AvatarCameraStage, type CanvasInteractionMode } from './AvatarCameraStage';
import { AvatarPosePanel } from './AvatarPosePanel';
import { AvatarHairCreatorPanel, type HairDrawSettings } from './AvatarHairCreatorPanel';
import { AvatarFineTuneDrawer } from './AvatarFineTuneDrawer';
import { normalizeRigPose, type RigJointId } from '../../../../../../shared/utils/avatarPoseEngine';
import {
  buildAvatarRigManifest,
  renderAvatarSvgToPngBlob,
  serializeRig2dSvg,
} from '../../../../../../shared/utils/avatarRigBridge';
import { MobileCompactToggleButton } from '../../../../shared/MobileCompactToggleButton';
import { downloadImageAsWebp, svgElementToWebpBlob } from '../../../../../../shared/utils/mediaConvert';

interface CharacterStudioViewProps {
  universeId: string;
  avatars: CharacterAvatar[];
  characterNotes: VaultNote[];
  initialLinkedNoteId?: string;
  initialAvatarId?: string;
  initialCharacterName?: string;
  onSaveAvatar: (avatar: CharacterAvatar, isNew: boolean) => void;
  onDeleteAvatar: (id: string) => void;
  onApplyToCharacterNote: (noteId: string, previewDataUrl: string, avatarId?: string) => void;
  onSendToStudio?: (payload: {
    target: 'pixel_anim' | 'vector' | 'video';
    name: string;
    svgText: string;
    pngBlob?: Blob;
    rigJson: string;
  }) => void;
  onCloseStudio?: () => void;
  onNotify: (msg: string) => void;
}

type StudioTab = AvatarCategoryKey | 'poses';

function HairTabIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M5.5 19.5c-1.3-2.1-1.5-5.2-.9-8.1C5.5 6.8 8.4 4 12 4s6.5 2.8 7.4 7.4c.6 2.9.4 6-.9 8.1" />
      <path d="M8.5 11.5c1.5-1.9 3.6-2.7 5.5-2.7 1.7 0 3.2.7 4.2 1.8" />
      <path d="M8.4 13.8c.4 3.1 1.9 5.2 3.6 5.2s3.2-2.1 3.6-5.2" />
    </svg>
  );
}

const TABS: Array<{
  id: StudioTab;
  label: string;
  renderIcon: (cls: string) => React.ReactNode;
}> = [
  { id: 'corpo', label: 'Corpo e Pele', renderIcon: (c) => <User className={c} /> },
  { id: 'cabelo', label: 'Cabelo', renderIcon: (c) => <HairTabIcon className={c} /> },
  { id: 'hibrido', label: 'Híbrido & Fantasia', renderIcon: (c) => <Feather className={c} /> },
  { id: 'rosto', label: 'Rosto', renderIcon: (c) => <Smile className={c} /> },
  { id: 'detalhes', label: 'Detalhes', renderIcon: (c) => <Sparkles className={c} /> },
  { id: 'acessorios', label: 'Roupas & Acessórios', renderIcon: (c) => <Glasses className={c} /> },
  { id: 'poses', label: 'Poses & Rig 2D', renderIcon: (c) => <Move className={c} /> },
  { id: 'cena', label: 'Cena', renderIcon: (c) => <ImageIcon className={c} /> },
];

type LayerTargetKey =
  | 'cabelo_tras'
  | 'cabelo_lados'
  | 'cabelo_franja'
  | 'cabelo_topo';

type HairLayerPartId = 'hair_back' | 'hair_side' | 'hair_front' | 'hair_top';
type HairEditorSubTab = HairLayerPartId;

const HAIR_LAYER_TABS: Array<{
  id: HairLayerPartId;
  label: string;
  layerKey: LayerTargetKey;
}> = [
  { id: 'hair_back', label: 'Traseiro', layerKey: 'cabelo_tras' },
  { id: 'hair_side', label: 'Laterais', layerKey: 'cabelo_lados' },
  { id: 'hair_front', label: 'Franja', layerKey: 'cabelo_franja' },
  { id: 'hair_top', label: 'Topo', layerKey: 'cabelo_topo' },
];

const HAIR_PART_TO_LAYER_KEY: Record<HairLayerPartId, LayerTargetKey> = {
  hair_back: 'cabelo_tras',
  hair_side: 'cabelo_lados',
  hair_front: 'cabelo_franja',
  hair_top: 'cabelo_topo',
};

interface HarmonicPalette {
  id: string;
  label: string;
  swatches: [string, string, string, string, string];
  patch: Partial<CharacterAvatarConfig>;
}

const HARMONIC_PALETTES: HarmonicPalette[] = [
  {
    id: 'crepusculo_arcano',
    label: 'Crepúsculo Arcano',
    swatches: ['#e8bc96', '#262b5c', '#469ad4', '#1d2432', '#d4ad55'],
    patch: {
      skinColor: '#e8bc96',
      skinShadeColor: '#c48d65',
      hairColor: '#262b5c',
      hairTipColor: '#5ca9d6',
      hairUseGradient: true,
      eyebrowColor: '#1d2247',
      eyeColorLeft: '#469ad4',
      eyeColorRight: '#9c68d4',
      rimLightColor: '#7dd3fc',
      backdropColorA: '#0f1422',
      backdropColorB: '#263459',
    },
  },
  {
    id: 'solar_dourado',
    label: 'Solar Dourado',
    swatches: ['#d19e73', '#7c4524', '#d9a441', '#4f3222', '#d4ad55'],
    patch: {
      skinColor: '#d19e73',
      skinShadeColor: '#a66f46',
      hairColor: '#7c4524',
      hairTipColor: '#e8c78b',
      hairUseGradient: true,
      eyebrowColor: '#5e341e',
      eyeColorLeft: '#d9a441',
      eyeColorRight: '#b87d32',
      rimLightColor: '#fde68a',
      backdropColorA: '#22170e',
      backdropColorB: '#6e4621',
    },
  },
  {
    id: 'bosque_esmeralda',
    label: 'Bosque Esmeralda',
    swatches: ['#f2cfa9', '#14403c', '#2d8a64', '#163024', '#b88332'],
    patch: {
      skinColor: '#f2cfa9',
      skinShadeColor: '#d19b70',
      hairColor: '#14403c',
      hairTipColor: '#3d8f6d',
      hairUseGradient: true,
      eyebrowColor: '#14403c',
      eyeColorLeft: '#2d8a64',
      eyeColorRight: '#34d399',
      rimLightColor: '#86efac',
      backdropColorA: '#0c1d18',
      backdropColorB: '#1f4d3a',
    },
  },
  {
    id: 'cyber_neon',
    label: 'Cyber Neon',
    swatches: ['#f7dfd0', '#14151a', '#22d3ee', '#0f172a', '#ec4899'],
    patch: {
      skinColor: '#f7dfd0',
      skinShadeColor: '#d9b098',
      hairColor: '#14151a',
      hairTipColor: '#22d3ee',
      hairUseGradient: true,
      eyebrowColor: '#14151a',
      eyeColorLeft: '#22d3ee',
      eyeColorRight: '#f472b6',
      rimLightColor: '#22d3ee',
      backdropColorA: '#090b18',
      backdropColorB: '#3b154c',
    },
  },
  {
    id: 'sakura_pastel',
    label: 'Sakura Pastel',
    swatches: ['#fcf0e8', '#d97b8a', '#9c68d4', '#f0ede6', '#be4b7a'],
    patch: {
      skinColor: '#fcf0e8',
      skinShadeColor: '#e2c2b2',
      hairColor: '#d97b8a',
      hairTipColor: '#f472b6',
      hairUseGradient: true,
      eyebrowColor: '#be4b7a',
      eyeColorLeft: '#9c68d4',
      eyeColorRight: '#c75b91',
      rimLightColor: '#fda4af',
      backdropColorA: '#261425',
      backdropColorB: '#6a3055',
    },
  },
  {
    id: 'obsidiana_rubi',
    label: 'Obsidiana Rubi',
    swatches: ['#8d5736', '#14151a', '#b5282e', '#12151e', '#8f242c'],
    patch: {
      skinColor: '#8d5736',
      skinShadeColor: '#63381f',
      hairColor: '#14151a',
      hairTipColor: '#7f1d27',
      hairUseGradient: true,
      eyebrowColor: '#14151a',
      eyeColorLeft: '#b5282e',
      eyeColorRight: '#e11d48',
      rimLightColor: '#fb7185',
      backdropColorA: '#14090d',
      backdropColorB: '#4a121b',
    },
  },
  {
    id: 'artico_prata',
    label: 'Ártico Prata',
    swatches: ['#d6e3f5', '#d5dbe3', '#3165b8', '#2f394a', '#7dd3fc'],
    patch: {
      skinColor: '#d6e3f5',
      skinShadeColor: '#9db4d8',
      hairColor: '#d5dbe3',
      hairTipColor: '#93c5fd',
      hairUseGradient: true,
      eyebrowColor: '#8b95a5',
      eyeColorLeft: '#3165b8',
      eyeColorRight: '#38bdf8',
      rimLightColor: '#93c5fd',
      backdropColorA: '#0b1628',
      backdropColorB: '#284a70',
    },
  },
  {
    id: 'terracota_real',
    label: 'Terracota Real',
    swatches: ['#57311d', '#2e1d14', '#facc15', '#361217', '#d4ad55'],
    patch: {
      skinColor: '#57311d',
      skinShadeColor: '#371d10',
      hairColor: '#2e1d14',
      hairTipColor: '#9e5c2b',
      hairUseGradient: true,
      eyebrowColor: '#242329',
      eyeColorLeft: '#facc15',
      eyeColorRight: '#d9a441',
      rimLightColor: '#fdba74',
      backdropColorA: '#1c0f0c',
      backdropColorB: '#5d2b18',
    },
  },
];

async function rasterizeSvgToPngDataUrl(svgEl: SVGSVGElement, size = 1024): Promise<string> {
  const clone = svgEl.cloneNode(true) as SVGSVGElement;
  clone.querySelectorAll('[data-sculpt-ui="true"]').forEach((node) => node.remove());
  const vb = (svgEl.getAttribute('viewBox') || '72 24 176 176').split(/\s+/).map(Number);
  const vbW = vb[2] || 176;
  const vbH = vb[3] || 176;
  const scale = size / Math.max(vbW, vbH);
  const outW = Math.round(vbW * scale);
  const outH = Math.round(vbH * scale);
  clone.setAttribute('width', String(outW));
  clone.setAttribute('height', String(outH));
  const xml = new XMLSerializer().serializeToString(clone);
  const svgBlob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new window.Image();
      const timer = window.setTimeout(() => reject(new Error('Tempo esgotado ao gerar PNG.')), 1500);
      i.onload = () => {
        window.clearTimeout(timer);
        resolve(i);
      };
      i.onerror = () => {
        window.clearTimeout(timer);
        reject(new Error('Falha ao renderizar PNG.'));
      };
      i.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';
    ctx.drawImage(img, 0, 0, outW, outH);
    return canvas.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function CharacterStudioView({
  universeId,
  avatars,
  characterNotes,
  initialLinkedNoteId,
  initialAvatarId,
  initialCharacterName,
  onSaveAvatar,
  onDeleteAvatar,
  onApplyToCharacterNote,
  onSendToStudio,
  onCloseStudio,
  onNotify,
}: CharacterStudioViewProps) {
  const initialAvatar =
    avatars.find((a) => initialAvatarId && a.id === initialAvatarId) ||
    avatars.find((a) => initialLinkedNoteId && a.linkedNoteId === initialLinkedNoteId) ||
    (initialLinkedNoteId ? null : avatars[0] || null);
  const initialCfg = useMemo(
    () => (initialAvatar?.config ? normalizeAvatarConfig(initialAvatar.config) : createDefaultAvatarConfig()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const [selectedId, setSelectedId] = useState<string | null>(initialAvatar?.id || null);
  const [name, setName] = useState(initialAvatar?.name || initialCharacterName || 'Novo Personagem');
  const [linkedNoteId, setLinkedNoteId] = useState(
    initialAvatar?.linkedNoteId || initialLinkedNoteId || ''
  );
  const [config, setConfig] = useState<CharacterAvatarConfig>(initialCfg);
  const [history, setHistory] = useState<CharacterAvatarConfig[]>([initialCfg]);
  const [histIdx, setHistIdx] = useState(0);
  const [tab, setTab] = useState<StudioTab>('corpo');
  const [canvasMode, setCanvasMode] = useState<CanvasInteractionMode>('esculpir');
  const [selectedJoint, setSelectedJoint] = useState<RigJointId | null>('leftForearm');
  const [corpoSubTab, setCorpoSubTab] = useState<'estrutura' | 'anatomia'>('estrutura');
  const [accSubTab, setAccSubTab] = useState<'superior' | 'inferior' | 'acessorios'>('superior');
  const [hairEditorSubTab, setHairEditorSubTab] = useState<HairEditorSubTab>('hair_front');
  const [hairTypeFilter, setHairTypeFilter] = useState<HairTypeCategory | 'todos'>('todos');
  const [hairLengthFilter, setHairLengthFilter] = useState<HairLengthCategory | 'todos'>('todos');
  const [locks, setLocks] = useState<Partial<Record<AvatarCategoryKey, boolean>>>({});
  const [transparentExport, setTransparentExport] = useState(false);
  const [partsModalOpen, setPartsModalOpen] = useState(false);
  const [partsTightCrop, setPartsTightCrop] = useState(true);
  const [exportingAllParts, setExportingAllParts] = useState(false);
  const [sculptTool, setSculptTool] = useState<SculptToolMode>('deform');
  const [headerMenu, setHeaderMenu] = useState<'salvos' | 'export' | null>(null);
  const [activeSculptPart, setActiveSculptPart] = useState<SculptPartId | null>(null);
  const [hoveredSculptPart, setHoveredSculptPart] = useState<SculptPartId | null>(null);
  const sculptDragRef = useRef<{
    mode: SculptToolMode;
    part: SculptPartId;
    startClientX: number;
    startClientY: number;
    startSvgX: number;
    startSvgY: number;
    moved: boolean;
    origConfig: CharacterAvatarConfig;
  } | null>(null);

  const svgRef = useRef<SVGSVGElement>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const totalOptions = useMemo(() => countTotalAvatarOptions(), []);
  const previewColors = useMemo(
    () => ({
      skin: config.skinColor || '#F0C6A0',
      hair: config.hairColor || '#9E5631',
      eye: config.eyeColorLeft || '#8A4E2D',
      accent: config.headgearColor || '#EFE6D4',
      ink: config.outlineColor || '#2D1C14',
    }),
    [
      config.skinColor,
      config.hairColor,
      config.eyeColorLeft,
      config.headgearColor,
      config.outlineColor,
    ]
  );

  const commitConfig = useCallback(
    (next: CharacterAvatarConfig) => {
      const normalized = normalizeAvatarConfig(next);
      const sliced = [...history.slice(0, histIdx + 1), normalized].slice(-40);
      setConfig(normalized);
      setHistory(sliced);
      setHistIdx(sliced.length - 1);
    },
    [histIdx, history]
  );

  const resolvedConfig = config;

  const [hairCreatorOpen, setHairCreatorOpen] = useState(false);
  const [hairDrawSettings, setHairDrawSettings] = useState<HairDrawSettings>({
    enabled: false,
    layer: 'front',
    mirror: false,
    width: 18,
    color: '',
  });

  const patch = (partial: Partial<CharacterAvatarConfig>) => {
    commitConfig({ ...config, ...partial });
  };

  const handleCommitHairStroke = (headPoints: Array<{ x: number; y: number }>) => {
    const prev = config.customHairStrands ?? [];
    const nextStrand = {
      id: `draw_${Date.now().toString(36)}`,
      kind: 'freehand' as const,
      layer: hairDrawSettings.layer,
      points: headPoints,
      x: 200,
      y: 140,
      scale: 1,
      rotation: 0,
      width: hairDrawSettings.width,
      color: hairDrawSettings.color || undefined,
      mirror: hairDrawSettings.mirror,
    };
    patch({ customHairStrands: [...prev, nextStrand] });
  };

  const handleSendToStudio = async (target: 'pixel_anim' | 'vector' | 'video' | 'rig_json') => {
    const svgEl = svgRef.current;
    if (!svgEl) {
      onNotify('Renderize o personagem antes de enviar.');
      return;
    }
    const svgText = serializeRig2dSvg(svgEl);
    const manifest = buildAvatarRigManifest(name, resolvedConfig);
    const rigJson = JSON.stringify(manifest, null, 2);

    if (target === 'rig_json') {
      const slug = sanitizePartSlug(name || 'personagem');
      triggerFileDownload(`${slug}-rig2d.svg`, svgText, 'image/svg+xml;charset=utf-8');
      triggerFileDownload(`${slug}-rig2d.json`, rigJson, 'application/json;charset=utf-8');
      onNotify('Rig 2D (SVG com ossos/pivôs + manifesto JSON) baixado!');
      return;
    }

    if (!onSendToStudio) {
      onNotify('Estúdio de destino indisponível nesta tela.');
      return;
    }

    let pngBlob: Blob | undefined;
    if (target === 'pixel_anim' || target === 'video') {
      try {
        pngBlob = await renderAvatarSvgToPngBlob(svgEl);
      } catch {
        onNotify('Não foi possível rasterizar o personagem em PNG.');
        return;
      }
    }

    onSendToStudio({
      target,
      name: name || 'Personagem',
      svgText,
      pngBlob,
      rigJson,
    });
  };

  const isPartHidden = (partKey: string) => Boolean(config.hiddenParts?.[partKey]);

  const toggleHidePart = (partKey: string) => {
    const prev = { ...(config.hiddenParts || {}) };
    if (prev[partKey]) {
      delete prev[partKey];
    } else {
      prev[partKey] = true;
    }
    patch({ hiddenParts: prev });
  };

  const patchAndUnhide = (partKey: string, partial: Partial<CharacterAvatarConfig>) => {
    if (config.hiddenParts?.[partKey]) {
      const nextHidden = { ...(config.hiddenParts || {}) };
      delete nextHidden[partKey];
      patch({ ...partial, hiddenParts: nextHidden });
    } else {
      patch(partial);
    }
  };

  const patchLayerTransform = (
    layerKey: LayerTargetKey,
    delta: Partial<{ dx: number; dy: number; scale: number; rotate: number; skewX: number; mirror: boolean }>
  ) => {
    const prevAll = config.layerTransforms || {};
    const prevLayer = prevAll[layerKey] || {};
    patch({
      layerTransforms: {
        ...prevAll,
        [layerKey]: { ...prevLayer, ...delta },
      },
    });
  };

  const undo = useCallback(() => {
    if (histIdx <= 0) return;
    const ni = histIdx - 1;
    setHistIdx(ni);
    setConfig(history[ni]);
  }, [histIdx, history]);

  const redo = useCallback(() => {
    if (histIdx >= history.length - 1) return;
    const ni = histIdx + 1;
    setHistIdx(ni);
    setConfig(history[ni]);
  }, [histIdx, history]);

  const lastSyncedUpdatedAtRef = useRef<string | undefined>(initialAvatar?.updatedAt);

  // Reset editor when switching universes
  useEffect(() => {
    const first =
      avatars.find((a) => initialAvatarId && a.id === initialAvatarId) ||
      avatars.find((a) => initialLinkedNoteId && a.linkedNoteId === initialLinkedNoteId) ||
      (initialLinkedNoteId ? null : avatars[0] || null);
    const cfg = first?.config ? normalizeAvatarConfig(first.config) : createDefaultAvatarConfig();
    setSelectedId(first?.id || null);
    setName(first?.name || initialCharacterName || 'Novo Personagem');
    setLinkedNoteId(first?.linkedNoteId || initialLinkedNoteId || '');
    setConfig(cfg);
    setHistory([cfg]);
    setHistIdx(0);
    lastSyncedUpdatedAtRef.current = first?.updatedAt;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [universeId]);

  // Keep studio synchronized when the same avatar is edited in Literary <-> Visual modes
  useEffect(() => {
    if (!selectedId) return;
    const latest = avatars.find((a) => a.id === selectedId);
    if (!latest) return;
    if (latest.updatedAt && latest.updatedAt !== lastSyncedUpdatedAtRef.current) {
      lastSyncedUpdatedAtRef.current = latest.updatedAt;
      const cfg = normalizeAvatarConfig(latest.config);
      setName(latest.name);
      setLinkedNoteId(latest.linkedNoteId || '');
      setConfig(cfg);
      setHistory([cfg]);
      setHistIdx(0);
    }
  }, [avatars, selectedId]);

  const loadAvatar = (av: CharacterAvatar) => {
    const cfg = normalizeAvatarConfig(av.config);
    setSelectedId(av.id);
    setName(av.name);
    setLinkedNoteId(av.linkedNoteId || '');
    setConfig(cfg);
    setHistory([cfg]);
    setHistIdx(0);
    lastSyncedUpdatedAtRef.current = av.updatedAt;
  };

  const handleNewAvatar = () => {
    const fresh = createDefaultAvatarConfig();
    setSelectedId(null);
    setName('Novo Personagem');
    setLinkedNoteId('');
    setConfig(fresh);
    setHistory([fresh]);
    setHistIdx(0);
    setActiveSculptPart(null);
  };

  const handleSave = async () => {
    let previewDataUrl: string | undefined;
    if (svgRef.current) {
      try {
        previewDataUrl = await rasterizeSvgToPngDataUrl(svgRef.current, 320);
      } catch {
        // fallback no preview
      }
    }
    const now = new Date().toISOString();
    const existing = selectedId ? avatars.find((a) => a.id === selectedId) : null;
    const avatar: CharacterAvatar = {
      id: existing?.id || generateId('avatar'),
      universeId,
      name: name.trim() || 'Personagem',
      linkedNoteId: linkedNoteId || undefined,
      config: normalizeAvatarConfig(config),
      previewDataUrl: previewDataUrl || existing?.previewDataUrl,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };
    lastSyncedUpdatedAtRef.current = now;
    onSaveAvatar(avatar, !existing);
    setSelectedId(avatar.id);
    if (linkedNoteId && previewDataUrl) {
      onApplyToCharacterNote(linkedNoteId, previewDataUrl, avatar.id);
      onNotify(`Avatar "${avatar.name}" salvo e aplicado à ficha.`);
    } else {
      onNotify(`Avatar "${avatar.name}" salvo.`);
    }
  };

  const handleSaveRef = useRef(handleSave);
  handleSaveRef.current = handleSave;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const tag = el?.tagName;
      const inInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el?.isContentEditable;
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      if (mod && key === 's') {
        e.preventDefault();
        void handleSaveRef.current();
        return;
      }
      if (inInput) return;
      if (mod && key === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
        return;
      }
      if (mod && ((key === 'z' && e.shiftKey) || key === 'y')) {
        e.preventDefault();
        redo();
        return;
      }
      if (
        !mod &&
        activeSculptPart &&
        (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight')
      ) {
        e.preventDefault();
        const dx = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
        const dy = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
        patch(applyMoveArrowStep(activeSculptPart, dx, dy, 2.5, config, e.shiftKey));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, [undo, redo, activeSculptPart, config]);

  const [openInlinePicker, setOpenInlinePicker] = useState<string | null>(null);
  const toggleInlinePicker = (key: string) =>
    setOpenInlinePicker((prev) => (prev === key ? null : key));

  const handleExportPng = async () => {
    if (!svgRef.current) return;
    try {
      const webpBlob = await svgElementToWebpBlob(svgRef.current, 1024, 1024);
      await downloadImageAsWebp(
        (name.trim() || 'personagem').replace(/\s+/g, '-').toLowerCase(),
        webpBlob
      );
      onNotify('WebP exportado (1024×1024).');
    } catch {
      onNotify('Falha ao exportar WebP.');
    }
  };

  const handleExportSvg = () => {
    if (!svgRef.current) return;
    const clone = svgRef.current.cloneNode(true) as SVGSVGElement;
    clone.querySelectorAll('[data-sculpt-ui="true"]').forEach((node) => node.remove());
    const xml = new XMLSerializer().serializeToString(clone);
    triggerFileDownload(
      `${(name.trim() || 'personagem').replace(/\s+/g, '-').toLowerCase()}.svg`,
      xml,
      'image/svg+xml;charset=utf-8'
    );
    onNotify('SVG exportado.');
  };

  const handleExportSinglePart = async (
    partId: string,
    partLabel: string,
    format: 'webp' | 'svg',
    silent = false
  ) => {
    if (!svgRef.current) return false;
    const isolated = buildIsolatedPartSvgElement(svgRef.current, partId, {
      tightCrop: partsTightCrop,
      size: 1024,
    });
    if (!isolated) {
      if (!silent) onNotify(`A parte "${partLabel}" não possui elementos visíveis.`);
      return false;
    }
    const base = `${sanitizePartSlug(name.trim() || 'personagem')}-${sanitizePartSlug(partLabel)}`;
    try {
      if (format === 'svg') {
        const xml = new XMLSerializer().serializeToString(isolated);
        triggerFileDownload(`${base}.svg`, xml, 'image/svg+xml;charset=utf-8');
        if (!silent) onNotify(`SVG de "${partLabel}" exportado.`);
        return true;
      }
      const webpBlob = await svgElementToWebpBlob(isolated, 1024, 1024);
      await downloadImageAsWebp(base, webpBlob);
      if (!silent) onNotify(`WebP de "${partLabel}" exportado.`);
      return true;
    } catch {
      if (!silent) onNotify(`Falha ao exportar "${partLabel}".`);
      return false;
    }
  };

  const handleExportAllParts = async (format: 'webp' | 'svg') => {
    const active = getActiveExportParts(config);
    if (active.length === 0 || exportingAllParts) return;
    setExportingAllParts(true);
    let count = 0;
    try {
      for (const part of active) {
        const ok = await handleExportSinglePart(part.id, part.label, format, true);
        if (ok) count++;
        await new Promise((r) => setTimeout(r, 70));
      }
      onNotify(`${count} parte(s) exportada(s) em ${format.toUpperCase()}.`);
    } finally {
      setExportingAllParts(false);
    }
  };

  const handleExportJson = () => {
    triggerFileDownload(
      `${(name.trim() || 'personagem').replace(/\s+/g, '-').toLowerCase()}.avatar.json`,
      JSON.stringify({ name, config }, null, 2),
      'application/json;charset=utf-8'
    );
  };

  const handleImportJson = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text()) as {
        name?: string;
        config?: Partial<CharacterAvatarConfig>;
      };
      if (parsed.config && typeof parsed.config === 'object') {
        commitConfig(normalizeAvatarConfig(parsed.config));
        if (parsed.name) setName(parsed.name);
        onNotify('Personagem importado.');
      }
    } catch {
      onNotify('Arquivo JSON inválido.');
    }
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(config));
      onNotify('Código copiado.');
    } catch {
      onNotify('Não foi possível copiar.');
    }
  };

  const toggleLock = (cat: AvatarCategoryKey) => {
    setLocks((prev) => ({ ...prev, [cat]: !prev[cat] }));
  };

  const isCloseup = (config.zoom ?? 1) >= 1.2;
  const toggleCloseup = () => {
    if (isCloseup) {
      patch({ zoom: 1, offsetY: 0 });
    } else {
      patch({ zoom: 1.28, offsetY: 8 });
    }
  };

  const isTransparent = transparentExport || config.backdrop === 'transparente';

  const clientToBustSvg = (clientX: number, clientY: number) => {
    const el = svgRef.current;
    if (!el) return { x: 160, y: 112 };
    const rect = el.getBoundingClientRect();
    const nx = (clientX - rect.left) / Math.max(1, rect.width);
    const ny = (clientY - rect.top) / Math.max(1, rect.height);
    // Bust portrait viewBox is '72 24 176 176' (respect flipX & zoom)
    const rawX = 72 + nx * 176;
    const rawY = 24 + ny * 176;
    const zoom = config.zoom ?? 1;
    const camY = (config.offsetY ?? 0) * 0.62;
    const ux = 160 + ((rawX - 160) / zoom) * (config.flipX ? -1 : 1);
    const uy = 112 + (rawY - 112 - camY) / zoom;
    return { x: ux, y: uy };
  };

  const isHairLayerEquipped = (partId: HairLayerPartId, cfg: CharacterAvatarConfig = config) => {
    if (partId === 'hair_back') return Boolean(cfg.hairBack && cfg.hairBack !== 'nenhum');
    if (partId === 'hair_side') return Boolean(cfg.hairSide && cfg.hairSide !== 'nenhum');
    if (partId === 'hair_front') return Boolean(cfg.hairFront && cfg.hairFront !== 'nenhum');
    const topVal = cfg.hairTop || cfg.hairAhoge;
    return Boolean(topVal && topVal !== 'nenhum');
  };

  const selectHairSubTab = (next: HairEditorSubTab) => {
    setHairEditorSubTab(next);
    setActiveSculptPart(isHairLayerEquipped(next) ? next : null);
  };

  const resetSculptPart = (partId: SculptPartId, mirror = false) => {
    const nextSculpt = { ...(config.sculptOffsets || {}) };
    const modeKey = resolveModeTargetKey(partId, sculptTool);
    delete nextSculpt[partId];
    if (modeKey !== partId) {
      delete nextSculpt[modeKey];
    }
    if (mirror) {
      const mId = getMirrorPartId(partId);
      if (mId) delete nextSculpt[mId];
    }
    const extra: Partial<CharacterAvatarConfig> = { sculptOffsets: nextSculpt };
    if (partId === 'nose') {
      extra.noseScale = 1;
      extra.noseOffsetY = 0;
    } else if (partId === 'mouth') {
      extra.mouthScale = 1;
      extra.mouthOffsetY = 0;
    } else if (
      partId === 'hair_back' ||
      partId === 'hair_side' ||
      partId === 'hair_front' ||
      partId === 'hair_top'
    ) {
      const layerKey = HAIR_PART_TO_LAYER_KEY[partId];
      if (config.layerTransforms?.[layerKey]) {
        const nextLayers = { ...(config.layerTransforms || {}) };
        delete nextLayers[layerKey];
        extra.layerTransforms = nextLayers;
      }
    }
    patch(extra);
  };

  const handleLineartPointerDown = (partId: SculptPartId, e: ReactPointerEvent<SVGElement>) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    const pt = clientToBustSvg(e.clientX, e.clientY);
    setActiveSculptPart(partId);
    sculptDragRef.current = {
      mode: sculptTool,
      part: partId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startSvgX: pt.x,
      startSvgY: pt.y,
      moved: false,
      origConfig: {
        ...config,
        sculptOffsets: { ...(config.sculptOffsets || {}) },
      },
    };
  };

  const handleBustPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = sculptDragRef.current;
    if (!drag) return;
    const dxPx = e.clientX - drag.startClientX;
    const dyPx = e.clientY - drag.startClientY;
    if (!drag.moved && Math.hypot(dxPx, dyPx) < 3) return;
    drag.moved = true;

    const pt = clientToBustSvg(e.clientX, e.clientY);
    const dx = pt.x - drag.startSvgX;
    const dy = pt.y - drag.startSvgY;

    if (drag.mode === 'move') {
      patch(applyModeMoveDrag(drag.part, dx, dy, drag.origConfig, e.shiftKey));
      return;
    }

    if (drag.mode === 'rotate') {
      patch(
        applyModeRotateDrag(
          drag.part,
          drag.startSvgX,
          drag.startSvgY,
          pt.x,
          pt.y,
          drag.origConfig,
          e.shiftKey
        )
      );
      return;
    }

    patch(
      applyLineartDragDeform(
        drag.part,
        dx,
        dy,
        drag.startSvgX,
        drag.startSvgY,
        drag.origConfig,
        e.shiftKey
      )
    );
  };

  const handleBustPointerUp = () => {
    sculptDragRef.current = null;
  };

  return (
    <div className="h-full flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden bg-transparent pb-20 lg:pb-0">
      {/* Left: Full Left-Half Live Bust Stage + Unified Header */}
      <div className="lg:w-1/2 flex flex-col border-b lg:border-b-0 lg:border-r border-[var(--cg-border)] bg-[var(--cg-surface)]/40 shrink-0 min-w-0 lg:h-full overflow-hidden">
        {/* Top bar — name, history, saved characters, export/options (formerly footer), and save */}
        <div
          data-testid="char-studio-topbar"
          className="relative z-30 px-2.5 sm:px-3.5 py-2 border-b border-[var(--cg-border)] bg-[var(--cg-surface)] flex items-center gap-1.5 flex-nowrap shrink-0"
        >
          <input
            ref={importRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleImportJson(file);
              e.target.value = '';
            }}
          />

          {onCloseStudio && (
            <AccessibleTooltip content="Voltar à ficha do personagem" side="bottom">
              <button
                type="button"
                onClick={onCloseStudio}
                aria-label="Voltar à ficha"
                className="w-8 h-8 sm:w-auto sm:h-8 sm:px-2.5 inline-flex items-center justify-center gap-1 rounded-lg border border-[var(--cg-border)] text-xs text-[var(--cg-ink-muted)] hover:text-white shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">Voltar</span>
              </button>
            </AccessibleTooltip>
          )}

          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nome do personagem"
            aria-label="Nome do personagem"
            className="flex-1 min-w-0 h-8 px-2.5 text-xs sm:text-sm font-medium rounded-lg bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
          />

          <AccessibleTooltip content="Desfazer (Ctrl+Z)" side="bottom">
            <button
              type="button"
              onClick={undo}
              disabled={histIdx <= 0}
              aria-label="Desfazer"
              className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-[var(--cg-surface-soft)] disabled:opacity-30 transition-colors shrink-0 cursor-pointer"
            >
              <Undo2 className="w-4 h-4" />
            </button>
          </AccessibleTooltip>
          <AccessibleTooltip content="Refazer (Ctrl+Y)" side="bottom">
            <button
              type="button"
              onClick={redo}
              disabled={histIdx >= history.length - 1}
              aria-label="Refazer"
              className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-[var(--cg-surface-soft)] disabled:opacity-30 transition-colors shrink-0 cursor-pointer"
            >
              <Redo2 className="w-4 h-4" />
            </button>
          </AccessibleTooltip>

          {/* Salvos popover (transferred from footer) */}
          <div className="relative shrink-0">
            <AccessibleTooltip content="Personagens salvos e novo personagem" side="bottom">
              <button
                type="button"
                onClick={() => setHeaderMenu((m) => (m === 'salvos' ? null : 'salvos'))}
                aria-expanded={headerMenu === 'salvos'}
                aria-label={`Personagens salvos (${avatars.length})`}
                className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                  headerMenu === 'salvos'
                    ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                    : 'border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)]'
                }`}
              >
                <Users className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Salvos</span>
                <span className="font-mono text-[11px] tabular-nums opacity-75">{avatars.length}</span>
              </button>
            </AccessibleTooltip>

            {headerMenu === 'salvos' && (
              <div className="absolute right-0 top-full mt-1.5 z-50 w-72 sm:w-80 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] shadow-2xl p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--cg-ink)]">
                    Personagens salvos ({avatars.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      handleNewAvatar();
                      setHeaderMenu(null);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[var(--cg-accent-soft)] text-[11px] font-medium text-[var(--cg-accent-text)] hover:brightness-110 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Novo</span>
                  </button>
                </div>

                {avatars.length === 0 ? (
                  <p className="text-[11px] text-[var(--cg-ink-muted)] py-2">
                    Personalize e salve personagens para montar o elenco do seu universo.
                  </p>
                ) : (
                  <div className="grid grid-cols-4 gap-2 max-h-60 overflow-y-auto pr-0.5">
                    {avatars.map((av) => {
                      const active = av.id === selectedId;
                      return (
                        <div
                          key={av.id}
                          className={`group relative rounded-lg border overflow-hidden transition-colors ${
                            active
                              ? 'border-[var(--cg-accent)] ring-1 ring-[var(--cg-accent)]/40'
                              : 'border-[var(--cg-border)] hover:border-[var(--cg-ink-muted)]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              loadAvatar(av);
                              setHeaderMenu(null);
                            }}
                            title={av.name}
                            className="block w-full text-left bg-[var(--cg-surface-soft)] cursor-pointer"
                          >
                            <div className="aspect-square overflow-hidden">
                              <AvatarSvg config={av.config} name={av.name} className="w-full h-full block" />
                            </div>
                            <div className="px-1 py-0.5 text-[10px] truncate text-[var(--cg-ink)]">
                              {av.name}
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteAvatar(av.id);
                              if (selectedId === av.id) setSelectedId(null);
                            }}
                            title="Excluir avatar"
                            aria-label={`Excluir ${av.name}`}
                            className="absolute top-0.5 right-0.5 p-0.5 rounded bg-black/75 text-white/75 hover:text-rose-400 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                          >
                            <Trash2 className="w-2.5 h-2.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Export, link note, transparent bg & reset popover (transferred from footer) */}
          <div className="relative shrink-0">
            <AccessibleTooltip content="Exportar, vincular ficha e opções" side="bottom">
              <button
                type="button"
                onClick={() => setHeaderMenu((m) => (m === 'export' ? null : 'export'))}
                aria-expanded={headerMenu === 'export'}
                aria-label="Exportar e opções do personagem"
                className={`inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                  headerMenu === 'export'
                    ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                    : 'border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)]'
                }`}
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <ChevronDown className="w-3 h-3 opacity-70" />
              </button>
            </AccessibleTooltip>

            {headerMenu === 'export' && (
              <div className="absolute right-0 top-full mt-1.5 z-50 w-64 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] shadow-2xl p-2 space-y-1 text-xs">
                {characterNotes.length > 0 && (
                  <div className="px-2 py-1.5 space-y-1 border-b border-[var(--cg-border)]/70 mb-1">
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--cg-ink-muted)]">
                      <Link2 className="w-3 h-3" />
                      Vincular à ficha
                    </span>
                    <select
                      value={linkedNoteId}
                      onChange={(e) => setLinkedNoteId(e.target.value)}
                      aria-label="Vincular à ficha de personagem"
                      className="w-full px-2 py-1 text-xs rounded-md bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
                    >
                      <option value="">Sem ficha</option>
                      {characterNotes.map((n) => (
                        <option key={n.id} value={n.id}>
                          {n.title || 'Sem título'}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setHeaderMenu(null);
                    void handleExportPng();
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[var(--cg-ink)] hover:bg-white/[0.06] text-left cursor-pointer"
                >
                  <ImageIcon className="w-3.5 h-3.5 text-[var(--cg-ink-muted)]" />
                  <span>Baixar WebP (1024×1024)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setHeaderMenu(null);
                    handleExportSvg();
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[var(--cg-ink)] hover:bg-white/[0.06] text-left cursor-pointer"
                >
                  <FileCode2 className="w-3.5 h-3.5 text-[var(--cg-ink-muted)]" />
                  <span>Baixar vetor SVG</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setHeaderMenu(null);
                    setPartsModalOpen(true);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[var(--cg-ink)] hover:bg-white/[0.06] text-left cursor-pointer"
                >
                  <Layers className="w-3.5 h-3.5 text-[var(--cg-ink-muted)]" />
                  <span>Exportar partes separadas</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setHeaderMenu(null);
                    handleExportJson();
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[var(--cg-ink)] hover:bg-white/[0.06] text-left cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[var(--cg-ink-muted)]" />
                  <span>Exportar JSON</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setHeaderMenu(null);
                    importRef.current?.click();
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[var(--cg-ink)] hover:bg-white/[0.06] text-left cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5 text-[var(--cg-ink-muted)]" />
                  <span>Importar JSON</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setHeaderMenu(null);
                    void handleCopyCode();
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[var(--cg-ink)] hover:bg-white/[0.06] text-left cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5 text-[var(--cg-ink-muted)]" />
                  <span>Copiar código JSON</span>
                </button>

                <div className="border-t border-[var(--cg-border)]/70 my-1 pt-1 space-y-1">
                  <label className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[var(--cg-ink)] hover:bg-white/[0.06] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={transparentExport}
                      onChange={(e) => setTransparentExport(e.target.checked)}
                      className="accent-[var(--cg-accent)] rounded"
                    />
                    <span>Fundo transparente</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setHeaderMenu(null);
                      commitConfig(createDefaultAvatarConfig());
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-rose-400 hover:bg-rose-500/10 text-left cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Restaurar padrão</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          <AccessibleTooltip content="Salvar personagem (Ctrl+S)" side="bottom">
            <button
              type="button"
              onClick={() => {
                setHeaderMenu(null);
                void handleSave();
              }}
              aria-label="Salvar personagem"
              className="inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-lg bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] text-white text-xs font-medium transition-colors shrink-0 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Salvar</span>
            </button>
          </AccessibleTooltip>
        </div>

        {/* Full Left-Half Interactive Bust Preview Stage */}
        <div
          className="flex-1 flex flex-col min-h-[340px] lg:min-h-0 w-full overflow-hidden"
          onPointerDown={() => {
            if (headerMenu) setHeaderMenu(null);
          }}
        >
          <div
            data-testid="char-preview-box"
            onPointerMove={handleBustPointerMove}
            onPointerUp={handleBustPointerUp}
            onPointerCancel={handleBustPointerUp}
            onPointerDown={(e) => {
              if (e.target === e.currentTarget) setActiveSculptPart(null);
            }}
            className={`w-full h-full flex-1 overflow-hidden relative touch-none select-none flex items-center justify-center ${
              isTransparent
                ? 'bg-[repeating-conic-gradient(#1f2430_0%_25%,#141821_0%_50%)] bg-[length:16px_16px]'
                : ''
            }`}
            style={
              !isTransparent
                ? {
                    background: `linear-gradient(155deg, ${config.backdropColorA || '#f3ede0'} 0%, ${config.backdropColorB || '#e7dfd0'} 100%)`,
                  }
                : undefined
            }
          >
            <AvatarCameraStage
              svgRef={svgRef}
              config={config}
              name={name}
              transparent={transparentExport}
              canvasMode={canvasMode}
              onChangeCanvasMode={(m) => {
                setCanvasMode(m);
                if (m === 'posar') setTab('poses');
              }}
              selectedJoint={selectedJoint}
              onSelectJoint={setSelectedJoint}
              onChangeRigPose={(nextPose) => patch({ rigPose: nextPose })}
              onSendToStudio={handleSendToStudio}
              hairDrawConfig={{
                enabled: tab === 'cabelo' && hairCreatorOpen && hairDrawSettings.enabled,
                onCommitStroke: handleCommitHairStroke,
              }}
              sculptInteractive={{
                enabled: canvasMode === 'esculpir',
                toolMode: sculptTool,
                activePart: activeSculptPart,
                hoveredPart: hoveredSculptPart,
                soloHairLayer: tab === 'cabelo' ? hairEditorSubTab : null,
                onHoverPart: setHoveredSculptPart,
                onLineartPointerDown: handleLineartPointerDown,
              }}
            />

            {/* Mobile compact single sculpt-mode toggle (top-left, visible only in Esculpir mode) */}
            {canvasMode === 'esculpir' && (
            <div className="md:hidden absolute top-2 left-2">
              <MobileCompactToggleButton
                testId="mobile-char-sculpt-toggle"
                ariaLabel={`Modo de escultura (atual: ${sculptTool}) — toque para alternar, segure para listar`}
                title={
                  sculptTool === 'deform'
                    ? 'Deformar'
                    : sculptTool === 'move'
                    ? 'Mover'
                    : 'Rotacionar'
                }
                active
                widthClass="w-8"
                inactiveClassName="bg-black/65 border-white/15 text-white hover:bg-black/80"
                icon={sculptTool === 'move' ? Move : sculptTool === 'rotate' ? RotateCw : Hand}
                iconClassName="w-3.5 h-3.5"
                onTap={() =>
                  setSculptTool((cur) =>
                    cur === 'deform' ? 'move' : cur === 'move' ? 'rotate' : 'deform'
                  )
                }
                options={[
                  {
                    id: 'deform',
                    label: 'Deformar',
                    icon: Hand,
                    active: sculptTool === 'deform',
                    onSelect: () => setSculptTool('deform'),
                  },
                  {
                    id: 'move',
                    label: 'Mover',
                    icon: Move,
                    active: sculptTool === 'move',
                    onSelect: () => setSculptTool('move'),
                  },
                  {
                    id: 'rotate',
                    label: 'Rotacionar',
                    icon: RotateCw,
                    active: sculptTool === 'rotate',
                    onSelect: () => setSculptTool('rotate'),
                  },
                ]}
              />
            </div>
            )}

            {/* Desktop top-left fixed 3-mode vertical tool strip: Deformar (Mão), Mover, Rotacionar */}
            {canvasMode === 'esculpir' && (
            <div
              role="toolbar"
              aria-label="Modos de edição direta no busto"
              className="hidden md:flex absolute top-12 left-2.5 flex-col items-center gap-1"
            >
              <AccessibleTooltip
                content="Modo deformar · Puxe cada linha para moldar (Shift espelha)"
                side="right"
              >
                <button
                  type="button"
                  onClick={() => setSculptTool('deform')}
                  aria-label="Modo deformar"
                  aria-pressed={sculptTool === 'deform'}
                  className={`p-1.5 rounded-lg border backdrop-blur-sm transition-colors ${
                    sculptTool === 'deform'
                      ? 'bg-[var(--cg-accent)] border-[var(--cg-accent)] text-white'
                      : 'bg-black/55 border-white/15 text-white/80 hover:text-white hover:bg-black/75'
                  }`}
                >
                  <Hand className="w-3.5 h-3.5" />
                </button>
              </AccessibleTooltip>

              <AccessibleTooltip
                content="Modo mover · Arraste para mudar a posição (Shift espelha)"
                side="right"
              >
                <button
                  type="button"
                  onClick={() => setSculptTool('move')}
                  aria-label="Modo mover"
                  aria-pressed={sculptTool === 'move'}
                  className={`p-1.5 rounded-lg border backdrop-blur-sm transition-colors ${
                    sculptTool === 'move'
                      ? 'bg-[var(--cg-accent)] border-[var(--cg-accent)] text-white'
                      : 'bg-black/55 border-white/15 text-white/80 hover:text-white hover:bg-black/75'
                  }`}
                >
                  <Move className="w-3.5 h-3.5" />
                </button>
              </AccessibleTooltip>

              <AccessibleTooltip
                content="Modo rotacionar · Arraste para girar a peça (Shift espelha)"
                side="right"
              >
                <button
                  type="button"
                  onClick={() => setSculptTool('rotate')}
                  aria-label="Modo rotacionar"
                  aria-pressed={sculptTool === 'rotate'}
                  className={`p-1.5 rounded-lg border backdrop-blur-sm transition-colors ${
                    sculptTool === 'rotate'
                      ? 'bg-[var(--cg-accent)] border-[var(--cg-accent)] text-white'
                      : 'bg-black/55 border-white/15 text-white/80 hover:text-white hover:bg-black/75'
                  }`}
                >
                  <RotateCw className="w-3.5 h-3.5" />
                </button>
              </AccessibleTooltip>
            </div>
            )}

            {/* Mobile compact view toggle (top-right) */}
            <div className="md:hidden absolute top-2 right-2">
              <MobileCompactToggleButton
                testId="mobile-char-view-toggle"
                ariaLabel="Visualização do retrato — toque para aproximar, segure para opções"
                title={isCloseup ? 'Afastar' : 'Close-up'}
                active={Boolean(config.flipX || isCloseup || transparentExport)}
                activeStyle="soft"
                widthClass="w-8"
                inactiveClassName="bg-black/65 border-white/15 text-white hover:bg-black/80"
                icon={isCloseup ? ZoomOut : ZoomIn}
                iconClassName="w-3.5 h-3.5"
                onTap={toggleCloseup}
                options={[
                  {
                    id: 'closeup',
                    label: isCloseup ? 'Voltar ao busto' : 'Close-up rosto',
                    icon: isCloseup ? ZoomOut : ZoomIn,
                    active: isCloseup,
                    onSelect: toggleCloseup,
                  },
                  {
                    id: 'flip',
                    label: 'Espelhar retrato',
                    icon: FlipHorizontal2,
                    active: Boolean(config.flipX),
                    onSelect: () => patch({ flipX: !config.flipX }),
                  },
                  {
                    id: 'transp',
                    label: 'Fundo transparente',
                    icon: ImageIcon,
                    active: transparentExport,
                    onSelect: () => setTransparentExport((v) => !v),
                  },
                ]}
              />
            </div>

            {/* Desktop floating quick-camera controls */}
            <div className="hidden md:flex absolute top-20 right-2.5 items-center gap-1">
              <AccessibleTooltip content={config.flipX ? 'Desespelhar retrato' : 'Espelhar retrato'} side="bottom">
                <button
                  type="button"
                  onClick={() => patch({ flipX: !config.flipX })}
                  aria-label="Espelhar retrato"
                  className={`p-1.5 rounded-lg border backdrop-blur-sm transition-colors ${
                    config.flipX
                      ? 'bg-[var(--cg-accent)] border-[var(--cg-accent)] text-white'
                      : 'bg-black/55 border-white/15 text-white/80 hover:text-white hover:bg-black/75'
                  }`}
                >
                  <FlipHorizontal2 className="w-3.5 h-3.5" />
                </button>
              </AccessibleTooltip>
              <AccessibleTooltip content={isCloseup ? 'Voltar ao busto' : 'Close-up no rosto'} side="bottom">
                <button
                  type="button"
                  onClick={toggleCloseup}
                  aria-label={isCloseup ? 'Afastar câmera' : 'Aproximar rosto'}
                  className={`p-1.5 rounded-lg border backdrop-blur-sm transition-colors ${
                    isCloseup
                      ? 'bg-[var(--cg-accent)] border-[var(--cg-accent)] text-white'
                      : 'bg-black/55 border-white/15 text-white/80 hover:text-white hover:bg-black/75'
                  }`}
                >
                  {isCloseup ? <ZoomOut className="w-3.5 h-3.5" /> : <ZoomIn className="w-3.5 h-3.5" />}
                </button>
              </AccessibleTooltip>
            </div>

            {activeSculptPart && (
              <div className="absolute bottom-2.5 right-2.5 pointer-events-auto">
                <AccessibleTooltip content="Resetar esta parte (Shift reseta o par)" side="top">
                  <button
                    type="button"
                    aria-label="Resetar parte"
                    onClick={(e) => resetSculptPart(activeSculptPart, e.shiftKey)}
                    className="p-1.5 rounded-lg border border-white/15 bg-black/60 hover:bg-black/80 text-white backdrop-blur-sm transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </AccessibleTooltip>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Right: Studio Controls */}
      <div className="flex-1 flex flex-col min-w-0 min-h-[420px] lg:min-h-0 lg:overflow-hidden">
        {/* Compact Single-Line Category Tab Bar (fits all 9 icons on 1 row on mobile) */}
        <div className="px-2 sm:px-3.5 py-1.5 sm:py-2 border-b border-[var(--cg-border)] bg-[var(--cg-surface)] flex items-center justify-between gap-2">
          <div
            data-testid="char-category-tablist"
            className="flex flex-nowrap items-center justify-between sm:justify-start gap-0.5 sm:gap-1 min-w-0 w-full sm:w-auto overflow-x-auto no-scrollbar"
            role="tablist"
            aria-label="Categorias do personagem"
          >
            {TABS.map((t) => {
              const active = tab === t.id;
              const isLocked = t.id !== 'poses' && Boolean(locks[t.id]);
              return (
                <AccessibleTooltip key={t.id} content={t.label} side="bottom">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-label={t.label}
                    onClick={() => {
                      setTab(t.id);
                      if (t.id === 'poses') {
                        setCanvasMode('posar');
                      }
                      if (t.id === 'cabelo') {
                        setActiveSculptPart(isHairLayerEquipped(hairEditorSubTab) ? hairEditorSubTab : null);
                      }
                    }}
                    className={`relative w-8 h-8 inline-flex items-center justify-center rounded-lg transition-colors shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)] border border-[var(--cg-accent)]/45'
                        : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-[var(--cg-surface-soft)] border border-transparent'
                    }`}
                  >
                    {t.renderIcon('w-4 h-4')}
                    {isLocked && (
                      <Lock className="w-2.5 h-2.5 absolute top-0.5 right-0.5 opacity-85" />
                    )}
                  </button>
                </AccessibleTooltip>
              );
            })}
          </div>
          <span className="hidden xl:inline text-[11px] text-[var(--cg-ink-muted)] shrink-0 tabular-nums">
            {totalOptions} peças
          </span>
        </div>

        {/* Scrollable options area */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {tab === 'corpo' && (
            <>
              <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--cg-surface)] border border-[var(--cg-border)]">
                {[
                  { id: 'estrutura' as const, label: 'Estrutura & Pele' },
                  { id: 'anatomia' as const, label: 'Torso, Pernas & Mãos' },
                ].map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setCorpoSubTab(sub.id)}
                    className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                      corpoSubTab === sub.id
                        ? 'bg-[#EF4444] text-white'
                        : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                    }`}
                  >
                    {sub.label}
                  </button>
                ))}
              </div>
              {corpoSubTab === 'anatomia' ? (
                <div className="space-y-4">
                  <OptionSection
                    title="Formato do Torso"
                    options={AVATAR_TORSO_SHAPES}
                    value={resolvedConfig.torsoShape || 'padrao'}
                    onChange={(v) => patch({ torsoShape: v })}
                    columns={3}
                  />
                  <OptionSection
                    title="Formato da Pélvis"
                    options={AVATAR_PELVIS_SHAPES}
                    value={resolvedConfig.pelvisShape || 'padrao'}
                    onChange={(v) => patch({ pelvisShape: v })}
                    columns={4}
                  />
                  <section className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <SliderField
                      label="Largura do Torso"
                      value={resolvedConfig.torsoWidth ?? 1}
                      min={0.82}
                      max={1.22}
                      step={0.02}
                      format={(v) => `${Math.round(v * 100)}%`}
                      onChange={(v) => patch({ torsoWidth: v })}
                    />
                    <SliderField
                      label="Largura do Quadril"
                      value={resolvedConfig.hipWidth ?? 1}
                      min={0.82}
                      max={1.25}
                      step={0.02}
                      format={(v) => `${Math.round(v * 100)}%`}
                      onChange={(v) => patch({ hipWidth: v })}
                    />
                    <SliderField
                      label="Comprimento dos Braços"
                      value={resolvedConfig.armLength ?? 1}
                      min={0.85}
                      max={1.16}
                      step={0.02}
                      format={(v) => `${Math.round(v * 100)}%`}
                      onChange={(v) => patch({ armLength: v })}
                    />
                    <SliderField
                      label="Tamanho das Mãos"
                      value={resolvedConfig.handSize ?? 1}
                      min={0.8}
                      max={1.24}
                      step={0.02}
                      format={(v) => `${Math.round(v * 100)}%`}
                      onChange={(v) => patch({ handSize: v })}
                    />
                    <SliderField
                      label="Comprimento das Pernas"
                      value={resolvedConfig.legLength ?? 1}
                      min={0.85}
                      max={1.16}
                      step={0.02}
                      format={(v) => `${Math.round(v * 100)}%`}
                      onChange={(v) => patch({ legLength: v })}
                    />
                    <SliderField
                      label="Espessura das Pernas"
                      value={resolvedConfig.legThickness ?? 1}
                      min={0.8}
                      max={1.25}
                      step={0.02}
                      format={(v) => `${Math.round(v * 100)}%`}
                      onChange={(v) => patch({ legThickness: v })}
                    />
                  </section>
                  <OptionSection
                    title="Estilo dos Pés"
                    options={AVATAR_FOOT_STYLES}
                    value={resolvedConfig.footStyle || 'tenis'}
                    onChange={(v) => patch({ footStyle: v, footwear: v })}
                    columns={3}
                  />
                </div>
              ) : (
                <>
              <section className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <SliderField
                  label="Espessura da linha"
                  value={config.outlineWidth ?? 2.2}
                  min={0}
                  max={4.0}
                  step={0.1}
                  format={(v) => `${v.toFixed(1)}px`}
                  onChange={(v) => patch({ outlineWidth: v })}
                />
                <SliderField
                  label="Intensidade das sombras"
                  value={config.shadowIntensity ?? 0.42}
                  min={0}
                  max={1}
                  step={0.02}
                  format={(v) => `${Math.round(v * 100)}%`}
                  onChange={(v) => patch({ shadowIntensity: v })}
                />
              </section>
              <OptionSection
                title="Porte físico"
                options={AVATAR_BODY_TYPES}
                value={config.bodyType || 'padrao'}
                onChange={(v) =>
                  patchAndUnhide('body', { bodyType: v as CharacterAvatarConfig['bodyType'] })
                }
                columns={4}
                isHidden={isPartHidden('body')}
                onToggleHidden={() => toggleHidePart('body')}
              />
              <OptionSection
                title="Orelhas"
                options={AVATAR_EARS}
                value={config.ears}
                onChange={(v) => patchAndUnhide('ears', { ears: v })}
                thumbKind="ears"
                previewColors={previewColors}
                isHidden={isPartHidden('ears')}
                onToggleHidden={() => toggleHidePart('ears')}
              />
              </>
              )}

              <section data-testid="char-section-skin" className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-medium text-[var(--cg-ink-muted)]">Tom de pele</h3>
                  <ColorTriggerChip
                    label="Personalizar"
                    value={config.skinColor}
                    open={openInlinePicker === 'skin'}
                    onClick={() => toggleInlinePicker('skin')}
                  />
                </div>
                {openInlinePicker === 'skin' && (
                  <div
                    data-testid="char-triangle-skin"
                    className="p-2.5 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/80"
                  >
                    <ChromaticTrianglePicker
                      color={config.skinColor}
                      onChange={(v) => patch({ skinColor: v, skinShadeColor: '' })}
                      size={168}
                      swatches={[]}
                      compact
                      hideNativePicker
                    />
                  </div>
                )}
                <div className="grid grid-cols-7 sm:grid-cols-10 gap-1.5">
                  {SKIN_PALETTE.map((tone) => {
                    const selected = config.skinColor.toLowerCase() === tone.skin.toLowerCase();
                    return (
                      <AccessibleTooltip key={tone.skin} content={tone.label} side="top">
                        <button
                          type="button"
                          onClick={() => patch({ skinColor: tone.skin, skinShadeColor: tone.shade })}
                          aria-label={`Tom de pele ${tone.label}`}
                          className={`relative aspect-square w-full rounded-md border overflow-hidden transition-colors cursor-pointer bg-[#0B0D11] ${
                            selected
                              ? 'border-red-600 ring-1 ring-red-600'
                              : 'border-[#1F242D] hover:border-[#3A4252]'
                          }`}
                        >
                          <svg viewBox="0 0 24 24" className="w-full h-full block">
                            <rect width="24" height="24" fill={tone.skin} />
                            <polygon points="24,0 24,24 0,24" fill={tone.shade} opacity="0.55" />
                          </svg>
                          {selected && (
                            <Check className="w-3 h-3 text-white drop-shadow absolute inset-0 m-auto" />
                          )}
                        </button>
                      </AccessibleTooltip>
                    );
                  })}
                </div>
              </section>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() =>
                    patch({
                      jawWidth: 0,
                      faceLength: 0,
                      headScale: 1,
                      bodyScale: 1,
                      eyeScale: 1,
                      eyeSpacing: 0,
                      noseScale: 1,
                      mouthScale: 1,
                      sculptOffsets: {},
                    })
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--cg-border)] text-[11px] text-[var(--cg-ink-muted)] hover:text-white transition-colors"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Resetar proporções</span>
                </button>
              </div>

              <section className="grid grid-cols-1 gap-3.5">
                <SliderField
                  label="Rubor nas bochechas"
                  value={config.blushIntensity}
                  min={0}
                  max={0.85}
                  step={0.05}
                  format={(v) => `${Math.round(v * 100)}%`}
                  onChange={(v) => patch({ blushIntensity: v })}
                />
              </section>

              <div className="space-y-2 pt-1">
                <div className="flex flex-wrap items-center gap-3">
                  <ColorTriggerChip
                    label="Cor do rubor"
                    value={config.blushColor}
                    open={openInlinePicker === 'blush'}
                    onClick={() => toggleInlinePicker('blush')}
                  />
                  <ColorTriggerChip
                    label="Cor do contorno"
                    value={config.outlineColor}
                    open={openInlinePicker === 'outline'}
                    onClick={() => toggleInlinePicker('outline')}
                  />
                </div>
                {openInlinePicker === 'blush' && (
                  <div className="p-2.5 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/80">
                    <ChromaticTrianglePicker
                      color={config.blushColor}
                      onChange={(v) => patch({ blushColor: v })}
                      size={168}
                      swatches={[]}
                      compact
                      hideNativePicker
                    />
                  </div>
                )}
                {openInlinePicker === 'outline' && (
                  <div className="p-2.5 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/80">
                    <ChromaticTrianglePicker
                      color={config.outlineColor}
                      onChange={(v) => patch({ outlineColor: v })}
                      size={168}
                      swatches={[]}
                      compact
                      hideNativePicker
                    />
                  </div>
                )}
              </div>
            </>
          )}

          {tab === 'cabelo' && (() => {
            const activeHairLayer = hairEditorSubTab;
            const activeHairLayerMeta =
              HAIR_LAYER_TABS.find((l) => l.id === activeHairLayer) || HAIR_LAYER_TABS[0];
            const activeHairLayerEquipped = isHairLayerEquipped(activeHairLayer);
            const activeLayerTf = config.layerTransforms?.[activeHairLayerMeta.layerKey];
            const activeHairSculpt = config.sculptOffsets?.[activeHairLayer];
            const activeLayerHasEdits = Boolean(
              (activeHairSculpt &&
                ((activeHairSculpt.dx ?? 0) !== 0 ||
                  (activeHairSculpt.dy ?? 0) !== 0 ||
                  (activeHairSculpt.sx ?? 1) !== 1 ||
                  (activeHairSculpt.sy ?? 1) !== 1 ||
                  (activeHairSculpt.rot ?? 0) !== 0)) ||
                (activeLayerTf &&
                  ((activeLayerTf.dx ?? 0) !== 0 ||
                    (activeLayerTf.dy ?? 0) !== 0 ||
                    (activeLayerTf.scale ?? 1) !== 1 ||
                    (activeLayerTf.rotate ?? 0) !== 0 ||
                    (activeLayerTf.skewX ?? 0) !== 0 ||
                    Boolean(activeLayerTf.mirror)))
            );

            const applyHairOption = (
              partId: HairLayerPartId,
              value: string,
              patchObj: Partial<CharacterAvatarConfig>
            ) => {
              patchAndUnhide(partId, patchObj);
              if (value && value !== 'nenhum') {
                setActiveSculptPart(partId);
              } else if (activeSculptPart === partId) {
                setActiveSculptPart(null);
              }
            };

            return (
              <>
                {/* Custom Hair Creator Toggle + Collapsible Fine-Tune Drawer */}
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setHairCreatorOpen((v) => {
                        if (v) setHairDrawSettings((d) => ({ ...d, enabled: false }));
                        return !v;
                      });
                    }}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                      hairCreatorOpen
                        ? 'bg-[#EF4444] border-[#EF4444] text-white shadow-xs'
                        : 'bg-[var(--cg-surface)] border-[var(--cg-border)] text-[var(--cg-ink)] hover:border-[#EF4444]/60'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{hairCreatorOpen ? 'Fechar Criador de Cabelo' : 'Criar / Montar Cabelo'}</span>
                  </button>
                </div>

                {hairCreatorOpen && (
                  <AvatarHairCreatorPanel
                    config={config}
                    drawSettings={hairDrawSettings}
                    onChangeDrawSettings={setHairDrawSettings}
                    onPatchConfig={patch}
                  />
                )}

                <AvatarFineTuneDrawer scope="cabelo" config={config} onPatchConfig={patch} />

                {/* 4 Hair Layer Tabs (Cor tab removed & distributed across layers) */}
                <div
                  role="tablist"
                  aria-label="Camadas do cabelo"
                  data-testid="char-hair-layer-tabs"
                  className="grid grid-cols-4 gap-1 p-1 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/70"
                >
                  {HAIR_LAYER_TABS.map((layer) => {
                    const active = hairEditorSubTab === layer.id;
                    const equipped = isHairLayerEquipped(layer.id);
                    const layerHidden = isPartHidden(layer.id);
                    return (
                      <button
                        key={layer.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => selectHairSubTab(layer.id)}
                        className={`inline-flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                          active
                            ? 'bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)] border border-[var(--cg-accent)]/45'
                            : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-[var(--cg-surface-soft)] border border-transparent'
                        }`}
                      >
                        <span className={`truncate ${layerHidden ? 'line-through opacity-60' : ''}`}>
                          {layer.label}
                        </span>
                        {equipped && !layerHidden && (
                          <span
                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                              active ? 'bg-[var(--cg-accent)]' : 'bg-[var(--cg-ink-muted)]/60'
                            }`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Focused layer quick bar */}
                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/45">
                  <span className="text-[11px] text-[var(--cg-ink-muted)] truncate">
                    {activeHairLayerEquipped
                      ? `Editando somente ${activeHairLayerMeta.label} no busto`
                      : `Escolha um estilo de ${activeHairLayerMeta.label.toLowerCase()} abaixo`}
                  </span>
                  {activeHairLayerEquipped && (
                    <div className="flex items-center gap-2 shrink-0">
                      <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--cg-ink-muted)] cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={Boolean(activeLayerTf?.mirror)}
                          onChange={(e) =>
                            patchLayerTransform(activeHairLayerMeta.layerKey, {
                              mirror: e.target.checked,
                            })
                          }
                          className="accent-[var(--cg-accent)]"
                        />
                        <span>Espelhar</span>
                      </label>
                      {activeLayerHasEdits && (
                        <button
                          type="button"
                          onClick={() => resetSculptPart(activeHairLayer, false)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-[var(--cg-border)] text-[10px] text-[var(--cg-ink-muted)] hover:text-white"
                        >
                          <RotateCcw className="w-2.5 h-2.5" />
                          <span>Zerar</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {hairEditorSubTab === 'hair_back' && (
                  <>
                    <ColorPaletteSection
                      title="Cor Base do Cabelo"
                      colors={HAIR_PALETTE}
                      value={config.hairColor}
                      onChange={(v) =>
                        patch({
                          hairColor: v,
                          eyebrowColor:
                            config.eyebrowColor === config.hairColor ? v : config.eyebrowColor,
                          facialHairColor:
                            config.facialHairColor === config.hairColor ? v : config.facialHairColor,
                        })
                      }
                    />
                    <SliderField
                      label="Altura geral do cabelo"
                      value={config.hairOffsetY}
                      min={-12}
                      max={12}
                      step={1}
                      onChange={(v) => patch({ hairOffsetY: v })}
                    />
                    <HairOrganizedPicker
                      title="Traseiro (Volume & Comprimento)"
                      options={AVATAR_HAIR_BACK}
                      value={config.hairBack}
                      onChange={(v) => applyHairOption('hair_back', v, { hairBack: v })}
                      thumbKind="hairBack"
                      previewColors={previewColors}
                      typeFilter={hairTypeFilter}
                      onTypeFilterChange={setHairTypeFilter}
                      lengthFilter={hairLengthFilter}
                      onLengthFilterChange={setHairLengthFilter}
                      isHidden={isPartHidden('hair_back')}
                      onToggleHidden={() => toggleHidePart('hair_back')}
                    />
                  </>
                )}

                {hairEditorSubTab === 'hair_side' && (
                  <>
                    <OptionSection
                      title="Mecha extra / grisalho"
                      options={AVATAR_HAIR_STREAKS}
                      value={config.hairStreak || 'nenhum'}
                      onChange={(v) => patchAndUnhide('hair_streak', { hairStreak: v })}
                      isHidden={isPartHidden('hair_streak')}
                      onToggleHidden={() => toggleHidePart('hair_streak')}
                      colorPicker={
                        config.hairStreak && config.hairStreak !== 'nenhum'
                          ? {
                              label: 'Cor da mecha',
                              value:
                                config.hairStreakColor ||
                                config.hairSecondaryColor ||
                                config.hairTipColor,
                              onChange: (v) => patch({ hairStreakColor: v }),
                            }
                          : undefined
                      }
                    />
                    <HairOrganizedPicker
                      title="Mechas Laterais"
                      options={AVATAR_HAIR_SIDE}
                      value={config.hairSide}
                      onChange={(v) => applyHairOption('hair_side', v, { hairSide: v })}
                      thumbKind="hairSide"
                      previewColors={previewColors}
                      typeFilter={hairTypeFilter}
                      onTypeFilterChange={setHairTypeFilter}
                      lengthFilter={hairLengthFilter}
                      onLengthFilterChange={setHairLengthFilter}
                      isHidden={isPartHidden('hair_side')}
                      onToggleHidden={() => toggleHidePart('hair_side')}
                    />
                  </>
                )}

                {hairEditorSubTab === 'hair_front' && (
                  <>
                    {/* Dual Hair Coloring & Painting distributed to Franja */}
                    <section className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/50 p-3 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-medium text-[var(--cg-ink)]">
                          Coloração Dupla &amp; Pintura
                        </span>
                        <ColorTriggerChip
                          label="Cor Secundária"
                          value={config.hairSecondaryColor || config.hairTipColor || '#5ca9d6'}
                          open={openInlinePicker === 'hair_secondary'}
                          onClick={() => toggleInlinePicker('hair_secondary')}
                        />
                      </div>
                      {openInlinePicker === 'hair_secondary' && (
                        <div className="p-2 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/80">
                          <ChromaticTrianglePicker
                            color={config.hairSecondaryColor || config.hairTipColor || '#5ca9d6'}
                            onChange={(v) =>
                              patch({
                                hairSecondaryColor: v,
                                hairTipColor: v,
                                hairStreakColor: v,
                                hairColorMode:
                                  (config.hairColorMode || 'solido') === 'solido'
                                    ? 'ombre'
                                    : config.hairColorMode,
                                hairUseGradient:
                                  (config.hairColorMode || 'solido') === 'solido' ||
                                  config.hairColorMode === 'ombre',
                              })
                            }
                            size={168}
                            swatches={[]}
                            compact
                            hideNativePicker
                          />
                        </div>
                      )}
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                        {AVATAR_HAIR_COLOR_MODES.map((m) => {
                          const active =
                            (config.hairColorMode ||
                              (config.hairUseGradient ? 'ombre' : 'solido')) === m.id;
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() =>
                                patch({
                                  hairColorMode: m.id as CharacterAvatarConfig['hairColorMode'],
                                  hairUseGradient: m.id === 'ombre',
                                })
                              }
                              className={`px-2 py-1.5 rounded-lg border text-[11px] font-medium truncate transition-colors cursor-pointer ${
                                active
                                  ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                                  : 'border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink)] hover:border-[var(--cg-ink-muted)]'
                              }`}
                            >
                              {m.label}
                            </button>
                          );
                        })}
                      </div>
                    </section>
                    <HairOrganizedPicker
                      title="Franja Frontal"
                      options={AVATAR_HAIR_FRONT}
                      value={config.hairFront}
                      onChange={(v) => applyHairOption('hair_front', v, { hairFront: v })}
                      thumbKind="hairFront"
                      previewColors={previewColors}
                      typeFilter={hairTypeFilter}
                      onTypeFilterChange={setHairTypeFilter}
                      lengthFilter={hairLengthFilter}
                      onLengthFilterChange={setHairLengthFilter}
                      isHidden={isPartHidden('hair_front')}
                      onToggleHidden={() => toggleHidePart('hair_front')}
                    />
                  </>
                )}

                {hairEditorSubTab === 'hair_top' && (
                  <>
                    <SliderField
                      label="Brilho do cabelo"
                      value={config.hairShine ?? 0}
                      min={0}
                      max={1}
                      step={0.05}
                      format={(v) => `${Math.round(v * 100)}%`}
                      onChange={(v) => patch({ hairShine: v })}
                    />
                    <HairOrganizedPicker
                      title="Topo / Coques / Puffs / Ahoge"
                      options={AVATAR_HAIR_AHOGE}
                      value={config.hairTop || config.hairAhoge}
                      onChange={(v) => applyHairOption('hair_top', v, { hairTop: v, hairAhoge: v })}
                      thumbKind="hairAhoge"
                      previewColors={previewColors}
                      typeFilter={hairTypeFilter}
                      onTypeFilterChange={setHairTypeFilter}
                      lengthFilter={hairLengthFilter}
                      onLengthFilterChange={setHairLengthFilter}
                      isHidden={isPartHidden('hair_top')}
                      onToggleHidden={() => toggleHidePart('hair_top')}
                    />
                  </>
                )}
              </>
            );
          })()}

          {tab === 'hibrido' && (
            <>
              <OptionSection
                title="Orelhas (Humanas, Elfo, Animais & Híbridas)"
                options={AVATAR_EARS}
                value={config.ears}
                onChange={(v) => patchAndUnhide('ears', { ears: v })}
                thumbKind="ears"
                previewColors={previewColors}
                isHidden={isPartHidden('ears')}
                onToggleHidden={() => toggleHidePart('ears')}
              />
              <OptionSection
                title="Chifres, Galhadas, Auréola & Coroas"
                options={AVATAR_HYBRID_HORNS}
                value={config.hybridHorns || 'nenhum'}
                onChange={(v) => patchAndUnhide('hybrid_horns', { hybridHorns: v })}
                isHidden={isPartHidden('hybrid_horns')}
                onToggleHidden={() => toggleHidePart('hybrid_horns')}
                colorPicker={
                  config.hybridHorns && config.hybridHorns !== 'nenhum'
                    ? {
                        label: 'Cor',
                        value: config.hybridHornsColor || '#d4ad55',
                        onChange: (v) => patch({ hybridHornsColor: v }),
                      }
                    : undefined
                }
              />
              <OptionSection
                title="Asas & Plumas de Ombro (Busto)"
                options={AVATAR_HYBRID_WINGS}
                value={config.hybridWings || 'nenhum'}
                onChange={(v) => patchAndUnhide('hybrid_wings', { hybridWings: v })}
                isHidden={isPartHidden('hybrid_wings')}
                onToggleHidden={() => toggleHidePart('hybrid_wings')}
                colorPicker={
                  config.hybridWings && config.hybridWings !== 'nenhum'
                    ? {
                        label: 'Cor',
                        value: config.hybridWingsColor || '#f0ede6',
                        onChange: (v) => patch({ hybridWingsColor: v }),
                      }
                    : undefined
                }
              />
              <OptionSection
                title="Marcas Místicas & Olhos Extras"
                options={AVATAR_HYBRID_MARKS}
                value={config.hybridMark || 'nenhum'}
                onChange={(v) => patchAndUnhide('hybrid_marks', { hybridMark: v })}
                isHidden={isPartHidden('hybrid_marks')}
                onToggleHidden={() => toggleHidePart('hybrid_marks')}
                colorPicker={
                  config.hybridMark && config.hybridMark !== 'nenhum'
                    ? {
                        label: 'Cor',
                        value: config.hybridMarkColor || '#7dd3fc',
                        onChange: (v) => patch({ hybridMarkColor: v }),
                      }
                    : undefined
                }
              />
              <OptionSection
                title="Presas & Caninos"
                options={AVATAR_HYBRID_FANGS}
                value={config.hybridFangs || 'nenhum'}
                onChange={(v) =>
                  patchAndUnhide('hybrid_fangs', {
                    hybridFangs: v as CharacterAvatarConfig['hybridFangs'],
                  })
                }
                columns={3}
                isHidden={isPartHidden('hybrid_fangs')}
                onToggleHidden={() => toggleHidePart('hybrid_fangs')}
              />
              <OptionSection
                title="Caudas Híbridas"
                options={AVATAR_HYBRID_TAILS}
                value={resolvedConfig.hybridTail || 'nenhum'}
                onChange={(v) => patch({ hybridTail: v })}
                columns={4}
                colorPicker={
                  resolvedConfig.hybridTail && resolvedConfig.hybridTail !== 'nenhum'
                    ? {
                        label: 'Cor da cauda',
                        value: resolvedConfig.hybridTailColor || resolvedConfig.hairColor || '#f59e0b',
                        onChange: (v) => patch({ hybridTailColor: v }),
                      }
                    : undefined
                }
              />
              <section className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-medium text-[var(--cg-ink-muted)]">
                    Tons de Pele Fantásticos
                  </h3>
                  <ColorTriggerChip
                    label="Personalizar"
                    value={config.skinColor}
                    open={openInlinePicker === 'skin_fantasy'}
                    onClick={() => toggleInlinePicker('skin_fantasy')}
                  />
                </div>
                {openInlinePicker === 'skin_fantasy' && (
                  <div className="p-2.5 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/80">
                    <ChromaticTrianglePicker
                      color={config.skinColor}
                      onChange={(v) => patch({ skinColor: v, skinShadeColor: '' })}
                      size={168}
                      swatches={[]}
                      compact
                      hideNativePicker
                    />
                  </div>
                )}
                <div className="grid grid-cols-6 sm:grid-cols-12 gap-1.5">
                  {SKIN_PALETTE.filter((t) => t.fantasy).map((tone) => {
                    const selected = config.skinColor.toLowerCase() === tone.skin.toLowerCase();
                    return (
                      <AccessibleTooltip key={tone.skin} content={tone.label} side="top">
                        <button
                          type="button"
                          onClick={() => patch({ skinColor: tone.skin, skinShadeColor: tone.shade })}
                          aria-label={`Pele fantástica ${tone.label}`}
                          className={`relative aspect-square w-full rounded-md border overflow-hidden transition-transform ${
                            selected
                              ? 'border-[var(--cg-accent)] scale-105 ring-2 ring-[var(--cg-accent)]/40'
                              : 'border-[var(--cg-border)] hover:scale-105'
                          }`}
                        >
                          <svg viewBox="0 0 24 24" className="w-full h-full block">
                            <rect width="24" height="24" fill={tone.skin} />
                            <polygon points="24,0 24,24 0,24" fill={tone.shade} opacity="0.55" />
                          </svg>
                          {selected && (
                            <Check className="w-3 h-3 text-white drop-shadow absolute inset-0 m-auto" />
                          )}
                        </button>
                      </AccessibleTooltip>
                    );
                  })}
                </div>
              </section>
            </>
          )}

          {tab === 'rosto' && (
            <>
              <AvatarFineTuneDrawer scope="rosto" config={config} onPatchConfig={patch} />

              {/* 1-click Expression presets */}
              <section className="space-y-2">
                <h3 className="text-xs font-medium text-[var(--cg-ink-muted)] inline-flex items-center gap-1.5">
                  <Sparkles className="w-3 h-3 text-[var(--cg-accent-text)]" />
                  <span>Expressões rápidas</span>
                </h3>
                <div className="grid grid-cols-4 gap-1.5">
                  {EXPRESSION_PRESETS.map((exp) => (
                    <button
                      key={exp.id}
                      type="button"
                      onClick={() => patch(exp.patch)}
                      className="px-2 py-1.5 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface)] text-[11px] font-medium text-[var(--cg-ink)] hover:border-[var(--cg-accent)] hover:bg-[var(--cg-accent-soft)] hover:text-[var(--cg-accent-text)] transition-colors"
                    >
                      {exp.label}
                    </button>
                  ))}
                </div>
              </section>

              <OptionSection
                title="Olhos"
                options={AVATAR_EYES}
                value={config.eyes}
                onChange={(v) => patchAndUnhide('eyes', { eyes: v })}
                thumbKind="eyes"
                previewColors={previewColors}
                isHidden={isPartHidden('eyes')}
                onToggleHidden={() => toggleHidePart('eyes')}
              />
              <OptionSection
                title="Direção do olhar"
                options={AVATAR_EYE_GAZES}
                value={config.eyeGaze || 'centro'}
                onChange={(v) => patch({ eyeGaze: v as CharacterAvatarConfig['eyeGaze'] })}
                columns={5}
              />
              <OptionSection
                title="Pupila"
                options={AVATAR_PUPILS}
                value={config.pupil}
                onChange={(v) => patch({ pupil: v })}
                thumbKind="pupil"
                previewColors={previewColors}
              />

              <ColorPaletteSection
                title={config.heterochromia ? 'Cor do olho esquerdo' : 'Cor dos olhos'}
                colors={EYE_PALETTE}
                value={config.eyeColorLeft}
                onChange={(v) => patch({ eyeColorLeft: v })}
                rightSlot={
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--cg-ink-muted)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.heterochromia}
                      onChange={(e) => patch({ heterochromia: e.target.checked })}
                      className="accent-[var(--cg-accent)]"
                    />
                    <span>Heterocromia</span>
                  </label>
                }
              />
              {config.heterochromia && (
                <ColorPaletteSection
                  title="Cor do olho direito"
                  colors={EYE_PALETTE}
                  value={config.eyeColorRight}
                  onChange={(v) => patch({ eyeColorRight: v })}
                />
              )}

              <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <SliderField
                  label="Tamanho dos olhos"
                  value={config.eyeScale}
                  min={0.78}
                  max={1.26}
                  step={0.02}
                  format={(v) => `${Math.round(v * 100)}%`}
                  onChange={(v) => patch({ eyeScale: v })}
                />
                <SliderField
                  label="Distância dos olhos"
                  value={config.eyeSpacing}
                  min={-12}
                  max={14}
                  step={1}
                  onChange={(v) => patch({ eyeSpacing: v })}
                />
                <SliderField
                  label="Altura dos olhos"
                  value={config.eyeOffsetY}
                  min={-10}
                  max={10}
                  step={1}
                  onChange={(v) => patch({ eyeOffsetY: v })}
                />
                <SliderField
                  label="Inclinação dos olhos"
                  value={config.eyeTilt}
                  min={-12}
                  max={12}
                  step={1}
                  format={(v) => `${v}°`}
                  onChange={(v) => patch({ eyeTilt: v })}
                />
              </section>

              <OptionSection
                title="Sobrancelhas"
                options={AVATAR_EYEBROWS}
                value={config.eyebrows}
                onChange={(v) => patchAndUnhide('eyebrows', { eyebrows: v })}
                thumbKind="eyebrows"
                previewColors={previewColors}
                isHidden={isPartHidden('eyebrows')}
                onToggleHidden={() => toggleHidePart('eyebrows')}
                colorPicker={{
                  label: 'Cor',
                  value: config.eyebrowColor,
                  onChange: (v) => patch({ eyebrowColor: v }),
                }}
              />
              <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <SliderField
                  label="Posição Y sobrancelhas"
                  value={config.eyebrowOffsetY}
                  min={-10}
                  max={10}
                  step={1}
                  onChange={(v) => patch({ eyebrowOffsetY: v })}
                />
                <SliderField
                  label="Escala sobrancelhas"
                  value={config.eyebrowScale ?? 1}
                  min={0.75}
                  max={1.28}
                  step={0.02}
                  format={(v) => `${Math.round(v * 100)}%`}
                  onChange={(v) => patch({ eyebrowScale: v })}
                />
                <SliderField
                  label="Inclinação sobrancelhas"
                  value={config.eyebrowTilt ?? 0}
                  min={-14}
                  max={14}
                  step={1}
                  format={(v) => `${v}°`}
                  onChange={(v) => patch({ eyebrowTilt: v })}
                />
              </section>

              <OptionSection
                title="Nariz"
                options={AVATAR_NOSES}
                value={config.nose}
                onChange={(v) => patchAndUnhide('nose', { nose: v })}
                thumbKind="nose"
                previewColors={previewColors}
                isHidden={isPartHidden('nose')}
                onToggleHidden={() => toggleHidePart('nose')}
              />
              <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <SliderField
                  label="Tamanho do nariz"
                  value={config.noseScale ?? 1}
                  min={0.76}
                  max={1.28}
                  step={0.02}
                  format={(v) => `${Math.round(v * 100)}%`}
                  onChange={(v) => patch({ noseScale: v })}
                />
                <SliderField
                  label="Altura do nariz"
                  value={config.noseOffsetY ?? 0}
                  min={-8}
                  max={10}
                  step={1}
                  onChange={(v) => patch({ noseOffsetY: v })}
                />
              </section>

              <OptionSection
                title="Boca e lábios"
                options={AVATAR_MOUTHS}
                value={config.mouth}
                onChange={(v) => patchAndUnhide('mouth', { mouth: v })}
                thumbKind="mouth"
                previewColors={previewColors}
                isHidden={isPartHidden('mouth')}
                onToggleHidden={() => toggleHidePart('mouth')}
              />
              <ColorPaletteSection
                title="Cor dos lábios / batom"
                colors={LIP_PALETTE}
                value={config.mouthColor}
                onChange={(v) => patch({ mouthColor: v })}
              />
              <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <SliderField
                  label="Posição Y boca"
                  value={config.mouthOffsetY}
                  min={-8}
                  max={10}
                  step={1}
                  onChange={(v) => patch({ mouthOffsetY: v })}
                />
                <SliderField
                  label="Escala boca"
                  value={config.mouthScale ?? 1}
                  min={0.76}
                  max={1.3}
                  step={0.02}
                  format={(v) => `${Math.round(v * 100)}%`}
                  onChange={(v) => patch({ mouthScale: v })}
                />
                <SliderField
                  label="Inclinação boca"
                  value={config.mouthTilt ?? 0}
                  min={-14}
                  max={14}
                  step={1}
                  format={(v) => `${v}°`}
                  onChange={(v) => patch({ mouthTilt: v })}
                />
                <SliderField
                  label="Intensidade lábios"
                  value={config.lipIntensity ?? 0.08}
                  min={0}
                  max={1}
                  step={0.04}
                  format={(v) => `${Math.round(v * 100)}%`}
                  onChange={(v) => patch({ lipIntensity: v })}
                />
              </section>
            </>
          )}

          {tab === 'detalhes' && (
            <>
              <OptionSection
                title="Barba e bigode"
                options={AVATAR_FACIAL_HAIR}
                value={config.facialHair || 'nenhum'}
                onChange={(v) => patchAndUnhide('facial_hair', { facialHair: v })}
                isHidden={isPartHidden('facial_hair')}
                onToggleHidden={() => toggleHidePart('facial_hair')}
                colorPicker={
                  config.facialHair && config.facialHair !== 'nenhum'
                    ? {
                        label: 'Cor',
                        value: config.facialHairColor || config.hairColor,
                        onChange: (v) => patch({ facialHairColor: v }),
                      }
                    : undefined
                }
              />

              <OptionSection
                title="Maquiagem / pintura facial"
                options={AVATAR_MAKEUP}
                value={config.makeup || 'nenhum'}
                onChange={(v) => patchAndUnhide('makeup', { makeup: v })}
                isHidden={isPartHidden('makeup')}
                onToggleHidden={() => toggleHidePart('makeup')}
                colorPicker={
                  config.makeup && config.makeup !== 'nenhum'
                    ? {
                        label: 'Cor',
                        value: config.makeupColor || '#241b24',
                        onChange: (v) => patch({ makeupColor: v }),
                      }
                    : undefined
                }
              />
              {config.makeup && config.makeup !== 'nenhum' && (
                <SliderField
                  label="Intensidade da maquiagem"
                  value={config.makeupIntensity ?? 0.5}
                  min={0.15}
                  max={1}
                  step={0.05}
                  format={(v) => `${Math.round(v * 100)}%`}
                  onChange={(v) => patch({ makeupIntensity: v })}
                />
              )}

              <OptionSection
                title="Marca principal (cicatriz, runa, vitiligo)"
                options={AVATAR_FACE_MARKS}
                value={config.faceMark}
                onChange={(v) => patchAndUnhide('face_mark', { faceMark: v })}
                isHidden={isPartHidden('face_mark')}
                onToggleHidden={() => toggleHidePart('face_mark')}
                colorPicker={
                  config.faceMark !== 'nenhum'
                    ? {
                        label: 'Cor',
                        value: config.faceMarkColor,
                        onChange: (v) => patch({ faceMarkColor: v }),
                      }
                    : undefined
                }
              />

              <OptionSection
                title="Detalhe extra (rubor, sardas, piercings)"
                options={AVATAR_FACE_DETAILS}
                value={config.faceDetail || 'nenhum'}
                onChange={(v) => patchAndUnhide('face_detail', { faceDetail: v })}
                thumbKind="faceDetail"
                previewColors={previewColors}
                isHidden={isPartHidden('face_detail')}
                onToggleHidden={() => toggleHidePart('face_detail')}
                colorPicker={
                  config.faceDetail && config.faceDetail !== 'nenhum'
                    ? {
                        label: 'Cor',
                        value: config.faceDetailColor || '#EA8C6B',
                        onChange: (v) => patch({ faceDetailColor: v }),
                      }
                    : undefined
                }
              />

              <OptionSection
                title="Linhas de expressão e idade"
                options={AVATAR_AGE_DETAILS}
                value={config.ageDetail || 'jovem'}
                onChange={(v) => patchAndUnhide('age_detail', { ageDetail: v })}
                columns={3}
                isHidden={isPartHidden('age_detail')}
                onToggleHidden={() => toggleHidePart('age_detail')}
              />
            </>
          )}

          {tab === 'acessorios' && (
            <>
              <AvatarFineTuneDrawer
                scope={accSubTab === 'acessorios' ? 'acessorios' : 'roupa'}
                config={config}
                onPatchConfig={patch}
              />

              <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--cg-surface)] border border-[var(--cg-border)]">
                {[
                  { id: 'superior' as const, label: 'Superior & Casacos' },
                  { id: 'inferior' as const, label: 'Calças, Saias & Pés' },
                  { id: 'acessorios' as const, label: 'Óculos & Cabeça' },
                ].map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setAccSubTab(sub.id)}
                    className={`flex-1 py-1.5 px-2 rounded-lg text-[11px] font-medium transition cursor-pointer ${
                      accSubTab === sub.id
                        ? 'bg-[#EF4444] text-white'
                        : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                    }`}
                  >
                    {sub.label}
                  </button>
                ))}
              </div>
              {accSubTab === 'inferior' && (
                <div className="space-y-4">
                  <OptionSection
                    title="Calças, Shorts & Saias"
                    options={AVATAR_BOTTOM_OUTFITS}
                    value={resolvedConfig.bottomOutfit || 'calca_reta'}
                    onChange={(v) => patch({ bottomOutfit: v })}
                    columns={3}
                    colorPicker={{
                      label: 'Cor principal',
                      value: resolvedConfig.bottomColor || '#1e293b',
                      onChange: (v) => patch({ bottomColor: v }),
                    }}
                  />
                  <OptionSection
                    title="Botas & Calçados"
                    options={AVATAR_FOOT_STYLES}
                    value={resolvedConfig.footwear || 'tenis'}
                    onChange={(v) => patch({ footwear: v, footStyle: v })}
                    columns={3}
                    colorPicker={{
                      label: 'Cor principal',
                      value: resolvedConfig.footwearColor || '#f8fafc',
                      onChange: (v) => patch({ footwearColor: v }),
                    }}
                  />
                  <ColorPaletteSection
                    title="Cor secundária (Sola / Cadarço / Fivelas)"
                    colors={OUTFIT_PALETTE.slice(0, 18)}
                    value={resolvedConfig.footwearAccent || '#334155'}
                    onChange={(v) => patch({ footwearAccent: v })}
                  />
                  <OptionSection
                    title="Meias & Detalhes de Perna"
                    options={AVATAR_LEG_DETAILS}
                    value={resolvedConfig.legDetail || 'nenhum'}
                    onChange={(v) => patch({ legDetail: v })}
                    columns={3}
                    colorPicker={
                      resolvedConfig.legDetail && resolvedConfig.legDetail !== 'nenhum'
                        ? {
                            label: 'Cor do detalhe',
                            value: resolvedConfig.legDetailColor || '#e2e8f0',
                            onChange: (v) => patch({ legDetailColor: v }),
                          }
                        : undefined
                    }
                  />
                  <OptionSection
                    title="Cintos & Arnês Peitoral"
                    options={AVATAR_BELTS}
                    value={resolvedConfig.beltStyle || 'nenhum'}
                    onChange={(v) => patch({ beltStyle: v })}
                    columns={3}
                    colorPicker={
                      resolvedConfig.beltStyle && resolvedConfig.beltStyle !== 'nenhum'
                        ? {
                            label: 'Cor do cinto',
                            value: resolvedConfig.beltColor || '#3b241a',
                            onChange: (v) => patch({ beltColor: v }),
                          }
                        : undefined
                    }
                  />
                  <OptionSection
                    title="Luvas"
                    options={AVATAR_GLOVES_OPTIONS}
                    value={resolvedConfig.gloves || 'nenhuma'}
                    onChange={(v) => patch({ gloves: v })}
                    columns={3}
                    colorPicker={
                      resolvedConfig.gloves && resolvedConfig.gloves !== 'nenhuma' && resolvedConfig.gloves !== 'nenhum'
                        ? {
                            label: 'Cor das luvas',
                            value: resolvedConfig.glovesColor || '#1d2432',
                            onChange: (v) => patch({ glovesColor: v }),
                          }
                        : undefined
                    }
                  />
                </div>
              )}
              {accSubTab === 'superior' && (
                <div className="space-y-4">
                  <OptionSection
                    title="Sobretudos, Jaquetas & Capas"
                    options={AVATAR_OUTERWEAR}
                    value={resolvedConfig.outerwear || 'nenhum'}
                    onChange={(v) => patch({ outerwear: v })}
                    columns={3}
                    colorPicker={
                      resolvedConfig.outerwear && resolvedConfig.outerwear !== 'nenhum'
                        ? {
                            label: 'Cor do casaco',
                            value: resolvedConfig.outerwearColor || '#334155',
                            onChange: (v) => patch({ outerwearColor: v }),
                          }
                        : undefined
                    }
                  />
                  <OptionSection
                    title="Vestidos & Peças Inteiras"
                    options={AVATAR_FULL_PIECES}
                    value={
                      AVATAR_FULL_PIECES.some((p) => p.id === config.outfit)
                        ? config.outfit
                        : 'nenhum'
                    }
                    onChange={(v) => patchAndUnhide('outfit', { outfit: v })}
                    columns={3}
                  />
                </div>
              )}
              {accSubTab !== 'inferior' && (
                <>
              <OptionSection
                title="Roupas / Camisas"
                options={AVATAR_OUTFITS}
                value={config.outfit}
                onChange={(v) => patchAndUnhide('outfit', { outfit: v })}
                thumbKind="outfit"
                previewColors={previewColors}
                isHidden={isPartHidden('outfit')}
                onToggleHidden={() => toggleHidePart('outfit')}
                colorPicker={{
                  label: 'Cor da roupa',
                  value: config.outfitColor || '#EFE6D4',
                  onChange: (v) => patch({ outfitColor: v }),
                }}
              />
              <ColorPaletteSection
                title="Paleta rápida da roupa"
                colors={OUTFIT_PALETTE}
                value={config.outfitColor || '#EFE6D4'}
                onChange={(v) => patch({ outfitColor: v })}
              />
              <OptionSection
                title="Sobretudos / Camadas (Cardigã, Blazers, Coletes)"
                options={AVATAR_COLLARS}
                value={config.collar}
                onChange={(v) => patchAndUnhide('collar', { collar: v })}
                thumbKind="collar"
                previewColors={previewColors}
                isHidden={isPartHidden('collar')}
                onToggleHidden={() => toggleHidePart('collar')}
                colorPicker={
                  config.collar !== 'nenhum'
                    ? {
                        label: 'Cor',
                        value: config.collarColor || '#EFE6D4',
                        onChange: (v) => patch({ collarColor: v }),
                      }
                    : undefined
                }
              />
              <OptionSection
                title="Chapéus, Toucas, Flores & Laços"
                options={AVATAR_HEADGEAR}
                value={config.headgear}
                onChange={(v) => patchAndUnhide('headgear', { headgear: v })}
                thumbKind="headgear"
                previewColors={previewColors}
                isHidden={isPartHidden('headgear')}
                onToggleHidden={() => toggleHidePart('headgear')}
                colorPicker={
                  config.headgear !== 'nenhum'
                    ? {
                        label: 'Cor',
                        value: config.headgearColor,
                        onChange: (v) => patch({ headgearColor: v }),
                      }
                    : undefined
                }
              />
              <OptionSection
                title="Óculos, visor ou máscara"
                options={AVATAR_GLASSES}
                value={config.glasses}
                onChange={(v) => patchAndUnhide('glasses', { glasses: v })}
                thumbKind="glasses"
                previewColors={previewColors}
                isHidden={isPartHidden('glasses')}
                onToggleHidden={() => toggleHidePart('glasses')}
                colorPicker={
                  config.glasses !== 'nenhum'
                    ? {
                        label: 'Cor',
                        value: config.glassesColor,
                        onChange: (v) => patch({ glassesColor: v }),
                      }
                    : undefined
                }
              />
              <OptionSection
                title="Colares, Gravatas & Lenços"
                options={AVATAR_NECKLACES}
                value={config.necklace}
                onChange={(v) => patchAndUnhide('necklace', { necklace: v })}
                thumbKind="necklace"
                previewColors={previewColors}
                isHidden={isPartHidden('necklace')}
                onToggleHidden={() => toggleHidePart('necklace')}
                colorPicker={
                  config.necklace !== 'nenhum'
                    ? {
                        label: 'Cor',
                        value: config.necklaceColor || config.earringsColor,
                        onChange: (v) => patch({ necklaceColor: v }),
                      }
                    : undefined
                }
              />
              <OptionSection
                title="Brincos"
                options={AVATAR_EARRINGS}
                value={config.earrings}
                onChange={(v) => patchAndUnhide('earrings', { earrings: v })}
                isHidden={isPartHidden('earrings')}
                onToggleHidden={() => toggleHidePart('earrings')}
                colorPicker={
                  config.earrings !== 'nenhum'
                    ? {
                        label: 'Cor',
                        value: config.earringsColor,
                        onChange: (v) => patch({ earringsColor: v }),
                      }
                    : undefined
                }
              />
              <OptionSection
                title="Asas, caudas e auras"
                options={AVATAR_BACK_ACCESSORIES}
                value={config.backAccessory}
                onChange={(v) => patchAndUnhide('back_accessory', { backAccessory: v })}
                isHidden={isPartHidden('back_accessory')}
                onToggleHidden={() => toggleHidePart('back_accessory')}
                colorPicker={
                  config.backAccessory !== 'nenhum'
                    ? {
                        label: 'Cor',
                        value: config.backAccessoryColor,
                        onChange: (v) => patch({ backAccessoryColor: v }),
                      }
                    : undefined
                }
              />
              </>
              )}
            </>
          )}

          {tab === 'poses' && (
            <AvatarPosePanel
              pose={normalizeRigPose(config.rigPose)}
              selectedJoint={selectedJoint}
              onSelectJoint={(j) => setSelectedJoint(j)}
              onChangePose={(nextPose) => patch({ rigPose: nextPose })}
              bangsOpacity={config.hairFrontOpacity ?? 1}
              onChangeBangsOpacity={(v) => patch({ hairFrontOpacity: v })}
            />
          )}

          {tab === 'cena' && (
            <>
              <OptionSection
                title="Direção da luz principal"
                options={AVATAR_LIGHT_DIRS}
                value={config.lightDir || 'esquerda'}
                onChange={(v) => patch({ lightDir: v as CharacterAvatarConfig['lightDir'] })}
                columns={5}
              />

              <section className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/50 p-3 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="inline-flex items-center gap-2 text-xs text-[var(--cg-ink)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.rimLight !== false}
                      onChange={(e) => patch({ rimLight: e.target.checked })}
                      className="accent-[var(--cg-accent)]"
                    />
                    <span>Contraluz / Rim Light</span>
                  </label>
                  {config.rimLight !== false && (
                    <ColorTriggerChip
                      label="Cor"
                      value={config.rimLightColor || '#7dd3fc'}
                      open={openInlinePicker === 'rim_light'}
                      onClick={() => toggleInlinePicker('rim_light')}
                    />
                  )}
                </div>
                {config.rimLight !== false && (
                  <>
                    {openInlinePicker === 'rim_light' && (
                      <div className="p-2 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/80">
                        <ChromaticTrianglePicker
                          color={config.rimLightColor || '#7dd3fc'}
                          onChange={(v) => patch({ rimLightColor: v })}
                          size={168}
                          swatches={[]}
                          compact
                          hideNativePicker
                        />
                      </div>
                    )}
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {RIM_LIGHT_PALETTE.map((col) => {
                        const sel = (config.rimLightColor || '').toLowerCase() === col.toLowerCase();
                        return (
                          <button
                            key={col}
                            type="button"
                            onClick={() => patch({ rimLightColor: col })}
                            aria-label={`Contraluz ${col}`}
                            className={`w-6 h-6 rounded-md border overflow-hidden ${
                              sel ? 'border-[var(--cg-accent)] ring-2 ring-[var(--cg-accent)]/40' : 'border-[var(--cg-border)]'
                            }`}
                          >
                            <svg viewBox="0 0 24 24" className="w-full h-full block">
                              <rect width="24" height="24" fill={col} />
                            </svg>
                          </button>
                        );
                      })}
                    </div>
                    <SliderField
                      label="Intensidade da contraluz"
                      value={config.rimLightIntensity ?? 0.58}
                      min={0}
                      max={1}
                      step={0.05}
                      format={(v) => `${Math.round(v * 100)}%`}
                      onChange={(v) => patch({ rimLightIntensity: v })}
                    />
                  </>
                )}
              </section>

              <OptionSection
                title="Cenário de fundo"
                options={AVATAR_BACKDROPS}
                value={config.backdrop}
                onChange={(v) => patchAndUnhide('backdrop', { backdrop: v })}
                isHidden={isPartHidden('backdrop')}
                onToggleHidden={() => toggleHidePart('backdrop')}
              />
              {config.backdrop !== 'transparente' && (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-3">
                    <ColorTriggerChip
                      label="Cor primária"
                      value={config.backdropColorA}
                      open={openInlinePicker === 'bg_a'}
                      onClick={() => toggleInlinePicker('bg_a')}
                    />
                    <ColorTriggerChip
                      label="Cor secundária"
                      value={config.backdropColorB}
                      open={openInlinePicker === 'bg_b'}
                      onClick={() => toggleInlinePicker('bg_b')}
                    />
                  </div>
                  {openInlinePicker === 'bg_a' && (
                    <div className="p-2.5 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/80">
                      <ChromaticTrianglePicker
                        color={config.backdropColorA}
                        onChange={(v) => patch({ backdropColorA: v })}
                        size={168}
                        swatches={[]}
                        compact
                        hideNativePicker
                      />
                    </div>
                  )}
                  {openInlinePicker === 'bg_b' && (
                    <div className="p-2.5 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/80">
                      <ChromaticTrianglePicker
                        color={config.backdropColorB}
                        onChange={(v) => patch({ backdropColorB: v })}
                        size={168}
                        swatches={[]}
                        compact
                        hideNativePicker
                      />
                    </div>
                  )}
                </div>
              )}

              <OptionSection
                title="Efeito atmosférico"
                options={AVATAR_EFFECTS}
                value={config.effect}
                onChange={(v) => patchAndUnhide('effect', { effect: v })}
                isHidden={isPartHidden('effect')}
                onToggleHidden={() => toggleHidePart('effect')}
              />
              <OptionSection
                title="Moldura"
                options={AVATAR_FRAMES}
                value={config.frame}
                onChange={(v) => patchAndUnhide('frame', { frame: v })}
                isHidden={isPartHidden('frame')}
                onToggleHidden={() => toggleHidePart('frame')}
              />

              <section className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/50 p-3 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-medium text-[var(--cg-ink-muted)]">Enquadramento</h3>
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--cg-ink)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(config.flipX)}
                      onChange={(e) => patch({ flipX: e.target.checked })}
                      className="accent-[var(--cg-accent)]"
                    />
                    <span>Espelhar horizontal</span>
                  </label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <SliderField
                    label="Zoom"
                    value={config.zoom ?? 1}
                    min={0.85}
                    max={1.45}
                    step={0.02}
                    format={(v) => `${Math.round(v * 100)}%`}
                    onChange={(v) => patch({ zoom: v })}
                  />
                  <SliderField
                    label="Posição vertical"
                    value={config.offsetY ?? 0}
                    min={-32}
                    max={32}
                    step={1}
                    onChange={(v) => patch({ offsetY: v })}
                  />
                </div>
              </section>

              <section className="space-y-2.5">
                <div>
                  <label className="block text-xs font-medium text-[var(--cg-ink-muted)] mb-1">
                    Balão de fala (opcional)
                  </label>
                  <input
                    type="text"
                    value={config.speechBubble}
                    maxLength={40}
                    onChange={(e) => patch({ speechBubble: e.target.value })}
                    placeholder="Ex: Pela chama antiga..."
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)] text-xs text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
                  />
                </div>
                <label className="inline-flex items-center gap-2 text-xs text-[var(--cg-ink)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.nameplate}
                    onChange={(e) => patch({ nameplate: e.target.checked })}
                    className="accent-[var(--cg-accent)]"
                  />
                  <span>Exibir placa com o nome no retrato</span>
                </label>
              </section>
            </>
          )}
        </div>
      </div>

      {/* Individual Part Download Modal */}
      {partsModalOpen && (() => {
        const activeParts = getActiveExportParts(config);
        const groupOrder: AvatarExportPartGroup[] = [
          'corpo',
          'rosto',
          'cabelo',
          'acessorios',
          'cena',
        ];
        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Baixar partes individuais"
            className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) setPartsModalOpen(false);
            }}
          >
            <div className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)] shadow-2xl overflow-hidden">
              <div className="px-4 py-3 border-b border-[var(--cg-border)] flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-[var(--cg-ink)]">
                    Baixar Partes Individuais
                  </h2>
                  <p className="text-[11px] text-[var(--cg-ink-muted)]">
                    {activeParts.length} camada(s) ativa(s) com fundo transparente.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPartsModalOpen(false)}
                  aria-label="Fechar janela de partes"
                  className="p-1.5 rounded-lg text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-[var(--cg-surface-soft)] transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="px-4 py-2.5 border-b border-[var(--cg-border)] bg-[var(--cg-surface-soft)]/50 flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-1.5 text-xs text-[var(--cg-ink)] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={partsTightCrop}
                    onChange={(e) => setPartsTightCrop(e.target.checked)}
                    className="accent-[var(--cg-accent)] rounded"
                  />
                  <span>Recortar justo (centralizado na peça)</span>
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={exportingAllParts || activeParts.length === 0}
                    onClick={() => void handleExportAllParts('webp')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface)] text-[11px] text-[var(--cg-ink)] hover:border-[var(--cg-accent)] disabled:opacity-45 transition-colors"
                  >
                    <Download className="w-3 h-3" />
                    <span>Todas (WebP)</span>
                  </button>
                  <button
                    type="button"
                    disabled={exportingAllParts || activeParts.length === 0}
                    onClick={() => void handleExportAllParts('svg')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] text-white text-[11px] font-medium disabled:opacity-45 transition-colors"
                  >
                    <Download className="w-3 h-3" />
                    <span>Todas (SVG)</span>
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {groupOrder.map((grpKey) => {
                  const items = activeParts.filter((p) => p.group === grpKey);
                  if (items.length === 0) return null;
                  return (
                    <div key={grpKey} className="space-y-1.5">
                      <h3 className="text-[10px] font-semibold uppercase tracking-wider text-[var(--cg-ink-muted)]">
                        {AVATAR_EXPORT_GROUP_LABELS[grpKey]}
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {items.map((part) => (
                          <div
                            key={part.id}
                            className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-bg)]/45"
                          >
                            <span className="text-xs font-medium text-[var(--cg-ink)] truncate">
                              {part.label}
                            </span>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => void handleExportSinglePart(part.id, part.label, 'webp')}
                                className="px-2 py-0.5 rounded-md border border-[var(--cg-border)] bg-[var(--cg-surface)] text-[10px] font-medium text-[var(--cg-ink)] hover:border-[var(--cg-accent)] transition-colors"
                                title={`Baixar ${part.label} em WebP transparente`}
                              >
                                WebP
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleExportSinglePart(part.id, part.label, 'svg')}
                                className="px-2 py-0.5 rounded-md border border-[var(--cg-border)] bg-[var(--cg-surface)] text-[10px] font-medium text-[var(--cg-ink)] hover:border-[var(--cg-accent)] transition-colors"
                                title={`Baixar ${part.label} em vetor SVG`}
                              >
                                SVG
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}

type ThumbKind =
  | 'faceShape'
  | 'ears'
  | 'hairBack'
  | 'hairFront'
  | 'hairSide'
  | 'hairAhoge'
  | 'eyes'
  | 'pupil'
  | 'eyebrows'
  | 'nose'
  | 'mouth'
  | 'faceDetail'
  | 'outfit'
  | 'collar'
  | 'necklace'
  | 'glasses'
  | 'headgear';

interface ThumbColors {
  skin: string;
  hair: string;
  eye: string;
  accent: string;
  ink: string;
}

/** Crisp Maddel_art Picrew dark-tile SVG thumbnail (48×48) */
function OptionThumbSvg({
  kind,
  id,
  colors,
}: {
  kind: ThumbKind;
  id: string;
  colors: ThumbColors;
}) {
  const { skin, hair, eye } = colors;
  const hairDeep = mixHex(hair, '#1E100B', 0.44);
  const hairMid = mixHex(hair, '#1E100B', 0.22);
  const hairHi = mixHex(hair, '#FFF3DF', 0.24);
  const tileInk = '#2D1C14';
  const darkLine = '#7C4227';
  const brightLine = '#A95C38';
  const noseLine = '#E2906C';
  const noseShadow = '#9C4E30';
  const noseHi = '#FAD2BD';
  const blushInk = '#DF704C';
  const cream = '#EFE6D4';
  const creamShade = '#D7CBB6';
  const taupe = '#8E847E';
  const darkFabric = '#2B221E';
  const gold = '#D9AD58';
  const sw = 2.0;
  const isNone = id === 'nenhum' || id === 'nenhuma' || id === 'oculto';

  return (
    <svg
      viewBox="0 0 48 48"
      className="w-full h-full max-w-[56px] max-h-[56px] mx-auto block shrink-0"
      aria-hidden="true"
    >
      {isNone ? (
        <g stroke="#D4D4D8" strokeWidth="3.4" strokeLinecap="round">
          <line x1="11" y1="11" x2="37" y2="37" />
          <line x1="37" y1="11" x2="11" y2="37" />
        </g>
      ) : kind === 'faceShape' ? (
        <path
          d={
            id === 'quadrado' || id === 'angular' || id === 'robusto_firme'
              ? 'M10,12 Q10,5 24,5 Q38,5 38,12 L37,32 Q35,40 24,43 Q13,40 11,32 Z'
              : id === 'redondo' || id === 'chibi' || id === 'gacha_redondo'
                ? 'M8,22 C8,8 40,8 40,22 C40,36 33,42 24,42 C15,42 8,36 8,22 Z'
                : id === 'alongado' || id === 'suave_longo'
                  ? 'M13,9 C13,4 35,4 35,9 L35,32 C35,41 28,44 24,44 C20,44 13,41 13,32 Z'
                  : id === 'diamante' || id === 'coracao' || id === 'felino_afiado'
                    ? 'M9,18 C9,7 39,7 39,18 L35,32 L24,44 L13,32 Z'
                    : 'M10,17 C10,6 38,6 38,17 C38,30 32,41 24,43 C16,41 10,30 10,17 Z'
          }
          fill={skin}
          stroke={tileInk}
          strokeWidth={sw}
          strokeLinejoin="round"
        />
      ) : kind === 'ears' ? (
        <g fill={skin} stroke={tileInk} strokeWidth="1.7" strokeLinejoin="round">
          {id === 'elfo' ? (
            <>
              <path d="M18,22 L3,11 L9,31 Q13,36 18,32 Z M30,22 L45,11 L39,31 Q35,36 30,32 Z" />
              <path d="M9,19 L14,27 M39,19 L34,27" fill="none" strokeWidth="1.4" />
            </>
          ) : id === 'elfo_longo' ? (
            <>
              <path d="M19,24 L2,7 L8,31 Q14,35 19,31 Z M29,24 L46,7 L40,31 Q34,35 29,31 Z" />
              <path d="M8,16 L15,26 M40,16 L33,26" fill="none" strokeWidth="1.4" />
            </>
          ) : id === 'caido' ? (
            <>
              <path d="M19,20 L2,25 L8,36 Q15,37 19,30 Z M29,20 L46,25 L40,36 Q33,37 29,30 Z" />
              <path d="M8,27 L15,29 M40,27 L33,29" fill="none" strokeWidth="1.4" />
            </>
          ) : id === 'gato' || id === 'lobo' || id === 'raposa' ? (
            <g>
              <path d="M5,36 L11,8 L22,29 Z M43,36 L37,8 L26,29 Z" fill={hair} />
              <path d="M9,33 L12,15 L19,28 Z M39,33 L36,15 L29,28 Z" fill="#E8A990" stroke="none" />
            </g>
          ) : id === 'lince' ? (
            <g>
              <path d="M5,36 L11,6 L14,15 L22,29 Z M43,36 L37,6 L34,15 L26,29 Z" fill={hair} />
              <path d="M11,6 L9,2 M37,6 L39,2" stroke={hair} strokeWidth="2.2" strokeLinecap="round" />
            </g>
          ) : id === 'coelho' ? (
            <g>
              <path d="M14,38 C9,19 11,6 16,6 C21,6 21,21 19,38 Z M34,38 C39,19 37,6 32,6 C27,6 27,21 29,38 Z" fill={hair} />
              <path d="M15,32 C13,20 14,11 16.5,11 C19,11 18.5,21 17.5,32 Z M33,32 C35,20 34,11 31.5,11 C29,11 29.5,21 30.5,32 Z" fill="#E8A990" stroke="none" />
            </g>
          ) : id === 'coelho_caido' ? (
            <path d="M16,14 C7,17 5,36 12,41 C18,41 18,28 19,14 Z M32,14 C41,17 43,36 36,41 C30,41 30,28 29,14 Z" fill={hair} />
          ) : id === 'morcego' ? (
            <path d="M19,25 L4,12 L10,23 L5,31 L14,34 L19,30 Z M29,25 L44,12 L38,23 L43,31 L34,34 L29,30 Z" fill="#4B3442" />
          ) : id === 'aquatico' ? (
            <path d="M18,16 L4,8 L9,20 L4,28 L12,36 L18,30 Z M30,16 L44,8 L39,20 L44,28 L36,36 L30,30 Z" fill="#67E8F9" />
          ) : id === 'emplumado' ? (
            <path d="M19,16 C9,9 4,14 9,22 C4,25 7,34 19,31 Z M29,16 C39,9 44,14 39,22 C44,25 41,34 29,31 Z" fill={cream} />
          ) : id === 'draconico' ? (
            <path d="M19,24 L4,14 L8,24 L5,34 L16,33 Z M29,24 L44,14 L40,24 L43,34 L32,33 Z" fill="#A64D3E" />
          ) : id === 'cibernetico' ? (
            <g>
              <rect x="6" y="15" width="11" height="19" rx="3" fill="#475569" />
              <rect x="31" y="15" width="11" height="19" rx="3" fill="#475569" />
              <circle cx="11.5" cy="24.5" r="2.6" fill="#22D3EE" stroke="none" />
              <circle cx="36.5" cy="24.5" r="2.6" fill="#22D3EE" stroke="none" />
            </g>
          ) : (
            <>
              <path d="M16,13 C5,13 5,36 16,36 C19,36 19,17 16,13 Z M32,13 C43,13 43,36 32,36 C29,36 29,17 32,13 Z" />
              <path d="M12.5,19 C9.5,22 9.5,28 13,30 M35.5,19 C38.5,22 38.5,28 35,30" fill="none" strokeWidth="1.5" />
            </>
          )}
        </g>
      ) : kind === 'hairBack' || kind === 'hairFront' || kind === 'hairSide' || kind === 'hairAhoge' ? (
        <g stroke={tileInk} strokeWidth="1.25" strokeLinejoin="round" strokeLinecap="round">
          {kind === 'hairBack' ? (
            (() => {
              const innerDepth = (
                <ellipse cx="24" cy="21" rx="8.5" ry="9.5" fill={hairDeep} stroke="none" opacity="0.62" />
              );
              switch (id) {
                case 'raspado_redondo':
                  return (
                    <g fill={hair}>
                      <path d="M12,21 C12,9 36,9 36,21 L34,30 Q24,33 14,30 Z" />
                      <path d="M15,28 Q24,31 33,28" fill="none" stroke={hairDeep} strokeWidth="1.5" />
                    </g>
                  );
                case 'taper_fade':
                  return (
                    <g>
                      <path d="M12,22 C12,10 36,10 36,22 L34,31 Q24,33 14,31 Z" fill={hairDeep} />
                      <path d="M11,19 C11,8 37,8 37,19 Q24,22 11,19 Z" fill={hair} />
                    </g>
                  );
                case 'waves_360':
                  return (
                    <g fill={hair}>
                      <path d="M12,21 C12,9 36,9 36,21 L34,31 Q24,33 14,31 Z" />
                      <path d="M15,15 Q24,12 33,15 M14,19 Q24,16 34,19 M15,23 Q24,20 33,23" fill="none" stroke={hairHi} strokeWidth="1.3" opacity="0.65" />
                    </g>
                  );
                case 'high_top_fade':
                  return (
                    <g>
                      <path d="M13,24 L14,15 L34,15 L35,24 L32,31 L16,31 Z" fill={hairDeep} />
                      <path d="M12,19 L13,6 Q24,5 35,6 L36,19 Q24,21 12,19 Z" fill={hair} />
                      <path d="M16,9 Q24,7 32,9" fill="none" stroke={hairHi} strokeWidth="1.4" opacity="0.55" />
                    </g>
                  );
                case 'sponge_twists':
                  return (
                    <g>
                      <path d="M13,22 C13,11 35,11 35,22 L33,31 L15,31 Z" fill={hairDeep} />
                      <path d="M11,20 C9,16 11,12 13,11 C13,7 17,5 20,7 C22,4 26,4 28,7 C31,5 35,7 35,11 C37,12 39,16 37,20 Z" fill={hair} />
                    </g>
                  );
                case 'afro_curto':
                  return (
                    <g fill={hair}>
                      <path d="M24,6 C29,5 33,7 35,10 C39,12 41,17 39,22 C39,26 36,30 32,31 L16,31 C12,30 9,26 9,22 C7,17 9,12 13,10 C15,7 19,5 24,6 Z" />
                      <path d="M13,14 Q16,11 19,13 M28,11 Q32,10 34,14" fill="none" stroke={hairHi} strokeWidth="1.3" opacity="0.55" />
                    </g>
                  );
                case 'afro_definido':
                  return (
                    <g fill={hair}>
                      <path d="M24,4 C30,3 35,6 38,10 C42,13 44,20 41,25 C41,30 37,35 32,36 L16,36 C11,35 7,30 7,25 C4,20 6,13 10,10 C13,6 18,3 24,4 Z" />
                      <path d="M12,12 C13,9 16,9 17,12 M22,8 C24,5 27,5 28,8 M31,11 C33,9 36,10 36,13 M9,20 C10,17 13,17 14,20 M34,20 C35,17 38,17 39,20" fill="none" stroke={hairHi} strokeWidth="1.4" opacity="0.6" />
                    </g>
                  );
                case 'afro_puff':
                  return (
                    <g fill={hair}>
                      <path d="M24,3 C29,2 34,5 37,9 C42,10 44,15 43,21 C45,26 42,31 37,33 L11,33 C6,31 3,26 5,21 C4,15 6,10 11,9 C14,5 19,2 24,3 Z" />
                      <path d="M11,17 Q24,13 37,17" fill="none" stroke={gold} strokeWidth="2.4" />
                    </g>
                  );
                case 'afro':
                case 'afro_grande': {
                  const big = id === 'afro_grande';
                  return (
                    <g fill={hair}>
                      <path
                        d={
                          big
                            ? 'M24,2 C31,1 38,4 41,9 C46,12 47,20 44,26 C45,33 41,39 34,40 L14,40 C7,39 3,33 4,26 C1,20 2,12 7,9 C10,4 17,1 24,2 Z'
                            : 'M24,3 C30,2 36,5 39,10 C44,13 45,20 42,25 C43,31 39,36 33,37 L15,37 C9,36 5,31 6,25 C3,20 4,13 9,10 C12,5 18,2 24,3 Z'
                        }
                      />
                      <path d="M10,14 Q14,10 18,12 M22,7 Q26,4 30,7 M32,12 Q36,10 38,14" fill="none" stroke={hairHi} strokeWidth="1.5" opacity="0.52" />
                    </g>
                  );
                }
                case 'nago_trancas':
                  return (
                    <g fill={hair}>
                      <path d="M11,20 C11,8 37,8 37,20 L35,34 L13,34 Z" />
                      {[14, 19, 24, 29, 34].map((x, i) => (
                        <path key={x} d={`M${x},11 L${x},36`} stroke={i % 2 === 0 ? hairDeep : tileInk} strokeWidth="1.6" />
                      ))}
                    </g>
                  );
                case 'bantu_knots':
                  return (
                    <g fill={hair}>
                      <path d="M12,22 C12,10 36,10 36,22 L34,32 L14,32 Z" fill={hairDeep} />
                      {[
                        [24, 8, 4.4],
                        [14, 11, 4.2],
                        [34, 11, 4.2],
                        [9, 21, 3.8],
                        [39, 21, 3.8],
                        [11, 30, 3.5],
                        [37, 30, 3.5],
                      ].map(([cxK, cyK, rK], i) => (
                        <circle key={i} cx={cxK} cy={cyK} r={rK} />
                      ))}
                    </g>
                  );
                case 'box_braids_curtas':
                case 'trancas_box':
                case 'fulani_braids': {
                  const long = id !== 'box_braids_curtas';
                  const yEnd = long ? 43 : 35;
                  return (
                    <g fill={hair}>
                      <path d="M11,19 C11,8 37,8 37,19 Z" />
                      {[10, 14, 18, 30, 34, 38].map((x, i) => (
                        <g key={x}>
                          <rect x={x - 1.6} y="16" width="3.2" height={yEnd - 16} rx="1.4" fill={i % 2 === 0 ? hair : hairMid} />
                          {id === 'fulani_braids' && (
                            <circle cx={x} cy={yEnd - 4} r="1.7" fill={i % 2 === 0 ? gold : cream} stroke={tileInk} strokeWidth="0.6" />
                          )}
                        </g>
                      ))}
                    </g>
                  );
                }
                case 'dreads_curtos':
                case 'dreads':
                case 'dreads_longos': {
                  const yEnd = id === 'dreads_curtos' ? 31 : id === 'dreads' ? 39 : 44;
                  return (
                    <g fill={hair}>
                      <path d="M11,19 C11,8 37,8 37,19 Z" />
                      {[9, 14, 19, 29, 34, 39].map((x, i) => (
                        <g key={x}>
                          <path
                            d={`M${x - 1.8},15 L${x - 2.2},${yEnd - (i % 2) * 3} Q${x},${yEnd + 2} ${x + 2.2},${yEnd - (i % 2) * 3} L${x + 1.8},15 Z`}
                            fill={i % 2 === 0 ? hair : hairMid}
                          />
                          {(i === 1 || i === 4) && id !== 'dreads_curtos' && (
                            <rect x={x - 2} y={yEnd - 8} width="4" height="2" fill={gold} stroke="none" />
                          )}
                        </g>
                      ))}
                    </g>
                  );
                }
                case 'twists_senegaleses':
                  return (
                    <g fill={hair}>
                      <path d="M10,19 C10,8 38,8 38,19 Z" />
                      {[9, 14, 19, 29, 34, 39].map((x, i) => (
                        <path key={x} d={`M${x - 2},15 C${x - 3},25 ${x - 2},34 ${x - 1.5},41 Q${x},43 ${x + 1.5},41 C${x + 2},34 ${x + 3},25 ${x + 2},15 Z`} fill={i % 2 === 0 ? hair : hairMid} />
                      ))}
                    </g>
                  );
                case 'freeform_locs':
                  return (
                    <g fill={hair}>
                      <path d="M11,20 C11,9 37,9 37,20 L35,31 L13,31 Z" />
                      {[
                        'M12,13 L5,19',
                        'M14,9 L8,5',
                        'M20,7 L18,2',
                        'M28,7 L30,2',
                        'M34,9 L40,5',
                        'M36,13 L43,19',
                        'M11,22 L6,34',
                        'M37,22 L42,34',
                      ].map((d, i) => (
                        <path key={i} d={d} stroke={i % 2 === 0 ? hair : hairMid} strokeWidth="3.6" fill="none" />
                      ))}
                    </g>
                  );
                case 'trancas_duplas_longas':
                  return (
                    <g fill={hair}>
                      <path d="M11,20 C11,8 37,8 37,20 L35,31 L13,31 Z" />
                      {[11, 37].map((bx) => (
                        <g key={bx}>
                          {[25, 31, 37].map((yy) => (
                            <ellipse key={yy} cx={bx} cy={yy} rx="3.2" ry="3.8" />
                          ))}
                          <path d={`M${bx - 2},40 L${bx + 2},40 L${bx},45 Z`} />
                        </g>
                      ))}
                    </g>
                  );
                case 'tranca_longa':
                  return (
                    <g fill={hair}>
                      <path d="M11,20 C11,8 37,8 37,20 L35,31 L13,31 Z" />
                      {[30, 35, 40].map((yy, k) => (
                        <ellipse key={yy} cx={33 + (k % 2 ? 1.2 : -1.2)} cy={yy} rx="3.5" ry="3.6" />
                      ))}
                    </g>
                  );
                case 'viking':
                  return (
                    <g fill={hair}>
                      <path d="M11,20 C11,8 37,8 37,20 L38,40 L10,40 Z" />
                      {[12, 36].map((bx) => (
                        <g key={bx}>
                          {[26, 32, 38].map((yy) => (
                            <ellipse key={yy} cx={bx} cy={yy} rx="2.8" ry="3.4" fill={hairMid} />
                          ))}
                          <rect x={bx - 2.6} y="34" width="5.2" height="2" fill={gold} stroke="none" />
                        </g>
                      ))}
                    </g>
                  );
                case 'cacheado_curto':
                  return (
                    <g fill={hair}>
                      <path d="M10,20 C8,11 16,6 24,6 C32,6 40,11 38,20 C42,24 40,30 35,32 C34,35 30,36 24,36 C18,36 14,35 13,32 C8,30 6,24 10,20 Z" />
                      <path d="M11,22 C9,25 11,28 14,27 M37,22 C39,25 37,28 34,27" fill="none" stroke={hairDeep} strokeWidth="1.4" />
                      {innerDepth}
                    </g>
                  );
                case 'cachos':
                case 'cacheado_ombro':
                case 'cacheado_volumoso':
                case 'cachos_cascata': {
                  const tall = id === 'cachos' || id === 'cacheado_volumoso' || id === 'cachos_cascata';
                  const wide = id === 'cacheado_volumoso' || id === 'cachos_cascata';
                  return (
                    <g fill={hair}>
                      <path
                        d={
                          tall
                            ? `M${wide ? 8 : 10},19 C${wide ? 4 : 7},11 ${wide ? 13 : 15},5 24,5 C${wide ? 35 : 33},5 ${wide ? 44 : 41},11 ${wide ? 40 : 38},19 C${wide ? 45 : 43},24 ${wide ? 44 : 41},30 ${wide ? 39 : 37},33 C${wide ? 43 : 40},38 ${wide ? 40 : 37},43 34,44 L14,44 C11,43 ${wide ? 5 : 8},38 ${wide ? 9 : 11},33 C${wide ? 4 : 7},30 ${wide ? 3 : 5},24 ${wide ? 8 : 10},19 Z`
                            : 'M10,19 C7,11 15,6 24,6 C33,6 41,11 38,19 C43,23 42,29 38,33 C39,37 36,39 32,39 L16,39 C12,39 9,37 10,33 C6,29 5,23 10,19 Z'
                        }
                      />
                      <path d="M10,24 C8,27 10,30 14,29 M38,24 C40,27 38,30 34,29" fill="none" stroke={hairDeep} strokeWidth="1.4" />
                      {innerDepth}
                    </g>
                  );
                }
                case 'pixie_baguncado':
                  return (
                    <g fill={hair}>
                      <path d="M11,20 C10,11 16,6 24,6 C32,6 38,11 37,20 L41,23 L36,26 L38,30 L32,30 L30,34 L24,31 L18,34 L16,30 L10,30 L12,26 L7,23 Z" />
                      {innerDepth}
                    </g>
                  );
                case 'pixie_espetado':
                case 'espetado':
                  return (
                    <g fill={hair}>
                      <path d="M11,22 L6,18 L12,15 L9,9 L17,11 L20,3 L24,8 L28,3 L31,11 L39,9 L36,15 L42,18 L37,22 L38,29 L31,30 L28,34 L20,34 L17,30 L10,29 Z" />
                      {innerDepth}
                    </g>
                  );
                case 'chanel_pontas':
                  return (
                    <g fill={hair}>
                      <path d="M11,19 C11,8 37,8 37,19 C38,26 40,31 44,33 C40,36 35,36 31,33 L17,33 C13,36 8,36 4,33 C8,31 10,26 11,19 Z" />
                      {innerDepth}
                    </g>
                  );
                case 'shag_curto':
                case 'wolfcut':
                case 'mullet': {
                  const long = id !== 'shag_curto';
                  return (
                    <g fill={hair}>
                      <path
                        d={
                          long
                            ? 'M10,19 C10,7 38,7 38,19 L43,27 L37,29 L41,37 L34,35 L33,43 L27,40 L24,44 L21,40 L15,43 L14,35 L7,37 L11,29 L5,27 Z'
                            : 'M10,19 C10,7 38,7 38,19 L42,25 L37,27 L40,33 L33,32 L31,36 L24,33 L17,36 L15,32 L8,33 L11,27 L6,25 Z'
                        }
                      />
                      {innerDepth}
                    </g>
                  );
                }
                case 'ondulado_curto':
                  return (
                    <g fill={hair}>
                      <path d="M11,18 C11,7 37,7 37,18 C42,22 44,28 40,32 L33,34 L29,31 L24,34 L19,31 L15,34 L8,32 C4,28 6,22 11,18 Z" />
                      {innerDepth}
                    </g>
                  );
                case 'ondulado_medio':
                case 'longo_ondulado': {
                  const full = id === 'longo_ondulado';
                  return (
                    <g fill={hair}>
                      <path
                        d={
                          full
                            ? 'M10,19 C10,7 38,7 38,19 C42,26 37,32 41,38 C43,42 42,44 39,45 L9,45 C6,44 5,42 7,38 C11,32 6,26 10,19 Z'
                            : 'M10,19 C10,7 38,7 38,19 C42,25 38,30 41,36 C42,39 39,42 35,42 L13,42 C9,42 6,39 7,36 C10,30 6,25 10,19 Z'
                        }
                      />
                      <path d="M11,26 C9,30 12,35 9,39 M37,26 C39,30 36,35 39,39" fill="none" stroke={hairDeep} strokeWidth="1.4" />
                      {innerDepth}
                    </g>
                  );
                }
                case 'curto':
                case 'undercut':
                  return (
                    <g fill={hair}>
                      <path d="M12,21 C12,8 36,8 36,21 C36,27 34,31 30,32 L18,32 C14,31 12,27 12,21 Z" />
                      {id === 'undercut' && <path d="M12,18 Q24,15 36,18 L34,29 L14,29 Z" fill={hairDeep} />}
                      {innerDepth}
                    </g>
                  );
                case 'bob':
                case 'chanel_arredondado':
                  return (
                    <g fill={hair}>
                      <path d="M10,19 C10,7 38,7 38,19 C40,28 38,35 31,36 L17,36 C10,35 8,28 10,19 Z" />
                      {innerDepth}
                    </g>
                  );
                case 'medio':
                case 'repicado_medio':
                  return (
                    <g fill={hair}>
                      <path
                        d={
                          id === 'repicado_medio'
                            ? 'M10,19 C10,7 38,7 38,19 L41,32 L37,33 L39,40 L33,38 L30,42 L24,39 L18,42 L15,38 L9,40 L11,33 L7,32 Z'
                            : 'M10,19 C10,7 38,7 38,19 C41,28 40,36 35,39 L13,39 C8,36 7,28 10,19 Z'
                        }
                      />
                      {innerDepth}
                    </g>
                  );
                case 'assimetrico':
                  return (
                    <g fill={hair}>
                      <path d="M10,19 C10,7 38,7 38,19 L37,30 L12,42 L7,36 Z" />
                      {innerDepth}
                    </g>
                  );
                case 'longo_liso':
                case 'longo_camadas':
                case 'longo_v':
                  return (
                    <g fill={hair}>
                      <path
                        d={
                          id === 'longo_v'
                            ? 'M10,19 C10,7 38,7 38,19 C40,29 38,38 35,41 L24,46 L13,41 C10,38 8,29 10,19 Z'
                            : id === 'longo_camadas'
                              ? 'M9,19 C9,6 39,6 39,19 C42,27 41,33 38,35 L41,38 C40,42 38,44 35,45 L13,45 C10,44 8,42 7,38 L10,35 C7,33 6,27 9,19 Z'
                              : 'M10,19 C10,7 38,7 38,19 C40,28 42,37 41,45 L7,45 C6,37 8,28 10,19 Z'
                        }
                      />
                      <path d="M12,26 L10,43 M36,26 L38,43" fill="none" stroke={hairDeep} strokeWidth="1.3" />
                      {innerDepth}
                    </g>
                  );
                case 'coque_alto':
                case 'coque_baguncado':
                  return (
                    <g fill={hair}>
                      <ellipse cx="24" cy="9" rx="7.5" ry="5.5" />
                      {id === 'coque_baguncado' && <path d="M16,8 L12,11 M32,8 L36,11" stroke={hair} strokeWidth="2.2" />}
                      <path d="M11,22 C11,11 37,11 37,22 L35,33 L13,33 Z" />
                      {innerDepth}
                    </g>
                  );
                case 'coques_duplos':
                  return (
                    <g fill={hair}>
                      <circle cx="11" cy="11" r="6" />
                      <circle cx="37" cy="11" r="6" />
                      <path d="M12,23 C12,12 36,12 36,23 L34,33 L14,33 Z" />
                      {innerDepth}
                    </g>
                  );
                case 'rabo_alto':
                case 'rabo_lateral':
                case 'rabo_baixo':
                case 'rabo_trancado':
                  return (
                    <g fill={hair}>
                      <path d="M11,21 C11,10 35,10 35,21 L33,32 L13,32 Z" />
                      {id === 'rabo_baixo' ? (
                        <path d="M31,29 C39,30 42,37 40,45 L33,45 C35,39 34,34 30,31 Z" />
                      ) : id === 'rabo_trancado' ? (
                        <>
                          {[20, 25, 30, 35, 40].map((yy) => (
                            <ellipse key={yy} cx="39" cy={yy} rx="3" ry="3.2" />
                          ))}
                        </>
                      ) : id === 'rabo_lateral' ? (
                        <path d="M32,17 C41,19 46,28 43,41 C39,40 37,33 36,26 Z" />
                      ) : (
                        <path d="M29,12 C39,9 46,20 43,38 C39,36 39,26 36,20 C34,16 31,14 28,14 Z" />
                      )}
                      <circle cx={id === 'rabo_baixo' ? 31 : id === 'rabo_lateral' ? 33 : 30} cy={id === 'rabo_baixo' ? 30 : id === 'rabo_lateral' ? 18 : 13} r="2.1" fill={gold} stroke={tileInk} strokeWidth="0.7" />
                      {innerDepth}
                    </g>
                  );
                case 'maria_chiquinha':
                default:
                  return (
                    <g fill={hair}>
                      <path d="M12,21 C12,10 36,10 36,21 L34,32 L14,32 Z" />
                      <path d="M12,15 C5,17 3,29 7,42 C10,39 11,30 12,20 Z" />
                      <path d="M36,15 C43,17 45,29 41,42 C38,39 37,30 36,20 Z" />
                      <circle cx="12" cy="16" r="2" fill={gold} stroke={tileInk} strokeWidth="0.7" />
                      <circle cx="36" cy="16" r="2" fill={gold} stroke={tileInk} strokeWidth="0.7" />
                      {innerDepth}
                    </g>
                  );
              }
            })()
          ) : kind === 'hairFront' ? (
            (() => {
              switch (id) {
                case 'buzz':
                case 'afro_linha':
                  return (
                    <g fill={hair}>
                      <path d="M10,26 C10,11 38,11 38,26 C35,20 31,17 24,17 C17,17 13,20 10,26 Z" />
                      {id === 'afro_linha' && <path d="M15,17 L33,17" fill="none" stroke={hairHi} strokeWidth="1.2" opacity="0.6" />}
                    </g>
                  );
                case 'baby_hair':
                  return (
                    <g fill="none" stroke={hair} strokeWidth="2.2">
                      <path d="M10,25 C12,12 36,12 38,25" />
                      <path d="M12,22 C16,27 20,24 21,19 M21,21 C23,25 25,25 27,21 M36,22 C32,27 28,24 27,19" strokeWidth="1.7" />
                    </g>
                  );
                case 'sponge_frente':
                case 'afro_franja':
                  return (
                    <g fill={hair}>
                      <path
                        d={
                          id === 'afro_franja'
                            ? 'M8,28 C6,14 14,7 24,8 C34,7 42,14 40,28 C36,24 31,26 27,23 C24,27 21,27 18,23 C14,26 11,24 8,28 Z'
                            : 'M9,25 C7,15 13,9 19,10 C22,7 26,7 29,10 C35,9 41,15 39,25 C34,19 28,19 24,20 C20,19 14,19 9,25 Z'
                        }
                      />
                    </g>
                  );
                case 'nago_frontal':
                case 'fulani_frontal':
                case 'tranca_tiara':
                  return (
                    <g fill={hair}>
                      <path d="M9,24 C9,10 39,10 39,24 C33,17 15,17 9,24 Z" />
                      {id === 'tranca_tiara' ? (
                        [13, 18, 24, 30, 35].map((x, k) => (
                          <ellipse key={x} cx={x} cy={17 - Math.sin((k / 4) * Math.PI) * 3} rx="3.1" ry="2.2" />
                        ))
                      ) : (
                        <>
                          <path d="M12,18 L11,34 M18,16 L18,29 M30,16 L30,29 M36,18 L37,34" strokeWidth="1.8" />
                          {id === 'fulani_frontal' && (
                            <>
                              <circle cx="11" cy="34" r="1.9" fill={gold} stroke={tileInk} strokeWidth="0.6" />
                              <circle cx="37" cy="34" r="1.9" fill={gold} stroke={tileInk} strokeWidth="0.6" />
                            </>
                          )}
                        </>
                      )}
                    </g>
                  );
                case 'locs_curtos_frente':
                case 'twists_frente':
                case 'box_braids_frente':
                case 'dreads_frente': {
                  const yEnd = id === 'locs_curtos_frente' ? 27 : id === 'twists_frente' ? 32 : 37;
                  return (
                    <g fill={hair}>
                      <path d="M9,22 C9,9 39,9 39,22 C33,16 15,16 9,22 Z" />
                      {[12, 18, 24, 30, 36].map((x, i) => (
                        <g key={x}>
                          <path d={`M${x - 1.8},15 L${x - 1.6},${yEnd - (i % 2) * 2} Q${x},${yEnd + 2} ${x + 1.6},${yEnd - (i % 2) * 2} L${x + 1.8},15 Z`} fill={i % 2 === 0 ? hair : hairMid} />
                          {id === 'box_braids_frente' && (x === 12 || x === 36) && (
                            <circle cx={x} cy={yEnd - 2} r="1.6" fill={gold} stroke="none" />
                          )}
                        </g>
                      ))}
                    </g>
                  );
                }
                case 'cachinhos':
                case 'franja_enrolada':
                case 'cachos_franja':
                case 'cachos_cortina':
                  return (
                    <g fill={hair}>
                      {id === 'cachos_cortina' ? (
                        <path d="M6,37 C5,14 14,7 24,11 C34,7 43,14 42,37 C37,37 33,30 28,23 C25,20 24,17 24,17 C24,17 23,20 20,23 C15,30 11,37 6,37 Z" />
                      ) : id === 'franja_enrolada' ? (
                        <>
                          <path d="M9,23 C9,9 39,9 39,23 C33,18 15,18 9,23 Z" />
                          {[14, 21, 27, 34].map((x, i) => (
                            <path key={x} d={`M${x - 2.6},19 C${x - 3.6},25 ${x - 2.5},29 ${x},29 C${x + 2.5},29 ${x + 3.6},25 ${x + 2.6},19 Z`} fill={i % 2 === 0 ? hair : hairMid} />
                          ))}
                        </>
                      ) : (
                        <path d="M8,27 C8,9 40,9 40,27 C36,31 32,26 29,24 C27,30 21,30 19,24 C16,26 12,31 8,27 Z" />
                      )}
                    </g>
                  );
                case 'ondas':
                case 'cortina_curta':
                case 'cortina':
                case 'repartida':
                case 'franja_ondulada_longa':
                case 'dupla_ponta':
                  return (
                    <g fill={hair}>
                      {id === 'ondas' ? (
                        <path d="M8,26 C8,9 40,9 40,26 C35,21 30,24 26,20 C24,18 22,20 18,24 C13,21 10,25 8,26 Z" />
                      ) : id === 'dupla_ponta' ? (
                        <path d="M8,27 C8,9 40,9 40,27 C35,22 30,19 27,19 C28,26 30,32 33,36 C28,33 25,26 24,18 C23,26 20,33 15,36 C18,32 20,26 21,19 C18,19 13,22 8,27 Z" />
                      ) : id === 'cortina_curta' ? (
                        <path d="M8,28 C8,10 17,7 24,11 C31,7 40,10 40,28 C34,24 29,20 24,15 C19,20 14,24 8,28 Z" />
                      ) : (
                        <path
                          d={
                            id === 'franja_ondulada_longa'
                              ? 'M6,38 C5,13 14,7 24,11 C34,7 43,13 42,38 C36,37 31,28 24,17 C17,28 12,37 6,38 Z'
                              : 'M6,34 C5,14 14,7 24,11 C34,7 43,14 42,34 C36,34 30,27 24,17 C18,27 12,34 6,34 Z'
                          }
                        />
                      )}
                      <path d="M21,14 C17,19 13,24 9,29 M27,14 C31,19 35,24 39,29" fill="none" stroke={hairDeep} strokeWidth="1.2" />
                    </g>
                  );
                case 'topete':
                case 'topete_baguncado':
                case 'penteado_tras':
                case 'entradas_marcadas':
                  return (
                    <g fill={hair}>
                      {id === 'topete_baguncado' ? (
                        <path d="M9,26 C7,14 14,5 21,6 L24,9 L28,5 L32,9 C38,10 41,17 39,26 C32,16 16,16 9,26 Z" />
                      ) : id === 'entradas_marcadas' ? (
                        <path d="M9,26 C9,10 39,10 39,26 C36,20 34,17 30,16 C28,16 26,19 24,22 C22,19 20,16 18,16 C14,17 12,20 9,26 Z" />
                      ) : (
                        <path d="M9,26 C8,12 18,4 28,6 C36,8 40,15 39,26 C32,16 16,16 9,26 Z" />
                      )}
                    </g>
                  );
                case 'curta_v':
                case 'franja_coracao':
                case 'arco':
                case 'reta':
                case 'franja_rala':
                  return (
                    <g fill={hair}>
                      {id === 'franja_coracao' || id === 'curta_v' ? (
                        <path d="M8,26 C8,8 40,8 40,26 C35,22 30,20 27,21 L24,28 L21,21 C18,20 13,22 8,26 Z" />
                      ) : id === 'franja_rala' ? (
                        <path d="M8,26 C8,8 40,8 40,26 L34,20 L32,27 L27,20 L24,28 L21,20 L16,27 L14,20 Z" />
                      ) : id === 'arco' ? (
                        <path d="M8,26 C8,8 40,8 40,26 Q24,18 8,26 Z" />
                      ) : (
                        <path d="M8,25 C8,8 40,8 40,25 Q24,28 8,25 Z" />
                      )}
                      <path d="M18,13 L17,22 M24,12 L24,23 M30,13 L31,22" fill="none" stroke={hairDeep} strokeWidth="1.1" />
                    </g>
                  );
                case 'hime':
                case 'emo':
                case 'mista':
                  return (
                    <g fill={hair}>
                      {id === 'hime' ? (
                        <path d="M8,36 L8,18 C8,8 40,8 40,18 L40,36 L34,36 L34,21 L14,21 L14,36 Z" />
                      ) : id === 'emo' ? (
                        <path d="M8,32 C8,8 40,8 40,23 C33,21 24,29 12,34 Z" />
                      ) : (
                        <path d="M8,31 C8,8 40,8 40,25 C34,21 30,22 26,26 C23,20 17,28 11,33 Z" />
                      )}
                    </g>
                  );
                case 'lateral_esq':
                case 'lateral_dir':
                case 'franja_lateral_suave':
                  return (
                    <g fill={hair}>
                      <path
                        d={
                          id === 'lateral_dir'
                            ? 'M40,28 C40,8 8,8 8,23 C19,18 29,23 40,28 Z'
                            : 'M8,28 C8,8 40,8 40,23 C29,18 19,23 8,28 Z'
                        }
                      />
                    </g>
                  );
                case 'mecha_central':
                  return (
                    <g fill={hair}>
                      <path d="M8,26 C8,9 40,9 40,26 C34,20 29,20 27,23 L24,33 L21,23 C19,20 14,20 8,26 Z" />
                    </g>
                  );
                case 'espetada':
                case 'desfiada':
                  return (
                    <path d="M7,27 C8,9 40,9 41,27 L34,20 L31,30 L25,21 L20,31 L16,20 Z" fill={hair} />
                  );
                case 'franja_pluma':
                case 'baguncada':
                default:
                  return (
                    <g fill={hair}>
                      <path d="M8,26 C8,9 40,9 40,26 C33,20 27,21 24,26 C21,21 15,20 8,26 Z" />
                      <path d="M16,14 L15,21 M24,13 L24,24 M32,14 L33,21" fill="none" stroke={hairDeep} strokeWidth="1.1" />
                    </g>
                  );
              }
            })()
          ) : kind === 'hairSide' ? (
            (() => {
              switch (id) {
                case 'undercut_raspado':
                  return (
                    <g fill={hairDeep}>
                      <path d="M10,13 L15,15 L15,25 L10,23 Z" />
                      <path d="M38,13 L33,15 L33,25 L38,23 Z" />
                    </g>
                  );
                case 'baby_hair_lat':
                  return (
                    <g fill="none" stroke={hair} strokeWidth="2.1">
                      <path d="M12,13 C8,18 8,24 13,25" />
                      <path d="M36,13 C40,18 40,24 35,25" />
                    </g>
                  );
                case 'afro_lateral':
                  return (
                    <g fill={hair}>
                      <path d="M12,10 C5,12 4,21 7,25 C5,29 8,34 14,32 C16,25 16,16 14,10 Z" />
                      <path d="M36,10 C43,12 44,21 41,25 C43,29 40,34 34,32 C32,25 32,16 34,10 Z" />
                    </g>
                  );
                case 'twists_lat':
                case 'fulani_lat':
                case 'dreads_lat':
                case 'trancas':
                case 'tranca_dupla_contas': {
                  const yEnd = id === 'twists_lat' || id === 'fulani_lat' ? 37 : 42;
                  const thick = id === 'tranca_dupla_contas';
                  return (
                    <g fill={hair}>
                      {[11, 37].map((x) => (
                        <g key={x}>
                          <rect x={x - (thick ? 2.8 : 2)} y="10" width={thick ? 5.6 : 4} height={yEnd - 10} rx="2" />
                          {thick && <rect x={x + (x < 24 ? -5 : 1)} y="12" width="3.4" height="24" rx="1.5" fill={hairMid} />}
                          {(id === 'fulani_lat' || id === 'tranca_dupla_contas') && (
                            <>
                              <circle cx={x} cy={yEnd - 4} r="2.1" fill={gold} stroke={tileInk} strokeWidth="0.6" />
                              <circle cx={x} cy={yEnd - 1} r="1.8" fill={cream} stroke={tileInk} strokeWidth="0.6" />
                            </>
                          )}
                        </g>
                      ))}
                    </g>
                  );
                }
                case 'enrolado':
                case 'cachos_longos_lat':
                case 'espiral_lateral': {
                  const long = id !== 'enrolado';
                  return (
                    <g fill={hair}>
                      <path d={`M14,9 C7,14 7,21 11,24 C6,29 8,${long ? 39 : 35} 14,${long ? 42 : 36} C17,33 17,21 17,11 Z`} />
                      <path d={`M34,9 C41,14 41,21 37,24 C42,29 40,${long ? 39 : 35} 34,${long ? 42 : 36} C31,33 31,21 31,11 Z`} />
                    </g>
                  );
                }
                case 'pluma':
                case 'fio_fino_curto':
                case 'fino':
                  return (
                    <g fill={hair}>
                      <path d="M12,10 C8,16 7,25 11,31 C14,27 15,19 15,12 Z" />
                      <path d="M36,10 C40,16 41,25 37,31 C34,27 33,19 33,12 Z" />
                    </g>
                  );
                case 'curto_ponta':
                case 'ponta_virada':
                  return (
                    <g fill={hair}>
                      <path d="M13,10 C9,18 6,27 4,30 C9,31 14,27 16,13 Z" />
                      <path d="M35,10 C39,18 42,27 44,30 C39,31 34,27 32,13 Z" />
                    </g>
                  );
                case 'hime':
                case 'hime_curto': {
                  const yEnd = id === 'hime_curto' ? 28 : 34;
                  return (
                    <g fill={hair}>
                      <path d={`M9,10 L15,10 L14,${yEnd} L8,${yEnd} Z`} />
                      <path d={`M33,10 L39,10 L40,${yEnd} L34,${yEnd} Z`} />
                    </g>
                  );
                }
                case 'mecha_unica':
                case 'assimetrico':
                case 'assimetrico_unico_longo': {
                  const single = id !== 'assimetrico';
                  const yEnd = id === 'mecha_unica' ? 35 : 42;
                  return (
                    <g fill={hair}>
                      <path d={`M12,9 C7,17 6,29 9,${yEnd} C14,34 15,23 16,12 Z`} />
                      {!single && <path d="M36,9 C40,15 41,22 37,27 C34,23 33,17 32,12 Z" />}
                    </g>
                  );
                }
                case 'mecha_listrada':
                  return (
                    <g fill={hair}>
                      <path d="M12,9 C7,16 5,30 9,42 C14,36 15,24 16,12 Z" />
                      <path d="M36,9 C41,16 43,30 39,42 C34,36 33,24 32,12 Z" />
                      <path d="M9,22 L14,22 M8,29 L13,29 M34,22 L39,22 M35,29 L40,29" stroke={gold} strokeWidth="2.1" />
                    </g>
                  );
                case 'presilhas':
                  return (
                    <g fill={hair}>
                      <path d="M12,9 C7,16 5,29 9,41 C14,35 15,24 16,12 Z" />
                      <path d="M36,9 C41,16 43,29 39,41 C34,35 33,24 32,12 Z" />
                      <rect x="8" y="19" width="7" height="3.2" rx="1.2" fill={gold} stroke={tileInk} strokeWidth="0.7" />
                      <rect x="33" y="19" width="7" height="3.2" rx="1.2" fill={gold} stroke={tileInk} strokeWidth="0.7" />
                    </g>
                  );
                case 'desfiado_lat':
                case 'mecha_grossa_curva':
                case 'ondulado_lat':
                case 'volumoso':
                case 'longo':
                case 'aberto':
                default:
                  return (
                    <g fill={hair}>
                      <path d="M12,9 C7,16 5,29 9,41 C14,35 15,24 16,12 Z" />
                      <path d="M36,9 C41,16 43,29 39,41 C34,35 33,24 32,12 Z" />
                      <path d="M11,18 C9,24 9,30 11,35 M37,18 C39,24 39,30 37,35" fill="none" stroke={hairDeep} strokeWidth="1.2" />
                    </g>
                  );
              }
            })()
          ) : (() => {
            switch (id) {
              case 'afro_puff_topo':
                return (
                  <g fill={hair}>
                    <path d="M24,6 C29,5 34,9 35,14 C38,18 36,24 31,26 L17,26 C12,24 10,18 13,14 C14,9 19,5 24,6 Z" />
                    <path d="M16,25 Q24,22 32,25" fill="none" stroke={gold} strokeWidth="2.4" />
                  </g>
                );
              case 'afro_puff_duplo':
              case 'maria_chiquinha_cacheada':
                return (
                  <g fill={hair}>
                    <circle cx="12" cy="17" r="7.5" />
                    <circle cx="36" cy="17" r="7.5" />
                    <path d="M13,24 Q17,22 20,25 M28,25 Q31,22 35,24" fill="none" stroke={gold} strokeWidth="2.1" />
                  </g>
                );
              case 'bantu_topo':
                return (
                  <g fill={hair}>
                    <circle cx="15" cy="19" r="5" />
                    <circle cx="24" cy="15" r="5.5" />
                    <circle cx="33" cy="19" r="5" />
                  </g>
                );
              case 'tranca_coroa':
                return (
                  <g fill={hair}>
                    {[12, 18, 24, 30, 36].map((x, k) => (
                      <ellipse key={x} cx={x} cy={22 - Math.sin((k / 4) * Math.PI) * 5} rx="3.8" ry="2.6" />
                    ))}
                  </g>
                );
              case 'coques_trancados':
              case 'coques_duplos':
                return (
                  <g fill={hair}>
                    <circle cx="13" cy="16" r="7.2" />
                    <circle cx="35" cy="16" r="7.2" />
                    {id === 'coques_trancados' && (
                      <path d="M9,16 Q13,12 17,16 M31,16 Q35,12 39,16" fill="none" stroke={hairDeep} strokeWidth="1.5" />
                    )}
                    <path d="M9,22 Q13,20 17,22 M31,22 Q35,20 39,22" fill="none" stroke={gold} strokeWidth="2" />
                  </g>
                );
              case 'locs_pineapple':
                return (
                  <g fill={hair}>
                    <path d="M22,25 C17,17 11,11 7,14 C11,17 16,20 20,26 Z" />
                    <path d="M24,25 C21,15 19,8 15,9 C17,14 20,19 22,25 Z" />
                    <path d="M26,25 C26,15 28,8 32,9 C31,14 29,19 27,25 Z" />
                    <path d="M28,25 C33,17 39,11 41,14 C37,17 32,20 29,26 Z" />
                    <path d="M18,26 Q24,23 30,26" fill="none" stroke={gold} strokeWidth="2.2" />
                  </g>
                );
              case 'trancas_maria_chiquinha':
                return (
                  <g fill={hair}>
                    {[12, 36].map((bx) => (
                      <g key={bx}>
                        {[17, 23, 29, 35].map((yy) => (
                          <ellipse key={yy} cx={bx} cy={yy} rx="3.4" ry="3.6" />
                        ))}
                        <circle cx={bx} cy="13" r="2" fill={gold} stroke={tileInk} strokeWidth="0.6" />
                      </g>
                    ))}
                  </g>
                );
              case 'trancao_baixo':
                return (
                  <g fill={hair}>
                    {[13, 20, 27, 34].map((yy, k) => (
                      <ellipse key={yy} cx={24 + (k % 2 ? 2 : -2)} cy={yy} rx="5" ry="4.5" />
                    ))}
                    <path d="M21,38 L27,38 L24,44 Z" />
                  </g>
                );
              case 'coroa_desfiada':
                return (
                  <path d="M12,26 C10,16 15,8 21,9 L24,12 L27,7 L31,12 C36,9 40,16 37,26 C31,21 17,21 12,26 Z" fill={hair} />
                );
              case 'meio_coque':
              case 'coque_baguncado':
                return (
                  <g fill={hair}>
                    <ellipse cx="24" cy="18" rx="8.5" ry="6.5" />
                    {id === 'coque_baguncado' && <path d="M15,16 L10,19 M33,16 L38,19" stroke={hair} strokeWidth="2.3" />}
                    <path d="M17,23 Q24,21 31,23" fill="none" stroke={gold} strokeWidth="2" />
                  </g>
                );
              case 'coque_lateral':
                return (
                  <g fill={hair}>
                    <circle cx="33" cy="17" r="7.5" />
                    <path d="M28,22 Q33,20 38,22" fill="none" stroke={gold} strokeWidth="2" />
                  </g>
                );
              case 'rabo_alto_topo':
              case 'rabo_lateral_topo':
              case 'rabo_baixo_topo':
                return (
                  <g fill={hair}>
                    <path
                      d={
                        id === 'rabo_baixo_topo'
                          ? 'M22,12 C33,14 38,26 34,41 L24,41 C27,31 26,22 20,16 Z'
                          : id === 'rabo_lateral_topo'
                            ? 'M20,11 C34,12 42,22 39,39 C34,37 33,27 29,20 C26,16 22,14 18,14 Z'
                            : 'M18,14 C28,5 41,14 40,36 C35,34 33,24 30,18 C27,13 22,13 18,14 Z'
                      }
                    />
                    <circle cx="20" cy="13" r="2.3" fill={gold} stroke={tileInk} strokeWidth="0.7" />
                  </g>
                );
              case 'maria_chiquinha_alta':
                return (
                  <g fill={hair}>
                    <path d="M15,12 C7,13 4,24 8,39 C12,35 13,26 15,17 Z" />
                    <path d="M33,12 C41,13 44,24 40,39 C36,35 35,26 33,17 Z" />
                    <circle cx="15" cy="14" r="2.2" fill={gold} stroke={tileInk} strokeWidth="0.7" />
                    <circle cx="33" cy="14" r="2.2" fill={gold} stroke={tileInk} strokeWidth="0.7" />
                  </g>
                );
              case 'duplo':
                return (
                  <path d="M24,30 C21,18 28,8 35,11 C29,14 27,21 27,30 C25,20 18,12 13,15 C19,17 22,22 24,30 Z" fill={hair} />
                );
              case 'coracao':
                return (
                  <path d="M24,30 C16,22 15,10 21,11 C24,12 24,16 24,16 C24,16 24,12 27,11 C33,10 32,22 24,30 Z" fill={hair} />
                );
              case 'raio':
                return (
                  <path d="M23,32 L19,21 L27,19 L22,9 L31,19 L23,23 L26,32 Z" fill={hair} />
                );
              case 'folha':
                return (
                  <g>
                    <path d="M24,33 L24,19" fill="none" stroke="#15803d" strokeWidth="2.4" />
                    <path d="M24,21 C15,14 15,7 23,12 Z" fill="#4ade80" />
                    <path d="M24,20 C33,13 33,7 25,12 Z" fill="#22c55e" />
                  </g>
                );
              case 'espiga':
                return (
                  <path d="M21,32 L18,12 L24,20 L30,10 L27,32 Z" fill={hair} />
                );
              case 'antena':
                return (
                  <path d="M23,33 C21,21 27,12 34,9" fill="none" stroke={hair} strokeWidth="3.2" />
                );
              case 'curvo':
              default:
                return (
                  <path d="M24,32 C21,19 28,8 36,11 C29,15 27,22 29,32 Z" fill={hair} />
                );
            }
          })()}
        </g>
      ) : kind === 'eyes' ? (
        <g strokeLinecap="round" strokeLinejoin="round">
          {id === 'fechado' || id === 'fechado_feliz' || id === 'alegre' || id === 'arco' || id === 'piscando' ? (
            <>
              <path
                d={id === 'fechado' ? 'M6,24 Q24,35 42,24' : 'M6,29 Q24,14 42,29'}
                fill="none"
                stroke={darkLine}
                strokeWidth="3.6"
              />
              {id === 'piscando' && (
                <path d="M38,24 L43,20 M35,22 L39,17" stroke={darkLine} strokeWidth="2.4" />
              )}
            </>
          ) : (
            <>
              <path
                d={
                  id === 'felino' || id === 'duro'
                    ? 'M5,26 C11,13 33,12 43,19 C35,34 11,34 5,26 Z'
                    : id === 'sonolento' || id === 'encapuzado' || id === 'semicerrado'
                      ? 'M6,22 L42,22 C40,35 28,36 24,36 C16,36 8,35 6,22 Z'
                      : id === 'grande_gacha' || id === 'surpreso' || id === 'redondo' || id === 'gacha_brilho' || id === 'gacha_estrela'
                        ? 'M6,24 C9,11 39,11 42,24 C39,37 9,37 6,24 Z'
                        : id === 'melancolico'
                          ? 'M6,21 C12,13 36,15 42,28 C32,36 12,34 6,21 Z'
                          : id === 'estreito' || id === 'olho_clinico'
                            ? 'M5,24 C12,17 36,17 43,24 C36,31 12,31 5,24 Z'
                            : 'M5,25 C10,12 38,12 43,25 C38,35 10,35 5,25 Z'
                }
                fill={id === 'vazio' ? '#E8DEC8' : '#F3EBDA'}
                stroke={tileInk}
                strokeWidth="2.4"
              />
              <circle
                cx="24"
                cy={id === 'sonolento' || id === 'encapuzado' || id === 'semicerrado' ? '27' : '24.5'}
                r={id === 'grande_gacha' || id === 'gacha_brilho' || id === 'gacha_estrela' ? '9.6' : id === 'estreito' ? '6.6' : '8.8'}
                fill={id === 'vazio' ? '#C7B8A1' : eye}
              />
              {id !== 'vazio' && (
                <circle
                  cx="24"
                  cy={id === 'sonolento' || id === 'encapuzado' || id === 'semicerrado' ? '27' : '25'}
                  r={id === 'surpreso' ? '2.8' : '4.0'}
                  fill="#3B1E11"
                />
              )}
              <circle cx="20.0" cy="21.0" r={id.includes('gacha') || id.includes('brilh') ? '3.0' : '2.5'} fill="#FFFDF8" />
              {(id.includes('gacha') || id.includes('brilh') || id === 'meigo' || id === 'picrew_doce') && (
                <circle cx="27.8" cy="28.2" r="1.4" fill="#FFFDF8" />
              )}
              <path
                d={
                  id === 'sonolento' || id === 'encapuzado' || id === 'semicerrado'
                    ? 'M5,22 L43,22'
                    : id === 'felino' || id === 'duro'
                      ? 'M5,26 C11,12 33,11 44,17'
                      : id === 'melancolico'
                        ? 'M5,20 C12,12 36,14 43,28'
                        : id === 'estreito' || id === 'olho_clinico'
                          ? 'M5,24 C12,16 36,16 43,24'
                          : 'M5,25 C10,11 38,11 43,25'
                }
                fill="none"
                stroke={darkLine}
                strokeWidth={id === 'cilios' ? '3.8' : '3.3'}
              />
              {id === 'cilios' && (
                <path d="M39,23 L45,17 M36,19 L41,13" stroke={darkLine} strokeWidth="2.4" />
              )}
            </>
          )}
        </g>
      ) : kind === 'pupil' ? (
        <g>
          <circle cx="24" cy="24" r="14.5" fill={eye} stroke={darkLine} strokeWidth="2.0" />
          {id === 'gato' || id === 'fenda_dragao' ? (
            <ellipse cx="24" cy="24" rx={id === 'fenda_dragao' ? '2.0' : '3.0'} ry="11.5" fill="#1F120C" />
          ) : id === 'estrela' ? (
            <polygon points="24,13 27,20.5 35,21 29,26 31,34 24,29.5 17,34 19,26 13,21 21,20.5" fill="#FFFDF8" />
          ) : id === 'coracao' ? (
            <path d="M24,33 C15,27 14,18 19,17 C22,16.4 24,19 24,19 C24,19 26,16.4 29,17 C34,18 33,27 24,33 Z" fill="#FDA4AF" />
          ) : id === 'diamante' ? (
            <polygon points="24,13 31,24 24,35 17,24" fill="#1F120C" />
          ) : id === 'anel' || id === 'duplo_anel' ? (
            <g fill="none" stroke="#FFFDF8" strokeWidth="2.2">
              <circle cx="24" cy="24" r="8" />
              {id === 'duplo_anel' && <circle cx="24" cy="24" r="4" />}
            </g>
          ) : id === 'cruz' || id === 'mira' ? (
            <g stroke="#FFFDF8" strokeWidth="2.4" strokeLinecap="round">
              <line x1="24" y1="14" x2="24" y2="34" />
              <line x1="14" y1="24" x2="34" y2="24" />
              {id === 'mira' && <circle cx="24" cy="24" r="7" fill="none" strokeWidth="1.6" />}
            </g>
          ) : id === 'lua' ? (
            <path d="M26,15 A9,9 0 1,0 26,33 A7,7 0 1,1 26,15 Z" fill="#FFFDF8" />
          ) : id === 'espiral' ? (
            <path d="M24,24 C24,21 28,21 28,24 C28,29 19,29 19,23 C19,16 31,16 31,24" fill="none" stroke="#1F120C" strokeWidth="2.2" />
          ) : id === 'floral' || id === 'sol' || id === 'engrenagem' ? (
            <g stroke="#FFFDF8" strokeWidth="2.2" strokeLinecap="round">
              <circle cx="24" cy="24" r="4.5" fill="#1F120C" stroke="none" />
              <line x1="24" y1="12" x2="24" y2="16" />
              <line x1="24" y1="32" x2="24" y2="36" />
              <line x1="12" y1="24" x2="16" y2="24" />
              <line x1="32" y1="24" x2="36" y2="24" />
            </g>
          ) : id === 'nenhum' ? (
            <circle cx="24" cy="24" r="10" fill="#FFFDF8" fillOpacity="0.45" />
          ) : (
            <>
              <circle cx="24" cy="24" r={id === 'brilho' ? '5.2' : '5.6'} fill="#2A160D" />
              <circle cx="18.5" cy="18.5" r={id === 'brilho' ? '3.5' : '2.8'} fill="#FFFDF8" />
              <circle cx="29" cy="29" r="1.5" fill="#FFFDF8" />
            </>
          )}
        </g>
      ) : kind === 'eyebrows' ? (
        <g stroke={brightLine} strokeLinecap="round" fill="none">
          <path
            d={
              id === 'brava' || id === 'dramatica'
                ? 'M5,18 L20,27 M43,18 L28,27'
                : id === 'triste'
                  ? 'M5,27 L20,19 M43,27 L28,19'
                  : id === 'arqueada' || id === 'gacha_alta'
                    ? 'M5,27 Q13,15 21,23 M27,23 Q35,15 43,27'
                    : id === 'reta' || id === 'serena_reta'
                      ? 'M5,24 L20,24 M28,24 L43,24'
                      : id === 'levantada'
                        ? 'M5,25 Q13,22 20,24 M28,22 Q36,14 43,21'
                        : 'M6,25 Q13,19 21,23 M27,23 Q35,19 42,25'
            }
            strokeWidth={id === 'grossa' ? 4.4 : id === 'fina' || id === 'dupla_fina' ? 2.0 : 3.2}
          />
          {id.includes('corte') && (
            <line x1="34" y1="18" x2="37" y2="26" stroke="#0B0D11" strokeWidth="2.8" />
          )}
        </g>
      ) : kind === 'nose' ? (
        <g strokeLinecap="round" strokeLinejoin="round">
          {id === 'ponto' ? (
            <>
              <path d="M24,20 L29,27 L24,30 Z" fill={noseShadow} stroke="none" opacity="0.85" />
              <path d="M20,27 Q24,30.5 28,27" fill="none" stroke={noseLine} strokeWidth="2.5" />
              <circle cx="22.5" cy="24.5" r="1.5" fill={noseHi} opacity="0.7" />
            </>
          ) : id === 'gacha_min' ? (
            <>
              <path d="M23,20 L27,26 L24,28 Z" fill={noseShadow} stroke="none" opacity="0.8" />
              <path d="M23,20 L27,26 L23,28" fill="none" stroke={noseLine} strokeWidth="2.4" />
            </>
          ) : id === 'traco' ? (
            <>
              <path d="M23,10 L27,28 Q24,33 19,30 Q22,26 23,10 Z" fill={noseShadow} stroke="none" opacity="0.78" />
              <path d="M25,10 C26,18 26.8,24 26.2,28 C25.6,31 22.5,32 20,30.5" fill="none" stroke={noseLine} strokeWidth="2.7" />
            </>
          ) : id === 'sombra' ? (
            <>
              <path d="M24,10 C26,18 29,24 30,28 C27,32 21,32 19,29 C22,27 23,19 24,10 Z" fill={noseShadow} stroke="none" opacity="0.92" />
              <path d="M25,15 Q28,24 29,29 Q24,32 20,30" fill="none" stroke={noseLine} strokeWidth="2.2" />
              <line x1="22" y1="13" x2="22" y2="26" stroke={noseHi} strokeWidth="1.5" opacity="0.55" />
            </>
          ) : id === 'botao' ? (
            <>
              <path d="M24,15 L29,26 Q24,32 18,28 Q21,23 24,15 Z" fill={noseShadow} stroke="none" opacity="0.82" />
              <path d="M17,27 C20,32 28,32 31,27" fill="none" stroke={noseLine} strokeWidth="2.5" />
              <path d="M18,26 Q20,23.5 22,24 M30,26 Q28,23.5 26,24" fill="none" stroke={noseLine} strokeWidth="1.9" opacity="0.85" />
              <ellipse cx="23" cy="24.5" rx="2.4" ry="1.5" fill={noseHi} opacity="0.65" />
            </>
          ) : id === 'fino' ? (
            <>
              <path d="M24,8 L28,28 L29,31 Q24,33 20,30 L24,28 Z" fill={noseShadow} stroke="none" opacity="0.86" />
              <path d="M25,9 L27,27 Q27.5,30.5 21.5,32" fill="none" stroke={noseLine} strokeWidth="2.5" />
              <line x1="22.5" y1="11" x2="22.5" y2="25" stroke={noseHi} strokeWidth="1.4" opacity="0.58" />
            </>
          ) : id === 'curvo' ? (
            <>
              <path d="M24,12 C25.5,20 29,24 30.5,27 Q24,32 18,28.5 Z" fill={noseShadow} stroke="none" opacity="0.85" />
              <path d="M25,12 Q26,21 29.5,26.5 C30,30 24,32.5 19.5,30" fill="none" stroke={noseLine} strokeWidth="2.5" />
            </>
          ) : id === 'aquilino' ? (
            <>
              <path d="M24,9 C28,15 28.5,22 30.5,28 L24,33 L19,30 Z" fill={noseShadow} stroke="none" opacity="0.9" />
              <path d="M24.5,10 C28.5,16 28.5,23 27,27.5 C26,31 23,33 19.5,30.5" fill="none" stroke={noseLine} strokeWidth="2.6" />
            </>
          ) : id === 'romano' ? (
            <>
              <path d="M23.5,8 L30,20 L31.5,28.5 Q24,33 17,29.5 Q21,30 23.5,8 Z" fill={noseShadow} stroke="none" opacity="0.9" />
              <path d="M24.5,9.5 L28.5,20 L29,28 Q24,32.5 18.5,29.5" fill="none" stroke={noseLine} strokeWidth="2.6" />
              <path d="M16.5,28.5 Q18.5,30.5 20.5,29.5 M27.5,29.5 Q29.5,30.5 31.5,28.5" fill="none" stroke={noseLine} strokeWidth="2.0" />
            </>
          ) : id === 'largo' || id === 'sculpt_largo' ? (
            <>
              <path d="M24,10 C27,18 31,24 34,28 Q24,33 14,28 Q19,29 24,10 Z" fill={noseShadow} stroke="none" opacity="0.86" />
              <path d="M25,11 Q27.5,20 29,26" fill="none" stroke={noseLine} strokeWidth="2.3" />
              <path d="M14.5,28 C17,24.5 20,25 21,27.5 M33.5,28 C31,24.5 28,25 27,27.5" fill="none" stroke={noseLine} strokeWidth="2.2" />
              <path d="M16.5,29.5 Q24,33 31.5,29.5" fill="none" stroke={noseLine} strokeWidth="2.5" />
            </>
          ) : id === 'anime_sombra' ? (
            <>
              <polygon points="23,14 30,28 23,31" fill={noseShadow} stroke="none" opacity="0.92" />
              <path d="M25,17 L29,28 L22,30" fill="none" stroke={noseLine} strokeWidth="2.4" />
            </>
          ) : id === 'pontudo' ? (
            <>
              <path d="M23,10 L31,26 L23,31 Z" fill={noseShadow} stroke="none" opacity="0.9" />
              <path d="M24,10.5 L30.5,26 L21,30" fill="none" stroke={noseLine} strokeWidth="2.6" />
            </>
          ) : (
            <>
              <path d="M24,10 C26,18 29,24 30.5,28 Q24,33 17.5,29 Q21.5,30 24,10 Z" fill={noseShadow} stroke="none" opacity="0.86" />
              <path d="M24.5,11 C25.5,18 26.8,24 26.2,27.5 Q24,31.5 19.8,29.5" fill="none" stroke={noseLine} strokeWidth="2.5" />
              <path d="M17,28.5 Q18.5,30.5 20.5,29.5 M27.5,29.5 Q29.5,30.5 31,28.5" fill="none" stroke={noseLine} strokeWidth="2.0" />
            </>
          )}
        </g>
      ) : kind === 'mouth' ? (
        <g stroke={brightLine} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
          {id === 'aberto' || id === 'risada' || id === 'sorriso_dente' || id === 'sorriso_gacha' ? (
            <>
              <path d="M8,19 Q24,23 40,19 C38,35 10,35 8,19 Z" fill="#B5493C" />
              <path d="M13,20 Q24,22.5 35,20 L33,24.5 L15,24.5 Z" fill="#F2EAD9" stroke="none" />
            </>
          ) : id === 'surpreso' || id === 'assobio' || id === 'chibi_o' || id === 'bocejo' ? (
            <ellipse cx="24" cy="24" rx={id === 'bocejo' ? '6.5' : '5.5'} ry={id === 'bocejo' ? '7.5' : '5.5'} fill="#B5493C" />
          ) : id === 'triste' || id === 'beicinho' ? (
            <path d="M11,29 Q24,19 37,29" fill="none" />
          ) : id === 'gato' ? (
            <path d="M8,22 Q16,30 24,22 Q32,30 40,22" fill="none" />
          ) : id === 'lingua' ? (
            <g>
              <path d="M9,21 Q24,27 39,21" fill="none" />
              <path d="M19,24 C19,34 29,34 29,24 Z" fill="#D45B5B" />
            </g>
          ) : id === 'presa' || id === 'dupla_presa' ? (
            <g>
              <path d="M9,22 Q24,28 39,22" fill="none" />
              <polygon points="15,24 17.5,31 20,24" fill="#F2EAD9" stroke="none" />
              {id === 'dupla_presa' && <polygon points="28,24 30.5,31 33,24" fill="#F2EAD9" stroke="none" />}
            </g>
          ) : id === 'neutro' || id === 'calmo' || id === 'serio' || id === 'determinado' ? (
            <line x1="10" y1="25" x2="38" y2="25" />
          ) : id === 'sereno_labios' || id === 'batom' ? (
            <g>
              <path d="M10,24 Q17,19 24,22 Q31,19 38,24 Q24,33 10,24 Z" fill="#BA5247" />
              <path d="M10,24 Q24,26 38,24" fill="none" />
            </g>
          ) : (
            <path d="M9,22 Q24,31 39,22" fill="none" />
          )}
        </g>
      ) : kind === 'faceDetail' ? (
        <g>
          {id.includes('piercing') ? (
            <g fill="none" stroke="#E4E4E7" strokeWidth="2.8" strokeLinecap="round">
              {id === 'piercing_septo' ? (
                <path d="M18,22 A6,6 0 1,0 30,22" />
              ) : id === 'piercing_ponte' ? (
                <>
                  <line x1="14" y1="24" x2="34" y2="24" />
                  <circle cx="14" cy="24" r="2.6" fill="#E4E4E7" />
                  <circle cx="34" cy="24" r="2.6" fill="#E4E4E7" />
                </>
              ) : (
                <>
                  <circle cx="24" cy="24" r="7" />
                  <circle cx="24" cy="31" r="2.6" fill="#E4E4E7" />
                </>
              )}
            </g>
          ) : id.includes('pinta') ? (
            <circle cx="24" cy="24" r="4.5" fill={id === 'pinta_testa' ? '#E05263' : '#9B5135'} />
          ) : id === 'tatuagem_pescoco' ? (
            <g fill="none" stroke="#9CA3AF" strokeWidth="2.4" strokeLinecap="round">
              <path d="M24,10 L29,24 L24,38 L19,24 Z" />
              <line x1="13" y1="24" x2="35" y2="24" />
            </g>
          ) : (
            <>
              <ellipse cx="13" cy="25" rx="8" ry="5" fill={blushInk} opacity="0.72" />
              <ellipse cx="35" cy="25" rx="8" ry="5" fill={blushInk} opacity="0.72" />
              {id.includes('nariz') && <ellipse cx="24" cy="24" rx="7" ry="4.2" fill={blushInk} opacity="0.65" />}
              {id.includes('sarda') && (
                <g fill={id === 'sardas_douradas' ? gold : '#C26341'}>
                  <circle cx="10" cy="24" r="1.4" />
                  <circle cx="14" cy="27" r="1.4" />
                  <circle cx="17" cy="23" r="1.4" />
                  <circle cx="31" cy="23" r="1.4" />
                  <circle cx="34" cy="27" r="1.4" />
                  <circle cx="38" cy="24" r="1.4" />
                </g>
              )}
            </>
          )}
        </g>
      ) : kind === 'outfit' ? (
        <g stroke={tileInk} strokeWidth="1.5" strokeLinejoin="round">
          {id === 'ombro_caido' ? (
            <path d="M4,31 Q24,35 44,31 L45,42 L3,42 Z" fill={cream} />
          ) : id === 'regata_alcinha' ? (
            <g>
              <line x1="12" y1="10" x2="10" y2="33" stroke={brightLine} strokeWidth="2.2" />
              <line x1="36" y1="10" x2="38" y2="33" stroke={brightLine} strokeWidth="2.2" />
              <path d="M4,42 L9,29 Q24,37 39,29 L44,42 Z" fill={cream} />
            </g>
          ) : id === 'regata' ? (
            <path d="M6,14 L12,14 C13,34 35,34 36,14 L42,14 L44,42 L4,42 Z" fill={cream} />
          ) : id === 'decote_v' ? (
            <path d="M5,23 L16,17 L24,31 L32,17 L43,23 L45,42 L3,42 Z" fill={cream} />
          ) : id === 'gola_corrente' ? (
            <g>
              <path d="M5,22 L16,15 Q24,24 32,15 L43,22 L45,42 L3,42 Z" fill={cream} />
              <path d="M15,18 Q24,27 33,18" fill="none" stroke={gold} strokeWidth="2.2" strokeDasharray="2 1.2" />
            </g>
          ) : id === 'camisa_aberta' ? (
            <g>
              <path d="M4,22 L17,13 L24,21 L31,13 L44,22 L45,42 L3,42 Z" fill={cream} />
              <path d="M17,13 L20,25 L24,21 L28,25 L31,13" fill={creamShade} />
              <line x1="24" y1="21" x2="24" y2="42" />
            </g>
          ) : id === 'listrada_gola' ? (
            <g>
              <path d="M4,23 L17,15 Q24,18 31,15 L44,23 L45,42 L3,42 Z" fill={cream} />
              <path d="M16,12 Q24,14 32,12 L33,17 Q24,19 15,17 Z" fill={gold} />
              <line x1="6" y1="28" x2="42" y2="28" stroke={gold} strokeWidth="3.5" />
              <line x1="4" y1="36" x2="44" y2="36" stroke={gold} strokeWidth="3.5" />
            </g>
          ) : id === 'gola_alta' ? (
            <g>
              <path d="M4,24 L16,17 L32,17 L44,24 L45,42 L3,42 Z" fill={cream} />
              <rect x="16" y="10" width="16" height="8" rx="2" fill={cream} />
            </g>
          ) : id === 'sueter' ? (
            <g>
              <path d="M4,24 L15,16 Q24,22 33,16 L44,24 L45,42 L3,42 Z" fill="#C78A5B" />
              <path d="M15,16 Q24,23 33,16" fill="none" stroke={cream} strokeWidth="3" />
              <line x1="15" y1="26" x2="15" y2="40" stroke="#A66A3E" strokeWidth="2" strokeDasharray="3 2" />
              <line x1="33" y1="26" x2="33" y2="40" stroke="#A66A3E" strokeWidth="2" strokeDasharray="3 2" />
            </g>
          ) : id === 'moletom' ? (
            <g>
              <path d="M4,24 L14,16 L34,16 L44,24 L45,42 L3,42 Z" fill="#5E6B7E" />
              <path d="M13,15 Q24,25 35,15 L32,23 Q24,27 16,23 Z" fill="#465161" />
              <line x1="20" y1="23" x2="19" y2="35" stroke={cream} strokeWidth="1.8" />
              <line x1="28" y1="23" x2="29" y2="35" stroke={cream} strokeWidth="1.8" />
            </g>
          ) : id === 'jaqueta' || id === 'couro' ? (
            <g>
              <path d="M4,23 L16,14 L32,14 L44,23 L45,42 L3,42 Z" fill={id === 'couro' ? '#2A2324' : '#4C5A4C'} />
              <polygon points="16,14 23,25 14,27" fill={id === 'couro' ? '#403638' : creamShade} />
              <polygon points="32,14 25,25 34,27" fill={id === 'couro' ? '#403638' : creamShade} />
              <line x1="24" y1="23" x2="24" y2="42" stroke="#D4D4D8" strokeWidth="1.8" />
            </g>
          ) : id === 'trench' || id === 'blazer' ? (
            <g>
              <path d="M4,23 L16,13 L32,13 L44,23 L45,42 L3,42 Z" fill={id === 'trench' ? '#B89B72' : '#353C4A'} />
              <polygon points="18,16 24,33 30,16" fill={cream} />
              <circle cx="20" cy="34" r="1.4" fill={tileInk} stroke="none" />
              <circle cx="28" cy="34" r="1.4" fill={tileInk} stroke="none" />
            </g>
          ) : id === 'colegial' ? (
            <g>
              <path d="M4,24 L15,15 L33,15 L44,24 L45,42 L3,42 Z" fill="#2A3A59" />
              <polygon points="12,17 24,29 36,17 31,14 24,22 17,14" fill={cream} />
              <polygon points="21,26 27,26 25,35 23,35" fill="#C9412E" />
            </g>
          ) : id === 'esportivo' ? (
            <g>
              <path d="M4,23 L16,14 L32,14 L44,23 L45,42 L3,42 Z" fill="#2B5E8C" />
              <line x1="7" y1="24" x2="4" y2="41" stroke={cream} strokeWidth="2.6" />
              <line x1="41" y1="24" x2="44" y2="41" stroke={cream} strokeWidth="2.6" />
              <line x1="24" y1="15" x2="24" y2="42" stroke={cream} strokeWidth="1.5" />
            </g>
          ) : id === 'vestido' ? (
            <g>
              <path d="M12,12 L15,24 M36,12 L33,24" stroke={cream} strokeWidth="2.2" />
              <path d="M5,42 L9,25 Q17,31 24,25 Q31,31 39,25 L43,42 Z" fill="#D97B8A" />
            </g>
          ) : id === 'gotico' || id === 'realeza' ? (
            <g>
              <path d="M4,24 L16,15 L32,15 L44,24 L45,42 L3,42 Z" fill={id === 'realeza' ? '#4F243B' : '#231D26'} />
              <rect x="17" y="10" width="14" height="7" fill={id === 'realeza' ? gold : cream} />
              <polygon points="24,21 28,28 24,35 20,28" fill={id === 'realeza' ? gold : '#B91C1C'} />
            </g>
          ) : id === 'mago' || id === 'sacerdote' ? (
            <g>
              <path d="M4,24 L14,13 L34,13 L44,24 L45,42 L3,42 Z" fill={id === 'mago' ? '#2A2F63' : '#EFE8DB'} />
              <path d="M14,13 L24,31 L34,13" fill="none" stroke={gold} strokeWidth="2.4" />
            </g>
          ) : id === 'armadura' || id === 'paladino' ? (
            <g>
              <path d="M4,24 L14,15 L34,15 L44,24 L45,42 L3,42 Z" fill="#94A3B8" />
              <path d="M4,24 Q10,16 17,20 L14,28 Z M44,24 Q38,16 31,20 L34,28 Z" fill={id === 'paladino' ? gold : '#CBD5E1'} />
              <line x1="24" y1="18" x2="24" y2="41" stroke="#475569" strokeWidth="1.8" />
            </g>
          ) : id === 'kimono' || id === 'samurai' ? (
            <g>
              <path d="M4,23 L16,14 L32,14 L44,23 L45,42 L3,42 Z" fill={id === 'samurai' ? '#7F1D1D' : '#315A6B'} />
              <path d="M16,14 L32,37 L28,42 L13,20 Z" fill={cream} />
              <path d="M32,14 L22,29" stroke={cream} strokeWidth="2.4" />
            </g>
          ) : id === 'cyber' ? (
            <g>
              <path d="M4,24 L15,12 L33,12 L44,24 L45,42 L3,42 Z" fill="#1E293B" />
              <path d="M15,12 L24,25 L33,12" fill="none" stroke="#22D3EE" strokeWidth="2.4" />
              <line x1="8" y1="31" x2="18" y2="31" stroke="#22D3EE" strokeWidth="2" />
            </g>
          ) : id === 'tunica' || id === 'assassino' || id === 'pirata' || id === 'militar' ? (
            <g>
              <path d="M4,23 L16,14 L32,14 L44,23 L45,42 L3,42 Z" fill={id === 'militar' ? '#364538' : id === 'assassino' ? '#25262B' : '#7A543E'} />
              <line x1="12" y1="18" x2="36" y2="39" stroke={id === 'militar' ? gold : '#4A3124'} strokeWidth="3.2" />
            </g>
          ) : (
            <g>
              <path d="M4,24 L16,16 Q24,23 32,16 L44,24 L45,42 L3,42 Z" fill={cream} />
              <path d="M16,16 Q24,24 32,16" fill="none" strokeWidth="2.5" />
              {id === 'camiseta_estampada' && (
                <g stroke="none">
                  <rect x="11" y="29" width="3.5" height="9" fill="#D96B3E" />
                  <rect x="16.5" y="29" width="3.5" height="9" fill="#D96B3E" />
                  <rect x="26" y="29" width="10" height="9" fill="#C7A37E" />
                </g>
              )}
            </g>
          )}
        </g>
      ) : kind === 'collar' ? (
        <g stroke={tileInk} strokeWidth="1.5" strokeLinejoin="round">
          {id === 'blazer_floral' ? (
            <g>
              <path d="M4,23 L16,15 L21,41 L3,41 Z M44,23 L32,15 L27,41 L45,41 Z" fill={cream} />
              <path d="M13,16 L20,33 L14,34 Z M35,16 L28,33 L34,34 Z" fill="#2A5854" />
              <circle cx="14" cy="24" r="2.6" fill="#E06D3E" stroke="none" />
              <circle cx="34" cy="24" r="2.6" fill="#E06D3E" stroke="none" />
            </g>
          ) : id === 'flanela' ? (
            <g>
              <path d="M4,22 L17,14 L21,41 L3,41 Z M44,22 L31,14 L27,41 L45,41 Z" fill="#D8CFC2" />
              <line x1="6" y1="26" x2="20" y2="26" stroke={taupe} strokeWidth="2.4" />
              <line x1="28" y1="26" x2="42" y2="26" stroke={taupe} strokeWidth="2.4" />
              <line x1="12" y1="19" x2="12" y2="41" stroke={taupe} strokeWidth="2" />
              <line x1="36" y1="19" x2="36" y2="41" stroke={taupe} strokeWidth="2" />
            </g>
          ) : id === 'moletom_bicolor' || id === 'moletom_ziper' || id === 'moletom_ombro' ? (
            <g>
              <path d="M10,16 Q24,11 38,16 L45,28 L40,41 L8,41 L3,28 Z" fill="#3B2B23" />
              <path d={id === 'moletom_ombro' ? 'M4,25 Q24,33 44,25 L40,41 L8,41 Z' : 'M15,24 L33,24 L35,41 L13,41 Z'} fill={cream} />
              {id === 'moletom_ziper' && <line x1="24" y1="16" x2="24" y2="41" stroke="#D4D4D8" strokeWidth="2" />}
            </g>
          ) : id === 'suspensorios' ? (
            <g fill={cream}>
              <rect x="11" y="13" width="5.5" height="22" rx="1.5" />
              <rect x="31.5" y="13" width="5.5" height="22" rx="1.5" />
              <rect x="8" y="34" width="32" height="6" rx="1.5" />
            </g>
          ) : id === 'cinto_cintura' || id === 'cinto_peito' ? (
            <g fill="#5C3D2E">
              {id === 'cinto_peito' ? (
                <path d="M8,16 L39,37 L35,41 L4,20 Z" />
              ) : (
                <rect x="6" y="29" width="36" height="7" rx="1.5" />
              )}
              <rect x="20" y={id === 'cinto_peito' ? '25' : '28'} width="8" height="9" rx="1" fill="none" stroke={gold} strokeWidth="2.2" />
            </g>
          ) : id === 'avental_babado' || id === 'camada_decote' || id === 'ombro_unico' ? (
            <g>
              <path d="M4,25 L14,18 L34,18 L44,25 L45,41 L3,41 Z" fill={darkFabric} />
              <path d={id === 'ombro_unico' ? 'M7,21 L42,37' : 'M14,18 Q19,34 24,34 Q29,34 34,18'} fill="none" stroke={cream} strokeWidth="4.2" />
            </g>
          ) : id === 'uniforme_botoes' || id === 'blazer_aberto' || id === 'jaqueta_gola' ? (
            <g>
              <path d="M4,24 L15,15 L33,15 L44,24 L45,41 L3,41 Z" fill={id === 'jaqueta_gola' ? '#475569' : cream} />
              <rect x="16" y="10" width="16" height="7" fill={darkFabric} />
              <circle cx="24" cy="27" r="1.8" fill={gold} stroke="none" />
              <circle cx="24" cy="34" r="1.8" fill={gold} stroke="none" />
            </g>
          ) : id === 'colete_floral' || id === 'colete_trico' ? (
            <g>
              <path d="M12,13 L18,13 L24,26 L30,13 L36,13 L37,41 L11,41 Z" fill={id === 'colete_trico' ? '#7D8B74' : '#3E5E54'} />
              {id === 'colete_floral' && <circle cx="17" cy="30" r="2.2" fill="#E88B6E" stroke="none" />}
            </g>
          ) : id === 'capa' || id === 'corrente_capa' || id === 'capuz' ? (
            <g>
              <path d="M4,25 L13,15 L35,15 L44,25 L46,42 L2,42 Z" fill="#3D2C3A" />
              {id === 'corrente_capa' && <path d="M15,18 Q24,26 33,18" fill="none" stroke={gold} strokeWidth="2.2" />}
              {id === 'capuz' && <path d="M11,15 Q24,29 37,15" fill="none" stroke={creamShade} strokeWidth="3" />}
            </g>
          ) : id === 'manto_pele' || id === 'manto_dragao' || id === 'ombreira' ? (
            <g>
              <path d="M5,23 Q15,13 24,20 Q33,13 43,23 L41,34 Q24,27 7,34 Z" fill={id === 'manto_dragao' ? '#7F1D1D' : cream} />
            </g>
          ) : id === 'cachecol' || id === 'cachecol_tricot' || id === 'xale' || id === 'estola' ? (
            <g fill={id === 'estola' ? '#584B78' : '#C95A49'}>
              <ellipse cx="24" cy="20" rx="16" ry="7" />
              <path d="M27,24 L35,24 L37,41 L28,41 Z" />
            </g>
          ) : id === 'laco' || id === 'gargantilha_laco' || id === 'gravata' || id === 'bandana' ? (
            <g fill="#C95A49">
              {id === 'gravata' ? (
                <polygon points="21,12 27,12 26,19 29,39 24,43 19,39 22,19" />
              ) : id === 'bandana' ? (
                <polygon points="9,17 39,17 24,35" />
              ) : (
                <>
                  <polygon points="10,16 22,23 10,30" />
                  <polygon points="38,16 26,23 38,30" />
                  <circle cx="24" cy="23" r="3" />
                </>
              )}
            </g>
          ) : (
            <g>
              <path d="M4,22 L16,15 L19,41 L3,41 Z M44,22 L32,15 L29,41 L45,41 Z" fill={cream} />
              <path d="M5,27 L14,22 L14,41 L4,41 Z M43,27 L34,22 L34,41 L44,41 Z" fill={taupe} stroke="none" />
            </g>
          )}
        </g>
      ) : kind === 'headgear' ? (
        <g stroke={tileInk} strokeWidth="1.6" strokeLinejoin="round">
          {id === 'touca_pompom' || id === 'touca' ? (
            <g fill={cream}>
              {id === 'touca_pompom' && <circle cx="24" cy="9" r="5" fill="#4A3224" />}
              <path d="M9,31 C9,14 39,14 39,31 L40,39 Q24,33 8,39 Z" />
              <path d="M8,34 Q24,28 40,34" fill="none" />
            </g>
          ) : id === 'ushanka' ? (
            <g fill={cream}>
              <path d="M10,11 L38,11 L41,40 L34,40 L33,20 L15,20 L14,40 L7,40 Z" />
              <rect x="11" y="9" width="26" height="9" rx="3" fill={creamShade} />
            </g>
          ) : id === 'chapeu_vaqueiro' || id === 'chapeu_palha' || id === 'chapeu_bruxa' || id === 'cartola' ? (
            <g fill={id === 'chapeu_bruxa' || id === 'cartola' ? '#3B2F38' : cream}>
              <path d={id === 'chapeu_bruxa' ? 'M12,28 L24,6 L36,28 Z' : 'M13,27 L16,12 Q24,15 32,12 L35,27 Z'} />
              <path d="M4,28 Q24,36 44,26 Q24,29 4,28 Z" />
            </g>
          ) : id === 'hijab' || id === 'hijab_justo' ? (
            <g fill={cream}>
              <path d="M10,24 C10,8 38,8 38,24 L40,42 L8,42 Z" />
              <ellipse cx="24" cy="22" rx="8.5" ry="10.5" fill="#0B0D11" />
            </g>
          ) : id === 'flores' || id === 'flor_lateral' || id === 'broto_flor' ? (
            <g>
              <circle cx="17" cy="18" r="5" fill={cream} />
              <circle cx="31" cy="18" r="5" fill={cream} />
              <circle cx="17" cy="29" r="5" fill={cream} />
              <circle cx="31" cy="29" r="5" fill={cream} />
              <circle cx="24" cy="23.5" r="5" fill="#E5A93B" />
            </g>
          ) : id === 'cogumelo' ? (
            <g>
              <path d="M6,34 C11,15 37,15 42,34 Q24,26 6,34 Z" fill="#C9412E" />
              <circle cx="17" cy="23" r="2.8" fill={cream} stroke="none" />
              <circle cx="27" cy="20" r="3.2" fill={cream} stroke="none" />
              <circle cx="34" cy="26" r="2.4" fill={cream} stroke="none" />
            </g>
          ) : id.includes('laco') || id.includes('lacinhos') || id.includes('fitas') ? (
            <g fill={cream}>
              <path d="M24,24 L8,13 C6,21 6,27 8,35 Z" />
              <path d="M24,24 L40,13 C42,21 42,27 40,35 Z" />
              <rect x="20" y="20" width="8" height="8" rx="2" />
            </g>
          ) : id === 'tiara' || id === 'coroa' || id === 'coroa_espinhos' ? (
            <polygon points="7,34 9,15 17,24 24,11 31,24 39,15 41,34" fill={gold} />
          ) : id === 'aureola' ? (
            <ellipse cx="24" cy="22" rx="17" ry="6.5" fill="none" stroke={gold} strokeWidth="3.6" />
          ) : id.includes('chifres') ? (
            <g fill="#4A2E2B">
              <path d="M13,34 C7,25 7,13 13,8 C13,16 15,24 19,30 Z" />
              <path d="M35,34 C41,25 41,13 35,8 C35,16 33,24 29,30 Z" />
            </g>
          ) : id === 'fone' ? (
            <g fill="none" stroke={cream} strokeWidth="3">
              <path d="M10,27 C10,12 38,12 38,27" />
              <rect x="5" y="23" width="7" height="14" rx="3" fill="#475569" stroke={tileInk} strokeWidth="1.6" />
              <rect x="36" y="23" width="7" height="14" rx="3" fill="#475569" stroke={tileInk} strokeWidth="1.6" />
            </g>
          ) : (
            <g fill={cream}>
              <path d="M7,30 Q24,13 41,27 L38,36 Q24,31 10,37 Z" />
            </g>
          )}
        </g>
      ) : kind === 'necklace' ? (
        <g stroke={tileInk} strokeWidth="1.6" strokeLinejoin="round">
          {id === 'gravata' || id === 'gravata_bolo' ? (
            <polygon points="20,9 28,9 26,18 30,39 24,43 18,39 22,18" fill={cream} />
          ) : id === 'laco_borboleta' || id === 'laco_fita' ? (
            <g fill={cream}>
              <polygon points="8,16 22,24 8,32" />
              <polygon points="40,16 26,24 40,32" />
              <rect x="20" y="20" width="8" height="8" rx="2" />
            </g>
          ) : id === 'choker' || id === 'choker_laco' || id === 'gargantilha_renda' ? (
            <g>
              <rect x="9" y="20" width="30" height="7" rx="3" fill="#3B2F2F" stroke={cream} strokeWidth="1.5" />
              <circle cx="24" cy="28" r="3" fill={gold} />
            </g>
          ) : id === 'perolas' ? (
            <g fill={cream}>
              <circle cx="11" cy="20" r="2.6" />
              <circle cx="16" cy="25" r="2.8" />
              <circle cx="24" cy="28" r="3.2" />
              <circle cx="32" cy="25" r="2.8" />
              <circle cx="37" cy="20" r="2.6" />
            </g>
          ) : id === 'dogtag' || id === 'camafeu' ? (
            <g>
              <path d="M12,13 Q24,25 36,13" fill="none" stroke={cream} strokeWidth="2" />
              <rect x="19" y="22" width="10" height="14" rx="2.5" fill={gold} />
            </g>
          ) : id === 'lua' ? (
            <g>
              <path d="M10,16 Q24,28 38,16" fill="none" stroke={cream} strokeWidth="2.2" />
              <path d="M26,22 A6,6 0 1,0 26,34 A4.5,4.5 0 1,1 26,22 Z" fill={gold} />
            </g>
          ) : (
            <g fill="none" stroke={cream} strokeWidth="2.4">
              <path d="M10,16 Q24,33 38,16" />
              <circle cx="24" cy="29" r="3.8" fill={gold} stroke={tileInk} strokeWidth="1.4" />
            </g>
          )}
        </g>
      ) : kind === 'glasses' ? (
        <g fill="none" stroke="#E8DEC8" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          {id === 'monoculo' ? (
            <>
              <circle cx="24" cy="22" r="10" fill="#93C5FD" fillOpacity="0.22" />
              <line x1="34" y1="24" x2="38" y2="41" stroke={gold} strokeWidth="1.8" />
            </>
          ) : id === 'tapa_olho' ? (
            <>
              <line x1="6" y1="16" x2="42" y2="31" stroke="#52525B" strokeWidth="2.5" />
              <path d="M14,17 Q24,15 34,17 Q34,34 24,34 Q14,34 14,17 Z" fill="#27272A" stroke="#E4E4E7" strokeWidth="1.8" />
            </>
          ) : id === 'visor' || id === 'meia_mascara' ? (
            <path d="M6,17 L42,17 L39,30 L27,30 L24,25 L21,30 L9,30 Z" fill="#22D3EE" fillOpacity="0.28" stroke="#22D3EE" />
          ) : id === 'coracao' ? (
            <>
              <path d="M13,30 C7,25 7,17 11,17 C13,17 13,19 13,19 C13,19 15,17 17,17 C21,17 20,25 13,30 Z" fill="#FDA4AF" fillOpacity="0.3" stroke="#FDA4AF" />
              <path d="M35,30 C29,25 28,17 32,17 C34,17 35,19 35,19 C35,19 36,17 38,17 C42,17 41,25 35,30 Z" fill="#FDA4AF" fillOpacity="0.3" stroke="#FDA4AF" />
              <line x1="20" y1="22" x2="28" y2="22" stroke="#FDA4AF" />
            </>
          ) : id === 'aviador' || id === 'escuro' ? (
            <>
              <path d="M5,18 L21,18 C21,30 16,33 11,32 C6,31 5,25 5,18 Z" fill={id === 'escuro' ? '#18181B' : '#93C5FD'} fillOpacity={id === 'escuro' ? 0.85 : 0.25} />
              <path d="M27,18 L43,18 C43,25 42,31 37,32 C32,33 27,30 27,18 Z" fill={id === 'escuro' ? '#18181B' : '#93C5FD'} fillOpacity={id === 'escuro' ? 0.85 : 0.25} />
              <line x1="21" y1="20" x2="27" y2="20" />
            </>
          ) : (
            <>
              <rect
                x="5"
                y="17"
                width="16"
                height="14"
                rx={id.includes('redondo') ? 8 : id === 'octagonal' ? 4 : 2.5}
                fill="#93C5FD"
                fillOpacity="0.22"
              />
              <rect
                x="27"
                y="17"
                width="16"
                height="14"
                rx={id.includes('redondo') ? 8 : id === 'octagonal' ? 4 : 2.5}
                fill="#93C5FD"
                fillOpacity="0.22"
              />
              <line x1="21" y1="23" x2="27" y2="23" />
            </>
          )}
        </g>
      ) : (
        <g stroke={tileInk} strokeWidth={sw} strokeLinejoin="round">
          <path d="M8,33 Q24,27 40,33 L35,14 Q24,9 13,14 Z" fill={cream} />
          <line x1="6" y1="33" x2="42" y2="33" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}

function OptionSection({
  title,
  options,
  value,
  onChange,
  columns,
  rightSlot,
  colorPicker,
  thumbKind,
  previewColors,
  isHidden,
  onToggleHidden,
}: {
  title: string;
  options: AvatarOption[];
  value: string;
  onChange: (id: string) => void;
  columns?: 3 | 4 | 5;
  rightSlot?: React.ReactNode;
  colorPicker?: {
    label?: string;
    value: string;
    onChange: (hex: string) => void;
  };
  thumbKind?: ThumbKind;
  previewColors?: ThumbColors;
  isHidden?: boolean;
  onToggleHidden?: () => void;
}) {
  const [colorOpen, setColorOpen] = useState(false);
  const isVisualTileGrid = Boolean(thumbKind && previewColors);
  const gridCls = isVisualTileGrid
    ? 'grid-cols-4 sm:grid-cols-5'
    : columns === 5
      ? 'grid-cols-3 sm:grid-cols-5'
      : columns === 4
        ? 'grid-cols-2 sm:grid-cols-4'
        : columns === 3
          ? 'grid-cols-2 sm:grid-cols-3'
          : 'grid-cols-3 sm:grid-cols-4';
  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <h3 className="text-xs font-medium text-[var(--cg-ink-muted)] truncate">{title}</h3>
          {onToggleHidden && (
            <AccessibleTooltip
              content={isHidden ? `Mostrar ${title}` : `Esconder ${title}`}
              side="top"
            >
              <button
                type="button"
                onClick={onToggleHidden}
                aria-label={isHidden ? `Mostrar ${title}` : `Esconder ${title}`}
                aria-pressed={Boolean(isHidden)}
                className={`inline-flex items-center justify-center w-5 h-5 rounded-md border transition-colors shrink-0 ${
                  isHidden
                    ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                    : 'border-transparent text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-[var(--cg-surface-soft)]'
                }`}
              >
                {isHidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </AccessibleTooltip>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {rightSlot}
          {colorPicker && (
            <ColorTriggerChip
              label={colorPicker.label || 'Cor'}
              value={colorPicker.value}
              open={colorOpen}
              onClick={() => setColorOpen((v) => !v)}
            />
          )}
        </div>
      </div>
      {colorPicker && colorOpen && (
        <div className="p-2.5 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/80">
          <ChromaticTrianglePicker
            color={colorPicker.value}
            onChange={colorPicker.onChange}
            size={168}
            swatches={[]}
            compact
            hideNativePicker
          />
        </div>
      )}
      <div className={`grid ${gridCls} gap-1.5 transition-opacity ${isHidden ? 'opacity-50' : ''}`}>
        {options.map((opt) => {
          const active = opt.id === value;
          return isVisualTileGrid && thumbKind && previewColors ? (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChange(opt.id)}
              aria-label={opt.label}
              aria-pressed={active}
              title={opt.label}
              className={`aspect-square w-full p-1 rounded-md border bg-[#0B0D11] flex items-center justify-center transition-colors cursor-pointer ${
                active
                  ? 'border-red-600 ring-1 ring-red-600'
                  : 'border-[#1F242D] hover:border-[#3A4252]'
              }`}
            >
              <OptionThumbSvg kind={thumbKind} id={opt.id} colors={previewColors} />
            </button>
          ) : (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChange(opt.id)}
              className={`px-2 py-1.5 rounded-lg border text-[11px] truncate text-center transition-colors ${
                active
                  ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)] font-medium'
                  : 'border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink)] hover:border-[var(--cg-ink-muted)]'
              }`}
              title={opt.label}
            >
              <span className="block truncate">{opt.label}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function HairOrganizedPicker({
  title,
  options,
  value,
  onChange,
  thumbKind,
  previewColors,
  typeFilter,
  onTypeFilterChange,
  lengthFilter,
  onLengthFilterChange,
  isHidden,
  onToggleHidden,
}: {
  title: string;
  options: AvatarOption[];
  value: string;
  onChange: (id: string) => void;
  thumbKind?: ThumbKind;
  previewColors?: ThumbColors;
  typeFilter: HairTypeCategory | 'todos';
  onTypeFilterChange: (v: HairTypeCategory | 'todos') => void;
  lengthFilter: HairLengthCategory | 'todos';
  onLengthFilterChange: (v: HairLengthCategory | 'todos') => void;
  isHidden?: boolean;
  onToggleHidden?: () => void;
}) {
  const noneOpt = options.find((o) => o.id === 'nenhum');
  const isVisualTileGrid = Boolean(thumbKind && previewColors);
  const presentTypes = useMemo(() => {
    const set = new Set<HairTypeCategory>();
    for (const o of options) {
      if (o.hairType) set.add(o.hairType);
    }
    return HAIR_TYPE_FILTERS.filter(
      (f): f is { id: HairTypeCategory; label: string } => f.id !== 'todos' && set.has(f.id)
    );
  }, [options]);

  const presentLengths = useMemo(() => {
    const set = new Set<HairLengthCategory>();
    for (const o of options) {
      if (o.hairLength) set.add(o.hairLength);
    }
    return HAIR_LENGTH_FILTERS.filter(
      (f): f is { id: HairLengthCategory; label: string } => f.id !== 'todos' && set.has(f.id)
    );
  }, [options]);

  const effectiveType =
    typeFilter !== 'todos' && !presentTypes.some((t) => t.id === typeFilter)
      ? 'todos'
      : typeFilter;
  const effectiveLength =
    lengthFilter !== 'todos' && !presentLengths.some((l) => l.id === lengthFilter)
      ? 'todos'
      : lengthFilter;

  const { groups } = useMemo(
    () => filterAndGroupHairOptions(options, effectiveType, effectiveLength),
    [options, effectiveType, effectiveLength]
  );

  return (
    <section className="space-y-3">
      {/* Header with Eye visibility toggle + quick None button */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <h3 className="text-xs font-medium text-[var(--cg-ink-muted)] truncate">{title}</h3>
          {onToggleHidden && (
            <AccessibleTooltip
              content={isHidden ? `Mostrar ${title}` : `Esconder ${title}`}
              side="top"
            >
              <button
                type="button"
                onClick={onToggleHidden}
                aria-label={isHidden ? `Mostrar ${title}` : `Esconder ${title}`}
                aria-pressed={Boolean(isHidden)}
                className={`inline-flex items-center justify-center w-5 h-5 rounded-md border transition-colors shrink-0 ${
                  isHidden
                    ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                    : 'border-transparent text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-[var(--cg-surface-soft)]'
                }`}
              >
                {isHidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </AccessibleTooltip>
          )}
        </div>
        {noneOpt && !isVisualTileGrid && (
          <button
            type="button"
            onClick={() => onChange(noneOpt.id)}
            className={`px-2 py-0.5 rounded-md border text-[10px] font-medium transition-colors shrink-0 ${
              value === noneOpt.id
                ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                : 'border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
            }`}
          >
            {noneOpt.label}
          </button>
        )}
      </div>

      {/* Type & Length Filters */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Filtrar por tipo de cabelo">
          <button
            type="button"
            onClick={() => onTypeFilterChange('todos')}
            aria-pressed={effectiveType === 'todos'}
            className={`px-2 py-0.5 rounded-md border text-[10px] font-medium transition-colors ${
              effectiveType === 'todos'
                ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                : 'border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
            }`}
          >
            Todos
          </button>
          {presentTypes.map((tf) => {
            const active = effectiveType === tf.id;
            return (
              <button
                key={tf.id}
                type="button"
                onClick={() => onTypeFilterChange(active ? 'todos' : tf.id)}
                aria-pressed={active}
                className={`px-2 py-0.5 rounded-md border text-[10px] font-medium transition-colors ${
                  active
                    ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                    : 'border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                }`}
              >
                {tf.label}
              </button>
            );
          })}
        </div>

        {presentLengths.length > 1 && (
          <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Filtrar por comprimento">
            <span className="text-[10px] text-[var(--cg-ink-muted)] mr-0.5">Comprimento:</span>
            <button
              type="button"
              onClick={() => onLengthFilterChange('todos')}
              aria-pressed={effectiveLength === 'todos'}
              className={`px-2 py-0.5 rounded-md border text-[10px] font-medium transition-colors ${
                effectiveLength === 'todos'
                  ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                  : 'border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
              }`}
            >
              Todos
            </button>
            {presentLengths.map((lf) => {
              const active = effectiveLength === lf.id;
              return (
                <button
                  key={lf.id}
                  type="button"
                  onClick={() => onLengthFilterChange(active ? 'todos' : lf.id)}
                  aria-pressed={active}
                  className={`px-2 py-0.5 rounded-md border text-[10px] font-medium transition-colors ${
                    active
                      ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                      : 'border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                  }`}
                >
                  {lf.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Grouped Hair Options (ordered Short -> Medium -> Long inside each type) */}
      <div className={`space-y-3 transition-opacity ${isHidden ? 'opacity-50' : ''}`}>
        {groups.length === 0 ? (
          <div className="py-4 text-center text-[11px] text-[var(--cg-ink-muted)] border border-dashed border-[var(--cg-border)] rounded-lg">
            Nenhum estilo com esse filtro.{' '}
            <button
              type="button"
              onClick={() => {
                onTypeFilterChange('todos');
                onLengthFilterChange('todos');
              }}
              className="text-[var(--cg-accent-text)] hover:underline"
            >
              Limpar filtros
            </button>
          </div>
        ) : (
          groups.map((grp, grpIdx) => {
            const tileOptions =
              isVisualTileGrid && grpIdx === 0 && noneOpt
                ? [noneOpt, ...grp.options]
                : grp.options;
            return (
              <div key={grp.typeId} className="space-y-1.5">
                <h4 className="text-[10px] font-semibold uppercase tracking-wider text-[var(--cg-ink-muted)]">
                  {grp.label}
                </h4>
                <div
                  className={
                    isVisualTileGrid
                      ? 'grid grid-cols-4 sm:grid-cols-5 gap-1.5'
                      : 'grid grid-cols-3 sm:grid-cols-4 gap-1.5'
                  }
                >
                  {tileOptions.map((opt) => {
                    const active = opt.id === value;
                    const lenTag =
                      opt.hairLength === 'curto'
                        ? 'Curto'
                        : opt.hairLength === 'medio'
                          ? 'Médio'
                          : opt.hairLength === 'longo'
                            ? 'Longo'
                            : '';
                    const fullTitle = lenTag ? `${opt.label} (${lenTag})` : opt.label;
                    return isVisualTileGrid && thumbKind && previewColors ? (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onChange(opt.id)}
                        aria-label={opt.label}
                        aria-pressed={active}
                        title={fullTitle}
                        className={`aspect-square w-full p-1 rounded-md border bg-[#0B0D11] flex items-center justify-center transition-colors cursor-pointer ${
                          active
                            ? 'border-red-600 ring-1 ring-red-600'
                            : 'border-[#1F242D] hover:border-[#3A4252]'
                        }`}
                      >
                        <OptionThumbSvg kind={thumbKind} id={opt.id} colors={previewColors} />
                      </button>
                    ) : (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onChange(opt.id)}
                        className={`px-2 py-1.5 rounded-lg border text-[11px] truncate text-center transition-colors ${
                          active
                            ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)] font-medium'
                            : 'border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink)] hover:border-[var(--cg-ink-muted)]'
                        }`}
                        title={fullTitle}
                      >
                        <span className="block truncate">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}

function ColorPaletteSection({
  title,
  colors,
  value,
  onChange,
  rightSlot,
}: {
  title: string;
  colors: string[];
  value: string;
  onChange: (hex: string) => void;
  rightSlot?: React.ReactNode;
}) {
  const [triangleOpen, setTriangleOpen] = useState(false);

  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-medium text-[var(--cg-ink-muted)]">{title}</h3>
        <div className="flex items-center gap-2">
          {rightSlot}
          <ColorTriggerChip
            label="Personalizar"
            value={value}
            open={triangleOpen}
            onClick={() => setTriangleOpen((v) => !v)}
          />
        </div>
      </div>
      {triangleOpen && (
        <div className="p-2.5 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/80">
          <ChromaticTrianglePicker
            color={value}
            onChange={onChange}
            size={168}
            swatches={[]}
            compact
            hideNativePicker
          />
        </div>
      )}
      <div className="flex flex-wrap gap-1.5">
        {colors.map((hex) => {
          const selected = value.toLowerCase() === hex.toLowerCase();
          return (
            <button
              key={hex}
              type="button"
              onClick={() => onChange(hex)}
              title={hex}
              aria-label={`Cor ${hex}`}
              className={`relative w-6 h-6 rounded-md border overflow-hidden transition-transform cursor-pointer ${
                selected
                  ? 'border-[var(--cg-accent)] scale-110 ring-2 ring-[var(--cg-accent)]/40'
                  : 'border-[var(--cg-border)] hover:scale-105'
              }`}
            >
              <svg viewBox="0 0 24 24" className="w-full h-full block">
                <rect width="24" height="24" fill={hex} />
              </svg>
              {selected && <Check className="w-3 h-3 text-white drop-shadow absolute inset-0 m-auto" />}
            </button>
          );
        })}
      </div>
    </section>
  );
}

function ColorTriggerChip({
  label,
  value,
  open,
  onClick,
}: {
  label: string;
  value: string;
  open: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={open}
      aria-label={`${label} (${value.toUpperCase()})`}
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[11px] transition-colors cursor-pointer select-none ${
        open
          ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)] font-medium'
          : 'border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
      }`}
    >
      <span
        aria-hidden="true"
        className="w-3.5 h-3.5 rounded-sm border border-white/25 shrink-0"
        style={{ backgroundColor: value }}
      />
      <span>{label}</span>
    </button>
  );
}

function SliderField({
  label,
  value,
  min,
  max,
  step,
  format,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format?: (v: number) => string;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-[var(--cg-ink-muted)]">{label}</span>
        <span className="text-[var(--cg-ink)] tabular-nums font-mono text-[10px]">
          {format ? format(value) : value}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full accent-[var(--cg-accent)] h-1.5 cursor-pointer"
      />
    </label>
  );
}
