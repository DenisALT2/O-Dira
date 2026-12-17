import type {
  VaultDatabase,
  WorldBibleEntry,
  WorldBibleField,
  WorldLocation,
} from '../../core/types/vault';

function buildLocationFields(loc: WorldLocation): WorldBibleField[] {
  const candidates: Array<{ key: string; label: string; value?: string }> = [
    { key: 'kind', label: 'Tipo / Escala', value: loc.kind },
    { key: 'region', label: 'Região / Continente', value: loc.region },
    { key: 'climate', label: 'Clima', value: loc.climate },
    { key: 'population', label: 'População', value: loc.population },
    { key: 'government', label: 'Governo / Controle', value: loc.government },
  ];

  return candidates
    .filter((item) => Boolean(item.value && item.value.trim()))
    .map((item) => ({
      id: `loc_${loc.id}_${item.key}`,
      label: item.label,
      value: (item.value || '').trim(),
    }));
}

function convertLocationToBibleEntry(loc: WorldLocation): WorldBibleEntry {
  const now = new Date().toISOString();
  const subtitle = [loc.kind, loc.region].map((s) => (s || '').trim()).filter(Boolean).join(' · ');

  return {
    id: loc.id,
    universeId: loc.universeId,
    category: 'local',
    title: loc.name || 'Local sem nome',
    subtitle: subtitle || undefined,
    summary: loc.summary || '',
    lore: loc.lore || '',
    tags: Array.isArray(loc.tags) ? [...loc.tags] : [],
    fields: buildLocationFields(loc),
    coverImage: loc.coverImage,
    folder: loc.folder,
    linkedNoteIds: Array.isArray(loc.linkedNoteIds) ? [...loc.linkedNoteIds] : [],
    locationMeta: {
      region: loc.region || undefined,
      kind: loc.kind || undefined,
      climate: loc.climate || undefined,
      population: loc.population || undefined,
      government: loc.government || undefined,
      parentLocationId: loc.parentLocationId ?? null,
      linkedMapId: loc.linkedMapId || undefined,
    },
    createdAt: loc.createdAt || now,
    updatedAt: loc.updatedAt || now,
  };
}

/**
 * Migra de forma idempotente os registros legados de `vault.locations` para
 * verbetes de categoria `'local'` em `vault.worldBibleEntries`, preservando IDs
 * e atualizando pins de mapas que referenciam `linkedLocationId`.
 */
export function migrateLocationsToBible(vault: VaultDatabase): VaultDatabase {
  const legacyLocations = vault.locations || [];
  const existingEntries = vault.worldBibleEntries || [];
  const existingIds = new Set(existingEntries.map((entry) => entry.id));

  const hasPinsToMigrate = (vault.maps || []).some((map) =>
    (map.pins || []).some((pin) => Boolean(pin.linkedLocationId && !pin.linkedBibleEntryId))
  );

  if (
    vault.migrations?.locationsToBibleV1 &&
    legacyLocations.length === 0 &&
    !hasPinsToMigrate
  ) {
    return vault;
  }

  const migratedEntries: WorldBibleEntry[] = [];
  for (const loc of legacyLocations) {
    if (!loc?.id || existingIds.has(loc.id)) continue;
    existingIds.add(loc.id);
    migratedEntries.push(convertLocationToBibleEntry(loc));
  }

  const nextMaps = (vault.maps || []).map((map) => {
    const pinsChanged = (map.pins || []).some(
      (pin) => Boolean(pin.linkedLocationId && !pin.linkedBibleEntryId)
    );
    if (!pinsChanged) return map;

    return {
      ...map,
      pins: (map.pins || []).map((pin) =>
        pin.linkedLocationId && !pin.linkedBibleEntryId
          ? { ...pin, linkedBibleEntryId: pin.linkedLocationId }
          : pin
      ),
    };
  });

  return {
    ...vault,
    worldBibleEntries: [...existingEntries, ...migratedEntries],
    maps: nextMaps,
    locations: [],
    migrations: {
      ...vault.migrations,
      locationsToBibleV1: true,
    },
  };
}
