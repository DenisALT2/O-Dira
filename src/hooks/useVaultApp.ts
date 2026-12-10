import { useCallback, useEffect, useMemo, useRef, useState, type SetStateAction } from 'react';
import type {
  ActiveSection,
  AppSettings,
  ArkanyamonWorkspaceData,
  ArtModuleId,
  CalendarSection,
  CalendarWorkspaceData,
  CasualGameId,
  CasualWorkspaceData,
  CharacterAvatar,
  CrossModuleLink,
  GalleryWorkspaceData,
  LibraryWorkspaceData,
  LiterarySubTool,
  MusicSubTool,
  MusicWorkspaceData,
  StudioWorkspaceData,
  StudySubTab,
  TimelineEra,
  TimelineEvent,
  Universe,
  VaultDatabase,
  VaultFolder,
  VaultNote,
  VisualSubTool,
  VisualWorkspaceData,
  WorldBuildingSubTab,
  WorldLocation,
  WorldMap,
} from '../types/vault';
import {
  applySettingsToDocument,
  createEmptyVault,
  DEFAULT_SETTINGS,
  getThemePreset,
  mergeSettings,
} from '../data/settingsDefaults';
import {
  getArtModuleMeta,
  getUniverseModules,
  nextDefaultSpaceName,
  resolveAutoSpaceIcon,
} from '../data/workspaceFormats';
import { createNoteFromTemplate, NOTE_TEMPLATES, type NoteTemplate } from '../data/templates';
import {
  checkLocalFolderPermission,
  clearLocalVaultStorage,
  clearStoredDirectoryHandle,
  createWorkspaceStudioData,
  exportVaultBackupJson,
  getBlob,
  getStoredActiveSection,
  getStoredActiveUniverseId,
  getStoredDirectoryHandle,
  getStoredSettings,
  isLocalFolderSupported,
  loadVaultFromStorage,
  normalizeLoadedVault,
  parseImportedVaultJson,
  pruneVaultOrphanBlobs,
  readVaultFromLocalFolder,
  saveStoredSettings,
  saveVaultToStorage,
  setStoredActiveSection,
  setStoredActiveUniverseId,
  triggerFileDownload,
  verifyOrPickLocalFolder,
  writeVaultToLocalFolder,
  type LocalFolderStatus,
} from '../services/storageService';
import {
  deleteSpaceFromFirestore,
  firebaseGoogleSignIn,
  firebaseLogout,
  initFirebaseAuth,
  loadVaultFromFirestore,
  saveVaultToFirestore,
  toUserProfile,
  type AuthUserProfile,
} from '../services/firebaseService';
import { resolveBackgroundStyles, resolveWorkspaceBackground } from '../utils/customizationLogic';
import { generateId, serializeNoteToMarkdown, todayIsoDate } from '../utils/vaultLogic';
import {
  STUDY_COVER_COLORS,
  createDefaultCalendarData,
  normalizeCalendarData,
  toIsoDate,
} from '../utils/calendarLogic';
import {
  createDefaultLibraryData,
  normalizeLibraryData,
  normalizeStudioData,
} from '../utils/craftLogic';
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
} from '../utils/workspaceExtrasLogic';
import type { CreateWorkspacePayload } from '../components/EmptyUniverseView';
import type { SettingsTab } from '../components/SettingsView';
import type { ThematicBackgroundContext } from '../components/ThematicBackground';

export interface ConfirmDialogState {
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
}

export function useVaultApp() {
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
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);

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

  const showNotice = useCallback((msg: string) => {
    if (!vaultRef.current.settings?.interaction?.showToasts) return;
    setNotice(msg);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 3200);
    return () => clearTimeout(t);
  }, [notice]);

  const appSettings = useMemo(() => mergeSettings(vault.settings), [vault.settings]);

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
        setActiveArtModule(getUniverseModules(firstUniv)[0]);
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

  useEffect(() => {
    setStoredActiveSection(activeSection);
  }, [activeSection]);

  useEffect(() => {
    if (vault.activeUniverseId) {
      setStoredActiveUniverseId(vault.activeUniverseId);
    }
  }, [vault.activeUniverseId]);

  // Global keyboard shortcuts (Ctrl+K, Ctrl+Shift+N)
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
  }, [
    hydrated,
    firebaseUser,
    firebasePending,
    vault,
    appSettings.cloud?.autoSyncContinuous,
    appSettings.cloud?.autoSyncMajorChanges,
    appSettings.cloud?.autoSyncDelaySec,
  ]);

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

  // Local PC folder handlers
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
          if (
            fromFolder &&
            fromFolder.universes.length > 0 &&
            vaultRef.current.universes.length === 0
          ) {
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
    // Sync only when active space changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
      setLiteraryTool(created.type === 'personagem' ? 'personagens' : 'documentos');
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
      updateVault((prev) => ({ ...prev, notes: prev.notes.filter((n) => n.id !== id) }), true);
      if (activeNoteId === id) setActiveNoteId(null);
    },
    [updateVault, activeNoteId]
  );

  const handleExportNoteMd = useCallback(
    (id: string) => {
      const target = spaceNotes.find((n) => n.id === id);
      if (!target) return;
      triggerFileDownload(
        `${target.title || 'documento'}.md`,
        serializeNoteToMarkdown(target),
        'text/markdown;charset=utf-8'
      );
      showNotice('Documento exportado em Markdown.');
    },
    [spaceNotes, showNotice]
  );

  const handleCreateFolder = useCallback(
    (name: string, parentId?: string | null) => {
      if (!activeUniverse) return;
      const folder: VaultFolder = {
        id: generateId('fld'),
        universeId: activeUniverse.id,
        name,
        parentId: parentId ?? null,
        order: spaceFolders.length,
        createdAt: new Date().toISOString(),
      };
      updateVault((prev) => ({ ...prev, folders: [...(prev.folders || []), folder] }), true);
    },
    [activeUniverse, spaceFolders.length, updateVault]
  );

  const handleDeleteFolder = useCallback(
    (folderId: string) => {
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
    },
    [updateVault]
  );

  // Worldbuilding handlers
  const handleSaveEvent = useCallback(
    (ev: TimelineEvent) => {
      updateVault((prev) => {
        const exists = prev.timelineEvents.some((e) => e.id === ev.id);
        return {
          ...prev,
          timelineEvents: exists
            ? prev.timelineEvents.map((e) => (e.id === ev.id ? ev : e))
            : [...prev.timelineEvents, ev],
        };
      });
    },
    [updateVault]
  );

  const handleDeleteEvent = useCallback(
    (id: string) => {
      updateVault((prev) => ({
        ...prev,
        timelineEvents: prev.timelineEvents.filter((e) => e.id !== id),
      }));
    },
    [updateVault]
  );

  const handleUpdateEras = useCallback(
    (eras: TimelineEra[]) => {
      if (!activeUniverse) return;
      updateVault((prev) => ({
        ...prev,
        universes: prev.universes.map((u) => (u.id === activeUniverse.id ? { ...u, eras } : u)),
      }));
    },
    [activeUniverse, updateVault]
  );

  const handleCreateMap = useCallback(
    (map: WorldMap) => {
      updateVault((prev) => ({ ...prev, maps: [...prev.maps, map] }), true);
    },
    [updateVault]
  );

  const handleUpdateMap = useCallback(
    (mapId: string, updater: (m: WorldMap) => WorldMap) => {
      updateVault((prev) => ({
        ...prev,
        maps: prev.maps.map((m) => (m.id === mapId ? updater(m) : m)),
      }));
    },
    [updateVault]
  );

  const handleDeleteMap = useCallback(
    (mapId: string) => {
      updateVault((prev) => ({ ...prev, maps: prev.maps.filter((m) => m.id !== mapId) }), true);
    },
    [updateVault]
  );

  const handleCreateLocation = useCallback(
    (loc: WorldLocation) => {
      updateVault((prev) => ({ ...prev, locations: [...(prev.locations || []), loc] }), true);
    },
    [updateVault]
  );

  const handleUpdateLocation = useCallback(
    (id: string, patch: Partial<WorldLocation>) => {
      updateVault((prev) => ({
        ...prev,
        locations: (prev.locations || []).map((l) =>
          l.id === id ? { ...l, ...patch, updatedAt: new Date().toISOString() } : l
        ),
      }));
    },
    [updateVault]
  );

  const handleDeleteLocation = useCallback(
    (id: string) => {
      updateVault(
        (prev) => ({ ...prev, locations: (prev.locations || []).filter((l) => l.id !== id) }),
        true
      );
    },
    [updateVault]
  );

  const handleAddCrossLink = useCallback(
    (link: CrossModuleLink) => {
      updateVault((prev) => ({ ...prev, crossLinks: [...(prev.crossLinks || []), link] }), true);
    },
    [updateVault]
  );

  const handleRemoveCrossLink = useCallback(
    (linkId: string) => {
      updateVault(
        (prev) => ({
          ...prev,
          crossLinks: (prev.crossLinks || []).filter((l) => l.id !== linkId),
        }),
        true
      );
    },
    [updateVault]
  );

  // Backup & Vault CRUD
  const handleExportVaultJson = useCallback(() => {
    exportVaultBackupJson(vaultRef.current);
    showNotice('Backup completo exportado em JSON.');
  }, [showNotice]);

  const handleImportVaultFile = useCallback(
    (file: File) => {
      const reader = new FileReader();
      reader.onload = () => {
        const normalized = parseImportedVaultJson(String(reader.result || '{}'));
        if (!normalized) {
          showNotice('Arquivo JSON inválido para o O-Dirã.');
          return;
        }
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
      };
      reader.readAsText(file);
    },
    [markMajorChange, showNotice]
  );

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

  const handlePruneOrphanBlobs = useCallback(
    () => pruneVaultOrphanBlobs(vaultRef.current),
    []
  );

  // Pontual study helper
  const handleCreateStudyDocForSubject = useCallback(
    (subject: string, profId?: string) => {
      const id = generateId('sdoc');
      const now = new Date().toISOString();
      const coverColor =
        STUDY_COVER_COLORS[Math.floor(Math.random() * STUDY_COVER_COLORS.length)].hex;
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

  // Quick capture handlers
  const handleCaptureInbox = useCallback(
    (text: string) => {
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
    },
    [activeUniverse, updateVault, showNotice]
  );

  const handleCaptureJournal = useCallback(
    (text: string) => {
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
    },
    [activeUniverse, handleUpdateCalendar, showNotice]
  );

  // Resolve active per-workspace or global background
  const activeBgSectionKey =
    activeSection === 'chat'
      ? 'chat'
      : activeUniverse && activeSection === 'inicio'
        ? activeArtModule
        : !activeUniverse && activeSection !== 'configuracoes'
          ? 'home'
          : activeSection;

  const activeBgConfig = useMemo(
    () =>
      resolveWorkspaceBackground(appSettings, activeUniverse?.id || null, activeBgSectionKey),
    [appSettings, activeUniverse?.id, activeBgSectionKey]
  );

  useEffect(() => {
    document.documentElement.dataset.cgHasCustomBg = activeBgConfig.mode !== 'preset' ? '1' : '0';
  }, [activeBgConfig.mode]);

  const [bgBlobUrl, setBgBlobUrl] = useState<string | null>(null);
  const bgBlobId = activeBgConfig.mode === 'image' ? activeBgConfig.imageBlobId : undefined;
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
    () => resolveBackgroundStyles(activeBgConfig, bgBlobUrl),
    [activeBgConfig, bgBlobUrl]
  );

  const thematicBgContext: ThematicBackgroundContext = useMemo(() => {
    if (activeArtModule === 'literario') return literaryTool;
    return activeArtModule;
  }, [activeArtModule, literaryTool]);

  const themePreset = getThemePreset(appSettings.theme.preset);
  const showEmptyHome =
    !activeUniverse && activeSection !== 'chat' && activeSection !== 'configuracoes';

  return {
    vault,
    setVault,
    updateVault,
    appSettings,
    themePreset,
    resolvedBg,
    thematicBgContext,
    showEmptyHome,
    // Navigation
    activeSection,
    setActiveSection,
    activeArtModule,
    setActiveArtModule,
    settingsInitialTab,
    setSettingsInitialTab,
    mobileOpen,
    setMobileOpen,
    visualTool,
    setVisualTool,
    handleSelectVisualTool,
    literaryTool,
    setLiteraryTool,
    activeBookId,
    setActiveBookId,
    activeNoteId,
    setActiveNoteId,
    pendingDocFolderId,
    setPendingDocFolderId,
    worldSubTab,
    setWorldSubTab,
    musicTool,
    setMusicTool,
    activeCasualGame,
    setActiveCasualGame,
    calendarSection,
    setCalendarSection,
    studySubTab,
    setStudySubTab,
    activeProfessorId,
    setActiveProfessorId,
    activeStudyDocId,
    setActiveStudyDocId,
    // Modals & UI feedback
    searchOpen,
    setSearchOpen,
    newUniverseOpen,
    setNewUniverseOpen,
    newNoteOpen,
    setNewNoteOpen,
    quickCaptureOpen,
    setQuickCaptureOpen,
    notice,
    showNotice,
    confirmDialog,
    setConfirmDialog,
    // Cloud & local folder
    firebaseUser,
    firebaseLoggingIn,
    firebaseSyncing,
    firebasePending,
    firebaseLastSyncedAt,
    firebaseError,
    handleFirebaseSignIn,
    handleFirebaseSignOut,
    handleSaveToFirebase,
    handleLoadFromFirebase,
    markMajorChange,
    localFolderStatus,
    handlePickLocalFolder,
    handleClearLocalFolder,
    // Space & slices
    activeUniverse,
    activeSpaceId,
    spaceNotes,
    spaceFolders,
    spaceAvatars,
    spaceEvents,
    spaceMaps,
    spaceLocations,
    spaceTrees,
    activeVisualData,
    activeGalleryData,
    activeLibraryData,
    activeMusicData,
    activeStudioData,
    activeCasualData,
    activeArkData,
    activeCalendarData,
    // Handlers
    handleSwitchUniverse,
    handleCreateWorkspace,
    handleToggleSpaceModule,
    ensureModuleAndOpen,
    handleUpdateVisual,
    handleUpdateGallery,
    handleUpdateLibrary,
    handleUpdateMusic,
    handleUpdateStudio,
    handleUpdateCasual,
    handleUpdateArkanyamon,
    handleUpdateCalendar,
    handleSaveAvatar,
    handleDeleteAvatar,
    handleApplyAvatarToNote,
    handleCreateNoteFromTemplate,
    handleCreateLinkedNote,
    handleUpdateNote,
    handleDeleteNote,
    handleExportNoteMd,
    handleCreateFolder,
    handleDeleteFolder,
    handleSaveEvent,
    handleDeleteEvent,
    handleUpdateEras,
    handleCreateMap,
    handleUpdateMap,
    handleDeleteMap,
    handleCreateLocation,
    handleUpdateLocation,
    handleDeleteLocation,
    handleAddCrossLink,
    handleRemoveCrossLink,
    handleExportVaultJson,
    handleImportVaultFile,
    handleUpdateSettings,
    handleRenameUniverse,
    handleDuplicateUniverse,
    handleDeleteUniverse,
    handleClearEntireVault,
    handlePruneOrphanBlobs,
    handleCreateStudyDocForSubject,
    handleCaptureInbox,
    handleCaptureJournal,
  };
}
