import { useMemo, useState, type CSSProperties, type DragEvent } from 'react';
import {
  AudioLines,
  Book,
  BookOpen,
  Box,
  Calendar,
  Camera,
  Check,
  CheckSquare,
  ChevronDown,
  CircleDot,
  Cloud,
  Compass,
  Copy,
  Crown,
  Disc,
  Eye,
  FileText,
  Film,
  Flame,
  Folder,
  FolderCheck,
  Gamepad,
  GitBranch,
  Globe,
  Grid2x2,
  GripVertical,
  HardDrive,
  Hash,
  Heart,
  Home,
  Image as ImageIcon,
  Layers,
  MessageCircle,
  Move,
  Music,
  PanelLeftClose,
  PanelLeftOpen,
  PenLine,
  Pencil,
  Plus,
  Search,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  User,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import {
  CALENDAR_SECTION_LABELS,
  type ActiveSection,
  type AppSettings,
  type ArtModuleId,
  type CalendarSection,
  type CasualGameId,
  type GalleryWorkspaceData,
  type LibraryWorkspaceData,
  type LiterarySubTool,
  type MusicSubTool,
  type MusicWorkspaceData,
  type StudioTab,
  type StudioWorkspaceData,
  type Universe,
  type VisualSubTool,
} from '../types/vault';
import {
  ART_MODULES,
  getArtModuleMeta,
  getModuleAccentCss,
  getUniverseModules,
  resolveAutoSpaceIcon,
} from '../data/workspaceFormats';
import { getSectionLabel } from '../data/settingsDefaults';
import type { LocalFolderStatus } from '../store/localFolderDb';
import { DynamicIcon } from './IconRegistry';
import { useContextMenu, type ContextMenuEntry } from './ContextMenu';
import { useCustomization } from './CustomizationProvider';
import { AccessibleTooltip } from './ui';
import { playUiSound } from '../services/uiSoundService';

interface SidebarProps {
  universes: Universe[];
  activeUniverse: Universe | null;
  activeSection: ActiveSection;
  activeArtModule: ArtModuleId;
  showingBase?: boolean;
  mobileOpen: boolean;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  settings: AppSettings;
  onCloseMobile: () => void;
  onGoHome: () => void;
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
  onSelectCinematicTab?: (tab: StudioTab) => void;
  galleryData?: GalleryWorkspaceData;
  activeCasualGame: CasualGameId | null;
  casualShowHub?: boolean;
  onSelectCasualHub?: () => void;
  onSelectCasualGame: (gameId: CasualGameId | null) => void;
  calendarSection?: CalendarSection;
  onNavigateCalendar?: (section: CalendarSection) => void;
}

const VISUAL_NAV: Array<{ id: VisualSubTool; label: string; icon: typeof Home }> = [
  { id: 'inicio', label: 'Início', icon: Home },
  { id: 'galeria', label: 'Galeria', icon: ImageIcon },
  { id: 'moodboard', label: 'MoodBoard', icon: Grid2x2 },
  { id: 'novo', label: 'Novo', icon: PenLine },
  { id: 'edicao', label: 'Edição', icon: SlidersHorizontal },
  { id: '3d', label: '3D', icon: Box },
];

const LITERARY_NAV: Array<{ id: LiterarySubTool; label: string; icon: typeof BookOpen }> = [
  { id: 'inicio', label: 'Início', icon: Home },
  { id: 'biblioteca', label: 'Biblioteca', icon: Book },
  { id: 'documentos', label: 'Documentos & Livros', icon: FileText },
  { id: 'mapa_mental', label: 'Mapa Mental', icon: GitBranch },
  { id: 'worldbuilding', label: 'WorldBuilding', icon: Globe },
  { id: 'personagens', label: 'Personagens', icon: User },
];

const MUSIC_NAV: Array<{ id: MusicSubTool; label: string; icon: typeof Music }> = [
  { id: 'inicio', label: 'Início', icon: Home },
  { id: 'estudio', label: 'Estúdio', icon: AudioLines },
  { id: 'albuns', label: 'Vitrola & Vinis', icon: Disc },
  { id: 'banco_sfx', label: 'Banco de SFX Online', icon: Volume2 },
  { id: 'sfx_pasta', label: 'Pastas de SFX', icon: Folder },
];

const CINEMATIC_NAV: Array<{
  id: Extract<StudioTab, 'inicio' | 'film' | 'sound'>;
  label: string;
  icon: typeof Film;
}> = [
  { id: 'inicio', label: 'Início', icon: Home },
  { id: 'film', label: 'Vídeo & VFX', icon: Film },
  { id: 'sound', label: 'Áudio', icon: AudioLines },
];

const CASUAL_NAV: Array<{ id: CasualGameId; label: string; icon: typeof Gamepad }> = [
  { id: 'arkanyamon', label: 'Arkanyamon', icon: Sparkles },
  { id: 'fogo_agua', label: 'SharkLava e BoyGirl', icon: Flame },
  { id: 'vizinho', label: 'Três Batidinhas Na Porta', icon: Eye },
  { id: 'pocket_monsters', label: 'Poké Sabor', icon: Compass },
  { id: 'xadrez', label: 'Xadrez', icon: Crown },
  { id: 'snake', label: 'Lúcia, A Cobra', icon: Gamepad },
  { id: 'dino', label: 'Jurassir: Projeto Verão', icon: Zap },
  { id: 'velha', label: 'Asilo', icon: Hash },
  { id: 'memoria', label: 'Alzheimer', icon: Grid2x2 },
  { id: 'fnaf1', label: 'PHP Extreme', icon: Camera },
  { id: 'campo_minado', label: 'Menção Honrosa', icon: CircleDot },
  { id: 'fnf', label: 'Five Night Fucking Slá', icon: Music },
  { id: 'soul_battle', label: 'Conto de Baixo', icon: Heart },
];

const CALENDAR_NAV: Array<{ id: CalendarSection; icon: typeof Calendar }> = [
  { id: 'cal_inicio', icon: Home },
  { id: 'cal_agenda', icon: Calendar },
  { id: 'cal_tarefas', icon: CheckSquare },
  { id: 'cal_estudos', icon: BookOpen },
];

export function Sidebar({
  universes,
  activeUniverse,
  activeSection,
  activeArtModule,
  showingBase = false,
  mobileOpen,
  collapsed = false,
  onToggleCollapse,
  settings,
  onCloseMobile,
  onGoHome,
  onSwitchUniverse,
  onOpenNewUniverse,
  onRenameUniverse,
  onDuplicateUniverse,
  onDeleteUniverse,
  onSelectArtModule,
  onToggleSpaceModule,
  onNavigate,
  onOpenSearch,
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
  onSelectCinematicTab,
  galleryData,
  activeCasualGame,
  casualShowHub = false,
  onSelectCasualHub,
  onSelectCasualGame,
  calendarSection = 'cal_inicio',
  onNavigateCalendar,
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
  const hasInicioModule = Boolean(activeUniverse && rawEnabledModules.includes('base'));
  const homeShortcutTooltip = hasInicioModule
    ? 'Ir para o Início deste espaço'
    : 'Ir para a Base (criar ou gerenciar espaços)';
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
        icon: <Settings className="w-3.5 h-3.5" />,
        onSelect: onOpenSettings,
      },
    ];
    openMenu(e, entries, settings.identity.brandName || 'O-Dirã');
  };

  const sidebarContent = (
    <aside
      onContextMenu={openSidebarBgMenu}
      style={{ width: `${sidebarWidth}px` }}
      className={`flex flex-col h-full bg-[var(--cg-sidebar)] text-[var(--text-primary)] ${
        isRightSide ? 'border-l' : 'border-r'
      } border-[var(--border-subtle)] select-none`}
    >
      {/* Topo: Marca + Seletor de Espaço */}
      <div className="px-3.5 pt-3.5 pb-2.5 border-b border-[var(--border-subtle)] space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <AccessibleTooltip content={homeShortcutTooltip} side="right">
            <button
              type="button"
              onClick={() => {
                onGoHome();
                onCloseMobile();
              }}
              onContextMenu={(e) =>
                openShortcutContextMenu(e, {
                  customId: 'sb:brand',
                  defaultLabel: settings.identity.brandName || 'O-Dirã',
                  defaultIcon: settings.identity.brandIcon || 'compass',
                })
              }
              aria-label={`${settings.identity.brandName || 'O-Dirã'} — ${homeShortcutTooltip}`}
              data-custom-id="sb:brand"
              data-custom-label={settings.identity.brandName || 'O-Dirã'}
              data-custom-icon={settings.identity.brandIcon || 'compass'}
              style={
                customization?.getElementMeta('sb:brand', {
                  label: settings.identity.brandName || 'O-Dirã',
                  icon: settings.identity.brandIcon || 'compass',
                }).style
              }
              className="flex items-center gap-2 min-w-0 text-left cursor-pointer group"
            >
              <DynamicIcon
                name={settings.identity.brandIcon || 'compass'}
                className="w-[18px] h-[18px] shrink-0 odira-brand-icon-anim"
              />
              <div className="min-w-0 cg-legend">
                <div className="font-editorial text-base font-semibold tracking-tight text-[var(--text-primary)] truncate leading-tight">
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
                  className="hidden md:inline-flex items-center justify-center w-7 h-7 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--hover-tint)] rounded-lg active:scale-[0.97] transition-all cursor-pointer"
                >
                  <PanelLeftClose className="w-4 h-4" />
                </button>
              </AccessibleTooltip>
            )}
            <AccessibleTooltip content="Fechar menu lateral" side="left">
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Fechar menu lateral"
                className="md:hidden min-w-[40px] min-h-[40px] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--hover-tint)] rounded-lg shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </AccessibleTooltip>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Botão de Chat Global (somente ícone; texto apenas no ARIA) à esquerda do seletor / Criar espaço */}
          {settings.modules.chat !== false && (() => {
            const chatMeta = customization?.getElementMeta('sb:chat', {
              label: 'Chat Global',
              icon: 'message-circle',
            });
            if (chatMeta?.hidden) return null;
            const chatLabel = chatMeta?.label || 'Chat Global';
            return (
              <AccessibleTooltip
                title={chatLabel}
                content="Conversar em tempo real, compartilhar obras e convidar para jogos"
                side={isRightSide ? 'left' : 'right'}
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
                  aria-label={chatLabel}
                  data-custom-id="sb:chat"
                  data-custom-label="Chat Global"
                  data-custom-icon="message-circle"
                  style={chatMeta?.style}
                  className={`w-[34px] h-[34px] shrink-0 flex items-center justify-center rounded-lg border transition-colors cursor-pointer active:scale-[0.97] ${
                    isChatOpen
                      ? 'bg-[var(--cg-accent-soft)] border-[var(--accent-primary)]/50 text-[var(--cg-accent-text)] shadow-xs'
                      : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--accent-primary)]/60 hover:bg-[var(--hover-tint)] shadow-[var(--surface-top-highlight)]'
                  }`}
                >
                  {chatMeta?.override?.icon ? (
                    <DynamicIcon
                      name={chatMeta.override.icon}
                      className="w-4 h-4 shrink-0"
                    />
                  ) : (
                    <MessageCircle className="w-4 h-4 shrink-0" />
                  )}
                </button>
              </AccessibleTooltip>
            );
          })()}

          <div className="relative flex-1 min-w-0">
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
                    <AccessibleTooltip
                      title={activeUnivMeta?.label || activeUniverse.name}
                      content="Trocar de espaço ou criar um novo espaço"
                      side={isRightSide ? 'left' : 'right'}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setUniverseMenuOpen((v) => !v);
                          setModulePickerOpen(false);
                        }}
                        onContextMenu={(e) =>
                          openUniverseContextMenu(e, activeUniverse, activeSpaceIcon)
                        }
                        aria-label={`Espaço ativo: ${activeUnivMeta?.label || activeUniverse.name}. Clique para trocar ou criar espaço`}
                        data-custom-id={`sb_univ:${activeUniverse.id}`}
                        data-custom-label={activeUniverse.name}
                        data-custom-icon={activeSpaceIcon}
                        style={activeUnivMeta?.style}
                        aria-expanded={universeMenuOpen}
                        className="w-full h-[34px] flex items-center justify-between gap-2 px-2.5 text-xs font-medium rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] shadow-[var(--surface-top-highlight)] hover:border-[var(--accent-primary)]/60 transition-colors cursor-pointer"
                      >
                        <span className="flex items-center gap-1.5 min-w-0">
                          <DynamicIcon
                            name={activeUnivMeta?.override?.icon || activeSpaceIcon}
                            className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0"
                          />
                          <span className="truncate">
                            {activeUnivMeta?.label || activeUniverse.name}
                          </span>
                        </span>
                        <ChevronDown className="w-3.5 h-3.5 text-[var(--text-secondary)] shrink-0" />
                      </button>
                    </AccessibleTooltip>
                  );
                })()}

              {universeMenuOpen && (
                <div className="absolute left-0 right-0 mt-1 z-30 bg-[var(--bg-surface-elevated)]/95 backdrop-blur-md border border-[var(--border-subtle)] rounded-xl shadow-[var(--shadow-elevated)] py-1 odira-popover-enter">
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
                            ? 'bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)] font-medium'
                            : 'text-[var(--text-primary)] hover:bg-[var(--hover-tint)]'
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
                  <div className="my-1 border-t border-[var(--border-subtle)]" />
                  <button
                    type="button"
                    onClick={() => {
                      setUniverseMenuOpen(false);
                      onOpenNewUniverse();
                    }}
                    className="w-full flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[var(--cg-accent-text)] hover:bg-[var(--hover-tint)] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Novo espaço
                  </button>
                </div>
              )}
            </>
            ) : (
              <AccessibleTooltip
                title="Criar espaço"
                content="Crie seu primeiro espaço combinando os módulos das artes que desejar"
                side={isRightSide ? 'left' : 'right'}
              >
                <button
                  type="button"
                  onClick={() => {
                    onOpenNewUniverse();
                    onCloseMobile();
                  }}
                  aria-label="Criar primeiro espaço"
                  className="w-full h-[34px] flex items-center justify-between gap-2 px-2.5 text-xs font-medium rounded-lg bg-[var(--bg-surface)] border border-dashed border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--cg-accent-text)] hover:border-[var(--accent-primary)] transition-colors cursor-pointer"
                >
                  <span className="truncate">Criar Espaço 1</span>
                  <Plus className="w-3.5 h-3.5 shrink-0" />
                </button>
              </AccessibleTooltip>
            )}
          </div>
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
                className="w-full h-[34px] flex items-center justify-between gap-2 px-2.5 text-xs text-[var(--text-secondary)] bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg hover:text-[var(--text-primary)] hover:border-[var(--accent-primary)]/50 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-1.5">
                  <Search className="w-3.5 h-3.5" />
                  <span>{searchMeta?.label || 'Buscar'}</span>
                </span>
                {settings.interaction.enableKeyboardShortcuts && (
                  <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-secondary)]">
                    Ctrl K
                  </kbd>
                )}
              </button>
            </AccessibleTooltip>
          </div>
        );
      })()}

      {/* Conteúdo rolável: Módulos do Espaço + Ferramentas + Chat Global */}
      <div className="flex-1 overflow-y-auto px-2.5 py-2 space-y-4 odira-scroll">
        {activeUniverse && (
          <>
            {/* Módulos das Artes habilitados no Espaço */}
            <div className="space-y-1.5 relative">
              <div className="flex items-center justify-between px-1.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]/85">
                  Módulos do Espaço
                </span>
                <AccessibleTooltip
                  title="Gerenciar módulos"
                  content="Adicionar ou ocultar módulos das artes neste espaço"
                  side={isRightSide ? 'left' : 'right'}
                >
                  <button
                    type="button"
                    onClick={() => setModulePickerOpen((v) => !v)}
                    aria-expanded={modulePickerOpen}
                    aria-label="Adicionar ou remover módulos deste espaço"
                    className="text-[11px] font-medium text-[var(--cg-accent-text)] hover:underline whitespace-nowrap cursor-pointer"
                  >
                    + Módulos
                  </button>
                </AccessibleTooltip>
              </div>

              {modulePickerOpen && (
                <div className="p-2 rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] shadow-[var(--shadow-elevated)] space-y-1.5 odira-popover-enter">
                  {ART_MODULES.map((mod) => {
                    const checked = enabledModules.includes(mod.id);
                    const Icon = mod.icon;
                    const modColor = getModuleAccentCss(mod.id);
                    const isBaseWhite = mod.id === 'base';
                    return (
                      <button
                        key={mod.id}
                        type="button"
                        role="checkbox"
                        aria-checked={checked}
                        data-mod={mod.id}
                        data-selected={checked ? 'true' : 'false'}
                        style={{ ['--mod-color' as string]: modColor } as CSSProperties}
                        onClick={() => onToggleSpaceModule(mod.id)}
                        className={`odira-mod-card odira-mod-card-nav w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg border text-xs text-left text-[var(--text-primary)] cursor-pointer ${
                          checked ? '' : 'border-transparent hover:border-[var(--border-subtle)]'
                        }`}
                      >
                        <Icon
                          className="w-4 h-4 shrink-0 odira-mod-icon relative z-10"
                          strokeWidth={1.7}
                          style={{ color: modColor }}
                        />
                        <span className="flex-1 truncate font-medium relative z-10">{mod.label}</span>
                        <span
                          aria-hidden="true"
                          style={
                            checked
                              ? {
                                  backgroundColor: modColor,
                                  borderColor: modColor,
                                  color: isBaseWhite ? 'var(--cg-bg)' : '#FFFFFF',
                                }
                              : undefined
                          }
                          className={`relative z-10 w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0 transition-all ${
                            checked
                              ? 'shadow-xs'
                              : 'border-[var(--text-secondary)]/45 bg-[var(--bg-surface)]/85 text-transparent'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" strokeWidth={2.75} />
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="space-y-0.5">
                {enabledModules.map((modId) => {
                  const meta = getArtModuleMeta(modId);
                  const modColor = getModuleAccentCss(modId);
                  const customMeta = customization?.getElementMeta(`sb_mod:${modId}`, {
                    label: meta.label,
                    icon: 'sparkles',
                    description: meta.description,
                  });
                  if (customMeta?.hidden) return null;
                  const Icon = meta.icon;
                  const active = !isChatOpen && !isSettingsOpen && !showingBase && activeArtModule === modId;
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
                        data-mod={modId}
                        data-selected={active ? 'true' : 'false'}
                        data-custom-id={`sb_mod:${modId}`}
                        data-custom-label={meta.label}
                        data-custom-icon="sparkles"
                        style={
                          {
                            ...customMeta?.style,
                            ['--mod-color' as string]: modColor,
                          } as CSSProperties
                        }
                        className={`odira-mod-card odira-mod-card-nav relative w-full flex items-center gap-3 px-3 py-2.5 min-h-[42px] text-[13.5px] rounded-xl transition-colors whitespace-nowrap cursor-pointer ${
                          customization?.reorderMode
                            ? 'ring-1 ring-dashed ring-[var(--accent-primary)]/50 cursor-grab'
                            : ''
                        } ${
                          dropModId === modId && dragModId !== modId ? 'ring-1 ring-[var(--accent-primary)]' : ''
                        } ${
                          active
                            ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold border'
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                        }`}
                      >
                      {active && (
                        <span
                          aria-hidden="true"
                          className="absolute left-0 top-1/2 -translate-y-1/2 z-10 w-[3px] h-5 rounded-r-full"
                          style={{ backgroundColor: modColor }}
                        />
                      )}
                      {customMeta?.override?.icon ? (
                        <DynamicIcon
                          name={customMeta.override.icon}
                          className="w-[18px] h-[18px] shrink-0 odira-mod-icon relative z-10"
                          style={{ color: modColor, opacity: active ? 1 : 0.85 }}
                        />
                      ) : (
                        <Icon
                          className="w-[18px] h-[18px] shrink-0 odira-mod-icon relative z-10"
                          strokeWidth={active ? 2 : 1.7}
                          style={{ color: modColor, opacity: active ? 1 : 0.85 }}
                        />
                      )}
                      <span className="cg-legend truncate relative z-10">{customMeta?.label || meta.label}</span>
                    </button>
                    </AccessibleTooltip>
                  );
                })}
              </div>
            </div>

            {/* Navegação contextual do módulo ativo (abas maiores e mais táteis) */}
            {activeArtModule !== 'base' && (() => {
              const activeModColor = getModuleAccentCss(activeArtModule);
              const activeCinematicProject =
                studioData?.projects.find((p) => p.id === studioData.activeProjectId) ||
                studioData?.projects[0];
              const activeCinematicTab: 'inicio' | 'film' | 'sound' =
                activeCinematicProject?.activeTab === 'inicio'
                  ? 'inicio'
                  : activeCinematicProject?.activeTab === 'sound'
                  ? 'sound'
                  : 'film';

              const subTabBtnClass = (active: boolean) =>
                `relative w-full flex items-center gap-2.5 px-3 py-2 min-h-[40px] text-[13px] rounded-xl border transition-all whitespace-nowrap cursor-pointer ${
                  active
                    ? 'text-[var(--text-primary)] font-semibold'
                    : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--hover-tint)]'
                }`;

              const subTabBtnStyle = (active: boolean, baseStyle?: CSSProperties): CSSProperties => ({
                ...baseStyle,
                ...(active
                  ? {
                      backgroundColor: `color-mix(in srgb, ${activeModColor} 14%, transparent)`,
                      borderColor: `color-mix(in srgb, ${activeModColor} 38%, transparent)`,
                    }
                  : {}),
              });

              return (
              <div className="pt-2.5 border-t border-[var(--border-subtle)] space-y-2">
                <div className="px-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]/85">
                  <span
                    aria-hidden="true"
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: activeModColor }}
                  />
                  <span>{activeModMeta.label}</span>
                </div>

                {activeArtModule === 'visual' && (
                  <nav aria-label="Ferramentas de Visual" className="space-y-1">
                    {VISUAL_NAV.map(({ id, label, icon: Icon }) => {
                      const cMeta = customization?.getElementMeta(`sb_vis:${id}`, { label });
                      if (cMeta?.hidden) return null;
                      const active = !isChatOpen && !isSettingsOpen && visualTool === id;
                      const count = id === 'galeria' ? galleryData?.items.length || 0 : 0;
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
                          style={subTabBtnStyle(active, cMeta?.style)}
                          className={subTabBtnClass(active)}
                        >
                          {cMeta?.override?.icon ? (
                            <DynamicIcon
                              name={cMeta.override.icon}
                              className="w-[18px] h-[18px] shrink-0"
                              style={{ color: active ? activeModColor : undefined, opacity: active ? 1 : 0.8 }}
                            />
                          ) : (
                            <Icon
                              className="w-[18px] h-[18px] shrink-0"
                              strokeWidth={active ? 2 : 1.7}
                              style={{ color: active ? activeModColor : undefined, opacity: active ? 1 : 0.8 }}
                            />
                          )}
                          <span className="cg-legend truncate">{cMeta?.label || label}</span>
                          {count > 0 && (
                            <span className="ml-auto font-mono text-[11px] tabular-nums opacity-65">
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
                    <nav aria-label="Ferramentas Literárias" className="space-y-1">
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
                            style={subTabBtnStyle(active, cMeta?.style)}
                            className={subTabBtnClass(active)}
                          >
                            {cMeta?.override?.icon ? (
                              <DynamicIcon
                                name={cMeta.override.icon}
                                className="w-[18px] h-[18px] shrink-0"
                                style={{ color: active ? activeModColor : undefined, opacity: active ? 1 : 0.8 }}
                              />
                            ) : (
                              <Icon
                                className="w-[18px] h-[18px] shrink-0"
                                strokeWidth={active ? 2 : 1.7}
                                style={{ color: active ? activeModColor : undefined, opacity: active ? 1 : 0.8 }}
                              />
                            )}
                            <span className="cg-legend truncate">{cMeta?.label || label}</span>
                            {count > 0 && (
                              <span className="ml-auto font-mono text-[11px] tabular-nums opacity-70">
                                {count}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </nav>

                    {literaryTool === 'biblioteca' && libraryData && libraryData.books.length > 0 && (
                      <div className="space-y-0.5 pt-1.5 border-t border-[var(--border-subtle)]/70">
                        <div className="px-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">Estante</div>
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
                            style={
                              activeBookId === b.id
                                ? {
                                    backgroundColor: `color-mix(in srgb, ${activeModColor} 14%, transparent)`,
                                    color: activeModColor,
                                  }
                                : undefined
                            }
                            className={`w-full flex items-center gap-2 px-2.5 py-1.5 text-xs rounded-lg text-left cursor-pointer ${
                              activeBookId === b.id
                                ? 'font-medium'
                                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--hover-tint)]'
                            }`}
                          >
                            <BookOpen className="w-3.5 h-3.5 shrink-0 opacity-65" />
                            <span className="truncate">{b.title}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {activeArtModule === 'musico' && (
                  <nav aria-label="Ferramentas de Músico" className="space-y-1">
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
                          style={subTabBtnStyle(active, cMeta?.style)}
                          className={subTabBtnClass(active)}
                        >
                          {cMeta?.override?.icon ? (
                            <DynamicIcon
                              name={cMeta.override.icon}
                              className="w-[18px] h-[18px] shrink-0"
                              style={{ color: active ? activeModColor : undefined, opacity: active ? 1 : 0.8 }}
                            />
                          ) : (
                            <Icon
                              className="w-[18px] h-[18px] shrink-0"
                              strokeWidth={active ? 2 : 1.7}
                              style={{ color: active ? activeModColor : undefined, opacity: active ? 1 : 0.8 }}
                            />
                          )}
                          <span className="cg-legend truncate">{cMeta?.label || label}</span>
                          {count > 0 && (
                            <span className="ml-auto font-mono text-[11px] tabular-nums opacity-70">
                              {count}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </nav>
                )}

                {activeArtModule === 'cinematico' && (
                  <div className="space-y-2">
                    <nav aria-label="Ferramentas de Cinemático" className="space-y-1">
                      {CINEMATIC_NAV.map(({ id, label, icon: Icon }) => {
                        const active = !isChatOpen && !isSettingsOpen && activeCinematicTab === id;
                        const count = id === 'inicio' ? studioData?.projects.length || 0 : 0;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => {
                              onNavigate('inicio');
                              onSelectCinematicTab?.(id);
                              onCloseMobile();
                            }}
                            aria-label={label}
                            title={label}
                            style={subTabBtnStyle(active)}
                            className={subTabBtnClass(active)}
                          >
                            <Icon
                              className="w-[18px] h-[18px] shrink-0"
                              strokeWidth={active ? 2 : 1.7}
                              style={{ color: active ? activeModColor : undefined, opacity: active ? 1 : 0.8 }}
                            />
                            <span className="cg-legend truncate">{label}</span>
                            {count > 0 && (
                              <span className="ml-auto font-mono text-[11px] tabular-nums opacity-70">
                                {count}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </nav>
                    {studioData && studioData.projects.length > 0 && (
                      <div className="space-y-0.5 pt-1.5 border-t border-[var(--border-subtle)]/70">
                        <div className="px-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                          Projetos
                        </div>
                        {studioData.projects.slice(0, 5).map((pr) => (
                          <div
                            key={pr.id}
                            className="flex items-center justify-between px-2.5 py-1 text-xs text-[var(--text-secondary)]"
                          >
                            <span className="truncate">{pr.name}</span>
                            <span className="font-mono text-[10px] tabular-nums opacity-70">
                              {pr.filmClips.length}c
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {activeArtModule === 'casual' && (
                  <nav aria-label="Jogos Casuais" className="space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        onNavigate('inicio');
                        onSelectCasualHub?.();
                        onCloseMobile();
                      }}
                      aria-label="Início — Sala de Jogos"
                      title="Início — Sala de Jogos"
                      style={subTabBtnStyle(!isChatOpen && !isSettingsOpen && casualShowHub)}
                      className={subTabBtnClass(!isChatOpen && !isSettingsOpen && casualShowHub)}
                    >
                      <Home
                        className="w-[18px] h-[18px] shrink-0"
                        strokeWidth={!isChatOpen && !isSettingsOpen && casualShowHub ? 2 : 1.7}
                        style={{
                          color: !isChatOpen && !isSettingsOpen && casualShowHub ? activeModColor : undefined,
                          opacity: !isChatOpen && !isSettingsOpen && casualShowHub ? 1 : 0.8,
                        }}
                      />
                      <span className="cg-legend truncate">Início</span>
                    </button>
                    {CASUAL_NAV.map(({ id, label, icon: Icon }) => {
                      const cMeta = customization?.getElementMeta(`sb_cas:${id}`, { label });
                      if (cMeta?.hidden) return null;
                      const active = !isChatOpen && !isSettingsOpen && !casualShowHub && activeCasualGame === id;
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
                          style={subTabBtnStyle(active, cMeta?.style)}
                          className={subTabBtnClass(active)}
                        >
                          {cMeta?.override?.icon ? (
                            <DynamicIcon
                              name={cMeta.override.icon}
                              className="w-[18px] h-[18px] shrink-0"
                              style={{ color: active ? activeModColor : undefined, opacity: active ? 1 : 0.8 }}
                            />
                          ) : (
                            <Icon
                              className="w-[18px] h-[18px] shrink-0"
                              strokeWidth={active ? 2 : 1.7}
                              style={{ color: active ? activeModColor : undefined, opacity: active ? 1 : 0.8 }}
                            />
                          )}
                          <span className="cg-legend truncate">{cMeta?.label || label}</span>
                        </button>
                      );
                    })}
                  </nav>
                )}

                {activeArtModule === 'pontual' && (
                  <div className="space-y-2">
                    <nav aria-label="Seções de Pontual" className="space-y-1">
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
                            style={subTabBtnStyle(active, cMeta?.style)}
                            className={subTabBtnClass(active)}
                          >
                            {cMeta?.override?.icon ? (
                              <DynamicIcon
                                name={cMeta.override.icon}
                                className="w-[18px] h-[18px] shrink-0"
                                style={{ color: active ? activeModColor : undefined, opacity: active ? 1 : 0.8 }}
                              />
                            ) : (
                              <Icon
                                className="w-[18px] h-[18px] shrink-0"
                                strokeWidth={active ? 2 : 1.7}
                                style={{ color: active ? activeModColor : undefined, opacity: active ? 1 : 0.8 }}
                              />
                            )}
                            <span className="cg-legend truncate">{cMeta?.label || label}</span>
                          </button>
                        );
                      })}
                    </nav>
                  </div>
                )}
              </div>
              );
            })()}
          </>
        )}

      </div>

      {/* Rodapé equilibrado em grade: Configurações, Ativos do cofre, Som, Nuvem, Pasta Local */}
      <div className="px-2 py-2 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/40">
        <div className="grid grid-flow-col auto-cols-fr gap-1 items-center">
          <AccessibleTooltip
            title={getSectionLabel(settings, 'configuracoes')}
            content="Temas, sincronização na nuvem e cautela"
            side="top"
          >
            <button
              type="button"
              onClick={() => {
                onOpenSettings();
                onCloseMobile();
              }}
              aria-label={`Abrir ${getSectionLabel(settings, 'configuracoes')}`}
              className={`min-h-[38px] md:min-h-[34px] w-full flex items-center justify-center rounded-lg transition-all active:scale-[0.97] cursor-pointer ${
                isSettingsOpen
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--hover-tint)]'
              }`}
            >
              <DynamicIcon
                name={settings.icons.sections.configuracoes || 'settings'}
                className="w-[17px] h-[17px]"
              />
            </button>
          </AccessibleTooltip>

          <AccessibleTooltip
            title={
              customization?.reorderMode
                ? 'Concluir reorganização'
                : 'Modo de Reorganização (Arrastar)'
            }
            content={
              customization?.reorderMode
                ? 'Clique para sair do modo arrastável'
                : 'Ativa o modo arrastável para reorganizar cards, widgets e blocos'
            }
            side="top"
          >
            <button
              type="button"
              onClick={() => {
                playUiSound('toggle');
                customization?.toggleReorderMode();
                onCloseMobile();
              }}
              aria-label="Alternar modo de reorganização"
              aria-pressed={Boolean(customization?.reorderMode)}
              className={`min-h-[38px] md:min-h-[34px] w-full flex items-center justify-center rounded-lg transition-all active:scale-[0.97] cursor-pointer ${
                customization?.reorderMode
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--hover-tint)]'
              }`}
            >
              <Move className="w-[17px] h-[17px]" strokeWidth={1.75} />
            </button>
          </AccessibleTooltip>

          {onOpenCrossSpace && (
            <AccessibleTooltip
              title="Ativos entre espaços"
              content="Buscar e reutilizar imagens, áudios e textos de qualquer espaço"
              side="top"
            >
              <button
                type="button"
                onClick={() => {
                  onOpenCrossSpace();
                  onCloseMobile();
                }}
                aria-label="Abrir seletor de ativos entre espaços"
                className="min-h-[38px] md:min-h-[34px] w-full flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--hover-tint)] active:scale-[0.97] transition-all cursor-pointer"
              >
                <Layers className="w-[17px] h-[17px] text-[var(--accent-primary)]" strokeWidth={1.75} />
              </button>
            </AccessibleTooltip>
          )}

          {onToggleUiSound && (
            <AccessibleTooltip
              title={uiSoundOn ? 'Sons da interface (ativo)' : 'Sons da interface (desativado)'}
              content={
                uiSoundOn
                  ? 'Clique para desativar os sons táteis ao interagir com botões'
                  : 'Clique para ativar os sons táteis ao interagir com botões'
              }
              side="top"
            >
              <button
                type="button"
                onClick={onToggleUiSound}
                aria-label={uiSoundOn ? 'Desativar sons da interface' : 'Ativar sons da interface'}
                aria-pressed={uiSoundOn}
                className="min-h-[38px] md:min-h-[34px] w-full flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--hover-tint)] active:scale-[0.97] transition-all cursor-pointer"
              >
                {uiSoundOn ? (
                  <Volume2 className="w-[17px] h-[17px] text-[var(--accent-primary)]" strokeWidth={1.75} />
                ) : (
                  <VolumeX className="w-[17px] h-[17px] opacity-60" strokeWidth={1.75} />
                )}
              </button>
            </AccessibleTooltip>
          )}

          {onOpenDrive && (
            <AccessibleTooltip
              title="Sincronizar na Nuvem"
              content={
                driveStatus?.connected
                  ? driveStatus.syncing
                    ? 'Sincronizando alterações com o Google Drive...'
                    : 'Conectado ao Google Drive'
                  : driveStatus?.needsReauth
                    ? 'Reconectar permissão do Google Drive'
                    : 'Conectar conta Google para sincronizar na nuvem'
              }
              side="top"
            >
              <button
                type="button"
                onClick={() => {
                  onOpenDrive();
                  onCloseMobile();
                }}
                aria-label="Sincronizar na nuvem"
                className="relative min-h-[38px] md:min-h-[34px] w-full flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--hover-tint)] active:scale-[0.97] transition-all cursor-pointer"
              >
                <Cloud
                  className={`w-[17px] h-[17px] ${
                    driveStatus?.connected
                      ? 'text-emerald-500 dark:text-emerald-400'
                      : driveStatus?.needsReauth
                        ? 'text-amber-500 dark:text-amber-400'
                        : ''
                  }`}
                  strokeWidth={1.75}
                />
                {driveStatus?.hasPending && (
                  <span className="absolute top-1.5 right-2 w-1.5 h-1.5 rounded-full bg-amber-400" />
                )}
              </button>
            </AccessibleTooltip>
          )}

          {localFolderStatus.supported && (
            <AccessibleTooltip
              title="Pasta local no PC"
              content={
                localFolderStatus.hasHandle
                  ? `Vinculada a: ${localFolderStatus.folderName || 'pasta selecionada'}`
                  : 'Vincular uma pasta local no computador para cópia automática'
              }
              side="top"
            >
              <button
                type="button"
                onClick={() => onPickLocalFolder(!localFolderStatus.hasHandle)}
                aria-label="Gerenciar pasta local no computador"
                className="min-h-[38px] md:min-h-[34px] w-full flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--hover-tint)] active:scale-[0.97] transition-all cursor-pointer"
              >
                {localFolderStatus.hasHandle && localFolderStatus.permission === 'granted' ? (
                  <FolderCheck className="w-[17px] h-[17px] text-emerald-500 dark:text-emerald-400" strokeWidth={1.75} />
                ) : (
                  <HardDrive className="w-[17px] h-[17px]" strokeWidth={1.75} />
                )}
              </button>
            </AccessibleTooltip>
          )}
        </div>
      </div>
    </aside>
  );

  const railPillClass = isRightSide
    ? 'absolute right-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-l-full bg-[var(--accent-primary)]'
    : 'absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r-full bg-[var(--accent-primary)]';

  const collapsedSubTabs = useMemo(() => {
    if (!activeUniverse || showingBase || isChatOpen || isSettingsOpen || activeArtModule === 'base') {
      return [];
    }
    if (activeArtModule === 'visual') {
      return VISUAL_NAV.map((item) => {
        const cMeta = customization?.getElementMeta(`sb_vis:${item.id}`, { label: item.label });
        if (cMeta?.hidden) return null;
        return {
          id: `vis_${item.id}`,
          label: cMeta?.label || item.label,
          icon: item.icon,
          overrideIcon: cMeta?.override?.icon,
          active: visualTool === item.id,
          onClick: () => {
            onNavigate('inicio');
            onSelectVisualTool(item.id);
          },
        };
      }).filter((x): x is NonNullable<typeof x> => Boolean(x));
    }
    if (activeArtModule === 'literario') {
      return LITERARY_NAV.map((item) => {
        const cMeta = customization?.getElementMeta(`sb_lit:${item.id}`, { label: item.label });
        if (cMeta?.hidden) return null;
        return {
          id: `lit_${item.id}`,
          label: cMeta?.label || item.label,
          icon: item.icon,
          overrideIcon: cMeta?.override?.icon,
          active: literaryTool === item.id,
          onClick: () => {
            onNavigate('inicio');
            onSelectLiteraryTool(item.id);
            if (item.id === 'biblioteca') onSelectBook?.(null);
          },
        };
      }).filter((x): x is NonNullable<typeof x> => Boolean(x));
    }
    if (activeArtModule === 'musico') {
      return MUSIC_NAV.map((item) => {
        const cMeta = customization?.getElementMeta(`sb_mus:${item.id}`, { label: item.label });
        if (cMeta?.hidden) return null;
        return {
          id: `mus_${item.id}`,
          label: cMeta?.label || item.label,
          icon: item.icon,
          overrideIcon: cMeta?.override?.icon,
          active: musicTool === item.id,
          onClick: () => {
            onNavigate('inicio');
            onSelectMusicTool(item.id);
          },
        };
      }).filter((x): x is NonNullable<typeof x> => Boolean(x));
    }
    if (activeArtModule === 'cinematico') {
      const activeProj =
        studioData?.projects.find((p) => p.id === studioData.activeProjectId) ||
        studioData?.projects[0];
      const curTab: 'inicio' | 'film' | 'sound' =
        activeProj?.activeTab === 'inicio'
          ? 'inicio'
          : activeProj?.activeTab === 'sound'
          ? 'sound'
          : 'film';
      return CINEMATIC_NAV.map((item) => ({
        id: `cin_${item.id}`,
        label: item.label,
        icon: item.icon,
        overrideIcon: undefined as string | undefined,
        active: curTab === item.id,
        onClick: () => {
          onNavigate('inicio');
          onSelectCinematicTab?.(item.id);
        },
      }));
    }
    if (activeArtModule === 'casual') {
      const hubEntry = {
        id: 'cas_inicio',
        label: 'Início — Sala de Jogos',
        icon: Home,
        overrideIcon: undefined as string | undefined,
        active: casualShowHub,
        onClick: () => {
          onNavigate('inicio');
          onSelectCasualHub?.();
        },
      };
      const gameEntries = CASUAL_NAV.map((item) => {
        const cMeta = customization?.getElementMeta(`sb_cas:${item.id}`, { label: item.label });
        if (cMeta?.hidden) return null;
        return {
          id: `cas_${item.id}`,
          label: cMeta?.label || item.label,
          icon: item.icon,
          overrideIcon: cMeta?.override?.icon,
          active: !casualShowHub && activeCasualGame === item.id,
          onClick: () => {
            onNavigate('inicio');
            onSelectCasualGame(item.id);
          },
        };
      }).filter((x): x is NonNullable<typeof x> => Boolean(x));
      return [hubEntry, ...gameEntries];
    }
    if (activeArtModule === 'pontual') {
      return CALENDAR_NAV.map((item) => {
        const label = CALENDAR_SECTION_LABELS[item.id];
        const cMeta = customization?.getElementMeta(`sb_cal:${item.id}`, { label });
        if (cMeta?.hidden) return null;
        const isEstudosMatch =
          item.id === 'cal_estudos' &&
          (calendarSection === 'cal_estudos' ||
            calendarSection === 'cal_horarios' ||
            calendarSection === 'cal_professores');
        return {
          id: `cal_${item.id}`,
          label: cMeta?.label || label,
          icon: item.icon,
          overrideIcon: cMeta?.override?.icon,
          active: calendarSection === item.id || isEstudosMatch,
          onClick: () => {
            onNavigate('inicio');
            onNavigateCalendar?.(item.id);
          },
        };
      }).filter((x): x is NonNullable<typeof x> => Boolean(x));
    }
    return [];
  }, [
    activeArtModule,
    activeCasualGame,
    activeUniverse,
    calendarSection,
    casualShowHub,
    customization,
    isChatOpen,
    isSettingsOpen,
    literaryTool,
    musicTool,
    onNavigate,
    onNavigateCalendar,
    onSelectBook,
    onSelectCasualGame,
    onSelectCasualHub,
    onSelectCinematicTab,
    onSelectLiteraryTool,
    onSelectMusicTool,
    onSelectVisualTool,
    showingBase,
    studioData,
    visualTool,
  ]);

  const activeModColorForRail = getModuleAccentCss(activeArtModule);

  const collapsedRailContent = (
    <aside
      onContextMenu={openSidebarBgMenu}
      className={`w-[68px] flex flex-col items-center h-full bg-[var(--cg-sidebar)] text-[var(--text-primary)] ${
        isRightSide ? 'border-l' : 'border-r'
      } border-[var(--border-subtle)] select-none py-3 gap-2`}
    >
      {/* Topo: Logo + Expandir */}
      <div className="flex flex-col items-center gap-1.5 pb-2 border-b border-[var(--border-subtle)] w-full px-1.5">
        <AccessibleTooltip
          content={`${settings.identity.brandName || 'O-Dirã'} — ${homeShortcutTooltip}`}
          side={isRightSide ? 'left' : 'right'}
          delayMs={200}
        >
          <button
            type="button"
            onClick={onGoHome}
            aria-label={`${settings.identity.brandName || 'O-Dirã'} — ${homeShortcutTooltip}`}
            className="w-10 h-10 rounded-xl flex items-center justify-center bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-[var(--surface-top-highlight)] hover:border-[var(--accent-primary)]/50 active:scale-[0.97] transition-all cursor-pointer group"
          >
            <DynamicIcon
              name={settings.identity.brandIcon || 'compass'}
              className="w-[19px] h-[19px] odira-brand-icon-anim"
            />
          </button>
        </AccessibleTooltip>

        {onToggleCollapse && (
          <AccessibleTooltip
            content="Expandir barra lateral"
            shortcut="Ctrl+\"
            side={isRightSide ? 'left' : 'right'}
            delayMs={200}
          >
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Expandir barra lateral"
              className="w-10 h-8 rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--hover-tint)] active:scale-[0.97] transition-all cursor-pointer"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          </AccessibleTooltip>
        )}
      </div>

      {/* Ícone do Espaço Ativo */}
      {activeUniverse && (
        <div className="pb-2 border-b border-[var(--border-subtle)] w-full flex justify-center px-1.5">
          <AccessibleTooltip
            content={`Espaço: ${activeUniverse.name} (clique para expandir)`}
            side={isRightSide ? 'left' : 'right'}
            delayMs={200}
          >
            <button
              type="button"
              onClick={() => {
                if (onToggleCollapse) onToggleCollapse();
                setUniverseMenuOpen(true);
              }}
              aria-label={`Espaço ativo: ${activeUniverse.name}`}
              className="w-10 h-10 rounded-xl flex items-center justify-center border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent-primary)]/50 active:scale-[0.97] transition-all cursor-pointer"
            >
              <DynamicIcon name={activeSpaceIcon} className="w-[18px] h-[18px] text-[var(--text-primary)]" />
            </button>
          </AccessibleTooltip>
        </div>
      )}

      {/* Módulos do Espaço + Abas do módulo ativo (ícones permanecem ao recolher) */}
      <div className="flex-1 min-h-0 overflow-y-auto w-full flex flex-col items-center gap-1.5 py-1 odira-scroll">
        {enabledModules.map((modId) => {
          const meta = getArtModuleMeta(modId);
          const modColor = getModuleAccentCss(modId);
          const ModIcon = meta.icon;
          const isActive = activeSection === 'inicio' && !showingBase && activeArtModule === modId;
          return (
            <div key={modId} className="relative w-full flex justify-center shrink-0">
              {isActive && (
                <span
                  aria-hidden="true"
                  className={railPillClass}
                  style={{ backgroundColor: modColor }}
                />
              )}
              <AccessibleTooltip
                title={meta.label}
                content={meta.description}
                side={isRightSide ? 'left' : 'right'}
                delayMs={200}
              >
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('inicio');
                    onSelectArtModule(modId);
                  }}
                  aria-label={meta.label}
                  aria-current={isActive ? 'page' : undefined}
                  data-mod={modId}
                  data-selected={isActive ? 'true' : 'false'}
                  style={{ ['--mod-color' as string]: modColor } as CSSProperties}
                  className={`odira-mod-card odira-mod-card-nav w-11 h-11 rounded-xl flex items-center justify-center active:scale-[0.97] transition-all cursor-pointer ${
                    isActive
                      ? 'bg-[var(--bg-surface)] border shadow-sm'
                      : 'border border-transparent'
                  }`}
                >
                  <ModIcon
                    className="w-5 h-5 odira-mod-icon relative z-10"
                    strokeWidth={isActive ? 2 : 1.7}
                    style={{ color: modColor, opacity: isActive ? 1 : 0.84 }}
                  />
                </button>
              </AccessibleTooltip>
            </div>
          );
        })}

        {/* Ícones das abas do módulo ativo (visíveis mesmo com a barra recolhida) */}
        {collapsedSubTabs.length > 0 && (
          <>
            <div
              aria-hidden="true"
              className="w-8 my-1 border-t shrink-0"
              style={{ borderColor: `color-mix(in srgb, ${activeModColorForRail} 40%, var(--border-subtle))` }}
            />
            <nav
              aria-label={`Abas de ${activeModMeta.label}`}
              className="w-full flex flex-col items-center gap-1.5"
            >
              {collapsedSubTabs.map((sub) => {
                const SubIcon = sub.icon;
                return (
                  <div key={sub.id} className="relative w-full flex justify-center shrink-0">
                    {sub.active && (
                      <span
                        aria-hidden="true"
                        className={
                          isRightSide
                            ? 'absolute right-0 top-1/2 -translate-y-1/2 w-[3px] h-4 rounded-l-full'
                            : 'absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-4 rounded-r-full'
                        }
                        style={{ backgroundColor: activeModColorForRail }}
                      />
                    )}
                    <AccessibleTooltip
                      content={sub.label}
                      side={isRightSide ? 'left' : 'right'}
                      delayMs={180}
                    >
                      <button
                        type="button"
                        onClick={sub.onClick}
                        aria-label={sub.label}
                        aria-current={sub.active ? 'page' : undefined}
                        style={
                          sub.active
                            ? {
                                backgroundColor: `color-mix(in srgb, ${activeModColorForRail} 16%, transparent)`,
                                borderColor: `color-mix(in srgb, ${activeModColorForRail} 45%, transparent)`,
                              }
                            : undefined
                        }
                        className={`w-10 h-10 rounded-xl flex items-center justify-center border active:scale-[0.96] transition-all cursor-pointer ${
                          sub.active
                            ? 'text-[var(--text-primary)] shadow-sm'
                            : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--hover-tint)]'
                        }`}
                      >
                        {sub.overrideIcon ? (
                          <DynamicIcon
                            name={sub.overrideIcon}
                            className="w-[18px] h-[18px]"
                            style={{ color: sub.active ? activeModColorForRail : undefined }}
                          />
                        ) : (
                          <SubIcon
                            className="w-[18px] h-[18px]"
                            strokeWidth={sub.active ? 2 : 1.7}
                            style={{ color: sub.active ? activeModColorForRail : undefined }}
                          />
                        )}
                      </button>
                    </AccessibleTooltip>
                  </div>
                );
              })}
            </nav>
          </>
        )}
      </div>

      {/* Rodapé: Chat, Ativos, Som, Nuvem, Configurações */}
      <div className="pt-2 border-t border-[var(--border-subtle)] w-full flex flex-col items-center gap-1">
        {settings.modules.chat !== false && (
          <div className="relative w-full flex justify-center">
            {isChatOpen && <span aria-hidden="true" className={railPillClass} />}
            <AccessibleTooltip
              title="Chat Global"
              content="Conversar em tempo real, compartilhar obras e convidar para jogos"
              side={isRightSide ? 'left' : 'right'}
              delayMs={200}
            >
              <button
                type="button"
                onClick={() => onNavigate('chat')}
                aria-label="Chat Global"
                aria-current={isChatOpen ? 'page' : undefined}
                className={`w-9 h-9 rounded-lg flex items-center justify-center active:scale-[0.97] transition-all cursor-pointer ${
                  isChatOpen
                    ? 'bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)] border border-[var(--accent-primary)]/40'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--hover-tint)]'
                }`}
              >
                <MessageCircle className="w-[17px] h-[17px]" strokeWidth={1.75} />
              </button>
            </AccessibleTooltip>
          </div>
        )}

        <AccessibleTooltip
          title={
            customization?.reorderMode
              ? 'Concluir reorganização'
              : 'Modo de Reorganização'
          }
          content="Ativar ou desativar arrastar e soltar blocos na tela"
          side={isRightSide ? 'left' : 'right'}
          delayMs={200}
        >
          <button
            type="button"
            onClick={() => {
              playUiSound('toggle');
              customization?.toggleReorderMode();
            }}
            aria-label="Alternar modo de reorganização"
            aria-pressed={Boolean(customization?.reorderMode)}
            className={`w-9 h-9 rounded-lg flex items-center justify-center active:scale-[0.97] transition-all cursor-pointer ${
              customization?.reorderMode
                ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--hover-tint)]'
            }`}
          >
            <Move className="w-[17px] h-[17px]" strokeWidth={1.75} />
          </button>
        </AccessibleTooltip>

        {onOpenCrossSpace && (
          <AccessibleTooltip
            title="Ativos entre espaços"
            content="Buscar e reutilizar imagens, áudios e textos de qualquer espaço"
            side={isRightSide ? 'left' : 'right'}
            delayMs={200}
          >
            <button
              type="button"
              onClick={onOpenCrossSpace}
              aria-label="Abrir seletor de ativos entre espaços"
              className="w-9 h-9 rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--hover-tint)] active:scale-[0.97] transition-all cursor-pointer"
            >
              <Layers className="w-[17px] h-[17px] text-[var(--accent-primary)]" strokeWidth={1.75} />
            </button>
          </AccessibleTooltip>
        )}

        {onToggleUiSound && (
          <AccessibleTooltip
            title={uiSoundOn ? 'Sons da interface (ativo)' : 'Sons da interface (desativado)'}
            content={
              uiSoundOn
                ? 'Desativar os sons táteis da interface'
                : 'Ativar os sons táteis da interface'
            }
            side={isRightSide ? 'left' : 'right'}
            delayMs={200}
          >
            <button
              type="button"
              onClick={onToggleUiSound}
              aria-label={uiSoundOn ? 'Desativar sons da interface' : 'Ativar sons da interface'}
              aria-pressed={uiSoundOn}
              className="w-9 h-9 rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--hover-tint)] active:scale-[0.97] transition-all cursor-pointer"
            >
              {uiSoundOn ? (
                <Volume2 className="w-[17px] h-[17px] text-[var(--accent-primary)]" strokeWidth={1.75} />
              ) : (
                <VolumeX className="w-[17px] h-[17px] opacity-60" strokeWidth={1.75} />
              )}
            </button>
          </AccessibleTooltip>
        )}

        {onOpenDrive && (
          <AccessibleTooltip
            title="Sincronizar na Nuvem"
            content={
              driveStatus?.connected
                ? driveStatus.syncing
                  ? 'Sincronizando alterações com o Google Drive...'
                  : 'Conectado ao Google Drive'
                : driveStatus?.needsReauth
                  ? 'Reconectar permissão do Google Drive'
                  : 'Conectar conta Google para sincronizar na nuvem'
            }
            side={isRightSide ? 'left' : 'right'}
            delayMs={200}
          >
            <button
              type="button"
              onClick={onOpenDrive}
              aria-label="Sincronizar na nuvem"
              className="w-9 h-9 rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--hover-tint)] active:scale-[0.97] transition-all relative cursor-pointer"
            >
              <Cloud
                className={`w-[17px] h-[17px] ${
                  driveStatus?.connected
                    ? 'text-emerald-500 dark:text-emerald-400'
                    : driveStatus?.needsReauth
                      ? 'text-amber-500 dark:text-amber-400'
                      : 'text-[var(--text-secondary)]'
                }`}
                strokeWidth={1.75}
              />
              {driveStatus?.hasPending && (
                <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-amber-400" />
              )}
            </button>
          </AccessibleTooltip>
        )}

        <div className="relative w-full flex justify-center">
          {isSettingsOpen && <span aria-hidden="true" className={railPillClass} />}
          <AccessibleTooltip
            title={getSectionLabel(settings, 'configuracoes')}
            content="Temas, sincronização na nuvem e cautela"
            side={isRightSide ? 'left' : 'right'}
            delayMs={200}
          >
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label={`Abrir ${getSectionLabel(settings, 'configuracoes')}`}
              className={`w-9 h-9 rounded-lg flex items-center justify-center active:scale-[0.97] transition-all cursor-pointer ${
                isSettingsOpen
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--hover-tint)]'
              }`}
            >
              <DynamicIcon
                name={settings.icons.sections.configuracoes || 'settings'}
                className="w-[17px] h-[17px]"
              />
            </button>
          </AccessibleTooltip>
        </div>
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
