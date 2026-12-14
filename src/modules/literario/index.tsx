import { lazy, Suspense } from 'react';
import type {
  AppSettings,
  CharacterAvatar,
  ConlangDictionary,
  CrossModuleLink,
  GalleryMediaItem,
  LibraryWorkspaceData,
  LiterarySubTool,
  MoodBoard,
  Scene3DData,
  TimelineEra,
  TimelineEvent,
  Universe,
  VaultFolder,
  VaultNote,
  WorldBibleEntry,
  WorldBuildingSubTab,
  WorldLocation,
  WorldMap,
} from '../../types/vault';
import { generateId } from '../../utils/vaultLogic';
import { LiteraryHomeView } from './LiteraryHomeView';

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
const MoodBoardView = lazy(() =>
  import('../../components/visual/MoodBoardView').then((m) => ({ default: m.MoodBoardView }))
);

export interface LiteraryModuleViewProps {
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
  albums?: unknown[];
  sfxItems?: unknown[];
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
  onNotify: (msg: string) => void;
  onMajorChange: () => void;
}

export function LiteraryModuleView(props: LiteraryModuleViewProps) {
  const {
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
      {literaryTool === 'inicio' && (
        <LiteraryHomeView
          universe={universe}
          notes={notes}
          avatars={avatars}
          events={events}
          maps={maps}
          bibleEntries={bibleEntries}
          conlangDictionaries={conlangDictionaries}
          libraryData={libraryData}
          onSelectTool={onChangeLiteraryTool}
          onOpenBook={(bookId) => {
            onSelectBook(bookId);
            onChangeLiteraryTool('biblioteca');
          }}
          onOpenNote={(noteId) => {
            onSelectNote(noteId);
            onChangeLiteraryTool('documentos');
          }}
          onCreateDocument={() => {
            onCreateDocument();
            onChangeLiteraryTool('documentos');
          }}
        />
      )}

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
              onNotify('Trecho enviado para Documentos!');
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
            const now = new Date().toISOString();
            const created: VaultNote = {
              id: generateId('note'),
              universeId: universe.id,
              title: `Personagem ${notes.filter((n) => n.type === 'personagem').length + 1}`,
              aliases: [],
              type: 'personagem',
              supertags: [],
              summary: '',
              editorMode: 'documento',
              blocks: [{ id: generateId('b'), type: 'paragraph', content: '', indent: 0 }],
              properties: {
                status: 'rascunho',
                mundoNome: universe.name,
                importancia: 3,
                custom: {},
              },
              snapshots: [],
              createdAt: now,
              updatedAt: now,
            };
            onCreateCharacterNote(created);
            return created;
          }}
          onUpdateNote={onUpdateNote}
          onDeleteNote={onDeleteNote}
          onSaveAvatar={onSaveAvatar}
          onDeleteAvatar={onDeleteAvatar}
          onApplyAvatarToNote={onApplyAvatarToNote}
          onSaveBibleEntry={onSaveBibleEntry}
          onNotify={onNotify}
        />
      )}

      {literaryTool === 'mapa_mental' && (
        <MoodBoardView
          boards={libraryData.mindMaps || []}
          activeBoardId={libraryData.activeMindMapId || libraryData.mindMaps?.[0]?.id || ''}
          galleryItems={galleryItems}
          boardTitle="Mapa Mental"
          boardIdPrefix="mapa_mental"
          inspectorStorageKey="odira_panel_mapa_mental"
          onSelectBoard={(id) =>
            onUpdateLibrary((prev) => ({
              ...prev,
              activeMindMapId: id,
            }))
          }
          onCreateBoard={(name, parentBoardId = null) => {
            const id = generateId('mm');
            const newBoard: MoodBoard = {
              id,
              name,
              parentBoardId,
              cards: [],
              connectors: [],
              strokes: [],
              updatedAt: new Date().toISOString(),
            };
            onUpdateLibrary((prev) => ({
              ...prev,
              mindMaps: [...(prev.mindMaps || []), newBoard],
              activeMindMapId: id,
            }));
            return id;
          }}
          onUpdateBoard={(boardId, updater) =>
            onUpdateLibrary((prev) => ({
              ...prev,
              mindMaps: (prev.mindMaps || []).map((b) => (b.id === boardId ? updater(b) : b)),
            }))
          }
          onDeleteBoard={(boardId) =>
            onUpdateLibrary((prev) => {
              const rest = (prev.mindMaps || []).filter((b) => b.id !== boardId);
              return {
                ...prev,
                mindMaps: rest,
                activeMindMapId:
                  prev.activeMindMapId === boardId ? rest[0]?.id || '' : prev.activeMindMapId,
              };
            })
          }
          onNotify={onNotify}
        />
      )}
    </Suspense>
  );
}

export default LiteraryModuleView;
