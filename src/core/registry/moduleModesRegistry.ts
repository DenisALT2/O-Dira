import {
  AudioLines,
  Book,
  BookOpen,
  Box,
  Calendar,
  Camera,
  CheckSquare,
  CircleDot,
  Compass,
  Crown,
  Disc,
  Eye,
  FileText,
  Film,
  Flame,
  Folder,
  Gamepad,
  GitBranch,
  Globe,
  Grid2x2,
  Hash,
  Heart,
  Home,
  Image as ImageIcon,
  Music,
  PenLine,
  SlidersHorizontal,
  Sparkles,
  StickyNote,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import type {
  CalendarSection,
  CasualGameId,
  LiterarySubTool,
  MusicSubTool,
  VisualSubTool,
} from '../types/vault';

export interface ModuleModeItem<T extends string> {
  id: T;
  label: string;
  shortLabel?: string;
  desc?: string;
  accent?: string;
  icon: LucideIcon;
}

export const VISUAL_MODES: Array<ModuleModeItem<Exclude<VisualSubTool, 'edicao'>>> = [
  { id: 'inicio', label: 'Início', icon: Home },
  {
    id: 'galeria',
    label: 'Galeria',
    desc: 'Pastas visuais, importação do Pinterest e Google Photos e pessoas.',
    accent: '#EF4444',
    icon: ImageIcon,
  },
  {
    id: 'moodboard',
    label: 'MoodBoard',
    desc: 'Quadro infinito com notas, notas Árvore, conexões diretas, tabelas coladas e grupos.',
    accent: '#F87171',
    icon: Grid2x2,
  },
  {
    id: 'novo',
    label: 'Novo',
    desc: 'Pintura Pixel, Vetor SVG completo com ajustes e Personagem 2D.',
    accent: '#DC2626',
    icon: PenLine,
  },
  {
    id: '3d',
    label: '3D',
    desc: 'Manequim anatômico, referência de luz e estúdio dedicado de animação 3D.',
    accent: '#F87171',
    icon: Box,
  },
  {
    id: 'video',
    label: 'Vídeo & VFX',
    shortLabel: 'Vídeo',
    desc: 'Cortes, transições, keyframes, legendas, VFX e exportação WebM.',
    accent: '#F472B6',
    icon: Film,
  },
];

export const LITERARY_MODES: Array<ModuleModeItem<Exclude<LiterarySubTool, 'personagens'>>> = [
  { id: 'inicio', label: 'Início', icon: Home },
  { id: 'biblioteca', label: 'Biblioteca', icon: Book },
  { id: 'documentos', label: 'Documentos', icon: FileText },
  { id: 'notas_rapidas', label: 'Notas Rápidas', icon: StickyNote },
  { id: 'mapa_mental', label: 'Mapa Mental', icon: GitBranch },
  { id: 'worldbuilding', label: 'WorldBuilding', icon: Globe },
];

export const MUSIC_MODES: Array<ModuleModeItem<Exclude<MusicSubTool, 'sfx_pasta'>>> = [
  { id: 'inicio', label: 'Início', desc: 'Visão geral do estúdio musical.', icon: Home },
  { id: 'estudio', label: 'Estúdio', desc: 'DAW, Piano-Roll e Sequenciador.', icon: AudioLines },
  {
    id: 'audio',
    label: 'Áudio & Equalização',
    shortLabel: 'Áudio',
    desc: 'Trilhas, cortes precisos, filtros EQ de 3 bandas e exportação WAV.',
    icon: SlidersHorizontal,
  },
  {
    id: 'albuns',
    label: 'Vitrola & Vinis',
    desc: 'Vitrola interativa, discos de vinil e áudios offline.',
    icon: Disc,
  },
  {
    id: 'banco_sfx',
    label: 'Banco & Pastas SFX',
    desc: 'Pastas de efeitos sonoros, catálogo procedural e portais CC0.',
    icon: Folder,
  },
];

export const CASUAL_GAMES_NAV: Array<ModuleModeItem<CasualGameId>> = [
  { id: 'arkanyamon', label: 'Arkanyamon', icon: Sparkles },
  { id: 'fogo_agua', label: 'SharkLava e BoyGirl', icon: Flame },
  { id: 'vizinho', label: 'Três Batidinhas Na Porta', icon: Eye },
  { id: 'pocket_monsters', label: 'Poké Sabor', icon: Compass },
  { id: 'xadrez', label: 'Xadrez', icon: Crown },
  { id: 'snake', label: 'Lúcia, A Cobra', icon: Gamepad },
  { id: 'dino', label: 'Jurassir: Projeto Verão', icon: Zap },
  { id: 'velha', label: 'Asilo', icon: Hash },
  { id: 'memoria', label: 'Alzheimer', icon: Grid2x2 },
  { id: 'fnaf1', label: 'PHP Extreme', icon: Camera },
  { id: 'campo_minado', label: 'Menção Honrosa', icon: CircleDot },
  { id: 'fnf', label: 'Five Night Fucking Slá', icon: Music },
  { id: 'soul_battle', label: 'Conto de Baixo', icon: Heart },
  { id: 'gartic', label: 'Gartic IA', icon: PenLine },
  { id: 'ragdoll', label: 'Playground Ragdoll', icon: Box },
];

export const PONTUAL_MODES: Array<{ id: CalendarSection; icon: LucideIcon }> = [
  { id: 'cal_inicio', icon: Home },
  { id: 'cal_agenda', icon: Calendar },
  { id: 'cal_tarefas', icon: CheckSquare },
  { id: 'cal_estudos', icon: BookOpen },
];
