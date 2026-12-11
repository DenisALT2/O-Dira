import { useEffect, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react';
import {
  BookOpen,
  Check,
  Cloud,
  Copy,
  Database,
  Download,
  Heart,
  Image as ImageIcon,
  Layers,
  Palette,
  Plus,
  RotateCcw,
  Search,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { VaultStoragePersistenceCard } from './VaultStoragePersistenceCard';
import type {
  ActiveSection,
  AppSettings,
  CanvasPatternId,
  CornerStyleId,
  CustomTemplate,
  DensityId,
  EditorialStatus,
  EditorWidthId,
  EntityType,
  FontPairingId,
  LibraryPdfViewMode,
  LineHeightId,
  Universe,
  WorkspaceKind,
} from '../types/vault';
import {
  ENTITY_TYPE_LABELS,
  ENTITY_TYPE_PLURALS,
  STATUS_LABELS,
} from '../types/vault';
import { WORKSPACE_FORMATS } from '../data/workspaceFormats';
import {
  ACCENT_SWATCHES,
  CURATED_THEMES,
  DEFAULT_SECTION_LABELS,
  FONT_FAMILY_OPTIONS,
  THEME_PRESETS,
  applyCuratedTheme,
  mergeSettings,
} from '../data/settingsDefaults';
import { generateId } from '../utils/vaultLogic';
import { triggerFileDownload } from '../store/vaultDb';
import { getBlobStorageStats, saveBlob } from '../store/blobDb';
import { formatBytesPt } from '../utils/formatters';
import { DynamicIcon, IconPickerButton } from './IconRegistry';
import {
  BACKGROUND_GRADIENT_PRESETS,
  DEFAULT_BACKGROUND_CONFIG,
  KNOWN_WORKSPACE_TARGETS,
  buildThemeExportPayload,
  parseImportedThemePayload,
  type BackgroundConfig,
} from '../utils/customizationLogic';
import { AccessibleTooltip } from './ui';

export type SettingsTab =
  | 'aparencia'
  | 'icones'
  | 'modulos'
  | 'editor'
  | 'estudios'
  | 'modelos'
  | 'drive'
  | 'cofre';

interface SettingsViewProps {
  settings: AppSettings;
  universes: Universe[];
  activeUniverseId: string;
  initialTab?: SettingsTab;
  drivePanel?: ReactNode;
  driveStatusCard?: ReactNode;
  onUpdateSettings: (updater: (prev: AppSettings) => AppSettings) => void;
  onResetSettings: () => void;
  onOpenNewUniverse: () => void;
  onSwitchUniverse: (id: string) => void;
  onRenameUniverse: (id: string, name: string) => void;
  onDuplicateUniverse: (id: string) => void;
  onDeleteUniverse: (id: string) => void;
  onExportVaultJson: () => void;
  onImportVaultJson: (file: File) => void;
  onClearEntireVault: () => void;
  onPruneOrphanBlobs?: () => Promise<{ removed: number; freedBytes: number }>;
  onNotify: (msg: string) => void;
}

const ENTITY_TYPES: EntityType[] = [
  'mundo',
  'personagem',
  'historia',
  'lugar',
  'faccao',
  'artefato',
  'diario',
  'nota',
];

const ALL_SECTIONS: Array<Exclude<ActiveSection, 'configuracoes'>> = [
  'inicio',
  'notas',
  'bases',
  'cronologia',
  'mapas',
  'genealogia',
  'avatar',
  'quadro',
  'diario',
  'grafo',
  'chat',
];

const STATUS_KEYS: EditorialStatus[] = ['rascunho', 'revisao', 'canonico', 'arquivado'];

function SweetToggle({
  label,
  hint,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
}) {
  const row = (
    <div className="flex items-center justify-between gap-4 py-2 border-b border-[#E2E5EA]/70 dark:border-[#242A35] last:border-b-0">
      <div className="min-w-0 text-xs sm:text-sm font-medium text-[#111827] dark:text-[#F1F5F9] truncate">
        {label}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-[var(--cg-accent)] focus:ring-offset-1 disabled:opacity-40 ${
          checked ? 'bg-[var(--cg-accent)]' : 'bg-[#CBD5E1] dark:bg-[#334155]'
        }`}
      >
        <span
          className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform duration-150 ${
            checked ? 'translate-x-4' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );

  return hint ? (
    <AccessibleTooltip content={hint} side="top">
      {row}
    </AccessibleTooltip>
  ) : (
    row
  );
}

function SectionCard({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="p-4 bg-white dark:bg-[#161B22] border border-[#E2E5EA] dark:border-[#242A35] rounded-2xl space-y-2.5">
      {subtitle ? (
        <AccessibleTooltip content={subtitle} side="right">
          <h3
            tabIndex={0}
            className="font-editorial text-sm sm:text-base font-semibold text-[#111827] dark:text-[#F8FAFC] inline-block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cg-accent)] rounded"
          >
            {title}
          </h3>
        </AccessibleTooltip>
      ) : (
        <h3 className="font-editorial text-sm sm:text-base font-semibold text-[#111827] dark:text-[#F8FAFC]">
          {title}
        </h3>
      )}
      <div>{children}</div>
    </section>
  );
}

export function SettingsView({
  settings,
  universes,
  activeUniverseId,
  initialTab,
  drivePanel,
  driveStatusCard,
  onUpdateSettings,
  onResetSettings,
  onOpenNewUniverse,
  onSwitchUniverse,
  onRenameUniverse,
  onDuplicateUniverse,
  onDeleteUniverse,
  onExportVaultJson,
  onImportVaultJson,
  onClearEntireVault,
  onPruneOrphanBlobs,
  onNotify,
}: SettingsViewProps) {
  const [tab, setTab] = useState<SettingsTab>(initialTab || 'aparencia');
  useEffect(() => {
    if (initialTab) setTab(initialTab);
  }, [initialTab]);
  const [blobStats, setBlobStats] = useState<{ count: number; totalBytes: number } | null>(null);
  const [pruningBlobs, setPruningBlobs] = useState(false);
  useEffect(() => {
    if (tab !== 'cofre') return;
    let alive = true;
    void getBlobStorageStats().then((st) => {
      if (alive) setBlobStats(st);
    });
    return () => {
      alive = false;
    };
  }, [tab]);
  const [search, setSearch] = useState('');
  const [confirmResetPrefs, setConfirmResetPrefs] = useState(false);
  const [confirmClearVault, setConfirmClearVault] = useState(false);
  const [confirmDeleteUnivId, setConfirmDeleteUnivId] = useState<string | null>(null);
  const [renamingUniv, setRenamingUniv] = useState<{ id: string; name: string } | null>(null);

  // Custom template form
  const [tplLabel, setTplLabel] = useState('');
  const [tplType, setTplType] = useState<EntityType>('nota');
  const [tplDesc, setTplDesc] = useState('');
  const [tplTags, setTplTags] = useState('');
  const [tplHeadings, setTplHeadings] = useState('Visão geral, Detalhes importantes, Segredos');
  const [tplError, setTplError] = useState('');

  const importPrefsRef = useRef<HTMLInputElement>(null);
  const importThemeRef = useRef<HTMLInputElement>(null);
  const importVaultRef = useRef<HTMLInputElement>(null);
  const bgFileInputRef = useRef<HTMLInputElement>(null);

  const [bgTargetId, setBgTargetId] = useState<string>('global');

  const workspaceBgOptions = [
    ...KNOWN_WORKSPACE_TARGETS,
    ...universes.map((u) => ({
      id: u.id,
      label: `Espaço: ${u.name}`,
      category: 'espaco' as const,
    })),
  ];

  const hasPerTargetOverride =
    bgTargetId !== 'global' && Boolean(settings.perWorkspaceBackgrounds?.[bgTargetId]);

  const bgConfig: BackgroundConfig =
    bgTargetId === 'global'
      ? { ...DEFAULT_BACKGROUND_CONFIG, ...(settings.background || {}) }
      : {
          ...DEFAULT_BACKGROUND_CONFIG,
          ...(settings.perWorkspaceBackgrounds?.[bgTargetId] || settings.background || {}),
        };

  const updateTargetBg = (updater: (prev: BackgroundConfig) => BackgroundConfig) => {
    onUpdateSettings((p) => {
      if (bgTargetId === 'global') {
        const cur = { ...DEFAULT_BACKGROUND_CONFIG, ...(p.background || {}) };
        return { ...p, background: updater(cur) };
      }
      const cur = {
        ...DEFAULT_BACKGROUND_CONFIG,
        ...(p.perWorkspaceBackgrounds?.[bgTargetId] || p.background || {}),
      };
      return {
        ...p,
        perWorkspaceBackgrounds: {
          ...(p.perWorkspaceBackgrounds || {}),
          [bgTargetId]: updater(cur),
        },
      };
    });
  };

  const clearTargetBgOverride = () => {
    if (bgTargetId === 'global') {
      onUpdateSettings((p) => ({ ...p, background: { ...DEFAULT_BACKGROUND_CONFIG } }));
      return;
    }
    onUpdateSettings((p) => {
      const next = { ...(p.perWorkspaceBackgrounds || {}) };
      delete next[bgTargetId];
      return { ...p, perWorkspaceBackgrounds: next };
    });
    onNotify('Esta área voltou a seguir o plano de fundo global.');
  };

  const customizedCount = Object.keys(settings.customElements || {}).length;
  const reorderedGroupCount = Object.keys(settings.elementOrder || {}).length;

  const handleUploadBgImage = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const blobId = `bg_${Date.now()}`;
    await saveBlob(blobId, file, { name: file.name, type: file.type });
    updateTargetBg((cur) => ({
      ...cur,
      mode: 'image',
      imageBlobId: blobId,
      imageUrl: '',
    }));
    onNotify('Imagem de fundo aplicada e salva!');
    e.target.value = '';
  };

  const navTabs: Array<{ id: SettingsTab; label: string; desc: string; icon: typeof Palette }> = [
    { id: 'aparencia', label: 'Aparência & Temas', desc: 'Cores, fontes e clima', icon: Palette },
    { id: 'icones', label: 'Ícones & Identidade', desc: 'Nome, símbolos e cores', icon: Sparkles },
    { id: 'modulos', label: 'Seções & Barra Lateral', desc: 'Ligar ou ocultar áreas', icon: Layers },
    { id: 'editor', label: 'Escrita & Editor', desc: 'Modo, links e inspetor', icon: BookOpen },
    { id: 'estudios', label: 'Estúdios & Canvas', desc: 'Mapas, quadro e atalhos', icon: Sliders },
    { id: 'modelos', label: 'Modelos & Rótulos', desc: 'Fichas e nomes próprios', icon: Heart },
    { id: 'drive', label: 'Nuvem & Drive', desc: 'Google Drive (O-DIRÃ Vault) e conta', icon: Cloud },
    { id: 'cofre', label: 'Cofre & Backup', desc: 'Universos, Drive e cópias locais', icon: Database },
  ];

  const handleExportPrefs = () => {
    triggerFileDownload(
      'cosmografo-preferencias.json',
      JSON.stringify(settings, null, 2),
      'application/json;charset=utf-8'
    );
    onNotify('Suas preferências foram salvas em JSON.');
  };

  const handleImportPrefs = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}')) as Partial<AppSettings>;
        const merged = mergeSettings(parsed);
        onUpdateSettings(() => merged);
        onNotify('Preferências importadas com carinho!');
      } catch {
        onNotify('Não foi possível ler o arquivo de preferências.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleExportThemeJson = () => {
    const payload = buildThemeExportPayload(settings);
    triggerFileDownload(
      'o-dira-tema.json',
      JSON.stringify(payload, null, 2),
      'application/json;charset=utf-8'
    );
    onNotify('Tema exportado em JSON com sucesso!');
  };

  const handleImportThemeJson = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const raw: unknown = JSON.parse(String(reader.result || '{}'));
        const parsed = parseImportedThemePayload(raw);
        if (!parsed) {
          onNotify('Arquivo JSON não contém dados de tema válidos.');
          return;
        }
        onUpdateSettings((prev) =>
          mergeSettings({
            ...prev,
            theme: parsed.theme ? { ...prev.theme, ...parsed.theme } : prev.theme,
            background: parsed.background
              ? { ...DEFAULT_BACKGROUND_CONFIG, ...parsed.background }
              : prev.background,
            perWorkspaceBackgrounds:
              parsed.perWorkspaceBackgrounds ?? prev.perWorkspaceBackgrounds,
            chrome: parsed.chrome ? { ...prev.chrome, ...parsed.chrome } : prev.chrome,
            customElements: parsed.customElements ?? prev.customElements,
          })
        );
        onNotify('Tema importado e aplicado com sucesso!');
      } catch {
        onNotify('Não foi possível ler o arquivo de tema (.json).');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleCreateTemplate = (e: FormEvent) => {
    e.preventDefault();
    if (!tplLabel.trim()) {
      setTplError('Dê um nome simpático ao modelo.');
      return;
    }
    const created: CustomTemplate = {
      id: generateId('ctpl'),
      label: tplLabel.trim(),
      type: tplType,
      description: tplDesc.trim() || 'Modelo personalizado criado por você.',
      supertags: tplTags
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      headings: tplHeadings
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    };
    onUpdateSettings((prev) => ({
      ...prev,
      customTemplates: [...prev.customTemplates, created],
    }));
    setTplLabel('');
    setTplDesc('');
    setTplTags('');
    setTplError('');
    onNotify(`Modelo "${created.label}" adicionado!`);
  };

  const q = search.trim().toLowerCase();

  // Quick searchable flat catalog so user can type anything and jump or toggle immediately
  const quickToggleCatalog: Array<{
    key: string;
    label: string;
    group: string;
    hint: string;
    checked: boolean;
    toggle: (v: boolean) => void;
  }> = [
    {
      key: 'ctx',
      label: 'Menus rápidos de botão direito',
      group: 'Interação',
      hint: 'Menu próprio em cada parte do programa ao clicar com o botão direito.',
      checked: settings.interaction.enableContextMenus,
      toggle: (v) => onUpdateSettings((p) => ({ ...p, interaction: { ...p.interaction, enableContextMenus: v } })),
    },
    {
      key: 'keys',
      label: 'Atalhos de teclado (Ctrl+K, Ctrl+Shift+N)',
      group: 'Interação',
      hint: 'Busca rápida e captura instantânea em qualquer tela.',
      checked: settings.interaction.enableKeyboardShortcuts,
      toggle: (v) => onUpdateSettings((p) => ({ ...p, interaction: { ...p.interaction, enableKeyboardShortcuts: v } })),
    },
    {
      key: 'toasts',
      label: 'Avisos gentis ao salvar ações',
      group: 'Interação',
      hint: 'Pequenas mensagens discretas no canto inferior direito.',
      checked: settings.interaction.showToasts,
      toggle: (v) => onUpdateSettings((p) => ({ ...p, interaction: { ...p.interaction, showToasts: v } })),
    },
    {
      key: 'anim',
      label: 'Transições e animações suaves',
      group: 'Aparência',
      hint: 'Desative se preferir respostas totalmente instantâneas.',
      checked: settings.theme.animations,
      toggle: (v) => onUpdateSettings((p) => ({ ...p, theme: { ...p.theme, animations: v } })),
    },
    {
      key: 'groupdrag',
      label: 'Arrastar moldura move itens dentro dela',
      group: 'Quadro Branco',
      hint: 'Cartões, post-its e traços dentro de um grupo acompanham o movimento.',
      checked: settings.whiteboard.dragGroupMovesChildren,
      toggle: (v) => onUpdateSettings((p) => ({ ...p, whiteboard: { ...p.whiteboard, dragGroupMovesChildren: v } })),
    },
    {
      key: 'snap',
      label: 'Encaixar cartões na grade do quadro',
      group: 'Quadro Branco',
      hint: 'Alinha automaticamente ao soltar ou arrastar.',
      checked: settings.whiteboard.snapToGrid,
      toggle: (v) => onUpdateSettings((p) => ({ ...p, whiteboard: { ...p.whiteboard, snapToGrid: v } })),
    },
    {
      key: 'mapdraw',
      label: 'Criador visual de mapas (sem imagem)',
      group: 'Mapas',
      hint: 'Desenhe ilhas, rios, estradas, carimbos e rótulos direto na tela.',
      checked: settings.maps.enableVisualCreator,
      toggle: (v) => onUpdateSettings((p) => ({ ...p, maps: { ...p.maps, enableVisualCreator: v } })),
    },
    {
      key: 'mapgrid',
      label: 'Grade cartográfica nos mapas por padrão',
      group: 'Mapas',
      hint: 'Linhas de latitude, longitude e rumo.',
      checked: settings.maps.defaultShowGrid,
      toggle: (v) => onUpdateSettings((p) => ({ ...p, maps: { ...p.maps, defaultShowGrid: v } })),
    },
    {
      key: 'tree',
      label: 'Árvore de arquivos na barra lateral',
      group: 'Barra lateral',
      hint: 'Lista expansível de mundos, personagens, histórias e demais fichas.',
      checked: settings.chrome.showArchiveTree,
      toggle: (v) => onUpdateSettings((p) => ({ ...p, chrome: { ...p.chrome, showArchiveTree: v } })),
    },
    {
      key: 'tabs',
      label: 'Barra de abas no editor de notas',
      group: 'Editor',
      hint: 'Alterne rapidamente entre várias fichas abertas.',
      checked: settings.editor.showTabs,
      toggle: (v) => onUpdateSettings((p) => ({ ...p, editor: { ...p.editor, showTabs: v } })),
    },
    {
      key: 'localgraph',
      label: 'Grafo local contextual no editor',
      group: 'Editor',
      hint: 'Mapa interativo das conexões imediatas da nota atual.',
      checked: settings.editor.showLocalGraph,
      toggle: (v) => onUpdateSettings((p) => ({ ...p, editor: { ...p.editor, showLocalGraph: v } })),
    },
    {
      key: 'slash',
      label: 'Comandos com barra (/) no editor',
      group: 'Editor',
      hint: 'Digite / para transformar ou inserir blocos.',
      checked: settings.editor.enableSlashCommands,
      toggle: (v) => onUpdateSettings((p) => ({ ...p, editor: { ...p.editor, enableSlashCommands: v } })),
    },
    {
      key: 'wikilink',
      label: 'Autocompletar [[links internos]]',
      group: 'Editor',
      hint: 'Sugere notas existentes enquanto você digita [[.',
      checked: settings.editor.enableWikilinkAutocomplete,
      toggle: (v) => onUpdateSettings((p) => ({ ...p, editor: { ...p.editor, enableWikilinkAutocomplete: v } })),
    },
    {
      key: 'cloud_major',
      label: 'Salvar mudanças automaticamente no Google Drive',
      group: 'Nuvem & Drive',
      hint: 'Envia odira-vault.json automaticamente para a pasta O-DIRÃ Vault após 8s sem alterações.',
      checked: settings.cloud?.autoSyncMajorChanges !== false,
      toggle: (v) =>
        onUpdateSettings((p) => ({
          ...p,
          cloud: {
            autoSyncMajorChanges: v,
            autoSyncContinuous: p.cloud?.autoSyncContinuous ?? false,
            autoSyncDelaySec: p.cloud?.autoSyncDelaySec ?? 8,
            syncBinaryAssets: p.cloud?.syncBinaryAssets ?? true,
            confirmBeforeSync: p.cloud?.confirmBeforeSync ?? false,
          },
        })),
    },
    {
      key: 'cloud_confirm',
      label: 'Pedir confirmação antes de sincronizar com o Drive',
      group: 'Nuvem & Drive',
      hint: 'Ações destrutivas (excluir/restaurar) sempre pedem confirmação.',
      checked: Boolean(settings.cloud?.confirmBeforeSync),
      toggle: (v) =>
        onUpdateSettings((p) => ({
          ...p,
          cloud: {
            autoSyncMajorChanges: p.cloud?.autoSyncMajorChanges ?? true,
            autoSyncContinuous: p.cloud?.autoSyncContinuous ?? false,
            autoSyncDelaySec: p.cloud?.autoSyncDelaySec ?? 8,
            syncBinaryAssets: p.cloud?.syncBinaryAssets ?? true,
            confirmBeforeSync: v,
          },
        })),
    },
    {
      key: 'sb_compact',
      label: 'Barra lateral compacta',
      group: 'Barra lateral',
      hint: 'Reduz o espaçamento vertical dos itens no menu lateral.',
      checked: Boolean(settings.chrome.compactSidebar),
      toggle: (v) => onUpdateSettings((p) => ({ ...p, chrome: { ...p.chrome, compactSidebar: v } })),
    },
    {
      key: 'reduced_alpha',
      label: 'Reduzir transparências e desfoque',
      group: 'Aparência',
      hint: 'Superfícies sólidas para maior contraste e desempenho.',
      checked: Boolean(settings.chrome.reducedTransparency),
      toggle: (v) =>
        onUpdateSettings((p) => ({ ...p, chrome: { ...p.chrome, reducedTransparency: v } })),
    },
    {
      key: 'legends',
      label: 'Exibir legendas dos elementos (desative para modo só ícones)',
      group: 'Barra lateral',
      hint: 'Ao desativar, os textos de botões e barra superior ficam ocultos e aparecem ao passar o mouse.',
      checked: settings.chrome.showElementLegends !== false,
      toggle: (v) =>
        onUpdateSettings((p) => ({ ...p, chrome: { ...p.chrome, showElementLegends: v } })),
    },
    ...ALL_SECTIONS.map((sec) => ({
      key: `mod_${sec}`,
      label: `Módulo: ${DEFAULT_SECTION_LABELS[sec]}`,
      group: 'Seções',
      hint: 'Mostrar ou ocultar esta área do menu principal.',
      checked: settings.modules[sec],
      toggle: (v: boolean) =>
        onUpdateSettings((p) => ({ ...p, modules: { ...p.modules, [sec]: v } })),
    })),
  ];

  const matchingQuickToggles = q
    ? quickToggleCatalog.filter((item) =>
        `${item.label} ${item.group} ${item.hint}`.toLowerCase().includes(q)
      )
    : [];

  return (
    <div className="h-full overflow-y-auto bg-transparent">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 space-y-4">
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-[#E2E5EA] dark:border-[#242A35]">
          <h1 className="font-editorial text-xl font-semibold text-[#111827] dark:text-[#F8FAFC] tracking-tight">
            Configurações
          </h1>

          <div className="relative w-full sm:w-64 shrink-0">
            <Search className="w-3.5 h-3.5 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar..."
              aria-label="Buscar configuração"
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg bg-white dark:bg-[#161B22] border border-[#DDE1E7] dark:border-[#2A313D] text-[#111827] dark:text-[#F1F5F9] placeholder:text-[#6B7280]"
            />
          </div>
        </header>

        {/* Instant Search Results */}
        {q && (
          <SectionCard
            title={`Resultados para “${search}”`}
            subtitle={
              matchingQuickToggles.length
                ? 'Ajuste direto por aqui ou limpe a busca para explorar todas as abas.'
                : 'Nenhum atalho rápido bateu com esse termo — experimente navegar pelas abas abaixo.'
            }
          >
            {matchingQuickToggles.map((item) => (
              <SweetToggle
                key={item.key}
                label={`${item.label}`}
                hint={`${item.group} · ${item.hint}`}
                checked={item.checked}
                onChange={item.toggle}
              />
            ))}
          </SectionCard>
        )}

        {/* Two-Column Friendly Layout */}
        <div className="grid lg:grid-cols-[216px_1fr] gap-4 items-start">
          {/* Sub-navigation */}
          <nav
            aria-label="Categorias de configurações"
            className="flex lg:flex-col gap-1 overflow-x-auto pb-1 lg:pb-0 lg:sticky lg:top-4"
          >
            {navTabs.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <AccessibleTooltip key={item.id} content={item.desc} side="right">
                  <button
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-left transition-colors shrink-0 lg:w-full border ${
                      active
                        ? 'bg-white dark:bg-[#161B22] border-[#E2E5EA] dark:border-[#2A313D] text-[#111827] dark:text-[#F8FAFC] shadow-xs'
                        : 'border-transparent text-[#525B6B] dark:text-[#94A3B8] hover:bg-black/[0.035] dark:hover:bg-white/[0.04]'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        active ? 'text-[var(--cg-accent-text)]' : 'opacity-70'
                      }`}
                    />
                    <span className="text-xs font-medium whitespace-nowrap truncate">{item.label}</span>
                  </button>
                </AccessibleTooltip>
              );
            })}
          </nav>

          {/* Active Category Panel */}
          <div className="space-y-4 min-w-0">
            {tab === 'aparencia' && (
              <>
                <SectionCard
                  title="Temas Prontos Curados"
                  subtitle="Aplique paletas completas com fundo, tipografia e efeito de vidro em 1 clique."
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {CURATED_THEMES.map((curated) => {
                      const isMatch =
                        settings.theme.preset === curated.themePatch.preset &&
                        settings.theme.accentColor.toLowerCase() ===
                          (curated.themePatch.accentColor || '').toLowerCase() &&
                        (settings.background?.mode || 'preset') === curated.background.mode;
                      return (
                        <AccessibleTooltip
                          key={curated.id}
                          title={`${curated.name} (${curated.badge})`}
                          content={curated.description}
                          side="top"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onUpdateSettings((prev) => applyCuratedTheme(prev, curated.id));
                              onNotify(`Tema "${curated.name}" aplicado!`);
                            }}
                            className={`group text-left p-2 rounded-xl border transition-all flex flex-col gap-1.5 ${
                              isMatch
                                ? 'border-[var(--cg-accent)] ring-1 ring-[var(--cg-accent)] bg-[var(--cg-accent-soft)]/35'
                                : 'border-[#E2E5EA] dark:border-[#242A35] hover:border-[var(--cg-accent)]/70'
                            }`}
                          >
                            <div
                              style={{
                                background: curated.preview.gradient || curated.preview.bg,
                              }}
                              className="w-full h-10 rounded-lg border border-white/10 overflow-hidden flex shadow-xs"
                            >
                              <div
                                style={{ backgroundColor: curated.preview.sidebar }}
                                className="w-5 h-full border-r border-white/10 p-1 flex flex-col gap-1"
                              >
                                <span
                                  style={{ backgroundColor: curated.preview.accent }}
                                  className="w-2.5 h-1 rounded-full block"
                                />
                                <span
                                  style={{ backgroundColor: curated.preview.ink, opacity: 0.35 }}
                                  className="w-2 h-1 rounded-full block"
                                />
                              </div>
                              <div className="flex-1 p-1.5 flex items-end justify-between gap-1">
                                <div
                                  style={{ backgroundColor: curated.preview.surface }}
                                  className="h-3.5 w-9 rounded-sm border border-white/10"
                                />
                                <div className="flex items-center gap-1">
                                  {curated.preview.accentSecondary && (
                                    <span
                                      style={{ backgroundColor: curated.preview.accentSecondary }}
                                      className="w-2 h-2 rounded-full block"
                                    />
                                  )}
                                  <span
                                    style={{ backgroundColor: curated.preview.accent }}
                                    className="w-2 h-2 rounded-full block"
                                  />
                                </div>
                              </div>
                            </div>

                            <div className="min-w-0">
                              <div className="flex items-center justify-between gap-1.5">
                                <span className="text-xs font-semibold text-[#111827] dark:text-[#F8FAFC] truncate">
                                  {curated.name}
                                </span>
                                <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-black/5 dark:bg-white/10 text-[var(--cg-ink-muted)] shrink-0">
                                  {curated.badge}
                                </span>
                              </div>
                              {settings.chrome.showCardDescriptions && (
                                <p className="text-[11px] text-[var(--cg-ink-muted)] line-clamp-2 leading-snug mt-0.5">
                                  {curated.description}
                                </p>
                              )}
                            </div>
                          </button>
                        </AccessibleTooltip>
                      );
                    })}
                  </div>
                </SectionCard>

                <SectionCard title="Temas">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {THEME_PRESETS.map((preset) => {
                      const active = settings.theme.preset === preset.id;
                      return (
                        <AccessibleTooltip key={preset.id} content={preset.mood} side="top">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateSettings((prev) => ({
                                ...prev,
                                theme: {
                                  ...prev.theme,
                                  preset: preset.id,
                                  useCustomAccent: false,
                                  accentColor: preset.accent,
                                },
                              }))
                            }
                            className={`group text-left p-2 rounded-xl border transition-all flex items-center gap-2.5 ${
                              active
                                ? 'border-[var(--cg-accent)] ring-1 ring-[var(--cg-accent)] bg-[var(--cg-accent-soft)]/35'
                                : 'border-[#E2E5EA] dark:border-[#242A35] hover:border-[#94A3B8] dark:hover:border-[#475569]'
                          }`}
                        >
                          <div
                            style={{ backgroundColor: preset.bg, borderColor: preset.border }}
                            className="w-11 h-8 rounded-md border shrink-0 overflow-hidden flex shadow-2xs"
                          >
                            <div
                              style={{ backgroundColor: preset.sidebar, borderColor: preset.border }}
                              className="w-3 h-full border-r p-0.5 flex flex-col gap-0.5"
                            >
                              <span
                                style={{ backgroundColor: preset.accent }}
                                className="w-1.5 h-1 rounded-full block"
                              />
                            </div>
                            <div className="flex-1 p-1 flex items-end justify-end">
                              <span
                                style={{ backgroundColor: preset.accent }}
                                className="w-2 h-2 rounded-full block"
                              />
                            </div>
                          </div>

                          <div className="min-w-0 flex-1 flex items-center justify-between gap-2">
                            <span className="text-xs font-medium text-[#111827] dark:text-[#F8FAFC] truncate">
                              {preset.name}
                            </span>
                            {active && (
                              <Check className="w-3.5 h-3.5 text-[var(--cg-accent-text)] shrink-0" />
                            )}
                          </div>
                        </button>
                        </AccessibleTooltip>
                      );
                    })}
                  </div>
                </SectionCard>

                <SectionCard
                  title="Cor de destaque"
                  subtitle="Pinte botões, links, abas ativas e pequenos detalhes com a sua cor favorita."
                >
                  <div className="flex flex-wrap items-center gap-2.5">
                    {ACCENT_SWATCHES.map((sw) => {
                      const active =
                        settings.theme.useCustomAccent &&
                        settings.theme.accentColor.toLowerCase() === sw.color.toLowerCase();
                      return (
                        <button
                          key={sw.color}
                          type="button"
                          onClick={() =>
                            onUpdateSettings((prev) => ({
                              ...prev,
                              theme: {
                                ...prev.theme,
                                useCustomAccent: true,
                                accentColor: sw.color,
                              },
                            }))
                          }
                          title={sw.name}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs transition-colors ${
                            active
                              ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)] font-medium'
                              : 'border-[#E2E5EA] dark:border-[#242A35] text-[#374151] dark:text-[#CBD5E1] hover:bg-[#F3F4F6] dark:hover:bg-[#1E242E]'
                          }`}
                        >
                          <span
                            style={{ backgroundColor: sw.color }}
                            className="w-3.5 h-3.5 rounded-full shrink-0"
                          />
                          <span>{sw.name}</span>
                        </button>
                      );
                    })}

                    <label className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-dashed border-[#94A3B8] text-xs cursor-pointer hover:border-[var(--cg-accent)]">
                      <input
                        type="color"
                        value={settings.theme.accentColor}
                        onChange={(e) =>
                          onUpdateSettings((prev) => ({
                            ...prev,
                            theme: {
                              ...prev.theme,
                              useCustomAccent: true,
                              accentColor: e.target.value,
                            },
                          }))
                        }
                        className="w-4 h-4 rounded cursor-pointer border-0 bg-transparent p-0"
                      />
                      <span>Cor livre</span>
                    </label>
                  </div>
                </SectionCard>

                <SectionCard
                  title="Planos de fundo por área e transparência"
                  subtitle="Defina um fundo global ou personalize cada espaço e módulo individualmente com imagem, gradiente ou cor sólida."
                >
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="text-xs font-medium text-[var(--cg-ink-muted)]" htmlFor="bg-workspace-target">
                        Área de trabalho:
                      </label>
                      <select
                        id="bg-workspace-target"
                        value={bgTargetId}
                        onChange={(e) => setBgTargetId(e.target.value)}
                        className="flex-1 min-w-[210px] px-3 py-1.5 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D] text-[var(--cg-ink)]"
                      >
                        {workspaceBgOptions.map((opt) => {
                          const hasCustom =
                            opt.id !== 'global' && Boolean(settings.perWorkspaceBackgrounds?.[opt.id]);
                          return (
                            <option key={opt.id} value={opt.id}>
                              {opt.label}{hasCustom ? ' • personalizado' : ''}
                            </option>
                          );
                        })}
                      </select>
                      {hasPerTargetOverride && (
                        <button
                          type="button"
                          onClick={clearTargetBgOverride}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-lg border border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Herdar global</span>
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {(
                        [
                          { id: 'preset', label: 'Tema padrão' },
                          { id: 'solid', label: 'Cor sólida' },
                          { id: 'gradient', label: 'Gradiente' },
                          { id: 'image', label: 'Imagem' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => updateTargetBg((cur) => ({ ...cur, mode: opt.id }))}
                          className={`px-3 py-2 rounded-xl border text-xs font-medium transition-colors ${
                            bgConfig.mode === opt.id
                              ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                              : 'border-[#E2E5EA] dark:border-[#242A35] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    {bgConfig.mode === 'solid' && (
                      <div className="flex items-center gap-3 pt-1">
                        <input
                          type="color"
                          aria-label="Cor sólida de fundo"
                          value={bgConfig.solidColor || '#0E1116'}
                          onChange={(e) =>
                            updateTargetBg((cur) => ({
                              ...cur,
                              mode: 'solid',
                              solidColor: e.target.value,
                            }))
                          }
                          className="w-10 h-9 rounded-lg border border-[var(--cg-border)] bg-transparent cursor-pointer"
                        />
                        <span className="text-xs font-mono text-[var(--cg-ink-muted)]">
                          {bgConfig.solidColor || '#0E1116'}
                        </span>
                      </div>
                    )}

                    {bgConfig.mode === 'gradient' && (
                      <div className="space-y-3 pt-1">
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                          {BACKGROUND_GRADIENT_PRESETS.map((gp) => (
                            <button
                              key={gp.id}
                              type="button"
                              onClick={() =>
                                updateTargetBg((cur) => ({
                                  ...cur,
                                  mode: 'gradient',
                                  gradientType: gp.type,
                                  gradientAngle: gp.angle,
                                  gradientStops: [...gp.stops],
                                }))
                              }
                              className="p-2 rounded-xl border border-[#E2E5EA] dark:border-[#242A35] hover:border-[var(--cg-accent)] text-left space-y-1.5"
                            >
                              <div
                                className="h-6 rounded-md w-full"
                                style={{
                                  backgroundImage:
                                    gp.type === 'radial'
                                      ? `radial-gradient(circle at 28% 22%, ${gp.stops.join(', ')})`
                                      : `linear-gradient(${gp.angle}deg, ${gp.stops.join(', ')})`,
                                }}
                              />
                              <div className="text-[11px] font-medium truncate">{gp.name}</div>
                            </button>
                          ))}
                        </div>

                        <div className="grid sm:grid-cols-4 gap-3 pt-1 items-end">
                          <div className="space-y-1">
                            <span className="block text-[11px] text-[var(--cg-ink-muted)]">Tipo</span>
                            <select
                              value={bgConfig.gradientType || 'linear'}
                              onChange={(e) =>
                                updateTargetBg((cur) => ({
                                  ...cur,
                                  mode: 'gradient',
                                  gradientType: e.target.value as 'linear' | 'radial',
                                }))
                              }
                              className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                            >
                              <option value="linear">Linear</option>
                              <option value="radial">Radial</option>
                            </select>
                          </div>

                          <div className="space-y-1">
                            <span className="flex justify-between text-[11px] text-[var(--cg-ink-muted)]">
                              <span>Ângulo</span>
                              <span className="tabular-nums">{bgConfig.gradientAngle ?? 135}°</span>
                            </span>
                            <input
                              type="range"
                              min={0}
                              max={360}
                              value={bgConfig.gradientAngle ?? 135}
                              onChange={(e) =>
                                updateTargetBg((cur) => ({
                                  ...cur,
                                  mode: 'gradient',
                                  gradientAngle: Number(e.target.value),
                                }))
                              }
                              className="w-full accent-[#1D4ED8]"
                            />
                          </div>

                          <div className="space-y-1">
                            <span className="block text-[11px] text-[var(--cg-ink-muted)]">Cor inicial</span>
                            <input
                              type="color"
                              aria-label="Cor inicial do gradiente"
                              value={bgConfig.gradientStops?.[0] || '#0F172A'}
                              onChange={(e) =>
                                updateTargetBg((cur) => {
                                  const prevStops = [...(cur.gradientStops || ['#0F172A', '#311042'])];
                                  prevStops[0] = e.target.value;
                                  return { ...cur, mode: 'gradient', gradientStops: prevStops };
                                })
                              }
                              className="w-full h-8 rounded border border-[var(--cg-border)] bg-transparent cursor-pointer"
                            />
                          </div>

                          <div className="space-y-1">
                            <span className="block text-[11px] text-[var(--cg-ink-muted)]">Cor final</span>
                            <input
                              type="color"
                              aria-label="Cor final do gradiente"
                              value={bgConfig.gradientStops?.[bgConfig.gradientStops.length - 1] || '#311042'}
                              onChange={(e) =>
                                updateTargetBg((cur) => {
                                  const prevStops = [...(cur.gradientStops || ['#0F172A', '#311042'])];
                                  prevStops[prevStops.length - 1] = e.target.value;
                                  return { ...cur, mode: 'gradient', gradientStops: prevStops };
                                })
                              }
                              className="w-full h-8 rounded border border-[var(--cg-border)] bg-transparent cursor-pointer"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {bgConfig.mode === 'image' && (
                      <div className="space-y-3 pt-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => bgFileInputRef.current?.click()}
                            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl bg-[var(--cg-accent)] text-white hover:bg-[var(--cg-accent-hover)]"
                          >
                            <ImageIcon className="w-3.5 h-3.5" />
                            <span>Escolher imagem do PC</span>
                          </button>
                          <input
                            ref={bgFileInputRef}
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={handleUploadBgImage}
                          />
                          <input
                            type="url"
                            value={bgConfig.imageUrl || ''}
                            onChange={(e) =>
                              updateTargetBg((cur) => ({
                                ...cur,
                                mode: 'image',
                                imageBlobId: undefined,
                                imageUrl: e.target.value,
                              }))
                            }
                            placeholder="Ou cole uma URL de imagem (https://...)"
                            aria-label="URL da imagem de fundo"
                            className="flex-1 min-w-[200px] px-3 py-2 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                          />
                        </div>

                        <div className="grid sm:grid-cols-3 gap-3">
                          <div className="space-y-1">
                            <span className="block text-[11px] text-[var(--cg-ink-muted)]">Enquadramento</span>
                            <select
                              value={bgConfig.sizeMode || 'cover'}
                              onChange={(e) =>
                                updateTargetBg((cur) => ({
                                  ...cur,
                                  mode: 'image',
                                  sizeMode: e.target.value as 'cover' | 'contain' | 'repeat',
                                }))
                              }
                              className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                            >
                              <option value="cover">Preencher tela (Cover)</option>
                              <option value="contain">Ajustar inteira (Contain)</option>
                              <option value="repeat">Ladrilho (Repetir)</option>
                            </select>
                          </div>

                          <div className="space-y-1">
                            <span className="flex justify-between text-[11px] text-[var(--cg-ink-muted)]">
                              <span>Desfoque</span>
                              <span className="tabular-nums">{bgConfig.blurPx ?? 0}px</span>
                            </span>
                            <input
                              type="range"
                              min={0}
                              max={24}
                              value={bgConfig.blurPx ?? 0}
                              onChange={(e) =>
                                updateTargetBg((cur) => ({
                                  ...cur,
                                  mode: 'image',
                                  blurPx: Number(e.target.value),
                                }))
                              }
                              className="w-full accent-[#1D4ED8]"
                            />
                          </div>

                          <div className="space-y-1">
                            <span className="flex justify-between text-[11px] text-[var(--cg-ink-muted)]">
                              <span>Escurecimento</span>
                              <span className="tabular-nums">{bgConfig.dimPercent ?? 35}%</span>
                            </span>
                            <input
                              type="range"
                              min={0}
                              max={85}
                              value={bgConfig.dimPercent ?? 35}
                              onChange={(e) =>
                                updateTargetBg((cur) => ({
                                  ...cur,
                                  mode: 'image',
                                  dimPercent: Number(e.target.value),
                                }))
                              }
                              className="w-full accent-[#1D4ED8]"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Global Surface Opacity & Frosted Glass Controls */}
                    <div className="pt-3 border-t border-[var(--cg-border)] grid sm:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <span className="flex justify-between text-xs text-[var(--cg-ink-muted)]">
                          <span>Opacidade dos painéis</span>
                          <span className="tabular-nums font-mono">
                            {settings.chrome.surfaceOpacity ?? 88}%
                          </span>
                        </span>
                        <input
                          type="range"
                          min={20}
                          max={100}
                          value={settings.chrome.surfaceOpacity ?? 88}
                          onChange={(e) =>
                            onUpdateSettings((p) => ({
                              ...p,
                              chrome: { ...p.chrome, surfaceOpacity: Number(e.target.value) },
                            }))
                          }
                          aria-label="Opacidade dos painéis da interface"
                          className="w-full accent-[#1D4ED8]"
                        />
                      </div>

                      <div className="space-y-1">
                        <span className="flex justify-between text-xs text-[var(--cg-ink-muted)]">
                          <span>Desfoque de vidro (Glassmorphism)</span>
                          <span className="tabular-nums font-mono">
                            {settings.theme.glassBlurPx ?? settings.chrome.backdropBlurPx ?? 8}px
                          </span>
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={24}
                          value={settings.theme.glassBlurPx ?? settings.chrome.backdropBlurPx ?? 8}
                          onChange={(e) => {
                            const blur = Number(e.target.value);
                            onUpdateSettings((p) => ({
                              ...p,
                              theme: { ...p.theme, glassBlurPx: blur },
                              chrome: { ...p.chrome, backdropBlurPx: blur },
                            }));
                          }}
                          aria-label="Intensidade do desfoque de vidro"
                          className="w-full accent-[#1D4ED8]"
                        />
                      </div>
                    </div>
                  </div>
                </SectionCard>

                <SectionCard
                  title="Tipografia, cantos e textura"
                  subtitle="Ajuste a leitura, fontes separadas, escala de espaçamento e o papel de fundo dos quadros."
                >
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label htmlFor="set-font" className="block text-xs font-medium">
                        Combinação de fontes
                      </label>
                      <select
                        id="set-font"
                        value={settings.theme.fontPairing}
                        onChange={(e) =>
                          onUpdateSettings((p) => ({
                            ...p,
                            theme: {
                              ...p.theme,
                              fontPairing: e.target.value as FontPairingId,
                              headingFont: '',
                              bodyFont: '',
                            },
                          }))
                        }
                        className="w-full px-3 py-2 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                      >
                        <option value="editorial">Editorial (Fraunces + Plus Jakarta)</option>
                        <option value="literario">Clássico Literário (Fraunces + Serif)</option>
                        <option value="moderno">Moderno Limpo (Sans em tudo)</option>
                        <option value="tecnico">Caderno Técnico (Mono + Sans)</option>
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="set-fsize" className="flex items-center justify-between text-xs font-medium">
                        <span>Tamanho do texto</span>
                        <span className="font-mono tabular-nums opacity-75">
                          {settings.theme.baseFontSize}px
                        </span>
                      </label>
                      <input
                        id="set-fsize"
                        type="range"
                        min={13}
                        max={18}
                        step={1}
                        value={settings.theme.baseFontSize}
                        onChange={(e) =>
                          onUpdateSettings((p) => ({
                            ...p,
                            theme: { ...p.theme, baseFontSize: Number(e.target.value) },
                          }))
                        }
                        className="w-full accent-[#1D4ED8] mt-2"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="set-heading-font" className="block text-xs font-medium">
                        Fonte para Títulos
                      </label>
                      <select
                        id="set-heading-font"
                        value={settings.theme.headingFont || ''}
                        onChange={(e) =>
                          onUpdateSettings((p) => ({
                            ...p,
                            theme: { ...p.theme, headingFont: e.target.value },
                          }))
                        }
                        className="w-full px-3 py-2 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                      >
                        {FONT_FAMILY_OPTIONS.map((opt) => (
                          <option key={`h-${opt.id || 'default'}`} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="set-body-font" className="block text-xs font-medium">
                        Fonte para Interface / Texto
                      </label>
                      <select
                        id="set-body-font"
                        value={settings.theme.bodyFont || ''}
                        onChange={(e) =>
                          onUpdateSettings((p) => ({
                            ...p,
                            theme: { ...p.theme, bodyFont: e.target.value },
                          }))
                        }
                        className="w-full px-3 py-2 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                      >
                        {FONT_FAMILY_OPTIONS.map((opt) => (
                          <option key={`b-${opt.id || 'default'}`} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <label className="flex items-center justify-between gap-3 rounded-lg border border-[#DDE1E7] dark:border-[#2A313D] bg-[#F8F9FA] dark:bg-[#0E1116] px-3 py-2 text-xs cursor-pointer">
                      <div>
                        <div className="font-medium">Reduzir Animações</div>
                        <div className="text-[11px] opacity-70">
                          Sincronizado com prefers-reduced-motion (troca movimentos por fades instantâneos).
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        defaultChecked={
                          typeof document !== 'undefined' &&
                          (document.documentElement.classList.contains('odira-reduced-motion') ||
                            window.matchMedia('(prefers-reduced-motion: reduce)').matches)
                        }
                        onChange={(e) => {
                          document.documentElement.classList.toggle(
                            'odira-reduced-motion',
                            e.target.checked
                          );
                          try {
                            localStorage.setItem('odira_reduced_motion', e.target.checked ? '1' : '0');
                          } catch {
                            // ignore storage quota
                          }
                        }}
                        className="h-4 w-4 accent-[var(--cg-accent)]"
                      />
                    </label>

                    <div className="space-y-1.5">
                      <span className="block text-xs font-medium">Escala global de espaçamento</span>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(
                          [
                            { id: 'compact', label: 'Compacto' },
                            { id: 'normal', label: 'Padrão' },
                            { id: 'comfortable', label: 'Confortável' },
                          ] as const
                        ).map((opt) => {
                          const currentScale = settings.theme.spacingScale || 'normal';
                          const active = currentScale === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() =>
                                onUpdateSettings((p) => ({
                                  ...p,
                                  theme: { ...p.theme, spacingScale: opt.id },
                                }))
                              }
                              className={`px-2 py-2 rounded-lg border text-xs font-medium transition-colors ${
                                active
                                  ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                                  : 'border-[#DDE1E7] dark:border-[#2A313D] bg-[#F8F9FA] dark:bg-[#0E1116] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="set-corner" className="block text-xs font-medium">
                        Formato dos cantos
                      </label>
                      <select
                        id="set-corner"
                        value={settings.theme.cornerStyle}
                        onChange={(e) =>
                          onUpdateSettings((p) => ({
                            ...p,
                            theme: { ...p.theme, cornerStyle: e.target.value as CornerStyleId },
                          }))
                        }
                        className="w-full px-3 py-2 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                      >
                        <option value="nitido">Nítido (quase reto)</option>
                        <option value="suave">Suave</option>
                        <option value="arredondado">Arredondado (padrão)</option>
                        <option value="acolhedor">Acolhedor (bem macio)</option>
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="set-pattern" className="block text-xs font-medium">
                        Papel do quadro e genealogia
                      </label>
                      <select
                        id="set-pattern"
                        value={settings.theme.canvasPattern}
                        onChange={(e) =>
                          onUpdateSettings((p) => ({
                            ...p,
                            theme: { ...p.theme, canvasPattern: e.target.value as CanvasPatternId },
                          }))
                        }
                        className="w-full px-3 py-2 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                      >
                        <option value="pontos">Pontilhado (bullet journal)</option>
                        <option value="grade">Quadriculado</option>
                        <option value="linhas">Pautado (linhas horizontais)</option>
                        <option value="liso">Liso (sem textura)</option>
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="set-edwidth" className="block text-xs font-medium">
                        Largura da folha de escrita
                      </label>
                      <select
                        id="set-edwidth"
                        value={settings.theme.editorWidth}
                        onChange={(e) =>
                          onUpdateSettings((p) => ({
                            ...p,
                            theme: { ...p.theme, editorWidth: e.target.value as EditorWidthId },
                          }))
                        }
                        className="w-full px-3 py-2 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                      >
                        <option value="estreita">Estreita (foco em livro)</option>
                        <option value="media">Média (equilibrada)</option>
                        <option value="larga">Larga</option>
                        <option value="cheia">Largura total</option>
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="set-density" className="block text-xs font-medium">
                        Espaçamento visual
                      </label>
                      <select
                        id="set-density"
                        value={settings.theme.density}
                        onChange={(e) =>
                          onUpdateSettings((p) => ({
                            ...p,
                            theme: { ...p.theme, density: e.target.value as DensityId },
                          }))
                        }
                        className="w-full px-3 py-2 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                      >
                        <option value="compacto">Compacto (mais coisa na tela)</option>
                        <option value="equilibrado">Equilibrado</option>
                        <option value="arejado">Arejado (mais respiro)</option>
                      </select>
                    </div>
                  </div>

                  <div className="mt-4 pt-2 border-t border-[#E2E5EA]/70 dark:border-[#242A35]">
                    <SweetToggle
                      label="Animações e transições suaves"
                      hint="Desative se preferir tudo instantâneo e silencioso."
                      checked={settings.theme.animations}
                      onChange={(v) =>
                        onUpdateSettings((p) => ({ ...p, theme: { ...p.theme, animations: v } }))
                      }
                    />
                    <SweetToggle
                      label="Números alinhados em coluna (tabular)"
                      hint="Mantém datas, contagens e tabelas bem alinhadinhas."
                      checked={settings.theme.tabularNumbers}
                      onChange={(v) =>
                        onUpdateSettings((p) => ({
                          ...p,
                          theme: { ...p.theme, tabularNumbers: v },
                        }))
                      }
                    />
                  </div>
                </SectionCard>

                <SectionCard
                  title="Compartilhar e Salvar Tema"
                  subtitle="Exporte ou importe seu tema completo (.json) incluindo paleta, fundos, vidro e elementos personalizados."
                >
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={handleExportThemeJson}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl bg-[var(--cg-accent)] text-white hover:bg-[var(--cg-accent-hover)] transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Exportar Tema .json</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => importThemeRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl border border-[#DDE1E7] dark:border-[#2A313D] bg-[#F8F9FA] dark:bg-[#0E1116] text-[var(--cg-ink)] hover:border-[var(--cg-accent)] transition-colors"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Importar Tema .json</span>
                    </button>
                    <input
                      ref={importThemeRef}
                      type="file"
                      accept=".json,application/json"
                      className="hidden"
                      onChange={handleImportThemeJson}
                    />
                  </div>
                </SectionCard>
              </>
            )}

            {tab === 'icones' && (
              <>
                <SectionCard
                  title="Identidade do seu estúdio"
                  subtitle="Dê o nome, o ícone e a frase de boas-vindas que você quiser ao seu espaço pessoal."
                >
                  <div className="flex flex-wrap items-start gap-3">
                    <div>
                      <span className="block text-[11px] text-[#525B6B] dark:text-[#94A3B8] mb-1">
                        Ícone
                      </span>
                      <IconPickerButton
                        value={settings.identity.brandIcon}
                        label="marca do estúdio"
                        onChange={(icon) =>
                          onUpdateSettings((p) => ({
                            ...p,
                            identity: { ...p.identity, brandIcon: icon },
                          }))
                        }
                      />
                    </div>
                    <div className="flex-1 min-w-[180px]">
                      <label htmlFor="id-name" className="block text-[11px] text-[#525B6B] dark:text-[#94A3B8] mb-1">
                        Nome exibido no menu
                      </label>
                      <input
                        id="id-name"
                        type="text"
                        value={settings.identity.brandName}
                        onChange={(e) =>
                          onUpdateSettings((p) => ({
                            ...p,
                            identity: { ...p.identity, brandName: e.target.value },
                          }))
                        }
                        placeholder="O-Dirã"
                        className="w-full px-3 py-2 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                      />
                    </div>
                    <div className="flex-1 min-w-[180px]">
                      <label htmlFor="id-sub" className="block text-[11px] text-[#525B6B] dark:text-[#94A3B8] mb-1">
                        Subtítulo opcional
                      </label>
                      <input
                        id="id-sub"
                        type="text"
                        value={settings.identity.brandSubtitle}
                        onChange={(e) =>
                          onUpdateSettings((p) => ({
                            ...p,
                            identity: { ...p.identity, brandSubtitle: e.target.value },
                          }))
                        }
                        placeholder="Ex.: Ateliê particular"
                        className="w-full px-3 py-2 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                      />
                    </div>
                  </div>
                  <div className="mt-3">
                    <label htmlFor="id-welcome" className="block text-[11px] text-[#525B6B] dark:text-[#94A3B8] mb-1">
                      Recadinho na tela inicial vazia
                    </label>
                    <input
                      id="id-welcome"
                      type="text"
                      value={settings.identity.welcomeNote}
                      onChange={(e) =>
                        onUpdateSettings((p) => ({
                          ...p,
                          identity: { ...p.identity, welcomeNote: e.target.value },
                        }))
                      }
                      className="w-full px-3 py-2 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                    />
                  </div>
                </SectionCard>

                <SectionCard
                  title="Ícones e cores de cada tipo de ficha"
                  subtitle="Personalize os símbolos da árvore de arquivos, grafos e cartões."
                >
                  <div className="grid sm:grid-cols-2 gap-3">
                    {ENTITY_TYPES.map((type) => (
                      <div
                        key={type}
                        className="flex items-center justify-between gap-3 p-2.5 rounded-xl border border-[#E2E5EA] dark:border-[#242A35] bg-[#F8F9FA]/60 dark:bg-[#0E1116]/60"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <IconPickerButton
                            value={settings.icons.entities[type]}
                            color={settings.icons.entityColors[type]}
                            label={ENTITY_TYPE_LABELS[type]}
                            onChange={(icon) =>
                              onUpdateSettings((p) => ({
                                ...p,
                                icons: {
                                  ...p.icons,
                                  entities: { ...p.icons.entities, [type]: icon },
                                },
                              }))
                            }
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold truncate">
                              {settings.labels.entitiesSingular[type] || ENTITY_TYPE_LABELS[type]}
                            </div>
                            <div className="text-[11px] text-[#6B7280] dark:text-[#94A3B8] truncate">
                              {settings.labels.entitiesPlural[type] || ENTITY_TYPE_PLURALS[type]}
                            </div>
                          </div>
                        </div>
                        <input
                          type="color"
                          aria-label={`Cor de ${ENTITY_TYPE_LABELS[type]}`}
                          value={settings.icons.entityColors[type]}
                          onChange={(e) =>
                            onUpdateSettings((p) => ({
                              ...p,
                              icons: {
                                ...p.icons,
                                entityColors: { ...p.icons.entityColors, [type]: e.target.value },
                              },
                            }))
                          }
                          className="w-7 h-7 rounded cursor-pointer border border-[#DDE1E7] dark:border-[#2A313D] bg-transparent p-0.5 shrink-0"
                        />
                      </div>
                    ))}
                  </div>
                </SectionCard>

                <SectionCard
                  title="Ícones e nomes das seções do menu"
                  subtitle="Troque tanto o símbolo quanto o rótulo exibido na barra lateral."
                >
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    {([...ALL_SECTIONS, 'configuracoes'] as ActiveSection[]).map((sec) => (
                      <div
                        key={sec}
                        className="flex items-center gap-2.5 p-2 rounded-xl border border-[#E2E5EA] dark:border-[#242A35]"
                      >
                        <IconPickerButton
                          value={settings.icons.sections[sec]}
                          label={DEFAULT_SECTION_LABELS[sec]}
                          onChange={(icon) =>
                            onUpdateSettings((p) => ({
                              ...p,
                              icons: {
                                ...p.icons,
                                sections: { ...p.icons.sections, [sec]: icon },
                              },
                            }))
                          }
                        />
                        <input
                          type="text"
                          value={settings.labels.sections[sec] ?? ''}
                          placeholder={DEFAULT_SECTION_LABELS[sec]}
                          aria-label={`Nome personalizado da seção ${DEFAULT_SECTION_LABELS[sec]}`}
                          onChange={(e) =>
                            onUpdateSettings((p) => ({
                              ...p,
                              labels: {
                                ...p.labels,
                                sections: { ...p.labels.sections, [sec]: e.target.value },
                              },
                            }))
                          }
                          className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                        />
                      </div>
                    ))}
                  </div>
                </SectionCard>
              </>
            )}

            {tab === 'modulos' && (
              <>
                <SectionCard
                  title="Quais módulos ficam visíveis?"
                  subtitle="Oculte o que você não usa agora — seus dados nunca são apagados quando você desliga uma seção."
                >
                  {ALL_SECTIONS.map((sec) => {
                    const iconName = settings.icons.sections[sec];
                    return (
                      <div key={sec} className="flex items-center gap-3">
                        <DynamicIcon
                          name={iconName}
                          className="w-4 h-4 text-[#6B7280] dark:text-[#94A3B8] shrink-0"
                        />
                        <div className="flex-1">
                          <SweetToggle
                            label={settings.labels.sections[sec] || DEFAULT_SECTION_LABELS[sec]}
                            checked={settings.modules[sec]}
                            onChange={(v) =>
                              onUpdateSettings((p) => ({
                                ...p,
                                modules: { ...p.modules, [sec]: v },
                              }))
                            }
                          />
                        </div>
                      </div>
                    );
                  })}
                </SectionCard>

                <SectionCard
                  title="Barra lateral e cabeçalho"
                  subtitle="Controle a largura e cada botãozinho da moldura principal."
                >
                  <div className="pb-3 mb-1 border-b border-[#E2E5EA]/70 dark:border-[#242A35]">
                    <label
                      htmlFor="set-sbw"
                      className="flex items-center justify-between text-xs font-medium mb-1.5"
                    >
                      <span>Largura da barra lateral</span>
                      <span className="font-mono tabular-nums opacity-75">
                        {settings.chrome.sidebarWidth}px
                      </span>
                    </label>
                    <input
                      id="set-sbw"
                      type="range"
                      min={220}
                      max={320}
                      step={4}
                      value={settings.chrome.sidebarWidth}
                      onChange={(e) =>
                        onUpdateSettings((p) => ({
                          ...p,
                          chrome: { ...p.chrome, sidebarWidth: Number(e.target.value) },
                        }))
                      }
                      className="w-full accent-[#1D4ED8]"
                    />
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3 py-3 border-b border-[#E2E5EA]/70 dark:border-[#242A35]">
                    <div className="space-y-1">
                      <label htmlFor="set-sbpos" className="block text-xs font-medium">
                        Posição da barra lateral
                      </label>
                      <select
                        id="set-sbpos"
                        value={settings.chrome.sidebarPosition || 'left'}
                        onChange={(e) =>
                          onUpdateSettings((p) => ({
                            ...p,
                            chrome: {
                              ...p.chrome,
                              sidebarPosition: e.target.value as 'left' | 'right',
                            },
                          }))
                        }
                        className="w-full px-3 py-1.5 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                      >
                        <option value="left">Esquerda (padrão)</option>
                        <option value="right">Direita</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="set-defkind" className="block text-xs font-medium">
                        Formato padrão de novo espaço
                      </label>
                      <select
                        id="set-defkind"
                        value={settings.chrome.defaultWorkspaceKind || 'universo'}
                        onChange={(e) =>
                          onUpdateSettings((p) => ({
                            ...p,
                            chrome: {
                              ...p.chrome,
                              defaultWorkspaceKind: e.target.value as WorkspaceKind,
                            },
                          }))
                        }
                        className="w-full px-3 py-1.5 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                      >
                        {WORKSPACE_FORMATS.map((f) => (
                          <option key={f.kind} value={f.kind}>
                            {f.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <SweetToggle
                    label="Barra lateral compacta"
                    hint="Reduz o espaçamento vertical dos itens e pastas."
                    checked={Boolean(settings.chrome.compactSidebar)}
                    onChange={(v) =>
                      onUpdateSettings((p) => ({ ...p, chrome: { ...p.chrome, compactSidebar: v } }))
                    }
                  />
                  <SweetToggle
                    label="Exibir legendas dos elementos"
                    hint="Desative para manter só os ícones na barra superior e menu; descrições continuam visíveis ao passar o mouse."
                    checked={settings.chrome.showElementLegends !== false}
                    onChange={(v) =>
                      onUpdateSettings((p) => ({
                        ...p,
                        chrome: { ...p.chrome, showElementLegends: v },
                      }))
                    }
                  />
                  <SweetToggle
                    label="Exibir descrições detalhadas nos cartões"
                    hint="Força a exibição inline de subtítulos e descrições que por padrão aparecem apenas ao passar o mouse."
                    checked={Boolean(settings.chrome.showCardDescriptions)}
                    onChange={(v) =>
                      onUpdateSettings((p) => ({
                        ...p,
                        chrome: { ...p.chrome, showCardDescriptions: v },
                      }))
                    }
                  />
                  <SweetToggle
                    label="Reduzir transparências e desfoque"
                    hint="Usa fundos totalmente sólidos em painéis e janelas."
                    checked={Boolean(settings.chrome.reducedTransparency)}
                    onChange={(v) =>
                      onUpdateSettings((p) => ({
                        ...p,
                        chrome: { ...p.chrome, reducedTransparency: v },
                      }))
                    }
                  />
                  <SweetToggle
                    label="Mostrar árvore de arquivos do universo"
                    hint="Grupos expansíveis com suas fichas logo abaixo do menu."
                    checked={settings.chrome.showArchiveTree}
                    onChange={(v) =>
                      onUpdateSettings((p) => ({ ...p, chrome: { ...p.chrome, showArchiveTree: v } }))
                    }
                  />
                  <SweetToggle
                    label="Mostrar ícones personalizados na árvore"
                    checked={settings.chrome.showEntityIconsInTree}
                    onChange={(v) =>
                      onUpdateSettings((p) => ({
                        ...p,
                        chrome: { ...p.chrome, showEntityIconsInTree: v },
                      }))
                    }
                  />
                  <SweetToggle
                    label="Mostrar contagem de fichas em cada categoria"
                    checked={settings.chrome.showEntityCounts}
                    onChange={(v) =>
                      onUpdateSettings((p) => ({
                        ...p,
                        chrome: { ...p.chrome, showEntityCounts: v },
                      }))
                    }
                  />
                  <SweetToggle
                    label="Botão de busca rápida no menu"
                    checked={settings.chrome.showSearchButton}
                    onChange={(v) =>
                      onUpdateSettings((p) => ({
                        ...p,
                        chrome: { ...p.chrome, showSearchButton: v },
                      }))
                    }
                  />
                  <SweetToggle
                    label="Botão de captura rápida (caixa de entrada)"
                    checked={settings.chrome.showQuickCapture}
                    onChange={(v) =>
                      onUpdateSettings((p) => ({
                        ...p,
                        chrome: { ...p.chrome, showQuickCapture: v },
                      }))
                    }
                  />
                  <SweetToggle
                    label="Atalho de Backup JSON no rodapé do menu"
                    checked={settings.chrome.showBackupButton}
                    onChange={(v) =>
                      onUpdateSettings((p) => ({
                        ...p,
                        chrome: { ...p.chrome, showBackupButton: v },
                      }))
                    }
                  />
                  <SweetToggle
                    label="Mostrar caminho (breadcrumb) no topo"
                    checked={settings.chrome.showBreadcrumb}
                    onChange={(v) =>
                      onUpdateSettings((p) => ({ ...p, chrome: { ...p.chrome, showBreadcrumb: v } }))
                    }
                  />
                  <SweetToggle
                    label="Mostrar botão “Nova nota” no topo"
                    checked={settings.chrome.showHeaderNewNote}
                    onChange={(v) =>
                      onUpdateSettings((p) => ({
                        ...p,
                        chrome: { ...p.chrome, showHeaderNewNote: v },
                      }))
                    }
                  />
                </SectionCard>

                <SectionCard
                  title="Reordenação de Listas e Módulos"
                  subtitle="Arraste módulos e espaços na barra lateral para personalizar a ordem de navegação."
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs text-[var(--cg-ink-muted)]">
                      {customizedCount} elemento(s) editado(s) · {reorderedGroupCount} lista(s) reordenada(s)
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={customizedCount === 0}
                        onClick={() => {
                          onUpdateSettings((p) => ({ ...p, customElements: {} }));
                          onNotify('Estilos personalizados de elementos restaurados.');
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border border-[var(--cg-border)] hover:border-[var(--cg-accent)] disabled:opacity-40"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Limpar edições (Alt+Clique)</span>
                      </button>
                      <button
                        type="button"
                        disabled={reorderedGroupCount === 0}
                        onClick={() => {
                          onUpdateSettings((p) => ({ ...p, elementOrder: {} }));
                          onNotify('Ordem padrão dos elementos restaurada.');
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border border-[var(--cg-border)] hover:border-[var(--cg-accent)] disabled:opacity-40"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Restaurar ordem</span>
                      </button>
                    </div>
                  </div>
                </SectionCard>
              </>
            )}

            {tab === 'editor' && (
              <>
                <SectionCard
                  title="Preferências de escrita"
                  subtitle="Escolha como novas notas abrem e quão minimalista fica a sua folha."
                >
                  <div className="grid sm:grid-cols-2 gap-4 pb-3 mb-1 border-b border-[#E2E5EA]/70 dark:border-[#242A35]">
                    <div className="space-y-1">
                      <label htmlFor="ed-mode" className="block text-xs font-medium">
                        Modo padrão para novas notas
                      </label>
                      <select
                        id="ed-mode"
                        value={settings.editor.defaultMode}
                        onChange={(e) =>
                          onUpdateSettings((p) => ({
                            ...p,
                            editor: {
                              ...p.editor,
                              defaultMode: e.target.value as 'documento' | 'outliner',
                            },
                          }))
                        }
                        className="w-full px-3 py-2 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                      >
                        <option value="documento">Documento (prosa contínua)</option>
                        <option value="outliner">Outliner (tópicos com guias)</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="ed-lh" className="block text-xs font-medium">
                        Altura das linhas
                      </label>
                      <select
                        id="ed-lh"
                        value={settings.theme.lineHeight}
                        onChange={(e) =>
                          onUpdateSettings((p) => ({
                            ...p,
                            theme: { ...p.theme, lineHeight: e.target.value as LineHeightId },
                          }))
                        }
                        className="w-full px-3 py-2 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                      >
                        <option value="compacto">Compacta</option>
                        <option value="confortavel">Confortável (padrão)</option>
                        <option value="amplo">Ampla (respiro poético)</option>
                      </select>
                    </div>
                  </div>
                  <SweetToggle
                    label="Barra de múltiplas abas"
                    checked={settings.editor.showTabs}
                    onChange={(v) =>
                      onUpdateSettings((p) => ({ ...p, editor: { ...p.editor, showTabs: v } }))
                    }
                  />
                  <SweetToggle
                    label="Painel de propriedades da ficha"
                    checked={settings.editor.showProperties}
                    onChange={(v) =>
                      onUpdateSettings((p) => ({ ...p, editor: { ...p.editor, showProperties: v } }))
                    }
                  />
                  <SweetToggle
                    label="Apelidos (aliases) nas propriedades"
                    checked={settings.editor.showAliases}
                    onChange={(v) =>
                      onUpdateSettings((p) => ({ ...p, editor: { ...p.editor, showAliases: v } }))
                    }
                  />
                  <SweetToggle
                    label="Supertags / etiquetas nas propriedades"
                    checked={settings.editor.showSupertags}
                    onChange={(v) =>
                      onUpdateSettings((p) => ({ ...p, editor: { ...p.editor, showSupertags: v } }))
                    }
                  />
                  <SweetToggle
                    label="Contagem de palavras e retroligações"
                    checked={settings.editor.showWordCount}
                    onChange={(v) =>
                      onUpdateSettings((p) => ({ ...p, editor: { ...p.editor, showWordCount: v } }))
                    }
                  />
                  <SweetToggle
                    label="Botão de imagem de capa"
                    checked={settings.editor.showCoverButton}
                    onChange={(v) =>
                      onUpdateSettings((p) => ({
                        ...p,
                        editor: { ...p.editor, showCoverButton: v },
                      }))
                    }
                  />
                  <SweetToggle
                    label="Botão de tela dividida (referência ao lado)"
                    checked={settings.editor.showSplitButton}
                    onChange={(v) =>
                      onUpdateSettings((p) => ({
                        ...p,
                        editor: { ...p.editor, showSplitButton: v },
                      }))
                    }
                  />
                  <SweetToggle
                    label="Botão de modo foco"
                    checked={settings.editor.showFocusButton}
                    onChange={(v) =>
                      onUpdateSettings((p) => ({
                        ...p,
                        editor: { ...p.editor, showFocusButton: v },
                      }))
                    }
                  />
                  <SweetToggle
                    label="Botão de exportar nota em Markdown (.md)"
                    checked={settings.editor.showExportButton}
                    onChange={(v) =>
                      onUpdateSettings((p) => ({
                        ...p,
                        editor: { ...p.editor, showExportButton: v },
                      }))
                    }
                  />
                  <SweetToggle
                    label="Corretor ortográfico do navegador"
                    checked={settings.editor.spellCheck}
                    onChange={(v) =>
                      onUpdateSettings((p) => ({ ...p, editor: { ...p.editor, spellCheck: v } }))
                    }
                  />
                </SectionCard>

                <SectionCard
                  title="Links internos, comandos e inspetor lateral"
                  subtitle="Controle cada recurso inteligente da folha de escrita."
                >
                  <SweetToggle
                    label="Abrir painel lateral de conexões por padrão"
                    checked={settings.editor.defaultInspectorOpen}
                    onChange={(v) =>
                      onUpdateSettings((p) => ({
                        ...p,
                        editor: { ...p.editor, defaultInspectorOpen: v },
                      }))
                    }
                  />
                  <SweetToggle
                    label="Grafo local no inspetor"
                    checked={settings.editor.showLocalGraph}
                    onChange={(v) =>
                      onUpdateSettings((p) => ({
                        ...p,
                        editor: { ...p.editor, showLocalGraph: v },
                      }))
                    }
                  />
                  <SweetToggle
                    label="Retroligações (backlinks)"
                    checked={settings.editor.showBacklinks}
                    onChange={(v) =>
                      onUpdateSettings((p) => ({ ...p, editor: { ...p.editor, showBacklinks: v } }))
                    }
                  />
                  <SweetToggle
                    label="Menções não ligadas com botão Vincular"
                    checked={settings.editor.showUnlinkedMentions}
                    onChange={(v) =>
                      onUpdateSettings((p) => ({
                        ...p,
                        editor: { ...p.editor, showUnlinkedMentions: v },
                      }))
                    }
                  />
                  <SweetToggle
                    label="Aba Sumário no inspetor"
                    checked={settings.editor.showOutlineTab}
                    onChange={(v) =>
                      onUpdateSettings((p) => ({
                        ...p,
                        editor: { ...p.editor, showOutlineTab: v },
                      }))
                    }
                  />
                  <SweetToggle
                    label="Aba Histórico de versões (instantâneos)"
                    checked={settings.editor.showHistoryTab}
                    onChange={(v) =>
                      onUpdateSettings((p) => ({
                        ...p,
                        editor: { ...p.editor, showHistoryTab: v },
                      }))
                    }
                  />
                  <SweetToggle
                    label="Menu de comandos com barra (/)"
                    checked={settings.editor.enableSlashCommands}
                    onChange={(v) =>
                      onUpdateSettings((p) => ({
                        ...p,
                        editor: { ...p.editor, enableSlashCommands: v },
                      }))
                    }
                  />
                  <SweetToggle
                    label="Sugestões ao digitar [[wikilink]]"
                    checked={settings.editor.enableWikilinkAutocomplete}
                    onChange={(v) =>
                      onUpdateSettings((p) => ({
                        ...p,
                        editor: { ...p.editor, enableWikilinkAutocomplete: v },
                      }))
                    }
                  />
                  <SweetToggle
                    label="Pré-visualização ao passar o mouse num link"
                    checked={settings.editor.enableHoverPreview}
                    onChange={(v) =>
                      onUpdateSettings((p) => ({
                        ...p,
                        editor: { ...p.editor, enableHoverPreview: v },
                      }))
                    }
                  />
                </SectionCard>
              </>
            )}

            {tab === 'estudios' && (
              <>
                <SectionCard
                  title="Interação e menus rápidos"
                  subtitle="Controles gerais que valem em todo o aplicativo."
                >
                  <SweetToggle
                    label="Menus de botão direito personalizados"
                    hint="Cada lugar do app abre opções rápidas sob medida ao clicar com o botão direito."
                    checked={settings.interaction.enableContextMenus}
                    onChange={(v) =>
                      onUpdateSettings((p) => ({
                        ...p,
                        interaction: { ...p.interaction, enableContextMenus: v },
                      }))
                    }
                  />
                  <SweetToggle
                    label="Atalhos de teclado globais"
                    hint="Ctrl/Cmd+K para buscar e Ctrl/Cmd+Shift+N para captura rápida."
                    checked={settings.interaction.enableKeyboardShortcuts}
                    onChange={(v) =>
                      onUpdateSettings((p) => ({
                        ...p,
                        interaction: { ...p.interaction, enableKeyboardShortcuts: v },
                      }))
                    }
                  />
                  <SweetToggle
                    label="Mostrar avisos suaves no canto inferior"
                    checked={settings.interaction.showToasts}
                    onChange={(v) =>
                      onUpdateSettings((p) => ({
                        ...p,
                        interaction: { ...p.interaction, showToasts: v },
                      }))
                    }
                  />
                  <div className="pt-3">
                    <label htmlFor="def-cal" className="block text-xs font-medium mb-1">
                      Calendário padrão ao criar novos universos
                    </label>
                    <input
                      id="def-cal"
                      type="text"
                      value={settings.interaction.defaultCalendarName}
                      onChange={(e) =>
                        onUpdateSettings((p) => ({
                          ...p,
                          interaction: { ...p.interaction, defaultCalendarName: e.target.value },
                        }))
                      }
                      className="w-full sm:w-72 px-3 py-1.5 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                    />
                  </div>
                  <div className="grid sm:grid-cols-2 gap-4 pt-3 mt-3 border-t border-[#E2E5EA]/70 dark:border-[#242A35]">
                    <div className="space-y-1">
                      <label htmlFor="set-autosave" className="flex items-center justify-between text-xs font-medium">
                        <span>Atraso do salvamento local</span>
                        <span className="font-mono tabular-nums opacity-75">
                          {settings.interaction.autoSaveMs ?? 150}ms
                        </span>
                      </label>
                      <input
                        id="set-autosave"
                        type="range"
                        min={100}
                        max={2000}
                        step={50}
                        value={settings.interaction.autoSaveMs ?? 150}
                        onChange={(e) =>
                          onUpdateSettings((p) => ({
                            ...p,
                            interaction: { ...p.interaction, autoSaveMs: Number(e.target.value) },
                          }))
                        }
                        className="w-full accent-[#1D4ED8]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="set-focusdim" className="flex items-center justify-between text-xs font-medium">
                        <span>Opacidade no modo foco</span>
                        <span className="font-mono tabular-nums opacity-75">
                          {Math.round((settings.interaction.focusDimOpacity ?? 0.45) * 100)}%
                        </span>
                      </label>
                      <input
                        id="set-focusdim"
                        type="range"
                        min={20}
                        max={100}
                        step={5}
                        value={Math.round((settings.interaction.focusDimOpacity ?? 0.45) * 100)}
                        onChange={(e) =>
                          onUpdateSettings((p) => ({
                            ...p,
                            interaction: {
                              ...p.interaction,
                              focusDimOpacity: Number(e.target.value) / 100,
                            },
                          }))
                        }
                        className="w-full accent-[#1D4ED8]"
                      />
                    </div>
                  </div>
                </SectionCard>

                <SectionCard
                  title="Atlas & Mapas"
                  subtitle="Camadas padrão e criador visual de mapas."
                >
                  <SweetToggle
                    label="Habilitar criador visual de mapas (sem imagem)"
                    hint="Permite desenhar terrenos, rios, carimbos e nomes de regiões direto no atlas."
                    checked={settings.maps.enableVisualCreator}
                    onChange={(v) =>
                      onUpdateSettings((p) => ({
                        ...p,
                        maps: { ...p.maps, enableVisualCreator: v },
                      }))
                    }
                  />
                  <SweetToggle
                    label="Mostrar grade cartográfica por padrão"
                    checked={settings.maps.defaultShowGrid}
                    onChange={(v) =>
                      onUpdateSettings((p) => ({ ...p, maps: { ...p.maps, defaultShowGrid: v } }))
                    }
                  />
                  <SweetToggle
                    label="Mostrar rosa dos ventos"
                    checked={settings.maps.showCompass}
                    onChange={(v) =>
                      onUpdateSettings((p) => ({ ...p, maps: { ...p.maps, showCompass: v } }))
                    }
                  />
                  <SweetToggle
                    label="Mostrar barra de escala"
                    checked={settings.maps.showScaleBar}
                    onChange={(v) =>
                      onUpdateSettings((p) => ({ ...p, maps: { ...p.maps, showScaleBar: v } }))
                    }
                  />
                  <SweetToggle
                    label="Mostrar coordenadas no inspetor do pino"
                    checked={settings.maps.showCoordinates}
                    onChange={(v) =>
                      onUpdateSettings((p) => ({ ...p, maps: { ...p.maps, showCoordinates: v } }))
                    }
                  />
                  <div className="pt-3">
                    <label htmlFor="def-unit" className="block text-xs font-medium mb-1">
                      Unidade de distância padrão
                    </label>
                    <input
                      id="def-unit"
                      type="text"
                      value={settings.maps.defaultScaleUnit}
                      onChange={(e) =>
                        onUpdateSettings((p) => ({
                          ...p,
                          maps: { ...p.maps, defaultScaleUnit: e.target.value },
                        }))
                      }
                      placeholder="léguas, km, milhas..."
                      className="w-full sm:w-56 px-3 py-1.5 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                    />
                  </div>
                </SectionCard>

                <SectionCard title="Cronologia">
                  <div className="pt-1">
                    <label htmlFor="tl-def" className="block text-xs font-medium mb-1">
                      Cronologia: modo inicial
                    </label>
                    <select
                      id="tl-def"
                      value={settings.timeline.defaultView}
                      onChange={(e) =>
                        onUpdateSettings((p) => ({
                          ...p,
                          timeline: {
                            ...p.timeline,
                            defaultView: e.target.value as 'trilhas' | 'cronica',
                          },
                        }))
                      }
                      className="w-full sm:w-56 px-3 py-1.5 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                    >
                      <option value="trilhas">Trilhas horizontais por era</option>
                      <option value="cronica">Crônica vertical</option>
                    </select>
                  </div>
                </SectionCard>

                <SectionCard
                  title="Biblioteca & Leitor PDF"
                  subtitle="Modo de visualização inicial e backup automático de livros."
                >
                  <div className="pb-3 border-b border-[#E2E5EA]/70 dark:border-[#242A35]">
                    <label htmlFor="pdf-def" className="block text-xs font-medium mb-1">
                      Visualização padrão de PDF
                    </label>
                    <select
                      id="pdf-def"
                      value={settings.library?.defaultPdfViewMode || 'single'}
                      onChange={(e) =>
                        onUpdateSettings((p) => ({
                          ...p,
                          library: {
                            defaultPdfViewMode: e.target.value as LibraryPdfViewMode,
                            autoUploadBooksToDrive: p.library?.autoUploadBooksToDrive ?? true,
                          },
                        }))
                      }
                      className="w-full sm:w-56 px-3 py-1.5 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                    >
                      <option value="single">Página única</option>
                      <option value="scroll">Rolagem contínua</option>
                      <option value="spread">Duas páginas (livro aberto)</option>
                    </select>
                  </div>
                  <SweetToggle
                    label="Enviar livros importados automaticamente para o Drive"
                    hint="Quando conectado, salva uma cópia em Arquivos/ no Google Drive."
                    checked={settings.library?.autoUploadBooksToDrive !== false}
                    onChange={(v) =>
                      onUpdateSettings((p) => ({
                        ...p,
                        library: {
                          defaultPdfViewMode: p.library?.defaultPdfViewMode || 'single',
                          autoUploadBooksToDrive: v,
                        },
                      }))
                    }
                  />
                </SectionCard>

                <SectionCard
                  title="Atalhos de teclado"
                  subtitle="Referência rápida dos principais comandos."
                >
                  <div className="grid sm:grid-cols-2 gap-2 text-xs">
                    {[
                      ['Ctrl / Cmd + K', 'Busca rápida'],
                      ['Ctrl / Cmd + Shift + N', 'Captura rápida'],
                      ['Esc', 'Sair do modo foco / fechar janela'],
                      ['Ctrl / Cmd + F', 'Buscar no leitor da Biblioteca'],
                      ['Ctrl / Cmd + Z / Y', 'Desfazer / refazer nos editores'],
                      ['Ctrl + K', 'Abrir Paleta de Comandos e busca rápida'],
                      ['Delete / Backspace', 'Apagar seleção em Vetor / MoodBoard / PDF'],
                      ['Setas / Espaço', 'Mover seleção ou navegar páginas'],
                      ['Botão direito', 'Paleta rápida no desenho e menu contextual'],
                    ].map(([keys, desc]) => (
                      <div
                        key={keys}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#0E1116] border border-[#242A35]"
                      >
                        <span className="text-[#94A3B8] truncate">{desc}</span>
                        <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#161B22] border border-[#2D3545] text-[#E2E8F0] shrink-0">
                          {keys}
                        </kbd>
                      </div>
                    ))}
                  </div>
                </SectionCard>
              </>
            )}

            {tab === 'modelos' && (
              <>
                <SectionCard
                  title="Renomear tipos de ficha"
                  subtitle="Prefere chamar “Facção” de “Guilda”, ou “Artefato” de “Magia”? Mude aqui à vontade."
                >
                  <div className="space-y-2.5">
                    {ENTITY_TYPES.map((type) => (
                      <div key={type} className="grid grid-cols-1 sm:grid-cols-[120px_1fr_1fr] gap-2 items-center">
                        <span className="text-xs font-medium text-[#525B6B] dark:text-[#94A3B8]">
                          {ENTITY_TYPE_LABELS[type]}
                        </span>
                        <input
                          type="text"
                          value={settings.labels.entitiesSingular[type] ?? ''}
                          placeholder={`Singular (${ENTITY_TYPE_LABELS[type]})`}
                          onChange={(e) =>
                            onUpdateSettings((p) => ({
                              ...p,
                              labels: {
                                ...p.labels,
                                entitiesSingular: {
                                  ...p.labels.entitiesSingular,
                                  [type]: e.target.value,
                                },
                              },
                            }))
                          }
                          className="px-2.5 py-1.5 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                        />
                        <input
                          type="text"
                          value={settings.labels.entitiesPlural[type] ?? ''}
                          placeholder={`Plural (${ENTITY_TYPE_PLURALS[type]})`}
                          onChange={(e) =>
                            onUpdateSettings((p) => ({
                              ...p,
                              labels: {
                                ...p.labels,
                                entitiesPlural: {
                                  ...p.labels.entitiesPlural,
                                  [type]: e.target.value,
                                },
                              },
                            }))
                          }
                          className="px-2.5 py-1.5 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                        />
                      </div>
                    ))}
                  </div>
                </SectionCard>

                <SectionCard
                  title="Rótulos de status editorial"
                  subtitle="Adapte os estágios do seu processo criativo (Kanban e propriedades)."
                >
                  <div className="grid sm:grid-cols-2 gap-3">
                    {STATUS_KEYS.map((st) => (
                      <div key={st} className="space-y-1">
                        <label htmlFor={`st-${st}`} className="block text-[11px] text-[#525B6B] dark:text-[#94A3B8]">
                          Padrão: {STATUS_LABELS[st]}
                        </label>
                        <input
                          id={`st-${st}`}
                          type="text"
                          value={settings.labels.statuses[st] ?? ''}
                          placeholder={STATUS_LABELS[st]}
                          onChange={(e) =>
                            onUpdateSettings((p) => ({
                              ...p,
                              labels: {
                                ...p.labels,
                                statuses: { ...p.labels.statuses, [st]: e.target.value },
                              },
                            }))
                          }
                          className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                        />
                      </div>
                    ))}
                  </div>
                </SectionCard>

                <SectionCard
                  title="Seus modelos de ficha personalizados"
                  subtitle="Crie moldes próprios com as seções que você mais usa (ex.: Criatura, Feitiço, Idioma, Nave)."
                >
                  {settings.customTemplates.length > 0 && (
                    <div className="space-y-2 mb-4">
                      {settings.customTemplates.map((ct) => (
                        <div
                          key={ct.id}
                          className="flex items-start justify-between gap-3 p-3 rounded-xl border border-[#E2E5EA] dark:border-[#242A35] bg-[#F8F9FA] dark:bg-[#0E1116]"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold">
                              {ct.label}{' '}
                              <span className="font-normal text-[#6B7280]">
                                · {settings.labels.entitiesSingular[ct.type] || ENTITY_TYPE_LABELS[ct.type]}
                              </span>
                            </div>
                            <div className="text-[11px] text-[#525B6B] dark:text-[#94A3B8] mt-0.5">
                              {ct.description}
                            </div>
                            {ct.headings.length > 0 && (
                              <div className="text-[11px] text-[#6B7280] mt-1">
                                Seções: {ct.headings.join(' · ')}
                              </div>
                            )}
                          </div>
                          <button
                            type="button"
                            aria-label={`Remover modelo ${ct.label}`}
                            onClick={() =>
                              onUpdateSettings((p) => ({
                                ...p,
                                customTemplates: p.customTemplates.filter((x) => x.id !== ct.id),
                              }))
                            }
                            className="p-1.5 text-[#6B7280] hover:text-[#B91C1C] rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <form onSubmit={handleCreateTemplate} className="space-y-3 pt-2 border-t border-[#E2E5EA]/70 dark:border-[#242A35]">
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="ct-name" className="block text-[11px] font-medium mb-1">
                          Nome do modelo
                        </label>
                        <input
                          id="ct-name"
                          type="text"
                          value={tplLabel}
                          onChange={(e) => {
                            setTplLabel(e.target.value);
                            setTplError('');
                          }}
                          placeholder="Ex.: Criatura ou Bestiário"
                          className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                        />
                        {tplError && <p className="text-[11px] text-[#B91C1C] mt-1">{tplError}</p>}
                      </div>
                      <div>
                        <label htmlFor="ct-type" className="block text-[11px] font-medium mb-1">
                          Categoria base
                        </label>
                        <select
                          id="ct-type"
                          value={tplType}
                          onChange={(e) => setTplType(e.target.value as EntityType)}
                          className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                        >
                          {ENTITY_TYPES.map((t) => (
                            <option key={t} value={t}>
                              {ENTITY_TYPE_LABELS[t]}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="ct-desc" className="block text-[11px] font-medium mb-1">
                          Descrição curta
                        </label>
                        <input
                          id="ct-desc"
                          type="text"
                          value={tplDesc}
                          onChange={(e) => setTplDesc(e.target.value)}
                          placeholder="Habitat, comportamento e lendas..."
                          className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                        />
                      </div>
                      <div>
                        <label htmlFor="ct-tags" className="block text-[11px] font-medium mb-1">
                          Etiquetas iniciais (separadas por vírgula)
                        </label>
                        <input
                          id="ct-tags"
                          type="text"
                          value={tplTags}
                          onChange={(e) => setTplTags(e.target.value)}
                          placeholder="Fauna, Lore"
                          className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                        />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="ct-head" className="block text-[11px] font-medium mb-1">
                        Seções / títulos iniciais (separados por vírgula)
                      </label>
                      <input
                        id="ct-head"
                        type="text"
                        value={tplHeadings}
                        onChange={(e) => setTplHeadings(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                      />
                    </div>
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Adicionar modelo
                    </button>
                  </form>
                </SectionCard>
              </>
            )}

            {tab === 'cofre' && (
              <>
                {driveStatusCard && (
                  <SectionCard
                    title="Nuvem (Google Drive)"
                    subtitle="Status da pasta O-DIRÃ Vault e envio manual do cofre."
                  >
                    {driveStatusCard}
                  </SectionCard>
                )}

                <SectionCard
                  title="Armazenamento Local & Persistência"
                  subtitle="Proteja seu cofre contra limpeza automática do navegador e acompanhe a cota estimada."
                >
                  <VaultStoragePersistenceCard />
                </SectionCard>

                <SectionCard
                  title="Seus universos"
                  subtitle="Crie quantos universos quiser, renomeie, duplique ou remova com segurança."
                >
                  <div className="space-y-2.5">
                    {universes.length === 0 ? (
                      <div className="py-6 px-4 text-center text-xs text-[#525B6B] dark:text-[#94A3B8] border border-dashed border-[#DDE1E7] dark:border-[#2A313D] rounded-xl">
                        Seu cofre está limpinho e pronto para o primeiro universo.
                      </div>
                    ) : (
                      universes.map((u) => {
                        const isActive = u.id === activeUniverseId;
                        const isRenaming = renamingUniv?.id === u.id;
                        const isConfirmDel = confirmDeleteUnivId === u.id;
                        return (
                          <div
                            key={u.id}
                            className="p-3 rounded-xl border border-[#E2E5EA] dark:border-[#242A35] bg-[#F8F9FA]/60 dark:bg-[#0E1116]/60 flex flex-wrap items-center justify-between gap-2"
                          >
                            {isRenaming ? (
                              <form
                                onSubmit={(e) => {
                                  e.preventDefault();
                                  if (renamingUniv.name.trim()) {
                                    onRenameUniverse(u.id, renamingUniv.name.trim());
                                  }
                                  setRenamingUniv(null);
                                }}
                                className="flex items-center gap-2 flex-1"
                              >
                                <input
                                  type="text"
                                  autoFocus
                                  value={renamingUniv.name}
                                  onChange={(e) =>
                                    setRenamingUniv({ ...renamingUniv, name: e.target.value })
                                  }
                                  className="flex-1 px-2.5 py-1 text-xs rounded-md bg-white dark:bg-[#161B22] border border-[#DDE1E7] dark:border-[#2A313D]"
                                />
                                <button
                                  type="submit"
                                  className="px-2.5 py-1 text-xs font-medium text-white bg-[#1D4ED8] rounded-md"
                                >
                                  Salvar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setRenamingUniv(null)}
                                  className="px-2 py-1 text-xs text-[#6B7280]"
                                >
                                  Cancelar
                                </button>
                              </form>
                            ) : (
                              <>
                                <div className="min-w-0">
                                  <div className="text-sm font-semibold text-[#111827] dark:text-[#F8FAFC] truncate">
                                    {u.name}
                                    {isActive && (
                                      <span className="ml-2 text-[11px] font-medium text-[var(--cg-accent-text)]">
                                        · ativo
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[11px] text-[#525B6B] dark:text-[#94A3B8] truncate">
                                    {u.genre || 'Ficção'} · {u.calendarName}
                                  </div>
                                </div>
                                <div className="flex items-center gap-1.5">
                                  {!isActive && (
                                    <button
                                      type="button"
                                      onClick={() => onSwitchUniverse(u.id)}
                                      className="px-2.5 py-1 text-xs rounded-md border border-[#DDE1E7] dark:border-[#2A313D] hover:bg-white dark:hover:bg-[#161B22]"
                                    >
                                      Abrir
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => setRenamingUniv({ id: u.id, name: u.name })}
                                    className="px-2.5 py-1 text-xs rounded-md border border-[#DDE1E7] dark:border-[#2A313D] hover:bg-white dark:hover:bg-[#161B22]"
                                  >
                                    Renomear
                                  </button>
                                  <button
                                    type="button"
                                    title="Duplicar universo"
                                    aria-label={`Duplicar ${u.name}`}
                                    onClick={() => onDuplicateUniverse(u.id)}
                                    className="p-1.5 rounded-md border border-[#DDE1E7] dark:border-[#2A313D] text-[#525B6B] hover:text-[#111827] dark:hover:text-white"
                                  >
                                    <Copy className="w-3.5 h-3.5" />
                                  </button>
                                  {isConfirmDel ? (
                                    <div className="flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          onDeleteUniverse(u.id);
                                          setConfirmDeleteUnivId(null);
                                        }}
                                        className="px-2 py-1 text-[11px] font-medium text-white bg-[#B91C1C] rounded-md"
                                      >
                                        Confirmar
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteUnivId(null)}
                                        className="px-1.5 py-1 text-[11px] text-[#6B7280]"
                                      >
                                        Não
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      aria-label={`Excluir ${u.name}`}
                                      onClick={() => setConfirmDeleteUnivId(u.id)}
                                      className="p-1.5 rounded-md border border-[#DDE1E7] dark:border-[#2A313D] text-[#6B7280] hover:text-[#B91C1C]"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </>
                            )}
                          </div>
                        );
                      })
                    )}
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={onOpenNewUniverse}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Criar novo universo
                      </button>
                    </div>
                  </div>
                </SectionCard>

                <SectionCard
                  title="Cópias de segurança e preferências"
                  subtitle="Seus dados ficam 100% locais no seu dispositivo. Exporte quando quiser guardar uma cópia."
                >
                  <div className="flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      onClick={onExportVaultJson}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#DDE1E7] dark:border-[#2A313D] hover:bg-[#F3F4F6] dark:hover:bg-[#1E242E]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Exportar cofre completo (.json)
                    </button>
                    <button
                      type="button"
                      onClick={() => importVaultRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#DDE1E7] dark:border-[#2A313D] hover:bg-[#F3F4F6] dark:hover:bg-[#1E242E]"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      Importar cofre (.json)
                    </button>
                    <input
                      ref={importVaultRef}
                      type="file"
                      accept="application/json,.json"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) onImportVaultJson(f);
                        e.target.value = '';
                      }}
                    />
                    <button
                      type="button"
                      onClick={handleExportPrefs}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#DDE1E7] dark:border-[#2A313D] hover:bg-[#F3F4F6] dark:hover:bg-[#1E242E]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Exportar só preferências
                    </button>
                    <button
                      type="button"
                      onClick={() => importPrefsRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#DDE1E7] dark:border-[#2A313D] hover:bg-[#F3F4F6] dark:hover:bg-[#1E242E]"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      Importar preferências
                    </button>
                    <input
                      ref={importPrefsRef}
                      type="file"
                      accept="application/json,.json"
                      className="hidden"
                      onChange={handleImportPrefs}
                    />
                  </div>
                </SectionCard>

                <SectionCard
                  title="Armazenamento local"
                  subtitle="Livros, fotos, vídeos e áudios guardados no banco interno do navegador."
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs text-[var(--cg-ink-muted)] font-mono tabular-nums">
                      {blobStats
                        ? `${blobStats.count} arquivo(s) · ${blobStats.totalBytes > 0 ? formatBytesPt(blobStats.totalBytes) : '0 B'}`
                        : 'Calculando...'}
                    </div>
                    {onPruneOrphanBlobs && (
                      <button
                        type="button"
                        disabled={pruningBlobs}
                        onClick={async () => {
                          setPruningBlobs(true);
                          try {
                            const res = await onPruneOrphanBlobs();
                            const nextStats = await getBlobStorageStats();
                            setBlobStats(nextStats);
                            onNotify(
                              res.removed > 0
                                ? `${res.removed} arquivo(s) órfão(s) removido(s) (${formatBytesPt(res.freedBytes)}).`
                                : 'Nenhum arquivo órfão encontrado.'
                            );
                          } finally {
                            setPruningBlobs(false);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--cg-border)] hover:bg-[var(--cg-surface-soft)] disabled:opacity-50"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        {pruningBlobs ? 'Limpando...' : 'Limpar arquivos órfãos'}
                      </button>
                    )}
                  </div>
                </SectionCard>

                <SectionCard
                  title="Recomeçar com calma"
                  subtitle="Restaure apenas as aparências/ajustes ou zere todo o cofre local."
                >
                  <div className="flex flex-wrap items-center gap-3">
                    {!confirmResetPrefs ? (
                      <button
                        type="button"
                        onClick={() => setConfirmResetPrefs(true)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#DDE1E7] dark:border-[#2A313D] hover:bg-[#F3F4F6] dark:hover:bg-[#1E242E]"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Restaurar preferências padrão
                      </button>
                    ) : (
                      <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#FEF3C7] dark:bg-[#352616] text-xs">
                        <span>Voltar tudo ao padrão?</span>
                        <button
                          type="button"
                          onClick={() => {
                            onResetSettings();
                            setConfirmResetPrefs(false);
                          }}
                          className="font-semibold underline"
                        >
                          Sim, restaurar
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmResetPrefs(false)}
                          className="opacity-75"
                        >
                          Cancelar
                        </button>
                      </div>
                    )}

                    {!confirmClearVault ? (
                      <button
                        type="button"
                        onClick={() => setConfirmClearVault(true)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#B91C1C] dark:text-[#FCA5A5] rounded-lg border border-[#FECACA] dark:border-[#5C2327] hover:bg-[#FEE2E2]/50 dark:hover:bg-[#3B181C]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Apagar todos os universos
                      </button>
                    ) : (
                      <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#FEE2E2] dark:bg-[#3F1D21] text-[#991B1B] dark:text-[#FECACA] text-xs">
                        <span>Apagar tudo mesmo?</span>
                        <button
                          type="button"
                          onClick={() => {
                            onClearEntireVault();
                            setConfirmClearVault(false);
                          }}
                          className="font-semibold underline"
                        >
                          Sim, limpar cofre
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmClearVault(false)}
                          className="opacity-80"
                        >
                          Cancelar
                        </button>
                      </div>
                    )}
                  </div>
                </SectionCard>
              </>
            )}

            {tab === 'drive' && (
              <div className="space-y-5">
                {drivePanel}
                <SectionCard
                  title="Preferências de sincronização (Google Drive)"
                  subtitle="Envio automático de odira-vault.json com verificação de alterações (hash/diff)."
                >
                  <SweetToggle
                    label="Salvar mudanças grandes automaticamente no Drive"
                    hint="Sincroniza ao criar/excluir espaços, notas, livros, mídias e álbuns."
                    checked={settings.cloud?.autoSyncMajorChanges !== false}
                    onChange={(v) =>
                      onUpdateSettings((p) => ({
                        ...p,
                        cloud: {
                          autoSyncMajorChanges: v,
                          autoSyncContinuous: p.cloud?.autoSyncContinuous ?? false,
                          autoSyncDelaySec: p.cloud?.autoSyncDelaySec ?? 8,
                          syncBinaryAssets: p.cloud?.syncBinaryAssets ?? true,
                          confirmBeforeSync: p.cloud?.confirmBeforeSync ?? false,
                        },
                      }))
                    }
                  />
                  <SweetToggle
                    label="Sincronização contínua após edições"
                    hint="Envia automaticamente para o Google Drive quando houver mudança real."
                    checked={Boolean(settings.cloud?.autoSyncContinuous)}
                    onChange={(v) =>
                      onUpdateSettings((p) => ({
                        ...p,
                        cloud: {
                          autoSyncMajorChanges: p.cloud?.autoSyncMajorChanges ?? true,
                          autoSyncContinuous: v,
                          autoSyncDelaySec: p.cloud?.autoSyncDelaySec ?? 8,
                          syncBinaryAssets: p.cloud?.syncBinaryAssets ?? true,
                          confirmBeforeSync: p.cloud?.confirmBeforeSync ?? false,
                        },
                      }))
                    }
                  />
                  <SweetToggle
                    label="Pedir confirmação antes da sincronização manual"
                    hint="Exclusões e restaurações continuam pedindo confirmação."
                    checked={Boolean(settings.cloud?.confirmBeforeSync)}
                    onChange={(v) =>
                      onUpdateSettings((p) => ({
                        ...p,
                        cloud: {
                          autoSyncMajorChanges: p.cloud?.autoSyncMajorChanges ?? true,
                          autoSyncContinuous: p.cloud?.autoSyncContinuous ?? false,
                          autoSyncDelaySec: p.cloud?.autoSyncDelaySec ?? 8,
                          syncBinaryAssets: p.cloud?.syncBinaryAssets ?? true,
                          confirmBeforeSync: v,
                        },
                      }))
                    }
                  />
                  <div className="pt-3">
                    <label htmlFor="cloud-delay" className="flex items-center justify-between text-xs font-medium mb-1">
                      <span>Debounce do envio automático</span>
                      <span className="font-mono tabular-nums opacity-75">
                        {settings.cloud?.autoSyncDelaySec ?? 8}s
                      </span>
                    </label>
                    <input
                      id="cloud-delay"
                      type="range"
                      min={3}
                      max={20}
                      step={1}
                      value={settings.cloud?.autoSyncDelaySec ?? 8}
                      onChange={(e) =>
                        onUpdateSettings((p) => ({
                          ...p,
                          cloud: {
                            autoSyncMajorChanges: p.cloud?.autoSyncMajorChanges ?? true,
                            autoSyncContinuous: p.cloud?.autoSyncContinuous ?? false,
                            autoSyncDelaySec: Number(e.target.value),
                            syncBinaryAssets: p.cloud?.syncBinaryAssets ?? true,
                            confirmBeforeSync: p.cloud?.confirmBeforeSync ?? false,
                          },
                        }))
                      }
                      className="w-full sm:w-64 accent-[#1D4ED8]"
                    />
                  </div>
                </SectionCard>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
