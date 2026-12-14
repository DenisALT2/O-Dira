import {
  BookOpen,
  Calendar,
  Compass,
  Film,
  Gamepad,
  Home,
  Layers,
  Music,
  Palette,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';
import type { ArtModuleId, Universe, WorkspaceKind } from '../types/vault';

export interface ArtModuleMeta {
  id: ArtModuleId;
  label: string;
  subtitle: string;
  description: string;
  icon: LucideIcon;
  iconName: string;
  accentColor: string;
}

export const ART_MODULES: ArtModuleMeta[] = [
  {
    id: 'base',
    label: 'Início',
    subtitle: 'Painel Modular · Widgets · Visão Geral',
    description:
      'Tela inicial modular conectada aos módulos ativos do seu espaço.',
    icon: Home,
    iconName: 'home',
    accentColor: '#FFFFFF',
  },
  {
    id: 'visual',
    label: 'Visual',
    subtitle: 'Galeria · MoodBoard · Novo · Edição · 3D',
    description:
      'Quadro branco, pintura em pixel ou vetor, criador de personagens e estúdio 3D com manequim articulado.',
    icon: Palette,
    iconName: 'palette',
    accentColor: '#EF4444',
  },
  {
    id: 'literario',
    label: 'Literário',
    subtitle: 'Biblioteca · Documentos · Worldbuilding · Personagens · Mapa Mental',
    description:
      'Estante de livros com leitura em PDF, editor em prosa para livros, construção de mundo, fichas de personagens e mapa mental.',
    icon: BookOpen,
    iconName: 'book-open',
    accentColor: '#F59E0B',
  },
  {
    id: 'musico',
    label: 'Músico',
    subtitle: 'Estúdio · SFX · Álbuns Vinil',
    description:
      'Estúdio de áudio (DAW, Piano-Roll e Sequenciador), banco de SFX em pastas com ícones e vitrola de álbuns em disco de vinil.',
    icon: Music,
    iconName: 'music',
    accentColor: '#34D399',
  },
  {
    id: 'cinematico',
    label: 'Cinemático',
    subtitle: 'Timeline · Efeitos · Keyframes · WebM',
    description:
      'Editor integrado de vídeo, animações por keyframes, efeitos visuais, legendas, transições e mixagem de áudio.',
    icon: Film,
    iconName: 'film',
    accentColor: '#F472B6',
  },
  {
    id: 'casual',
    label: 'Casual',
    subtitle: 'Arkanyamon · Poké Sabor · Três Batidinhas Na Porta',
    description:
      'Jogos completos com UI limpa para pausas criativas ou desafios pelo Chat.',
    icon: Gamepad,
    iconName: 'gamepad-2',
    accentColor: '#A78BFA',
  },
  {
    id: 'pontual',
    label: 'Pontual',
    subtitle: 'Hoje · Calendário · Afazeres · Estudos',
    description:
      'Rotina diária, agenda, tarefas e hub de estudos completo com horários, professores, materiais e lousa.',
    icon: Calendar,
    iconName: 'calendar',
    accentColor: '#38BDF8',
  },
];

export const ART_MODULE_MAP: Record<ArtModuleId, ArtModuleMeta> = Object.fromEntries(
  ART_MODULES.map((m) => [m.id, m])
) as Record<ArtModuleId, ArtModuleMeta>;

export function getArtModuleMeta(id: ArtModuleId): ArtModuleMeta {
  return ART_MODULE_MAP[id] || ART_MODULES[0];
}

/**
 * Contrast-safe CSS color value for a module.
 * Início uses pure white on dark themes and deep slate on light themes via CSS token.
 */
export function getModuleAccentCss(id: ArtModuleId): string {
  if (id === 'base') return 'var(--odira-mod-base-color, #FFFFFF)';
  return getArtModuleMeta(id).accentColor;
}

export function resolveAutoSpaceIcon(modules: ArtModuleId[]): string {
  if (modules.length === 0) return 'compass';
  if (modules.length === 1) return getArtModuleMeta(modules[0]).iconName;
  if (modules.length >= 5) return 'sparkles';
  if (modules.includes('visual') && modules.includes('literario')) return 'layers';
  return 'compass';
}

export function getUniverseModules(u?: Pick<Universe, 'kind' | 'modules'> | null): ArtModuleId[] {
  if (u?.modules && Array.isArray(u.modules) && u.modules.length > 0) {
    const valid = u.modules.filter((m): m is ArtModuleId => m in ART_MODULE_MAP);
    if (valid.length > 0) return valid;
  }

  let list: ArtModuleId[] = [];
  switch (u?.kind) {
    case 'base':
      list = ['base'];
      break;
    case 'visual':
      list = ['visual'];
      break;
    case 'literario':
    case 'universo':
      list = ['literario'];
      break;
    case 'musico':
      list = ['musico'];
      break;
    case 'cinematico':
      list = ['cinematico'];
      break;
    case 'casual':
      list = ['casual'];
      break;
    case 'pontual':
    case 'calendario':
      list = ['pontual'];
      break;
    case 'arquivo':
      list = ['visual', 'literario'];
      break;
    case 'arte':
      list = ['visual', 'musico', 'cinematico'];
      break;
    default:
      list = ['visual'];
      break;
  }
  return list.includes('base') ? list : ['base', ...list];
}

export function nextDefaultSpaceName(existingUniverses: Array<{ name: string }>): string {
  const used = new Set(existingUniverses.map((u) => u.name.trim().toLowerCase()));
  let idx = existingUniverses.length + 1;
  while (used.has(`espaço ${idx}`) || used.has(`espaco ${idx}`)) {
    idx += 1;
  }
  return `Espaço ${idx}`;
}

export interface WorkspaceFormatMeta {
  kind: WorkspaceKind;
  label: string;
  title: string;
  placeholder: string;
  icon: LucideIcon;
}

export const WORKSPACE_FORMATS: WorkspaceFormatMeta[] = [
  ...ART_MODULES.map((m) => ({
    kind: m.id as WorkspaceKind,
    label: m.label,
    title: m.subtitle,
    placeholder: 'Descrição (opcional)',
    icon: m.icon,
  })),
  {
    kind: 'universo',
    label: 'Universo',
    title: 'Literário completo com worldbuilding',
    placeholder: 'Premissa (opcional)',
    icon: Compass,
  },
  {
    kind: 'arquivo',
    label: 'Acervo',
    title: 'Visual + Literário',
    placeholder: 'Acervo (opcional)',
    icon: Layers,
  },
  {
    kind: 'calendario',
    label: 'Pontual',
    title: 'Calendário e Estudos',
    placeholder: 'Período (opcional)',
    icon: Calendar,
  },
  {
    kind: 'arte',
    label: 'Estúdio',
    title: 'Visual + Músico + Cinemático',
    placeholder: 'Coleção (opcional)',
    icon: Sparkles,
  },
];

export function getWorkspaceFormatMeta(kind: WorkspaceKind): WorkspaceFormatMeta {
  return WORKSPACE_FORMATS.find((f) => f.kind === kind) || WORKSPACE_FORMATS[0];
}
