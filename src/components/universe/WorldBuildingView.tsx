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

const SUBTABS: Array<{
  id: WorldBuildingSubTab;
  label: string;
  accent: string;
  icon: typeof Clock;
}> = [
  { id: 'biblia', label: 'Bíblia', accent: '#F59E0B', icon: BookOpen },
  { id: 'dicionario', label: 'Dicionário', accent: '#FBBF24', icon: Languages },
  { id: 'mapas', label: 'Mapas', accent: '#D97706', icon: MapIcon },
  { id: 'locais', label: 'Locais', accent: '#F59E0B', icon: MapPin },
  { id: 'cronologia', label: 'Cronologia', accent: '#FBBF24', icon: Clock },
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
      <div className="px-3 sm:px-4 py-2 border-b border-[var(--cg-border)] bg-[var(--cg-surface)] flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
        {SUBTABS.map(({ id, label, accent, icon: Icon }) => {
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
              style={
                active
                  ? {
                      backgroundColor: `${accent}1c`,
                      borderColor: `${accent}55`,
                      color: accent,
                    }
                  : undefined
              }
              className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer border ${
                active
                  ? ''
                  : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-[var(--cg-surface-soft)] border-transparent'
              }`}
            >
              <span
                className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: active ? `${accent}26` : `${accent}14`,
                  color: accent,
                }}
              >
                <Icon className="w-3.5 h-3.5" />
              </span>
              <span>{label}</span>
              {count > 0 && (
                <span className="font-mono text-[10px] opacity-75 tabular-nums">{count}</span>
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
