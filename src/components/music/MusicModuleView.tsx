import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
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
  Link2,
  Mic,
  MousePointerClick,
  Music2,
  Pause,
  Play,
  Plus,
  Radio,
  Search,
  SkipBack,
  SkipForward,
  Skull,
  Sliders,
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
import { DawStudioView, type DawIncomingClip } from '../../modules/musico/DawStudioView';
import { PianoRollEditor } from '../../modules/musico/PianoRollEditor';
import { SequencerView } from '../../modules/musico/SequencerView';
import { AudioEffectsRack } from '../../modules/musico/AudioEffectsRack';
import { SoundCraftView } from '../../modules/musico/SoundCraftView';
import {
  disconnectSpotifySession,
  extractSpotifyTrackUri,
  fetchPlaylistAsVinyl,
  fetchSavedAlbums,
  fetchUserPlaylists,
  getStoredSpotifyClientId,
  getStoredSpotifyTokens,
  handleSpotifyCallbackIfPresent,
  importSpotifyPlaylistByUrlOrId,
  saveSpotifyClientId,
  spotifyAlbumToVinyl,
  SpotifyApiError,
  SpotifyTurntableController,
  startSpotifyPkceLogin,
  type SpotifyPlaybackSnapshot,
  type SpotifyPlaylistSummary,
  type SpotifySavedAlbumItem,
} from '../../services/spotifyAuthService';

interface MusicModuleViewProps {
  data: MusicWorkspaceData;
  activeTool: MusicSubTool;
  connectedEmail?: string;
  onChangeTool: (tool: MusicSubTool) => void;
  onUpdateData: (updater: (prev: MusicWorkspaceData) => MusicWorkspaceData) => void;
  onNotify: (msg: string) => void;
  onMajorChange?: () => void;
}

type StudioSubView = 'daw' | 'pianoroll' | 'sequencer' | 'effects' | 'soundcraft';

const MUSIC_TABS: Array<{ id: MusicSubTool; label: string; desc: string; icon: typeof AudioLines }> = [
  { id: 'estudio', label: 'Estúdio', desc: 'DAW, Piano-Roll, Sequenciador, Efeitos e SoundCraft.', icon: AudioLines },
  { id: 'albuns', label: 'Vitrola & Vinis', desc: 'Vitrola interativa, discos de vinil e áudios offline.', icon: Disc3 },
  { id: 'streaming', label: 'Spotify Premium', desc: 'Conexão PKCE oficial sem iframe.', icon: Music2 },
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
          <rect x="-2.5" y="14" width="5" height="5" rx="1" fill="#f59e0b" />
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

  // Unified Turntable Play/Pause State
  const [activeVinylId, setActiveVinylId] = useState<string | null>(() => data.albums[0]?.id || null);
  const [currentTrackIndex, setCurrentTrackIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [rpm, setRpm] = useState<'33' | '45'>('33');
  const [crackleEnabled, setCrackleEnabled] = useState<boolean>(false);
  const [volume, setVolume] = useState<number>(0.8);
  const [currentTimeSec, setCurrentTimeSec] = useState<number>(0);
  const [durationSec, setDurationSec] = useState<number>(0);
  const [newAlbumTitle, setNewAlbumTitle] = useState('');
  const [newAlbumArtist, setNewAlbumArtist] = useState('');
  const [dragOverAlbumId, setDragOverAlbumId] = useState<string | null>(null);

  // Spotify PKCE & Web Playback SDK
  const [spotifyClientId, setSpotifyClientId] = useState<string>(() => getStoredSpotifyClientId());
  const [spotifyConnected, setSpotifyConnected] = useState<boolean>(() => Boolean(getStoredSpotifyTokens()));
  const [spotifySnap, setSpotifySnap] = useState<SpotifyPlaybackSnapshot>({
    deviceId: null,
    ready: false,
    isPlaying: false,
    positionMs: 0,
    durationMs: 0,
    trackUri: null,
    trackName: null,
    artistName: null,
  });
  const [spotifyQuery, setSpotifyQuery] = useState('');
  const [savedAlbums, setSavedAlbums] = useState<SpotifySavedAlbumItem[]>([]);
  const [userPlaylists, setUserPlaylists] = useState<SpotifyPlaylistSummary[]>([]);
  const [loadingSpotifyLib, setLoadingSpotifyLib] = useState(false);
  const [spotifyPlaylistUrl, setSpotifyPlaylistUrl] = useState('');
  const [importingPlaylistUrl, setImportingPlaylistUrl] = useState(false);
  const [spotifyImportError, setSpotifyImportError] = useState<{
    message: string;
    status?: number;
    suggestedTitle: string;
    suggestedArtist: string;
    coverUrl?: string;
  } | null>(null);

  // SFX Online & Folders
  const [sfxCategory, setSfxCategory] = useState<'Todos' | OnlineSfxCategory>('Todos');
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [newFolderName, setNewFolderName] = useState('');

  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const activeObjectUrlRef = useRef<string | null>(null);
  const spotifyCtrlRef = useRef<SpotifyTurntableController | null>(null);
  const crackleCtxRef = useRef<AudioContext | null>(null);
  const crackleGainRef = useRef<GainNode | null>(null);

  const activeAlbum = useMemo(
    () => data.albums.find((a) => a.id === activeVinylId) || data.albums[0] || null,
    [data.albums, activeVinylId]
  );

  const activeAlbumTracks = useMemo(() => {
    if (!activeAlbum) return [];
    const byId = new Map(data.tracks.map((t) => [t.id, t]));
    return activeAlbum.trackIds
      .map((id) => byId.get(id))
      .filter((t): t is MusicTrack => Boolean(t));
  }, [activeAlbum, data.tracks]);

  const currentTrack = activeAlbumTracks[currentTrackIndex] || activeAlbumTracks[0] || null;

  // Handle Spotify OAuth PKCE callback on mount
  useEffect(() => {
    void handleSpotifyCallbackIfPresent()
      .then((bundle) => {
        if (bundle) {
          setSpotifyConnected(true);
          onNotify('Spotify Premium conectado via PKCE!');
        }
      })
      .catch((err: unknown) => {
        onNotify(err instanceof Error ? err.message : 'Erro na conexão Spotify.');
      });
  }, [onNotify]);

  // Connect Spotify Web Playback SDK when authenticated
  useEffect(() => {
    if (!spotifyConnected) {
      spotifyCtrlRef.current?.disconnect();
      spotifyCtrlRef.current = null;
      return;
    }
    const ctrl = new SpotifyTurntableController();
    spotifyCtrlRef.current = ctrl;
    const unsub = ctrl.subscribe((snap) => {
      setSpotifySnap(snap);
      if (snap.durationMs > 0) {
        setDurationSec(snap.durationMs / 1000);
        setCurrentTimeSec(snap.positionMs / 1000);
      }
    });
    void ctrl.connect();
    return () => {
      unsub();
      ctrl.disconnect();
    };
  }, [spotifyConnected]);

  // Vinyl Crackle Web Audio generator
  useEffect(() => {
    if (!crackleEnabled || !isPlaying) {
      if (crackleCtxRef.current) {
        void crackleCtxRef.current.close();
        crackleCtxRef.current = null;
        crackleGainRef.current = null;
      }
      return;
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const bufferSize = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const ch = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i += 1) {
      const pop = Math.random() < 0.0012 ? (Math.random() * 2 - 1) * 0.45 : 0;
      const hiss = (Math.random() * 2 - 1) * 0.015;
      ch[i] = pop + hiss;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1800;
    const g = ctx.createGain();
    g.gain.value = 0.28;
    src.connect(hp);
    hp.connect(g);
    g.connect(ctx.destination);
    src.start();
    crackleCtxRef.current = ctx;
    crackleGainRef.current = g;
    return () => {
      try {
        src.stop();
      } catch {
        // ignore
      }
      void ctx.close();
    };
  }, [crackleEnabled, isPlaying]);

  // Keep HTMLAudioElement volume & RPM playbackRate synced
  useEffect(() => {
    if (audioElRef.current) {
      audioElRef.current.volume = volume;
      audioElRef.current.playbackRate = rpm === '45' ? 1.35 : 1.0;
    }
    if (spotifyCtrlRef.current && spotifySnap.ready) {
      void spotifyCtrlRef.current.setVolume(volume);
    }
  }, [volume, rpm, spotifySnap.ready]);

  const stopAllPlayback = useCallback(() => {
    if (audioElRef.current) {
      audioElRef.current.pause();
    }
    if (spotifyCtrlRef.current && spotifySnap.ready) {
      void spotifyCtrlRef.current.pause();
    }
    setIsPlaying(false);
  }, [spotifySnap.ready]);

  const playTrack = useCallback(
    async (albumId: string, trackIndex: number) => {
      const album = data.albums.find((a) => a.id === albumId);
      if (!album) return;
      const byId = new Map(data.tracks.map((t) => [t.id, t]));
      const tracks = album.trackIds.map((id) => byId.get(id)).filter((t): t is MusicTrack => Boolean(t));
      const track = tracks[trackIndex];
      if (!track) {
        onNotify('Este disco ainda não tem faixas. Vincule áudios offline ou importe do Estúdio.');
        return;
      }

      setActiveVinylId(albumId);
      setCurrentTrackIndex(trackIndex);

      // Prefer local offline blob if bound
      if (track.blobId) {
        if (spotifyCtrlRef.current && spotifySnap.ready) {
          void spotifyCtrlRef.current.pause();
        }
        const blob = await getBlob(track.blobId);
        if (!blob) {
          onNotify('Áudio offline não encontrado no IndexedDB.');
          setIsPlaying(false);
          return;
        }
        if (activeObjectUrlRef.current) URL.revokeObjectURL(activeObjectUrlRef.current);
        const url = URL.createObjectURL(blob);
        activeObjectUrlRef.current = url;
        if (audioElRef.current) {
          audioElRef.current.src = url;
          audioElRef.current.volume = volume;
          audioElRef.current.playbackRate = rpm === '45' ? 1.35 : 1.0;
          await audioElRef.current.play();
          setIsPlaying(true);
        }
        return;
      }

      // Spotify track via Web Playback SDK (zero iframe)
      const spotifyUri = extractSpotifyTrackUri(track.externalUrl);
      if (track.source === 'spotify' && spotifyUri) {
        if (audioElRef.current) audioElRef.current.pause();
        if (!spotifyConnected || !spotifyCtrlRef.current || !spotifySnap.ready) {
          onNotify('Conecte o Spotify Premium para tocar faixas do Spotify na vitrola.');
          setIsPlaying(false);
          return;
        }
        try {
          await spotifyCtrlRef.current.playTrackUri(spotifyUri, 0);
          setIsPlaying(true);
        } catch (err: unknown) {
          onNotify(err instanceof Error ? err.message : 'Erro ao tocar faixa no Spotify.');
          setIsPlaying(false);
        }
        return;
      }

      onNotify('Vincule um arquivo de áudio offline nesta faixa para tocar na vitrola.');
      setIsPlaying(false);
    },
    [data.albums, data.tracks, volume, rpm, spotifyConnected, spotifySnap.ready, onNotify]
  );

  // Unified Play/Pause toggle called by ALL "Tocar Vinil / Parar Vinil" buttons
  const togglePlayPause = useCallback(
    async (targetAlbumId?: string, targetTrackIdx?: number) => {
      const albumId = targetAlbumId ?? activeAlbum?.id;
      if (!albumId) {
        onNotify('Crie ou importe um disco de vinil primeiro.');
        return;
      }
      const trackIdx = targetTrackIdx ?? (albumId === activeVinylId ? currentTrackIndex : 0);
      const isSameTarget = albumId === activeVinylId && trackIdx === currentTrackIndex;

      if (isSameTarget && isPlaying) {
        stopAllPlayback();
        return;
      }

      if (isSameTarget && !isPlaying && currentTrack) {
        if (currentTrack.blobId && audioElRef.current?.src) {
          await audioElRef.current.play();
          setIsPlaying(true);
          return;
        }
        if (currentTrack.source === 'spotify' && spotifyCtrlRef.current && spotifySnap.ready && spotifySnap.trackUri) {
          await spotifyCtrlRef.current.resume();
          setIsPlaying(true);
          return;
        }
      }

      await playTrack(albumId, trackIdx);
    },
    [
      activeAlbum,
      activeVinylId,
      currentTrackIndex,
      isPlaying,
      currentTrack,
      spotifySnap.ready,
      spotifySnap.trackUri,
      stopAllPlayback,
      playTrack,
      onNotify,
    ]
  );

  const handleSeek = (nextSec: number) => {
    setCurrentTimeSec(nextSec);
    if (currentTrack?.blobId && audioElRef.current) {
      audioElRef.current.currentTime = nextSec;
    } else if (currentTrack?.source === 'spotify' && spotifyCtrlRef.current && spotifySnap.ready) {
      void spotifyCtrlRef.current.seek(nextSec * 1000);
    }
  };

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
        color: '#6366f1',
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

  const handleLoadSpotifyLibrary = useCallback(
    async (queryOverride?: string) => {
      setLoadingSpotifyLib(true);
      try {
        const q = queryOverride ?? spotifyQuery;
        const [albs, pls] = await Promise.all([
          fetchSavedAlbums(q),
          fetchUserPlaylists(q),
        ]);
        setSavedAlbums(albs);
        setUserPlaylists(pls);
      } catch (err: unknown) {
        onNotify(err instanceof Error ? err.message : 'Erro ao buscar biblioteca do Spotify.');
      } finally {
        setLoadingSpotifyLib(false);
      }
    },
    [spotifyQuery, onNotify]
  );

  // Auto-load user playlists (/me/playlists?limit=50) & saved albums (/me/albums?limit=50) upon connecting
  useEffect(() => {
    if (!spotifyConnected) {
      setSavedAlbums([]);
      setUserPlaylists([]);
      return;
    }
    void handleLoadSpotifyLibrary('');
  }, [spotifyConnected]);

  const handleImportPlaylistByLink = async () => {
    const raw = spotifyPlaylistUrl.trim();
    if (!raw) return;
    setImportingPlaylistUrl(true);
    setSpotifyImportError(null);
    try {
      const { album, tracks } = await importSpotifyPlaylistByUrlOrId(raw);
      onUpdateData((prev) => ({
        ...prev,
        albums: [album, ...prev.albums],
        tracks: [...prev.tracks, ...tracks],
      }));
      setActiveVinylId(album.id);
      setSpotifyPlaylistUrl('');
      onChangeTool('albuns');
      onMajorChange?.();
      onNotify(`Playlist "${album.title}" importada (${tracks.length} faixas)!`);
    } catch (err: unknown) {
      const status = err instanceof SpotifyApiError ? err.status : undefined;
      const exactMsg = err instanceof Error ? err.message : 'Erro ao importar playlist do Spotify.';
      setSpotifyImportError({
        message: exactMsg,
        status,
        suggestedTitle: 'Playlist Spotify (Offline)',
        suggestedArtist: 'Spotify',
      });
      onNotify(exactMsg);
    } finally {
      setImportingPlaylistUrl(false);
    }
  };

  const handleCreateFallbackVinyl = () => {
    if (!spotifyImportError) return;
    const id = generateId('alb');
    const album: MusicAlbum = {
      id,
      title: spotifyImportError.suggestedTitle,
      artist: spotifyImportError.suggestedArtist,
      vinylColor: '#111827',
      labelColor: '#10B981',
      coverUrl: spotifyImportError.coverUrl,
      year: String(new Date().getFullYear()),
      genre: 'Vinil Offline',
      trackIds: [],
      createdAt: new Date().toISOString(),
    };
    onUpdateData((prev) => ({ ...prev, albums: [album, ...prev.albums] }));
    setActiveVinylId(id);
    setSpotifyImportError(null);
    onChangeTool('albuns');
    onMajorChange?.();
    onNotify(`Disco "${album.title}" criado! Vincule faixas manualmente ou arquivos .mp3/.wav offline.`);
  };

  const handleConnectSpotify = async () => {
    try {
      saveSpotifyClientId(spotifyClientId);
      await startSpotifyPkceLogin(spotifyClientId);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Informe um Spotify Client ID válido.');
    }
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
    <div className="flex h-full flex-col gap-3 overflow-y-auto p-3 text-zinc-100">
      {/* Hidden native audio element for local/offline vinyl playback */}
      <audio
        ref={audioElRef}
        onTimeUpdate={(e) => setCurrentTimeSec(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDurationSec(e.currentTarget.duration || 0)}
        onEnded={() => {
          if (activeAlbum && currentTrackIndex + 1 < activeAlbumTracks.length) {
            void playTrack(activeAlbum.id, currentTrackIndex + 1);
          } else {
            setIsPlaying(false);
          }
        }}
      />

      {/* Top Module Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {MUSIC_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTool === tab.id;
            return (
              <AccessibleTooltip key={tab.id} content={tab.desc} side="bottom">
                <button
                  type="button"
                  onClick={() => onChangeTool(tab.id)}
                  className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                    active
                      ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-500/30'
                      : 'border border-zinc-800 bg-zinc-900/70 text-zinc-300 hover:bg-zinc-800'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              </AccessibleTooltip>
            );
          })}
        </div>

        {/* Mini unified playback indicator */}
        {currentTrack && (
          <div className="flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900/80 px-2.5 py-1 text-xs">
            <button
              type="button"
              onClick={() => void togglePlayPause()}
              className="rounded-full bg-amber-500 p-1 text-zinc-950 hover:bg-amber-400"
              title={isPlaying ? 'Parar Vinil' : 'Tocar Vinil'}
            >
              {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
            </button>
            <span className="max-w-[160px] truncate font-medium text-zinc-200">{currentTrack.title}</span>
            {isPlaying && (
              <span className="flex items-end gap-0.5 h-3">
                <span className="w-0.5 animate-pulse bg-emerald-400 h-2" />
                <span className="w-0.5 animate-pulse bg-emerald-400 h-3" />
                <span className="w-0.5 animate-pulse bg-emerald-400 h-1.5" />
              </span>
            )}
          </div>
        )}
      </div>

      {/* ==================== TAB 1: ESTÚDIO MUSICAL ==================== */}
      {activeTool === 'estudio' && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'daw', label: 'DAW Multipista', icon: AudioLines },
                { id: 'pianoroll', label: 'Piano-Roll & Synth', icon: Music2 },
                { id: 'sequencer', label: 'Sequenciador (Drum)', icon: Radio },
                { id: 'effects', label: 'Efeitos & Master DSP', icon: Sliders },
                { id: 'soundcraft', label: 'SoundCraft & SFX', icon: Wand2 },
              ] as const
            ).map((sub) => {
              const Icon = sub.icon;
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setStudioView(sub.id)}
                  className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                    studioView === sub.id
                      ? 'bg-amber-500 text-zinc-950'
                      : 'border border-zinc-800 bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {sub.label}
                </button>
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

          {studioView === 'effects' && <AudioEffectsRack />}

          {studioView === 'soundcraft' && (
            <SoundCraftView
              onSaveSfx={(p) => void handleSaveSfxToLibrary(p)}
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
                <div className="text-xs font-semibold text-amber-400">O-DIRÃ VITROLA</div>
                <div className="truncate text-sm font-bold text-zinc-100">
                  {activeAlbum?.title || 'Selecione um Vinil'}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <AccessibleTooltip content="Velocidade de rotação do prato" side="bottom">
                  <button
                    type="button"
                    onClick={() => setRpm((r) => (r === '33' ? '45' : '33'))}
                    className="rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1 text-[10px] font-mono text-amber-300 hover:bg-zinc-800"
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
                        ? 'border-amber-500/60 bg-amber-500/20 text-amber-200'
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
                  style={{ backgroundColor: activeAlbum?.labelColor || '#f59e0b' }}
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
              <input
                type="range"
                min={0}
                max={Math.max(1, durationSec || currentTrack?.duration || 100)}
                step={0.5}
                value={Math.min(currentTimeSec, Math.max(1, durationSec || currentTrack?.duration || 100))}
                onChange={(e) => handleSeek(Number(e.target.value))}
                className="w-full accent-amber-500"
              />
            </div>

            {/* Transport & Volume */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    if (!activeAlbum || activeAlbumTracks.length === 0) return;
                    const prevIdx = (currentTrackIndex - 1 + activeAlbumTracks.length) % activeAlbumTracks.length;
                    void playTrack(activeAlbum.id, prevIdx);
                  }}
                  className="rounded-lg border border-zinc-700 bg-zinc-900 p-2 text-zinc-200 hover:bg-zinc-800"
                  title="Faixa anterior"
                >
                  <SkipBack className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => void togglePlayPause()}
                  className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-amber-400"
                >
                  {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  {isPlaying ? 'Parar Vinil' : 'Tocar Vinil'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!activeAlbum || activeAlbumTracks.length === 0) return;
                    const nextIdx = (currentTrackIndex + 1) % activeAlbumTracks.length;
                    void playTrack(activeAlbum.id, nextIdx);
                  }}
                  className="rounded-lg border border-zinc-700 bg-zinc-900 p-2 text-zinc-200 hover:bg-zinc-800"
                  title="Próxima faixa"
                >
                  <SkipForward className="h-4 w-4" />
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <Volume2 className="h-3.5 w-3.5 text-zinc-400" />
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  className="w-20 accent-emerald-500"
                />
              </div>
            </div>

            {/* Compact Spotify Premium Connect prompt if Spotify track & not connected */}
            {currentTrack?.source === 'spotify' && !currentTrack.blobId && !spotifyConnected && (
              <div className="flex flex-col gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2.5 text-xs">
                <div className="font-medium text-emerald-200">
                  Faixa Spotify (reprodução nativa via Web Playback SDK, sem iframe)
                </div>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={spotifyClientId}
                    onChange={(e) => setSpotifyClientId(e.target.value)}
                    placeholder="Spotify Client ID"
                    className="min-w-0 flex-1 rounded border border-zinc-700 bg-zinc-950 px-2 py-1 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => void handleConnectSpotify()}
                    className="rounded bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-500"
                  >
                    Conectar Spotify Premium para tocar na vitrola
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right: Vinyl Shelf + Active Album Tracklist & Offline Audio Binding */}
          <div className="flex flex-col gap-3">
            {/* Create Vinyl Bar */}
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900/50 p-2.5">
              <input
                type="text"
                value={newAlbumTitle}
                onChange={(e) => setNewAlbumTitle(e.target.value)}
                placeholder="Nome do novo disco de vinil..."
                className="min-w-[160px] flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                value={newAlbumArtist}
                onChange={(e) => setNewAlbumArtist(e.target.value)}
                placeholder="Artista"
                className="w-36 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={handleCreateVinyl}
                className="flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
              >
                <Plus className="h-3.5 w-3.5" />
                Novo Vinil
              </button>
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
                    className={`group relative flex cursor-pointer items-center gap-3 rounded-xl border p-2.5 transition ${
                      dragOverAlbumId === album.id
                        ? 'border-amber-400 bg-amber-500/10'
                        : isSelected
                          ? 'border-indigo-500/70 bg-indigo-500/10'
                          : 'border-zinc-800 bg-zinc-900/50 hover:border-zinc-700'
                    }`}
                  >
                    {/* Album sleeve with vinyl peeking out */}
                    <div className="relative h-16 w-20 shrink-0">
                      <div
                        className="absolute top-1 right-0 h-14 w-14 rounded-full border border-zinc-700 transition-transform group-hover:translate-x-1"
                        style={{
                          background: `radial-gradient(circle, ${album.labelColor} 0%, ${album.labelColor} 28%, ${album.vinylColor} 30%, #09090b 100%)`,
                        }}
                      />
                      <div className="relative z-10 flex h-16 w-16 items-center justify-center overflow-hidden rounded-md border border-zinc-700 bg-zinc-950 shadow-md">
                        {album.coverUrl ? (
                          <img src={album.coverUrl} alt={album.title} className="h-full w-full object-cover" />
                        ) : (
                          <Disc3 className="h-6 w-6 text-zinc-500" />
                        )}
                      </div>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-bold text-zinc-100">{album.title}</div>
                      <div className="truncate text-[11px] text-zinc-400">{album.artist}</div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void togglePlayPause(album.id, isSelected ? currentTrackIndex : 0);
                          }}
                          className={`flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold ${
                            isThisPlaying
                              ? 'bg-rose-600 text-white'
                              : 'bg-amber-500 text-zinc-950 hover:bg-amber-400'
                          }`}
                        >
                          {isThisPlaying ? <Pause className="h-2.5 w-2.5" /> : <Play className="h-2.5 w-2.5" />}
                          {isThisPlaying ? 'Parar' : 'Tocar'}
                        </button>
                        <label
                          onClick={(e) => e.stopPropagation()}
                          className="flex cursor-pointer items-center gap-1 rounded border border-zinc-700 bg-zinc-950 px-1.5 py-0.5 text-[10px] text-zinc-300 hover:bg-zinc-800"
                          title="Vincular arquivos .mp3/.wav/.ogg offline"
                        >
                          <Upload className="h-2.5 w-2.5" />
                          Offline
                          <input
                            type="file"
                            accept="audio/*,.mp3,.wav,.ogg"
                            multiple
                            className="hidden"
                            onChange={(e: ChangeEvent<HTMLInputElement>) => {
                              if (e.target.files?.length) {
                                void bindOfflineFilesToAlbum(album.id, e.target.files);
                              }
                              e.target.value = '';
                            }}
                          />
                        </label>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Active Album Tracklist & Offline Dropzone */}
            {activeAlbum && (
              <div className="flex flex-col gap-2 rounded-xl border border-zinc-800 bg-zinc-950/70 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-2">
                  <span className="text-xs font-semibold text-zinc-200">
                    Faixas de "{activeAlbum.title}" ({activeAlbumTracks.length})
                  </span>
                  <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-medium text-emerald-200 hover:bg-emerald-500/25">
                    <Upload className="h-3.5 w-3.5" />
                    Vincular Áudios Offline (.mp3/.wav/.ogg)
                    <input
                      type="file"
                      accept="audio/*,.mp3,.wav,.ogg"
                      multiple
                      className="hidden"
                      onChange={(e) => {
                        if (e.target.files?.length) {
                          void bindOfflineFilesToAlbum(activeAlbum.id, e.target.files);
                        }
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>

                {activeAlbumTracks.length === 0 ? (
                  <div className="py-4 text-center text-xs text-zinc-500">
                    Arraste arquivos .mp3/.wav/.ogg sobre o disco ou clique em "Vincular Áudios Offline".
                  </div>
                ) : (
                  <div className="flex flex-col gap-1">
                    {activeAlbumTracks.map((trk, idx) => {
                      const isCur = idx === currentTrackIndex && activeAlbum.id === activeVinylId;
                      return (
                        <div
                          key={trk.id}
                          onClick={() => void togglePlayPause(activeAlbum.id, idx)}
                          className={`flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition ${
                            isCur
                              ? 'bg-indigo-600/25 text-indigo-100'
                              : 'hover:bg-zinc-900 text-zinc-300'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="w-5 font-mono text-[10px] text-zinc-500">{idx + 1}.</span>
                            <span className="truncate font-medium">{trk.title}</span>
                            {trk.blobId && (
                              <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] text-emerald-300">
                                Offline
                              </span>
                            )}
                            {trk.source === 'spotify' && !trk.blobId && (
                              <span className="rounded bg-green-500/20 px-1.5 py-0.5 text-[9px] text-green-300">
                                Spotify SDK
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            {isCur && isPlaying && (
                              <span className="flex h-3 items-end gap-0.5">
                                <span className="h-2 w-0.5 animate-pulse bg-amber-400" />
                                <span className="h-3 w-0.5 animate-pulse bg-amber-400" />
                                <span className="h-1.5 w-0.5 animate-pulse bg-amber-400" />
                              </span>
                            )}
                            <span className="font-mono text-[10px] text-zinc-500">
                              {trk.duration ? formatTime(trk.duration) : '--:--'}
                            </span>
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

      {/* ==================== TAB 3: SPOTIFY PREMIUM PKCE (ZERO IFRAME) ==================== */}
      {activeTool === 'streaming' && (
        <div className="flex flex-col gap-3 rounded-xl border border-zinc-800 bg-zinc-950/80 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-2">
            <div>
              <div className="text-sm font-bold text-emerald-400">
                Spotify Premium · OAuth 2.0 PKCE + Web Playback SDK
              </div>
              <div className="text-[11px] text-zinc-400">
                Sem iframe. Suas músicas tocam diretamente na vitrola "O-DIRÃ Vitrola".
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <input
                type="text"
                value={spotifyClientId}
                onChange={(e) => setSpotifyClientId(e.target.value)}
                placeholder="Spotify Client ID"
                className="w-48 rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-xs"
              />
              {spotifyConnected ? (
                <button
                  type="button"
                  onClick={() => {
                    disconnectSpotifySession();
                    setSpotifyConnected(false);
                    onNotify('Sessão Spotify desconectada.');
                  }}
                  className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-500/25"
                >
                  Desconectar
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleConnectSpotify()}
                  className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                >
                  Conectar Spotify Premium para tocar na vitrola
                </button>
              )}
            </div>
          </div>

          {spotifyConnected && (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={spotifyQuery}
                  onChange={(e) => setSpotifyQuery(e.target.value)}
                  placeholder="Filtrar seus Álbuns Salvos e Playlists..."
                  className="min-w-[200px] flex-1 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs"
                />
                <button
                  type="button"
                  disabled={loadingSpotifyLib}
                  onClick={() => void handleLoadSpotifyLibrary()}
                  className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
                >
                  <Search className="h-3.5 w-3.5" />
                  {loadingSpotifyLib ? 'Carregando...' : 'Atualizar Biblioteca'}
                </button>
              </div>

              {/* Manual Spotify Playlist Link/ID Importer */}
              <div className="flex flex-wrap items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900/50 p-2">
                <input
                  type="text"
                  value={spotifyPlaylistUrl}
                  onChange={(e) => setSpotifyPlaylistUrl(e.target.value)}
                  placeholder="Colar link ou ID de playlist do Spotify (ex.: https://open.spotify.com/playlist/...)"
                  className="min-w-[220px] flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs"
                />
                <button
                  type="button"
                  disabled={importingPlaylistUrl || !spotifyPlaylistUrl.trim()}
                  onClick={() => void handleImportPlaylistByLink()}
                  className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                >
                  {importingPlaylistUrl ? 'Importando...' : 'Importar Link como Vinil'}
                </button>
              </div>

              {/* Exact Spotify API 403/404 Error Banner + Fallback Vinyl Creation */}
              {spotifyImportError && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/40 bg-amber-950/40 p-3 text-xs text-amber-100">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="font-semibold text-amber-300">
                      Erro da API do Spotify{spotifyImportError.status ? ` (HTTP ${spotifyImportError.status})` : ''}
                    </div>
                    <div className="break-words text-[11px] text-amber-100/90">
                      {spotifyImportError.message}
                    </div>
                    {(spotifyImportError.status === 403 || spotifyImportError.status === 404) && (
                      <div className="text-[11px] text-amber-200/75">
                        Playlists algorítmicas (Daily Mix / Blend) ou de terceiros podem ser bloqueadas pelo Spotify em Development Mode.
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleCreateFallbackVinyl}
                      className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-amber-400"
                    >
                      Criar Vinil mesmo assim (MP3/Manual)
                    </button>
                    <button
                      type="button"
                      onClick={() => setSpotifyImportError(null)}
                      className="rounded-lg border border-amber-500/30 px-2 py-1.5 text-[11px] text-amber-200 hover:bg-amber-500/15"
                    >
                      Fechar
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {/* Saved Albums */}
                <div className="flex flex-col gap-2 rounded-lg border border-zinc-800 bg-zinc-900/40 p-2.5">
                  <div className="text-xs font-semibold text-zinc-200">
                    Álbuns Salvos ({savedAlbums.length})
                  </div>
                  {savedAlbums.map((alb) => (
                    <div key={alb.id} className="flex items-center justify-between gap-2 rounded-lg bg-zinc-950/70 p-2 text-xs">
                      <div className="flex min-w-0 items-center gap-2">
                        {alb.coverUrl && <img src={alb.coverUrl} alt={alb.name} className="h-9 w-9 rounded object-cover" />}
                        <div className="min-w-0">
                          <div className="truncate font-medium">{alb.name}</div>
                          <div className="truncate text-[10px] text-zinc-400">{alb.artist}</div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const { album, tracks } = spotifyAlbumToVinyl(alb);
                          onUpdateData((prev) => ({
                            ...prev,
                            albums: [album, ...prev.albums],
                            tracks: [...prev.tracks, ...tracks],
                          }));
                          setActiveVinylId(album.id);
                          onChangeTool('albuns');
                          onNotify(`Álbum "${album.title}" importado como Vinil!`);
                        }}
                        className="shrink-0 rounded bg-emerald-600 px-2 py-1 text-[10px] font-semibold text-white hover:bg-emerald-500"
                      >
                        Importar Vinil
                      </button>
                    </div>
                  ))}
                </div>

                {/* User Playlists */}
                <div className="flex flex-col gap-2 rounded-lg border border-zinc-800 bg-zinc-900/40 p-2.5">
                  <div className="text-xs font-semibold text-zinc-200">
                    Playlists ({userPlaylists.length})
                  </div>
                  {userPlaylists.map((pl) => (
                    <div key={pl.id} className="flex items-center justify-between gap-2 rounded-lg bg-zinc-950/70 p-2 text-xs">
                      <div className="flex min-w-0 items-center gap-2">
                        {pl.coverUrl && <img src={pl.coverUrl} alt={pl.name} className="h-9 w-9 rounded object-cover" />}
                        <div className="min-w-0">
                          <div className="truncate font-medium">{pl.name}</div>
                          <div className="truncate text-[10px] text-zinc-400">
                            {pl.owner} · {pl.trackCount} faixas
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          setSpotifyImportError(null);
                          try {
                            const { album, tracks } = await fetchPlaylistAsVinyl(pl);
                            onUpdateData((prev) => ({
                              ...prev,
                              albums: [album, ...prev.albums],
                              tracks: [...prev.tracks, ...tracks],
                            }));
                            setActiveVinylId(album.id);
                            onChangeTool('albuns');
                            onNotify(`Playlist "${album.title}" importada como Vinil!`);
                          } catch (err: unknown) {
                            const status = err instanceof SpotifyApiError ? err.status : undefined;
                            const exactMsg =
                              err instanceof Error ? err.message : 'Erro ao importar playlist.';
                            setSpotifyImportError({
                              message: exactMsg,
                              status,
                              suggestedTitle: pl.name,
                              suggestedArtist: pl.owner,
                              coverUrl: pl.coverUrl,
                            });
                            onNotify(exactMsg);
                          }
                        }}
                        className="shrink-0 rounded bg-indigo-600 px-2 py-1 text-[10px] font-semibold text-white hover:bg-indigo-500"
                      >
                        Importar Vinil
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* ==================== TAB 4: BANCO DE SFX ONLINE ==================== */}
      {activeTool === 'banco_sfx' && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-1.5">
            {SFX_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSfxCategory(cat)}
                className={`rounded-lg px-2.5 py-1 text-xs ${
                  sfxCategory === cat
                    ? 'bg-amber-500 font-semibold text-zinc-950'
                    : 'border border-zinc-800 bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {filteredOnlineSfx.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-900/50 p-2.5"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <div className="rounded-lg bg-zinc-950 p-2 text-amber-400">
                    {renderSfxGlyph(item.iconId, 'h-4 w-4')}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold">{item.name}</div>
                    <div className="truncate text-[10px] text-zinc-400">{item.category}</div>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => void handlePreviewOnlineSfx(item)}
                    className="rounded border border-zinc-700 bg-zinc-950 p-1.5 text-emerald-400 hover:bg-zinc-800"
                    title="Ouvir SFX"
                  >
                    <Play className="h-3.5 w-3.5" />
                  </button>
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
                    className="rounded bg-indigo-600 px-2 py-1 text-[10px] font-medium text-white hover:bg-indigo-500"
                  >
                    Salvar
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2 border-t border-zinc-800 pt-2">
            {SFX_DATABASE_PORTALS.map((portal) => (
              <a
                key={portal.url}
                href={portal.url}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900/70 px-2.5 py-1 text-[11px] text-zinc-300 hover:border-indigo-500/50"
              >
                <ExternalLink className="h-3 w-3 text-indigo-400" />
                {portal.name}
              </a>
            ))}
          </div>
        </div>
      )}

      {/* ==================== TAB 5: PASTAS DE SFX ==================== */}
      {activeTool === 'sfx_pasta' && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-[220px_1fr]">
          <div className="flex flex-col gap-2 rounded-xl border border-zinc-800 bg-zinc-900/50 p-2.5">
            <div className="flex items-center gap-1">
              <input
                type="text"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="Nova pasta..."
                className="min-w-0 flex-1 rounded border border-zinc-700 bg-zinc-950 px-2 py-1 text-xs"
              />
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
                        color: '#6366f1',
                        createdAt: new Date().toISOString(),
                      },
                    ],
                  }));
                  setNewFolderName('');
                }}
                className="rounded bg-indigo-600 p-1.5 text-white hover:bg-indigo-500"
                title="Criar pasta"
              >
                <FolderPlus className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setSelectedFolderId(null)}
              className={`rounded-lg px-2 py-1.5 text-left text-xs ${
                selectedFolderId === null ? 'bg-indigo-600 text-white' : 'text-zinc-300 hover:bg-zinc-800'
              }`}
            >
              Todos os SFX ({data.sfxItems.length})
            </button>

            {data.sfxFolders.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setSelectedFolderId(f.id)}
                className={`flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-left text-xs ${
                  selectedFolderId === f.id ? 'bg-indigo-600 text-white' : 'text-zinc-300 hover:bg-zinc-800'
                }`}
              >
                <Folder className="h-3.5 w-3.5" />
                <span className="truncate">{f.name}</span>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {filteredFolderSfx.map((sfx) => (
              <div
                key={sfx.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-900/50 p-2.5"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <div className="rounded-lg bg-zinc-950 p-2 text-indigo-400">
                    {renderSfxGlyph(sfx.iconId, 'h-4 w-4')}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold">{sfx.name}</div>
                    <div className="text-[10px] text-zinc-400">
                      {sfx.category} · {sfx.duration.toFixed(1)}s
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1">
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
                    className="rounded border border-zinc-700 bg-zinc-950 p-1.5 text-emerald-400 hover:bg-zinc-800"
                    title="Tocar SFX"
                  >
                    <Play className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!sfx.blobId) return;
                      const blob = await getBlob(sfx.blobId);
                      if (blob) triggerBlobDownload(`${sfx.name}.wav`, blob);
                    }}
                    className="rounded border border-zinc-700 bg-zinc-950 p-1.5 text-zinc-300 hover:bg-zinc-800"
                    title="Baixar .WAV"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (sfx.blobId) await deleteBlob(sfx.blobId);
                      onUpdateData((prev) => ({
                        ...prev,
                        sfxItems: prev.sfxItems.filter((i) => i.id !== sfx.id),
                      }));
                    }}
                    className="rounded border border-zinc-700 bg-zinc-950 p-1.5 text-rose-400 hover:bg-zinc-800"
                    title="Remover SFX"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
