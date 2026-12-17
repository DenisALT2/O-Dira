import type {
  CharacterAvatarBaseConfig,
  CharacterAvatarConfig,
  CharacterViewAngle,
} from '../../core/types/vault';

export interface CharacterAngleMeta {
  id: CharacterViewAngle;
  label: string;
  shortLabel: string;
  description: string;
}

export const CHARACTER_VIEW_ANGLES: CharacterAngleMeta[] = [
  { id: 'frente', label: 'Frente', shortLabel: 'Frente', description: 'Visão frontal base (herança global)' },
  { id: 'tres_quartos', label: '3/4', shortLabel: '3/4', description: 'Ângulo três-quartos dinâmico' },
  { id: 'perfil_dir', label: 'Perfil D', shortLabel: 'Perfil D', description: 'Perfil voltado para a direita' },
  { id: 'perfil_esq', label: 'Perfil E', shortLabel: 'Perfil E', description: 'Perfil voltado para a esquerda' },
  { id: 'costas', label: 'Costas', shortLabel: 'Costas', description: 'Visão traseira completa' },
];

export type NonFrontAngle = Exclude<CharacterViewAngle, 'frente'>;

/**
 * Strips angle-meta fields to obtain pure frontal base attributes.
 */
export function extractBaseAttributes(config: CharacterAvatarConfig): CharacterAvatarBaseConfig {
  const { activeAngle: _a, angleOverrides: _o, ...base } = config;
  return base;
}

/**
 * Unidirectional 360° inheritance resolver:
 * `{ ...baseAttributes, ...angleOverrides[angle] }`
 * Front view (`frente`) always resolves directly to `baseAttributes`.
 */
export function resolveAvatarForAngle(
  config: CharacterAvatarConfig,
  angle: CharacterViewAngle = config.activeAngle ?? 'frente'
): CharacterAvatarConfig {
  const base = extractBaseAttributes(config);
  if (angle === 'frente') {
    return { ...base, activeAngle: 'frente', angleOverrides: config.angleOverrides };
  }
  const overrides = config.angleOverrides?.[angle];
  if (!overrides) {
    return { ...base, activeAngle: angle, angleOverrides: config.angleOverrides };
  }
  return {
    ...base,
    ...overrides,
    activeAngle: angle,
    angleOverrides: config.angleOverrides,
  };
}

/**
 * Applies a partial edit respecting unidirectional inheritance:
 * - Editing `'frente'` writes to root `baseAttributes`, automatically reflecting on all angles without local overrides.
 * - Editing any other angle writes ONLY into `angleOverrides[angle]`, never mutating `'frente'` or sibling angles.
 */
export function patchAvatarForAngle(
  config: CharacterAvatarConfig,
  angle: CharacterViewAngle,
  patch: Partial<CharacterAvatarBaseConfig>
): CharacterAvatarConfig {
  if (angle === 'frente') {
    return {
      ...config,
      ...patch,
    };
  }
  const prevOverrides = config.angleOverrides ?? {};
  const prevAnglePatch = prevOverrides[angle] ?? {};
  return {
    ...config,
    angleOverrides: {
      ...prevOverrides,
      [angle]: {
        ...prevAnglePatch,
        ...patch,
      },
    },
  };
}

/**
 * Clears all local overrides for a specific non-front angle so it inherits 100% from `'frente'` again.
 */
export function resetAngleOverrides(
  config: CharacterAvatarConfig,
  angle: CharacterViewAngle
): CharacterAvatarConfig {
  if (angle === 'frente' || !config.angleOverrides?.[angle]) return config;
  const nextOverrides = { ...config.angleOverrides };
  delete nextOverrides[angle];
  const hasAny = Object.keys(nextOverrides).length > 0;
  return {
    ...config,
    angleOverrides: hasAny ? nextOverrides : undefined,
  };
}

export function countAngleOverrides(
  config: CharacterAvatarConfig,
  angle: CharacterViewAngle
): number {
  if (angle === 'frente') return 0;
  const ov = config.angleOverrides?.[angle];
  return ov ? Object.keys(ov).length : 0;
}
