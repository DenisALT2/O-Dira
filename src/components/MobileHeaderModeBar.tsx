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
  Sparkles,
  StickyNote,
  Zap,
} from 'lucide-react';
import {
  CALENDAR_SECTION_LABELS,
  type ArtModuleId,
  type CalendarSection,
  type CasualGameId,
  type LiterarySubTool,
  type MusicSubTool,
  type StudioTab,
  type StudioWorkspaceData,
  type VisualSubTool,
} from '../types/vault';
import { getModuleAccentCss } from '../data/workspaceFormats';
import { playUiSound } from '../services/uiSoundService';

interface ModeShortcut {
  id: string;
  label: string;
  icon: typeof Home;
  active: boolean;
  onClick: () => void;
}

export interface MobileHeaderModeBarProps {
  activeArtModule: ArtModuleId;
  visualTool: VisualSubTool;
  onSelectVisualTool: (tool: VisualSubTool) => void;
  literaryTool: LiterarySubTool;
  onSelectLiteraryTool: (tool: LiterarySubTool) => void;
  onClearActiveBook: () => void;
  musicTool: MusicSubTool;
  onSelectMusicTool: (tool: MusicSubTool) => void;
  studioData?: StudioWorkspaceData;
  onSelectCinematicTab: (tab: Extract<StudioTab, 'inicio' | 'film' | 'sound'>) => void;
  activeCasualGame: CasualGameId;
  casualShowHub: boolean;
  onSelectCasualHub: () => void;
  onSelectCasualGame: (gid: CasualGameId) => void;
  calendarSection: CalendarSection;
  onNavigateCalendar: (sec: CalendarSection) => void;
}

const VISUAL_ITEMS: Array<{ id: VisualSubTool; label: string; icon: typeof Home }> = [
  { id: 'inicio', label: 'Início', icon: Home },
  { id: 'galeria', label: 'Galeria', icon: ImageIcon },
  { id: 'moodboard', label: 'MoodBoard', icon: Grid2x2 },
  { id: 'novo', label: 'Novo', icon: PenLine },
  { id: '3d', label: '3D', icon: Box },
];

const LITERARY_ITEMS: Array<{ id: LiterarySubTool; label: string; icon: typeof Home }> = [
  { id: 'inicio', label: 'Início', icon: Home },
  { id: 'biblioteca', label: 'Biblioteca', icon: Book },
  { id: 'documentos', label: 'Documentos', icon: FileText },
  { id: 'notas_rapidas', label: 'Notas Rápidas', icon: StickyNote },
  { id: 'mapa_mental', label: 'Mapa Mental', icon: GitBranch },
  { id: 'worldbuilding', label: 'WorldBuilding', icon: Globe },
];

const MUSIC_ITEMS: Array<{ id: MusicSubTool; label: string; icon: typeof Home }> = [
  { id: 'inicio', label: 'Início', icon: Home },
  { id: 'estudio', label: 'Estúdio', icon: AudioLines },
  { id: 'albuns', label: 'Vitrola & Vinis', icon: Disc },
  { id: 'banco_sfx', label: 'Banco & Pastas SFX', icon: Folder },
];

const CINEMATIC_ITEMS: Array<{
  id: Extract<StudioTab, 'inicio' | 'film' | 'sound'>;
  label: string;
  icon: typeof Home;
}> = [
  { id: 'inicio', label: 'Início', icon: Home },
  { id: 'film', label: 'Vídeo & VFX', icon: Film },
  { id: 'sound', label: 'Áudio', icon: AudioLines },
];

const CASUAL_ITEMS: Array<{ id: CasualGameId; label: string; icon: typeof Home }> = [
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
];

const CALENDAR_ITEMS: Array<{ id: CalendarSection; icon: typeof Home }> = [
  { id: 'cal_inicio', icon: Home },
  { id: 'cal_agenda', icon: Calendar },
  { id: 'cal_tarefas', icon: CheckSquare },
  { id: 'cal_estudos', icon: BookOpen },
];

export function MobileHeaderModeBar({
  activeArtModule,
  visualTool,
  onSelectVisualTool,
  literaryTool,
  onSelectLiteraryTool,
  onClearActiveBook,
  musicTool,
  onSelectMusicTool,
  studioData,
  onSelectCinematicTab,
  activeCasualGame,
  casualShowHub,
  onSelectCasualHub,
  onSelectCasualGame,
  calendarSection,
  onNavigateCalendar,
}: MobileHeaderModeBarProps) {
  if (activeArtModule === 'base') return null;

  const accent = getModuleAccentCss(activeArtModule);
  let items: ModeShortcut[] = [];

  if (activeArtModule === 'visual') {
    const cur = visualTool === 'edicao' ? 'novo' : visualTool || 'inicio';
    items = VISUAL_ITEMS.map(({ id, label, icon }) => ({
      id: `vis_${id}`,
      label,
      icon,
      active: cur === id,
      onClick: () => {
        playUiSound('switch');
        onSelectVisualTool(id);
      },
    }));
  } else if (activeArtModule === 'literario') {
    items = LITERARY_ITEMS.map(({ id, label, icon }) => ({
      id: `lit_${id}`,
      label,
      icon,
      active: literaryTool === id,
      onClick: () => {
        playUiSound('switch');
        onSelectLiteraryTool(id);
        if (id === 'biblioteca') onClearActiveBook();
      },
    }));
  } else if (activeArtModule === 'musico') {
    items = MUSIC_ITEMS.map(({ id, label, icon }) => ({
      id: `mus_${id}`,
      label,
      icon,
      active: musicTool === id || (id === 'banco_sfx' && musicTool === 'sfx_pasta'),
      onClick: () => {
        playUiSound('switch');
        onSelectMusicTool(id);
      },
    }));
  } else if (activeArtModule === 'cinematico') {
    const activeProj =
      studioData?.projects.find((p) => p.id === studioData.activeProjectId) ||
      studioData?.projects[0];
    const curTab: 'inicio' | 'film' | 'sound' =
      activeProj?.activeTab === 'inicio'
        ? 'inicio'
        : activeProj?.activeTab === 'sound'
          ? 'sound'
          : 'film';
    items = CINEMATIC_ITEMS.map(({ id, label, icon }) => ({
      id: `cin_${id}`,
      label,
      icon,
      active: curTab === id,
      onClick: () => {
        playUiSound('switch');
        onSelectCinematicTab(id);
      },
    }));
  } else if (activeArtModule === 'casual') {
    items = [
      {
        id: 'cas_inicio',
        label: 'Início — Sala de Jogos',
        icon: Home,
        active: casualShowHub,
        onClick: () => {
          playUiSound('switch');
          onSelectCasualHub();
        },
      },
      ...CASUAL_ITEMS.map(({ id, label, icon }) => ({
        id: `cas_${id}`,
        label,
        icon,
        active: !casualShowHub && activeCasualGame === id,
        onClick: () => {
          playUiSound('switch');
          onSelectCasualGame(id);
        },
      })),
    ];
  } else if (activeArtModule === 'pontual') {
    items = CALENDAR_ITEMS.map(({ id, icon }) => {
      const isEstudosMatch =
        id === 'cal_estudos' &&
        (calendarSection === 'cal_estudos' ||
          calendarSection === 'cal_horarios' ||
          calendarSection === 'cal_professores');
      return {
        id: `cal_${id}`,
        label: CALENDAR_SECTION_LABELS[id],
        icon,
        active: calendarSection === id || isEstudosMatch,
        onClick: () => {
          playUiSound('switch');
          onNavigateCalendar(id);
        },
      };
    });
  }

  if (items.length === 0) return null;

  return (
    <nav
      aria-label="Atalhos de modos"
      data-testid="mobile-mode-shortcuts"
      className="flex-1 min-w-0 flex items-center gap-1 overflow-x-auto no-scrollbar px-0.5"
    >
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <button
            key={item.id}
            type="button"
            onClick={item.onClick}
            title={item.label}
            aria-label={item.label}
            aria-current={item.active ? 'page' : undefined}
            data-testid={`mobile-mode-btn-${item.id}`}
            style={
              item.active
                ? {
                    backgroundColor: `color-mix(in srgb, ${accent} 18%, transparent)`,
                    borderColor: `color-mix(in srgb, ${accent} 45%, transparent)`,
                    color: accent,
                  }
                : undefined
            }
            className={`min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl border transition-all active:scale-[0.95] shrink-0 cursor-pointer ${
              item.active
                ? 'shadow-xs'
                : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--hover-tint)]'
            }`}
          >
            <Icon className="w-[17px] h-[17px]" strokeWidth={item.active ? 2.1 : 1.75} />
          </button>
        );
      })}
    </nav>
  );
}
