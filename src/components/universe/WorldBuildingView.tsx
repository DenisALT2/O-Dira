import { Clock, Map as MapIcon, MapPin } from 'lucide-react';
import type {
  AppSettings,
  TimelineEra,
  TimelineEvent,
  Universe,
  VaultNote,
  WorldBuildingSubTab,
  WorldLocation,
  WorldMap,
} from '../../types/vault';
import { TimelineView } from '../TimelineView';
import { MapView } from '../MapView';
import { LocationsView } from './LocationsView';
import { DEFAULT_SETTINGS } from '../../data/settingsDefaults';

interface WorldBuildingViewProps {
  activeSubTab: WorldBuildingSubTab;
  onChangeSubTab: (tab: WorldBuildingSubTab) => void;
  universe: Universe;
  notes: VaultNote[];
  events: TimelineEvent[];
  maps: WorldMap[];
  locations: WorldLocation[];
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
}

const SUBTABS: Array<{ id: WorldBuildingSubTab; label: string; icon: typeof Clock }> = [
  { id: 'cronologia', label: 'Cronologia', icon: Clock },
  { id: 'mapas', label: 'Mapas', icon: MapIcon },
  { id: 'locais', label: 'Locais', icon: MapPin },
];

export function WorldBuildingView({
  activeSubTab,
  onChangeSubTab,
  universe,
  notes,
  events,
  maps,
  locations,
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
}: WorldBuildingViewProps) {
  return (
    <div className="flex flex-col h-full min-h-0 bg-[var(--cg-bg)]">
      <div className="px-4 py-2 border-b border-[var(--cg-border)] bg-[var(--cg-surface)] flex items-center gap-1 shrink-0">
        {SUBTABS.map(({ id, label, icon: Icon }) => {
          const active = activeSubTab === id;
          const count =
            id === 'cronologia'
              ? events.length
              : id === 'mapas'
                ? maps.length
                : locations.length;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChangeSubTab(id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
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
            darkMode={darkMode}
            settings={settings ?? DEFAULT_SETTINGS}
            onCreateMap={onCreateMap}
            onUpdateMap={onUpdateMap}
            onDeleteMap={onDeleteMap}
            onSelectNote={onSelectNote}
            onCreateLinkedNote={onCreateLinkedNote}
          />
        )}
        {activeSubTab === 'locais' && (
          <LocationsView
            universeId={universe.id}
            locations={locations}
            maps={maps}
            onCreateLocation={onCreateLocation}
            onUpdateLocation={onUpdateLocation}
            onDeleteLocation={onDeleteLocation}
          />
        )}
      </div>
    </div>
  );
}
