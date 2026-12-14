import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Dices,
  Download,
  FileCode2,
  FlipHorizontal2,
  Image as ImageIcon,
  Link2,
  Lock,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Undo2,
  Unlock,
  Upload,
  Users,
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
  AVATAR_FACE_SHAPES,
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
  AVATAR_POSES,
  AVATAR_PUPILS,
  AVATAR_RENDER_STYLES,
  AVATAR_STYLE_PRESETS,
  countTotalAvatarOptions,
  createDefaultAvatarConfig,
  EXPRESSION_PRESETS,
  EYE_PALETTE,
  HAIR_PALETTE,
  LIP_PALETTE,
  normalizeAvatarConfig,
  OUTFIT_PALETTE,
  randomizeAvatarConfig,
  RIM_LIGHT_PALETTE,
  SKIN_PALETTE,
  type AvatarCategoryKey,
  type AvatarOption,
} from '../../utils/avatarCatalog';
import { generateId } from '../../utils/vaultLogic';
import { triggerFileDownload } from '../../store/vaultDb';
import { AccessibleTooltip } from '../ui';
import { AvatarSvg } from './AvatarSvg';
import { CharacterStudioStageModal } from './CharacterStudioStageModal';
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

type StudioTab = AvatarCategoryKey | 'camadas' | 'presets';

const TABS: Array<{ id: StudioTab; label: string }> = [
  { id: 'corpo', label: 'Corpo' },
  { id: 'cabelo', label: 'Cabelo' },
  { id: 'hibrido', label: 'Híbrido & Fantasia' },
  { id: 'rosto', label: 'Rosto' },
  { id: 'detalhes', label: 'Detalhes' },
  { id: 'roupa', label: 'Roupas' },
  { id: 'acessorios', label: 'Acessórios' },
  { id: 'camadas', label: 'Camadas' },
  { id: 'cena', label: 'Cena' },
  { id: 'presets', label: 'Presets' },
];

type LayerTargetKey = 'cabelo' | 'olhos' | 'acessorios' | 'chapeu' | 'oculos' | 'boca';

const LAYER_TRANSFORM_TARGETS: Array<{ id: LayerTargetKey; label: string }> = [
  { id: 'cabelo', label: 'Cabelo' },
  { id: 'olhos', label: 'Olhos' },
  { id: 'acessorios', label: 'Acessórios' },
  { id: 'chapeu', label: 'Chapéu' },
  { id: 'oculos', label: 'Óculos' },
  { id: 'boca', label: 'Boca' },
];

type CustomNeutralSlot = 'fundo' | 'corpo' | 'roupa' | 'rosto' | 'cabelo' | 'acessorios';
const CUSTOM_NEUTRAL_SLOTS: Array<{ id: CustomNeutralSlot; label: string }> = [
  { id: 'fundo', label: 'Fundo' },
  { id: 'corpo', label: 'Corpo/Pele' },
  { id: 'roupa', label: 'Roupas' },
  { id: 'rosto', label: 'Rosto' },
  { id: 'cabelo', label: 'Cabelo' },
  { id: 'acessorios', label: 'Acessórios' },
];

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
  const [activeLayerTarget, setActiveLayerTarget] = useState<LayerTargetKey>('cabelo');
  const [locks, setLocks] = useState<Partial<Record<AvatarCategoryKey, boolean>>>({});
  const [transparentExport, setTransparentExport] = useState(false);
  const [stageOpen, setStageOpen] = useState(false);
  const [fineTuneOpen, setFineTuneOpen] = useState(false);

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

  const resetLayerTransform = (layerKey: LayerTargetKey) => {
    const prevAll = { ...(config.layerTransforms || {}) };
    delete prevAll[layerKey];
    patch({ layerTransforms: prevAll });
  };

  const resetAllLayerTransforms = () => {
    patch({ layerTransforms: {} });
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
    const fresh = randomizeAvatarConfig(createDefaultAvatarConfig());
    setSelectedId(null);
    setName('Novo Personagem');
    setLinkedNoteId('');
    setConfig(fresh);
    setHistory([fresh]);
    setHistIdx(0);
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
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      const el = e.target as HTMLElement | null;
      const tag = el?.tagName;
      const inInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el?.isContentEditable;
      const key = e.key.toLowerCase();
      if (key === 's') {
        e.preventDefault();
        void handleSaveRef.current();
        return;
      }
      if (inInput) return;
      if (key === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if ((key === 'z' && e.shiftKey) || key === 'y') {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, redo]);

  const [quickWheelTarget, setQuickWheelTarget] = useState<
    null | 'pele' | 'cabelo' | 'olhos' | 'roupa1' | 'roupa2'
  >(null);
  const [customSlot, setCustomSlot] = useState<CustomNeutralSlot>('cabelo');

  const handleUploadNeutralLayer = (slot: CustomNeutralSlot, file: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      const existing = config.customPicrewLayers?.[slot];
      patch({
        customPicrewLayers: {
          ...(config.customPicrewLayers || {}),
          [slot]: {
            name: file.name,
            dataUrl,
            tintColor: existing?.tintColor || config.hairColor || '#94a3b8',
            opacity: existing?.opacity ?? 1,
            scale: existing?.scale ?? 1,
            offsetY: existing?.offsetY ?? 0,
          },
        },
      });
      onNotify(`Camada neutra "${file.name}" carregada em ${slot}.`);
    };
    reader.readAsDataURL(file);
  };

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
    const xml = new XMLSerializer().serializeToString(svgRef.current);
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

  return (
    <div className="h-full flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden bg-transparent pb-20 lg:pb-0">
      {/* Left: Live Stage + Saved Avatars */}
      <div className="lg:w-[45%] xl:w-[43%] flex flex-col border-b lg:border-b-0 lg:border-r border-[var(--cg-border)] bg-[var(--cg-surface)]/40 shrink-0 min-w-0">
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

        {/* Portrait Preview Stage */}
        <div className="flex-1 flex flex-col items-center justify-center p-4 sm:p-5 gap-3 min-h-[280px]">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)]">
            <span className="px-3 py-1 rounded-md text-xs font-medium bg-[var(--cg-accent)] text-white">
              Retrato (Busto)
            </span>
            <button
              type="button"
              onClick={() => setStageOpen(true)}
              title="Abrir Modo Estúdio (até 16 personagens), Balões de Fala, Ficha Biográfica e Códigos Offline"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium text-[var(--cg-ink-muted)] hover:text-white border-l border-[var(--cg-border)] ml-0.5 pl-2.5 transition-colors"
            >
              <Users className="w-3.5 h-3.5 text-[var(--cg-accent)]" />
              <span>Estúdio &amp; Código</span>
            </button>
          </div>
          <div
            className={`w-full max-w-[190px] sm:max-w-[260px] lg:max-w-[380px] aspect-square rounded-2xl overflow-hidden border border-[var(--cg-border)] shadow-2xl relative ${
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
              className="w-full h-full block"
            />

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
          </div>

          {/* Single-row character note link + export strip */}
          <div className="w-full max-w-[400px] flex items-center flex-nowrap gap-1.5">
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
          <div className="w-full max-w-[400px] flex items-center justify-between text-[11px] text-[var(--cg-ink-muted)]">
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
          <div className="flex flex-wrap items-center gap-1 min-w-0">
            {TABS.map((t) => {
              const active = tab === t.id;
              const isLocked = t.id !== 'presets' && t.id !== 'camadas' && Boolean(locks[t.id]);
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)] border border-[var(--cg-accent)]/40'
                      : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-[var(--cg-surface-soft)] border border-transparent'
                  }`}
                >
                  <span>{t.label}</span>
                  {isLocked && <Lock className="w-2.5 h-2.5 opacity-80" />}
                </button>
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
              {tab !== 'presets' && tab !== 'camadas' && (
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
              <OptionSection
                title="Estilo de acabamento"
                options={AVATAR_RENDER_STYLES}
                value={config.renderStyle || 'semi_realista'}
                onChange={(v) => patch({ renderStyle: v as CharacterAvatarConfig['renderStyle'] })}
                columns={4}
              />
              <OptionSection
                title="Porte físico"
                options={AVATAR_BODY_TYPES}
                value={config.bodyType || 'padrao'}
                onChange={(v) => patch({ bodyType: v as CharacterAvatarConfig['bodyType'] })}
                columns={4}
              />
              <OptionSection
                title="Pose"
                options={AVATAR_POSES}
                value={config.pose}
                onChange={(v) => patch({ pose: v })}
              />
              <OptionSection
                title="Formato do rosto"
                options={AVATAR_FACE_SHAPES}
                value={config.faceShape}
                onChange={(v) => patch({ faceShape: v })}
                thumbKind="faceShape"
                previewColors={previewColors}
              />
              <OptionSection
                title="Orelhas"
                options={AVATAR_EARS}
                value={config.ears}
                onChange={(v) => patch({ ears: v })}
                thumbKind="ears"
                previewColors={previewColors}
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

              <section className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <SliderField
                  label="Largura da mandíbula"
                  value={config.jawWidth ?? 0}
                  min={-12}
                  max={12}
                  step={1}
                  onChange={(v) => patch({ jawWidth: v })}
                />
                <SliderField
                  label="Altura do rosto"
                  value={config.faceLength ?? 0}
                  min={-10}
                  max={12}
                  step={1}
                  onChange={(v) => patch({ faceLength: v })}
                />
                <SliderField
                  label="Escala da cabeça"
                  value={config.headScale}
                  min={0.88}
                  max={1.14}
                  step={0.01}
                  format={(v) => `${Math.round(v * 100)}%`}
                  onChange={(v) => patch({ headScale: v })}
                />
                <SliderField
                  label="Escala do corpo"
                  value={config.bodyScale}
                  min={0.88}
                  max={1.14}
                  step={0.01}
                  format={(v) => `${Math.round(v * 100)}%`}
                  onChange={(v) => patch({ bodyScale: v })}
                />
                <SliderField
                  label="Rubor nas bochechas"
                  value={config.blushIntensity}
                  min={0}
                  max={0.85}
                  step={0.05}
                  format={(v) => `${Math.round(v * 100)}%`}
                  onChange={(v) => patch({ blushIntensity: v })}
                />
                <SliderField
                  label="Espessura do traço"
                  value={config.outlineWidth}
                  min={0.6}
                  max={3.0}
                  step={0.1}
                  format={(v) => `${v.toFixed(1)}px`}
                  onChange={(v) => patch({ outlineWidth: v })}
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

          {tab === 'cabelo' && (
            <>
              <ColorPaletteSection
                title="Cor Base do Cabelo"
                colors={HAIR_PALETTE}
                value={config.hairColor}
                onChange={(v) =>
                  patch({
                    hairColor: v,
                    eyebrowColor: config.eyebrowColor === config.hairColor ? v : config.eyebrowColor,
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
                      (config.hairColorMode || (config.hairUseGradient ? 'ombre' : 'solido')) ===
                      m.id;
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
                    label="Altura do cabelo"
                    value={config.hairOffsetY}
                    min={-12}
                    max={12}
                    step={1}
                    onChange={(v) => patch({ hairOffsetY: v })}
                  />
                </div>
              </section>

              <OptionSection
                title="1. Traseiro (Volume & Comprimento)"
                options={AVATAR_HAIR_BACK}
                value={config.hairBack}
                onChange={(v) => patch({ hairBack: v })}
                thumbKind="hairBack"
                previewColors={previewColors}
              />
              <OptionSection
                title="2. Mechas Laterais"
                options={AVATAR_HAIR_SIDE}
                value={config.hairSide}
                onChange={(v) => patch({ hairSide: v })}
              />
              <OptionSection
                title="3. Franja Frontal"
                options={AVATAR_HAIR_FRONT}
                value={config.hairFront}
                onChange={(v) => patch({ hairFront: v })}
                thumbKind="hairFront"
                previewColors={previewColors}
              />
              <OptionSection
                title="4. Topo / Coques / Ahoge"
                options={AVATAR_HAIR_AHOGE}
                value={config.hairTop || config.hairAhoge}
                onChange={(v) => patch({ hairTop: v, hairAhoge: v })}
              />
              <OptionSection
                title="Mecha extra / grisalho"
                options={AVATAR_HAIR_STREAKS}
                value={config.hairStreak || 'nenhum'}
                onChange={(v) => patch({ hairStreak: v })}
                rightSlot={
                  config.hairStreak && config.hairStreak !== 'nenhum' ? (
                    <ColorInline
                      label="Cor"
                      value={config.hairStreakColor || config.hairSecondaryColor || config.hairTipColor}
                      onChange={(v) => patch({ hairStreakColor: v })}
                    />
                  ) : undefined
                }
              />
            </>
          )}

          {tab === 'hibrido' && (
            <>
              <OptionSection
                title="Orelhas (Humanas, Elfo, Animais & Híbridas)"
                options={AVATAR_EARS}
                value={config.ears}
                onChange={(v) => patch({ ears: v })}
                thumbKind="ears"
                previewColors={previewColors}
              />
              <OptionSection
                title="Chifres, Galhadas, Auréola & Coroas"
                options={AVATAR_HYBRID_HORNS}
                value={config.hybridHorns || 'nenhum'}
                onChange={(v) => patch({ hybridHorns: v })}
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
                onChange={(v) => patch({ hybridWings: v })}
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
                onChange={(v) => patch({ hybridMark: v })}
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
                  patch({ hybridFangs: v as CharacterAvatarConfig['hybridFangs'] })
                }
                columns={3}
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
                onChange={(v) => patch({ eyes: v })}
                thumbKind="eyes"
                previewColors={previewColors}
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
                onChange={(v) => patch({ eyebrows: v })}
                thumbKind="eyebrows"
                previewColors={previewColors}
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
                onChange={(v) => patch({ nose: v })}
                thumbKind="nose"
                previewColors={previewColors}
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
                onChange={(v) => patch({ mouth: v })}
                thumbKind="mouth"
                previewColors={previewColors}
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
                onChange={(v) => patch({ facialHair: v })}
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
                onChange={(v) => patch({ makeup: v })}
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
                onChange={(v) => patch({ faceMark: v })}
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
                onChange={(v) => patch({ faceDetail: v })}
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
                onChange={(v) => patch({ ageDetail: v })}
                columns={3}
              />
            </>
          )}

          {tab === 'roupa' && (
            <>
              <OptionSection
                title="Traje / armadura"
                options={AVATAR_OUTFITS}
                value={config.outfit}
                onChange={(v) => patch({ outfit: v })}
                thumbKind="outfit"
                previewColors={previewColors}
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
                onChange={(v) => patch({ collar: v })}
                thumbKind="collar"
                previewColors={previewColors}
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
                onChange={(v) => patch({ handProp: v })}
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
              <section className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/50 p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[var(--cg-ink)]">
                    Ajuste Fino de Acessórios
                  </span>
                  {((config.accessoryOffsetY ?? 0) !== 0 ||
                    (config.accessoryScale ?? 1) !== 1 ||
                    (config.accessoryTilt ?? 0) !== 0) && (
                    <button
                      type="button"
                      onClick={() =>
                        patch({ accessoryOffsetY: 0, accessoryScale: 1, accessoryTilt: 0 })
                      }
                      className="text-[11px] text-[var(--cg-accent-text)] hover:underline"
                    >
                      Zerar
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <SliderField
                    label="Posição Y"
                    value={config.accessoryOffsetY ?? 0}
                    min={-16}
                    max={16}
                    step={1}
                    onChange={(v) => patch({ accessoryOffsetY: v })}
                  />
                  <SliderField
                    label="Escala"
                    value={config.accessoryScale ?? 1}
                    min={0.76}
                    max={1.26}
                    step={0.02}
                    format={(v) => `${Math.round(v * 100)}%`}
                    onChange={(v) => patch({ accessoryScale: v })}
                  />
                  <SliderField
                    label="Inclinação"
                    value={config.accessoryTilt ?? 0}
                    min={-15}
                    max={15}
                    step={1}
                    format={(v) => `${v}°`}
                    onChange={(v) => patch({ accessoryTilt: v })}
                  />
                </div>
              </section>

              <OptionSection
                title="Óculos, visor ou máscara"
                options={AVATAR_GLASSES}
                value={config.glasses}
                onChange={(v) => patch({ glasses: v })}
                thumbKind="glasses"
                previewColors={previewColors}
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
                onChange={(v) => patch({ headgear: v })}
                thumbKind="headgear"
                previewColors={previewColors}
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
                onChange={(v) => patch({ earrings: v })}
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
                onChange={(v) => patch({ necklace: v })}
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
                onChange={(v) => patch({ backAccessory: v })}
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
                onChange={(v) => patch({ backdrop: v })}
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
                onChange={(v) => patch({ effect: v })}
              />
              <OptionSection
                title="Moldura"
                options={AVATAR_FRAMES}
                value={config.frame}
                onChange={(v) => patch({ frame: v })}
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

          {tab === 'camadas' && (() => {
            const cur = config.layerTransforms?.[activeLayerTarget] || {};
            const hasAnyTransform = Object.values(config.layerTransforms || {}).some(
              (t) =>
                (t?.dx ?? 0) !== 0 ||
                (t?.dy ?? 0) !== 0 ||
                (t?.scale ?? 1) !== 1 ||
                (t?.rotate ?? 0) !== 0 ||
                (t?.skewX ?? 0) !== 0 ||
                Boolean(t?.mirror)
            );
            return (
              <section className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-semibold text-[var(--cg-ink)]">
                      Ajuste Fino por Camada (Gacha / Picrew)
                    </h3>
                    <p className="text-[11px] text-[var(--cg-ink-muted)]">
                      Desloque, escale, gire, incline ou espelhe camadas individualmente.
                    </p>
                  </div>
                  {hasAnyTransform && (
                    <button
                      type="button"
                      onClick={resetAllLayerTransforms}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--cg-border)] text-[11px] text-[var(--cg-ink-muted)] hover:text-white"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Zerar todas</span>
                    </button>
                  )}
                </div>

                {/* Target Layer Selector */}
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                  {LAYER_TRANSFORM_TARGETS.map((layer) => {
                    const active = activeLayerTarget === layer.id;
                    const lt = config.layerTransforms?.[layer.id];
                    const modified =
                      lt &&
                      ((lt.dx ?? 0) !== 0 ||
                        (lt.dy ?? 0) !== 0 ||
                        (lt.scale ?? 1) !== 1 ||
                        (lt.rotate ?? 0) !== 0 ||
                        (lt.skewX ?? 0) !== 0 ||
                        Boolean(lt.mirror));
                    return (
                      <button
                        key={layer.id}
                        type="button"
                        onClick={() => setActiveLayerTarget(layer.id)}
                        className={`relative px-2 py-2 rounded-lg border text-[11px] font-medium transition-colors ${
                          active
                            ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                            : 'border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                        }`}
                      >
                        <span>{layer.label}</span>
                        {modified && (
                          <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-[var(--cg-accent)]" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Transform Controls for Active Layer */}
                <div className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/60 p-4 space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--cg-ink)]">
                      Camada: {LAYER_TRANSFORM_TARGETS.find((l) => l.id === activeLayerTarget)?.label}
                    </span>
                    <div className="flex items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface)] text-[11px] text-[var(--cg-ink)] cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={Boolean(cur.mirror)}
                          onChange={(e) =>
                            patchLayerTransform(activeLayerTarget, { mirror: e.target.checked })
                          }
                          className="accent-[var(--cg-accent)]"
                        />
                        <FlipHorizontal2 className="w-3 h-3 text-[var(--cg-accent-text)]" />
                        <span>Espelhar assimétrico</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => resetLayerTransform(activeLayerTarget)}
                        className="px-2 py-1 rounded-lg border border-[var(--cg-border)] text-[11px] text-[var(--cg-ink-muted)] hover:text-white"
                      >
                        Zerar
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <SliderField
                      label="Deslocamento X (dx)"
                      value={cur.dx ?? 0}
                      min={-40}
                      max={40}
                      step={1}
                      format={(v) => `${v > 0 ? '+' : ''}${v}px`}
                      onChange={(v) => patchLayerTransform(activeLayerTarget, { dx: v })}
                    />
                    <SliderField
                      label="Deslocamento Y (dy)"
                      value={cur.dy ?? 0}
                      min={-40}
                      max={40}
                      step={1}
                      format={(v) => `${v > 0 ? '+' : ''}${v}px`}
                      onChange={(v) => patchLayerTransform(activeLayerTarget, { dy: v })}
                    />
                    <SliderField
                      label="Escala (scale)"
                      value={cur.scale ?? 1}
                      min={0.5}
                      max={1.6}
                      step={0.02}
                      format={(v) => `${Math.round(v * 100)}%`}
                      onChange={(v) => patchLayerTransform(activeLayerTarget, { scale: v })}
                    />
                    <SliderField
                      label="Rotação (rotate)"
                      value={cur.rotate ?? 0}
                      min={-45}
                      max={45}
                      step={1}
                      format={(v) => `${v}°`}
                      onChange={(v) => patchLayerTransform(activeLayerTarget, { rotate: v })}
                    />
                    <SliderField
                      label="Inclinação X (skewX)"
                      value={cur.skewX ?? 0}
                      min={-30}
                      max={30}
                      step={1}
                      format={(v) => `${v}°`}
                      onChange={(v) => patchLayerTransform(activeLayerTarget, { skewX: v })}
                    />
                  </div>
                </div>

                {/* Neutral Asset Importer (Picrew-style grayscale PNG/WebP + Color Wheel) */}
                {(() => {
                  const activeCustom = config.customPicrewLayers?.[customSlot];
                  return (
                    <div className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/60 p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="text-xs font-semibold text-[var(--cg-ink)]">
                            Camadas Neutras Personalizadas (Picrew / PNG)
                          </h3>
                          <p className="text-[11px] text-[var(--cg-ink-muted)]">
                            Importe assets em tons neutros/cinza transparente para recolorir livremente na Roda de Cor.
                          </p>
                        </div>
                        <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--cg-accent)] text-white text-[11px] font-medium cursor-pointer hover:brightness-110">
                          <Upload className="w-3.5 h-3.5" />
                          <span>Importar PNG/WebP</span>
                          <input
                            type="file"
                            accept="image/png,image/webp,image/*"
                            className="hidden"
                            onChange={(e) => {
                              handleUploadNeutralLayer(customSlot, e.target.files?.[0] || null);
                              e.target.value = '';
                            }}
                          />
                        </label>
                      </div>

                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                        {CUSTOM_NEUTRAL_SLOTS.map((slot) => {
                          const hasAsset = Boolean(config.customPicrewLayers?.[slot.id]?.dataUrl);
                          const isSelected = customSlot === slot.id;
                          return (
                            <button
                              key={slot.id}
                              type="button"
                              onClick={() => setCustomSlot(slot.id)}
                              className={`relative px-2 py-1.5 rounded-lg border text-[11px] font-medium transition-colors ${
                                isSelected
                                  ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                                  : 'border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                              }`}
                            >
                              <span>{slot.label}</span>
                              {hasAsset && (
                                <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-emerald-400" />
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {activeCustom?.dataUrl ? (
                        <div className="space-y-3 pt-1">
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="text-[var(--cg-ink)] font-medium truncate">
                              {activeCustom.name || `Camada ${customSlot}`}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                const next = { ...(config.customPicrewLayers || {}) };
                                delete next[customSlot];
                                patch({ customPicrewLayers: next });
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-rose-500/40 text-rose-400 hover:bg-rose-500/10"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Remover</span>
                            </button>
                          </div>

                          <ColorWheelPicker
                            label={`Recolorir (${CUSTOM_NEUTRAL_SLOTS.find((s) => s.id === customSlot)?.label})`}
                            value={activeCustom.tintColor || '#94a3b8'}
                            onChange={(hex) =>
                              patch({
                                customPicrewLayers: {
                                  ...(config.customPicrewLayers || {}),
                                  [customSlot]: { ...activeCustom, tintColor: hex },
                                },
                              })
                            }
                          />

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <SliderField
                              label="Opacidade"
                              value={activeCustom.opacity ?? 1}
                              min={0.1}
                              max={1}
                              step={0.05}
                              format={(v) => `${Math.round(v * 100)}%`}
                              onChange={(v) =>
                                patch({
                                  customPicrewLayers: {
                                    ...(config.customPicrewLayers || {}),
                                    [customSlot]: { ...activeCustom, opacity: v },
                                  },
                                })
                              }
                            />
                            <SliderField
                              label="Escala"
                              value={activeCustom.scale ?? 1}
                              min={0.5}
                              max={1.6}
                              step={0.02}
                              format={(v) => `${Math.round(v * 100)}%`}
                              onChange={(v) =>
                                patch({
                                  customPicrewLayers: {
                                    ...(config.customPicrewLayers || {}),
                                    [customSlot]: { ...activeCustom, scale: v },
                                  },
                                })
                              }
                            />
                            <SliderField
                              label="Posição Y"
                              value={activeCustom.offsetY ?? 0}
                              min={-60}
                              max={60}
                              step={1}
                              format={(v) => `${v}px`}
                              onChange={(v) =>
                                patch({
                                  customPicrewLayers: {
                                    ...(config.customPicrewLayers || {}),
                                    [customSlot]: { ...activeCustom, offsetY: v },
                                  },
                                })
                              }
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="text-[11px] text-[var(--cg-ink-muted)] py-2 border border-dashed border-[var(--cg-border)] rounded-lg text-center">
                          Nenhuma camada neutra em &ldquo;{CUSTOM_NEUTRAL_SLOTS.find((s) => s.id === customSlot)?.label}&rdquo;. Envie um PNG/WebP transparente para recolorir aqui.
                        </div>
                      )}
                    </div>
                  );
                })()}
              </section>
            );
          })()}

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

        {/* Collapsible Layer Fine-Tuning Panel (layerTransforms) accessible from any tab */}
        {tab !== 'camadas' && (() => {
          const cur = config.layerTransforms?.[activeLayerTarget] || {};
          const hasAnyTransform = Object.values(config.layerTransforms || {}).some(
            (t) =>
              (t?.dx ?? 0) !== 0 ||
              (t?.dy ?? 0) !== 0 ||
              (t?.scale ?? 1) !== 1 ||
              (t?.rotate ?? 0) !== 0 ||
              (t?.skewX ?? 0) !== 0 ||
              Boolean(t?.mirror)
          );
          return (
            <div className="border-t border-[var(--cg-border)] bg-[var(--cg-surface)] shrink-0">
              <button
                type="button"
                onClick={() => setFineTuneOpen((v) => !v)}
                aria-expanded={fineTuneOpen}
                className="w-full px-4 py-2 flex items-center justify-between text-xs font-medium text-[var(--cg-ink)] hover:bg-[var(--cg-surface-soft)] transition-colors"
              >
                <span className="inline-flex items-center gap-1.5">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--cg-accent-text)]" />
                  <span>Ajuste Fino (Camadas)</span>
                  {hasAnyTransform && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--cg-accent)]" />
                  )}
                </span>
                {fineTuneOpen ? (
                  <ChevronDown className="w-3.5 h-3.5 text-[var(--cg-ink-muted)]" />
                ) : (
                  <ChevronUp className="w-3.5 h-3.5 text-[var(--cg-ink-muted)]" />
                )}
              </button>

              {fineTuneOpen && (
                <div className="px-4 pb-3 pt-1 space-y-2.5 border-t border-[var(--cg-border)]/60 max-h-60 overflow-y-auto">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1">
                      {LAYER_TRANSFORM_TARGETS.map((layer) => {
                        const active = activeLayerTarget === layer.id;
                        return (
                          <button
                            key={layer.id}
                            type="button"
                            onClick={() => setActiveLayerTarget(layer.id)}
                            className={`px-2 py-1 rounded-md border text-[10px] font-medium transition-colors ${
                              active
                                ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                                : 'border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                            }`}
                          >
                            {layer.label}
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => resetLayerTransform(activeLayerTarget)}
                        className="px-2 py-1 rounded-md border border-[var(--cg-border)] text-[10px] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
                      >
                        Zerar
                      </button>
                      {hasAnyTransform && (
                        <button
                          type="button"
                          onClick={resetAllLayerTransforms}
                          className="px-2 py-1 rounded-md border border-[var(--cg-border)] text-[10px] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
                        >
                          Todas
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    <SliderField
                      label="X"
                      value={cur.dx ?? 0}
                      min={-40}
                      max={40}
                      step={1}
                      format={(v) => `${v > 0 ? '+' : ''}${v}`}
                      onChange={(v) => patchLayerTransform(activeLayerTarget, { dx: v })}
                    />
                    <SliderField
                      label="Y"
                      value={cur.dy ?? 0}
                      min={-40}
                      max={40}
                      step={1}
                      format={(v) => `${v > 0 ? '+' : ''}${v}`}
                      onChange={(v) => patchLayerTransform(activeLayerTarget, { dy: v })}
                    />
                    <SliderField
                      label="Escala"
                      value={cur.scale ?? 1}
                      min={0.5}
                      max={1.6}
                      step={0.02}
                      format={(v) => `${Math.round(v * 100)}%`}
                      onChange={(v) => patchLayerTransform(activeLayerTarget, { scale: v })}
                    />
                    <SliderField
                      label="Giro"
                      value={cur.rotate ?? 0}
                      min={-45}
                      max={45}
                      step={1}
                      format={(v) => `${v}°`}
                      onChange={(v) => patchLayerTransform(activeLayerTarget, { rotate: v })}
                    />
                    <SliderField
                      label="Inclinar"
                      value={cur.skewX ?? 0}
                      min={-30}
                      max={30}
                      step={1}
                      format={(v) => `${v}°`}
                      onChange={(v) => patchLayerTransform(activeLayerTarget, { skewX: v })}
                    />
                    <label className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[10px] text-[var(--cg-ink)] cursor-pointer self-end">
                      <input
                        type="checkbox"
                        checked={Boolean(cur.mirror)}
                        onChange={(e) =>
                          patchLayerTransform(activeLayerTarget, { mirror: e.target.checked })
                        }
                        className="accent-[var(--cg-accent)]"
                      />
                      <span>Espelhar</span>
                    </label>
                  </div>
                </div>
              )}
            </div>
          );
        })()}
      </div>

      {stageOpen && (
        <CharacterStudioStageModal
          currentName={name}
          currentConfig={config}
          avatars={avatars}
          onImportCode={(importedName, importedCfg) => {
            setName(importedName);
            commitConfig(importedCfg);
          }}
          onClose={() => setStageOpen(false)}
          onNotify={onNotify}
        />
      )}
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
          <circle cx="24" cy="26" r="12" fill={skin} />
          {kind === 'hairBack' ? (
            <path
              d={
                id.includes('longo') || id.includes('ondulado') || id.includes('tranca')
                  ? 'M10,20 C10,7 38,7 38,20 L40,42 L8,42 Z'
                  : id.includes('rabo') || id.includes('maria') || id.includes('coque')
                    ? 'M12,22 C12,9 36,9 36,22 C42,24 44,34 38,38 L10,38 C4,34 6,24 12,22 Z'
                    : 'M11,22 C11,8 37,8 37,22 C37,30 33,34 24,34 C15,34 11,30 11,22 Z'
              }
              fill={hair}
            />
          ) : (
            <path
              d={
                id.includes('reta')
                  ? 'M12,22 C12,9 36,9 36,22 L12,22 Z'
                  : id.includes('lateral') || id.includes('espetad')
                    ? 'M12,24 C12,9 36,9 36,22 L28,18 L24,25 L18,19 Z'
                    : 'M12,23 C12,9 36,9 36,23 Q28,16 24,22 Q20,16 12,23 Z'
              }
              fill={hair}
            />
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
}: {
  title: string;
  options: AvatarOption[];
  value: string;
  onChange: (id: string) => void;
  columns?: 3 | 4 | 5;
  rightSlot?: React.ReactNode;
  thumbKind?: ThumbKind;
  previewColors?: ThumbColors;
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
        <h3 className="text-xs font-medium text-[var(--cg-ink-muted)]">{title}</h3>
        {rightSlot}
      </div>
      <div className={`grid ${gridCls} gap-1.5`}>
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
