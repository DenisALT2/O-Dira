import { useMemo, useState, type DragEvent } from 'react';
import {
  AudioLines,
  Bomb,
  BookMarked,
  BookOpen,
  Box,
  CalendarDays,
  Camera,
  Check,
  CheckSquare,
  ChevronDown,
  Clapperboard,
  Cloud,
  Compass,
  Copy,
  Crown,
  Disc3,
  Download,
  Flame,
  Folder,
  FolderCheck,
  Gamepad2,
  Globe,
  Grid3X3,
  GripVertical,
  HardDrive,
  Home,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  MessageCircle,
  Music2,
  Network,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  PenTool,
  Pencil,
  Pin,
  Plus,
  ScanEye,
  Search,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Swords,
  Trash2,
  Users,
  Volume2,
  VolumeX,
  Wand2,
  X,
} from 'lucide-react';
import {
  CALENDAR_SECTION_LABELS,
  type ActiveSection,
  type AppSettings,
  type ArtModuleId,
  type CalendarSection,
  type CalendarWorkspaceData,
  type CasualGameId,
  type GalleryWorkspaceData,
  type LibraryWorkspaceData,
  type LiterarySubTool,
  type MusicSubTool,
  type MusicWorkspaceData,
  type StudioWorkspaceData,
  type Universe,
  type VisualSubTool,
} from '../types/vault';
import {
  ART_MODULES,
  getArtModuleMeta,
  getUniverseModules,
  resolveAutoSpaceIcon,
} from '../data/workspaceFormats';
import { getSectionLabel } from '../data/settingsDefaults';
import type { LocalFolderStatus } from '../store/localFolderDb';
import { DynamicIcon } from './IconRegistry';
import { useContextMenu, type ContextMenuEntry } from './ContextMenu';
import { useCustomization } from './CustomizationProvider';
import { AccessibleTooltip } from './ui';

interface SidebarProps {
  universes: Universe[];
  activeUniverse: Universe | null;
  activeSection: ActiveSection;
  activeArtModule: ArtModuleId;
  mobileOpen: boolean;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  settings: AppSettings;
  onCloseMobile: () => void;
  onSwitchUniverse: (id: string) => void;
  onOpenNewUniverse: () => void;
  onRenameUniverse?: (id: string, name: string) => void;
  onDuplicateUniverse?: (id: string) => void;
  onDeleteUniverse?: (id: string) => void;
  onSelectArtModule: (modId: ArtModuleId) => void;
  onToggleSpaceModule: (modId: ArtModuleId) => void;
  onNavigate: (section: ActiveSection) => void;
  onOpenSearch: () => void;
  onExportJson: () => void;
  onOpenSettings: () => void;
  onReorderUniverses?: (sourceId: string, targetId: string) => void;
  driveStatus?: {
    connected: boolean;
    hasPending: boolean;
    needsReauth: boolean;
    syncing: boolean;
  };
  onOpenDrive?: () => void;
  localFolderStatus: LocalFolderStatus;
  onPickLocalFolder: (forceNew?: boolean) => void;
  onOpenCrossSpace?: () => void;
  uiSoundOn?: boolean;
  onToggleUiSound?: () => void;
  // Sub-tools per module
  visualTool: VisualSubTool;
  onSelectVisualTool: (tool: VisualSubTool) => void;
  literaryTool: LiterarySubTool;
  onSelectLiteraryTool: (tool: LiterarySubTool) => void;
  libraryData?: LibraryWorkspaceData;
  activeBookId?: string | null;
  onSelectBook?: (id: string | null) => void;
  musicTool: MusicSubTool;
  onSelectMusicTool: (tool: MusicSubTool) => void;
  musicData?: MusicWorkspaceData;
  studioData?: StudioWorkspaceData;
  galleryData?: GalleryWorkspaceData;
  activeCasualGame: CasualGameId | null;
  onSelectCasualGame: (gameId: CasualGameId | null) => void;
  calendarSection?: CalendarSection;
  calendarData?: CalendarWorkspaceData;
  activeProfessorId?: string | null;
  activeStudyDocId?: string | null;
  onNavigateCalendar?: (section: CalendarSection) => void;
  onSelectProfessor?: (id: string) => void;
  onSelectStudyDoc?: (id: string) => void;
}

const VISUAL_NAV: Array<{ id: VisualSubTool; label: string; icon: typeof Home }> = [
  { id: 'inicio', label: 'Início', icon: Home },
  { id: 'galeria', label: 'Galeria', icon: ImageIcon },
  { id: 'moodboard', label: 'MoodBoard', icon: LayoutDashboard },
  { id: 'novo', label: 'Novo', icon: PenTool },
  { id: 'edicao', label: 'Edição', icon: SlidersHorizontal },
  { id: '3d', label: '3D', icon: Box },
];

const LITERARY_NAV: Array<{ id: LiterarySubTool; label: string; icon: typeof BookOpen }> = [
  { id: 'biblioteca', label: 'Biblioteca', icon: BookMarked },
  { id: 'documentos', label: 'Documentos & Livros', icon: BookOpen },
  { id: 'worldbuilding', label: 'WorldBuilding', icon: Globe },
  { id: 'personagens', label: 'Personagens', icon: Users },
  { id: 'grafo', label: 'Grafo', icon: Network },
  { id: 'historia_arg', label: 'História & ARG', icon: Sparkles },
];

const MUSIC_NAV: Array<{ id: MusicSubTool; label: string; icon: typeof Music2 }> = [
  { id: 'estudio', label: 'Estúdio', icon: AudioLines },
  { id: 'banco_sfx', label: 'Banco de SFX Online', icon: Wand2 },
  { id: 'streaming', label: 'Spotify & YT Music', icon: Music2 },
  { id: 'albuns', label: 'Álbuns (Vinil)', icon: Disc3 },
  { id: 'sfx_pasta', label: 'Pastas de SFX', icon: Folder },
];

const CASUAL_NAV: Array<{ id: CasualGameId; label: string; icon: typeof Gamepad2 }> = [
  { id: 'arkanyamon', label: 'Arkanyamon', icon: Sparkles },
  { id: 'minecraft', label: 'Minecraft 3D', icon: Box },
  { id: 'fogo_agua', label: 'Fogo & Água', icon: Flame },
  { id: 'vizinho', label: 'Portaria D.D.D.', icon: ScanEye },
  { id: 'pocket_monsters', label: 'Pocket Routes', icon: Compass },
  { id: 'xadrez', label: 'Xadrez', icon: Crown },
  { id: 'snake', label: 'Snake Game', icon: Gamepad2 },
  { id: 'dino', label: 'Dino Run', icon: Swords },
  { id: 'velha', label: 'Jogo da Velha', icon: Grid3X3 },
  { id: 'memoria', label: 'Jogo da Memória', icon: Gamepad2 },
  { id: 'tower_defense', label: 'Tower Defense', icon: Shield },
  { id: 'fnaf1', label: 'FNAF', icon: Camera },
  { id: 'campo_minado', label: 'Campo Minado', icon: Bomb },
  { id: 'fnf', label: "O-DIRÃ Funkin'", icon: Music2 },
  { id: 'soul_battle', label: 'Batalha de Alma', icon: Flame },
  { id: 'alchemy', label: 'Caldeirão & Alquimia', icon: Sparkles },
];

function BrainIcon({ className }: { className?: string }) {
  return <Sparkles className={className} />;
}

const CALENDAR_NAV: Array<{ id: CalendarSection; icon: typeof CalendarDays }> = [
  { id: 'cal_inicio', icon: Home },
  { id: 'cal_agenda', icon: CalendarDays },
  { id: 'cal_tarefas', icon: CheckSquare },
  { id: 'cal_estudos', icon: BookOpen },
];

export function Sidebar({
  universes,
  activeUniverse,
  activeSection,
  activeArtModule,
  mobileOpen,
  collapsed = false,
  onToggleCollapse,
  settings,
  onCloseMobile,
  onSwitchUniverse,
  onOpenNewUniverse,
  onRenameUniverse,
  onDuplicateUniverse,
  onDeleteUniverse,
  onSelectArtModule,
  onToggleSpaceModule,
  onNavigate,
  onOpenSearch,
  onExportJson,
  onOpenSettings,
  onReorderUniverses,
  driveStatus,
  onOpenDrive,
  localFolderStatus,
  onPickLocalFolder,
  onOpenCrossSpace,
  uiSoundOn = true,
  onToggleUiSound,
  visualTool,
  onSelectVisualTool,
  literaryTool,
  onSelectLiteraryTool,
  libraryData,
  activeBookId,
  onSelectBook,
  musicTool,
  onSelectMusicTool,
  musicData,
  studioData,
  galleryData,
  activeCasualGame,
  onSelectCasualGame,
  calendarSection = 'cal_inicio',
  calendarData,
  activeProfessorId,
  activeStudyDocId,
  onNavigateCalendar,
  onSelectProfessor,
  onSelectStudyDoc,
}: SidebarProps) {
  const { openMenu } = useContextMenu();
  const customization = useCustomization();
  const [universeMenuOpen, setUniverseMenuOpen] = useState(false);
  const [modulePickerOpen, setModulePickerOpen] = useState(false);
  const [dragUnivId, setDragUnivId] = useState<string | null>(null);
  const [dropUnivId, setDropUnivId] = useState<string | null>(null);
  const [dragModId, setDragModId] = useState<ArtModuleId | null>(null);
  const [dropModId, setDropModId] = useState<ArtModuleId | null>(null);

  const isRightSide = settings.chrome.sidebarPosition === 'right';
  const sidebarWidth = Math.max(220, Math.min(340, settings.chrome.sidebarWidth || 256));
  const rawEnabledModules = useMemo(() => getUniverseModules(activeUniverse), [activeUniverse]);
  const enabledModules = useMemo(
    () =>
      customization
        ? customization.orderItems('sidebar_modules', rawEnabledModules, (m) => m)
        : rawEnabledModules,
    [customization, rawEnabledModules]
  );
  const activeSpaceIcon = activeUniverse
    ? activeUniverse.autoIcon || resolveAutoSpaceIcon(enabledModules)
    : 'compass';
  const activeModMeta = getArtModuleMeta(activeArtModule);
  const isChatOpen = activeSection === 'chat';
  const isSettingsOpen = activeSection === 'configuracoes';

  const handleUnivDragStart = (e: DragEvent, id: string) => {
    e.stopPropagation();
    setDragUnivId(id);
    e.dataTransfer.setData('text/plain', id);
    e.dataTransfer.effectAllowed = 'move';
  };

  const openUniverseContextMenu = (e: React.MouseEvent, u: Universe, _iconName: string) => {
    if (e.shiftKey) return;
    const entries: ContextMenuEntry[] = [
      ...(onRenameUniverse
        ? [
            {
              id: `ctx_univ_rename_${u.id}`,
              label: 'Renomear',
              icon: <Pencil className="w-3.5 h-3.5" />,
              onSelect: () => {
                const next = window.prompt('Novo nome do espaço:', u.name);
                if (next && next.trim()) {
                  onRenameUniverse(u.id, next.trim());
                }
              },
            } as ContextMenuEntry,
          ]
        : []),
      {
        id: `ctx_univ_dup_${u.id}`,
        label: 'Duplicar',
        icon: <Copy className="w-3.5 h-3.5" />,
        onSelect: () => {
          if (onDuplicateUniverse) {
            onDuplicateUniverse(u.id);
          } else {
            onOpenNewUniverse();
          }
        },
      },
      {
        id: `ctx_univ_custom_${u.id}`,
        label: 'Aparência & Temas',
        icon: <Sparkles className="w-3.5 h-3.5" />,
        onSelect: () => onOpenSettings(),
      },
    ];

    if (onDeleteUniverse && universes.length > 1) {
      entries.push(
        { type: 'divider', id: `ctx_univ_div_${u.id}` },
        {
          id: `ctx_univ_del_${u.id}`,
          label: 'Excluir espaço',
          icon: <Trash2 className="w-3.5 h-3.5" />,
          danger: true,
          onSelect: () => onDeleteUniverse(u.id),
        }
      );
    }

    openMenu(e, entries, u.name);
  };

  const openModuleContextMenu = (e: React.MouseEvent, modId: ArtModuleId, defaultLabel: string) => {
    if (e.shiftKey) return;
    const entries: ContextMenuEntry[] = [
      {
        id: `ctx_mod_custom_${modId}`,
        label: 'Aparência & Temas',
        icon: <Sparkles className="w-3.5 h-3.5" />,
        onSelect: () => onOpenSettings(),
      },
    ];

    if (enabledModules.length > 1) {
      entries.push(
        { type: 'divider', id: `ctx_mod_div_${modId}` },
        {
          id: `ctx_mod_del_${modId}`,
          label: 'Remover módulo do espaço',
          icon: <Trash2 className="w-3.5 h-3.5" />,
          danger: true,
          onSelect: () => onToggleSpaceModule(modId),
        }
      );
    }

    openMenu(e, entries, defaultLabel);
  };

  const openShortcutContextMenu = (
    e: React.MouseEvent,
    opts: {
      customId: string;
      defaultLabel: string;
      defaultIcon: string;
      onDuplicate?: () => void;
      duplicateLabel?: string;
      onDelete?: () => void;
      deleteLabel?: string;
    }
  ) => {
    if (e.shiftKey) return;
    const entries: ContextMenuEntry[] = [
      ...(opts.onDuplicate
        ? [
            {
              id: `ctx_sc_dup_${opts.customId}`,
              label: opts.duplicateLabel || 'Duplicar',
              icon: <Copy className="w-3.5 h-3.5" />,
              onSelect: opts.onDuplicate,
            } as ContextMenuEntry,
          ]
        : []),
      {
        id: `ctx_sc_custom_${opts.customId}`,
        label: 'Aparência & Temas',
        icon: <Sparkles className="w-3.5 h-3.5" />,
        onSelect: () => onOpenSettings(),
      },
      ...(opts.onDelete
        ? [
            { type: 'divider', id: `ctx_sc_div_${opts.customId}` } as ContextMenuEntry,
            {
              id: `ctx_sc_del_${opts.customId}`,
              label: opts.deleteLabel || 'Excluir',
              icon: <Trash2 className="w-3.5 h-3.5" />,
              danger: true,
              onSelect: opts.onDelete,
            } as ContextMenuEntry,
          ]
        : []),
    ];

    openMenu(e, entries, opts.defaultLabel);
  };

  const openSidebarBgMenu = (e: React.MouseEvent) => {
    if (e.shiftKey) return;
    const entries: ContextMenuEntry[] = [
      {
        id: 'sb_new_univ',
        label: 'Novo espaço',
        icon: <Plus className="w-3.5 h-3.5" />,
        onSelect: onOpenNewUniverse,
      },
      {
        id: 'sb_chat',
        label: 'Abrir Chat Global',
        icon: <MessageCircle className="w-3.5 h-3.5" />,
        onSelect: () => onNavigate('chat'),
      },
      { type: 'divider', id: 'sb_div' },
      {
        id: 'sb_settings',
        label: 'Configurações',
        icon: <SlidersHorizontal className="w-3.5 h-3.5" />,
        onSelect: onOpenSettings,
      },
    ];
    openMenu(e, entries, settings.identity.brandName || 'O-Dirã');
  };

  const sidebarContent = (
    <aside
      onContextMenu={openSidebarBgMenu}
      style={{ width: `${sidebarWidth}px` }}
      className={`flex flex-col h-full bg-[#141820] ${
        isRightSide ? 'border-l' : 'border-r'
      } border-[#242A35] select-none`}
    >
      {/* Topo: Marca + Seletor de Espaço */}
      <div className="px-3.5 pt-3.5 pb-2.5 border-b border-[#242A35] space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <AccessibleTooltip content="Ir para o início do espaço ativo" side="right">
            <button
              type="button"
              onClick={() => {
                onNavigate('inicio');
                if (activeArtModule === 'visual') onSelectVisualTool('inicio');
                onCloseMobile();
              }}
              onContextMenu={(e) =>
                openShortcutContextMenu(e, {
                  customId: 'sb:brand',
                  defaultLabel: settings.identity.brandName || 'O-Dirã',
                  defaultIcon: settings.identity.brandIcon || 'compass',
                })
              }
              aria-label={settings.identity.brandName || 'O-Dirã'}
              data-custom-id="sb:brand"
              data-custom-label={settings.identity.brandName || 'O-Dirã'}
              data-custom-icon={settings.identity.brandIcon || 'compass'}
              style={
                customization?.getElementMeta('sb:brand', {
                  label: settings.identity.brandName || 'O-Dirã',
                  icon: settings.identity.brandIcon || 'compass',
                }).style
              }
              className="flex items-center gap-2 min-w-0 text-left"
            >
              <DynamicIcon
                name={settings.identity.brandIcon || 'compass'}
                className="w-4 h-4 text-[var(--cg-accent-text)] shrink-0"
              />
              <div className="min-w-0 cg-legend">
                <div className="font-editorial text-base font-semibold tracking-tight text-[#F1F5F9] truncate leading-tight">
                  {customization?.getElementMeta('sb:brand', {
                    label: settings.identity.brandName || 'O-Dirã',
                  }).label ||
                    settings.identity.brandName ||
                    'O-Dirã'}
                </div>
              </div>
            </button>
          </AccessibleTooltip>
          <div className="flex items-center gap-1 shrink-0">
            {onToggleCollapse && (
              <AccessibleTooltip content="Recolher barra lateral" shortcut="Ctrl+\" side="right">
                <button
                  type="button"
                  onClick={onToggleCollapse}
                  aria-label="Recolher barra lateral"
                  className="hidden md:inline-flex p-1 text-[#94A3B8] hover:text-white hover:bg-white/[0.06] rounded transition-colors"
                >
                  <PanelLeftClose className="w-4 h-4" />
                </button>
              </AccessibleTooltip>
            )}
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Fechar menu lateral"
              title="Fechar menu lateral"
              className="md:hidden p-1 text-[#94A3B8] hover:text-white rounded shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="relative">
          {activeUniverse ? (
            <>
              {(() => {
                const activeUnivMeta = customization?.getElementMeta(
                  `sb_univ:${activeUniverse.id}`,
                  {
                    label: activeUniverse.name,
                    icon: activeSpaceIcon,
                  }
                );
                return (
                  <button
                    type="button"
                    onClick={() => {
                      setUniverseMenuOpen((v) => !v);
                      setModulePickerOpen(false);
                    }}
                    onContextMenu={(e) =>
                      openUniverseContextMenu(e, activeUniverse, activeSpaceIcon)
                    }
                    data-custom-id={`sb_univ:${activeUniverse.id}`}
                    data-custom-label={activeUniverse.name}
                    data-custom-icon={activeSpaceIcon}
                    style={activeUnivMeta?.style}
                    aria-expanded={universeMenuOpen}
                    className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-[#1B202A] border border-[#2B3240] text-[#F1F5F9] hover:border-[#3D4759] transition-colors"
                  >
                    <span className="flex items-center gap-1.5 min-w-0">
                      <DynamicIcon
                        name={activeUnivMeta?.override?.icon || activeSpaceIcon}
                        className="w-3.5 h-3.5 text-[var(--cg-accent-text)] shrink-0"
                      />
                      <span className="truncate">
                        {activeUnivMeta?.label || activeUniverse.name}
                      </span>
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
                  </button>
                );
              })()}

              {universeMenuOpen && (
                <div className="absolute left-0 right-0 mt-1 z-30 bg-[#1B202A] border border-[#2B3240] rounded-lg shadow-xl py-1">
                  {universes.map((u) => {
                    const mods = getUniverseModules(u);
                    const uIcon = u.autoIcon || resolveAutoSpaceIcon(mods);
                    const uMeta = customization?.getElementMeta(`sb_univ:${u.id}`, {
                      label: u.name,
                      icon: uIcon,
                    });
                    return (
                      <button
                        key={u.id}
                        type="button"
                        draggable={Boolean(onReorderUniverses)}
                        onDragStart={(e) => handleUnivDragStart(e, u.id)}
                        onDragOver={(e) => {
                          e.preventDefault();
                          if (dropUnivId !== u.id) setDropUnivId(u.id);
                        }}
                        onDragLeave={() => {
                          if (dropUnivId === u.id) setDropUnivId(null);
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          const src = dragUnivId || e.dataTransfer.getData('text/plain');
                          if (src && src !== u.id) onReorderUniverses?.(src, u.id);
                          setDragUnivId(null);
                          setDropUnivId(null);
                        }}
                        onDragEnd={() => {
                          setDragUnivId(null);
                          setDropUnivId(null);
                        }}
                        onClick={() => {
                          onSwitchUniverse(u.id);
                          setUniverseMenuOpen(false);
                          onCloseMobile();
                        }}
                        onContextMenu={(e) => openUniverseContextMenu(e, u, uIcon)}
                        data-custom-id={`sb_univ:${u.id}`}
                        data-custom-label={u.name}
                        data-custom-icon={uIcon}
                        style={uMeta?.style}
                        className={`w-full flex items-center gap-2 text-left px-3 py-1.5 text-xs transition-colors border-t-2 ${
                          dropUnivId === u.id && dragUnivId !== u.id
                            ? 'border-[var(--cg-accent)]'
                            : 'border-transparent'
                        } ${
                          u.id === activeUniverse.id
                            ? 'bg-[#232D3F] text-[#93C5FD] font-medium'
                            : 'text-[#CBD5E1] hover:bg-[#242B37]'
                        }`}
                      >
                        <DynamicIcon
                          name={uMeta?.override?.icon || uIcon}
                          className="w-3.5 h-3.5 opacity-80 shrink-0"
                        />
                        <span className="truncate flex-1">{uMeta?.label || u.name}</span>
                        {onReorderUniverses && universes.length > 1 && (
                          <GripVertical className="w-3 h-3 opacity-35 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                  <div className="my-1 border-t border-[#2B3240]" />
                  <button
                    type="button"
                    onClick={() => {
                      setUniverseMenuOpen(false);
                      onOpenNewUniverse();
                    }}
                    className="w-full flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#60A5FA] hover:bg-[#242B37]"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Novo espaço
                  </button>
                </div>
              )}
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                onOpenNewUniverse();
                onCloseMobile();
              }}
              className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-[#1B202A] border border-dashed border-[#334155] text-[#94A3B8] hover:text-[#60A5FA] hover:border-[#60A5FA] transition-colors"
            >
              <span className="truncate">Criar Espaço 1</span>
              <Plus className="w-3.5 h-3.5 shrink-0" />
            </button>
          )}
        </div>
      </div>

      {/* Busca rápida quando houver espaço */}
      {activeUniverse && settings.chrome.showSearchButton && (() => {
        const searchMeta = customization?.getElementMeta('sb:search', {
          label: 'Buscar',
          icon: 'search',
        });
        if (searchMeta?.hidden) return null;
        return (
          <div className="px-3 pt-2.5 pb-1">
            <AccessibleTooltip
              content="Abrir busca global de notas, arquivos e comandos"
              shortcut={settings.interaction.enableKeyboardShortcuts ? 'Ctrl K' : undefined}
              side="right"
            >
              <button
                type="button"
                onClick={() => {
                  onOpenSearch();
                  onCloseMobile();
                }}
                onContextMenu={(e) =>
                  openShortcutContextMenu(e, {
                    customId: 'sb:search',
                    defaultLabel: 'Buscar',
                    defaultIcon: 'search',
                  })
                }
                data-custom-id="sb:search"
                data-custom-label="Buscar"
                data-custom-icon="search"
                style={searchMeta?.style}
                className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs text-[#94A3B8] bg-[#1B202A] border border-[#2B3240] rounded-lg hover:text-white transition-colors"
              >
                <span className="flex items-center gap-1.5">
                  <Search className="w-3.5 h-3.5" />
                  <span>{searchMeta?.label || 'Buscar'}</span>
                </span>
                {settings.interaction.enableKeyboardShortcuts && (
                  <span className="font-mono text-[10px] opacity-65">Ctrl K</span>
                )}
              </button>
            </AccessibleTooltip>
          </div>
        );
      })()}

      {/* Conteúdo rolável: Módulos do Espaço + Ferramentas + Chat Global */}
      <div className="flex-1 overflow-y-auto px-2.5 py-2 space-y-4">
        {activeUniverse && (
          <>
            {/* Módulos das Artes habilitados no Espaço */}
            <div className="space-y-1.5 relative">
              <div className="flex items-center justify-between px-1.5">
                <span className="text-[11px] font-medium text-[#64748B]">
                  Módulos do Espaço
                </span>
                <button
                  type="button"
                  onClick={() => setModulePickerOpen((v) => !v)}
                  className="text-[11px] text-[#60A5FA] hover:underline whitespace-nowrap"
                >
                  + Módulos
                </button>
              </div>

              {modulePickerOpen && (
                <div className="p-2 rounded-xl bg-[#0E1116] border border-[#2B3240] space-y-1">
                  {ART_MODULES.map((mod) => {
                    const checked = enabledModules.includes(mod.id);
                    const Icon = mod.icon;
                    return (
                      <button
                        key={mod.id}
                        type="button"
                        onClick={() => onToggleSpaceModule(mod.id)}
                        className="w-full flex items-center gap-2 px-2 py-1 rounded-md text-xs text-left hover:bg-[#1C222D] text-[#CBD5E1]"
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" style={{ color: mod.accentColor }} />
                        <span className="flex-1 truncate">{mod.label}</span>
                        {checked && <Check className="w-3.5 h-3.5 text-[#4ADE80]" />}
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="space-y-0.5">
                {enabledModules.map((modId) => {
                  const meta = getArtModuleMeta(modId);
                  const customMeta = customization?.getElementMeta(`sb_mod:${modId}`, {
                    label: meta.label,
                    icon: 'sparkles',
                    description: meta.description,
                  });
                  if (customMeta?.hidden) return null;
                  const Icon = meta.icon;
                  const active = !isChatOpen && !isSettingsOpen && activeArtModule === modId;
                  return (
                    <AccessibleTooltip
                      key={modId}
                      title={customMeta?.label || meta.label}
                      content={meta.description}
                      side="right"
                    >
                      <button
                        type="button"
                        draggable
                        onDragStart={(e) => {
                          setDragModId(modId);
                          e.dataTransfer.setData('text/plain', modId);
                          e.dataTransfer.effectAllowed = 'move';
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          if (dropModId !== modId) setDropModId(modId);
                        }}
                        onDragLeave={() => {
                          if (dropModId === modId) setDropModId(null);
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          const src = (dragModId || e.dataTransfer.getData('text/plain')) as ArtModuleId;
                          if (src && src !== modId) {
                            customization?.reorderGroup('sidebar_modules', rawEnabledModules, src, modId);
                          }
                          setDragModId(null);
                          setDropModId(null);
                        }}
                        onDragEnd={() => {
                          setDragModId(null);
                          setDropModId(null);
                        }}
                        onClick={() => {
                          onSelectArtModule(modId);
                          onNavigate('inicio');
                          onCloseMobile();
                        }}
                        onContextMenu={(e) =>
                          openModuleContextMenu(e, modId, customMeta?.label || meta.label)
                        }
                        aria-label={customMeta?.label || meta.label}
                        data-custom-id={`sb_mod:${modId}`}
                        data-custom-label={meta.label}
                        data-custom-icon="sparkles"
                        style={customMeta?.style}
                        className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 text-[13px] rounded-lg transition-colors whitespace-nowrap ${
                          dropModId === modId && dragModId !== modId ? 'ring-1 ring-[var(--cg-accent)]' : ''
                        } ${
                          active
                            ? 'bg-[#1E2430] text-[#F8FAFC] font-semibold border border-[#2D3545]'
                            : 'text-[#9CA3AF] hover:text-white hover:bg-white/[0.04] border border-transparent'
                        }`}
                      >
                      {customMeta?.override?.icon ? (
                        <DynamicIcon
                          name={customMeta.override.icon}
                          className="w-4 h-4 shrink-0"
                          style={active ? { color: meta.accentColor } : undefined}
                        />
                      ) : (
                        <Icon
                          className="w-4 h-4 shrink-0"
                          style={active ? { color: meta.accentColor } : undefined}
                        />
                      )}
                      <span className="cg-legend truncate">{customMeta?.label || meta.label}</span>
                    </button>
                    </AccessibleTooltip>
                  );
                })}
              </div>
            </div>

            {/* Navegação contextual do módulo ativo */}
            <div className="pt-2 border-t border-[#242A35] space-y-1.5">
              <div className="px-1.5 text-[11px] font-medium text-[#64748B]">
                {activeModMeta.label}
              </div>

              {activeArtModule === 'visual' && (
                <nav aria-label="Ferramentas de Visual" className="space-y-0.5">
                  {VISUAL_NAV.map(({ id, label, icon: Icon }) => {
                    const cMeta = customization?.getElementMeta(`sb_vis:${id}`, { label });
                    if (cMeta?.hidden) return null;
                    const active = !isChatOpen && !isSettingsOpen && visualTool === id;
                    const count =
                      id === 'galeria' ? galleryData?.items.length || 0 : 0;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          onNavigate('inicio');
                          onSelectVisualTool(id);
                          onCloseMobile();
                        }}
                        onContextMenu={(e) =>
                          openShortcutContextMenu(e, {
                            customId: `sb_vis:${id}`,
                            defaultLabel: label,
                            defaultIcon: 'palette',
                          })
                        }
                        aria-label={cMeta?.ariaTitle || label}
                        title={cMeta?.ariaTitle || label}
                        data-custom-id={`sb_vis:${id}`}
                        data-custom-label={label}
                        data-custom-icon="palette"
                        style={cMeta?.style}
                        className={`w-full flex items-center gap-2 px-2.5 py-1.5 text-xs rounded-md transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-[#1E293B] text-[#93C5FD] font-medium'
                            : 'text-[#94A3B8] hover:text-white hover:bg-white/[0.03]'
                        }`}
                      >
                        {cMeta?.override?.icon ? (
                          <DynamicIcon name={cMeta.override.icon} className="w-3.5 h-3.5 shrink-0 opacity-80" />
                        ) : (
                          <Icon className="w-3.5 h-3.5 shrink-0 opacity-80" />
                        )}
                        <span className="cg-legend truncate">{cMeta?.label || label}</span>
                        {count > 0 && (
                          <span className="ml-auto font-mono text-[10px] tabular-nums opacity-65">
                            {count}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </nav>
              )}

              {activeArtModule === 'literario' && (
                <div className="space-y-2">
                  <nav aria-label="Ferramentas Literárias" className="space-y-0.5">
                    {LITERARY_NAV.map(({ id, label, icon: Icon }) => {
                      const cMeta = customization?.getElementMeta(`sb_lit:${id}`, { label });
                      if (cMeta?.hidden) return null;
                      const active = !isChatOpen && !isSettingsOpen && literaryTool === id;
                      const count = id === 'biblioteca' ? libraryData?.books.length || 0 : 0;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => {
                            onNavigate('inicio');
                            onSelectLiteraryTool(id);
                            if (id === 'biblioteca') onSelectBook?.(null);
                            onCloseMobile();
                          }}
                          onContextMenu={(e) =>
                            openShortcutContextMenu(e, {
                              customId: `sb_lit:${id}`,
                              defaultLabel: label,
                              defaultIcon: 'book-open',
                            })
                          }
                          aria-label={cMeta?.ariaTitle || label}
                          title={cMeta?.ariaTitle || label}
                          data-custom-id={`sb_lit:${id}`}
                          data-custom-label={label}
                          data-custom-icon="book-open"
                          style={cMeta?.style}
                          className={`w-full flex items-center gap-2 px-2.5 py-1.5 text-xs rounded-md transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-[#1E293B] text-[#93C5FD] font-medium'
                              : 'text-[#94A3B8] hover:text-white hover:bg-white/[0.03]'
                          }`}
                        >
                          {cMeta?.override?.icon ? (
                            <DynamicIcon name={cMeta.override.icon} className="w-3.5 h-3.5 shrink-0 opacity-80" />
                          ) : (
                            <Icon className="w-3.5 h-3.5 shrink-0 opacity-80" />
                          )}
                          <span className="cg-legend truncate">{cMeta?.label || label}</span>
                          {count > 0 && (
                            <span className="ml-auto font-mono text-[10px] tabular-nums opacity-65">
                              {count}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </nav>

                  {literaryTool === 'biblioteca' && libraryData && libraryData.books.length > 0 && (
                    <div className="space-y-0.5 pt-1 border-t border-[#242A35]/60">
                      <div className="px-2 text-[10px] font-medium text-[#64748B]">Estante</div>
                      {libraryData.books.slice(0, 6).map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => {
                            onNavigate('inicio');
                            onSelectLiteraryTool('biblioteca');
                            onSelectBook?.(b.id);
                            onCloseMobile();
                          }}
                          title={b.title}
                          aria-label={b.title}
                          className={`w-full flex items-center gap-2 px-2 py-1 text-xs rounded text-left ${
                            activeBookId === b.id
                              ? 'bg-[#1E293B] text-[#93C5FD] font-medium'
                              : 'text-[#94A3B8] hover:text-white'
                          }`}
                        >
                          <BookOpen className="w-3 h-3 shrink-0 opacity-65" />
                          <span className="truncate">{b.title}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {activeArtModule === 'musico' && (
                <nav aria-label="Ferramentas de Músico" className="space-y-0.5">
                  {MUSIC_NAV.map(({ id, label, icon: Icon }) => {
                    const cMeta = customization?.getElementMeta(`sb_mus:${id}`, { label });
                    if (cMeta?.hidden) return null;
                    const active = !isChatOpen && !isSettingsOpen && musicTool === id;
                    const count =
                      id === 'albuns'
                        ? musicData?.albums.length || 0
                        : id === 'sfx_pasta'
                        ? musicData?.sfxItems.length || 0
                        : 0;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          onNavigate('inicio');
                          onSelectMusicTool(id);
                          onCloseMobile();
                        }}
                        onContextMenu={(e) =>
                          openShortcutContextMenu(e, {
                            customId: `sb_mus:${id}`,
                            defaultLabel: label,
                            defaultIcon: 'music',
                          })
                        }
                        aria-label={cMeta?.ariaTitle || label}
                        title={cMeta?.ariaTitle || label}
                        data-custom-id={`sb_mus:${id}`}
                        data-custom-label={label}
                        data-custom-icon="music"
                        style={cMeta?.style}
                        className={`w-full flex items-center gap-2 px-2.5 py-1.5 text-xs rounded-md transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-[#1E293B] text-[#93C5FD] font-medium'
                            : 'text-[#94A3B8] hover:text-white hover:bg-white/[0.03]'
                        }`}
                      >
                        {cMeta?.override?.icon ? (
                          <DynamicIcon name={cMeta.override.icon} className="w-3.5 h-3.5 shrink-0 opacity-80" />
                        ) : (
                          <Icon className="w-3.5 h-3.5 shrink-0 opacity-80" />
                        )}
                        <span className="cg-legend truncate">{cMeta?.label || label}</span>
                        {count > 0 && (
                          <span className="ml-auto font-mono text-[10px] tabular-nums opacity-65">
                            {count}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </nav>
              )}

              {activeArtModule === 'cinematico' && (
                <div className="space-y-1 text-xs">
                  <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-md bg-[#1E293B] text-[#93C5FD] font-medium">
                    <Clapperboard className="w-3.5 h-3.5 shrink-0" />
                    <span className="cg-legend truncate">Estúdio de Vídeo & VFX</span>
                  </div>
                  {studioData?.projects.slice(0, 5).map((pr) => (
                    <div
                      key={pr.id}
                      className="flex items-center justify-between px-2.5 py-1 text-[#94A3B8]"
                    >
                      <span className="truncate">{pr.name}</span>
                      <span className="font-mono text-[10px] opacity-65">
                        {pr.filmClips.length}c
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {activeArtModule === 'casual' && (
                <nav aria-label="Jogos Casuais" className="space-y-0.5">
                  {CASUAL_NAV.map(({ id, label, icon: Icon }) => {
                    const cMeta = customization?.getElementMeta(`sb_cas:${id}`, { label });
                    if (cMeta?.hidden) return null;
                    const active = !isChatOpen && !isSettingsOpen && activeCasualGame === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          onNavigate('inicio');
                          onSelectCasualGame(id);
                          onCloseMobile();
                        }}
                        onContextMenu={(e) =>
                          openShortcutContextMenu(e, {
                            customId: `sb_cas:${id}`,
                            defaultLabel: label,
                            defaultIcon: 'gamepad-2',
                          })
                        }
                        aria-label={cMeta?.ariaTitle || label}
                        title={cMeta?.ariaTitle || label}
                        data-custom-id={`sb_cas:${id}`}
                        data-custom-label={label}
                        data-custom-icon="gamepad-2"
                        style={cMeta?.style}
                        className={`w-full flex items-center gap-2 px-2.5 py-1.5 text-xs rounded-md transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-[#1E293B] text-[#93C5FD] font-medium'
                            : 'text-[#94A3B8] hover:text-white hover:bg-white/[0.03]'
                        }`}
                      >
                        {cMeta?.override?.icon ? (
                          <DynamicIcon name={cMeta.override.icon} className="w-3.5 h-3.5 shrink-0 opacity-80" />
                        ) : (
                          <Icon className="w-3.5 h-3.5 shrink-0 opacity-80" />
                        )}
                        <span className="cg-legend truncate">{cMeta?.label || label}</span>
                      </button>
                    );
                  })}
                </nav>
              )}

              {activeArtModule === 'pontual' && (
                <div className="space-y-2">
                  <nav aria-label="Seções de Pontual" className="space-y-0.5">
                    {CALENDAR_NAV.map(({ id, icon: Icon }) => {
                      const label = CALENDAR_SECTION_LABELS[id];
                      const cMeta = customization?.getElementMeta(`sb_cal:${id}`, { label });
                      if (cMeta?.hidden) return null;
                      const isEstudosMatch =
                        id === 'cal_estudos' &&
                        (calendarSection === 'cal_estudos' ||
                          calendarSection === 'cal_horarios' ||
                          calendarSection === 'cal_professores');
                      const active =
                        !isChatOpen &&
                        !isSettingsOpen &&
                        (calendarSection === id || isEstudosMatch);
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => {
                            onNavigate('inicio');
                            onNavigateCalendar?.(id);
                            onCloseMobile();
                          }}
                          onContextMenu={(e) =>
                            openShortcutContextMenu(e, {
                              customId: `sb_cal:${id}`,
                              defaultLabel: label,
                              defaultIcon: 'calendar',
                            })
                          }
                          aria-label={cMeta?.ariaTitle || label}
                          title={cMeta?.ariaTitle || label}
                          data-custom-id={`sb_cal:${id}`}
                          data-custom-label={label}
                          data-custom-icon="calendar"
                          style={cMeta?.style}
                          className={`w-full flex items-center gap-2 px-2.5 py-1.5 text-xs rounded-md transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-[#1E293B] text-[#93C5FD] font-medium'
                              : 'text-[#94A3B8] hover:text-white hover:bg-white/[0.03]'
                          }`}
                        >
                          {cMeta?.override?.icon ? (
                            <DynamicIcon name={cMeta.override.icon} className="w-3.5 h-3.5 shrink-0 opacity-80" />
                          ) : (
                            <Icon className="w-3.5 h-3.5 shrink-0 opacity-80" />
                          )}
                          <span className="cg-legend truncate">{cMeta?.label || label}</span>
                        </button>
                      );
                    })}
                  </nav>

                  {calendarData && calendarData.professors.length > 0 && (
                    <div className="pt-1 border-t border-[#242A35] space-y-0.5">
                      <div className="px-2 text-[10px] font-medium text-[#64748B]">
                        Professores
                      </div>
                      {calendarData.professors.slice(0, 4).map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            onNavigate('inicio');
                            onSelectProfessor?.(p.id);
                            onCloseMobile();
                          }}
                          className={`w-full flex items-center gap-2 px-2 py-1 text-xs rounded text-left ${
                            activeProfessorId === p.id
                              ? 'bg-[#1E293B] text-[#93C5FD]'
                              : 'text-[#94A3B8] hover:text-white'
                          }`}
                        >
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: p.avatarColor }}
                          />
                          <span className="truncate">{p.name}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {calendarData && calendarData.studyDocs.length > 0 && (
                    <div className="pt-1 border-t border-[#242A35] space-y-0.5">
                      <div className="px-2 text-[10px] font-medium text-[#64748B]">
                        Materiais
                      </div>
                      {calendarData.studyDocs.slice(0, 4).map((doc) => (
                        <button
                          key={doc.id}
                          type="button"
                          onClick={() => {
                            onNavigate('inicio');
                            onSelectStudyDoc?.(doc.id);
                            onCloseMobile();
                          }}
                          className={`w-full flex items-center gap-2 px-2 py-1 text-xs rounded text-left ${
                            activeStudyDocId === doc.id
                              ? 'bg-[#1E293B] text-[#93C5FD]'
                              : 'text-[#94A3B8] hover:text-white'
                          }`}
                        >
                          <BookOpen className="w-3 h-3 shrink-0 opacity-65" />
                          <span className="truncate">{doc.title}</span>
                          {doc.pinned && <Pin className="w-2.5 h-2.5 ml-auto opacity-50" />}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        )}

        {/* Chat Global fixo */}
        {settings.modules.chat !== false && (() => {
          const chatMeta = customization?.getElementMeta('sb:chat', {
            label: 'Chat Global',
            icon: 'message-circle',
          });
          if (chatMeta?.hidden) return null;
          return (
            <div className="pt-2 border-t border-[#242A35]">
              <AccessibleTooltip
                content="Conversar em tempo real, compartilhar obras e convidar para jogos"
                side="right"
              >
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('chat');
                    onCloseMobile();
                  }}
                  onContextMenu={(e) =>
                    openShortcutContextMenu(e, {
                      customId: 'sb:chat',
                      defaultLabel: 'Chat Global',
                      defaultIcon: 'message-circle',
                    })
                  }
                  aria-current={isChatOpen ? 'page' : undefined}
                  aria-label={chatMeta?.label || 'Chat Global'}
                  data-custom-id="sb:chat"
                  data-custom-label="Chat Global"
                  data-custom-icon="message-circle"
                  style={chatMeta?.style}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-[13px] rounded-lg transition-colors whitespace-nowrap ${
                    isChatOpen
                      ? 'bg-[var(--cg-accent-soft)] text-[var(--cg-ink)] font-semibold border border-[var(--cg-accent)]/40'
                      : 'text-[#CBD5E1] hover:text-white hover:bg-white/[0.04] border border-transparent'
                  }`}
                >
                  {chatMeta?.override?.icon ? (
                    <DynamicIcon
                      name={chatMeta.override.icon}
                      className={`w-4 h-4 shrink-0 ${
                        isChatOpen ? 'text-[var(--cg-accent-text)]' : 'opacity-80'
                      }`}
                    />
                  ) : (
                    <MessageCircle
                      className={`w-4 h-4 shrink-0 ${
                        isChatOpen ? 'text-[var(--cg-accent-text)]' : 'opacity-80'
                      }`}
                    />
                  )}
                  <span className="cg-legend truncate">{chatMeta?.label || 'Chat Global'}</span>
                </button>
              </AccessibleTooltip>
            </div>
          );
        })()}
      </div>

      {/* Rodapé compacto: Configurações, Cofre, Som, Drive, Pasta Local, Backup JSON */}
      <div className="px-2.5 py-2 border-t border-[var(--border-subtle)] flex items-center justify-between gap-1">
        <div className="flex items-center gap-0.5 flex-wrap">
          <AccessibleTooltip content={getSectionLabel(settings, 'configuracoes')} side="top">
            <button
              type="button"
              onClick={() => {
                onOpenSettings();
                onCloseMobile();
              }}
              aria-label={getSectionLabel(settings, 'configuracoes')}
              className={`p-2 rounded-lg transition-colors ${
                isSettingsOpen
                  ? 'bg-[var(--bg-surface-elevated)] text-[var(--accent-primary)] border border-[var(--border-subtle)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/[0.05] border border-transparent'
              }`}
            >
              <DynamicIcon
                name={settings.icons.sections.configuracoes || 'sliders'}
                className="w-[18px] h-[18px]"
              />
            </button>
          </AccessibleTooltip>

          {onOpenCrossSpace && (
            <AccessibleTooltip content="Seletor Unificado de Ativos (Cofre)" side="top">
              <button
                type="button"
                onClick={() => {
                  onOpenCrossSpace();
                  onCloseMobile();
                }}
                aria-label="Abrir Cofre Cross-Space"
                className="p-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/[0.05] border border-transparent transition-colors"
              >
                <Layers className="w-[18px] h-[18px] text-[var(--accent-primary)]" strokeWidth={1.75} />
              </button>
            </AccessibleTooltip>
          )}

          {onToggleUiSound && (
            <AccessibleTooltip
              content={uiSoundOn ? 'Desativar micro-sons táteis de UI' : 'Ativar micro-sons táteis de UI'}
              side="top"
            >
              <button
                type="button"
                onClick={onToggleUiSound}
                aria-label="Alternar micro-sons de interface"
                aria-pressed={uiSoundOn}
                className="p-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/[0.05] border border-transparent transition-colors"
              >
                {uiSoundOn ? (
                  <Volume2 className="w-[18px] h-[18px] text-[var(--accent-primary)]" strokeWidth={1.75} />
                ) : (
                  <VolumeX className="w-[18px] h-[18px] opacity-60" strokeWidth={1.75} />
                )}
              </button>
            </AccessibleTooltip>
          )}

          {onOpenDrive && (
            <AccessibleTooltip
              content={
                driveStatus?.connected
                  ? 'Google Drive (O-DIRÃ Vault) — conectado'
                  : driveStatus?.needsReauth
                    ? 'Google Drive — reconectar permissão'
                    : 'Conectar Google Drive (O-DIRÃ Vault)'
              }
              side="top"
            >
              <button
                type="button"
                onClick={() => {
                  onOpenDrive();
                  onCloseMobile();
                }}
                aria-label="Google Drive"
                className="relative p-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/[0.05] border border-transparent transition-colors"
              >
                <Cloud
                  className={`w-[18px] h-[18px] ${
                    driveStatus?.connected
                      ? 'text-emerald-400'
                      : driveStatus?.needsReauth
                        ? 'text-amber-400'
                        : ''
                  }`}
                  strokeWidth={1.75}
                />
                {driveStatus?.hasPending && (
                  <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-amber-400" />
                )}
              </button>
            </AccessibleTooltip>
          )}

          {localFolderStatus.supported && (
            <AccessibleTooltip
              content={
                localFolderStatus.hasHandle
                  ? `Pasta Local: ${localFolderStatus.folderName || 'conectada'}`
                  : 'Vincular Pasta Local no PC'
              }
              side="top"
            >
              <button
                type="button"
                onClick={() => onPickLocalFolder(!localFolderStatus.hasHandle)}
                aria-label="Pasta Local no PC"
                className="p-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/[0.05] border border-transparent transition-colors"
              >
                {localFolderStatus.hasHandle && localFolderStatus.permission === 'granted' ? (
                  <FolderCheck className="w-[18px] h-[18px] text-emerald-400" strokeWidth={1.75} />
                ) : (
                  <HardDrive className="w-[18px] h-[18px]" strokeWidth={1.75} />
                )}
              </button>
            </AccessibleTooltip>
          )}
        </div>

        {settings.chrome.showBackupButton && (
          <AccessibleTooltip content="Exportar backup completo (.json)" side="top">
            <button
              type="button"
              onClick={onExportJson}
              aria-label="Exportar backup local em JSON"
              className="p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] rounded-lg hover:bg-white/[0.05] transition-colors shrink-0"
            >
              <Download className="w-[18px] h-[18px]" strokeWidth={1.75} />
            </button>
          </AccessibleTooltip>
        )}
      </div>
    </aside>
  );

  const collapsedRailContent = (
    <aside
      onContextMenu={openSidebarBgMenu}
      className={`w-[60px] flex flex-col items-center h-full bg-[#141820] ${
        isRightSide ? 'border-l' : 'border-r'
      } border-[#242A35] select-none py-3 gap-2`}
    >
      {/* Topo: Logo + Expandir */}
      <div className="flex flex-col items-center gap-1.5 pb-2 border-b border-[#242A35] w-full px-1.5">
        <AccessibleTooltip
          content={`${settings.identity.brandName || 'O-Dirã'} — Ir ao início`}
          side={isRightSide ? 'left' : 'right'}
        >
          <button
            type="button"
            onClick={() => {
              onNavigate('inicio');
              if (activeArtModule === 'visual') onSelectVisualTool('inicio');
            }}
            aria-label={settings.identity.brandName || 'O-Dirã'}
            className="w-9 h-9 rounded-lg flex items-center justify-center bg-white/[0.04] hover:bg-white/[0.09] transition-colors"
          >
            <DynamicIcon
              name={settings.identity.brandIcon || 'compass'}
              className="w-4 h-4 text-[var(--cg-accent-text)]"
            />
          </button>
        </AccessibleTooltip>

        {onToggleCollapse && (
          <AccessibleTooltip
            content="Expandir barra lateral"
            shortcut="Ctrl+\"
            side={isRightSide ? 'left' : 'right'}
          >
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Expandir barra lateral"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[#94A3B8] hover:text-white hover:bg-white/[0.06] transition-colors"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          </AccessibleTooltip>
        )}
      </div>

      {/* Ícone do Espaço Ativo */}
      {activeUniverse && (
        <div className="pb-2 border-b border-[#242A35] w-full flex justify-center px-1.5">
          <AccessibleTooltip
            content={`Espaço: ${activeUniverse.name} (clique para expandir)`}
            side={isRightSide ? 'left' : 'right'}
          >
            <button
              type="button"
              onClick={() => {
                if (onToggleCollapse) onToggleCollapse();
                setUniverseMenuOpen(true);
              }}
              aria-label={`Espaço ativo: ${activeUniverse.name}`}
              className="w-9 h-9 rounded-lg flex items-center justify-center border border-white/10 bg-white/[0.03] hover:bg-white/[0.08] transition-colors"
            >
              <DynamicIcon name={activeSpaceIcon} className="w-4 h-4 text-[#E2E8F0]" />
            </button>
          </AccessibleTooltip>
        </div>
      )}

      {/* Módulos do Espaço */}
      <div className="flex-1 min-h-0 overflow-y-auto w-full flex flex-col items-center gap-1 px-1.5 py-1">
        {enabledModules.map((modId) => {
          const meta = getArtModuleMeta(modId);
          const ModIcon = meta.icon;
          const isActive = activeSection === 'inicio' && activeArtModule === modId;
          return (
            <AccessibleTooltip
              key={modId}
              content={meta.label}
              side={isRightSide ? 'left' : 'right'}
            >
              <button
                type="button"
                onClick={() => {
                  onNavigate('inicio');
                  onSelectArtModule(modId);
                }}
                aria-label={meta.label}
                className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors ${
                  isActive
                    ? 'bg-[var(--cg-accent)]/20 text-[var(--cg-accent-text)] border border-[var(--cg-accent)]/40'
                    : 'text-[#9CA3AF] hover:text-white hover:bg-white/[0.06]'
                }`}
              >
                <ModIcon className="w-4 h-4" />
              </button>
            </AccessibleTooltip>
          );
        })}
      </div>

      {/* Rodapé: Chat, Cofre, Som, Drive, Backup, Configurações */}
      <div className="pt-2 border-t border-[var(--border-subtle)] w-full flex flex-col items-center gap-1 px-1.5">
        <AccessibleTooltip content="Chat Global" side={isRightSide ? 'left' : 'right'}>
          <button
            type="button"
            onClick={() => onNavigate('chat')}
            aria-label="Chat Global"
            className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors ${
              isChatOpen
                ? 'bg-[var(--accent-primary)]/20 text-[var(--accent-primary)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/[0.06]'
            }`}
          >
            <MessageCircle className="w-[18px] h-[18px]" strokeWidth={1.75} />
          </button>
        </AccessibleTooltip>

        {onOpenCrossSpace && (
          <AccessibleTooltip
            content="Seletor Unificado de Ativos (Cofre)"
            side={isRightSide ? 'left' : 'right'}
          >
            <button
              type="button"
              onClick={onOpenCrossSpace}
              aria-label="Abrir Cofre Cross-Space"
              className="w-9 h-9 rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/[0.06] transition-colors"
            >
              <Layers className="w-[18px] h-[18px] text-[var(--accent-primary)]" strokeWidth={1.75} />
            </button>
          </AccessibleTooltip>
        )}

        {onToggleUiSound && (
          <AccessibleTooltip
            content={uiSoundOn ? 'Desativar micro-sons táteis de UI' : 'Ativar micro-sons táteis de UI'}
            side={isRightSide ? 'left' : 'right'}
          >
            <button
              type="button"
              onClick={onToggleUiSound}
              aria-label="Alternar micro-sons de interface"
              aria-pressed={uiSoundOn}
              className="w-9 h-9 rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/[0.06] transition-colors"
            >
              {uiSoundOn ? (
                <Volume2 className="w-[18px] h-[18px] text-[var(--accent-primary)]" strokeWidth={1.75} />
              ) : (
                <VolumeX className="w-[18px] h-[18px] opacity-60" strokeWidth={1.75} />
              )}
            </button>
          </AccessibleTooltip>
        )}

        {onOpenDrive && (
          <AccessibleTooltip
            content={
              driveStatus?.connected
                ? driveStatus.syncing
                  ? 'Sincronizando Cofre Drive...'
                  : 'Cofre Google Drive conectado'
                : 'Conectar Cofre Google Drive'
            }
            side={isRightSide ? 'left' : 'right'}
          >
            <button
              type="button"
              onClick={onOpenDrive}
              aria-label="Cofre Google Drive"
              className="w-9 h-9 rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/[0.06] transition-colors relative"
            >
              <Cloud
                className={`w-[18px] h-[18px] ${
                  driveStatus?.connected ? 'text-emerald-400' : 'text-[var(--text-secondary)]'
                }`}
                strokeWidth={1.75}
              />
              {driveStatus?.hasPending && (
                <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-amber-400" />
              )}
            </button>
          </AccessibleTooltip>
        )}

        {settings.chrome.showBackupButton && (
          <AccessibleTooltip
            content="Exportar backup completo (.json)"
            side={isRightSide ? 'left' : 'right'}
          >
            <button
              type="button"
              onClick={onExportJson}
              aria-label="Exportar backup local em JSON"
              className="w-9 h-9 rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/[0.06] transition-colors"
            >
              <Download className="w-[18px] h-[18px]" strokeWidth={1.75} />
            </button>
          </AccessibleTooltip>
        )}

        <AccessibleTooltip content="Configurações" side={isRightSide ? 'left' : 'right'}>
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Configurações"
            className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors ${
              isSettingsOpen
                ? 'bg-[var(--accent-primary)]/20 text-[var(--accent-primary)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/[0.06]'
            }`}
          >
            <SlidersHorizontal className="w-[18px] h-[18px]" strokeWidth={1.75} />
          </button>
        </AccessibleTooltip>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden md:block shrink-0 h-full transition-all duration-200">
        {collapsed ? collapsedRailContent : sidebarContent}
      </div>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 md:hidden flex bg-black/55 backdrop-blur-[2px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onCloseMobile();
          }}
        >
          <div className="h-full shadow-2xl max-w-[86vw]">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
