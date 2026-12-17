import type {
  ArkanyamonWorkspaceData,
  CalendarWorkspaceData,
  CasualWorkspaceData,
  GalleryWorkspaceData,
  LibraryWorkspaceData,
  MusicWorkspaceData,
  StudioWorkspaceData,
  VaultDatabase,
  VaultMergeRecoveryItem,
  VisualWorkspaceData,
} from '../../core/types/vault';

export const MERGE_RECOVERY_STORAGE_KEY = 'odira_vault_merge_recovery_v1';
const MAX_RECOVERY_ITEMS = 50;

interface MergeableRecord {
  id: string;
  updatedAt?: string;
  createdAt?: string;
  addedAt?: string;
  lastReadAt?: string;
  openedAt?: string;
  title?: string;
  name?: string;
  label?: string;
  text?: string;
}

function getStorage(): Storage | null {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    // Ignore storage access errors in restricted/SSR environments
  }
  return null;
}

export function readMergeRecoveryHistory(): VaultMergeRecoveryItem[] {
  const storage = getStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(MERGE_RECOVERY_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as VaultMergeRecoveryItem[]) : [];
  } catch {
    return [];
  }
}

export function clearMergeRecoveryHistory(): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(MERGE_RECOVERY_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function appendMergeRecoveryEntry(entry: VaultMergeRecoveryItem): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    const current = readMergeRecoveryHistory();
    const next = [...current, entry].slice(-MAX_RECOVERY_ITEMS);
    storage.setItem(MERGE_RECOVERY_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore quota or serialization errors
  }
}

function getRecordTimestamp(item: MergeableRecord): string {
  return (
    item.updatedAt ||
    item.lastReadAt ||
    item.openedAt ||
    item.createdAt ||
    item.addedAt ||
    ''
  );
}

function getRecordTitle(item: MergeableRecord): string {
  return item.title || item.name || item.label || item.text || item.id;
}

function mergeTombstones(
  localTombstones: Record<string, string> = {},
  remoteTombstones: Record<string, string> = {}
): Record<string, string> {
  const merged: Record<string, string> = {};
  const keys = new Set([...Object.keys(remoteTombstones), ...Object.keys(localTombstones)]);
  for (const key of keys) {
    const localTs = localTombstones[key] || '';
    const remoteTs = remoteTombstones[key] || '';
    const winner = localTs >= remoteTs ? localTs : remoteTs;
    if (winner) {
      merged[key] = winner;
    }
  }
  return merged;
}

function isTombstoned(
  tombstones: Record<string, string>,
  collection: string,
  item: MergeableRecord
): boolean {
  const key = `${collection}:${item.id}`;
  const deletedAt = tombstones[key];
  if (!deletedAt) return false;
  const itemTs = getRecordTimestamp(item);
  return deletedAt >= itemTs;
}

function mergeCollectionById<T extends MergeableRecord>(
  collection: string,
  localList: T[] | undefined,
  remoteList: T[] | undefined,
  tombstones: Record<string, string>
): T[] {
  const localItems = localList ?? [];
  const remoteItems = remoteList ?? [];
  const map = new Map<string, T>();

  for (const item of remoteItems) {
    if (!isTombstoned(tombstones, collection, item)) {
      map.set(item.id, item);
    }
  }

  for (const localItem of localItems) {
    if (isTombstoned(tombstones, collection, localItem)) {
      continue;
    }
    const remoteItem = map.get(localItem.id);
    if (!remoteItem) {
      map.set(localItem.id, localItem);
      continue;
    }

    const localSerialized = JSON.stringify(localItem);
    const remoteSerialized = JSON.stringify(remoteItem);
    if (localSerialized === remoteSerialized) {
      map.set(localItem.id, localItem);
      continue;
    }

    const localTs = getRecordTimestamp(localItem);
    const remoteTs = getRecordTimestamp(remoteItem);
    const localWins = localTs >= remoteTs;
    const winner = localWins ? localItem : remoteItem;
    const loser = localWins ? remoteItem : localItem;

    appendMergeRecoveryEntry({
      id: `rec_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
      collection,
      entityId: localItem.id,
      title: getRecordTitle(loser),
      overwrittenAt: new Date().toISOString(),
      winnerUpdatedAt: localWins ? localTs : remoteTs,
      source: localWins ? 'remote' : 'local',
      snapshot: loser,
    });

    map.set(localItem.id, winner);
  }

  return Array.from(map.values());
}

function mergeStringArray(localArr?: string[], remoteArr?: string[]): string[] {
  return Array.from(new Set([...(remoteArr ?? []), ...(localArr ?? [])]));
}

function mergeSpaceMap<T>(
  localMap: Record<string, T> | undefined,
  remoteMap: Record<string, T> | undefined,
  mergeSpace: (spaceId: string, localSpace?: T, remoteSpace?: T) => T
): Record<string, T> | undefined {
  if (!localMap && !remoteMap) return undefined;
  const spaceIds = new Set([...Object.keys(remoteMap ?? {}), ...Object.keys(localMap ?? {})]);
  const result: Record<string, T> = {};
  for (const spaceId of spaceIds) {
    result[spaceId] = mergeSpace(spaceId, localMap?.[spaceId], remoteMap?.[spaceId]);
  }
  return result;
}

function mergeVisualSpace(
  spaceId: string,
  localSpace: VisualWorkspaceData | undefined,
  remoteSpace: VisualWorkspaceData | undefined,
  tombstones: Record<string, string>
): VisualWorkspaceData {
  const base = (localSpace ?? remoteSpace) as VisualWorkspaceData;
  return {
    ...remoteSpace,
    ...localSpace,
    activeTool: base.activeTool,
    activeMoodboardId: base.activeMoodboardId,
    activePaintProjectId: base.activePaintProjectId,
    activeScene3dId: base.activeScene3dId,
    recentFiles: mergeCollectionById(
      `visualData.${spaceId}.recentFiles`,
      localSpace?.recentFiles,
      remoteSpace?.recentFiles,
      tombstones
    ),
    moodboards: mergeCollectionById(
      `visualData.${spaceId}.moodboards`,
      localSpace?.moodboards,
      remoteSpace?.moodboards,
      tombstones
    ),
    paintProjects: mergeCollectionById(
      `visualData.${spaceId}.paintProjects`,
      localSpace?.paintProjects,
      remoteSpace?.paintProjects,
      tombstones
    ),
    scenes3d: mergeCollectionById(
      `visualData.${spaceId}.scenes3d`,
      localSpace?.scenes3d,
      remoteSpace?.scenes3d,
      tombstones
    ),
  };
}

function mergeMusicSpace(
  spaceId: string,
  localSpace: MusicWorkspaceData | undefined,
  remoteSpace: MusicWorkspaceData | undefined,
  tombstones: Record<string, string>
): MusicWorkspaceData {
  return {
    ...remoteSpace,
    ...localSpace,
    albums: mergeCollectionById(
      `musicData.${spaceId}.albums`,
      localSpace?.albums,
      remoteSpace?.albums,
      tombstones
    ),
    tracks: mergeCollectionById(
      `musicData.${spaceId}.tracks`,
      localSpace?.tracks,
      remoteSpace?.tracks,
      tombstones
    ),
    playlists: mergeCollectionById(
      `musicData.${spaceId}.playlists`,
      localSpace?.playlists,
      remoteSpace?.playlists,
      tombstones
    ),
    sfxFolders: mergeCollectionById(
      `musicData.${spaceId}.sfxFolders`,
      localSpace?.sfxFolders,
      remoteSpace?.sfxFolders,
      tombstones
    ),
    sfxItems: mergeCollectionById(
      `musicData.${spaceId}.sfxItems`,
      localSpace?.sfxItems,
      remoteSpace?.sfxItems,
      tombstones
    ),
  };
}

function mergeLibrarySpace(
  spaceId: string,
  localSpace: LibraryWorkspaceData | undefined,
  remoteSpace: LibraryWorkspaceData | undefined,
  tombstones: Record<string, string>
): LibraryWorkspaceData {
  const base = (localSpace ?? remoteSpace) as LibraryWorkspaceData;
  return {
    ...remoteSpace,
    ...localSpace,
    readerTheme: base.readerTheme,
    readerFontSize: base.readerFontSize,
    books: mergeCollectionById(
      `libraryData.${spaceId}.books`,
      localSpace?.books,
      remoteSpace?.books,
      tombstones
    ),
    shelves: mergeCollectionById(
      `libraryData.${spaceId}.shelves`,
      localSpace?.shelves,
      remoteSpace?.shelves,
      tombstones
    ),
    mindMaps: mergeCollectionById(
      `libraryData.${spaceId}.mindMaps`,
      localSpace?.mindMaps,
      remoteSpace?.mindMaps,
      tombstones
    ),
    collections: mergeStringArray(localSpace?.collections, remoteSpace?.collections),
  };
}

function mergeGallerySpace(
  spaceId: string,
  localSpace: GalleryWorkspaceData | undefined,
  remoteSpace: GalleryWorkspaceData | undefined,
  tombstones: Record<string, string>
): GalleryWorkspaceData {
  return {
    ...remoteSpace,
    ...localSpace,
    galleries: mergeCollectionById(
      `galleryData.${spaceId}.galleries`,
      localSpace?.galleries,
      remoteSpace?.galleries,
      tombstones
    ),
    folders: mergeCollectionById(
      `galleryData.${spaceId}.folders`,
      localSpace?.folders,
      remoteSpace?.folders,
      tombstones
    ),
    items: mergeCollectionById(
      `galleryData.${spaceId}.items`,
      localSpace?.items,
      remoteSpace?.items,
      tombstones
    ),
    people: mergeCollectionById(
      `galleryData.${spaceId}.people`,
      localSpace?.people,
      remoteSpace?.people,
      tombstones
    ),
    relations: mergeCollectionById(
      `galleryData.${spaceId}.relations`,
      localSpace?.relations,
      remoteSpace?.relations,
      tombstones
    ),
  };
}

function mergeCalendarSpace(
  spaceId: string,
  localSpace: CalendarWorkspaceData | undefined,
  remoteSpace: CalendarWorkspaceData | undefined,
  tombstones: Record<string, string>
): CalendarWorkspaceData {
  const base = (localSpace ?? remoteSpace) as CalendarWorkspaceData;
  return {
    ...remoteSpace,
    ...localSpace,
    firstDayOfWeek: base.firstDayOfWeek,
    events: mergeCollectionById(
      `calendarData.${spaceId}.events`,
      localSpace?.events,
      remoteSpace?.events,
      tombstones
    ),
    todos: mergeCollectionById(
      `calendarData.${spaceId}.todos`,
      localSpace?.todos,
      remoteSpace?.todos,
      tombstones
    ),
    timeSlots: mergeCollectionById(
      `calendarData.${spaceId}.timeSlots`,
      localSpace?.timeSlots,
      remoteSpace?.timeSlots,
      tombstones
    ),
    timetable: mergeCollectionById(
      `calendarData.${spaceId}.timetable`,
      localSpace?.timetable,
      remoteSpace?.timetable,
      tombstones
    ),
    professors: mergeCollectionById(
      `calendarData.${spaceId}.professors`,
      localSpace?.professors,
      remoteSpace?.professors,
      tombstones
    ),
    studyDocs: mergeCollectionById(
      `calendarData.${spaceId}.studyDocs`,
      localSpace?.studyDocs,
      remoteSpace?.studyDocs,
      tombstones
    ),
    blackboardPhotos: mergeCollectionById(
      `calendarData.${spaceId}.blackboardPhotos`,
      localSpace?.blackboardPhotos,
      remoteSpace?.blackboardPhotos,
      tombstones
    ),
  };
}

function mergeStudioSpace(
  spaceId: string,
  localSpace: StudioWorkspaceData | undefined,
  remoteSpace: StudioWorkspaceData | undefined,
  tombstones: Record<string, string>
): StudioWorkspaceData {
  const base = (localSpace ?? remoteSpace) as StudioWorkspaceData;
  return {
    ...remoteSpace,
    ...localSpace,
    activeProjectId: base.activeProjectId,
    projects: mergeCollectionById(
      `studioData.${spaceId}.projects`,
      localSpace?.projects,
      remoteSpace?.projects,
      tombstones
    ),
  };
}

function mergeArkanyamonSpace(
  spaceId: string,
  localSpace: ArkanyamonWorkspaceData | undefined,
  remoteSpace: ArkanyamonWorkspaceData | undefined,
  tombstones: Record<string, string>
): ArkanyamonWorkspaceData {
  const base = (localSpace ?? remoteSpace) as ArkanyamonWorkspaceData;
  return {
    ...remoteSpace,
    ...localSpace,
    activeAccountId: base.activeAccountId,
    accounts: mergeCollectionById(
      `arkanyamonData.${spaceId}.accounts`,
      localSpace?.accounts,
      remoteSpace?.accounts,
      tombstones
    ),
    cards: mergeCollectionById(
      `arkanyamonData.${spaceId}.cards`,
      localSpace?.cards,
      remoteSpace?.cards,
      tombstones
    ),
    decks: mergeCollectionById(
      `arkanyamonData.${spaceId}.decks`,
      localSpace?.decks,
      remoteSpace?.decks,
      tombstones
    ),
    customElements: mergeStringArray(localSpace?.customElements, remoteSpace?.customElements),
    customRarities: mergeStringArray(localSpace?.customRarities, remoteSpace?.customRarities),
  };
}

function maxOptionalNumber(a?: number | null, b?: number | null): number | null | undefined {
  if (typeof a === 'number' && typeof b === 'number') return Math.max(a, b);
  return a ?? b;
}

function mergeCasualSpace(
  localSpace: CasualWorkspaceData | undefined,
  remoteSpace: CasualWorkspaceData | undefined
): CasualWorkspaceData {
  const base = (localSpace ?? remoteSpace) as CasualWorkspaceData;
  const localScores = localSpace?.highScores ?? base.highScores;
  const remoteScores = remoteSpace?.highScores ?? base.highScores;
  return {
    ...remoteSpace,
    ...localSpace,
    unlockedDinoSkins: mergeStringArray(localSpace?.unlockedDinoSkins, remoteSpace?.unlockedDinoSkins),
    selectedDinoSkin: base.selectedDinoSkin,
    highScores: {
      ...remoteScores,
      ...localScores,
      snake: Math.max(localScores.snake ?? 0, remoteScores.snake ?? 0),
      dino: Math.max(localScores.dino ?? 0, remoteScores.dino ?? 0),
      chessWins: Math.max(localScores.chessWins ?? 0, remoteScores.chessWins ?? 0),
      tttWins: Math.max(localScores.tttWins ?? 0, remoteScores.tttWins ?? 0),
      fnafNightsCleared: maxOptionalNumber(localScores.fnafNightsCleared, remoteScores.fnafNightsCleared) ?? 0,
      fnafBestCustomTotal: maxOptionalNumber(localScores.fnafBestCustomTotal, remoteScores.fnafBestCustomTotal) ?? 0,
      fireWaterLevelsCleared: maxOptionalNumber(localScores.fireWaterLevelsCleared, remoteScores.fireWaterLevelsCleared) ?? 0,
      neighborShiftsCleared: maxOptionalNumber(localScores.neighborShiftsCleared, remoteScores.neighborShiftsCleared) ?? 0,
      pocketDexCaught: maxOptionalNumber(localScores.pocketDexCaught, remoteScores.pocketDexCaught) ?? 0,
      fnfBestScore: maxOptionalNumber(localScores.fnfBestScore, remoteScores.fnfBestScore) ?? 0,
      soulBattleWins: maxOptionalNumber(localScores.soulBattleWins, remoteScores.soulBattleWins) ?? 0,
    },
  };
}

/**
 * Deterministically merges local and remote VaultDatabase snapshots using:
 * - Tombstone union (max ISO timestamp per `${collection}:${id}`) to prevent resurrection
 * - Last-Write-Wins (LWW) by `updatedAt` (with `createdAt`/`addedAt` fallback)
 * - Circular recovery buffer (`odira_vault_merge_recovery_v1`) when divergent edits overwrite a version
 */
export function mergeVaultDeterministic(
  localVault: VaultDatabase,
  remoteVault: VaultDatabase
): VaultDatabase {
  const tombstones = mergeTombstones(localVault.tombstones, remoteVault.tombstones);

  return {
    ...remoteVault,
    ...localVault,
    tombstones,
    universes: mergeCollectionById('universes', localVault.universes, remoteVault.universes, tombstones),
    folders: mergeCollectionById('folders', localVault.folders, remoteVault.folders, tombstones),
    locations: mergeCollectionById('locations', localVault.locations, remoteVault.locations, tombstones),
    worldBibleEntries: mergeCollectionById(
      'worldBibleEntries',
      localVault.worldBibleEntries,
      remoteVault.worldBibleEntries,
      tombstones
    ),
    conlangDictionaries: mergeCollectionById(
      'conlangDictionaries',
      localVault.conlangDictionaries,
      remoteVault.conlangDictionaries,
      tombstones
    ),
    characterAvatars: mergeCollectionById(
      'characterAvatars',
      localVault.characterAvatars,
      remoteVault.characterAvatars,
      tombstones
    ),
    notes: mergeCollectionById('notes', localVault.notes, remoteVault.notes, tombstones),
    timelineEvents: mergeCollectionById(
      'timelineEvents',
      localVault.timelineEvents,
      remoteVault.timelineEvents,
      tombstones
    ),
    maps: mergeCollectionById('maps', localVault.maps, remoteVault.maps, tombstones),
    genealogyTrees: mergeCollectionById(
      'genealogyTrees',
      localVault.genealogyTrees,
      remoteVault.genealogyTrees,
      tombstones
    ),
    whiteboards: mergeCollectionById(
      'whiteboards',
      localVault.whiteboards,
      remoteVault.whiteboards,
      tombstones
    ),
    standaloneTasks: mergeCollectionById(
      'standaloneTasks',
      localVault.standaloneTasks,
      remoteVault.standaloneTasks,
      tombstones
    ),
    inboxItems: mergeCollectionById(
      'inboxItems',
      localVault.inboxItems,
      remoteVault.inboxItems,
      tombstones
    ),
    quickNotes: mergeCollectionById(
      'quickNotes',
      localVault.quickNotes,
      remoteVault.quickNotes,
      tombstones
    ),
    crossLinks: mergeCollectionById(
      'crossLinks',
      localVault.crossLinks,
      remoteVault.crossLinks,
      tombstones
    ),
    visualData: mergeSpaceMap(localVault.visualData, remoteVault.visualData, (id, l, r) =>
      mergeVisualSpace(id, l, r, tombstones)
    ),
    musicData: mergeSpaceMap(localVault.musicData, remoteVault.musicData, (id, l, r) =>
      mergeMusicSpace(id, l, r, tombstones)
    ),
    libraryData: mergeSpaceMap(localVault.libraryData, remoteVault.libraryData, (id, l, r) =>
      mergeLibrarySpace(id, l, r, tombstones)
    ),
    galleryData: mergeSpaceMap(localVault.galleryData, remoteVault.galleryData, (id, l, r) =>
      mergeGallerySpace(id, l, r, tombstones)
    ),
    calendarData: mergeSpaceMap(localVault.calendarData, remoteVault.calendarData, (id, l, r) =>
      mergeCalendarSpace(id, l, r, tombstones)
    ),
    studioData: mergeSpaceMap(localVault.studioData, remoteVault.studioData, (id, l, r) =>
      mergeStudioSpace(id, l, r, tombstones)
    ),
    arkanyamonData: mergeSpaceMap(localVault.arkanyamonData, remoteVault.arkanyamonData, (id, l, r) =>
      mergeArkanyamonSpace(id, l, r, tombstones)
    ),
    casualData: mergeSpaceMap(localVault.casualData, remoteVault.casualData, (_id, l, r) =>
      mergeCasualSpace(l, r)
    ),
  };
}
