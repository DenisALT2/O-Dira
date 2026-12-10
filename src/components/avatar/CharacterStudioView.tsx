import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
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
  AVATAR_BODY_POSES,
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
  AVATAR_FACE_SHAPES,
  AVATAR_FACIAL_HAIR,
  AVATAR_FRAMES,
  AVATAR_GLASSES,
  AVATAR_HAIR_AHOGE,
  AVATAR_HAIR_BACK,
  AVATAR_HAIR_FRONT,
  AVATAR_HAIR_SIDE,
  AVATAR_HAIR_STREAKS,
  AVATAR_HAND_PROPS,
  AVATAR_HEADGEAR,
  AVATAR_LIGHT_DIRS,
  AVATAR_MAKEUP,
  AVATAR_MOUTHS,
  AVATAR_NECKLACES,
  AVATAR_NOSES,
  AVATAR_OUTFITS,
  AVATAR_POSES,
  AVATAR_PUPILS,
  AVATAR_RENDER_STYLES,
  AVATAR_SHOES,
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
import { AvatarSvg } from './AvatarSvg';
import { CharacterStudioStageModal } from './CharacterStudioStageModal';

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

const TABS: Array<{ id: StudioTab; label: string }> = [
  { id: 'corpo', label: 'Corpo' },
  { id: 'cabelo', label: 'Cabelo' },
  { id: 'rosto', label: 'Rosto' },
  { id: 'detalhes', label: 'Detalhes' },
  { id: 'roupa', label: 'Roupas' },
  { id: 'acessorios', label: 'Acessórios' },
  { id: 'cena', label: 'Cena' },
  { id: 'presets', label: 'Presets' },
];

async function rasterizeSvgToPngDataUrl(svgEl: SVGSVGElement, size = 1024): Promise<string> {
  const clone = svgEl.cloneNode(true) as SVGSVGElement;
  const vb = (svgEl.getAttribute('viewBox') || '0 0 400 400').split(/\s+/).map(Number);
  const vbW = vb[2] || 400;
  const vbH = vb[3] || 400;
  const outW = size;
  const outH = Math.round((size * vbH) / vbW);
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
  const [locks, setLocks] = useState<Partial<Record<AvatarCategoryKey, boolean>>>({});
  const [transparentExport, setTransparentExport] = useState(false);
  const [stageOpen, setStageOpen] = useState(false);

  const svgRef = useRef<SVGSVGElement>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const totalOptions = useMemo(() => countTotalAvatarOptions(), []);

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

  const handleExportPng = async () => {
    if (!svgRef.current) return;
    try {
      const dataUrl = await rasterizeSvgToPngDataUrl(svgRef.current, 1024);
      if (!dataUrl) {
        onNotify('Falha ao gerar PNG.');
        return;
      }
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `${(name.trim() || 'personagem').replace(/\s+/g, '-').toLowerCase()}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      onNotify('PNG exportado (1024×1024).');
    } catch {
      onNotify('Falha ao exportar PNG.');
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
    <div className="h-full flex flex-col lg:flex-row overflow-hidden bg-[var(--cg-bg)]">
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
          <button
            type="button"
            onClick={undo}
            disabled={histIdx <= 0}
            title="Desfazer (Ctrl+Z)"
            aria-label="Desfazer"
            className="p-1.5 rounded-lg text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-[var(--cg-surface-soft)] disabled:opacity-30 transition-colors"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={histIdx >= history.length - 1}
            title="Refazer (Ctrl+Y)"
            aria-label="Refazer"
            className="p-1.5 rounded-lg text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-[var(--cg-surface-soft)] disabled:opacity-30 transition-colors"
          >
            <Redo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => commitConfig(randomizeAvatarConfig(config, locks))}
            title="Aleatorizar (respeita travas)"
            aria-label="Aleatorizar personagem"
            className="p-1.5 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)] transition-colors"
          >
            <Dices className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            title="Salvar personagem (Ctrl+S)"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] text-white text-xs font-medium transition-colors shrink-0"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Salvar</span>
          </button>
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

        {/* Portrait / Full-Body Preview Stage */}
        <div className="flex-1 flex flex-col items-center justify-center p-4 sm:p-5 gap-3 min-h-[280px]">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)]">
            <button
              type="button"
              onClick={() => patch({ fullBody: false })}
              className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                !config.fullBody
                  ? 'bg-[var(--cg-accent)] text-white'
                  : 'text-[var(--cg-ink-muted)] hover:text-white'
              }`}
            >
              Retrato (Busto)
            </button>
            <button
              type="button"
              onClick={() =>
                patch({
                  fullBody: true,
                  bottomOutfit: config.bottomOutfit || 'calca_reta',
                  bottomColor: config.bottomColor || '#1e2433',
                  shoes: config.shoes || 'botas',
                  shoesColor: config.shoesColor || '#14171f',
                  bodyPose: config.bodyPose || 'padrao',
                })
              }
              className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                config.fullBody
                  ? 'bg-[var(--cg-accent)] text-white'
                  : 'text-[var(--cg-ink-muted)] hover:text-white'
              }`}
            >
              Corpo Inteiro
            </button>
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
            className={`w-full ${
              config.fullBody ? 'max-w-[260px] aspect-[4/7]' : 'max-w-[380px] aspect-square'
            } rounded-2xl overflow-hidden border border-[var(--cg-border)] shadow-2xl relative ${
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
              <button
                type="button"
                onClick={() => patch({ flipX: !config.flipX })}
                title={config.flipX ? 'Desespelhar retrato' : 'Espelhar retrato'}
                aria-label="Espelhar retrato"
                className={`p-1.5 rounded-lg border backdrop-blur-sm transition-colors ${
                  config.flipX
                    ? 'bg-[var(--cg-accent)] border-[var(--cg-accent)] text-white'
                    : 'bg-black/55 border-white/15 text-white/80 hover:text-white hover:bg-black/75'
                }`}
              >
                <FlipHorizontal2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={toggleCloseup}
                title={isCloseup ? 'Voltar ao busto' : 'Close-up no rosto'}
                aria-label={isCloseup ? 'Afastar câmera' : 'Aproximar rosto'}
                className={`p-1.5 rounded-lg border backdrop-blur-sm transition-colors ${
                  isCloseup
                    ? 'bg-[var(--cg-accent)] border-[var(--cg-accent)] text-white'
                    : 'bg-black/55 border-white/15 text-white/80 hover:text-white hover:bg-black/75'
                }`}
              >
                {isCloseup ? <ZoomOut className="w-3.5 h-3.5" /> : <ZoomIn className="w-3.5 h-3.5" />}
              </button>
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
            <button
              type="button"
              onClick={() => void handleExportPng()}
              title="Baixar PNG em alta resolução (1024×1024)"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[11px] text-[var(--cg-ink)] hover:border-[var(--cg-accent)] transition-colors shrink-0"
            >
              <ImageIcon className="w-3 h-3" />
              <span>PNG</span>
            </button>
            <button
              type="button"
              onClick={handleExportSvg}
              title="Baixar vetor SVG"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[11px] text-[var(--cg-ink)] hover:border-[var(--cg-accent)] transition-colors shrink-0"
            >
              <FileCode2 className="w-3 h-3" />
              <span>SVG</span>
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              title="Exportar arquivo JSON"
              aria-label="Exportar JSON"
              className="p-1.5 rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:border-[var(--cg-accent)] transition-colors shrink-0"
            >
              <Download className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => importRef.current?.click()}
              title="Importar JSON"
              aria-label="Importar JSON"
              className="p-1.5 rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:border-[var(--cg-accent)] transition-colors shrink-0"
            >
              <Upload className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => void handleCopyCode()}
              title="Copiar código JSON"
              aria-label="Copiar código"
              className="p-1.5 rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:border-[var(--cg-accent)] transition-colors shrink-0"
            >
              <Copy className="w-3 h-3" />
            </button>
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
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Category Tab Bar */}
        <div className="px-4 py-2 border-b border-[var(--cg-border)] bg-[var(--cg-surface)] flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            {TABS.map((t) => {
              const active = tab === t.id;
              const isLocked = t.id !== 'presets' && Boolean(locks[t.id]);
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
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
          <span className="hidden xl:inline text-[11px] text-[var(--cg-ink-muted)] shrink-0 tabular-nums">
            {totalOptions} peças
          </span>
        </div>

        {/* Per-category Lock & Randomize utility bar */}
        {tab !== 'presets' && (
          <div className="px-5 py-2 border-b border-[var(--cg-border)]/70 bg-[var(--cg-surface)]/40 flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--cg-ink)]">
              {TABS.find((t) => t.id === tab)?.label}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => toggleLock(tab)}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] transition-colors ${
                  locks[tab]
                    ? 'border-[var(--cg-accent)]/50 bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                    : 'border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                }`}
              >
                {locks[tab] ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                <span>{locks[tab] ? 'Travado' : 'Travar'}</span>
              </button>
              <button
                type="button"
                onClick={() => commitConfig(randomizeAvatarConfig(config, {}, tab))}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--cg-border)] bg-[var(--cg-surface)] text-[11px] text-[var(--cg-ink)] hover:border-[var(--cg-accent)] transition-colors"
              >
                <Dices className="w-3 h-3" />
                <span>Sortear aba</span>
              </button>
            </div>
          </div>
        )}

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
              {config.fullBody && (
                <div className="p-3.5 rounded-xl bg-[var(--cg-surface)] border border-[var(--cg-border)] space-y-4">
                  <div className="text-xs font-semibold text-[var(--cg-accent-text)]">
                    Corpo Inteiro — Parte Inferior & Calçados
                  </div>
                  <OptionSection
                    title="Pose do corpo"
                    options={AVATAR_BODY_POSES}
                    value={config.bodyPose || 'padrao'}
                    onChange={(v) => patch({ bodyPose: v as CharacterAvatarConfig['bodyPose'] })}
                    columns={3}
                  />
                  <OptionSection
                    title="Parte inferior"
                    options={AVATAR_BOTTOM_OUTFITS}
                    value={config.bottomOutfit || 'calca_reta'}
                    onChange={(v) => patch({ bottomOutfit: v })}
                    columns={4}
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <label className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-xs text-[var(--cg-ink-muted)]">
                      <span>Cor inferior</span>
                      <input
                        type="color"
                        value={config.bottomColor || '#1e2433'}
                        onChange={(e) => patch({ bottomColor: e.target.value })}
                        className="w-6 h-5 bg-transparent border-0 cursor-pointer"
                      />
                    </label>
                    <label className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-xs text-[var(--cg-ink-muted)]">
                      <span>Cor calçado</span>
                      <input
                        type="color"
                        value={config.shoesColor || '#14171f'}
                        onChange={(e) => patch({ shoesColor: e.target.value })}
                        className="w-6 h-5 bg-transparent border-0 cursor-pointer"
                      />
                    </label>
                  </div>
                  <OptionSection
                    title="Calçados"
                    options={AVATAR_SHOES}
                    value={config.shoes || 'botas'}
                    onChange={(v) => patch({ shoes: v })}
                    columns={3}
                  />
                  <label className="block space-y-1">
                    <div className="flex items-center justify-between text-[11px] text-[var(--cg-ink-muted)]">
                      <span>Altura das pernas</span>
                      <span className="font-mono tabular-nums">
                        {Math.round((config.legHeight ?? 1) * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.86}
                      max={1.16}
                      step={0.02}
                      value={config.legHeight ?? 1}
                      onChange={(e) => patch({ legHeight: Number(e.target.value) })}
                      className="w-full accent-[var(--cg-accent)]"
                    />
                  </label>
                </div>
              )}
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
              />
              <OptionSection
                title="Orelhas"
                options={AVATAR_EARS}
                value={config.ears}
                onChange={(v) => patch({ ears: v })}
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
                      <button
                        key={tone.skin}
                        type="button"
                        onClick={() => patch({ skinColor: tone.skin, skinShadeColor: tone.shade })}
                        title={tone.skin}
                        aria-label={`Tom de pele ${tone.skin}`}
                        className={`relative aspect-square rounded-md border overflow-hidden transition-transform ${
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
                title="Cor do cabelo"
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

              <section className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/50 p-3 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2 text-xs text-[var(--cg-ink)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.hairUseGradient}
                      onChange={(e) => patch({ hairUseGradient: e.target.checked })}
                      className="accent-[var(--cg-accent)]"
                    />
                    <span>Degradê nas pontas (ombré)</span>
                  </label>
                  {config.hairUseGradient && (
                    <ColorInline
                      label="Pontas"
                      value={config.hairTipColor}
                      onChange={(v) => patch({ hairTipColor: v })}
                    />
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                title="Mecha colorida / grisalho"
                options={AVATAR_HAIR_STREAKS}
                value={config.hairStreak || 'nenhum'}
                onChange={(v) => patch({ hairStreak: v })}
                rightSlot={
                  config.hairStreak && config.hairStreak !== 'nenhum' ? (
                    <ColorInline
                      label="Cor"
                      value={config.hairStreakColor || config.hairTipColor}
                      onChange={(v) => patch({ hairStreakColor: v })}
                    />
                  ) : undefined
                }
              />
              <OptionSection
                title="Cabelo traseiro"
                options={AVATAR_HAIR_BACK}
                value={config.hairBack}
                onChange={(v) => patch({ hairBack: v })}
              />
              <OptionSection
                title="Franja"
                options={AVATAR_HAIR_FRONT}
                value={config.hairFront}
                onChange={(v) => patch({ hairFront: v })}
              />
              <OptionSection
                title="Mechas laterais"
                options={AVATAR_HAIR_SIDE}
                value={config.hairSide}
                onChange={(v) => patch({ hairSide: v })}
              />
              <OptionSection
                title="Fio no topo (ahoge)"
                options={AVATAR_HAIR_AHOGE}
                value={config.hairAhoge}
                onChange={(v) => patch({ hairAhoge: v })}
              />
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
                rightSlot={
                  <ColorInline
                    label="Cor"
                    value={config.eyebrowColor}
                    onChange={(v) => patch({ eyebrowColor: v })}
                  />
                }
              />
              <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <SliderField
                  label="Altura sobrancelhas"
                  value={config.eyebrowOffsetY}
                  min={-10}
                  max={10}
                  step={1}
                  onChange={(v) => patch({ eyebrowOffsetY: v })}
                />
                <SliderField
                  label="Inclinação sobrancelhas"
                  value={config.eyebrowTilt ?? 0}
                  min={-12}
                  max={12}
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
              />
              <ColorPaletteSection
                title="Cor dos lábios / batom"
                colors={LIP_PALETTE}
                value={config.mouthColor}
                onChange={(v) => patch({ mouthColor: v })}
              />
              <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <SliderField
                  label="Intensidade lábios"
                  value={config.lipIntensity ?? 0.5}
                  min={0}
                  max={1}
                  step={0.05}
                  format={(v) => `${Math.round(v * 100)}%`}
                  onChange={(v) => patch({ lipIntensity: v })}
                />
                <SliderField
                  label="Tamanho boca"
                  value={config.mouthScale ?? 1}
                  min={0.76}
                  max={1.3}
                  step={0.02}
                  format={(v) => `${Math.round(v * 100)}%`}
                  onChange={(v) => patch({ mouthScale: v })}
                />
                <SliderField
                  label="Altura boca"
                  value={config.mouthOffsetY}
                  min={-8}
                  max={10}
                  step={1}
                  onChange={(v) => patch({ mouthOffsetY: v })}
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
              <OptionSection
                title="Óculos, visor ou máscara"
                options={AVATAR_GLASSES}
                value={config.glasses}
                onChange={(v) => patch({ glasses: v })}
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

          {tab === 'presets' && (
            <section className="space-y-3">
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
                        <AvatarSvg config={previewCfg} name={preset.label} className="w-full h-full block group-hover:scale-[1.03] transition-transform duration-200" />
                      </div>
                      <div className="px-2.5 py-1.5 flex items-center justify-between">
                        <span className="text-xs font-medium text-[var(--cg-ink)]">{preset.label}</span>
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
            </section>
          )}
        </div>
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

function OptionSection({
  title,
  options,
  value,
  onChange,
  columns,
  rightSlot,
}: {
  title: string;
  options: AvatarOption[];
  value: string;
  onChange: (id: string) => void;
  columns?: 3 | 4 | 5;
  rightSlot?: React.ReactNode;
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
              {opt.label}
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
  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-medium text-[var(--cg-ink-muted)]">{title}</h3>
        <div className="flex items-center gap-3">
          {rightSlot}
          <input
            type="color"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            aria-label={`${title} personalizada`}
            className="w-5 h-5 rounded border border-[var(--cg-border)] bg-transparent cursor-pointer"
          />
        </div>
      </div>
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
