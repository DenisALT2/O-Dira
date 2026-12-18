import { KANTO_151, type MonsterSpecies } from '../../core/data/kanto151';

export { KANTO_151 };
export type { MonsterSpecies };

const SPECIES_BY_ID = new Map<string, MonsterSpecies>(
  KANTO_151.map((species) => [species.id, species])
);

const SPECIES_BY_DEX = new Map<number, MonsterSpecies>(
  KANTO_151.map((species) => [species.dexNumber, species])
);

export function getPokemonSpeciesById(id: string): MonsterSpecies | undefined {
  return SPECIES_BY_ID.get(id);
}

export function getPokemonSpeciesByDex(dexNumber: number): MonsterSpecies | undefined {
  return SPECIES_BY_DEX.get(dexNumber);
}

/**
 * URL oficial de sprite/ícone pixel-art compartilhada entre Poké Sabor, Quimê e Fichas de Personagem.
 */
export function getPokemonOfficialSpriteUrl(
  dexNumber: number,
  options?: { back?: boolean; shiny?: boolean }
): string {
  const backPart = options?.back ? 'back/' : '';
  const shinyPart = options?.shiny ? 'shiny/' : '';
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${backPart}${shinyPart}${dexNumber}.png`;
}

export function getPokemonFallbackArtworkUrl(dexNumber: number): string {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${dexNumber}.png`;
}

export function searchPokemonSpecies(query: string, limit = 24): MonsterSpecies[] {
  const q = query.trim().toLowerCase();
  if (!q) return KANTO_151.slice(0, limit);
  const numQuery = q.replace(/^#/, '');
  return KANTO_151.filter((sp) => {
    const dexStr = String(sp.dexNumber).padStart(3, '0');
    return (
      sp.name.toLowerCase().includes(q) ||
      sp.id.toLowerCase().includes(q) ||
      dexStr.includes(numQuery) ||
      String(sp.dexNumber) === numQuery ||
      sp.type.toLowerCase().includes(q) ||
      (sp.secondaryType?.toLowerCase().includes(q) ?? false)
    );
  }).slice(0, limit);
}
