// Unified local storage service: IndexedDB vault & binary blob cache,
// PC Local Folder API sync, JSON backup export/restore, normalization,
// and orphan blob cleanup.

import type {
  ArkanyamonWorkspaceData,
  CalendarWorkspaceData,
  CasualWorkspaceData,
  GalleryWorkspaceData,
  LibraryWorkspaceData,
  MusicWorkspaceData,
  StudioWorkspaceData,
  VaultDatabase,
  VisualWorkspaceData,
} from '../types/vault';
import { createEmptyVault, mergeSettings } from '../data/settingsDefaults';
import { normalizeCalendarData } from '../utils/calendarLogic';
import {
  createDefaultStudioData,
  normalizeLibraryData,
  normalizeStudioData,
} from '../utils/craftLogic';
import {
  normalizeArkanyamonData,
  normalizeCasualData,
  normalizeGalleryData,
  normalizeMusicData,
  normalizeVisualData,
} from '../utils/workspaceExtrasLogic';
import { pruneOrphanBlobs } from '../store/blobDb';
import { triggerFileDownload } from '../store/vaultDb';
import { todayIsoDate } from '../utils/vaultLogic';
import { deepSanitizeVault, sanitizeAssetUrl } from '../utils/assetUrlSanitizer';

export {
  clearLocalVaultStorage,
  CURRENT_VAULT_SCHEMA_VERSION,
  getDriveFolderPreference,
  getDriveOnlyPreference,
  getRawStoredSettings,
  getStorageEstimate,
  getStoredActiveSection,
  getStoredActiveUniverseId,
  getStoredSettings,
  isQuotaExceededError,
  loadVaultFromStorage,
  requestPersistentStorage,
  requestPersistentStorageOnce,
  saveStoredSettings,
  saveVaultToStorage,
  setDriveFolderPreference,
  setDriveOnlyPreference,
  setStoredActiveSection,
  setStoredActiveUniverseId,
  STORAGE_QUOTA_EXCEEDED_EVENT,
  triggerFileDownload,
  type StorageEstimateInfo,
  type VaultSaveResult,
} from '../store/vaultDb';

export {
  deleteBlob,
  getBlob,
  pruneOrphanBlobs,
  saveBlob,
  selectLruEvictions,
} from '../store/blobDb';

export {
  checkLocalFolderPermission,
  clearStoredDirectoryHandle,
  exportVaultZipBackup,
  getStoredDirectoryHandle,
  importVaultZipBackup,
  isLocalFolderSupported,
  isOpfsSupported,
  readBlobFromLocalFolder,
  readVaultFromLocalFolder,
  readVaultFromOpfs,
  saveStoredDirectoryHandle,
  verifyOrPickLocalFolder,
  writeBlobToLocalFolder,
  writeVaultToLocalFolder,
  writeVaultToOpfs,
  type LocalFolderStatus,
} from '../store/localFolderDb';

export {
  BLOCKED_ASSET_URL_EVENT,
  containsBlockedLocalPathString,
  deepSanitizeVault,
  isBlockedLocalFileUrl,
  LOCAL_FILE_URL_WARNING,
  sanitizeAssetUrl,
} from '../utils/assetUrlSanitizer';

export function createWorkspaceStudioData(
  defaultTab: 'inicio' | 'photo' | 'film' | 'sound' | 'vector' = 'inicio'
): StudioWorkspaceData {
  const base = createDefaultStudioData();
  return {
    ...base,
    projects: base.projects.map((p, idx) =>
      idx === 0 ? { ...p, activeTab: defaultTab } : p
    ),
  };
}

export function normalizeLoadedVault(rawInput: VaultDatabase): VaultDatabase {
  const raw = deepSanitizeVault(rawInput);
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

  const nextSettings = mergeSettings(raw.settings);
  if (nextSettings.background?.imageUrl) {
    nextSettings.background = {
      ...nextSettings.background,
      imageUrl: sanitizeAssetUrl(nextSettings.background.imageUrl) || undefined,
    };
  }
  if (nextSettings.perWorkspaceBackgrounds) {
    const cleanedWsBgs: NonNullable<typeof nextSettings.perWorkspaceBackgrounds> = {};
    for (const [k, bg] of Object.entries(nextSettings.perWorkspaceBackgrounds)) {
      cleanedWsBgs[k] = bg?.imageUrl
        ? { ...bg, imageUrl: sanitizeAssetUrl(bg.imageUrl) || undefined }
        : bg;
    }
    nextSettings.perWorkspaceBackgrounds = cleanedWsBgs;
  }

  return {
    ...createEmptyVault(nextSettings),
    ...raw,
    version: 4,
    schemaVersion: Math.max(5, Number(raw.schemaVersion) || 0),
    activeUniverseId:
      raw.activeUniverseId && universes.some((u) => u.id === raw.activeUniverseId)
        ? raw.activeUniverseId
        : universes[0]?.id || '',
    universes,
    folders: Array.isArray(raw.folders) ? raw.folders : [],
    locations: Array.isArray(raw.locations)
      ? raw.locations.map((loc) =>
          loc.coverImage ? { ...loc, coverImage: sanitizeAssetUrl(loc.coverImage) || undefined } : loc
        )
      : [],
    worldBibleEntries: Array.isArray(raw.worldBibleEntries)
      ? raw.worldBibleEntries.map((entry) =>
          entry.coverImage
            ? { ...entry, coverImage: sanitizeAssetUrl(entry.coverImage) || undefined }
            : entry
        )
      : [],
    conlangDictionaries: Array.isArray(raw.conlangDictionaries) ? raw.conlangDictionaries : [],
    characterAvatars: Array.isArray(raw.characterAvatars) ? raw.characterAvatars : [],
    notes: Array.isArray(raw.notes)
      ? raw.notes.map((n) => ({
          ...n,
          ...(n.coverImage ? { coverImage: sanitizeAssetUrl(n.coverImage) || undefined } : {}),
          ...(n.customAvatarUrl
            ? { customAvatarUrl: sanitizeAssetUrl(n.customAvatarUrl) || undefined }
            : {}),
        }))
      : [],
    timelineEvents: Array.isArray(raw.timelineEvents) ? raw.timelineEvents : [],
    maps: Array.isArray(raw.maps)
      ? raw.maps.map((m) =>
          m.imageUrl ? { ...m, imageUrl: sanitizeAssetUrl(m.imageUrl) || undefined } : m
        )
      : [],
    genealogyTrees: Array.isArray(raw.genealogyTrees) ? raw.genealogyTrees : [],
    whiteboards: Array.isArray(raw.whiteboards) ? raw.whiteboards : [],
    standaloneTasks: Array.isArray(raw.standaloneTasks) ? raw.standaloneTasks : [],
    inboxItems: Array.isArray(raw.inboxItems) ? raw.inboxItems : [],
    quickNotes: Array.isArray(raw.quickNotes) ? raw.quickNotes : [],
    crossLinks: Array.isArray(raw.crossLinks) ? raw.crossLinks : [],
    visualData: nextVisual,
    musicData: nextMusic,
    casualData: nextCasual,
    calendarData: nextCalendar,
    libraryData: nextLibrary,
    studioData: nextStudio,
    galleryData: nextGallery,
    arkanyamonData: nextArk,
    settings: nextSettings,
  };
}

export function collectReferencedBlobIds(vault: VaultDatabase): Set<string> {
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
  for (const vis of Object.values(vault.visualData || {})) {
    for (const scene of vis?.scenes3d || []) {
      for (const model of scene?.models || []) {
        if (model.externalBlobId) ids.add(model.externalBlobId);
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
  for (const wsBg of Object.values(vault.settings?.perWorkspaceBackgrounds || {})) {
    if (wsBg?.imageBlobId) ids.add(wsBg.imageBlobId);
  }
  return ids;
}

export async function pruneVaultOrphanBlobs(vault: VaultDatabase) {
  return pruneOrphanBlobs(collectReferencedBlobIds(vault));
}

export function exportVaultBackupJson(vault: VaultDatabase): void {
  triggerFileDownload(
    `odira-backup-${todayIsoDate()}.json`,
    JSON.stringify(vault, null, 2),
    'application/json;charset=utf-8'
  );
}

export function parseImportedVaultJson(rawText: string): VaultDatabase | null {
  try {
    const parsed = JSON.parse(rawText) as VaultDatabase;
    if (!parsed || !Array.isArray(parsed.universes)) return null;
    return normalizeLoadedVault(parsed);
  } catch {
    return null;
  }
}

/* ============================================================================
 * MULTI-TAB COORDINATION (BroadcastChannel + Web Locks Leader Election)
 * ============================================================================ */

export const VAULT_SYNC_CHANNEL_NAME = 'odira-vault-sync';
export const DRIVE_SYNC_LOCK_NAME = 'odira-drive-sync';

export interface VaultSyncBroadcastMessage {
  type: 'vault_saved' | 'drive_synced' | 'conflict_resolved';
  tabId: string;
  updatedAt: string;
  hash?: string;
}

const CURRENT_TAB_ID = `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

export function getCurrentTabId(): string {
  return CURRENT_TAB_ID;
}

export function broadcastVaultSyncEvent(
  type: VaultSyncBroadcastMessage['type'],
  hash?: string
): void {
  if (typeof BroadcastChannel === 'undefined') return;
  try {
    const ch = new BroadcastChannel(VAULT_SYNC_CHANNEL_NAME);
    const msg: VaultSyncBroadcastMessage = {
      type,
      tabId: CURRENT_TAB_ID,
      updatedAt: new Date().toISOString(),
      hash,
    };
    ch.postMessage(msg);
    ch.close();
  } catch {
    // Ignore restricted contexts
  }
}

export function subscribeVaultSyncChannel(
  onMessage: (msg: VaultSyncBroadcastMessage) => void
): () => void {
  if (typeof BroadcastChannel === 'undefined') return () => undefined;
  try {
    const ch = new BroadcastChannel(VAULT_SYNC_CHANNEL_NAME);
    ch.onmessage = (ev: MessageEvent<VaultSyncBroadcastMessage>) => {
      const data = ev.data;
      if (!data || data.tabId === CURRENT_TAB_ID) return;
      onMessage(data);
    };
    return () => {
      try {
        ch.close();
      } catch {
        // Ignore
      }
    };
  } catch {
    return () => undefined;
  }
}

/**
 * Leader-tab election for Google Drive sync using Web Locks API (`ifAvailable: true`).
 * If another tab already holds `odira-drive-sync`, returns `{ acquired: false }` immediately.
 */
export async function withDriveSyncLeaderLock<T>(
  fn: () => Promise<T>
): Promise<{ acquired: boolean; result?: T }> {
  const nav = typeof navigator !== 'undefined' ? navigator : undefined;
  const locks = nav && 'locks' in nav ? nav.locks : undefined;
  if (!locks || typeof locks.request !== 'function') {
    const result = await fn();
    return { acquired: true, result };
  }
  return locks.request(
    DRIVE_SYNC_LOCK_NAME,
    { ifAvailable: true },
    async (lock) => {
      if (!lock) {
        return { acquired: false };
      }
      const result = await fn();
      return { acquired: true, result };
    }
  );
}

