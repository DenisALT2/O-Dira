import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type SetStateAction,
} from 'react';
import {
  Cloud,
  CloudUpload,
  HardDrive,
  Menu,
  MessageCircle,
  Search,
  Settings,
} from 'lucide-react';
import { CustomizationProvider } from './components/CustomizationProvider';
import { resolveBackgroundStyles } from './utils/customizationLogic';
import {
  type ActiveSection,
  type AppSettings,
  type ArkanyamonWorkspaceData,
  type ArtModuleId,
  type CalendarSection,
  type CalendarWorkspaceData,
  type CasualGameId,
  type CasualWorkspaceData,
  type CharacterAvatar,
  type CrossModuleLink,
  type GalleryWorkspaceData,
  type LibraryWorkspaceData,
  type LiterarySubTool,
  type MusicSubTool,
  type MusicWorkspaceData,
  type StudioWorkspaceData,
  type StudySubTab,
  type TimelineEra,
  type TimelineEvent,
  type Universe,
  type VaultDatabase,
  type VaultFolder,
  type VaultNote,
  type VisualSubTool,
  type VisualWorkspaceData,
  type WorldBuildingSubTab,
  type WorldLocation,
  type WorldMap,
} from './types/vault';
import {
  applySettingsToDocument,
  createEmptyVault,
  DEFAULT_SETTINGS,
  getThemePreset,
  mergeSettings,
} from './data/settingsDefaults';
import {
  getArtModuleMeta,
  getUniverseModules,
  nextDefaultSpaceName,
  resolveAutoSpaceIcon,
} from './data/workspaceFormats';
import { createNoteFromTemplate, NOTE_TEMPLATES, type NoteTemplate } from './data/templates';
import {
  clearLocalVaultStorage,
  getStoredActiveSection,
  getStoredActiveUniverseId,
  getStoredSettings,
  loadVaultFromStorage,
  saveStoredSettings,
  saveVaultToStorage,
  setStoredActiveSection,
  setStoredActiveUniverseId,
  triggerFileDownload,
} from './store/vaultDb';
import {
  checkLocalFolderPermission,
  clearStoredDirectoryHandle,
  getStoredDirectoryHandle,
  isLocalFolderSupported,
  readVaultFromLocalFolder,
  verifyOrPickLocalFolder,
  writeVaultToLocalFolder,
  type LocalFolderStatus,
} from './store/localFolderDb';
import { getBlob, pruneOrphanBlobs } from './store/blobDb';
import {
  deleteSpaceFromFirestore,
  firebaseGoogleSignIn,
  firebaseLogout,
  initFirebaseAuth,
  loadVaultFromFirestore,
  saveVaultToFirestore,
  toUserProfile,
  type AuthUserProfile,
} from './services/firebaseAuth';
import { generateId, serializeNoteToMarkdown, todayIsoDate } from './utils/vaultLogic';
import {
  STUDY_COVER_COLORS,
  createDefaultCalendarData,
  normalizeCalendarData,
  toIsoDate,
} from './utils/calendarLogic';
import {
  createDefaultLibraryData,
  createDefaultStudioData,
  normalizeLibraryData,
  normalizeStudioData,
} from './utils/craftLogic';
import {
  createDefaultArkanyamonData,
  createDefaultCasualData,
  createDefaultGalleryData,
  createDefaultMusicData,
  createDefaultVisualData,
  normalizeArkanyamonData,
  normalizeCasualData,
  normalizeGalleryData,
  normalizeMusicData,
  normalizeVisualData,
} from './utils/workspaceExtrasLogic';
import { ContextMenuProvider } from './components/ContextMenu';
import { Sidebar } from './components/Sidebar';
import { EmptyUniverseView, type CreateWorkspacePayload } from './components/EmptyUniverseView';
import { FirebaseCloudPanel } from './components/FirebaseCloudPanel';
import { CommandPalette } from './components/CommandPalette';
import {
  NewNoteModal,
  NewUniverseModal,
  QuickCaptureModal,
} from './components/QuickModals';
import { WorkspaceErrorBoundary } from './components/WorkspaceErrorBoundary';
import { DynamicIcon } from './components/IconRegistry';
import type { SettingsTab } from './components/SettingsView';

const VisualModuleView = lazy(() =>
  import('./components/visual/VisualModuleView').then((m) => ({ default: m.VisualModuleView }))
);
const LibraryView = lazy(() =>
  import('./components/library/LibraryView').then((m) => ({ default: m.LibraryView }))
);
const DocumentsView = lazy(() =>
  import('./components/universe/DocumentsView').then((m) => ({ default: m.DocumentsView }))
);
const WorldBuildingView = lazy(() =>
  import('./components/universe/WorldBuildingView').then((m) => ({ default: m.WorldBuildingView }))
);
const CharactersView = lazy(() =>
  import('./components/universe/CharactersView').then((m) => ({ default: m.CharactersView }))
);
const GraphAuditView = lazy(() =>
  import('./components/GraphAuditView').then((m) => ({ default: m.GraphAuditView }))
);
const MusicModuleView = lazy(() =>
  import('./components/music/MusicModuleView').then((m) => ({ default: m.MusicModuleView }))
);
const StudioView = lazy(() =>
  import('./components/studio/StudioView').then((m) => ({ default: m.StudioView }))
);
const CasualGamesView = lazy(() =>
  import('./components/casual/CasualGamesView').then((m) => ({ default: m.CasualGamesView }))
);
const CalendarHomeView = lazy(() =>
  import('./components/calendar/CalendarHomeView').then((m) => ({ default: m.CalendarHomeView }))
);
const SamsungCalendarView = lazy(() =>
  import('./components/calendar/SamsungCalendarView').then((m) => ({
    default: m.SamsungCalendarView,
  }))
);
const CalendarTodosView = lazy(() =>
  import('./components/calendar/CalendarTodosView').then((m) => ({
    default: m.CalendarTodosView,
  }))
);
const StudiesHubView = lazy(() =>
  import('./components/calendar/StudiesHubView').then((m) => ({ default: m.StudiesHubView }))
);
const GlobalChatView = lazy(() =>
  import('./components/chat/GlobalChatView').then((m) => ({ default: m.GlobalChatView }))
);
const SettingsView = lazy(() =>
  import('./components/SettingsView').then((m) => ({ default: m.SettingsView }))
);

function createWorkspaceStudioData(defaultTab: 'photo' | 'film' = 'film'): StudioWorkspaceData {
  const base = createDefaultStudioData();
  return {
    ...base,
    projects: base.projects.map((p, idx) =>
      idx === 0 ? { ...p, activeTab: defaultTab } : p
    ),
  };
}

function normalizeLoadedVault(raw: VaultDatabase): VaultDatabase {
  const universes = Array.isArray(raw.universes) ? raw.universes : [];
  const nextVisual: Record<string, VisualWorkspaceData> = {};
  const nextMusic: Record<string, MusicWorkspaceData> = {};
  const nextCasual: Record<string, CasualWorkspaceData> = {};
  const nextCalendar: Record<string, CalendarWorkspaceData> = {};
  const nextLibrary: Record<string, LibraryWorkspaceData> = {};
  const nextStudio: Record<string, StudioWorkspaceData> = {};
  const nextGallery: Record<string, GalleryWorkspaceData> = {};
  const nextArk: Record<string, ArkanyamonWorkspaceData> = {};

  for (const u of universes) {
    nextVisual[u.id] = normalizeVisualData(raw.visualData?.[u.id]);
    nextMusic[u.id] = normalizeMusicData(raw.musicData?.[u.id]);
    nextCasual[u.id] = normalizeCasualData(raw.casualData?.[u.id]);
    nextCalendar[u.id] = normalizeCalendarData(raw.calendarData?.[u.id]);
    nextLibrary[u.id] = normalizeLibraryData(raw.libraryData?.[u.id]);
    nextStudio[u.id] = normalizeStudioData(raw.studioData?.[u.id]);
    nextGallery[u.id] = normalizeGalleryData(raw.galleryData?.[u.id]);
    nextArk[u.id] = normalizeArkanyamonData(raw.arkanyamonData?.[u.id]);
  }

  return {
    ...createEmptyVault(mergeSettings(raw.settings)),
    ...raw,
    version: 4,
    activeUniverseId:
      raw.activeUniverseId && universes.some((u) => u.id === raw.activeUniverseId)
        ? raw.activeUniverseId
        : universes[0]?.id || '',
    universes,
    folders: Array.isArray(raw.folders) ? raw.folders : [],
    locations: Array.isArray(raw.locations) ? raw.locations : [],
    characterAvatars: Array.isArray(raw.characterAvatars) ? raw.characterAvatars : [],
    notes: Array.isArray(raw.notes) ? raw.notes : [],
    timelineEvents: Array.isArray(raw.timelineEvents) ? raw.timelineEvents : [],
    maps: Array.isArray(raw.maps) ? raw.maps : [],
    genealogyTrees: Array.isArray(raw.genealogyTrees) ? raw.genealogyTrees : [],
    whiteboards: Array.isArray(raw.whiteboards) ? raw.whiteboards : [],
    standaloneTasks: Array.isArray(raw.standaloneTasks) ? raw.standaloneTasks : [],
    inboxItems: Array.isArray(raw.inboxItems) ? raw.inboxItems : [],
    crossLinks: Array.isArray(raw.crossLinks) ? raw.crossLinks : [],
    visualData: nextVisual,
    musicData: nextMusic,
    casualData: nextCasual,
    calendarData: nextCalendar,
    libraryData: nextLibrary,
    studioData: nextStudio,
    galleryData: nextGallery,
    arkanyamonData: nextArk,
    settings: mergeSettings(raw.settings),
  };
}

function collectReferencedBlobIds(vault: VaultDatabase): Set<string> {
  const ids = new Set<string>();
  for (const lib of Object.values(vault.libraryData || {})) {
    for (const b of lib?.books || []) {
      if (b.blobId) ids.add(b.blobId);
    }
  }
  for (const gal of Object.values(vault.galleryData || {})) {
    for (const item of gal?.items || []) {
      if (item.blobId) ids.add(item.blobId);
    }
  }
  for (const st of Object.values(vault.studioData || {})) {
    for (const p of st?.projects || []) {
      if (p.photoBlobId) ids.add(p.photoBlobId);
      if (p.audioTrack?.blobId) ids.add(p.audioTrack.blobId);
      if (p.filmAudioBlobId) ids.add(p.filmAudioBlobId);
      for (const clip of p.filmClips || []) {
        if (clip.blobId) ids.add(clip.blobId);
      }
    }
  }
  for (const mus of Object.values(vault.musicData || {})) {
    for (const t of mus?.tracks || []) {
      if (t.blobId) ids.add(t.blobId);
    }
    for (const s of mus?.sfxItems || []) {
      if (s.blobId) ids.add(s.blobId);
    }
  }
  for (const cal of Object.values(vault.calendarData || {})) {
    for (const bp of cal?.blackboardPhotos || []) {
      if (bp.blobId) ids.add(bp.blobId);
    }
  }
  if (vault.settings?.background?.imageBlobId) {
    ids.add(vault.settings.background.imageBlobId);
  }
  return ids;
}

export default function App() {
  return (
    <ContextMenuProvider enabled>
      <WorkspaceErrorBoundary
        resetKey="root"
        onGoHome={() => {
          setStoredActiveSection('inicio');
        }}
      >
        <ODirãShell />
      </WorkspaceErrorBoundary>
    </ContextMenuProvider>
  );
}

function ODirãLoadingFallback() {
  return (
    <div className="h-full flex items-center justify-center bg-[var(--cg-bg)] text-xs text-[var(--cg-ink-muted)]">
      Carregando módulo...
    </div>
  );
}

function ODirãConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center px-4 bg-black/55"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)] p-5 space-y-4 shadow-2xl"
      >
        <h3 className="text-base font-semibold text-[var(--cg-ink)]">{title}</h3>
        <p className="text-xs text-[var(--cg-ink-muted)] leading-relaxed">{message}</p>
        <div className="flex justify-end gap-2 pt-2 border-t border-[var(--cg-border)]">
          <button
            type="button"
            onClick={onCancel}
            className="px-3.5 py-2 text-xs rounded-lg border border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="px-3.5 py-2 text-xs font-medium rounded-lg bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] text-white"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

function ODirãShellInner() {
  const [vault, setVault] = useState<VaultDatabase>(() => createEmptyVault(getStoredSettings()));
  const [hydrated, setHydrated] = useState(false);

  // Navigation state
  const [activeSection, setActiveSection] = useState<ActiveSection>(() => {
    const stored = getStoredActiveSection();
    if (stored === 'chat' || stored === 'configuracoes') return stored;
    return 'inicio';
  });
  const [activeArtModule, setActiveArtModule] = useState<ArtModuleId>('visual');
  const [settingsInitialTab, setSettingsInitialTab] = useState<SettingsTab>('aparencia');
  const [mobileOpen, setMobileOpen] = useState(false);

  // Per-module navigation states
  const [visualTool, setVisualTool] = useState<VisualSubTool>('inicio');
  const [literaryTool, setLiteraryTool] = useState<LiterarySubTool>('biblioteca');
  const [activeBookId, setActiveBookId] = useState<string | null>(null);
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [pendingDocFolderId, setPendingDocFolderId] = useState<string | null>(null);
  const [worldSubTab, setWorldSubTab] = useState<WorldBuildingSubTab>('cronologia');
  const [musicTool, setMusicTool] = useState<MusicSubTool>('estudio');
  const [activeCasualGame, setActiveCasualGame] = useState<CasualGameId>('arkanyamon');
  const [calendarSection, setCalendarSection] = useState<CalendarSection>('cal_inicio');
  const [studySubTab, setStudySubTab] = useState<StudySubTab>('horarios');
  const [activeProfessorId, setActiveProfessorId] = useState<string | null>(null);
  const [activeStudyDocId, setActiveStudyDocId] = useState<string | null>(null);

  // Modals & notifications
  const [searchOpen, setSearchOpen] = useState(false);
  const [newUniverseOpen, setNewUniverseOpen] = useState(false);
  const [newNoteOpen, setNewNoteOpen] = useState(false);
  const [quickCaptureOpen, setQuickCaptureOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: () => void;
  } | null>(null);

  // Firebase state (persistent auth via browserLocalPersistence)
  const [firebaseUser, setFirebaseUser] = useState<AuthUserProfile | null>(null);
  const [firebaseLoggingIn, setFirebaseLoggingIn] = useState(false);
  const [firebaseSyncing, setFirebaseSyncing] = useState(false);
  const [firebasePending, setFirebasePending] = useState(false);
  const [firebaseLastSyncedAt, setFirebaseLastSyncedAt] = useState<string | null>(null);
  const [firebaseError, setFirebaseError] = useState<string | null>(null);
  const autoCloudCheckedUidRef = useRef<string | null>(null);

  // Local PC folder sync state
  const localDirHandleRef = useRef<FileSystemDirectoryHandle | null>(null);
  const [localFolderStatus, setLocalFolderStatus] = useState<LocalFolderStatus>(() => ({
    supported: isLocalFolderSupported(),
    hasHandle: false,
    folderName: null,
    permission: isLocalFolderSupported() ? 'prompt' : 'unsupported',
    lastSyncedAt: null,
  }));

  const vaultRef = useRef(vault);
  vaultRef.current = vault;

  const showNotice = useCallback(
    (msg: string) => {
      if (!vaultRef.current.settings?.interaction?.showToasts) return;
      setNotice(msg);
    },
    []
  );

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 3200);
    return () => clearTimeout(t);
  }, [notice]);

  const appSettings = useMemo(() => mergeSettings(vault.settings), [vault.settings]);

  // Apply theme CSS variables whenever settings change
  useEffect(() => {
    applySettingsToDocument(appSettings);
    saveStoredSettings(appSettings);
  }, [appSettings]);

  // Hydrate vault from IndexedDB + Local PC Folder on startup
  useEffect(() => {
    let alive = true;
    void (async () => {
      const loaded = await loadVaultFromStorage();
      const storedUnivId = getStoredActiveUniverseId();
      let normalized = normalizeLoadedVault(loaded);
      if (storedUnivId && normalized.universes.some((u) => u.id === storedUnivId)) {
        normalized = { ...normalized, activeUniverseId: storedUnivId };
      }

      const dirHandle = await getStoredDirectoryHandle();
      if (dirHandle && alive) {
        localDirHandleRef.current = dirHandle;
        const perm = await checkLocalFolderPermission(dirHandle);
        setLocalFolderStatus({
          supported: isLocalFolderSupported(),
          hasHandle: true,
          folderName: dirHandle.name,
          permission: perm,
          lastSyncedAt: null,
        });
        if (perm === 'granted' && normalized.universes.length === 0) {
          const fromFolder = await readVaultFromLocalFolder(dirHandle);
          if (fromFolder && fromFolder.universes.length > 0 && alive) {
            normalized = normalizeLoadedVault(fromFolder);
          }
        }
      }

      if (!alive) return;
      setVault(normalized);
      const firstUniv =
        normalized.universes.find((u) => u.id === normalized.activeUniverseId) ||
        normalized.universes[0];
      if (firstUniv) {
        const mods = getUniverseModules(firstUniv);
        setActiveArtModule(mods[0]);
      }
      setHydrated(true);
    })();
    return () => {
      alive = false;
    };
  }, []);

  // Persist vault to IndexedDB / localStorage on changes
  useEffect(() => {
    if (!hydrated) return;
    const t = setTimeout(() => {
      void saveVaultToStorage(vault);
    }, 120);
    return () => clearTimeout(t);
  }, [vault, hydrated]);

  // Persist vault to Local PC Folder silently when permission is granted
  useEffect(() => {
    if (!hydrated) return;
    const handle = localDirHandleRef.current;
    if (!handle || localFolderStatus.permission !== 'granted') return;
    const t = setTimeout(() => {
      void writeVaultToLocalFolder(handle, vault).then((ok) => {
        if (ok) {
          setLocalFolderStatus((prev) => ({
            ...prev,
            lastSyncedAt: new Date().toISOString(),
          }));
        }
      });
    }, 1200);
    return () => clearTimeout(t);
  }, [vault, hydrated, localFolderStatus.permission]);

  // Persist active section & active universe ID
  useEffect(() => {
    setStoredActiveSection(activeSection);
  }, [activeSection]);

  useEffect(() => {
    if (vault.activeUniverseId) {
      setStoredActiveUniverseId(vault.activeUniverseId);
    }
  }, [vault.activeUniverseId]);

  // Keyboard shortcuts (Ctrl+K, Ctrl+Shift+N)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!vaultRef.current.settings?.interaction?.enableKeyboardShortcuts) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setQuickCaptureOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Firebase persistent session observer
  useEffect(() => {
    const unsubscribe = initFirebaseAuth(
      (user) => {
        const profile = toUserProfile(user);
        setFirebaseUser(profile);
        setFirebaseError(null);

        if (autoCloudCheckedUidRef.current !== user.uid) {
          autoCloudCheckedUidRef.current = user.uid;
          void loadVaultFromFirestore(user.uid)
            .then((cloudVault) => {
              if (!cloudVault || cloudVault.universes.length === 0) return;
              if (vaultRef.current.universes.length === 0) {
                const normalized = normalizeLoadedVault(cloudVault);
                setVault(normalized);
                const u =
                  normalized.universes.find((x) => x.id === normalized.activeUniverseId) ||
                  normalized.universes[0];
                if (u) setActiveArtModule(getUniverseModules(u)[0]);
                setFirebaseLastSyncedAt(new Date().toISOString());
                showNotice('Dados restaurados automaticamente do Firebase.');
              }
            })
            .catch(() => undefined);
        }
      },
      () => {
        setFirebaseUser(null);
        autoCloudCheckedUidRef.current = null;
      }
    );
    return unsubscribe;
  }, [showNotice]);

  // Debounced auto-save to Firebase Firestore when connected
  useEffect(() => {
    if (!hydrated || !firebaseUser || !firebasePending) return;
    const autoEnabled =
      appSettings.cloud?.autoSyncContinuous || appSettings.cloud?.autoSyncMajorChanges;
    if (!autoEnabled) return;
    const delayMs = Math.max(1000, (appSettings.cloud?.autoSyncDelaySec ?? 3) * 1000);
    const t = setTimeout(() => {
      setFirebaseSyncing(true);
      void saveVaultToFirestore(firebaseUser.uid, vaultRef.current)
        .then(() => {
          setFirebasePending(false);
          setFirebaseLastSyncedAt(new Date().toISOString());
          setFirebaseError(null);
        })
        .catch((err) => {
          setFirebaseError(err instanceof Error ? err.message : 'Erro ao sincronizar no Firebase.');
        })
        .finally(() => {
          setFirebaseSyncing(false);
        });
    }, delayMs);
    return () => clearTimeout(t);
  }, [hydrated, firebaseUser, firebasePending, vault]);

  const markMajorChange = useCallback(() => {
    if (firebaseUser) {
      setFirebasePending(true);
    }
  }, [firebaseUser]);

  const updateVault = useCallback(
    (updater: SetStateAction<VaultDatabase>, major = false) => {
      setVault((prev) => (typeof updater === 'function' ? updater(prev) : updater));
      if (major && firebaseUser) {
        setFirebasePending(true);
      } else if (firebaseUser && vaultRef.current.settings?.cloud?.autoSyncContinuous) {
        setFirebasePending(true);
      }
    },
    [firebaseUser]
  );

  // Firebase handlers
  const handleFirebaseSignIn = useCallback(async () => {
    setFirebaseLoggingIn(true);
    setFirebaseError(null);
    try {
      const { user } = await firebaseGoogleSignIn();
      setFirebaseUser(toUserProfile(user));
      showNotice('Conectado ao Firebase. Sua sessão ficará salva até você sair.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Não foi possível entrar com o Google.';
      setFirebaseError(msg);
      showNotice(msg);
    } finally {
      setFirebaseLoggingIn(false);
    }
  }, [showNotice]);

  const handleFirebaseSignOut = useCallback(async () => {
    try {
      await firebaseLogout();
      setFirebaseUser(null);
      setFirebasePending(false);
      showNotice('Sessão do Firebase encerrada.');
    } catch {
      showNotice('Erro ao sair do Firebase.');
    }
  }, [showNotice]);

  const handleSaveToFirebase = useCallback(async () => {
    if (!firebaseUser) {
      await handleFirebaseSignIn();
      return;
    }
    setFirebaseSyncing(true);
    setFirebaseError(null);
    try {
      await saveVaultToFirestore(firebaseUser.uid, vaultRef.current);
      setFirebasePending(false);
      setFirebaseLastSyncedAt(new Date().toISOString());
      showNotice('Todos os espaços e configurações foram salvos no Firebase.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao salvar no Firebase.';
      setFirebaseError(msg);
      showNotice(msg);
    } finally {
      setFirebaseSyncing(false);
    }
  }, [firebaseUser, handleFirebaseSignIn, showNotice]);

  const applyCloudRestore = useCallback(
    (cloudVault: VaultDatabase) => {
      const normalized = normalizeLoadedVault(cloudVault);
      setVault(normalized);
      const u =
        normalized.universes.find((x) => x.id === normalized.activeUniverseId) ||
        normalized.universes[0];
      if (u) setActiveArtModule(getUniverseModules(u)[0]);
      setFirebasePending(false);
      setFirebaseLastSyncedAt(new Date().toISOString());
      showNotice('Cofre restaurado do Firebase.');
    },
    [showNotice]
  );

  const handleLoadFromFirebase = useCallback(async () => {
    if (!firebaseUser) return;
    setFirebaseSyncing(true);
    setFirebaseError(null);
    try {
      const cloudVault = await loadVaultFromFirestore(firebaseUser.uid);
      if (!cloudVault || cloudVault.universes.length === 0) {
        showNotice('Nenhum espaço salvo encontrado nesta conta Firebase.');
        return;
      }
      if (vaultRef.current.universes.length > 0) {
        setConfirmDialog({
          title: 'Restaurar dados do Firebase?',
          message:
            'Você já possui espaços neste dispositivo. Deseja substituir pelos espaços salvos no Firebase?',
          confirmLabel: 'Sim, restaurar da nuvem',
          onConfirm: () => {
            applyCloudRestore(cloudVault);
            setConfirmDialog(null);
          },
        });
      } else {
        applyCloudRestore(cloudVault);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Falha ao carregar dados do Firebase.';
      setFirebaseError(msg);
      showNotice(msg);
    } finally {
      setFirebaseSyncing(false);
    }
  }, [firebaseUser, applyCloudRestore, showNotice]);

  // Local folder handlers
  const handlePickLocalFolder = useCallback(
    async (forceNew = true) => {
      if (!isLocalFolderSupported()) {
        showNotice('Use Chrome, Edge ou Opera para vincular uma pasta física do PC.');
        return;
      }
      try {
        const picked = await verifyOrPickLocalFolder(localDirHandleRef.current, forceNew);
        if (!picked) return;
        localDirHandleRef.current = picked;
        const perm = await checkLocalFolderPermission(picked);
        let syncedAt: string | null = null;
        if (perm === 'granted') {
          const fromFolder = await readVaultFromLocalFolder(picked);
          if (fromFolder && fromFolder.universes.length > 0 && vaultRef.current.universes.length === 0) {
            const normalized = normalizeLoadedVault(fromFolder);
            setVault(normalized);
            const u =
              normalized.universes.find((x) => x.id === normalized.activeUniverseId) ||
              normalized.universes[0];
            if (u) setActiveArtModule(getUniverseModules(u)[0]);
            showNotice(`Pasta "${picked.name}" conectada e espaços restaurados.`);
          } else {
            const wrote = await writeVaultToLocalFolder(picked, vaultRef.current);
            if (wrote) syncedAt = new Date().toISOString();
            showNotice(`Pasta local "${picked.name}" vinculada permanentemente!`);
          }
        }
        setLocalFolderStatus({
          supported: true,
          hasHandle: true,
          folderName: picked.name,
          permission: perm,
          lastSyncedAt: syncedAt,
        });
      } catch (err) {
        if ((err as { name?: string })?.name !== 'AbortError') {
          showNotice('Não foi possível abrir o seletor de pasta local.');
        }
      }
    },
    [showNotice]
  );

  const handleClearLocalFolder = useCallback(async () => {
    await clearStoredDirectoryHandle();
    localDirHandleRef.current = null;
    setLocalFolderStatus({
      supported: isLocalFolderSupported(),
      hasHandle: false,
      folderName: null,
      permission: isLocalFolderSupported() ? 'prompt' : 'unsupported',
      lastSyncedAt: null,
    });
    showNotice('Pasta local desvinculada.');
  }, [showNotice]);

  // Active space & module helpers
  const activeUniverse = useMemo(
    () => vault.universes.find((u) => u.id === vault.activeUniverseId) || vault.universes[0] || null,
    [vault.universes, vault.activeUniverseId]
  );

  const activeSpaceId = activeUniverse?.id || '';

  useEffect(() => {
    if (!activeUniverse) return;
    const mods = getUniverseModules(activeUniverse);
    if (!mods.includes(activeArtModule)) {
      setActiveArtModule(mods[0]);
    }
  }, [activeUniverse, activeArtModule]);

  const handleSwitchUniverse = useCallback(
    (id: string) => {
      const target = vaultRef.current.universes.find((u) => u.id === id);
      if (!target) return;
      updateVault((prev) => ({ ...prev, activeUniverseId: id }));
      const mods = getUniverseModules(target);
      setActiveArtModule(mods[0]);
      setActiveSection('inicio');
      setActiveNoteId(null);
      setActiveBookId(null);
    },
    [updateVault]
  );

  const handleCreateWorkspace = useCallback(
    ({ modules, name, tagline }: CreateWorkspacePayload) => {
      const safeModules: ArtModuleId[] = modules.length > 0 ? modules : ['visual'];
      const spaceId = generateId('esp');
      const finalName = name.trim() || nextDefaultSpaceName(vaultRef.current.universes);
      const autoIcon = resolveAutoSpaceIcon(safeModules);
      const now = new Date().toISOString();

      const newSpace: Universe = {
        id: spaceId,
        name: finalName,
        kind: safeModules[0],
        modules: safeModules,
        autoIcon,
        tagline: tagline?.trim() || '',
        genre: safeModules.map((m) => getArtModuleMeta(m).label).join(' + '),
        calendarName:
          vaultRef.current.settings?.interaction.defaultCalendarName || 'Era Comum',
        description: '',
        eras: [],
        createdAt: now,
        updatedAt: now,
      };

      updateVault(
        (prev) => ({
          ...prev,
          activeUniverseId: spaceId,
          universes: [...prev.universes, newSpace],
          visualData: { ...(prev.visualData || {}), [spaceId]: createDefaultVisualData() },
          musicData: { ...(prev.musicData || {}), [spaceId]: createDefaultMusicData() },
          casualData: { ...(prev.casualData || {}), [spaceId]: createDefaultCasualData() },
          calendarData: { ...(prev.calendarData || {}), [spaceId]: createDefaultCalendarData() },
          libraryData: { ...(prev.libraryData || {}), [spaceId]: createDefaultLibraryData() },
          studioData: {
            ...(prev.studioData || {}),
            [spaceId]: createWorkspaceStudioData('film'),
          },
          galleryData: { ...(prev.galleryData || {}), [spaceId]: createDefaultGalleryData() },
          arkanyamonData: {
            ...(prev.arkanyamonData || {}),
            [spaceId]: createDefaultArkanyamonData(),
          },
        }),
        true
      );

      setActiveArtModule(safeModules[0]);
      setActiveSection('inicio');
      setVisualTool('inicio');
      setLiteraryTool('biblioteca');
      setMusicTool('estudio');
      setActiveCasualGame('arkanyamon');
      setCalendarSection('cal_inicio');
      setActiveNoteId(null);
      setActiveBookId(null);
      showNotice(`${finalName} criado!`);
    },
    [updateVault, showNotice]
  );

  const handleToggleSpaceModule = useCallback(
    (modId: ArtModuleId) => {
      if (!activeUniverse) return;
      const current = getUniverseModules(activeUniverse);
      let next: ArtModuleId[];
      if (current.includes(modId)) {
        if (current.length <= 1) {
          showNotice('O espaço precisa ter pelo menos um módulo ativo.');
          return;
        }
        next = current.filter((m) => m !== modId);
      } else {
        next = [...current, modId];
      }
      const nextIcon = resolveAutoSpaceIcon(next);
      updateVault(
        (prev) => ({
          ...prev,
          universes: prev.universes.map((u) =>
            u.id === activeUniverse.id
              ? {
                  ...u,
                  modules: next,
                  kind: next[0],
                  autoIcon: nextIcon,
                  genre: next.map((m) => getArtModuleMeta(m).label).join(' + '),
                }
              : u
          ),
        }),
        true
      );
      if (!next.includes(activeArtModule)) {
        setActiveArtModule(next[0]);
      } else if (!current.includes(modId)) {
        setActiveArtModule(modId);
        setActiveSection('inicio');
      }
    },
    [activeUniverse, activeArtModule, updateVault, showNotice]
  );

  const ensureModuleAndOpen = useCallback(
    (modId: ArtModuleId, after?: () => void) => {
      const currentUniv =
        vaultRef.current.universes.find((u) => u.id === vaultRef.current.activeUniverseId) ||
        vaultRef.current.universes[0];

      if (!currentUniv) {
        handleCreateWorkspace({
          modules: [modId],
          name: nextDefaultSpaceName(vaultRef.current.universes),
        });
        after?.();
        return;
      }

      const mods = getUniverseModules(currentUniv);
      if (!mods.includes(modId)) {
        const nextMods = [...mods, modId];
        updateVault(
          (prev) => ({
            ...prev,
            universes: prev.universes.map((u) =>
              u.id === currentUniv.id
                ? { ...u, modules: nextMods, autoIcon: resolveAutoSpaceIcon(nextMods) }
                : u
            ),
          }),
          true
        );
      }
      setActiveArtModule(modId);
      setActiveSection('inicio');
      after?.();
    },
    [handleCreateWorkspace, updateVault]
  );

  // Scoped space data slices
  const spaceNotes = useMemo(
    () => vault.notes.filter((n) => n.universeId === activeSpaceId),
    [vault.notes, activeSpaceId]
  );
  const spaceFolders = useMemo(
    () => (vault.folders || []).filter((f) => f.universeId === activeSpaceId),
    [vault.folders, activeSpaceId]
  );
  const spaceAvatars = useMemo(
    () => (vault.characterAvatars || []).filter((a) => a.universeId === activeSpaceId),
    [vault.characterAvatars, activeSpaceId]
  );
  const spaceEvents = useMemo(
    () => vault.timelineEvents.filter((e) => e.universeId === activeSpaceId),
    [vault.timelineEvents, activeSpaceId]
  );
  const spaceMaps = useMemo(
    () => vault.maps.filter((m) => m.universeId === activeSpaceId),
    [vault.maps, activeSpaceId]
  );
  const spaceLocations = useMemo(
    () => (vault.locations || []).filter((l) => l.universeId === activeSpaceId),
    [vault.locations, activeSpaceId]
  );
  const spaceTrees = useMemo(
    () => vault.genealogyTrees.filter((t) => t.universeId === activeSpaceId),
    [vault.genealogyTrees, activeSpaceId]
  );

  const activeVisualData: VisualWorkspaceData = useMemo(
    () => normalizeVisualData(vault.visualData?.[activeSpaceId]),
    [vault.visualData, activeSpaceId]
  );
  const activeGalleryData: GalleryWorkspaceData = useMemo(
    () => normalizeGalleryData(vault.galleryData?.[activeSpaceId]),
    [vault.galleryData, activeSpaceId]
  );
  const activeLibraryData: LibraryWorkspaceData = useMemo(
    () => normalizeLibraryData(vault.libraryData?.[activeSpaceId]),
    [vault.libraryData, activeSpaceId]
  );
  const activeMusicData: MusicWorkspaceData = useMemo(
    () => normalizeMusicData(vault.musicData?.[activeSpaceId]),
    [vault.musicData, activeSpaceId]
  );
  const activeStudioData: StudioWorkspaceData = useMemo(
    () => normalizeStudioData(vault.studioData?.[activeSpaceId]),
    [vault.studioData, activeSpaceId]
  );
  const activeCasualData: CasualWorkspaceData = useMemo(
    () => normalizeCasualData(vault.casualData?.[activeSpaceId]),
    [vault.casualData, activeSpaceId]
  );
  const activeArkData: ArkanyamonWorkspaceData = useMemo(
    () => normalizeArkanyamonData(vault.arkanyamonData?.[activeSpaceId]),
    [vault.arkanyamonData, activeSpaceId]
  );
  const activeCalendarData: CalendarWorkspaceData = useMemo(
    () => normalizeCalendarData(vault.calendarData?.[activeSpaceId]),
    [vault.calendarData, activeSpaceId]
  );

  // Updaters for active space slices
  const handleUpdateVisual = useCallback(
    (updater: (prev: VisualWorkspaceData) => VisualWorkspaceData) => {
      if (!activeSpaceId) return;
      updateVault((prev) => ({
        ...prev,
        visualData: {
          ...(prev.visualData || {}),
          [activeSpaceId]: updater(normalizeVisualData(prev.visualData?.[activeSpaceId])),
        },
      }));
    },
    [activeSpaceId, updateVault]
  );

  const handleUpdateGallery = useCallback(
    (updater: (prev: GalleryWorkspaceData) => GalleryWorkspaceData) => {
      if (!activeSpaceId) return;
      updateVault((prev) => ({
        ...prev,
        galleryData: {
          ...(prev.galleryData || {}),
          [activeSpaceId]: updater(normalizeGalleryData(prev.galleryData?.[activeSpaceId])),
        },
      }));
    },
    [activeSpaceId, updateVault]
  );

  const handleUpdateLibrary = useCallback(
    (updater: (prev: LibraryWorkspaceData) => LibraryWorkspaceData) => {
      if (!activeSpaceId) return;
      updateVault((prev) => ({
        ...prev,
        libraryData: {
          ...(prev.libraryData || {}),
          [activeSpaceId]: updater(normalizeLibraryData(prev.libraryData?.[activeSpaceId])),
        },
      }));
    },
    [activeSpaceId, updateVault]
  );

  const handleUpdateMusic = useCallback(
    (updater: (prev: MusicWorkspaceData) => MusicWorkspaceData) => {
      if (!activeSpaceId) return;
      updateVault((prev) => ({
        ...prev,
        musicData: {
          ...(prev.musicData || {}),
          [activeSpaceId]: updater(normalizeMusicData(prev.musicData?.[activeSpaceId])),
        },
      }));
    },
    [activeSpaceId, updateVault]
  );

  const handleUpdateStudio = useCallback(
    (updater: (prev: StudioWorkspaceData) => StudioWorkspaceData) => {
      if (!activeSpaceId) return;
      updateVault((prev) => ({
        ...prev,
        studioData: {
          ...(prev.studioData || {}),
          [activeSpaceId]: updater(normalizeStudioData(prev.studioData?.[activeSpaceId])),
        },
      }));
    },
    [activeSpaceId, updateVault]
  );

  const handleUpdateCasual = useCallback(
    (updater: (prev: CasualWorkspaceData) => CasualWorkspaceData) => {
      if (!activeSpaceId) return;
      updateVault((prev) => ({
        ...prev,
        casualData: {
          ...(prev.casualData || {}),
          [activeSpaceId]: updater(normalizeCasualData(prev.casualData?.[activeSpaceId])),
        },
      }));
    },
    [activeSpaceId, updateVault]
  );

  const handleUpdateArkanyamon = useCallback(
    (updater: (prev: ArkanyamonWorkspaceData) => ArkanyamonWorkspaceData) => {
      if (!activeSpaceId) return;
      updateVault((prev) => ({
        ...prev,
        arkanyamonData: {
          ...(prev.arkanyamonData || {}),
          [activeSpaceId]: updater(normalizeArkanyamonData(prev.arkanyamonData?.[activeSpaceId])),
        },
      }));
    },
    [activeSpaceId, updateVault]
  );

  const handleUpdateCalendar = useCallback(
    (updater: (prev: CalendarWorkspaceData) => CalendarWorkspaceData) => {
      if (!activeSpaceId) return;
      updateVault((prev) => ({
        ...prev,
        calendarData: {
          ...(prev.calendarData || {}),
          [activeSpaceId]: updater(normalizeCalendarData(prev.calendarData?.[activeSpaceId])),
        },
      }));
    },
    [activeSpaceId, updateVault]
  );

  // Sync Visual tool state when user switches tool in Sidebar
  const handleSelectVisualTool = useCallback(
    (tool: VisualSubTool) => {
      setVisualTool(tool);
      handleUpdateVisual((prev) => ({ ...prev, activeTool: tool }));
    },
    [handleUpdateVisual]
  );

  useEffect(() => {
    if (activeVisualData.activeTool && activeVisualData.activeTool !== visualTool) {
      setVisualTool(activeVisualData.activeTool);
    }
  }, [activeSpaceId]);

  // Note & Avatar handlers
  const handleSaveAvatar = useCallback(
    (avatar: CharacterAvatar, isNew: boolean) => {
      updateVault(
        (prev) => ({
          ...prev,
          characterAvatars: isNew
            ? [...(prev.characterAvatars || []), avatar]
            : (prev.characterAvatars || []).map((a) => (a.id === avatar.id ? avatar : a)),
        }),
        true
      );
    },
    [updateVault]
  );

  const handleDeleteAvatar = useCallback(
    (id: string) => {
      updateVault(
        (prev) => ({
          ...prev,
          characterAvatars: (prev.characterAvatars || []).filter((a) => a.id !== id),
        }),
        true
      );
    },
    [updateVault]
  );

  const handleApplyAvatarToNote = useCallback(
    (noteId: string, previewDataUrl: string, avatarId?: string) => {
      updateVault((prev) => ({
        ...prev,
        notes: prev.notes.map((n) =>
          n.id === noteId
            ? {
                ...n,
                coverImage: previewDataUrl,
                avatarId: avatarId || n.avatarId,
                updatedAt: new Date().toISOString(),
              }
            : n
        ),
      }));
      showNotice('Aparência aplicada à ficha do personagem.');
    },
    [updateVault, showNotice]
  );

  const handleCreateNoteFromTemplate = useCallback(
    (template: NoteTemplate, title: string) => {
      if (!activeUniverse) return;
      const created = createNoteFromTemplate(template, {
        universeId: activeUniverse.id,
        universeName: activeUniverse.name,
        title,
        defaultMode: vaultRef.current.settings?.editor.defaultMode,
      });
      if (pendingDocFolderId) {
        created.folderId = pendingDocFolderId;
        setPendingDocFolderId(null);
      }
      updateVault((prev) => ({ ...prev, notes: [created, ...prev.notes] }), true);
      setActiveNoteId(created.id);
      if (created.type === 'personagem') {
        setLiteraryTool('personagens');
      } else {
        setLiteraryTool('documentos');
      }
      ensureModuleAndOpen('literario');
      showNotice(`"${created.title}" criado.`);
    },
    [activeUniverse, pendingDocFolderId, updateVault, ensureModuleAndOpen, showNotice]
  );

  const handleCreateLinkedNote = useCallback(
    (title: string, initialContent = ''): string => {
      if (!activeUniverse) return '';
      const existing = spaceNotes.find(
        (n) => n.title.trim().toLowerCase() === title.trim().toLowerCase()
      );
      if (existing) return existing.id;
      const tpl = NOTE_TEMPLATES.find((t) => t.id === 'tpl_nota') || NOTE_TEMPLATES[0];
      const note = createNoteFromTemplate(tpl, {
        universeId: activeUniverse.id,
        universeName: activeUniverse.name,
        title,
      });
      if (initialContent.trim()) {
        note.blocks = [{ id: generateId('b'), type: 'paragraph', content: initialContent, indent: 0 }];
      }
      updateVault((prev) => ({ ...prev, notes: [note, ...prev.notes] }), true);
      return note.id;
    },
    [activeUniverse, spaceNotes, updateVault]
  );

  const handleUpdateNote = useCallback(
    (id: string, patch: Partial<VaultNote>) => {
      updateVault((prev) => ({
        ...prev,
        notes: prev.notes.map((n) =>
          n.id === id ? { ...n, ...patch, updatedAt: new Date().toISOString() } : n
        ),
      }));
    },
    [updateVault]
  );

  const handleDeleteNote = useCallback(
    (id: string) => {
      updateVault((prev) => ({
        ...prev,
        notes: prev.notes.filter((n) => n.id !== id),
      }), true);
      if (activeNoteId === id) setActiveNoteId(null);
    },
    [updateVault, activeNoteId]
  );

  const handleExportVaultJson = useCallback(() => {
    triggerFileDownload(
      `odira-backup-${todayIsoDate()}.json`,
      JSON.stringify(vaultRef.current, null, 2),
      'application/json;charset=utf-8'
    );
    showNotice('Backup completo exportado em JSON.');
  }, [showNotice]);

  const handleImportVaultFile = useCallback(
    (file: File) => {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result || '{}')) as VaultDatabase;
          if (!parsed || !Array.isArray(parsed.universes)) {
            showNotice('Arquivo JSON inválido para o O-Dirã.');
            return;
          }
          const normalized = normalizeLoadedVault(parsed);
          setVault(normalized);
          const firstU =
            normalized.universes.find((u) => u.id === normalized.activeUniverseId) ||
            normalized.universes[0];
          if (firstU) {
            setActiveArtModule(getUniverseModules(firstU)[0]);
            setActiveSection('inicio');
          }
          markMajorChange();
          showNotice('Backup importado com sucesso!');
        } catch {
          showNotice('Não foi possível ler o arquivo de backup.');
        }
      };
      reader.readAsText(file);
    },
    [markMajorChange, showNotice]
  );

  // Settings panel callbacks
  const handleUpdateSettings = useCallback(
    (updater: (prev: AppSettings) => AppSettings) => {
      updateVault((prev) => ({
        ...prev,
        settings: updater(mergeSettings(prev.settings)),
      }));
    },
    [updateVault]
  );

  const handleRenameUniverse = useCallback(
    (id: string, name: string) => {
      updateVault(
        (prev) => ({
          ...prev,
          universes: prev.universes.map((u) => (u.id === id ? { ...u, name } : u)),
        }),
        true
      );
      showNotice(`Espaço renomeado para "${name}".`);
    },
    [updateVault, showNotice]
  );

  const handleDuplicateUniverse = useCallback(
    (id: string) => {
      const src = vaultRef.current.universes.find((u) => u.id === id);
      if (!src) return;
      const newId = generateId('esp');
      const copy: Universe = {
        ...structuredClone(src),
        id: newId,
        name: `${src.name} (Cópia)`,
        createdAt: new Date().toISOString(),
      };
      updateVault(
        (prev) => ({
          ...prev,
          activeUniverseId: newId,
          universes: [...prev.universes, copy],
          visualData: {
            ...(prev.visualData || {}),
            [newId]: structuredClone(normalizeVisualData(prev.visualData?.[id])),
          },
          musicData: {
            ...(prev.musicData || {}),
            [newId]: structuredClone(normalizeMusicData(prev.musicData?.[id])),
          },
          casualData: {
            ...(prev.casualData || {}),
            [newId]: structuredClone(normalizeCasualData(prev.casualData?.[id])),
          },
          calendarData: {
            ...(prev.calendarData || {}),
            [newId]: structuredClone(normalizeCalendarData(prev.calendarData?.[id])),
          },
          libraryData: {
            ...(prev.libraryData || {}),
            [newId]: structuredClone(normalizeLibraryData(prev.libraryData?.[id])),
          },
          studioData: {
            ...(prev.studioData || {}),
            [newId]: structuredClone(normalizeStudioData(prev.studioData?.[id])),
          },
          galleryData: {
            ...(prev.galleryData || {}),
            [newId]: structuredClone(normalizeGalleryData(prev.galleryData?.[id])),
          },
          arkanyamonData: {
            ...(prev.arkanyamonData || {}),
            [newId]: structuredClone(normalizeArkanyamonData(prev.arkanyamonData?.[id])),
          },
        }),
        true
      );
      showNotice(`"${copy.name}" criado.`);
    },
    [updateVault, showNotice]
  );

  const handleDeleteUniverse = useCallback(
    (id: string) => {
      updateVault((prev) => {
        const remaining = prev.universes.filter((u) => u.id !== id);
        const nextActive =
          prev.activeUniverseId === id ? remaining[0]?.id || '' : prev.activeUniverseId;
        const removeKey = <T,>(rec?: Record<string, T>) => {
          if (!rec) return {};
          const copy = { ...rec };
          delete copy[id];
          return copy;
        };
        return {
          ...prev,
          activeUniverseId: nextActive,
          universes: remaining,
          notes: prev.notes.filter((n) => n.universeId !== id),
          folders: (prev.folders || []).filter((f) => f.universeId !== id),
          locations: (prev.locations || []).filter((l) => l.universeId !== id),
          characterAvatars: (prev.characterAvatars || []).filter((a) => a.universeId !== id),
          timelineEvents: prev.timelineEvents.filter((e) => e.universeId !== id),
          maps: prev.maps.filter((m) => m.universeId !== id),
          genealogyTrees: prev.genealogyTrees.filter((t) => t.universeId !== id),
          whiteboards: prev.whiteboards.filter((b) => b.universeId !== id),
          standaloneTasks: prev.standaloneTasks.filter((t) => t.universeId !== id),
          inboxItems: prev.inboxItems.filter((i) => i.universeId !== id),
          visualData: removeKey(prev.visualData),
          musicData: removeKey(prev.musicData),
          casualData: removeKey(prev.casualData),
          calendarData: removeKey(prev.calendarData),
          libraryData: removeKey(prev.libraryData),
          studioData: removeKey(prev.studioData),
          galleryData: removeKey(prev.galleryData),
          arkanyamonData: removeKey(prev.arkanyamonData),
        };
      }, true);
      if (firebaseUser) {
        void deleteSpaceFromFirestore(firebaseUser.uid, id).catch(() => undefined);
      }
      showNotice('Espaço removido.');
    },
    [updateVault, firebaseUser, showNotice]
  );

  const handleClearEntireVault = useCallback(async () => {
    await clearLocalVaultStorage();
    setVault(createEmptyVault(DEFAULT_SETTINGS));
    setActiveSection('inicio');
    showNotice('Todos os espaços locais foram apagados.');
  }, [showNotice]);

  // Pontual study handlers
  const handleCreateStudyDocForSubject = useCallback(
    (subject: string, profId?: string) => {
      const id = generateId('sdoc');
      const now = new Date().toISOString();
      const coverColor = STUDY_COVER_COLORS[Math.floor(Math.random() * STUDY_COVER_COLORS.length)].hex;
      handleUpdateCalendar((prev) => ({
        ...prev,
        studyDocs: [
          {
            id,
            title: subject || 'Novo caderno',
            subject: subject || 'Geral',
            professorId: profId,
            date: todayIsoDate(),
            summary: '',
            coverColor,
            status: 'em_andamento',
            blocks: [{ id: generateId('sb'), type: 'paragraph', content: '', indent: 0 }],
            tags: [],
            pinned: false,
            createdAt: now,
            updatedAt: now,
          },
          ...prev.studyDocs,
        ],
      }));
      setStudySubTab('materiais');
      setActiveStudyDocId(id);
      setCalendarSection('cal_estudos');
    },
    [handleUpdateCalendar]
  );

  // Resolve custom wallpaper blob URL cleanly
  const [bgBlobUrl, setBgBlobUrl] = useState<string | null>(null);
  const bgBlobId = appSettings.background?.mode === 'image' ? appSettings.background.imageBlobId : undefined;
  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    if (!bgBlobId) {
      setBgBlobUrl(null);
      return;
    }
    void getBlob(bgBlobId).then((blob) => {
      if (!active) return;
      if (blob) {
        objectUrl = URL.createObjectURL(blob);
        setBgBlobUrl(objectUrl);
      } else {
        setBgBlobUrl(null);
      }
    });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [bgBlobId]);

  const resolvedBg = useMemo(
    () => resolveBackgroundStyles(appSettings.background, bgBlobUrl),
    [appSettings.background, bgBlobUrl]
  );

  // Header metadata
  const themePreset = getThemePreset(appSettings.theme.preset);
  const activeModMeta = getArtModuleMeta(activeArtModule);
  const showEmptyHome = !activeUniverse && activeSection !== 'chat' && activeSection !== 'configuracoes';

  return (
    <CustomizationProvider settings={appSettings} onUpdateSettings={handleUpdateSettings}>
      <div
        className="h-screen w-screen overflow-hidden flex bg-[var(--cg-bg)] text-[var(--cg-ink)] relative"
        style={{
          flexDirection:
            appSettings.chrome.sidebarPosition === 'right' ? 'row-reverse' : 'row',
        }}
      >
        {/* Custom Background Layer */}
        {resolvedBg.hasCustomLayer && (
          <div aria-hidden="true" className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
            <div
              className="absolute inset-0 transition-all duration-300"
              style={{
                ...resolvedBg.layerStyle,
                filter: resolvedBg.blurPx > 0 ? `blur(${resolvedBg.blurPx}px)` : undefined,
                transform: resolvedBg.blurPx > 0 ? 'scale(1.04)' : undefined,
              }}
            />
            {resolvedBg.scrimOpacity > 0 && (
              <div
                className="absolute inset-0 bg-black"
                style={{ opacity: resolvedBg.scrimOpacity }}
              />
            )}
          </div>
        )}

        <div className="relative z-10 flex w-full h-full overflow-hidden"
          style={{
            flexDirection:
              appSettings.chrome.sidebarPosition === 'right' ? 'row-reverse' : 'row',
          }}
        >
        <Sidebar
          universes={vault.universes}
          activeUniverse={activeUniverse}
          activeSection={activeSection}
          activeArtModule={activeArtModule}
          mobileOpen={mobileOpen}
          settings={appSettings}
          onCloseMobile={() => setMobileOpen(false)}
          onSwitchUniverse={handleSwitchUniverse}
          onOpenNewUniverse={() => setNewUniverseOpen(true)}
          onSelectArtModule={(modId) => {
            setActiveArtModule(modId);
            setActiveSection('inicio');
          }}
          onToggleSpaceModule={handleToggleSpaceModule}
          onNavigate={setActiveSection}
          onOpenSearch={() => setSearchOpen(true)}
          onExportJson={handleExportVaultJson}
          onOpenSettings={() => {
            setSettingsInitialTab('aparencia');
            setActiveSection('configuracoes');
          }}
          onReorderUniverses={(srcId, targetId) => {
            updateVault((prev) => {
              const list = [...prev.universes];
              const si = list.findIndex((u) => u.id === srcId);
              const ti = list.findIndex((u) => u.id === targetId);
              if (si < 0 || ti < 0) return prev;
              const [moved] = list.splice(si, 1);
              list.splice(ti, 0, moved);
              return { ...prev, universes: list };
            }, true);
          }}
          driveStatus={{
            connected: Boolean(firebaseUser),
            hasPending: firebasePending,
            needsReauth: false,
            syncing: firebaseSyncing,
          }}
          onOpenDrive={() => {
            setSettingsInitialTab('drive');
            setActiveSection('configuracoes');
          }}
          localFolderStatus={localFolderStatus}
          onPickLocalFolder={handlePickLocalFolder}
          visualTool={visualTool}
          onSelectVisualTool={handleSelectVisualTool}
          literaryTool={literaryTool}
          onSelectLiteraryTool={setLiteraryTool}
          libraryData={activeLibraryData}
          activeBookId={activeBookId}
          onSelectBook={setActiveBookId}
          musicTool={musicTool}
          onSelectMusicTool={setMusicTool}
          musicData={activeMusicData}
          studioData={activeStudioData}
          galleryData={activeGalleryData}
          activeCasualGame={activeCasualGame}
          onSelectCasualGame={(gid) => {
            if (gid) setActiveCasualGame(gid);
          }}
          calendarSection={calendarSection}
          calendarData={activeCalendarData}
          activeProfessorId={activeProfessorId}
          activeStudyDocId={activeStudyDocId}
          onNavigateCalendar={(sec) => {
            setCalendarSection(sec);
            if (sec === 'cal_horarios') setStudySubTab('horarios');
            else if (sec === 'cal_professores') setStudySubTab('professores');
          }}
          onSelectProfessor={(pid) => {
            setActiveProfessorId(pid);
            setStudySubTab('professores');
            setCalendarSection('cal_estudos');
          }}
          onSelectStudyDoc={(did) => {
            setActiveStudyDocId(did);
            setStudySubTab('materiais');
            setCalendarSection('cal_estudos');
          }}
        />

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col h-full overflow-hidden">
        {/* Minimal Icon-First Topbar */}
        <header className="h-10 shrink-0 px-3 sm:px-4 border-b border-[var(--cg-border)] bg-[var(--cg-surface)] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Abrir menu lateral"
              title="Abrir menu lateral"
              data-custom-id="hdr:menu"
              data-custom-label="Menu"
              data-custom-icon="layers"
              className="lg:hidden p-1.5 rounded-lg text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-white/[0.05]"
            >
              <Menu className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setActiveSection('inicio')}
              aria-label={activeUniverse ? `Ir para início de ${activeUniverse.name}` : 'Ir para tela inicial'}
              title={activeUniverse ? activeUniverse.name : appSettings.identity.brandName || 'O-Dirã'}
              data-custom-id="hdr:brand"
              data-custom-label={activeUniverse ? activeUniverse.name : appSettings.identity.brandName || 'O-Dirã'}
              data-custom-icon={
                activeUniverse
                  ? activeUniverse.autoIcon || resolveAutoSpaceIcon(getUniverseModules(activeUniverse))
                  : appSettings.identity.brandIcon || 'compass'
              }
              className="flex items-center gap-2 min-w-0 text-left hover:opacity-90"
            >
              <DynamicIcon
                name={
                  activeUniverse
                    ? activeUniverse.autoIcon || resolveAutoSpaceIcon(getUniverseModules(activeUniverse))
                    : appSettings.identity.brandIcon || 'compass'
                }
                className="w-4 h-4 text-[var(--cg-accent-text)] shrink-0"
              />
              <span className="cg-legend text-xs font-semibold truncate">
                {activeUniverse ? activeUniverse.name : appSettings.identity.brandName || 'O-Dirã'}
              </span>
            </button>

            {appSettings.chrome.showBreadcrumb && activeUniverse && activeSection === 'inicio' && (
              <span className="cg-legend hidden sm:inline-flex items-center gap-1.5 text-xs text-[var(--cg-ink-muted)] truncate">
                <span className="opacity-40">/</span>
                <span style={{ color: activeModMeta.accentColor }} className="font-medium">
                  {activeModMeta.label}
                </span>
              </span>
            )}
            {appSettings.chrome.showBreadcrumb && activeSection === 'chat' && (
              <span className="cg-legend hidden sm:inline-flex items-center gap-1.5 text-xs text-[var(--cg-accent-text)]">
                <span className="opacity-40">/</span>
                <span>Chat Global</span>
              </span>
            )}
            {appSettings.chrome.showBreadcrumb && activeSection === 'configuracoes' && (
              <span className="cg-legend hidden sm:inline-flex items-center gap-1.5 text-xs text-[var(--cg-ink-muted)]">
                <span className="opacity-40">/</span>
                <span>Configurações</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {activeUniverse && appSettings.chrome.showSearchButton && (
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                title="Buscar no espaço (Ctrl+K)"
                aria-label="Buscar no espaço (Ctrl+K)"
                data-custom-id="hdr:search"
                data-custom-label="Buscar"
                data-custom-icon="compass"
                className="p-1.5 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-bg)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:border-[var(--cg-accent)] transition-colors"
              >
                <Search className="w-3.5 h-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveSection('chat')}
              title="Chat Global"
              aria-label="Chat Global — conversar, compartilhar arquivos e convidar para jogos"
              data-custom-id="hdr:chat"
              data-custom-label="Chat Global"
              data-custom-icon="message-circle"
              className={`p-1.5 rounded-lg border transition-colors ${
                activeSection === 'chat'
                  ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                  : 'border-[var(--cg-border)] bg-[var(--cg-bg)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
              }`}
            >
              <MessageCircle className="w-3.5 h-3.5" />
            </button>

            {localFolderStatus.supported && (
              <button
                type="button"
                onClick={() => handlePickLocalFolder(!localFolderStatus.hasHandle)}
                title={
                  localFolderStatus.hasHandle
                    ? `Pasta local vinculada: ${localFolderStatus.folderName}`
                    : 'Escolher pasta local no PC'
                }
                aria-label={
                  localFolderStatus.hasHandle
                    ? `Pasta local: ${localFolderStatus.folderName}`
                    : 'Escolher pasta local no PC'
                }
                data-custom-id="hdr:localfolder"
                data-custom-label="Pasta Local"
                data-custom-icon="folder"
                className="p-1.5 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-bg)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] transition-colors"
              >
                <HardDrive
                  className={`w-3.5 h-3.5 ${
                    localFolderStatus.permission === 'granted' ? 'text-[#34D399]' : ''
                  }`}
                />
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                if (firebaseUser) {
                  void handleSaveToFirebase();
                } else {
                  void handleFirebaseSignIn();
                }
              }}
              title={
                firebaseUser
                  ? firebasePending
                    ? 'Salvar alterações no Firebase'
                    : `Firebase conectado (${firebaseUser.email})`
                  : 'Entrar com Firebase (Google)'
              }
              aria-label={
                firebaseUser
                  ? `Firebase conectado (${firebaseUser.email})`
                  : 'Entrar com Firebase (Google)'
              }
              data-custom-id="hdr:firebase"
              data-custom-label="Firebase"
              data-custom-icon="sparkles"
              className={`p-1.5 rounded-lg border transition-colors ${
                firebaseUser
                  ? 'border-[#166534] bg-[#14532D]/30 text-[#4ADE80]'
                  : 'border-[var(--cg-border)] bg-[var(--cg-bg)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
              }`}
            >
              {firebasePending ? (
                <CloudUpload className="w-3.5 h-3.5 animate-pulse" />
              ) : (
                <Cloud className="w-3.5 h-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setSettingsInitialTab('aparencia');
                setActiveSection('configuracoes');
              }}
              title="Configurações e personalização"
              aria-label="Configurações e personalização"
              data-custom-id="hdr:settings"
              data-custom-label="Configurações"
              data-custom-icon="settings"
              className={`p-1.5 rounded-lg border transition-colors ${
                activeSection === 'configuracoes'
                  ? 'border-[var(--cg-accent)] bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                  : 'border-[var(--cg-border)] bg-[var(--cg-bg)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
              }`}
            >
              <Settings className="w-3.5 h-3.5" />
            </button>
          </div>
        </header>

        {/* Active Viewport */}
        <main className="flex-1 min-h-0 overflow-hidden relative odira-bg-stage">
          <Suspense fallback={<ODirãLoadingFallback />}>
            {showEmptyHome && (
              <EmptyUniverseView
                settings={appSettings}
                existingUniverses={vault.universes}
                driveConnected={Boolean(firebaseUser)}
                driveLoggingIn={firebaseLoggingIn}
                driveUserEmail={firebaseUser?.email}
                localFolderStatus={localFolderStatus}
                onConnectDrive={handleFirebaseSignIn}
                onSignOutDrive={handleFirebaseSignOut}
                onOpenDriveSettings={() => {
                  setSettingsInitialTab('drive');
                  setActiveSection('configuracoes');
                }}
                onPickLocalFolder={handlePickLocalFolder}
                onClearLocalFolder={handleClearLocalFolder}
                onCreateUniverse={handleCreateWorkspace}
                onImportVaultFile={handleImportVaultFile}
                onOpenSettings={() => {
                  setSettingsInitialTab('aparencia');
                  setActiveSection('configuracoes');
                }}
              />
            )}

            {activeSection === 'configuracoes' && (
              <SettingsView
                settings={appSettings}
                universes={vault.universes}
                activeUniverseId={activeSpaceId}
                initialTab={settingsInitialTab}
                drivePanel={
                  <FirebaseCloudPanel
                    connected={Boolean(firebaseUser)}
                    userProfile={firebaseUser}
                    loggingIn={firebaseLoggingIn}
                    syncing={firebaseSyncing}
                    hasPending={firebasePending}
                    lastSyncedAt={firebaseLastSyncedAt}
                    errorMsg={firebaseError}
                    onSignIn={handleFirebaseSignIn}
                    onSignOut={handleFirebaseSignOut}
                    onSaveNow={handleSaveToFirebase}
                    onLoadFromCloud={handleLoadFromFirebase}
                  />
                }
                onUpdateSettings={handleUpdateSettings}
                onResetSettings={() =>
                  updateVault((prev) => ({ ...prev, settings: mergeSettings(DEFAULT_SETTINGS) }))
                }
                onOpenNewUniverse={() => setNewUniverseOpen(true)}
                onSwitchUniverse={handleSwitchUniverse}
                onRenameUniverse={handleRenameUniverse}
                onDuplicateUniverse={handleDuplicateUniverse}
                onDeleteUniverse={handleDeleteUniverse}
                onExportVaultJson={handleExportVaultJson}
                onImportVaultJson={handleImportVaultFile}
                onClearEntireVault={handleClearEntireVault}
                onPruneOrphanBlobs={() =>
                  pruneOrphanBlobs(collectReferencedBlobIds(vaultRef.current))
                }
                onNotify={showNotice}
              />
            )}

            {activeSection === 'chat' && (
              <GlobalChatView
                onRequestGoogleSignIn={handleFirebaseSignIn}
                onJoinGameInvite={(gameId) => {
                  ensureModuleAndOpen('casual', () => setActiveCasualGame(gameId));
                  showNotice('Abrindo jogo do convite!');
                }}
                shareableGalleryItems={activeGalleryData.items}
                shareableNotes={spaceNotes}
                shareableBooks={activeLibraryData.books}
                shareableTracks={activeMusicData.tracks}
                onNotify={showNotice}
              />
            )}

            {activeUniverse && activeSection === 'inicio' && (
              <>
                {/* MÓDULO 1: VISUAL */}
                {activeArtModule === 'visual' && (
                  <VisualModuleView
                    universeId={activeUniverse.id}
                    visualData={activeVisualData}
                    galleryData={activeGalleryData}
                    avatars={spaceAvatars}
                    characterNotes={spaceNotes.filter((n) => n.type === 'personagem')}
                    onUpdateVisual={handleUpdateVisual}
                    onUpdateGallery={handleUpdateGallery}
                    onSaveAvatar={handleSaveAvatar}
                    onDeleteAvatar={handleDeleteAvatar}
                    onApplyToCharacterNote={handleApplyAvatarToNote}
                    onJumpToModule={(mod) => ensureModuleAndOpen(mod)}
                    onNotify={showNotice}
                    onMajorChange={markMajorChange}
                  />
                )}

                {/* MÓDULO 2: LITERÁRIO */}
                {activeArtModule === 'literario' && (
                  <>
                    {literaryTool === 'biblioteca' && (
                      <LibraryView
                        data={activeLibraryData}
                        activeBookId={activeBookId}
                        onSelectBook={setActiveBookId}
                        onUpdateData={handleUpdateLibrary}
                        onNotify={showNotice}
                        onMajorChange={markMajorChange}
                      />
                    )}
                    {literaryTool === 'documentos' && (
                      <DocumentsView
                        notes={spaceNotes}
                        folders={spaceFolders}
                        activeNoteId={activeNoteId}
                        onSelectNote={setActiveNoteId}
                        onCreateDocument={(folderId) => {
                          setPendingDocFolderId(folderId ?? null);
                          setNewNoteOpen(true);
                        }}
                        onUpdateNote={handleUpdateNote}
                        onDeleteNote={handleDeleteNote}
                        onCreateFolder={(name, parentId) => {
                          const folder: VaultFolder = {
                            id: generateId('fld'),
                            universeId: activeUniverse.id,
                            name,
                            parentId: parentId ?? null,
                            order: spaceFolders.length,
                            createdAt: new Date().toISOString(),
                          };
                          updateVault(
                            (prev) => ({
                              ...prev,
                              folders: [...(prev.folders || []), folder],
                            }),
                            true
                          );
                        }}
                        onDeleteFolder={(folderId) => {
                          updateVault(
                            (prev) => ({
                              ...prev,
                              folders: (prev.folders || []).filter((f) => f.id !== folderId),
                              notes: prev.notes.map((n) =>
                                n.folderId === folderId ? { ...n, folderId: undefined } : n
                              ),
                            }),
                            true
                          );
                        }}
                        onExportNoteMd={(id) => {
                          const target = spaceNotes.find((n) => n.id === id);
                          if (!target) return;
                          triggerFileDownload(
                            `${target.title || 'documento'}.md`,
                            serializeNoteToMarkdown(target),
                            'text/markdown;charset=utf-8'
                          );
                          showNotice('Documento exportado em Markdown.');
                        }}
                        onNotify={showNotice}
                      />
                    )}
                    {literaryTool === 'worldbuilding' && (
                      <WorldBuildingView
                        activeSubTab={worldSubTab}
                        onChangeSubTab={setWorldSubTab}
                        universe={activeUniverse}
                        notes={spaceNotes}
                        events={spaceEvents}
                        maps={spaceMaps}
                        locations={spaceLocations}
                        darkMode={themePreset.dark}
                        settings={appSettings}
                        onSaveEvent={(ev: TimelineEvent) => {
                          updateVault((prev) => {
                            const exists = prev.timelineEvents.some((e) => e.id === ev.id);
                            return {
                              ...prev,
                              timelineEvents: exists
                                ? prev.timelineEvents.map((e) => (e.id === ev.id ? ev : e))
                                : [...prev.timelineEvents, ev],
                            };
                          });
                        }}
                        onDeleteEvent={(id) => {
                          updateVault((prev) => ({
                            ...prev,
                            timelineEvents: prev.timelineEvents.filter((e) => e.id !== id),
                          }));
                        }}
                        onUpdateEras={(eras: TimelineEra[]) => {
                          updateVault((prev) => ({
                            ...prev,
                            universes: prev.universes.map((u) =>
                              u.id === activeUniverse.id ? { ...u, eras } : u
                            ),
                          }));
                        }}
                        onSelectNote={(nid) => {
                          setActiveNoteId(nid);
                          setLiteraryTool('documentos');
                        }}
                        onCreateLinkedNote={handleCreateLinkedNote}
                        onCreateMap={(map: WorldMap) => {
                          updateVault((prev) => ({ ...prev, maps: [...prev.maps, map] }), true);
                        }}
                        onUpdateMap={(mapId, updater) => {
                          updateVault((prev) => ({
                            ...prev,
                            maps: prev.maps.map((m) => (m.id === mapId ? updater(m) : m)),
                          }));
                        }}
                        onDeleteMap={(mapId) => {
                          updateVault(
                            (prev) => ({
                              ...prev,
                              maps: prev.maps.filter((m) => m.id !== mapId),
                            }),
                            true
                          );
                        }}
                        onCreateLocation={(loc: WorldLocation) => {
                          updateVault(
                            (prev) => ({
                              ...prev,
                              locations: [...(prev.locations || []), loc],
                            }),
                            true
                          );
                        }}
                        onUpdateLocation={(id, patch) => {
                          updateVault((prev) => ({
                            ...prev,
                            locations: (prev.locations || []).map((l) =>
                              l.id === id ? { ...l, ...patch, updatedAt: new Date().toISOString() } : l
                            ),
                          }));
                        }}
                        onDeleteLocation={(id) => {
                          updateVault(
                            (prev) => ({
                              ...prev,
                              locations: (prev.locations || []).filter((l) => l.id !== id),
                            }),
                            true
                          );
                        }}
                      />
                    )}
                    {literaryTool === 'personagens' && (
                      <CharactersView
                        universeId={activeUniverse.id}
                        notes={spaceNotes}
                        avatars={spaceAvatars}
                        onCreateCharacter={() => {
                          const tpl =
                            NOTE_TEMPLATES.find((t) => t.id === 'tpl_personagem') ||
                            NOTE_TEMPLATES[0];
                          const created = createNoteFromTemplate(tpl, {
                            universeId: activeUniverse.id,
                            universeName: activeUniverse.name,
                            title: `Personagem ${spaceNotes.filter((n) => n.type === 'personagem').length + 1}`,
                          });
                          updateVault(
                            (prev) => ({ ...prev, notes: [created, ...prev.notes] }),
                            true
                          );
                          return created;
                        }}
                        onUpdateNote={handleUpdateNote}
                        onDeleteNote={handleDeleteNote}
                        onSaveAvatar={handleSaveAvatar}
                        onDeleteAvatar={handleDeleteAvatar}
                        onApplyAvatarToNote={handleApplyAvatarToNote}
                        onNotify={showNotice}
                      />
                    )}
                    {literaryTool === 'grafo' && (
                      <GraphAuditView
                        vault={vault}
                        universeId={activeUniverse.id}
                        universeName={activeUniverse.name}
                        notes={spaceNotes}
                        onSelectNote={(nid) => {
                          setActiveNoteId(nid);
                          setLiteraryTool('documentos');
                        }}
                        onCreateLinkedNote={handleCreateLinkedNote}
                        onRenameSupertag={(oldTag, newTag) => {
                          updateVault((prev) => ({
                            ...prev,
                            notes: prev.notes.map((n) =>
                              n.universeId === activeUniverse.id
                                ? {
                                    ...n,
                                    supertags: n.supertags.map((t) =>
                                      t === oldTag ? newTag : t
                                    ),
                                  }
                                : n
                            ),
                          }));
                        }}
                        onImportNote={(note) => {
                          updateVault(
                            (prev) => ({
                              ...prev,
                              notes: [{ ...note, universeId: activeUniverse.id }, ...prev.notes],
                            }),
                            true
                          );
                        }}
                        onImportVaultJson={(db) => setVault(normalizeLoadedVault(db))}
                        onClearVault={handleClearEntireVault}
                        onNotify={showNotice}
                        galleryItems={activeGalleryData.items}
                        moodboards={activeVisualData.moodboards}
                        books={activeLibraryData.books}
                        albums={activeMusicData.albums}
                        sfxItems={activeMusicData.sfxItems}
                        studioProjects={activeStudioData.projects}
                        crossLinks={vault.crossLinks || []}
                        onAddCrossLink={(link: CrossModuleLink) => {
                          updateVault(
                            (prev) => ({
                              ...prev,
                              crossLinks: [...(prev.crossLinks || []), link],
                            }),
                            true
                          );
                        }}
                        onRemoveCrossLink={(linkId) => {
                          updateVault(
                            (prev) => ({
                              ...prev,
                              crossLinks: (prev.crossLinks || []).filter((l) => l.id !== linkId),
                            }),
                            true
                          );
                        }}
                        onJumpToModuleItem={(mod) => ensureModuleAndOpen(mod)}
                      />
                    )}
                  </>
                )}

                {/* MÓDULO 3: MÚSICO */}
                {activeArtModule === 'musico' && (
                  <MusicModuleView
                    data={activeMusicData}
                    activeTool={musicTool}
                    connectedEmail={firebaseUser?.email}
                    onChangeTool={setMusicTool}
                    onUpdateData={handleUpdateMusic}
                    onNotify={showNotice}
                    onMajorChange={markMajorChange}
                  />
                )}

                {/* MÓDULO 4: CINEMÁTICO */}
                {activeArtModule === 'cinematico' && (
                  <StudioView
                    data={activeStudioData}
                    onUpdateData={handleUpdateStudio}
                    onNotify={showNotice}
                    onRequestGoogleSignIn={handleFirebaseSignIn}
                  />
                )}

                {/* MÓDULO 5: CASUAL */}
                {activeArtModule === 'casual' && (
                  <CasualGamesView
                    data={activeCasualData}
                    arkanyamonData={activeArkData}
                    activeGame={activeCasualGame}
                    onSelectGame={setActiveCasualGame}
                    onUpdateCasual={handleUpdateCasual}
                    onUpdateArkanyamon={handleUpdateArkanyamon}
                    onInviteFriend={() => {
                      setActiveSection('chat');
                      showNotice('Use "Convidar para Jogo" no Chat Global!');
                    }}
                    onNotify={showNotice}
                    onRequestGoogleSignIn={handleFirebaseSignIn}
                    onMajorChange={markMajorChange}
                  />
                )}

                {/* MÓDULO 6: PONTUAL */}
                {activeArtModule === 'pontual' && (
                  <>
                    {calendarSection === 'cal_inicio' && (
                      <CalendarHomeView
                        workspaceName={activeUniverse.name}
                        data={activeCalendarData}
                        onUpdateData={handleUpdateCalendar}
                        onNavigate={(sec) => {
                          setCalendarSection(sec);
                          if (sec === 'cal_horarios') setStudySubTab('horarios');
                          else if (sec === 'cal_professores') setStudySubTab('professores');
                        }}
                      />
                    )}
                    {calendarSection === 'cal_agenda' && (
                      <SamsungCalendarView
                        data={activeCalendarData}
                        onUpdateData={handleUpdateCalendar}
                        onOpenTimetable={() => {
                          setStudySubTab('horarios');
                          setCalendarSection('cal_estudos');
                        }}
                        onOpenProfessor={(pid) => {
                          setActiveProfessorId(pid);
                          setStudySubTab('professores');
                          setCalendarSection('cal_estudos');
                        }}
                      />
                    )}
                    {calendarSection === 'cal_tarefas' && (
                      <CalendarTodosView
                        data={activeCalendarData}
                        onUpdateData={handleUpdateCalendar}
                        onOpenProfessor={(pid) => {
                          setActiveProfessorId(pid);
                          setStudySubTab('professores');
                          setCalendarSection('cal_estudos');
                        }}
                      />
                    )}
                    {(calendarSection === 'cal_estudos' ||
                      calendarSection === 'cal_horarios' ||
                      calendarSection === 'cal_professores') && (
                      <StudiesHubView
                        data={activeCalendarData}
                        subTab={studySubTab}
                        onSelectSubTab={setStudySubTab}
                        activeProfessorId={activeProfessorId}
                        onSelectProfessorId={setActiveProfessorId}
                        activeStudyDocId={activeStudyDocId}
                        onSelectStudyDocId={setActiveStudyDocId}
                        onUpdateData={handleUpdateCalendar}
                        onCreateStudyDocForSubject={handleCreateStudyDocForSubject}
                        onCreateStudyDocForProfessor={(prof) =>
                          handleCreateStudyDocForSubject(prof.subject || prof.name, prof.id)
                        }
                        onOpenCalendar={() => setCalendarSection('cal_agenda')}
                      />
                    )}
                  </>
                )}
              </>
            )}
          </Suspense>
        </main>
      </div>

      {/* Modals & Overlays */}
      <CommandPalette
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        notes={spaceNotes}
        events={spaceEvents}
        maps={spaceMaps}
        trees={spaceTrees}
        settings={appSettings}
        onToggleFocus={() => undefined}
        onSelectNote={(noteId) => {
          setActiveNoteId(noteId);
          setLiteraryTool('documentos');
          ensureModuleAndOpen('literario');
        }}
        onNavigate={(sec) => {
          if (sec === 'chat' || sec === 'configuracoes') {
            setActiveSection(sec);
          } else if (sec === 'cronologia' || sec === 'mapas') {
            setWorldSubTab(sec === 'mapas' ? 'mapas' : 'cronologia');
            setLiteraryTool('worldbuilding');
            ensureModuleAndOpen('literario');
          } else if (sec === 'grafo') {
            setLiteraryTool('grafo');
            ensureModuleAndOpen('literario');
          } else if (sec === 'diario') {
            setCalendarSection('cal_agenda');
            ensureModuleAndOpen('pontual');
          } else {
            setActiveSection('inicio');
          }
        }}
        onOpenNewNote={() => setNewNoteOpen(true)}
        onOpenQuickCapture={() => setQuickCaptureOpen(true)}
        onExportJson={handleExportVaultJson}
      />

      <NewUniverseModal
        open={newUniverseOpen}
        existingUniverses={vault.universes}
        defaultModule={activeArtModule}
        onClose={() => setNewUniverseOpen(false)}
        onCreate={handleCreateWorkspace}
      />

      <NewNoteModal
        open={newNoteOpen}
        customTemplates={appSettings.customTemplates}
        onClose={() => {
          setNewNoteOpen(false);
          setPendingDocFolderId(null);
        }}
        onCreate={handleCreateNoteFromTemplate}
      />

      <QuickCaptureModal
        open={quickCaptureOpen}
        onClose={() => setQuickCaptureOpen(false)}
        onCaptureInbox={(text) => {
          if (!activeUniverse) return;
          updateVault((prev) => ({
            ...prev,
            inboxItems: [
              {
                id: generateId('inb'),
                universeId: activeUniverse.id,
                text,
                done: false,
                createdAt: new Date().toISOString(),
              },
              ...prev.inboxItems,
            ],
          }));
          showNotice('Ideia capturada no espaço!');
        }}
        onCaptureJournal={(text) => {
          if (!activeUniverse) return;
          const now = new Date();
          const date = toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
          handleUpdateCalendar((prev) => ({
            ...prev,
            todos: [
              {
                id: generateId('td'),
                text,
                checked: false,
                dueDate: date,
                priority: 'media',
                showOnCalendar: true,
                createdAt: now.toISOString(),
              },
              ...prev.todos,
            ],
          }));
          showNotice('Adicionado aos afazeres de hoje!');
        }}
      />

      <ODirãConfirmDialog
        open={Boolean(confirmDialog)}
        title={confirmDialog?.title || ''}
        message={confirmDialog?.message || ''}
        confirmLabel={confirmDialog?.confirmLabel || 'Confirmar'}
        onConfirm={() => confirmDialog?.onConfirm()}
        onCancel={() => setConfirmDialog(null)}
      />

      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 right-4 z-50 px-3.5 py-2 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] text-xs font-medium text-[var(--cg-ink)] shadow-2xl"
        >
          {notice}
        </div>
      )}
        </div>
      </div>
    </CustomizationProvider>
  );
}

function ODirãShell() {
  return <ODirãShellInner />;
}
