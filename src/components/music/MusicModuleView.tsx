import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ChangeEvent,
  type DragEvent,
} from 'react';
import {
  AudioLines,
  Bell,
  Bomb,
  Disc3,
  Download,
  ExternalLink,
  Flame,
  Folder,
  FolderPlus,
  Footprints,
  Heart,
  Home,
  Link2,
  Mic,
  MousePointerClick,
  Music2,
  Pause,
  Play,
  Plus,
  Radio,
  SkipBack,
  SkipForward,
  Skull,
  Sparkles,
  Swords,
  Trash2,
  Upload,
  Volume2,
  Wand2,
  Waves,
  Wind,
  Zap,
} from 'lucide-react';
import type {
  MusicAlbum,
  MusicSubTool,
  MusicTrack,
  MusicWorkspaceData,
  SfxAudioItem,
  SfxIconId,
} from '../../types/vault';
import {
  renderProceduralSfxWav,
  SFX_DATABASE_PORTALS,
  SFX_ONLINE_CATALOG,
  type OnlineSfxCategory,
} from '../../utils/musicLogic';
import { deleteBlob, getBlob, saveBlob, triggerBlobDownload } from '../../store/blobDb';
import { generateId } from '../../utils/vaultLogic';
import { AccessibleTooltip } from '../ui';
import { ListenPartyBar } from '../P2pCoopWidgets';
import { useGlobalAudio } from '../../contexts/GlobalAudioContext';
import { DawStudioView, type DawIncomingClip } from '../../modules/musico/DawStudioView';
import { PianoRollEditor } from '../../modules/musico/PianoRollEditor';
import { SequencerView } from '../../modules/musico/SequencerView';
import { MusicHomeView } from '../../modules/musico/MusicHomeView';

interface MusicModuleViewProps {
  data: MusicWorkspaceData;
  activeTool: MusicSubTool;
  onChangeTool: (tool: MusicSubTool) => void;
  onUpdateData: (updater: (prev: MusicWorkspaceData) => MusicWorkspaceData) => void;
  onNotify: (msg: string) => void;
  onMajorChange?: () => void;
}

type StudioSubView = 'daw' | 'pianoroll' | 'sequencer';

const MUSIC_TABS: Array<{ id: MusicSubTool; label: string; desc: string; icon: typeof AudioLines }> = [
  { id: 'inicio', label: 'Início', desc: 'Visão geral do estúdio musical.', icon: Home },
  { id: 'estudio', label: 'Estúdio', desc: 'DAW, Piano-Roll e Sequenciador.', icon: AudioLines },
  { id: 'albuns', label: 'Vitrola & Vinis', desc: 'Vitrola interativa, discos de vinil e áudios offline.', icon: Disc3 },
  { id: 'banco_sfx', label: 'Banco SFX Online', desc: 'Efeitos procedurais e portais CC0.', icon: Wand2 },
  { id: 'sfx_pasta', label: 'Pastas de SFX', desc: 'Sua biblioteca de efeitos sonoros.', icon: Folder },
];

const SFX_CATEGORIES: Array<'Todos' | OnlineSfxCategory> = [
  'Todos',
  'Impactos',
  'Magia',
  'Natureza',
  'Interface',
  'Combate',
  'Atmosfera',
  'Sci-Fi',
];

const VINYL_COLORS = ['#111827', '#1E1B4B', '#3F1D2B', '#0F2922', '#292524', '#172554'];
const LABEL_COLORS = ['#F59E0B', '#EC4899', '#3B82F6', '#10B981', '#A855F7', '#EF4444'];

export function renderSfxGlyph(iconId: SfxIconId, className = 'w-4 h-4') {
  switch (iconId) {
    case 'explosion':
      return <Bomb className={className} />;
    case 'sword':
      return <Swords className={className} />;
    case 'spark':
      return <Sparkles className={className} />;
    case 'wind':
      return <Wind className={className} />;
    case 'footstep':
      return <Footprints className={className} />;
    case 'water':
      return <Waves className={className} />;
    case 'fire':
      return <Flame className={className} />;
    case 'thunder':
      return <Zap className={className} />;
    case 'bell':
      return <Bell className={className} />;
    case 'magic':
      return <Wand2 className={className} />;
    case 'laser':
      return <Zap className={className} />;
    case 'click':
      return <MousePointerClick className={className} />;
    case 'heart':
      return <Heart className={className} />;
    case 'skull':
      return <Skull className={className} />;
    case 'music':
    default:
      return <Music2 className={className} />;
  }
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function parseOfflineFilename(filename: string): { trackNumber: number | null; cleanTitle: string } {
  const withoutExt = filename.replace(/\.[^.]+$/, '').trim();
  const match = withoutExt.match(/^(\d{1,2})\s*[-._)]\s*(.+)$/);
  if (match) {
    return { trackNumber: Number(match[1]), cleanTitle: match[2].trim() };
  }
  return { trackNumber: null, cleanTitle: withoutExt };
}

function VinylTonearmSvg({ playing }: { playing: boolean }) {
  return (
    <svg
      viewBox="0 0 64 164"
      aria-hidden="true"
      className="pointer-events-none h-44 w-16 select-none overflow-visible drop-shadow-[0_6px_12px_rgba(0,0,0,0.75)]"
    >
      <circle cx="36" cy="24" r="15" fill="#18181b" stroke="#52525b" strokeWidth="1.5" />
      <circle cx="36" cy="24" r="9" fill="#09090b" stroke="#71717a" strokeWidth="1.2" />
      <g
        style={{
          transformOrigin: '36px 24px',
          transform: playing ? 'rotate(24deg)' : 'rotate(-4deg)',
          transition: 'transform 620ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <rect x="31" y="3" width="10" height="12" rx="2.5" fill="#a1a1aa" stroke="#e4e4e7" strokeWidth="0.8" />
        <circle cx="36" cy="24" r="5" fill="#d4d4d8" stroke="#27272a" strokeWidth="1.2" />
        <path
          d="M 36 24 L 36 98 Q 36 112 24 124"
          fill="none"
          stroke="#e4e4e7"
          strokeWidth="3.4"
          strokeLinecap="round"
        />
        <g transform="translate(21, 126) rotate(24)">
          <rect x="-5" y="-2" width="10" height="18" rx="2" fill="#18181b" stroke="#a1a1aa" strokeWidth="1" />
          <rect x="-2.5" y="14" width="5" height="5" rx="1" fill="#34D399" />
          <line x1="0" y1="19" x2="0" y2="23" stroke="#f8fafc" strokeWidth="1.5" strokeLinecap="round" />
        </g>
      </g>
    </svg>
  );
}

export function MusicModuleView({
  data,
  activeTool,
  onChangeTool,
  onUpdateData,
  onNotify,
  onMajorChange,
}: MusicModuleViewProps) {
  // Studio sub-views
  const [studioView, setStudioView] = useState<StudioSubView>('daw');
  const [incomingDawClip, setIncomingDawClip] = useState<DawIncomingClip | null>(null);

  // Persistent Global Audio Engine (lives at App.tsx root)
  const {
    activeVinylId,
    setActiveVinylId,
    currentTrackIndex,
    setCurrentTrackIndex,
    activeAlbum,
    activeAlbumTracks,
    currentTrack,
    isPlaying,
    rpm,
    setRpm,
    crackleEnabled,
    setCrackleEnabled,
    volume,
    setVolume,
    currentTimeSec,
    durationSec,
    playTrack,
    togglePlayPause,
    playNext,
    playPrev,
    seek: handleSeek,
    handleAlbumRemoved,
    handleTrackRemoved,
  } = useGlobalAudio();

  const [newAlbumTitle, setNewAlbumTitle] = useState('');
  const [newAlbumArtist, setNewAlbumArtist] = useState('');
  const [dragOverAlbumId, setDragOverAlbumId] = useState<string | null>(null);
  const [confirmDeleteAlbumId, setConfirmDeleteAlbumId] = useState<string | null>(null);

  // SFX Online & Folders
  const [sfxCategory, setSfxCategory] = useState<'Todos' | OnlineSfxCategory>('Todos');
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [newFolderName, setNewFolderName] = useState('');

  // Delete entire Vinyl Album + all linked IndexedDB audio blobs
  const handleDeleteVinyl = useCallback(
    async (album: MusicAlbum) => {
      const albumTrackIds = new Set(album.trackIds);
      const tracksToDelete = data.tracks.filter(
        (t) => albumTrackIds.has(t.id) || t.albumId === album.id
      );

      for (const trk of tracksToDelete) {
        if (trk.blobId) {
          try {
            await deleteBlob(trk.blobId);
          } catch {
            // ignore missing blob
          }
        }
      }

      handleAlbumRemoved(album.id);
      onUpdateData((prev) => ({
        ...prev,
        albums: prev.albums.filter((a) => a.id !== album.id),
        tracks: prev.tracks.filter((t) => !albumTrackIds.has(t.id) && t.albumId !== album.id),
      }));
      setConfirmDeleteAlbumId(null);
      onMajorChange?.();
      onNotify(`Disco "${album.title}" removido da coleção e do cofre.`);
    },
    [data.tracks, handleAlbumRemoved, onUpdateData, onMajorChange, onNotify]
  );

  // Delete single Track from Vinyl Album + IndexedDB blob cleanup + queue update
  const handleDeleteTrack = useCallback(
    async (albumId: string, track: MusicTrack, index: number) => {
      if (track.blobId) {
        try {
          await deleteBlob(track.blobId);
        } catch {
          // ignore missing blob
        }
      }

      await handleTrackRemoved(albumId, track.id, index);
      onUpdateData((prev) => ({
        ...prev,
        albums: prev.albums.map((a) =>
          a.id === albumId
            ? { ...a, trackIds: a.trackIds.filter((id) => id !== track.id) }
            : a
        ),
        tracks: prev.tracks.filter((t) => t.id !== track.id),
      }));
      onMajorChange?.();
      onNotify(`Faixa "${track.title}" removida.`);
    },
    [handleTrackRemoved, onUpdateData, onMajorChange, onNotify]
  );

  // Offline Local Audio Binding (multi-file & drag-drop)
  const bindOfflineFilesToAlbum = useCallback(
    async (albumId: string, files: FileList | File[]) => {
      const audioFiles = Array.from(files).filter((f) => /\.(mp3|wav|ogg|m4a|flac)$/i.test(f.name) || f.type.startsWith('audio/'));
      if (audioFiles.length === 0) {
        onNotify('Selecione arquivos .mp3, .wav ou .ogg.');
        return;
      }
      const album = data.albums.find((a) => a.id === albumId);
      if (!album) return;

      const updatedTracks = [...data.tracks];
      const newTrackIds = [...album.trackIds];
      const albumTracks = album.trackIds
        .map((id) => updatedTracks.find((t) => t.id === id))
        .filter((t): t is MusicTrack => Boolean(t));

      for (const file of audioFiles) {
        const blobId = generateId('trk_blob');
        await saveBlob(blobId, file, { name: file.name, type: file.type || 'audio/mpeg' });
        const { trackNumber, cleanTitle } = parseOfflineFilename(file.name);

        let matched: MusicTrack | undefined;
        if (trackNumber && trackNumber >= 1 && trackNumber <= albumTracks.length) {
          matched = albumTracks[trackNumber - 1];
        }
        if (!matched) {
          const low = cleanTitle.toLowerCase();
          matched = albumTracks.find((t) => t.title.toLowerCase().includes(low) || low.includes(t.title.toLowerCase()));
        }

        if (matched) {
          const idx = updatedTracks.findIndex((t) => t.id === matched.id);
          if (idx >= 0) {
            updatedTracks[idx] = { ...updatedTracks[idx], blobId };
          }
        } else {
          const created: MusicTrack = {
            id: generateId('trk'),
            albumId,
            title: cleanTitle || file.name,
            artist: album.artist || 'Artista Local',
            duration: 0,
            blobId,
            source: 'upload',
            addedAt: new Date().toISOString(),
          };
          updatedTracks.push(created);
          newTrackIds.push(created.id);
        }
      }

      onUpdateData((prev) => ({
        ...prev,
        tracks: updatedTracks,
        albums: prev.albums.map((a) => (a.id === albumId ? { ...a, trackIds: newTrackIds } : a)),
      }));
      onMajorChange?.();
      onNotify(`${audioFiles.length} áudio(s) offline vinculados ao vinil "${album.title}"!`);
    },
    [data.albums, data.tracks, onUpdateData, onMajorChange, onNotify]
  );

  const handlePublishToVinyl = useCallback(
    async (payload: { title: string; blob: Blob; duration: number; bpm: number }) => {
      const blobId = generateId('daw_vinyl');
      await saveBlob(blobId, payload.blob, { name: `${payload.title}.wav`, type: 'audio/wav' });
      const targetAlbumId = activeAlbum?.id || generateId('alb');
      const trackId = generateId('trk');
      const now = new Date().toISOString();

      onUpdateData((prev) => {
        const exists = prev.albums.some((a) => a.id === targetAlbumId);
        const newTrack: MusicTrack = {
          id: trackId,
          albumId: targetAlbumId,
          title: payload.title,
          artist: 'O-DIRÃ Studio',
          duration: Math.round(payload.duration),
          blobId,
          bpm: payload.bpm,
          source: 'estudio',
          addedAt: now,
        };
        const albums = exists
          ? prev.albums.map((a) =>
              a.id === targetAlbumId ? { ...a, trackIds: [...a.trackIds, trackId] } : a
            )
          : [
              {
                id: targetAlbumId,
                title: 'Produções do Estúdio',
                artist: 'O-DIRÃ Studio',
                vinylColor: VINYL_COLORS[0],
                labelColor: LABEL_COLORS[0],
                year: String(new Date().getFullYear()),
                genre: 'Original',
                trackIds: [trackId],
                createdAt: now,
              },
              ...prev.albums,
            ];
        return { ...prev, albums, tracks: [...prev.tracks, newTrack] };
      });
      setActiveVinylId(targetAlbumId);
      onMajorChange?.();
      onNotify(`"${payload.title}" enviada para a Coleção de Vinil!`);
    },
    [activeAlbum, onUpdateData, onMajorChange, onNotify]
  );

  const handleSaveSfxToLibrary = useCallback(
    async (payload: {
      name: string;
      blob: Blob;
      duration: number;
      category?: string;
      iconId?: SfxIconId;
    }) => {
      const blobId = generateId('sfx_blob');
      await saveBlob(blobId, payload.blob, { name: `${payload.name}.wav`, type: 'audio/wav' });
      const item: SfxAudioItem = {
        id: generateId('sfx'),
        name: payload.name,
        folderId: selectedFolderId,
        iconId: payload.iconId || 'spark',
        color: '#34D399',
        blobId,
        duration: Number(payload.duration.toFixed(2)),
        source: 'estudio',
        category: payload.category || 'Estúdio',
        createdAt: new Date().toISOString(),
      };
      onUpdateData((prev) => ({ ...prev, sfxItems: [item, ...prev.sfxItems] }));
      onMajorChange?.();
      onNotify(`SFX "${payload.name}" salvo na Biblioteca de SFX!`);
    },
    [selectedFolderId, onUpdateData, onMajorChange, onNotify]
  );

  const handleCreateVinyl = () => {
    const title = newAlbumTitle.trim();
    if (!title) return;
    const id = generateId('alb');
    const album: MusicAlbum = {
      id,
      title,
      artist: newAlbumArtist.trim() || 'Artista Independente',
      vinylColor: VINYL_COLORS[data.albums.length % VINYL_COLORS.length],
      labelColor: LABEL_COLORS[data.albums.length % LABEL_COLORS.length],
      year: String(new Date().getFullYear()),
      genre: 'Vinil',
      trackIds: [],
      createdAt: new Date().toISOString(),
    };
    onUpdateData((prev) => ({ ...prev, albums: [album, ...prev.albums] }));
    setActiveVinylId(id);
    setNewAlbumTitle('');
    setNewAlbumArtist('');
    onMajorChange?.();
    onNotify(`Disco "${title}" adicionado à estante!`);
  };

  const handlePreviewOnlineSfx = async (item: (typeof SFX_ONLINE_CATALOG)[number]) => {
    const { blob } = renderProceduralSfxWav(item.synthKind);
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    audio.onended = () => URL.revokeObjectURL(url);
    await audio.play();
  };

  const filteredOnlineSfx = useMemo(
    () =>
      sfxCategory === 'Todos'
        ? SFX_ONLINE_CATALOG
        : SFX_ONLINE_CATALOG.filter((i) => i.category === sfxCategory),
    [sfxCategory]
  );

  const filteredFolderSfx = useMemo(
    () =>
      selectedFolderId
        ? data.sfxItems.filter((s) => s.folderId === selectedFolderId)
        : data.sfxItems,
    [data.sfxItems, selectedFolderId]
  );

  return (
    <div className="flex h-full flex-col gap-3 overflow-y-auto bg-transparent p-3 sm:p-4 text-[var(--cg-ink)]">
      {/* Top Module Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--cg-border)] pb-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {MUSIC_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTool === tab.id;
            return (
              <AccessibleTooltip key={tab.id} content={tab.desc} side="bottom">
                <button
                  type="button"
                  onClick={() => onChangeTool(tab.id)}
                  className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                    active
                      ? 'bg-[#34D399]/18 text-[#34D399] border border-[#34D399]/45'
                      : 'border border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:border-[#34D399]/40'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              </AccessibleTooltip>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <ListenPartyBar displayName="Vitrola O-DIRÃ" />
          {/* Mini unified playback indicator */}
          {currentTrack && (
            <div className="flex items-center gap-2 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] px-2.5 py-1.5 text-xs">
              <AccessibleTooltip content={isPlaying ? 'Pausar vinil atual no mini-player' : 'Retomar reprodução do vinil atual'} side="bottom">
                <button
                  type="button"
                  onClick={() => void togglePlayPause()}
                  aria-label={isPlaying ? 'Pausar vinil' : 'Tocar vinil'}
                  className="rounded-full bg-[#34D399] p-1 text-zinc-950 hover:brightness-105 cursor-pointer"
                >
                  {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                </button>
              </AccessibleTooltip>
              <span className="max-w-[160px] truncate font-medium text-[var(--cg-ink)]">{currentTrack.title}</span>
              {isPlaying && (
                <span className="flex items-end gap-0.5 h-3">
                  <span className="w-0.5 animate-pulse bg-[#34D399] h-2" />
                  <span className="w-0.5 animate-pulse bg-[#34D399] h-3" />
                  <span className="w-0.5 animate-pulse bg-[#34D399] h-1.5" />
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ==================== TAB 0: INÍCIO ==================== */}
      {activeTool === 'inicio' && (
        <MusicHomeView
          data={data}
          activeVinylId={activeVinylId}
          isPlaying={isPlaying}
          onSelectTool={onChangeTool}
          onOpenStudioSubView={(view) => {
            setStudioView(view);
            onChangeTool('estudio');
          }}
          onPlayAlbum={(album) => {
            void togglePlayPause(album.id, 0);
          }}
        />
      )}

      {/* ==================== TAB 1: ESTÚDIO MUSICAL ==================== */}
      {activeTool === 'estudio' && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                {
                  id: 'daw',
                  label: 'DAW Multipista',
                  sub: 'Timeline e mix',
                  tip: 'Estação de trabalho multipista para gravar microfone, organizar clipes, automatizar volume/pan e mixar em .WAV',
                  icon: AudioLines,
                },
                {
                  id: 'pianoroll',
                  label: 'Piano-Roll & Synth',
                  sub: 'Melodias e acordes',
                  tip: 'Editor de partitura em grade com escalas guiadas, carimbo de acordes e sintetizador ADSR polifônico',
                  icon: Music2,
                },
                {
                  id: 'sequencer',
                  label: 'Sequenciador (Drum)',
                  sub: 'Batidas em 16 passos',
                  tip: 'Caixa de ritmos de 16 passos com 4 bancos (A–D), Swing, kits sintetizados e samples customizados',
                  icon: Radio,
                },
              ] as const
            ).map((sub) => {
              const Icon = sub.icon;
              const isSelected = studioView === sub.id;
              return (
                <AccessibleTooltip key={sub.id} content={sub.tip} side="bottom">
                  <button
                    type="button"
                    onClick={() => setStudioView(sub.id)}
                    aria-label={`${sub.label}: ${sub.sub}`}
                    aria-pressed={isSelected}
                    className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-left transition cursor-pointer border ${
                      isSelected
                        ? 'border-[#34D399]/55 bg-[#34D399]/14 text-[var(--cg-ink)]'
                        : 'border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink-muted)] hover:border-[#34D399]/35 hover:text-[var(--cg-ink)]'
                    }`}
                  >
                    <span
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                        isSelected ? 'bg-[#34D399] text-zinc-950' : 'bg-[#34D399]/12 text-[#34D399]'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="leading-tight">
                      <span className="block text-xs font-semibold">{sub.label}</span>
                      <span className="block text-[10px] opacity-75">{sub.sub}</span>
                    </span>
                  </button>
                </AccessibleTooltip>
              );
            })}
          </div>

          {studioView === 'daw' && (
            <DawStudioView
              incomingClip={incomingDawClip}
              onConsumeIncomingClip={() => setIncomingDawClip(null)}
              onPublishToVinyl={(p) => void handlePublishToVinyl(p)}
              onPublishToSfx={(p) =>
                void handleSaveSfxToLibrary({
                  name: p.title,
                  blob: p.blob,
                  duration: p.duration,
                  category: 'DAW',
                  iconId: 'music',
                })
              }
              onNotify={onNotify}
            />
          )}

          {studioView === 'pianoroll' && (
            <PianoRollEditor
              onExportWavToDaw={(clip) => {
                setIncomingDawClip(clip);
                setStudioView('daw');
              }}
              onNotify={onNotify}
            />
          )}

          {studioView === 'sequencer' && (
            <SequencerView
              sfxItems={data.sfxItems}
              onExportWavToDaw={(clip) => {
                setIncomingDawClip(clip);
                setStudioView('daw');
              }}
              onNotify={onNotify}
            />
          )}

        </div>
      )}

      {/* ==================== TAB 2: VITROLA & ÁLBUNS (VINIL) ==================== */}
      {activeTool === 'albuns' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[380px_1fr]">
          {/* Redesigned Interactive Turntable */}
          <div className="flex flex-col gap-3 rounded-2xl border border-zinc-800 bg-gradient-to-b from-zinc-900 via-zinc-950 to-black p-4 shadow-xl">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold text-[#34D399]">O-DIRÃ VITROLA</div>
                <div className="truncate text-sm font-bold text-zinc-100">
                  {activeAlbum?.title || 'Selecione um Vinil'}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <AccessibleTooltip content="Velocidade de rotação do prato" side="bottom">
                  <button
                    type="button"
                    onClick={() => setRpm((r) => (r === '33' ? '45' : '33'))}
                    className="rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1 text-[10px] font-mono text-emerald-300 hover:bg-zinc-800"
                  >
                    {rpm === '33' ? '33⅓ RPM' : '45 RPM'}
                  </button>
                </AccessibleTooltip>
                <AccessibleTooltip content="Ruído analógico de vinil (Web Audio)" side="bottom">
                  <button
                    type="button"
                    onClick={() => setCrackleEnabled((v) => !v)}
                    className={`rounded-md border px-2 py-1 text-[10px] ${
                      crackleEnabled
                        ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-200'
                        : 'border-zinc-700 bg-zinc-900 text-zinc-400'
                    }`}
                  >
                    Crackle
                  </button>
                </AccessibleTooltip>
              </div>
            </div>

            {/* Platter + Grooved Vinyl + Articulated Tonearm */}
            <div className="relative mx-auto flex h-60 w-60 items-center justify-center rounded-full border-4 border-zinc-800 bg-[radial-gradient(circle_at_center,#27272a_0%,#18181b_55%,#09090b_100%)] shadow-inner">
              <div
                className="relative flex h-52 w-52 items-center justify-center rounded-full border border-zinc-700/60 shadow-2xl"
                style={{
                  background: `repeating-radial-gradient(circle at center, ${
                    activeAlbum?.vinylColor || '#111827'
                  } 0px, #09090b 2px, #18181b 4px)`,
                  animation: `spin ${rpm === '45' ? '1.35s' : '1.8s'} linear infinite`,
                  animationPlayState: isPlaying ? 'running' : 'paused',
                }}
              >
                {/* Circular Album Art Label */}
                <div
                  className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full border-2 border-zinc-900 shadow-md"
                  style={{ backgroundColor: activeAlbum?.labelColor || '#34D399' }}
                >
                  {activeAlbum?.coverUrl ? (
                    <img
                      src={activeAlbum.coverUrl}
                      alt={activeAlbum.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Disc3 className="h-7 w-7 text-zinc-950/70" />
                  )}
                </div>
                <div className="absolute h-3 w-3 rounded-full border border-zinc-600 bg-zinc-200" />
              </div>

              {/* Articulated Tonearm */}
              <div className="absolute -top-2 -right-5">
                <VinylTonearmSvg playing={isPlaying} />
              </div>
            </div>

            {/* Track Info & Seek Bar */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="truncate font-semibold text-zinc-100">
                  {currentTrack?.title || 'Nenhuma faixa selecionada'}
                </span>
                <span className="font-mono text-[10px] text-zinc-400">
                  {formatTime(currentTimeSec)} / {formatTime(durationSec || currentTrack?.duration || 0)}
                </span>
              </div>
              <AccessibleTooltip content="Arraste para avançar ou retroceder na faixa atual" side="top">
                <input
                  type="range"
                  min={0}
                  max={Math.max(1, durationSec || currentTrack?.duration || 100)}
                  step={0.5}
                  value={Math.min(currentTimeSec, Math.max(1, durationSec || currentTrack?.duration || 100))}
                  onChange={(e) => handleSeek(Number(e.target.value))}
                  aria-label="Linha do tempo da faixa"
                  className="w-full accent-emerald-400"
                />
              </AccessibleTooltip>
            </div>

            {/* Transport & Volume */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <AccessibleTooltip content="Voltar para a faixa anterior do vinil" side="bottom">
                  <button
                    type="button"
                    onClick={() => void playPrev()}
                    aria-label="Faixa anterior"
                    className="rounded-lg border border-zinc-700 bg-zinc-900 p-2 text-zinc-200 hover:bg-zinc-800"
                  >
                    <SkipBack className="h-4 w-4" />
                  </button>
                </AccessibleTooltip>
                <AccessibleTooltip content={isPlaying ? 'Pausar o disco na Vitrola' : 'Tocar o disco selecionado na Vitrola'} side="bottom">
                  <button
                    type="button"
                    onClick={() => void togglePlayPause()}
                    aria-label={isPlaying ? 'Parar Vinil' : 'Tocar Vinil'}
                    className="flex items-center gap-1.5 rounded-lg bg-[#34D399] px-4 py-2 text-xs font-bold text-zinc-950 hover:brightness-105"
                  >
                    {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                    {isPlaying ? 'Parar Vinil' : 'Tocar Vinil'}
                  </button>
                </AccessibleTooltip>
                <AccessibleTooltip content="Avançar para a próxima faixa do vinil" side="bottom">
                  <button
                    type="button"
                    onClick={() => void playNext()}
                    aria-label="Próxima faixa"
                    className="rounded-lg border border-zinc-700 bg-zinc-900 p-2 text-zinc-200 hover:bg-zinc-800"
                  >
                    <SkipForward className="h-4 w-4" />
                  </button>
                </AccessibleTooltip>
              </div>

              <div className="flex items-center gap-1.5">
                <Volume2 className="h-3.5 w-3.5 text-zinc-400" />
                <AccessibleTooltip content={`Volume da Vitrola (${Math.round(volume * 100)}%)`} side="top">
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    value={volume}
                    onChange={(e) => setVolume(Number(e.target.value))}
                    aria-label="Volume da Vitrola"
                    className="w-20 accent-emerald-500"
                  />
                </AccessibleTooltip>
              </div>
            </div>
          </div>

          {/* Right: Vinyl Shelf + Active Album Tracklist & Offline Audio Binding */}
          <div className="flex flex-col gap-3">
            {/* Create Vinyl Bar */}
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)] p-3">
              <AccessibleTooltip content="Digite o título do novo álbum ou disco de vinil" side="bottom">
                <input
                  type="text"
                  value={newAlbumTitle}
                  onChange={(e) => setNewAlbumTitle(e.target.value)}
                  placeholder="Nome do novo disco de vinil..."
                  aria-label="Nome do novo disco de vinil"
                  className="min-w-[160px] flex-1 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] px-3 py-2 text-xs text-[var(--cg-ink)]"
                />
              </AccessibleTooltip>
              <AccessibleTooltip content="Nome do artista ou banda do disco" side="bottom">
                <input
                  type="text"
                  value={newAlbumArtist}
                  onChange={(e) => setNewAlbumArtist(e.target.value)}
                  placeholder="Artista"
                  aria-label="Artista do novo disco"
                  className="w-36 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] px-3 py-2 text-xs text-[var(--cg-ink)]"
                />
              </AccessibleTooltip>
              <AccessibleTooltip content="Adicionar um novo disco de vinil à estante" side="bottom">
                <button
                  type="button"
                  onClick={handleCreateVinyl}
                  aria-label="Criar novo vinil"
                  className="flex items-center gap-1.5 rounded-xl bg-[#34D399] px-3.5 py-2 text-xs font-semibold text-zinc-950 hover:brightness-105 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Novo Vinil
                </button>
              </AccessibleTooltip>
            </div>

            {/* Shelf Cards with Vinyl Peeking Out */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {data.albums.map((album) => {
                const isSelected = activeAlbum?.id === album.id;
                const isThisPlaying = isSelected && isPlaying;
                return (
                  <div
                    key={album.id}
                    onClick={() => {
                      setActiveVinylId(album.id);
                      setCurrentTrackIndex(0);
                    }}
                    onDragOver={(e: DragEvent<HTMLDivElement>) => {
                      e.preventDefault();
                      setDragOverAlbumId(album.id);
                    }}
                    onDragLeave={() => setDragOverAlbumId(null)}
                    onDrop={(e: DragEvent<HTMLDivElement>) => {
                      e.preventDefault();
                      setDragOverAlbumId(null);
                      if (e.dataTransfer.files?.length) {
                        void bindOfflineFilesToAlbum(album.id, e.dataTransfer.files);
                      }
                    }}
                    className={`odira-surface-card group relative flex cursor-pointer items-center gap-3 rounded-2xl border p-3 transition ${
                      dragOverAlbumId === album.id
                        ? 'border-emerald-400 bg-emerald-500/15'
                        : isSelected
                          ? 'border-[#34D399]/70 bg-[#34D399]/10'
                          : 'border-[var(--cg-border)] bg-[var(--cg-surface)] hover:border-[#34D399]/45'
                    }`}
                  >
                    {/* Album sleeve with vinyl peeking out */}
                    <div className="relative h-16 w-20 shrink-0">
                      <div
                        className="absolute top-1 right-0 h-14 w-14 rounded-full border border-zinc-700 transition-transform group-hover:translate-x-1.5"
                        style={{
                          background: `radial-gradient(circle, ${album.labelColor} 0%, ${album.labelColor} 28%, ${album.vinylColor} 30%, #09090b 100%)`,
                        }}
                      />
                      <div className="relative z-10 flex h-16 w-16 items-center justify-center overflow-hidden rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] shadow-md">
                        {album.coverUrl ? (
                          <img src={album.coverUrl} alt={album.title} className="h-full w-full object-cover" />
                        ) : (
                          <Disc3 className="h-6 w-6 text-[#34D399]/75" />
                        )}
                      </div>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-bold text-[var(--cg-ink)]">{album.title}</div>
                      <div className="truncate text-[11px] text-[var(--cg-ink-muted)]">{album.artist}</div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1">
                        <AccessibleTooltip
                          content={isThisPlaying ? `Pausar ${album.title}` : `Reproduzir ${album.title} na Vitrola`}
                          side="top"
                        >
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void togglePlayPause(album.id, isSelected ? currentTrackIndex : 0);
                            }}
                            aria-label={isThisPlaying ? `Pausar ${album.title}` : `Tocar ${album.title}`}
                            className={`flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-semibold cursor-pointer ${
                              isThisPlaying
                                ? 'bg-rose-600 text-white'
                                : 'bg-[#34D399] text-zinc-950 hover:brightness-105'
                            }`}
                          >
                            {isThisPlaying ? <Pause className="h-2.5 w-2.5" /> : <Play className="h-2.5 w-2.5" />}
                            {isThisPlaying ? 'Parar' : 'Tocar'}
                          </button>
                        </AccessibleTooltip>
                        <AccessibleTooltip content="Importar arquivos .mp3, .wav ou .ogg locais para salvar offline neste disco" side="top">
                          <label
                            onClick={(e) => e.stopPropagation()}
                            className="flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] px-1.5 py-0.5 text-[10px] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
                          >
                            <Upload className="h-2.5 w-2.5" />
                            Offline
                            <input
                              type="file"
                              accept="audio/*,.mp3,.wav,.ogg"
                              multiple
                              aria-label={`Vincular áudios offline ao disco ${album.title}`}
                              className="hidden"
                              onChange={(e: ChangeEvent<HTMLInputElement>) => {
                                if (e.target.files?.length) {
                                  void bindOfflineFilesToAlbum(album.id, e.target.files);
                                }
                                e.target.value = '';
                              }}
                            />
                          </label>
                        </AccessibleTooltip>
                        {confirmDeleteAlbumId === album.id ? (
                          <div
                            className="flex items-center gap-1"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <AccessibleTooltip content="Confirmar exclusão permanente deste vinil e de suas faixas" side="top">
                              <button
                                type="button"
                                onClick={() => void handleDeleteVinyl(album)}
                                aria-label={`Confirmar exclusão do disco ${album.title}`}
                                className="rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-semibold text-white hover:bg-rose-500"
                              >
                                Excluir?
                              </button>
                            </AccessibleTooltip>
                            <AccessibleTooltip content="Cancelar exclusão do disco" side="top">
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteAlbumId(null)}
                                aria-label="Cancelar exclusão do disco"
                                className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 text-[10px] text-zinc-300 hover:bg-zinc-800"
                              >
                                Não
                              </button>
                            </AccessibleTooltip>
                          </div>
                        ) : (
                          <AccessibleTooltip content="Remover disco de vinil" side="top">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setConfirmDeleteAlbumId(album.id);
                              }}
                              className="rounded border border-zinc-800 bg-zinc-950 p-1 text-zinc-400 hover:border-rose-500/40 hover:bg-rose-500/15 hover:text-rose-300"
                              aria-label={`Remover disco ${album.title}`}
                            >
                              <Trash2 className="h-2.5 w-2.5" />
                            </button>
                          </AccessibleTooltip>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Active Album Tracklist & Offline Dropzone */}
            {activeAlbum && (
              <div className="flex flex-col gap-2 rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--cg-border)] pb-2">
                  <span className="text-xs font-semibold text-[var(--cg-ink)]">
                    Faixas de &ldquo;{activeAlbum.title}&rdquo; ({activeAlbumTracks.length})
                  </span>
                  <AccessibleTooltip content="Adicionar músicas do computador (.mp3/.wav/.ogg) à lista de faixas deste álbum" side="left">
                    <label className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#34D399]/40 bg-[#34D399]/12 px-2.5 py-1 text-[11px] font-medium text-[#34D399] hover:bg-[#34D399]/20">
                      <Upload className="h-3.5 w-3.5" />
                      Vincular Áudios Offline (.mp3/.wav/.ogg)
                      <input
                        type="file"
                        accept="audio/*,.mp3,.wav,.ogg"
                        multiple
                        aria-label={`Vincular áudios offline ao álbum ${activeAlbum.title}`}
                        className="hidden"
                        onChange={(e) => {
                          if (e.target.files?.length) {
                            void bindOfflineFilesToAlbum(activeAlbum.id, e.target.files);
                          }
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </AccessibleTooltip>
                </div>

                {activeAlbumTracks.length === 0 ? (
                  <div className="py-5 text-center text-xs text-[var(--cg-ink-muted)]">
                    Arraste arquivos .mp3/.wav/.ogg sobre o disco ou clique em &ldquo;Vincular Áudios Offline&rdquo;.
                  </div>
                ) : (
                  <div className="flex flex-col gap-1">
                    {activeAlbumTracks.map((trk, idx) => {
                      const isCur = idx === currentTrackIndex && activeAlbum.id === activeVinylId;
                      return (
                        <div
                          key={trk.id}
                          onClick={() => void togglePlayPause(activeAlbum.id, idx)}
                          className={`group flex cursor-pointer items-center justify-between rounded-xl px-2.5 py-2 text-xs transition ${
                            isCur
                              ? 'bg-[#34D399]/16 text-[var(--cg-ink)] font-semibold'
                              : 'hover:bg-[var(--cg-surface-soft)] text-[var(--cg-ink)]'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="w-5 font-mono text-[10px] text-[var(--cg-ink-muted)] tabular-nums">{idx + 1}.</span>
                            <span className="truncate font-medium">{trk.title}</span>
                            {trk.blobId && (
                              <span className="text-[10px] font-medium text-[#34D399]">
                                · Offline
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            {isCur && isPlaying && (
                              <span className="flex h-3 items-end gap-0.5">
                                <span className="h-2 w-0.5 animate-pulse bg-[#34D399]" />
                                <span className="h-3 w-0.5 animate-pulse bg-[#34D399]" />
                                <span className="h-1.5 w-0.5 animate-pulse bg-[#34D399]" />
                              </span>
                            )}
                            <span className="font-mono text-[10px] text-[var(--cg-ink-muted)] tabular-nums">
                              {trk.duration ? formatTime(trk.duration) : '--:--'}
                            </span>
                            <AccessibleTooltip content="Remover faixa" side="left">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void handleDeleteTrack(activeAlbum.id, trk, idx);
                                }}
                                className="rounded p-1 text-[var(--cg-ink-muted)] opacity-70 transition hover:bg-rose-500/20 hover:text-rose-400 group-hover:opacity-100 cursor-pointer"
                                aria-label={`Remover faixa ${trk.title}`}
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </AccessibleTooltip>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== TAB 4: BANCO DE SFX ONLINE ==================== */}
      {activeTool === 'banco_sfx' && (
        <div className="flex flex-col gap-3.5">
          <div className="flex flex-wrap gap-1.5">
            {SFX_CATEGORIES.map((cat) => (
              <AccessibleTooltip key={cat} content={`Filtrar efeitos sonoros da categoria ${cat}`} side="bottom">
                <button
                  type="button"
                  onClick={() => setSfxCategory(cat)}
                  aria-pressed={sfxCategory === cat}
                  className={`rounded-xl px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                    sfxCategory === cat
                      ? 'bg-[#34D399] font-semibold text-zinc-950'
                      : 'border border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:border-[#34D399]/40'
                  }`}
                >
                  {cat}
                </button>
              </AccessibleTooltip>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredOnlineSfx.map((item, idx) => (
              <div
                key={item.id}
                className="odira-surface-card group flex items-center justify-between gap-2.5 rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)] hover:border-[#34D399]/50 p-3 transition"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-[#34D399]/14 text-[#34D399] flex items-center justify-center shrink-0">
                    {renderSfxGlyph(item.iconId, 'h-4 w-4')}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-[var(--cg-ink)]">{item.name}</div>
                    <div className="mt-1 flex items-center gap-2">
                      <span className="truncate text-[10px] text-[var(--cg-ink-muted)]">{item.category}</span>
                      <span className="flex items-end gap-[2px] h-2.5 opacity-60 group-hover:opacity-100 transition-opacity" aria-hidden="true">
                        {[40, 85, 55, 100, 65, 35, 75].map((h, i) => (
                          <span
                            key={i}
                            className="w-[2px] rounded-full bg-[#34D399]"
                            style={{ height: `${((h + idx * 17) % 75) + 25}%` }}
                          />
                        ))}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <AccessibleTooltip content={`Ouvir prévia sintetizada de ${item.name}`} side="top">
                    <button
                      type="button"
                      onClick={() => void handlePreviewOnlineSfx(item)}
                      aria-label={`Ouvir ${item.name}`}
                      className="rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] p-1.5 text-[#34D399] hover:border-[#34D399]/50 cursor-pointer"
                    >
                      <Play className="h-3.5 w-3.5" />
                    </button>
                  </AccessibleTooltip>
                  <AccessibleTooltip content={`Salvar ${item.name} na sua pasta de SFX`} side="top">
                    <button
                      type="button"
                      onClick={() => {
                        const { blob, duration } = renderProceduralSfxWav(item.synthKind);
                        void handleSaveSfxToLibrary({
                          name: item.name,
                          blob,
                          duration,
                          category: item.category,
                          iconId: item.iconId,
                        });
                      }}
                      aria-label={`Salvar ${item.name} na biblioteca`}
                      className="rounded-lg bg-[#34D399] px-2.5 py-1.5 text-[11px] font-semibold text-zinc-950 hover:brightness-105 cursor-pointer"
                    >
                      Salvar
                    </button>
                  </AccessibleTooltip>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2 border-t border-[var(--cg-border)] pt-3">
            {SFX_DATABASE_PORTALS.map((portal) => (
              <AccessibleTooltip key={portal.url} content={`Abrir portal externo ${portal.name} para baixar sons CC0 gratuitos`} side="top">
                <a
                  href={portal.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1.5 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] px-3 py-1.5 text-[11px] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:border-[#34D399]/50 transition"
                >
                  <ExternalLink className="h-3 w-3 text-[#34D399]" />
                  {portal.name}
                </a>
              </AccessibleTooltip>
            ))}
          </div>
        </div>
      )}

      {/* ==================== TAB 5: PASTAS DE SFX ==================== */}
      {activeTool === 'sfx_pasta' && (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-[240px_1fr]">
          <div className="flex flex-col gap-2 rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)] p-3">
            <div className="flex items-center gap-1.5">
              <AccessibleTooltip content="Nome da nova pasta para organizar seus efeitos sonoros" side="top">
                <input
                  type="text"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder="Nova pasta..."
                  aria-label="Nome da nova pasta de SFX"
                  className="min-w-0 flex-1 rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] px-2.5 py-1.5 text-xs text-[var(--cg-ink)]"
                />
              </AccessibleTooltip>
              <AccessibleTooltip content="Criar nova pasta de efeitos sonoros" side="top">
                <button
                  type="button"
                  onClick={() => {
                    const name = newFolderName.trim();
                    if (!name) return;
                    onUpdateData((prev) => ({
                      ...prev,
                      sfxFolders: [
                        ...prev.sfxFolders,
                        {
                          id: generateId('sfxf'),
                          name,
                          parentId: null,
                          color: '#34D399',
                          createdAt: new Date().toISOString(),
                        },
                      ],
                    }));
                    setNewFolderName('');
                  }}
                  aria-label="Criar pasta de SFX"
                  className="rounded-xl bg-[#34D399] p-1.5 text-zinc-950 hover:brightness-105 cursor-pointer"
                >
                  <FolderPlus className="h-4 w-4" />
                </button>
              </AccessibleTooltip>
            </div>

            <AccessibleTooltip content="Mostrar todos os efeitos sonoros salvos de todas as pastas" side="right">
              <button
                type="button"
                onClick={() => setSelectedFolderId(null)}
                aria-pressed={selectedFolderId === null}
                className={`rounded-xl px-2.5 py-2 text-left text-xs font-medium transition cursor-pointer ${
                  selectedFolderId === null
                    ? 'bg-[#34D399]/18 text-[#34D399] font-semibold'
                    : 'text-[var(--cg-ink-muted)] hover:bg-[var(--cg-surface-soft)] hover:text-[var(--cg-ink)]'
                }`}
              >
                Todos os SFX ({data.sfxItems.length})
              </button>
            </AccessibleTooltip>

            {data.sfxFolders.map((f) => (
              <AccessibleTooltip key={f.id} content={`Abrir pasta ${f.name}`} side="right">
                <button
                  type="button"
                  onClick={() => setSelectedFolderId(f.id)}
                  aria-pressed={selectedFolderId === f.id}
                  className={`flex items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium transition cursor-pointer ${
                    selectedFolderId === f.id
                      ? 'bg-[#34D399]/18 text-[#34D399] font-semibold'
                      : 'text-[var(--cg-ink-muted)] hover:bg-[var(--cg-surface-soft)] hover:text-[var(--cg-ink)]'
                  }`}
                >
                  <Folder className="h-4 w-4 shrink-0" />
                  <span className="truncate">{f.name}</span>
                </button>
              </AccessibleTooltip>
            ))}
          </div>

          {filteredFolderSfx.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--cg-border)] bg-[var(--cg-surface)]/60 p-8 text-center gap-2">
              <div className="w-12 h-12 rounded-2xl bg-[#34D399]/12 text-[#34D399] flex items-center justify-center">
                <Folder className="w-6 h-6" />
              </div>
              <p className="text-sm font-semibold text-[var(--cg-ink)]">Nenhum efeito sonoro nesta pasta</p>
              <p className="text-xs text-[var(--cg-ink-muted)] max-w-xs">
                Salve efeitos do Banco SFX Online ou exporte trilhas direto do Estúdio.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 self-start">
              {filteredFolderSfx.map((sfx, idx) => (
                <div
                  key={sfx.id}
                  className="odira-surface-card group flex items-center justify-between gap-2 rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)] hover:border-[#34D399]/50 p-3 transition"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-[#34D399]/14 text-[#34D399] flex items-center justify-center shrink-0">
                      {renderSfxGlyph(sfx.iconId, 'h-4 w-4')}
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-[var(--cg-ink)]">{sfx.name}</div>
                      <div className="mt-0.5 flex items-center gap-2 text-[10px] text-[var(--cg-ink-muted)] font-mono tabular-nums">
                        <span>{sfx.category} · {sfx.duration.toFixed(1)}s</span>
                        <span className="flex items-end gap-[2px] h-2 opacity-60" aria-hidden="true">
                          {[50, 90, 60, 80, 45].map((h, i) => (
                            <span
                              key={i}
                              className="w-[2px] rounded-full bg-[#34D399]"
                              style={{ height: `${((h + idx * 13) % 70) + 30}%` }}
                            />
                          ))}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <AccessibleTooltip content={`Tocar efeito sonoro ${sfx.name}`} side="top">
                      <button
                        type="button"
                        onClick={async () => {
                          if (!sfx.blobId) return;
                          const blob = await getBlob(sfx.blobId);
                          if (!blob) return;
                          const url = URL.createObjectURL(blob);
                          const a = new Audio(url);
                          a.onended = () => URL.revokeObjectURL(url);
                          await a.play();
                        }}
                        aria-label={`Tocar ${sfx.name}`}
                        className="rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] p-1.5 text-[#34D399] hover:border-[#34D399]/50 cursor-pointer"
                      >
                        <Play className="h-3.5 w-3.5" />
                      </button>
                    </AccessibleTooltip>
                    <AccessibleTooltip content={`Baixar ${sfx.name} como .WAV`} side="top">
                      <button
                        type="button"
                        onClick={async () => {
                          if (!sfx.blobId) return;
                          const blob = await getBlob(sfx.blobId);
                          if (blob) triggerBlobDownload(`${sfx.name}.wav`, blob);
                        }}
                        aria-label={`Baixar ${sfx.name} em WAV`}
                        className="rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] p-1.5 text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                    </AccessibleTooltip>
                    <AccessibleTooltip content={`Excluir ${sfx.name} da biblioteca`} side="top">
                      <button
                        type="button"
                        onClick={async () => {
                          if (sfx.blobId) await deleteBlob(sfx.blobId);
                          onUpdateData((prev) => ({
                            ...prev,
                            sfxItems: prev.sfxItems.filter((i) => i.id !== sfx.id),
                          }));
                        }}
                        aria-label={`Remover ${sfx.name}`}
                        className="rounded-lg border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] p-1.5 text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </AccessibleTooltip>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
