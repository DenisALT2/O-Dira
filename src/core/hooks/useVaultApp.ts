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
  ConlangDictionary,
  CrossModuleLink,
  GalleryWorkspaceData,
  LibraryWorkspaceData,
  LiterarySubTool,
  MusicSubTool,
  MusicWorkspaceData,
  QuickNoteItem,
  StudioWorkspaceData,
  StudySubTab,
  TimelineEra,
  TimelineEvent,
  Universe,
  VaultDatabase,
  VaultFolder,
  VaultMergeRecoveryItem,
  VaultNote,
  VisualSubTool,
  VisualWorkspaceData,
  WorldBibleEntry,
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
import { QUIME_SPAWN } from '../../modules/casual/quime/quimeMapData';
import {
  getArtModuleMeta,
  getUniverseModules,
  nextDefaultSpaceName,
  resolveAutoSpaceIcon,
} from '../registry/workspaceFormats';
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
  broadcastVaultSyncEvent,
  saveStoredSettings,
  saveVaultToStorage,
  setStoredActiveSection,
  setStoredActiveUniverseId,
  STORAGE_QUOTA_EXCEEDED_EVENT,
  subscribeVaultSyncChannel,
  triggerFileDownload,
  verifyOrPickLocalFolder,
  withDriveSyncLeaderLock,
  writeVaultToLocalFolder,
  type LocalFolderStatus,
} from '../../services/storageService';
import {
  firebaseGoogleSignIn,
  firebaseLogout,
  FIRESTORE_QUOTA_WARNING,
  getFirestoreCircuitState,
  initFirebaseAuth,
  subscribeFirestoreCircuit,
  toUserProfile,
  trySilentDriveTokenRefresh,
  type AuthUserProfile,
} from '../../services/firebaseService';
import {
  clearCachedDriveFolders,
  connectGoogleDriveWithCodeClient,
  createDebouncedVaultSaver,
  DRIVE_DEBOUNCE_MS,
  DRIVE_ROOT_FOLDER_NAME,
  DriveAuthExpiredError,
  DriveConflictError,
  ensureDriveVaultFolders,
  getValidDriveToken,
  getPendingDriveSync,
  hasDriveConnection,
  loadVaultFromDrive,
  mergeVaultDatabases,
  readCachedDriveFolders,
  saveVaultToDrive,
  setPendingDriveSync,
  type DebouncedVaultSaver,
} from '../../services/driveService';
import type { GlobalSearchTarget } from '../../shared/components/CommandPalette';
import { resolveBackgroundStyles, resolveWorkspaceBackground } from '../../shared/utils/customizationLogic';
import { generateId, serializeNoteToMarkdown, todayIsoDate } from '../../shared/utils/vaultLogic';
import { normalizeLiteraryNavigation } from '../../shared/utils/literaryLogic';
import { resolveEffectiveDisplayName } from '../../shared/utils/mediaConvert';
import { createQuickNoteItem } from '../../shared/utils/reorderLogic';
import {
  STUDY_COVER_COLORS,
  createDefaultCalendarData,
  normalizeCalendarData,
  toIsoDate,
} from '../../shared/utils/calendarLogic';
import {
  createDefaultLibraryData,
  normalizeLibraryData,
  normalizeStudioData,
} from '../../shared/utils/craftLogic';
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
} from '../../shared/utils/workspaceExtrasLogic';
import type { CreateWorkspacePayload } from '../../space/EmptyUniverseView';
import type { SettingsTab } from '../../space/SettingsView';
import type { ThematicBackgroundContext } from '../../shared/components/ThematicBackground';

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
  const [activeArtModule, setActiveArtModule] = useState<ArtModuleId>('base');
  const [settingsInitialTab, setSettingsInitialTab] = useState<SettingsTab>('aparencia');
  const [mobileOpen, setMobileOpen] = useState(false);

  // Per-module navigation states
  const [visualTool, setVisualTool] = useState<VisualSubTool>('inicio');
  const [literaryTool, setLiteraryTool] = useState<LiterarySubTool>('inicio');
  const [activeBookId, setActiveBookId] = useState<string | null>(null);
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [pendingDocFolderId, setPendingDocFolderId] = useState<string | null>(null);
  const [worldSubTab, setWorldSubTab] = useState<WorldBuildingSubTab>('biblia');
  const [focusedBibleId, setFocusedBibleId] = useState<string | null>(null);
  const [musicTool, setMusicTool] = useState<MusicSubTool>('inicio');
  const [activeCasualGame, setActiveCasualGame] = useState<CasualGameId>('arkanyamon');
  const [casualShowHub, setCasualShowHub] = useState<boolean>(true);
  const [quimeHighlightTarget, setQuimeHighlightTarget] = useState<{ id: string; ts: number } | null>(null);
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

  // Google Auth + Google Drive Vault sync state + Firestore circuit breaker
  const [firebaseUser, setFirebaseUser] = useState<AuthUserProfile | null>(null);
  const [firebaseLoggingIn, setFirebaseLoggingIn] = useState(false);
  const [driveConnected, setDriveConnected] = useState<boolean>(() => hasDriveConnection());
  const [driveFolderId, setDriveFolderId] = useState<string | null>(null);
  const [firebaseSyncing, setFirebaseSyncing] = useState(false);
  const [firebasePending, setFirebasePending] = useState(false);
  const [firebaseLastSyncedAt, setFirebaseLastSyncedAt] = useState<string | null>(null);
  const [firebaseError, setFirebaseError] = useState<string | null>(null);
  const [firestoreCircuitOpen, setFirestoreCircuitOpen] = useState<boolean>(
    () => getFirestoreCircuitState().open
  );
  const autoCloudCheckedUidRef = useRef<string | null>(null);
  const driveSaverRef = useRef<DebouncedVaultSaver<VaultDatabase> | null>(null);
  const activeUidRef = useRef<string | null>(null);
  activeUidRef.current = firebaseUser?.uid ?? null;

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

  // Persist vault to IndexedDB / localStorage on changes (Offline-First, commit-confirmed)
  const autoSaveDelayMs = Math.max(50, Math.min(2000, Number(vault.settings?.interaction?.autoSaveMs ?? 120)));

  useEffect(() => {
    if (!hydrated) return;
    const t = setTimeout(() => {
      void saveVaultToStorage(vault).then((res) => {
        if (res.committed) {
          broadcastVaultSyncEvent('vault_saved');
          setPendingDriveSync(true);
          if (activeUidRef.current) {
            setFirebasePending(true);
          }
        } else if (res.quotaExceeded) {
          showNotice('Armazenamento local cheio (QuotaExceededError). Libere espaço ou exporte backup.');
        }
      });
    }, autoSaveDelayMs);
    return () => clearTimeout(t);
  }, [vault, hydrated, showNotice, autoSaveDelayMs]);

  // Multi-tab coordination via BroadcastChannel('odira-vault-sync') + quota alerts
  useEffect(() => {
    const unsubChannel = subscribeVaultSyncChannel((msg) => {
      if (msg.type === 'drive_synced') {
        setPendingDriveSync(false);
        setFirebasePending(false);
        setFirebaseLastSyncedAt(msg.updatedAt);
      }
    });
    const onQuota = (ev: Event) => {
      const detail = (ev as CustomEvent<{ message?: string }>).detail;
      showNotice(detail?.message || 'Armazenamento local cheio (QuotaExceededError).');
    };
    window.addEventListener(STORAGE_QUOTA_EXCEEDED_EVENT, onQuota);
    return () => {
      unsubChannel();
      window.removeEventListener(STORAGE_QUOTA_EXCEEDED_EVENT, onQuota);
    };
  }, [showNotice]);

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

  // Subscribe to Firestore quota circuit breaker
  useEffect(() => {
    const unsubscribe = subscribeFirestoreCircuit((state) => {
      setFirestoreCircuitOpen(state.open);
      if (state.open) {
        showNotice(FIRESTORE_QUOTA_WARNING);
      }
    });
    return unsubscribe;
  }, [showNotice]);

  // Configure 8-second debounced Google Drive vault saver with hash/diff check
  const driveAutoDelayMs = Math.max(
    1000,
    (appSettings.cloud?.autoSyncDelaySec ?? DRIVE_DEBOUNCE_MS / 1000) * 1000
  );

  useEffect(() => {
    const prevHash = driveSaverRef.current?.getLastHash() ?? null;
    driveSaverRef.current?.cancel();

    const saver = createDebouncedVaultSaver<VaultDatabase>(
      async (data, _hash, force) => {
        const uid = activeUidRef.current;
        if (!uid || !hasDriveConnection()) return;
        const lockOutcome = await withDriveSyncLeaderLock(async () => {
          setFirebaseSyncing(true);
          try {
            const result = await saveVaultToDrive(data, {
              force,
              userKey: uid,
            });
            setPendingDriveSync(false);
            setFirebasePending(false);
            setFirebaseError(null);
            if (!result.skipped) {
              setFirebaseLastSyncedAt(result.syncedAt);
              broadcastVaultSyncEvent('drive_synced', result.hash);
            }
            const cached = readCachedDriveFolders(uid);
            if (cached?.rootFolderId) {
              setDriveFolderId(cached.rootFolderId);
            }
          } catch (err) {
            if (err instanceof DriveConflictError) {
              try {
                const remote = await loadVaultFromDrive(uid);
                if (remote?.vault) {
                  const merged = normalizeLoadedVault(
                    mergeVaultDatabases(vaultRef.current, remote.vault)
                  );
                  setVault(merged);
                  await saveVaultToStorage(merged);
                  const mergedRes = await saveVaultToDrive(merged, {
                    force: true,
                    skipPreflight: true,
                    userKey: uid,
                  });
                  setPendingDriveSync(false);
                  setFirebasePending(false);
                  setFirebaseError(null);
                  setFirebaseLastSyncedAt(mergedRes.syncedAt);
                  broadcastVaultSyncEvent('drive_synced', mergedRes.hash);
                  return;
                }
              } catch (mergeErr) {
                setFirebaseError(
                  mergeErr instanceof Error
                    ? mergeErr.message
                    : 'Erro ao mesclar alterações do Google Drive.'
                );
                return;
              }
              setFirebaseError(err.message);
              return;
            }
            if (err instanceof DriveAuthExpiredError) {
              setDriveConnected(false);
            }
            setFirebaseError(
              err instanceof Error ? err.message : 'Erro ao sincronizar no Google Drive.'
            );
            throw err;
          } finally {
            setFirebaseSyncing(false);
          }
        });
        if (!lockOutcome.acquired) {
          // Another tab is currently leader for odira-drive-sync
          return;
        }
      },
      driveAutoDelayMs,
      {
        onSkipped: () => {
          setPendingDriveSync(false);
          setFirebasePending(false);
        },
      }
    );

    if (prevHash) {
      saver.setLastHash(prevHash);
    }
    driveSaverRef.current = saver;

    return () => {
      saver.cancel();
    };
  }, [driveAutoDelayMs]);

  // Firebase Auth persistent session observer (Firestore kept lightweight; Vault uses Google Drive)
  useEffect(() => {
    const runBackgroundDriveSync = (uid: string) => {
      if (autoCloudCheckedUidRef.current === uid) return;
      autoCloudCheckedUidRef.current = uid;
      void ensureDriveVaultFolders(uid)
        .then((folders) => {
          setDriveFolderId(folders.rootFolderId);
          return loadVaultFromDrive(uid);
        })
        .then((loaded) => {
          if (loaded && loaded.vault.universes.length > 0) {
            driveSaverRef.current?.setLastHash(loaded.hash);
            if (vaultRef.current.universes.length === 0) {
              const normalized = normalizeLoadedVault(loaded.vault);
              setVault(normalized);
              const u =
                normalized.universes.find((x) => x.id === normalized.activeUniverseId) ||
                normalized.universes[0];
              if (u) setActiveArtModule(getUniverseModules(u)[0]);
              setFirebaseLastSyncedAt(new Date().toISOString());
              setPendingDriveSync(false);
              showNotice(`Cofre restaurado automaticamente de "${DRIVE_ROOT_FOLDER_NAME}".`);
              return;
            }
          }
          // If offline changes were queued in IndexedDB while disconnected, flush them now
          if (getPendingDriveSync()) {
            setFirebasePending(true);
            driveSaverRef.current?.schedule(vaultRef.current);
          }
        })
        .catch((err) => {
          if (err instanceof DriveAuthExpiredError) {
            setDriveConnected(false);
          }
        });
    };

    const unsubscribe = initFirebaseAuth(
      (user) => {
        const profile = toUserProfile(user);
        setFirebaseUser(profile);
        setFirebaseError(null);
        const tokenReady = hasDriveConnection();
        setDriveConnected(tokenReady);

        if (getPendingDriveSync()) {
          setFirebasePending(true);
        }

        const cachedFolders = readCachedDriveFolders(user.uid);
        setDriveFolderId(cachedFolders?.rootFolderId || null);

        if (tokenReady) {
          runBackgroundDriveSync(user.uid);
        } else {
          // Silently renew via HttpOnly refresh_token cookie (/api/drive-token).
          // Only show "Reconectar permissão do Drive" if the endpoint returns 401 (needsReconnect).
          void getValidDriveToken({ uid: user.uid, email: user.email || '' })
            .then(() => {
              setDriveConnected(true);
              runBackgroundDriveSync(user.uid);
            })
            .catch(() => {
              setDriveConnected(false);
            });
        }
      },
      () => {
        setFirebaseUser(null);
        setDriveConnected(false);
        setDriveFolderId(null);
        setFirebasePending(false);
        driveSaverRef.current?.cancel();
        autoCloudCheckedUidRef.current = null;
      }
    );
    return unsubscribe;
  }, [showNotice]);

  // Explicit user-gesture GIS renewal for the discreet "Sincronizar Drive" pill
  const handleDrivePillSync = useCallback(async () => {
    if (!firebaseUser?.uid || !firebaseUser.email) {
      showNotice('Entre com sua conta Google para sincronizar o Drive.');
      return;
    }
    setFirebaseSyncing(true);
    try {
      let refreshed = await trySilentDriveTokenRefresh(firebaseUser.uid, firebaseUser.email);
      if (!refreshed) {
        refreshed = await connectGoogleDriveWithCodeClient(firebaseUser.uid, firebaseUser.email);
      }
      if (!refreshed) {
        setDriveConnected(false);
        showNotice('Reconectar permissão do Drive para sincronizar.');
        return;
      }
      setDriveConnected(true);
      setFirebaseError(null);
      const result = await saveVaultToDrive(vaultRef.current, {
        force: true,
        userKey: firebaseUser.uid,
        explicitToken: refreshed,
      });
      setPendingDriveSync(false);
      setFirebasePending(false);
      setFirebaseLastSyncedAt(result.syncedAt);
      broadcastVaultSyncEvent('drive_synced', result.hash);
      showNotice('Cofre sincronizado com o Google Drive!');
    } catch (err) {
      if (err instanceof DriveConflictError) {
        try {
          const remote = await loadVaultFromDrive(firebaseUser.uid);
          if (remote?.vault) {
            const merged = normalizeLoadedVault(
              mergeVaultDatabases(vaultRef.current, remote.vault)
            );
            setVault(merged);
            await saveVaultToStorage(merged);
            const mergedRes = await saveVaultToDrive(merged, {
              force: true,
              skipPreflight: true,
              userKey: firebaseUser.uid,
            });
            setPendingDriveSync(false);
            setFirebasePending(false);
            setFirebaseError(null);
            setFirebaseLastSyncedAt(mergedRes.syncedAt);
            broadcastVaultSyncEvent('drive_synced', mergedRes.hash);
            showNotice('Cofre sincronizado e mesclado automaticamente!');
            return;
          }
        } catch (mergeErr) {
          const msg =
            mergeErr instanceof Error ? mergeErr.message : 'Erro ao mesclar cofres do Drive.';
          setFirebaseError(msg);
          showNotice(msg);
          return;
        }
      }
      setFirebaseError(err instanceof Error ? err.message : 'Erro ao sincronizar Drive.');
      showNotice(err instanceof Error ? err.message : 'Erro ao sincronizar Drive.');
    } finally {
      setFirebaseSyncing(false);
    }
  }, [firebaseUser, showNotice]);

  // Schedule 8s debounced Google Drive auto-save when connected and changes are pending
  useEffect(() => {
    if (!hydrated || !firebaseUser || !driveConnected || !firebasePending) return;
    const autoEnabled =
      appSettings.cloud?.autoSyncContinuous !== false || appSettings.cloud?.autoSyncMajorChanges;
    if (!autoEnabled) return;
    driveSaverRef.current?.schedule(vault);
  }, [
    hydrated,
    firebaseUser,
    driveConnected,
    firebasePending,
    vault,
    appSettings.cloud?.autoSyncContinuous,
    appSettings.cloud?.autoSyncMajorChanges,
    driveAutoDelayMs,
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
      } else if (firebaseUser && vaultRef.current.settings?.cloud?.autoSyncContinuous !== false) {
        setFirebasePending(true);
      }
    },
    [firebaseUser]
  );

  // Google Auth + Drive handlers
  const handleFirebaseSignIn = useCallback(async (): Promise<{
    uid: string;
    hasDriveToken: boolean;
  } | null> => {
    setFirebaseLoggingIn(true);
    setFirebaseError(null);
    try {
      const { user, accessToken: firebaseAccessToken } = await firebaseGoogleSignIn();
      const profile = toUserProfile(user);
      setFirebaseUser(profile);
      // Obtain offline refresh_token via GIS initCodeClient -> POST /api/drive-token ({ action: 'exchange' })
      const exchangedToken = await connectGoogleDriveWithCodeClient(user.uid, user.email || '');
      const accessToken = exchangedToken || firebaseAccessToken;
      const tokenAvailable = Boolean(accessToken || hasDriveConnection());
      setDriveConnected(tokenAvailable);

      if (tokenAvailable) {
        try {
          const folders = await ensureDriveVaultFolders(user.uid, accessToken);
          setDriveFolderId(folders.rootFolderId);
          autoCloudCheckedUidRef.current = user.uid;

          const existing = await loadVaultFromDrive(user.uid, accessToken);
          if (existing && existing.vault.universes.length > 0) {
            driveSaverRef.current?.setLastHash(existing.hash);
            if (vaultRef.current.universes.length === 0) {
              const normalized = normalizeLoadedVault(existing.vault);
              setVault(normalized);
              const u =
                normalized.universes.find((x) => x.id === normalized.activeUniverseId) ||
                normalized.universes[0];
              if (u) setActiveArtModule(getUniverseModules(u)[0]);
              setFirebaseLastSyncedAt(new Date().toISOString());
              showNotice(
                `Conectado! Cofre restaurado da pasta "${DRIVE_ROOT_FOLDER_NAME}" no Google Drive.`
              );
              return { uid: user.uid, hasDriveToken: true };
            }
          }
          showNotice(`Conectado! Pasta "${DRIVE_ROOT_FOLDER_NAME}" pronta no Google Drive.`);
        } catch (driveErr) {
          const msg =
            driveErr instanceof Error
              ? driveErr.message
              : 'Conectado ao Google, mas não foi possível acessar o Google Drive.';
          setFirebaseError(msg);
          showNotice(msg);
        }
      } else {
        showNotice('Conectado ao Google. Autorize o acesso ao Drive para sincronizar o cofre.');
      }
      return { uid: user.uid, hasDriveToken: tokenAvailable };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Não foi possível entrar com o Google.';
      setFirebaseError(msg);
      showNotice(msg);
      return null;
    } finally {
      setFirebaseLoggingIn(false);
    }
  }, [showNotice]);

  const handleFirebaseSignOut = useCallback(async () => {
    const uid = activeUidRef.current;
    try {
      driveSaverRef.current?.cancel();
      if (uid) clearCachedDriveFolders(uid);
      await firebaseLogout();
      setFirebaseUser(null);
      setDriveConnected(false);
      setDriveFolderId(null);
      setFirebasePending(false);
      setFirebaseError(null);
      showNotice('Sessão Google e Google Drive encerrada.');
    } catch {
      showNotice('Erro ao encerrar sessão.');
    }
  }, [showNotice]);

  const executeForceDriveSync = useCallback(
    async (uid: string) => {
      setFirebaseSyncing(true);
      setFirebaseError(null);
      try {
        const result = await saveVaultToDrive(vaultRef.current, {
          force: true,
          userKey: uid,
        });
        driveSaverRef.current?.setLastHash(result.hash);
        const cached = readCachedDriveFolders(uid);
        if (cached?.rootFolderId) {
          setDriveFolderId(cached.rootFolderId);
        }
        setDriveConnected(true);
        setFirebasePending(false);
        setFirebaseLastSyncedAt(result.syncedAt);
        showNotice(`Cofre sincronizado na pasta "${DRIVE_ROOT_FOLDER_NAME}" no Google Drive.`);
      } catch (err) {
        if (err instanceof DriveAuthExpiredError) {
          setDriveConnected(false);
        }
        const msg = err instanceof Error ? err.message : 'Erro ao sincronizar no Google Drive.';
        setFirebaseError(msg);
        showNotice(msg);
      } finally {
        setFirebaseSyncing(false);
      }
    },
    [showNotice]
  );

  const handleSaveToFirebase = useCallback(async () => {
    let targetUid = activeUidRef.current;
    if (!targetUid || !hasDriveConnection()) {
      const auth = await handleFirebaseSignIn();
      if (!auth || !auth.hasDriveToken) return;
      targetUid = auth.uid;
    }

    if (vaultRef.current.settings?.cloud?.confirmBeforeSync) {
      const uidForConfirm = targetUid;
      setConfirmDialog({
        title: `Sincronizar com "${DRIVE_ROOT_FOLDER_NAME}"?`,
        message: 'Isso enviará o estado atual do seu cofre (odira-vault.json) para o Google Drive.',
        confirmLabel: 'Sincronizar agora',
        onConfirm: () => {
          setConfirmDialog(null);
          void executeForceDriveSync(uidForConfirm);
        },
      });
      return;
    }

    await executeForceDriveSync(targetUid);
  }, [executeForceDriveSync, handleFirebaseSignIn]);

  const applyCloudRestore = useCallback(
    (cloudVault: VaultDatabase, hash?: string) => {
      const normalized = normalizeLoadedVault(cloudVault);
      setVault(normalized);
      const u =
        normalized.universes.find((x) => x.id === normalized.activeUniverseId) ||
        normalized.universes[0];
      if (u) setActiveArtModule(getUniverseModules(u)[0]);
      if (hash) {
        driveSaverRef.current?.setLastHash(hash);
      }
      setFirebasePending(false);
      setFirebaseLastSyncedAt(new Date().toISOString());
      showNotice(`Cofre restaurado da pasta "${DRIVE_ROOT_FOLDER_NAME}".`);
    },
    [showNotice]
  );

  const handleLoadFromFirebase = useCallback(async () => {
    let targetUid = activeUidRef.current;
    if (!targetUid || !hasDriveConnection()) {
      const auth = await handleFirebaseSignIn();
      if (!auth || !auth.hasDriveToken) return;
      targetUid = auth.uid;
    }

    setFirebaseSyncing(true);
    setFirebaseError(null);
    try {
      const loaded = await loadVaultFromDrive(targetUid);
      if (!loaded || loaded.vault.universes.length === 0) {
        showNotice(`Nenhum cofre salvo encontrado em "${DRIVE_ROOT_FOLDER_NAME}".`);
        return;
      }
      if (vaultRef.current.universes.length > 0) {
        setConfirmDialog({
          title: 'Restaurar cofre do Google Drive?',
          message: `Você já possui espaços neste dispositivo. Deseja substituir pelo odira-vault.json salvo em "${DRIVE_ROOT_FOLDER_NAME}"?`,
          confirmLabel: 'Sim, restaurar do Drive',
          onConfirm: () => {
            applyCloudRestore(loaded.vault, loaded.hash);
            setConfirmDialog(null);
          },
        });
      } else {
        applyCloudRestore(loaded.vault, loaded.hash);
      }
    } catch (err) {
      if (err instanceof DriveAuthExpiredError) {
        setDriveConnected(false);
      }
      const msg = err instanceof Error ? err.message : 'Falha ao carregar cofre do Google Drive.';
      setFirebaseError(msg);
      showNotice(msg);
    } finally {
      setFirebaseSyncing(false);
    }
  }, [applyCloudRestore, handleFirebaseSignIn, showNotice]);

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

  const resetModuleToHome = useCallback(
    (modId: ArtModuleId, overrideSpaceId?: string) => {
      const sid =
        overrideSpaceId ||
        vaultRef.current.activeUniverseId ||
        vaultRef.current.universes[0]?.id ||
        '';
      switch (modId) {
        case 'visual': {
          setVisualTool('inicio');
          if (sid) {
            const cur = normalizeVisualData(vaultRef.current.visualData?.[sid]);
            if (cur.activeTool !== 'inicio') {
              updateVault((prev) => ({
                ...prev,
                visualData: {
                  ...(prev.visualData || {}),
                  [sid]: {
                    ...normalizeVisualData(prev.visualData?.[sid]),
                    activeTool: 'inicio',
                  },
                },
              }));
            }
          }
          break;
        }
        case 'literario':
          setLiteraryTool('inicio');
          break;
        case 'musico':
          setMusicTool('inicio');
          break;
        case 'casual':
          setCasualShowHub(true);
          break;
        case 'pontual':
          setCalendarSection('cal_inicio');
          break;
        case 'base':
        default:
          break;
      }
    },
    [updateVault]
  );

  const handleSelectArtModule = useCallback(
    (modId: ArtModuleId) => {
      resetModuleToHome(modId);
      setActiveArtModule(modId);
      setActiveSection('inicio');
    },
    [resetModuleToHome]
  );

  const handleSwitchUniverse = useCallback(
    (id: string) => {
      const target = vaultRef.current.universes.find((u) => u.id === id);
      if (!target) return;
      updateVault((prev) => ({ ...prev, activeUniverseId: id }));
      const mods = getUniverseModules(target);
      resetModuleToHome(mods[0], id);
      setActiveArtModule(mods[0]);
      setActiveSection('inicio');
      setActiveNoteId(null);
      setActiveBookId(null);
    },
    [updateVault, resetModuleToHome]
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
            [spaceId]: createWorkspaceStudioData('inicio'),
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
      setLiteraryTool('inicio');
      setMusicTool('inicio');
      setActiveCasualGame('arkanyamon');
      setCasualShowHub(true);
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
        resetModuleToHome(next[0]);
        setActiveArtModule(next[0]);
        setActiveSection('inicio');
      } else if (!current.includes(modId)) {
        resetModuleToHome(modId);
        setActiveArtModule(modId);
        setActiveSection('inicio');
      }
    },
    [activeUniverse, activeArtModule, updateVault, showNotice, resetModuleToHome]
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
  const spaceBibleEntries = useMemo(
    () => (vault.worldBibleEntries || []).filter((e) => e.universeId === activeSpaceId),
    [vault.worldBibleEntries, activeSpaceId]
  );
  const spaceConlangDictionaries = useMemo(
    () => (vault.conlangDictionaries || []).filter((d) => d.universeId === activeSpaceId),
    [vault.conlangDictionaries, activeSpaceId]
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

  const handleResetQuimePosition = useCallback(() => {
    if (!activeSpaceId) return;
    handleUpdateCasual((prev) => ({
      ...prev,
      quime: prev.quime
        ? {
            ...prev.quime,
            playerX: QUIME_SPAWN.x,
            playerY: QUIME_SPAWN.y,
            facing: 'down',
          }
        : undefined,
    }));
    showNotice('Posição em Quimê redefinida para a Praça Central.');
  }, [activeSpaceId, handleUpdateCasual, showNotice]);

  const handleRestoreMergeRecoveryItem = useCallback(
    (item: VaultMergeRecoveryItem) => {
      if (!item || !item.snapshot || typeof item.snapshot !== 'object') {
        showNotice('Snapshot inválido para restauração.');
        return;
      }
      const collection = item.collection;
      const snapObj = { ...(item.snapshot as Record<string, unknown>), updatedAt: new Date().toISOString() };
      const topLevelArrays = new Set([
        'universes',
        'notes',
        'folders',
        'locations',
        'worldBibleEntries',
        'conlangDictionaries',
        'characterAvatars',
        'timelineEvents',
        'maps',
        'genealogyTrees',
        'whiteboards',
        'standaloneTasks',
        'inboxItems',
        'quickNotes',
        'crossLinks',
      ]);

      updateVault((prev) => {
        if (!topLevelArrays.has(collection)) return prev;
        const list = ((prev as unknown as Record<string, unknown>)[collection] as Array<Record<string, unknown>> | undefined) || [];
        const exists = list.some((entry) => entry && entry.id === item.entityId);
        const nextList = exists
          ? list.map((entry) => (entry && entry.id === item.entityId ? snapObj : entry))
          : [...list, snapObj];
        const nextTombstones = { ...(prev.tombstones || {}) };
        delete nextTombstones[`${collection}:${item.entityId}`];
        return {
          ...prev,
          tombstones: nextTombstones,
          [collection]: nextList,
        };
      });
      markMajorChange();
      showNotice(`Versão de "${item.title}" restaurada no cofre.`);
    },
    [updateVault, markMajorChange, showNotice]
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

  const handleSelectLiteraryTool = useCallback(
    (tool: LiterarySubTool) => {
      const normalized = normalizeLiteraryNavigation(tool, worldSubTab);
      setLiteraryTool(normalized.tool);
      if (normalized.worldSubTab !== worldSubTab) {
        setWorldSubTab(normalized.worldSubTab);
      }
    },
    [worldSubTab]
  );

  useEffect(() => {
    if (activeVisualData.activeTool && activeVisualData.activeTool !== visualTool) {
      setVisualTool(activeVisualData.activeTool);
    }
    // Sync only when active space changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSpaceId]);

  // Note & Avatar handlers (shared atomically between Visual and Literary Character Studio)
  const handleSaveAvatar = useCallback(
    (avatar: CharacterAvatar, isNew: boolean) => {
      updateVault(
        (prev) => {
          const exists = (prev.characterAvatars || []).some((a) => a.id === avatar.id);
          const nextAvatars =
            isNew && !exists
              ? [...(prev.characterAvatars || []), avatar]
              : (prev.characterAvatars || []).map((a) => (a.id === avatar.id ? avatar : a));
          const now = new Date().toISOString();
          const nextNotes = avatar.linkedNoteId
            ? prev.notes.map((n) =>
                n.id === avatar.linkedNoteId
                  ? {
                      ...n,
                      avatarId: avatar.id,
                      ...(avatar.previewDataUrl
                        ? { coverImage: avatar.previewDataUrl, customAvatarUrl: undefined }
                        : {}),
                      updatedAt: now,
                    }
                  : n
              )
            : prev.notes;
          return {
            ...prev,
            characterAvatars: nextAvatars,
            notes: nextNotes,
          };
        },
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
          notes: prev.notes.map((n) =>
            n.avatarId === id ? { ...n, avatarId: undefined, updatedAt: new Date().toISOString() } : n
          ),
        }),
        true
      );
    },
    [updateVault]
  );

  const handleApplyAvatarToNote = useCallback(
    (noteId: string, previewDataUrl: string, avatarId?: string) => {
      updateVault(
        (prev) => ({
          ...prev,
          notes: prev.notes.map((n) =>
            n.id === noteId
              ? {
                  ...n,
                  coverImage: previewDataUrl,
                  avatarId: avatarId || n.avatarId,
                  customAvatarUrl: undefined,
                  updatedAt: new Date().toISOString(),
                }
              : n
          ),
        }),
        true
      );
      showNotice('Aparência aplicada à ficha do personagem.');
    },
    [updateVault, showNotice]
  );

  const handleCreateDocument = useCallback(
    (title: string) => {
      if (!activeUniverse) return;
      const now = new Date().toISOString();
      const created: VaultNote = {
        id: generateId('note'),
        universeId: activeUniverse.id,
        title: title.trim() || 'Sem título',
        aliases: [],
        type: 'nota',
        supertags: [],
        summary: '',
        editorMode: vaultRef.current.settings?.editor.defaultMode || 'documento',
        blocks: [{ id: generateId('b'), type: 'paragraph', content: '', indent: 0 }],
        properties: {
          status: 'rascunho',
          mundoNome: activeUniverse.name,
          importancia: 3,
          custom: {},
        },
        snapshots: [],
        folderId: pendingDocFolderId || undefined,
        createdAt: now,
        updatedAt: now,
      };
      if (pendingDocFolderId) setPendingDocFolderId(null);
      updateVault((prev) => ({ ...prev, notes: [created, ...prev.notes] }), true);
      setActiveNoteId(created.id);
      setLiteraryTool('documentos');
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
      const now = new Date().toISOString();
      const note: VaultNote = {
        id: generateId('note'),
        universeId: activeUniverse.id,
        title: title.trim() || 'Sem título',
        aliases: [],
        type: 'nota',
        supertags: [],
        summary: '',
        editorMode: 'documento',
        blocks: [
          {
            id: generateId('b'),
            type: 'paragraph',
            content: initialContent.trim() ? initialContent : '',
            indent: 0,
          },
        ],
        properties: {
          status: 'rascunho',
          mundoNome: activeUniverse.name,
          importancia: 3,
          custom: {},
        },
        snapshots: [],
        createdAt: now,
        updatedAt: now,
      };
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
      const now = new Date().toISOString();
      updateVault(
        (prev) => ({
          ...prev,
          notes: prev.notes.filter((n) => n.id !== id),
          tombstones: { ...(prev.tombstones || {}), [`notes:${id}`]: now },
        }),
        true
      );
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
      const now = new Date().toISOString();
      updateVault((prev) => ({
        ...prev,
        timelineEvents: prev.timelineEvents.filter((e) => e.id !== id),
        tombstones: { ...(prev.tombstones || {}), [`timelineEvents:${id}`]: now },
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
      const now = new Date().toISOString();
      updateVault(
        (prev) => ({
          ...prev,
          maps: prev.maps.filter((m) => m.id !== mapId),
          tombstones: { ...(prev.tombstones || {}), [`maps:${mapId}`]: now },
        }),
        true
      );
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

  const handleSaveBibleEntry = useCallback(
    (entry: WorldBibleEntry) => {
      updateVault((prev) => {
        const list = prev.worldBibleEntries || [];
        const exists = list.some((e) => e.id === entry.id);
        return {
          ...prev,
          worldBibleEntries: exists
            ? list.map((e) => (e.id === entry.id ? entry : e))
            : [entry, ...list],
        };
      }, true);
    },
    [updateVault]
  );

  const handleDeleteBibleEntry = useCallback(
    (id: string) => {
      const now = new Date().toISOString();
      updateVault(
        (prev) => ({
          ...prev,
          worldBibleEntries: (prev.worldBibleEntries || []).filter((e) => e.id !== id),
          tombstones: { ...(prev.tombstones || {}), [`worldBibleEntries:${id}`]: now },
        }),
        true
      );
    },
    [updateVault]
  );

  const handleSaveConlangDict = useCallback(
    (dict: ConlangDictionary) => {
      updateVault((prev) => {
        const list = prev.conlangDictionaries || [];
        const exists = list.some((d) => d.id === dict.id);
        return {
          ...prev,
          conlangDictionaries: exists
            ? list.map((d) => (d.id === dict.id ? dict : d))
            : [...list, dict],
        };
      }, true);
    },
    [updateVault]
  );

  const handleDeleteConlangDict = useCallback(
    (id: string) => {
      updateVault(
        (prev) => ({
          ...prev,
          conlangDictionaries: (prev.conlangDictionaries || []).filter((d) => d.id !== id),
        }),
        true
      );
    },
    [updateVault]
  );

  const handleSaveWordToDictionary = useCallback(
    (payload: {
      word: string;
      pos: string;
      translation: string;
      notes: string;
      root?: string;
      example?: string;
    }) => {
      if (!activeUniverse) return;
      const now = new Date().toISOString();
      updateVault((prev) => {
        const allDicts = prev.conlangDictionaries || [];
        const existingSpaceDict = allDicts.find((d) => d.universeId === activeUniverse.id);
        const newEntry = {
          id: generateId('word'),
          word: payload.word.trim(),
          ipa: '',
          pos: payload.pos || 'Substantivo',
          root: payload.root || '',
          translation: payload.translation || '',
          example: payload.example || '',
          notes: payload.notes || '',
          customValues: {},
          createdAt: now,
        };
        if (existingSpaceDict) {
          return {
            ...prev,
            conlangDictionaries: allDicts.map((d) =>
              d.id === existingSpaceDict.id
                ? {
                    ...d,
                    entries: [
                      newEntry,
                      ...d.entries.filter(
                        (e) => e.word.toLowerCase() !== newEntry.word.toLowerCase()
                      ),
                    ],
                    updatedAt: now,
                  }
                : d
            ),
          };
        }
        const createdDict: ConlangDictionary = {
          id: generateId('dict'),
          universeId: activeUniverse.id,
          name: 'Léxico do Universo',
          family: 'Geral',
          description: 'Vocabulário canônico e termos capturados na Biblioteca.',
          customColumns: [],
          affixes: [],
          entries: [newEntry],
          createdAt: now,
          updatedAt: now,
        };
        return {
          ...prev,
          conlangDictionaries: [...allDicts, createdDict],
        };
      }, true);
      showNotice(`"${payload.word}" salvo no Dicionário do Universo.`);
    },
    [activeUniverse, updateVault, showNotice]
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

  const handleChangeUniverseIcon = useCallback(
    (id: string, autoIcon: string) => {
      updateVault(
        (prev) => ({
          ...prev,
          universes: prev.universes.map((u) => (u.id === id ? { ...u, autoIcon } : u)),
        }),
        true
      );
      showNotice('Ícone do espaço atualizado.');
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
        const now = new Date().toISOString();
        return {
          ...prev,
          activeUniverseId: nextActive,
          universes: remaining,
          tombstones: { ...(prev.tombstones || {}), [`universes:${id}`]: now },
          notes: prev.notes.filter((n) => n.universeId !== id),
          folders: (prev.folders || []).filter((f) => f.universeId !== id),
          locations: (prev.locations || []).filter((l) => l.universeId !== id),
          worldBibleEntries: (prev.worldBibleEntries || []).filter((e) => e.universeId !== id),
          conlangDictionaries: (prev.conlangDictionaries || []).filter((d) => d.universeId !== id),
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
      showNotice('Espaço removido.');
    },
    [updateVault, showNotice]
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

  const effectiveDisplayName = useMemo(
    () =>
      resolveEffectiveDisplayName(
        appSettings.identity.customDisplayName,
        firebaseUser?.displayName,
        firebaseUser?.email
      ),
    [appSettings.identity.customDisplayName, firebaseUser?.displayName, firebaseUser?.email]
  );

  const handleAddQuickNote = useCallback(
    (text: string, options?: { moduleTag?: ArtModuleId; color?: string }) => {
      const clean = text.trim();
      if (!clean) return;
      const item: QuickNoteItem = createQuickNoteItem(clean, {
        universeId: activeUniverse?.id,
        moduleTag: options?.moduleTag,
        color: options?.color,
      });
      updateVault((prev) => ({
        ...prev,
        quickNotes: [item, ...(prev.quickNotes || [])],
      }));
      showNotice('Nota rápida salva!');
    },
    [activeUniverse?.id, updateVault, showNotice]
  );

  const handleUpdateQuickNote = useCallback(
    (id: string, patch: Partial<Pick<QuickNoteItem, 'text' | 'moduleTag' | 'color' | 'pinned'>>) => {
      updateVault((prev) => ({
        ...prev,
        quickNotes: (prev.quickNotes || []).map((n) =>
          n.id === id
            ? {
                ...n,
                ...patch,
                updatedAt: new Date().toISOString(),
              }
            : n
        ),
      }));
    },
    [updateVault]
  );

  const handleDeleteQuickNote = useCallback(
    (id: string) => {
      updateVault((prev) => ({
        ...prev,
        quickNotes: (prev.quickNotes || []).filter((n) => n.id !== id),
      }));
    },
    [updateVault]
  );

  // Resolve active per-workspace or global background (Início always shares Base's background)
  const isOnBaseOrInicio =
    (!activeUniverse && activeSection !== 'chat' && activeSection !== 'configuracoes') ||
    (Boolean(activeUniverse) && activeSection === 'inicio' && activeArtModule === 'base');

  const activeBgSectionKey =
    activeSection === 'chat'
      ? 'chat'
      : isOnBaseOrInicio
        ? 'base'
        : activeUniverse && activeSection === 'inicio'
          ? activeArtModule
          : activeSection;

  const activeBgConfig = useMemo(
    () =>
      resolveWorkspaceBackground(
        appSettings,
        isOnBaseOrInicio ? null : activeUniverse?.id || null,
        activeBgSectionKey
      ),
    [appSettings, activeUniverse?.id, activeBgSectionKey, isOnBaseOrInicio]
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
    if (activeArtModule === 'literario') {
      if (literaryTool === 'inicio') return 'biblioteca';
      if (literaryTool === 'notas_rapidas') return 'documentos';
      return literaryTool;
    }
    return activeArtModule;
  }, [activeArtModule, literaryTool]);

  const themePreset = getThemePreset(appSettings.theme.preset);
  const showEmptyHome =
    !activeUniverse && activeSection !== 'chat' && activeSection !== 'configuracoes';

  const navigateToGlobalTarget = useCallback(
    (target: GlobalSearchTarget) => {
      const targetUniverse = vaultRef.current.universes.find((u) => u.id === target.universeId);
      if (targetUniverse && targetUniverse.id !== vaultRef.current.activeUniverseId) {
        updateVault((prev) => ({ ...prev, activeUniverseId: targetUniverse.id }));
      }
      if (targetUniverse) {
        const mods = getUniverseModules(targetUniverse);
        if (!mods.includes(target.moduleId)) {
          const nextMods = [...mods, target.moduleId];
          updateVault(
            (prev) => ({
              ...prev,
              universes: prev.universes.map((u) =>
                u.id === targetUniverse.id
                  ? { ...u, modules: nextMods, autoIcon: resolveAutoSpaceIcon(nextMods) }
                  : u
              ),
            }),
            true
          );
        }
      }
      setActiveArtModule(target.moduleId);
      setActiveSection('inicio');

      if (target.moduleId === 'literario') {
        const tool = (target.subTool as LiterarySubTool) || 'inicio';
        setLiteraryTool(tool);
        if (target.subTab) {
          setWorldSubTab(target.subTab as WorldBuildingSubTab);
        }
        if (target.itemType === 'note' && target.itemId) {
          setActiveNoteId(target.itemId);
        } else if (target.itemType === 'bible' && target.itemId) {
          setWorldSubTab('biblia');
          setLiteraryTool('worldbuilding');
          setFocusedBibleId(target.itemId);
        } else if (target.itemType === 'book' && target.itemId) {
          setActiveBookId(target.itemId);
        } else if (target.itemType === 'mindmap' && target.itemId) {
          updateVault((prev) => ({
            ...prev,
            libraryData: {
              ...(prev.libraryData || {}),
              [target.universeId]: {
                ...normalizeLibraryData(prev.libraryData?.[target.universeId]),
                activeMindMapId: target.itemId,
              },
            },
          }));
        }
      } else if (target.moduleId === 'visual') {
        const tool = (target.subTool as VisualSubTool) || 'inicio';
        setVisualTool(tool);
        if (target.itemType === 'moodboard' && target.itemId) {
          const boardId = target.itemId;
          updateVault((prev) => ({
            ...prev,
            visualData: {
              ...(prev.visualData || {}),
              [target.universeId]: {
                ...normalizeVisualData(prev.visualData?.[target.universeId]),
                activeMoodboardId: boardId,
              },
            },
          }));
        }
      } else if (target.moduleId === 'musico') {
        setMusicTool((target.subTool as MusicSubTool) || 'inicio');
      } else if (target.moduleId === 'casual') {
        setCasualShowHub(true);
        if (target.itemType === 'game' && target.itemId) {
          setQuimeHighlightTarget({ id: String(target.itemId), ts: Date.now() });
        }
      } else if (target.moduleId === 'pontual') {
        setCalendarSection((target.subTool as CalendarSection) || 'cal_inicio');
      }
    },
    [updateVault]
  );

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
    handleSelectArtModule,
    resetModuleToHome,
    settingsInitialTab,
    setSettingsInitialTab,
    mobileOpen,
    setMobileOpen,
    visualTool,
    setVisualTool,
    handleSelectVisualTool,
    literaryTool,
    setLiteraryTool,
    handleSelectLiteraryTool,
    activeBookId,
    setActiveBookId,
    activeNoteId,
    setActiveNoteId,
    pendingDocFolderId,
    setPendingDocFolderId,
    worldSubTab,
    setWorldSubTab,
    focusedBibleId,
    setFocusedBibleId,
    navigateToGlobalTarget,
    musicTool,
    setMusicTool,
    activeCasualGame,
    setActiveCasualGame,
    casualShowHub,
    setCasualShowHub,
    quimeHighlightTarget,
    setQuimeHighlightTarget,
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
    // Cloud, Google Drive & local folder
    firebaseUser,
    firebaseLoggingIn,
    driveConnected,
    driveNeedsReauth: Boolean(firebaseUser && !driveConnected),
    handleDrivePillSync,
    driveFolderId,
    driveFolderName: DRIVE_ROOT_FOLDER_NAME,
    firestoreCircuitOpen,
    firebaseSyncing,
    firebasePending,
    firebaseLastSyncedAt,
    firebaseError,
    handleFirebaseSignIn,
    handleFirebaseSignOut,
    handleSaveToFirebase,
    handleForceSyncDrive: handleSaveToFirebase,
    handleLoadFromFirebase,
    handleLoadFromDrive: handleLoadFromFirebase,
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
    spaceBibleEntries,
    spaceConlangDictionaries,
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
    handleResetQuimePosition,
    handleRestoreMergeRecoveryItem,
    handleUpdateArkanyamon,
    handleUpdateCalendar,
    handleSaveAvatar,
    handleDeleteAvatar,
    handleApplyAvatarToNote,
    handleCreateDocument,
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
    handleSaveBibleEntry,
    handleDeleteBibleEntry,
    handleSaveConlangDict,
    handleDeleteConlangDict,
    handleSaveWordToDictionary,
    handleAddCrossLink,
    handleRemoveCrossLink,
    handleExportVaultJson,
    handleImportVaultFile,
    handleUpdateSettings,
    handleRenameUniverse,
    handleChangeUniverseIcon,
    handleDuplicateUniverse,
    handleDeleteUniverse,
    handleClearEntireVault,
    handlePruneOrphanBlobs,
    handleCreateStudyDocForSubject,
    handleCaptureInbox,
    handleCaptureJournal,
    effectiveDisplayName,
    handleAddQuickNote,
    handleUpdateQuickNote,
    handleDeleteQuickNote,
  };
}
