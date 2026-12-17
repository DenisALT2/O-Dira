import { useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  CloudSun,
  Compass,
  Folder,
  ImagePlus,
  Landmark,
  MapPin,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type { WorldLocation, WorldMap } from '../../../../../core/types/vault';
import { generateId } from '../../../../../shared/utils/vaultLogic';
import { AccessibleTooltip } from '../../../../../shared/ui';

interface LocationsViewProps {
  universeId: string;
  locations: WorldLocation[];
  maps: WorldMap[];
  selectedLocationId?: string | null;
  onSelectLocationId?: (id: string) => void;
  onCreateLocation: (loc: WorldLocation) => void;
  onUpdateLocation: (id: string, patch: Partial<WorldLocation>) => void;
  onDeleteLocation: (id: string) => void;
}

const LOCATION_KINDS = [
  'Cidade',
  'Capital',
  'Reino / País',
  'Região',
  'Floresta / Bioma',
  'Ruína',
  'Fortaleza',
  'Santuário',
  'Ilha / Arquipélago',
  'Planeta / Plano',
];

export function LocationsView({
  universeId,
  locations,
  maps,
  selectedLocationId,
  onSelectLocationId,
  onCreateLocation,
  onUpdateLocation,
  onDeleteLocation,
}: LocationsViewProps) {
  const [internalSelectedId, setInternalSelectedId] = useState<string>(locations[0]?.id || '');
  const selectedId = selectedLocationId || internalSelectedId;
  const setSelectedId = (id: string) => {
    setInternalSelectedId(id);
    onSelectLocationId?.(id);
  };
  const [query, setQuery] = useState('');
  const [kindFilter, setKindFilter] = useState('all');
  const [folderFilter, setFolderFilter] = useState<string>('all');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const folderNames = useMemo(
    () =>
      Array.from(new Set(locations.map((l) => (l.folder || '').trim()).filter(Boolean))).sort((a, b) =>
        a.localeCompare(b, 'pt-BR')
      ),
    [locations]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return locations
      .filter((loc) => {
        if (kindFilter !== 'all' && loc.kind !== kindFilter) return false;
        const locFolder = (loc.folder || '').trim();
        if (folderFilter === 'none' && locFolder) return false;
        if (folderFilter !== 'all' && folderFilter !== 'none' && locFolder !== folderFilter) return false;
        if (q) {
          const hay = `${loc.name} ${loc.region} ${loc.kind} ${loc.summary} ${loc.lore}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  }, [locations, query, kindFilter, folderFilter]);

  const active = useMemo(
    () => locations.find((l) => l.id === selectedId) || filtered[0] || null,
    [locations, selectedId, filtered]
  );

  const handleCreate = () => {
    const now = new Date().toISOString();
    const created: WorldLocation = {
      id: generateId('loc'),
      universeId,
      name: 'Novo Local',
      region: '',
      kind: 'Cidade',
      climate: '',
      population: '',
      government: '',
      summary: '',
      lore: '',
      parentLocationId: null,
      linkedNoteIds: [],
      tags: [],
      createdAt: now,
      updatedAt: now,
    };
    onCreateLocation(created);
    setSelectedId(created.id);
  };

  const handleCoverUpload = (file: File) => {
    if (!active) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateLocation(active.id, { coverImage: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  const childLocations = useMemo(
    () => (active ? locations.filter((l) => l.parentLocationId === active.id) : []),
    [locations, active]
  );

  return (
    <div className="relative flex h-full min-h-0 bg-transparent">
      {mobileDrawerOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/50 md:hidden"
          onClick={() => setMobileDrawerOpen(false)}
          aria-hidden="true"
        />
      )}
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleCoverUpload(f);
          e.target.value = '';
        }}
      />

      {/* Left locations list */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 md:static shrink-0 border-r border-[var(--cg-border)] bg-[var(--cg-sidebar)] flex flex-col min-h-0 transition-all duration-200 ${
          mobileDrawerOpen ? 'translate-x-0 w-64 shadow-2xl' : '-translate-x-full md:translate-x-0'
        } ${sidebarCollapsed ? 'md:w-11' : 'md:w-64'}`}
      >
        {sidebarCollapsed && (
          <div className="hidden md:flex flex-col items-center py-2.5">
            <button
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              title="Expandir locais"
              aria-label="Expandir barra de locais"
              className="p-1.5 rounded-md text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-white/[0.06]"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          </div>
        )}
        <div className={`p-3 border-b border-[var(--cg-border)] space-y-2 ${sidebarCollapsed ? 'md:hidden' : ''}`}>
          <div className="flex items-center justify-between gap-1">
            <span className="text-xs font-semibold text-[var(--cg-ink)]">
              Locais ({locations.length})
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleCreate}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium bg-[var(--cg-accent)] text-white hover:bg-[var(--cg-accent-hover)]"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Novo</span>
              </button>
              <button
                type="button"
                onClick={() => setSidebarCollapsed(true)}
                title="Recolher barra"
                aria-label="Recolher barra de locais"
                className="hidden md:inline-flex p-1.5 rounded-md text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-white/[0.05]"
              >
                <PanelLeftClose className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Fechar barra de locais"
                className="md:hidden p-1.5 rounded-md text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="relative flex-1 min-w-0">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--cg-ink-muted)]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar locais..."
                className="w-full pl-8 pr-2 py-1.5 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
              />
            </div>
            <button
              type="button"
              onClick={() => setFiltersOpen((v) => !v)}
              aria-expanded={filtersOpen}
              aria-label="Filtros e pastas"
              title="Filtros e pastas"
              className={`p-1.5 rounded-lg border transition-colors shrink-0 ${
                filtersOpen || kindFilter !== 'all' || folderFilter !== 'all'
                  ? 'bg-[var(--cg-accent-soft)] border-[var(--cg-accent)]/50 text-[var(--cg-accent-text)]'
                  : 'bg-[var(--cg-bg)] border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </button>
          </div>
          {filtersOpen && (
            <div className="space-y-2 pt-1">
              <select
                aria-label="Filtrar por tipo de local"
                value={kindFilter}
                onChange={(e) => setKindFilter(e.target.value)}
                className="w-full px-2 py-1 text-xs rounded-md bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink-muted)] focus:outline-none"
              >
                <option value="all">Todos os tipos</option>
                {LOCATION_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filtrar por pasta"
                value={folderFilter}
                onChange={(e) => setFolderFilter(e.target.value)}
                className="w-full px-2 py-1 text-xs rounded-md bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink-muted)] focus:outline-none"
              >
                <option value="all">Todas as pastas</option>
                <option value="none">Sem pasta</option>
                {folderNames.map((f) => (
                  <option key={f} value={f}>
                    Pasta: {f}
                  </option>
                ))}
              </select>
              {active && (
                <div className="flex items-center gap-1.5 pt-0.5">
                  <Folder className="w-3.5 h-3.5 shrink-0 text-[var(--cg-ink-muted)]" />
                  <input
                    type="text"
                    list="loc-folder-list"
                    value={active.folder || ''}
                    onChange={(e) =>
                      onUpdateLocation(active.id, { folder: e.target.value.trim() || undefined })
                    }
                    placeholder="Pasta do local..."
                    aria-label="Pasta do local selecionado"
                    className="w-full px-2 py-1 text-[11px] rounded-md bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
                  />
                  <datalist id="loc-folder-list">
                    {folderNames.map((f) => (
                      <option key={f} value={f} />
                    ))}
                  </datalist>
                </div>
              )}
            </div>
          )}
        </div>

        <div className={`flex-1 overflow-y-auto p-2 space-y-1 ${sidebarCollapsed ? 'md:hidden' : ''}`}>
          {filtered.map((loc) => {
            const sel = active?.id === loc.id;
            return (
              <button
                key={loc.id}
                type="button"
                onClick={() => setSelectedId(loc.id)}
                className={`w-full flex items-center gap-2.5 px-2 py-1.5 rounded-xl text-left transition-colors border ${
                  sel
                    ? 'bg-[var(--cg-accent-soft)] border-[var(--cg-accent)]/40 text-[var(--cg-ink)]'
                    : 'border-transparent text-[var(--cg-ink-muted)] hover:bg-white/[0.04] hover:text-[var(--cg-ink)]'
                }`}
              >
                {loc.coverImage ? (
                  <img
                    src={loc.coverImage}
                    alt={loc.name}
                    className="w-8 h-8 rounded-lg object-cover shrink-0 border border-white/10"
                  />
                ) : (
                  <span className="w-8 h-8 rounded-lg shrink-0 flex items-center justify-center bg-amber-500/10 border border-amber-500/20">
                    <MapPin className="w-4 h-4 text-amber-400" />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-medium truncate">{loc.name || 'Sem nome'}</div>
                  <div className="text-[10px] opacity-65 truncate">
                    {loc.kind}
                    {loc.region ? ` · ${loc.region}` : ''}
                  </div>
                </div>
              </button>
            );
          })}
          {locations.length === 0 && (
            <div className="px-3 py-6 text-center text-xs text-[var(--cg-ink-muted)]">
              <AccessibleTooltip
                content="Cadastre reinos, cidades, biomas e pontos de interesse do universo."
                side="right"
              >
                <button
                  type="button"
                  onClick={handleCreate}
                  className="px-3 py-1.5 rounded-lg bg-[var(--cg-accent)] text-white text-xs font-medium"
                >
                  + Criar local
                </button>
              </AccessibleTooltip>
            </div>
          )}
        </div>
      </aside>

      {/* Main editor */}
      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        <div className="md:hidden px-3 h-11 border-b border-[var(--cg-border)] bg-[var(--cg-surface)] flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-xs font-medium text-[var(--cg-ink)]"
          >
            <PanelLeftOpen className="w-3.5 h-3.5" />
            <span>Locais</span>
          </button>
          <span className="text-xs text-[var(--cg-ink-muted)] truncate">
            {active?.name || 'Sem local'}
          </span>
        </div>

      {/* Main location editor */}
      <div className="flex-1 min-w-0 overflow-y-auto p-4 sm:p-5">
        {active ? (
          <div className="max-w-3xl mx-auto space-y-6">
            {/* Cover banner */}
            <div className="relative rounded-xl overflow-hidden border border-[var(--cg-border)] bg-[var(--cg-surface)]">
              {active.coverImage ? (
                <img
                  src={active.coverImage}
                  alt={active.name}
                  className="w-full h-44 object-cover"
                />
              ) : (
                <div className="h-28 flex items-center justify-center bg-gradient-to-br from-[#161B22] to-[#0E1116]">
                  <Compass className="w-8 h-8 text-[var(--cg-ink-muted)] opacity-25" />
                </div>
              )}
              <div className="absolute top-3 right-3 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/70 text-xs text-white hover:bg-black"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>{active.coverImage ? 'Trocar capa' : 'Adicionar capa'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDeleteLocation(active.id);
                    setSelectedId('');
                  }}
                  title="Excluir local"
                  className="p-1.5 rounded-lg bg-black/70 text-rose-300 hover:bg-rose-950"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Title & quick attributes */}
            <div className="space-y-4">
              <input
                type="text"
                value={active.name}
                onChange={(e) => onUpdateLocation(active.id, { name: e.target.value })}
                placeholder="Nome do local..."
                className="w-full bg-transparent text-2xl font-bold text-[var(--cg-ink)] focus:outline-none"
              />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="space-y-1">
                  <span className="text-[11px] text-[var(--cg-ink-muted)]">Tipo</span>
                  <select
                    value={active.kind}
                    onChange={(e) => onUpdateLocation(active.id, { kind: e.target.value })}
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
                  >
                    {LOCATION_KINDS.map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] text-[var(--cg-ink-muted)]">Região / Continente</span>
                  <input
                    type="text"
                    value={active.region}
                    onChange={(e) => onUpdateLocation(active.id, { region: e.target.value })}
                    placeholder="Ex: Costa Norte"
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] text-[var(--cg-ink-muted)]">Pertence a</span>
                  <select
                    value={active.parentLocationId || ''}
                    onChange={(e) =>
                      onUpdateLocation(active.id, { parentLocationId: e.target.value || null })
                    }
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
                  >
                    <option value="">Nenhum (Raiz)</option>
                    {locations
                      .filter((l) => l.id !== active.id)
                      .map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.name}
                        </option>
                      ))}
                  </select>
                </label>
              </div>

              <div className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setDetailsOpen((v) => !v)}
                  aria-expanded={detailsOpen}
                  className="w-full flex items-center justify-between gap-2 px-3 py-2 text-left hover:bg-white/[0.02]"
                >
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--cg-ink-muted)]">
                    {detailsOpen ? (
                      <ChevronDown className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5" />
                    )}
                    <span>Detalhes Geográficos & Políticos</span>
                  </span>
                  {!detailsOpen && (
                    <span className="text-[11px] text-[var(--cg-ink-muted)] truncate max-w-[55%]">
                      {[active.climate, active.population, active.government]
                        .filter(Boolean)
                        .join(' · ') || 'Opcional'}
                    </span>
                  )}
                </button>
                {detailsOpen && (
                  <div className="p-3 pt-2 border-t border-[var(--cg-border)] space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <label className="space-y-1">
                        <span className="text-[11px] text-[var(--cg-ink-muted)] flex items-center gap-1">
                          <CloudSun className="w-3 h-3" /> Clima
                        </span>
                        <input
                          type="text"
                          value={active.climate || ''}
                          onChange={(e) => onUpdateLocation(active.id, { climate: e.target.value })}
                          placeholder="Temperado, árido..."
                          className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none"
                        />
                      </label>

                      <label className="space-y-1">
                        <span className="text-[11px] text-[var(--cg-ink-muted)] flex items-center gap-1">
                          <Users className="w-3 h-3" /> População
                        </span>
                        <input
                          type="text"
                          value={active.population || ''}
                          onChange={(e) => onUpdateLocation(active.id, { population: e.target.value })}
                          placeholder="Ex: 45.000 habitantes"
                          className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none"
                        />
                      </label>

                      <label className="space-y-1">
                        <span className="text-[11px] text-[var(--cg-ink-muted)] flex items-center gap-1">
                          <Landmark className="w-3 h-3" /> Governo / Controle
                        </span>
                        <input
                          type="text"
                          value={active.government || ''}
                          onChange={(e) => onUpdateLocation(active.id, { government: e.target.value })}
                          placeholder="Conselho, Monarquia..."
                          className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none"
                        />
                      </label>
                    </div>

                    {maps.length > 0 && (
                      <label className="block space-y-1">
                        <span className="text-[11px] text-[var(--cg-ink-muted)]">Mapa vinculado</span>
                        <select
                          value={active.linkedMapId || ''}
                          onChange={(e) =>
                            onUpdateLocation(active.id, { linkedMapId: e.target.value || undefined })
                          }
                          className="w-full sm:w-64 px-2.5 py-1.5 text-xs rounded-lg bg-[var(--cg-bg)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none"
                        >
                          <option value="">Sem mapa</option>
                          {maps.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                  </div>
                )}
              </div>

              <label className="block space-y-1">
                <span className="text-[11px] text-[var(--cg-ink-muted)]">Resumo</span>
                <textarea
                  rows={2}
                  value={active.summary}
                  onChange={(e) => onUpdateLocation(active.id, { summary: e.target.value })}
                  placeholder="O que torna este local memorável?"
                  className="w-full px-3 py-2 text-xs rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)] resize-y"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] text-[var(--cg-ink-muted)]">
                  História, Cultura e Geografia
                </span>
                <textarea
                  rows={8}
                  value={active.lore}
                  onChange={(e) => onUpdateLocation(active.id, { lore: e.target.value })}
                  placeholder="Descreva a fundação, pontos turísticos, economia, segredos e cultura local..."
                  className="w-full px-3 py-2.5 text-sm leading-relaxed rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)] resize-y"
                />
              </label>

              {childLocations.length > 0 && (
                <div className="pt-3 border-t border-[var(--cg-border)] space-y-2">
                  <div className="text-xs font-medium text-[var(--cg-ink-muted)]">
                    Sublocais dentro de {active.name}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {childLocations.map((child) => (
                      <button
                        key={child.id}
                        type="button"
                        onClick={() => setSelectedId(child.id)}
                        className="p-2.5 rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)] hover:border-[var(--cg-accent)] text-left"
                      >
                        <div className="text-xs font-medium text-[var(--cg-ink)] truncate">
                          {child.name}
                        </div>
                        <div className="text-[10px] text-[var(--cg-ink-muted)]">{child.kind}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-center space-y-3">
            <MapPin className="w-10 h-10 text-[var(--cg-ink-muted)] opacity-35" />
            <div className="text-sm font-medium text-[var(--cg-ink)]">Locais do Universo</div>
            <p className="text-xs text-[var(--cg-ink-muted)] max-w-sm">
              Organize reinos, cidades, biomas e lugares importantes conectados aos seus mapas.
            </p>
            <button
              type="button"
              onClick={handleCreate}
              className="px-4 py-2 rounded-lg bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] text-white text-xs font-medium"
            >
              Criar primeiro local
            </button>
          </div>
        )}
      </div>
      </div>
    </div>
  );
}
