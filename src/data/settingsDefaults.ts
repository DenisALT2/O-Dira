import type {
  ActiveSection,
  AppSettings,
  EditorialStatus,
  EntityType,
  ThemePresetId,
  VaultDatabase,
} from '../types/vault';
import {
  ENTITY_TYPE_LABELS,
  ENTITY_TYPE_PLURALS,
  STATUS_LABELS,
} from '../types/vault';
import { DEFAULT_BACKGROUND_CONFIG } from '../utils/customizationLogic';

export interface ThemePresetMeta {
  id: ThemePresetId;
  name: string;
  mood: string;
  dark: boolean;
  bg: string;
  sidebar: string;
  surface: string;
  surfaceSoft: string;
  border: string;
  ink: string;
  inkMuted: string;
  accent: string;
  accentHover: string;
  accentSoft: string;
  accentText: string;
}

export const THEME_PRESETS: ThemePresetMeta[] = [
  {
    id: 'noturna',
    name: 'Tinta Noturna',
    mood: 'Azul carvão equilibrado',
    dark: true,
    bg: '#0E1116',
    sidebar: '#141820',
    surface: '#161B22',
    surfaceSoft: '#1B212C',
    border: '#242A35',
    ink: '#EDF2F7',
    inkMuted: '#94A3B8',
    accent: '#3B82F6',
    accentHover: '#2563EB',
    accentSoft: '#1E293B',
    accentText: '#93C5FD',
  },
  {
    id: 'obsidiana',
    name: 'Café & Âmbar',
    mood: 'Carvão quente e dourado',
    dark: true,
    bg: '#14110F',
    sidebar: '#1B1613',
    surface: '#211B17',
    surfaceSoft: '#29221D',
    border: '#362D26',
    ink: '#F5EDE4',
    inkMuted: '#B3A192',
    accent: '#D97706',
    accentHover: '#B45309',
    accentSoft: '#352616',
    accentText: '#FCD34D',
  },
  {
    id: 'floresta',
    name: 'Bosque à Meia-Noite',
    mood: 'Pinho profundo e musgo',
    dark: true,
    bg: '#0D1411',
    sidebar: '#121C17',
    surface: '#16231D',
    surfaceSoft: '#1C2C24',
    border: '#263930',
    ink: '#E6F2EC',
    inkMuted: '#8FA89B',
    accent: '#10B981',
    accentHover: '#059669',
    accentSoft: '#163126',
    accentText: '#6EE7B7',
  },
  {
    id: 'ameixa',
    name: 'Noite de Ameixa',
    mood: 'Índigo escuro e violeta suave',
    dark: true,
    bg: '#121018',
    sidebar: '#181521',
    surface: '#1D1928',
    surfaceSoft: '#242032',
    border: '#312B42',
    ink: '#EFEAF8',
    inkMuted: '#A49BB8',
    accent: '#8B5CF6',
    accentHover: '#7C3AED',
    accentSoft: '#2A2142',
    accentText: '#C4B5FD',
  },
  {
    id: 'ardosia',
    name: 'Grafite Neutro',
    mood: 'Cinza profundo sem matiz',
    dark: true,
    bg: '#111113',
    sidebar: '#17171A',
    surface: '#1C1C20',
    surfaceSoft: '#232328',
    border: '#2E2E35',
    ink: '#F0F0F3',
    inkMuted: '#9B9BA6',
    accent: '#6366F1',
    accentHover: '#4F46E5',
    accentSoft: '#23243B',
    accentText: '#A5B4FC',
  },
  {
    id: 'marinho',
    name: 'Abismo Marinho',
    mood: 'Petróleo e turquesa calma',
    dark: true,
    bg: '#0B1319',
    sidebar: '#101B23',
    surface: '#14222C',
    surfaceSoft: '#1A2C38',
    border: '#243B4A',
    ink: '#E6F1F7',
    inkMuted: '#8BA6B8',
    accent: '#14B8A6',
    accentHover: '#0D9488',
    accentSoft: '#133136',
    accentText: '#5EEAD4',
  },
  {
    id: 'oled',
    name: 'Preto Absoluto',
    mood: 'OLED puro de alto contraste',
    dark: true,
    bg: '#000000',
    sidebar: '#06070A',
    surface: '#0B0D12',
    surfaceSoft: '#12151D',
    border: '#1E2330',
    ink: '#F8FAFC',
    inkMuted: '#8A94A6',
    accent: '#3B82F6',
    accentHover: '#2563EB',
    accentSoft: '#101D35',
    accentText: '#93C5FD',
  },
  {
    id: 'carmesim',
    name: 'Veludo Carmesim',
    mood: 'Obsidiana e rubi editorial',
    dark: true,
    bg: '#130C0E',
    sidebar: '#1A1013',
    surface: '#211418',
    surfaceSoft: '#2A1A1F',
    border: '#3C252C',
    ink: '#FAF0F2',
    inkMuted: '#B89AA2',
    accent: '#E11D48',
    accentHover: '#BE123C',
    accentSoft: '#3B1520',
    accentText: '#FDA4AF',
  },
  {
    id: 'ouro',
    name: 'Biblioteca Dourada',
    mood: 'Ébano clássico e latão antigo',
    dark: true,
    bg: '#11100C',
    sidebar: '#17150F',
    surface: '#1D1B14',
    surfaceSoft: '#262319',
    border: '#383324',
    ink: '#F6F1E3',
    inkMuted: '#B2A88D',
    accent: '#CA8A04',
    accentHover: '#A16207',
    accentSoft: '#332A10',
    accentText: '#FDE047',
  },
  {
    id: 'cyber',
    name: 'Néon Ciano',
    mood: 'Ardósia elétrica e ciano vivo',
    dark: true,
    bg: '#080D14',
    sidebar: '#0C131D',
    surface: '#101927',
    surfaceSoft: '#162234',
    border: '#1F324B',
    ink: '#E6F7FF',
    inkMuted: '#7FA5C2',
    accent: '#06B6D4',
    accentHover: '#0891B2',
    accentSoft: '#0E2E3A',
    accentText: '#67E8F9',
  },
];

export const ACCENT_SWATCHES: Array<{ name: string; color: string; hover: string }> = [
  { name: 'Cobalto', color: '#1D4ED8', hover: '#1E40AF' },
  { name: 'Mel', color: '#B45309', hover: '#92400E' },
  { name: 'Rosa antigo', color: '#BE123C', hover: '#9F1239' },
  { name: 'Íris', color: '#6D28D9', hover: '#5B21B6' },
  { name: 'Musgo', color: '#15803D', hover: '#166534' },
  { name: 'Turquesa', color: '#0F766E', hover: '#115E59' },
  { name: 'Oceano', color: '#0369A1', hover: '#075985' },
  { name: 'Terracota', color: '#C2410C', hover: '#9A3412' },
  { name: 'Ameixa', color: '#86198F', hover: '#701A75' },
  { name: 'Ardósia', color: '#334155', hover: '#1E293B' },
];

export const DEFAULT_SECTION_LABELS: Record<ActiveSection, string> = {
  inicio: 'Início',
  documentos: 'Documentos',
  notas: 'Notas',
  quadro: 'Canvas',
  worldbuilding: 'WorldBuilding',
  personagens: 'Personagens',
  grafo: 'Conexões',
  bases: 'Catálogo',
  avatar: 'Personagens',
  cronologia: 'Cronologia',
  mapas: 'Mapas',
  genealogia: 'Genealogia',
  diario: 'Diário e Tarefas',
  chat: 'Chat',
  configuracoes: 'Configurações',
};

export const DEFAULT_SETTINGS: AppSettings = {
  identity: {
    brandName: 'O-Dirã',
    brandSubtitle: '',
    brandIcon: 'compass',
    welcomeNote: '',
  },
  theme: {
    preset: 'noturna',
    accentColor: '#3B82F6',
    useCustomAccent: false,
    fontPairing: 'editorial',
    baseFontSize: 15,
    cornerStyle: 'arredondado',
    density: 'equilibrado',
    canvasPattern: 'pontos',
    editorWidth: 'media',
    lineHeight: 'confortavel',
    animations: true,
    tabularNumbers: true,
  },
  icons: {
    sections: {
      inicio: 'layout-grid',
      documentos: 'file-text',
      notas: 'book-open',
      quadro: 'pen-tool',
      worldbuilding: 'globe',
      personagens: 'user',
      grafo: 'network',
      bases: 'table',
      avatar: 'user',
      cronologia: 'clock',
      mapas: 'map',
      genealogia: 'git-fork',
      diario: 'calendar',
      chat: 'message-circle',
      configuracoes: 'sliders',
    },
    entities: {
      mundo: 'globe',
      personagem: 'user',
      historia: 'feather',
      lugar: 'map-pin',
      faccao: 'flag',
      artefato: 'sparkles',
      diario: 'sun',
      nota: 'file-text',
    },
    entityColors: {
      mundo: '#1D4ED8',
      personagem: '#0F766E',
      historia: '#B45309',
      lugar: '#4338CA',
      faccao: '#9F1239',
      artefato: '#6D28D9',
      diario: '#475569',
      nota: '#64748B',
    },
  },
  labels: {
    sections: {},
    entitiesSingular: {},
    entitiesPlural: {},
    statuses: {},
  },
  modules: {
    inicio: true,
    documentos: true,
    notas: true,
    quadro: true,
    worldbuilding: true,
    personagens: true,
    grafo: true,
    bases: true,
    avatar: true,
    cronologia: true,
    mapas: true,
    genealogia: true,
    diario: true,
    chat: true,
  },
  chrome: {
    sidebarWidth: 256,
    sidebarPosition: 'left',
    compactSidebar: false,
    reducedTransparency: false,
    showElementLegends: true,
    defaultWorkspaceKind: 'visual',
    showArchiveTree: true,
    showEntityCounts: true,
    showEntityIconsInTree: true,
    showSearchButton: true,
    showQuickCapture: false,
    showThemeToggle: false,
    showBackupButton: true,
    showBreadcrumb: true,
    showHeaderNewNote: true,
  },
  home: {
    showTagline: true,
    showStats: true,
    showPinned: true,
    showRecent: true,
    showStudios: false,
    showTemplates: false,
    showInbox: true,
    showTasks: true,
  },
  editor: {
    defaultMode: 'documento',
    defaultInspectorOpen: false,
    showTabs: true,
    showProperties: true,
    showAliases: true,
    showSupertags: true,
    showWordCount: true,
    showCoverButton: true,
    showSplitButton: true,
    showFocusButton: true,
    showExportButton: true,
    showDuplicateButton: true,
    showBacklinks: true,
    showUnlinkedMentions: true,
    showLocalGraph: true,
    showOutlineTab: true,
    showHistoryTab: true,
    enableSlashCommands: true,
    enableWikilinkAutocomplete: true,
    enableHoverPreview: true,
    autoCreateWikilinks: true,
    spellCheck: true,
  },
  databases: {
    enableTable: true,
    enableKanban: true,
    enableGallery: true,
    enableFormulas: true,
    showColumnSummaries: true,
  },
  timeline: {
    defaultView: 'trilhas',
    showImportance: true,
    showCategories: true,
  },
  maps: {
    defaultShowGrid: true,
    defaultShowRoutes: true,
    defaultShowLabels: true,
    showCompass: true,
    showScaleBar: true,
    showCoordinates: true,
    enableVisualCreator: true,
    defaultScaleUnit: 'léguas',
  },
  genealogy: {
    defaultHighlightLineage: true,
    showDates: true,
    showEpithet: true,
    showPortraits: true,
    showLegend: true,
  },
  whiteboard: {
    dragGroupMovesChildren: true,
    snapToGrid: false,
    gridSize: 20,
    showFloatingDock: true,
    showCounts: true,
    enableFreehand: true,
    enableConnectorLabels: true,
  },
  interaction: {
    enableContextMenus: true,
    enableKeyboardShortcuts: true,
    showToasts: true,
    confirmDeletes: true,
    defaultCalendarName: 'Era Comum',
    autoSaveMs: 120,
    focusDimOpacity: 85,
  },
  cloud: {
    autoSyncMajorChanges: true,
    autoSyncContinuous: false,
    autoSyncDelaySec: 3,
    syncBinaryAssets: true,
    confirmBeforeSync: false,
  },
  library: {
    defaultPdfViewMode: 'single',
    autoUploadBooksToDrive: true,
  },
  background: { ...DEFAULT_BACKGROUND_CONFIG },
  perWorkspaceBackgrounds: {},
  customElements: {},
  elementOrder: {},
  customTemplates: [],
};

export function mergeSettings(partial?: Partial<AppSettings> | null): AppSettings {
  if (!partial || typeof partial !== 'object') {
    return structuredClone(DEFAULT_SETTINGS);
  }
  const rawPreset = partial.theme?.preset;
  const safePreset: ThemePresetId =
    rawPreset && THEME_PRESETS.some((t) => t.id === rawPreset) ? rawPreset : 'noturna';
  const mergedIdentity = { ...DEFAULT_SETTINGS.identity, ...(partial.identity || {}) };
  if (mergedIdentity.brandName === 'Cosmógrafo' || mergedIdentity.brandName === "Tugu'ra O-Dirã") {
    mergedIdentity.brandName = 'O-Dirã';
  }
  return {
    identity: mergedIdentity,
    theme: { ...DEFAULT_SETTINGS.theme, ...(partial.theme || {}), preset: safePreset },
    icons: {
      sections: { ...DEFAULT_SETTINGS.icons.sections, ...(partial.icons?.sections || {}) },
      entities: { ...DEFAULT_SETTINGS.icons.entities, ...(partial.icons?.entities || {}) },
      entityColors: {
        ...DEFAULT_SETTINGS.icons.entityColors,
        ...(partial.icons?.entityColors || {}),
      },
    },
    labels: {
      sections: { ...(partial.labels?.sections || {}) },
      entitiesSingular: { ...(partial.labels?.entitiesSingular || {}) },
      entitiesPlural: { ...(partial.labels?.entitiesPlural || {}) },
      statuses: { ...(partial.labels?.statuses || {}) },
    },
    modules: { ...DEFAULT_SETTINGS.modules, ...(partial.modules || {}) },
    chrome: { ...DEFAULT_SETTINGS.chrome, ...(partial.chrome || {}) },
    home: { ...DEFAULT_SETTINGS.home, ...(partial.home || {}) },
    editor: { ...DEFAULT_SETTINGS.editor, ...(partial.editor || {}) },
    databases: { ...DEFAULT_SETTINGS.databases, ...(partial.databases || {}) },
    timeline: { ...DEFAULT_SETTINGS.timeline, ...(partial.timeline || {}) },
    maps: { ...DEFAULT_SETTINGS.maps, ...(partial.maps || {}) },
    genealogy: { ...DEFAULT_SETTINGS.genealogy, ...(partial.genealogy || {}) },
    whiteboard: { ...DEFAULT_SETTINGS.whiteboard, ...(partial.whiteboard || {}) },
    interaction: { ...DEFAULT_SETTINGS.interaction, ...(partial.interaction || {}) },
    cloud: { ...DEFAULT_SETTINGS.cloud!, ...(partial.cloud || {}) },
    library: { ...DEFAULT_SETTINGS.library!, ...(partial.library || {}) },
    background: { ...DEFAULT_BACKGROUND_CONFIG, ...(partial.background || {}) },
    perWorkspaceBackgrounds: { ...(partial.perWorkspaceBackgrounds || {}) },
    customElements: { ...(partial.customElements || {}) },
    elementOrder: { ...(partial.elementOrder || {}) },
    customTemplates: Array.isArray(partial.customTemplates) ? partial.customTemplates : [],
  };
}

export function createEmptyVault(settings?: AppSettings): VaultDatabase {
  return {
    version: 4,
    activeUniverseId: '',
    universes: [],
    folders: [],
    locations: [],
    characterAvatars: [],
    notes: [],
    timelineEvents: [],
    maps: [],
    genealogyTrees: [],
    whiteboards: [],
    standaloneTasks: [],
    inboxItems: [],
    visualData: {},
    musicData: {},
    casualData: {},
    calendarData: {},
    libraryData: {},
    figData: {},
    studioData: {},
    galleryData: {},
    arkanyamonData: {},
    settings: mergeSettings(settings),
  };
}

export function getThemePreset(id: ThemePresetId): ThemePresetMeta {
  return THEME_PRESETS.find((t) => t.id === id) || THEME_PRESETS[0];
}

function darkenHex(hex: string, amount = 0.16): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const num = parseInt(clean, 16);
  const r = Math.max(0, Math.round(((num >> 16) & 0xff) * (1 - amount)));
  const g = Math.max(0, Math.round(((num >> 8) & 0xff) * (1 - amount)));
  const b = Math.max(0, Math.round((num & 0xff) * (1 - amount)));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(29, 78, 216, ${alpha})`;
  const num = parseInt(clean, 16);
  const r = (num >> 16) & 0xff;
  const g = (num >> 8) & 0xff;
  const b = num & 0xff;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function applySettingsToDocument(settings: AppSettings): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const preset = getThemePreset(settings.theme.preset);
  const accent = settings.theme.useCustomAccent ? settings.theme.accentColor : preset.accent;
  const accentHover = settings.theme.useCustomAccent
    ? darkenHex(accent, 0.15)
    : preset.accentHover;
  const accentSoft = settings.theme.useCustomAccent
    ? hexToRgba(accent, preset.dark ? 0.22 : 0.12)
    : preset.accentSoft;
  const accentText = settings.theme.useCustomAccent
    ? preset.dark
      ? accent
      : accent
    : preset.accentText;

  root.classList.add('dark');
  root.dataset.cgTheme = preset.id;
  root.dataset.cgCustomAccent = settings.theme.useCustomAccent ? '1' : '0';
  root.dataset.cgRadius = settings.theme.cornerStyle;
  root.dataset.cgDensity = settings.theme.density;
  root.dataset.cgPattern = settings.theme.canvasPattern;
  root.dataset.cgFont = settings.theme.fontPairing;
  root.dataset.cgMotion = settings.theme.animations ? 'on' : 'off';
  root.dataset.cgTabular = settings.theme.tabularNumbers ? 'on' : 'off';
  root.dataset.cgLegends = settings.chrome.showElementLegends === false ? 'off' : 'on';
  root.dataset.reducedTransparency = settings.chrome.reducedTransparency ? 'true' : 'false';
  const hasAnyCustomBg =
    (settings.background && settings.background.mode !== 'preset') ||
    Object.values(settings.perWorkspaceBackgrounds || {}).some((b) => b && b.mode !== 'preset');
  root.dataset.cgHasCustomBg = hasAnyCustomBg ? '1' : '0';

  const surfaceOpacity = Math.max(
    20,
    Math.min(100, Number(settings.chrome.surfaceOpacity ?? 88))
  );
  const backdropBlurPx = settings.chrome.reducedTransparency
    ? 0
    : Math.max(0, Math.min(24, Number(settings.chrome.backdropBlurPx ?? 8)));

  root.style.setProperty('--cg-surface-alpha', `${surfaceOpacity}%`);
  root.style.setProperty('--cg-surface-blur', `${backdropBlurPx}px`);

  root.style.setProperty('--cg-bg', preset.bg);
  root.style.setProperty('--cg-sidebar', preset.sidebar);
  root.style.setProperty('--cg-surface', preset.surface);
  root.style.setProperty('--cg-surface-soft', preset.surfaceSoft);
  root.style.setProperty('--cg-border', preset.border);
  root.style.setProperty('--cg-ink', preset.ink);
  root.style.setProperty('--cg-ink-muted', preset.inkMuted);
  root.style.setProperty('--cg-accent', accent);
  root.style.setProperty('--cg-accent-hover', accentHover);
  root.style.setProperty('--cg-accent-soft', accentSoft);
  root.style.setProperty('--cg-accent-text', accentText);
  root.style.setProperty('--cg-base-size', `${settings.theme.baseFontSize}px`);
  root.style.fontSize = `${Math.round((settings.theme.baseFontSize / 15) * 16)}px`;
}

export function getSectionLabel(settings: AppSettings, section: ActiveSection): string {
  const custom = settings.labels.sections[section]?.trim();
  return custom || DEFAULT_SECTION_LABELS[section];
}

export function getEntitySingular(settings: AppSettings, type: EntityType): string {
  const custom = settings.labels.entitiesSingular[type]?.trim();
  return custom || ENTITY_TYPE_LABELS[type];
}

export function getEntityPlural(settings: AppSettings, type: EntityType): string {
  const custom = settings.labels.entitiesPlural[type]?.trim();
  return custom || ENTITY_TYPE_PLURALS[type];
}

export function getStatusLabel(settings: AppSettings, status: EditorialStatus): string {
  const custom = settings.labels.statuses[status]?.trim();
  return custom || STATUS_LABELS[status];
}
