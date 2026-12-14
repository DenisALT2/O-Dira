import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  Check,
  Copy,
  Dices,
  Download,
  Eye,
  EyeOff,
  Feather,
  FileCode2,
  FlipHorizontal2,
  Glasses,
  Hand,
  Image as ImageIcon,
  LayoutGrid,
  Link2,
  Lock,
  Move,
  Plus,
  Redo2,
  RotateCcw,
  RotateCw,
  Save,
  Shirt,
  Smile,
  Sparkles,
  Trash2,
  Undo2,
  Unlock,
  Upload,
  User,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  CharacterAvatar,
  CharacterAvatarConfig,
  VaultNote,
} from '../../types/vault';
import {
  AVATAR_AGE_DETAILS,
  AVATAR_BACKDROPS,
  AVATAR_BACK_ACCESSORIES,
  AVATAR_BODY_TYPES,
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
  AVATAR_FRAMES,
  AVATAR_GLASSES,
  AVATAR_HAIR_AHOGE,
  AVATAR_HAIR_BACK,
  AVATAR_HAIR_COLOR_MODES,
  AVATAR_HAIR_FRONT,
  AVATAR_HAIR_SIDE,
  AVATAR_HAIR_STREAKS,
  AVATAR_HAND_PROPS,
  AVATAR_HEADGEAR,
  AVATAR_HYBRID_FANGS,
  AVATAR_HYBRID_HORNS,
  AVATAR_HYBRID_MARKS,
  AVATAR_HYBRID_WINGS,
  AVATAR_LIGHT_DIRS,
  AVATAR_MAKEUP,
  AVATAR_MOUTHS,
  AVATAR_NECKLACES,
  AVATAR_NOSES,
  AVATAR_OUTFITS,
  AVATAR_PUPILS,
  AVATAR_STYLE_PRESETS,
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
  randomizeAvatarConfig,
  RIM_LIGHT_PALETTE,
  SKIN_PALETTE,
  type AvatarCategoryKey,
  type AvatarOption,
  type HairLengthCategory,
  type HairTypeCategory,
} from '../../utils/avatarCatalog';
import {
  applyLineartDragDeform,
  applyModeMoveDrag,
  applyModeRotateDrag,
  applyMoveArrowStep,
  getMirrorPartId,
  resolveModeTargetKey,
  SCULPT_PART_LIST,
  type SculptPartId,
  type SculptToolMode,
} from '../../utils/avatarSculpt';
import { generateId } from '../../utils/vaultLogic';
import { triggerFileDownload } from '../../store/vaultDb';
import { AccessibleTooltip } from '../ui';
import { AvatarSvg } from './AvatarSvg';
import { ColorWheelPicker } from './ColorWheelPicker';
import { downloadImageAsWebp, svgElementToWebpBlob } from '../../utils/mediaConvert';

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
  onCloseStudio?: () => void;
  onNotify: (msg: string) => void;
}

type StudioTab = AvatarCategoryKey | 'presets';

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
  { id: 'roupa', label: 'Roupas', renderIcon: (c) => <Shirt className={c} /> },
  { id: 'acessorios', label: 'Acessórios', renderIcon: (c) => <Glasses className={c} /> },
  { id: 'cena', label: 'Cena', renderIcon: (c) => <ImageIcon className={c} /> },
  { id: 'presets', label: 'Presets', renderIcon: (c) => <LayoutGrid className={c} /> },
];

type LayerTargetKey =
  | 'cabelo_tras'
  | 'cabelo_lados'
  | 'cabelo_franja'
  | 'cabelo_topo';

type HairLayerPartId = 'hair_back' | 'hair_side' | 'hair_front' | 'hair_top';
type HairEditorSubTab = HairLayerPartId | 'cor';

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
      outfitColor: '#1d2432',
      outfitAccent: '#d4ad55',
      collarColor: '#262b5c',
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
      outfitColor: '#4f3222',
      outfitAccent: '#d4ad55',
      collarColor: '#b34232',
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
      outfitColor: '#163024',
      outfitAccent: '#b88332',
      collarColor: '#1f4d3a',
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
      outfitColor: '#0f172a',
      outfitAccent: '#ec4899',
      collarColor: '#1e3a6e',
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
      outfitColor: '#f0ede6',
      outfitAccent: '#be4b7a',
      collarColor: '#6e2448',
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
      outfitColor: '#12151e',
      outfitAccent: '#8f242c',
      collarColor: '#611922',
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
      outfitColor: '#2f394a',
      outfitAccent: '#7dd3fc',
      collarColor: '#1b496b',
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
      outfitColor: '#361217',
      outfitAccent: '#d4ad55',
      collarColor: '#995224',
      rimLightColor: '#fdba74',
      backdropColorA: '#1c0f0c',
      backdropColorB: '#5d2b18',
    },
  },
];

async function rasterizeSvgToPngDataUrl(svgEl: SVGSVGElement, size = 1024): Promise<string> {
  const clone = svgEl.cloneNode(true) as SVGSVGElement;
  clone.querySelectorAll('[data-sculpt-ui="true"]').forEach((node) => node.remove());
  const vb = (svgEl.getAttribute('viewBox') || '32 16 256 256').split(/\s+/).map(Number);
  const vbW = vb[2] || 256;
  const vbH = vb[3] || 256;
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
  const [hairEditorSubTab, setHairEditorSubTab] = useState<HairEditorSubTab>('hair_front');
  const [hairTypeFilter, setHairTypeFilter] = useState<HairTypeCategory | 'todos'>('todos');
  const [hairLengthFilter, setHairLengthFilter] = useState<HairLengthCategory | 'todos'>('todos');
  const [locks, setLocks] = useState<Partial<Record<AvatarCategoryKey, boolean>>>({});
  const [transparentExport, setTransparentExport] = useState(false);
  const [sculptTool, setSculptTool] = useState<SculptToolMode>('deform');
  const [activeSculptPart, setActiveSculptPart] = useState<SculptPartId | null>(null);
  const [hoveredSculptPart, setHoveredSculptPart] = useState<SculptPartId | null>(null);
  const [shiftHeld, setShiftHeld] = useState(false);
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
      skin: config.skinColor || '#e8bc96',
      hair: config.hairColor || '#262b5c',
      eye: config.eyeColorLeft || '#469ad4',
      outfit: config.outfitColor || '#1d2432',
      accent: config.outfitAccent || '#d4ad55',
      ink: config.outlineColor || '#181826',
    }),
    [
      config.skinColor,
      config.hairColor,
      config.eyeColorLeft,
      config.outfitColor,
      config.outfitAccent,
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

  const patch = (partial: Partial<CharacterAvatarConfig>) => {
    commitConfig({ ...config, ...partial });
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

  const applyHarmonicPalette = (palette: HarmonicPalette) => {
    patch(palette.patch);
    onNotify(`Paleta harmônica "${palette.label}" aplicada.`);
  };

  const randomizeSmart = () => {
    const pal = HARMONIC_PALETTES[Math.floor(Math.random() * HARMONIC_PALETTES.length)];
    const randomized = randomizeAvatarConfig(config, locks);
    const merged: CharacterAvatarConfig = {
      ...randomized,
      ...(!locks.corpo ? { skinColor: pal.patch.skinColor || randomized.skinColor, skinShadeColor: pal.patch.skinShadeColor || randomized.skinShadeColor } : {}),
      ...(!locks.cabelo
        ? {
            hairColor: pal.patch.hairColor || randomized.hairColor,
            hairTipColor: pal.patch.hairTipColor || randomized.hairTipColor,
            hairUseGradient: true,
          }
        : {}),
      ...(!locks.rosto
        ? {
            eyebrowColor: pal.patch.eyebrowColor || randomized.eyebrowColor,
            eyeColorLeft: pal.patch.eyeColorLeft || randomized.eyeColorLeft,
            eyeColorRight: pal.patch.eyeColorRight || randomized.eyeColorRight,
          }
        : {}),
      ...(!locks.roupa
        ? {
            outfitColor: pal.patch.outfitColor || randomized.outfitColor,
            outfitAccent: pal.patch.outfitAccent || randomized.outfitAccent,
            collarColor: pal.patch.collarColor || randomized.collarColor,
          }
        : {}),
      ...(!locks.cena
        ? {
            rimLightColor: pal.patch.rimLightColor || randomized.rimLightColor,
            backdropColorA: pal.patch.backdropColorA || randomized.backdropColorA,
            backdropColorB: pal.patch.backdropColorB || randomized.backdropColorB,
          }
        : {}),
    };
    commitConfig(merged);
    onNotify(`Personagem harmônico gerado (${pal.label}).`);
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

  // Reset editor when switching universes
  useEffect(() => {
    const first = avatars[0] || null;
    const cfg = first?.config ? normalizeAvatarConfig(first.config) : createDefaultAvatarConfig();
    setSelectedId(first?.id || null);
    setName(first?.name || 'Novo Personagem');
    setLinkedNoteId(first?.linkedNoteId || '');
    setConfig(cfg);
    setHistory([cfg]);
    setHistIdx(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [universeId]);

  const loadAvatar = (av: CharacterAvatar) => {
    const cfg = normalizeAvatarConfig(av.config);
    setSelectedId(av.id);
    setName(av.name);
    setLinkedNoteId(av.linkedNoteId || '');
    setConfig(cfg);
    setHistory([cfg]);
    setHistIdx(0);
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
    onSaveAvatar(avatar, !existing);
    setSelectedId(avatar.id);
    if (linkedNoteId && previewDataUrl) {
      onApplyToCharacterNote(linkedNoteId, previewDataUrl);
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
      if (e.key === 'Shift') setShiftHeld(true);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Shift' || !e.shiftKey) setShiftHeld(false);
    };
    const onBlur = () => setShiftHeld(false);
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [undo, redo, activeSculptPart, config]);

  const [quickWheelTarget, setQuickWheelTarget] = useState<
    null | 'pele' | 'cabelo' | 'olhos' | 'roupa1' | 'roupa2'
  >(null);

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
      patch({ zoom: 1.32, offsetY: 16 });
    }
  };

  const isTransparent = transparentExport || config.backdrop === 'transparente';

  const clientToBustSvg = (clientX: number, clientY: number) => {
    const el = svgRef.current;
    if (!el) return { x: 160, y: 144 };
    const rect = el.getBoundingClientRect();
    const nx = (clientX - rect.left) / Math.max(1, rect.width);
    const ny = (clientY - rect.top) / Math.max(1, rect.height);
    // Bust viewBox is '32 16 256 256' (respect flipX & zoom)
    const rawX = 32 + nx * 256;
    const rawY = 16 + ny * 256;
    const zoom = config.zoom ?? 1;
    const camY = (config.offsetY ?? 0) * 0.62;
    const ux = 160 + ((rawX - 160) / zoom) * (config.flipX ? -1 : 1);
    const uy = 144 + (rawY - 144 - camY) / zoom;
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
    if (next !== 'cor') {
      setActiveSculptPart(isHairLayerEquipped(next) ? next : null);
    }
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
    setShiftHeld(e.shiftKey);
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
    if (e.shiftKey !== shiftHeld) setShiftHeld(e.shiftKey);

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

  const activeZoneMeta = SCULPT_PART_LIST.find((z) => z.id === (hoveredSculptPart || activeSculptPart));

  return (
    <div className="h-full flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden bg-transparent pb-20 lg:pb-0">
      {/* Left: Enlarged Live Bust Stage + Saved Avatars */}
      <div className="lg:w-[50%] xl:w-[52%] flex flex-col border-b lg:border-b-0 lg:border-r border-[var(--cg-border)] bg-[var(--cg-surface)]/40 shrink-0 min-w-0">
        {/* Top bar */}
        <div className="px-4 py-2.5 border-b border-[var(--cg-border)] bg-[var(--cg-surface)] flex items-center gap-1.5">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nome do personagem"
            aria-label="Nome do personagem"
            className="flex-1 min-w-0 px-2.5 py-1.5 text-sm font-medium rounded-lg bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
          />
          <AccessibleTooltip content="Desfazer (Ctrl+Z)" side="bottom">
            <button
              type="button"
              onClick={undo}
              disabled={histIdx <= 0}
              aria-label="Desfazer"
              className="p-1.5 rounded-lg text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-[var(--cg-surface-soft)] disabled:opacity-30 transition-colors"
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
              className="p-1.5 rounded-lg text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-[var(--cg-surface-soft)] disabled:opacity-30 transition-colors"
            >
              <Redo2 className="w-4 h-4" />
            </button>
          </AccessibleTooltip>
          <AccessibleTooltip content="Aleatorizar (respeita travas)" side="bottom">
            <button
              type="button"
              onClick={() => commitConfig(randomizeAvatarConfig(config, locks))}
              aria-label="Aleatorizar personagem"
              className="p-1.5 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)] transition-colors"
            >
              <Dices className="w-4 h-4" />
            </button>
          </AccessibleTooltip>
          <AccessibleTooltip content="Gerar paleta harmônica" side="bottom">
            <button
              type="button"
              onClick={randomizeSmart}
              aria-label="Aleatorizar harmônico"
              className="p-1.5 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-accent-text)] hover:border-[var(--cg-accent)] transition-colors"
            >
              <Sparkles className="w-4 h-4" />
            </button>
          </AccessibleTooltip>
          <AccessibleTooltip content="Salvar personagem (Ctrl+S)" side="bottom">
            <button
              type="button"
              onClick={() => void handleSave()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] text-white text-xs font-medium transition-colors shrink-0"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Salvar</span>
            </button>
          </AccessibleTooltip>
          {onCloseStudio && (
            <button
              type="button"
              onClick={onCloseStudio}
              className="px-2.5 py-1.5 rounded-lg border border-[var(--cg-border)] text-xs text-[var(--cg-ink-muted)] hover:text-white shrink-0"
            >
              Voltar à ficha
            </button>
          )}
        </div>

        {/* Enlarged Interactive Bust Preview Stage */}
        <div className="flex-1 flex flex-col items-center justify-center p-3 sm:p-4 gap-2.5 min-h-[320px]">
          <div
            onPointerMove={handleBustPointerMove}
            onPointerUp={handleBustPointerUp}
            onPointerCancel={handleBustPointerUp}
            onPointerDown={(e) => {
              if (e.target === e.currentTarget) setActiveSculptPart(null);
            }}
            className={`w-full max-w-[300px] sm:max-w-[380px] lg:max-w-[460px] aspect-square rounded-2xl overflow-hidden border border-[var(--cg-border)] shadow-2xl relative touch-none select-none ${
              isTransparent
                ? 'bg-[repeating-conic-gradient(#1f2430_0%_25%,#141821_0%_50%)] bg-[length:16px_16px]'
                : 'bg-[var(--cg-bg)]'
            }`}
          >
            <AvatarSvg
              svgRef={svgRef}
              config={config}
              name={name}
              transparent={transparentExport}
              className="w-full h-full block select-none"
              sculptInteractive={{
                enabled: true,
                toolMode: sculptTool,
                activePart: activeSculptPart,
                hoveredPart: hoveredSculptPart,
                soloHairLayer:
                  tab === 'cabelo' && hairEditorSubTab !== 'cor' ? hairEditorSubTab : null,
                onHoverPart: setHoveredSculptPart,
                onLineartPointerDown: handleLineartPointerDown,
              }}
            />

            {/* Top-left fixed 3-mode vertical tool strip: Deformar (Mão), Mover, Rotacionar */}
            <div
              role="toolbar"
              aria-label="Modos de edição direta no busto"
              className="absolute top-2.5 left-2.5 flex flex-col items-center gap-1"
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

            {/* Subtle floating quick-camera controls */}
            <div className="absolute top-2.5 right-2.5 flex items-center gap-1">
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

            {/* Compact bottom sculpt bar */}
            <div className="absolute bottom-2 inset-x-2 flex items-center justify-between gap-2 px-2.5 py-1 rounded-lg bg-[#0B0F17]/85 border border-white/10 text-[10px] text-white/85 pointer-events-auto">
              <span className="truncate">
                {activeZoneMeta ? (() => {
                  const targetKey = resolveModeTargetKey(activeZoneMeta.id, sculptTool);
                  const displayLabel =
                    targetKey === 'head'
                      ? 'Cabeça / Rosto'
                      : targetKey === 'body'
                      ? 'Corpo / Ombros'
                      : activeZoneMeta.label;
                  const modeHint =
                    sculptTool === 'move'
                      ? 'Mover posição'
                      : sculptTool === 'rotate'
                      ? 'Rotacionar'
                      : 'Deformar linha';
                  return (
                    <>
                      <strong className="text-white">{displayLabel}</strong>
                      <span className="opacity-70">
                        {targetKey === activeZoneMeta.id && activeZoneMeta.mirrorId
                          ? shiftHeld
                            ? ` · ${modeHint} · Espelhando par (Shift)`
                            : ` · ${modeHint} · Shift espelha`
                          : ` · ${modeHint}`}
                      </span>
                    </>
                  );
                })() : sculptTool === 'move' ? (
                  'Mover · Arraste qualquer parte para reposicionar (Shift espelha)'
                ) : sculptTool === 'rotate' ? (
                  'Rotacionar · Arraste qualquer parte para girar (Shift espelha)'
                ) : (
                  'Deformar · Puxe cada linha livremente (Shift espelha)'
                )}
              </span>
              {activeSculptPart && (
                <AccessibleTooltip content="Resetar esta parte (Shift reseta o par)" side="top">
                  <button
                    type="button"
                    aria-label="Resetar parte"
                    onClick={(e) => resetSculptPart(activeSculptPart, e.shiftKey)}
                    className="p-1 rounded bg-white/10 hover:bg-white/20 text-white shrink-0"
                  >
                    <RotateCcw className="w-2.5 h-2.5" />
                  </button>
                </AccessibleTooltip>
              )}
            </div>
          </div>

          {/* Single-row character note link + export strip */}
          <div className="w-full max-w-[460px] flex items-center flex-nowrap gap-1.5">
            {characterNotes.length > 0 && (
              <div className="flex-1 min-w-0 flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)]">
                <Link2 className="w-3 h-3 text-[var(--cg-ink-muted)] shrink-0" />
                <select
                  value={linkedNoteId}
                  onChange={(e) => setLinkedNoteId(e.target.value)}
                  aria-label="Vincular à ficha de personagem"
                  title="Ao salvar, aplica este retrato como capa da ficha selecionada"
                  className="flex-1 min-w-0 truncate bg-transparent text-[11px] text-[var(--cg-ink)] focus:outline-none"
                >
                  <option value="" className="bg-[var(--cg-surface)]">
                    Sem ficha
                  </option>
                  {characterNotes.map((n) => (
                    <option key={n.id} value={n.id} className="bg-[var(--cg-surface)]">
                      {n.title || 'Sem título'}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <AccessibleTooltip content="Baixar WebP (1024×1024)" side="top">
              <button
                type="button"
                onClick={() => void handleExportPng()}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[11px] text-[var(--cg-ink)] hover:border-[var(--cg-accent)] transition-colors shrink-0"
              >
                <ImageIcon className="w-3 h-3" />
                <span>WebP</span>
              </button>
            </AccessibleTooltip>
            <AccessibleTooltip content="Baixar vetor SVG" side="top">
              <button
                type="button"
                onClick={handleExportSvg}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[11px] text-[var(--cg-ink)] hover:border-[var(--cg-accent)] transition-colors shrink-0"
              >
                <FileCode2 className="w-3 h-3" />
                <span>SVG</span>
              </button>
            </AccessibleTooltip>
            <AccessibleTooltip content="Exportar JSON" side="top">
              <button
                type="button"
                onClick={handleExportJson}
                aria-label="Exportar JSON"
                className="p-1.5 rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:border-[var(--cg-accent)] transition-colors shrink-0"
              >
                <Download className="w-3 h-3" />
              </button>
            </AccessibleTooltip>
            <AccessibleTooltip content="Importar JSON" side="top">
              <button
                type="button"
                onClick={() => importRef.current?.click()}
                aria-label="Importar JSON"
                className="p-1.5 rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:border-[var(--cg-accent)] transition-colors shrink-0"
              >
                <Upload className="w-3 h-3" />
              </button>
            </AccessibleTooltip>
            <AccessibleTooltip content="Copiar código JSON" side="top">
              <button
                type="button"
                onClick={() => void handleCopyCode()}
                aria-label="Copiar código"
                className="p-1.5 rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:border-[var(--cg-accent)] transition-colors shrink-0"
              >
                <Copy className="w-3 h-3" />
              </button>
            </AccessibleTooltip>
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
          </div>

          {/* Transparent export & reset row */}
          <div className="w-full max-w-[460px] flex items-center justify-between text-[11px] text-[var(--cg-ink-muted)]">
            <label className="inline-flex items-center gap-1.5 cursor-pointer select-none hover:text-[var(--cg-ink)]">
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
              onClick={() => commitConfig(createDefaultAvatarConfig())}
              className="inline-flex items-center gap-1 hover:text-[var(--cg-ink)] transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Restaurar padrão</span>
            </button>
          </div>
        </div>

        {/* Saved avatars strip */}
        <div className="px-4 py-2.5 border-t border-[var(--cg-border)] bg-[var(--cg-surface)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-medium text-[var(--cg-ink-muted)]">
              Salvos ({avatars.length})
            </span>
            <button
              type="button"
              onClick={handleNewAvatar}
              className="inline-flex items-center gap-1 text-[11px] text-[var(--cg-accent-text)] hover:underline"
            >
              <Plus className="w-3 h-3" />
              <span>Novo</span>
            </button>
          </div>
          {avatars.length === 0 ? (
            <p className="text-[11px] text-[var(--cg-ink-muted)] py-1">
              Personalize e salve personagens para montar o elenco do seu universo.
            </p>
          ) : (
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {avatars.map((av) => {
                const active = av.id === selectedId;
                return (
                  <div
                    key={av.id}
                    className={`group relative shrink-0 rounded-lg border overflow-hidden transition-colors ${
                      active
                        ? 'border-[var(--cg-accent)] ring-1 ring-[var(--cg-accent)]/40'
                        : 'border-[var(--cg-border)] hover:border-[var(--cg-ink-muted)]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => loadAvatar(av)}
                      title={av.name}
                      className="block w-14 text-left bg-[var(--cg-surface-soft)]"
                    >
                      <div className="w-14 h-14 overflow-hidden">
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
                      className="absolute top-0.5 right-0.5 p-0.5 rounded bg-black/75 text-white/75 hover:text-rose-400 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Trash2 className="w-2.5 h-2.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Right: Studio Controls */}
      <div className="flex-1 flex flex-col min-w-0 min-h-[420px] lg:min-h-0 lg:overflow-hidden">
        {/* Compact Category Tab Bar */}
        <div className="px-3.5 py-2 border-b border-[var(--cg-border)] bg-[var(--cg-surface)] flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1 min-w-0" role="tablist" aria-label="Categorias do personagem">
            {TABS.map((t) => {
              const active = tab === t.id;
              const isLocked = t.id !== 'presets' && Boolean(locks[t.id]);
              return (
                <AccessibleTooltip key={t.id} content={t.label} side="bottom">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-label={t.label}
                    onClick={() => {
                      setTab(t.id);
                      if (t.id === 'cabelo' && hairEditorSubTab !== 'cor') {
                        setActiveSculptPart(isHairLayerEquipped(hairEditorSubTab) ? hairEditorSubTab : null);
                      }
                    }}
                    className={`relative w-8 h-8 inline-flex items-center justify-center rounded-lg transition-colors ${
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
          <span className="hidden xl:inline pt-1 text-[11px] text-[var(--cg-ink-muted)] shrink-0 tabular-nums">
            {totalOptions} peças
          </span>
        </div>

        {/* Quick Color Strip (Skin, Hair, Eyes, Outfit Primary/Secondary) + Roda de Cor + Cohesive Randomizer */}
        <div className="px-3.5 py-1.5 border-b border-[var(--cg-border)]/70 bg-[var(--cg-surface)]/55 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  {
                    id: 'pele' as const,
                    label: 'Pele',
                    value: config.skinColor,
                  },
                  {
                    id: 'cabelo' as const,
                    label: 'Cabelo',
                    value: config.hairColor,
                  },
                  {
                    id: 'olhos' as const,
                    label: 'Olhos',
                    value: config.eyeColorLeft,
                  },
                  {
                    id: 'roupa1' as const,
                    label: 'Roupa 1',
                    value: config.outfitColor,
                  },
                  {
                    id: 'roupa2' as const,
                    label: 'Roupa 2',
                    value: config.outfitAccent,
                  },
                ]
              ).map((swatch) => {
                const wheelActive = quickWheelTarget === swatch.id;
                return (
                  <button
                    key={swatch.id}
                    type="button"
                    onClick={() => setQuickWheelTarget((prev) => (prev === swatch.id ? null : swatch.id))}
                    aria-pressed={wheelActive}
                    className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md border text-[10px] transition-colors cursor-pointer ${
                      wheelActive
                        ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)] font-semibold'
                        : 'border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                    }`}
                    title={`Abrir Roda de Cor para ${swatch.label}`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-white/25 shrink-0"
                      style={{ backgroundColor: swatch.value }}
                    />
                    <span>{swatch.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5">
              {tab !== 'presets' && (
                <>
                  <button
                    type="button"
                    onClick={() => toggleLock(tab)}
                    title={locks[tab] ? 'Destravar aba' : 'Travar aba ao sortear'}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] transition-colors ${
                      locks[tab]
                        ? 'border-[var(--cg-accent)]/50 bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                        : 'border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                    }`}
                  >
                    {locks[tab] ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                    <span className="hidden sm:inline">{locks[tab] ? 'Travado' : 'Travar'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => commitConfig(randomizeAvatarConfig(config, {}, tab))}
                    title="Sortear apenas esta aba"
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--cg-border)] bg-[var(--cg-surface)] text-[11px] text-[var(--cg-ink)] hover:border-[var(--cg-accent)] transition-colors"
                  >
                    <Dices className="w-3 h-3" />
                    <span className="hidden sm:inline">Aba</span>
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={randomizeSmart}
                title="Gerar personagem aleatório esteticamente harmônico (respeita travas)"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] text-white text-[11px] font-medium transition-colors"
              >
                <Sparkles className="w-3 h-3" />
                <span>Harmônico</span>
              </button>
            </div>
          </div>

          {quickWheelTarget && (
            <div className="pt-1">
              <ColorWheelPicker
                label={
                  quickWheelTarget === 'pele'
                    ? 'Roda de Cor — Pele'
                    : quickWheelTarget === 'cabelo'
                      ? 'Roda de Cor — Cabelo'
                      : quickWheelTarget === 'olhos'
                        ? 'Roda de Cor — Olhos'
                        : quickWheelTarget === 'roupa1'
                          ? 'Roda de Cor — Roupa 1'
                          : 'Roda de Cor — Roupa 2'
                }
                value={
                  quickWheelTarget === 'pele'
                    ? config.skinColor
                    : quickWheelTarget === 'cabelo'
                      ? config.hairColor
                      : quickWheelTarget === 'olhos'
                        ? config.eyeColorLeft
                        : quickWheelTarget === 'roupa1'
                          ? config.outfitColor
                          : config.outfitAccent
                }
                onChange={(v) => {
                  if (quickWheelTarget === 'pele') {
                    patch({ skinColor: v, skinShadeColor: '' });
                  } else if (quickWheelTarget === 'cabelo') {
                    patch({
                      hairColor: v,
                      eyebrowColor: config.eyebrowColor === config.hairColor ? v : config.eyebrowColor,
                      facialHairColor:
                        config.facialHairColor === config.hairColor ? v : config.facialHairColor,
                    });
                  } else if (quickWheelTarget === 'olhos') {
                    patch({
                      eyeColorLeft: v,
                      ...(config.heterochromia ? {} : { eyeColorRight: v }),
                    });
                  } else if (quickWheelTarget === 'roupa1') {
                    patch({ outfitColor: v });
                  } else {
                    patch({ outfitAccent: v });
                  }
                }}
              />
            </div>
          )}
        </div>

        {/* Scrollable options area */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {tab === 'corpo' && (
            <>
              <section className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <SliderField
                  label="Espessura da linha"
                  value={config.outlineWidth ?? 1.6}
                  min={0}
                  max={4.0}
                  step={0.1}
                  format={(v) => `${v.toFixed(1)}px`}
                  onChange={(v) => patch({ outlineWidth: v })}
                />
                <SliderField
                  label="Intensidade das sombras"
                  value={config.shadowIntensity ?? 0.45}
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

              <section className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-medium text-[var(--cg-ink-muted)]">Tom de pele</h3>
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--cg-ink-muted)] cursor-pointer">
                    <span>Personalizar</span>
                    <input
                      type="color"
                      value={config.skinColor}
                      onChange={(e) => patch({ skinColor: e.target.value, skinShadeColor: '' })}
                      className="w-5 h-5 rounded border border-[var(--cg-border)] bg-transparent cursor-pointer"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-10 gap-1.5">
                  {SKIN_PALETTE.map((tone) => {
                    const selected = config.skinColor.toLowerCase() === tone.skin.toLowerCase();
                    return (
                      <AccessibleTooltip key={tone.skin} content={tone.label} side="top">
                        <button
                          type="button"
                          onClick={() => patch({ skinColor: tone.skin, skinShadeColor: tone.shade })}
                          aria-label={`Tom de pele ${tone.label}`}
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

              <section className="p-3 rounded-xl bg-[var(--cg-surface)]/70 border border-[var(--cg-border)] flex items-center justify-between gap-2">
                <div className="text-[11px] text-[var(--cg-ink-muted)] leading-snug">
                  <span className="font-medium text-[var(--cg-ink)]">Escultura na lineart:</span> puxe cada linha livremente sem limites (segure <kbd className="px-1 py-0.5 rounded bg-white/10 text-[10px]">Shift</kbd> para espelhar na parte equivalente).
                </div>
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
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[var(--cg-border)] text-[11px] text-[var(--cg-ink-muted)] hover:text-white shrink-0"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Resetar</span>
                </button>
              </section>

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

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <ColorInline
                  label="Cor do rubor"
                  value={config.blushColor}
                  onChange={(v) => patch({ blushColor: v })}
                />
                <ColorInline
                  label="Cor do contorno"
                  value={config.outlineColor}
                  onChange={(v) => patch({ outlineColor: v })}
                />
              </div>
            </>
          )}

          {tab === 'cabelo' && (() => {
            const activeHairLayer = hairEditorSubTab === 'cor' ? null : hairEditorSubTab;
            const activeHairLayerMeta = activeHairLayer
              ? HAIR_LAYER_TABS.find((l) => l.id === activeHairLayer) || null
              : null;
            const activeHairLayerEquipped = activeHairLayer
              ? isHairLayerEquipped(activeHairLayer)
              : false;
            const activeLayerTf = activeHairLayerMeta
              ? config.layerTransforms?.[activeHairLayerMeta.layerKey]
              : undefined;
            const activeHairSculpt = activeHairLayer
              ? config.sculptOffsets?.[activeHairLayer]
              : undefined;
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
                {/* One-layer-at-a-time Hair Layer Selector */}
                <div
                  role="tablist"
                  aria-label="Camadas do cabelo"
                  className="grid grid-cols-5 gap-1 p-1 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/70"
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
                        className={`inline-flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-[11px] font-medium transition-colors ${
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
                  <button
                    type="button"
                    role="tab"
                    aria-selected={hairEditorSubTab === 'cor'}
                    onClick={() => selectHairSubTab('cor')}
                    className={`inline-flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-[11px] font-medium transition-colors ${
                      hairEditorSubTab === 'cor'
                        ? 'bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)] border border-[var(--cg-accent)]/45'
                        : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-[var(--cg-surface-soft)] border border-transparent'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-white/25 shrink-0"
                      style={{ backgroundColor: config.hairColor }}
                    />
                    <span className="truncate">Cor</span>
                  </button>
                </div>

                {/* Focused layer quick bar */}
                {activeHairLayer && activeHairLayerMeta && (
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
                )}

                {hairEditorSubTab === 'hair_back' && (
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
                )}

                {hairEditorSubTab === 'hair_side' && (
                  <HairOrganizedPicker
                    title="Mechas Laterais"
                    options={AVATAR_HAIR_SIDE}
                    value={config.hairSide}
                    onChange={(v) => applyHairOption('hair_side', v, { hairSide: v })}
                    typeFilter={hairTypeFilter}
                    onTypeFilterChange={setHairTypeFilter}
                    lengthFilter={hairLengthFilter}
                    onLengthFilterChange={setHairLengthFilter}
                    isHidden={isPartHidden('hair_side')}
                    onToggleHidden={() => toggleHidePart('hair_side')}
                  />
                )}

                {hairEditorSubTab === 'hair_front' && (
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
                )}

                {hairEditorSubTab === 'hair_top' && (
                  <HairOrganizedPicker
                    title="Topo / Coques / Puffs / Ahoge"
                    options={AVATAR_HAIR_AHOGE}
                    value={config.hairTop || config.hairAhoge}
                    onChange={(v) => applyHairOption('hair_top', v, { hairTop: v, hairAhoge: v })}
                    typeFilter={hairTypeFilter}
                    onTypeFilterChange={setHairTypeFilter}
                    lengthFilter={hairLengthFilter}
                    onLengthFilterChange={setHairLengthFilter}
                    isHidden={isPartHidden('hair_top')}
                    onToggleHidden={() => toggleHidePart('hair_top')}
                  />
                )}

                {hairEditorSubTab === 'cor' && (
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

                    {/* Dual Hair Coloring Engine */}
                    <section className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/50 p-3 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-medium text-[var(--cg-ink)]">
                          Coloração Dupla &amp; Pintura
                        </span>
                        <ColorInline
                          label="Cor Secundária"
                          value={config.hairSecondaryColor || config.hairTipColor || '#5ca9d6'}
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
                        />
                      </div>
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
                              className={`px-2 py-1.5 rounded-lg border text-[11px] font-medium truncate transition-colors ${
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
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                        <SliderField
                          label="Brilho do cabelo"
                          value={config.hairShine ?? 0.65}
                          min={0}
                          max={1}
                          step={0.05}
                          format={(v) => `${Math.round(v * 100)}%`}
                          onChange={(v) => patch({ hairShine: v })}
                        />
                        <SliderField
                          label="Altura geral do cabelo"
                          value={config.hairOffsetY}
                          min={-12}
                          max={12}
                          step={1}
                          onChange={(v) => patch({ hairOffsetY: v })}
                        />
                      </div>
                    </section>

                    <OptionSection
                      title="Mecha extra / grisalho"
                      options={AVATAR_HAIR_STREAKS}
                      value={config.hairStreak || 'nenhum'}
                      onChange={(v) => patchAndUnhide('hair_streak', { hairStreak: v })}
                      isHidden={isPartHidden('hair_streak')}
                      onToggleHidden={() => toggleHidePart('hair_streak')}
                      rightSlot={
                        config.hairStreak && config.hairStreak !== 'nenhum' ? (
                          <ColorInline
                            label="Cor"
                            value={
                              config.hairStreakColor ||
                              config.hairSecondaryColor ||
                              config.hairTipColor
                            }
                            onChange={(v) => patch({ hairStreakColor: v })}
                          />
                        ) : undefined
                      }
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
                rightSlot={
                  config.hybridHorns && config.hybridHorns !== 'nenhum' ? (
                    <ColorInline
                      label="Cor"
                      value={config.hybridHornsColor || '#d4ad55'}
                      onChange={(v) => patch({ hybridHornsColor: v })}
                    />
                  ) : undefined
                }
              />
              <OptionSection
                title="Asas & Plumas de Ombro (Busto)"
                options={AVATAR_HYBRID_WINGS}
                value={config.hybridWings || 'nenhum'}
                onChange={(v) => patchAndUnhide('hybrid_wings', { hybridWings: v })}
                isHidden={isPartHidden('hybrid_wings')}
                onToggleHidden={() => toggleHidePart('hybrid_wings')}
                rightSlot={
                  config.hybridWings && config.hybridWings !== 'nenhum' ? (
                    <ColorInline
                      label="Cor"
                      value={config.hybridWingsColor || '#f0ede6'}
                      onChange={(v) => patch({ hybridWingsColor: v })}
                    />
                  ) : undefined
                }
              />
              <OptionSection
                title="Marcas Místicas & Olhos Extras"
                options={AVATAR_HYBRID_MARKS}
                value={config.hybridMark || 'nenhum'}
                onChange={(v) => patchAndUnhide('hybrid_marks', { hybridMark: v })}
                isHidden={isPartHidden('hybrid_marks')}
                onToggleHidden={() => toggleHidePart('hybrid_marks')}
                rightSlot={
                  config.hybridMark && config.hybridMark !== 'nenhum' ? (
                    <ColorInline
                      label="Cor"
                      value={config.hybridMarkColor || '#7dd3fc'}
                      onChange={(v) => patch({ hybridMarkColor: v })}
                    />
                  ) : undefined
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
              <section className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-medium text-[var(--cg-ink-muted)]">
                    Tons de Pele Fantásticos
                  </h3>
                  <ColorInline
                    label="Personalizar"
                    value={config.skinColor}
                    onChange={(v) => patch({ skinColor: v, skinShadeColor: '' })}
                  />
                </div>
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
                rightSlot={
                  <ColorInline
                    label="Cor"
                    value={config.eyebrowColor}
                    onChange={(v) => patch({ eyebrowColor: v })}
                  />
                }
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
                  value={config.lipIntensity ?? 0.5}
                  min={0}
                  max={1}
                  step={0.05}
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
                rightSlot={
                  config.facialHair && config.facialHair !== 'nenhum' ? (
                    <ColorInline
                      label="Cor"
                      value={config.facialHairColor || config.hairColor}
                      onChange={(v) => patch({ facialHairColor: v })}
                    />
                  ) : undefined
                }
              />

              <OptionSection
                title="Maquiagem / pintura facial"
                options={AVATAR_MAKEUP}
                value={config.makeup || 'nenhum'}
                onChange={(v) => patchAndUnhide('makeup', { makeup: v })}
                isHidden={isPartHidden('makeup')}
                onToggleHidden={() => toggleHidePart('makeup')}
                rightSlot={
                  config.makeup && config.makeup !== 'nenhum' ? (
                    <ColorInline
                      label="Cor"
                      value={config.makeupColor || '#241b24'}
                      onChange={(v) => patch({ makeupColor: v })}
                    />
                  ) : undefined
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
                rightSlot={
                  config.faceMark !== 'nenhum' ? (
                    <ColorInline
                      label="Cor"
                      value={config.faceMarkColor}
                      onChange={(v) => patch({ faceMarkColor: v })}
                    />
                  ) : undefined
                }
              />

              <OptionSection
                title="Detalhe extra (sardas, piercings, pescoço)"
                options={AVATAR_FACE_DETAILS}
                value={config.faceDetail || 'nenhum'}
                onChange={(v) => patchAndUnhide('face_detail', { faceDetail: v })}
                isHidden={isPartHidden('face_detail')}
                onToggleHidden={() => toggleHidePart('face_detail')}
                rightSlot={
                  config.faceDetail && config.faceDetail !== 'nenhum' ? (
                    <ColorInline
                      label="Cor"
                      value={config.faceDetailColor || '#8d5531'}
                      onChange={(v) => patch({ faceDetailColor: v })}
                    />
                  ) : undefined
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

          {tab === 'roupa' && (
            <>
              <OptionSection
                title="Traje / armadura"
                options={AVATAR_OUTFITS}
                value={config.outfit}
                onChange={(v) => patchAndUnhide('outfit', { outfit: v })}
                thumbKind="outfit"
                previewColors={previewColors}
                isHidden={isPartHidden('outfit')}
                onToggleHidden={() => toggleHidePart('outfit')}
              />
              <ColorPaletteSection
                title="Cor principal da roupa"
                colors={OUTFIT_PALETTE}
                value={config.outfitColor}
                onChange={(v) => patch({ outfitColor: v })}
              />
              <ColorPaletteSection
                title="Cor de destaque / metal"
                colors={OUTFIT_PALETTE}
                value={config.outfitAccent}
                onChange={(v) => patch({ outfitAccent: v })}
              />
              <OptionSection
                title="Gola, capa ou cachecol"
                options={AVATAR_COLLARS}
                value={config.collar}
                onChange={(v) => patchAndUnhide('collar', { collar: v })}
                thumbKind="collar"
                previewColors={previewColors}
                isHidden={isPartHidden('collar')}
                onToggleHidden={() => toggleHidePart('collar')}
                rightSlot={
                  config.collar !== 'nenhum' ? (
                    <ColorInline
                      label="Cor"
                      value={config.collarColor}
                      onChange={(v) => patch({ collarColor: v })}
                    />
                  ) : undefined
                }
              />
              <OptionSection
                title="Item ou arma"
                options={AVATAR_HAND_PROPS}
                value={config.handProp}
                onChange={(v) => patchAndUnhide('hand_prop', { handProp: v })}
                isHidden={isPartHidden('hand_prop')}
                onToggleHidden={() => toggleHidePart('hand_prop')}
                rightSlot={
                  config.handProp !== 'nenhum' ? (
                    <ColorInline
                      label="Cor"
                      value={config.handPropColor}
                      onChange={(v) => patch({ handPropColor: v })}
                    />
                  ) : undefined
                }
              />
            </>
          )}

          {tab === 'acessorios' && (
            <>
              <OptionSection
                title="Óculos, visor ou máscara"
                options={AVATAR_GLASSES}
                value={config.glasses}
                onChange={(v) => patchAndUnhide('glasses', { glasses: v })}
                thumbKind="glasses"
                previewColors={previewColors}
                isHidden={isPartHidden('glasses')}
                onToggleHidden={() => toggleHidePart('glasses')}
                rightSlot={
                  config.glasses !== 'nenhum' ? (
                    <ColorInline
                      label="Cor"
                      value={config.glassesColor}
                      onChange={(v) => patch({ glassesColor: v })}
                    />
                  ) : undefined
                }
              />
              <OptionSection
                title="Chapéu, chifres, coroa ou capuz"
                options={AVATAR_HEADGEAR}
                value={config.headgear}
                onChange={(v) => patchAndUnhide('headgear', { headgear: v })}
                thumbKind="headgear"
                previewColors={previewColors}
                isHidden={isPartHidden('headgear')}
                onToggleHidden={() => toggleHidePart('headgear')}
                rightSlot={
                  config.headgear !== 'nenhum' ? (
                    <ColorInline
                      label="Cor"
                      value={config.headgearColor}
                      onChange={(v) => patch({ headgearColor: v })}
                    />
                  ) : undefined
                }
              />
              <OptionSection
                title="Brincos"
                options={AVATAR_EARRINGS}
                value={config.earrings}
                onChange={(v) => patchAndUnhide('earrings', { earrings: v })}
                isHidden={isPartHidden('earrings')}
                onToggleHidden={() => toggleHidePart('earrings')}
                rightSlot={
                  config.earrings !== 'nenhum' ? (
                    <ColorInline
                      label="Cor"
                      value={config.earringsColor}
                      onChange={(v) => patch({ earringsColor: v })}
                    />
                  ) : undefined
                }
              />
              <OptionSection
                title="Colar / amuleto"
                options={AVATAR_NECKLACES}
                value={config.necklace}
                onChange={(v) => patchAndUnhide('necklace', { necklace: v })}
                isHidden={isPartHidden('necklace')}
                onToggleHidden={() => toggleHidePart('necklace')}
                rightSlot={
                  config.necklace !== 'nenhum' ? (
                    <ColorInline
                      label="Cor"
                      value={config.necklaceColor || config.earringsColor}
                      onChange={(v) => patch({ necklaceColor: v })}
                    />
                  ) : undefined
                }
              />
              <OptionSection
                title="Asas, caudas e auras"
                options={AVATAR_BACK_ACCESSORIES}
                value={config.backAccessory}
                onChange={(v) => patchAndUnhide('back_accessory', { backAccessory: v })}
                isHidden={isPartHidden('back_accessory')}
                onToggleHidden={() => toggleHidePart('back_accessory')}
                rightSlot={
                  config.backAccessory !== 'nenhum' ? (
                    <ColorInline
                      label="Cor"
                      value={config.backAccessoryColor}
                      onChange={(v) => patch({ backAccessoryColor: v })}
                    />
                  ) : undefined
                }
              />
            </>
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
                    <ColorInline
                      label="Cor"
                      value={config.rimLightColor || '#7dd3fc'}
                      onChange={(v) => patch({ rimLightColor: v })}
                    />
                  )}
                </div>
                {config.rimLight !== false && (
                  <>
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
                <div className="flex flex-wrap items-center gap-4">
                  <ColorInline
                    label="Cor primária"
                    value={config.backdropColorA}
                    onChange={(v) => patch({ backdropColorA: v })}
                  />
                  <ColorInline
                    label="Cor secundária"
                    value={config.backdropColorB}
                    onChange={(v) => patch({ backdropColorB: v })}
                  />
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

          {tab === 'presets' && (
            <section className="space-y-5">
              {/* Smart Randomizer & Curated Harmonic Palettes */}
              <div className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/60 p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-semibold text-[var(--cg-ink)]">
                      Paletas Harmônicas (1 clique)
                    </h3>
                    <p className="text-[11px] text-[var(--cg-ink-muted)]">
                      Coordena pele, cabelo, olhos, traje principal/secundário e iluminação.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={randomizeSmart}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] text-white text-[11px] font-medium transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Aleatorizar Harmônico</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {HARMONIC_PALETTES.map((pal) => (
                    <button
                      key={pal.id}
                      type="button"
                      onClick={() => applyHarmonicPalette(pal)}
                      className="p-2 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] hover:border-[var(--cg-accent)] text-left space-y-1.5 transition-colors"
                    >
                      <div className="flex items-center gap-1">
                        {pal.swatches.map((hex, i) => (
                          <span
                            key={`${pal.id}-${i}`}
                            className="flex-1 h-4 rounded-sm border border-white/10"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                      <div className="text-[11px] font-medium text-[var(--cg-ink)] truncate">
                        {pal.label}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-[var(--cg-ink)]">
                    Arquétipos &amp; Presets Rápidos
                  </h3>
                  <button
                    type="button"
                    onClick={() => commitConfig(randomizeAvatarConfig(config, locks))}
                    className="inline-flex items-center gap-1 text-[11px] text-[var(--cg-accent-text)] hover:underline"
                  >
                    <Dices className="w-3 h-3" />
                    <span>Sortear livre</span>
                  </button>
                </div>
                <p className="text-xs text-[var(--cg-ink-muted)]">
                  Escolha um arquétipo pronto como ponto de partida e personalize cada camada.
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {AVATAR_STYLE_PRESETS.map((preset) => {
                    const previewCfg = normalizeAvatarConfig({
                      ...createDefaultAvatarConfig(),
                      ...preset.patch,
                    });
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          commitConfig(previewCfg);
                          const isPlaceholderName =
                            name === 'Novo Personagem' ||
                            AVATAR_STYLE_PRESETS.some((p) => p.label === name);
                          if (!selectedId && isPlaceholderName) {
                            setName(preset.label);
                          }
                          onNotify(`Preset "${preset.label}" aplicado.`);
                        }}
                        className="group rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] overflow-hidden text-left hover:border-[var(--cg-accent)] transition-colors"
                      >
                        <div className="aspect-square w-full overflow-hidden bg-[var(--cg-bg)]">
                          <AvatarSvg
                            config={previewCfg}
                            name={preset.label}
                            className="w-full h-full block group-hover:scale-[1.03] transition-transform duration-200"
                          />
                        </div>
                        <div className="px-2.5 py-1.5 flex items-center justify-between">
                          <span className="text-xs font-medium text-[var(--cg-ink)]">
                            {preset.label}
                          </span>
                          <span className="text-[10px] text-[var(--cg-ink-muted)]">
                            {preset.patch.renderStyle === 'hq'
                              ? 'HQ'
                              : preset.patch.renderStyle === 'suave'
                                ? 'Suave'
                                : 'Semi-real'}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

type ThumbKind =
  | 'faceShape'
  | 'ears'
  | 'hairBack'
  | 'hairFront'
  | 'eyes'
  | 'eyebrows'
  | 'nose'
  | 'mouth'
  | 'outfit'
  | 'collar'
  | 'glasses'
  | 'headgear';

interface ThumbColors {
  skin: string;
  hair: string;
  eye: string;
  outfit: string;
  accent: string;
  ink: string;
}

/** Crisp, lightweight cartoon SVG thumbnail (48×48, strokeWidth 2.2) for clean option grids */
function OptionThumbSvg({
  kind,
  id,
  colors,
}: {
  kind: ThumbKind;
  id: string;
  colors: ThumbColors;
}) {
  const { skin, hair, eye, outfit, accent, ink } = colors;
  const sw = 2.2;
  const isNone = id === 'nenhum' || id === 'nenhuma' || id === 'oculto';

  return (
    <svg
      viewBox="0 0 48 48"
      className="w-8 h-8 mx-auto mb-1 shrink-0"
      aria-hidden="true"
    >
      {isNone ? (
        <g stroke={ink} strokeWidth={sw} strokeLinecap="round" opacity="0.45">
          <circle cx="24" cy="24" r="12" fill="none" />
          <line x1="16" y1="32" x2="32" y2="16" />
        </g>
      ) : kind === 'faceShape' ? (
        <path
          d={
            id === 'quadrado' || id === 'angular'
              ? 'M12,14 Q12,8 24,8 Q36,8 36,14 L35,31 Q34,38 24,40 Q14,38 13,31 Z'
              : id === 'redondo' || id === 'chibi'
                ? 'M10,22 C10,10 38,10 38,22 C38,34 32,39 24,39 C16,39 10,34 10,22 Z'
                : id === 'alongado'
                  ? 'M14,12 C14,6 34,6 34,12 L34,30 C34,39 28,42 24,42 C20,42 14,39 14,30 Z'
                  : 'M12,18 C12,8 36,8 36,18 C36,29 31,39 24,40 C17,39 12,29 12,18 Z'
          }
          fill={skin}
          stroke={ink}
          strokeWidth={sw}
          strokeLinejoin="round"
        />
      ) : kind === 'ears' ? (
        <g fill={skin} stroke={ink} strokeWidth={sw} strokeLinejoin="round">
          {id.includes('elfo') ? (
            <path d="M20,16 L6,10 L14,30 Q18,34 22,30 Z M28,16 L42,10 L34,30 Q30,34 26,30 Z" />
          ) : id === 'gato' || id === 'lobo' || id === 'raposa' ? (
            <path d="M12,34 L16,10 L26,28 Z M36,34 L32,10 L22,28 Z" fill={hair} />
          ) : id === 'lince' ? (
            <path d="M11,34 L15,8 L18,16 L26,28 Z M37,34 L33,8 L30,16 L22,28 Z" fill={hair} />
          ) : id === 'coelho' ? (
            <path d="M17,34 C12,18 14,8 19,8 C23,8 23,20 21,34 Z M31,34 C36,18 34,8 29,8 C25,8 25,20 27,34 Z" fill={hair} />
          ) : id === 'coelho_caido' ? (
            <path d="M16,18 C10,20 9,34 14,38 C18,38 19,28 19,18 Z M32,18 C38,20 39,34 34,38 C30,38 29,28 29,18 Z" fill={hair} />
          ) : id === 'aquatico' ? (
            <path d="M18,16 L8,10 L12,20 L7,26 L13,32 L18,28 Z M30,16 L40,10 L36,20 L41,26 L35,32 L30,28 Z" fill="#38bdf8" />
          ) : id === 'emplumado' ? (
            <path d="M18,18 C10,12 6,16 10,22 C6,24 8,30 18,29 Z M30,18 C38,12 42,16 38,22 C42,24 40,30 30,29 Z" fill={accent} />
          ) : (
            <path d="M18,16 C11,16 11,32 18,32 Z M30,16 C37,16 37,32 30,32 Z" />
          )}
        </g>
      ) : kind === 'hairBack' || kind === 'hairFront' ? (
        <g stroke={ink} strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round">
          <circle cx="24" cy="26" r="11.5" fill={skin} />
          {kind === 'hairBack' ? (
            id === 'bantu_knots' ? (
              <g fill={hair}>
                <circle cx="14" cy="14" r="5" />
                <circle cx="24" cy="10" r="5" />
                <circle cx="34" cy="14" r="5" />
                <circle cx="10" cy="23" r="4.2" />
                <circle cx="38" cy="23" r="4.2" />
              </g>
            ) : id === 'afro_puff' ? (
              <g fill={hair}>
                <circle cx="13" cy="13" r="7.5" />
                <circle cx="35" cy="13" r="7.5" />
                <path d="M13,22 C13,12 35,12 35,22" fill={hair} />
              </g>
            ) : id === 'high_top_fade' ? (
              <path d="M12,24 L13,8 L35,8 L36,24 C34,17 14,17 12,24 Z" fill={hair} />
            ) : id.includes('afro') || id === 'sponge_twists' ? (
              <path
                d="M11,28 C5,24 5,15 11,11 C13,5 21,4 24,7 C27,4 35,5 37,11 C43,15 43,24 37,28 C37,20 33,15 24,15 C15,15 11,20 11,28 Z"
                fill={hair}
              />
            ) : id.includes('dread') || id.includes('locs') || id.includes('braid') || id.includes('tranca') || id.includes('twist') || id.includes('nago') ? (
              <g fill={hair}>
                <path d="M11,22 C11,9 37,9 37,22 L39,40 L34,40 L33,24 L15,24 L14,40 L9,40 Z" />
                <line x1="12" y1="22" x2="11" y2="39" stroke={ink} strokeWidth="1.3" />
                <line x1="36" y1="22" x2="37" y2="39" stroke={ink} strokeWidth="1.3" />
              </g>
            ) : id === 'taper_fade' || id === 'waves_360' || id === 'raspado' ? (
              <path d="M12.5,24 C12.5,11 35.5,11 35.5,24 C32,17 16,17 12.5,24 Z" fill={hair} />
            ) : id.includes('cacheado') || id.includes('cachos') ? (
              <path
                d="M10,20 C8,10 18,6 24,8 C30,6 40,10 38,20 C42,26 41,36 35,39 L13,39 C7,36 6,26 10,20 Z"
                fill={hair}
              />
            ) : id.includes('longo') || id.includes('ondulado') ? (
              <path d="M10,20 C10,7 38,7 38,20 L40,42 L8,42 Z" fill={hair} />
            ) : id.includes('rabo') || id.includes('maria') || id.includes('coque') ? (
              <path
                d="M12,22 C12,9 36,9 36,22 C42,24 44,34 38,38 L10,38 C4,34 6,24 12,22 Z"
                fill={hair}
              />
            ) : (
              <path
                d="M11,22 C11,8 37,8 37,22 C37,30 33,34 24,34 C15,34 11,30 11,22 Z"
                fill={hair}
              />
            )
          ) : id === 'baby_hair' ? (
            <g fill="none" stroke={hair} strokeWidth="2.2">
              <path d="M13,22 C14,13 34,13 35,22" />
              <path d="M15,19 C17,22 20,21 21,18.5 M33,19 C31,22 28,21 27,18.5" strokeWidth="1.6" />
            </g>
          ) : id.includes('afro') || id === 'sponge_frente' ? (
            <path
              d="M11,22 C9,14 14,8 20,9 C24,6 28,9 31,9 C36,9 39,15 37,22 C33,18 28,18 24,19 C20,18 15,18 11,22 Z"
              fill={hair}
            />
          ) : id.includes('nago') || id.includes('fulani') || id.includes('braid') || id.includes('dread') || id.includes('twist') ? (
            <g fill={hair}>
              <path d="M12,21 C12,10 36,10 36,21 C32,16 16,16 12,21 Z" />
              <path d="M15,17 L14,29 M20,15 L20,27 M28,15 L28,27 M33,17 L34,29" stroke={ink} strokeWidth="1.8" />
            </g>
          ) : id.includes('cachos') ? (
            <path
              d="M11,24 C11,10 37,10 37,24 C34,27 30,24 28,22 C26,26 22,26 20,22 C18,24 14,27 11,24 Z"
              fill={hair}
            />
          ) : id.includes('cortina') || id.includes('meio') ? (
            <path
              d="M11,26 C11,10 37,10 37,26 C33,22 28,18 24,14 C20,18 15,22 11,26 Z"
              fill={hair}
            />
          ) : id.includes('reta') || id.includes('curta') || id.includes('hime') ? (
            <path d="M12,22 C12,10 36,10 36,22 Q24,23.5 12,22 Z" fill={hair} />
          ) : id.includes('lateral') || id.includes('varrida') || id.includes('emo') ? (
            <path d="M12,24 C12,10 36,10 36,22 C28,18 20,21 12,24 Z" fill={hair} />
          ) : (
            <path d="M12,23 C12,10 36,10 36,23 C31,19 27,20 24,23 C21,20 17,19 12,23 Z" fill={hair} />
          )}
        </g>
      ) : kind === 'eyes' ? (
        <g stroke={ink} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
          {id === 'fechado' || id === 'alegre' || id === 'arco' ? (
            <path
              d={id === 'fechado' ? 'M10,24 Q24,31 38,24' : 'M10,27 Q24,16 38,27'}
              fill="none"
            />
          ) : (
            <>
              <path d="M8,24 Q24,13 40,24 Q24,34 8,24 Z" fill="#f8fafc" />
              <circle cx="24" cy="24" r="6.5" fill={eye} stroke="none" />
              <circle cx="24" cy="24" r="3" fill="#0f172a" stroke="none" />
              <circle cx="21.8" cy="21.8" r="2.1" fill="#ffffff" stroke="none" />
              <circle cx="26.5" cy="26.2" r="1.0" fill="#ffffff" stroke="none" />
              <path d="M8,24 Q24,13 40,24" fill="none" strokeWidth="2.8" />
            </>
          )}
        </g>
      ) : kind === 'eyebrows' ? (
        <path
          d={
            id === 'brava'
              ? 'M10,20 L38,28'
              : id === 'triste'
                ? 'M10,28 L38,20'
                : id === 'arqueada'
                  ? 'M10,27 Q24,14 38,25'
                  : 'M10,25 Q24,20 38,25'
          }
          fill="none"
          stroke={hair}
          strokeWidth={id === 'grossa' ? 4.5 : 3}
          strokeLinecap="round"
        />
      ) : kind === 'nose' ? (
        <path
          d={
            id === 'ponto'
              ? 'M22,26 Q24,28 26,26'
              : id === 'largo' || id === 'romano'
                ? 'M24,14 L26,27 Q24,31 19,28 M26,27 Q29,29 30,27'
                : 'M24,14 L25,27 Q23,30 20,28'
          }
          fill="none"
          stroke={ink}
          strokeWidth={sw}
          strokeLinecap="round"
        />
      ) : kind === 'mouth' ? (
        <g stroke={ink} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
          {id === 'aberto' || id === 'risada' ? (
            <path d="M12,20 Q24,24 36,20 C34,32 14,32 12,20 Z" fill="#b85a62" />
          ) : id === 'surpreso' || id === 'assobio' ? (
            <circle cx="24" cy="24" r="5" fill="#b85a62" />
          ) : id === 'triste' ? (
            <path d="M13,28 Q24,20 35,28" fill="none" />
          ) : id === 'gato' ? (
            <path d="M12,23 Q18,29 24,23 Q30,29 36,23" fill="none" />
          ) : (
            <path d="M12,22 Q24,30 36,22" fill="none" />
          )}
        </g>
      ) : kind === 'outfit' || kind === 'collar' ? (
        <g stroke={ink} strokeWidth={sw} strokeLinejoin="round">
          <path
            d="M10,40 L12,20 L19,14 L24,20 L29,14 L36,20 L38,40 Z"
            fill={kind === 'collar' ? accent : outfit}
          />
          <path d="M19,14 L24,22 L29,14" fill="none" stroke={accent} strokeWidth="2.2" />
        </g>
      ) : kind === 'glasses' ? (
        <g fill="none" stroke={ink} strokeWidth={sw} strokeLinecap="round">
          <rect x="7" y="18" width="13" height="11" rx={id.includes('redondo') ? 6 : 2.5} fill="#93c5fd" fillOpacity="0.28" />
          <rect x="28" y="18" width="13" height="11" rx={id.includes('redondo') ? 6 : 2.5} fill="#93c5fd" fillOpacity="0.28" />
          <line x1="20" y1="23" x2="28" y2="23" />
        </g>
      ) : (
        <g stroke={ink} strokeWidth={sw} strokeLinejoin="round">
          <path d="M10,32 Q24,26 38,32 L34,16 Q24,11 14,16 Z" fill={accent} />
          <line x1="8" y1="32" x2="40" y2="32" strokeLinecap="round" />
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
  thumbKind?: ThumbKind;
  previewColors?: ThumbColors;
  isHidden?: boolean;
  onToggleHidden?: () => void;
}) {
  const gridCls =
    columns === 5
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
        {rightSlot}
      </div>
      <div className={`grid ${gridCls} gap-1.5 transition-opacity ${isHidden ? 'opacity-50' : ''}`}>
        {options.map((opt) => {
          const active = opt.id === value;
          return (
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
              {thumbKind && previewColors && (
                <OptionThumbSvg kind={thumbKind} id={opt.id} colors={previewColors} />
              )}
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
        {noneOpt && (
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
          groups.map((grp) => (
            <div key={grp.typeId} className="space-y-1.5">
              <h4 className="text-[10px] font-semibold uppercase tracking-wider text-[var(--cg-ink-muted)]">
                {grp.label}
              </h4>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
                {grp.options.map((opt) => {
                  const active = opt.id === value;
                  const lenTag =
                    opt.hairLength === 'curto'
                      ? 'Curto'
                      : opt.hairLength === 'medio'
                        ? 'Médio'
                        : opt.hairLength === 'longo'
                          ? 'Longo'
                          : '';
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChange(opt.id)}
                      className={`px-2 py-1.5 rounded-lg border text-[11px] truncate text-center transition-colors ${
                        active
                          ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)] font-medium'
                          : 'border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink)] hover:border-[var(--cg-ink-muted)]'
                      }`}
                      title={lenTag ? `${opt.label} (${lenTag})` : opt.label}
                    >
                      {thumbKind && previewColors && (
                        <OptionThumbSvg kind={thumbKind} id={opt.id} colors={previewColors} />
                      )}
                      <span className="block truncate">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))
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
  const [wheelOpen, setWheelOpen] = useState(false);

  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-medium text-[var(--cg-ink-muted)]">{title}</h3>
        <div className="flex items-center gap-2">
          {rightSlot}
          <button
            type="button"
            onClick={() => setWheelOpen((v) => !v)}
            aria-expanded={wheelOpen}
            className={`px-2 py-0.5 rounded-md border text-[10px] font-medium transition-colors cursor-pointer ${
              wheelOpen
                ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                : 'border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
            }`}
          >
            Roda de Cor
          </button>
          <input
            type="color"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            aria-label={`${title} personalizada`}
            className="w-5 h-5 rounded border border-[var(--cg-border)] bg-transparent cursor-pointer"
          />
        </div>
      </div>
      {wheelOpen && (
        <ColorWheelPicker label={title} value={value} onChange={onChange} size={124} />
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
              className={`relative w-6 h-6 rounded-md border overflow-hidden transition-transform ${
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

function ColorInline({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (hex: string) => void;
}) {
  return (
    <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--cg-ink-muted)] cursor-pointer select-none">
      <span>{label}</span>
      <input
        type="color"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-5 h-5 rounded border border-[var(--cg-border)] bg-transparent cursor-pointer"
      />
    </label>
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
