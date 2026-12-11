import {
  BookOpen,
  CalendarDays,
  Clapperboard,
  Compass,
  Gamepad2,
  Home,
  Layers,
  Music2,
  Palette,
  Sparkles,
  Swords,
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
    subtitle: 'Painel Bento · Vitrola · Atalhos · Visão Geral',
    description:
      'Tela inicial modular estilo Bento conectada a todos os módulos do seu Espaço.',
    icon: Home,
    iconName: 'home',
    accentColor: '#F59E0B',
  },
  {
    id: 'rpg',
    label: 'RPG',
    subtitle: 'Mesa VTT · RPGpedia · Fichas · Dados · P2P',
    description:
      'Mesa tática VTT 60 FPS, criador de sistemas customizáveis, fichas dinâmicas, rolador de dados e salas multiplayer P2P.',
    icon: Swords,
    iconName: 'swords',
    accentColor: '#EF4444',
  },
  {
    id: 'visual',
    label: 'Visual',
    subtitle: 'Galeria · MoodBoard · Novo · Edição · 3D',
    description:
      'Quadro branco estilo Milanote, pintura em pixel ou vetor, criador de personagens e estúdio 3D com manequim articulado.',
    icon: Palette,
    iconName: 'palette',
    accentColor: '#60A5FA',
  },
  {
    id: 'literario',
    label: 'Literário',
    subtitle: 'Biblioteca · Documentos · Worldbuilding · Grafo',
    description:
      'Estante de livros com conversor automático para PDF, editor em prosa para livros/RPG e grafo completo de conexões.',
    icon: BookOpen,
    iconName: 'book-open',
    accentColor: '#F59E0B',
  },
  {
    id: 'musico',
    label: 'Músico',
    subtitle: 'Estúdio · SFX · Álbuns Vinil · Spotify & YT',
    description:
      'Estúdio de áudio e efeitos, banco de SFX em pastas com ícones, player de álbuns em disco de vinil e busca Spotify/YouTube Music.',
    icon: Music2,
    iconName: 'music',
    accentColor: '#34D399',
  },
  {
    id: 'cinematico',
    label: 'Cinemático',
    subtitle: 'Timeline · Efeitos · Keyframes · WebM',
    description:
      'Editor integrado de vídeo, animações por keyframes, efeitos visuais, legendas, transições e mixagem de áudio.',
    icon: Clapperboard,
    iconName: 'film',
    accentColor: '#F472B6',
  },
  {
    id: 'casual',
    label: 'Casual',
    subtitle: 'Minecraft 3D · Pocket Routes · Portaria D.D.D. · Sandbox Ragdoll',
    description:
      '14 jogos completos com UI limpa para pausas criativas ou desafios pelo Chat: Sandbox Ragdoll, Portaria D.D.D., Pocket Routes, Minecraft 3D, Fogo & Água, Arkanyamon, Xadrez, Snake, Dino Run, Jogo da Velha, Memória, Tower Defense, FNAF e Campo Minado.',
    icon: Gamepad2,
    iconName: 'gamepad-2',
    accentColor: '#A78BFA',
  },
  {
    id: 'pontual',
    label: 'Pontual',
    subtitle: 'Hoje · Calendário · Afazeres · Estudos',
    description:
      'Rotina diária, agenda, tarefas e hub de estudos completo com horários, professores, materiais e lousa.',
    icon: CalendarDays,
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

export function resolveAutoSpaceIcon(modules: ArtModuleId[]): string {
  if (modules.length === 0) return 'compass';
  if (modules.length === 1) return getArtModuleMeta(modules[0]).iconName;
  if (modules.length >= 5) return 'sparkles';
  if (modules.includes('visual') && modules.includes('literario')) return 'layers';
  return 'compass';
}

export function getUniverseModules(u?: Pick<Universe, 'kind' | 'modules'> | null): ArtModuleId[] {
  let list: ArtModuleId[] = [];
  if (u?.modules && Array.isArray(u.modules) && u.modules.length > 0) {
    const valid = u.modules.filter((m): m is ArtModuleId => m in ART_MODULE_MAP);
    if (valid.length > 0) list = valid;
  }
  if (list.length === 0) {
    switch (u?.kind) {
      case 'rpg':
        list = ['rpg'];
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
    icon: CalendarDays,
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
