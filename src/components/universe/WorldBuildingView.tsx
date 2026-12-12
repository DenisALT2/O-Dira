import { useState } from 'react';
import { BookOpen, Clock, Languages, Map as MapIcon, MapPin } from 'lucide-react';
import type {
  AppSettings,
  ConlangDictionary,
  GalleryMediaItem,
  TimelineEra,
  TimelineEvent,
  Universe,
  VaultNote,
  WorldBibleEntry,
  WorldBuildingSubTab,
  WorldLocation,
  WorldMap,
} from '../../types/vault';
import { TimelineView } from '../TimelineView';
import { MapView } from '../MapView';
import { LocationsView } from './LocationsView';
import { WorldBibleView } from './WorldBibleView';
import { ConlangDictionaryView } from './ConlangDictionaryView';
import { DEFAULT_SETTINGS } from '../../data/settingsDefaults';

interface WorldBuildingViewProps {
  activeSubTab: WorldBuildingSubTab;
  onChangeSubTab: (tab: WorldBuildingSubTab) => void;
  universe: Universe;
  notes: VaultNote[];
  events: TimelineEvent[];
  maps: WorldMap[];
  locations: WorldLocation[];
  bibleEntries: WorldBibleEntry[];
  conlangDictionaries: ConlangDictionary[];
  galleryItems: GalleryMediaItem[];
  darkMode: boolean;
  settings?: AppSettings;
  onSaveEvent: (ev: TimelineEvent) => void;
  onDeleteEvent: (id: string) => void;
  onUpdateEras: (eras: TimelineEra[]) => void;
  onSelectNote: (noteId: string) => void;
  onCreateLinkedNote: (title: string, initialBody?: string) => string;
  onCreateMap: (map: WorldMap) => void;
  onUpdateMap: (mapId: string, updater: (map: WorldMap) => WorldMap) => void;
  onDeleteMap: (mapId: string) => void;
  onCreateLocation: (loc: WorldLocation) => void;
  onUpdateLocation: (id: string, patch: Partial<WorldLocation>) => void;
  onDeleteLocation: (id: string) => void;
  onSaveBibleEntry: (entry: WorldBibleEntry) => void;
  onDeleteBibleEntry: (id: string) => void;
  onSaveConlangDict: (dict: ConlangDictionary) => void;
  onDeleteConlangDict: (id: string) => void;
  onNotify?: (msg: string) => void;
}

const SUBTABS: Array<{ id: WorldBuildingSubTab; label: string; icon: typeof Clock }> = [
  { id: 'biblia', label: 'Bíblia', icon: BookOpen },
  { id: 'dicionario', label: 'Dicionário', icon: Languages },
  { id: 'mapas', label: 'Mapas', icon: MapIcon },
  { id: 'locais', label: 'Locais', icon: MapPin },
  { id: 'cronologia', label: 'Cronologia', icon: Clock },
];

export function WorldBuildingView({
  activeSubTab,
  onChangeSubTab,
  universe,
  notes,
  events,
  maps,
  locations,
  bibleEntries,
  conlangDictionaries,
  galleryItems,
  darkMode,
  settings,
  onSaveEvent,
  onDeleteEvent,
  onUpdateEras,
  onSelectNote,
  onCreateLinkedNote,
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
  onNotify,
}: WorldBuildingViewProps) {
  const [focusedBibleId, setFocusedBibleId] = useState<string | null>(null);
  const [focusedLocationId, setFocusedLocationId] = useState<string | null>(null);

  const handleOpenLocationOrBible = (kind: 'location' | 'bible', id: string) => {
    if (kind === 'location') {
      setFocusedLocationId(id);
      onChangeSubTab('locais');
    } else {
      setFocusedBibleId(id);
      onChangeSubTab('biblia');
    }
  };

  return (
    <div className="flex flex-col h-full min-h-0 bg-transparent">
      <div className="h-11 sm:h-12 px-3 sm:px-4 border-b border-[var(--cg-border)] bg-[var(--cg-surface)] flex items-center gap-1 overflow-x-auto no-scrollbar shrink-0">
        {SUBTABS.map(({ id, label, icon: Icon }) => {
          const active = activeSubTab === id;
          const count =
            id === 'biblia'
              ? bibleEntries.length
              : id === 'dicionario'
              ? conlangDictionaries.reduce((acc, d) => acc + d.entries.length, 0)
              : id === 'cronologia'
              ? events.length
              : id === 'mapas'
              ? maps.length
              : locations.length;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChangeSubTab(id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)] border border-[var(--cg-accent)]/30'
                  : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-white/[0.04] border border-transparent'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
              {count > 0 && (
                <span className="font-mono text-[10px] opacity-70 tabular-nums">{count}</span>
              )}
            </button>
          );
        })}
      </div>

      <div className="flex-1 min-h-0 overflow-hidden">
        {activeSubTab === 'biblia' && (
          <WorldBibleView
            universeId={universe.id}
            entries={bibleEntries}
            notes={notes}
            locations={locations}
            selectedEntryId={focusedBibleId}
            onSelectEntryId={setFocusedBibleId}
            onSaveEntry={onSaveBibleEntry}
            onDeleteEntry={onDeleteBibleEntry}
            onNotify={onNotify}
          />
        )}

        {activeSubTab === 'dicionario' && (
          <ConlangDictionaryView
            universeId={universe.id}
            dictionaries={conlangDictionaries}
            onSaveDictionary={onSaveConlangDict}
            onDeleteDictionary={onDeleteConlangDict}
            onNotify={onNotify}
          />
        )}

        {activeSubTab === 'cronologia' && (
          <TimelineView
            universeId={universe.id}
            eras={universe.eras}
            events={events}
            notes={notes}
            settings={settings}
            onSaveEvent={onSaveEvent}
            onDeleteEvent={onDeleteEvent}
            onUpdateEras={onUpdateEras}
            onSelectNote={onSelectNote}
          />
        )}

        {activeSubTab === 'mapas' && (
          <MapView
            universeId={universe.id}
            maps={maps}
            notes={notes}
            locations={locations}
            bibleEntries={bibleEntries}
            galleryItems={galleryItems}
            darkMode={darkMode}
            settings={settings ?? DEFAULT_SETTINGS}
            onCreateMap={onCreateMap}
            onUpdateMap={onUpdateMap}
            onDeleteMap={onDeleteMap}
            onSelectNote={onSelectNote}
            onCreateLinkedNote={onCreateLinkedNote}
            onOpenLocationOrBible={handleOpenLocationOrBible}
          />
        )}

        {activeSubTab === 'locais' && (
          <LocationsView
            universeId={universe.id}
            locations={locations}
            maps={maps}
            selectedLocationId={focusedLocationId}
            onSelectLocationId={setFocusedLocationId}
            onCreateLocation={onCreateLocation}
            onUpdateLocation={onUpdateLocation}
            onDeleteLocation={onDeleteLocation}
          />
        )}
      </div>
    </div>
  );
}
