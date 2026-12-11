import { lazy, Suspense } from 'react';
import type {
  AppSettings,
  ArtModuleId,
  CharacterAvatar,
  ConlangDictionary,
  CrossModuleLink,
  GalleryMediaItem,
  LibraryBook,
  LibraryWorkspaceData,
  LiterarySubTool,
  MoodBoard,
  MusicAlbum,
  Scene3DData,
  SfxAudioItem,
  StudioProject,
  TimelineEra,
  TimelineEvent,
  Universe,
  VaultDatabase,
  VaultFolder,
  VaultNote,
  WorldBibleEntry,
  WorldBuildingSubTab,
  WorldLocation,
  WorldMap,
} from '../../types/vault';
import { createNoteFromTemplate, NOTE_TEMPLATES } from '../../data/templates';

const LibraryView = lazy(() =>
  import('../../components/library/LibraryView').then((m) => ({ default: m.LibraryView }))
);
const DocumentsView = lazy(() =>
  import('../../components/universe/DocumentsView').then((m) => ({ default: m.DocumentsView }))
);
const WorldBuildingView = lazy(() =>
  import('../../components/universe/WorldBuildingView').then((m) => ({
    default: m.WorldBuildingView,
  }))
);
const CharactersView = lazy(() =>
  import('../../components/universe/CharactersView').then((m) => ({ default: m.CharactersView }))
);
const GraphAuditView = lazy(() =>
  import('../../components/GraphAuditView').then((m) => ({ default: m.GraphAuditView }))
);
const StoryEngineView = lazy(() =>
  import('./StoryEngineView').then((m) => ({ default: m.StoryEngineView }))
);

export interface LiteraryModuleViewProps {
  vault: VaultDatabase;
  universe: Universe;
  literaryTool: LiterarySubTool;
  worldSubTab: WorldBuildingSubTab;
  darkMode: boolean;
  settings: AppSettings;
  notes: VaultNote[];
  folders: VaultFolder[];
  avatars: CharacterAvatar[];
  events: TimelineEvent[];
  maps: WorldMap[];
  locations: WorldLocation[];
  bibleEntries: WorldBibleEntry[];
  conlangDictionaries: ConlangDictionary[];
  libraryData: LibraryWorkspaceData;
  activeBookId: string | null;
  activeNoteId: string | null;
  galleryItems: GalleryMediaItem[];
  moodboards: MoodBoard[];
  scenes3d: Scene3DData[];
  albums: MusicAlbum[];
  sfxItems: SfxAudioItem[];
  studioProjects: StudioProject[];
  crossLinks: CrossModuleLink[];
  firebaseUid?: string | null;
  onChangeLiteraryTool: (tool: LiterarySubTool) => void;
  onChangeWorldSubTab: (tab: WorldBuildingSubTab) => void;
  onSelectBook: (id: string | null) => void;
  onSelectNote: (id: string | null) => void;
  onUpdateLibrary: (updater: (prev: LibraryWorkspaceData) => LibraryWorkspaceData) => void;
  onCreateDocument: (folderId?: string | null) => void;
  onCreateCharacterNote: (created: VaultNote) => void;
  onCreateLinkedNote: (title: string, initialContent?: string) => string;
  onUpdateNote: (id: string, patch: Partial<VaultNote>) => void;
  onDeleteNote: (id: string) => void;
  onExportNoteMd: (id: string) => void;
  onCreateFolder: (name: string, parentId?: string | null) => void;
  onDeleteFolder: (folderId: string) => void;
  onSaveEvent: (ev: TimelineEvent) => void;
  onDeleteEvent: (id: string) => void;
  onUpdateEras: (eras: TimelineEra[]) => void;
  onCreateMap: (map: WorldMap) => void;
  onUpdateMap: (mapId: string, updater: (m: WorldMap) => WorldMap) => void;
  onDeleteMap: (mapId: string) => void;
  onCreateLocation: (loc: WorldLocation) => void;
  onUpdateLocation: (id: string, patch: Partial<WorldLocation>) => void;
  onDeleteLocation: (id: string) => void;
  onSaveBibleEntry: (entry: WorldBibleEntry) => void;
  onDeleteBibleEntry: (id: string) => void;
  onSaveConlangDict: (dict: ConlangDictionary) => void;
  onDeleteConlangDict: (id: string) => void;
  onSaveWordToDictionary: (payload: {
    word: string;
    pos: string;
    translation: string;
    notes: string;
    root?: string;
    example?: string;
  }) => void;
  onSaveAvatar: (avatar: CharacterAvatar, isNew: boolean) => void;
  onDeleteAvatar: (id: string) => void;
  onApplyAvatarToNote: (noteId: string, previewDataUrl: string, avatarId?: string) => void;
  onRenameSupertag: (oldTag: string, newTag: string) => void;
  onImportNote: (note: VaultNote) => void;
  onImportVaultJson: (db: VaultDatabase) => void;
  onClearVault: () => Promise<void>;
  onAddCrossLink: (link: CrossModuleLink) => void;
  onRemoveCrossLink: (linkId: string) => void;
  onJumpToModuleItem: (mod: ArtModuleId) => void;
  onNotify: (msg: string) => void;
  onMajorChange: () => void;
}

export function LiteraryModuleView(props: LiteraryModuleViewProps) {
  const {
    vault,
    universe,
    literaryTool,
    worldSubTab,
    darkMode,
    settings,
    notes,
    folders,
    avatars,
    events,
    maps,
    locations,
    bibleEntries,
    conlangDictionaries,
    libraryData,
    activeBookId,
    activeNoteId,
    galleryItems,
    moodboards,
    scenes3d,
    albums,
    sfxItems,
    studioProjects,
    crossLinks,
    firebaseUid,
    onChangeLiteraryTool,
    onChangeWorldSubTab,
    onSelectBook,
    onSelectNote,
    onUpdateLibrary,
    onCreateDocument,
    onCreateCharacterNote,
    onCreateLinkedNote,
    onUpdateNote,
    onDeleteNote,
    onExportNoteMd,
    onCreateFolder,
    onDeleteFolder,
    onSaveEvent,
    onDeleteEvent,
    onUpdateEras,
    onCreateMap,
    onUpdateMap,
    onDeleteMap,
    onCreateLocation,
    onUpdateLocation,
    onDeleteLocation,
    onSaveBibleEntry,
    onDeleteBibleEntry,
    onSaveConlangDict,
    onDeleteConlangDict,
    onSaveWordToDictionary,
    onSaveAvatar,
    onDeleteAvatar,
    onApplyAvatarToNote,
    onRenameSupertag,
    onImportNote,
    onImportVaultJson,
    onClearVault,
    onAddCrossLink,
    onRemoveCrossLink,
    onJumpToModuleItem,
    onNotify,
    onMajorChange,
  } = props;

  return (
    <Suspense
      fallback={
        <div className="h-full flex items-center justify-center text-xs text-[var(--cg-ink-muted)]">
          Carregando ferramenta literária...
        </div>
      }
    >
      {literaryTool === 'biblioteca' && (
        <LibraryView
          data={libraryData}
          activeBookId={activeBookId}
          onSelectBook={onSelectBook}
          onUpdateData={onUpdateLibrary}
          onNotify={onNotify}
          onMajorChange={onMajorChange}
          firebaseUid={firebaseUid}
          onSaveWordToDictionary={onSaveWordToDictionary}
          onExtractExcerptToNote={(bookTitle: string, excerpt: string) => {
            const noteId = onCreateLinkedNote(
              `Trechos — ${bookTitle}`,
              `> "${excerpt}"\n\n— Extraído de [[${bookTitle}]]`
            );
            if (noteId) {
              onSelectNote(noteId);
              onChangeLiteraryTool('documentos');
              onNotify('Trecho enviado para nota no WordCraft!');
            }
          }}
        />
      )}

      {literaryTool === 'documentos' && (
        <DocumentsView
          notes={notes}
          folders={folders}
          activeNoteId={activeNoteId}
          onSelectNote={onSelectNote}
          onCreateDocument={onCreateDocument}
          onUpdateNote={onUpdateNote}
          onDeleteNote={onDeleteNote}
          onCreateFolder={onCreateFolder}
          onDeleteFolder={onDeleteFolder}
          onExportNoteMd={onExportNoteMd}
          onNotify={onNotify}
          locations={locations}
          bibleEntries={bibleEntries}
          galleryItems={galleryItems}
          books={libraryData.books}
          crossLinks={crossLinks}
        />
      )}

      {literaryTool === 'worldbuilding' && (
        <WorldBuildingView
          activeSubTab={worldSubTab}
          onChangeSubTab={onChangeWorldSubTab}
          universe={universe}
          notes={notes}
          events={events}
          maps={maps}
          locations={locations}
          bibleEntries={bibleEntries}
          conlangDictionaries={conlangDictionaries}
          galleryItems={galleryItems}
          darkMode={darkMode}
          settings={settings}
          onSaveEvent={onSaveEvent}
          onDeleteEvent={onDeleteEvent}
          onUpdateEras={onUpdateEras}
          onSelectNote={(nid) => {
            onSelectNote(nid);
            onChangeLiteraryTool('documentos');
          }}
          onCreateLinkedNote={onCreateLinkedNote}
          onCreateMap={onCreateMap}
          onUpdateMap={onUpdateMap}
          onDeleteMap={onDeleteMap}
          onCreateLocation={onCreateLocation}
          onUpdateLocation={onUpdateLocation}
          onDeleteLocation={onDeleteLocation}
          onSaveBibleEntry={onSaveBibleEntry}
          onDeleteBibleEntry={onDeleteBibleEntry}
          onSaveConlangDict={onSaveConlangDict}
          onDeleteConlangDict={onDeleteConlangDict}
          onNotify={onNotify}
        />
      )}

      {literaryTool === 'personagens' && (
        <CharactersView
          universeId={universe.id}
          notes={notes}
          avatars={avatars}
          locations={locations}
          bibleEntries={bibleEntries}
          galleryItems={galleryItems}
          moodboards={moodboards}
          scenes3d={scenes3d}
          crossLinks={crossLinks}
          onSelectNote={(nid) => {
            onSelectNote(nid);
            onChangeLiteraryTool('documentos');
          }}
          onCreateCharacter={() => {
            const tpl =
              NOTE_TEMPLATES.find((t) => t.id === 'tpl_personagem') || NOTE_TEMPLATES[0];
            const created = createNoteFromTemplate(tpl, {
              universeId: universe.id,
              universeName: universe.name,
              title: `Personagem ${notes.filter((n) => n.type === 'personagem').length + 1}`,
            });
            onCreateCharacterNote(created);
            return created;
          }}
          onUpdateNote={onUpdateNote}
          onDeleteNote={onDeleteNote}
          onSaveAvatar={onSaveAvatar}
          onDeleteAvatar={onDeleteAvatar}
          onApplyAvatarToNote={onApplyAvatarToNote}
          onExportChatToWordCraft={(docTitle, proseBody) => {
            const noteId = onCreateLinkedNote(docTitle, proseBody);
            if (noteId) {
              onSelectNote(noteId);
              onChangeLiteraryTool('documentos');
              onNotify('Conversa exportada para documento no WordCraft!');
            }
          }}
          onNotify={onNotify}
        />
      )}

      {literaryTool === 'grafo' && (
        <GraphAuditView
          vault={vault}
          universeId={universe.id}
          universeName={universe.name}
          notes={notes}
          onSelectNote={(nid) => {
            onSelectNote(nid);
            onChangeLiteraryTool('documentos');
          }}
          onCreateLinkedNote={onCreateLinkedNote}
          onRenameSupertag={onRenameSupertag}
          onImportNote={onImportNote}
          onImportVaultJson={onImportVaultJson}
          onClearVault={onClearVault}
          onNotify={onNotify}
          galleryItems={galleryItems}
          moodboards={moodboards}
          books={libraryData.books as LibraryBook[]}
          albums={albums}
          sfxItems={sfxItems}
          studioProjects={studioProjects}
          crossLinks={crossLinks}
          onAddCrossLink={onAddCrossLink}
          onRemoveCrossLink={onRemoveCrossLink}
          onJumpToModuleItem={onJumpToModuleItem}
        />
      )}
      {literaryTool === 'historia_arg' && (
        <StoryEngineView
          universeId={universe.id}
          universeName={universe.name}
          avatars={avatars}
          galleryItems={galleryItems}
          albums={albums}
          sfxItems={sfxItems}
          onNotify={onNotify}
        />
      )}
    </Suspense>
  );
}

export default LiteraryModuleView;
